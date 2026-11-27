# Time-control affordance — November 27, 2026

Status: PASS for the requested local website tint and supported reference-layout checks. Native Google-picker equivalence is not claimed. Source baseline e26c9b7; final cache164 and hashes in `source-manifest.json`.

## Contract and baseline

The user's correction is that editable time/date areas must have a persistent tint distinct from surrounding information, so their clickability is visible before hover/tapping. This explicitly overrides the previous flat-field interpretation of Google Calendar. Preserve the stacked Start/End grouping, native inputs, semantic names, original duration/date storage, task-level material and separate Work-blue/Due-red section colors.

The previous Work fields were transparent at rest and only gained a filled background on hover/focus. Reuse the editor's existing tokens: light Work section `#e8f0fe`, field `#dce8fc`; dark section `#243a56`, field `#2e486a`. Add a subtle inset boundary without changing geometry. Hover/focus strengthen the field fill, press applies brightness feedback, and reduced motion removes the tint transition. Due fields retain their existing distinct pink material.

## Reference discovery and revision ledger

The exact previously selected public sources were reopened through Playwright MCP before editing; no device/account access was requested:

- [Official Google Workspace mobile-editor image, July7,2023](https://workspaceupdates.googleblog.com/2023/07/client-side-encryption-for-google-calendar-on-mobile.html?m=0): published mobile composite, natural1032×894, exact device/build unspecified.
- [Google Calendar Community iPhone editor screenshot](https://support.google.com/calendar/thread/357322336/on-ios-i-can-only-create-events-on-five-minute-intervals-but-not-for-example-at-11-39?hl=en), [exact attachment](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png): user-posted, natural990×1144 crop; exact build/capture date unverified.

These sources establish visible stacked date-left/time-right formatting, not current physical-device equivalence. The baseline and subsequent source images were rendered at390×844 for iOS,1100×1200 for the official composite, and visually inspected. The user's new requirement intentionally adds stronger resting field surfaces than these references show.

| Revision | Implementation | Later return to same reference | Result / differences |
| --- | --- | --- | --- |
| 1 — final | Persistent field tint/boundary; stronger hover/focus and existing press; reduced-motion handling | `ios-reference-after.png`, `official-reference-after.png`; both exact sources reopened after the CSS revision and compared with final screenshots | PASS for retained grouping and requested affordance. Intentional field-tint override; no native-motion match claim |

## Acceptance and rendered verification

| Check | Evidence/result |
| --- | --- |
| Distinct fields before interaction | PASS: every field has a nontransparent fill distinct from its Work container and an inset boundary in all seven form cases |
| Hover, held press, focus and empty fields | PASS in light/dark mouse/keyboard cases, `states-results.json` and `light-*`/`dark-*` rendered captures; focus has a visible outline and native editable value |
| Native picker and minute precision | PASS in Chromium emulated-touch case: date/time popups open, readout stays visible while native popup owns focus, keyboard edit shows11:39PM without rounding; `picker-results.json` and `*-final.png` |
| Independent sections | PASS: Work remains blue; Due remains red/pink in light/dark screenshots |
| Open/close, validation and persistence | PASS: preview-to-editor handoff, both Work disclosure directions, invalid-End focus/feedback, correction/save/reload with unchanged identity/count/deadline/notes, Clear and Cancel; signed-in503 retry retains values |
| Responsive visual review | PASS: all seven final `*-range.png` images visually inspected, plus mobile errors and state/picker captures.320px dates/times fit; landscape permits normal form scrolling with reachable sticky actions; no new overlap/clipping |

Runtime: Playwright MCP Chromium158.0.8127.38. Local storage at8798:320×568 and390×844 portrait,844×390 landscape,835×1112 tablet,1280×900 desktop, and390×844 dark/reduced-motion. Seventh form case:390×844 synthetic signed-in account against isolated local Worker/D1 schema0012 at18814. Touch is emulated; desktop uses mouse/keyboard. No production account/data was used.

PASS:27 existing focused Node tests for work ranges, summaries, focus and alert hydration; `git diff --check`. No implementation-mirroring unit tests were added for this CSS change. Scripts/results and source manifest accompany the rendered evidence.

NOT RUN: physical Safari/software keyboard, installed PWA, native WKWebView and live Google app motion. Emulation does not establish physical-device parity.

## Permanent reusable guidance

Added `.cursor/rules/interactive-field-affordance.mdc` as an always-on project rule in both website guidance checkouts, linked from their AGENTS.md and existing button rules, plus workspace-wide guidance and the reference handbook. It covers persistent clickability cues, separate section palettes, hover/press/focus, empty/invalid/disabled distinctions and preserving affordance during reference adaptation. This records the reusable UI practice without requiring an optional skill invocation each time.

Local website only. No public/GitHub publication, remote migration, native asset sync/build/installation or unrelated backend-draft change. The synthetic QA Worker is stopped after checks; the existing local website preview remains available.
