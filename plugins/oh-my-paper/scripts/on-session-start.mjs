/**
 * on-session-start.mjs (Claude Code)
 * Builds shared .pipeline/.session-context.md and outputs session startup instructions.
 */
import { buildSessionContext, readHookInput, resolveResearchProjectRoot } from "./omp-pipeline.mjs";

async function main() {
  const { json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) return;

  const result = await buildSessionContext(projectRoot, { client: "claude-code" });
  if (!result) return;

  const lines = [
    result.markdown,
    "",
    "## 启动指令",
    "",
    "检测到 Oh My Paper 研究项目。若用户本轮尚未指定具体命令，请立即用 `AskUserQuestion` 询问今天的工作模式：",
    "",
    "- `统筹规划` — 以 Conductor 身份：查看全局进展，决定下一步，评审产出 (`/omp:plan`)",
    "- `文献调研` — 以 Literature Scout 身份：搜索论文，整理 literature_bank (`/omp:survey`)",
    "- `实验执行` — 以 Experiment Driver 身份：设计/实现/运行实验，追踪结果 (`/omp:experiment`)",
    "- `论文写作` — 以 Paper Writer 身份：撰写章节，生成图表，审查引用 (`/omp:write`)",
    "- `论文评审` — 以 Reviewer 身份：同行评审，输出 review_log (`/omp:review`)",
    "- `直接告诉我要做什么` — 跳过角色选择",
  ];

  process.stdout.write(`${lines.join("\n")}\n`);
}

main().catch(() => process.exit(0));
