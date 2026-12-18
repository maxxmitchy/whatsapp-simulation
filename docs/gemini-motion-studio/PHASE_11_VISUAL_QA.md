# Phase 11 — Visual Quality Assurance & Rendered-Frame Review Protocol

**Repository:** `maxxmitchy/whatsapp-simulation` (`main`)  
**Verified Live Automated Foundation (17 Dec 2026):**
- `src/lib/motion/motionVisualQa.ts` — **24 automated diagnostic codes**:
  - **3 ALREADY `severity: 'error'` (blocking `report.passed`):** `ASSET_RESOLUTION_FAILURE` (`lines 652, 671`), `VISUAL_STAGNATION` (`line 909`), `MISSING_BEAT_PROGRESSION` (`line 923`).
  - **21 currently `severity: 'warning'` (deducting 6 pts each from `score`, where `passed = errorCount === 0 && score >= 75`):** `LOW_SCENE_VARIETY`, `WALL_OF_TEXT`, `SAFE_AREA_VIOLATION`, `NARROW_WIDESCREEN_LAYOUT`, `FOCAL_COLLISION`, `TEXT_COLLISION`, `TEXT_FOCAL_COLLISION`, `SMALL_FONT_SIZE`, `TEXT_OVERFLOW_ESTIMATE`, `LOW_CONTRAST_TEXT`, `SHORT_TEXT_DURATION`, `UNSUPPORTED_QUANTITATIVE_GRAPHIC`, `REPETITIVE_VISUAL_GRAMMAR`, `HUMAN_STORY_WITHOUT_PEOPLE`, `MAP_LEGIBILITY_RISK`, `OVERLAY_PRIORITY_CONFLICT`, `CHARACTER_IDENTITY_DRIFT`, `CHARACTER_GROUP_STAGING`, `CHARACTER_INTERACTION_INVALID`, `STYLE_METADATA_UNRESOLVED`, `LEGACY_ASSET_DEFAULT_APPLIED`.
- `src/lib/motion/motionThreeVisualQa.ts` (`lines 1–77`) — deterministic RGBA pixel-buffer diffing (`compareMotionThreeFramePixels`) for Three.js rendered-frame regression testing.
- `src/lib/motion/motionGoldenVideoFixtures.ts` & `e2e/motion-export-parity.spec.ts` (`lines 221–240`) — 6 automated preview/WebM/MP4 parity fixtures enforcing live CI gates `overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82`, and 4-timestamp preview parity `>= 0.90` (with `0.9579–0.9672` previously recorded on the 4 character fixtures in CI `50075751858`).

**Core QA Principle:** **Automated tests passing (`npm test`, Playwright, SSIM) NEVER equals visual acceptance.** SSIM proves two renders match each other—not that either render looks cinematic, legible, or factually faithful. Release readiness requires **both** automated technical checks AND structured human visual review of rendered PNG frames and playable MP4/WebM exports.

---

## 1. Two-Tier QA Architecture (Automated Technical Gate + Creative Human Gate)

### Tier A — Automated Pre-Export & CI Technical Gates (Extending `motionVisualQa.ts`)
Retains all **3 existing `severity: 'error'` blocking codes intact** (never downgrading `VISUAL_STAGNATION`) and proposes selective promotions (`PROPOSED`):

| Gate Level | Live Implemented vs `PROPOSED` QA Codes | Required Action |
| :--- | :--- | :--- |
| **Hard Fail (`severity: 'error'`)** | **Live:** `ASSET_RESOLUTION_FAILURE`, `VISUAL_STAGNATION` *(exempt only with explicit `holdJustification`)*, `MISSING_BEAT_PROGRESSION`. **`PROPOSED` promotions:** `CHARACTER_INTERACTION_INVALID`, `SAFE_AREA_VIOLATION` (critical text clipped), `UNSUPPORTED_QUANTITATIVE_GRAPHIC` (unverified numbers), `AUDIO_STREAM_MISSING` (`PROPOSED`), `VP9_CADENCE_JITTER` (`PROPOSED`) | Must auto-repair in director/compiler or fail CI golden suite |
| **Soft Repair (`PROPOSED` Auto-Fix + Re-Check)** | `TEXT_FOCAL_COLLISION`, `TEXT_COLLISION`, `OVERLAY_PRIORITY_CONFLICT`, `HUMAN_STORY_WITHOUT_PEOPLE`, `REPETITIVE_VISUAL_GRAMMAR`, `NARROW_WIDESCREEN_LAYOUT` | Trigger deterministic layout/slot correction or Phase 10 diversity pass |
| **Advisory Warning (`severity: 'warning'`)** | `LOW_SCENE_VARIETY`, `STYLE_METADATA_UNRESOLVED`, `LEGACY_ASSET_DEFAULT_APPLIED`, `SMALL_FONT_SIZE`, `LOW_CONTRAST_TEXT`, `SHORT_TEXT_DURATION`, `MAP_LEGIBILITY_RISK` | Log in QA report for human review |

### Tier B — The 20-Point Creative & Rendered-Frame Review Protocol (Workstream F1)
Every golden story candidate must be inspected by a human reviewer across **keyframe PNG strips** (`start`, `25%`, `50%`, `75%`, `end` per scene) AND **real-time playback** of exported `9:16` (`720×1280` / `1080×1920`) and `16:9` (`1280×720` / `1920×1080`) video files:

| # | Dimension | Pass Standard | Automatic Rejection Trigger |
| :-: | :--- | :--- | :--- |
| 1 | **Story & Factual Fidelity** | Visuals directly depict prompt/narration without distortion | Visual contradicts narration or breaks Careflux/Wellivox/QUIZARE guardrails |
| 2 | **Zero Fabricated Metrics** | Every number/gauge traces to prompt or verified source | Unexplained `%` gauge or generic `"Surface / Peak"` strata |
| 3 | **Genre Tone Match** | Palette, lighting, style, and motion fit the genre natively | Dark-atlas espionage vibe on lifestyle, children's, or wildlife story |
| 4 | **Human Presence & Dignity** | Human stories cast grounded, respectful characters | Abstract dossiers/radars replacing people in human stories |
| 5 | **Character Identity Continuity** | Named characters retain consistent face/hair/wardrobe | Abrupt unmotivated skin/hair/outfit swap |
| 6 | **Character Anatomy & Prop Grip** | Hands hold props naturally; zero detached/palm-clipped objects | Floating magnifier, prop behind both hands, low-hip dip (`DEF-014`) |
| 7 | **Floor Grounding & Contact Shadow** | Standing people and tabletop objects sit flush on floor/counter | Floating subjects pasted mid-air over interiors/streets |
| 8 | **Environment Believability** | 3-plane depth, coherent horizon, appropriate time-of-day | Flat empty void or jarring unmotivated day/night flip |
| 9 | **3D Quality & Lighting Integration** | Crisp materials, clean rim separation, smooth deterministic orbit/turntable | Muddy dark silhouette, mesh clipping, frantic dizzying spin |
| 10 | **2D WebGL Fallback & Fail-Closed Parity** | Preview renders legible fallback/diagnostic; Browser WebM fails closed if WebGL unavailable | Silent blank black/white frame exported as if rendered |
| 11 | **Composition & Visual Hierarchy** | Clear eye path: Hero → Headline → Supporting detail | Cluttered competing badges, stickers, and overlapping cards |
| 12 | **Zero Text / Focal Collisions** | Clean margin gap (`>= 4%`) between typography and faces/heroes | Subtitle crossing character mouth or title slicing 3D hero |
| 13 | **9:16 Reels / TikTok Chrome Safety** | Vital faces & copy strictly inside `y: 13%–79%`, `x: 8%–86%` | Captions buried behind bottom bar or right-side platform icons |
| 14 | **720p & Mobile Text Readability** | Contrast `>= 7:1` (captions) / `>= 4.5:1` (labels); `>= 36 px` at `1080×1920` | Squinting micro-text or pale text disappearing over bright sky |
| 15 | **Shot-Scale & Camera Variety** | Intentional mix of `wide`, `medium`, `close-up`, `insert`, `split` | 3+ identical centered medium slow-zoom beats in a row |
| 16 | **Motion Physics & Stillness** | Smooth easing, motivated movement, justified `settle` holds | Linear robot slides, cartoon bounce in serious docs, frantic jitter |
| 17 | **Motivated Transitions** | Cuts/dissolves/zoom-cuts match narrative bridges | Random `wipe-left` / `flash-flare` spam on every boundary |
| 18 | **Audio Presence & Sync** | `ffprobe` confirms `48 kHz` audio stream present, non-silent, drift `<= 120 ms` (`PROPOSED THRESHOLD`) | Silent export (`0` audio streams like Biafran audit) or desync |
| 19 | **Encoding & Frame Cadence** | `ffprobe` confirms smooth `max(pkt_dts_delta) <= 1.5 / fps` (`PROPOSED THRESHOLD`) | Sparse VP9 keyframes / frozen multi-second holds |
| 20 | **Preview / WebM / MP4 Parity** | Layout, timing, colors, and motion align across all 3 paths | Noticeable drift, missing 3D layer, or font mismatch on Server MP4 |

---

## 2. Eleven-Category Visual Defect Taxonomy (Workstream F3)

Every defect logged during human frame inspection maps to one of **11 standardized categories**:
1. **Asset & Silhouette Defects** (unrecognizable icon, clipped stroke, wrong domain prop, blank fallback)
2. **Character Anatomy & Choreography Defects** (detached prop grip, palm z-order clip, cloned identity, low recovery dip)
3. **Grounding & Environment Defects** (floating feet/objects, missing contact shadow, inconsistent horizon/perspective)
4. **Lighting & Material Defects** (muddy dark 3D silhouette, mismatched 2D/3D light angle, 8-bit gradient banding)
5. **Composition & Hierarchy Defects** (no clear hero, overcrowded overlays, unbalanced crop)
6. **Typography & Safe-Zone Defects** (text/focal collision, Reels/TikTok chrome overlap, `< 4.5:1` contrast, `< 1.2s` flash)
7. **Animation & Motion Physics Defects** (robotic linear slide, foot sliding, inappropriate cartoon bounce, stagnation)
8. **Camera & Transition Defects** (monotonous shot scales, off-center zoom drift, jarring unmotivated transitions)
9. **Narrative & Factual Fidelity Defects** (invented numbers/gauges, broken domain guardrails, missing human cast)
10. **Continuity & Genre Drift Defects** (wardrobe/seed mutation, jarring world jump, dark-atlas leakage into bright genres)
11. **Export, Audio & Parity Defects** (missing audio stream, A/V drift, VP9 keyframe freeze, Preview vs WebM/MP4 mismatch)

---

## 3. Three-Path Export & `ffprobe` Verification Checklist (Exact Live Specs)

1. **Browser Canvas Preview:** Capture PNG stills at `0.5s`, `midpoint`, and `end - 0.5s` per scene across `DPR 1`, `DPR 1.5`, and `DPR 2` (`16:9` and `9:16`).
2. **Browser WebM Export (`src/lib/motion/motionVideoExporter.ts:126–164, 205, 345–479`):** Uses Mediabunny WebCodecs (`keyFrameInterval: 2`, `48 kHz` 160 kbps stereo Opus, fail-closed on active audio tracks missing audio output AND fail-closed on unmuted embedded `<video>` layers). Run `ffprobe -v error -show_streams -show_format <file.webm>` + packet delta probe (`PROPOSED` extension to `e2e/motion-export-parity.spec.ts:65–85`):
   - Valid VP9/VP8 video stream, exact target width/height, duration within `±0.25 s`.
   - `PROPOSED THRESHOLD`: `max(pkt_dts_delta) <= 1.5 / fps`.
   - On a dedicated **narrated golden fixture** (`PROPOSED` addition, since the 6 current parity fixtures have `audioTracks: []`): confirm `streams.audio >= 1` (`48 kHz` Opus) and non-silent RMS `> -40 dBFS` (`PROPOSED THRESHOLD`).
3. **Server Chromium MP4 Export (`server/motionChromiumRenderer.ts:468–472`):** Encodes `h264` (`yuv420p`, `-movflags +faststart`) and **`48 kHz` AAC (`-c:a aac -ar 48000`)**. Verify against Browser Preview via `e2e/motion-export-parity.spec.ts` (live gate: `overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82`; `PROPOSED` tightening: `> 0.95` mean / `> 0.90` worst).

---

## 4. Standardized Visual Defect Report Schema & Engineering Handoff Contract

```yaml
defect_id: QA-2026-XXX
severity: P0 | P1 | P2
category: 1..11 # From Section 2 Taxonomy
golden_story_id: GS-XX
render_path: preview | browser-webm | server-mp4 | all
aspect_ratio: 9:16 | 16:9
timestamp_ms: 14250
qa_dimensions_failed: [6, 12]
observed_symptom: "Concrete factual description of rendered frame issue"
expected_visual: "Exact visual state required for acceptance"
suspected_file: "src/lib/motion/..."
reproducible_seed: 0
artifact_evidence: "path/to/frame_14250ms.png (or ffprobe excerpt)"
status: open | in_progress | fixed_pending_visual_recheck | verified_closed
```

### Engineering Handoff Contract (Phase 11)
- **Problem Statement:** `e2e/motion-export-parity.spec.ts` currently probes only silent video streams (6 silent fixtures, no `pkt_dts_delta` cadence check), `UNSUPPORTED_QUANTITATIVE_GRAPHIC` and `CHARACTER_INTERACTION_INVALID` remain `warning` in `motionVisualQa.ts`, and zero of the 12 golden stories have completed full human rendered-frame sign-off.
- **Affected Files:** `src/lib/motion/motionVisualQa.ts`, `src/lib/motion/motionGoldenVideoFixtures.ts`, `e2e/motion-export-parity.spec.ts`.
- **Proposed Improvement:** Add 1 audio-bearing golden fixture + `ffprobe` audio-stream & `pkt_dts_delta` check in `e2e/motion-export-parity.spec.ts`; promote `UNSUPPORTED_QUANTITATIVE_GRAPHIC` and `CHARACTER_INTERACTION_INVALID` to `severity: 'error'` once Phase 9 guards land; keep `VISUAL_STAGNATION` at `severity: 'error'`.
- **Backward Compatibility:** Strictly preserves existing 6 silent parity fixtures and existing `compareMotionThreeFramePixels` RGBA diffing.
- **Priority:** **P1** | **Estimated Complexity:** **Small–Medium (S/M)**.
