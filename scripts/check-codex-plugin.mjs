#!/usr/bin/env node
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { access, cp, mkdtemp, mkdir, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const plugin = path.join(root, "plugins", "oh-my-paper-codex");

const expectedCommands = [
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

const expectedTomlAgents = [
  "omp_conductor",
  "omp_experiment_driver",
  "omp_literature_scout",
  "omp_paper_writer",
  "omp_reviewer",
];

const subagentWorkflows = new Set([
  "omp-delegate",
  "omp-experiment",
  "omp-review",
  "omp-survey",
]);

const requiredSkillRefs = {
  "omp-experiment": ["inno-experiment-dev"],
  "omp-ideate": ["inno-idea-generation", "inno-idea-eval"],
  "omp-review": ["inno-paper-reviewer"],
  "omp-survey": ["literature-pdf-ocr-library", "inno-deep-research"],
  "omp-write": ["inno-paper-writing", "inno-figure-gen", "inno-reference-audit"],
};

// 1. Validate manifest
const manifest = JSON.parse(await readFile(path.join(plugin, ".codex-plugin", "plugin.json"), "utf8"));
assert.equal(manifest.name, "oh-my-paper-codex");
assert.equal(manifest.version, "1.3.0");
assert.equal(manifest.author?.name, "humertank0");
assert.equal(manifest.repository, "https://github.com/humertank0/Oh-my--paper");

// 2. Validate commands & workflow skills are synchronized and use native Codex 0.180+ capabilities
const commandFiles = (await readdir(path.join(plugin, "commands")))
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.slice(0, -3))
  .sort();
assert.deepEqual(commandFiles, expectedCommands);

function assertNativeCodexWorkflow(source, label, name) {
  assert.equal(source.includes(`# $${name}`), true, `${label} is missing its #$${name} heading`);
  assert.equal(source.includes("/omp-"), false, `${label} advertises unsupported /omp-* syntax`);
  assert.equal(source.includes("AskUserQuestion"), false, `${label} still references Claude AskUserQuestion`);
  assert.equal(source.includes("CODEX_DONE"), false, `${label} still polls for legacy CODEX_DONE`);
  assert.equal(source.includes("切勿切换到 Plan mode"), true, `${label} must stay out of Plan mode`);
  assert.equal(
    source.includes("request_user_input_async"),
    true,
    `${label} must use native Codex request_user_input_async with plain-text fallback`,
  );
  if (subagentWorkflows.has(name)) {
    assert.equal(source.includes("spawn_agent"), true, `${label} must support native Codex spawn_agent delegation`);
    assert.equal(source.includes("wait_agent"), true, `${label} must use wait_agent instead of shell polling`);
  }
}

for (const name of expectedCommands) {
  const cmdSource = await readFile(path.join(plugin, "commands", `${name}.md`), "utf8");
  assertNativeCodexWorkflow(cmdSource, `commands/${name}.md`, name);

  const skillSource = await readFile(path.join(plugin, "skills", name, "SKILL.md"), "utf8");
  assert.equal(skillSource.includes(`name: ${name}`), true, `${name} workflow skill is missing its YAML name`);
  assertNativeCodexWorkflow(skillSource, `skills/${name}/SKILL.md`, name);

  for (const dependency of requiredSkillRefs[name] ?? []) {
    assert.equal(skillSource.includes(dependency), true, `${name} does not orchestrate ${dependency}`);
    await access(path.join(plugin, "skills", dependency, "SKILL.md"));
  }
}

// 3. Validate bundled skill count
const skillsRoot = await realpath(path.join(plugin, "skills"));
const skillEntries = await readdir(skillsRoot);
let skillCount = 0;
for (const entryName of skillEntries) {
  try {
    await access(path.join(skillsRoot, entryName, "SKILL.md"));
    skillCount += 1;
  } catch {}
}
assert.equal(skillCount >= 44, true, `Expected at least 44 bundled skills, found ${skillCount}`);

// 4. Validate 5 native TOML subagents (+ live Codex CLI prompt-input verification if `codex` is installed)
const agentTomlFiles = (await readdir(path.join(plugin, "agents")))
  .filter((name) => name.endsWith(".toml"))
  .map((name) => name.slice(0, -5))
  .sort();
assert.deepEqual(agentTomlFiles, expectedTomlAgents);

for (const agentName of expectedTomlAgents) {
  const toml = await readFile(path.join(plugin, "agents", `${agentName}.toml`), "utf8");
  assert.match(toml, new RegExp(`^name\\s*=\\s*"${agentName}"`, "m"));
  assert.match(toml, /^description\s*=\s*"/m);
  assert.match(toml, /^developer_instructions\s*=\s*"""/m);
}
const reviewerToml = await readFile(path.join(plugin, "agents", "omp_reviewer.toml"), "utf8");
assert.match(reviewerToml, /^sandbox_mode\s*=\s*"read-only"/m);

// 5. Validate hooks.json & runtime hook JSON output schemas
const hooks = JSON.parse(await readFile(path.join(plugin, "hooks.json"), "utf8"));
for (const event of ["SessionStart", "Stop", "PostToolUse"]) {
  assert.ok(Array.isArray(hooks.hooks?.[event]), `Missing ${event} hook`);
}

const tempDir = await mkdtemp(path.join(os.tmpdir(), "omp-codex-check-"));
try {
  const ws = path.join(tempDir, "ws");
  await mkdir(path.join(ws, ".pipeline", "docs"), { recursive: true });
  await mkdir(path.join(ws, ".pipeline", "tasks"), { recursive: true });
  await mkdir(path.join(ws, ".pipeline", "memory"), { recursive: true });
  await writeFile(
    path.join(ws, ".pipeline", "docs", "research_brief.json"),
    JSON.stringify({ topic: "Codex Native Subagent Test", currentStage: "experiment" }),
  );
  await writeFile(
    path.join(ws, ".pipeline", "tasks", "tasks.json"),
    JSON.stringify({
      version: 1,
      tasks: [{ id: "t1", title: "Baseline run", stage: "experiment", status: "done" }],
    }),
  );

  // SessionStart must emit hookSpecificOutput.additionalContext
  const startJson = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-session-start.mjs")], {
      cwd: plugin,
      input: JSON.stringify({ cwd: ws, hook_event_name: "SessionStart" }),
      encoding: "utf8",
    }),
  );
  assert.equal(startJson.hookSpecificOutput?.hookEventName, "SessionStart");
  assert.match(startJson.hookSpecificOutput?.additionalContext ?? "", /Codex Native Subagent Test/);

  // PostToolUse must emit hookSpecificOutput once on stage completion, then `{}` idempotently
  const postFirst = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-stage-transition.mjs")], {
      cwd: plugin,
      input: JSON.stringify({ cwd: ws, hook_event_name: "PostToolUse", tool_name: "Bash" }),
      encoding: "utf8",
    }),
  );
  assert.equal(postFirst.hookSpecificOutput?.hookEventName, "PostToolUse");
  assert.match(postFirst.hookSpecificOutput?.additionalContext ?? "", /\$omp-plan/);

  const postSecond = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-stage-transition.mjs")], {
      cwd: plugin,
      input: JSON.stringify({ cwd: ws, hook_event_name: "PostToolUse", tool_name: "Bash" }),
      encoding: "utf8",
    }),
  );
  assert.deepEqual(postSecond, {});

  // Stop must parse JSON-escaped `last_assistant_message`, write review_log.md, and emit strict `{}`
  const reportAssistantMsg = [
    "Task finished.",
    "```omp_executor_report",
    JSON.stringify({
      taskId: "exp-001",
      summary: "Achieved 91.4% accuracy on validation split",
      artifacts: ["experiments/run.py"],
      confidence: "high",
    }, null, 2),
    "```",
  ].join("\n");

  const stopJson = JSON.parse(
    execFileSync(process.execPath, [path.join(plugin, "scripts", "on-task-complete.mjs")], {
      cwd: plugin,
      input: JSON.stringify({
        cwd: ws,
        hook_event_name: "Stop",
        stop_hook_active: false,
        last_assistant_message: reportAssistantMsg,
      }),
      encoding: "utf8",
    }),
  );
  assert.deepEqual(stopJson, {}, "Codex Stop hook must emit strict `{}` when allowing stop");
  const reviewLog = await readFile(path.join(ws, ".pipeline", "memory", "review_log.md"), "utf8");
  assert.match(reviewLog, /exp-001/);
  assert.match(reviewLog, /91\.4% accuracy/);

  // Live Codex CLI verification of TOML subagent discovery (if `codex` binary is available)
  try {
    const codexHome = path.join(tempDir, "codex-home");
    await mkdir(path.join(codexHome, "agents"), { recursive: true });
    for (const agentName of expectedTomlAgents) {
      await cp(
        path.join(plugin, "agents", `${agentName}.toml`),
        path.join(codexHome, "agents", `${agentName}.toml`),
      );
    }
    const promptDump = execFileSync("codex", ["debug", "prompt-input", "hello"], {
      cwd: ws,
      env: { ...process.env, CODEX_HOME: codexHome },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    for (const agentName of expectedTomlAgents) {
      assert.equal(
        promptDump.includes(`${agentName}: {`),
        true,
        `Codex CLI failed to register custom TOML subagent ${agentName} into spawn_agent`,
      );
    }
  } catch (error) {
    if (error?.code !== "ENOENT") {
      throw error;
    }
  }
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

console.log(
  `Codex plugin OK: ${expectedCommands.length} native workflows, ${skillCount} skills, ${expectedTomlAgents.length} TOML subagents, 3 hook events.`,
);
