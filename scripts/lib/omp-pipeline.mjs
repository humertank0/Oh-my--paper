/**
 * Shared .pipeline/ state and lifecycle utilities for Oh My Paper plugins
 * across Claude Code, Codex CLI, and Antigravity CLI (agy).
 *
 * Designed to have zero external dependencies so it can be bundled into every
 * self-contained plugin distribution under `<plugin>/scripts/omp-pipeline.mjs`.
 */
import fs from "node:fs/promises";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export const STAGES = ["survey", "ideation", "experiment", "publication", "promotion"];

export const STAGE_RECOMMENDED_MODE = {
  survey: "文献调研 — 搜索论文、下载 PDF/OCR、整理 literature_bank 与 gap_matrix",
  ideation: "统筹规划 — 基于文献空白生成并评估候选创新方向 (ideate)",
  experiment: "实验执行 — 设计实验方案、运行代码并记录 experiment_ledger",
  publication: "论文写作 — 按章节撰写 LaTeX、生成图表并核查引用",
  promotion: "论文写作 — 制作学术汇报幻灯片或推广材料",
};

/**
 * Read stdin completely if piped (non-TTY), returning "" on timeout or empty input.
 */
export async function readStdinText() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * Parse JSON hook payload from stdin safely. Returns `{ raw, json }`.
 */
export async function readHookInput() {
  const raw = await readStdinText();
  if (!raw.trim()) return { raw: "", json: null };
  try {
    return { raw, json: JSON.parse(raw) };
  } catch {
    return { raw, json: null };
  }
}

/**
 * Resolve the active research project directory (the directory containing `.pipeline/`).
 * Handles Antigravity hooks (where process.cwd() is the plugin directory and `cwd` /
 * `workspacePaths` are passed via stdin JSON), Claude/Codex hooks, and nested subdirectories.
 */
export function resolveResearchProjectRoot(hookPayload = null, fallbackCwd = process.cwd()) {
  const candidates = [];
  if (process.env.OMP_PROJECT_ROOT) {
    candidates.push(process.env.OMP_PROJECT_ROOT);
  }
  if (hookPayload && typeof hookPayload === "object") {
    if (typeof hookPayload.cwd === "string" && hookPayload.cwd.trim()) {
      candidates.push(hookPayload.cwd.trim());
    }
    if (Array.isArray(hookPayload.workspacePaths)) {
      for (const ws of hookPayload.workspacePaths) {
        if (typeof ws === "string" && ws.trim()) candidates.push(ws.trim());
      }
    }
    if (typeof hookPayload.workspace_root === "string" && hookPayload.workspace_root.trim()) {
      candidates.push(hookPayload.workspace_root.trim());
    }
  }
  if (fallbackCwd) candidates.push(fallbackCwd);

  for (const start of candidates) {
    const found = findPipelineAncestor(path.resolve(start));
    if (found) return found;
  }
  return null;
}

export function findPipelineAncestor(startDir) {
  let current = startDir;
  while (true) {
    const pipelineDir = path.join(current, ".pipeline");
    if (existsSync(pipelineDir)) {
      try {
        if (statSync(pipelineDir).isDirectory()) return current;
      } catch {}
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

function readJsonSafe(filePath, fallback = null) {
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function readTextSafe(filePath) {
  if (!existsSync(filePath)) return "";
  try {
    return readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

function latestPipelineMtimeMs(pipelineDir) {
  const watched = [
    path.join(pipelineDir, "docs", "research_brief.json"),
    path.join(pipelineDir, "tasks", "tasks.json"),
    path.join(pipelineDir, "memory", "project_truth.md"),
    path.join(pipelineDir, "memory", "orchestrator_state.md"),
    path.join(pipelineDir, "memory", "execution_context.md"),
    path.join(pipelineDir, "memory", "agent_handoff.md"),
    path.join(pipelineDir, "memory", "review_log.md"),
  ];
  let latest = 0;
  for (const file of watched) {
    try {
      const mtime = statSync(file).mtimeMs;
      if (mtime > latest) latest = mtime;
    } catch {}
  }
  return latest;
}

/**
 * Inspect `.pipeline/` state and return a structured snapshot usable by any CLI.
 */
export function inspectPipelineState(projectRoot) {
  const pipelineDir = path.join(projectRoot, ".pipeline");
  if (!existsSync(pipelineDir)) return null;

  const brief = readJsonSafe(path.join(pipelineDir, "docs", "research_brief.json"), {}) ?? {};
  const tasksDoc = readJsonSafe(path.join(pipelineDir, "tasks", "tasks.json"), { tasks: [] }) ?? { tasks: [] };
  const allTasks = Array.isArray(tasksDoc.tasks) ? tasksDoc.tasks : [];

  const topic = typeof brief.topic === "string" && brief.topic.trim() ? brief.topic.trim() : "未命名研究项目";
  const currentStage = typeof brief.currentStage === "string" && brief.currentStage.trim()
    ? brief.currentStage.trim()
    : "survey";
  const goal = typeof brief.goal === "string" ? brief.goal.trim() : "";
  const successThreshold = typeof brief.successThreshold === "string" ? brief.successThreshold.trim() : "";

  const stageTasks = allTasks.filter((t) => t && t.stage === currentStage);
  const stageDoneCount = stageTasks.filter((t) => t.status === "done").length;
  const totalDoneCount = allTasks.filter((t) => t && t.status === "done").length;
  const activeTasks = allTasks.filter((t) => t && (t.status === "in-progress" || t.status === "review"));

  const executionContext = readTextSafe(path.join(pipelineDir, "memory", "execution_context.md"))
    .replace(/<!--\s*CODEX_DONE\s*-->/g, "")
    .trim();

  const handoffRaw = readTextSafe(path.join(pipelineDir, "memory", "agent_handoff.md"))
    .replace(/<!--\s*CODEX_DONE\s*-->/g, "")
    .trim();
  let latestHandoff = "";
  if (handoffRaw) {
    const matches = [...handoffRaw.matchAll(/^## Handoff:.+$/gm)];
    if (matches.length > 0) {
      latestHandoff = handoffRaw
        .slice(matches[matches.length - 1].index)
        .trim()
        .split("\n")
        .slice(0, 12)
        .join("\n");
    } else {
      latestHandoff = handoffRaw.split("\n").slice(-12).join("\n");
    }
  }

  return {
    projectRoot,
    pipelineDir,
    topic,
    goal,
    currentStage,
    successThreshold,
    allTasksCount: allTasks.length,
    totalDoneCount,
    stageTasksCount: stageTasks.length,
    stageDoneCount,
    activeTasks,
    executionContextPreview: executionContext ? executionContext.split("\n").slice(0, 25).join("\n") : "",
    latestHandoff,
    recommendedMode: STAGE_RECOMMENDED_MODE[currentStage] || STAGE_RECOMMENDED_MODE.survey,
  };
}

/**
 * Losslessly mirror legacy upstream `.pipeline/docs/result_summary.md` into canonical
 * `.pipeline/memory/result_summary.md` if the canonical file is missing or template-empty.
 * Never deletes `.pipeline/docs/result_summary.md`.
 */
export async function migrateLegacyPipelineFiles(pipelineDir) {
  const legacySummary = path.join(pipelineDir, "docs", "result_summary.md");
  const canonicalSummary = path.join(pipelineDir, "memory", "result_summary.md");
  if (!existsSync(legacySummary)) return false;

  const legacyText = readTextSafe(legacySummary).trim();
  if (!legacyText) return false;

  const canonicalText = readTextSafe(canonicalSummary).trim();
  if (!canonicalText || canonicalText === "# Result Summary") {
    await fs.mkdir(path.dirname(canonicalSummary), { recursive: true });
    await fs.writeFile(canonicalSummary, `${legacyText}\n`, "utf8");
    return true;
  }
  return false;
}

/**
 * Build and persist `.pipeline/.session-context.md` shared across Claude, Codex, and AGY.
 */
export async function buildSessionContext(projectRoot, options = {}) {
  const { client = "generic", ttlMs = 5 * 60 * 1000, force = false } = options;
  const state = inspectPipelineState(projectRoot);
  if (!state) return null;

  await migrateLegacyPipelineFiles(state.pipelineDir);

  const sessionContextPath = path.join(state.pipelineDir, ".session-context.md");
  const latestStateMtime = latestPipelineMtimeMs(state.pipelineDir);

  if (!force && existsSync(sessionContextPath)) {
    try {
      const stat = statSync(sessionContextPath);
      const age = Date.now() - stat.mtimeMs;
      const existing = readFileSync(sessionContextPath, "utf8");
      const sameClient = existing.includes(`_活跃客户端: ${client}_`);
      if (age < ttlMs && stat.mtimeMs >= latestStateMtime && sameClient) {
        return { state, markdown: existing, cached: true };
      }
    } catch {}
  }

  const lines = [
    "# Session Context (Oh My Paper Shared Memory)",
    "",
    `**研究主题**: ${state.topic}`,
    `**当前阶段**: ${state.currentStage}`,
    `**阶段任务进度**: ${state.stageDoneCount}/${state.stageTasksCount} 已完成（全局 ${state.totalDoneCount}/${state.allTasksCount}）`,
  ];
  if (state.successThreshold) {
    lines.push(`**成功标准**: ${state.successThreshold}`);
  }
  lines.push(`**阶段推荐模式**: ${state.recommendedMode}`);
  lines.push("");

  if (state.activeTasks.length > 0) {
    lines.push("## 活跃任务");
    for (const task of state.activeTasks.slice(0, 5)) {
      lines.push(`- [${task.status}] ${task.id || "task"}: ${task.title || "(未命名任务)"}`);
    }
    lines.push("");
  }

  if (state.executionContextPreview) {
    lines.push("## 当前执行上下文 (.pipeline/memory/execution_context.md)");
    lines.push(state.executionContextPreview);
    lines.push("");
  }

  if (state.latestHandoff) {
    lines.push("## 最近交接 (.pipeline/memory/agent_handoff.md)");
    lines.push(state.latestHandoff);
    lines.push("");
  }

  lines.push(`_活跃客户端: ${client}_`);
  lines.push(`_生成时间: ${new Date().toISOString()}_`);

  const markdown = lines.join("\n");
  await fs.mkdir(path.dirname(sessionContextPath), { recursive: true });
  await fs.writeFile(sessionContextPath, `${markdown}\n`, "utf8");

  return { state, markdown, cached: false };
}

/**
 * Idempotently detect when all tasks of `currentStage` are marked `done`.
 * Appends a transition prompt to `orchestrator_state.md` at most once per stage completion signature.
 */
export async function checkStageTransition(projectRoot, options = {}) {
  const { planCommandLabel = "omp-plan" } = options;
  const pipelineDir = path.join(projectRoot, ".pipeline");
  const tasksPath = path.join(pipelineDir, "tasks", "tasks.json");
  if (!existsSync(tasksPath)) return { triggered: false };

  const tasksDoc = readJsonSafe(tasksPath, null);
  if (!tasksDoc || !Array.isArray(tasksDoc.tasks)) return { triggered: false };

  const brief = readJsonSafe(path.join(pipelineDir, "docs", "research_brief.json"), {}) ?? {};
  const currentStage = brief.currentStage || "unknown";
  const stageTasks = tasksDoc.tasks.filter((t) => t && t.stage === currentStage);
  if (stageTasks.length === 0) return { triggered: false };
  if (stageTasks.some((t) => t.status !== "done")) return { triggered: false };

  const signature = `${currentStage}:${stageTasks.map((t) => `${t.id || t.title}:done`).sort().join("|")}`;
  const eventsDir = path.join(pipelineDir, ".hook-events");
  const markerPath = path.join(eventsDir, "stage-transition-state.json");
  const prevMarker = readJsonSafe(markerPath, null);
  if (prevMarker?.lastNotifiedSignature === signature) {
    return { triggered: false, alreadyNotified: true, currentStage };
  }

  const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
  const notice = `\n⚠️ [${ts}] 阶段 '${currentStage}' 所有任务（${stageTasks.length}/${stageTasks.length}）已完成，请运行 ${planCommandLabel} 评审并决定是否推进到下一阶段。\n`;

  const statePath = path.join(pipelineDir, "memory", "orchestrator_state.md");
  await fs.mkdir(path.dirname(statePath), { recursive: true });
  await fs.appendFile(statePath, notice, "utf8");

  await fs.mkdir(eventsDir, { recursive: true });
  await fs.writeFile(
    markerPath,
    `${JSON.stringify({ lastNotifiedSignature: signature, stage: currentStage, timestamp: Date.now() }, null, 2)}\n`,
    "utf8",
  );
  await fs.writeFile(
    path.join(eventsDir, `${Date.now()}-stage-complete.json`),
    `${JSON.stringify({ type: "stage-complete", stage: currentStage, timestamp: Date.now() }, null, 2)}\n`,
    "utf8",
  );

  return { triggered: true, currentStage, count: stageTasks.length, notice: notice.trim() };
}

/**
 * Extract the latest ```omp_executor_report ... ``` JSON block from text and append
 * it idempotently to `.pipeline/memory/review_log.md`.
 */
export async function recordExecutorReportFromText(projectRoot, text) {
  if (!text || typeof text !== "string") return { recorded: false };
  const matches = [...text.matchAll(/```omp_executor_report\s*([\s\S]*?)```/g)];
  if (matches.length === 0) return { recorded: false };

  let report;
  try {
    report = JSON.parse(matches[matches.length - 1][1].trim());
  } catch {
    return { recorded: false };
  }
  if (!report || typeof report !== "object") return { recorded: false };

  const pipelineDir = path.join(projectRoot, ".pipeline");
  const eventsDir = path.join(pipelineDir, ".hook-events");
  const dedupPath = path.join(eventsDir, "last-executor-report.json");
  const signature = JSON.stringify({
    taskId: report.taskId || "unknown",
    summary: report.summary || "",
    artifacts: report.artifacts || [],
  });

  const prev = readJsonSafe(dedupPath, null);
  if (prev?.signature === signature) {
    return { recorded: false, duplicate: true, report };
  }

  const reviewLogPath = path.join(pipelineDir, "memory", "review_log.md");
  const ts = new Date().toISOString().slice(0, 16).replace("T", " ");
  const entry = [
    `\n## Executor Report — ${ts}`,
    `**Task**: ${report.taskId || "unknown"}`,
    `**Summary**: ${report.summary || ""}`,
    `**Confidence**: ${report.confidence || "unknown"}`,
    Array.isArray(report.artifacts) && report.artifacts.length
      ? `**Artifacts**: ${report.artifacts.join(", ")}`
      : "",
    Array.isArray(report.issues) && report.issues.length
      ? `**Issues**: ${report.issues.join("; ")}`
      : "",
    "**Status**: ⏳ pending-review",
    "",
  ]
    .filter(Boolean)
    .join("\n");

  await fs.mkdir(path.dirname(reviewLogPath), { recursive: true });
  await fs.appendFile(reviewLogPath, `${entry}\n`, "utf8");

  await fs.mkdir(eventsDir, { recursive: true });
  await fs.writeFile(
    dedupPath,
    `${JSON.stringify({ signature, timestamp: Date.now() }, null, 2)}\n`,
    "utf8",
  );
  await fs.writeFile(
    path.join(eventsDir, `${Date.now()}-executor-report.json`),
    `${JSON.stringify({ type: "executor-report", taskId: report.taskId, timestamp: Date.now() }, null, 2)}\n`,
    "utf8",
  );

  return { recorded: true, report };
}
