# Work date/time highlights — acceptance before implementation

User asks for no boxing, with a small highlight like DuckPlan's existing Due date and Due time controls. This explicitly authorizes the local Due controls as the material reference. Keep the shared Date/Time headings and stacked independent controls, existing time behavior and blue Work/red Due identities.

Reference inspected through Playwright MCP at 390×844 before editing: `#task-deadline-options` in the current local editor, source4f894e6/cache168. Due inputs have a soft `#f6dedd` fill, transparent border, 6px corners and no shadow. Work previously had a continuous full-row fill and inset boundary. Reference is DuckPlan's website, not Google mobile app; no Google/native equivalence claim.

Acceptance: remove the full-row fill and boundary, with no child outlines or shadows at rest. Use a small borderless highlight behind each displayed value in the existing Work-blue palette, retaining full44px date/time hit areas. Align highlights/text with shared headings, preserve accessible names and native pickers, stronger hover/press and visible keyboard focus. Compact empty placeholders must remain discoverable. Preserve all other components, Due material/dimensions and timing/storage logic.

Compare complete scoped inventory/order/labels/typography/material/boundary/corners/shadows/spacing/hit/focus/empty/error/picker/motion states after every revision, returning to the same Due component each time. Verify 320×568 and390×844 portrait,844×390 landscape,835×1112 iPad,1280×900 desktop,dark/reduced motion and local/signed-in persistence. Physical/native runtime remains NOT RUN; no publishing/native sync authorized.
