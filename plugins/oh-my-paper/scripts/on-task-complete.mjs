/**
 * on-task-complete.mjs (Claude Code)
 * Extracts omp_executor_report blocks and appends them idempotently to review_log.md.
 */
import { readHookInput, recordExecutorReportFromText, resolveResearchProjectRoot } from "./omp-pipeline.mjs";

async function main() {
  const { raw, json } = await readHookInput();
  if (!raw.trim()) return;
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) return;

  const res = await recordExecutorReportFromText(projectRoot, raw);
  if (res.recorded) {
    console.log(`✅ Executor report for '${res.report.taskId || "unknown"}' added to review_log.md`);
  }
}

main().catch(() => process.exit(0));
