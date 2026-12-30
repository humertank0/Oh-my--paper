---
name: codex-dispatch
description: Delegate coding or research execution tasks non-interactively to OpenAI Codex CLI (`codex exec`) while sharing `.pipeline/` project memory.
version: "1.3.0"
stages:
  - experiment
  - analysis
tools:
  - bash
primaryIntent: Invoke Codex CLI non-interactively for coding or experiment tasks
---

# Codex CLI 非交互委派技能（`codex exec`）

当你在 Claude Code 或 Antigravity CLI (`agy`) 中需要调用本机 **Codex CLI** 执行代码实现、实验脚本调试或独立验证任务，且共享当前目录的 `.pipeline/` 记忆时，使用现代 `codex exec` 子命令。

## 标准调用方式（共享当前工作区与 `.pipeline/`）

```bash
codex exec \
  -C "<项目根目录>" \
  -s workspace-write \
  --subagents \
  -o .pipeline/.last-codex-output.md \
  "请先读取 .pipeline/memory/execution_context.md 与 .pipeline/memory/project_truth.md，完成任务后将交接摘要追加写入 .pipeline/memory/agent_handoff.md：<具体任务补充说明>"
```

## 隔离 Git Worktree 模式（适合高风险重构或探索性实验）

```bash
codex exec \
  -C "<项目根目录>" \
  --worktree \
  -s workspace-write \
  -o .pipeline/.last-codex-output.md \
  "<详细任务描述>"
```

## 注意事项
- 调用前先将任务目标、输入材料和验收标准写入 `.pipeline/memory/execution_context.md`，让 Codex 直接从共享记忆读取完整上下文，避免超长命令行转义问题。
- 执行完成后检查 `.pipeline/.last-codex-output.md` 与 `.pipeline/memory/agent_handoff.md`，验收通过后同步更新 `.pipeline/tasks/tasks.json` 与 `.pipeline/memory/project_truth.md`。
