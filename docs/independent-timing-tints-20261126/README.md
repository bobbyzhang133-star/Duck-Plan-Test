# Independent Work and Due detail tints — November 26, 2026

The task details window retains its outer task/status or calendar-block material. Work and Due now have opaque blue and red section surfaces, respectively, matching the existing editor palette in light and dark themes. Section labels and values own their text colors, so the outer deadline material cannot recolor Work text. Missing-component Add buttons remain inside their corresponding section.

Before: a completed task had a green outer surface and transparent timing rows (`rgba(0, 0, 0, 0)`), making both sections green. After: light Work is `#e8f0fe` and Due is `#fbeeed`; dark Work is `#243a56` and Due is `#4a302e`. The completed green, Personal yellow and deadline red outer surfaces remain distinct. No task data, backend or editor timing behavior changed. Web cache version: 162.

## Verification

- PASS: `node --test tests/calendar-task-preview.test.cjs` — 22 existing tests, including failed completion/retry, linked-component actions, owner isolation and delayed closing/handoff.
- PASS: JavaScript syntax and `git diff --check`.
- PASS: Playwright MCP Chromium 158.0.8127.38, isolated local storage at `http://127.0.0.1:8798/#tasks`; 320×568 and 390×844 portrait, 844×390 landscape, 835×1112 tablet, 1280×900 desktop, and 390×844 dark/reduced-motion. Touch is emulated except desktop mouse/keyboard. Script and computed results are in `browser-qa.js` and `browser-results.json`.
- PASS: manually inspected all six `*-details.png` rendered screenshots. Long titles wrap, blue/red rows remain readable, and no horizontal clipping occurs. Landscape has intentional vertical scrolling; `landscape-footer.png` confirms the footer is reachable. Keyboard Tab wraps to Close and Escape dismisses.
- PASS: details opening/closing, Edit handoff/cancel, Add Work and Add Due revealing the original assignment editor, completed-state change and reload preserving identity. Viewing/cancelling leaves task data unchanged. Alternate Work/deadline launcher kinds are presentation fixtures applied to the synthetic task-list source; this does not claim a new end-to-end calendar placement test.
- PASS: opening and closing frames visually inspected in `phone-opening.png` / `phone-closing.png`; the original surface morph remains. `phone-add-due.png` shows the missing-component state.
- NOT RUN: signed-in backend, physical mobile Safari, software keyboard, installed PWA and native WKWebView. This presentation-only pass used local browser storage and changes no auth/storage/API transport. Emulation does not establish physical-device or native parity.

Local website only. Public deployment, GitHub publication and native synchronization were not performed. Unrelated backend drafts were preserved. Google Calendar mobile-app reference matching remains separately BLOCKED pending accessible app evidence; this palette fix makes no reference-match claim.
