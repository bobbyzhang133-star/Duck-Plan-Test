# Continuous date/time row comparison — November 27, 2026

Subsequent user direction replaced the continuous filled row with small borderless value highlights, using DuckPlan's Due controls as the reference. See [the later correction and comparison](../work-value-highlights-20261127/comparison.md). This record remains evidence of the earlier version.

Result: **PASS for the confirmed continuous-row change and tested browser actions.** This is a comparison with a published Google Calendar iPhone screenshot, not a claim of pixel-identical native UI or unobserved native behavior.

## Contract and repeat cycle

The user confirmed one continuous tinted surface per date/time pair, retaining shared Date/Time headings and separate clickable controls. See [acceptance.md](acceptance.md), written before implementation. Source baseline: `3d70aaf`, cache167; final owned hashes: [source-manifest.json](source-manifest.json), cache168. Only CSS and its cache identifiers changed; date/storage JavaScript was unchanged.

Reference: [Google Calendar Community iPhone screenshot](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png), from the [iOS time-selection discussion](https://support.google.com/calendar/thread/357322336/on-ios-i-can-only-create-events-on-five-minute-intervals-but-not-for-example-at-11-39?hl=en). Original image 990×1144; device/app version unspecified. The image shows two date-left/time-right rows and an expanded inline time wheel. It is a published first-hand capture, not mobile-responsive desktop Calendar. The current source was rediscovered/reopened online; no phone mirroring, user account access or private calendar records were needed.

| Revision | Later return to the same reference | DuckPlan evidence / decision |
| --- | --- | --- |
| Before implementation | Opened exact Google-hosted image through Playwright MCP at 390×844. | `google-before.png`, `work-before.png`: Google rows are unboxed; DuckPlan had separate rounded boxes and an 8px gap. |
| Revision 1 — final UI | Reopened exact image after the CSS revision. | `google-revision1.png`, `work-revision1.png`: date/time share one tint and outer boundary, no center divider/gap. |
| Final review, same source revision | Reopened exact image again after responsive, picker, state and persistence checks. | `google-final.png`, `phone-final.png`, `work-final.png`: full scoped inventory reviewed; no later UI-source edit. PASS with explicit retained differences below. |

## Complete scoped comparison

| Aspect | Reference observation | Final DuckPlan result / difference |
| --- | --- | --- |
| Inventory, order and grouping | Two stacked date-left/time-right rows. | PASS: same pairing/order; four native input identities remain. Shared Date/Time captions and surrounding Work title, summary, clock, helper and Clear action are deliberately retained DuckPlan context. |
| Text and typography | Human-readable weekday/date at left, localized time at right, regular-weight text. | PASS for readable left/right hierarchy; retained abbreviated `Fri, Nov 27` and minute-exact `11:00 AM` / `12:00 PM`, 16px regular readouts, 12px muted headings. Reference locale/text/typography is not copied pixel-for-pixel. |
| Gaps, alignment and dimensions | No center divider or separately boxed fields; left/right edge alignment. Expanded wheel separates endpoint rows in the shown state. | PASS: center gap 0px at all seven tested layouts; date/time share full-width 44px-high row, 6px between rows, column captions align with readout insets. Retained compact DuckPlan vertical rhythm, 1.2:1 columns (equal at <=380px), responsive gutters and modal dimensions are intentional adaptations, not measured Google-pixel matches. |
| Materials, borders, corners and shadows | Flat white row surface; no individual field outlines. | PASS with user's tint override: one shared blue surface and subtle 8%-ink inset outer boundary per row, 6px outer corners; transparent children, no child shadow/center border. Work and Due palettes remain independent. Dark mode uses existing blue/red tokens. Google does not show these tinted/dark states. |
| Icons and surrounding content | Clock identifies timing; screenshot also shows All-day and More options. | Existing DuckPlan clock retained at 20px/1.6px stroke, with its Work heading, helper and Clear action. All-day/More options are outside requested paired-row scope and are not added. |
| Resting affordance and hit areas | Static capture does not expose touch bounds. | PASS in DuckPlan: shared row remains visibly editable at rest; each date/time area is independently hit-tested at both edges; no overlap. 44px input height, stable Start/End date/time accessible names and keyboard order. Google hit-area equivalence NOT RUN. |
| Hover, held press and focus | Not demonstrated by static mobile image. | DuckPlan PASS: pointer hover and held press strengthen only the active half; keyboard focus shows a clear outline. `*-hover.png`, `*-press.png`, `*-focus.png`; not a Google-interaction match claim. |
| Empty/error/disabled/loading | Not demonstrated by screenshot. | DuckPlan empty and invalid range PASS, with readable native placeholders and focused End error. Disabled/read-only/loading field variants are not exposed by this component: NOT RUN/not applicable. Signed-in save failure/retry passed separately. |
| Picker/window and keyboard | Inline iOS time wheel shown. | Browser-native picker intentionally retained, not cloned. Independent hit areas, keyboard selection and horizontal containment PASS at 320/390/landscape. The browser-owned menu extends vertically beyond short landscape capture; keyboard selection still works. Physical Safari/software-keyboard behavior and iOS wheel equivalence NOT RUN. |
| Opening, closing, reversal and reduced motion | Still image establishes no transitions. | DuckPlan both Work-disclosure directions, editor close/cancel, rapid reversal and reduced motion PASS in the tested browser. Stored data stays intact. Google motion equivalence NOT RUN. |

All seven final resting frames were visually inspected, along with small/landscape error states, native picker frames and representative hover/press/focus/empty images. Pixel/geometry assertions support these inspections; they do not replace them. The final original-source revisit and comparison concern this final CSS revision.

## Browser and functional verification

Playwright MCP Chromium **158.0.8127.38**, locale en-US, default zoom/DPR 1, service workers blocked to verify served source. Synthetic isolated storage/accounts only. Touch is emulated; desktop uses mouse and keyboard. Actual physical devices, installed PWA and native WKWebView are **NOT RUN**; the native app remains frozen.

| Mode / viewport | Result / evidence |
| --- | --- |
| Local 320×568 portrait | PASS: `small-range.png`, `small-error.png`, `small-native-time.png`. |
| Local 390×844 portrait | PASS: `phone-range.png`, `phone-error.png`, `phone-final.png`, state and picker frames. |
| Local 844×390 landscape | PASS for form layout/actions/horizontal picker fit: `landscape-range.png`, `landscape-error.png`, native frames. Browser-owned popup has the vertical limit noted above. |
| Local 835×1112 iPad layout | PASS: `ipad-range.png`, `ipad-error.png`. |
| Local 1280×900 desktop | PASS: `desktop-range.png`, state/error frames. |
| Local 390×844 dark/reduced motion | PASS: `dark-reduced-range.png`, error and dark-state frames. |
| Signed-in 390×844, real isolated local Worker/D1 through schema0012 | PASS: `signed-in-range.png`, `signed-in-error.png`, save/reload and synthetic503 retry. No production writes. |

`browser-results.json`: all seven final cases PASS. Existing 77-minute overnight work survives edit/save/reload with the same ID, task count, due date/time and notes. Start movement retains duration; invalid End focuses the correct control; correction, Clear and Cancel retain expected behavior. `states-results.json`: desktop/phone/dark hover, press, keyboard focus, empty/readable values, reversal and close/cancel PASS. `native-picker-results.json`: three sizes PASS for independent hit-testing and keyboard selection. Seven focused timing tests passed, including default60, End-resizes and custom-duration preservation; no date/storage logic changed in this presentation revision. The earlier full698-test suite is historical and was not rerun or represented as a fresh full-suite pass.

Retained investigation failures: initial signed-in case could not connect because the local test backend's loopback bind was sandbox-blocked. Restarting the isolated local backend with the allowed sandbox override resolved it; `signed-in-results.json` supplies the successful affected retry. Initial state harness released a held mouse outside the dialog, closing it before the focus probe; reload/reopen plus actual keyboard Tab/Shift-Tab fixed the probe without application changes. `browser-initial-results.json` and `states-initial-results.json` preserve those attempts rather than concealing them.

## Outcome

The requested separation is removed: each endpoint is one continuous lightly tinted row, with separate date/time controls and the confirmed headings. Structural comparison to the actual published Google-mobile capture passed with the explicit DuckPlan tint/heading/layout differences. Exact native picker, typography/pixel and unshown interaction equivalence is not claimed.

Local website only. No public deployment, GitHub push, remote migration, native synchronization/build/installation or production-account change. Existing unrelated backend drafts are preserved. Task-only isolated backend is stopped after verification; user's local preview remains available at port8798.
