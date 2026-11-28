# All-day calendar browser checks

Chromium 158.0.8127.38 via Playwright MCP, isolated local browser storage, service workers disabled, scale factor 1. Each fixture includes a 77-minute timed preference saved as all-day work plus a normal 09:00 timed block. Phone and iPad viewports emulate touch. Desktop uses mouse.

All five viewports passed. An all-day item appears above the hours and opens its details and editor with the switch selected. The normal work block stays hourly. Reload retains the all-day item and its saved duration. The iPad Week layout uses the existing horizontal scroll. Its Friday column is partially visible at rest and the item opens after scrolling it into view.

Separate 390×844 touch test passed through the actual time block, details, editor, switch and Save button. Switching All day on hid both time fields. Switching it off brought back 21:15–22:32. Saving with All day on and reloading moved the task to the strip, keeping its 77-minute timed setting, 23:45 deadline and notes.

| Viewport | Evidence |
| --- | --- |
| 320×568 portrait | [Phone](small-calendar.png) |
| 390×844 portrait | [Phone](phone-calendar.png) |
| 844×390 landscape | [Phone landscape](landscape-calendar.png) |
| 835×1112 portrait | [iPad Week](ipad-calendar.png) |
| 1280×900 | [Desktop Week](desktop-calendar.png) |

Full browser geometry and results are in [results.json](results.json). Physical Safari and native app runtime were not run. SQLite-backed signed-in API tests also cover the all-day flag, task reload, due date/duration retention and safe writes by legacy clients.
