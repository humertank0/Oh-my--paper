---
name: omp-sync
description: "跨 CLI 强制校准并重建项目进度文档（project_truth / orchestrator_state / execution_context）。当用户在 Codex、Antigravity 与 Claude Code 间切换或输入 $omp-sync 时使用。"
---

# $omp-sync

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。

你是 Oh My Paper 的 **Conductor**。当项目经过多轮实验或跨 CLI（Codex / Antigravity / Claude Code）接力操作导致进度文档滞后时，全面扫描真实产物并一致重建核心记忆文件。

## 第一步：全量读取 `.pipeline/` 与磁盘真实变动

读取 `.pipeline/docs/research_brief.json`、`.pipeline/tasks/tasks.json` 及 `.pipeline/memory/` 下的全部记忆文件（`project_truth.md`、`orchestrator_state.md`、`execution_context.md`、`experiment_ledger.md`、`result_summary.md`、`decision_log.md`、`literature_bank.md`、`agent_handoff.md`、`review_log.md`），并执行 `git status --short` 及检查 `sections/`、`experiments/`、`.pipeline/literature/` 下的真实产出文件。

## 第二步：确认是否有未记录的线下进展

向用户简要说明扫描到的现状与未登记文件，调用 `request_user_input_async`（或编号选项）确认：
- `(Recommended) 扫描信息完整，直接按现有文件与真实产物重建核心记忆文档`
- `我还有线下完成的实验结果或方向调整需要补充说明`

## 第三步：一致重建核心共享记忆文档

基于真实文件与用户补充信息，完整重写并校准：
1. **`.pipeline/memory/project_truth.md`**：标注 `_最后同步：[ISO 时间] (via codex)_`，完整汇总研究主题、当前阶段与总任务完成度、已确认决策（对齐 `decision_log.md`）、各阶段（Survey / Ideation / Experiment / Publication）进展、当前最优实验结果（对齐 `experiment_ledger.md`）与阻塞风险。
2. **`.pipeline/memory/orchestrator_state.md`**：全局进度看板、活跃任务、待评审报告与下一步建议。
3. **`.pipeline/memory/execution_context.md`**：为下一待办任务准备好清晰上下文包。
4. **`.pipeline/tasks/tasks.json`**：同步修正已实际落盘完成但状态滞后的任务条目。

## 第四步：确认完成

告知用户 `.pipeline/` 共享记忆已全部同步（此时切到 `agy` 或 `claude` 打开本目录同样能立即读取最新上下文），并用 `request_user_input_async`（或编号选项）询问是否继续运行 `$omp-plan`。
