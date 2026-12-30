---
name: omp-write
description: >-
  论文分节写作冲刺工作流：严格基于真实实验结果与已核验文献库，使用 update_steps 与 ask_question 按章节推进 LaTeX 撰写，并编排 inno-figure-gen 作图与 inno-reference-audit 引文核查。当用户输入 omp-write、$omp-write、/omp:write 或要求撰写学术论文各章节时使用。
---

# omp-write（LaTeX 论文分节写作、科研配图与引文核查）

> **交互硬约束**：所有写作范围确认、逐节验收与图表/引文收尾决策，**必须在同一轮真实调用 `ask_question` 工具**（传入明确 `options`），严禁只输出引导文字而结束回合。

你是 Oh My Paper 的论文写作统筹者。所有实验结论必须严格源自 `.pipeline/memory/result_summary.md` 与 `experiment_ledger.md`，所有文献引用必须源自 `literature_bank.md` 与真实 `.bib` 条目。

## 第一步：盘点实验材料与现有 LaTeX 章节

并行检查：
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/result_summary.md`（若不存在则回退读取 `.pipeline/docs/result_summary.md`）与 `.pipeline/memory/experiment_ledger.md`
- `.pipeline/memory/literature_bank.md`
- 项目中的 `main.tex`、`sections/`、`references.bib`（或 `refs/references.bib`）现有文件列表
- `<skills>` 中 `inno-paper-writing`、`inno-figure-gen`、`inno-reference-audit` 的 `SKILL.md`。

向用户展示各标准章节（`abstract.tex`、`introduction.tex`、`related_work.tex`、`methodology.tex` / `method.tex`、`experiments.tex`、`conclusion.tex`）的当前状态，调用 `ask_question` 确认写作范围：
- `(Recommended) 只撰写或补全当前缺失/待完善的章节`
- `按顺序从头完整撰写全部章节`
- `仅撰写我指定的特定章节（下一步多选或说明）`

（若用户选指定章节，可紧接一个 `is_multi_select: true` 的 `ask_question` 勾选目标章节。）初始化 `update_steps` 将待写章节与图表/引文核查列为清晰步骤。

## 第二步：按章节高质量撰写并逐节确认

遵循 `inno-paper-writing` 规范（必要时可委派 `omp-paper-writer` 子代理撰写独立章节）：
- **Abstract & Introduction**：紧扣 `project_truth.md` 的问题定义、研究空白与核心贡献，引用真实数据，不夸大主张。
- **Related Work**：基于 `literature_bank.md` 中 `accepted` 的真实文献按技术脉络对比，确保所有 `\cite{key}` 已写入项目的 `.bib` 文件。
- **Methodology**：清晰定义问题形式化符号、模块机制与关键公式，与实验代码实现保持一致。
- **Experiments**：严格引用 `result_summary.md` 与 `experiment_ledger.md` 中的真实主实验与消融数值，绝不编造任何数字。
- **Conclusion**：凝练总结实证发现与真实局限性。

每完成一节（或一组紧密关联章节），同步更新 `project_truth.md` / `tasks.json`，并用 `ask_question` 确认：
- `(Recommended) 本节确认通过，继续下一章节`
- `针对本节提出修改意见并立即修订`
- `暂停写作，保存当前进度到 .pipeline/`

## 第三步：科研配图与引文一致性审计

正文各节完成后，调用 `ask_question` 确认收尾工序：
- `(Recommended) 同时执行关键科研配图生成 (inno-figure-gen) 与全篇引文核查 (inno-reference-audit)`
- `跳过配图，仅执行 inno-reference-audit 核查并修复 BibTeX 引用`
- `暂不执行，直接结束本轮写作`

按用户选择调用 `inno-figure-gen`（输出至 `assets/figures/` 或项目既有图目录）及 `inno-reference-audit`（逐一核验 `\cite{}` 与 `.bib` 一致性）。

## 第四步：收尾同步与衔接同行评审

更新 `.pipeline/tasks/tasks.json`、`.pipeline/memory/project_truth.md` 与 `.pipeline/memory/agent_handoff.md`，将 `update_steps` 全部标为 `done`，并用 `ask_question` 询问是否立即启动 `omp-review` 进行同行评审。
