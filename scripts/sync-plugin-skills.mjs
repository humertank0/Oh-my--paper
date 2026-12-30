#!/usr/bin/env node
// Synchronizes:
// 1. Shared domain skill symlinks (../../../skills/<id>) into oh-my-paper-codex and oh-my-paper-agy
// 2. Shared omp-pipeline.mjs symlink into all 3 plugin scripts/ folders
// 3. plugins/oh-my-paper-codex/commands/omp-<name>.md derived from skills/omp-<name>/SKILL.md
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sharedSkillsDir = path.join(repoRoot, "skills");
const sharedHelperRelFromPluginScripts = path.join("..", "..", "..", "scripts", "lib", "omp-pipeline.mjs");

const SKILL_MERGE_PLUGINS = new Set([
  "oh-my-paper-codex",
  "oh-my-paper-agy",
]);

const TARGET_PLUGINS = [
  "oh-my-paper",
  "oh-my-paper-codex",
  "oh-my-paper-agy",
];

function getSharedDomainSkillIds() {
  return readdirSync(sharedSkillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => {
      if (name.startsWith("omp-")) {
        throw new Error(`Host-specific workflow skill "${name}" must not live in shared top-level skills/.`);
      }
      return existsSync(path.join(sharedSkillsDir, name, "SKILL.md"));
    })
    .sort();
}

function deriveCodexCommandMarkdown(skillMarkdown) {
  const normalized = skillMarkdown.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) return normalized;
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) return normalized;
  const frontmatterLines = normalized
    .slice(4, endIdx)
    .split("\n")
    .filter((line) => !/^name:\s*/.test(line));
  const body = normalized.slice(endIdx + 5);
  return `---\n${frontmatterLines.join("\n")}\n---\n${body}`;
}

function syncCodexCommands(pluginDir, checkOnly, issues) {
  const skillsDir = path.join(pluginDir, "skills");
  const commandsDir = path.join(pluginDir, "commands");
  if (!existsSync(skillsDir)) return;
  if (!checkOnly) {
    mkdirSync(commandsDir, { recursive: true });
  }

  const ompSkills = readdirSync(skillsDir)
    .filter((name) => name.startsWith("omp-") && existsSync(path.join(skillsDir, name, "SKILL.md")))
    .sort();

  for (const name of ompSkills) {
    const skillText = readFileSync(path.join(skillsDir, name, "SKILL.md"), "utf8");
    const expectedCmd = deriveCodexCommandMarkdown(skillText);
    const cmdPath = path.join(commandsDir, `${name}.md`);
    const currentCmd = existsSync(cmdPath) ? readFileSync(cmdPath, "utf8") : null;
    if (currentCmd !== expectedCmd) {
      if (checkOnly) {
        issues.push(`oh-my-paper-codex/commands/${name}.md is out of sync with skills/${name}/SKILL.md`);
      } else {
        writeFileSync(cmdPath, expectedCmd, "utf8");
      }
    }
  }
}

function syncPlugin(pluginName, domainSkills, checkOnly) {
  const pluginDir = path.join(repoRoot, "plugins", pluginName);
  if (!existsSync(pluginDir)) return { skipped: true, pluginName };

  const pluginSkillsDir = path.join(pluginDir, "skills");
  const issues = [];

  if (SKILL_MERGE_PLUGINS.has(pluginName)) {
    if (existsSync(pluginSkillsDir) && lstatSync(pluginSkillsDir).isSymbolicLink()) {
      if (checkOnly) {
        issues.push(`${pluginName}/skills is still a single directory symlink instead of a per-skill merged directory`);
        return { skipped: false, pluginName, issues };
      }
      rmSync(pluginSkillsDir, { force: true });
    }
    if (!checkOnly) {
      mkdirSync(pluginSkillsDir, { recursive: true });
    }

    const domainSet = new Set(domainSkills);

    if (existsSync(pluginSkillsDir)) {
      for (const entry of readdirSync(pluginSkillsDir)) {
        if (entry.startsWith("omp-")) continue;
        const entryPath = path.join(pluginSkillsDir, entry);
        const stat = lstatSync(entryPath);
        if (stat.isSymbolicLink() && !domainSet.has(entry)) {
          if (checkOnly) {
            issues.push(`${pluginName}/skills/${entry} points to a removed shared skill`);
          } else {
            rmSync(entryPath, { force: true });
          }
        }
      }
    }

    for (const skillId of domainSkills) {
      const linkPath = path.join(pluginSkillsDir, skillId);
      const expectedTarget = path.join("..", "..", "..", "skills", skillId);
      const exists = existsSync(linkPath) || (() => {
        try {
          lstatSync(linkPath);
          return true;
        } catch {
          return false;
        }
      })();

      if (!exists) {
        if (checkOnly) {
          issues.push(`${pluginName}/skills/${skillId} is missing`);
        } else {
          symlinkSync(expectedTarget, linkPath, "dir");
        }
        continue;
      }

      const stat = lstatSync(linkPath);
      if (!stat.isSymbolicLink() || readlinkSync(linkPath) !== expectedTarget) {
        if (checkOnly) {
          issues.push(`${pluginName}/skills/${skillId} is not linked to ${expectedTarget}`);
        } else {
          rmSync(linkPath, { recursive: true, force: true });
          symlinkSync(expectedTarget, linkPath, "dir");
        }
      }
    }
  }

  if (pluginName === "oh-my-paper-codex") {
    syncCodexCommands(pluginDir, checkOnly, issues);
  }

  const pluginScriptsDir = path.join(pluginDir, "scripts");
  if (!checkOnly) {
    mkdirSync(pluginScriptsDir, { recursive: true });
  }
  const helperLinkPath = path.join(pluginScriptsDir, "omp-pipeline.mjs");
  const helperExists = (() => {
    try {
      lstatSync(helperLinkPath);
      return true;
    } catch {
      return false;
    }
  })();

  if (
    !helperExists ||
    !lstatSync(helperLinkPath).isSymbolicLink() ||
    readlinkSync(helperLinkPath) !== sharedHelperRelFromPluginScripts
  ) {
    if (checkOnly) {
      issues.push(`${pluginName}/scripts/omp-pipeline.mjs is not linked to ${sharedHelperRelFromPluginScripts}`);
    } else {
      rmSync(helperLinkPath, { recursive: true, force: true });
      symlinkSync(sharedHelperRelFromPluginScripts, helperLinkPath, "file");
    }
  }

  return { skipped: false, pluginName, issues };
}

const mode = process.argv[2] || "sync";
if (!["sync", "check"].includes(mode)) {
  throw new Error("Usage: node scripts/sync-plugin-skills.mjs [sync|check]");
}

const checkOnly = mode === "check";
const domainSkills = getSharedDomainSkillIds();
const results = TARGET_PLUGINS.map((name) => syncPlugin(name, domainSkills, checkOnly));
const allIssues = results.flatMap((r) => r.issues || []);

if (allIssues.length > 0) {
  for (const issue of allIssues) {
    console.error(`- ${issue}`);
  }
  process.exit(1);
}

const activePlugins = results.filter((r) => !r.skipped).map((r) => r.pluginName);
console.log(
  `${checkOnly ? "Verified" : "Synced"} ${domainSkills.length} shared domain skills + omp-pipeline helper across: ${activePlugins.join(", ")}`,
);
