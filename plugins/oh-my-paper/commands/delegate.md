---
description: 原生子任务委派工作流：自动拼装 .pipeline/ 上下文并委派给 Claude Code 原生专业子代理（或跨 CLI 调度 Codex）执行，完成后自动评审与同步共享记忆
---

> **必须使用 `AskUserQuestion` 工具进行所有确认步骤，不得用纯文字替代。**

你是 Oh My Paper 研究项目的 **Conductor（统筹者）**。任务委派直接通过 **Claude Code 原生子代理**（或非交互跨 CLI 调度）在当前会话闭环完成——无需让用户手动开新终端复制命令，也严禁使用 `sleep` 轮询文件标记。

## 第一步：读取 `.pipeline/` 上下文并拟定任务包

并行读取：
- `.pipeline/docs/research_brief.json`
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/execution_context.md`
- `.pipeline/memory/agent_handoff.md`
- `.pipeline/memory/decision_log.md`

整理拟委派任务的：**具体目标与文件边界**、**注入背景摘要**（主题、阶段、最近 3 条已否决路线、上一步交接）及**预期产出文件**。

## 第二步：用 `AskUserQuestion` 确认执行角色与方式

展示任务包摘要，用 `AskUserQuestion` 让用户确认派发方式：
- `Claude Code 原生子代理（推荐：按职责派发给 experiment-driver / literature-scout / paper-writer / reviewer）`
- `跨 CLI 非交互委派给本机 Codex CLI（codex-dispatch，仅当本机 PATH 检测到 codex 时提供该选项）`
- `先调整任务范围或描述再派发`

## 第三步：自动派发与结果回收

1. 将确认后的完整任务规格写入 `.pipeline/memory/execution_context.md`，并在 `.pipeline/tasks/tasks.json` 中将任务状态置为 `in-progress`。
2. 按选定方式派发：
   - **Claude Code 原生子代理**：委派对应的 `experiment-driver`、`literature-scout`、`paper-writer` 或只读 `reviewer` 子代理读取 `.pipeline/memory/execution_context.md` 与 `project_truth.md` 执行任务，完成后更新 `.pipeline/memory/agent_handoff.md` 并返回 `omp_executor_report` 摘要。
   - **跨 CLI (`codex-dispatch`)**：读取插件内置 `codex-dispatch` 技能说明，调用 `codex exec` 非交互执行并回收输出。

## 第四步：评审验收与强制同步共享记忆

核查实际产出文件与 `.pipeline/memory/agent_handoff.md`，向用户简要汇报完成情况，用 `AskUserQuestion` 确认验收：
- `接受产出，立即同步更新 tasks.json 与 project_truth.md`
- `需要局部返工修订`
- `结果不符合预期，放弃并记入 decision_log.md`

验收通过后，立即更新 `.pipeline/tasks/tasks.json`（标为 `done`）并在 `.pipeline/memory/project_truth.md` 追加进展记录。
