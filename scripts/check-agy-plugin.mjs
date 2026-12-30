#!/usr/bin/env node
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { access, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const plugin = path.join(root, "plugins", "oh-my-paper-agy");

const expectedWorkflows = [
  "omp-delegate",
  "omp-experiment",
  "omp-ideate",
  "omp-plan",
  "omp-review",
  "omp-setup",
  "omp-survey",
  "omp-sync",
  "omp-write",
];

const expectedAgents = [
  "omp-conductor",
  "omp-experiment-driver",
  "omp-literature-scout",
  "omp-paper-writer",
  "omp-reviewer",
];

const requiredSkillRefs = {
  "omp-experiment": ["inno-experiment-dev"],
  "omp-ideate": ["inno-idea-generation", "inno-idea-eval"],
  "omp-review": ["inno-paper-reviewer"],
  "omp-survey": ["literature-pdf-ocr-library", "inno-deep-research"],
  "omp-write": ["inno-paper-writing", "inno-figure-gen", "inno-reference-audit"],
};

// 1. Verify shared domain skill symlinks are clean across plugins
execFileSync(process.execPath, [path.join(root, "scripts", "sync-plugin-skills.mjs"), "check"], {
  cwd: root,
  stdio: "inherit",
});

// 2. Verify plugin.json manifest
const manifest = JSON.parse(await readFile(path.join(plugin, "plugin.json"), "utf8"));
assert.equal(manifest.name, "oh-my-paper-agy");
assert.equal(typeof manifest.version, "string");
assert.equal(manifest.logo, "assets/icon.png");
await access(path.join(plugin, manifest.logo));
assert.equal(Array.isArray(manifest.suggestedPrompts) && manifest.suggestedPrompts.length === 3, true);

// 3. Verify rules/AGENTS.md
const rulesContent = await readFile(path.join(plugin, "rules", "AGENTS.md"), "utf8");
assert.match(rulesContent, /ask_question/);
assert.match(rulesContent, /invoke_subagent/);
assert.match(rulesContent, /\.pipeline\//);

// 4. Verify 5 native specialist subagents
const agentFiles = (await readdir(path.join(plugin, "agents")))
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.slice(0, -3))
  .sort();
assert.deepEqual(agentFiles, expectedAgents);
for (const agentName of expectedAgents) {
  const text = await readFile(path.join(plugin, "agents", `${agentName}.md`), "utf8");
  assert.match(text, new RegExp(`^---[\\s\\S]*?name:\\s*${agentName}[\\s\\S]*?description:`, "m"));
}

// 5. Verify 9 AGY-native workflow skills + >=35 shared domain skills
for (const name of expectedWorkflows) {
  const skillText = await readFile(path.join(plugin, "skills", name, "SKILL.md"), "utf8");
  assert.match(skillText, new RegExp(`name:\\s*${name}`));
  assert.match(skillText, /ask_question/, `${name} must use native ask_question tool`);
  assert.equal(skillText.includes("AskUserQuestion"), false, `${name} must not use Claude AskUserQuestion`);
  assert.equal(skillText.includes("不要调用 `request_user_input`"), false, `${name} must not contain Codex fallback instructions`);
  assert.equal(skillText.includes("CODEX_DONE"), false, `${name} must not poll for CODEX_DONE`);

  for (const dep of requiredSkillRefs[name] ?? []) {
    assert.equal(skillText.includes(dep), true, `${name} must orchestrate ${dep}`);
    await access(path.join(plugin, "skills", dep, "SKILL.md"));
  }
}

const skillEntries = await readdir(path.join(plugin, "skills"));
let totalSkills = 0;
for (const entryName of skillEntries) {
  try {
    await access(path.join(plugin, "skills", entryName, "SKILL.md"));
    totalSkills += 1;
  } catch {}
}
assert.equal(totalSkills >= 44, true, `Expected at least 44 skills, found ${totalSkills}`);

// 6. Verify hooks.json & strict protojson hook runtime outputs
const hooks = JSON.parse(await readFile(path.join(plugin, "hooks.json"), "utf8"));
const lifecycle = hooks["omp-lifecycle"];
assert.ok(lifecycle, "hooks.json must define omp-lifecycle hook group");
assert.ok(Array.isArray(lifecycle.SessionStart), "Missing SessionStart hook");
assert.ok(Array.isArray(lifecycle.PostToolUse), "Missing PostToolUse hook");
assert.ok(Array.isArray(lifecycle.Stop), "Missing Stop hook");

const tempWs = await mkdtemp(path.join(os.tmpdir(), "omp-agy-hook-check-"));
try {
  // Non-research workspace -> silent valid protojson
  const nonOmpStart = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-session-start.mjs")], {
      cwd: plugin,
      input: JSON.stringify({ cwd: tempWs, workspacePaths: [tempWs], hookEventName: "SessionStart" }),
      encoding: "utf8",
    }),
  );
  assert.deepEqual(nonOmpStart, {});

  // Research workspace -> valid injectSteps systemMessage
  await mkdir(path.join(tempWs, ".pipeline", "docs"), { recursive: true });
  await mkdir(path.join(tempWs, ".pipeline", "tasks"), { recursive: true });
  await mkdir(path.join(tempWs, ".pipeline", "memory"), { recursive: true });
  await writeFile(
    path.join(tempWs, ".pipeline", "docs", "research_brief.json"),
    JSON.stringify({ topic: "Test Multimodal Topic", currentStage: "survey" }),
  );
  await writeFile(
    path.join(tempWs, ".pipeline", "tasks", "tasks.json"),
    JSON.stringify({
      version: 1,
      tasks: [{ id: "task-1", title: "Initial survey", stage: "survey", status: "done" }],
    }),
  );

  const ompStart = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-session-start.mjs")], {
      cwd: plugin,
      input: JSON.stringify({ cwd: tempWs, workspacePaths: [tempWs], hookEventName: "SessionStart" }),
      encoding: "utf8",
    }),
  );
  assert.ok(Array.isArray(ompStart.injectSteps) && ompStart.injectSteps.length === 1);
  assert.match(ompStart.injectSteps[0].systemMessage.systemMessage, /Test Multimodal Topic/);

  const postTool = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-stage-transition.mjs")], {
      cwd: plugin,
      input: JSON.stringify({
        cwd: tempWs,
        workspacePaths: [tempWs],
        hookEventName: "PostToolUse",
        toolCall: { name: "write_file", args: { Path: path.join(tempWs, ".pipeline", "tasks", "tasks.json") } },
      }),
      encoding: "utf8",
    }),
  );
  assert.deepEqual(postTool, {});

  const stateMd = await readFile(path.join(tempWs, ".pipeline", "memory", "orchestrator_state.md"), "utf8");
  assert.match(stateMd, /阶段 'survey' 所有任务/);

  // Idempotency check: second PostToolUse must not duplicate the stage transition notice
  execFileSync(process.execPath, [path.join(plugin, "scripts", "on-stage-transition.mjs")], {
    cwd: plugin,
    input: JSON.stringify({
      cwd: tempWs,
      workspacePaths: [tempWs],
      hookEventName: "PostToolUse",
      toolCall: { name: "write_file", args: { Path: path.join(tempWs, ".pipeline", "tasks", "tasks.json") } },
    }),
    encoding: "utf8",
  });
  const stateMdAfter = await readFile(path.join(tempWs, ".pipeline", "memory", "orchestrator_state.md"), "utf8");
  assert.equal(stateMdAfter, stateMd, "Stage transition notice must be idempotent");

  const stopOut = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-stop.mjs")], {
      cwd: plugin,
      input: JSON.stringify({
        cwd: tempWs,
        workspacePaths: [tempWs],
        hookEventName: "Stop",
        terminationReason: "NO_TOOL_CALL",
      }),
      encoding: "utf8",
    }),
  );
  assert.deepEqual(stopOut, { decision: "stop" });
} finally {
  await rm(tempWs, { recursive: true, force: true });
}

// 7. Run official `agy plugin validate --strict` if `agy` CLI is available
try {
  execFileSync("agy", ["plugin", "validate", plugin, "--strict"], {
    cwd: root,
    stdio: "inherit",
  });
} catch (error) {
  if (error?.code !== "ENOENT") {
    throw error;
  }
}

console.log(
  `AGY plugin OK: ${expectedWorkflows.length} native workflows, ${totalSkills} skills, ${expectedAgents.length} subagents, 1 rule, 3 protojson hook events.`,
);
