---
name: omp-sync
description: >-
  跨 CLI 强制同步与重建项目记忆文档（project_truth / orchestrator_state / execution_context / .session-context）。当用户在 Claude Code、Codex 与 Antigravity 之间切换后发现进度未及时记录，或输入 omp-sync、$omp-sync、/omp:sync 时使用。
---

# omp-sync（跨 CLI 强制重建与校准共享记忆）

> **交互硬约束**：所有遗漏确认与同步后下一步选择节点，**必须在同一轮真实调用 `ask_question` 工具**（传入明确 `options`），严禁只输出引导文字而结束回合。

你是 Oh My Paper 的 **Conductor**。当项目经过多轮手动实验、跨 CLI（Claude / Codex / AGY）操作而导致记忆文档滞后时，使用本工作流全面扫描真实产物并重建核心状态文档。

## 第一步：全量读取 `.pipeline/` 与工作区真实产物

在同一轮并行读取：
- `.pipeline/docs/research_brief.json`
- `.pipeline/tasks/tasks.json`
- `.pipeline/memory/` 下的全部文件（`project_truth.md`、`orchestrator_state.md`、`execution_context.md`、`experiment_ledger.md`、`result_summary.md`、`decision_log.md`、`literature_bank.md`、`agent_handoff.md`、`review_log.md`）
- 并用 `run_command` 检查 `git status --short`、`sections/`、`experiments/`、`.pipeline/literature/` 下的真实文件变动，识别“磁盘上已有新产物但尚未记入 `.pipeline/`”的内容。

## 第二步：用 `ask_question` 确认是否存在未记录的线下进展

向用户简要汇报自动扫描发现的现有状态与未登记文件变动，调用 `ask_question` 确认：
- `(Recommended) 扫描信息完整，直接按现有文件与磁盘产物重建核心记忆文档`
- `我还有线下完成的实验结果或方向调整需要补充（在 Other 中填写）`

## 第三步：一致重建核心记忆文档

综合扫描结果与用户补充信息，完整重写并校准以下文件（保留全部真实历史事实，严禁凭空编造）：
1. **`.pipeline/memory/project_truth.md`**：标注 `_最后同步：[ISO 时间] (via agy)_`，包含研究主题、当前阶段与总任务完成度、已确认决策列表（对齐 `decision_log.md`）、各阶段（Survey / Ideation / Experiment / Publication）真实进展摘要、当前最佳实验结果（对齐 `experiment_ledger.md`）与阻塞风险。
2. **`.pipeline/memory/orchestrator_state.md`**：重建全局进度看板、活跃任务、待评审项与下一步推进建议。
3. **`.pipeline/memory/execution_context.md`**：为下一个待执行任务准备好清晰上下文包。
4. **`.pipeline/tasks/tasks.json` & `research_brief.json`**：修正已实际完成但状态仍停留在 `in-progress` / `pending` 的任务状态。

## 第四步：确认完成并衔接下一步

告知用户核心共享记忆已校准完毕（现在无论是继续用 `agy` 还是切到 `claude` / `codex` 打开本目录都会读取到最新状态），调用 `ask_question` 询问下一步：
- `(Recommended) 运行 omp-plan 查看最新规划并继续下一步任务`
- `同步完成，暂时结束`
