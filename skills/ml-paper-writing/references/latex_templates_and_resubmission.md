# Using LaTeX Templates & Conference Resubmission Conversion

## Workflow 4: Starting a New Paper from Template

1. **Copy the Entire Template Directory** (`cp -r templates/neurips2025/ ~/papers/my-new-paper/`), never just `main.tex` (preserve `.sty`, `.bst`, `Makefile`, `math_commands.tex`).
2. **Verify Template Compiles As-Is First** (`latexmk -pdf main.tex` or `pdflatex` + `bibtex`).
3. **Keep Template Examples Commented as Reference** while replacing content section by section (Title/anonymized authors → Abstract → Introduction → Methods → Experiments → Related Work → Conclusion → `.bib` → Appendix), compiling after each section.
4. **Use Template Macros** (`\newcommand{\method}{...}`, `\eg`, `\ie`, `\etal`) and never edit official `.sty` files.
5. **Clean Up Commented Placeholders Only Before Submission**.

| Conference | Main File | Key Style File | Notes |
|------------|-----------|----------------|-------|
| NeurIPS 2025 | `main.tex` | `neurips.sty` | Has Makefile & Paper Checklist |
| ICML 2026 | `example_paper.tex` | `icml2026.sty` | Includes algorithm packages & Broader Impact |
| ICLR 2026 | `iclr2026_conference.tex` | `iclr2026_conference.sty` | Has `math_commands.tex` & LLM disclosure |
| ACL / EMNLP | `acl_latex.tex` | `acl.sty` | Mandatory Limitations & Ethics sections |
| AAAI 2026 | `aaai2026-unified-template.tex` | `aaai2026.sty` | Strict package restrictions (7 pages) |
| COLM 2025 | `colm2025_conference.tex` | `colm2025_conference.sty` | Similar to ICLR (9 pages) |

---

## Workflow 3: Conference Resubmission & Format Conversion

**Never merge preambles or copy `\usepackage` blocks blindly across conference templates.**

1. **Start Fresh from Target Venue Template**: Copy the clean target template folder, then migrate only section bodies, figures/tables, and verified `.bib` entries.
2. **Adjust Page Budget**:
   - NeurIPS (9pp) → ICML / ACL (8pp) or AAAI (7pp): move proofs/extended ablations to appendix, merge related tables, tighten prose.
   - ICML (8pp) → ICLR (9pp): incorporate reviewer-requested ablations, qualitative analyses, and expanded limitations.
3. **Add Venue-Mandatory Sections**: ICML Broader Impact, ICLR LLM disclosure, ACL mandatory Limitations, NeurIPS checklist.
4. **Double-Blind Hygiene**: Anonymize self-citations if required, update preprints that have since been published, and address prior reviewer critiques directly in the manuscript without mentioning the prior submission.

---

## Workflow 0: Starting from a Research Repository

1. **Explore Repository**: Inspect `README.md`, `results/`, `outputs/`, `experiments/`, `configs/`, and any existing `.bib` or draft notes.
2. **Identify Existing Citations**: `grep -r "arxiv\|doi\|cite" --include="*.md" --include="*.bib" --include="*.py"` — papers already cited in code/docs are high-signal Related Work anchors.
3. **Clarify Narrative with Author**: Confirm main contribution framing and headline experimental findings before locking the narrative.
4. **Search & Verify Additional Literature**: Query `[technique] + [domain]` and `[baseline] comparison`, then fetch BibTeX programmatically via DOI/arXiv.
5. **Deliver Proactive Drafts**: Draft confidently with explicit flags on any framing assumptions (`"I emphasized X as the main contribution—adjust if needed"`).
