# Timing and alerts refinement

December 11, 2026 · DuckPlan website v324 · Codex chat “App Workspace” `01a1a4ab-7e08-7da3-9bb0-35ddfde80fcb`.

The user’s later messages in [Review Task Deadline Connections](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b08e6d5-9fec-83e8-a02f-fadd3df2c8af) refine the original task-editor review. They ask for alarm and mail icons in place of visible channel headings, independent Alerts, underlined editable values without a separate fill, and no separator between the Work rows. This revision builds on [v323](../task-editor-simplicity-v323/README.md).

## Reference comparison

Playwright reopened the [same public Google Calendar iPhone editor capture](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png) before and after the refinement. The image shows the Work-equivalent section with an icon, left-aligned dates, right-aligned times, and an inline start-time wheel. The later review’s rendered prototype supplied the alert row order. The Google capture does not show an alert row or motion.

| Dimension | Comparison |
| --- | --- |
| Grouping and order | Work, Due, Alerts, and More options appear in that order. The alert channel icon, timing control, and switch share one row. Additional alerts remain immediately below their channel. |
| Type, labels, and values | Actual date and time values retain their alignment and accessible names. The alarm-clock and envelope replace duplicate channel headings. Unconfigured Repeat remains in More options. |
| Spacing, borders, and material | The section colors remain visible end to end. Persistent underlines mark the timing controls at rest. Work’s two rows have no internal separator. Temporary hover and focus cues remain. |
| Input, disabled, error, and warnings | Alert switches retain accessible names and disable their timing control. Capability notices remain within the independent Alerts drawer. Work, Due, and alert hit areas are exercised with touch or keyboard. |
| Picker and motion | DuckPlan keeps the before-work presets and exact-date wheel, with the wheel spanning the alert drawer. The reference still image cannot establish Google’s start or end frames, focus, disabled, loading, validation, or reduced-motion behavior. |

Static reference guidance was applied to the shared layout. Live Google Calendar or physical iPhone behavior was NOT RUN. The public site and native app were outside this implementation.

## Verification

Chromium 159.0.8154.58 through Playwright MCP, signed-out local planner. The responsive flows passed at 320×568, 390×844, 844×390, 835×1112 and 1280×900. These checks covered the independent alert drawer, inline channel alignment, named switches, exact alert wheel, quick-add transfer, and opening and closing the optional timing and detail sections.

At 390×844, the browser also passed reduced motion, the dark-theme field affordances, overnight rollover, linked due defaults, repeat, nested error focus, and clearing work from an existing assignment without losing its deadline or changing its ID. The 93 targeted Node tests passed. Signed-in persistence and installed-app behavior were NOT RUN.

[Calendar entry, Alerts, exact time wheel, and dark theme](phone-details.jpg) · [Responsive alert layouts](viewports.jpg)
