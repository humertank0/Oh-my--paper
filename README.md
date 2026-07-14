<p align="center">
  <img src="./icons/icon.png" alt="Oh My Paper" width="120" height="120" />
</p>

<h1 align="center">Oh My Paper</h1>

<p align="center">
  <strong>Structured academic research workflows and persistent project memory for Codex CLI.</strong>
</p>

<p align="center">
  <a href="./README.zh.md">中文文档</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Codex-plugin-blueviolet?style=flat-square" alt="Codex plugin" />
  <img src="https://img.shields.io/badge/agents-5-ff69b4?style=flat-square" alt="5 agents" />
  <img src="https://img.shields.io/badge/skills-44-green?style=flat-square" alt="44 skills" />
  <img src="https://img.shields.io/badge/workflows-9-blue?style=flat-square" alt="9 workflows" />
  <img src="https://img.shields.io/badge/license-MIT-orange?style=flat-square" alt="MIT license" />
</p>

---

## Overview

Oh My Paper is a Codex plugin for managing academic research as a reproducible, file-backed workflow. It provides commands for literature review, research ideation, experiment management, manuscript preparation, and review. Project state is stored in `.pipeline/`, allowing work to continue across Codex sessions without relying on chat history.

The Codex integration is the primary supported interface. The repository also retains the original Claude Code plugin for compatibility; both integrations use the same `.pipeline/` data format.

### Project origin and Codex adaptation

This project originated as a fork of [LigphiDonk/Oh-my--paper](https://github.com/LigphiDonk/Oh-my--paper). The original implementation was developed primarily for Claude Code because the Codex CLI available at that time did not provide an equivalent integration model for discoverable workflow skills, structured interactive input, lifecycle hooks, and subagent-based delegation.

Subsequent Codex releases introduced the capabilities required to implement these workflows natively, including plugin manifests, discoverable skills, lifecycle hooks, and native subagent support. The maintained edition at [humertank0/Oh-my--paper](https://github.com/humertank0/Oh-my--paper) adapts the research workflow to those interfaces and is owned, distributed, and updated from that repository. It retains the shared `.pipeline/` project-state format and Claude Code compatibility files.

### Core capabilities

- Nine interactive `$omp-*` workflow entries for Codex CLI
- A five-stage research process: Survey, Ideation, Experiment, Publication, and Promotion
- Five specialist agent roles with defined responsibilities and memory scopes
- Forty-four bundled skills for literature processing, experimentation, writing, and review
- Project-local persistent state under `.pipeline/`
- Lifecycle hooks for session context and state maintenance
- Delegation to Codex subagents or separate Codex terminals
- Optional remote experiment execution over SSH and rsync

---

## Requirements

- Codex CLI 0.144.1 or later
- Node.js available on `PATH`
- Git

Remote experiment execution additionally requires SSH, rsync, and a configured remote environment.

---

## Installation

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

The installer copies a self-contained plugin into the selected scope, writes or updates the corresponding marketplace entry, and attempts to install and enable the plugin through Codex. It does not create, remove, or modify `.pipeline/` or `AGENTS.md` in a research project. Restart Codex after installation.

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

For this release, every upgraded scope should report `installedVersion` as `1.2.1`, `marketplaceHasEntry` as `true`, and `upgradeRequired` as `false`. Continuous interaction and execution in normal mode is enforced in version `1.2.1` and later.

#### 7. Verify workflow behavior

Open a new Codex session in normal execution mode and invoke `$omp-setup` or `$omp-ideate`. The workflow must use numbered text questions and, after receiving the answer, immediately continue with file writes or command execution in the same mode. It must not enter Plan mode or ask the user to switch modes in either direction.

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

`$omp-setup` requests the research topic and initial stage, then creates `AGENTS.md` and the `.pipeline/` project state. The directory is created only after the initialization questions have been completed.

Oh My Paper deliberately does not invoke `request_user_input` or use Plan mode. Every workflow asks concise numbered text questions in normal execution mode and, after receiving an answer, continues directly with file writes, command execution, or delegation in the same session. This avoids switching into Plan mode for confirmation and switching back before execution.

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

## Claude Code Compatibility

The repository retains the original Claude Code plugin and `/omp:...` commands. Codex CLI and Claude Code use the same `.pipeline/` project-state format, so a project initialized with either interface can be continued with the other.

| Capability | Codex CLI | Claude Code |
|:---|:---|:---|
| Workflow entry | `$omp-...` | `/omp:...` |
| Interaction | Numbered text questions in normal execution mode | `AskUserQuestion` |
| Persistent project state | `.pipeline/` | `.pipeline/` |
| Current release priority | Primary | Compatibility |

Codex behavior is the mandatory verification target for new workflow changes. Changes intended to affect both integrations should be verified independently in each interface.

---

## Development and Contribution

Contributions should preserve the shared project-state format and maintain consistency between the English and Chinese documentation.

When adding or modifying a skill:

1. update the corresponding directory under `skills/`;
2. provide valid YAML frontmatter in `SKILL.md`; and
3. update `skills/research-catalog.json` when the catalog changes.

For Codex plugin changes, update `plugins/oh-my-paper-codex/.codex-plugin/plugin.json` as required and run:

```bash
npm run codex:plugin:check
npm run codex:plugin:installer:test
```

Claude Code plugin and marketplace versions must be updated separately when their cached artifacts change.

---

## Uninstallation

Uninstall the same scope that was selected during installation. The uninstaller removes only the plugin files and marketplace entry for that scope; it does not remove `.pipeline/` or `AGENTS.md`.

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
