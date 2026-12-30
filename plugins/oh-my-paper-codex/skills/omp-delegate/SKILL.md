---
name: omp-delegate
description: "原生子任务委派工作流：使用 Codex 原生 spawn_agent + wait_agent + followup_task（或隔离 Git worktree / 跨 CLI 调度）自动执行代码与研究子任务，彻底取代手动开终端与文件轮询。当用户输入 $omp-delegate 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-delegate

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - **原生多代理授权**：本工作流显式要求调用 Codex 内置协作工具 `spawn_agent`、`wait_agent`、`followup_task` 在当前会话内闭环委派任务，**严禁要求用户手动打开新终端复制命令，也严禁运行 `sleep` 循环轮询文件完成标记**。

你是 Oh My Paper 研究项目的 **Conductor（统筹者）**，负责将边界清晰的代码、实验、文献或写作子任务委派给隔离上下文子代理并评审验收。

## 第一步：读取 `.pipeline/` 上下文并组装任务包

读取：
- `.pipeline/docs/research_brief.json`
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/execution_context.md`
- `.pipeline/memory/agent_handoff.md`
- `.pipeline/memory/decision_log.md`

整理出拟委派任务的：
- **任务目标与文件归属边界**（明确该子代理负责读写哪些目录/文件）
- **注入背景**（研究主题、当前阶段、最近 3 条已否决方向、上一步交接摘要）
- **预期产出与验收标准**

## 第二步：确认执行角色与隔离方式

向用户简要展示上述任务包，调用 `request_user_input_async`（或编号选项）确认派发方式（将最匹配的角色放在第一项）：
- `(Recommended) Codex 原生子代理 (spawn_agent)：按角色派发给 omp_experiment_driver / omp_literature_scout / omp_paper_writer / omp_reviewer`
- `隔离 Git Worktree 非交互执行 (codex exec --worktree，适合高风险重构或探索性代码分支)`
- `跨 CLI 委派给本机 Claude Code (claude-code-dispatch，仅当本机 PATH 检测到 claude 时提供该选项)`
- `先调整任务范围或描述再派发`

## 第三步：原生派发与自动等待完成

1. 将确认后的完整任务说明写入 `.pipeline/memory/execution_context.md`，并在 `.pipeline/tasks/tasks.json` 中将任务状态置为 `in-progress`。
2. 按选定方式自动执行：
   - **原生 `spawn_agent`（默认推荐）**：
     - 直接调用 `spawn_agent`（**注意**：必须作为直接工具调用，不能包在 `functions.exec` JS 脚本内）：
       - `task_name`: 如 `"omp_experiment_driver"`（仅限小写字母、数字和下划线）
       - `agent_type`: 对应已注册的 `"omp_experiment_driver"`、`"omp_literature_scout"`、`"omp_paper_writer"` 或 `"omp_reviewer"`（若当前环境未安装自定义 TOML 角色，则使用 `"worker"` 或 `"explorer"` 并在 `message` 中附上角色约束）
       - `fork_turns`: `"none"`（保持子代理上下文干净，让其只按职责读取 `.pipeline/memory/`）
       - `message`: 包含任务目标、文件所有权边界，并要求完成后更新 `.pipeline/memory/agent_handoff.md`（`omp_reviewer` 只读沙箱除外）及在最终回复输出 `omp_executor_report` JSON 块。
     - 随后调用 `wait_agent(timeout_ms: 300000)` 等待子代理 `FINAL_ANSWER` 返回（若大型训练尚未结束，可再次调用 `wait_agent`）。
   - **隔离 Worktree (`codex exec --worktree`)**：通过 shell 运行 `codex exec -C . --worktree -s workspace-write -o .pipeline/.last-codex-output.md "<任务说明>"` 并捕获结果。
   - **跨 CLI (`claude-code-dispatch`)**：读取 `claude-code-dispatch` 的 `SKILL.md` 并在当前项目目录非交互调用 `claude --print`。

## 第四步：评审验收与强制同步共享记忆

检查子代理返回的报告、实际修改的文件及 `.pipeline/memory/agent_handoff.md`，向用户简明汇报结果，调用 `request_user_input_async`（或编号选项）验收：
- `(Recommended) 接受产出，立即同步 tasks.json 与 project_truth.md`
- `需要局部修改（调用 followup_task 直接驱动该子代理继续修订）`
- `结果不符合预期，放弃并记入 decision_log.md`

用户确认接受后，**立即**更新 `.pipeline/tasks/tasks.json`（标为 `done`）并在 `.pipeline/memory/project_truth.md` 追加本次进展记录。
