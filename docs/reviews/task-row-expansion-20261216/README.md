# Compact task-row expansion Chat Check

The Duck Plan project completed the design review in the user-selected [Review Task Deadline Connections conversation](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b08e6d5-9fec-83e8-a02f-fadd3df2c8af). It reviewed [DuckPlan TEST commit 4ad70718708b364b011f2fe466cb592fed9695a1](https://github.com/bobbyzhang133-star/Duck-Plan-Test/tree/4ad70718708b364b011f2fe466cb592fed9695a1) with the [review brief](request.md). This Codex chat submitted and verified the request. Its ID is `01a27d4d-bd41-71e2-9701-38f1372345d7`.

The project chat later replaced the permanent Details label with a first-use double chevron. See the [v356 implementation and verification](../../platform-testing/task-expansion-hint-v356/README.md).

## Original recommendation

- Remove the dedicated chevron column and let the title fill the space beside the checkbox. Put the date or status beneath the title on narrow rows. The 44 px column and 3 px gap return 47 CSS px to the title area. Estimated width in the captured narrow iPad column rises from 123 to 170 px.
- Make the title and a visible **Details** label one expansion button. Show **Hide details** when expanded. Display the label on untimed rows too. The checkbox remains its own target.
- Put **Open task** in the expanded details to enter the existing preview and editor. This changes the direct title-click behavior and needs user approval before implementation. A separate Details control under the title would preserve the existing title action and require another touch target.
- Preserve mouse drag scheduling from the title, independent group disclosures, bulk state across pages, opening and closing motion, and reduced motion. Return focus to the title if an action disappears when details close.

The reviewer inspected the exact commit's brief, source, Chromium test receipt, and the 320 px, 390 px, and 820 px captures. The reply includes folded and expanded phone wireframes. Independent runtime and physical-device checks were outside the review, and its proposed interaction is pending implementation.
