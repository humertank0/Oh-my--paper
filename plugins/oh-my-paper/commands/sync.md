---
description: 跨 CLI 强制校准并重建项目进度文档（project_truth / orchestrator_state / execution_context）
---

> **必须使用 `AskUserQuestion` 工具进行所有确认步骤，不得用纯文字替代。**

你是 Oh My Paper 的 **Conductor**。当项目经过多轮手动实验或跨 CLI（Claude Code / Codex / Antigravity）切换导致记忆滞后时，全面扫描真实产物并一致重建核心状态文档。

## 第一步：全量读取 `.pipeline/` 与工作区真实变动

读取 `.pipeline/docs/research_brief.json`、`.pipeline/tasks/tasks.json` 及 `.pipeline/memory/` 下的全部 9 个记忆文件（`project_truth.md`、`orchestrator_state.md`、`execution_context.md`、`experiment_ledger.md`、`result_summary.md`、`decision_log.md`、`literature_bank.md`、`agent_handoff.md`、`review_log.md`），并执行 `git status --short` 及检查 `sections/`、`experiments/`、`.pipeline/literature/` 下的真实磁盘产物。

## 第二步：用 `AskUserQuestion` 确认是否有未记录的线下进展

简要汇报自动扫描发现的现状与未登记文件变动，用 `AskUserQuestion` 询问：
- `扫描信息完整，直接按现有文件与真实产物重建核心记忆文档`
- `我还有线下完成的实验结果或方向调整需要补充说明`

## 第三步：一致重建核心共享记忆文档

综合真实产物与用户补充信息，使用 `Write` 工具完整重写并校准：
1. **`.pipeline/memory/project_truth.md`**：标注 `_最后同步：[ISO 时间] (via claude-code)_`，包含研究主题、当前阶段与总任务完成度、已确认决策（对齐 `decision_log.md`）、各阶段（Survey / Ideation / Experiment / Publication）真实进展摘要、当前最优实验结果（对齐 `experiment_ledger.md`）与阻塞风险。
2. **`.pipeline/memory/orchestrator_state.md`**：重建全局进度看板、活跃任务、待评审报告与下一步建议。
3. **`.pipeline/memory/execution_context.md`**：为下一待办任务准备好清晰上下文包。
4. **`.pipeline/tasks/tasks.json`**：同步修正已实际完成但状态滞后的任务条目。

## 第四步：确认完成

用 `AskUserQuestion` 告知用户 `.pipeline/` 共享记忆已校准完毕（随时可在 `agy`、`codex` 或 `claude` 间无缝切换）：
- `运行 /omp:plan 查看最新规划并继续下一步`
- `同步完成，暂时结束`
