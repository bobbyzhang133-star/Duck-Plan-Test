# Compact Work value highlights — November 27, 2026

Result: **PASS for the confirmed borderless value-highlight presentation and tested browser actions.** Local website only, cache169; baseline4f894e6. See [acceptance.md](acceptance.md), written before edits, and `source-manifest.json` for final source identity.

## Reference and revision loop

The user explicitly selected DuckPlan's own Due date / Due time controls as the material reference and requested no boxing, only small highlights. Reference URL: `http://127.0.0.1:8798/#tasks`, task editor's `#task-deadline-options`, opened using a synthetic task. This is the same website runtime, not a Google mobile-app claim. Published mobile-source/device discovery is unnecessary for this explicitly selected local component.

Playwright MCP Chromium158.0.8127.38, en-US, default zoom/DPR1. Phone/iPad touch is emulated; desktop uses mouse/keyboard. Isolated contexts and blocked service workers establish current served-source identity. No production sessions/data were reused.

| Revision | Return visit and comparison | Result |
| --- | --- | --- |
| Before implementation | Opened Due controls, captured `due-reference-before.png` and Work's full-row box in `work-before.png`. | Due uses soft fill, transparent border,6px corners,no shadow. |
| 1 | Reopened same editor/Due controls after implementing compact highlights. `due-reference-revision1.png`, `work-revision1.png`. | Material matches with Work-blue adaptation; shared Time heading still needed right alignment with its value. |
| 2 | Right-aligned Time heading, then reopened editor in responsive checks, comparing Due and Work together. `revision2-phone-range.png` and revision2 result files. | Populated rows PASS; visual inspection of `revision2-phone-empty.png` found an obscured date placeholder and misplaced time highlight. These automated passes did not establish the empty visual state. |
| 3 — final | Added small Choose date / Choose time empty prompts, then repeated responsive/state/picker checks. Finally reopened the SAME Due controls again and captured `due-reference-final.png`, `work-final.png`, `phone-final.png`, `reference-results.json`. | Complete scoped component review PASS. No later UI source revision. |

## Complete component comparison

| Aspect | Reference / final result |
| --- | --- |
| Inventory/order/grouping | PASS: existing four native inputs remain Start date/time, End date/time in two rows. Shared Date/Time headings, Work clock/summary/helper/Clear and all other editor sections remain. Due itself is unchanged. |
| Labels/values/typography | PASS: existing short weekday dates and minute-exact locale-aware times retained; readouts16px/20px regular, muted shared headings12px/18px. Empty prompts14px/20px. Reference Due uses native locale text rather than Work's weekday readout; this existing content difference is preserved. |
| Geometry and placement | PASS: date highlight left, time highlight right, aligned with their shared captions. Visible value backgrounds are32px tall and fit content (example86px date,75–76px time); full input hit targets remain44px tall. Same column sizing, gutters and row pitch as baseline. Unlike Due's wider native control fill, the user's explicit “small highlight” request limits Work fill to the text. |
| Color/material | PASS: Work highlights `#dce8fc` inside `#e8f0fe`; Due retains `#f6dedd` inside `#fbeeed`. Existing dark tokens remain independent. Full-row and label backgrounds are transparent, with no row or label shadow. |
| Borders/corners/shadows | PASS: no visible border/outline/shadow at rest;6px highlight corners reuse Due's material. Focus/error outlines remain only during editing/validation for accessibility. Outer Work section/dialog/other controls are unchanged. |
| Icons and surrounding hierarchy | PASS: existing clock, disclosure chevron, title, summary, helper and Clear action retained; no new decorative icon or section added. |
| Hit areas, hover and press | PASS: native input identity remains correct at both edges of all four44px targets, including transparent space around the small highlight. Hover strengthens the highlight, held press strengthens it further; no full-row hover box. |
| Keyboard/focus | PASS: keyboard Tab/Shift-Tab focus ring and native editing remain. Focused input may show full native edit-area tint; resting state returns to small value highlight. Four unambiguous accessible labels retained. |
| Empty/error states | PASS: compact Choose date/time prompts visibly checked at320/390px and dark; native empty editing remains available on focus. Invalid End focuses its input and gives reachable feedback; small/landscape error captures inspected. |
| Disabled/read-only/loading variants | NOT RUN/not applicable: no such timing-field variants are exposed. Signed-in save503 feedback/retry tested independently. |
| Native picker | PASS in tested Chromium for independent targeting, keyboard selection and horizontal fit at320/390/landscape. Existing popup anchor correction retained. Browser-owned popup extends vertically beyond short landscape capture; no physical Safari/native picker equivalence claimed. |
| Opening/closing/reversal/reduced motion | PASS: Work disclosure both directions, reversal, editor closing and Cancel preserve values/data. Reduced-motion dark case checked. No transitions were removed by this presentation change. |

## Verification and limits

`browser-results.json`: all seven final cases PASS: local320×568,390×844,844×390 landscape,835×1112 iPad,1280×900 desktop,390×844 dark/reduced; signed-in390×844 against real isolated local Worker/D1 schema0012. Input: emulated touch + keyboard or desktop mouse + keyboard. Each case has `*-range.png` and `*-error.png`; all responsive final resting frames and affected small/landscape error frames were visually inspected. `signed-in-range.png` establishes the synthetic signed-in browser appearance, not production/native equivalence.

Functional checks: existing77-minute overnight task save/reload preserves same ID/count, custom duration, due date/time and notes; moving Start carries duration; invalid End feedback/focus and correction; synthetic503 retry retains input; Clear and Cancel preserve expected stored data. `states-results.json`: desktop/phone/dark hover/press/focus, empty prompts, long readouts, reversal and close/cancel PASS. `native-picker-results.json`: three viewport cases PASS. Seven focused work-time tests PASS, including60-minute defaults and End-resizes behavior. No date/storage JavaScript changed, so the historical698-test suite was not rerun or claimed as a new pass.

Final source hashes and diff/whitespace checked. The earlier empty-state defect is retained in revision2 evidence and was corrected before final checks. Physical Safari/software keyboard, installed PWA and native WKWebView are NOT RUN; browser emulation does not establish those passes.

No public deployment, GitHub push, remote migration, native sync/build/install or production data changes. Existing unrelated backend drafts remain untouched. The isolated QA backend is stopped after verification; the user's preview remains at8798.
