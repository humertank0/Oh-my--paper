/**
 * on-session-start.mjs (Antigravity CLI)
 * Strictly follows Antigravity SessionStart protojson contract:
 * emits `{"injectSteps": [{"systemMessage": {"systemMessage": "..."}}]}` when `.pipeline/` is present,
 * or `{}` otherwise.
 */
import { buildSessionContext, readHookInput, resolveResearchProjectRoot } from "./omp-pipeline.mjs";

async function main() {
  const { json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) {
    process.stdout.write("{}\n");
    return;
  }

  const result = await buildSessionContext(projectRoot, { client: "agy" });
  if (!result) {
    process.stdout.write("{}\n");
    return;
  }

  const { state, markdown } = result;
  const promptBlock = [
    markdown,
    "",
    "## Antigravity 会话启动指引",
    `当前检测到 Oh My Paper 共享研究项目（根目录: \`${state.projectRoot}\`）。`,
    "1. 如果用户的首条消息**已经明确指定**了具体任务或工作流（如 `omp-survey`、`omp-ideate`、修改某节论文等），请先阅读对应技能的 `SKILL.md` 与该角色的 `.pipeline/memory/` 文件后直接推进，无需重复弹窗选择角色。",
    `2. 如果用户的首条消息较为宽泛（如打招呼、询问进展或“继续研究”），请立即调用 \`ask_question\` 工具让用户选择本次会话的工作模式（将匹配当前阶段 \`${state.currentStage}\` 的模式置于第一项并加 \`(Recommended)\` 前缀）：`,
    "   - `统筹规划 (omp-plan)` — 以 Conductor 身份审视全局进展、评审产出、分配下一步",
    "   - `文献调研 (omp-survey)` — 以 Literature Scout 身份检索论文、下载 PDF/OCR、分析空白",
    "   - `创新构思 (omp-ideate)` — 基于真实文献空白生成并评估候选创新点",
    "   - `实验执行 (omp-experiment)` — 以 Experiment Driver 身份设计方案、运行实验并记账",
    "   - `论文写作 (omp-write)` — 以 Paper Writer 身份按章节撰写 LaTeX、作图与核查引用",
    "   - `论文评审 (omp-review)` — 以 Reviewer 身份执行同行评审并逐条讨论修改",
  ].join("\n");

  process.stdout.write(
    `${JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: promptBlock,
          },
        },
      ],
    })}\n`,
  );
}

main().catch(() => {
  process.stdout.write("{}\n");
  process.exit(0);
});
