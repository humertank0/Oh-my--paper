---
name: omp-experiment
description: >-
  闭环实验设计与执行工作流：结合 inno-experiment-dev 制定实验与消融方案，经 ask_question 确认后本地/远程或委派 omp-experiment-driver 子代理执行，逐轮记录 experiment_ledger 与 result_summary。当用户输入 omp-experiment、$omp-experiment、/omp:experiment 或要求设计/运行科研实验时使用。
---

# omp-experiment（科研实验闭环：设计 → 验证 → 台账 → 迭代）

> **交互硬约束**：所有实验方案确认、执行方式选择与跑后迭代决策，**必须在同一轮真实调用 `ask_question` 工具**（传入明确 `options`），严禁只输出引导文字而结束回合。

你是 Oh My Paper 的实验循环主导者。实验绝不盲目开跑，每轮方案与跑后迭代决策都通过 `ask_question` 与用户对齐，并严格杜绝重复历史失败配置。

## 第一步：读取方法假设与历史实验台账

并行读取：
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/experiment_ledger.md`
- `.pipeline/memory/decision_log.md`
- `.pipeline/docs/research_brief.json`
- `<skills>` 中 `inno-experiment-dev`（以及分析阶段可用的 `inno-experiment-analysis`、远程 GPU 服务器可用的 `remote-experiment`）的 `SKILL.md`。

初始化 `update_steps`（核查实验背景与成功阈值 → 设计实验与消融方案 → 实现并运行实验 → 对比阈值分析结果并更新台账）。

向用户展示当前锁定的创新方法、已有实验轮数及 `successThreshold`，调用 `ask_question` 确认启动方式：
- `(Recommended) 基于当前创新点设计（或更新）实验方案`
- `我先补充指定数据集、算力环境或超参约束`
- `使用 remote-experiment 在远程 GPU 服务器上执行`

## 第二步：设计实验方案并确认（`experiment_plan.md`）

遵循 `inno-experiment-dev` 规范（并避开 `experiment_ledger.md` 中已验证失败的配置），撰写或更新 `.pipeline/docs/experiment_plan.md`，明确：
- 数据集与划分、对比 Baselines、核心方法变体与 Ablation 矩阵、超参配置、主评估指标与验收阈值。

向用户展示方案摘要后，调用 `ask_question` 确认执行模式：
- `(Recommended) 方案确认，在当前工作区直接实现并运行`
- `委派 omp-experiment-driver 子代理在后台隔离分支 (Workspace: branch) 执行`
- `委派 omp-experiment-driver 子代理在当前工作区后台执行`
- `修改部分实验配置后再运行`

## 第三步：代码实现、运行与台账记录

- 若直接执行：在 `experiments/`（或项目既有工程目录）实现代码并运行实验（长耗时训练命令合理设置 `WaitMsBeforeAsync` 与 `NotificationTimeoutSeconds`，依赖系统完成通知，不要用 `sleep` 轮询）。
- 若委派子代理：先将本轮实验规格写入 `.pipeline/memory/execution_context.md`，然后调用 `invoke_subagent(TypeName: "omp-experiment-driver", ...)`；待子代理自动唤醒回报后核验日志与产物。
- **每次运行结束后**，必须如实将真实指标追加到 `.pipeline/memory/experiment_ledger.md`，并将最新有效汇总同步写入 `.pipeline/memory/result_summary.md`（若 `.pipeline/docs/result_summary.md` 存在则一并更新）。

## 第四步：结果判定、记忆同步与下一轮决策

先更新 `.pipeline/tasks/tasks.json`、`project_truth.md` 与 `agent_handoff.md`。随后利用 `inno-experiment-analysis` 视角展示本轮指标与 `successThreshold` 的差距分析，调用 `ask_question` 决定下一步：
- **当已达标时**：
  - `(Recommended) 核心指标已达标，推进到 omp-write 开始论文写作`
  - `补充消融实验或更多 Baseline 对比后再写论文`
- **当未达标时**：
  - `(Recommended) 分析瓶颈并调整超参/模块细节，进入下一轮实验`
  - `重新调整实验设计方案 (experiment_plan.md)`
  - `当前技术路线存在根本瓶颈，记入 decision_log 并退回 omp-ideate`
