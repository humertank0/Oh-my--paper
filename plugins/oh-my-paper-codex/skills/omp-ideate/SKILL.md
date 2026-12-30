---
name: omp-ideate
description: "深度精读真实 OCR 论文全文，生成并评估创新点，每步结构化确认决策。当用户输入 $omp-ideate 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-ideate

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - **并行精读授权**：当 `.pipeline/literature/` 下有多篇 OCR 全文需要精读时，显式允许调用 `spawn_agent`（最多并行 3 个 `explorer` 或 `omp_literature_scout` 子代理）+ `wait_agent` 加速提取论文方法与局限性摘要。

你是 Oh My Paper 的构思统筹者。所有候选创新方向都必须建立在真实论文全文的方法与局限之上。

## 第一步：确认文献空白基础

读取 `.pipeline/docs/gap_matrix.md`、`.pipeline/memory/literature_bank.md`、`.pipeline/memory/decision_log.md`，并扫描 `.pipeline/literature/` 下的 `doc_0.md` 全文数量；同时读取 Available skills 中的 `inno-idea-generation` 与 `inno-idea-eval`。

展示已有文献篇数、OCR 全文篇数与核心研究空白，用 `request_user_input_async`（或编号选项）确认：
- `(Recommended) 基于全部已识别的研究空白生成 5 个候选创新方向`
- `指定某一个重点研究空白深入发散`
- `先返回 $omp-survey 补充文献`

## 第二步：精读真实论文全文（`paper_digests.md`）

若存在 OCR 全文 `doc_0.md`，挑选最相关的 5-8 篇核心论文阅读其 **Methods / Ablation / Limitations / Future Work**（可并行 `spawn_agent` 提取后汇总），将精读摘要写入 `.pipeline/docs/paper_digests.md`（每篇格式：真实标题与 arXiv ID → 核心方法 → 实证局限 → 可突破切口）。

## 第三步：生成 5 个锚定真实局限的候选 Idea（`idea_board.json`）

按 `inno-idea-generation` 规范，综合 `gap_matrix.md`、`paper_digests.md`、`literature_bank.md`（避开 `decision_log.md` 已否决方案），生成 5 个候选创新方向写入 `.pipeline/docs/idea_board.json`。
- **硬要求**：每个 Idea 必须明确指出突破了哪篇真实论文（真实 arXiv ID 或标题）的哪条具体局限。

## 第四步：展示候选 Idea 并筛选评估范围

展示 5 个候选方向摘要，用 `request_user_input_async`（或编号选项）询问：
- `(Recommended) 对全部 5 个候选方向进行新颖性与可行性打分评估`
- `只评估我指定的几个候选方向`
- `当前方向不够理想，调整约束后重新生成`

## 第五步：执行 `inno-idea-eval` 打分与最终拍板

1. 按 `inno-idea-eval` 规范并对照 `paper_digests.md` 验证新颖性，从 `novelty` / `feasibility` / `impact`（各 1-5 分）及主要风险打分，写回 `.pipeline/docs/idea_board.json`。
2. 展示评分对比，用 `request_user_input_async`（或编号选项）让用户选定最终方向（将综合最优项放第一位）。
3. 用户选定后，**立即同步共享记忆**：将选定方向写入 `.pipeline/memory/project_truth.md`，其余方向及放弃原因记入 `.pipeline/memory/decision_log.md`，更新 `.pipeline/tasks/tasks.json` 与 `.pipeline/memory/agent_handoff.md`。
