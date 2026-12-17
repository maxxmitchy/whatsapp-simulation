# Phase 7 — Set Dressing, Grounding, Safe-Column & Lighting Composition Guide

**Companion To:** `PHASE_07_ENVIRONMENT_LIBRARY.md`  
**Existing Foundations Extended (Do Not Duplicate):**
- `src/lib/motion/motionTypes.ts`: `MotionEnvironmentConfig` (`horizonRatio`, `depthPlane`, `lightShafts`, `foregroundFraming`, `ambientMotion`, `atmosphereDensity`, `timeOfDay`).
- `src/lib/motion/motionSceneComposition.ts`: 4 existing scene composition presets (`studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`).
- `src/lib/motion/motionTypes.ts`: 11 existing `MotionThreeLightingPreset` rigs.

---

## 1. The Three-Plane Depth & Parallax Contract

To give 2D/2.5D and hybrid 3D scenes believable spatial depth without heavy GPU cost, every environment separates into three deterministic depth layers driven by camera motion `(camX, camY, camZoom)`:

| Plane | `depthPlane` Value | Parallax Multiplier | Alpha / Contrast Ceiling | Allowed Elements |
| :--- | :--- | :---: | :---: | :--- |
| **Far Plane** | `'far'` | `0.15×` pan / `0.25×` zoom | Max local contrast `35%` (haze softened) | Sky dome, distant mountains/skyline, window exterior, deep space, atmospheric gradient |
| **Mid Plane** | `'mid'` | `0.55×` pan / `0.70×` zoom | Max local contrast `65%` | Walls, counters, shelves, street facades, floor plane (`horizonRatio`), grounded props & characters |
| **Hero Plane** | *(scene focal layers)* | `1.00×` pan / `1.00×` zoom | Full `100%` contrast | Named characters, primary 2D/3D hero objects, cutaway diagrams, active interactions |
| **Fore Plane** | `'fore'` | `1.18×` pan / `1.15×` zoom | Outer `10%` margins only; soft opacity `0.25–0.55` | Window edge, leaf silhouette, desk corner, subtle vignette framing (never occludes hero or text) |

---

## 2. Grounding & Contact Shadow Specification (Eliminating "Floating" Subjects)

One of the clearest telltale signs of amateur motion graphics is characters or products floating over backgrounds. Every staged scene must obey three deterministic grounding rules:

1. **Unified Floor Anchor (`baselineY`):**
   - Environment declares a normalized floor/table staging line `stageBaselineY` (e.g., `0.72` for standing interiors, `0.68` for tabletop/counter scenes, `0.78` for wide landscapes).
   - Standing characters anchor their feet to `stageBaselineY ± 0.04` (slight depth offset for front/back group members, scaling character height by `1 + (y - stageBaselineY) * 1.4` for natural perspective).
   - Tabletop hero props (`food-cooking-pot`, `health-blister-pack`, `history-vintage-radio`, `product-phone`) anchor their base directly onto the counter plane `counterY`.
2. **Deterministic Contact Shadow Ellipse:**
   - Beneath every grounded character or opaque 2D/3D object resting on a floor/counter, draw an elliptical radial gradient shadow centered at `(x, baselineY)`:
     - `shadowWidth = objectWidth * 0.62`, `shadowHeight = shadowWidth * 0.14`
     - `opacity = 0.22` (bright daylight/studio) down to `0.10` (dark noir/night), modulated inversely by airborne altitude (`opacity * Math.max(0, 1 - liftPx / 80)`).
   - Ground shadows are suppressed automatically for weightless/floating contexts (`env-orbital-space`, `env-microscopic-biofield`, `env-underwater-reef`, flying aircraft/birds).
3. **Directional Light Consistency (2D + 3D Match):**
   - Standardize primary key-light azimuth to **top-left (`315°`)** across both procedural 2D shading facets and Three.js `MotionThreeLightingPreset` rigs so a 2D character standing beside a 3D product shares identical light direction.

---

## 3. Aspect-Ratio Safe Columns & Mutual-Exclusion Slot Map

Directly addresses `DEF-006` (Overlay/Focal Collisions) and `DEF-017` (9:16 Portrait Legibility) across both target formats:

### 3.1 Portrait `9:16` (`1080×1920` — Instagram Reels / TikTok Safe Architecture)
| Vertical Band (`y %` of height) | Slot Role | Platform / Safe Constraint | Strict Mutual Exclusion Rule |
| :--- | :--- | :--- | :--- |
| `0% – 13%` | **Top Platform Chrome Buffer** | Avoid critical text/faces (Instagram/TikTok header & notch) | Ambient environment sky/ceiling only |
| `13% – 24%` | **Editorial Header / Chapter Slot** | Max 2 lines, `>= 42 px` bold, `x: 8%–86%` | Never overlaps hero focal bounding box |
| `24% – 66%` | **Primary Hero Stage** | Center-weighted `x: 10%–84%` (right `14%` buffered for Reels like/comment icons!) | Characters, 3D turntable, cutaway, or primary 2D action |
| `66% – 79%` | **Narration Subtitle / Lower-Third Slot** | Max 2 lines, `<= 42 chars/line`, high-contrast pill/scrim (`>= 7:1` WCAG AAA) | Never co-occupies with comparison table or stamp |
| `79% – 100%` | **Bottom Platform Chrome Buffer** | Reels/TikTok caption, handle, and audio ticker overlay zone | Grounded floor/table texture only — **zero vital text or prop labels** |

### 3.2 Landscape `16:9` (`1920×1080` / `1280×720` — YouTube / Desktop Safe Architecture)
- **Outer Safe Margin:** `6%` horizontal (`x: 6%–94%`), `7%` vertical (`y: 7%–93%`).
- **Rule-of-Thirds Staging:** Place hero character/3D object at `x = 34%` or `x = 66%` when paired with an editorial callout column on the opposite third (`min gap >= 5%` canvas width).
- **Centered Hero Mode:** Reserved for `hero-hook`, `product-turntable`, `cutaway-cross-section`, and `cinematic-finale` when `onScreenText` is confined exclusively to top header (`y: 8%–18%`) or bottom subtitle (`y: 82%–91%`).

---

## 4. Reusable Set-Dressing Prop Clusters

Rather than asking the AI Director to manually place 10 tiny objects per scene (which creates clutter and QA collisions), define **8 deterministic set-dressing clusters** composed strictly of verified or Tier-1 proposed assets:

| Cluster ID (`PROPOSED`) | Environments | Deterministic Composition (Back → Front) | Max Draw Overhead |
| :--- | :--- | :--- | :---: |
| `cluster-pharmacy-counter` | `env-pharmacy-dispensary` | Backlit shelf silhouette + counter ledge + `health-blister-pack` + `retail-barcode-scanner` | `< 0.45 ms` |
| `cluster-archival-desk` | `env-archival-broadcast-room`, `archival-desk` | Warm desk surface + `history-vintage-radio` + angled `archive-photo` + brass lamp glow | `< 0.40 ms` |
| `cluster-kitchen-prep` | `env-home-kitchen` | Tile backsplash + butcher-block counter + `food-cooking-pot` + `food-produce-basket` | `< 0.45 ms` |
| `cluster-clean-grid` | `env-clean-energy-yard` | Distant `energy-power-pylon` + midground `energy-solar-array` + `energy-grid-battery` | `< 0.50 ms` |
| `cluster-classroom-stage` | `env-classroom-hall` | `edu-chalkboard-diagram` + lectern edge + `everyday-book` stack | `< 0.35 ms` |
| `cluster-market-lane` | `env-market-street` | Twin `community-market-stall` awnings + `food-produce-basket` + warm hanging bulbs | `< 0.50 ms` |
| `cluster-clinic-consult` | `env-hospital-clinic`, `clinical-lab` | Frosted wall + `health-vitals-monitor` + examination table edge | `< 0.40 ms` |
| `cluster-cyber-vault` | `env-datacenter-vault` | Perspective server racks (`technology-server`) + floor conduit glow + `cyber-encryption-shield` | `< 0.45 ms` |

---

## 5. Scene Composition Preset Expansion (Extending `motionSceneComposition.ts`)

`src/lib/motion/motionSceneComposition.ts` currently implements **4** presets (`studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`). Propose **4 additive presets** (`PROPOSED / UNREGISTERED`) to give warm human, natural, educational, and energetic genres equal polish:

| Proposed Preset ID | Matched Lighting Rig (All Verified in `main`) | Background / Color Grade | Ambient Particle Default | Ideal Genres |
| :--- | :--- | :--- | :--- | :--- |
| **`warm-domestic`** | `editorial-warm` | Warm matte paper/plaster, `editorial` grade | `dust-motes` (low density) | Everyday life, Culinary, Family, Community |
| **`sunlit-nature`** | `sunset-nature` | Atmospheric daylight/golden horizon, `vibrant` grade | `dust-motes` or `none` | Wildlife, Ecology, Agriculture, Travel |
| **`marine-depth`** | `underwater-caustics` | Deep aquatic column, `cinematic` grade | `bubbles` + `water-caustics` | Ocean science, Marine wildlife |
| **`bright-education`** | `architectural-daylight` | Clean crisp studio/classroom, `none` grade | `none` | Classroom explainers, Quizare, Children's learning |

---

## 6. Engineering Handoff Specification (Phase 7)

- **Problem:** Existing 12 environments are flat single-plane gradients without floor grounding, prop mount planes, or aspect-safe vertical slot separation, causing floating characters and text/focal collisions.
- **Relevant Files:** `src/lib/motion/motionTypes.ts`, `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/motionSceneComposition.ts`, `src/lib/motion/motionProductionCompiler.ts`, `server/motionAiDirector.ts`.
- **Implementation Approach:**
  1. Keep all 12 legacy `MotionEnvironmentPreset` IDs working identically for saved projects; upgrade their internal draw routines incrementally to support `depthPlane` parallax and `stageBaselineY` metadata.
  2. Roll out new `env-*` presets in two waves: Wave 1 (8 highest-leverage worlds for curated stories & 12 golden genres: `env-pharmacy-dispensary`, `env-home-kitchen`, `env-classroom-hall`, `env-market-street`, `env-city-avenue`, `env-clean-energy-yard`, `env-african-savanna`, `env-civic-plaza`); Wave 2 (remaining 16 worlds).
  3. Enforce `9:16` / `16:9` safe-column slot clamping inside `motionProductionCompiler.ts` before layer emission.
- **Backward Compatibility:** Strictly additive; existing saved projects without `stageBaselineY` or new `env-*` IDs render unchanged.
- **Performance Implications:** Total environment draw budget capped at `<= 0.7 ms/frame` at `1920×1080` across all 3 planes combined; zero offscreen shadow blurs larger than `16 px`.
- **Regression Tests Required:** Add visual parity tests verifying `env-*` presets render identically across Preview, WebM, and Server MP4 with zero `TEXT_FOCAL_COLLISION` or `SAFE_AREA_VIOLATION` warnings in both `16:9` and `9:16`.
- **Priority:** **P1** | **Estimated Complexity:** **Large (L)** (Wave 1 scoped to Medium `M` for the 7-day milestone).
