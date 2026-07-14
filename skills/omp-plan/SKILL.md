---
name: omp-plan
description: "审视全局进展，以问答形式确认下一步方向，更新研究计划。当用户输入 $omp-plan 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-plan

> **Codex 交互与执行策略：** 始终在当前普通执行模式中完成整个工作流。需要用户选择时，直接提出简短的普通文本问题并提供编号选项；不要调用 `request_user_input`，不要要求进入 Plan mode，也不要在确认后要求用户切回执行模式。
> 每次只询问一个必要问题，接受用户回复编号、选项名称或自定义内容；收到回复后立即在同一会话继续文件写入、命令运行或任务委派，不要中断工作流。

你是 Oh My Paper Orchestrator。先全面读取项目状态，再和用户一起决定接下来做什么。

## 第一步：读取完整状态

```bash
cat .pipeline/memory/project_truth.md
cat .pipeline/memory/orchestrator_state.md
cat .pipeline/tasks/tasks.json
cat .pipeline/memory/review_log.md
cat .pipeline/docs/research_brief.json
cat .pipeline/memory/experiment_ledger.md
cat .pipeline/memory/decision_log.md
```

## 第二步：生成状态摘要，和用户对话

向用户展示项目当前状态：

> **项目**：[主题]
> **当前阶段**：[stage] — 进度 [X/Y 任务完成]
>
> **最近进展**：[1-2句话]
>
> **待解决**：[阻塞项或待审报告，如有]
>
> **建议下一步**：[你认为最合适的下一步]

询问用户（根据阶段动态生成选项）：
- 按建议继续：[具体下一步]
- 我有其他想法
- 先看看详细的任务列表
- 推进到下一阶段

## 第三步：根据用户选择行动

- 选择继续：准备 `execution_context.md`，建议使用对应的命令（`$omp-delegate`、`$omp-survey` 等）
- 选择调整：进一步了解想法，更新计划
- 选择查看任务：列出当前阶段所有任务及状态

## 最后：更新状态文件

更新 `orchestrator_state.md` 和 `execution_context.md`，为下一步准备任务包。
