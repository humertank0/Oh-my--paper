/**
 * on-stage-transition.mjs (Antigravity CLI)
 * Runs on PostToolUse for `write_file|edit_file`.
 * Idempotently records stage-completion prompts into `.pipeline/memory/orchestrator_state.md`
 * and emits `{}` in strict compliance with PostToolUseHookResult protojson.
 */
import { checkStageTransition, readHookInput, resolveResearchProjectRoot } from "./omp-pipeline.mjs";

async function main() {
  const { json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) {
    process.stdout.write("{}\n");
    return;
  }

  const touchedPath = String(json?.toolCall?.args?.Path ?? "");
  if (!touchedPath || touchedPath.includes("tasks.json") || touchedPath.includes(".pipeline")) {
    await checkStageTransition(projectRoot, { planCommandLabel: "omp-plan" });
  }

  process.stdout.write("{}\n");
}

main().catch(() => {
  process.stdout.write("{}\n");
  process.exit(0);
});
