# Oh My Paper — Claude Code Plugin (`omp@oh-my-paper`)

Oh My Paper provides structured, file-backed academic research workflows for **Claude Code**, sharing `.pipeline/` project memory seamlessly with **Antigravity CLI (`agy`)** and **Codex CLI (`codex`)** in the same research directory.

## Included Components

- **9 Slash Commands (`/omp:*`)**: `/omp:setup`, `/omp:plan`, `/omp:survey`, `/omp:ideate`, `/omp:experiment`, `/omp:write`, `/omp:review`, `/omp:delegate`, and `/omp:sync` using `AskUserQuestion` for interactive confirmation.
- **5 Native Subagents**: `conductor`, `literature-scout`, `experiment-driver`, `paper-writer`, and read-only `reviewer`.
- **35 Academic Research Skills**: Literature retrieval, PDF/OCR parsing, ideation, experiment design, ML/scientific writing, figure generation, and citation auditing.
- **Lifecycle Hooks**: Automatic `.pipeline/.session-context.md` startup context injection, idempotent stage-completion detection, and review logging.
