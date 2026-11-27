# Supplied screenshot — date/time section only

November27,2026. PASS for the confirmed component scope, with the requested persistent-tint override. Local website/cache165; baseline a4d1076, final source hashes in `source-manifest.json`.

## Reference contract

The user confirmed **Date/time section only**, preserving clickable field tints. The reference is the user-supplied `Screenshot 2026-11-27 at 10.40.56 AM.png`, copied unedited as `reference-source.png` (828×1490). It shows Google Calendar's phone app editor; specific OS/app build is unverified. Its visible target is two stacked rows: `Friday, Nov 27` on the left, `11AM` then `12PM` on the right, without visible Start/End captions. The keyboard, sheet chrome, Save placement, All-day toggle and type/calendar choices are outside this confirmed change.

This exact supplied image supersedes the earlier online captures for this formatting pass. It was inspected with `view_image`, opened with Playwright MCP as a local image at390×844 before editing, and reopened after each source revision. The image browser adds letterboxing; it is not live app access. No phone/account connection or event changes were needed.

Acceptance: two stacked paired rows, date-left/time-right, full localized weekday/month/day, compact12-hour times omitting zero minutes and day-period whitespace, and no repeated visible endpoint captions. Preserve44px targets, native editable fields/accessibility names, distinct resting field tints, Work-blue/Due-red sections, minute precision, duration behavior and linked assignment storage.24-hour locales retain HH:mm. The editor's other sections and app-owned transition system remain in use.

## Revision/comparison cycle

| Revision | Change | Later revisit / rendered comparison | Result |
| --- | --- | --- | --- |
| 1 | Full weekdays, compact times, accessible-only Start/End captions, wider date column and compact right-aligned time column | `reference-revision1.png`, `phone-revision1.png`, first form/reference results | Formatting passes; visual picker review found Chromium's time menu extending past the right edge |
| 2 — final | Inset WebKit-compatible native time-input anchor44px while clipping paint/hit-testing to the original field; keep complete focus outline on the visible field | Same image reopened in `reference-revision2.png` and again in `reference-final.png`; `phone-final.png`, `date-time-rows.png`, final form/native captures | PASS for selected formatting and horizontal picker containment; all four visible date/time hit areas remain independent |

The input anchor adjustment preserves the two visible column bounds. Geometry assertions measure visible label/hit-area bounds; the native time input's underlying rectangle intentionally includes the clipped44px anchor inset. The rule is guarded by WebKit picker-indicator support. No later application-source revision follows the final reference revisit.

## Final checks and differences

- PASS: final390px screenshot shows exactly `Friday, Nov 27 / 11AM` and `Friday, Nov 27 / 12PM`. Dates remain left-aligned and time readouts right-aligned. Explicitly retained difference: DuckPlan's blue clickable fields and boundary remain visible at rest. This is not a whole-editor or pixel-identical clone.
- PASS:27 focused Node tests for work ranges, editor summaries, focus and alert hydration. Formatter coverage includes the supplied values, leap days, midnight/noon, minute-exact times, invalid values and24-hour locales. Existing save/read data contracts are unchanged. Syntax and diff checks pass.
- PASS: seven Playwright MCP Chromium158.0.8127.38 form cases: local320×568 and390×844 portrait,844×390 landscape,835×1112 tablet,1280×900 desktop,390×844 dark/reduced-motion; plus390×844 synthetic signed-in account against isolated local Worker/D1 schema0012 at18814. Inputs are emulated touch/keyboard except desktop mouse/keyboard.
- Those form cases exercise paired row geometry/keyboard order, native value hydration, Start retaining duration, invalid End feedback/focus, correction/save/reload on the same ID with unchanged count/deadline/notes, both Work disclosure directions, Clear/Cancel and signed-in503 retry retaining input. Final results: `browser-results.json`; revision1 results retained separately.
- PASS: supplied-value comparison at320/390/landscape plus en-GB24-hour display. Long Wednesday dates and overnight minute-exact values fit their bounds; at320px the longest date wraps inside its44px field. Revision1 text/reference results remain valid because revision2 does not change readout text or visible bounds.
- PASS: final native picker tests at320/390/landscape verify both edges of every visible date/time field hit the correct input; keyboard selection updates the native time value; closing/reopening restores a complete focused native value. All three time-menu columns fit horizontally in inspected screenshots. Browser-owned menus can extend vertically in short landscape; this does not establish physical-device/native-picker equivalence.
- A follow-up harness incorrectly assumed Escape would only dismiss the native popup; it also closed the editor, producing the retained timeouts in `native-picker-harness-assumption.json`. The final harness explicitly closes/reopens the editor before checking focus. No app-source change was made to hide that harness failure; final results are in `native-picker-results.json`.
- Visually inspected final phone/tablet/desktop light/dark form captures, narrow/landscape validation, long-date and keyboard-focus frames, and native picker columns. Main form actions remain reachable through normal scrolling/sticky actions. Persistent field materials and separate Work/Due tints remain.
- NOT RUN: physical Safari/software keyboard, installed PWA, native WKWebView or live Google app motion. The supplied image establishes only its shown formatting state. Existing DuckPlan open/close and reduced-motion behavior was exercised; no native motion match is claimed.

No public deployment, GitHub push, remote migration, native sync/build/installation or unrelated backend draft changes. The isolated QA Worker is stopped after checks. The website preview remains at `http://127.0.0.1:8798/#tasks`.
