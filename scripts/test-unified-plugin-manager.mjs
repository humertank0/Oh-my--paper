#!/usr/bin/env node

import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chmod, lstat, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manager = path.join(root, "scripts", "manage-plugins.mjs");
const tempRoot = await mkdtemp(path.join(os.tmpdir(), "omp-unified-installer-"));
const home = path.join(tempRoot, "home");
const project = path.join(tempRoot, "paper-project");
const legacyUpstreamProject = path.join(tempRoot, "customer-upstream-paper");
const fakeBin = path.join(tempRoot, "bin");

function runWithInput(input, ...args) {
  return execFileSync(process.execPath, [manager, ...args], {
    cwd: root,
    input,
    encoding: "utf8",
  });
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

try {
  await mkdir(fakeBin, { recursive: true });
  await mkdir(path.join(project, ".pipeline"), { recursive: true });
  await writeFile(path.join(project, ".pipeline", "keep.json"), '{"ok":true}\n', "utf8");

  // Stage 0: Simulate a customer who previously installed ORIGINAL upstream LigphiDonk/Oh-my--paper v1.0.0 in Claude Code!
  const claudeBin = path.join(fakeBin, "claude");
  await writeFile(claudeBin, '#!/bin/sh\necho "claude 2.1.0"\n', "utf8");
  await chmod(claudeBin, 0o755);

  await mkdir(path.join(home, ".claude", "plugins"), { recursive: true });
  await writeFile(
    path.join(home, ".claude", "plugins", "known_marketplaces.json"),
    JSON.stringify(
      {
        "oh-my-paper": {
          source: { source: "github", repo: "LigphiDonk/Oh-my--paper" },
          installLocation: path.join(home, ".claude", "plugins", "marketplaces", "oh-my-paper"),
        },
      },
      null,
      2,
    ),
    "utf8",
  );
  await writeFile(
    path.join(home, ".claude", "plugins", "installed_plugins.json"),
    JSON.stringify(
      {
        version: 2,
        plugins: {
          "omp@oh-my-paper": [
            {
              scope: "user",
              version: "1.0.0",
              gitCommitSha: "6baece9f13324c209592124ebc213289336f26c3",
            },
            {
              scope: "local",
              projectPath: legacyUpstreamProject,
              version: "1.0.0",
              gitCommitSha: "6baece9f13324c209592124ebc213289336f26c3",
            },
          ],
        },
      },
      null,
      2,
    ),
    "utf8",
  );

  // Seed precious customer research memory created by upstream v1.0.0 (including old docs/result_summary.md & .claude/settings.json hook)
  await mkdir(path.join(legacyUpstreamProject, ".pipeline", "docs"), { recursive: true });
  await mkdir(path.join(legacyUpstreamProject, ".pipeline", "memory"), { recursive: true });
  await mkdir(path.join(legacyUpstreamProject, ".claude"), { recursive: true });
  await writeFile(
    path.join(legacyUpstreamProject, ".pipeline", "docs", "research_brief.json"),
    '{"topic":"Customer Precious Upstream Paper","currentStage":"publication"}\n',
    "utf8",
  );
  await writeFile(
    path.join(legacyUpstreamProject, ".pipeline", "memory", "project_truth.md"),
    "# Project Truth\nThree months of irreplaceable research notes.\n",
    "utf8",
  );
  await writeFile(
    path.join(legacyUpstreamProject, ".pipeline", "docs", "result_summary.md"),
    "# Upstream Result Summary\nMain Table F1 = 94.2%\n",
    "utf8",
  );
  await writeFile(
    path.join(legacyUpstreamProject, ".claude", "settings.json"),
    JSON.stringify(
      {
        permissions: { allow: ["Bash(pytest:*)"] },
        hooks: {
          SessionStart: [
            {
              matcher: "",
              hooks: [{ type: "command", command: 'node "${CLAUDE_PLUGIN_ROOT}/scripts/on-session-start.mjs"' }],
            },
          ],
        },
      },
      null,
      2,
    ),
    "utf8",
  );

  const preMigrationStatus = JSON.parse(
    runWithInput("", "status", "--home", home, "--project-root", legacyUpstreamProject, "--bin-path", fakeBin),
  );
  assert.equal(preMigrationStatus.detectedClis.claude.upstreamLegacyDetected, true);
  assert.equal(preMigrationStatus.detectedClis.claude.upgradeAvailable, true);

  // Customer runs `upgrade` (or `install`) -> detects upstream v1.0.0, overrides to v1.3.0, preserves 100% of .pipeline/ memory!
  const upstreamMigrationOut = runWithInput(
    "\n",
    "upgrade",
    "--home",
    home,
    "--project-root",
    legacyUpstreamProject,
    "--bin-path",
    fakeBin,
    "--interactive",
    "--skip-cli-calls",
  );
  assert.match(upstreamMigrationOut, /检测到原版上游插件/);
  assert.equal(
    (await readJson(path.join(home, ".claude", "plugins", "known_marketplaces.json")))["oh-my-paper"].source.source,
    "directory",
  );
  assert.equal(
    await readFile(path.join(legacyUpstreamProject, ".pipeline", "memory", "project_truth.md"), "utf8"),
    "# Project Truth\nThree months of irreplaceable research notes.\n",
  );
  assert.equal(
    await readFile(path.join(legacyUpstreamProject, ".pipeline", "memory", "result_summary.md"), "utf8"),
    "# Upstream Result Summary\nMain Table F1 = 94.2%\n",
  );
  assert.equal(
    await readFile(path.join(legacyUpstreamProject, ".pipeline", "docs", "result_summary.md"), "utf8"),
    "# Upstream Result Summary\nMain Table F1 = 94.2%\n",
  );
  const cleanedSettings = await readJson(path.join(legacyUpstreamProject, ".claude", "settings.json"));
  assert.deepEqual(cleanedSettings.permissions, { allow: ["Bash(pytest:*)"] });
  assert.equal(cleanedSettings.hooks, undefined);

  // Clean up Stage 0 Claude files so Stages 1–5 test fresh codex -> agy -> claude progression
  await rm(path.join(home, ".claude"), { recursive: true, force: true });
  await rm(claudeBin, { force: true });

  // Stage 1: Initially the user ONLY has `codex` installed on their machine
  const codexBin = path.join(fakeBin, "codex");
  await writeFile(codexBin, '#!/bin/sh\necho "codex-cli 0.180.0"\n', "utf8");
  await chmod(codexBin, 0o755);

  const initialInstallOut = runWithInput(
    "\n",
    "install",
    "--scope",
    "global",
    "--home",
    home,
    "--project-root",
    project,
    "--bin-path",
    fakeBin,
    "--interactive",
    "--skip-cli-calls",
  );
  assert.match(initialInstallOut, /\[推荐: codex\]/);
  assert.equal((await lstat(path.join(home, "plugins", "oh-my-paper-codex"))).isDirectory(), true);
  await assert.rejects(lstat(path.join(home, ".gemini", "config", "plugins", "oh-my-paper-agy")), { code: "ENOENT" });

  // Simulate older Codex plugin version 1.2.1 AND user subsequently installs `agy` CLI on their machine!
  const codexManifestPath = path.join(home, "plugins", "oh-my-paper-codex", ".codex-plugin", "plugin.json");
  const codexManifest = await readJson(codexManifestPath);
  codexManifest.version = "1.2.1";
  await writeFile(codexManifestPath, `${JSON.stringify(codexManifest, null, 2)}\n`, "utf8");

  const agyBin = path.join(fakeBin, "agy");
  await writeFile(agyBin, '#!/bin/sh\necho "1.6.4"\n', "utf8");
  await chmod(agyBin, 0o755);

  // Stage 2: User runs `./scripts/update.sh` (`upgrade`) -> upgrades codex + installs agy!
  const smartUpgradeOut = runWithInput(
    "\n",
    "upgrade",
    "--home",
    home,
    "--project-root",
    project,
    "--bin-path",
    fakeBin,
    "--interactive",
    "--skip-cli-calls",
  );
  assert.match(smartUpgradeOut, /升级 codex; 补装 agy/);
  assert.equal((await readJson(codexManifestPath)).version, "1.3.0");
  assert.equal(
    (await readJson(path.join(home, ".gemini", "config", "plugins", "oh-my-paper-agy", "plugin.json"))).version,
    "1.3.0",
  );

  // Stage 3: Selecting option "4" (Claude Code, not yet installed) during `upgrade` installs cleanly without error
  const addClaudeViaUpgradeOut = runWithInput(
    "4\n",
    "upgrade",
    "--home",
    home,
    "--project-root",
    project,
    "--bin-path",
    fakeBin,
    "--interactive",
    "--skip-cli-calls",
  );
  assert.match(addClaudeViaUpgradeOut, /尚未检测到已安装插件，自动切换为首次安装/);
  const claudeStagedPlugin = path.join(
    home,
    ".claude",
    "oh-my-paper-marketplace",
    "plugins",
    "oh-my-paper",
  );
  assert.equal((await lstat(path.join(claudeStagedPlugin, "skills"))).isSymbolicLink(), false);

  // Stage 4: Status reports all 3 installed and up to date
  const status = JSON.parse(
    runWithInput("", "status", "--home", home, "--project-root", project, "--bin-path", fakeBin),
  );
  assert.equal(status.detectedClis.agy.pluginInstalledGlobal, true);
  assert.equal(status.detectedClis.codex.pluginInstalledGlobal, true);
  assert.equal(status.detectedClis.claude.pluginInstalledGlobal, true);
  assert.equal(status.detectedClis.claude.upstreamLegacyDetected, false);
  assert.equal(status.detectedClis.codex.upgradeAvailable, false);

  // Stage 5: Interactive multi-select uninstall ("2,4" -> agy + claude) leaves codex and .pipeline/ intact
  runWithInput(
    "2,4\n",
    "uninstall",
    "--scope",
    "global",
    "--home",
    home,
    "--project-root",
    project,
    "--bin-path",
    fakeBin,
    "--interactive",
    "--skip-cli-calls",
  );
  await assert.rejects(lstat(path.join(home, ".gemini", "config", "plugins", "oh-my-paper-agy")), { code: "ENOENT" });
  await assert.rejects(lstat(path.join(home, ".claude", "oh-my-paper-marketplace")), { code: "ENOENT" });
  assert.equal((await lstat(path.join(home, "plugins", "oh-my-paper-codex"))).isDirectory(), true);
  assert.equal(await readFile(path.join(project, ".pipeline", "keep.json"), "utf8"), '{"ok":true}\n');

  console.log(
    "Unified multi-CLI plugin manager OK: upstream Claude lossless override, cross-CLI migration upgrade, status, and multi-select uninstall.",
  );
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
