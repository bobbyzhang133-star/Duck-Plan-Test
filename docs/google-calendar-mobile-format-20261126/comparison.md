# Google Calendar mobile formatting — comparison record

## Historical verdict: BLOCKED before online references were authorized

Update, November26: the user requested existing online sources instead of phone mirroring. Published Google mobile-editor screenshots were inspected, the local Work formatting was refined, and the same sources were revisited after each revision. See [the subsequent comparison and verification record](../google-calendar-online-format-20261126/comparison.md). The static formatting work no longer needs phone access; exact live native interaction remains unverified. The original investigation below is retained as history, rather than a current request for a user-uploaded screenshot.

The user confirmed Google Calendar's **mobile app** as the reference, rather than its desktop editor, mobile website or help documentation. The phone-app Start/End date/time editor has not been inspected. No formatting match is claimed and no UI changes were made during this reference-comparison pass. DuckPlan remains at 64bda5f/cache 161.

## Rule audit

The reference-site comparison rule already existed. Historical `docs/work-start-end-20261126/reference-final.json` explicitly recorded only a Google help-page workflow check, with no private editor visual equivalence. That evidence does not establish a Google Calendar phone-app formatting match. The subsequent stacked layout was independently implemented/tested, but those tests are also not reference-match evidence.

The user requested stronger execution guidance. Added a shared handbook and reusable comparison-record template, linked them from the workspace-wide and active website AGENTS.md, strengthened the active website rule, and linked the master rule in DuckPlan-motion-preview. These guidance changes do not update website assets or the native bundle.

## Reference contract

- Component: mobile Google Calendar event/task Start/End date/time formatting.
- Original source: Google Calendar phone app; device OS/app version not yet observed.
- User's existing layout requirement: stacked Start date/time above End date/time on all DuckPlan screen sizes.
- DuckPlan checkout: DuckPlan-original-duck-preview.
- Source baseline: 64bda5f, cache161; no UI revision in this pass.
- Private editor inspection was explicitly approved by the user after automatic approval review rejected the initial potentially private Calendar navigation.
- Playwright isolated-browser check: Google Calendar redirected to Google sign-in, so that runtime could not inspect an authenticated editor.
- Native Chrome auxiliary check: a blank unsaved desktop Google Calendar editor was opened and observed. It is not the requested mobile-app source and is not counted as a match. No event was saved or changed. Unrelated existing event contents are excluded from this record.
- Mobile connection: iPhone Mirroring control failed with unknown/expired node_repl continuation. Reset/recovery did not produce a usable mobile-app screen. Browser control also reported its native pipe unavailable. These are technical access limitations, not proof of matching formatting.

## Acceptance checks awaiting actual phone reference

| Check | Original reference evidence | DuckPlan comparison result |
| --- | --- | --- |
| Exact mobile app/device/version | Unavailable | BLOCKED |
| Start/End grouping and field order | Not inspected | NOT RUN |
| Date and time text presentation | Not inspected | NOT RUN |
| Field material, type, spacing and dimensions | Not inspected | NOT RUN |
| Focus, picker/error states where requested | Not inspected | NOT RUN |
| Opening/closing and reduced motion | Not inspected | NOT RUN |
| 320/390 portrait, 844×390 landscape and iPad/desktop regressions after revision | No revision yet | NOT RUN |

No acceptance target has been guessed from the desktop editor, memory, a help page or another calendar product. Any requested literal desktop-versus-mobile differences must be recorded against the user's confirmed mobile reference and stacked-layout override.

## Revision ledger

There are no new application-source revisions in this comparison pass. Guidance-only edits do not constitute a visual revision or a reference revisit. After the source can be inspected: capture a baseline, implement the scoped formatting revision, revisit the SAME phone-app screen/interaction, compare rendered results, correct mismatches, and repeat after each affected revision. Record source hashes, viewport/input, evidence and remaining differences in the shared template.

## Remaining dependency

A readable screenshot of the Google Calendar phone-app Start/End editor is needed for formatting. A short recording that opens date/time controls and closes them is needed for matching interaction/motion. Prefer a blank unsaved draft with unrelated private information hidden. Such supplied evidence establishes only the states shown; it does not establish unobserved native behavior or physical-device parity.

No application changes, public deployment, GitHub push, migration, task-data change, native synchronization or reference event save was performed in this pass. Prior DuckPlan functional test passes remain historical evidence; tests were not rerun for documentation-only changes.
