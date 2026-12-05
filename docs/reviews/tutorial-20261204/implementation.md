# Duck-guided tutorial implementation

Decision on December 5, 2026 in the Codex chat DuckPlan tutorial research (01a244d3-ddd7-7ae1-96f5-0e6b419e6f58). The user authorized applying the plan after review. The source review covered [TEST 6afa4e3](https://github.com/bobbyzhang133-star/Duck-Plan-Test/commit/6afa4e3cc20ce7ef1e9ca2b720810d672c9b5737). The original [Review tutorial architecture conversation](https://chatgpt.com/g/g-p-6addac00e55c8191a3f6db4456733345-duck-plan/c/6b13b9b0-5f30-83e8-8b04-fe40a4446154) subsequently supplied Revision 4. The user's correction there required the duck to be visually present and perform the actions. The corrected storyboard is conceptual, with no pixel-match requirement.

The approved direction is one continuous v11-inspired full-body duck, visible at each scene, plus two independent lessons. Calendar teaches workspace orientation, creating a practice assignment with a deadline, scheduling work, revealing the shared deadline connection, moving the deadline, and four optional scheduling demonstrations. Axis explains the subscription link through simulated steps. The production planner, sync, reminders, and account state remain outside the practice boundary.

The canonical implementation is the current original-duck website preview, based on the v238 working tree and existing user changes. The research baseline was the public guest Calendar v224. Scratch Getting Started is the launcher and in-place coaching reference. Baseline captures and runtime checks are recorded separately. The native release checkpoint is governed by the public release gate.

## Implementation and review comparison

- A single visible Tutorial launcher sits by the Calendar title. A shared launcher animation opens and closes the practice window. One eight-pose Sprite Guide references the approved v11 duck. Background mascots hide while the guide is open.
- Calendar provides an in-memory practice form, a 30-minute work-slot interaction, relationship preview using the existing connector geometry, an independent deadline move, four demonstrations and replay. Drag has direct tap and keyboard alternatives. The window exposes Back, Exit, progress, a skip for optional demos and focus return. Timed markers use the same in-memory assignment ID and show in chronological order.
- Axis is a separate optional walkthrough. It demonstrates copying the subscription link, signing in, pasting the private link under Settings → Axis and viewing example imports. It has no live connection form, network actions or clipboard access.
- Revision 4 mentioned a separate manual link action. The current planner associates work and due timing by assignment ID and offers Show due date. The corresponding demo teaches that interaction. The practice window uses a single selected date and a short set of example time slots.
- Scratch comparison scope is its visible launcher, in-context coaching, progress, dismissibility, and replayable animation. Scratch uses a thumbnail library with a floating green panel and back/forward arrows. DuckPlan uses a two-lesson chooser, its existing materials and a guided practice dialog with labeled actions. The ChatGPT storyboard describes character action and continuity. It supplies no exact production typography, layout, motion timing or phone screenshots.
- ImageGen was used with the approved transparent v11 head as an identity reference. Prompt: an alpha-transparent four-column, two-row sprite sheet in the original white, black and orange style, with matched pose scale, rounded full body, orange webbed feet, no props or text, and eight positions (stand, wave, walk, point, carry, reach, sit, thumbs-up). The production sprite atlas is `landing/assets/duckplan-tutorial-poses.webp`.

## Verification

Chromium 158 on local preview. Guest cases at 320×568, 390×844, 844×390, 835×1112 and 1280×900. Touch drags at 390×844 and mouse drags at 1280×900 demonstrated both scheduling and deadline moves. Narrow, landscape and tablet paths used tap or keyboard. Tests checked invalid title feedback, long-text rendering, reduced motion, relationship alignment, Back, skipping, replay, both lessons, opening, closing, focus return, unchanged guest storage and unchanged calendar view/scroll. The final visual recheck addressed long titles at 320 pixels and detached connector rendering in the v219 TEST baseline.

One signed-in dark 390×844 browser case used actual DuckPlan backend route code on an isolated Node HTTP/SQLite fixture with the application’s D1 migrations. It retained a seeded assignment, generated no tutorial API mutations and had no alarms. This fixture does not emulate Cloudflare WebSockets or physical notifications.

803 local Node checks passed. The exact scoped TEST baseline passed its 9 related unit tests. Browser evidence is kept locally at `/private/tmp/duck-tutorial-verified-*.png` and `/private/tmp/duck-tutorial-v4-*.png`. The current website working tree and the v219-derived TEST checkpoint share identical tutorial JS, CSS and art. Launch, owner-change and cache integrations are applied separately to each baseline.

Physical Safari, real mobile keyboard, installed PWA, native app runtime and production signed-in mode were not run for this change.

Final reference revisit: Scratch Getting Started loaded, opened the thumbnail chooser and advanced to the next in-editor card after the connector revision. The last revision passed line/diamond alignment at all five working-tree viewports and at 390×844 and 1280×900 on the exact TEST source. SVG placement matched the practice timeline and the endpoint landed on the diamond vertex. The signed-in fixture also exited the tutorial automatically when its actual account signed out.

## Mascot correction requested December 5

The user asked to broaden the tutorial duck’s neck and make the body visibly larger than its head. The previous generated sheet referenced the approved profile art but did not preserve the approved full-body proportions. ImageGen redrew all eight cells using the approved full-body front art as the shape reference, the v11 head as the face reference, and the first tutorial sheet for pose ordering. The revised body has a broad neck that flares gradually into a larger rounded belly, a clean resting chest and smaller orange webbed feet. The deployed brand art and shared app mascot are separate source assets.

Asset prompt: redraw the eight tutorial sprites with a compact head, broad continuous neck and a round torso about 150–165% as wide as the head apart from raised wings. Match the approved full-body front outline and v11 face. Keep the same poses, grids and colors, and output transparent artwork without text or props.

Mascot revision verification: Chromium loaded the versioned atlas (HTTP 200) and displayed the wave and carry poses at 320×568, 390×844, 844×390 dark, 835×1112 and 1280×900. The transparent sprite measured 640×320 and contained all eight cells. In the front-standing frame, the torso is about 40% wider than the head. The original full-body reference is `docs/profile-mascots-20261121/approved-poses.png`.
