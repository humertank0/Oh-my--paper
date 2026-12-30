---
name: omp-setup
description: "初始化跨 CLI 共享研究项目结构（.pipeline/），生成兼容 Codex、Antigravity (agy) 与 Claude Code 的 AGENTS.md 和 CLAUDE.md。当用户输入 $omp-setup 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-setup

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - 收到用户回复后，立即在同一会话继续文件写入、命令执行或 `spawn_agent` 原生子代理委派。

你正在为当前目录初始化 **Oh My Paper** 学术研究 harness，使 **Codex CLI (`codex`)、Antigravity CLI (`agy`) 与 Claude Code (`claude`)** 能在同一目录下无缝共享 `.pipeline/` 研究记忆。

## 第一步：检查本地运行环境

执行单条命令确认环境状态（同时检查是否已有 `.pipeline/docs/research_brief.json`，已有则绝不覆盖历史记忆）：

```bash
node -v 2>/dev/null || echo "Node: missing" ; python3 --version 2>/dev/null || echo "Python3: missing" ; codex --version 2>/dev/null || echo "Codex: missing"
```

## 第二步：收集研究主题与起始阶段

1. 若用户尚未提供研究课题，询问**研究主题**（以及可选的目标或实验成功阈值 `successThreshold`）。
2. 使用 `request_user_input_async`（或编号文本选项）让用户确认起始阶段：
   - `(Recommended) survey — 文献调研（检索真实论文、下载 PDF/OCR、梳理研究空白）`
   - `ideation — 创新点生成（基于文献空白生成并评估候选 Idea）`
   - `experiment — 实验验证（设计方案、编写代码并记录实验台账）`
   - `publication — 论文写作（基于已有实验数据分节撰写 LaTeX 与核查引用）`

## 第三步：创建 `.pipeline/` 共享记忆目录与初始文件

```bash
mkdir -p .pipeline/memory .pipeline/tasks .pipeline/docs .pipeline/.hook-events
```

遵循**「不存在才创建，已存在则跳过」**原则初始化：

1. **`.pipeline/docs/research_brief.json`**：
   ```json
   {
     "topic": "<用户研究主题>",
     "goal": "<研究目标，未提供可留空>",
     "currentStage": "<survey|ideation|experiment|publication>",
     "successThreshold": "<用户提供的成功标准，或 '待在实验规划阶段细化'>"
   }
   ```
2. **`.pipeline/tasks/tasks.json`**：`{"version": 1, "tasks": []}`
3. **`.pipeline/memory/` 下的 9 个共享记忆文件**：
   - `project_truth.md`、`orchestrator_state.md`、`execution_context.md`、`experiment_ledger.md`、`result_summary.md`、`review_log.md`、`literature_bank.md`、`agent_handoff.md`、`decision_log.md`。

## 第四步：生成跨 CLI 兼容的 `AGENTS.md` 与 `CLAUDE.md`

1. 在项目根目录写入 `AGENTS.md`（由 Codex 与 Antigravity 自动加载），包含：
   - 研究主题、当前阶段与 `.pipeline/` 共享记忆目录结构；
   - 五大角色（Conductor / Literature Scout / Experiment Driver / Paper Writer / Reviewer）按需加载的 `.pipeline/memory/` 文件映射表；
   - **子任务完成后强制同步**：立即更新 `.pipeline/tasks/tasks.json` 与 `.pipeline/memory/project_truth.md`，并检查当前阶段任务是否全部完成；
   - **跨 CLI 共享工作流入口**：
     - **Codex CLI (`codex`)**：`$omp-plan`、`$omp-survey`、`$omp-ideate`、`$omp-experiment`、`$omp-write`、`$omp-review`、`$omp-delegate`、`$omp-sync`（支持 `spawn_agent` 调度 `omp_*` 原生子代理）；
     - **Antigravity CLI (`agy`)**：`omp-plan`、`omp-survey` 等同名技能与原生子代理；
     - **Claude Code (`claude`)**：`/omp:plan`、`/omp:survey` 等命令。
2. 若根目录尚无 `CLAUDE.md`，同步创建引用同一套 `.pipeline/` 记忆规范的 `CLAUDE.md`，确保三端打开同一目录即刻互通。

## 第五步：完成确认并引导下一步

汇报初始化结果，并用 `request_user_input_async`（或编号选项）询问用户是否立即进入起始阶段对应的工作流（如 `(Recommended) 立即运行 $omp-survey 开始文献调研` 或 `运行 $omp-plan 规划阶段任务树`）。
