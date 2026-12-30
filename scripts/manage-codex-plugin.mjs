#!/usr/bin/env node

import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { access, cp, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

const PLUGIN_NAME = "oh-my-paper-codex";
const DISPLAY_NAME = "Oh My Paper";
const DEFAULT_MARKETPLACE_NAME = "local-codex-plugins";
const DEFAULT_MARKETPLACE_DISPLAY_NAME = "Local Codex Plugins";
const SUPPORTED_SCOPES = new Set(["auto", "all", "project", "global", "personal"]);
const OMP_AGENT_TOMLS = [
  "omp_conductor.toml",
  "omp_experiment_driver.toml",
  "omp_literature_scout.toml",
  "omp_paper_writer.toml",
  "omp_reviewer.toml",
];
const OMP_HOOK_SIGNATURE = "oh-my-paper-codex/scripts/on-";
const CLIENT_INFO = {
  name: "oh-my-paper-installer",
  version: "1.3.0",
};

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

  const globalCodexDir = args.home
    ? path.join(homeDir, ".codex")
    : path.resolve(process.env.CODEX_HOME || path.join(homeDir, ".codex"));

  const configs = {
    global: createScopeConfig({
      scope: "global",
      root: homeDir,
      codexDir: globalCodexDir,
      pluginDir: args.pluginDir,
      marketplacePath: args.marketplace,
    }),
    project: createScopeConfig({
      scope: "project",
      root: projectRoot,
      codexDir: path.join(projectRoot, ".codex"),
      pluginDir: args.pluginDir,
      marketplacePath: args.marketplace,
    }),
  };

  if (args.command === "install") {
    const config = configs[scope];
    await installPlugin({ sourceDir, config, skipAppServer: args.skipAppServer });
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
      await installPlugin({ sourceDir, config, skipAppServer: args.skipAppServer });
    }
    return;
  }

  if (args.command === "status") {
    const targets = selectStatusTargets(scope, configs);
    await printStatus({
      sourceDir,
      configs: targets,
      cwd: projectRoot,
      skipAppServer: args.skipAppServer,
    });
    return;
  }

  if (args.command === "uninstall") {
    const targets = await selectExistingTargets(scope, configs, sourceDir);
    if (targets.length === 0) {
      console.log(`No existing ${DISPLAY_NAME} installation was found for scope "${scope}".`);
      return;
    }
    await uninstallPlugins({
      configs: targets,
      cwd: projectRoot,
      skipAppServer: args.skipAppServer,
    });
    return;
  }

  throw new Error(`Unsupported command: ${args.command}`);
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (!command || !["install", "upgrade", "status", "uninstall"].includes(command)) {
    throw new Error(
      "Usage: node scripts/manage-codex-plugin.mjs <install|upgrade|status|uninstall> [--scope <auto|all|project|global>] [--project-root <dir>] [--home <dir>] [--source <dir>] [--plugin-dir <dir>] [--marketplace <path>] [--cwd <dir>] [--skip-app-server]",
    );
  }

  const parsed = {
    command,
    scope: null,
    projectRoot: null,
    home: null,
    source: null,
    pluginDir: null,
    marketplace: null,
    cwd: null,
    skipAppServer: false,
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
    if (arg === "--marketplace") {
      parsed.marketplace = requireValue(rest, ++i, "--marketplace");
      continue;
    }
    if (arg === "--cwd") {
      parsed.cwd = requireValue(rest, ++i, "--cwd");
      continue;
    }
    if (arg === "--skip-app-server") {
      parsed.skipAppServer = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  return parsed;
}

function requireValue(argv, index, flag) {
  const value = argv[index];
  if (!value) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

function defaultScopeForCommand(command) {
  if (command === "install" || command === "uninstall") {
    return "global";
  }
  if (command === "upgrade") {
    return "auto";
  }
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
  if ((args.pluginDir || args.marketplace) && ["auto", "all"].includes(scope)) {
    throw new Error("--plugin-dir and --marketplace require an explicit --scope project or --scope global.");
  }
}

function createScopeConfig({ scope, root, codexDir, pluginDir, marketplacePath }) {
  const resolvedCodexDir = path.resolve(codexDir ?? path.join(root, ".codex"));
  return {
    scope,
    root,
    codexDir: resolvedCodexDir,
    agentsDir: path.join(resolvedCodexDir, "agents"),
    hooksPath: path.join(resolvedCodexDir, "hooks.json"),
    pluginDir: path.resolve(pluginDir ?? path.join(root, "plugins", PLUGIN_NAME)),
    marketplacePath: path.resolve(
      marketplacePath ?? path.join(root, ".agents", "plugins", "marketplace.json"),
    ),
  };
}

async function findProjectRoot(startDir, sourceDir) {
  let current = startDir;
  let gitRoot = null;
  while (true) {
    const pluginDir = path.join(current, "plugins", PLUGIN_NAME);
    const marketplacePath = path.join(current, ".agents", "plugins", "marketplace.json");
    const [pluginDirExists, marketplaceHasEntry, gitMarkerExists] = await Promise.all([
      pathExists(pluginDir),
      marketplaceContainsPlugin(marketplacePath),
      pathExists(path.join(current, ".git")),
    ]);
    if (marketplaceHasEntry || (pluginDirExists && !samePath(pluginDir, sourceDir))) {
      return current;
    }
    if (!gitRoot && gitMarkerExists) {
      gitRoot = current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return gitRoot ?? startDir;
    }
    current = parent;
  }
}

async function marketplaceContainsPlugin(marketplacePath) {
  try {
    const { marketplace } = await loadMarketplace(marketplacePath);
    return marketplace.plugins.some((plugin) => plugin?.name === PLUGIN_NAME);
  } catch {
    return false;
  }
}

function selectStatusTargets(scope, configs) {
  if (scope === "project" || scope === "global") {
    return [configs[scope]];
  }
  return [configs.project, configs.global];
}

async function selectExistingTargets(scope, configs, sourceDir) {
  const candidates = scope === "project" || scope === "global"
    ? [configs[scope]]
    : [configs.project, configs.global];
  const inspected = await Promise.all(candidates.map((config) => inspectInstallation(config, null, sourceDir)));
  return inspected.filter((status) => status.detected).map((status) => status.config);
}

async function installPlugin({ sourceDir, config, skipAppServer }) {
  const sourceManifestPath = path.join(sourceDir, ".codex-plugin", "plugin.json");
  const sourceManifest = JSON.parse(await readFile(sourceManifestPath, "utf8"));

  if (samePath(sourceDir, config.pluginDir)) {
    await realpath(path.join(sourceDir, "skills"));
    console.log(`[${config.scope}] Using plugin source in place: ${config.pluginDir}`);
  } else {
    await rm(config.pluginDir, { recursive: true, force: true });
    await mkdir(path.dirname(config.pluginDir), { recursive: true });
    await cp(sourceDir, config.pluginDir, { recursive: true, force: true, dereference: true });
    console.log(`[${config.scope}] Copied ${DISPLAY_NAME} ${sourceManifest.version} to ${config.pluginDir}`);
  }

  await installCodexNativeAgents(config);
  console.log(`[${config.scope}] Registered ${OMP_AGENT_TOMLS.length} native TOML subagents in ${config.agentsDir}`);

  await installCodexNativeHooks(config);
  console.log(`[${config.scope}] Registered Codex lifecycle hooks in ${config.hooksPath}`);

  const { marketplace } = await loadMarketplace(config.marketplacePath);
  marketplace.plugins = upsertPluginEntry(
    marketplace.plugins,
    marketplaceSourcePath(config.root, config.pluginDir),
  );
  await writeMarketplace(config.marketplacePath, marketplace);
  console.log(`[${config.scope}] Updated marketplace: ${config.marketplacePath}`);

  if (skipAppServer) {
    console.log(`[${config.scope}] Skipped Codex CLI/app-server registration.`);
    return;
  }

  const installResult = await tryInstallViaCodex(config, marketplace.name);
  if (installResult.ok) {
    console.log(`[${config.scope}] Installed and enabled "${DISPLAY_NAME}" in Codex (${installResult.method}).`);
    return;
  }

  console.log(`[${config.scope}] Codex auto-install skipped: ${installResult.reason}`);
  console.log('The plugin is registered. Run `codex plugin add oh-my-paper-codex@local-codex-plugins` or enable "Oh My Paper" from Codex.');
}

async function installCodexNativeAgents(config) {
  await mkdir(config.agentsDir, { recursive: true });
  const sourceAgentsDir = path.join(config.pluginDir, "agents");
  for (const tomlName of OMP_AGENT_TOMLS) {
    await cp(path.join(sourceAgentsDir, tomlName), path.join(config.agentsDir, tomlName), {
      force: true,
    });
  }
}

async function uninstallCodexNativeAgents(config) {
  if (!(await pathExists(config.agentsDir))) return;
  for (const tomlName of OMP_AGENT_TOMLS) {
    await rm(path.join(config.agentsDir, tomlName), { force: true });
  }
  try {
    const remaining = await readdir(config.agentsDir);
    if (remaining.length === 0) {
      await rm(config.agentsDir, { recursive: true, force: true });
    }
  } catch {}
}

function isOmpHookGroup(group) {
  if (!group || typeof group !== "object") return false;
  if (!Array.isArray(group.hooks) || group.hooks.length === 0) return false;
  return group.hooks.every(
    (h) => typeof h?.command === "string" && h.command.replace(/\\/g, "/").includes(OMP_HOOK_SIGNATURE),
  );
}

function buildOmpCodexHookEntries(pluginDir) {
  const scriptPath = (fileName) => path.join(pluginDir, "scripts", fileName).replace(/\\/g, "/");
  return {
    SessionStart: {
      hooks: [
        {
          type: "command",
          command: `node "${scriptPath("on-session-start.mjs")}"`,
          timeout: 10,
        },
      ],
    },
    PostToolUse: {
      matcher: "Bash|Write|Edit|apply_patch",
      hooks: [
        {
          type: "command",
          command: `node "${scriptPath("on-stage-transition.mjs")}"`,
          timeout: 10,
        },
      ],
    },
    Stop: {
      hooks: [
        {
          type: "command",
          command: `node "${scriptPath("on-task-complete.mjs")}"`,
          timeout: 15,
        },
      ],
    },
  };
}

async function loadCodexHooksFile(hooksPath) {
  try {
    const raw = await readFile(hooksPath, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`${hooksPath} must contain a JSON object.`);
    }
    return {
      exists: true,
      doc: {
        ...parsed,
        hooks:
          parsed.hooks && typeof parsed.hooks === "object" && !Array.isArray(parsed.hooks)
            ? { ...parsed.hooks }
            : {},
      },
    };
  } catch (error) {
    if (error?.code === "ENOENT") {
      return { exists: false, doc: { hooks: {} } };
    }
    throw error;
  }
}

async function installCodexNativeHooks(config) {
  const { doc } = await loadCodexHooksFile(config.hooksPath);
  const ompEntries = buildOmpCodexHookEntries(config.pluginDir);

  for (const [eventName, ompGroup] of Object.entries(ompEntries)) {
    const existingList = Array.isArray(doc.hooks[eventName]) ? doc.hooks[eventName] : [];
    const preserved = existingList.filter((group) => !isOmpHookGroup(group));
    doc.hooks[eventName] = [...preserved, ompGroup];
  }

  await mkdir(path.dirname(config.hooksPath), { recursive: true });
  const tempPath = `${config.hooksPath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  await rename(tempPath, config.hooksPath);
}

async function uninstallCodexNativeHooks(config) {
  const { exists, doc } = await loadCodexHooksFile(config.hooksPath);
  if (!exists) return;

  for (const eventName of Object.keys(doc.hooks)) {
    if (!Array.isArray(doc.hooks[eventName])) continue;
    const filtered = doc.hooks[eventName].filter((group) => !isOmpHookGroup(group));
    if (filtered.length > 0) {
      doc.hooks[eventName] = filtered;
    } else {
      delete doc.hooks[eventName];
    }
  }

  const extraTopKeys = Object.keys(doc).filter((k) => k !== "hooks");
  if (Object.keys(doc.hooks).length === 0 && extraTopKeys.length === 0) {
    await rm(config.hooksPath, { force: true });
    return;
  }

  const tempPath = `${config.hooksPath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  await rename(tempPath, config.hooksPath);
}

async function inspectNativeAgentsAndHooks(config) {
  const agentChecks = await Promise.all(
    OMP_AGENT_TOMLS.map(async (name) => ((await pathExists(path.join(config.agentsDir, name))) ? name : null)),
  );
  const installedAgents = agentChecks.filter(Boolean);
  const allAgentsInstalled = installedAgents.length === OMP_AGENT_TOMLS.length;

  let hooksRegistered = false;
  try {
    const { exists, doc } = await loadCodexHooksFile(config.hooksPath);
    if (exists) {
      hooksRegistered = ["SessionStart", "PostToolUse", "Stop"].every(
        (ev) => Array.isArray(doc.hooks[ev]) && doc.hooks[ev].some((group) => isOmpHookGroup(group)),
      );
    }
  } catch {
    hooksRegistered = false;
  }

  return { installedAgents, allAgentsInstalled, hooksRegistered };
}

async function uninstallPlugins({ configs, cwd, skipAppServer }) {
  let uninstallMessage = null;
  if (!skipAppServer) {
    const uninstallResult = await tryUninstallViaCodex(configs, cwd);
    uninstallMessage = uninstallResult.ok
      ? `Uninstalled "${DISPLAY_NAME}" from Codex.`
      : `Codex uninstall skipped: ${uninstallResult.reason}`;
  }

  for (const config of configs) {
    await uninstallCodexNativeAgents(config);
    await uninstallCodexNativeHooks(config);
    await rm(config.pluginDir, { recursive: true, force: true });
    const { marketplace, exists } = await loadMarketplace(config.marketplacePath);
    if (exists) {
      marketplace.plugins = marketplace.plugins.filter((plugin) => plugin?.name !== PLUGIN_NAME);
      await writeMarketplace(config.marketplacePath, marketplace);
    }
    console.log(`[${config.scope}] Removed plugin files, native TOML subagents, and lifecycle hooks for ${config.pluginDir}`);
    if (exists) {
      console.log(`[${config.scope}] Updated marketplace: ${config.marketplacePath}`);
    }
  }

  if (uninstallMessage) {
    console.log(uninstallMessage);
  }
}

async function printStatus({ sourceDir, configs, cwd, skipAppServer }) {
  const sourceManifestPath = path.join(sourceDir, ".codex-plugin", "plugin.json");
  const [sourceDirExists, sourceManifestVersion] = await Promise.all([
    pathExists(sourceDir),
    readManifestVersion(sourceManifestPath),
  ]);
  const scopeEntries = await Promise.all(
    configs.map(async (config) => {
      const status = await inspectInstallation(config, sourceManifestVersion, sourceDir);
      return [config.scope, status.publicStatus];
    }),
  );
  const scopes = Object.fromEntries(scopeEntries);

  if (skipAppServer) {
    console.log(
      JSON.stringify(
        {
          source: {
            sourceDir,
            sourceDirExists,
            sourceManifestPath,
            sourceVersion: sourceManifestVersion,
          },
          projectRoot: cwd,
          scopes,
          codexStatus: null,
          note: "Skipped Codex app-server checks.",
        },
        null,
        2,
      ),
    );
    return;
  }

  let codexStatus;
  try {
    codexStatus = await withCodexAppServer(async (client) => {
      const [homeList, cwdList] = await Promise.all([
        client.request("plugin/list", { forceRemoteSync: false }),
        client.request("plugin/list", { cwds: [cwd], forceRemoteSync: false }),
      ]);
      return {
        homeOnly: summarizePluginEntries(homeList),
        withProjectCwd: summarizePluginEntries(cwdList),
      };
    });
  } catch (error) {
    codexStatus = { error: formatError(error) };
  }

  console.log(
    JSON.stringify(
      {
        source: {
          sourceDir,
          sourceDirExists,
          sourceManifestPath,
          sourceVersion: sourceManifestVersion,
        },
        projectRoot: cwd,
        scopes,
        codexStatus,
      },
      null,
      2,
    ),
  );
}

async function inspectInstallation(config, sourceVersion = null, sourceDir = null) {
  const pluginManifestPath = path.join(config.pluginDir, ".codex-plugin", "plugin.json");
  const [pluginDirExists, installedVersion, marketplaceFileExists, nativeState] = await Promise.all([
    pathExists(config.pluginDir),
    readManifestVersion(pluginManifestPath),
    pathExists(config.marketplacePath),
    inspectNativeAgentsAndHooks(config),
  ]);
  const { marketplace, exists } = await loadMarketplace(config.marketplacePath);
  const marketplaceHasEntry = marketplace.plugins.some((plugin) => plugin?.name === PLUGIN_NAME);
  const sourceCheckout = Boolean(sourceDir && samePath(config.pluginDir, sourceDir) && !marketplaceHasEntry);
  const detected =
    marketplaceHasEntry ||
    (pluginDirExists && !sourceCheckout) ||
    nativeState.installedAgents.length > 0 ||
    nativeState.hooksRegistered;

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
      agentsDir: config.agentsDir,
      installedAgents: nativeState.installedAgents,
      allAgentsInstalled: nativeState.allAgentsInstalled,
      hooksPath: config.hooksPath,
      hooksRegistered: nativeState.hooksRegistered,
      marketplacePath: config.marketplacePath,
      marketplaceExists: exists && marketplaceFileExists,
      marketplaceHasEntry,
      sourceCheckout,
      detected,
      sourceVersion,
      upgradeRequired:
        detected &&
        (!pluginDirExists ||
          !marketplaceHasEntry ||
          !installedVersion ||
          (Boolean(sourceVersion) && installedVersion !== sourceVersion) ||
          !nativeState.allAgentsInstalled ||
          !nativeState.hooksRegistered),
    },
  };
}

async function readManifestVersion(manifestPath) {
  try {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    return typeof manifest.version === "string" ? manifest.version : null;
  } catch (error) {
    if (error?.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}

async function loadMarketplace(marketplacePath) {
  try {
    const raw = await readFile(marketplacePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Marketplace file must contain a JSON object.");
    }
    return {
      exists: true,
      marketplace: {
        name: typeof parsed.name === "string" && parsed.name ? parsed.name : DEFAULT_MARKETPLACE_NAME,
        interface:
          parsed.interface && typeof parsed.interface === "object" && !Array.isArray(parsed.interface)
            ? {
                ...parsed.interface,
                displayName:
                  typeof parsed.interface.displayName === "string" && parsed.interface.displayName
                    ? parsed.interface.displayName
                    : DEFAULT_MARKETPLACE_DISPLAY_NAME,
              }
            : { displayName: DEFAULT_MARKETPLACE_DISPLAY_NAME },
        plugins: Array.isArray(parsed.plugins) ? parsed.plugins : [],
      },
    };
  } catch (error) {
    if (error?.code !== "ENOENT") {
      throw error;
    }
    return {
      exists: false,
      marketplace: {
        name: DEFAULT_MARKETPLACE_NAME,
        interface: { displayName: DEFAULT_MARKETPLACE_DISPLAY_NAME },
        plugins: [],
      },
    };
  }
}

function summarizePluginEntries(listing) {
  const matches = [];
  for (const marketplace of listing?.marketplaces ?? []) {
    for (const plugin of marketplace?.plugins ?? []) {
      if (plugin?.name !== PLUGIN_NAME) {
        continue;
      }
      matches.push({
        marketplaceName: marketplace.name,
        marketplacePath: marketplace.path,
        pluginId: plugin.id,
        sourcePath: plugin.source?.path ?? null,
        installed: Boolean(plugin.installed),
      });
    }
  }
  return matches;
}

function upsertPluginEntry(plugins, sourcePath) {
  const nextPlugins = Array.isArray(plugins)
    ? plugins.filter((plugin) => plugin?.name !== PLUGIN_NAME)
    : [];
  nextPlugins.push({
    name: PLUGIN_NAME,
    source: {
      source: "local",
      path: sourcePath,
    },
    policy: {
      installation: "AVAILABLE",
      authentication: "ON_INSTALL",
    },
    category: "Productivity",
  });
  return nextPlugins;
}

function marketplaceSourcePath(root, pluginDir) {
  const relative = path.relative(root, pluginDir);
  if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) {
    return `./${relative.split(path.sep).join("/")}`;
  }
  if (!relative) {
    return ".";
  }
  return pluginDir.split(path.sep).join("/");
}

async function writeMarketplace(marketplacePath, marketplace) {
  await mkdir(path.dirname(marketplacePath), { recursive: true });
  const tempPath = `${marketplacePath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(marketplace, null, 2)}\n`, "utf8");
  await rename(tempPath, marketplacePath);
}

async function tryInstallViaCodex(config, marketplaceName = DEFAULT_MARKETPLACE_NAME) {
  const codexCommand = process.platform === "win32" ? "codex.cmd" : "codex";
  const pluginSpec = `${PLUGIN_NAME}@${marketplaceName}`;

  try {
    try {
      execFileSync(codexCommand, ["plugin", "remove", pluginSpec], {
        cwd: config.root,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch {}
    execFileSync(codexCommand, ["plugin", "add", pluginSpec], {
      cwd: config.root,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { ok: true, method: "codex plugin add" };
  } catch {}

  try {
    await withCodexAppServer(async (client) => {
      await client.request("plugin/install", {
        marketplacePath: config.marketplacePath,
        pluginName: PLUGIN_NAME,
        forceRemoteSync: false,
      });
    });
    return { ok: true, method: "codex app-server" };
  } catch (error) {
    return { ok: false, reason: formatError(error) };
  }
}

async function tryUninstallViaCodex(configs, cwd) {
  const codexCommand = process.platform === "win32" ? "codex.cmd" : "codex";
  let removedViaCli = false;

  for (const config of configs) {
    const { marketplace } = await loadMarketplace(config.marketplacePath);
    const spec = `${PLUGIN_NAME}@${marketplace.name || DEFAULT_MARKETPLACE_NAME}`;
    try {
      execFileSync(codexCommand, ["plugin", "remove", spec], {
        cwd: config.root,
        stdio: ["ignore", "pipe", "pipe"],
      });
      removedViaCli = true;
    } catch {}
  }
  if (removedViaCli) {
    return { ok: true };
  }

  try {
    const marketplacePaths = configs.map((c) => c.marketplacePath);
    const pluginIds = await withCodexAppServer(async (client) => {
      const listing = await client.request("plugin/list", { cwds: [cwd], forceRemoteSync: false });
      const installedPlugins = findInstalledPlugins(listing, marketplacePaths);
      for (const plugin of installedPlugins) {
        await client.request("plugin/uninstall", {
          pluginId: plugin.id,
          forceRemoteSync: false,
        });
      }
      return installedPlugins.map((plugin) => plugin.id);
    });

    if (pluginIds.length === 0) {
      return { ok: false, reason: "plugin was not installed in Codex" };
    }
    return { ok: true, pluginIds };
  } catch (error) {
    return { ok: false, reason: formatError(error) };
  }
}

function findInstalledPlugins(listing, marketplacePaths) {
  if (!listing || !Array.isArray(listing.marketplaces)) {
    return [];
  }
  const matches = new Map();
  for (const marketplace of listing.marketplaces) {
    if (!marketplace.path || !marketplacePaths.some((candidate) => samePath(candidate, marketplace.path))) {
      continue;
    }
    if (!Array.isArray(marketplace.plugins)) {
      continue;
    }
    for (const plugin of marketplace.plugins) {
      if (plugin?.name === PLUGIN_NAME && plugin.id && (plugin.installed || plugin.enabled)) {
        matches.set(plugin.id, plugin);
      }
    }
  }
  return [...matches.values()];
}

async function withCodexAppServer(run) {
  const codexCommand = process.platform === "win32" ? "codex.cmd" : "codex";
  const child = spawn(codexCommand, ["app-server"], {
    stdio: ["pipe", "pipe", "pipe"],
  });

  const requests = new Map();
  let nextId = 1;
  let stdoutBuffer = "";
  let stderrBuffer = "";
  let settled = false;

  const rejectAll = (error) => {
    for (const pending of requests.values()) {
      pending.reject(error);
    }
    requests.clear();
  };

  child.on("error", (error) => {
    rejectAll(error);
  });

  child.on("exit", (code, signal) => {
    if (settled) {
      return;
    }
    const exitError = new Error(
      code === 0
        ? "Codex app-server exited before responding."
        : `Codex app-server exited with code ${code ?? "unknown"}${signal ? ` (signal: ${signal})` : ""}. ${stderrBuffer}`.trim(),
    );
    rejectAll(exitError);
  });

  child.stderr.on("data", (chunk) => {
    stderrBuffer += chunk.toString();
  });

  child.stdout.on("data", (chunk) => {
    stdoutBuffer += chunk.toString();
    while (stdoutBuffer.includes("\n")) {
      const newlineIndex = stdoutBuffer.indexOf("\n");
      const line = stdoutBuffer.slice(0, newlineIndex).trim();
      stdoutBuffer = stdoutBuffer.slice(newlineIndex + 1);
      if (!line) {
        continue;
      }
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      if (!Object.prototype.hasOwnProperty.call(message, "id")) {
        continue;
      }
      const pending = requests.get(message.id);
      if (!pending) {
        continue;
      }
      requests.delete(message.id);
      if (message.error) {
        pending.reject(new Error(message.error.message ?? JSON.stringify(message.error)));
      } else {
        pending.resolve(message.result);
      }
    }
  });

  const client = {
    request(method, params) {
      return new Promise((resolve, reject) => {
        const id = nextId;
        nextId += 1;
        requests.set(id, { resolve, reject });
        child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
      });
    },
  };

  try {
    await client.request("initialize", {
      protocolVersion: 2,
      clientInfo: CLIENT_INFO,
    });
    const result = await run(client);
    settled = true;
    child.kill();
    return result;
  } catch (error) {
    settled = true;
    child.kill();
    throw error;
  }
}

function samePath(left, right) {
  const a = path.resolve(left);
  const b = path.resolve(right);
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function formatError(error) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return String(error);
}

async function pathExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

main().catch((error) => {
  console.error(`Error: ${formatError(error)}`);
  process.exit(1);
});
