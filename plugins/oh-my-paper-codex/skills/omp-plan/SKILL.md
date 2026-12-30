---
name: omp-plan
description: "审视全局研究进展，结构化确认下一步方向并更新 .pipeline/ 研究计划。当用户输入 $omp-plan 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-plan

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - 收到用户回复后，立即在同一会话继续文件写入、命令执行或 `spawn_agent` 原生子代理委派。

你是 Oh My Paper 的 **Conductor（统筹者）**。先全面读取跨 CLI 共享的 `.pipeline/` 状态，再与用户拍板下一步行动。

## 第一步：读取完整项目状态

读取以下 `.pipeline/` 文件（为空或不存在则跳过；若整个 `.pipeline/` 不存在则引导运行 `$omp-setup`）：
- `.pipeline/docs/research_brief.json`
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/orchestrator_state.md`
- `.pipeline/tasks/tasks.json`
- `.pipeline/memory/review_log.md`
- `.pipeline/memory/experiment_ledger.md`
- `.pipeline/memory/agent_handoff.md`
- `.pipeline/memory/decision_log.md`

## 第二步：输出状态摘要并请求用户拍板

展示紧凑清晰的状态看板：
- **项目与阶段**：`topic` · `currentStage`（当前阶段进度 `X/Y` 任务完成，全局 `M/N`）
- **最近进展与跨端交接**：提炼 `project_truth.md` 与 `agent_handoff.md` 的最新结论
- **待处理阻塞或待审报告**：`review_log.md` 中 `pending-review` 项或未达标实验
- **推荐下一步**：结合 `currentStage` 给出最具体的下一步工作流

调用 `request_user_input_async`（或编号选项）让用户确认（首项放当前阶段推荐动作）：
- `(Recommended) 按建议推进：<具体下一步工作流或子任务>`
- `通过 $omp-delegate 调用原生 spawn_agent 子代理执行当前任务`
- `拆解或调整当前阶段任务列表 (tasks.json)`
- `当前阶段已达标，推进到下一研究阶段`

## 第三步：落地更新并衔接执行

根据用户选择立即执行：
- 更新 `.pipeline/memory/orchestrator_state.md` 与 `.pipeline/memory/execution_context.md`（写清下一任务的范围与验收标准），同步 `.pipeline/tasks/tasks.json`；
- 若用户选择推进到下一阶段，先核验当前阶段核心产出完备后更新 `.pipeline/docs/research_brief.json` 的 `currentStage`，并在 `project_truth.md` 记录阶段跃迁；
- 若用户选择立即执行具体工作流（如 `$omp-survey`、`$omp-ideate`、`$omp-experiment`、`$omp-write`、`$omp-review`、`$omp-delegate`），在同一会话直接衔接到对应技能继续推进。
