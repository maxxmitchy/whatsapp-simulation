# The Last Broadcast — Production Session Record

**Project:** The Last Broadcast (Enugu, 1960s)  
**Motion Studio repository:** `maxxmitchy/whatsapp-simulation`  
**Application branch:** `main`  
**Hosted scene:** [3D Jutsu project](https://higgsfield.ai/3d-jutsu/a2e1cf05-66d4-4c59-86ac-0b9b4444e8c5)  
**Scene revision at this record:** 10  
**Runtime:** 180 seconds · 24 fps · 4,320 frames · 1920×1080 target  
**Credit policy:** No AI image/video generation credits without explicit approval.

This is a production record, not a claim of final acceptance. The target is a studio-grade production pipeline; counts and successful scripts are not substitutes for inspected frames and validated performance.

## Session baseline and verified changes

### Hosted scene baseline (revision 9)
- 720 objects, 12 named shot cameras, five lighting rigs and nine audio cue markers.
- Six named character hierarchies: Nnamdi, Adaeze, Kene, Nneka, Chika and Mama Ugo.
- 180-second sequence with 12 shot markers.
- Blender 5.2 scene engine: EEVEE; 1920×1080 at 24 fps.
- Prior hosted glTF export took 205.65 seconds for the 720-object scene. Treat this as a measured export bottleneck, not an acceptable render-time target.

### Character rig blocking pass (revision 10)
Six armatures were created and verified:
| Character | Armature | Bones | Mesh parts parented to bones |
|---|---|---:|---:|
| Nnamdi | ARM_NNAMDI | 23 | 62 / 62 |
| Adaeze | ARM_ADAEZE | 23 | 31 / 31 |
| Kene | ARM_KENE | 23 | 47 / 47 |
| Nneka | ARM_NNEKA | 23 | 52 / 52 |
| Chika | ARM_CHIKA | 23 | 47 / 47 |
| Mama Ugo | ARM_MAMA_UGO | 23 | 31 / 31 |

Each rig has named DEF chains for pelvis, spine, neck, head, arms, hands, thighs, shins and feet, plus CTRL_root, CTRL_head, CTRL_jaw, CTRL_eye_L/CTRL_eye_R and hand controls. All 270 character mesh parts in the audit are bone-parented; no unbound character mesh parts were reported.

**Rig maturity is BLOCKING / rigid-part control.** This is a first functional control-rig pass for the existing separately modelled parts. It is not yet a deformation-ready skinned rig: there are no production skin weights, bendy deformation, IK foot/arm solvers, finger articulation, facial shape-key library, eye aim constraints, phoneme visemes or approved performance animation. The jaw/eye controls are named controls but need motion tests and proper facial-control implementation. Do not label these characters final or animation-ready until those gates pass.

## Shot map and individual review gates

Shot markers are the current editorial order. Frame ranges are derived from marker positions and the next marker; the last shot ends at frame 4320.

| # | Shot | Start frame | Review focus |
|---:|---|---:|---|
| 01 | CITY_DAWN | 1 | Enugu geography, dawn exposure, skyline read, opening visual hook |
| 02 | RAILWAY | 433 | locomotive silhouette, wheel motion, track contact, smoke continuity |
| 03 | STREET | 817 | period traffic, bicycle movement, street depth, architecture |
| 04 | HOME_REVEAL | 1201 | cutaway readability, family geography, motivated window/practical light |
| 05 | KENE_FOOTBALL | 1609 | foot contact, ball arc, body mechanics, shot continuity |
| 06 | NNEKA_SKETCH | 1993 | drawing prop, hand pose, eye line, readable insert |
| 07 | RADIO_INSERT | 2377 | radio detail, tuning interaction, focal depth, sound-sync point |
| 08 | NNAMDI_ENTERS | 2809 | entrance blocking, eyelines, family staging and silhouette |
| 09 | NOTEBOOK | 3217 | insert framing, legibility, prop contact and narrative clarity |
| 10 | STREET_FRIENDS | 3601 | group staging, scale, background action and continuity |
| 11 | COURTYARD_RETURN | 4009 | geography, character continuity, emotional transition |
| 12 | FINAL_HOME_HOLD | 4225 | composition, performance hold, final sound/visual punctuation |

Every shot must receive its own low-cost review render before sequence approval. Review at minimum: first frame, a representative middle frame, last frame, and any key action/contact frame. Record visual defects and fixes against shot ID; do not infer visual acceptance from render completion.

## Render reliability plan

1. Keep the authored 180-second master timeline and render each shot as a bounded frame range.
2. Add a deterministic shot manifest containing shot ID, camera, start/end frame, resolution, frame rate, engine, samples/quality preset, output path, render status, artifact checksum and QA status.
3. Render review proxies at 960×540 or lower with EEVEE and bounded samples; only promote approved shots to 1920×1080 final settings.
4. Avoid re-exporting the entire 720-object scene for every shot. Use shot visibility/collection isolation or a validated shot-specific scene copy while preserving the master.
5. Keep a single render job active per scene/project until the worker confirms settlement. Persist progress and errors; retry only after inspecting the failure.
6. Validate output with FFprobe: frame count, duration, constant frame cadence, codec, audio stream presence when expected, and decodeability.
7. Run visual checks on actual rendered images/video, not only scene metadata. Keep Workbench renders classified as form diagnostics, not lighting acceptance.
8. Promote only after per-shot visual QA, continuity checks, audio sync, and full-sequence playback.

## Acceptance gates

- [ ] Six characters have approved design sheets and wardrobe/identity references.
- [ ] All six rigs pass pose-range tests without visible part separation, intersections or transform drift.
- [ ] Deformation/IK/facial controls are upgraded beyond rigid-part blocking.
- [ ] Character performance, eye lines, hand-object contacts and mouth performance are reviewed at shot scale.
- [ ] All 12 shots have reviewed proxy renders and defect/fix records.
- [ ] Render workflow can resume after interruption and does not require a full-scene export per shot.
- [ ] All 12 final shot renders pass image, cadence, frame-count and decode checks.
- [ ] Soundscape is synchronized and licensed for the intended distribution; dialogue has native-language review and recorded performances.
- [ ] Full 180-second assembly passes playback and editorial acceptance.
- [ ] Motion Studio UI exposes the real shot-level job, progress, review and acceptance state; no false green status.
- [ ] Final export is inspected end-to-end before release.

## Current status

**Completed / verified**
- Six character armatures created in hosted scene revision 10.
- 270 character mesh parts parented to their named rig bones.
- 23 bones per character, including DEF chains and named controls.
- Existing 12-shot structure, 180-second timeline and 24 fps target confirmed.
- Application repository and target branch confirmed: `maxxmitchy/whatsapp-simulation` / `main`.

**In progress**
- Verify rig transforms and pose controls visually.
- Establish repeatable shot-level proxy rendering and retrieve inspectable artifacts.
- Integrate the project-specific shot manifest and review state into Motion Studio's existing production workflow.

**Pending / not accepted**
- Skin-weighted deformation, IK, facial shape keys/visemes, fingers and production character animation.
- Individual visual review of all 12 shots and correction passes.
- Render performance and resumability acceptance.
- Final dialogue, native-language review, sound sync and distribution-rights confirmation.
- Full 180-second final render and acceptance.

## Guardrails
- Do not spend AI generation credits without explicit user approval.
- Do not overwrite the master scene to create shot proxies; preserve a recoverable master.
- Do not call a shot accepted unless its actual render has been inspected.
- Do not claim a final render, completed animation, production-ready character or 1000-person-studio quality without evidence.
- Keep all durable application workflow, tests and project records in this repository on `main`, following the existing Motion Studio architecture rather than creating a parallel app.
