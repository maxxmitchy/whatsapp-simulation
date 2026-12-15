# Motion Studio — Visual Reference Analysis & Native Capability Audit

This document records the direct audit of the uploaded visual reference videos, the two existing Motion Studio templates, and the native production engine capabilities prior to extending Motion Studio with Gemini-directed prompt-to-video intelligence.

---

## 1. Audited Video References (11 PDF Entries — 9 Uploaded MP4s + 2 Accounted Entries)

Every uploaded `.mp4` in `public/assets/aistudio/` was inspected visually and measured with `ffprobe`. Entries not uploaded as standalone files are identified explicitly below.

| # | Filename | Verified Specs (`ffprobe`) | Style Family | Composition, Camera, Typography, Lighting & Reusable Native Techniques |
|---|---|---|---|---|
| 1 | `video5834440985437807302_98d550c1.mp4` | `720×1280` · `30 fps` · `16.5s` | Playful 2D Character Explainer | Bold dark ink outlines, bright aquatic palette, expressive cartoon divers, rising bubbles & animated water caustics, punchy close-up/medium cuts, white bold sans captions with yellow active-word karaoke highlight. **Reusable:** Parametric 2D cartoon character rig, `bubbles` & `water-caustics` particles, `karaoke` captions, spring pop-ins. |
| 2 | `video5834440985437807295_b79191cf.mp4` | `720×1280` · `30 fps` · `53.8s` | Minimal Object-Led Studio Explainer | Crisp pure white canvas, 2×2 intro grid zooming into active quadrant, persistent top status badge, isolated cutouts & isometric props, stick-figure actor, curved red directional arrows, quote cards, timeline charts, red rubber stamp. **Reusable:** `clean-white` backdrop, `grid-zoom` transition, minimalist stick character rig, curved arrows, stamps & charts. |
| 3 | `video5834440985437807294_c407776c.mp4` | `720×1280` · `30 fps` · `63.3s` | Archival / Aerial Documentary Montage | Clean canvas with 2×2 archival photo grids, rounded photo cards with foreground subject cutouts, crisp vector maps with curved red routes, live stopwatches, bold kinetic stat typography, world map overlays. **Reusable:** `map-2d`/`map-3d` with curved route paths, live `counter` timers, layered evidence/archival frames, foreground parallax depth. |
| 4 | `video5834440985437807296_0aab2f75.mp4` | `716×1274` · `30 fps` · `180.0s` | Cinematic Illustrated Realism + Scientific Breakdowns | Atmospheric dusk snowy city & warm glowing apartment windows featuring a recurring beanie/red-scarf figure, alternating seamlessly with crisp white-canvas scientific breakdown diagrams, thermometers, clocks, and 3-card failure grids. **Reusable:** `dusk-city` procedural backdrop, warm radial `light-cone` glow, `snow` particles, alternating narrative/diagram pacing. |
| 5 | `video5834440985437807297.mp4` | **Not uploaded / not present on disk** | Flat Storybook / Geometric Animation *(PDF guide)* | Explicitly recorded as inaccessible on disk; visual grammar modeled from the PDF guide: layered flat geometric landscapes, simple shapes, recurring character silhouettes, clear visual metaphors, kinetic headline typography. |
| 6 | `video5834440985437807300_c6cf98b0.mp4` | `720×1280` · `30 fps` · `124.2s` | Minimalist Flat-Vector Cross-Section Documentary | Geological earth/cave cross-section strata, glowing volumetric flashlight cones, expanding sonar rings, yellow dashed guide lines, analog air-pressure dial gauge, flip calendar (`DAY 1→15`), `✗/✓` checklists, speech bubbles, gold lower-thirds, timer (`0:00→5:00`), solar-flare transitions. **Reusable:** `cutaway` strata layer, `light-cone` beams, `sonar-rings`, `gauge` (dial/calendar/checklist), `flash-flare` transition. |
| 7 | `video5834440985437807293_52ca6eea.mp4` | `720×1280` · `30 fps` · `46.8s` | Technical 2.5D/3D Cutaway Explainer + Host Avatar | Saturation diving (200m) cutaway vessel chamber & pressurized bell winch, vertical depth ruler, frosted dark glass stat pills, microscopic bloodstream + bubbles, pressure dial, day/night timelapse, animated corner host avatar, top captions with Figma-style blue selection box on active word. **Reusable:** `cutaway` mechanical/vessel layer, vertical ruler `gauge`, `presenter-avatar` rig, `selection-box` captions. |
| 8 | `video5834440985437807298_15d7874e.mp4` | `720×1280` · `30 fps` · `89.1s` | Anime-Inspired / Dark Noir Suspense Typography | Letterboxed framing, film grain & floating dust, dramatic close-up silhouettes, halftone/flash beat cuts, corner countdown timer (`00:00→00:06`), glowing chromatic/neon dialogue popping word-by-word with redacted/scramble flickers. **Reusable:** `noir-stage` backdrop, `letterbox` + `film-dust` overlay, `neon-beat` & `redacted-scramble` typography, `flash-flare` transitions. |
| 9 | `video5834440985437807299_2a17eed0.mp4` | `720×1280` · `30 fps` · `176.4s` | Atmospheric Documentary Illustration | Moody historical cross-section reconstruction (1988 Armenia earthquake): `40 CM` caliper dimension callout, top location/date pill, building collapse with dust clouds, pitch-black negative space, red stamps (`TOO LATE`, `25,000 DEAD`), retro CRT TV inset, snowfall, vertical rescue light shaft. **Reusable:** `caliper` callout, vertical `light-cone` shaft, `crt-scanlines` texture overlay, `dust-motes`/`snow` particles, stark impact stamps. |
| 10 | `video5834440985437807301_8a1fa50c.mp4` | `720×1280` · `30 fps` · `174.6s` | Stylised Technical / Process & Cross-Section Documentary | Parallax mountain cross-section (Tham Luang rescue), synchronized moving figures with age/role labels, analog clock, rising floodwater animation, live km distance counter, spinning vector globe with dashed flight arcs (`USA`/`UK`), red `SEARCH STOPPED` stamp, depleting horizontal `AIR` gauge bar, `38 CM` caliper width. **Reusable:** `parallaxDepth` multi-plane strata, liquid-level cutaway fill, `map-3d` globe arcs, depleting resource `gauge`, `caliper` dimensions. |
| 11 | `Documentary-Cutout-Flight-305.webm` | **Represented natively in codebase** (`createPaperCutoutDocumentaryTemplate`) | Paper-Cutout Documentary | Not uploaded as a standalone `.webm`; inspected directly in `src/lib/motion/motionTemplates.ts` and `src/lib/motion/motionCutoutLibrary.ts`. Tactile paper grain, white-bordered cutout silhouettes with drop shadows, Polaroid evidence cards, masking tape, red pushpins, angled stamps, `page-turn` transitions. |

---

## 2. Existing Template Foundation Audit

1. **Geographic Explainer (`createGeographicExplainerTemplate`)** — Demonstrates Three.js 3D relief terrain, orbital globe with route splines, PBR objects, 2D region polygons, telemetry counters, animated polyline paths, and dark-atlas grid composition.
2. **Paper-Cutout Documentary (`createPaperCutoutDocumentaryTemplate`)** — Demonstrates procedural paper grain, sticker-outlined canvas cutouts, Polaroid evidence cards, red pushpins, masking tape, rubber stamps, rain/cash particles, and page-turn transitions.

---

## 3. 14-Row Motion Studio Capability Matrix

| Capability | Existing Support | Implemented Native Extension |
|---|---|---|
| Scene construction | 40 scenes, 10 background kinds, 6 color grades, vignette, letterbox | Added 5 procedural environment backdrops (`underwater`, `dusk-city`, `cross-section`, `clean-white`, `noir-stage`) + 4 surface texture overlays (`halftone`, `crt-scanlines`, `risograph`, `film-dust`). |
| Layer management | 16 layer kinds, z-index, masks, blend modes | Added 5 native layer kinds (`character`, `cutaway`, `gauge`, `caliper`, `light-cone`), `groupId` metadata, and sanitized inline procedural SVG rendering on `svg` layers. |
| 2D animation | Keyframe tracks, 6 easings, 17 presets, polyline paths | Added `'stepped'` stop-motion easing + procedural `secondaryMotion` cycles (`breathe`, `float`, `pulse`, `flicker`, `sway`). |
| Character animation | 12 hardcoded non-human cutout presets | Added reusable **Parametric 2D Character Rig Engine** (4 visual styles, 6 poses, 5 expressions, wardrobe/props, deterministic blinking & breathing). |
| Parallax & depth | Uniform 2D camera matrix across all layers | Added per-layer `parallaxDepth` (`0` pinned HUD, `0.3` far backdrop, `1.0` midground, `1.35` foreground) in camera projection. |
| Camera movement | 2D/3D camera tracks + 4 presets | Preserved all tracks and added style-aware camera choreography + target framing via compiler. |
| Lighting & shadows | Per-layer shadow, blend modes, grain, vignette | Added native `light-cone` renderer (volumetric flashlight beam, vertical shaft, radial practical glow) + texture overlays. |
| Particle effects | 4 styles (`rain`, `cash-bills`, `parachutes`, `data-nodes`) | Added 8 deterministic particle styles (`snow`, `dust-motes`, `bubbles`, `sparks`, `water-caustics`, `sonar-rings`, `smoke-plume`, `film-dust`). |
| Typography animation | Wrapped text, `typewriter`, `word`, `cutout-ransom` | Added `karaoke` (yellow active word), `selection-box` (Figma-style active word frame), `neon-beat` (glowing kinetic emphasis), and `redacted-scramble` modes. |
| Diagrams & charts | Bar/line/pie/donut/area/comparison charts, counters, paths | Added native `gauge` widgets (analog dial, vertical depth ruler, resource bar, flip calendar, `✗/✓` checklist) and `caliper` dimension callouts. |
| Cutaway visualisation | None | Added native `cutaway` cross-section renderer (layered geological/architectural/mechanical/anatomical strata, animated split-plane reveal, optional fluid level, leader callouts) + sanitized inline SVG diagrams. |
| Transitions | 6 transitions (`none`, `fade`, `wipe-left`, `slide-up`, `zoom-cut`, `page-turn`) | Added 5 transitions (`flash-flare`, `iris-wipe`, `whip-pan`, `grid-zoom`, `match-dissolve`). |
| Audio & narration | Multi-track audio, trim/fade/loop, WebM & FFmpeg mix | Added narration WPM duration estimation, beat-synced subtitle generation, and music-bed ducking helpers. |
| Rendering & export | Deterministic canvas/Three.js preview, WebM, Chromium/FFmpeg MP4 | 100% preserved; added Chromium feature detection for new primitives and an **≤85% export pixel-budget safety guard** (`720×1280 @ 30fps` default for 120s vertical projects). |


---

## Phase 2 Renderer Contract Addendum

The current production registry now distinguishes the actual render paths instead of treating all export routes as one capability:

- 2D procedural illustrations: native browser Canvas and browser WebM; native Chromium MP4; unsupported by the lightweight SVG-only fallback.
- 3D assets: native browser Three.js, browser WebM and Chromium MP4 when WebGL is available. If WebGL is unavailable, preview reports a labelled map approximation or unavailable 3D object; browser WebM and Chromium MP4 fail closed rather than encoding placeholder 3D content.
- Terrain and globe are dedicated Three.js scene builders. Orbital-node alone uses the generic icosahedral/orbit object treatment. The registry's render strategy now reflects those implementations.
- Unknown 2D illustration IDs, 3D primitive IDs and explicit map styles are rejected; no generic orbital or terrain substitution is permitted for unknown IDs.
- Project visual QA emits `ASSET_RESOLUTION_FAILURE` for unresolved or domain-incompatible registry references. Preview reports typed `WEBGL_FALLBACK` diagnostics.
- Server MP4 rejects Chromium-required projects with 422 when Chromium is unavailable, and rejects unavailable WebGL with 503.
- The legacy template round-trip test still verifies preservation of asset IDs, scene IDs and timings. No creative content or scene timing was rewritten by this contract work.

This addendum records implementation and test coverage. Full CI and representative browser/Chromium export parity evidence are still pending; it is not a Phase 2 completion declaration.

- Style IDs are now resolved strictly: omitted style IDs use the documented default, while unknown explicit primary/secondary IDs fail instead of silently selecting the technical cutaway style. A dedicated compatibility-alias map exists for confirmed legacy IDs; it is intentionally empty until aliases are evidenced.
- Saved projects with retired style metadata receive a QA warning, but already-compiled scenes remain replayable. This separates style-based regeneration compatibility from rendering compatibility.
- The SVG-only fallback has regression coverage for every renderer-only layer kind and rejects Chromium-required combinations rather than silently omitting them.
- Browser WebM rechecks WebGL before each frame and aborts on mid-export context loss. The existing Chromium fidelity test compares decoded MP4 samples against the shared headless browser renderer (MAE threshold < 18).

- Confirmed schema-v1 legacy defaults are centralized and surfaced by QA: missing illustration/icon presets retain the historic wafer-chip default, missing object primitives retain silicon-wafer, and missing map style retains terrain-map. Each is reported as `LEGACY_ASSET_DEFAULT_APPLIED`; explicit unknown IDs still fail.
