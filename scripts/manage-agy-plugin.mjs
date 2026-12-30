#!/usr/bin/env node

import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { access, cp, lstat, mkdir, readdir, readFile, readlink, rm } from "node:fs/promises";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

const PLUGIN_NAME = "oh-my-paper-agy";
const DISPLAY_NAME = "Oh My Paper (Antigravity)";
const SUPPORTED_SCOPES = new Set(["auto", "all", "project", "global", "personal"]);
const OMP_WORKFLOW_SKILLS = new Set([
  "omp-delegate",
  "omp-experiment",
  "omp-ideate",
  "omp-plan",
  "omp-review",
  "omp-setup",
  "omp-survey",
  "omp-sync",
  "omp-write",
]);

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const homeDir = path.resolve(args.home ?? os.homedir());
  const sourceDir = path.resolve(args.source ?? path.join(repoRoot, "plugins", PLUGIN_NAME));
  const startDir = path.resolve(args.cwd ?? process.cwd());
  const projectRoot = args.projectRoot
    ? path.resolve(args.projectRoot)
    : await findProjectRoot(startDir, sourceDir);
  const scope = normalizeScope(args.scope ?? defaultScopeForCommand(args.command));
  validateScope(args.command, scope, args);

  const configs = {
    global: createScopeConfig({
      scope: "global",
      root: homeDir,
      pluginDir: args.pluginDir,
    }),
    project: createScopeConfig({
      scope: "project",
      root: projectRoot,
      pluginDir: args.pluginDir,
    }),
  };

  if (args.command === "install") {
    const config = configs[scope];
    await installPlugin({
      sourceDir,
      config,
      cleanLegacySkills: args.cleanLegacySkills,
      skipValidate: args.skipValidate,
    });
    return;
  }

  if (args.command === "upgrade") {
    const targets = await selectExistingTargets(scope, configs, sourceDir);
    if (targets.length === 0) {
      throw new Error(
        `No existing ${DISPLAY_NAME} installation was found for scope "${scope}". Use install --scope global or install --scope project --project-root <path> for a new installation.`,
      );
    }
    console.log(`Detected installation scope(s): ${targets.map((target) => target.scope).join(", ")}`);
    for (const config of targets) {
      await installPlugin({
        sourceDir,
        config,
        cleanLegacySkills: args.cleanLegacySkills,
        skipValidate: args.skipValidate,
      });
    }
    return;
  }

  if (args.command === "status") {
    const targets = selectStatusTargets(scope, configs);
    await printStatus({
      sourceDir,
      configs: targets,
      projectRoot,
    });
    return;
  }

  if (args.command === "uninstall") {
    const targets = await selectExistingTargets(scope, configs, sourceDir);
    if (targets.length === 0) {
      console.log(`No existing ${DISPLAY_NAME} installation was found for scope "${scope}".`);
      return;
    }
    for (const config of targets) {
      await rm(config.pluginDir, { recursive: true, force: true });
      console.log(`[${config.scope}] Removed plugin files from ${config.pluginDir}`);
    }
    return;
  }

  throw new Error(`Unsupported command: ${args.command}`);
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (!command || !["install", "upgrade", "status", "uninstall"].includes(command)) {
    throw new Error(
      "Usage: node scripts/manage-agy-plugin.mjs <install|upgrade|status|uninstall> [--scope <auto|all|project|global>] [--project-root <dir>] [--home <dir>] [--source <dir>] [--plugin-dir <dir>] [--cwd <dir>] [--clean-legacy-skills] [--no-clean-legacy-skills] [--skip-validate]",
    );
  }

  const parsed = {
    command,
    scope: null,
    projectRoot: null,
    home: null,
    source: null,
    pluginDir: null,
    cwd: null,
    cleanLegacySkills: true,
    skipValidate: false,
  };

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--scope") {
      parsed.scope = requireValue(rest, ++i, "--scope");
      continue;
    }
    if (arg === "--project-root") {
      parsed.projectRoot = requireValue(rest, ++i, "--project-root");
      continue;
    }
    if (arg === "--home") {
      parsed.home = requireValue(rest, ++i, "--home");
      continue;
    }
    if (arg === "--source") {
      parsed.source = requireValue(rest, ++i, "--source");
      continue;
    }
    if (arg === "--plugin-dir") {
      parsed.pluginDir = requireValue(rest, ++i, "--plugin-dir");
      continue;
    }
    if (arg === "--cwd") {
      parsed.cwd = requireValue(rest, ++i, "--cwd");
      continue;
    }
    if (arg === "--clean-legacy-skills") {
      parsed.cleanLegacySkills = true;
      continue;
    }
    if (arg === "--no-clean-legacy-skills") {
      parsed.cleanLegacySkills = false;
      continue;
    }
    if (arg === "--skip-validate") {
      parsed.skipValidate = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  return parsed;
}

function requireValue(argv, index, flag) {
  const value = argv[index];
  if (!value) throw new Error(`${flag} requires a value`);
  return value;
}

function defaultScopeForCommand(command) {
  if (command === "install" || command === "uninstall") return "global";
  if (command === "upgrade") return "auto";
  return "all";
}

function normalizeScope(scope) {
  const normalized = String(scope).toLowerCase();
  if (!SUPPORTED_SCOPES.has(normalized)) {
    throw new Error(`Unsupported scope: ${scope}. Expected auto, all, project, or global.`);
  }
  return normalized === "personal" ? "global" : normalized;
}

function validateScope(command, scope, args) {
  if (command === "install" && !["project", "global"].includes(scope)) {
    throw new Error("install requires --scope project or --scope global (default: global).");
  }
  if (args.pluginDir && ["auto", "all"].includes(scope)) {
    throw new Error("--plugin-dir requires an explicit --scope project or --scope global.");
  }
}

function createScopeConfig({ scope, root, pluginDir }) {
  const customizationRoot = scope === "global"
    ? path.join(root, ".gemini", "config")
    : path.join(root, ".agents");
  return {
    scope,
    root,
    customizationRoot,
    skillsDir: path.join(customizationRoot, "skills"),
    pluginDir: path.resolve(pluginDir ?? path.join(customizationRoot, "plugins", PLUGIN_NAME)),
  };
}

async function findProjectRoot(startDir, sourceDir) {
  let current = startDir;
  let gitRoot = null;
  while (true) {
    const candidatePluginDir = path.join(current, ".agents", "plugins", PLUGIN_NAME);
    const [pluginExists, pipelineExists, gitExists] = await Promise.all([
      pathExists(candidatePluginDir),
      pathExists(path.join(current, ".pipeline")),
      pathExists(path.join(current, ".git")),
    ]);
    if (pipelineExists || (pluginExists && !samePath(candidatePluginDir, sourceDir))) {
      return current;
    }
    if (!gitRoot && gitExists) {
      gitRoot = current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return gitRoot ?? startDir;
    }
    current = parent;
  }
}

function selectStatusTargets(scope, configs) {
  if (scope === "project" || scope === "global") return [configs[scope]];
  return [configs.project, configs.global];
}

async function selectExistingTargets(scope, configs, sourceDir) {
  const candidates = selectStatusTargets(scope, configs);
  const inspected = await Promise.all(
    candidates.map((config) => inspectInstallation(config, null, sourceDir)),
  );
  return inspected.filter((item) => item.detected).map((item) => item.config);
}

async function installPlugin({ sourceDir, config, cleanLegacySkills, skipValidate }) {
  const sourceManifestPath = path.join(sourceDir, "plugin.json");
  const sourceManifest = JSON.parse(await readFile(sourceManifestPath, "utf8"));

  if (samePath(sourceDir, config.pluginDir)) {
    console.log(`[${config.scope}] Using plugin source in place: ${config.pluginDir}`);
  } else {
    await rm(config.pluginDir, { recursive: true, force: true });
    await mkdir(path.dirname(config.pluginDir), { recursive: true });
    await cp(sourceDir, config.pluginDir, {
      recursive: true,
      force: true,
      dereference: true,
    });
    console.log(`[${config.scope}] Installed ${DISPLAY_NAME} ${sourceManifest.version} to ${config.pluginDir}`);
  }

  if (cleanLegacySkills) {
    const cleaned = await removeLegacyLooseOmpSymlinks(config.skillsDir);
    if (cleaned.length > 0) {
      console.log(
        `[${config.scope}] Cleaned ${cleaned.length} legacy loose omp-* skill symlink(s) from ${config.skillsDir}: ${cleaned.join(", ")}`,
      );
    }
  }

  const remainingShadowing = await findShadowingLooseSkills(config.skillsDir);
  if (remainingShadowing.length > 0) {
    console.log(
      `[${config.scope}] Note: standalone directory skill(s) in ${config.skillsDir} may shadow plugin skills: ${remainingShadowing.map((s) => s.name).join(", ")}`,
    );
  }

  if (!skipValidate) {
    const validation = tryValidateWithAgyCli(config.pluginDir);
    if (validation.ran) {
      if (!validation.ok) {
        throw new Error(`agy plugin validate failed for ${config.pluginDir}:\n${validation.output}`);
      }
      console.log(`[${config.scope}] Verified with "agy plugin validate --strict".`);
    }
  }
}

async function findShadowingLooseSkills(skillsDir) {
  if (!(await lstatExists(skillsDir))) return [];
  let names;
  try {
    names = await readdir(skillsDir);
  } catch {
    return [];
  }
  const matches = [];
  for (const name of names.sort()) {
    if (!OMP_WORKFLOW_SKILLS.has(name)) continue;
    const fullPath = path.join(skillsDir, name);
    try {
      const stat = await lstat(fullPath);
      const linkTarget = stat.isSymbolicLink() ? await readlink(fullPath) : null;
      const targetExists = await pathExists(fullPath);
      matches.push({
        name,
        path: fullPath,
        isSymlink: stat.isSymbolicLink(),
        linkTarget,
        dangling: stat.isSymbolicLink() && !targetExists,
      });
    } catch {}
  }
  return matches;
}

async function removeLegacyLooseOmpSymlinks(skillsDir) {
  const found = await findShadowingLooseSkills(skillsDir);
  const removed = [];
  for (const entry of found) {
    // Only auto-remove symlinks (e.g. old symlinks into Oh-my--paper/skills/omp-*);
    // never delete a user's hand-authored real directory without asking.
    if (entry.isSymlink) {
      await rm(entry.path, { recursive: true, force: true });
      removed.push(entry.name);
    }
  }
  return removed;
}

function tryValidateWithAgyCli(pluginDir) {
  try {
    const output = execFileSync("agy", ["plugin", "validate", pluginDir, "--strict"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { ran: true, ok: true, output: output.trim() };
  } catch (error) {
    if (error?.code === "ENOENT") {
      return { ran: false, ok: true, output: "" };
    }
    const stdout = typeof error?.stdout === "string" ? error.stdout : "";
    const stderr = typeof error?.stderr === "string" ? error.stderr : "";
    return { ran: true, ok: false, output: `${stdout}\n${stderr}`.trim() };
  }
}

async function printStatus({ sourceDir, configs, projectRoot }) {
  const sourceManifestPath = path.join(sourceDir, "plugin.json");
  const [sourceDirExists, sourceVersion] = await Promise.all([
    pathExists(sourceDir),
    readManifestVersion(sourceManifestPath),
  ]);

  const entries = await Promise.all(
    configs.map(async (config) => {
      const inspected = await inspectInstallation(config, sourceVersion, sourceDir);
      return [config.scope, inspected.publicStatus];
    }),
  );

  console.log(
    JSON.stringify(
      {
        source: {
          sourceDir,
          sourceDirExists,
          sourceManifestPath,
          sourceVersion,
        },
        projectRoot,
        scopes: Object.fromEntries(entries),
      },
      null,
      2,
    ),
  );
}

async function inspectInstallation(config, sourceVersion = null, sourceDir = null) {
  const pluginManifestPath = path.join(config.pluginDir, "plugin.json");
  const [pluginDirExists, installedVersion, shadowingLooseSkills] = await Promise.all([
    pathExists(config.pluginDir),
    readManifestVersion(pluginManifestPath),
    findShadowingLooseSkills(config.skillsDir),
  ]);
  const sourceCheckout = Boolean(sourceDir && samePath(config.pluginDir, sourceDir));
  const detected = pluginDirExists && !sourceCheckout;

  return {
    config,
    detected,
    publicStatus: {
      scope: config.scope,
      root: config.root,
      pluginDir: config.pluginDir,
      pluginDirExists,
      pluginManifestPath,
      installedVersion,
      sourceCheckout,
      detected,
      sourceVersion,
      upgradeRequired:
        detected && (!installedVersion || (Boolean(sourceVersion) && installedVersion !== sourceVersion)),
      shadowingLooseSkills,
    },
  };
}

async function readManifestVersion(manifestPath) {
  try {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    return typeof manifest.version === "string" ? manifest.version : null;
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function lstatExists(targetPath) {
  try {
    await lstat(targetPath);
    return true;
  } catch {
    return false;
  }
}

function samePath(a, b) {
  return path.resolve(a) === path.resolve(b);
}

main().catch((error) => {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
