# Stacked Start and End rows

November 26, 2026. Website base 3427acb; cache 161. The user confirmed this layout on every screen size.

Work time now contains a Start group above an End group. Each has its own date and time side by side, with a divider between endpoints. Native inputs and all existing form field names are retained; DOM/keyboard order is Start date, Start time, End date, End time. The same range calculation, independent deadline, alert preferences and persistence contracts remain in use.

Only index.html, task-editor.css and the service-worker cache version change. No backend/API/schema or native bundle update is involved. Existing Add-work disclosure opening/closing, focus and error behavior remain active.

## Verification

**PASS:** 26 focused tests: work-time-range, task-editor-summary, task-editor-focus and work-alert-editor-hydration. No new implementation-mirroring tests were added for this markup/CSS change.

**PASS:** Seven Chromium 158.0.8127.38 scenarios: local mode at 320×568,390×844,844×390,835×1112 and1280×900; dark/reduced-motion 390×844; and signed-in 390×844 against the isolated real local Worker/D1 schema 0012. Phone/iPad input is emulated touch plus keyboard; desktop is mouse plus keyboard. Viewports are browser emulation, not physical device passes.

Each scenario verifies Start date/time alignment, End date/time alignment below Start, control order, overnight hydration, changing Start while preserving the existing duration, invalid End feedback/focus, corrected save and reload on the same task ID, unchanged deadline/notes, both disclosure directions and Clear followed by Cancel. Signed-in mode also exercises a 503 response followed by a successful retry retaining the input. No production account/data was used.

Screenshots were visually inspected for alignment, native date/time text, clipped/overlapping controls, scrolling and sticky header/footer/bottom navigation. The first 320px pass clipped AM/PM text. The narrow endpoint region now uses equal columns and less side padding, giving both inputs 123px while retaining 44px touch heights and 16px input text. The corrected screenshot shows complete dates and AM/PM. Short landscape requires ordinary form scrolling; validation brings the relevant End control into view and Save/Cancel remain reachable. No page-level overflow was observed.

**NOT RUN:** Physical Safari, installed PWA, physical on-screen keyboard and native WKWebView. The native project remains at its frozen release checkpoint. The website is prepared locally; no public deployment or GitHub push is included.

Evidence: browser-results.json, browser-qa.js, tests.log, source-manifest.json and screenshots in this directory. The first-pass screenshots are retained to distinguish the detected narrow-text defect from its correction. Scope is the stacked work-time controls; the separate Chat Check recommendations were not implemented.
