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
