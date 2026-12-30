/**
 * on-session-start.mjs (Codex CLI Native Hook)
 * Injects shared .pipeline/ context into Codex via `hookSpecificOutput.additionalContext`
 * when inside an Oh My Paper research project; outputs `{}` otherwise.
 */
import { buildSessionContext, readHookInput, resolveResearchProjectRoot } from "./omp-pipeline.mjs";

async function main() {
  const { raw, json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) {
    if (json) process.stdout.write("{}\n");
    return;
  }

  const result = await buildSessionContext(projectRoot, { client: "codex" });
  if (!result) {
    if (json) process.stdout.write("{}\n");
    return;
  }

  const { state, markdown } = result;
  const additionalContext = [
    markdown,
    "",
    "## Codex 会话启动指引",
    `当前目录是 Oh My Paper 跨 CLI 共享研究项目（根目录: \`${state.projectRoot}\`）。`,
    "1. 若用户首条消息已指定 `$omp-*` 工作流或明确任务，直接按该工作流读取对应 `.pipeline/memory/` 文件推进，不要重复询问角色。",
    `2. 若用户首条消息未指定具体任务，优先调用 \`request_user_input_async\`（若不可用则输出简短编号文本问题，切勿进入 Plan mode）让用户选择工作模式（将当前阶段 \`${state.currentStage}\` 推荐项放在第一位）：`,
    "   - `统筹规划 ($omp-plan)` — 审视全局进展、评审产出、分配下一步",
    "   - `文献调研 ($omp-survey)` — 检索真实论文、下载 PDF/OCR、更新 literature_bank 与 gap_matrix",
    "   - `创新构思 ($omp-ideate)` — 精读 OCR 全文，生成并评估候选创新方向",
    "   - `实验执行 ($omp-experiment)` — 设计实验方案、运行代码或 spawn omp_experiment_driver 子代理",
    "   - `论文写作 ($omp-write)` — 按章节撰写 LaTeX、生成图表与核查 BibTeX 引用",
    "   - `论文评审 ($omp-review)` — 调用只读 omp_reviewer 子代理执行五维同行评审",
  ].join("\n");

  if (json) {
    process.stdout.write(
      `${JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "SessionStart",
          additionalContext,
        },
      })}\n`,
    );
  } else if (!raw) {
    process.stdout.write(`${additionalContext}\n`);
  }
}

main().catch(() => {
  process.stdout.write("{}\n");
  process.exit(0);
});
