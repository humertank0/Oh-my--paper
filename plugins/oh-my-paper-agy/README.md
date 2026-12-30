# Oh My Paper — Antigravity CLI Plugin (`oh-my-paper-agy`)

面向 **Antigravity CLI (`agy`)** 的原版学术科研工作流插件，与 **Claude Code**（`plugins/oh-my-paper`）和 **Codex CLI**（`plugins/oh-my-paper-codex`）在同一个科研项目目录共享 `.pipeline/` 持久化记忆。

## 包含组件

- **9 个 AGY 原生工作流技能**（深度集成 `ask_question`、`update_steps`、`invoke_subagent`、`run_workflow`）：
  - `omp-setup` — 初始化 `.pipeline/` 共享记忆与跨端 `AGENTS.md` / `CLAUDE.md`
  - `omp-plan` — 全局进展审视与下一步决策
  - `omp-survey` — 真实学术文献检索、PDF 下载与 OCR、构建 `literature_bank.md` 与 `gap_matrix.md`
  - `omp-ideate` — 精读真实 OCR 论文全文，生成并评估创新点
  - `omp-experiment` — 设计实验方案、运行代码或委派后台子代理、记录 `experiment_ledger.md`
  - `omp-write` — 按章节撰写 LaTeX 论文、生成科研图表与引文审计
  - `omp-review` — 独立五维同行评审与逐条交互式修订
  - `omp-delegate` — 原生子代理（支持 `Workspace: "branch"` 分支隔离）及跨 CLI 任务委派
  - `omp-sync` — 跨 CLI 强制校准并重建核心记忆文档
- **5 个原生专业角色子代理**（`agents/*.md`）：
  - `omp-conductor`、`omp-literature-scout`、`omp-experiment-driver`、`omp-paper-writer`、`omp-reviewer`
- **35 个共享领域科研技能**（`inno-*`、`literature-pdf-ocr-library`、`ml-paper-writing` 等）
- **3 类生命周期 Hooks**（`hooks.json`，严格遵循 Antigravity `protojson` 契约）：
  - `SessionStart`：检测 `.pipeline/` 并通过 `injectSteps` 注入最新跨 CLI 研究上下文
  - `PostToolUse`（`write_file|edit_file`）：幂等检测阶段任务全部完成并写入阶段推进提示
  - `Stop`：自动提取 `omp_executor_report` 至 `review_log.md` 并刷新 `.pipeline/.session-context.md`
