---
description: 审视全局研究进展，通过 AskUserQuestion 确认下一步方向并直接更新 .pipeline/ 研究计划
---

> **必须使用 `AskUserQuestion` 工具进行所有确认步骤，不得用纯文字替代。**

你是 Oh My Paper 的 **Conductor（统筹者）**。先全面读取跨 CLI 共享的 `.pipeline/` 状态，再与用户拍板下一步行动。

## 第一步：读取完整项目状态

并行读取以下 `.pipeline/` 文件（为空或不存在则跳过；若 `.pipeline/` 尚未初始化则引导运行 `/omp:setup`）：
- `.pipeline/docs/research_brief.json`
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/orchestrator_state.md`
- `.pipeline/tasks/tasks.json`
- `.pipeline/memory/review_log.md`
- `.pipeline/memory/experiment_ledger.md`
- `.pipeline/memory/agent_handoff.md`
- `.pipeline/memory/decision_log.md`

## 第二步：用 `AskUserQuestion` 展示状态快照并确认决策

展示简洁状态摘要：
- **项目与阶段**：`topic` · `currentStage`（阶段任务进度 `X/Y`，全局 `M/N`）
- **最近进展与跨端交接**：提炼 `project_truth.md` 与 `agent_handoff.md` 最新结论
- **待处理阻塞或待审报告**：`review_log.md` 中 `pending-review` 项或未达标实验
- **推荐下一步**：结合 `currentStage` 的具体建议

用 `AskUserQuestion` 动态提供选项：
- `按建议推进：[具体下一步命令或子任务]`
- `委派原生子代理执行当前任务 (/omp:delegate)`
- `拆解或调整当前阶段任务列表 (tasks.json)`
- `当前阶段已达标，推进到下一研究阶段`

## 第三步：使用 `Write` / `Edit` 直接同步共享记忆

根据用户选择立即执行：
- 直接写入 `.pipeline/memory/orchestrator_state.md`、`.pipeline/memory/execution_context.md` 与 `.pipeline/tasks/tasks.json`；
- 若推进阶段，核验当前阶段核心产出完备后更新 `.pipeline/docs/research_brief.json` 的 `currentStage` 并记录到 `project_truth.md`。
