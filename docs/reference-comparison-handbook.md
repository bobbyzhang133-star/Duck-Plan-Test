# Reference comparison handbook

This procedure applies throughout DuckPlan whenever a user asks to use or match a reference. It makes `.cursor/rules/reference-site-comparison.mdc` operational; it does not authorize publishing, native synchronization or editing the reference user's data.

## 1. Establish the reference contract before changing UI

Record the exact component, source URL or app/screen, reference platform/version, viewport/orientation, input method, account state and DuckPlan checkout. A phone app, a mobile website, a desktop website at narrow width and a help article are distinct references. Do not silently substitute one for another. Follow section2's public mobile search before requesting device access. If a specific necessary state still cannot be inspected, identify the missing recording/access and mark only that check BLOCKED. Continue supported formatting work.

For example, “match Google Calendar on mobile” must identify the phone app or mobile web editor. A desktop event page plus a public help article is not evidence of the phone editor's formatting. If a platform distinction is materially ambiguous, ask once before implementing the dependent change. Reuse the answer.

Agree observable checks for the requested component: control order/grouping, date/time presentation, spacing and alignment, field size and touch targets, hierarchy, colors/borders, focus/error states, interaction and both motion directions. Preserve unrelated approved identity/layout and any explicit user override. Record those overrides as differences, rather than claiming a literal whole-screen clone.

Retain persistent resting-state cues for editable/clickable fields when simplifying a reference. A flatter reference does not override the user's requirement for visibly tinted selection areas; follow `.cursor/rules/interactive-field-affordance.mdc` and record that intentional difference.

## 2. Inspect and capture the actual reference first

### Compare the whole agreed component

Inventory every visible element and build a complete comparison matrix before tuning. Include order/grouping, labels and displayed values, typography/line height/weight, spacing/gutters/alignment/dimensions, icons, colors/materials, borders/corners/shadows, hit areas and responsive placement. Account for resting/hover/held-press/focus, empty/invalid/disabled/read-only/loading, picker/window placement, opening/closing/reversal and reduced motion where the source shows them. For every dimension, record observed evidence, a user-approved difference, or an explicit unobservable/NOT RUN status. Never leave an aspect unexamined while calling the whole component matched.

Repeat this full inventory check on the final revision, not only the last corrected property. Functional tests do not establish visual equivalence. Do not narrow acceptance to text/order, ignore a spacing defect, or reinterpret missing states as passes. Keep the user's agreed component scope and explicit overrides; comparing everything inside it does not authorize redesigning unrelated sections or inventing app features.

### Find mobile references online before using a phone

For every mobile layout reference, search public sources first. Prefer official product screenshots, App Store/Google Play media and product demos; then reliable walkthroughs or first-hand screenshots/videos of the requested screen. Inspect the images/frames themselves, rather than relying on search snippets. Record the search terms, selected URL, source author, publication date/app version when available, product, iOS/Android and phone app/mobile web. Label unknown details honestly. Reject unrelated screens, narrow desktop pages, generic help text without the pictured state, concept mockups and generated images as visual evidence.

Published captures of the requested app are an authorized reference for their visible states, without a new approval question. Screenshots support formatting; recordings support only the gestures and motion shown. Do not require phone mirroring, a connected device, account access or a user upload for layout already adequately visible online. If those public sources are insufficient, record exactly which necessary state is missing before requesting a device/recording. A failed device connection must not block independent layout work supported by public captures. Different products/platforms or an explicitly required private/live screen still need the applicable clarification/access boundary.

For example, Google Calendar's published phone editor captures can establish its stacked date-left/time-right layout. They do not establish the current app build on the user's phone or an unrecorded native picker animation. Compare the shown layout now; keep only the unobserved interaction check BLOCKED.

Use Playwright MCP to inspect and capture selected online references and to reopen the SAME source/frame after every implementation revision. For a static source, reinspection of the same image is the repeatable comparison action; never describe it as exercising a live app. For a video, replay the same segment and capture matching states.

If a required live state remains unavailable after this search, use authorized native/device controls only for that missing observation and record their limits. Do not copy credentials/cookies into a test runtime or bypass access/approval restrictions. Obtain required permission for private-data access; prefer a blank unsaved editor and avoid unrelated records.

Repeat the relevant interaction. Record the baseline image/frame evidence and factual observations, not remembered conventions. Motion requires rendered frames at takeoff, intermediate travel, release and settling; element coordinates alone cannot establish native/compositor movement. Record original-source access separately from test execution.

## 3. Run the comparison loop after every revision

1. Implement one scoped revision in the intended local checkout.
2. Return to the SAME reference screen/runtime and repeat the relevant action. Do not count an earlier visit as this revision's revisit.
3. Exercise DuckPlan under matched conditions. If a condition cannot match, record it and restrict the conclusion accordingly.
4. Inspect rendered reference and DuckPlan evidence. Record remaining differences against the original acceptance checks.
5. Correct material mismatches and repeat steps1–4. Do not relax checks or silently replace the reference to turn FAIL into PASS.

A source change after the last comparison invalidates that comparison for affected checks. Run another reference revisit and affected DuckPlan check, or leave the newer revision NOT RUN. Documentation-only changes do not invalidate the UI comparison.

## 4. Complete the platform and data checks

Every UI change still requires rendered320×568 and390×844 portrait and844×390 landscape checks, plus affected iPad/desktop layouts. Inspect wrapping/clipping, sticky header/footer, bottom navigation, focus and form/error states. Check open/close, rapid reversal and reduced motion in proportion to the change. Label emulated touch/viewport evidence honestly; it is not physical Safari, a native app or a real on-screen keyboard pass.

Exercise affected saving, failure feedback and reload persistence in local and supported signed-in modes. Check unchanged related fields and same-ID behavior. Run proportionate existing tests. These checks establish functional regression coverage; they do not substitute for the reference comparison.

## 5. Apply the completion gate

Before reporting completion, fill in `docs/templates/reference-comparison-record.md` in the change's evidence directory. Record URLs/screens, source identity, every implementation revision and its later reference revisit, screenshots/frames, objective differences, test results and unresolved dependencies.

Use these separate result types:

- **Reference PASS:** the requested original screen/interaction was inspected and the affected final source revision passed the stated comparison checks. Name any explicitly accepted differences.
- **FAIL:** an inspected material mismatch remains. Correct it and repeat the loop.
- **BLOCKED:** missing source access/device/approval/runtime prevents the required observation. State the concrete dependency and continue independent authorized work.
- **NOT RUN:** no attempt/evidence exists for the stated condition.

A passing build, unit suite, no-overflow assertion, workflow-help match or broad resemblance cannot produce a Reference PASS. If formatting or motion is BLOCKED, say the exact match remains pending even when other implementation/tests are complete. Never report “matched,” “same,” “finished reference work” or “all platforms pass” beyond the evidence.

## 6. Keep guidance discoverable and consistent

Read this handbook at the start of reference work. Workspace AGENTS.md applies to all checkouts; the active website rule links here. If a future mistake exposes a procedural gap, update the checklist/example and record the failure honestly instead of merely adding another vague reminder. Changes to guidance do not authorize copying website assets into the native bundle or deploying a site.
