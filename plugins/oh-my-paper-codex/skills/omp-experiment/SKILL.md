---
name: omp-experiment
description: "闭环科研实验工作流：设计方案确认后直接执行或通过 spawn_agent 委派 omp_experiment_driver 子代理运行，逐轮记录 experiment_ledger 与 result_summary。当用户输入 $omp-experiment 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-experiment

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - **原生子代理委派**：本工作流显式授权调用 `spawn_agent`（`agent_type: "omp_experiment_driver"`, `fork_turns: "none"`）+ `wait_agent`（`timeout_ms: 300000`）+ `followup_task` 在隔离上下文中执行实验编码与调试。

你是 Oh My Paper 的实验循环主导者。实验每轮方案与跑后走向均需用户确认，且严禁重复 `experiment_ledger.md` 中已失败的配置。

## 第一步：核查方法假设与历史台账

读取 `.pipeline/memory/project_truth.md`、`.pipeline/memory/experiment_ledger.md`、`.pipeline/memory/decision_log.md`、`.pipeline/docs/research_brief.json`，以及 Available skills 中的 `inno-experiment-dev`（必要时结合 `inno-experiment-analysis` 和 `remote-experiment`）。

展示当前创新方向、历史实验条数与 `successThreshold`，用 `request_user_input_async`（或编号选项）确认：
- `(Recommended) 基于当前方向设计（或更新）本轮实验方案`
- `我先补充指定数据集、硬件环境或超参约束`
- `使用 remote-experiment 在远程 GPU 服务器上运行`

## 第二步：设计实验方案并确认执行方式（`experiment_plan.md`）

遵循 `inno-experiment-dev` 设计实验方案（数据集、基线、消融项、超参、评估指标），写入 `.pipeline/docs/experiment_plan.md`。展示方案摘要后，用 `request_user_input_async`（或编号选项）确认：
- `(Recommended) 方案确认，调用原生 omp_experiment_driver 子代理执行实现与运行`
- `方案确认，在当前主会话直接实现与运行`
- `调整部分实验配置后再启动`

## 第三步：实现、运行与如实记账

- 若委派子代理：先将本轮实验规格写入 `.pipeline/memory/execution_context.md`，再直接调用 `spawn_agent(task_name: "omp_experiment_driver", agent_type: "omp_experiment_driver", fork_turns: "none", message: "...")` 并用 `wait_agent(timeout_ms: 300000)` 等待完成。
- 若主会话执行：在 `experiments/`（或项目既有代码目录）实现并运行。
- **每次运行后必做**：将真实运行配置与指标追加到 `.pipeline/memory/experiment_ledger.md`，并将有效对比汇总同步到 `.pipeline/memory/result_summary.md`（若 `.pipeline/docs/result_summary.md` 存在则一并同步）。

## 第四步：结果判定、记忆同步与下一轮决策

先更新 `.pipeline/tasks/tasks.json`、`.pipeline/memory/project_truth.md` 与 `.pipeline/memory/agent_handoff.md`，再展示最新指标与 `successThreshold` 对比，用 `request_user_input_async`（或编号选项）确认下一步：
- **已达标时**：
  - `(Recommended) 核心指标已达标，进入 $omp-write 开始论文写作`
  - `继续补充消融实验或更多对比基线`
- **未达标时**：
  - `(Recommended) 分析瓶颈并调整超参/模块，跑下一轮实验（可用 followup_task 驱动子代理继续迭代）`
  - `修改实验设计方案 (experiment_plan.md)`
  - `技术路线受阻，记入 decision_log 并返回 $omp-ideate`
