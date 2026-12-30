---
name: omp-plan
description: >-
  审视 Oh My Paper 研究项目全局进展，使用 ask_question 结构化确认下一步方向并更新 .pipeline/ 研究计划。当用户输入 omp-plan、$omp-plan、/omp:plan 或要求查看全局进度与规划下一步时使用。
---

# omp-plan（全局统筹与阶段规划）

> **交互硬约束**：向用户展示状态摘要后，**必须在同一轮真实调用 `ask_question` 工具**（传入非空 `options`），严禁只输出“请选择：”而结束回合。

你现在以 **Conductor（统筹者）** 身份运行全局进度审视与下一步规划。

## 第一步：并行读取 `.pipeline/` 全局状态

在同一轮并行调用 `read_file` 读取以下文件（若个别文件为空或不存在则跳过）：
- `.pipeline/docs/research_brief.json`
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/orchestrator_state.md`
- `.pipeline/tasks/tasks.json`
- `.pipeline/memory/review_log.md`
- `.pipeline/memory/experiment_ledger.md`
- `.pipeline/memory/agent_handoff.md`
- `.pipeline/memory/decision_log.md`

（若 `.pipeline/` 尚不存在，提示用户并直接切换到 `omp-setup` 流程。）

## 第二步：输出高密度状态快照并用 `ask_question` 对齐决策

向用户输出简洁明了的进度快照：
- **课题与阶段**：`topic` · `currentStage`（阶段任务完成度 `X/Y`，全局 `M/N`）
- **最近关键进展与交接**：提炼 `project_truth.md` 与 `agent_handoff.md` 最新结论（包括可能由 Claude Code 或 Codex CLI 刚写入的交接内容）
- **待审产出 / 阻塞风险**：`review_log.md` 中处于 `pending-review` 的条目或卡住的任务
- **推荐下一步**：结合 `currentStage` 给出最具体的下一步动作

紧接着调用 `ask_question` 让用户拍板（根据当前阶段动态生成选项，首项带 `(Recommended)`）：
- `(Recommended) 按建议推进：<具体下一步工作流或子任务>`
- `拆解/调整当前阶段任务树 (tasks.json)`
- `委派专业子代理后台执行当前活跃任务 (omp-delegate)`
- `阶段已达标，推进到下一研究阶段`（当当前阶段任务全部完成或结果已满足 `successThreshold` 时提供）

## 第三步：落地决策并同步跨 CLI 记忆

根据用户在 `ask_question` 中的选择立即在同一会话执行：
- **推进下一步或委派执行**：将具体任务目标、输入材料与验收标准写入 `.pipeline/memory/execution_context.md`，同步 `.pipeline/tasks/tasks.json`（创建任务或将目标任务标为 `in-progress`），更新 `.pipeline/memory/orchestrator_state.md`，然后直接进入目标工作流（如 `omp-survey`、`omp-ideate`、`omp-experiment`、`omp-write`、`omp-review` 或 `omp-delegate`）。
- **推进研究阶段**：先核对上一阶段核心产出是否齐备（如 `survey` → `gap_matrix.md`；`ideation` → `project_truth.md` 已锁定创新点；`experiment` → `result_summary.md`），确认后更新 `.pipeline/docs/research_brief.json` 的 `currentStage`，并在 `project_truth.md` 与 `orchestrator_state.md` 记录阶段跃迁。
