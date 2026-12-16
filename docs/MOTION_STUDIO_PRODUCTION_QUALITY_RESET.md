# Motion Studio Production Quality Reset — Phase 0 Audit

**Status:** Phase 0 investigation complete; Phase 1 implementation pending.  
**Repository:** `maxxmitchy/whatsapp-simulation`  
**Branch:** `main`  
**Scope:** Silent video production quality. Audio implementation is explicitly out of scope.

## 1. Evidence from the supplied kidney explainer

Inspected `The-Silent-Bio-Filter-How-Kidneys-Cleanse-Blood.webm` directly with FFprobe and decoded-frame analysis.

- Container: WebM
- Video codec: VP9
- Resolution: 1080 × 1920
- Packet count: 1,428
- Packet timestamp span: 111.54 seconds
- Median packet interval: approximately 33 ms
- 80 of 1,427 packet intervals exceed 100 ms
- 95th percentile packet interval: approximately 365 ms
- Largest packet interval: approximately 1.069 seconds
- Exact adjacent duplicate-frame runs: none in the decoded 96 × 170 grayscale comparison

Packet cadence by timeline:
| Timeline | Packet count | Median interval | Intervals >100 ms | Largest interval |
|---|---:|---:|---:|---:|
| 0–30 s | 892 | 33 ms | 2 | 365 ms |
| 30–60 s | 165 | 34 ms | 26 | 1.036 s |
| 60–90 s | 30 | 1,000 ms | 30 | 1.069 s |
| 90–120 s | 340 | 9 ms | 22 | 1.007 s |

**Finding:** This is not simply a static image being repeated. The file contains no adjacent exact duplicate frames in the tested decoded representation, but its packet timestamps are severely irregular. There is a clear low-cadence interval around 60–90 seconds, followed by a burst of unusually closely spaced packets. This supports a frame-capture/timestamp cadence defect.

## 2. Export-path trace

### Client-side WebM
File: `src/lib/motion/motionVideoExporter.ts`

Current behavior:
1. Creates `canvas.captureStream(fps)` (automatic capture mode).
2. Starts `MediaRecorder`.
3. Renders project frames sequentially.
4. Calls `requestFrame()` after each render, despite automatic capture being enabled.
5. Uses `setTimeout` pacing based on elapsed wall time.
6. Does not await or verify that the requested frame was captured before advancing.

This is the strongest suspect for the supplied VP9 WebM. The mixed automatic/manual capture behavior and unverified capture completion can produce irregular packet cadence under render load. The exact causal contribution must be confirmed with a deterministic reproduction before patching.

### Server-side Chromium export
Files:
- `server/motionChromiumRenderer.ts`
- `src/components/motion/MotionHeadlessRenderer.tsx`

The server renderer requests each frame using an explicit project timestamp `frameIndex / fps`, awaits the render hook, and streams the returned image into FFmpeg with an explicit input `-framerate fps`. This path is structurally deterministic and should be tested independently; it is not the first suspect for this VP9 WebM.

### Pure SVG server fallback
File: `server/motionServerRenderer.ts`

The fallback also generates frames at explicit `frameIndex / fps` timestamps and encodes raw frames with a fixed input rate. It is a separate path and should retain regression coverage.

## 3. Existing composition QA limitations

File: `src/lib/motion/motionVisualQa.ts`

The current analyzer already checks focal layer intersections, but it is insufficient as a production gate:

- Collision sampling occurs at only 25%, 55% and 82% of each scene.
- It uses axis-aligned boxes and does not account for rotation.
- It excludes entire layer kinds including `shape`, `path`, `svg`, maps and 3D objects. Some of these may be intentional backdrops, but excluding the entire kind also hides genuine collisions.
- A large layer is skipped only when both width and height exceed broad thresholds; this is not a semantic background classification.
- Focal collisions are warnings, not blocking errors.
- It does not perform automatic correction.
- It evaluates authored/evaluated geometry, not actual rasterized pixel intersections.

The current analyzer must be strengthened without flagging intentional containment, backgrounds, masks, or designed overlaps as errors. First iteration should report reliable geometry warnings and blocking text/safe-area violations; automatic layout mutation is deferred until the collision model is proven.

## 4. Phase 1 — frame integrity implementation plan

1. Add a pure, testable frame schedule utility: exact frame count, frame index, timestamp, duration and final-frame policy.
2. Add a controlled capture strategy for client WebM. Do not mix automatic `captureStream(fps)` capture with manual `requestFrame()` capture.
3. Verify capture behavior with an instrumented test/reproduction under both fast and deliberately slow render conditions.
4. If the browser capture API cannot guarantee project-time timestamps, route the optional local export through a timestamp-controlled encoder or the existing deterministic server export path rather than pretending timer pacing is deterministic.
5. Add output validation: expected frame count, monotonic timestamps, maximum permitted packet gap, output duration tolerance and decodeability.
6. Keep the Chromium and SVG server paths covered with frame-count/duration regression tests.
7. Run typecheck, focused tests, full CI and inspect a newly exported file with FFprobe and decoded-frame sampling.

**Do not ship a change that merely hides timestamp gaps by duplicating frames or changing nominal FPS.**

## 5. Phase 2 — composition QA investigation

1. Build collision geometry from evaluated width, height, scale, anchor and rotation at the sampled timestamp.
2. Sample at scene boundaries and adaptive intervals, not only three fixed percentages.
3. Replace broad layer-kind exclusions with explicit intentional-overlap/background semantics or narrowly scoped pair exemptions.
4. Detect text-to-text, text-to-focal-object and focal-object-to-focal-object collisions separately.
5. Add tests for rotated boxes, nested/contained layers, backgrounds, intentional overlays, keyframed movement and transient collisions between current sample points.
6. Keep detection report-only until false-positive rates are understood; then make clearly unintended collisions blocking.
7. Only after reliable detection, introduce safe layout correction using explicit layout relationships. Never arbitrarily move authored art.

## 6. Guardrails

- Preserve the MotionProject schema and backward compatibility unless a schema change is justified by tests.
- Preserve editable layers, timeline, preview, existing templates and export paths.
- No audio work in this reset.
- No broad rewrite of the rendering engine.
- Do not use nominal FPS as proof of actual frame integrity.
- Do not treat build/typecheck success as visual acceptance.
- Validate actual exported files and inspect rendered frames.
- Commit directly to `main`, with focused commits and CI after meaningful changes.

## Phase 1 — Offline WebM encoder decision (2026-12-14)

### Finding
The current offline recorder uses `canvas.captureStream(fps)` plus `MediaRecorder`, while also requesting frames manually and advancing based on wall-clock timers. MediaRecorder timestamps reflect actual browser capture timing; the renderer cannot assign the intended project timestamp to each frame. This explains why slow frame rendering can produce irregular packet cadence even when the visual renderer evaluates the project at deterministic timestamps.

### Selected implementation direction
Evaluate and integrate **Mediabunny** as the timestamp-aware browser muxing/encoding layer for the offline WebM path. Its documented API accepts timestamped canvas frames, supports WebM output, exposes streaming output targets and backpressure, and uses WebCodecs for browser-native encoding. This is a much safer foundation than writing a custom EBML muxer or trying to repair MediaRecorder timestamps after capture.

- Documentation: https://mediabunny.dev/guide/writing-media-files
- Supported formats/codecs: https://mediabunny.dev/guide/supported-formats-and-codecs
- Project/license: https://github.com/Vanilagy/mediabunny (MPL-2.0; review license obligations before release).
- WebCodecs encoder support is browser/device dependent; the implementation must probe the exact target codec/configuration before export and present a clear fallback when unavailable.
- Use explicit project timestamps derived from `frameIndex / fps`, not wall-clock capture times.
- Prefer streaming/chunked output for long videos; do not retain all raw frames or rely on a single large in-memory output buffer.
- Respect encoder backpressure and await completion for each frame submission.
- Preserve the existing offline workflow for unsaved local assets. Do not force upload/sign-in merely to export.
- Keep server Chromium/FFmpeg MP4 as the deterministic production baseline.
- Keep MediaRecorder only as a clearly identified compatibility fallback if needed; never claim it is constant-frame-rate or deterministic.

### Phase 1 implementation acceptance criteria
1. Timestamp schedule contains exactly the intended frame count and strictly increasing timestamps.
2. Encoder/muxer receives explicit timestamps and frame durations derived from project FPS.
3. Encoder queue is bounded; backpressure is awaited; abort/cancel closes all resources.
4. Long exports stream output rather than retaining an unbounded raw-frame queue.
5. Browser codec support is checked before rendering begins; unsupported devices receive a clear option rather than a corrupted export.
6. Real output is probed with ffprobe for codec, dimensions, frame count, duration, average/nominal frame rate and packet timestamp deltas.
7. Validate at least 30fps portrait and landscape projects, short and long exports, cancellation, browser support fallback, and local-only uploaded assets.
8. Compare output playback and timeline fidelity against the server MP4 baseline.

### Remaining CI blocker diagnosis
The short-caption failure was a real compiler defect: the caption splitter selected narration whenever a caption was shorter than 36 characters. Fixed on main in commit `4034634952029204831fcd866ccd431ac4b8e71c` by prioritizing any non-empty caption.

The remaining normalizer test provides four scenes while `MotionAiStoryboardSchema` requires at least five. Do not weaken the production 5-scene minimum merely to silence the test. Resolve by confirming whether the fixture should contain a fifth scene or whether the normalizer is expected to construct a valid fifth scene; preserve the explicit scene-count contract.

### Verified Mediabunny API details (follow-up)

The current official documentation confirms the implementation contract:
- `Output` + `WebMOutputFormat` creates the container.
- `CanvasSource` accepts timestamp and duration in seconds through `add(timestamp, duration)`; capture is performed when `add` is called.
- `Output.addVideoTrack(source, { frameRate: fps })` declares the intended frame cadence.
- Every `CanvasSource.add` returns a promise; awaiting it propagates encoder/output backpressure and prevents an unbounded queue.
- `Output.finalize()` must complete before the final target is read.
- `Output.cancel()` releases encoder/writer resources on cancellation.
- `BufferTarget` holds the complete encoded file in memory. A future streaming target can reduce memory, but direct browser file streaming requires a compatible writable destination; do not assume File System Access API support on every browser.

Implementation must use sequential awaited `add` calls with timestamps `frameIndex / fps` and duration `1 / fps`. The rendered canvas must be fully updated before calling `add`; no real-time timer or MediaRecorder clock is involved. Capability checks must test the actual codec configuration before rendering. Use WebM + VP9 only when supported, then VP8 as a supported fallback; never fall back silently to MediaRecorder and describe it as deterministic.

Official API references:
- https://mediabunny.dev/guide/writing-media-files
- https://mediabunny.dev/guide/media-sources
- https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Using_the_WebCodecs_API

The current CI run after correcting the five-scene fixture is run `49179917684`; it was still in progress at the time of this note.

## Phase 1 — implementation status (2026-12-14)

- Replaced the client offline WebM MediaRecorder/wall-clock capture path with timestamped Mediabunny/WebCodecs frames. Each frame is evaluated at project time and submitted sequentially with an explicit timestamp and duration; encoder backpressure is awaited.
- Added codec capability checks, cancellation cleanup, lazy loading, and visible export progress.
- CI run #1792 passed project schema and server-render tests, TypeScript, production build, bundle budget, and credential checks. Production container and browser E2E stages were still running at the last check.
- Not yet accepted as fully validated: a newly exported real WebM has not yet been inspected with ffprobe and decoded-frame cadence analysis. The encoder change is implemented, but the real-file acceptance criteria remain open.

## Phase 2 — first collision-QA hardening pass

- Collision sampling now includes scene boundaries and 10% intervals instead of only three checkpoints.
- Collision bounds account for layer rotation using conservative rotated axis-aligned bounds.
- Shape, path, SVG, map, and 3D layers are no longer globally excluded from collision checks. Explicit backdrops and full-frame shape/SVG backgrounds are excluded instead.
- Fully contained pairs are treated as intentional containment to reduce false positives.
- Collisions remain warnings pending measured false-positive validation; no automatic layer movement is performed.
- This is a geometry-based approximation, not pixel-perfect raster collision detection. Rotated bounds are conservative and may over-report; a later pass should add narrow pair-level intentional-overlap semantics and rendered-pixel corroboration.

## Narrative and readability corrections

- The normalized storyboard now reserves the final generated scene for the cinematic-finale archetype, and the director instruction explicitly requires a resolved ending with a completed state and final takeaway.
- Small-range telemetry counters now show one decimal place when the target range is under ten units, preventing values such as 0→1% from appearing frozen at 0 until the final frame.
- Supporting comparison-card text, metadata labels, and metric subtitles have larger mobile-facing type sizes.
- These are compiler/generator corrections; generated projects still need visual inspection at 9:16 and 16:9 before acceptance.

## Remaining acceptance work

1. Complete CI run #1800 and fix any regression before further implementation.
2. Export a fresh 9:16 and 16:9 project locally and inspect packet timestamps, frame cadence, duration, and decoded frames.
3. Add/verify automated tests for timestamp schedule, counter progression, final-scene resolution, rotated collision sampling, containment, and transient collisions.
4. Review the new typography on actual rendered frames at phone size.
5. Audio remains outside this reset scope; no audio stream is expected until a separate audio implementation is explicitly approved.

## Phase 2 implementation update — 2026-12-14

Verified implementation changes on `main`:
- Collision rectangles now use evaluated position, width, height, scale and rotation, with the transformed centre offset derived from `anchorX`/`anchorY` to match the native canvas transform order.
- Negative scale is accounted for when transforming the anchor offset.
- Full-frame backdrop detection uses evaluated dimensions and scale.
- Collision checks sample every 100ms and include authored position, size, scale, rotation, opacity and visibility keyframes. This is denser than the prior 10% sampling and catches short transient intersections between coarse checkpoints.
- Invalid rectangular collision proxies are excluded for path layers, which render their points in absolute composition coordinates.
- Collision reports now distinguish `TEXT_COLLISION`, `TEXT_FOCAL_COLLISION` and `FOCAL_COLLISION`.
- Safe-area checks use evaluated, anchor-aware, rotation-aware text bounds at authored geometry/visibility keyframes.
- Widescreen utilization uses evaluated, visible focal-layer bounds at the scene midpoint rather than assuming centred anchors.

Regression coverage added in `src/lib/motion/motionVisualQa.test.ts` for anchor-adjusted bounds, genuine overlap, path exclusion, transient keyframed overlap, top-anchored text safe area, and text/text plus text/focal classification. The test file is included in the package test script.

Still intentionally report-only:
- Collision warnings are not yet blockers.
- Containment is treated as intentional by geometry heuristic; explicit per-pair layout semantics and false-positive review remain outstanding.
- Rotated AABBs are conservative and can over-report compared with polygon/SAT or raster evidence.
- Automated correction is not enabled; authored layers must not be moved arbitrarily.
- Actual rendered-frame/raster corroboration across varied generated projects remains required before promoting warnings to blocking defects.

CI is allowed to remain outstanding while implementation continues. Record failures for the later cleanup pass; do not treat a queued or cancelled run as validation evidence.


## Phase 3 implementation update — 2026-12-14

A verified compiler edge case was found in supplied storyboard beats: `ensureSceneBeats` sorted beats by start time but trusted each supplied `durationMs`. If the duration disagreed with the next beat's start, compiled beat windows could overlap or extend beyond their intended boundary. The compiler now treats the next beat start (or scene end for the final beat) as the authoritative end boundary and normalizes the duration before any long-beat subdivision.

Regression coverage verifies two supplied beats with deliberately stale/overlapping duration values are normalized to adjacent 3-second windows across a 6-second scene.

This is a targeted timeline-integrity correction, not yet completion of Phase 3. Still to verify:
- Generated beat starts/durations remain ordered and cover the intended scene interval across adversarial Gemini payloads.
- Camera and layer tracks produce meaningful visual changes rather than camera-only movement.
- Entrances/exits and transitions remain smooth at scene boundaries.
- Short and long scenes, holdJustification beats, and all pacing profiles render without visual stalls.
- Rendered 9:16 and 16:9 samples confirm the intended progression.

CI runs have been repeatedly cancelled by subsequent pushes while the latest queued run has not yet started. These are not pass/fail evidence; the outstanding full validation remains on the cleanup list.

## Phase 4 — native Three.js visual acceptance follow-up (2026-12-16)

The successful CI run `49725415328` on `91ce48b` established preview → WebM → server MP4 numerical parity and completed all configured CI jobs, including browser E2E. The uploaded `motion-export-parity-evidence` artifact was then inspected as rendered frames rather than relying on SSIM alone.

### Visual findings from the artifact

- Headphones: the headband crown still approaches/clips the upper frame boundary in landscape and portrait samples after the earlier fixture viewport expansion. This is a camera-framing defect, not an encoder-parity defect.
- Three-person collaboration: the facilitator and contributor correctly remain in quiet idle poses, but the analyst's `inspect` pose had no dedicated choreography branch. It therefore fell through to the generic idle motion, making the collaboration sequence read as almost static despite the clean arm-clearance staging.
- The parity reports remain strong (all sampled preview-to-MP4 SSIM values above 0.96 for these fixtures), but SSIM cannot certify subject-safe framing or meaningful acting.

### Corrective implementation pushed to main

- Added a deterministic, single-arm `inspect` action with reach, hold/tap and recovery beats. This keeps the analyst as the focal actor while preserving relaxed supporting participants.
- Added a unit test that samples the approach, focal inspection and recovery phases, and verifies the focal emphasis and supporting idle pose.
- Added headphones-specific camera framing in the Three.js render path: portrait and landscape use separate camera distances/FOVs, and the target is recentered toward the headband's geometric midpoint.

The latest source head is `02b48d534d02a830fb94de74dc40553538242e9b`. CI run `49728962251` was queued for that exact SHA when this note was written. These changes are not visually accepted until the new parity artifact is inspected and the top safe-area is verified in every sampled frame. The collaboration fixture must also show a clearly legible reach/inspect/recover progression in both aspect ratios.

### Remaining Phase 4 acceptance

1. Inspect the new headphone preview, WebM and MP4 frames at 0, 900, 2700 and 5100 ms in both aspect ratios; require visible top clearance throughout the turntable rotation.
2. Inspect the three-person choreography at the same timestamps; require a distinct analyst action progression and no supporting-arm crossings.
3. Re-run numerical parity and all CI gates on the same commit.
4. Only after visual acceptance, proceed with the reusable turntable controls and authoring workflow (camera/orbit, lighting, rotation axis/speed, easing, pause/hold, and framing presets).

### Phase 4 — renderer-level choreography correction (2026-12-16)

Review of the successful run `49729008892` parity artifact confirmed that the headphone-specific framing now keeps the product within the safe frame at all non-zero sampled turntable frames in both portrait and landscape. The 0ms sample is intentionally at the beginning of the authored 850ms entrance animation; the object is revealed during the entrance rather than being statically visible at frame zero.

The same artifact exposed a renderer integration defect missed by the pure choreography test: `drawParametricCharacter` computed the new `inspect` choreography, but the right-arm renderer still replaced its animated angle with a hard-coded `-0.85` pose. The prop therefore moved while the analyst's arm remained static. Fixed on main in commit `6fea611762199c807e49c20ad47312a878919a16` by routing the inspect arm through `choreography.rightArmAngle` like the other timed actions.

This is an important QA lesson: deterministic choreography-unit tests alone do not prove that the renderer consumes the choreography. The next parity artifact must visibly show the analyst's arm moving through reach, inspection and recovery in both aspect ratios, and verify that the hand remains visually aligned with the magnifier. Do not mark this item accepted until rendered frames confirm it.


## Phase 4 — reusable turntable authoring implementation (2026-12-16)

- Added serializable per-object turntable controls for X/Y/Z rotation, angular speed, easing, timeline start, pause window, manual pause and end hold. Legacy `spinSpeed` remains supported when no turntable configuration is authored.
- Added deterministic camera orbit, radius, elevation, target offset and aspect-aware framing presets. Camera and turntable transforms are resolved from evaluated project time, not wall-clock time, so preview and export use the same timestamp-based evaluation.
- Exposed turntable and camera controls in the 3D layer inspector alongside existing lighting and post-processing settings.
- Added pure evaluator regression tests for rotation axes, easing, pause/resume, end hold, camera orbit and framing; persisted settings are bounded by the project schema.
- Acceptance remains subject to full CI and inspection of a fresh preview/WebM/MP4 parity artifact in portrait and landscape.

- Camera framing uses a stable baseline camera transform rather than the previous rendered frame, preventing repeated portrait/wide framing from compounding zoom on every preview frame. Aspect-adaptive headphone and GLTF baselines are refreshed from their authored renderer framing.
