# Chat Check for the DuckPlan task editor

Review the v320 website snapshot and suggest the smallest design change that makes creating or editing a task easier. The reference is the [Google Calendar iPhone editor capture](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png). The [official iPhone recurrence workflow](https://support.google.com/calendar/answer/37115?co=GENIE.Platform%3DiOS) documents where repeat lives. DuckPlan’s rendered 390×844 browser view uses synthetic data. The public Google image supports static layout comparison.

Run a source and design review of this exact TEST commit. The main sources are landing/index.html, landing/task-editor.css, landing/task-editor.js, landing/app.js, landing/task-timing-panel.js, and landing/ui-expansion-motion.js. The existing v320 editor has a shared panel with independent Work and Due actions, icon-and-value summaries with accessible section names, and distinct optional alert, class, and logged-time disclosures.

## Review questions

1. Would showing the work range as editable rows on entry from a calendar slot improve speed? Identify what summary information is duplicated while that section is open.
2. Should repeat stay immediately in view when enabled, with an explicit options action for unconfigured controls? Decide whether Alerts, Class & priority, and Log time spent should remain individual rows or share one optional disclosure. Preserve visibility of configured values and findability by touch and keyboard.
3. Propose a single initial layout for three entries: Calendar slot, task-list quick add, and editing an existing assignment. Include precise mobile row order and when the optional settings should open.
4. Preserve distinct work and deadline values, title and Save, date-only defaults, overnight ranges, existing alert/class/logged-time state, accessible names, and shared disclosure transitions. Check whether shortening copy or rearranging controls could hide necessary warnings or blur the difference between a work session and a deadline.

Return ranked findings with severity, the exact UI/source cause and a recommended change. Include acceptance checks for at least 320×568, 390×844 and short landscape, plus keyboard focus, error feedback and same-assignment persistence. State which observations are from rendered mobile evidence, repository inspection or inference. This is a review request.
