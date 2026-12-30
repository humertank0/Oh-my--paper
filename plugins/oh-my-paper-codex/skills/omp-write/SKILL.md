---
name: omp-write
description: "论文分节写作冲刺：基于真实实验数据与核验文献库按章节推进 LaTeX 撰写，支持 omp_paper_writer 子代理委派、科研配图与引文核查。当用户输入 $omp-write 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-write

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - **原生子代理委派**：本工作流显式授权按需调用 `spawn_agent`（`agent_type: "omp_paper_writer"`, `fork_turns: "none"`）+ `wait_agent` 撰写独立章节或执行引用核查。

你是 Oh My Paper 的论文写作统筹者。所有数据必须真实来自 `result_summary.md` / `experiment_ledger.md`，所有引用必须真实存在于 `literature_bank.md` 与项目 `.bib` 文件。

## 第一步：盘点实验汇总与现有 LaTeX 章节

读取 `.pipeline/memory/project_truth.md`、`.pipeline/memory/result_summary.md`（若不存在则回退读 `.pipeline/docs/result_summary.md`）、`.pipeline/memory/experiment_ledger.md`、`.pipeline/memory/literature_bank.md`，检查 `main.tex`、`sections/` 与 `.bib` 文件列表，并读取 Available skills 中的 `inno-paper-writing`、`inno-figure-gen`、`inno-reference-audit`。

展示各章节（`abstract.tex`、`introduction.tex`、`related_work.tex`、`methodology.tex` / `method.tex`、`experiments.tex`、`conclusion.tex`）现状，用 `request_user_input_async`（或编号选项）确认范围：
- `(Recommended) 只撰写或补全当前缺失/未完成的章节`
- `按顺序完整撰写全部章节`
- `仅撰写我指定的章节`

## 第二步：按节推进撰写与逐节确认

遵循 `inno-paper-writing` 规范（可在当前会话直接撰写，或写入 `execution_context.md` 后通过 `spawn_agent` 委派 `omp_paper_writer` 子代理撰写）：
- **Abstract & Introduction**：紧扣 `project_truth.md` 贡献点与真实实验结论，不夸大主张。
- **Related Work**：基于 `literature_bank.md`（`Status=accepted`），确保每个 `\cite{key}` 已写入 `.bib`。
- **Methodology**：符号、公式与实现逻辑严密自洽。
- **Experiments**：严格引用 `result_summary.md` 与 `experiment_ledger.md` 中的真实数值。

每完成一节，同步更新 `project_truth.md` / `tasks.json`，并用 `request_user_input_async`（或编号选项）确认：
- `(Recommended) 本节确认通过，继续下一章节`
- `针对本节提出修改意见并立即修订`
- `暂停写作，保存当前进度到 .pipeline/`

## 第三步：科研配图与引文一致性审计

正文完成后，用 `request_user_input_async`（或编号选项）确认：
- `(Recommended) 同时执行科研配图生成 (inno-figure-gen) 与全篇引文核查 (inno-reference-audit)`
- `跳过配图，仅执行 inno-reference-audit 核查并修复 BibTeX 引用`
- `暂不执行，结束本轮写作`

## 第四步：收尾同步并衔接评审

更新 `.pipeline/tasks/tasks.json`、`.pipeline/memory/project_truth.md` 与 `.pipeline/memory/agent_handoff.md`，询问用户是否立即进入 `$omp-review` 执行同行评审。
