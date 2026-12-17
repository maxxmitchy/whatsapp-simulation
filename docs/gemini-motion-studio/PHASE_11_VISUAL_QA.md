# Phase 11 — Visual Quality Assurance & Rendered-Frame Review Protocol

**Existing Automated Foundation Inspected:**
- `src/lib/motion/motionVisualQa.ts` — **24 automated diagnostic codes** (`VISUAL_STAGNATION`, `LOW_SCENE_VARIETY`, `WALL_OF_TEXT`, `SAFE_AREA_VIOLATION`, `NARROW_WIDESCREEN_LAYOUT`, `MISSING_BEAT_PROGRESSION`, `FOCAL_COLLISION`, `TEXT_COLLISION`, `TEXT_FOCAL_COLLISION`, `SMALL_FONT_SIZE`, `TEXT_OVERFLOW_ESTIMATE`, `LOW_CONTRAST_TEXT`, `SHORT_TEXT_DURATION`, `UNSUPPORTED_QUANTITATIVE_GRAPHIC`, `REPETITIVE_VISUAL_GRAMMAR`, `HUMAN_STORY_WITHOUT_PEOPLE`, `MAP_LEGIBILITY_RISK`, `OVERLAY_PRIORITY_CONFLICT`, `CHARACTER_IDENTITY_DRIFT`, `CHARACTER_GROUP_STAGING`, `CHARACTER_INTERACTION_INVALID`, `ASSET_RESOLUTION_FAILURE`, `STYLE_METADATA_UNRESOLVED`, `LEGACY_ASSET_DEFAULT_APPLIED`).
- `src/lib/motion/motionThreeVisualQa.ts` — 3D bounding, camera framing, and turntable checks.
- `src/lib/motion/motionGoldenVideoFixtures.ts` — 6 automated preview/WebM/MP4 SSIM parity fixtures (SSIM > 0.95 verified on CI #50153327609).

**Core QA Principle:** **Automated tests passing (`npm test`, Playwright, SSIM) NEVER equals visual sign-off.** SSIM proves two renders look *identical*—not that either render looks *good*. Production acceptance requires **both** automated technical gates AND structured human visual review of rendered PNG frames and playable MP4/WebM exports.

---

## 1. Two-Tier QA Architecture (Automated Technical Gate + Creative Human Gate)

### Tier A — Automated Pre-Export & CI Technical Checks (Extending `motionVisualQa.ts`)
Upgrade the severity classification of existing diagnostic codes into **Blocking Errors (Auto-Repair or Gate Fail)** vs. **Advisory Warnings**:

| Gate Level | Existing / Proposed QA Codes | Required Action |
| :--- | :--- | :--- |
| **Hard Fail (Block Release)** | `ASSET_RESOLUTION_FAILURE`, `CHARACTER_INTERACTION_INVALID`, `SAFE_AREA_VIOLATION` (critical text clipped), `UNSUPPORTED_QUANTITATIVE_GRAPHIC` (unverified numbers), `AUDIO_STREAM_MISSING` (`PROPOSED`), `VP9_CADENCE_JITTER` (`PROPOSED`) | Must auto-repair in compiler/director or fail CI golden suite |
| **Soft Repair (Auto-Fix + Re-Check)** | `TEXT_FOCAL_COLLISION`, `TEXT_COLLISION`, `OVERLAY_PRIORITY_CONFLICT`, `HUMAN_STORY_WITHOUT_PEOPLE`, `REPETITIVE_VISUAL_GRAMMAR`, `NARROW_WIDESCREEN_LAYOUT` | Trigger deterministic layout/slot correction or Phase 10 diversity pass |
| **Advisory Warning (Review)** | `VISUAL_STAGNATION` (suppressed when `holdJustification` present), `LOW_SCENE_VARIETY`, `STYLE_METADATA_UNRESOLVED`, `LEGACY_ASSET_DEFAULT_APPLIED` | Log in QA telemetry panel for reviewer inspection |

### Tier B — The 20-Point Creative & Rendered-Frame Review Protocol
Every golden story candidate must be inspected by a human reviewer across **keyframe PNG strips** (`start`, `25%`, `50%`, `75%`, `end` per scene) AND **full real-time playback** of exported `9:16` (`1080×1920`) and `16:9` (`1280×720` or `1920×1080`) video files:

| # | Dimension | Pass Standard | Automatic Rejection Trigger |
| :-: | :--- | :--- | :--- |
| 1 | **Story & Factual Fidelity** | Visuals directly depict user prompt/narration without distortion | Visual contradicts narration or invents false facts |
| 2 | **Zero Fabricated Metrics** | Every number/gauge traces to prompt or verified source | Unexplained `%` gauge or generic `"Surface / Peak"` strata |
| 3 | **Genre Tone Match** | Palette, lighting, style, and motion fit the genre natively | Dark-atlas espionage vibe on a children's, food, or wildlife story |
| 4 | **Human Presence & Dignity** | Human stories feature grounded, respectful characters | Abstract dossiers/radars replacing people in human stories |
| 5 | **Character Identity Continuity** | Named characters retain consistent face/hair/wardrobe across scenes | Abrupt skin/hair/outfit swap without story motivation |
| 6 | **Character Anatomy & Prop Grip** | Hands hold props naturally; zero detached or palm-clipped objects | Floating magnifier, prop behind both hands, low-hip glitch (`DEF-014`) |
| 7 | **Floor Grounding & Contact Shadow** | Standing people and tabletop objects sit flush on floor/counter | Floating subjects pasted mid-air over interiors/streets |
| 8 | **Environment Believability** | 3-plane depth, coherent horizon, appropriate weather/time-of-day | Flat empty gradient void or conflicting day/night lighting |
| 9 | **3D Quality & Lighting Integration** | Crisp materials, clean rim separation, smooth deterministic orbit/turntable | Muddy dark silhouette, mesh clipping, frantic dizzying spin |
| 10 | **2D WebGL Fallback Fidelity** | Forced no-WebGL render draws legible stylized approximation | Blank white/black box or broken canvas on fallback |
| 11 | **Composition & Visual Hierarchy** | Clear eye path: Hero → Headline → Supporting detail | Cluttered competing badges, stickers, and overlapping cards |
| 12 | **Zero Text / Focal Collisions** | Clean margin gap (`>= 4%`) between typography and faces/heroes | Subtitle crossing character mouth or title slicing 3D hero |
| 13 | **9:16 Reels / TikTok Chrome Safety** | All vital faces & copy stay inside `y: 13%–79%`, `x: 8%–86%` | Captions buried behind TikTok bottom bar or Reels right-side icons |
| 14 | **720p & Mobile Text Readability** | Contrast `>= 7:1` (captions) / `>= 4.5:1` (labels); `>= 36 px` on 1080×1920 | Squinting micro-text or pale text disappearing over sunlit sky |
| 15 | **Shot-Scale & Camera Variety** | Intentional mix of `wide`, `medium`, `close-up`, `insert`, `split` | 3+ identical centered medium slow-zoom beats in a row |
| 16 | **Motion Physics & Stillness** | Smooth easing, motivated movement, justified `settle` holds | Linear robot slides, cartoon bounce in serious docs, frantic jitter |
| 17 | **Motivated Transitions** | Cuts/dissolves/zoom-cuts match narrative bridges | Random `wipe-left` / `flash-flare` spam on every boundary |
| 18 | **Audio Presence & Sync** | `ffprobe` confirms audio stream present, non-silent, drift `<= 120 ms` | Silent export (`0` audio streams like Biafran benchmark) or desync |
| 19 | **Encoding & Frame Cadence** | `ffprobe` confirms smooth `max_frame_delta <= 1.5 / fps`, zero freeze frames | Sparse VP9 keyframes / frozen multi-second holds (Kidney explainer bug) |
| 20 | **Preview / WebM / MP4 Parity** | Visual layout, timing, colors, and animations match across all 3 paths | Noticeable drift, missing 3D layer, or font mismatch on Server MP4 |

---

## 2. Three-Path Export & `ffprobe` Verification Command Checklist

Before marking any golden story **Verified**, engineering executes and records actual outputs (never fabricated):
1. **Browser Canvas Preview:** Capture PNG stills at `0.5s`, `midpoint`, and `end - 0.5s` per scene across `DPR 1`, `DPR 1.5`, and `DPR 2` (covering `16:9` and `9:16`).
2. **Browser WebM Export (`Mediabunny WebCodecs`):** Run `ffprobe -v error -show_streams -show_format <file.webm>` confirming:
   - Video codec valid (`vp9` or `vp8`), exact target width/height (`1080×1920` or `1920×1080`), duration within `±0.25 s` of timeline.
   - Frame packet delta check: `max(pkt_dts_delta) <= 1.5 / fps` (eliminates sparse VP9 keyframe freeze regression).
   - Audio stream count `>= 1` whenever project includes narration/music/SFX, and non-silent RMS `> -40 dBFS`.
3. **Server Chromium MP4 Export (`server/motionChromiumRenderer.ts`):** Run `ffprobe` confirming `h264` (`yuv420p`, `faststart` moov atom for Instagram/TikTok ingest), `aac` audio `44.1/48 kHz`, and SSIM `> 0.95` (worst frame `> 0.90`) against Browser Preview.

---

## 3. Standardized Visual Defect Report Schema

Every defect uncovered during golden story review must be logged in this exact format so engineering can reproduce and close it cleanly:

```yaml
defect_id: QA-2026-XXX
severity: P0 | P1 | P2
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
