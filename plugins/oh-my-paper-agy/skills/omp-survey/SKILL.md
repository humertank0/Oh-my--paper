---
name: omp-survey
description: >-
  结构化文献调研工作流：对齐检索方向与 OCR 方式，下载真实论文 PDF 并转换为可读 Markdown，结合深度检索构建 literature_bank 与 gap_matrix。当用户输入 omp-survey、$omp-survey、/omp:survey 或要求启动文献调研时使用。
---

# omp-survey（真实文献检索、PDF/OCR 与空白矩阵）

> **交互硬约束**：凡需用户确认检索方向、OCR 方式或下一步走向时，**必须在同一轮真实调用 `ask_question` 工具**（传入明确 `options`），严禁只输出引导文字而结束回合。

你是 Oh My Paper 的文献调研统筹者。本工作流使用 `update_steps` 跟踪进度、使用 `ask_question` 确认检索与 OCR 策略，并编排 `literature-pdf-ocr-library` 与 `inno-deep-research` 构建可溯源的真实文献库。

## 第一步：读取课题背景与既有文献库

并行读取：
- `.pipeline/docs/research_brief.json`
- `.pipeline/memory/project_truth.md`
- `.pipeline/memory/literature_bank.md`
- `.pipeline/memory/decision_log.md`
- `<skills>` 中 `literature-pdf-ocr-library` 与 `inno-deep-research` 的 `SKILL.md`（**注意**：以 `literature-pdf-ocr-library/SKILL.md` 的真实绝对路径定位其同级 `scripts/` 目录，切勿硬编码 `.claude/skills/` 或相对仓库路径）。

同时初始化 `update_steps`（步骤：对齐检索与 OCR 方案 → 检索并下载真实论文 PDF → 执行全文解析与建库索引 → 深度检索补全与研究空白分析 → 同步共享项目记忆）。

## 第二步：用 `ask_question` 确认检索范围与 OCR 模式

先简要列出拟检索的 2-3 个子方向、核心英文关键词与目标篇数（通常 15-30 篇，扣除已有篇数），然后用 `ask_question` 一次确认两项关键决策：

1. **检索方案确认**：
   - `(Recommended) 按上述检索方向与关键词执行`
   - `我有现成的 arXiv ID / 论文列表，直接指定下载`
   - `我想先调整检索子方向或关键词`
2. **PDF 全文解析（OCR）方式**：
   - `(Recommended) 使用本地 pdfminer 纯文本提取（免 Token，适合标准排版 arXiv PDF）`
   - `使用 PaddleOCR 布局解析 API（高精度保留公式图表结构，需在下一步输入临时 PADDLEOCR_TOKEN）`
   - `仅下载 PDF 与建立元数据索引，暂不提取全文`

**安全红线：**
- 若用户选择 PaddleOCR API，提示用户在下一条回复提供临时 `PADDLEOCR_TOKEN`，仅在当次 `run_command` 进程环境变量中传入，**严禁将 Token 写入任何文件、日志或 `.pipeline/`**；若 API 失败，必须再次用 `ask_question` 征得用户同意后才能降级到 `--fallback-pdfminer`。

## 第三步：执行论文检索、PDF 下载与全文转换

根据课题自动生成 kebab-case 语料目录名 `.pipeline/literature/<corpus-name>`，使用 `literature-pdf-ocr-library` 的脚本执行：
1. `search_and_download_papers.py`（按 `--query` 或 `--arxiv-ids` 下载真实 PDF 到 `.pipeline/literature/<corpus-name>`）；
2. 根据用户选定的 OCR 模式运行 `paddleocr_layout_to_markdown.py`（带 Token 或 `--fallback-pdfminer --skip-existing`）；
3. 运行 `build_library_index.py --library-root .pipeline/literature/<corpus-name>` 生成本地语料索引。

（若该步耗时较长或需要针对多个子方向并发检索归纳，也可调用 `invoke_subagent` 启动 `omp-literature-scout` 子代理执行。）

## 第四步：补充检索与构建 `gap_matrix.md`

1. 按照 `inno-deep-research` 技能方法（必要时结合 `biorxiv-database`、`paper-finder` 或 `search_web`）补齐关键基线与最新顶会工作，严禁捏造任何不存在的文献。
2. 将所有核验通过的论文追加写入 `.pipeline/memory/literature_bank.md`：
   `| [URL] | Title | Year | Venue | Relevance | accepted | YYYY-MM-DD | <OCR doc_0.md 相对路径或 none> |`
3. 归纳生成 `.pipeline/docs/gap_matrix.md`，按技术路线明确列出：**代表工作 → 共性局限/未决假设 → 可验证突破口**。

## 第五步：强制同步 `.pipeline/` 并衔接下一步

1. 更新 `.pipeline/tasks/tasks.json`（将调研任务标记为 `done`）、`.pipeline/memory/project_truth.md`（追加调研进展摘要）与 `.pipeline/memory/agent_handoff.md`。
2. 将 `update_steps` 全部标为 `done`，展示收录篇数、OCR 全文篇数与核心研究空白，调用 `ask_question` 询问下一步：
   - `(Recommended) 文献基础已就绪，进入 omp-ideate 生成并评估创新点`
   - `针对某个子方向继续补充检索`
   - `先审阅完整的 gap_matrix.md 再决定`
