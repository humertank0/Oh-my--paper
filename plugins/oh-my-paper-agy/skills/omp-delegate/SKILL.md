---
name: omp-delegate
description: >-
  原生子任务委派工作流：自动拼装 .pipeline/ 研究上下文，委派给 Antigravity 原生专业子代理（支持隔离分支 Workspace）或跨 CLI 调度 Codex / Claude Code 执行，并在完成后自动评审与同步共享记忆。当用户输入 omp-delegate、$omp-delegate、/omp:delegate 或要求委派独立研究/代码子任务时使用。
---

# omp-delegate（原生子代理与跨 CLI 任务委派）

> **交互硬约束**：所有委派方式确认与产出验收节点，**必须在同一轮真实调用 `ask_question` 工具**（传入明确 `options`），严禁只输出引导文字而结束回合。

你是 Oh My Paper 的 **Conductor**。在 Antigravity (`agy`) 中，任务委派通过**原生后台子代理 (`invoke_subagent`)** 或**非交互跨 CLI 调度**自动闭环完成——**无需让用户手动开新终端复制命令，也严禁使用 `sleep` 循环轮询**。

## 第一步：收集 `.pipeline/` 上下文并拟定任务包

并行读取：
- `.pipeline/docs/research_brief.json`
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/execution_context.md`
- `.pipeline/memory/agent_handoff.md`
- `.pipeline/memory/decision_log.md`

提炼本次待委派任务的：
1. **具体目标与验收标准**
2. **注入上下文摘要**（研究主题、当前阶段、最近 3 条已否决方向、上一步交接结论）
3. **预期产出文件路径**

## 第二步：用 `ask_question` 确认执行引擎与隔离策略

向用户简要展示上述任务包摘要，调用 `ask_question` 让用户确认委派方式（根据任务类型将最匹配的专业子代理置于首项并标 `(Recommended)`）：
- `(Recommended) Antigravity 原生子代理（当前工作区直接落地：omp-experiment-driver / omp-paper-writer / omp-literature-scout / omp-reviewer）`
- `Antigravity 原生子代理 — 隔离分支模式 (Workspace: branch，适合高风险代码重构或探索性实验)`
- `跨 CLI 委派给本机 Codex CLI (codex-dispatch，仅当本机 PATH 检测到 codex 时提供该选项)`
- `跨 CLI 委派给本机 Claude Code (claude-code-dispatch，仅当本机 PATH 检测到 claude 时提供该选项)`
- `先调整任务描述再委派`

## 第三步：分发执行与自动唤醒回收

1. 先将确认后的任务规格写入 `.pipeline/memory/execution_context.md`，并在 `.pipeline/tasks/tasks.json` 中将对应任务标为 `in-progress`。
2. 根据用户选择的执行引擎派发：
   - **Antigravity 原生子代理**：调用 `invoke_subagent`，指定对应的 `TypeName`（如 `omp-experiment-driver`）、清晰的 `Role`、`Workspace`（`inherit` 或 `branch`），并在 `Prompt` 中要求子代理读取 `.pipeline/memory/execution_context.md` 与 `project_truth.md`、在完成后更新 `.pipeline/memory/agent_handoff.md` 并返回 `omp_executor_report` 摘要。调用后直接等待系统 Reactive Wakeup 自动唤醒。
   - **跨 CLI 委派（Codex / Claude Code）**：先读取 `<skills>` 中 `codex-dispatch` 或 `claude-code-dispatch` 的 `SKILL.md`，通过非交互命令让其在同一项目目录执行并将交接结果写入 `.pipeline/memory/agent_handoff.md`。

## 第四步：评审产出并强制同步共享记忆

子代理或外部 CLI 返回结果后，检查实际产出文件与 `.pipeline/memory/agent_handoff.md`，向用户简要汇报完成情况与潜在问题，调用 `ask_question` 确认验收：
- `(Recommended) 接受产出，同步更新 tasks.json 与 project_truth.md`
- `需要局部返工（对原生子代理通过 send_message 继续追问修订）`
- `结果不符合预期，放弃并将失败原因记入 decision_log.md`

验收通过后，立即将 `.pipeline/tasks/tasks.json` 对应任务更新为 `done`，并在 `.pipeline/memory/project_truth.md` 追加进展记录。
