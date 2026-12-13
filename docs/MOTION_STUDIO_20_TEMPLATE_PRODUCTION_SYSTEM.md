# Motion Studio — 20-story template production system

## Purpose

Deliver the 20 story packages in the supplied Motion Studio Template Launch Collection as complete, reusable, editable projects inside the existing Motion Studio. This document governs authoring, review, and acceptance. It does not authorize inventing missing product behaviour, facts, screenshots, people, or assets.

## Source-of-truth hierarchy

1. The supplied story package is authoritative for its narration, hook, visual direction, and stated production constraints.
2. The existing product repositories named in the collection are authoritative for product-specific UI and workflows.
3. A claim not supported by either source must be omitted or explicitly marked as an illustrative simplification. Do not turn a proposed or unavailable capability into a live feature.
4. If a visual cannot be grounded, use a neutral abstract representation and label it illustrative; never fabricate a realistic product screen.

## Global project contract

- Exactly 120,000 ms total duration per template.
- Default canvas: 9:16, 1080 × 1920, 30 fps.
- Use 6–10 purposeful scenes; each scene duration is explicitly authored and the scene durations sum to exactly 120,000 ms.
- Preserve the existing MotionProject schema, scene/layer model, keyframe engine, timeline, asset library, preview, and export pipeline.
- Keep text, shapes, diagrams, media, audio tracks, transitions, camera settings, and keyframes as separate editable project data.
- Do not flatten a project into a single video or image.
- Keep source scripts and scene narration in scene notes so the editorial intent survives project duplication and revision.
- Use only bundled, uploaded, or deliberately authored assets. No remote runtime image/video/voice generation dependency.
- Voiceover is an editable workflow: narration copy and scene timing are supplied; an actual recording is attached only when one has been created and verified. Never represent a placeholder track as recorded audio.
- The collection's $0 marginal generation-cost objective is preserved: no paid per-user generation API or runtime generation dependency.

## Visual specification contract

Every scene must have a written specification before implementation containing:
- scene ID, title, exact start/end time and duration;
- narration segment and the precise source paragraph(s) it represents;
- visual purpose and factual/illustrative status;
- background treatment and design tokens;
- every layer's stable ID, name, kind, x/y position, width/height, anchor, z-order, colour, typography, visibility interval, and editable configuration;
- animation tracks with property, keyframe timestamps, values, and easing;
- transition type and duration;
- mobile-safe-area and text-fit checks;
- asset inventory with source, license/creation method, dimensions, and verification state.

No scene may be considered specified if a layer's placement, dimensions, copy, or behaviour is left to the generator's discretion.

## Design system

A template may have its own art direction, but it must define and consistently apply:
- canvas and safe-area bounds;
- primary, secondary, accent, surface, and text colours;
- display, body, label, and data typography roles;
- spacing scale, alignment grid, corner radii, borders, and shadows;
- motion language, transition vocabulary, and easing conventions.

All coordinates are in project pixels. The authored project dimensions are the source of truth; preview scaling must not change the underlying geometry. Text must remain within the safe area and fit its own box at the authored font, weight, line-height, and letter spacing.

## Pilot: What Happens When You Press Send?

The pilot must follow the supplied narration in order:
1. The sender writes and sends a message.
2. The sending device protects the message for an end-to-end encrypted conversation.
3. The protected data travels through the internet connection.
4. Network infrastructure forwards packets; it does not need to understand the conversation content.
5. The service helps route delivery; the recipient may be offline.
6. Temporary holding is described conditionally and only as permitted by the app's design and retention rules.
7. The recipient reconnects and the message arrives for decryption on their device.
8. Delivery/read indicators are explained with the source's qualification that read indicators depend on app support and settings.

Do not depict a specific messaging service's proprietary server topology, claim that all services store offline messages the same way, or imply that delivery and read indicators are universal.

## Implementation sequence

1. Inspect the current project schema, editor extension points, rendering engine, timeline, asset handling, and export path.
2. Author the pilot scene specification and project using the existing MotionProject model.
3. Validate schema, 120-second timing, scene count, layer bounds, editable text, keyframe determinism, and asset references.
4. Open and preview the pilot in Motion Studio; inspect all scenes and rendered frames, not only the project card or build output.
5. Export the pilot through the existing WebM and MP4 paths and inspect the resulting files.
6. Only after pilot acceptance, apply the proven system to the remaining 19 stories, each with its own storyboard and assets.
7. Register all 20 templates in the existing template picker/library without removing or altering existing starter templates.
8. Run type checks, unit tests, browser tests, export regression, and visual QA. Fix failures; never weaken or skip tests to obtain a green run.

## Acceptance checklist — each template

- [ ] Opens in the existing Motion Studio.
- [ ] Project schema validates.
- [ ] Exactly 120,000 ms, 9:16, 1080 × 1920, 30 fps.
- [ ] 6–10 purposeful scenes with exact narration alignment.
- [ ] Every scene has a complete visual specification.
- [ ] Every layer is independently editable and clearly named.
- [ ] No unsupported factual claims or fabricated product UI.
- [ ] All assets resolve locally or through the existing supported asset workflow.
- [ ] Text fits, aligns, and respects safe areas at native resolution.
- [ ] Keyframes and transitions render deterministically.
- [ ] Preview inspected scene by scene.
- [ ] WebM and MP4 exports actually rendered and inspected.
- [ ] Existing projects, templates, editor behaviour, and export functionality remain intact.

A passing TypeScript check or successful build is necessary but never sufficient evidence of pixel-level visual quality. Report exactly what was rendered and inspected; never claim a visual or export check that was not performed.
