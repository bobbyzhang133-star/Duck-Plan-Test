# Compact task editor copy, v320

## Reference comparison

Reopened the [public Google Calendar iPhone editor capture](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png) in Chromium for the copy-only pass and again after simplifying the header rows. The image shows a clock icon and timing values grouped at left and right with no Date or Time column headings. Build and device are unknown. DuckPlan retains its distinct tints, deadline row, section icons, and collapsible controls. The static image supports visible layout and does not expose Google Calendar's live motion or accessibility tree. [DuckPlan views](viewports.jpg)

## Verification

- **PASS.** Playwright Chromium 158.0.8127.108 at 320×568 and 390×844 portrait, 844×390 landscape, 835×1112 with reduced motion, and 1280×900. Checked all five summaries for accessible section names, date and time alignment, removal of the overnight help paragraph, opening the due-time wheel, accessing the lower drawers, and saving with values still present after reload. Review used touch emulation on phone and tablet and keyboard or pointer controls in Chromium.
- **PASS.** At 390×844, a same-day end before start shows the shortened error. An 11:30 PM start with a 1:00 AM next-day end saves a 90-minute session, including in the signed-in local Worker and SQLite fixture. The due date, High priority and 25 logged minutes still save on the same task.
- **PASS.** 61 focused editor, timing, alerts, startup and PWA tests.
- **NOT RUN.** Physical Safari, installed PWA, native app and public deployment.

- **PASS.** Existing class assignment entry point at 390×844 and 1280×900. Opened Calculus practice set from Classes, edited its work to 11:30 PM–1:00 AM the next day and its deadline to 5:13 PM, and reloaded the class. The assignment kept its ID and class, and the editor restored the exact work endpoints and deadline. [Class editor views](class-edit.jpg)
