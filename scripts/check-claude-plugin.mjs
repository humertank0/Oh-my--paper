#!/usr/bin/env node
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { access, mkdtemp, mkdir, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const plugin = path.join(root, "plugins", "oh-my-paper");

const expectedCommands = [
  "delegate",
  "experiment",
  "ideate",
  "plan",
  "review",
  "setup",
  "survey",
  "sync",
  "write",
];

const expectedAgents = [
  "conductor",
  "experiment-driver",
  "literature-scout",
  "paper-writer",
  "reviewer",
];

const requiredSkillRefs = {
  experiment: ["inno-experiment-dev"],
  ideate: ["inno-idea-generation", "inno-idea-eval"],
  review: ["inno-paper-reviewer"],
  survey: ["literature-pdf-ocr-library", "inno-deep-research"],
  write: ["inno-paper-writing", "inno-figure-gen", "inno-reference-audit"],
};

// 1. Validate .claude-plugin/plugin.json
const manifest = JSON.parse(await readFile(path.join(plugin, ".claude-plugin", "plugin.json"), "utf8"));
assert.equal(manifest.name, "omp");
assert.equal(manifest.version, "1.3.0");
assert.equal(manifest.author?.name, "humertank0");

// 2. Validate 5 native Claude Code subagents with YAML frontmatter
const agentFiles = (await readdir(path.join(plugin, "agents")))
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.slice(0, -3))
  .sort();
assert.deepEqual(agentFiles, expectedAgents);

for (const agentName of expectedAgents) {
  const source = await readFile(path.join(plugin, "agents", `${agentName}.md`), "utf8");
  assert.match(
    source,
    new RegExp(`^---[\\s\\S]*?name:\\s*${agentName}[\\s\\S]*?description:`, "m"),
    `agents/${agentName}.md must have modern Claude Code YAML frontmatter`,
  );
  assert.equal(source.includes(".claude/skills/"), false, `agents/${agentName}.md must not hardcode .claude/skills/ copies`);
}
const reviewerSource = await readFile(path.join(plugin, "agents", "reviewer.md"), "utf8");
assert.match(reviewerSource, /^disallowedTools:.*Write/m, "reviewer.md must enforce read-only disallowedTools");

// 3. Validate 9 modernized /omp:* commands (zero year-old legacy hacks)
const commandFiles = (await readdir(path.join(plugin, "commands")))
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.slice(0, -3))
  .sort();
assert.deepEqual(commandFiles, expectedCommands);

for (const name of expectedCommands) {
  const source = await readFile(path.join(plugin, "commands", `${name}.md`), "utf8");
  assert.match(source, /^---[\s\S]*?description:/m, `commands/${name}.md missing frontmatter description`);
  assert.match(source, /AskUserQuestion/, `commands/${name}.md must use AskUserQuestion`);
  assert.equal(source.includes("/codex:rescue"), false, `commands/${name}.md still depends on legacy /codex:rescue`);
  assert.equal(source.includes("/codex:setup"), false, `commands/${name}.md still depends on legacy /codex:setup`);
  assert.equal(source.includes("CODEX_DONE"), false, `commands/${name}.md still polls for legacy CODEX_DONE`);
  assert.equal(source.includes("cp -rn"), false, `commands/${name}.md still copies skills into .claude/skills`);
  assert.equal(
    source.includes(".pipeline/docs/result_summary.md"),
    false,
    `commands/${name}.md must use canonical .pipeline/memory/result_summary.md`,
  );

  for (const dep of requiredSkillRefs[name] ?? []) {
    assert.equal(source.includes(dep), true, `commands/${name}.md must reference ${dep}`);
    await access(path.join(plugin, "skills", dep, "SKILL.md"));
  }
}

// 4. Validate pure shared domain skills (no host-specific omp-* leakage)
const skillsRoot = await realpath(path.join(plugin, "skills"));
const skillEntries = await readdir(skillsRoot);
let domainSkillCount = 0;
for (const entryName of skillEntries) {
  assert.equal(entryName.startsWith("omp-"), false, `Host-specific ${entryName} leaked into Claude shared skills/`);
  try {
    await access(path.join(skillsRoot, entryName, "SKILL.md"));
    domainSkillCount += 1;
  } catch {}
}
assert.equal(domainSkillCount >= 35, true, `Expected 35 shared domain skills, found ${domainSkillCount}`);

// 5. Validate hooks/hooks.json & runtime hook scripts
const hooks = JSON.parse(await readFile(path.join(plugin, "hooks", "hooks.json"), "utf8"));
for (const event of ["SessionStart", "PostToolUse", "Stop"]) {
  assert.ok(Array.isArray(hooks.hooks?.[event]), `Missing ${event} hook in Claude hooks.json`);
}

const tempWs = await mkdtemp(path.join(os.tmpdir(), "omp-claude-check-"));
try {
  await mkdir(path.join(tempWs, ".pipeline", "docs"), { recursive: true });
  await mkdir(path.join(tempWs, ".pipeline", "tasks"), { recursive: true });
  await mkdir(path.join(tempWs, ".pipeline", "memory"), { recursive: true });
  await writeFile(
    path.join(tempWs, ".pipeline", "docs", "research_brief.json"),
    JSON.stringify({ topic: "Claude Modernized Test", currentStage: "publication" }),
  );
  await writeFile(
    path.join(tempWs, ".pipeline", "tasks", "tasks.json"),
    JSON.stringify({
      version: 1,
      tasks: [{ id: "pub-1", title: "Draft intro", stage: "publication", status: "done" }],
    }),
  );

  const startOut = execFileSync(process.execPath, [path.join(plugin, "scripts", "on-session-start.mjs")], {
    cwd: tempWs,
    input: JSON.stringify({ cwd: tempWs }),
    encoding: "utf8",
  });
  assert.match(startOut, /Claude Modernized Test/);
  assert.match(startOut, /_活跃客户端: claude-code_/);

  const stageOut = execFileSync(process.execPath, [path.join(plugin, "scripts", "on-stage-transition.mjs")], {
    cwd: tempWs,
    input: JSON.stringify({ cwd: tempWs }),
    encoding: "utf8",
  });
  assert.match(stageOut, /Stage 'publication' complete/);
} finally {
  await rm(tempWs, { recursive: true, force: true });
}

console.log(
  `Claude plugin OK: ${expectedCommands.length} modernized commands, ${domainSkillCount} domain skills, ${expectedAgents.length} YAML subagents, 3 hook events.`,
);
