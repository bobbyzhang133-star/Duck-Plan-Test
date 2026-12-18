# Chat Check for connected task rows

Review the compact Calendar and Tasks lists in the v367 candidate. The released v366 list orders tasks by color but draws every row as a separate card with an equal gap. The v367 styling distinguishes deadline-only tasks with a red dot and solid red outline. Tasks without a deadline or work time use a dashed outline. A scheduled task keeps its work treatment even if it also has a deadline.

The requested change is a continuous group of touching rows for each matching class or task category. Compare zero-gap connected cards with a shared outer frame and a thin row divider. Consider whether to split groups when outline or status changes, and how red deadline and dashed unscheduled outlines can remain distinct. Avoid adding new headings, labels, controls or a group disclosure. Preserve row height, independent expansion, completion, drag, focus, color, ordering, pagination and narrow/mobile layouts. Review how completed rows join, singleton behavior, and a group that crosses a page. Recommend a source-level design and testable spacing and interaction criteria. Grouping is submitted for design review. Drag engineering is covered separately by the reference investigation.

The design review was submitted to [Review Task Deadline Connections](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b08e6d5-9fec-83e8-a02f-fadd3df2c8af) with [TEST commit b563462bbd6974b04feb8a96d5a393bc24d34589](https://github.com/bobbyzhang133-star/Duck-Plan-Test/tree/b563462bbd6974b04feb8a96d5a393bc24d34589).

## Deadline card verification

Chromium Playwright, isolated guest demo. Calendar and Tasks showed a red dot and a solid outline on due-only, overdue, and future deadline fixtures. An unplanned task still has dashes, and a scheduled task with a deadline keeps its work styling. Checked touch at 320×568, 390×844 and 844×390, and desktop at 842×765 and 1280×900. Screens in `/private/tmp/duck367-deadlines.jpg`. All 35 selected Node checks passed. Physical Safari and signed-in modes were not exercised for this visual change.

## Drag research and proposal

[Google Calendar on Android](https://support.google.com/calendar/answer/72143?co=GENIE.Platform%3DAndroid&hl=en) supports dragging to a new date/time. [Apple Calendar on iPhone](https://support.apple.com/en-euro/guide/iphone/iph3d110f84/ios) documents touch-and-hold before dragging and separate duration handles. [FullCalendar](https://fullcalendar.io/docs/event-dragging-resizing) documents separate controls for activation distance, time snapping, edge scroll and invalid-drop reversion. Its interactive demo was blocked by the browser network filter. The sources explain supported interactions and provide no evidence about the proprietary apps’ frame-by-frame interpolation.

In DuckPlan, updateCalendarDragPosition reads the viewport and column geometry, changes the highlighted column, can reparent the ghost, then reads the destination again and writes top/left/width on the input path. The display position also changes in a whole snap increment. The edge loop adds a fixed scroll amount per frame. These code paths are candidates for the reported stalls and boundary jumps. A trace is needed before attributing time to each operation.

Keep a single pointer-tracking preview, process only the latest pointer position once per animation frame, and use translate transforms for visual movement. Read column bounds together, invalidate them after scroll or resize, and update the snapped time label and destination only when the slot changes. Add a small boundary dead band so tiny pointer reversals do not keep switching slots. Ramp edge scroll by proximity and elapsed time. On release, compute the exact slot from the release coordinates, commit once, and let the preview ease into the verified destination. A rejected or canceled drop should return to its source without writing. Keep keyboard scheduling, touch hold, existing snap interval, Undo, deadline values, task ID and duration.

Verify with a slow boundary sweep, fast diagonal movement, held edge scroll and release on mouse and touch. Record preview position, slot changes, frame pacing, escape/revert and the saved/reloaded record. Drag interaction code was not changed in this review candidate.

## Connected rows in v368

Calendar and Tasks join consecutive tasks with the same class tint and status treatment. Each group has a shared frame and a 1px divider between rows. Single tasks retain their own frame. Deadline groups have a red outline and a dot on each deadline; unscheduled groups have one evenly dashed outline. Groups stop at the page boundary. Rows still expand independently.

Playwright Chromium guest demo PASS at 320×568, 390×844, 844×390, 842×765 and 1280×900. Checked the solid red deadline outline in light and dark themes, 0px gap within a group, a divider between rows, spacing between groups, one outer dashed frame, and independent row expansion/collapse using touch and keyboard. Forty-nine selected Node tests passed. Physical Safari, installed PWA, native and signed-in modes were not run. The implementation was prepared in the active DuckPlan Codex chat while Chat Check was processing.

The v367 Chromium drag trace showed whole-preview jumps of 15–16 CSS pixels at each 15-minute boundary during a sweep in 2px pointer steps. Escape cleared the preview.

## Revised Chat Check plan

[Review Task Deadline Connections](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b08e6d5-9fec-83e8-a02f-fadd3df2c8af) supersedes grouping by scheduling treatment. The revised discussion follows the original review of TEST commit `b563462bbd6974b04feb8a96d5a393bc24d34589`. Group each class once per visible page, with matching statuses consecutive. Use 0 px inside groups, 10 px between groups, and 1 px solid dividers. Each unscheduled row dashes only its exposed edges, including any outside corners it occupies. The plan's top, middle, bottom, and standalone wireframes are the visual reference. The active Codex chat implements the revision, as requested by the user. The v368 browser evidence above is the prior layout, where different statuses had separate frames.

### v371 implementation and verification

Implemented by the [App Workspace Codex chat](codex://threads/01a1a4ab-7e08-7da3-9bb0-35ddfde80fcb), ID `01a1a4ab-7e08-7da3-9bb0-35ddfde80fcb`, using the revised review's wireframes and the earlier browser baseline. Calendar and Tasks group by class identity. Unclassified tasks group by status. Status order within a class follows first occurrence, with completion rows collected at the end and relative order preserved within each status. Each visible page determines its own group edges. The SVG follows the height of its own unscheduled row and draws no horizontal line across an interior edge. Deadline dots and solid red edges remain; dividers next to deadlines have a red tint. No group interaction was added.

Chromium guest demo PASS at 320×568 and 390×844 portrait with touch, 844×390 landscape in dark mode with touch, 835×1112 tablet and 1280×900 desktop with keyboard and pointer. Verified mixed statuses in the same class group, consecutive unscheduled tasks, all four edge geometries, no gaps within a group, solid dividers, independent row expansion and completion, and the long expanded title. Rendered captures are in `/private/tmp/duck371-{calendar,tasks}-<width>.png`. Thirty targeted Node tests passed. Native app, installed PWA, physical Safari and signed-in mode were not exercised for this presentation-only change.
