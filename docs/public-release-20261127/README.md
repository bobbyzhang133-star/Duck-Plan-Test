# November 27, 2026 public release

The existing [DuckPlan website](https://duckplan-latest.ocs-learning.workers.dev/#calendar) serves Worker version `dfe408b3-4455-4f31-a3a3-f7778ab790e4` at 100% under deployment `c65d8441-2a84-4db0-a252-67a81e4a2ba4`. Its source is `aac42629260cc80c5fa1fe04d12fe7ef2eadeae0`, with service-worker cache `duckplan-app-original-duck-preview-v173`. The deploy preserved the Worker secrets, bindings and cron schedules. The gzip bundle is 36.48 KiB and 26 static assets were uploaded.

Production D1 migrations `0011`, `0012`, `0013`, `0014` and `0015` completed and the follow-up list showed no pending migrations. The migration tests exercised populated databases, preservation of existing alerts and receipts, owner scoping, and a simulated 10,000-task planner. Unchanged planner refreshes in that test only checked the version row. Production usage still needs time to accumulate before the effect can be measured.

The preceding Worker is `3633265e-9405-470a-925c-a84f66f8c0d0`. The pre-migration D1 bookmark is `0000002c-00000000-00005131-d12d982c2ce34d8334156b98ec30b8cb`. A database restore would discard newer changes. A Worker rollback to the previous version after new multi-alert rows are saved needs a compatibility review because its legacy alarm writes can affect extra rows. Prefer a compatible forward fix.

## Browser and database checks

- PASS — 719 automated tests on the clean committed source. Verified byte hashes for all 175 staged website and Worker files. The unrelated working-copy HTTP and OAuth migration drafts were excluded.
- PASS — full guest and signed-in browser baselines in Chromium 158.0.8127.38 at 1280×900 desktop, 390×844 phone and 835×1112 iPad layouts. The signed-in fixtures used the real Worker and migration `0015` on isolated D1. Baseline result JSON and rendered screenshots are in this directory. An earlier run was interrupted by test-host disk exhaustion. The rerun completed without unexpected API or browser errors.
- Feature and reference evidence appears in [date and time](../date-time-repeat-check-20261127/), [scrolling time picker](../work-time-wheel/), [all-day work and multiple alerts](../schedule-and-alerts-20261127/), and [repeat work](../repeat-work/).
- PASS — public Chromium smoke tests for overdue bulk completion and recurring work at 320×568, 390×844, 844×390, 835×1112 and 1280×900. Phone dark mode passed on retry after increasing the navigation timeout. The tests used isolated browser storage, touch emulation on handheld layouts, and keyboard/mouse on desktop. Rendered screens were checked for scroll, positioning and reachability in portrait and landscape.
- PASS — the live page served the expected hashes for eight core static assets, reported password, Google and GitHub sign-in ready, and preserved a guest task across an offline reload with cache v173. The anonymous planner and push configuration both required authentication. Live checks did not write hosted account records.
- PASS — phone browser smoke tests covered the time wheel, all-day switching, independent deadline, multiple alert validation, save, reload and removal, with the live guest site and a signed-in isolated Worker fixture. The signed-in test checked that each extra notification had its own delivery record. This did not test actual device delivery.

## Delivery behavior

Work repeats under one task with one deadline. Completing the task completes its series. Work-linked alerts follow the first session, and manually timed alerts use their saved times. All-day work requires a selected time for an alert. The compatibility projection prevents older app builds from scheduling an all-day anchor at midnight while preserving manually configured alert times.

## Native project

The approved website assets were synced to the existing Xcode project. Generic iOS and simulator builds passed and verified the bundled assets and alarm widget. The separate [native release evidence](../../../DuckPlan-iOS/docs/public-release-20261127/README.md) records the iPhone and iPad runtime checks. Physical installation, AlarmKit ringing and push delivery remain unverified. The app stores additional alert times and supports native delivery of one ringing alarm and one ordinary notification per task.
