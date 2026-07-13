#!/usr/bin/env node
import { access, readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const plugin = path.join(root, "plugins", "oh-my-paper-codex");
const expectedCommands = [
  "omp-delegate", "omp-experiment", "omp-ideate", "omp-plan", "omp-review",
  "omp-setup", "omp-survey", "omp-sync", "omp-write",
];

const requiredSkillRefs = {
  "omp-experiment": ["inno-experiment-dev"],
  "omp-ideate": ["inno-idea-generation", "inno-idea-eval"],
  "omp-review": ["inno-paper-reviewer"],
  "omp-survey": ["literature-pdf-ocr-library", "inno-deep-research"],
  "omp-write": ["inno-paper-writing", "inno-figure-gen", "inno-reference-audit"],
};

const manifest = JSON.parse(await readFile(path.join(plugin, ".codex-plugin", "plugin.json"), "utf8"));
if (manifest.name !== "oh-my-paper-codex") throw new Error("Unexpected plugin name");
if (manifest.version !== "1.2.0") throw new Error(`Unexpected plugin version: ${manifest.version}`);
if (manifest.author?.name !== "humertank0") throw new Error("Unexpected plugin owner");
if (manifest.repository !== "https://github.com/humertank0/Oh-my--paper") {
  throw new Error(`Unexpected plugin repository: ${manifest.repository}`);
}

const commandFiles = (await readdir(path.join(plugin, "commands")))
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.slice(0, -3))
  .sort();
if (JSON.stringify(commandFiles) !== JSON.stringify(expectedCommands)) {
  throw new Error(`Command set mismatch: ${commandFiles.join(", ")}`);
}
for (const name of expectedCommands) {
  const source = await readFile(path.join(plugin, "commands", `${name}.md`), "utf8");
  if (!source.includes(`# $${name}`)) throw new Error(`${name} is missing its Codex skill-command heading`);
  if (source.includes("/omp-")) throw new Error(`${name} advertises unsupported /omp-* syntax`);
  if (source.includes("AskUserQuestion")) throw new Error(`${name} still references Claude AskUserQuestion`);
  if (!source.includes("普通文本问题继续交互") || !source.includes("不要中止工作流")) {
    throw new Error(`${name} command does not support non-Plan-mode interaction fallback`);
  }
  if (source.includes("严禁退化为普通文本问答") || source.includes("立即停止工作流")) {
    throw new Error(`${name} command still requires Plan mode`);
  }
}
for (const name of expectedCommands) {
  const workflowSkill = await readFile(path.join(plugin, "skills", name, "SKILL.md"), "utf8");
  if (!workflowSkill.includes(`name: ${name}`)) throw new Error(`${name} workflow skill is missing its name`);
  if (!workflowSkill.includes("request_user_input")) throw new Error(`${name} workflow skill is not interactive`);
  if (workflowSkill.includes("/omp-")) throw new Error(`${name} workflow skill advertises unsupported /omp-* syntax`);
  if (!workflowSkill.includes("Plan mode") || !workflowSkill.includes("普通文本问题继续交互") || !workflowSkill.includes("不要中止工作流")) {
    throw new Error(`${name} does not support non-Plan-mode interaction fallback`);
  }
  if (workflowSkill.includes("严禁退化为普通文本问答") || workflowSkill.includes("立即停止工作流")) {
    throw new Error(`${name} still requires Plan mode`);
  }
  for (const dependency of requiredSkillRefs[name] ?? []) {
    if (!workflowSkill.includes(dependency)) throw new Error(`${name} does not orchestrate ${dependency}`);
    await access(path.join(plugin, "skills", dependency, "SKILL.md"));
  }
}

const skillsRoot = await realpath(path.join(plugin, "skills"));
const skillEntries = await readdir(skillsRoot, { withFileTypes: true });
let skillCount = 0;
for (const entry of skillEntries) {
  if (!entry.isDirectory()) continue;
  try {
    await access(path.join(skillsRoot, entry.name, "SKILL.md"));
    skillCount += 1;
  } catch {}
}
if (skillCount < 30) throw new Error(`Expected at least 30 bundled skills, found ${skillCount}`);

const hooks = JSON.parse(await readFile(path.join(plugin, "hooks.json"), "utf8"));
for (const event of ["SessionStart", "Stop", "PostToolUse"]) {
  if (!hooks.hooks?.[event]) throw new Error(`Missing ${event} hook`);
}

const agentFiles = (await readdir(path.join(plugin, "agents"))).filter((name) => name.endsWith(".md"));
if (agentFiles.length !== 5) throw new Error(`Expected 5 specialist agents, found ${agentFiles.length}`);
console.log(`Codex plugin OK: ${expectedCommands.length} commands, ${skillCount} skills, ${agentFiles.length} agents, 3 hook events.`);
