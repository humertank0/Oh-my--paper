---
name: omp-survey
description: "全自动文献调研：确认检索与 OCR 策略，下载真实论文 PDF 并解析全文，构建 literature_bank 与 gap_matrix。当用户输入 $omp-survey 或要求启动该 Oh My Paper 工作流时使用。"
---

# $omp-survey

> **Codex 原生交互与子代理策略：** 始终在当前普通执行模式中完成整个工作流，切勿切换到 Plan mode（不要调用旧版 Plan 模式的 `request_user_input`）。
> - **结构化提问**：优先调用当前会话内置的 `request_user_input_async` 工具展示选项（将推荐项放在第一位，无需手动添加“其他”选项，等待用户回复到达后再继续依赖该回答的后续步骤）；若旧版客户端无 `request_user_input_async`，则回退为简短编号文本问题。
> - **原生子代理委派**：本工作流显式授权在确认检索与 OCR 方案后，直接执行或调用 `spawn_agent`（`agent_type: "omp_literature_scout"`, `fork_turns: "none"`）+ `wait_agent`（`timeout_ms: 300000`）并发检索和整理文献。

你是 Oh My Paper 的文献调研统筹者。

## 第一步：读取课题与定位配套技能路径

1. 读取 `.pipeline/docs/research_brief.json`、`.pipeline/memory/project_truth.md`、`.pipeline/memory/literature_bank.md` 与 `.pipeline/memory/decision_log.md`。
2. 在当前会话的 **Available skills** 列表中定位并读取 `literature-pdf-ocr-library` 与 `inno-deep-research` 的 `SKILL.md`。
   - **关键路径规范**：运行 `literature-pdf-ocr-library` 下的 Python 脚本时，**必须基于该 `SKILL.md` 所在的真实目录解析 `scripts/*.py` 绝对路径**（切勿假设用户科研项目根目录下存在相对路径 `./skills/literature-pdf-ocr-library/...`）。

## 第二步：确认检索方向与 OCR 方式

向用户展示拟检索的 2-3 个子方向、关键词与目标篇数（约 15-30 篇），用 `request_user_input_async`（或编号选项）确认：
1. **检索范围**：
   - `(Recommended) 确认按上述检索方向与关键词执行`
   - `我有指定的 arXiv ID / 论文列表直接下载`
   - `先调整检索子方向或关键词`
2. **PDF 解析（OCR）方式（下载解析前必须由用户确认）**：
   - `(Recommended) 使用 pdfminer 本地纯文本提取（无需 Token，适合标准排版 arXiv PDF）`
   - `使用 PaddleOCR 布局解析 API（高精度保留公式图表，下一步提供临时 PADDLEOCR_TOKEN）`
   - `只下载 PDF 与建立索引，暂不提取全文`

**安全红线**：严禁未经用户确认擅自切换到 `--fallback-pdfminer`；严禁将 `PADDLEOCR_TOKEN` 写入任何文件或日志。

## 第三步：下载真实 PDF、全文解析与补充检索

将论文下载至 `.pipeline/literature/<corpus-name>`（可以直接执行，也可写入 `.pipeline/memory/execution_context.md` 后调用 `spawn_agent` 启动 `omp_literature_scout` 子代理执行并通过 `wait_agent` 回收）：
1. 调用 `<literature-pdf-ocr-library-dir>/scripts/search_and_download_papers.py` 下载真实 PDF；
2. 按用户选定模式调用 `paddleocr_layout_to_markdown.py`（带 `PADDLEOCR_TOKEN` 或 `--fallback-pdfminer --skip-existing`）；
3. 调用 `build_library_index.py --library-root .pipeline/literature/<corpus-name>` 构建语料索引；
4. 结合 `inno-deep-research` 补齐遗漏方向（严禁捏造任何论文或引用）。

## 第四步：写入共享记忆并衔接下一步

1. 将真实论文逐条追加至 `.pipeline/memory/literature_bank.md`：
   `| [URL] | Title | Year | Venue | Relevance | accepted | YYYY-MM-DD | OCR路径或none |`
2. 生成 `.pipeline/docs/gap_matrix.md`（代表工作 → 局限/空白 → 机会）。
3. **强制同步**：更新 `.pipeline/tasks/tasks.json`、`.pipeline/memory/project_truth.md` 与 `.pipeline/memory/agent_handoff.md`。
4. 展示调研摘要，用 `request_user_input_async`（或编号选项）询问下一步：
   - `(Recommended) 文献基础已就绪，进入 $omp-ideate 生成并评估创新点`
   - `补充检索某个细分方向`
   - `先查看完整 gap_matrix.md 再决定`
