/**
 * on-stop.mjs (Antigravity CLI)
 * Runs on Stop. Extracts any `omp_executor_report` from the tail of transcriptPath,
 * refreshes `.pipeline/.session-context.md` for seamless handoff to Claude Code / Codex,
 * and emits `{"decision": "stop"}` per Antigravity StopHookResult protojson contract.
 */
import { existsSync, openSync, readSync, statSync, closeSync } from "node:fs";
import {
  buildSessionContext,
  readHookInput,
  recordExecutorReportFromText,
  resolveResearchProjectRoot,
} from "./omp-pipeline.mjs";

function readTailUtf8(filePath, maxBytes = 65536) {
  if (!filePath || !existsSync(filePath)) return "";
  let fd = null;
  try {
    const size = statSync(filePath).size;
    if (size <= 0) return "";
    const length = Math.min(size, maxBytes);
    const offset = size - length;
    const buffer = Buffer.alloc(length);
    fd = openSync(filePath, "r");
    readSync(fd, buffer, 0, length, offset);
    return buffer.toString("utf8");
  } catch {
    return "";
  } finally {
    if (fd !== null) {
      try {
        closeSync(fd);
      } catch {}
    }
  }
}

async function main() {
  const { json } = await readHookInput();
  const projectRoot = resolveResearchProjectRoot(json);
  if (!projectRoot) {
    process.stdout.write('{"decision":"stop"}\n');
    return;
  }

  if (typeof json?.transcriptPath === "string" && json.transcriptPath) {
    const tail = readTailUtf8(json.transcriptPath);
    if (tail.includes("omp_executor_report")) {
      await recordExecutorReportFromText(projectRoot, tail);
    }
  }

  await buildSessionContext(projectRoot, { client: "agy", force: true });
  process.stdout.write('{"decision":"stop"}\n');
}

main().catch(() => {
  process.stdout.write('{"decision":"stop"}\n');
  process.exit(0);
});
