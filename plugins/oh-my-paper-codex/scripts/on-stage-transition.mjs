/**
 * on-stage-transition.mjs (Codex CLI Native Hook)
 * Idempotently detects stage task completion and injects a one-time stage transition prompt
 * via `hookSpecificOutput.additionalContext`.
 */
import { checkStageTransition, readHookInput, resolveResearchProjectRoot } from "./omp-pipeline.mjs";

async function main() {
  const { json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) {
    if (json) process.stdout.write("{}\n");
    return;
  }

  const res = await checkStageTransition(projectRoot, { planCommandLabel: "$omp-plan" });
  if (json) {
    if (res.triggered) {
      process.stdout.write(
        `${JSON.stringify({
          hookSpecificOutput: {
            hookEventName: "PostToolUse",
            additionalContext: res.notice,
          },
        })}\n`,
      );
    } else {
      process.stdout.write("{}\n");
    }
  } else if (res.triggered) {
    console.log(`✅ Stage '${res.currentStage}' complete — transition prompt added.`);
  }
}

main().catch(() => {
  process.stdout.write("{}\n");
  process.exit(0);
});
