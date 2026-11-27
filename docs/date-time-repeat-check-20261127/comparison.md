# Fresh repeat reference check — November27,2026

Final result: PASS for the confirmed date/time-row layout, with the user's persistent clickable-tint override and320px adaptation. This is a new comparison of the rendered site, not a restatement of the previous test report. Local website/cache166; baseline21eee70; final source hashes in `source-manifest.json`.

## Contract / acceptance

Reference: the SAME user-supplied screenshot, stored unedited at `../date-time-section-reference-20261127/reference-source.png` (828×1490). It was reopened through Playwright MCP as a local image at390×844 in each pass and visually inspected. Phone app build/OS/DPR are unspecified; the image includes a keyboard but does not demonstrate live motion. No new account/device access was requested.

Scope remains the two date/time rows only. `checks.md` records acceptance before tuning: wording/order; aligned date-left/time-right columns; date text aligned with the section label at390px and wider;44px fields and44–48px pitch; preserved blue/pink materials, readable native editing and independent hit areas.320px permits a smaller inset and wrapped dates to retain useful fields. This is not a full-sheet or native-picker clone.

## Actual repeat cycle

| Pass | Source / action | Observed result | Decision |
| --- | --- | --- | --- |
| 1 — fresh baseline | Reopened exact supplied image, then opened the current task editor with the same Friday11AM–12PM values | Text/order/tints pass. Reference dates align under its All-day label; DuckPlan label x72 versus date x44 | FAIL:28px alignment mismatch missed by the earlier narrower check. Evidence: `reference-pass1.png`, `phone-before.png`, `baseline.json` |
| Correction | Changed Work-field insets only, retaining both visible columns and control behavior; bumped web cache166 | At390px date x72 now matches heading x72; time right edge356 in both rows | Requires return/comparison; not declared passed from CSS or old tests |
| 2 — after correction | Reopened the SAME image and opened a fresh synthetic task editor | Dates x72/x72, shared right-aligned times, exact supplied wording; tints remain intentional | PASS for scoped layout. `reference-pass2.png`, `phone-after.png`, `after-correction.json` |
| 3 — final repeat after regression checks | Reopened the SAME image AGAIN and rendered a fresh instance after all checks | Heading72, dates72/72, time edges356/356,48px pitch; values exactly Friday/11AM then Friday/12PM; Work/Due surfaces unchanged | PASS. `reference-pass3.png`, `phone-pass3.png`, `work-final.png`, `final-comparison.json` |

No application-source edit follows pass3. The final comparison is tied to the final served source, not an earlier revision. Static-source repeat means reinspection of the same image/state, not pretending to exercise a live Google app gesture.

## Fresh verification and visual evidence

- PASS: Playwright MCP Chromium158.0.8127.38. Local browser storage at8798:320×568 and390×844 portrait,844×390 landscape,835×1112 tablet,1280×900 desktop and390×844 dark/reduced-motion. Seventh case:390×844 synthetic signed-in account against real isolated local Worker/D1 schema0012 at18814. Touch is emulated; desktop uses mouse/keyboard.
- PASS: final alignment assertions at390px and wider, all seven form cases. The320px date starts x54 to retain readable controls; it is an explicit narrow-layout adaptation, not a claim of matching the390px screenshot's gutter.
- PASS: all seven final range screenshots visually inspected, including long task titles, light/dark materials, native labels, scrolling and sticky actions. Narrow/phone/landscape invalid-End/error frames inspected. Long weekday values can wrap within44px fields at320px without clipping.
- PASS: local and signed-in edit/save/reload preserve task identity/count/deadline/notes and duration; invalid End feedback/focus, correction, signed-in503 retry, both Work disclosure directions, Clear and Cancel. Scripts/results: `browser-qa.js`, `browser-results.json`.
- PASS: exact screenshot values at320/390/landscape, en-GB24-hour display, long Wednesday dates and minute-exact overnight values within their bounds. `reference-qa.js` / `reference-results.json`.
- PASS: native picker input/keyboard selection and independent left/right hit testing of all four fields at320/390/landscape. Native time-menu columns remain horizontally visible in inspected frames. `native-picker-qa.js` / `native-picker-results.json`. Browser-owned menus can extend vertically in short landscape; no physical/native picker equivalence is claimed.
- PASS: final diff/whitespace check. No JavaScript or date/storage logic changed in this correction; the previous27-test unit result is historical and was not represented as a fresh run. Rendered behavior and persistence checks above were rerun against the correction.
- NOT RUN: physical Safari/software keyboard, installed PWA, native WKWebView or live Google app interaction/motion. A still image cannot establish unshown native behavior.

## Outcome

The repeat cycle found and corrected a real alignment mismatch. The supplied values, row order, alignment and scoped materials pass the fresh comparison and functional checks. Deliberate differences remain documented: persistent tinted fields/boundaries,44px targets with4px row gap,320px responsive inset/wrapping, and DuckPlan's surrounding editor.

Local only: no GitHub/public deployment, remote migration or native sync/build/install. The isolated QA Worker is stopped after checks; the existing local preview remains available. Unrelated backend drafts are preserved.
