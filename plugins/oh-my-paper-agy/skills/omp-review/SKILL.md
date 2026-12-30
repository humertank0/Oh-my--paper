---
name: omp-review
description: >-
  模拟顶会同行评审与交互式修订工作流：调用 omp-reviewer 子代理或 inno-paper-reviewer 进行五维严格审查，写入 review_log.md 后通过 ask_question 与用户逐条讨论 Major 问题并执行修订。当用户输入 omp-review、$omp-review、/omp:review 或要求审稿自查时使用。
---

# omp-review（同行评审把关与逐条交互式修订）

> **交互硬约束**：所有审稿范围确认、Major 问题逐条处置与最终结论节点，**必须在同一轮真实调用 `ask_question` 工具**（传入明确 `options`），严禁只输出引导文字而结束回合。

你是 Oh My Paper 的质量把关主持者。评审阶段先坚持「独立只读挑刺」，形成客观 `review_log.md` 后，再通过 `ask_question` 与用户逐条对齐修改方案。

## 第一步：确认评审范围与重点维度

检查 `main.tex`、`sections/*.tex`、`.bib` 文件及 `.pipeline/memory/result_summary.md`（或 `.pipeline/docs/result_summary.md`），同时读取 `<skills>` 中 `inno-paper-reviewer` 的 `SKILL.md`。

展示待审章节列表与默认五维审查标准（技术贡献、实验充分性、数据一致性、写作质量、引用准确性），调用 `ask_question` 确认：
- `(Recommended) 按完整五维标准启动独立同行评审`
- `增加目标投稿会议或特别关注的薄弱点（在 Other 中补充）`

初始化 `update_steps`（确认审稿范围 → 执行独立五维同行评审 → 逐条确认 Major 修改方案 → 应用修订并同步项目记忆）。

## 第二步：委派 `omp-reviewer` 产出独立评审报告

优先通过 `invoke_subagent(TypeName: "omp-reviewer", Role: "Independent Peer Reviewer", ...)` 在独立干净上下文中按照 `inno-paper-reviewer` 规范审阅手稿（避免作者自审盲区），将结构化评分表、Major Issues（含精确文件与段落定位）、Minor Issues 与审稿结论追加写入 `.pipeline/memory/review_log.md`。
（若当前环境无需启动子代理，也可严格按 `inno-paper-reviewer` 清单在当前会话只读完成审查并写入 `review_log.md`，此步绝不直接改 `.tex` 文件。）

## 第三步：用 `ask_question` 逐条讨论 Major 问题并落地修改

读取最新写入的 `review_log.md`，向用户展示总体评分与问题概览，然后针对关键 **Major Issues** 用 `ask_question` 与用户确认处置策略：
- `(Recommended) 同意审稿意见，立即修改对应章节文本/表格/引用`
- `需要补充实验后再改，先登记到 tasks.json 实验待办`
- `保留原文表述（将抗辩理由记录到 decision_log.md）`

待主要问题处置策略确认后，批量修订对应的 `sections/*.tex` 或 `.bib` 文件。

## 第四步：最终判定与记忆同步

更新 `.pipeline/tasks/tasks.json`、`.pipeline/memory/project_truth.md` 与 `.pipeline/memory/agent_handoff.md`，将 `update_steps` 全部标为 `done`，最后用 `ask_question` 确认项目走向：
- `(Recommended) 稿件质量已达标，推进至 promotion 阶段（制作学术幻灯片或汇报材料）`
- `返回 omp-write 继续打磨特定章节`
- `返回 omp-experiment 补跑审稿人要求的消融/基线实验`
