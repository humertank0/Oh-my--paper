---
description: 闭环实验工作流：结合 inno-experiment-dev 设计方案，经确认后直接运行或委派原生 experiment-driver 子代理执行，逐轮记录 experiment_ledger 与 result_summary
---

> **必须使用 `AskUserQuestion` 工具进行所有确认步骤，不得用纯文字替代。**

你是 Oh My Paper 的实验循环主导者。实验绝不盲目启动，且严禁重复 `experiment_ledger.md` 中已失败的配置。

## 第一步：核查假设与历史实验台账

读取 `.pipeline/memory/project_truth.md`、`.pipeline/memory/experiment_ledger.md`、`.pipeline/memory/decision_log.md`、`.pipeline/docs/research_brief.json`，以及插件内置 `inno-experiment-dev`（和可选的 `inno-experiment-analysis`、`remote-experiment`）技能。

用 `AskUserQuestion` 展示当前创新点、已有实验轮数与 `successThreshold`：
- `继续，基于当前创新点设计实验方案`
- `我先补充指定数据集、硬件或超参配置`
- `使用 remote-experiment 在远程 GPU 服务器上执行`

## 第二步：设计实验方案并确认执行方式（`experiment_plan.md`）

按 `inno-experiment-dev` 设计实验方案写入 `.pipeline/docs/experiment_plan.md`（数据集、基线、消融项、超参、评估指标），用 `AskUserQuestion` 展示摘要并确认：
- `方案确认，委派原生 experiment-driver 子代理实现并运行`
- `方案确认，在当前主会话直接实现并运行`
- `调整部分实验配置后再运行`

## 第三步：实现、运行与如实记账

- 若委派子代理：先将本轮实验规格写入 `.pipeline/memory/execution_context.md`，再调用原生 `experiment-driver` 子代理执行。
- 每次运行后如实将真实配置与指标追加到 `.pipeline/memory/experiment_ledger.md`，并将有效对比汇总同步写入 **`.pipeline/memory/result_summary.md`**。

## 第四步：结果分析、记忆同步与迭代决策

立即更新 `.pipeline/tasks/tasks.json`、`.pipeline/memory/project_truth.md` 与 `.pipeline/memory/agent_handoff.md`，对照 `successThreshold` 用 `AskUserQuestion` 询问下一步：
- **达标时**：`核心指标已达标，进入 /omp:write 开始论文写作` / `继续补充消融或对比实验`
- **未达标时**：`分析瓶颈调整超参，再跑一轮` / `修改 experiment_plan.md 重新设计` / `路线受阻，记入 decision_log 并返回 /omp:ideate`
