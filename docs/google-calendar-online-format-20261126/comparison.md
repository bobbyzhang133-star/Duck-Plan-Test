# Google Calendar published mobile-editor comparison

November 26, 2026. Local website only; cache163. Final source hashes: `source-manifest.json`.

## Contract and sources

The user explicitly authorized finding existing online sources instead of iPhone Mirroring. Scope is the Work Start/End date/time formatting. Preserve DuckPlan's independent Work-blue/Due-red materials, accessible Start/End identities, linked assignment storage, existing form sections and approved opening/closing transitions. Keep stacked endpoints on every screen size, as previously confirmed.

Sources inspected through Playwright MCP before implementation and revisited after the revisions:

1. [Google Workspace's official July 7, 2023 mobile-editor screenshot](https://workspaceupdates.googleblog.com/2023/07/client-side-encryption-for-google-calendar-on-mobile.html?m=0). Published Android-looking mobile composite, natural image1032×894, two screens; specific device/app build unspecified. It visibly shows two unboxed date-left/time-right rows, weekday/month/day dates and localized times.
2. [An iPhone editor screenshot posted to Google Calendar Community](https://support.google.com/calendar/thread/357322336/on-ios-i-can-only-create-events-on-five-minute-intervals-but-not-for-example-at-11-39?hl=en). The [exact Google-hosted attachment](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png), natural990×1144, shows stacked date/time rows with an expanded inline time wheel. This is user-posted evidence, not a Google-authored specification. Device/app build and full capture date were not established. The attachment is cropped; black letterboxing in our390×844 browser capture belongs to the image viewer.

These are published captures of the phone app, not mobile-responsive desktop Calendar, and not live access to the user's phone. The official source is historical; neither establishes the exact current build on the user's device. No account access, private calendar data or event changes were involved.

Acceptance: stacked paired endpoints; readable weekday/month/day dates; locale-aware minute-exact times; date left/time right; no persistent inner field boxes in the resting Work rows; native editing and accessible labels remain available; independent blue/red section colors remain. Touch controls stay44px tall. This is a component-formatting comparison, not a whole-screen or native-picker clone.

## Baseline and revision ledger

Before: `6c2ba5a`, cache162. Work used four strongly filled inputs with repeated Date/Time captions and an endpoint divider (`../stacked-work-times-20261126/phone-range.png`). Published references use much lighter paired rows.

| Revision | Change | Subsequent reference revisit / evidence | Result |
| --- | --- | --- | --- |
| 1 | Compact paired rows, weekday/date and localized time readouts over original native inputs; repeated Date/Time captions become screen-reader labels | `ios-reference-revision1.png`, `ios-reference-final.png`, `official-reference-final.png`; `phone-revision1.png`, `browser-results-revision1.json` | Core arrangement passes; visual review found existing Due-time AM/PM clipping |
| 2 | Equal-width Due date/time columns fix that clipping at390px | `ios-reference-revision2.png`, `official-reference-revision2.png` | Full AM/PM visible; follow-up exact accessible-name lookup exposed readout text affecting label lookup |
| 3 | Explicit stable accessible names for all four native Work inputs | `ios-reference-revision3.png`, `official-reference-revision3.png` | Accessible lookup passes; native-popup screenshots exposed a blank readout when popup focus left the renderer |
| 4 — final | Hide the readout only when the input itself matches `:focus`, keeping the displayed value visible while a native popup owns focus | `ios-reference-revision4.png`, `official-reference-revision4.png`; final `*-range.png`, `*-error.png`, `*-final.png`, browser/picker results | Formatting checks and affected functional checks PASS |

Each revisit opened the exact published image/page again and inspected the same visible editor state. Static images permit reinspection, not repetition of unrecorded phone gestures. No later application-source edit followed revision4.

## Final acceptance and limits

| Check | Observation / DuckPlan result | Verdict |
| --- | --- | --- |
| Endpoint grouping | Start date/time above End date/time; paired horizontally in all seven cases | PASS |
| Date/time text | `Thu, May 2` / `11:30 PM`, next-day End `Fri, May 3` / `12:47 AM`; locale-aware display preserves minute precision and original storage values | PASS |
| Field material/alignment | Unboxed resting Work values, date left/time right; readable44px targets. Screenshots visually inspected | PASS |
| Independent timing colors | Work remains blue and Due remains red in both themes | PASS |
| Input and validation | Native Chromium date/time popups open; keyboard focus exposes native editable values, including year; invalid End focuses its input, feedback remains reachable, labels unambiguous | PASS for tested Chromium runtime |
| Existing disclosure/morph and reduced motion | Both disclosure directions, editor/preview handoff and reduced-motion case run without losing values | PASS for DuckPlan; native Google motion equivalence NOT RUN |
| Exact native picker/spacing/whole-screen equivalence | DuckPlan retains small Start/End captions, help text, its form frame and materials. Its browser-owned popup differs from the pictured iOS inline wheel. Published images do not establish live motion | NOT CLAIMED |

Published-reference formatting checks pass for the stated component scope. A pixel-identical editor or current native-app interaction match is not claimed. The former phone-access blocker no longer prevents this static formatting work; native-device equivalence remains unverified.

## Regression evidence

- PASS:27 focused Node tests (work-time range, editor summaries, initial focus and alert hydration), including the new date/locale/minute-precision formatter regression; JavaScript syntax and diff checks.
- PASS: Chromium158.0.8127.38 through Playwright MCP. Local mode:320×568 and390×844 portrait,844×390 landscape,835×1112 tablet,1280×900 desktop,390×844 dark/reduced-motion. Seventh case:390×844 signed-in synthetic account against isolated loopback Worker/D1 schema0012 at18814. Touch is emulated; desktop uses mouse/keyboard.
- PASS: native values hydrate correctly, Start preserves duration, invalid End feedback/focus, corrected overnight save/reload preserves the same ID/deadline/notes/count, Clear removes stale readouts, Cancel preserves saved values, collapse/expand retains endpoints. Signed-in503 save/retry retains input and persists successfully. Scripts/results in this directory; synthetic accounts only, no production writes.
- Visually inspected all seven final range screenshots and mobile error/focus/picker screenshots.320px values and AM/PM fit. Short landscape uses normal form scrolling with sticky Save/Cancel; focused invalid End and error stay reachable. Due-time clipping found in revision1 is corrected in final390px light/dark/signed-in captures.
- NOT RUN: physical Safari, software keyboard, installed PWA, native WKWebView, live Google app motion. Emulation is not a physical-device pass.

No public deployment, GitHub push, native synchronization/build/installation or remote schema change. The local QA Worker was separate from the preserved user preview at8798. Unrelated backend drafts remain untouched.
