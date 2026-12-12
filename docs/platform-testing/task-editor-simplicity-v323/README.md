# Task editor simplicity

December 11, 2026 · DuckPlan website v323 · Codex chat “App Workspace” `01a1a4ab-7e08-7da3-9bb0-35ddfde80fcb`.

## Chat Check plan

The [Review Task Deadline Connections conversation](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b08e6d5-9fec-83e8-a02f-fadd3df2c8af) reviewed [TEST commit 09cc982](https://github.com/bobbyzhang133-star/Duck-Plan-Test/tree/09cc982efc494bac493822b82dd7e9942fa8af1b). The implementation follows its [recommended first pass](../../reviews/task-editor-simplicity-20261211/README.md). Editable timing appears once, More options contains secondary settings, configured repeat stays near Work, and the quick-add draft carries into the full editor. The existing timing icons and accessible section names are retained in keeping with the earlier instruction to simplify the visible timing rows. No Date or Time column labels were added. The TEST baseline predates the separately verified v321 calendar swipe, which is included in the v323 website snapshot.

## Reference comparison

- Opened the [exact Google Calendar iPhone event-editor capture](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png) in Playwright Chromium before the change and reopened it after the v322 and v323 layout and summary revisions. The captured image is 990×1144. The iPhone model, iOS build, and app build were not identified. The capture shows the event editor with the start-time wheel open. [Google’s official iPhone recurrence help](https://support.google.com/calendar/answer/37115?co=GENIE.Platform%3DiOS) establishes the More options entry for recurrence.
- Baseline v321 showed the work range above the same date/time controls, an unconfigured repeat row, and three individually visible optional summaries. [DuckPlan baseline, calendar entry, and saved edit](phone-comparison.jpg).
- The v323 slot entry shows title, the Work section with an All day switch and date-left/time-right rows, Add due date, and More options. Repeat moves to Work once configured. Opening from a calendar slot keeps Work expanded, and opening a saved assignment shows summaries. [Responsive captures](viewports.jpg).

| Source revision | Reference revisit and observation |
| --- | --- |
| v322 initial grouping | Reopened the same image and ran the launcher flows. The first 320×568 capture showed the closed options summary wrapping down to the sticky footer. |
| v322 compact timing headers | Reopened the same image after preserving icon-only open timing headers and making the closed options summary one line. The static hierarchy and field alignment passed. |
| v322 alert-count summary | Reopened the same image and reran the responsive and saved-edit flows. The shorter count gives the class and logged-time values more space. |
| v323 secondary work action and configured cues | Reopened the same image and reran the affected browser flows. Clear work time moved to More options. The closed row includes configured details and applicable capability cues. |

| Dimension | Comparison and result |
| --- | --- |
| Inventory and order | Google places title and type tabs above a flat timing section with All day, start/end, and More options. DuckPlan follows the timing and options order and retains its separate Due row and existing task actions. PASS for the plan’s layout. |
| Labels, type, and values | The reference shows date and time values directly, with a subdued More options row. DuckPlan shows values only in the active timing fields or the collapsed summary and uses its existing typography. PASS for removing duplicate values. |
| Spacing and dimensions | The reference uses a full-width surface with a clock gutter. DuckPlan retains a compact rounded dialog, aligned date and time columns, and a sticky footer. PASS for the plan at tested widths. |
| Icons, materials, edges | The reference uses a plain light surface, one clock and faint dividers. DuckPlan retains blue Work, red Due, an icon per timing type, tinted fields and a soft shared frame. These are intentional DuckPlan treatments. |
| Hit areas and interaction | Static reference hit areas, focus, press, and disabled states are unobservable. DuckPlan used touch and keyboard to open and close the disclosures and exercise validation. |
| Picker geometry and scrolling | The reference capture shows the wheel inline between start and end; DuckPlan retained its existing inline time wheel and Repeat popup. The capture supplies no launch, close or rebound frames. |
| Enter, exit, and reduced motion | Reference motion is unobservable in the still image. DuckPlan opening, closing, reduced motion, and same-window quick-add handoff were exercised in Chromium. |

Static reference checks establish the information hierarchy specified in the plan. Live Google Calendar iPhone interactions, physical Safari, native DuckPlan and installed PWA were NOT RUN. REA inspection of the original iPhone app was unavailable in this session.

## DuckPlan verification

Playwright MCP on Chromium 159.0.8154.58 used a signed-out local planner. 320×568 and 390×844 portrait, 844×390 landscape, 835×1112 tablet, and 1280×900 desktop passed the calendar-slot, nested More disclosures, Due reveal, and quick-add transfer/save checks. The 390×844 reduced-motion run passed the same flows.

The 390×844 repeat/edit run passed overnight rollover, deadline prefill from Work, preset selection and popup dismissal, logged-time validation and focus, compact saved summaries, save/reload of the same assignment ID, and clearing work while retaining the deadline and logged time. Existing time model tests cover the date-only deadline fallback. The 93 targeted Node tests passed. Signed-in persistence was NOT RUN.

Public deployment and native synchronization are outside this Chat Check implementation.
