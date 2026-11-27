# Restored work-time fields — comparison record

Subsequent user correction: the separate date/time boxes were too strong, and Google Calendar mobile remained the intended external reference. This historical pass compared the earlier DuckPlan fields; it did not establish a full Google-mobile match. See [the continuous-row correction and actual mobile-reference revisit](../continuous-time-rows-20261127/comparison.md).

Date: November 27, 2026. Reference result: **PASS for the agreed web component and tested states, with the explicit differences below.** Physical-device equivalence is NOT RUN.

## Contract and source

The user confirmed the earlier four tinted fields in two stacked rows, a single Date heading above the left column and Time above the right, and no visible Start/End labels. New work defaults to 60 minutes; explicit existing durations remain. Moving Start carries End by the current duration. Moving End keeps Start fixed and changes that duration.

The selected reference is the user's earlier DuckPlan work editor at commit `a4d1076`, including `docs/time-control-affordance-20261127/phone-range.png`. This is the earlier layout the user asked to restore, rather than a claim to clone Google Calendar's mobile app. Google’s earlier mobile screenshot is superseded for this restoration; another mobile-source search or private calendar access was unnecessary. The exact earlier `landing/` tree was archived into a temporary directory and served at `http://127.0.0.1:8799/#tasks` for live return visits. Current website: `http://127.0.0.1:8798/#tasks`, canonical original-duck checkout, based on `bac9c21`; final owned source hashes are in [source-manifest.json](source-manifest.json).

Playwright MCP, Chromium 158.0.8127.38, en-US, CSS-pixel viewports at default zoom/DPR 1. Isolated storage and blocked service workers ensure served-source identity. Reference and current fixtures use the same 77-minute overnight work, independent deadline and notes. Touch emulation is used for phone/iPad; desktop uses mouse and keyboard. State probes also exercise mouse hover/held press and keyboard focus. All accounts/data are disposable test fixtures; no production records, credentials or browser sessions were copied.

Acceptance: restore the complete earlier Work component's inventory, order, displayed values, typography, geometry, icon, materials, boundaries, corners, shadows and available interaction states, except the confirmed caption replacement and new default. Compare fields to their visible label/hit bounds (the current clipped native-time input includes an additional picker anchor inset). Preserve outer task material, Work-blue and Due-red sections, form validation, linked task identity and persistence. Geometry tolerance is less than 1 CSS pixel for matching x/width; field height remains exactly 44px. Record every deliberate or unobservable difference.

## Baseline and revision ledger

| Revision | Change | Later return to reference | Evidence and result |
| --- | --- | --- | --- |
| Before source edits | Inspected the earlier commit's phone capture and earlier grid rules/formatter. | Original saved capture opened through Playwright MCP. | `reference-before.png`; two captions, four persistently tinted fields, short weekdays and spaced minute-exact times. |
| Revision 1 | Restored balanced columns, short date/time presentation, shared Date/Time captions; new default 60, preserving explicit durations. | Reopened the same earlier capture after implementation. | `reference-revision1.png`, `phone-revision1.png`. Caption tone still needed the earlier muted style. |
| Revision 2 — final UI | Set shared captions to the earlier muted caption material. | Reopened exact earlier app from the archived commit, then repeated the editor interaction at all seven matched layouts/themes. Repeated hover/press/focus/empty/invalid/picker states and motion/reversal. | `reference-live-revision2.png`, `full-reference-results.json`, paired `*-reference-*`/`*-current-*` frames, motion and rapid results. PASS with explicit differences below. No UI source changed after this full revisit. |

## Final complete component matrix

| Check | Earlier reference | Final current observation | Result / difference |
| --- | --- | --- | --- |
| Exact component/platform | Earlier DuckPlan web task editor, Work disclosure. | Same web component at matched viewports/input; no mobile-app claim. | PASS |
| Element inventory/order/grouping | Clock, Work title/summary, Start caption and two fields, End caption and two fields, helper, Clear action. | Same clock/title/summary, same four ordered fields, helper and Clear; one Date/Time heading above both rows. Accessible Start/End group labels and individual input names remain. | PASS; confirmed caption replacement. |
| Labels, displayed values and typography | `Thu, May 2`, `11:30 PM`, `Fri, May 3`, `12:47 AM`; summary 14px/20px/500; captions 12px/18px/500; readouts 16px/20px/400. | Same values, font family, sizes, line heights, weights and text colors; one muted Date/Time header. Existing helper/Clear text and typography match. | PASS |
| Gaps/gutters/alignment/dimensions | Balanced 1.2:1 columns, 8px gap; <=380px equal columns with 6px gap; 44px fields; 10px inner gutter or 4px on small phones. | Exact visible field x/width/height restored at all seven layouts; headings align with text in their columns. Row gap 6px. | PASS; shared header produces row 1 y +4px, row 2 y -14px and Work section height -14px at all seven sizes. These follow removal of the redundant caption. |
| Icons and materials | 20px clock, 1.6px stroke; blue Work section, stronger tinted fields, independent red Due section. | Icon dimensions/stroke/color match. Light Work `#e8f0fe`, field `#dce8fc`; dark Work `#243a56`, field `#2e486a`. Due material remains independent. | PASS |
| Borders/corners/shadows | Work radius 10px; fields 6px, inset 1px boundary; no Work shadow. | Same styles, including dark theme; existing outer dialog/task materials preserved. | PASS |
| Rest, hit areas, hover and held press | 44px field height, persistent visible tint/boundary, stronger hover/press. | Same visible hit bounds and rendered interaction materials. Paired desktop and dark-state crops inspected. | PASS |
| Keyboard focus and input | Native date/time controls, distinct focus ring and accessible names. | Native controls retained; keyboard input and focus visible. Date display changes to native editing presentation during focus, as in reference. | PASS in Chromium; physical software keyboard NOT RUN. |
| Empty and invalid states | Native empty date/time placeholders; invalid end focuses input and displays error. | Same text, affordances and validation. Paired empty/error captures; phone 320px and 390px error frames keep actions usable. | PASS |
| Disabled/read-only/loading field variants | No such date/time variants exposed by this component/reference. | No variants added or inferred. Signed-in save failure/retry is tested separately. | NOT RUN / not applicable to observed component states. |
| Picker placement/window behavior | Earlier right-aligned Chromium time picker can sit close to the viewport edge. | Retains the previously approved clipped anchor correction, bringing the popup inward; no current picker clipping in captured desktop/dark-phone frames. | PASS with intentional retained fix; not an exact old picker-position match. |
| Opening and closing | Existing dialog source expansion, closing collapse, Work disclosure opens/closes. | Same implementation retained; paired rendered opening/settled/closing frames and normal-motion closing-phase assertions. Contents remain mounted during close. | PASS for sampled browser frames and actions; no unobserved native-physics claim. |
| Rapid reversal/cancellation | Work collapse can reverse into open. | Reverse after 50ms settles open without changing 77-minute work or stored values. Clear/Cancel preserve expected data behavior. | PASS |
| Reduced motion | Dialog close immediate with reduced motion. | Same behavior; paired reduced-motion frames inspected. | PASS |
| Default and duration semantics | Earlier generic creation default 45 minutes. | Generic Add and calendar-slot creation default 60; explicit 45/77-minute values stay intact. Start carries current length; End edits resize without moving Start, including midnight rollover. | PASS; explicit user override of the old default. |

Resting-frame pairs exist for `small`, `phone`, `landscape`, `ipad`, `desktop`, `dark` and `reduced`. Desktop and dark variants also have paired hover, press, focus, empty, error and picker captures. `full-reference-qa.js` records computed dimensions/materials alongside screenshots; it does not substitute computed values for visual inspection. `motion-qa.js` and `rapid-qa.js` record browser motion/reversal actions separately. Final frame inspection covered the responsive resting images, focused/error/empty states, paired interaction crops and opening/closing frames.

## Regression and platform results

| Runtime/mode | Viewport/input | Result and evidence |
| --- | --- | --- |
| Chromium, local | 320×568 portrait, emulated touch + keyboard | PASS: `small-range.png`, `small-error.png`, paired reference/current rest. |
| Chromium, local | 390×844 portrait, emulated touch + keyboard | PASS: `phone-range.png`, `phone-error.png`, paired rest, new-hour and rapid frames. |
| Chromium, local | 844×390 landscape, emulated touch + keyboard | PASS: `landscape-range.png`, `landscape-error.png`, paired rest. |
| Chromium, local | 835×1112 iPad layout, emulated touch + keyboard | PASS: `ipad-range.png`, `ipad-error.png`, paired rest. |
| Chromium, local | 1280×900 desktop, mouse + keyboard | PASS: `desktop-range.png`, `desktop-error.png`, paired states/motion. |
| Chromium, local | 390×844 dark and reduced-motion variants | PASS: `dark-reduced-range.png`, `dark-reduced-error.png`, paired dark/reduced frames. |
| Chromium, synthetic signed-in | 390×844, real isolated local Worker/D1, schema through 0012 | PASS: `signed-in-range.png`, `signed-in-error.png`, `cloud-new-hour.png`; real save/reload, forced 503 feedback/retry, no production writes. |
| Physical Safari, real phone keyboard, installed PWA/native WKWebView | Unavailable in this pass; native bundle intentionally frozen | NOT RUN; browser emulation is not a physical-device pass. |

Functional checks: existing 77-minute edit/save/reload preserves same task ID, deadline, notes and count; explicit 45-minute work stays 45; generic new work saves/reloads at 60; 23:30–00:30 rollover; changing End to 01:00 yields 90 without moving Start; later Start at 21:00 carries End to 22:30 and persists. Actual empty calendar-slot click opens 09:00–10:00. Work disclosure, Clear, Cancel, invalid range focus, and synthetic signed-in save failure/retry pass. See `browser-results.json` and `default-hour-results.json`.

The initial default-hour harness failed its calendar-slot case because it used a hash-only navigation, leaving the app on Tasks rather than clicking Calendar navigation. This was a harness setup issue, not a timing failure. Retained `default-hour-initial-results.json` / `local-default-failure.png`; corrected harness uses the actual phone Calendar button, and final local/signed-in results pass.

Automated verification: focused timing tests and JavaScript syntax checks passed; full Node suite **698 passed, 0 failed** (`tests.log`). Only caption color changed after the full suite; no JavaScript changed afterward. Final six owned source/test hashes were rechecked against `source-manifest.json`. Complete reference comparison and browser regressions ran against the final caption revision.

## Conclusion and boundaries

The earlier four-field web formatting is restored across tested phone, iPad and desktop sizes with the confirmed shared headings. The full component inventory is recorded, and observed states pass with the stated intentional caption/default/picker differences. Unavailable physical/native/keyboard states remain NOT RUN. No live Google mobile-app equivalence is claimed.

The shared reference rule, handbook and template now explicitly require all-aspect comparison and final full-matrix review rather than selecting only easy checks. This is local website work. No public deployment, GitHub push, remote migration, native source synchronization, native build or installation occurred. Existing unrelated backend drafts remain untouched. Local preview remains on port 8798; task-only archived-reference and isolated-backend servers are stopped after verification.
