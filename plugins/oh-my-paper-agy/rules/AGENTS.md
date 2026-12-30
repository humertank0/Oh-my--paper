# Oh My Paper — Antigravity CLI Research Harness Rules

> **作用域判定：** 本规则仅在当前工作区存在 `.pipeline/` 目录，或用户明确调用 `omp-*` 研究工作流（如 `omp-setup`、`omp-plan`、`omp-survey`、`omp-ideate`、`omp-experiment`、`omp-write`、`omp-review`、`omp-delegate`、`omp-sync`）时生效。若当前目录是普通非学术工程项目且无 `.pipeline/`，请忽略本规则。

## 1. 跨 CLI 共享记忆协议（`.pipeline/` 单一真源）

Oh My Paper 研究项目的状态保存在项目根目录的 `.pipeline/` 下，由 **Antigravity CLI (`agy`)、Claude Code (`claude`)、Codex CLI (`codex`)** 共同读写共享：

- `.pipeline/docs/research_brief.json` — 课题主题（`topic`）、目标（`goal`）、当前阶段（`currentStage`）、成功阈值（`successThreshold`）
- `.pipeline/tasks/tasks.json` — 跨阶段全局任务树（`survey` / `ideation` / `experiment` / `publication` / `promotion`）
- `.pipeline/memory/project_truth.md` — 核心结论、已锁定研究方向与每次子任务的进展日志
- `.pipeline/memory/orchestrator_state.md` — 统筹看板、风险项与阶段转换提示
- `.pipeline/memory/execution_context.md` — 当前待执行子任务的上下文任务包
- `.pipeline/memory/literature_bank.md` — 已核验真实文献库（含 arXiv/DOI URL 与本地 OCR 路径）
- `.pipeline/memory/experiment_ledger.md` — 历次实验运行台账（超参、指标、结论，严禁重复已失败组合）
- `.pipeline/memory/result_summary.md` — 实验核心结果汇总（供论文写作与评审对照）
- `.pipeline/memory/review_log.md` — 执行报告与同行评审意见记录
- `.pipeline/memory/agent_handoff.md` — 角色/跨 CLI 交接摘要
- `.pipeline/memory/decision_log.md` — 被否决方案及原因（防止重蹈覆辙）

**硬性纪律：**
1. **学术诚实**：严禁捏造任何论文引用、DOI/arXiv 编号、实验数值或数据集统计。
2. **子任务收尾必同步**：每完成一个阶段动作或子代理任务（调研、构思选定、单轮实验、单节写作、同行评审、任务委派），**必须立即更新** `.pipeline/tasks/tasks.json` 与 `.pipeline/memory/project_truth.md`（必要时同步 `agent_handoff.md`），保证用户随时切到 Claude Code 或 Codex CLI 都能无缝衔接。

## 2. Antigravity 原生交互与编排规范

在 `agy` 中执行研究流程时，始终使用原生工具链而非纯文本轮询：

- **结构化决策 (`ask_question` 硬约束)**：凡涉及工作模式选择、检索方向确认、OCR 模式确认、候选创新点筛选、实验继续/转向、章节评审结论等关键节点，**必须真实发起 `ask_question` 工具调用**（传入非空 `questions: [{ question, options }]`，将推荐项置于首位并标注 `(Recommended)`，不要手写编号或 `Other`）。**严禁只输出“请选择下一步操作：”之类的悬空文字却不发起 `ask_question` 工具调用就结束回合！**
- **步骤可视化 (`update_steps`)**：执行 3 步以上的研究工作流时，调用 `update_steps` 实时展示当前推进步骤。
- **原生子代理委派 (`invoke_subagent` / `run_workflow`)**：
  - 本插件内置 5 个专业角色子代理：`omp-conductor`、`omp-literature-scout`、`omp-experiment-driver`、`omp-paper-writer`、`omp-reviewer`。
  - 委派独立耗时任务（如代码实现、批量文献精读、独立同行评审）时，使用 `invoke_subagent`（对探索性代码实验可设置 `Workspace: "branch"` 隔离工作区），依赖系统 Reactive Wakeup 自动回收结果，**严禁使用 `sleep` 循环轮询文件**。
  - 需要对多篇 OCR 论文或多章节做并行扇出与汇总时，可结合 `run_workflow` 编排并发子代理。

## 3. 角色与记忆按需加载映射

切换工作角色时，先读取对应的 `.pipeline/` 记忆文件，避免无关上下文污染：

| 工作角色 | 子代理名称 | 对应工作流技能 | 必读记忆文件 |
| :--- | :--- | :--- | :--- |
| **Conductor（统筹者）** | `omp-conductor` | `omp-plan` / `omp-delegate` / `omp-sync` | `project_truth` + `orchestrator_state` + `tasks.json` + `review_log` + `agent_handoff` + `decision_log` |
| **Literature Scout（文献侦察）** | `omp-literature-scout` | `omp-survey` | `project_truth` + `execution_context` + `literature_bank` + `decision_log` |
| **Experiment Driver（实验驱动）** | `omp-experiment-driver` | `omp-experiment` | `execution_context` + `project_truth` + `experiment_ledger` + `decision_log` + `research_brief.json` |
| **Paper Writer（论文撰写）** | `omp-paper-writer` | `omp-write` | `execution_context` + `project_truth` + `result_summary` + `literature_bank` + `agent_handoff` |
| **Reviewer（同行评审）** | `omp-reviewer` | `omp-review` | `execution_context` + `project_truth` + `result_summary` + `sections/*.tex` |
