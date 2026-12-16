# Chat Check for compact task-row expansion

The user wants the row chevron removed and its space returned to the title. Recommend how users should discover and activate inline expansion on Calendar desktop and iPad, in the Calendar phone task sheet, and in Tasks → List. This is a design review. The candidate contains the current v346 behavior.

The pinned `landing/` aggregate SHA-256 is `351edd9b742d0ecaba5d44684266255b9e9d73e1b714335a219dc0a0aa1ea4f3`. The screenshot tasks are synthetic guest data. [320 px Calendar](../../platform-testing/compact-task-rows-v346/320-portrait-calendar-expanded.png) · [390 px Tasks](../../platform-testing/compact-task-rows-v346/390-portrait-tasks-folded.png) · [820 px Calendar](../../platform-testing/compact-task-rows-v346/820-tablet-calendar-folded.png) · [Chromium evidence](../../platform-testing/compact-task-rows-v346/browser-results.json)

## Decisions to review

1. Confirm the source of the title squeeze. The current grid gives the checkbox and chevron separate 44 px columns with a 3 px gap. Measure or estimate how much title width comes back when the chevron column is removed, including competition from the date/status cue and the two-line title clamp. Distinguish rendered facts from layout estimates.
2. Compare a full-width title area that toggles details with an explicit secondary-row **Details** action that preserves the current title-to-preview behavior. Recommend one arrow-free default. Include a small folded and expanded wireframe for phone and a description for the narrow tablet column. Explain how a first-time touch or keyboard user will discover expansion, including a task with no date/status cue.
3. Explain how to keep completion independent and preserve task preview, editing, and mouse drag-to-calendar. If the title changes behavior, name where the preview and edit entry points move and flag the change for user approval. Include focus order, accessible names and expanded state, opener focus on close, and touch targets.
4. Preserve existing task info and states, two-way motion, reduced motion, independent section disclosures and the list's existing **Expand all / Collapse all** semantics across pages. Give acceptance checks for long titles, touch, mouse/drag, keyboard, and 320×568, 390×844, 844×390, iPad, and desktop.

Return one recommendation, the alternatives and tradeoffs, and concrete findings ranked by severity. For each finding, give the visual or interaction mismatch, relevant source function or selector, and smallest corrective step. Start with `compactTaskMarkup` and the task-row event handler in `landing/app.js`, `.compact-task-row` in `landing/task-list-categories.css`, and `landing/ui-expansion-motion.js`. Mark source, image and runtime checks according to what you actually inspected.
