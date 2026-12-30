#!/usr/bin/env node
/**
 * Unified Multi-CLI Plugin Manager for Oh My Paper (`agy`, `codex`, `claude`).
 *
 * Automatically detects:
 * - Installed CLIs (`agy`, `codex`, `claude`)
 * - Existing Oh My Paper plugins across global & project scopes
 * - Legacy upstream `LigphiDonk/Oh-my--paper` Claude Code installations (`omp@oh-my-paper` v1.0.0),
 *   migrating/overriding them cleanly to v1.3.0 while 100% preserving `.pipeline/` project memory.
 */
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { accessSync, constants as fsConstants } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { access, cp, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { migrateLegacyPipelineFiles } from "./lib/omp-pipeline.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

const UPSTREAM_COMMIT_SHA = "6baece9f13324c209592124ebc213289336f26c3";
const CLI_TARGETS = ["agy", "codex", "claude"];
const CLI_META = {
  agy: {
    id: "agy",
    binary: "agy",
    label: "Antigravity CLI (agy)",
    sourceManifest: path.join(repoRoot, "plugins", "oh-my-paper-agy", "plugin.json"),
  },
  codex: {
    id: "codex",
    binary: "codex",
    label: "Codex CLI (codex)",
    sourceManifest: path.join(repoRoot, "plugins", "oh-my-paper-codex", ".codex-plugin", "plugin.json"),
  },
  claude: {
    id: "claude",
    binary: "claude",
    label: "Claude Code (claude)",
    sourceManifest: path.join(repoRoot, "plugins", "oh-my-paper", ".claude-plugin", "plugin.json"),
  },
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const homeDir = path.resolve(args.home ?? os.homedir());
  const projectRoot = path.resolve(args.projectRoot ?? process.cwd());
  const envPath = args.binPath ?? process.env.PATH ?? "";

  const detections = await detectAllClis({ homeDir, projectRoot, envPath });

  if (args.command === "status") {
    const selected = resolveExplicitTargets(args.targets ?? "all", detections, "status");
    const statusReport = {
      scope: args.scope ?? "all",
      projectRoot,
      detectedClis: Object.fromEntries(
        CLI_TARGETS.map((id) => [
          id,
          {
            cliInstalled: detections[id].cliInstalled,
            cliVersion: detections[id].cliVersion,
            sourceVersion: detections[id].sourceVersion,
            pluginInstalledGlobal: detections[id].pluginInstalledGlobal,
            installedGlobalVersion: detections[id].installedGlobalVersion,
            pluginInstalledProject: detections[id].pluginInstalledProject,
            installedProjectVersion: detections[id].installedProjectVersion,
            upstreamLegacyDetected: Boolean(detections[id].upstreamLegacyDetected),
            upgradeAvailable: detections[id].upgradeAvailable,
          },
        ]),
      ),
      targets: {},
    };
    for (const id of selected) {
      statusReport.targets[id] = await getTargetStatus(id, { args, homeDir, projectRoot, detections });
    }
    console.log(JSON.stringify(statusReport, null, 2));
    return;
  }

  const scope = normalizeScope(args.scope ?? (args.command === "upgrade" ? "auto" : "global"));
  if (args.command === "install" && !["global", "project"].includes(scope)) {
    throw new Error("install requires --scope global or --scope project (default: global).");
  }

  let selectedTargets;
  if (args.targets) {
    selectedTargets = resolveExplicitTargets(args.targets, detections, args.command);
  } else if (canPromptInteractively(args)) {
    selectedTargets = await promptUserForTargets({
      command: args.command,
      scope,
      detections,
    });
    if (selectedTargets.length === 0) {
      console.log("操作已取消。");
      return;
    }
  } else {
    selectedTargets = resolveDefaultNonInteractiveTargets(args.command, detections);
  }

  if (selectedTargets.length === 0) {
    console.log("未找到需要处理的目标 CLI 或已安装插件。可通过 --targets agy,codex,claude 显式指定。");
    return;
  }

  console.log(`\n▶ 执行 ${args.command}（目标 CLI: ${selectedTargets.join(", ")} | 范围: ${scope}）\n`);

  for (const target of selectedTargets) {
    const info = detections[target];
    const hasExistingInScope =
      scope === "global"
        ? info.pluginInstalledGlobal
        : scope === "project"
          ? info.pluginInstalledProject
          : info.anyPluginInstalled;

    const effectiveAction =
      args.command === "upgrade" && !hasExistingInScope ? "install" : args.command;
    const effectiveScope =
      effectiveAction === "install" && (scope === "auto" || scope === "all") ? "global" : scope;

    if (args.command === "upgrade" && effectiveAction === "install") {
      console.log(
        `[${target}] 尚未检测到已安装插件，自动切换为首次安装（范围: ${effectiveScope}）...`,
      );
    }

    if (target === "agy") {
      runSubManager("manage-agy-plugin.mjs", effectiveAction, {
        scope: effectiveScope,
        homeDir: args.home,
        projectRoot: args.projectRoot,
        extraArgs: args.skipCliCalls ? ["--skip-validate"] : [],
      });
    } else if (target === "codex") {
      runSubManager("manage-codex-plugin.mjs", effectiveAction, {
        scope: effectiveScope,
        homeDir: args.home,
        projectRoot: args.projectRoot,
        extraArgs: args.skipCliCalls ? ["--skip-app-server"] : [],
      });
    } else if (target === "claude") {
      await manageClaudePlugin(effectiveAction, {
        scope: effectiveScope,
        homeDir,
        projectRoot,
        detection: info,
        envPath,
        skipCliCalls: args.skipCliCalls,
      });
    }
  }

  console.log("\n✅ Oh My Paper 插件操作已完成。所有既有科研项目的 .pipeline/ 状态与记忆均已完整保留。");
}

function parseArgs(argv) {
  let command = "install";
  let rest = argv;
  if (argv[0] && ["install", "upgrade", "status", "uninstall"].includes(argv[0])) {
    command = argv[0];
    rest = argv.slice(1);
  }

  const parsed = {
    command,
    scope: null,
    targets: null,
    projectRoot: null,
    home: null,
    binPath: null,
    yes: false,
    forceInteractive: false,
    skipCliCalls: false,
  };

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--scope") {
      parsed.scope = requireValue(rest, ++i, "--scope");
    } else if (arg === "--targets" || arg === "--target" || arg === "--cli") {
      parsed.targets = requireValue(rest, ++i, arg);
    } else if (arg === "--project-root") {
      parsed.projectRoot = requireValue(rest, ++i, "--project-root");
    } else if (arg === "--home") {
      parsed.home = requireValue(rest, ++i, "--home");
    } else if (arg === "--bin-path") {
      parsed.binPath = requireValue(rest, ++i, "--bin-path");
    } else if (arg === "-y" || arg === "--yes") {
      parsed.yes = true;
    } else if (arg === "--interactive") {
      parsed.forceInteractive = true;
    } else if (arg === "--skip-cli-calls" || arg === "--skip-app-server") {
      parsed.skipCliCalls = true;
    } else if (arg === "-h" || arg === "--help") {
      printHelp();
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return parsed;
}

function printHelp() {
  console.log(`Usage:
  node scripts/manage-plugins.mjs <install|upgrade|status|uninstall> [options]

Options:
  --scope <global|project|auto|all>         Installation scope (default: global for install/uninstall, auto for upgrade)
  --targets <auto|installed|detected|all|agy,codex,claude>
                                            Target CLIs without interactive prompt
  --project-root <dir>                      Target research project directory when using --scope project
  -y, --yes                                 Run non-interactively using default targets
`);
}

function requireValue(argv, index, flag) {
  const val = argv[index];
  if (val === undefined || val === "") throw new Error(`${flag} requires a value`);
  return val;
}

function normalizeScope(scope) {
  const s = String(scope).toLowerCase();
  if (s === "personal") return "global";
  if (!["global", "project", "auto", "all"].includes(s)) {
    throw new Error(`Unsupported scope: ${scope}`);
  }
  return s;
}

function canPromptInteractively(args) {
  if (args.yes) return false;
  if (args.forceInteractive) return true;
  return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

function resolveBinaryInPath(binaryName, envPath) {
  const dirs = String(envPath || "").split(path.delimiter).filter(Boolean);
  const exts = process.platform === "win32" ? [".cmd", ".exe", ".bat", ""] : [""];
  for (const dir of dirs) {
    for (const ext of exts) {
      const fullPath = path.join(dir, `${binaryName}${ext}`);
      try {
        accessSync(fullPath, process.platform === "win32" ? fsConstants.F_OK : fsConstants.X_OK);
        return fullPath;
      } catch {}
    }
  }
  return null;
}

function probeCliBinary(binaryName, envPath) {
  const resolved = resolveBinaryInPath(binaryName, envPath);
  if (!resolved) {
    return { installed: false, version: null };
  }
  try {
    const out = execFileSync(resolved, ["--version"], {
      env: { ...process.env, PATH: `${envPath}${path.delimiter}${process.env.PATH || ""}` },
      encoding: "utf8",
      timeout: 4000,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const firstLine = out.trim().split(/\r?\n/)[0]?.trim() || "detected";
    return { installed: true, version: firstLine };
  } catch {
    return { installed: true, version: "detected" };
  }
}

async function readJsonSafe(filePath) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    return null;
  }
}

async function readVersionSafe(manifestPath) {
  const parsed = await readJsonSafe(manifestPath);
  return typeof parsed?.version === "string" ? parsed.version : null;
}

async function inspectClaudeRegistry({ homeDir, projectRoot, sourceVersion }) {
  const globalMarketplaceDir = getClaudeMarketplaceDir("global", homeDir, projectRoot);
  const projectMarketplaceDir = getClaudeMarketplaceDir("project", homeDir, projectRoot);

  const [stagedGlobalVer, stagedProjectVer, knownMarketplaces, installedPlugins] = await Promise.all([
    readVersionSafe(path.join(globalMarketplaceDir, "plugins", "oh-my-paper", ".claude-plugin", "plugin.json")),
    readVersionSafe(path.join(projectMarketplaceDir, "plugins", "oh-my-paper", ".claude-plugin", "plugin.json")),
    readJsonSafe(path.join(homeDir, ".claude", "plugins", "known_marketplaces.json")),
    readJsonSafe(path.join(homeDir, ".claude", "plugins", "installed_plugins.json")),
  ]);

  const ompEntries = Array.isArray(installedPlugins?.plugins?.["omp@oh-my-paper"])
    ? installedPlugins.plugins["omp@oh-my-paper"]
    : [];
  const ohMyPaperMarketplace = knownMarketplaces?.["oh-my-paper"] ?? null;
  const marketplaceRepo = String(ohMyPaperMarketplace?.source?.repo ?? "");
  const isUpstreamMarketplace =
    /LigphiDonk\/Oh-my--paper/i.test(marketplaceRepo) ||
    (Boolean(ohMyPaperMarketplace) &&
      ohMyPaperMarketplace?.source?.path !== globalMarketplaceDir &&
      ohMyPaperMarketplace?.source?.path !== projectMarketplaceDir &&
      !stagedGlobalVer &&
      !stagedProjectVer);

  const userRegistryEntry = ompEntries.find((e) => e?.scope === "user");
  const projectRegistryEntry = ompEntries.find(
    (e) =>
      (e?.scope === "project" || e?.scope === "local") &&
      e?.projectPath &&
      samePath(e.projectPath, projectRoot),
  );

  const hasLegacyEntry = ompEntries.some(
    (e) => e?.gitCommitSha === UPSTREAM_COMMIT_SHA || (e?.version && e.version !== sourceVersion),
  );

  const upstreamLegacyDetected =
    isUpstreamMarketplace ||
    (!stagedGlobalVer && !stagedProjectVer && ompEntries.length > 0) ||
    (hasLegacyEntry && !stagedGlobalVer && !stagedProjectVer);

  // Effective installed versions: staged local marketplace wins when known_marketplaces points to it;
  // otherwise fall back to what Claude's installed_plugins.json reports (e.g. upstream v1.0.0!).
  const pointsToStagedGlobal =
    ohMyPaperMarketplace?.source?.path && samePath(ohMyPaperMarketplace.source.path, globalMarketplaceDir);
  const effectiveGlobalVer = pointsToStagedGlobal
    ? stagedGlobalVer
    : stagedGlobalVer ?? userRegistryEntry?.version ?? (isUpstreamMarketplace && ompEntries[0]?.version) ?? null;

  const effectiveProjectVer = stagedProjectVer ?? projectRegistryEntry?.version ?? null;

  return {
    effectiveGlobalVer,
    effectiveProjectVer,
    upstreamLegacyDetected,
    marketplaceSource: ohMyPaperMarketplace?.source ?? null,
    registryEntries: ompEntries,
  };
}

async function detectAllClis({ homeDir, projectRoot, envPath }) {
  const agyProbe = probeCliBinary("agy", envPath);
  const codexProbe = probeCliBinary("codex", envPath);
  const claudeProbe = probeCliBinary("claude", envPath);
  const isSourceRepo = samePath(projectRoot, repoRoot);

  const [
    agySourceVer,
    codexSourceVer,
    claudeSourceVer,
    agyGlobalVer,
    agyProjectVer,
    codexGlobalVer,
    codexProjectVer,
  ] = await Promise.all([
    readVersionSafe(CLI_META.agy.sourceManifest),
    readVersionSafe(CLI_META.codex.sourceManifest),
    readVersionSafe(CLI_META.claude.sourceManifest),
    readVersionSafe(path.join(homeDir, ".gemini", "config", "plugins", "oh-my-paper-agy", "plugin.json")),
    readVersionSafe(path.join(projectRoot, ".agents", "plugins", "oh-my-paper-agy", "plugin.json")),
    readVersionSafe(path.join(homeDir, "plugins", "oh-my-paper-codex", ".codex-plugin", "plugin.json")),
    isSourceRepo
      ? Promise.resolve(null)
      : readVersionSafe(path.join(projectRoot, "plugins", "oh-my-paper-codex", ".codex-plugin", "plugin.json")),
  ]);

  const claudeRegistry = await inspectClaudeRegistry({
    homeDir,
    projectRoot,
    sourceVersion: claudeSourceVer,
  });

  function buildInfo(probe, sourceVersion, globalVer, projectVer, extra = {}) {
    const pluginInstalledGlobal = Boolean(globalVer) || Boolean(extra.upstreamLegacyDetected);
    const pluginInstalledProject = Boolean(projectVer);
    const anyPluginInstalled = pluginInstalledGlobal || pluginInstalledProject;
    const upgradeAvailable =
      Boolean(extra.upstreamLegacyDetected) ||
      (Boolean(globalVer) && globalVer !== sourceVersion) ||
      (Boolean(projectVer) && projectVer !== sourceVersion);
    return {
      cliInstalled: probe.installed,
      cliVersion: probe.version,
      sourceVersion,
      pluginInstalledGlobal,
      installedGlobalVersion: globalVer,
      pluginInstalledProject,
      installedProjectVersion: projectVer,
      anyPluginInstalled,
      upgradeAvailable,
      ...extra,
    };
  }

  return {
    agy: buildInfo(agyProbe, agySourceVer, agyGlobalVer, agyProjectVer),
    codex: buildInfo(codexProbe, codexSourceVer, codexGlobalVer, codexProjectVer),
    claude: buildInfo(
      claudeProbe,
      claudeSourceVer,
      claudeRegistry.effectiveGlobalVer,
      claudeRegistry.effectiveProjectVer,
      {
        upstreamLegacyDetected: claudeRegistry.upstreamLegacyDetected,
        marketplaceSource: claudeRegistry.marketplaceSource,
        registryEntries: claudeRegistry.registryEntries,
      },
    ),
  };
}

function resolveDefaultNonInteractiveTargets(command, detections) {
  if (command === "uninstall") {
    return CLI_TARGETS.filter((id) => detections[id].anyPluginInstalled);
  }
  if (command === "upgrade") {
    const installed = CLI_TARGETS.filter((id) => detections[id].anyPluginInstalled);
    if (installed.length > 0) return installed;
    return CLI_TARGETS.filter((id) => detections[id].cliInstalled);
  }
  return CLI_TARGETS.filter((id) => detections[id].cliInstalled || detections[id].upstreamLegacyDetected);
}

function resolveExplicitTargets(rawSpec, detections, command = "install") {
  const spec = String(rawSpec).trim().toLowerCase();
  if (spec === "all") return [...CLI_TARGETS];
  if (spec === "installed") {
    return CLI_TARGETS.filter((id) => detections[id].anyPluginInstalled);
  }
  if (spec === "detected") {
    return CLI_TARGETS.filter(
      (id) => detections[id].cliInstalled || detections[id].anyPluginInstalled,
    );
  }
  if (spec === "auto") {
    return resolveDefaultNonInteractiveTargets(command, detections);
  }
  const parts = spec
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s === "claude-code" ? "claude" : s === "antigravity" ? "agy" : s));
  for (const p of parts) {
    if (!CLI_TARGETS.includes(p)) {
      throw new Error(
        `Unsupported CLI target "${p}". Expected agy, codex, claude, installed, detected, auto, or all.`,
      );
    }
  }
  return [...new Set(parts)];
}

function formatPluginStatusBadge(info) {
  if (info.upstreamLegacyDetected) {
    const verLabel = info.installedGlobalVersion ? ` v${info.installedGlobalVersion}` : "";
    return `检测到原版上游插件${verLabel} → 将无损覆盖至 v${info.sourceVersion} (保留 .pipeline/ 记忆)`;
  }
  const parts = [];
  if (info.pluginInstalledGlobal) {
    parts.push(
      `global v${info.installedGlobalVersion}${
        info.installedGlobalVersion !== info.sourceVersion ? ` → 可升 v${info.sourceVersion}` : " (最新)"
      }`,
    );
  }
  if (info.pluginInstalledProject) {
    parts.push(
      `project v${info.installedProjectVersion}${
        info.installedProjectVersion !== info.sourceVersion ? ` → 可升 v${info.sourceVersion}` : " (最新)"
      }`,
    );
  }
  if (parts.length === 0) {
    return info.cliInstalled ? `未安装插件 (可装 v${info.sourceVersion})` : "未安装插件";
  }
  return `已装插件: ${parts.join(", ")}`;
}

async function promptUserForTargets({ command, scope, detections }) {
  console.log(`\nOh My Paper v1.3.0 — 本机 CLI 与插件状态检测 (范围: ${scope})`);
  for (const id of CLI_TARGETS) {
    const info = detections[id];
    const cliTag = info.cliInstalled ? `[✓] CLI 已就绪 (${info.cliVersion})` : "[✗] CLI 未检测到";
    console.log(`  - ${CLI_META[id].label.padEnd(25)} : ${cliTag.padEnd(32)} | ${formatPluginStatusBadge(info)}`);
  }
  console.log("");

  const installedClis = CLI_TARGETS.filter((id) => detections[id].anyPluginInstalled);
  const detectedClis = CLI_TARGETS.filter(
    (id) => detections[id].cliInstalled || detections[id].upstreamLegacyDetected,
  );
  const newlyDetectedWithoutPlugin = detectedClis.filter((id) => !detections[id].anyPluginInstalled);

  if (command === "upgrade" && installedClis.length > 0 && newlyDetectedWithoutPlugin.length > 0) {
    const combined = [...new Set([...installedClis, ...newlyDetectedWithoutPlugin])];
    console.log("检测到你本机既有已装插件（或原版上游插件）的 CLI，也有新安装但尚未配置插件的 CLI：");
    console.log(
      `  1) 升级/覆盖已有插件 + 为新 CLI 一并补装 [推荐: 升级 ${installedClis.join(",")}; 补装 ${newlyDetectedWithoutPlugin.join(",")}]（保留全部 .pipeline/ 记忆）`,
    );
    console.log(`  2) 仅升级/覆盖已安装插件的 CLI [${installedClis.join(", ")}]`);
    console.log(`  3) Antigravity CLI (agy) — 已装则升级，未装则补装`);
    console.log(`  4) Codex CLI (codex) — 已装则升级，未装则补装`);
    console.log(`  5) Claude Code (claude) — 原版覆盖升级或补装`);
    console.log(`  6) 全部三个 CLI (agy + codex + claude，已装升级、未装预置)`);
    console.log(`  0) 取消`);

    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = (await rl.question("\n请输入选项编号（支持多选如 3,4；直接回车默认选 1）: ")).trim();
      if (answer === "0" || answer.toLowerCase() === "q" || answer.toLowerCase() === "n") return [];
      if (answer === "" || answer === "1") return combined;
      if (answer === "2") return installedClis;
      if (answer === "6" || answer.toLowerCase() === "all") return [...CLI_TARGETS];
      const map = { "3": "agy", "4": "codex", "5": "claude", agy: "agy", codex: "codex", claude: "claude" };
      const chosen = [];
      for (const token of answer.split(/[\s,]+/).filter(Boolean)) {
        if (token === "1") chosen.push(...combined);
        else if (token === "2") chosen.push(...installedClis);
        else if (token === "6") chosen.push(...CLI_TARGETS);
        else if (map[token.toLowerCase()]) chosen.push(map[token.toLowerCase()]);
        else throw new Error(`无效的选项: "${token}"`);
      }
      return [...new Set(chosen)];
    } finally {
      rl.close();
    }
  }

  const recommended =
    command === "uninstall"
      ? installedClis
      : command === "upgrade"
        ? installedClis.length > 0
          ? installedClis
          : detectedClis
        : detectedClis;

  const verb = command === "install" ? "安装/覆盖升级" : command === "upgrade" ? "升级" : "卸载";
  let recLabel;
  if (command === "upgrade" && installedClis.length === 0 && detectedClis.length > 0) {
    recLabel = `尚未安装旧版插件，直接为已检测到的 CLI 执行首次安装 [推荐: ${detectedClis.join(", ")}]`;
  } else if (recommended.length > 0) {
    recLabel = `${verb}全部已${command === "install" ? "检测到的 CLI" : "安装插件的 CLI"} [推荐: ${recommended.join(", ")}]${
      command === "install" ? "（保留既有 .pipeline/ 记忆，后续切换 CLI 无需重装）" : ""
    }`;
  } else {
    recLabel = `${verb}全部三个 CLI (agy + codex + claude)`;
  }

  console.log(`请选择要${verb}的目标 CLI（所有已装 CLI 均自动共享同一项目的 .pipeline/ 记忆）：`);
  console.log(`  1) ${recLabel}`);
  console.log(`  2) 仅 Antigravity CLI (agy)`);
  console.log(`  3) 仅 Codex CLI (codex)`);
  console.log(`  4) 仅 Claude Code (claude)`);
  console.log(`  5) 全部三个 CLI (agy + codex + claude${command !== "uninstall" ? "，含预置安装" : ""})`);
  console.log(`  0) 取消`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const answer = (await rl.question("\n请输入选项编号（支持多选如 2,3；直接回车默认选 1）: ")).trim();
    if (answer === "0" || answer.toLowerCase() === "q" || answer.toLowerCase() === "n") {
      return [];
    }
    if (answer === "" || answer === "1") {
      return recommended.length > 0 ? recommended : [...CLI_TARGETS];
    }
    if (answer === "5" || answer.toLowerCase() === "all") {
      return [...CLI_TARGETS];
    }

    const map = { "2": "agy", "3": "codex", "4": "claude", agy: "agy", codex: "codex", claude: "claude" };
    const chosen = [];
    for (const token of answer.split(/[\s,]+/).filter(Boolean)) {
      if (token === "1") {
        chosen.push(...(recommended.length > 0 ? recommended : CLI_TARGETS));
      } else if (token === "5") {
        chosen.push(...CLI_TARGETS);
      } else if (map[token.toLowerCase()]) {
        chosen.push(map[token.toLowerCase()]);
      } else {
        throw new Error(`无效的选项: "${token}"`);
      }
    }
    return [...new Set(chosen)];
  } finally {
    rl.close();
  }
}

function runSubManager(scriptName, command, { scope, homeDir, projectRoot, extraArgs = [] }) {
  const cliArgs = [path.join(repoRoot, "scripts", scriptName), command, "--scope", scope];
  if (homeDir) cliArgs.push("--home", path.resolve(homeDir));
  if (projectRoot) cliArgs.push("--project-root", path.resolve(projectRoot));
  cliArgs.push(...extraArgs);

  execFileSync(process.execPath, cliArgs, {
    cwd: repoRoot,
    stdio: "inherit",
  });
}

async function getTargetStatus(target, { args, homeDir, projectRoot, detections }) {
  if (target === "agy" || target === "codex") {
    const script = target === "agy" ? "manage-agy-plugin.mjs" : "manage-codex-plugin.mjs";
    const cliArgs = [
      path.join(repoRoot, "scripts", script),
      "status",
      "--scope",
      args.scope ?? "all",
      "--home",
      homeDir,
      "--project-root",
      projectRoot,
    ];
    if (target === "codex") cliArgs.push("--skip-app-server");
    const out = execFileSync(process.execPath, cliArgs, { cwd: repoRoot, encoding: "utf8" });
    return JSON.parse(out);
  }

  return {
    upstreamLegacyDetected: detections.claude.upstreamLegacyDetected,
    marketplaceSource: detections.claude.marketplaceSource,
    registryEntries: detections.claude.registryEntries,
    scopes: {
      global: {
        marketplaceDir: getClaudeMarketplaceDir("global", homeDir, projectRoot),
        installedVersion: detections.claude.installedGlobalVersion,
      },
      project: {
        marketplaceDir: getClaudeMarketplaceDir("project", homeDir, projectRoot),
        installedVersion: detections.claude.installedProjectVersion,
      },
    },
  };
}

function getClaudeMarketplaceDir(scope, homeDir, projectRoot) {
  return scope === "project"
    ? path.join(projectRoot, ".claude", "oh-my-paper-marketplace")
    : path.join(homeDir, ".claude", "oh-my-paper-marketplace");
}

/**
 * Safely migrate legacy upstream Claude project settings without EVER touching `.pipeline/` data:
 * 1) Removes ONLY the duplicate `${CLAUDE_PLUGIN_ROOT}/scripts/on-session-start.mjs` hook that upstream
 *    `/omp:setup` injected into `<dir>/.claude/settings.json` (preserving all permissions & user hooks).
 * 2) Losslessly mirrors `<dir>/.pipeline/docs/result_summary.md` -> `<dir>/.pipeline/memory/result_summary.md`
 *    when the canonical memory summary is missing.
 */
async function migrateLegacyClaudeProjectDir(dir) {
  if (!dir || !(await pathExists(dir))) return;

  const pipelineDir = path.join(dir, ".pipeline");
  if (await pathExists(pipelineDir)) {
    const mirrored = await migrateLegacyPipelineFiles(pipelineDir);
    if (mirrored) {
      console.log(
        `[claude] Losslessly mirrored legacy .pipeline/docs/result_summary.md -> .pipeline/memory/result_summary.md in ${dir}`,
      );
    }
  }

  const settingsPath = path.join(dir, ".claude", "settings.json");
  const settings = await readJsonSafe(settingsPath);
  if (settings && Array.isArray(settings?.hooks?.SessionStart)) {
    const beforeLen = settings.hooks.SessionStart.length;
    settings.hooks.SessionStart = settings.hooks.SessionStart.filter((group) => {
      if (!Array.isArray(group?.hooks)) return true;
      const isLegacyOmpHook = group.hooks.every(
        (h) => typeof h?.command === "string" && h.command.includes("CLAUDE_PLUGIN_ROOT") && h.command.includes("on-session-start.mjs"),
      );
      return !isLegacyOmpHook;
    });
    if (settings.hooks.SessionStart.length !== beforeLen) {
      if (settings.hooks.SessionStart.length === 0) {
        delete settings.hooks.SessionStart;
      }
      if (settings.hooks && Object.keys(settings.hooks).length === 0) {
        delete settings.hooks;
      }
      const tmp = `${settingsPath}.tmp`;
      await writeFile(tmp, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
      await rename(tmp, settingsPath);
      console.log(`[claude] Deduplicated legacy SessionStart hook in ${settingsPath} (preserved user settings).`);
    }
  }
}

/**
 * Sync `~/.claude/plugins/known_marketplaces.json` so any upstream `LigphiDonk/Oh-my--paper`
 * entry for `"oh-my-paper"` points cleanly to our local staged marketplace directory,
 * even when `--skip-cli-calls` is used or before Claude CLI refreshes its cache.
 */
async function pointClaudeKnownMarketplaceToLocal(homeDir, destMarketplace) {
  const knownPath = path.join(homeDir, ".claude", "plugins", "known_marketplaces.json");
  const known = await readJsonSafe(knownPath);
  if (!known || typeof known !== "object" || Array.isArray(known)) return false;
  if (!known["oh-my-paper"]) return false;

  const prevRepo = known["oh-my-paper"]?.source?.repo;
  known["oh-my-paper"] = {
    source: {
      source: "directory",
      path: destMarketplace,
    },
    installLocation: destMarketplace,
    lastUpdated: new Date().toISOString(),
  };
  const tmp = `${knownPath}.tmp`;
  await writeFile(tmp, `${JSON.stringify(known, null, 2)}\n`, "utf8");
  await rename(tmp, knownPath);
  return Boolean(prevRepo);
}

async function manageClaudePlugin(command, { scope, homeDir, projectRoot, detection, envPath, skipCliCalls }) {
  const sourcePluginDir = path.join(repoRoot, "plugins", "oh-my-paper");
  const sourceMarketplaceJson = path.join(repoRoot, ".claude-plugin", "marketplace.json");
  const cliInstalled = detection.cliInstalled;
  const registryEntries = Array.isArray(detection.registryEntries) ? detection.registryEntries : [];

  const candidateScopes =
    scope === "project" || scope === "global"
      ? [scope]
      : ["project", "global"];

  if (command === "install" || command === "upgrade") {
    if (detection.upstreamLegacyDetected) {
      console.log(
        "[claude] Detected original upstream omp@oh-my-paper installation — overriding plugin in place while preserving all .pipeline/ research memory...",
      );
    }

    const targetScopes = [];
    if (command === "install") {
      targetScopes.push(scope);
    } else {
      for (const sc of candidateScopes) {
        const dir = getClaudeMarketplaceDir(sc, homeDir, projectRoot);
        if (await pathExists(path.join(dir, "plugins", "oh-my-paper", ".claude-plugin", "plugin.json"))) {
          targetScopes.push(sc);
        }
      }
      if (targetScopes.length === 0) {
        targetScopes.push("global");
      }
    }

    for (const sc of targetScopes) {
      const destMarketplace = getClaudeMarketplaceDir(sc, homeDir, projectRoot);
      const destPlugin = path.join(destMarketplace, "plugins", "oh-my-paper");
      await rm(destMarketplace, { recursive: true, force: true });
      await mkdir(path.join(destMarketplace, ".claude-plugin"), { recursive: true });
      await mkdir(path.join(destMarketplace, "plugins"), { recursive: true });
      await cp(sourceMarketplaceJson, path.join(destMarketplace, ".claude-plugin", "marketplace.json"));
      await cp(sourcePluginDir, destPlugin, { recursive: true, force: true, dereference: true });

      const manifest = JSON.parse(
        await readFile(path.join(destPlugin, ".claude-plugin", "plugin.json"), "utf8"),
      );
      console.log(`[${sc}] Staged self-contained Claude Code plugin ${manifest.version} at ${destMarketplace}`);

      if (sc === "global") {
        const replacedUpstream = await pointClaudeKnownMarketplaceToLocal(homeDir, destMarketplace);
        if (replacedUpstream) {
          console.log(`[${sc}] Redirected Claude marketplace "oh-my-paper" from upstream GitHub to ${destMarketplace}`);
        }
      }

      // Safely deduplicate legacy project settings & mirror legacy docs/result_summary.md without touching .pipeline/ memory
      const dirsToCheck = new Set([projectRoot]);
      for (const entry of registryEntries) {
        if (typeof entry?.projectPath === "string" && entry.projectPath) {
          dirsToCheck.add(entry.projectPath);
        }
      }
      for (const dir of dirsToCheck) {
        if (!samePath(dir, repoRoot)) {
          await migrateLegacyClaudeProjectDir(dir);
        }
      }

      if (!skipCliCalls && cliInstalled) {
        const claudeBin = resolveBinaryInPath("claude", envPath) || "claude";
        const execEnv = { ...process.env, PATH: `${envPath}${path.delimiter}${process.env.PATH || ""}` };
        try {
          try {
            execFileSync(claudeBin, ["plugin", "marketplace", "add", destMarketplace], {
              cwd: sc === "project" ? projectRoot : homeDir,
              env: execEnv,
              stdio: ["ignore", "pipe", "pipe"],
            });
          } catch {
            try {
              execFileSync(claudeBin, ["plugin", "marketplace", "remove", "oh-my-paper"], {
                cwd: homeDir,
                env: execEnv,
                stdio: ["ignore", "pipe", "pipe"],
              });
            } catch {}
            execFileSync(claudeBin, ["plugin", "marketplace", "add", destMarketplace], {
              cwd: sc === "project" ? projectRoot : homeDir,
              env: execEnv,
              stdio: ["ignore", "pipe", "pipe"],
            });
          }

          const claudeScope = sc === "project" ? "project" : "user";
          execFileSync(claudeBin, ["plugin", "install", "omp@oh-my-paper", "--scope", claudeScope, "-y"], {
            cwd: sc === "project" ? projectRoot : homeDir,
            env: execEnv,
            stdio: ["ignore", "pipe", "pipe"],
          });
          try {
            execFileSync(claudeBin, ["plugin", "update", "omp@oh-my-paper", "--scope", claudeScope, "-y"], {
              cwd: sc === "project" ? projectRoot : homeDir,
              env: execEnv,
              stdio: ["ignore", "pipe", "pipe"],
            });
          } catch {}

          // Also refresh any pre-existing local/project-scoped upstream installations so no project stays pinned on v1.0.0
          for (const entry of registryEntries) {
            if (
              (entry?.scope === "local" || entry?.scope === "project") &&
              entry?.projectPath &&
              (await pathExists(entry.projectPath))
            ) {
              try {
                execFileSync(claudeBin, ["plugin", "update", "omp@oh-my-paper", "--scope", entry.scope, "-y"], {
                  cwd: entry.projectPath,
                  env: execEnv,
                  stdio: ["ignore", "pipe", "pipe"],
                });
              } catch {}
            }
          }

          console.log(`[${sc}] Registered and activated omp@oh-my-paper v${manifest.version} in Claude Code.`);
        } catch {
          console.log(
            `[${sc}] Staged Claude marketplace. Inside Claude Code, run:\n  /plugin marketplace add ${destMarketplace}\n  /plugin install omp@oh-my-paper`,
          );
        }
      } else if (!cliInstalled) {
        console.log(
          `[${sc}] Pre-staged Claude Code plugin files. Once Claude Code is installed, run:\n  claude plugin marketplace add "${destMarketplace}"\n  claude plugin install omp@oh-my-paper`,
        );
      }
    }
    return;
  }

  if (command === "uninstall") {
    for (const sc of candidateScopes) {
      const destMarketplace = getClaudeMarketplaceDir(sc, homeDir, projectRoot);
      if (!(await pathExists(destMarketplace)) && registryEntries.length === 0) continue;
      if (!skipCliCalls && cliInstalled) {
        const claudeBin = resolveBinaryInPath("claude", envPath) || "claude";
        try {
          execFileSync(claudeBin, ["plugin", "uninstall", "omp@oh-my-paper", "--keep-data"], {
            cwd: sc === "project" ? projectRoot : homeDir,
            env: { ...process.env, PATH: `${envPath}${path.delimiter}${process.env.PATH || ""}` },
            stdio: ["ignore", "pipe", "pipe"],
          });
        } catch {}
      }
      await rm(destMarketplace, { recursive: true, force: true });
      console.log(`[${sc}] Removed staged Claude Code plugin from ${destMarketplace}`);
    }
  }
}

function samePath(left, right) {
  const a = path.resolve(left);
  const b = path.resolve(right);
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b;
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
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
