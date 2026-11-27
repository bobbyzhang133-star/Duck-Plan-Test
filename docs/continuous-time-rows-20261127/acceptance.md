# Continuous date/time rows — acceptance before implementation

User confirmed November 27: each date/time pair should be one continuous, lightly tinted row, keeping shared Date/Time headings and independently clickable date and time controls. Preserve the confirmed 60-minute new-work behavior, Start-carries-duration and End-resizes-duration semantics.

Original mobile reference: Google Calendar iPhone app screenshot, Google Calendar Community attachment https://storage.googleapis.com/support-forums-api/attachment/thread-357322336-12552682244619294599.png (990×1144, app/device version unspecified). Reopened in Playwright MCP Chromium at 390×844 before implementation; its two date-left/time-right rows are unboxed. Expanded native wheel is visible; static evidence does not show motion. Earlier user screenshot also shows stacked date-left/time-right rows. No private-device access needed.

Current DuckPlan baseline: 3d70aaf/cache167, four bordered 44px controls with 8px horizontal gap (6px on small phones). Last pass compared the earlier DuckPlan component, not a full Google-mobile match. This pass returns to the Google capture after every source revision.

Required final checks:

- Two stacked paired rows; no central gap, border, divider or separately rounded field boxes at rest. One shared tinted surface and subtle outer boundary per row. Date left, time right.
- Shared Date/Time headings align with the two column text insets. Four stable accessible input names, native picker controls, keyboard order and independent nonoverlapping hit areas remain. At least 44px control height.
- Preserve outer task material, blue Work and red Due sections. Tinted row is an explicit user override of Google's flat white reference; do not claim exact color/pixel equivalence. Hover, held press and focus must remain visible.
- Compare the complete scoped component inventory/order, labels/values/typography, gaps/alignment/dimensions, icon, materials/boundaries/corners/shadows, available states and responsive placement. Clearly record the surrounding DuckPlan heading/helper/Clear action as deliberate retained context; only the paired row's separation is changing.
- Render and visually inspect 320×568, 390×844, 844×390 landscape, 835×1112 iPad, 1280×900 desktop and dark/reduced-motion. Exercise long text, empty/error/focus/native picker, open/close and rapid reversal. Static Google capture supports only shown formatting; its unshown states stay NOT RUN.
- Real local and isolated signed-in save/reload keep task ID, values, independent deadline/notes and custom duration; invalid-End feedback and save retry work. No native/public publication authorized.
