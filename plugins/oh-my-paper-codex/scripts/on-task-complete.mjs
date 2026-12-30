/**
 * on-task-complete.mjs (Codex CLI Native Stop Hook)
 * Parses `last_assistant_message` from Codex's Stop hook stdin JSON (or raw piped text),
 * records any `omp_executor_report` block into `.pipeline/memory/review_log.md`,
 * refreshes `.pipeline/.session-context.md` for seamless handoff to Antigravity / Claude Code,
 * and outputs strict `{}` (never `hookSpecificOutput`, which Codex forbids on Stop hooks).
 */
import {
  buildSessionContext,
  readHookInput,
  recordExecutorReportFromText,
  resolveResearchProjectRoot,
} from "./omp-pipeline.mjs";

async function main() {
  const { raw, json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) {
    if (json) process.stdout.write("{}\n");
    return;
  }

  const candidateText = typeof json?.last_assistant_message === "string" && json.last_assistant_message
    ? json.last_assistant_message
    : raw;

  const res = await recordExecutorReportFromText(projectRoot, candidateText);
  await buildSessionContext(projectRoot, { client: "codex", force: true });

  if (json) {
    process.stdout.write("{}\n");
  } else if (res.recorded) {
    console.log(`✅ Executor report for '${res.report.taskId || "unknown"}' added to review_log.md`);
  }
}

main().catch(() => {
  process.stdout.write("{}\n");
  process.exit(0);
});
