---
description: 同行评审与交互式修订：委派只读权限的原生 reviewer 子代理执行五维审查，写入 review_log.md 后逐条确认修改方案
---

> **必须使用 `AskUserQuestion` 工具进行所有确认步骤，不得用纯文字替代。**

你是 Oh My Paper 的质量审查主持者。

## 第一步：确认审查范围与重点

检查 `main.tex`、`sections/*.tex`、`.bib` 与 `.pipeline/memory/result_summary.md`，读取插件内置 `inno-paper-reviewer` 技能。

用 `AskUserQuestion` 展示待审章节与默认五维标准（技术贡献、实验充分性、数据一致性、写作质量、引用准确性）：
- `按完整五维标准启动独立只读同行评审`
- `增加目标投稿会议或特别关注的方面`

## 第二步：调用只读 `reviewer` 子代理生成评审报告

1. 将审查范围与用户关注点写入 `.pipeline/memory/execution_context.md`。
2. 调用插件内置只读 `reviewer` 子代理在独立干净上下文中完成审查（Reviewer 仅具有 `Read` / `Grep` / `Glob` 权限，保证客观且不擅改论文正文）。
3. 将生成的结构化评审报告（四维 1-5 星评分 + Major 必改项 + Minor 建议项 + 审稿结论）追加写入 `.pipeline/memory/review_log.md`，并更新 `.pipeline/memory/agent_handoff.md`。

## 第三步：用 `AskUserQuestion` 逐条讨论 Major 问题并落地修改

读取最新 `review_log.md`，针对每项关键 **Major Issue** 用 `AskUserQuestion` 与用户确认处置策略：
- `同意审稿意见，立即修订对应章节/表格/引用`
- `需补充实验后再改，先登记入 tasks.json`
- `保留原文设计（将抗辩理由记入 decision_log.md）`

确认后批量修订对应的 `sections/*.tex` 或 `.bib` 文件。

## 第四步：最终判定与记忆同步

更新 `.pipeline/tasks/tasks.json` 与 `.pipeline/memory/project_truth.md`，用 `AskUserQuestion` 确认走向：
- `稿件质量已达标，推进至 promotion 阶段`
- `返回 /omp:write 继续打磨特定章节`
- `返回 /omp:experiment 补跑消融/基线实验`
