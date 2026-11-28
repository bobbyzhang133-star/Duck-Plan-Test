# Work time wheel comparison

November 27, 2026. Scope is Start and End in Work time, using the existing work range and save behavior. The date and alert editors are outside this pass. The reference is the Google Calendar iPhone capture from [Google Calendar Community](https://support.google.com/calendar/thread/357322336/on-ios-i-can-only-create-events-on-five-minute-intervals-but-not-for-example-at-11-39?hl=en) and the iPhone 17 Pro Add Alarm capture from [Apple Support](https://support.apple.com/en-us/118444). See the [acceptance checks](acceptance.md).

| Revision | Revisit and result |
| --- | --- |
| Baseline | Opened both original images in Playwright at 390×844 and inspected `google-before.png` and `apple-before.png`. |
| 1 | Reopened the same images in `google-revision1.png` and `apple-revision1.png`. The new picker matched the reference hierarchy and centered selection. At 12, the hour list reached a boundary with a blank neighboring row. The scripted upward swipe exposed this in the phone case. See `phone-revision1-end.png` and [initial results](revision1-results.json). |
| 2 | Added wrapping hour and minute columns. Reopened the same images again in `google-final.png` and `apple-final.png`. The rendered phone, narrow and landscape screens passed, with the native scroll gesture moving beyond 12. Verified the last revision with the signed-in isolated Worker/D1 and no later UI changes. |

| Aspect | Reference observation | DuckPlan result |
| --- | --- | --- |
| Placement, grouping and order | Google presents the wheel inline between the active Start row and End row. Apple centers the alarm time columns at the top of its sheet. | PASS. Either time opens the same wheel layout beneath its row and closes the other. The Work switch, dates and Due stay in the task editor. |
| Labels, values and typography | The Google example uses 24-hour time with 5-minute increments. The Apple image shows 12-hour time, one-minute increments and a period column. The center values are the most legible. | PASS. Every minute is selectable. The browser locale determines 12-hour or 24-hour display. DuckPlan uses its own type and weights, with a larger center value. |
| Spacing, edges, size and color | A broad shaded band spans each reference picker. Neighbors fade near the ends. No separate border encloses each column. | PASS. Blue surface and one 36px-tall rounded center band, centered column spacing and faded edges. Five rows at normal height, three in short viewports. Existing small time highlights and 44px launch targets persist. |
| Gestures, keyboard and controls | Still images show selected values and Apple's done and close actions. Neither establishes live momentum, travel, haptics or focus. | PASS in Chromium for touch and mouse scrolling, tap selection and spinbutton keys. Hours and minutes wrap. Inline Cancel and Done provide an explicit draft boundary. Escape restores focus. Google and Apple live gesture equivalence was not assessed. |
| Empty, validation and disclosure | The captures show populated states. | PASS. Empty Start offers Choose time. Invalid End focuses the visible control. Editor Save applies an open draft before validation. Opening, closing and rapid reversal keep the draft scoped to the wheel. Reduced motion and All-day checks pass. |

Playwright MCP Chromium 158.0.8127.38. Emulated touch and keyboard at 320×568, 390×844, 844×390 and 835×1112, plus desktop mouse and keyboard at 1280×900. Additional en-GB dark/reduced-motion and signed-in phone cases passed. See [browser results](browser-results.json) and [interaction results](motion-results.json). Rendered screenshots include the open wheel and invalid range.

The browser flow set 11:39 exactly, preserved an existing 77-minute duration when moving Start, changed End to 12:59 with Start fixed, and verified the same task ID, deadline and notes after reload. The isolated signed-in Worker used migrations through 0014. All 709 Node tests passed. Physical iPhone Safari and the native app were not exercised.
