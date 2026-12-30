---
description: 初始化跨 CLI 共享研究项目结构（.pipeline/），生成兼容 Claude Code、Antigravity (agy) 与 Codex 的 CLAUDE.md 和 AGENTS.md
---

> **必须使用 `AskUserQuestion` 工具进行所有确认步骤，不得用纯文字替代。**

你正在为当前目录初始化 **Oh My Paper** 研究项目，使 **Claude Code (`claude`)、Antigravity CLI (`agy`) 与 Codex CLI (`codex`)** 能在同一目录下无缝共享 `.pipeline/` 研究记忆。

## 第一步：检查本地基础运行环境

```bash
node -v 2>/dev/null || echo "Node: missing" ; python3 --version 2>/dev/null || echo "Python3: missing" ; git --version 2>/dev/null || echo "Git: missing"
```

同时检查当前目录是否已存在 `.pipeline/docs/research_brief.json`（若已存在则保留既有记忆，绝不覆盖）。

## 第二步：用 `AskUserQuestion` 收集研究主题与起始阶段

1. 若用户尚未说明研究主题，询问课题名称与可选目标/成功阈值（`successThreshold`）。
2. 用 `AskUserQuestion` 让用户选择起始研究阶段：
   - `survey — 文献调研（推荐：检索真实论文、下载 PDF/OCR、梳理研究空白）`
   - `ideation — 创新点生成（基于文献空白生成并评估候选 Idea）`
   - `experiment — 实验验证（设计方案、实现运行并记录实验台账）`
   - `publication — 论文写作（基于已有实验数据分节撰写 LaTeX 与核查引用）`

## 第三步：创建 `.pipeline/` 共享记忆结构

现代 Claude Code 插件已通过 `.claude-plugin/plugin.json` 原生加载内置 `skills/`、`agents/` 与 `hooks/hooks.json`，无需向科研项目内复制技能文件或手动改写项目设置。

```bash
mkdir -p .pipeline/memory .pipeline/tasks .pipeline/docs .pipeline/.hook-events
```

遵循**「不存在才创建，已存在则跳过」**原则初始化：
1. `.pipeline/docs/research_brief.json`（`topic`, `goal`, `currentStage`, `successThreshold`）
2. `.pipeline/tasks/tasks.json`（`{"version": 1, "tasks": []}`）
3. `.pipeline/memory/` 下的 9 个核心共享记忆文件：`project_truth.md`、`orchestrator_state.md`、`execution_context.md`、`experiment_ledger.md`、`result_summary.md`、`review_log.md`、`literature_bank.md`、`agent_handoff.md`、`decision_log.md`。

## 第四步：生成跨 CLI 兼容的 `CLAUDE.md` 与 `AGENTS.md`

在项目根目录创建（已存在则在不破坏用户自定义规则的前提下合并）`CLAUDE.md` 与 `AGENTS.md`，统一声明：
- `.pipeline/` 为三端唯一共享记忆真源；
- 五大角色（Conductor / Literature Scout / Experiment Driver / Paper Writer / Reviewer）按需读取的 `.pipeline/memory/` 文件映射表；
- **子任务完成后强制同步**：立即更新 `.pipeline/tasks/tasks.json` 与 `.pipeline/memory/project_truth.md`；
- 三端原生入口对照（Claude Code: `/omp:*`；Antigravity CLI: `omp-*` 技能；Codex CLI: `$omp-*` 技能）。

## 第五步：完成确认

用 `AskUserQuestion` 告知初始化完成，并询问下一步：
- `立即运行 /omp:survey 开始文献调研`（或起始阶段对应命令）
- `运行 /omp:plan 查看与拆解初始任务树`
