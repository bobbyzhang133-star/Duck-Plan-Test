# Schedule and alerts comparison

November 27, 2026. The local DuckPlan editor uses a separate Work time section, an All-day switch and independently timed alert rows. See [the acceptance checks](acceptance.md) and [browser results](browser-results.json).

The selected [Google Calendar iPhone capture](https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png) is 990×1144 with unspecified device/app version. The [Google mobile event help](https://support.google.com/calendar/answer/72143?co=GENIE.Platform%3DiOS&hl=en) confirms the switch order. The [Google mobile notification help](https://support.google.com/calendar/answer/37242?co=GENIE.Platform%3DiOS&hl=en) confirms the per-event add and remove workflow. The published capture shows an expanded time wheel. It provides no evidence for Google disclosure animation, invalid fields, dark mode or alert list styling.

| Check | Google reference | DuckPlan result |
| --- | --- | --- |
| Timing hierarchy | Clock and All-day precede date/time pairs in a dedicated area under the title and event type. | Work time has its own tinted section, with the switch above two date-left/time-right rows. Due and Alerts are separate sections. |
| Labels, spacing and typography | Plain date/time rows, two aligned endpoints and a right-aligned switch. | Compact value-shaped highlights, shared Date/Time captions, 44px field targets, 40×24 switch and 12px spacing before Due. Text and wording follow DuckPlan's existing format. |
| Color, borders, rounding and shadows | Flat light surface, divider above the timing area and a pill-shaped switch. | Blue timing material, independent red Due material and subtle divider below All-day. Date and time retain small borderless highlights. |
| All-day and alert choices | Timing starts with All-day. Each event can have additional notifications that are changed or removed independently. | One civil date per all-day task. Timed fields collapse and restore the draft on reversal. Each task supports up to five notifications and five alarm times including the primary. Additional times are explicit dates and times. Additional ringing requires a compatible iPhone app. |
| Input and motion | Static capture shows iOS inline time wheel. | Browser-native pickers retain independent date and time hit areas. Opening/closing and switch reversal were checked in Chromium, including reduced motion. The reference's live motion and device behavior were not observed. |
| Empty, invalid and error states | Outside the published capture. | Blank extra alerts focus the incomplete field and show feedback. Correcting the field clears the feedback. Saving and removal preserve valid siblings. |

## Revision checks

| Stage | Evidence |
| --- | --- |
| Before | Opened the exact iPhone screenshot in Playwright MCP and captured `google-before.png`. Read the official iPhone workflow. |
| First implementation | Compared the initial 390px editor to the reference capture. Fixed the switch's inherited mobile height. The next functional pass verified saving, and a harness selector fix allowed the run to continue through the All-day card. |
| Alert validation and responsive follow-up | Corrected a stale validation message. Visual checks and overflow measurements found the time input's invisible native hit area could scroll the form sideways. Contained the hit area and repeated picker hit testing, keyboard selection and the whole browser flow. |
| Final reference visit | Reopened the exact Google screenshot and notification help. Compared `google-final.png` with `phone-timed.png`, `phone-all-day.png` and `phone-notifications.png`. No subsequent UI edits. |

## Verification

Chromium 158.0.8127.38. Emulated touch and keyboard at 320×568, 390×844, 844×390 and 835×1112. Desktop mouse and keyboard at 1280×900. Additional dark/reduced-motion and signed-in phone cases passed. [Calendar evidence](../all-day-calendar-20261127/README.md) includes separate calendar display and editor entry checks.

The signed-in run used an isolated local D1 Worker with migrations 0013 and 0014. It verified two independently scheduled notification records and one remaining record after removal. Reopening retained the same task, both alarm times and the deadline. The Node suite passed all 709 cases, including staged schema compatibility, dispatch with a synthetic push transport, ownership, receipt preservation and suppression of linked midnight alerts for all-day work.

Native iPhone ringing, physical phone browsers and real push delivery were not exercised. The local website stores additional alarm times. The current installed app needs support for multiple ringing alarms and all-day schedules before those are available there. Production and the native app were outside this local change.
