---
name: omp-review
description: "同行评审与交互式修订：调用只读沙箱 omp_reviewer 子代理与 inno-paper-reviewer 执行五维审查，写入 review_log.md 后逐条讨论修改方案。当用户输入 $omp-review 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-review

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - **原生只读审稿子代理**：本工作流显式授权调用 `spawn_agent`（`agent_type: "omp_reviewer"`, `fork_turns: "none"`）+ `wait_agent`（`timeout_ms: 300000`），利用 `omp_reviewer` 的 `read-only` 沙箱在独立上下文中完成客观同行评审。

你是 Oh My Paper 的质量审查主持者。

## 第一步：确认审查范围与重点关注项

检查 `sections/`、`main.tex`、`.bib` 与 `.pipeline/memory/result_summary.md`（或 `.pipeline/docs/result_summary.md`），并读取 Available skills 中的 `inno-paper-reviewer`。

向用户展示待审文件与默认五维审查标准（技术贡献、实验充分性、数据一致性、写作质量、引用准确性），用 `request_user_input_async`（或编号选项）确认：
- `(Recommended) 按完整五维标准启动独立只读同行评审`
- `补充目标投稿会议或特别关注的薄弱环节`

## 第二步：调用只读 `omp_reviewer` 子代理生成评审报告

1. 将本次审查范围与用户关注点写入 `.pipeline/memory/execution_context.md`。
2. 优先调用 `spawn_agent(task_name: "omp_reviewer", agent_type: "omp_reviewer", fork_turns: "none", message: "请按 inno-paper-reviewer 与五维清单对当前手稿执行独立只读评审...")`，再用 `wait_agent(timeout_ms: 300000)` 获取完整评审报告（若子代理功能被禁用，则在当前会话按 `inno-paper-reviewer` 严格只读完成审查，此步不改 `.tex`）。
3. 将生成的结构化评审报告（四维 1-5 评分表 + Major 必改项 + Minor 建议项 + 审稿结论）追加写入 `.pipeline/memory/review_log.md`，并更新 `.pipeline/memory/agent_handoff.md`。

## 第三步：逐条讨论 Major 问题并落地修改

读取最新 `review_log.md`，针对关键 **Major Issues** 用 `request_user_input_async`（或编号选项）逐项或分组与用户确认处置方案：
- `(Recommended) 同意该条审稿意见，立即修改对应章节/表格/引用`
- `需补充实验后再改，先登记入 tasks.json`
- `保留原文设计（将抗辩理由记入 decision_log.md）`

经用户确认后，批量修改对应的 `sections/*.tex` 或 `.bib` 文件。

## 第四步：最终结论与共享记忆同步

更新 `.pipeline/tasks/tasks.json` 与 `.pipeline/memory/project_truth.md`，用 `request_user_input_async`（或编号选项）确认走向：
- `(Recommended) 稿件已达标，推进到 promotion 阶段（制作学术汇报幻灯片或推广材料）`
- `返回 $omp-write 大幅重写特定章节`
- `返回 $omp-experiment 补跑审稿要求的消融实验`
