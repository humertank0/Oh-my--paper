<p align="center">
  <img src="./icons/icon.png" alt="Oh My Paper" width="120" height="120" />
</p>

<h1 align="center">Oh My Paper</h1>

<p align="center">
  <strong>Structured academic research workflows and shared <code>.pipeline/</code> project memory across Antigravity CLI (<code>agy</code>), Codex CLI, and Claude Code.</strong>
</p>

<p align="center">
  <a href="./README.zh.md">中文文档</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Antigravity_CLI-native_plugin-0f766e?style=flat-square" alt="Antigravity CLI plugin" />
  <img src="https://img.shields.io/badge/Codex-plugin-blueviolet?style=flat-square" alt="Codex plugin" />
  <img src="https://img.shields.io/badge/Claude_Code-plugin-d97706?style=flat-square" alt="Claude Code plugin" />
  <img src="https://img.shields.io/badge/agents-5-ff69b4?style=flat-square" alt="5 agents" />
  <img src="https://img.shields.io/badge/skills-44-green?style=flat-square" alt="44 skills" />
  <img src="https://img.shields.io/badge/workflows-9-blue?style=flat-square" alt="9 workflows" />
  <img src="https://img.shields.io/badge/license-MIT-orange?style=flat-square" alt="MIT license" />
</p>

---

## Overview

Oh My Paper is a multi-CLI research plugin suite for managing academic research as a reproducible, file-backed workflow. It provides structured workflows for literature surveys, research ideation, experiment tracking, manuscript drafting, and peer review. All project memory lives under `.pipeline/` inside your research directory, allowing **Antigravity CLI (`agy`)**, **Codex CLI (`codex`)**, and **Claude Code (`claude`)** to work on the **exact same project directory** interchangeably without relying on chat history.

The repository uses a **single-repo shared domain core + three native plugin adapters** architecture:
- **`plugins/oh-my-paper-agy` (Antigravity CLI native plugin — primary recommended)**: Built natively around `ask_question`, `update_steps`, `invoke_subagent` (with optional `Workspace: "branch"` isolation), 5 native specialist subagents, and `protojson` lifecycle hooks.
- **`plugins/oh-my-paper-codex` (Codex CLI plugin)**: Interactive `$omp-*` workflows and scope-aware installer/updater.
- **`plugins/oh-my-paper` (Claude Code plugin)**: `/omp:*` slash commands and `AskUserQuestion` workflows.
- **`skills/` (35 host-agnostic shared domain skills)** + **`scripts/lib/omp-pipeline.mjs` (cross-CLI `.pipeline/` state engine)**.

### Project origin and multi-CLI architecture

This project evolved from [LigphiDonk/Oh-my--paper](https://github.com/LigphiDonk/Oh-my--paper) and is maintained at [humertank0/Oh-my--paper](https://github.com/humertank0/Oh-my--paper). It decouples shared academic domain skills from host-specific orchestration workflows, adds first-class native support for **Antigravity CLI (`agy`)**, and unifies `.pipeline/.session-context.md` and stage-transition state across all three CLIs.

### Core capabilities

- Seamless **3-CLI shared `.pipeline/` memory** (`agy`, `codex`, `claude`) in one research project directory
- Nine structured workflows (`omp-setup`, `omp-plan`, `omp-survey`, `omp-ideate`, `omp-experiment`, `omp-write`, `omp-review`, `omp-delegate`, `omp-sync`)
- Five-stage research pipeline: Survey, Ideation, Experiment, Publication, and Promotion
- Five specialist agent roles with scoped memory loading
- 35 shared domain skills + 9 host-native orchestration workflows (44 skills per bundle)
- Idempotent lifecycle hooks for startup context injection, stage completion detection, and review logging
- Optional remote GPU experiment execution over SSH and rsync (`remote-experiment`)

---

## Requirements

- Node.js (18+) and Git available on `PATH`
- At least one supported CLI client:
  - **Antigravity CLI (`agy`)** (recommended)
  - **Codex CLI** (0.144.1 or later)
  - **Claude Code (`claude`)**

Remote experiment execution additionally requires SSH, rsync, and a configured remote environment.

---

## Quick Interactive Installation (Recommended: Auto-Detect & Choose CLIs)

You do not need to run separate installers manually. The unified installer automatically detects whether **Antigravity CLI (`agy`)**, **Codex CLI (`codex`)**, and **Claude Code (`claude`)** are present on your machine and presents an interactive selection menu:
- **Press Enter for Option 1 (Install for all detected CLIs — recommended)**: If you later stop using one CLI and open the same paper directory in another CLI on your machine, both `.pipeline/` shared memory and the target CLI's plugin are already in place with **zero re-installation**;
- **Lossless migration from original upstream Claude plugin**: If you previously installed the original upstream `LigphiDonk/Oh-my--paper` Claude Code plugin (`omp@oh-my-paper` v1.0.0), running `./scripts/install.sh` or `./scripts/update.sh` automatically detects and overrides it in place to `v1.3.0` (deduplicating legacy `.claude/settings.json` `SessionStart` entries and losslessly mirroring legacy `.pipeline/docs/result_summary.md` files) while **preserving 100% of your existing `.pipeline/` research memory**;
- Or enter a single option (`2`, `3`, `4`), comma-separated choices (`2,3`), or `5` to pre-stage plugin bundles for CLIs you plan to install later.

macOS or Linux:

```bash
git clone https://github.com/humertank0/Oh-my--paper.git /tmp/oh-my-paper
cd /tmp/oh-my-paper
./scripts/install.sh
```

Windows PowerShell:

```powershell
git clone https://github.com/humertank0/Oh-my--paper.git $env:TEMP\oh-my-paper
Set-Location $env:TEMP\oh-my-paper
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

Common flags (including non-interactive mode):

```bash
# Project-scoped installation for a single research directory
./scripts/install.sh --scope project --project-root /path/to/research-project

# Non-interactive installation for all detected CLIs or explicit targets
./scripts/install.sh --targets auto
./scripts/install.sh --targets agy,codex

# Unified interactive upgrade: upgrades installed plugins AND offers to install for any newly detected CLIs
./scripts/update.sh
# Non-interactive upgrade + auto-install for any newly added CLIs on PATH
./scripts/update.sh --targets detected
node scripts/manage-plugins.mjs status
```

---

## Standalone Installation Reference: Antigravity CLI (`agy`) Native Plugin

`oh-my-paper-agy` supports global and project installation scopes. Discovered plugins are enabled automatically by default without editing `config.json`, and the installer automatically cleans up legacy `omp-*` symlinks under `~/.gemini/config/skills/` so they do not shadow the plugin:

| Scope | Plugin path | Availability |
|:---|:---|:---|
| Global/personal | `~/.gemini/config/plugins/oh-my-paper-agy` | Available to `agy` across all workspaces |
| Project/repository | `<project>/.agents/plugins/oh-my-paper-agy` | Available only when `agy` is opened in that project |

### 1. Global installation (default)

macOS or Linux:

```bash
git clone https://github.com/humertank0/Oh-my--paper.git /tmp/oh-my-paper
cd /tmp/oh-my-paper
./scripts/install-agy-plugin.sh --scope global
```

Windows PowerShell:

```powershell
git clone https://github.com/humertank0/Oh-my--paper.git $env:TEMP\oh-my-paper
Set-Location $env:TEMP\oh-my-paper
powershell -ExecutionPolicy Bypass -File .\scripts\install-agy-plugin.ps1 --scope global
```

### 2. Project installation

```bash
./scripts/install-agy-plugin.sh --scope project --project-root /path/to/research-project
```

### 3. Upgrade, status, and strict validation

```bash
# Auto-detect installed scope(s) (project and/or global) and upgrade in place
./scripts/update-agy-plugin.sh --project-root /path/to/research-project

# Inspect installation status and shadowing skill checks
node scripts/manage-agy-plugin.mjs status --scope all --project-root /path/to/research-project

# Run official strict validation and contract checks
agy plugin validate plugins/oh-my-paper-agy --strict
npm run agy:plugin:check
```

Launch `agy` in your research project root and invoke `omp-setup` to initialize `.pipeline/`, `AGENTS.md`, and `CLAUDE.md`.

---

## Installation: Codex CLI Plugin

Oh My Paper supports two Codex installation scopes. Select the scope according to where the workflows should be available.

| Scope | Marketplace | Plugin files | Availability |
|:---|:---|:---|:---|
| Global/personal | `~/.agents/plugins/marketplace.json` | `~/plugins/oh-my-paper-codex` | Available to Codex across repositories |
| Project/repository | `<project>/.agents/plugins/marketplace.json` | `<project>/plugins/oh-my-paper-codex` | Available only when Codex is opened in that repository or worktree |

### Global installation

This is the default and is appropriate when the workflows should be available in multiple research projects.

macOS or Linux:

```bash
git clone https://github.com/humertank0/Oh-my--paper.git /tmp/oh-my-paper
cd /tmp/oh-my-paper
./scripts/install-codex-plugin.sh --scope global
```

Windows PowerShell:

```powershell
git clone https://github.com/humertank0/Oh-my--paper.git $env:TEMP\oh-my-paper
Set-Location $env:TEMP\oh-my-paper
powershell -ExecutionPolicy Bypass -File .\scripts\install-codex-plugin.ps1 --scope global
```

### Project installation

Use project scope when the plugin should be registered only for a specific research repository. The target project directory must be supplied explicitly when the installer is run from a separate clone of Oh My Paper.

macOS or Linux:

```bash
git clone https://github.com/humertank0/Oh-my--paper.git /tmp/oh-my-paper
cd /tmp/oh-my-paper
./scripts/install-codex-plugin.sh --scope project --project-root /path/to/research-project
```

Windows PowerShell:

```powershell
git clone https://github.com/humertank0/Oh-my--paper.git $env:TEMP\oh-my-paper
Set-Location $env:TEMP\oh-my-paper
powershell -ExecutionPolicy Bypass -File .\scripts\install-codex-plugin.ps1 --scope project --project-root C:\path\to\research-project
```

The installer copies a self-contained plugin into the selected scope, updates the corresponding marketplace entry, registers the 5 native `.toml` custom subagents (`~/.codex/agents/omp_*.toml` or `<project>/.codex/agents/omp_*.toml`), merges lifecycle hooks non-destructively into `hooks.json`, and attempts to enable the plugin via `codex plugin add`. It does not modify `.pipeline/` or `AGENTS.md` in a research project. Restart Codex after installation.

To validate the source bundle and inspect both installation scopes:

```bash
npm run codex:plugin:check
node scripts/manage-codex-plugin.mjs status --scope all --project-root /path/to/research-project
```

### Upgrading an existing Codex installation

The scope-aware updater is included in plugin version `1.2.0`. It detects an existing project installation, global installation, or both, and replaces the plugin in the same scope. Existing `.pipeline/` state remains compatible and requires no migration.

#### 1. Close running Codex sessions

Close all Codex processes before upgrading. A process that remains open may continue using instructions loaded from the previous plugin version.

#### 2. Obtain the current maintained repository

If an existing clone is available and its `origin` is `humertank0/Oh-my--paper`:

```bash
cd /path/to/Oh-my--paper
git fetch origin
git pull --ff-only
```

If the clone is unavailable or cannot be updated with a fast-forward pull, create a new temporary clone.

macOS or Linux:

```bash
upgrade_dir="$(mktemp -d)/Oh-my--paper"
git clone https://github.com/humertank0/Oh-my--paper.git "$upgrade_dir"
cd "$upgrade_dir"
```

Windows PowerShell:

```powershell
$upgradeDir = Join-Path $env:TEMP ("Oh-my--paper-upgrade-" + [guid]::NewGuid())
git clone https://github.com/humertank0/Oh-my--paper.git $upgradeDir
Set-Location $upgradeDir
```

#### 3. Identify the existing installation scope

An installation is project-scoped when the research repository contains `.agents/plugins/marketplace.json` or `plugins/oh-my-paper-codex`. It is global when the corresponding files are under the user home directory. The status command reports both scopes and their installed versions:

```bash
node scripts/manage-codex-plugin.mjs status --scope all --project-root /path/to/research-project
```

Supplying `--project-root` is important when the updater clone and the research project are different directories.

#### 4. Run the scope-aware updater

For automatic detection, provide the research project path when a project-scoped installation may exist. If both project and global installations are detected, both are upgraded and each action is labeled with its scope.

macOS or Linux:

```bash
./scripts/update-codex-plugin.sh --project-root /path/to/research-project
```

Windows PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\update-codex-plugin.ps1 --project-root C:\path\to\research-project
```

To upgrade only one known scope, select it explicitly:

```bash
# Global/personal installation only
./scripts/update-codex-plugin.sh --scope global

# Project/repository installation only
./scripts/update-codex-plugin.sh --scope project --project-root /path/to/research-project
```

PowerShell accepts the same `--scope` and `--project-root` arguments through `update-codex-plugin.ps1`.

The updater refuses to create a new installation when the selected scope is not already present. Use the installation commands above for a new scope.

#### 5. Restart Codex

Start a new Codex process after the updater completes. Do not continue using a session that was open during the upgrade.

#### 6. Verify the installed scope and version

```bash
codex plugin list
node scripts/manage-codex-plugin.mjs status --scope all --project-root /path/to/research-project
```

For this release, every upgraded scope should report `installedVersion` as `1.3.0`, `marketplaceHasEntry`, `allAgentsInstalled`, and `hooksRegistered` as `true`, and `upgradeRequired` as `false`.

#### 7. Verify workflow behavior

Open a new Codex session in normal execution mode and invoke `$omp-setup`, `$omp-ideate`, or `$omp-delegate`. Workflows remain strictly in normal execution mode (never entering Plan mode), prefer `request_user_input_async` when available (falling back to concise numbered text questions on older Codex versions), and dispatch specialist tasks natively via `spawn_agent` + `wait_agent` against the registered `omp_*` TOML subagents.

#### Clean reinstall if the previous behavior remains

A clean reinstall must use the same scope as the existing installation.

Global installation, macOS or Linux:

```bash
./scripts/uninstall-codex-plugin.sh --scope global
./scripts/install-codex-plugin.sh --scope global
```

Project installation, macOS or Linux:

```bash
./scripts/uninstall-codex-plugin.sh --scope project --project-root /path/to/research-project
./scripts/install-codex-plugin.sh --scope project --project-root /path/to/research-project
```

On Windows, run the corresponding `.ps1` scripts with the same scope arguments. Uninstalling one scope does not remove another detected scope, and neither operation modifies project memory under `.pipeline/`.

---

## Getting Started

Open Codex in the root directory of the research project and run:

```text
$omp-setup
```

`$omp-setup` requests the research topic and initial stage, then creates cross-CLI `AGENTS.md`, `CLAUDE.md`, and the shared `.pipeline/` project state.

All Codex workflows stay strictly in normal execution mode (never switching into legacy Plan mode): they prefer modern Codex's built-in `request_user_input_async` tool for structured multiple-choice confirmation (with automatic fallback to numbered plain-text questions on older versions), and continue directly with file writes, commands, or native `spawn_agent` subagent delegation in the same session.

After initialization, select the workflow appropriate to the current research stage. For example:

```text
$omp-plan
$omp-survey
$omp-ideate
$omp-experiment
$omp-write
$omp-review
```

Codex can discover and autocomplete the installed `$omp-*` skills. No bootstrap prompt or manual copying of skill instructions is required.

---

## Workflow Reference

| Workflow | Purpose |
|:---|:---|
| `$omp-setup` | Collect project settings and initialize `AGENTS.md` and `.pipeline/` |
| `$omp-plan` | Read project state, review progress, and determine the next action |
| `$omp-survey` | Acquire and process papers, then coordinate a literature review |
| `$omp-ideate` | Generate research proposals and assess novelty and feasibility |
| `$omp-experiment` | Design, execute, and record experiment iterations |
| `$omp-write` | Coordinate manuscript drafting, figure preparation, and reference auditing |
| `$omp-review` | Perform a structured review and record required revisions |
| `$omp-sync` | Reconstruct core progress records from the current project state |
| `$omp-delegate` | Prepare and dispatch a bounded task to a Codex subagent or terminal |

Each workflow reads the relevant files under `.pipeline/` and invokes the required bundled skills.

---

## Research Process

The default process contains five stages:

```text
Survey → Ideation → Experiment → Publication → Promotion
```

The project task tree records stage-specific work. Workflows use `tasks.json` and `research_brief.json` to determine the current stage, active tasks, and applicable skills. The process is intended to be adaptable: projects may begin at any supported stage and may use individual workflows independently.

---

## Agent Roles

| Role | Responsibility | Primary state |
|:---|:---|:---|
| **Conductor** | Plan work, review outputs, coordinate tasks, and maintain shared project state | `project_truth.md`, `orchestrator_state.md`, `tasks.json`, `review_log.md`, `agent_handoff.md`, `decision_log.md` |
| **Literature Scout** | Locate and analyze literature and maintain the literature record | `project_truth.md`, `execution_context.md`, `literature_bank.md`, `decision_log.md` |
| **Experiment Driver** | Design experiments, implement code, execute evaluations, and record results | `execution_context.md`, `experiment_ledger.md`, `research_brief.json`, `project_truth.md` |
| **Paper Writer** | Prepare manuscript content, figures, and references | `execution_context.md`, `result_summary.md`, `literature_bank.md`, `agent_handoff.md` |
| **Reviewer** | Review manuscripts and results for quality and consistency | `execution_context.md`, `project_truth.md`, `result_summary.md` |

Role-specific state limits unnecessary context loading while `project_truth.md` and `tasks.json` provide shared project status.

---

## Project State

A completed `$omp-setup` operation creates the following structure in the current project:

```text
my-research-project/
├── AGENTS.md
└── .pipeline/
    ├── docs/
    │   └── research_brief.json
    ├── tasks/
    │   └── tasks.json
    └── memory/
        ├── project_truth.md
        ├── orchestrator_state.md
        ├── execution_context.md
        ├── experiment_ledger.md
        ├── result_summary.md
        ├── review_log.md
        ├── literature_bank.md
        ├── agent_handoff.md
        └── decision_log.md
```

The files serve the following purposes:

| File | Purpose |
|:---|:---|
| `research_brief.json` | Research topic, objective, current stage, and success criteria |
| `tasks.json` | Shared task tree and task status |
| `project_truth.md` | Confirmed project facts, decisions, and progress history |
| `orchestrator_state.md` | Planning state used by the Conductor |
| `execution_context.md` | Scope and context for the current task |
| `experiment_ledger.md` | Experiment configurations, outcomes, and metrics |
| `result_summary.md` | Consolidated results used for writing and review |
| `review_log.md` | Review findings and required revisions |
| `literature_bank.md` | Structured literature notes |
| `agent_handoff.md` | Handoff records between roles or delegated tasks |
| `decision_log.md` | Accepted and rejected decisions with rationale |

These files, rather than Codex session history, are the persistent source of project state. They remain available after a session ends and can be versioned with the research project where appropriate.

---

## Skills

The plugin includes 44 skills. Skills are loaded on demand according to the selected workflow and current research stage.

<details>
<summary><strong>Complete skill catalog</strong></summary>

| Category | Skills |
|:---|:---|
| **Literature** | `paper-finder` · `paper-analyzer` · `paper-image-extractor` · `research-literature-trace` · `biorxiv-database` · `dataset-discovery` |
| **Survey and ideation** | `inno-deep-research` · `gemini-deep-research` · `inno-code-survey` · `inno-idea-generation` · `inno-idea-eval` · `research-idea-convergence` |
| **Experiments** | `inno-experiment-dev` · `inno-experiment-analysis` · `research-experiment-driver` · `remote-experiment` |
| **Writing** | `inno-paper-writing` · `ml-paper-writing` · `scientific-writing` · `inno-figure-gen` · `inno-reference-audit` · `research-paper-handoff` |
| **Planning and review** | `inno-pipeline-planner` · `research-pipeline-planner` · `inno-paper-reviewer` · `inno-prepare-resources` · `inno-rclone-to-overleaf` |
| **Presentation** | `making-academic-presentations` · `inno-grant-proposal` |
| **Delegation** | `claude-code-dispatch` · `codex-dispatch` |
| **Domain-specific** | `academic-researcher` · `bioinformatics-init-analysis` · `research-news` |
| **Codex workflows** | `omp-setup` · `omp-plan` · `omp-survey` · `omp-ideate` · `omp-experiment` · `omp-write` · `omp-review` · `omp-sync` · `omp-delegate` |
| **PDF and OCR** | `literature-pdf-ocr-library` |

</details>

Project-specific skills may be added under the research project's `skills/` directory.

---

## Lifecycle Hooks

| Hook | Trigger | Function |
|:---|:---|:---|
| `SessionStart` | A Codex session starts | Detects `.pipeline/` and generates session context from the research brief, execution context, and latest handoff |
| `Stop` | A workflow turn completes | Runs project-state synchronization logic |
| `PostToolUse` (`Write\|Edit`) | Codex writes or edits a file | Records the event and evaluates stage-transition conditions |

Generated session context is derived from project files and does not replace the persistent records under `.pipeline/`.

---

## Delegation

`$omp-delegate` supports bounded delegation of coding and experiment tasks. The workflow:

1. reads the current project state and task;
2. presents the task scope for confirmation;
3. prepares an execution context from `.pipeline/`;
4. dispatches the task to a native subagent or separate Codex terminal;
5. presents the result for acceptance, revision, or rejection; and
6. updates `tasks.json` and `project_truth.md` after acceptance.

This process keeps delegated work associated with the same project-level state and decision history.

---

## Remote Experiments

The `remote-experiment` skill, used through `$omp-experiment`, supports iterative execution on remote compute resources:

```text
Plan → Implement → Synchronize → Execute → Collect metrics → Evaluate
```

The implementation uses SSH and rsync through the `compute-helper` CLI. Success thresholds, iteration limits, and failure limits are configurable. Experiment outcomes are recorded in `experiment_ledger.md` for subsequent analysis and manuscript preparation.

---

## Multi-CLI Shared Memory Comparison (AGY / Codex / Claude Code)

All three plugins read and write the exact same `.pipeline/` format. A project initialized in any CLI can be resumed immediately in either of the other two:

| Capability | Antigravity CLI (`agy`) | Codex CLI (`codex`) | Claude Code (`claude`) |
|:---|:---|:---|:---|
| **Plugin bundle** | `plugins/oh-my-paper-agy` | `plugins/oh-my-paper-codex` | `plugins/oh-my-paper` |
| **Workflow entry** | Native `omp-*` skills | `$omp-*` skills | `/omp:*` commands |
| **Interactive confirmation** | Native `ask_question` + `update_steps` | Native `request_user_input_async` in normal mode (numbered text fallback) | `AskUserQuestion` |
| **Delegation** | Native `invoke_subagent` (5 subagents + `branch` isolation) & cross-CLI dispatch | Native `spawn_agent` + `wait_agent` (5 `.toml` subagents incl. read-only `omp_reviewer`) & `codex exec --worktree` | Native Claude subagents (5 YAML subagents incl. read-only `reviewer`) & cross-CLI dispatch |
| **Lifecycle hooks** | `SessionStart` / `PostToolUse` (`write_file\|edit_file`) / `Stop` (`protojson`) | `.codex/hooks.json` (`SessionStart` / `PostToolUse` `hookSpecificOutput` + `Stop`) | `SessionStart` / `PostToolUse` / `Stop` |
| **Shared project state** | `.pipeline/` + `AGENTS.md` | `.pipeline/` + `AGENTS.md` | `.pipeline/` + `CLAUDE.md` |

---

## Development and Contribution

Contributions should preserve cross-CLI compatibility for `.pipeline/` and keep English and Chinese documentation aligned.

- Top-level `skills/` holds **only host-agnostic shared domain skills** (35 skills). Host-specific `omp-*` workflow skills live inside their respective plugin bundles (`plugins/oh-my-paper-agy/skills/omp-*` and `plugins/oh-my-paper-codex/skills/omp-*`).
- After adding or removing a shared domain skill under `skills/`, synchronize plugin symlinks:

```bash
npm run plugins:skills:sync
```

Validate all plugin bundles and run the installer & shared-memory test suites before committing:

```bash
npm run plugins:check
npm run plugins:test
```

---

## Uninstallation

Uninstall the same scope that was selected during installation. Uninstallers remove only plugin files for that scope and never touch `.pipeline/`, `AGENTS.md`, or `CLAUDE.md` in your research projects.

### Unified Interactive Uninstaller (Recommended)

Automatically detects which CLIs currently have Oh My Paper installed and prompts for single or multi-select removal:

```bash
# macOS / Linux
./scripts/uninstall.sh

# Windows PowerShell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall.ps1
```

### Antigravity CLI (`agy`)

macOS and Linux:

```bash
# Global/personal scope
./scripts/uninstall-agy-plugin.sh --scope global

# Project/repository scope
./scripts/uninstall-agy-plugin.sh --scope project --project-root /path/to/research-project
```

Windows PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-agy-plugin.ps1 --scope global
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-agy-plugin.ps1 --scope project --project-root C:\path\to\research-project
```

### Codex on macOS and Linux

```bash
# Global/personal scope
./scripts/uninstall-codex-plugin.sh --scope global

# Project/repository scope
./scripts/uninstall-codex-plugin.sh --scope project --project-root /path/to/research-project
```

Use `--scope all --project-root /path/to/research-project` to remove both detected scopes.

### Codex on Windows PowerShell

```powershell
# Global/personal scope
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-codex-plugin.ps1 --scope global

# Project/repository scope
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-codex-plugin.ps1 --scope project --project-root C:\path\to\research-project
```

### Claude Code compatibility plugin

```text
/plugin uninstall omp@oh-my-paper
```

---

## License

This project is licensed under the MIT License. See [LICENSE](./LICENSE).

---

## Acknowledgments

The project acknowledges the [Linux.do](https://linux.do) community for its feedback and support.
