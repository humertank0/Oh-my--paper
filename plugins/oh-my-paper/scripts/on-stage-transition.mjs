/**
 * on-stage-transition.mjs (Claude Code)
 * Idempotently detects when all tasks of the current stage are completed.
 */
import { checkStageTransition, readHookInput, resolveResearchProjectRoot } from "./omp-pipeline.mjs";

async function main() {
  const { json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) return;

  const res = await checkStageTransition(projectRoot, { planCommandLabel: "/omp:plan" });
  if (res.triggered) {
    console.log(`✅ Stage '${res.currentStage}' complete — transition prompt added.`);
  }
}

main().catch(() => process.exit(0));
