---
name: omp-setup
description: >-
  初始化 Oh My Paper 跨 CLI 共享研究项目结构（.pipeline/），生成兼容 Antigravity (agy)、Claude Code 与 Codex 的 AGENTS.md 和 CLAUDE.md。当用户输入 omp-setup、$omp-setup 或要求初始化学术研究项目时使用。
---

# omp-setup（初始化跨 CLI 共享研究项目）

> **交互硬约束**：本技能所有需要用户选择或确认的节点，**必须真实调用 `ask_question` 工具**（传入 `questions: [{ question, options }]`，推荐项放首位并加 `(Recommended)`）。**严禁输出“请选择下一步操作：”等悬空引导语却不调用 `ask_question` 就结束本轮回复！**

你正在为当前工作区初始化 **Oh My Paper** 研究项目，使 **Antigravity CLI (`agy`)、Claude Code (`claude`)、Codex CLI (`codex`)** 能够在同一目录下共享 `.pipeline/` 研究记忆。

## 第一步：检查本地科研运行环境与现有状态

使用 `run_command` 快速检查基础工具可用性（单条命令完成）：

```bash
node -v 2>/dev/null || echo "Node: missing" ; python3 --version 2>/dev/null || echo "Python3: missing" ; git --version 2>/dev/null || echo "Git: missing" ; agy --version 2>/dev/null || true ; codex --version 2>/dev/null || true ; claude --version 2>/dev/null || true
```

同时检查当前目录是否已经存在 `.pipeline/docs/research_brief.json`：
- **分支 A（`.pipeline/` 已存在）**：读取现有 `research_brief.json`、`tasks.json` 及 `AGENTS.md` / `CLAUDE.md` 状态，简要向用户汇报（**绝不覆盖已有研究记忆**），并在**同一轮直接调用 `ask_question`**（不要悬空输出“请选择下一步操作：”而不调用工具），提供以下选项：
  - `(Recommended) 保留现有记忆，立即进入当前阶段工作流（如 currentStage=ideation 则进入 omp-ideate，或进入 omp-plan）`
  - `保留 .pipeline/ 记忆，仅补全根目录 AGENTS.md / CLAUDE.md 的角色路由表`
  - `运行 omp-sync 校验并校准现有 .pipeline/ 记忆文档`
  - `暂时结束，无需额外操作`
  等待用户通过 `ask_question` 选择后再执行对应动作（跳过第二、三步）。
- **分支 B（`.pipeline/` 不存在）**：继续执行第二步全新初始化。

## 第二步：收集研究主题与起始阶段

1. 如果用户在触发 `omp-setup` 时**尚未说明研究主题**，请先简明询问研究课题（以及可选的总体目标/成功指标阈值，如 `val_acc > 85%` 或投稿目标会议），同时调用 `ask_question` 让用户选择起始研究阶段：
   - 问题：`你希望从哪个研究阶段开始？`
   - 选项：
     - `(Recommended) survey — 文献调研（检索真实论文、下载 PDF/OCR、梳理研究空白）`
     - `ideation — 创新点生成（基于已有文献空白生成并评估候选 Idea）`
     - `experiment — 实验验证（设计方案、编写实验代码、记录实验台账）`
     - `publication — 论文写作（基于已有实验数据按节撰写 LaTeX 与核查引用）`
2. 如果用户已经在首条消息中提供了主题，只需用 `ask_question` 确认起始阶段即可。

## 第三步：创建 `.pipeline/` 共享记忆目录与初始文件

创建目录 `.pipeline/memory`、`.pipeline/tasks`、`.pipeline/docs`、`.pipeline/.hook-events`。对以下文件遵循**「不存在才创建，已存在则保留」**原则：

1. **`.pipeline/docs/research_brief.json`**：
   ```json
   {
     "topic": "<用户研究主题>",
     "goal": "<用户研究目标，未提供可留空>",
     "currentStage": "<survey|ideation|experiment|publication>",
     "successThreshold": "<用户提供的成功标准，或 '待在实验规划阶段细化'>"
   }
   ```
2. **`.pipeline/tasks/tasks.json`**：
   ```json
   {
     "version": 1,
     "tasks": []
   }
   ```
3. **`.pipeline/memory/` 下的 9 个核心记忆文件**（若不存在则写入带标题的初始模板）：
   - `project_truth.md`（写入 `# Project Truth`、`## 研究主题`、`## 已确认决策`）
   - `orchestrator_state.md`（写入 `# Orchestrator State`）
   - `execution_context.md`（写入 `# Execution Context`）
   - `experiment_ledger.md`（写入 `# Experiment Ledger\n\n| Run ID | Date | Config | Metric | Value | Notes |\n| :--- | :--- | :--- | :--- | :--- | :--- |`）
   - `result_summary.md`（写入 `# Result Summary`）
   - `review_log.md`（写入 `# Review Log`）
   - `literature_bank.md`（写入 `# Literature Bank\n\n| URL | Title | Year | Venue | Relevance | Status | Date | OCR Path |\n| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |`）
   - `agent_handoff.md`（写入 `# Agent Handoff`）
   - `decision_log.md`（写入 `# Decision Log`）

## 第四步：生成跨 CLI 兼容的 `AGENTS.md` 与 `CLAUDE.md`

为了保证同一研究目录在 `agy`、`codex`、`claude` 下都能自动识别 `.pipeline/` 记忆：

1. 在项目根目录写入（或在不破坏用户自定义规则的前提下合并）`AGENTS.md`（`agy` 与 `codex` 自动读取），内容包含：
   - 研究主题与 `.pipeline/` 共享记忆目录说明；
   - 五大角色（Conductor / Literature Scout / Experiment Driver / Paper Writer / Reviewer）与 `.pipeline/memory/*` 按需读取映射表；
   - **子任务完成后强制同步规则**：更新 `.pipeline/tasks/tasks.json` + 追加 `.pipeline/memory/project_truth.md` + 检查当前阶段任务是否全部完成；
   - **三端原生工作流对照表**：
     - **Antigravity CLI (`agy`)**：激活 `omp-plan` / `omp-survey` / `omp-ideate` / `omp-experiment` / `omp-write` / `omp-review` / `omp-delegate` / `omp-sync` 技能，使用 `ask_question` 交互与 `invoke_subagent` 原生子代理委派；
     - **Codex CLI (`codex`)**：在普通执行模式运行 `$omp-plan` / `$omp-survey` 等工作流；
     - **Claude Code (`claude`)**：运行 `/omp:plan` / `/omp:survey` 等斜杠命令进行结构化研究管理。
2. 若根目录尚无 `CLAUDE.md`，同步创建一个简洁的 `CLAUDE.md`，引用相同的 `.pipeline/` 共享记忆协议与角色记忆映射，确保在 Claude Code 中打开同一目录时也能零配置接续。

## 第五步：汇报初始化结果并调用 `ask_question` 引导下一步

向用户简要展示环境状态与已创建的 `.pipeline/docs/research_brief.json`、`AGENTS.md`（及可选 `CLAUDE.md`），并在**同一轮必须直接调用 `ask_question`**（提供明确 `options`，绝不以空引导语结束回合）：
- `(Recommended) 立即启动起始阶段对应工作流（如 omp-survey / omp-ideate / omp-experiment / omp-write）`
- `运行 omp-plan 拆解当前阶段任务树 (tasks.json)`
- `暂时结束，我先查看已生成的文件`
