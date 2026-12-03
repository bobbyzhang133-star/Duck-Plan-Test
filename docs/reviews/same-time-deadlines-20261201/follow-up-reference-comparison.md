# Same-time deadlines follow-up Chat Check

The first implementation followed the December 1 recommendation to put the Due list in the Tasks sidebar on wide screens. The user's December 2 correction superseded that placement. The updated local version keeps the disclosure within Calendar at every tested width.

## Reference and decision

- **Review chat** was [Review deadline expansion](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b0fa75e-5a50-83e8-88b5-5c7df1cc535d). Reopened and read on December 2. It reviewed [TEST commit cfcb772](https://github.com/bobbyzhang133-star/Duck-Plan-Test/tree/cfcb772c65a06a65de490d8a60ecc048a4b11a63), recommended a non-modal bounded Due list, a sidebar on desktop and wide tablet, a tray on phones, and separate lanes for readable work overlaps. Its proposals were wireframes with acceptance criteria. The review brief did not name an external calendar app.
- **Decision and implementation chat** was **Find the latest local site** (`01a1a4ab-7e08-7da3-9bb0-35ddfde80fcb`). In turn `01a23556-a973-7180-b9ea-0ba4ebacf00a`, the user said “apply th eplan” and Codex implemented the sidebar and phone trays. In turn `01a23989-60a2-7f73-a285-934ebd4410ea`, the user corrected the placement and Codex moved it into Calendar.
- **Repeated browser reference** was the original TEST checkout (v211), public DuckPlan v217, and local DuckPlan v219 with the v218 correction. Chromium 158 used isolated guest contexts, mouse and keyboard on desktop, and emulated touch plus keyboard on mobile and tablet. The paired v217/v219 run blocked production writes and used the same browser-local fixtures.

## Repeated comparison

| Version | Reference observation |
| --- | --- |
| Original TEST v211 | Reopened the exact commit and selected the 11:59 PM group in Day. It presented a modal on 320×568, 390×844, 844×390, 835×1112, and 1280×900. [Desktop original](evidence/v211-1280-modal.png) |
| Public v217 | Repeated the same action in Day and Week. Desktop and iPad opened a Due list inside Tasks. Portrait and landscape phones used a bounded calendar tray. [Desktop public release](evidence/v217-desktop-day-open.png) |
| Local v219 | Repeated against the current implementation in matched contexts. The Due list opened within Calendar at all sizes. Day, Week, opening, closing, details, focus return, rapid reversal, and reload passed. [Desktop correction](evidence/v219-desktop-day-open.png) · [Paired results](evidence/results.json) |

## Acceptance evidence

| Check | Observation and result |
| --- | --- |
| Order, labels, timing, and content | PASS. Count and date heading, close control, minute heading, and task rows with titles and class badges. Exact and date-only fixtures grouped at 11:59 PM. The modal's repeated row times became a shared heading. All 25 same-minute rows were reachable. The 5:00, 5:05, and 5:15 PM diamonds and headings stayed distinct, and all sampled diamonds including 11:59 PM were within 0.014 CSS px of their expected centers. [Dense results](evidence/dense-results.json) |
| Typography, spacing, sizing, and responsive placement | PASS for the corrected layout. Matched screenshots and computed styles were inspected. The group and row hierarchy remained legible, long titles wrapped, and there was no horizontal overflow. The local bottom tray retained 65.4% of timetable height at 390×844, 77.3% at 835×1112, and 72.2% at 1280×900. Side trays retained 60.1% of width at 320×568 and 65.7% at 844×390. The 320×568 side tray differs from the original proposed bottom tray. |
| Icons, materials, edges, and state | PASS for observed states. The red left-edge diamond, tinted Due frame, independent list scroll, rounded rows, class badges, and close control remain. Compared light and dark rendered states and focus. The original modal and later inline tray intentionally use different framing. |
| Work lanes and Tasks position | PASS for observed states. Work uses separate lanes when readable and inline expansion for dense overlaps. In matched wide cases Tasks stayed at its original 180 px scroll position in the local version. The old sidebar disclosure scrolled Tasks upward. A side tray can change the calendar's available width. |
| Keyboard, details, and navigation | PASS for tested actions. The timetable stayed accessible. Selecting a row opened its task details; Escape returned focus to the row, and closing the tray restored the group launcher. Day and Week and reload passed. Twenty consecutive cycles alternating Enter and Space to open and Escape to close passed on both versions at 320×568 with reduced motion. |
| Motion and scroll | PASS on opening, closing, and rapid reversal. Intermediate phone and desktop frames showed size and opacity changing together, with closing content inert until hidden. At 11:59 PM the bottom tray follows the launcher to keep it visible and restores the closed geometry. This requires scrolling at the end of the day. Reduced motion was tested separately. [Phone opening](evidence/v219-phone-opening.png) · [Phone closing](evidence/v219-phone-closing.png) |
| Other states | Empty, invalid, and disabled task-editor states were outside this disclosure comparison. Physical Safari, installed iOS, and PWA were not run. The native alarm mascot is a separate change. |

The original placement was followed by v217. The current calendar-only placement follows the user's superseding direction. This Chat Check did not deploy a website or update the installed app.

## TEST review candidate

The follow-up branch `codex/same-time-deadlines-verification-20261202` applies the calendar and task-preview changes to the original reviewed commit. The v219 evidence above was collected from the full local website before preparing this scoped branch. The candidate includes the calendar assets and cache registration needed to reproduce the change and excludes unrelated sign-in, alerts, and native changes. Its 66 focused Node tests passed and cover timed deadlines, placement, work overlap, template drops, task details, and startup routing. A separate test batch reproduced 13 existing task-card and task-editor failures on the unchanged original commit and the candidate.
