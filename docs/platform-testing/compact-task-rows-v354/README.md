# Arrow-free compact task rows

The user approved the [Chat Check recommendation](../../reviews/task-row-expansion-20261216/README.md) in Codex **App Workspace**, thread `01a1a4ab-7e08-7da3-9bb0-35ddfde80fcb`. The review covered TEST commit `4ad70718708b364b011f2fe466cb592fed9695a1`. The active local website was updated as v354.

The title, **Details** label and date cue now share one disclosure button. The label reads **Hide details** while expanded. **Open task** leads to the existing preview and editor. Completion remains a separate target. This applies to the Calendar task column, phone task sheet and Tasks List. Existing grouped disclosures, bulk state, task information and drag scheduling are preserved.

The reviewed v346 tablet screenshot shows the title sharing the row with a separate 44 px arrow column and its 3 px gap. The v354 Calendar title button measured 174 px in a 227 px row at 820×1180. The two-line title clamp and 44 px input targets remain in place. The visible secondary label also works on tasks without a due or work cue. Compared the final views against the [reviewed captures](../compact-task-rows-v346/README.md).

[Browser results](browser-results.json) cover 12 checks in Chromium 159 with 58 synthetic guest tasks. Inspected Calendar and Tasks at 320×568, 390×844, 844×390, 820×1180 and desktop. Verified two-way animation, rapid reversal, reduced motion, unfurling an untimed row, focus return, bulk state across pages, independent groups, drag and Undo, completion across reload, editor validation and edit persistence. The 74 focused Node tests passed. Signed-in, physical Safari and installed app checks were not run. Local rendered captures are in `/private/tmp/duck354-evidence`.
