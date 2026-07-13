#!/usr/bin/env node

import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { lstat, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manager = path.join(root, "scripts", "manage-codex-plugin.mjs");
const sourceManifest = JSON.parse(
  await readFile(path.join(root, "plugins", "oh-my-paper-codex", ".codex-plugin", "plugin.json"), "utf8"),
);
const tempRoot = await mkdtemp(path.join(os.tmpdir(), "oh-my-paper-installer-"));
const home = path.join(tempRoot, "home");
const project = path.join(tempRoot, "research-project");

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
  await mkdir(path.join(project, ".pipeline"), { recursive: true });
  await writeFile(path.join(project, "AGENTS.md"), "preserve agents\n", "utf8");
  await writeFile(path.join(project, ".pipeline", "state.json"), '{"preserve":true}\n', "utf8");

  run("install", "--scope", "global", "--home", home, "--skip-app-server");
  run(
    "install", "--scope", "project", "--home", home,
    "--project-root", project, "--skip-app-server",
  );

  const globalPlugin = path.join(home, "plugins", "oh-my-paper-codex");
  const projectPlugin = path.join(project, "plugins", "oh-my-paper-codex");
  const globalMarketplace = path.join(home, ".agents", "plugins", "marketplace.json");
  const projectMarketplace = path.join(project, ".agents", "plugins", "marketplace.json");

  assert.equal((await readJson(path.join(globalPlugin, ".codex-plugin", "plugin.json"))).version, sourceManifest.version);
  assert.equal((await readJson(path.join(projectPlugin, ".codex-plugin", "plugin.json"))).version, sourceManifest.version);
  assert.equal((await lstat(path.join(globalPlugin, "skills"))).isSymbolicLink(), false);
  assert.equal((await lstat(path.join(projectPlugin, "skills"))).isSymbolicLink(), false);
  assert.equal((await readJson(globalMarketplace)).plugins[0].source.path, "./plugins/oh-my-paper-codex");
  assert.equal((await readJson(projectMarketplace)).plugins[0].source.path, "./plugins/oh-my-paper-codex");

  for (const pluginDir of [globalPlugin, projectPlugin]) {
    const manifestPath = path.join(pluginDir, ".codex-plugin", "plugin.json");
    const manifest = await readJson(manifestPath);
    manifest.version = "0.0.1";
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  }

  const upgradeOutput = run(
    "upgrade", "--scope", "auto", "--home", home,
    "--project-root", project, "--skip-app-server",
  );
  assert.match(upgradeOutput, /Detected installation scope\(s\): project, global/);
  assert.equal((await readJson(path.join(globalPlugin, ".codex-plugin", "plugin.json"))).version, sourceManifest.version);
  assert.equal((await readJson(path.join(projectPlugin, ".codex-plugin", "plugin.json"))).version, sourceManifest.version);

  const status = JSON.parse(run(
    "status", "--scope", "all", "--home", home,
    "--project-root", project, "--skip-app-server",
  ));
  assert.equal(status.scopes.project.detected, true);
  assert.equal(status.scopes.global.detected, true);
  assert.equal(status.scopes.project.upgradeRequired, false);
  assert.equal(status.scopes.global.upgradeRequired, false);

  run(
    "uninstall", "--scope", "project", "--home", home,
    "--project-root", project, "--skip-app-server",
  );
  await assert.rejects(lstat(projectPlugin), { code: "ENOENT" });
  assert.equal((await lstat(globalPlugin)).isDirectory(), true);
  assert.equal((await readJson(projectMarketplace)).plugins.some((entry) => entry.name === "oh-my-paper-codex"), false);
  assert.equal(await readFile(path.join(project, "AGENTS.md"), "utf8"), "preserve agents\n");
  assert.deepEqual(await readJson(path.join(project, ".pipeline", "state.json")), { preserve: true });

  console.log("Codex plugin manager OK: project/global install, auto-upgrade, status, and scoped uninstall.");
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
