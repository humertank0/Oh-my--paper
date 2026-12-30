#!/usr/bin/env node

import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { lstat, mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manager = path.join(root, "scripts", "manage-agy-plugin.mjs");
const sourceManifest = JSON.parse(
  await readFile(path.join(root, "plugins", "oh-my-paper-agy", "plugin.json"), "utf8"),
);
const tempRoot = await mkdtemp(path.join(os.tmpdir(), "oh-my-paper-agy-installer-"));
const home = path.join(tempRoot, "home");
const project = path.join(tempRoot, "shared-research-project");

function run(...args) {
  return execFileSync(process.execPath, [manager, ...args], {
    cwd: root,
    encoding: "utf8",
  });
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

try {
  // Simulate a shared research directory used across Claude Code, Codex CLI, and Antigravity CLI
  await mkdir(path.join(project, ".pipeline", "docs"), { recursive: true });
  await mkdir(path.join(project, ".pipeline", "tasks"), { recursive: true });
  await mkdir(path.join(project, ".pipeline", "memory"), { recursive: true });
  await writeFile(path.join(project, "AGENTS.md"), "shared multi-cli agents\n", "utf8");
  await writeFile(path.join(project, "CLAUDE.md"), "shared claude instructions\n", "utf8");
  await writeFile(
    path.join(project, ".pipeline", "docs", "research_brief.json"),
    JSON.stringify({ topic: "Cross-CLI Shared Memory Test", currentStage: "experiment" }),
    "utf8",
  );
  await writeFile(
    path.join(project, ".pipeline", "tasks", "tasks.json"),
    JSON.stringify({
      version: 1,
      tasks: [{ id: "exp-1", title: "Run baseline", stage: "experiment", status: "in-progress" }],
    }),
    "utf8",
  );
  await writeFile(
    path.join(project, ".pipeline", "memory", "agent_handoff.md"),
    "## Handoff: Codex -> AGY\nBaseline script scaffolded.\n",
    "utf8",
  );

  // Simulate legacy broken/Codex omp-setup symlink in ~/.gemini/config/skills/
  const globalSkillsDir = path.join(home, ".gemini", "config", "skills");
  await mkdir(globalSkillsDir, { recursive: true });
  await symlink("/nonexistent/legacy/Oh-my--paper/skills/omp-setup", path.join(globalSkillsDir, "omp-setup"));

  // Install globally & per-project
  const globalInstallOut = run("install", "--scope", "global", "--home", home);
  assert.match(globalInstallOut, /Cleaned 1 legacy loose omp-\* skill symlink/);

  run("install", "--scope", "project", "--home", home, "--project-root", project);

  const globalPlugin = path.join(home, ".gemini", "config", "plugins", "oh-my-paper-agy");
  const projectPlugin = path.join(project, ".agents", "plugins", "oh-my-paper-agy");

  assert.equal((await readJson(path.join(globalPlugin, "plugin.json"))).version, sourceManifest.version);
  assert.equal((await readJson(path.join(projectPlugin, "plugin.json"))).version, sourceManifest.version);

  // Ensure installed copies materialized symlinks into real self-contained directories/files
  assert.equal((await lstat(path.join(globalPlugin, "skills", "inno-paper-writing"))).isSymbolicLink(), false);
  assert.equal((await lstat(path.join(globalPlugin, "scripts", "omp-pipeline.mjs"))).isSymbolicLink(), false);
  await assert.rejects(lstat(path.join(globalSkillsDir, "omp-setup")), { code: "ENOENT" });

  // Verify 3-CLI shared memory interoperability on the exact same `project/.pipeline/` directory:
  // 1) Claude Code SessionStart hook
  const claudeOut = execFileSync(
    process.execPath,
    [path.join(root, "plugins", "oh-my-paper", "scripts", "on-session-start.mjs")],
    { cwd: project, encoding: "utf8" },
  );
  assert.match(claudeOut, /Cross-CLI Shared Memory Test/);
  assert.match(claudeOut, /_活跃客户端: claude-code_/);

  // 2) Codex CLI SessionStart hook (switching client immediately invalidates cache & updates client tag)
  const codexOut = JSON.parse(
    execFileSync(
      process.execPath,
      [path.join(root, "plugins", "oh-my-paper-codex", "scripts", "on-session-start.mjs")],
      {
        cwd: root,
        input: JSON.stringify({ cwd: project }),
        encoding: "utf8",
      },
    ),
  );
  assert.equal(codexOut.hookSpecificOutput?.hookEventName, "SessionStart");
  assert.match(codexOut.hookSpecificOutput?.additionalContext ?? "", /_活跃客户端: codex_/);
  assert.match(codexOut.hookSpecificOutput?.additionalContext ?? "", /Baseline script scaffolded/);

  // 3) Installed Antigravity CLI SessionStart hook (where process.cwd() is the installed plugin dir!)
  const agyOut = JSON.parse(
    execFileSync(
      process.execPath,
      [path.join(globalPlugin, "scripts", "on-session-start.mjs")],
      {
        cwd: globalPlugin,
        input: JSON.stringify({ cwd: project, workspacePaths: [project], hookEventName: "SessionStart" }),
        encoding: "utf8",
      },
    ),
  );
  assert.match(agyOut.injectSteps[0].systemMessage.systemMessage, /_活跃客户端: agy_/);
  assert.match(agyOut.injectSteps[0].systemMessage.systemMessage, /Baseline script scaffolded/);

  // Simulate older version & test scope-aware auto-upgrade
  for (const pluginDir of [globalPlugin, projectPlugin]) {
    const manifestPath = path.join(pluginDir, "plugin.json");
    const manifest = await readJson(manifestPath);
    manifest.version = "0.1.0";
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  }

  const upgradeOut = run("upgrade", "--scope", "auto", "--home", home, "--project-root", project);
  assert.match(upgradeOut, /Detected installation scope\(s\): project, global/);
  assert.equal((await readJson(path.join(globalPlugin, "plugin.json"))).version, sourceManifest.version);
  assert.equal((await readJson(path.join(projectPlugin, "plugin.json"))).version, sourceManifest.version);

  const status = JSON.parse(run("status", "--scope", "all", "--home", home, "--project-root", project));
  assert.equal(status.scopes.project.detected, true);
  assert.equal(status.scopes.global.detected, true);
  assert.equal(status.scopes.project.upgradeRequired, false);
  assert.equal(status.scopes.global.upgradeRequired, false);

  // Scoped uninstall must never touch shared .pipeline/, AGENTS.md, or CLAUDE.md
  run("uninstall", "--scope", "project", "--home", home, "--project-root", project);
  await assert.rejects(lstat(projectPlugin), { code: "ENOENT" });
  assert.equal((await lstat(globalPlugin)).isDirectory(), true);
  assert.equal(await readFile(path.join(project, "AGENTS.md"), "utf8"), "shared multi-cli agents\n");
  assert.equal(await readFile(path.join(project, "CLAUDE.md"), "utf8"), "shared claude instructions\n");
  assert.equal((await readJson(path.join(project, ".pipeline", "docs", "research_brief.json"))).topic, "Cross-CLI Shared Memory Test");

  console.log("AGY plugin manager & 3-CLI shared .pipeline/ memory interoperability OK.");
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
