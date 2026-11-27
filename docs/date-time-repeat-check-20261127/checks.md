# Repeat-check acceptance — before tuning

Scope: the confirmed two date/time rows only, against the same supplied image at `../date-time-section-reference-20261127/reference-source.png`. Persistent clickable tints/boundaries, native editable controls and Work-blue/Due-red sections remain explicit user requirements. No whole-sheet/type/calendar/All-day changes.

- Reopen and visually inspect the same image before comparing the current rendered website; repeat after any application-source revision.
- Exact en-US sample wording: `Friday, Nov 27 / 11AM`, then `Friday, Nov 27 / 12PM`. Other values keep minute precision/localization.
- At390px and wider, date text aligns with its section's label within2 CSS pixels, as the reference's date text aligns under All-day. Both rows share the same left/right text edges.
- Dates stay left-aligned, times right-aligned. Preserve44px touch heights and44–48px row pitch; persistent filled fields and their small gap are intentional deviations from the flat screenshot. Image resizing/DPR is unverified, so no whole-image pixel-difference pass is claimed.
- At320px, permit a smaller left inset to preserve readable native date editing and usable date/time targets; long weekday text can wrap within its field. No clipped values, overlapping hit areas or unreachable actions.
- Inspect required phone portrait/landscape plus tablet/desktop/light/dark frames and focus/error states. Exercise affected open/close and save/reload locally and with the real isolated signed-in backend.
- Native picker positions and physical-device behavior are separately labeled; the screenshot does not establish live Google interaction/motion.

Fresh baseline at21eee70/cache165: section label x72, date text x44, time text right346 at390×844. Text/order/tints pass, but date-to-label alignment FAILS by28px. This finding requires a correction and a subsequent revisit, not a pass based on the old test report.
