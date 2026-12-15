# Motion Studio — Biafran War Video Production Audit

**Review date:** 2026-12-15  
**Source:** User-supplied WebM export, `THE-BIAFRAN-WAR-THE-STORY-OF-A-NATION-DIVIDED (1).webm`  
**Review scope:** Full 120-second video; representative frames sampled throughout; on-screen caption OCR; container metadata.  
**Purpose:** Turn a real generated video into a production-quality benchmark for the existing 13-phase Motion Studio roadmap.

> This is an audit of the supplied export, not a judgment of the historical subject or a full fact-check of every historical claim. Observations below distinguish visible defects from hypotheses requiring source/project inspection.

---

## 1. Export facts

- Container: WebM.
- Video codec: VP9.
- Resolution: 1280 × 720 (16:9).
- Frame rate: 24 fps.
- Duration: 120 seconds.
- Video bitrate: approximately 9.0 Mb/s.
- **The file contains one video stream and no audio stream.**

The missing audio stream is a critical release issue **if this is intended to be a complete narrated video**. It may be intentional if this is a silent visual-only export. Verify the source project's audio tracks and export pipeline before changing audio behavior.

## 2. Executive diagnosis

The video is coherent and recognizably designed. It demonstrates working scene sequencing, typography, cards, maps, timelines, data-style graphics, layered overlays and transitions. The primary weakness is not a lack of polish in every individual frame; it is the limited range of visual storytelling devices used across the full runtime.

The dominant visual grammar is a hybrid of:
- archival scrapbook / pinned-document cards;
- newspaper-style red “SPECIAL EDITION” cards;
- dark navy timelines and dashboard panels;
- simplified flat maps with small labels;
- generic black human silhouettes;
- lower caption strips and chapter headings.

These devices are relevant to a historical documentary, but the video repeatedly returns to them even when the narrative beat changes from political chronology to mass displacement, diplomacy, military conflict, famine, and human consequences. Motion Studio needs to choose a visual form based on the meaning and emotional purpose of each beat, not merely the broad documentary genre.

## 3. Findings by severity

### P0 — Export integrity: no audio stream

**Evidence:** ffprobe reports exactly one stream: VP9 video. There is no audio stream in the supplied WebM.

**Impact:** If the intended deliverable includes narration, music or sound design, the export is incomplete even though the visual file plays.

**Work:**
1. Inspect the source project and determine whether narration/audio tracks exist.
2. Trace audio from project timeline through browser preview, server renderer and final muxing.
3. Add an export-integrity assertion that checks expected audio tracks/codecs when the project contains audio.
4. Preserve legitimate silent-video export as an explicit supported mode.
5. Add a regression fixture for a narrated project and a separate silent project.

**Do not** blindly add an audio stream or rewrite narration. Establish whether audio was expected first.

### P1 — Narrow and repetitive visual grammar

**Evidence:** Across the 120 seconds, the same archival paper cards, pinned documents, red headline labels, navy dashboard panels, map labels and generic silhouettes recur in multiple narrative sections.

**Impact:** The film reads as one template repeatedly rearranged, rather than a sequence of distinct visual experiences. A new asset count alone will not solve this.

**Work:**
- Add scene-level visual intent and beat classification: establish context, introduce a person, explain a decision, show movement, compare forces, reveal consequences, pause for reflection, and conclude.
- Select visual grammar by beat and subject, not genre alone.
- Track recent composition, asset-family, camera, palette and overlay usage within each video.
- Introduce controlled alternatives while retaining continuity where the story needs it.
- Use archival cards selectively for evidence/documents, not as the universal representation of events.

### P1 — Human subjects lack expressive and contextual representation

**Evidence:** The diplomacy sequence uses a generic black silhouette for a named historical/political context. The human-cost section relies heavily on abstract labels and generic symbols rather than varied, contextually grounded people and environments.

**Impact:** The visual treatment underrepresents agency, human stakes and emotional distinctions. In a story about mass displacement and famine, abstraction alone can make suffering feel like a dashboard metric.

**Work:**
- Expand people/character families, group compositions, poses, clothing, props and contextual environments.
- Support respectful editorial illustration and historically grounded character treatments.
- Allow a scene to use a document, map, environment, object, group or person depending on the beat.
- Avoid fabricating likenesses of real historical people. Use clearly illustrative or symbolic treatments unless approved reference assets exist.
- Add a human-story golden test with continuity and mobile-readability checks.

### P1 — Unsupported or unexplained numeric visualization

**Evidence:** The “BIAFRA DECLARED” scene shows a percentage gauge that visibly changes through multiple values (including 31%, 42.9%, 52.5%, 66.5%, 83.5% and 94%) without an on-screen explanation of what is being measured. A nearby graph uses “Surface”, “Mid-Zone”, “Deep Zone” and “Peak” labels that do not have a clear relationship to the historical event in the frames reviewed.

**Impact:** Decorative metrics can be mistaken for factual data. This is a trust and editorial-integrity defect, not merely a design issue.

**Work:**
- Require every quantitative visual to carry a semantic metric name, unit, source/derivation and meaningful scale.
- Reject or replace arbitrary progress gauges when no real measurable quantity exists.
- Add schema support for evidence-backed data graphics and a safe non-quantitative alternative.
- Add QA that flags unexplained numeric labels and gauges.

**Important:** This audit does not assert that the values are historically false; it establishes that their meaning is not communicated in the supplied video.

### P1 — Overlay and information-hierarchy collisions

**Evidence:** Dark timeline/status panels and data cards sometimes span the artwork and obscure archival cards or map content. Several frames display multiple competing levels of information at once: chapter heading, timeline, status panel, callout, map labels and subtitle/caption.

**Impact:** The viewer's attention is split. Secondary interface-like elements can become more prominent than the actual scene.

**Work:**
- Establish safe zones for titles, captions, subtitles and scene-critical subjects.
- Define overlay priority and mutual-exclusion rules.
- Limit simultaneous high-attention panels.
- Support responsive type sizing and label collision avoidance.
- Add contrast, occlusion and minimum-readable-size checks at 720p and mobile playback size.
- Prefer one primary visual statement per shot, with supporting detail revealed progressively.

### P1 — Map legibility and geographic storytelling

**Evidence:** The “FLIGHT TO THE EAST” sequence uses a stylized map with multiple labels clustered around the same region. At 1280×720, the labels are small and the map's geographic context is limited. Routes and place labels compete with the caption.

**Impact:** The map signals movement but makes it difficult to understand the spatial relationship and scale of displacement.

**Work:**
- Add map shot types: locator map, regional map, route map, movement-density map and destination/arrival map.
- Use progressive disclosure: establish geography, reveal origin, animate route, then show destinations/scale.
- Apply label collision avoidance, leader lines, hierarchy and minimum text sizes.
- Use grounded data for routes and quantities; do not invent movement or counts.
- Add a dedicated map readability golden test.

### P2 — Repeated composition and insufficient shot grammar

**Evidence:** Several sections use centered document/card groupings or a centered dashboard with a large open white background. Even when the subject changes, the framing and information arrangement often remain similar.

**Impact:** The film has limited visual rhythm and a predictable cadence.

**Work:**
- Add shot grammar: extreme wide, wide, medium, close-up, detail insert, over-the-shoulder, top-down evidence layout, tracking map, environmental establishing shot, and full-bleed hero composition.
- Add composition templates with subject placement, negative space, depth layers and camera intent.
- Make shot selection sensitive to narrative beat and asset type.
- Add pacing variation; not every section should use the same reveal/overlay rhythm.

### P2 — Environments feel like canvases rather than places

**Evidence:** Much of the film uses clean white or beige backgrounds with floating cards and panels. These are useful editorial surfaces, but the human and historical scenes rarely feel spatially inhabited.

**Impact:** The world can feel like a presentation deck rather than a lived historical setting.

**Work:**
- Expand contextual interiors/exteriors and set dressing.
- Use foreground, midground and background layers with controlled parallax.
- Provide period/context-specific environments when supported by evidence.
- Keep editorial/document scenes as a deliberate style, not the default background for every beat.

### P2 — Caption and embedded text legibility

**Evidence:** Some small labels embedded in cards and dashboards are difficult to read at 720p. Captions are often placed in a narrow bottom strip; some frames combine captions with additional small labels and panels.

**Impact:** Important information is lost on mobile or normal playback size.

**Work:**
- Establish typography tokens by role (chapter, headline, caption, label, annotation, metric).
- Set minimum font sizes based on output resolution and expected viewing distance.
- Prefer fewer, larger labels.
- Add text-overflow, clipping, contrast and safe-area QA at actual export resolution.
- Ensure captions never collide with scene UI or get clipped by output boundaries.

### P2 — Historical narrative coverage needs editorial review

**Evidence:** The visible sequence covers independence, political instability/coups, violence and displacement, Aburi/diplomacy, declaration, war, blockade/famine/human cost and the January 1970 ending. The closing frames are brief and return to the opening archival-card grammar.

**Potential gap:** The final section states that the war ended in January 1970 and that Nigeria remained changed, but the supplied visual ending does not strongly dramatize the end of the war, the transition to post-war life, or the human/political aftermath.

**Work:**
- Have a subject-matter/editorial review verify historical chronology, terminology, names, places, quantities and causal framing.
- Consider whether the runtime and story brief require a clearer ending/aftermath beat.
- Do not insert historical details or alter the existing script without editorial authorization.
- Treat this as a content-review recommendation, not a confirmed historical error.

## 4. Positive capabilities demonstrated

The export proves that Motion Studio can already:
- produce a consistent 16:9, 24 fps, two-minute visual sequence;
- maintain recurring chapter headings and caption treatment;
- combine document cards, maps, timelines, gauges and information panels;
- animate values and reveal information progressively;
- create recognizable chapter-level visual identity;
- move between several visual sub-systems without a complete visual break.

These capabilities should be strengthened and orchestrated, not discarded.

## 5. Scene-level review map

Approximate timecodes below refer to the supplied 120-second export. They are navigation anchors for a deeper source-project review, not frame-accurate edit instructions.

| Approx. time | Visible section | Main observation |
|---|---|---|
| 00:00–00:12 | A Nation Divided | Strong archival opening identity; establish a more compelling hook and avoid staying on cards too long. |
| 00:12–00:25 | Fragile Independence | Timeline/status overlays begin to compete with the document composition. |
| 00:25–00:35 | The Coups of 1966 | Red “SPECIAL EDITION” cards are effective but repetitive; dates and event distinction need clear hierarchy. |
| 00:35–00:45 | Flight to the East | Map route and labels need more context, legibility and visual scale. |
| 00:45–00:55 | Diplomacy Breaks Down | Generic silhouette is insufficient for a named human/political story; document cards still dominate. |
| 00:55–01:05 | Biafra Declared | Unexplained percentage gauge and graph labels create a factual-integrity risk. |
| 01:05–01:15 | July 1967: War Begins | Two opposing document cards communicate the conflict but remain in the same scrapbook grammar. |
| 01:15–01:25 | A Shrinking Enclave | Dashboard/section graphic and gauge need semantic explanation and a more grounded geographic depiction. |
| 01:25–01:45 | The Human Cost | Timeline and status panels compete with the background imagery; human consequences need more empathetic visual treatment. |
| 01:45–02:00 | A Nation Forever Changed | Closing repeats the opening paper-card motif; opportunity for a stronger visual resolution and aftermath. |

## 6. Changes to the 13-phase roadmap

This audit does not replace the roadmap. It adds a real generated-video benchmark to it.

- **Phase 1 — Canonical registry, taxonomy and diagnostics:** ensure the taxonomy can describe people, groups, environments, maps, data graphics, editorial documents, overlays, shot types and composition roles. Registry entries must describe real renderable capability, not just category names.
- **Phase 2 — Renderer capability contract and parity:** verify captions, overlays, text, maps, camera movement, animation and audio behavior across preview/server/export. Add export stream-integrity checks for expected audio.
- **Phase 3 — Balanced 2D visual library:** expand beyond archival cards and generic silhouettes; prioritize contextual people, groups, objects, environments, map symbols, historical props and editorial alternatives.
- **Phase 4 — Character system and continuity:** add expressive, respectful human representation and recurring character identity.
- **Phase 5 — Native 3D:** add environments and objects that can support historical, human, military/logistics and humanitarian stories where appropriate; do not force 3D where illustration is clearer.
- **Phase 6 — Curated/imported/generated assets:** provide a safe route to high-quality historically grounded visual references and imagery, with provenance/licensing and clear illustrative treatment.
- **Phase 7 — Environments and set dressing:** replace empty canvas-only scenes with contextually meaningful places where the story needs them.
- **Phase 8 — Animation, effects, camera and composition:** add shot grammar, progressive disclosure, map choreography, transitions, camera language and overlay priority.
- **Phase 9 — Gemini visual director:** direct each scene from narrative beat and semantic intent; require grounded data for quantitative graphics; preserve script and narration.
- **Phase 10 — Diversity engine:** measure repeated asset families, compositions, palettes, camera moves and overlays within a video and across unrelated videos.
- **Phase 11 — Visual QA and golden videos:** adopt this Biafran War video as a historical-documentary golden fixture, with severity-based review and mobile/720p readability checks.
- **Phase 12 — Release hardening:** verify audio/video muxing, export integrity, browser/server parity, performance, diagnostics and deployment.

## 7. Proposed measurable acceptance checks

1. **Audio integrity:** if the project contains narration/music, the export contains expected audio; silent projects remain valid.
2. **No unsupported metrics:** every visible quantitative graphic has a named metric, units/context and grounded data source, or is rejected.
3. **Overlay collision:** no critical subject, caption or title is obscured by a nonessential overlay.
4. **Mobile legibility:** critical labels/captions remain readable at a small playback size.
5. **Map clarity:** key routes and place names remain distinguishable at 720p and mobile size.
6. **Visual diversity:** chapter changes can change shot type, composition and asset family when the narrative beat warrants it; variation remains deterministic and relevant.
7. **Human representation:** character-led and human-impact scenes can show contextual, expressive people/groups without relying exclusively on generic silhouettes.
8. **Golden export:** the same project and seed render consistently; browser preview and final export meet documented tolerances.
9. **Creative integrity:** no automatic QA fix rewrites narration, script or story content.

## 8. Immediate engineering sequence

1. Keep the supplied WebM as an immutable review artifact; do not overwrite it.
2. Locate the exact saved Motion Studio project and its scene plan/assets/audio configuration, if available.
3. Reproduce the export from that project and compare preview, server-rendered frames and final muxed output.
4. Trace the unexplained gauge/graph back to the generated scene plan or compiler. Determine whether it is model-generated, keyword-inferred, template-authored or renderer-defaulted.
5. Trace the timeline/status overlays and identify their layout/occlusion rules.
6. Build the first set of visual QA checks around audio integrity, unsupported metrics, text legibility and overlay collisions.
7. Use the video as a golden historical-documentary fixture while preserving the original story and narration.

## 9. Limitations of this review

- The supplied file has no audio stream, so narration delivery, music, sound effects, audio mixing and subtitle/audio synchronization could not be evaluated from this export.
- The source project, generated scene JSON, AI prompt/response, asset manifest and render logs were not supplied; visual symptoms cannot yet be attributed to a particular compiler, model, renderer or asset.
- This is not a complete historical fact-check. Claims, names, quantities and causal statements require separate editorial verification.
- Timecodes are approximate navigation anchors based on regular sampling and visual inspection.

---

**Review conclusion:** Motion Studio has a functioning visual production pipeline, but the next quality leap will come from scene intelligence, semantic visual direction, composition/overlay discipline, expressive human and environmental representation, trustworthy data graphics, and complete export integrity—not asset quantity alone.


### Additional renderer-path note (repository inspection, 2026-12-15)

The current server-side render path imports `buildMotionFfmpegAudioArgs` from `server/motionAudioGraph.ts`. That graph deliberately creates a silent stereo clock with `anullsrc` when a project has no audio sources, so the server FFmpeg path is designed to map an audio stream even for a silent project. The supplied WebM nevertheless has no audio stream. This does **not** prove a universal server-render defect: the file may have been produced by a browser/client export path, or post-processed. The exact export route and source project's audio configuration must be identified before assigning root cause.

The server renderer and Chromium renderer both call the shared audio graph. This gives Phase 2 a concrete parity task: verify the actual export route used for this file, then assert expected audio-stream behavior for browser and server exports. A silent project should have either a documented video-only output contract or a deliberate silent audio track, consistently across routes.


### Uploaded-export evidence addendum (2026-12-15)

The owner supplied the exact review artifact in this conversation:
`THE-BIAFRAN-WAR-THE-STORY-OF-A-NATION-DIVIDED (1)(1).webm`.

The artifact was independently probed and visually sampled:
- SHA-256: `aec6c10e42c4955b0aa2f0397995b51906e245bfeab5bacea75155f89aef5ef3`.
- Duration: 120.000 seconds.
- Video: VP9, 1280×720, 24 fps.
- Container reports exactly one stream: stream 0 is video; no audio stream exists.
- Visual review sampled frames at five-second intervals across the full two-minute runtime. This supports the scene-level navigation ranges above; they remain approximate, not edit-accurate.

This confirms the missing-audio symptom for this specific exported artifact. It still does not establish whether narration/music was expected in the source project, because the upload contains only the flattened video export and no editable Motion Studio project, scene JSON, audio-track manifest or export logs.

#### Additional code-path finding: browser WebM embedded-video audio parity

A follow-up source inspection found a concrete browser/server parity gap:
- Browser WebM export currently builds its offline mix from `project.audioTracks` only (`src/lib/motion/motionVideoExporter.ts`, `computeOfflineAudioMixPlan` / `renderOfflineMixedAudioBuffer`).
- The server audio resolver separately detects audio streams embedded in visible, unmuted video layers and adds them to `videoAudioInputs` (`server/motionAudioGraph.ts`).
- Therefore, if a project relies on audio embedded inside a video layer rather than a separate project audio track, the server FFmpeg path can include it while browser WebM currently does not. This is a confirmed implementation gap; it is a possible explanation for a silent browser export only if the source project actually contained an unmuted video layer with embedded audio.
- Do not attribute this Biafran export to that gap without the source project and its export-route evidence. The visible sampled sequence is largely composed of generated editorial graphics, but that alone does not establish the underlying layer types or audio configuration.

**Acceptance addition:** browser WebM and server MP4 must have a documented, tested contract for embedded audio in video layers. Either browser WebM must demux/mix supported embedded audio with the same trim, start, duration, playback-rate, loop, mute and volume semantics as server export, or it must detect the unsupported case and stop with an actionable error rather than silently omit expected sound. Include fixtures for (1) separate narration/music tracks, (2) unmuted video with embedded audio, (3) muted video with embedded audio, and (4) video with no audio stream. Keep silent-only projects valid. Validate final container streams with ffprobe in integration tests.

The uploaded WebM remains an immutable visual/audio-integrity review artifact; do not overwrite or regenerate it during these fixes.
