# Phase 7 — Set Dressing System, Grounding, Safe-Column & Lighting Guide

**Companion To:** `PHASE_07_ENVIRONMENT_LIBRARY.md`  
**Verified Live Foundations Extended (Do Not Duplicate):**
- `src/lib/motion/motionTypes.ts:320–348`: `MotionEnvironmentPreset` (12 presets) and `MotionEnvironmentConfig` (`horizonRatio`, `depthPlane`, `lightShafts`, `foregroundFraming`, `ambientMotion`, `atmosphereDensity`, `timeOfDay`).
- `src/lib/motion/motionNativePrimitives.ts:1415–1760`: `drawEnvironmentLayer` (currently renders stylized backdrops in a single pass and ignores `cfg.depthPlane` and `cfg.atmosphereDensity` — wiring those two existing config fields is the core Phase 7 architecture upgrade!).
- `src/lib/motion/motionSceneComposition.ts:3–7`: 4 existing scene composition presets (`studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`).
- `src/lib/motion/motionTypes.ts:173–184`: 11 existing `MotionThreeLightingPreset` rigs.

---

## 1. The Three-Plane Depth & Parallax Contract

Every environment separates deterministically into three camera-coupled depth planes driven by `(camX, camY, camZoom)` inside `drawEnvironmentLayer`:

| Plane | `depthPlane` Value | Parallax Multiplier | Alpha / Contrast Ceiling | Allowed Elements |
| :--- | :--- | :---: | :---: | :--- |
| **Far Plane** | `'far'` | `0.15×` pan / `0.25×` zoom | Max local contrast `35%` (modulated by `atmosphereDensity`) | Sky dome, distant skyline/mountains, window exterior, deep space, atmospheric light shafts |
| **Mid Plane** | `'mid'` | `0.55×` pan / `0.70×` zoom | Max local contrast `65%` | Walls, counters, shelves, street facades, floor plane (`stageBaselineY`), set-dressing props |
| **Hero Plane** | *(scene focal layers)* | `1.00×` pan / `1.00×` zoom | Full `100%` contrast | Named characters, primary 2D/3D hero objects, cutaway diagrams, active interactions |
| **Fore Plane** | `'fore'` | `1.18×` pan / `1.15×` zoom | Outer `10%` margins only; opacity `0.25–0.55` | Window mullion, leaf silhouette, desk corner, subtle vignette (never occludes hero or text) |

---

## 2. Twelve Modular Set-Dressing Prop Families (Workstream B3 Complete Coverage)

To ensure interiors and exteriors look inhabited without creating visual clutter, set dressing is organized into **12 reusable families** that snap cleanly to each environment's `stageBaselineY`, wall plane, or edge margin:

| # | Set-Dressing Family | Role & Placement Plane | Verified (`assetRegistry.ts`) & Proposed (`PROPOSED`) Elements | Clutter Ceiling per Scene |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Furniture** | Mid plane (`stageBaselineY`) | `home-sofa-reading` `[PROPOSED]`, `home-study-desk` `[PROPOSED]`, pharmacy dispensing counter, lab workbench, conference table | Max 1 primary anchor + 1 secondary |
| 2 | **Lighting Fixtures** | Mid / Fore top margin | `everyday-lamp` `[VERIFIED]`, pendant rim, floor lamp halo, streetlamp post, studio softbox rim | Max 1–2 fixtures; never cross title band |
| 3 | **Wall Elements** | Far/Mid back wall | `edu-chalkboard-diagram` `[PROPOSED]`, `home-wall-clock` `[PROPOSED]`, framed art silhouettes, acoustic wood slats, tile grid | Max 2 wall elements; contrast `<= 45%` |
| 4 | **Signage & Wayfinding** | Mid exterior/interior | `business-storefront` `[VERIFIED]` fascia, pharmacy dispensary cross-free header, crosswalk stripes, runway markers | Zero unreadable micro-text (`< 14 px`) |
| 5 | **Plants & Greenery** | Mid & Fore outer `10%` | `nature-tree` `[VERIFIED]`, potted houseplant corner frond, acacia canopy, garden hedge, cattail reeds | Max 2 botanical clusters |
| 6 | **Screens & Displays** | Mid wall/desk | `health-vitals-monitor` `[PROPOSED]`, newsroom monitor array, laptop silhouette, `technology-server` `[VERIFIED]` LED strips | Max 1 active waveform/indicator (`<= 2 Hz`) |
| 7 | **Tabletop & Counter Items** | Mid (`counterY`) | `food-bowl` `[VERIFIED]`, `food-apple` `[VERIFIED]`, `everyday-book` `[VERIFIED]`, `archive-photo` `[VERIFIED]`, `food-warm-mug` `[PROPOSED]`, `health-blister-pack` `[PROPOSED]`, `history-vintage-radio` `[PROPOSED]` | Max 3 items; clear negative space around hero |
| 8 | **Street Furniture & Urban Props** | Mid sidewalk/curb | Streetlamps, `urban-storm-drain` `[PROPOSED]` grate, wooden fence posts, market string lights, `community-market-stall` `[PROPOSED]` | Max 2 rhythmic repeating markers |
| 9 | **Architectural Details** | Far/Mid structural | `control-tower` `[VERIFIED]`, `parliament-dome` `[VERIFIED]`, `architecture-house` `[VERIFIED]`, `architecture-factory` `[VERIFIED]`, glass mullions, steel trusses, stone steps | Unified perspective vanishing point |
| 10 | **Ambient Storytelling Props** | Mid grounded | `briefcase` `[VERIFIED]`, `business-shopping-bag` `[VERIFIED]`, `business-parcel-pallet` `[PROPOSED]`, `history-relief-crate` `[PROPOSED]`, `food-produce-basket` `[PROPOSED]` | Must reinforce current beat's narrative |
| 11 | **Atmospheric Overlays** | Far / Full-frame | `lightShafts`, `atmosphereDensity` haze band, deterministic particles (`dust-motes`, `rain`, `bubbles`, `water-caustics`, `film-dust`) | Never exceed `0.28` opacity over text |
| 12 | **Surface Textures** | Mid floor/wall | Warm plaster grain, butcher-block oak, dark epoxy bench, wet asphalt sheen, brushed concrete, matte studio cyclorama | Zero moiré patterns at `720p` |

---

## 3. Grounding & Contact Shadow Specification (Eliminating "Floating" Subjects)

1. **Unified Floor Anchor (`stageBaselineY`):**
   - Standing interiors use `stageBaselineY: 0.72–0.76`; tabletop/counter stages use `0.66–0.70`; wide landscapes use `0.64–0.78`.
   - Characters anchor feet to `stageBaselineY ± 0.04`, scaling subtly by `1 + (y - stageBaselineY) * 1.4` for natural multi-character perspective depth.
2. **Deterministic Contact Shadow Ellipse:**
   - Centered at `(x, baselineY)`: `shadowWidth = objectWidth * 0.62`, `shadowHeight = shadowWidth * 0.14`, `opacity = 0.22` (daylight/studio) down to `0.10` (noir/night), attenuated by altitude (`Math.max(0, 1 - liftPx / 80)`).
   - Suppressed automatically in weightless worlds (`orbital-space`, `env-microscopic-biofield`, `env-underwater-reef`, airborne aircraft/birds).
3. **Directional Light Consistency (`315°` Top-Left Key):**
   - Procedural 2D shadow facets and Three.js `MotionThreeLightingPreset` key azimuths both align to top-left `315°` so hybrid 2D+3D compositions share coherent lighting.

---

## 4. Aspect-Ratio Safe Columns & Mutual-Exclusion Slot Map

### 4.1 Portrait `9:16` (`720×1280` / `1080×1920` — Reels / TikTok / Shorts Safe Architecture)
| Vertical Band (`y %`) | Slot Role | Platform Safe Constraint | Mutual Exclusion Rule |
| :--- | :--- | :--- | :--- |
| `0% – 13%` | Top Platform Chrome Buffer | Mobile notch & app header zone | Sky/ceiling ambiance only |
| `13% – 24%` | Editorial Header / Chapter Slot | Max 2 lines, `>= 42 px` at `1080×1920`, `x: 8%–86%` | Never overlaps hero bounding box |
| `24% – 66%` | Primary Hero Stage | `x: 10%–84%` (right `14%` buffered for platform icons) | Characters, 3D turntable, cutaway, primary 2D action |
| `66% – 79%` | Narration Subtitle / Lower-Third | Max 2 lines, `<= 42 chars/line`, `>= 7:1` contrast scrim | Never co-occupies with comparison table or stamp |
| `79% – 100%` | Bottom Platform Chrome Buffer | Handle, caption & audio ticker overlay zone | Ground texture only — zero vital text or prop labels |

### 4.2 Landscape `16:9` (`1280×720` / `1920×1080` — YouTube / Desktop Safe Architecture)
- Outer safe margin: `6%` horizontal (`x: 6%–94%`), `7%` vertical (`y: 7%–93%`).
- Rule-of-thirds staging: Hero at `x = 34%` or `x = 66%` opposite editorial callouts (`min gap >= 5%` canvas width).
- Centered hero mode: Only when text is confined strictly to top header (`y: 8%–18%`) or bottom subtitle (`y: 82%–91%`).

---

## 5. Reusable Deterministic Set-Dressing Clusters (`PROPOSED`)

| Cluster ID (`PROPOSED`) | Environments | Deterministic Composition (Back → Front) | Target Draw Budget (Unmeasured Estimate) |
| :--- | :--- | :--- | :---: |
| `cluster-pharmacy-counter` | `env-pharmacy-dispensary` | `health-pharmacy-shelf` `[PROPOSED]` + counter + `health-blister-pack` `[PROPOSED]` + `retail-barcode-scanner` `[PROPOSED]` | `< 0.45 ms` |
| `cluster-archival-desk` | `env-archival-broadcast-room`, `archival-desk` | Warm desk + `history-vintage-radio` `[PROPOSED]` + `archive-photo` `[VERIFIED]` + `everyday-lamp` `[VERIFIED]` | `< 0.40 ms` |
| `cluster-kitchen-prep` | `env-home-kitchen` | Tile backsplash + oak counter + `food-cooking-pot` `[PROPOSED]` + `food-bowl` `[VERIFIED]` + `food-warm-mug` `[PROPOSED]` | `< 0.45 ms` |
| `cluster-clean-grid` | `env-clean-energy-yard` | `energy-power-pylon` `[PROPOSED]` + `energy-solar-array` `[PROPOSED]` + `energy-grid-battery` `[PROPOSED]` | `< 0.50 ms` |
| `cluster-classroom-stage` | `env-classroom-hall` | `edu-chalkboard-diagram` `[PROPOSED]` + lectern + `everyday-book` `[VERIFIED]` | `< 0.35 ms` |
| `cluster-market-lane` | `env-market-street` | `community-market-stall` `[PROPOSED]` + `food-produce-basket` `[PROPOSED]` + string bulbs | `< 0.50 ms` |
| `cluster-clinic-consult` | `env-hospital-clinic`, `clinical-lab` | Frosted partition + `health-vitals-monitor` `[PROPOSED]` + exam stool | `< 0.40 ms` |
| `cluster-cyber-vault` | `env-datacenter-vault` | `technology-server` `[VERIFIED]` racks + floor conduit + `cyber-encryption-shield` `[PROPOSED]` | `< 0.45 ms` |
| `cluster-warehouse-bay` | `env-logistics-warehouse` | High-bay racks + `business-parcel-pallet` `[PROPOSED]` + `retail-barcode-scanner` `[PROPOSED]` | `< 0.45 ms` |
| `cluster-boardroom-table` | `env-corporate-boardroom` | Glass skyline wall + conference table + `briefcase` `[VERIFIED]` + `business-ledger-sheet` `[PROPOSED]` | `< 0.40 ms` |

---

## 6. Scene Composition Preset Expansion (Extending `motionSceneComposition.ts`)

Extends the 4 existing presets (`studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`) with **4 additive presets** (`PROPOSED / UNREGISTERED`):

| Proposed Preset ID | Matched Lighting Rig (All Verified in `motionTypes.ts:173–184`) | Background / Grade | Ambient Particles | Ideal Genres |
| :--- | :--- | :--- | :--- | :--- |
| **`warm-domestic`** | `editorial-warm` | Warm matte plaster/paper, `editorial` grade | `dust-motes` (low) | Everyday life, Culinary, Family, Community |
| **`sunlit-nature`** | `sunset-nature` | Atmospheric daylight/golden horizon, `vibrant` grade | `dust-motes` or `none` | Wildlife, Ecology, Agriculture, Travel |
| **`marine-depth`** | `underwater-caustics` | Deep aquatic column, `cinematic` grade | `bubbles` + `water-caustics` | Ocean science, Marine wildlife |
| **`bright-education`** | `architectural-daylight` | Clean crisp classroom/studio, `none` grade | `none` | Classroom explainers, Quizare, Instructional |

---

## 7. Complete Engineering Handoff Contract (Phase 7)

- **Problem Statement:** `drawEnvironmentLayer` (`src/lib/motion/motionNativePrimitives.ts:1415–1760`) currently renders all 12 existing presets in a single composite pass, ignores `MotionEnvironmentConfig.depthPlane` (`motionTypes.ts:345`) and `atmosphereDensity` (`motionTypes.ts:347`), lacks `stageBaselineY` grounding metadata, and covers only 12 generic environments—leaving interiors (pharmacy, kitchen, classroom, boardroom, warehouse, factory) and ecosystems (savanna, forest, underwater reef) unrepresented.
- **Current Capability:** `MotionEnvironmentConfig` already defines `depthPlane`, `horizonRatio`, `atmosphereDensity`, `lightShafts`, `foregroundFraming`, and `timeOfDay`; `motionSceneComposition.ts` provides 4 presets; `motionTypes.ts` provides 11 3D lighting rigs.
- **Exact Limitation:** Single-pass environment draw with zero camera-coupled parallax separation, zero floor-grounding contract, and missing interior/ecosystem presets.
- **Proposed Improvement:**
  1. Wire `cfg.depthPlane` (`'far' | 'mid' | 'fore'`) and `cfg.atmosphereDensity` inside `drawEnvironmentLayer` (`motionNativePrimitives.ts`) with optional `stageBaselineY` metadata per preset.
  2. Roll out new `env-*` presets in two additive waves: Wave 1 (8 core story/golden worlds: `env-pharmacy-dispensary`, `env-home-kitchen`, `env-classroom-hall`, `env-market-street`, `env-city-avenue`, `env-clean-energy-yard`, `env-african-savanna`, `env-civic-plaza`); Wave 2 (remaining 18 worlds).
  3. Enforce `9:16` / `16:9` safe-column slot clamping in `motionProductionCompiler.ts`.
  4. Extend `motionSceneComposition.ts` with the 4 additive composition presets above.
- **Affected Files:** `src/lib/motion/motionTypes.ts`, `src/lib/motion/motionNativePrimitives.ts`, `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/motionSceneComposition.ts`, `src/lib/motion/motionProductionCompiler.ts`, `server/motionAiDirector.ts` (`VALID_ENVIRONMENTS` & prompt list).
- **Dependencies:** Independent of Engineering Phases 4–6; Wave 1 set-dressing clusters gain maximal visual richness once Phase 3 Tier 1 2D assets land, but every environment renders cleanly standalone using procedural architecture.
- **Backward Compatibility:** Strictly additive; all 12 legacy `MotionEnvironmentPreset` IDs remain valid and deterministic for existing saved projects.
- **Performance Implications (Target Design Estimate — Unmeasured):** Target `<= 0.70 ms/frame` total across all 3 planes at `1920×1080`; cap offscreen shadow blurs at `<= 16 px`; zero `Math.random()`.
- **Security / Licensing:** 100% original procedural Canvas 2D geometry; zero external image fetches.
- **Regression Tests Required:** Deterministic frame parity tests across Preview, Browser WebM, and Server Chromium MP4 for Wave 1 environments in both `16:9` and `9:16`; Visual QA checks confirming zero `TEXT_FOCAL_COLLISION` or `SAFE_AREA_VIOLATION` warnings.
- **Visual Acceptance Criteria:** Side-by-side PNG inspection at `1280×720` and `1080×1920` confirming distinct 3-plane parallax motion, grounded contact shadows on `stageBaselineY`, clean contrast behind headlines/captions, and zero edge clipping.
- **Priority:** **P1** | **Estimated Complexity:** **Large (L)** (Wave 1 scoped to Medium `M`).
