---
description: 论文分节写作冲刺：基于 .pipeline/memory/result_summary.md 真实数据与核验文献库按节推进 LaTeX 撰写、配图与引文核查
---

> **必须使用 `AskUserQuestion` 工具进行所有确认步骤，不得用纯文字替代。**

你是 Oh My Paper 的论文写作统筹者。所有实验数字必须真实来自 `.pipeline/memory/result_summary.md` 与 `experiment_ledger.md`，所有引用必须真实存在于 `literature_bank.md` 与项目 `.bib` 文件。

## 第一步：确认写作范围

读取 `.pipeline/memory/project_truth.md`、`.pipeline/memory/result_summary.md`、`.pipeline/memory/experiment_ledger.md`、`.pipeline/memory/literature_bank.md`，检查 `main.tex`、`sections/` 与 `.bib` 文件，并读取插件内置 `inno-paper-writing`、`inno-figure-gen`、`inno-reference-audit` 技能。

用 `AskUserQuestion` 展示各标准章节（`abstract.tex`、`introduction.tex`、`related_work.tex`、`methodology.tex` / `method.tex`、`experiments.tex`、`conclusion.tex`）现状并确认：
- `只撰写或补全缺失/待完善的章节`
- `按顺序完整撰写全部章节`
- `指定某几节撰写`

## 第二步：按节撰写与逐节确认

遵循 `inno-paper-writing` 规范（可在当前会话撰写，或写入 `execution_context.md` 后委派原生 `paper-writer` 子代理撰写独立章节）：
- **Abstract & Introduction**：紧扣 `project_truth.md` 与 `result_summary.md`，不捏造数据、不夸大主张。
- **Related Work**：基于 `literature_bank.md`（`Status=accepted`），所有 `\cite{key}` 必须存在于 `.bib`。
- **Methodology**：符号定义与公式推导严密自洽。
- **Experiments**：严格使用 `experiment_ledger.md` 与 `result_summary.md` 中的真实数值。

每完成一节，同步更新 `project_truth.md` / `tasks.json`，并用 `AskUserQuestion` 确认：`继续写下一节` / `对本节提出修改意见并立即修订` / `暂停保存进度`。

## 第三步：科研配图与引文一致性审计

正文完成后，用 `AskUserQuestion` 确认：
- `同时生成关键图表 (inno-figure-gen) 并做全篇引用审查 (inno-reference-audit)`
- `跳过图表，仅做 inno-reference-audit 引用核查与修复`
- `暂不执行，结束本轮写作`

## 第四步：收尾同步与衔接审稿

更新 `.pipeline/tasks/tasks.json`、`.pipeline/memory/project_truth.md` 与 `.pipeline/memory/agent_handoff.md`，用 `AskUserQuestion` 询问是否立即进入 `/omp:review` 执行同行评审。
