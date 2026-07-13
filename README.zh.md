<p align="center">
  <img src="./icons/icon.png" alt="Oh My Paper" width="120" height="120" />
</p>

<h1 align="center">Oh My Paper</h1>

<p align="center">
  <strong>面向 Codex CLI 的结构化学术研究工作流与项目级持久化记忆。</strong>
</p>

<p align="center">
  <a href="./README.md">English</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Codex-plugin-blueviolet?style=flat-square" alt="Codex 插件" />
  <img src="https://img.shields.io/badge/agents-5-ff69b4?style=flat-square" alt="5 个代理" />
  <img src="https://img.shields.io/badge/skills-44-green?style=flat-square" alt="44 个技能" />
  <img src="https://img.shields.io/badge/workflows-9-blue?style=flat-square" alt="9 个工作流" />
  <img src="https://img.shields.io/badge/license-MIT-orange?style=flat-square" alt="MIT 许可证" />
</p>

---

## 项目概述

Oh My Paper 是一个面向 Codex 的学术研究插件，用于以可复现、文件化的方式管理研究流程。项目提供文献调研、研究构思、实验管理、论文撰写和质量评审等工作流。项目状态保存在 `.pipeline/` 中，因此研究工作可以跨 Codex 会话延续，无需依赖聊天历史。

Codex 集成是当前优先支持的使用入口。仓库同时保留原有 Claude Code 插件以提供兼容性；两种集成使用相同的 `.pipeline/` 数据格式。

### 项目来源与 Codex 适配

本项目源自对 [LigphiDonk/Oh-my--paper](https://github.com/LigphiDonk/Oh-my--paper) 的 fork。原项目开发时，Codex CLI 尚未提供与 Claude Code 相当的集成能力，难以直接实现可发现的工作流技能、结构化交互、生命周期钩子以及基于子代理的任务委派，因此原实现主要面向 Claude Code 设计。

随着 Codex 持续更新，插件清单、可发现技能、Plan mode 下的 `request_user_input`、生命周期钩子和原生子代理等能力已经能够支持此类工作流。当前由 [humertank0/Oh-my--paper](https://github.com/humertank0/Oh-my--paper) 维护、发布和提供更新，在保留 `.pipeline/` 项目状态格式及 Claude Code 兼容文件的基础上，将研究流程迁移到上述 Codex 接口，并将 Codex 作为主要的安装、使用和验证目标。

### 主要能力

- 9 个面向 Codex CLI 的交互式 `$omp-*` 工作流入口
- 包含调研、构思、实验、发表和推广的五阶段研究流程
- 5 个职责和记忆范围明确的专业代理角色
- 44 个覆盖文献处理、实验、写作和评审的内置技能
- 位于 `.pipeline/` 的项目级持久化状态
- 用于恢复会话上下文和维护状态的生命周期钩子
- 支持委派至 Codex 子代理或独立 Codex 终端
- 可选的 SSH 和 rsync 远程实验执行能力

---

## 环境要求

- Codex CLI 0.144.1 或更高版本
- `PATH` 中可用的 Node.js
- Git

远程实验还需要 SSH、rsync 以及已完成配置的远程运行环境。

---

## 安装

Oh My Paper 支持两种 Codex 安装范围。应根据工作流需要生效的位置选择对应范围。

| 范围 | Marketplace | 插件文件 | 生效范围 |
|:---|:---|:---|:---|
| 全局/个人级 | `~/.agents/plugins/marketplace.json` | `~/plugins/oh-my-paper-codex` | 在各个仓库中启动 Codex 时均可使用 |
| 项目/仓库级 | `<project>/.agents/plugins/marketplace.json` | `<project>/plugins/oh-my-paper-codex` | 仅在该仓库或 worktree 中启动 Codex 时可用 |

### 全局安装

这是默认安装方式，适合需要在多个研究项目中使用工作流的情况。

macOS 或 Linux：

```bash
git clone https://github.com/humertank0/Oh-my--paper.git /tmp/oh-my-paper
cd /tmp/oh-my-paper
./scripts/install-codex-plugin.sh --scope global
```

Windows PowerShell：

```powershell
git clone https://github.com/humertank0/Oh-my--paper.git $env:TEMP\oh-my-paper
Set-Location $env:TEMP\oh-my-paper
powershell -ExecutionPolicy Bypass -File .\scripts\install-codex-plugin.ps1 --scope global
```

### 项目级安装

如果插件只应在指定研究仓库中注册，应使用项目级安装。从单独的 Oh My Paper clone 运行安装程序时，必须显式提供目标项目目录。

macOS 或 Linux：

```bash
git clone https://github.com/humertank0/Oh-my--paper.git /tmp/oh-my-paper
cd /tmp/oh-my-paper
./scripts/install-codex-plugin.sh --scope project --project-root /path/to/research-project
```

Windows PowerShell：

```powershell
git clone https://github.com/humertank0/Oh-my--paper.git $env:TEMP\oh-my-paper
Set-Location $env:TEMP\oh-my-paper
powershell -ExecutionPolicy Bypass -File .\scripts\install-codex-plugin.ps1 --scope project --project-root C:\path\to\research-project
```

安装程序会把自包含插件复制到所选范围，写入或更新对应的 marketplace 条目，并尝试通过 Codex 安装和启用插件。安装过程不会创建、删除或修改研究项目中的 `.pipeline/` 或 `AGENTS.md`。安装完成后应重启 Codex。

可使用以下命令校验源插件并检查两种安装范围：

```bash
npm run codex:plugin:check
node scripts/manage-codex-plugin.mjs status --scope all --project-root /path/to/research-project
```

### 升级已有的 Codex 安装

插件版本 `1.2.0` 提供了可识别安装范围的升级程序。该程序会检测已有的项目级安装、全局安装或两者，并在原安装范围内替换插件。现有 `.pipeline/` 状态保持兼容，不需要迁移。

#### 1. 关闭正在运行的 Codex 会话

升级前关闭所有 Codex 进程。未关闭的进程可能继续使用从旧版插件加载的指令。

#### 2. 获取当前维护仓库

如果已有 clone 可用，并且其 `origin` 为 `humertank0/Oh-my--paper`：

```bash
cd /path/to/Oh-my--paper
git fetch origin
git pull --ff-only
```

如果原 clone 不可用，或者无法通过 fast-forward 更新，请创建新的临时 clone。

macOS 或 Linux：

```bash
upgrade_dir="$(mktemp -d)/Oh-my--paper"
git clone https://github.com/humertank0/Oh-my--paper.git "$upgrade_dir"
cd "$upgrade_dir"
```

Windows PowerShell：

```powershell
$upgradeDir = Join-Path $env:TEMP ("Oh-my--paper-upgrade-" + [guid]::NewGuid())
git clone https://github.com/humertank0/Oh-my--paper.git $upgradeDir
Set-Location $upgradeDir
```

#### 3. 确认现有安装范围

如果研究仓库中存在 `.agents/plugins/marketplace.json` 或 `plugins/oh-my-paper-codex`，则属于项目级安装；如果对应文件位于用户主目录下，则属于全局安装。状态命令会报告两种范围及其已安装版本：

```bash
node scripts/manage-codex-plugin.mjs status --scope all --project-root /path/to/research-project
```

当升级程序所在的 clone 与研究项目不是同一目录时，必须提供 `--project-root`。

#### 4. 运行范围感知升级程序

使用自动检测时，如果可能存在项目级安装，应提供研究项目路径。如果同时检测到项目级和全局安装，程序会升级两者，并在每项输出中标明对应范围。

macOS 或 Linux：

```bash
./scripts/update-codex-plugin.sh --project-root /path/to/research-project
```

Windows PowerShell：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\update-codex-plugin.ps1 --project-root C:\path\to\research-project
```

如果只需升级一个已知范围，可显式指定：

```bash
# 仅升级全局/个人级安装
./scripts/update-codex-plugin.sh --scope global

# 仅升级项目/仓库级安装
./scripts/update-codex-plugin.sh --scope project --project-root /path/to/research-project
```

PowerShell 可通过 `update-codex-plugin.ps1` 使用相同的 `--scope` 和 `--project-root` 参数。

如果所选范围中不存在旧安装，升级程序不会创建新安装。新增安装范围时应使用前述安装命令。

#### 5. 重启 Codex

升级程序执行完成后启动新的 Codex 进程。不要继续使用升级期间已打开的会话。

#### 6. 验证安装范围和版本

```bash
codex plugin list
node scripts/manage-codex-plugin.mjs status --scope all --project-root /path/to/research-project
```

对于当前版本，每个已升级范围的 `installedVersion` 应为 `1.2.0`，`marketplaceHasEntry` 应为 `true`，`upgradeRequired` 应为 `false`。普通模式交互回退功能包含在版本 `1.1.1` 及更高版本中。

#### 7. 验证工作流行为

在研究项目中启动新的 Codex 会话，不进入 Plan mode，直接调用 `$omp-setup` 或 `$omp-ideate`。工作流应使用编号文本问题继续执行，而不是要求运行 `/plan`。Plan mode 仍为可选模式，并会在工具可用时使用结构化选择控件。

#### 旧行为仍然存在时执行全新安装

全新安装必须使用与现有安装相同的范围。

全局安装，macOS 或 Linux：

```bash
./scripts/uninstall-codex-plugin.sh --scope global
./scripts/install-codex-plugin.sh --scope global
```

项目级安装，macOS 或 Linux：

```bash
./scripts/uninstall-codex-plugin.sh --scope project --project-root /path/to/research-project
./scripts/install-codex-plugin.sh --scope project --project-root /path/to/research-project
```

Windows 应运行对应的 `.ps1` 脚本并使用相同的范围参数。卸载一个范围不会删除检测到的另一个范围，安装和卸载操作均不会修改 `.pipeline/` 中的项目记忆。

---

## 开始使用

在研究项目根目录启动 Codex，然后运行：

```text
$omp-setup
```

`$omp-setup` 会询问研究主题和初始阶段，随后创建 `AGENTS.md` 与 `.pipeline/` 项目状态。初始化问题完成前不会创建该目录。

Plan mode 不再是必需条件。当前会话提供 `request_user_input` 时，工作流使用结构化交互选项；在其他模式下，工作流会改用简短的编号文本问题继续执行，而不会中止并要求用户切换模式。

初始化完成后，可根据当前研究阶段选择相应工作流。例如：

```text
$omp-plan
$omp-survey
$omp-ideate
$omp-experiment
$omp-write
$omp-review
```

Codex 可以发现并自动补全已安装的 `$omp-*` 技能。用户无需另外编写启动提示词，也无需手动复制技能说明。

---

## 工作流参考

| 工作流 | 用途 |
|:---|:---|
| `$omp-setup` | 收集项目设置，并初始化 `AGENTS.md` 和 `.pipeline/` |
| `$omp-plan` | 读取项目状态、检查研究进度并确定下一项工作 |
| `$omp-survey` | 获取和处理论文，并组织文献调研 |
| `$omp-ideate` | 生成研究方案，并评估新颖性与可行性 |
| `$omp-experiment` | 设计、执行和记录实验迭代 |
| `$omp-write` | 组织论文撰写、图表制作和引用核查 |
| `$omp-review` | 执行结构化评审并记录必要修改 |
| `$omp-sync` | 根据当前项目状态重建核心进度记录 |
| `$omp-delegate` | 准备有明确边界的任务，并委派给 Codex 子代理或独立终端 |

每个工作流都会读取 `.pipeline/` 中的相关文件，并调用所需的内置技能。

---

## 研究流程

默认研究流程包含五个阶段：

```text
调研 → 构思 → 实验 → 发表 → 推广
```

项目任务树用于记录各阶段的工作。工作流根据 `tasks.json` 和 `research_brief.json` 判断当前阶段、活动任务和适用技能。该流程允许按项目需要调整：项目可以从任一受支持阶段开始，也可以单独使用某个工作流。

---

## 代理角色

| 角色 | 职责 | 主要状态文件 |
|:---|:---|:---|
| **Conductor** | 制定计划、检查产出、协调任务并维护共享项目状态 | `project_truth.md`、`orchestrator_state.md`、`tasks.json`、`review_log.md`、`agent_handoff.md`、`decision_log.md` |
| **Literature Scout** | 检索和分析文献，并维护文献记录 | `project_truth.md`、`execution_context.md`、`literature_bank.md`、`decision_log.md` |
| **Experiment Driver** | 设计实验、实现代码、执行评估并记录结果 | `execution_context.md`、`experiment_ledger.md`、`research_brief.json`、`project_truth.md` |
| **Paper Writer** | 准备论文内容、图表和参考文献 | `execution_context.md`、`result_summary.md`、`literature_bank.md`、`agent_handoff.md` |
| **Reviewer** | 检查论文与实验结果的质量和一致性 | `execution_context.md`、`project_truth.md`、`result_summary.md` |

角色状态划分用于减少不必要的上下文加载；`project_truth.md` 和 `tasks.json` 则提供共享的项目进度信息。

---

## 项目状态

`$omp-setup` 完成后，会在当前项目中创建以下结构：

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

各文件的用途如下：

| 文件 | 用途 |
|:---|:---|
| `research_brief.json` | 研究主题、目标、当前阶段和成功标准 |
| `tasks.json` | 共享任务树和任务状态 |
| `project_truth.md` | 已确认的项目事实、决策和进度历史 |
| `orchestrator_state.md` | Conductor 使用的规划状态 |
| `execution_context.md` | 当前任务的范围和执行上下文 |
| `experiment_ledger.md` | 实验配置、结果和指标 |
| `result_summary.md` | 用于写作和评审的汇总结果 |
| `review_log.md` | 评审意见和必要修改 |
| `literature_bank.md` | 结构化文献笔记 |
| `agent_handoff.md` | 角色之间或委派任务之间的交接记录 |
| `decision_log.md` | 已接受和已否决的决策及其理由 |

上述文件而非 Codex 会话历史构成项目状态的持久化来源。会话结束后这些文件仍然保留，并可根据项目需要纳入版本控制。

---

## 技能

插件包含 44 个技能。系统会根据所选工作流和当前研究阶段按需加载技能。

<details>
<summary><strong>完整技能目录</strong></summary>

| 分类 | 技能 |
|:---|:---|
| **文献** | `paper-finder` · `paper-analyzer` · `paper-image-extractor` · `research-literature-trace` · `biorxiv-database` · `dataset-discovery` |
| **调研与构思** | `inno-deep-research` · `gemini-deep-research` · `inno-code-survey` · `inno-idea-generation` · `inno-idea-eval` · `research-idea-convergence` |
| **实验** | `inno-experiment-dev` · `inno-experiment-analysis` · `research-experiment-driver` · `remote-experiment` |
| **写作** | `inno-paper-writing` · `ml-paper-writing` · `scientific-writing` · `inno-figure-gen` · `inno-reference-audit` · `research-paper-handoff` |
| **规划与评审** | `inno-pipeline-planner` · `research-pipeline-planner` · `inno-paper-reviewer` · `inno-prepare-resources` · `inno-rclone-to-overleaf` |
| **演示** | `making-academic-presentations` · `inno-grant-proposal` |
| **任务委派** | `claude-code-dispatch` · `codex-dispatch` |
| **领域专用** | `academic-researcher` · `bioinformatics-init-analysis` · `research-news` |
| **Codex 工作流** | `omp-setup` · `omp-plan` · `omp-survey` · `omp-ideate` · `omp-experiment` · `omp-write` · `omp-review` · `omp-sync` · `omp-delegate` |
| **PDF 与 OCR** | `literature-pdf-ocr-library` |

</details>

项目专用技能可以添加到研究项目的 `skills/` 目录中。

---

## 生命周期钩子

| 钩子 | 触发条件 | 功能 |
|:---|:---|:---|
| `SessionStart` | Codex 会话启动 | 检测 `.pipeline/`，并根据研究概要、执行上下文和最新交接记录生成会话上下文 |
| `Stop` | 工作流轮次结束 | 执行项目状态同步逻辑 |
| `PostToolUse`（`Write\|Edit`） | Codex 写入或编辑文件 | 记录事件并检查阶段转换条件 |

自动生成的会话上下文来自项目文件，不会取代 `.pipeline/` 中的持久化记录。

---

## 任务委派

`$omp-delegate` 支持对代码和实验任务进行有边界的委派。工作流将依次：

1. 读取当前项目状态和任务；
2. 展示任务范围并请求确认；
3. 根据 `.pipeline/` 准备执行上下文；
4. 将任务委派给原生子代理或独立 Codex 终端；
5. 提交结果供用户选择接受、修改或拒绝；
6. 在结果被接受后更新 `tasks.json` 和 `project_truth.md`。

该流程确保委派任务继续使用同一套项目级状态和决策记录。

---

## 远程实验

`remote-experiment` 技能通过 `$omp-experiment` 使用，支持在远程计算资源上进行迭代实验：

```text
规划 → 实现 → 同步 → 执行 → 收集指标 → 评估
```

该功能通过 `compute-helper` CLI 使用 SSH 和 rsync。成功阈值、迭代次数上限和失败次数上限均可配置。实验结果会记录到 `experiment_ledger.md`，供后续分析和论文撰写使用。

---

## Claude Code 兼容性

仓库保留原有 Claude Code 插件及 `/omp:...` 命令。Codex CLI 与 Claude Code 使用相同的 `.pipeline/` 项目状态格式，因此使用任一入口初始化的项目均可通过另一入口继续处理。

| 能力 | Codex CLI | Claude Code |
|:---|:---|:---|
| 工作流入口 | `$omp-...` | `/omp:...` |
| 交互方式 | Plan mode 下使用 `request_user_input`；其他模式使用编号文本问题 | `AskUserQuestion` |
| 持久化项目状态 | `.pipeline/` | `.pipeline/` |
| 当前发布优先级 | 主要支持 | 兼容支持 |

新的工作流改动必须验证 Codex 行为。计划同时影响两种集成的改动，应分别在两个入口中完成验证。

---

## 开发与贡献

贡献内容应保持共享项目状态格式的兼容性，并确保中英文文档一致。

新增或修改技能时：

1. 更新 `skills/` 下的对应目录；
2. 在 `SKILL.md` 中提供有效的 YAML frontmatter；
3. 技能目录发生变化时更新 `skills/research-catalog.json`。

修改 Codex 插件时，应按需要更新 `plugins/oh-my-paper-codex/.codex-plugin/plugin.json`，并运行：

```bash
npm run codex:plugin:check
npm run codex:plugin:installer:test
```

Claude Code 插件的缓存产物发生变化时，需要单独更新对应插件和 marketplace 的版本号。

---

## 卸载

卸载时应选择与安装时相同的范围。卸载程序只删除该范围内的插件文件和 marketplace 条目，不会删除 `.pipeline/` 或 `AGENTS.md`。

### Codex：macOS 和 Linux

```bash
# 全局/个人级范围
./scripts/uninstall-codex-plugin.sh --scope global

# 项目/仓库级范围
./scripts/uninstall-codex-plugin.sh --scope project --project-root /path/to/research-project
```

如需删除检测到的两个范围，可使用 `--scope all --project-root /path/to/research-project`。

### Codex：Windows PowerShell

```powershell
# 全局/个人级范围
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-codex-plugin.ps1 --scope global

# 项目/仓库级范围
powershell -ExecutionPolicy Bypass -File .\scripts\uninstall-codex-plugin.ps1 --scope project --project-root C:\path\to\research-project
```

### Claude Code 兼容插件

```text
/plugin uninstall omp@oh-my-paper
```

---

## 许可证

本项目采用 MIT 许可证。详见 [LICENSE](./LICENSE)。

---

## 致谢

感谢 [Linux.do](https://linux.do) 社区提供的反馈与支持。
