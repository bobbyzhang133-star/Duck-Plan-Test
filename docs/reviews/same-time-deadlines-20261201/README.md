# Same-time deadline expansion Chat Check

Completed December 1, 2026 in the Duck Plan ChatGPT project. The reviewer reported reading the exact commit and the relevant source and tests. [Review conversation](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b0fa75e-5a50-83e8-88b5-5c7df1cc535d), [verified TEST source and brief](https://github.com/bobbyzhang133-star/Duck-Plan-Test/tree/cfcb772c65a06a65de490d8a60ecc048a4b11a63/docs/reviews/same-time-deadlines-20261201).

## Findings

- Grouped deadlines call `showModal()` and trap focus. That makes the timetable unavailable even when the visible dialog has only two rows.
- The calendar already draws distinct minutes at exact positions. Grouping by available label space can still present several different minutes under one button, obscuring which deadlines truly share a time.
- Equal work intervals are combined before lane allocation. The current lane math also permits adjacent blocks to overlap, so rendering work separately will need a legibility limit and overflow behavior.

## Recommended design

Show one left-edge diamond and count for each exact minute. Expand that group into a scrollable Due list in the task column on tablet and desktop, a short bottom tray on portrait phones, and a side tray in short landscape layouts. Use a single list that can be replaced by selecting another group. Preserve the timetable, exact time, task/class labels, task details, keyboard focus and reduced-motion preferences. When visual constraints share a launcher across multiple minutes, separate times with headings. For work, try individual side-by-side lanes with overflow for unusually dense overlaps.

The reviewer proposed leaving at least 65% of available timetable height in portrait and 60% of its width in landscape. Test against actual timetable space, especially with the all-day header and bottom navigation visible. Other cases include two and 20+ deadlines, 11:59 PM, nearby distinct time pins, repeated toggles, keyboard and touch selection, focus restoration, and task edits that remove the active group.

## Baseline observed separately

Before implementation, local Chromium 158.0.8127.91 in isolated guest contexts opened the two synthetic 11:59 PM deadlines as a modal at every sampled size. The dialog measured 348px high at 320×568, 328px at 390×844, and 342px at 844×390, 835×1112 and 1280×900. The landscape timetable was 71px tall before opening the modal.

## Local implementation and verification

The timed deadline launcher opens a scrollable list in the task column or an inline phone tray. Separate minute labels distinguish nearby deadlines that share a launcher. Tap a diamond for that minute or open the group card for all its times. Work sessions with coincident intervals remain individually selectable when there is room. The inline work list handles denser overlaps.

Playwright Chromium 158.0.8127.91 used isolated guest and signed-in sessions. Day view measurements for the two 11:59 PM fixtures are in CSS pixels.

| Viewport | Input | Due placement | Hourly timetable before → open | Result |
| --- | --- | --- | --- | --- |
| 320×568 portrait | Touch and keyboard | Side tray | 276×144 → 166×144 | PASS |
| 390×844 portrait | Touch and keyboard | Bottom tray | 346×420 → 346×275 | PASS |
| 512×746 portrait | Touch and keyboard | Bottom tray | 468×322 → 468×211 | PASS |
| 844×390 landscape | Touch and keyboard | Side tray | 792×71 → 520×71 | PASS |
| 835×1112 tablet | Mouse and keyboard | Task column | 439×825 → 439×825 | PASS |
| 1280×900 desktop | Mouse and keyboard | Task column | 844×653 → 844×653 | PASS |

- PASS on guest Day and phone Week. The exact 11:59 PM diamond remained visible. A group containing 24 deadlines at noon and one at 12:08 PM separated the times, scrolled independently and showed the long title and class. Clicking the 12:08 PM diamond isolated its row, and selecting a second group reused the list.
- PASS on motion and focus. At 390×844 the 145px tray measured 80px during opening and 65px during closing. Reversing the collapse reopened it. Reduced motion applied the final position immediately. Escape from task details returned to the row, and closing the list returned focus to the launcher.
- PASS in an isolated signed-in browser on the local Cloudflare Worker with migrations through 0016. A touch interaction opened details for the exact minute. Editing another group down to one deadline closed the tray, and the change persisted after reload.
- PASS on overlapping work. Two equal work sessions occupied separate horizontal lanes in Day view. Three at 320px used the inline list with focus preserved across resize. Pointer drag and Undo preserved the other session and the moved task's deadline and duration.
- PASS on desktop Week with a scrolled task sidebar. The tray came into view and Templates remained accessible. The preview registered the v213 service worker cache. All 759 automated tests passed.
- Rendered frames are in `/private/tmp/duckplan-deadline-*-open.png`, `/private/tmp/duckplan-deadline-{opening,closing}-frame-390.png`, `/private/tmp/duckplan-deadline-dense-390.png` and `/private/tmp/duckplan-due-week-dark-*.png`.
- NOT RUN on physical Safari, installed PWA, native iPhone/iPad and the hosted site. This pass is the local website.
