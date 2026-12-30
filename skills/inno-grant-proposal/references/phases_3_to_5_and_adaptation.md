# Grant Proposal Phases 3–5 & Adaptation Reference

This reference contains the full step-by-step procedures for **Phase 3 (Quality Review)**, **Phase 4 (Simulated Review)**, **Phase 5 (Final Optimization & Submission Prep)**, and the **Adapt from Previous Proposal** workflow.

---

## Phase 3: Quality Review

### Entry Criteria & Reference Loading
- Phase 2 complete (all sections drafted).
- Load `references/common/common_mistakes.md`, `references/common/ai_flavor_checklist.md`, and the target agency guide (`references/us/nsf_guide.md`, `references/us/nih_guide.md`, or `references/cn/nsfc_guide.md`).

### Tier 1: Deterministic Checks
Run scripts from `scripts/` when available (or execute equivalent checks manually):
```bash
python3 scripts/validate_length.py <proposal_dir> --mode cn|us --json
python3 scripts/validate_citations.py <file_or_dir> --mode cn|us --json
python3 scripts/compliance_check.py <file> --agency nsf|nih|nsfc --json
```
- **Length vs. Golden Ratio**: Flag sections deviating >5% from agency golden ratios (e.g., NIH R01 12pp: Significance ~2.5pp, Innovation ~1.5pp, Approach ~8pp).
- **Citation Consistency**: Every in-text citation matches reference list; no orphaned references; CN includes both domestic and international literature.
- **Format Compliance**: Font size, margins, page limits, required supplements (e.g., NSF DMP/Postdoc plan), budget consistency, CN 400-char abstract & 3–5 keywords.

### Tier 2: AI Semantic Checks & Severity Report
- **Logic Coherence**: Rationale → Aims (independent yet synergistic) → Methods → Timeline → Budget.
- **AI-Flavor Detection**: Apply the 24-item checklist (`references/common/ai_flavor_checklist.md`, items 1–16 EN, 17–24 CN) with exact locations and concrete rewrites.
- **Cross-Section Terminology Consistency**: Uniform terms and first-use abbreviation definitions.
- **Severity Report**: Classify all findings into **P0 (Critical)**, **P1 (Major)**, **P2 (Minor)** in a Markdown table (`# | Severity | Section | Issue | Recommendation`), save to `GRANT_STATE.json` (`review` section), and set `current_phase` to `"4"`.

---

## Phase 4: Simulated Review

### Entry Criteria & Reference Loading
- Phase 3 complete (all P0 items resolved).
- Load `references/rubrics/{nsf,nih,nsfc}_rubric.json`, `references/common/reviewer_personas.md`, and `references/common/resubmission.md` (if resubmitting).

### US Track: Three-Pass Reviewer Simulation
1. **Pass 1 — Triage Scan (2-min read)**: Title, abstract/summary, specific aims → Triage pass/fail & gut reaction.
2. **Pass 2 — Detailed Review (15-min read)**: Per-criterion Strengths, Weaknesses, Score (1–9 NIH or NSF scale), and 2–3 paragraph summary statement.
3. **Pass 3 — Overall Scoring**: Overall impact score, #1 weakness, #1 strength, approximate funding percentile.

### CN Track: Seven-Persona Expert Panel (NSFC 专家评审模拟)
- Simulate 7 personas from `references/common/reviewer_personas.md` (2–3 strengths, 2–3 weaknesses, score A/B/C/D, 1 key question each).
- **Verdict**: 5+ A/B → PASS (建议资助); 3+ C/D → FAIL (不建议资助); otherwise → BORDERLINE (建议修改后资助).

### Rubric JSON, Diagnosis & Resubmission
- Output structured JSON (`track`, `overall_score`, `criteria`, `top_weakness`, `top_strength`, `verdict`, `confidence`), root-cause diagnosis + prioritized revision plan, and resubmission response/修改说明 when applicable. Save to `GRANT_STATE.json` (`simulated_review`) and set `current_phase` to `"5"`.

---

## Phase 5: Final Optimization & Submission Prep

1. **Step 5.1 — Humanization / De-AI Polish**: Field-specific verbs, PI voice markers, varied sentence cadence, concrete metrics, 0 remaining AI-flavor flags.
2. **Step 5.2 — Abstract Generation**:
   - **CN Five-Sentence Model (<=400 chars)**: 研究背景与意义 → 核心科学问题 → 研究内容与方法 → 预期成果 → 科学意义/应用价值.
   - **US Per-Agency**: NIH (<=30 lines structured), NSF (1 page: Overview / Intellectual Merit / Broader Impacts), DOE/DARPA/NASA agency emphasis.
3. **Step 5.3 — Budget Justification**: Trace every budget line (`Budget Item | Amount | Linked Task/Aim | Justification`) using `templates/us/budget_justification.md` or NSFC categories (`references/cn/nsfc_guide.md`).
4. **Step 5.4 — Final Compliance Check**: Verify sections, limits, typography, figures, references, budget totals, biosketches, DMP/sharing, COI, IRB/IACUC, filenames, and final PDF page count.
5. **Step 5.5 — Post-Submission Checklist**: Customize from `references/common/post_submission.md`, set `current_phase` to `"complete"`, and back up files.

---

## Adapt from Previous Proposal Workflow

1. **Step A — Analyze Previous Proposal**: Extract prior agency/program/topic, section organization, PI natural voice, core arguments/methods, strengths/weaknesses, and prior reviewer comments.
2. **Step B — Define the Delta**:
   - Same agency, new topic → reuse structure, rewrite content.
   - Same topic, new agency → restructure to new agency conventions.
   - Same topic, resubmission → jump to Phase 4 resubmission workflow.
   - New topic & new agency → new outline while preserving PI voice & transferable patterns (for NSFC Youth → General, account for 4-yr scope and stronger 研究基础).
3. **Step C — Accelerated Planning**: Extract profile from prior text, run ROI scoring + Claims-Aims-Evidence matrix on new concept, mark reusable methods/impacts/budget/references.
4. **Step D — Drafting with Voice Preservation**: Adapt directly from prior prose where applicable, tag `[NEW]` vs `[ADAPTED from previous §X]`, and verify stylistic consistency.
5. **Step E — Standard Review**: Proceed through Phases 3 → 4 → 5.
