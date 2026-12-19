# Motion Studio — Creative Production Engineering Blueprints

> **Document role:** Consolidated creative-production engineering specification and handoff package for the Motion Studio single-prompt multi-scene production roadmap.  
> **Repository:** `maxxmitchy/whatsapp-simulation` (`main` branch)  
> **Authoritative architecture & roadmap:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md` (19 December 2026 checkpoint, including single-prompt production scope and squash merge `816ee39f8c8e15bb7c7cf2f8816b8ec2b9a73acb`)  
> **Scope boundary:** Creative and technical design specification only. No production code, schemas, canonical registries, story catalog entries, manifests, or asset approval statuses were modified by this deliverable.

---

## 0. Status Taxonomy & Live Repository Audit Baseline

Every capability, identifier, schema field, and asset referenced in this document is explicitly classified using the following status vocabulary:

| Status Tag | Meaning |
|---|---|
| **Existing** | Verified directly in current `main` source files and wired through schema/compiler/renderer paths. |
| **Experimental** | Present in `main` source or ingested manifests, but gated, pending human review, or not yet production-certified. |
| **Proposed** | Creative/engineering specification recommended by this document; **not** implemented or registered. |
| **Unverified** | Referenced by source or roadmap, but could not be independently verified in this workspace snapshot. |
| **Unsupported** | Not currently supported by the codebase, renderer, or export pipeline. |

### 0.1 Verified Current Repository Baseline (Audited 19 December 2026)

Re-audited directly against current `main` source files (superseding earlier baseline counts in older roadmap sections):

| Subsystem | Exact Repository Path | Verified Current State | Status |
|---|---|---|---|
| Canonical Asset Registry | `src/lib/motion/assetRegistry.ts` | **68** registered entries: **52** 2D illustrations (all `available`, `aiSelectable: true`) and **16** 3D entries (**15** native `available`, **1** GLTF `nih3d-kidney-glomerulus-ftu` `experimental`). **7** of 16 3D entries are `aiSelectable: true` (`silicon-wafer`, `data-towers`, `product-phone`, `medical-molecule`, `orbital-satellite`, `architectural-monument`, `industrial-turbine`). Deterministic Canvas 2D `approximation` fallbacks exist for those 7 plus `terrain-map`, `globe`, and `product-headphones-over-ear`; 6 entries remain `unavailable` fallback. | **Existing** |
| Core Project & Layer Schema | `src/lib/motion/motionTypes.ts` | `MotionProjectSchema` (`schemaVersion: 1`, max `40` scenes, max `80` layers/scene, max `16` audio tracks). **23** `MotionLayerKind` values, **20** `MotionEnvironmentPreset` values (12 original + 8 added in PR #35), **15** `MotionSceneBackgroundKind`, **15** `MotionThreePrimitive`, **11** `MotionThreeLightingPreset`, **12** `MotionTransitionType`, **13** `MotionParticleStyle`, **8** `MotionTextRevealMode`, **17** `MotionCharacterPose`, **11** `MotionCharacterExpression`, **4** `MotionCharacterStyle`, **7** character props, **8** serializable `MotionThreeAnimationBehavior` types, **23** `MotionTrackProperty` values. | **Existing** |
| AI Director & Storyboard Schema | `src/lib/motion/motionAiTypes.ts`, `server/motionAiDirector.ts` | `MotionAiBriefSchema` (`durationSec` `15..180`, `visualVariationSeed`, `recentVisualFingerprints[14]`), `MotionAiStoryboardSchema` (`5..24` scenes, `productionBible`, `creativeVision`), `MotionAiScenePlanSchema` (`3,000..35,000 ms`, up to `8` `beats`, `8` `archetype` values, `8` `visualModality` values, `continuesLocationFromPrev`, `heroObjectId`, `lightingPreset`, `compositionLayout`, `particleSignature`). `MotionAiJobManager` is an in-memory `Map` (not durable across restarts). **Note:** `server/motionAiDirector.ts:21` imports `../src/lib/motion/motionDiversityScorer`, which is missing in this workspace snapshot. | **Existing** / **Unverified** (missing `motionDiversityScorer.ts` in snapshot) |
| Style & Story Libraries | `src/lib/motion/motionStyles.ts`, `src/lib/motion/motionStoryCatalog.ts`, `src/lib/motion/motionCreativeBlocks.ts`, `src/lib/motion/motionSceneComposition.ts` | **11** visual styles (`MOTION_STYLE_LIBRARY`), **20** curated stories (`MOTION_CURATED_STORIES` — preserved untouched), **8** creative blocks, **4** scene compositions (`studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`), **12** 3D starter collection entries (`motionThreeStarterCollection.ts`), **5** canonical character profiles (`motionCharacterProfiles.ts`). | **Existing** |
| Character Choreography & 2D/2.5D Renderer | `src/lib/motion/motionCharacterChoreography.ts`, `src/lib/motion/motionNativePrimitives.ts`, `src/lib/motion/motionCanvasEngine.ts` | Deterministic single-character (`evaluateCharacterChoreography`) and two-character handoff (`evaluatePairedCharacterChoreography` via `interactionGroupId` + `giver`/`receiver`). Canvas engine supports `parallaxDepth`, `secondaryMotion`, 20 procedural environments, 52 cutouts, cutaway/gauge/caliper/timeline-ribbon/evidence-card/stamp/light-cone primitives, and sanitized inline SVG caching. | **Existing** |
| Native 3D, GLTF & HDRI Governance | `src/lib/motion/motionThreeRenderer.ts`, `src/lib/motion/motionGltfAssets.ts`, `src/lib/motion/motionGltfManifest.ts`, `src/lib/motion/motionHdriManifest.ts`, `src/lib/motion/motionReviewPreview.ts`, `public/assets/motion/attribution-ledger.json` | Each `object-3d` / `map-3d` layer renders in an isolated `THREE.Scene` using `THREE.PerspectiveCamera` (no `OrthographicCamera`, no shared multi-entity 3D scene graph). **8** ingested external assets (`nih3d-kidney-glomerulus-ftu`, `polyhaven-camera-01`, `polyhaven-industrial-microscope`, plus 5 Poly Haven HDRIs) are **all `reviewStatus: "pending"`** and fail-closed on production/AI paths. Non-production preview is isolated via unforgeable `WeakSet` session stripped from production `dist/`. | **Existing** / **Experimental** (8 external assets pending human sign-off) |
| Production Compiler | `src/lib/motion/motionProductionCompiler.ts` | Compiles `MotionAiStoryboard` → `MotionProject` (`schemaVersion: 1`), densifies beats via `ensureSceneBeats`, places layers with `pickCollisionFreeSlot`, builds beat camera tracks, and writes `soundCues` metadata. **Critical gaps:** sets `audioTracks: []` (no narration/music/SFX synthesis or resolution), ignores `continuesLocationFromPrev` and `heroObjectId` during layer compilation, and compiles 1 scene = 1 layer stack rather than explicit multi-shot cuts with independent shot cameras. | **Existing** (partial) |
| Visual QA & Export Pipeline | `src/lib/motion/motionVisualQa.ts`, `src/lib/motion/motionVideoExporter.ts`, `server/motionServerRenderer.ts`, `server/motionChromiumRenderer.ts`, `server/motionLimits.ts` | **24** automated QA issue codes in `motionVisualQa.ts`. Browser WebM export (`mediabunny` + WebCodecs) and server MP4 export (headless Chromium + FFmpeg H.264 `yuv420p`; SVG fallback rejects 14 renderer-only layer kinds). Server limits: max `300,000 ms` (5 min), `9,000` frames, `1920×1080×3600` (`7.46B`) pixel budget (a 164 s `720×1280 @ 30 fps` video uses `4.53B` pixels = `60.7%` of budget). | **Existing** |
| Isometric World / Multi-Entity 3D Scene Graph / Audio TTS Pipeline | *(none yet)* | No orthographic isometric camera, no shared multi-entity 3D world scene graph or parent-child rig hierarchy, no modular terrain/water/season world state, no TTS narration or SFX/music audio synthesis pipeline, no durable resumable multi-stage orchestration job store. | **Unsupported** |

---

## Deliverable 1 — Three Complete Golden Production Blueprints

These three blueprints correspond directly to the three reference vertical production tracks established in `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md` (`720×1280`, `30 fps`, long-form coherent multi-scene stories from a single prompt). Every scene duration and shot duration is mathematically reconciled to the millisecond, every asset is explicitly tagged `Existing` or `Proposed`, and every blueprint is designed to become a permanent golden test fixture once its required capabilities are implemented.

---

### Blueprint 1 — Illustrated Storytelling & Animated Explainer
#### *"The Last Mile of Cold: How Solar Ice Keeps Rural Vaccines Alive Without a Power Grid"*

#### A. Production Brief
- **Single natural-language input prompt:**
  > *"Create a 2.5-minute vertical animated explainer telling the story of Nurse Amara at a remote off-grid rural clinic, explaining why standard vaccine refrigerators fail when rural power grids go dark, how solar direct-drive phase-change ice-bank refrigerators solve the problem without fragile lead-acid batteries, and how a last-mile carrier relay protects doses through three days of monsoon clouds. Use warm editorial illustrated storytelling with expressive characters, clean technical cutaways, clear comparisons, and readable mobile captions."*
- **Production title:** `The Last Mile of Cold: How Solar Ice Keeps Rural Vaccines Alive`
- **Intended audience:** General curious viewers, public-health communicators, NGO/infrastructure educators on mobile platforms.
- **Narrative objective:** Transform an invisible cold-chain engineering challenge into a vivid human-centered story that explains the thermal physics of phase-change solar direct-drive refrigeration clearly and accurately.
- **Genre & tone:** Character-led illustrated explainer / human-centered engineering documentary. Warm, lucid, respectful, grounded—never juvenile cartoon slapstick, never cold corporate slideshow.
- **Target duration:** `150.0 s` (`150,000 ms` exactly across 10 scenes and 31 shots).
- **Aspect ratio & resolution:** `9:16` vertical (`720×1280` primary golden fixture; `16:9` `1280×720` secondary layout variant).
- **Frame rate:** `30 fps` (`4,500` frames total; pixel workload = `720 × 1280 × 4500 = 4.147B`, `55.6%` of `MAX_SERVER_MOTION_PIXEL_BUDGET`).
- **Visual direction:** Warm textured 2.5D editorial illustration (`Existing` style anchor: `cinematic-illustrated-realism` blended `0.30` with `flat-storybook-geometric`), soft gouache/paper grain, crisp linework for technical cutaway inserts, 3-plane FG/MG/BG parallax, high-contrast mobile-safe typography.
- **Audio direction:** Warm documentary female narrator (`-16 LUFS` integrated, crisp pacing ~145 WPM with intentional 0.4–0.8 s visual breathing pauses), gentle acoustic marimba + warm string pad bed ducked `-14 dB` under narration, motivated foley/SFX (power relay click, rain patter, thermal ice crackle, carrier latch click, gentle clinical chime).

#### B. Visual Bible
- **Color Palette:**
  - Deep Clinic Dusk Navy: `#132238` (night/outage shadows, high-contrast caption backing)
  - Warm Laterite Earth: `#C46A3B` (rural road, roof accents, narrative warmth)
  - Cold-Chain Ice Cyan: `#38BDF8` (safe `2–8 °C` thermal zone, ice-bank coolant)
  - Solar Amber Gold: `#F59E0B` (sunlight, PV energy flow, morning payoff)
  - Warning Thermal Coral: `#EF4444` (spoilage zone `> 8 °C` or `< 0 °C` freeze risk)
  - Editorial Paper Cream: `#F5EFE4` (cutaway/comparison/diagram canvas background)
  - Ink Charcoal: `#18202C` (primary dark ink & light-canvas headline text)
- **Visual Language:** Hand-crafted 2.5D layered vector illustration with subtle paper grain (`grain: 0.14`). Humans and lived environments use rounded organic shapes with warm rim lighting; technical cutaways switch to crisp high-contrast cream-paper engineering plates (`#F5EFE4`) with ruled calipers and color-coded thermal bands so the viewer immediately distinguishes *story world* from *mechanism explanation*.
- **Lighting Direction:** Warm golden-hour side key (`35°` left) for outdoor/morning scenes; cool indigo ambient + localized warm lantern/flashlight pool (`light-cone`) for outage/monsoon scenes; flat shadowless studio illumination for clean cutaway and comparison plates.
- **Materials & Textures:** Soft matte paper tooth on skies/walls (`Existing` `paper` / `film-dust` overlay at low opacity), specular glass reflection strips on vials and solar panels, metallic brushed slate on refrigerator chassis.
- **Camera Language:** Deliberate 2.5D multi-plane parallax (`far: 0.30`, `mid: 1.0`, `fore: 1.32`). Establish locations wide (`zoom 0.96→1.02`), push gently to medium (`1.0→1.12`) on human decisions, punch cleanly to insert/close-up (`1.15→1.30`) on thermometers, vials, and ice-bank valves, and use static locked frames (`settle`) during 3-column comparisons so eyes can read cleanly.
- **Character Identities (Canonical Continuity Records):**
  1. `char-amara` (`Proposed` canonical sheet built on `Existing` `MotionCharacterConfig` / `clinical-professional`): **Nurse Amara**, rural clinic lead. `style: 'minimal-editorial'`, `wardrobe: 'lab-coat'`, `hairStyle: 'headwrap'`, `bodyType: 'average'`, `skinColor: '#7C4A2D'`, `primaryColor: '#F8FAFC'` (crisp white coat), `secondaryColor: '#0F766E'` (deep teal scrub collar & headwrap), `accentColor: '#F59E0B'` (amber clip-on badge), `identitySeed: 4107`. Signature props: `clipboard`, `flashlight`, `proposed:prop-vaccine-vial-tray`, `proposed:prop-digital-thermometer`.
  2. `char-kofi` (`Proposed` canonical sheet built on `Existing` `field-worker`): **Kofi**, district cold-chain courier. `style: 'minimal-editorial'`, `wardrobe: 'workwear'`, `hairStyle: 'short'`, `bodyType: 'broad'`, `skinColor: '#6B3E26'`, `primaryColor: '#1E3A5F'` (navy field vest), `secondaryColor: '#D97706'` (high-vis ochre stripe), `accentColor: '#38BDF8'` (cold-chain patch), `identitySeed: 8219`. Signature props: `parcel` (`Existing` mapped to insulated vaccine carrier) / `proposed:prop-vaccine-carrier-box`.
  3. `char-mother-ada` (`Proposed` canonical sheet built on `Existing` `community-member`): **Ada** (parent holding child in Scene 9). `style: 'minimal-editorial'`, `wardrobe: 'traditional'`, `hairStyle: 'curly'`, `bodyType: 'average'`, `skinColor: '#8D5534'`, `primaryColor: '#B45309'`, `secondaryColor: '#FEF3C7'`, `identitySeed: 6302`.
- **Object Identities:**
  - `obj-sdd-fridge`: White upright Solar Direct-Drive refrigerator (`1.65 m` proportional height, teal top fascia band, front digital `4.2 °C` LED readout, copper-trimmed rooftop PV cable entry). Must look identical in Scenes 1, 3, 5, 8, 9.
  - `obj-carrier-box`: Hard-shell sky-blue insulated vaccine carrier with dark navy latches and temperature strip (`2–8 °C`). Identical across Scenes 6 and 9.
- **Environment Identities:**
  - `env-kora-clinic-interior`: Single-room rural health post with plaster ochre-cream wall, wooden exam table right, SDD refrigerator left-center, louvered window back-center showing valley ridge and solar roof angle.
  - `env-kora-valley-road`: Red laterite track winding from regional depot town through terraced hills and palm/acacia trees to the hilltop clinic.
- **Continuity Constraints:** Amara's teal headwrap, white coat, amber badge, and `identitySeed: 4107` never drift across Scenes 1, 3, 6, 8, 9, 10. Window weather outside the clinic matches narrative state (dusk clear S1 → sunlit S3 → monsoon rain S8 → bright post-rain morning S9). Safe temperature band is consistently `#38BDF8` (`2 °C – 8 °C`) and danger is `#EF4444` across every diagram, gauge, and thermometer.

#### C. Scene & Shot Breakdown (Exact Total = `150,000 ms`)

##### Scene `B1-S1` — Opening Hook: When the Grid Drops at Dusk (`0 ms – 14,000 ms`, Duration: `14,000 ms`)
- **Purpose:** Emotional & technical hook in first 3 seconds; establish stakes immediately.
- **Location / Environment:** `env-kora-clinic-interior` (`Existing` `hospital-room` extended with dusk window + clinic props).
- **Characters & Objects:** `char-amara`, `obj-sdd-fridge` (conventional AC fridge failing in hook comparison), overhead bulb, wall breaker.
- **Visual Composition:** Darkening dusk interior with single warm ceiling lamp snapping off at `1,600 ms`, immediately shifting visual focus to red rising thermometer glow.
- **Lighting:** Warm tungsten indoor → instant blackout to deep dusk navy `#132238` + flashlight `light-cone`.
- **Transitions:** In: `none` (`0 ms`); Out: `wipe-left` (`450 ms`) to map corridor.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S1-SH1` | `0–4,500 ms` (`4,500 ms`) | **Establish / Hook** · Wide interior, eye-level | Static `0–1,400 ms`, then crisp `punch-in` `zoom 1.0→1.10` (`1,600–2,400 ms`) on power drop | Amara right-mid (`x:62%`), clinic fridge left-mid (`x:34%`), overhead lamp top-center | `Existing`: `environment:hospital-room`, `character` (`char-amara`), `light-cone:vertical-shaft`; `Proposed`: `prop-clinic-fridge-ac`, `env-window-dusk` | `0–1,500 ms`: Amara checks clipboard (`pose:inspect`, `expr:focused`). At `1,600 ms` lamp flickers twice (`opacity` stepped keyframes) and cuts off; Amara turns toward fridge (`pose:alert`, `expr:concerned`). | Lamp warm cone collapses; cool blue dusk spill enters window. | **Narration:** *"At seven-twelve PM, the village power line goes silent—and inside this clinic, four hundred vaccine doses begin to warm."*<br>**Subs:** `[200..2200]` "At 7:12 PM, the village power line goes silent." / `[2300..4400]` "Four hundred vaccine doses begin to warm." | Soft marimba pulse stops abruptly at `1,600 ms`; `SFX` relay clack + low sub `bass-hit` at `1,600 ms`. | Amara's coat/headwrap matches Bible; blackout reads unambiguously on 720p mobile without crushing Amara's silhouette below 3:1 contrast. |
| `B1-S1-SH2` | `4,500–9,000 ms` (`4,500 ms`) | **Detail / Escalate** · Close-up insert on fridge thermometer & vials | Slow `push-in` `zoom 1.0→1.14` centered on digital readout | Thermometer display upper-center (`y:36%`), frost-beaded vial rack lower-mid (`y:62%`) | `Existing`: `gauge:dial`, `counter`, `illustration:medical-capsule`; `Proposed`: `prop-vaccine-vial-tray`, `prop-digital-thermometer` | Temperature counter animates `4.1 °C → 9.4 °C` (`4,800–8,600 ms`); status LED transitions cyan `#38BDF8` → coral `#EF4444` at `7,200 ms` (`8.0 °C` threshold cross). | Subtle condensation droplets bead downward (`proposed:fx-condensation`); red warning glow pulses once at `7,200 ms`. | **Narration:** *"Most childhood vaccines live on a razor's edge: strictly between two and eight degrees Celsius."*<br>**Subs:** `[4600..6800]` "Vaccines survive on a razor's edge:" / `[6900..8900]` "strictly between 2°C and 8°C." | Tense low cello drone enters `4,700 ms`; soft clinical warning `radar-ping` at `7,200 ms`. | `2–8 °C` cyan band and `>8 °C` coral danger band establish color grammar reused in Scenes 4, 5, 7, 8. |
| `B1-S1-SH3` | `9,000–14,000 ms` (`5,000 ms`) | **Reveal / Title Hook** · Medium close-up on Amara with flashlight | `reframe-up` (`camY +24→0`) revealing clean title space above Amara | Amara lower-middle (`x:50%, y:58%`), bold kinetic title card upper-third (`y:20%`) | `Existing`: `character` (`char-amara`, `prop:flashlight`), `light-cone:flashlight`, `text` (`revealMode:word`) | Amara aims flashlight toward fridge door (`pose:inspect`, `expr:determined`); title *"THE LAST MILE OF COLD"* reveals word-by-word (`9,600–11,400 ms`). | Dust motes (`Existing` `particles:dust-motes`, low count `18`) drift through flashlight beam. | **Narration:** *"Without steady electricity, keeping that narrow window alive becomes an engineering race against heat."*<br>**Subs:** `[9200..11500]` "Without steady power, keeping that window alive" / `[11600..13800]` "is an engineering race against heat." | Rhythmic muted percussion enters `10,000 ms`; `whoosh` into Scene 2 wipe at `13,600 ms`. | Title clears top safe margin (`>= 10%` top) and never overlaps Amara's head; flashlight beam originates from Amara's grip anchor. |

##### Scene `B1-S2` — Problem Scale: The Off-Grid Cold-Chain Gap (`14,000 ms – 29,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Zoom out from one clinic to global/regional infrastructure context using geography + explanatory data graphics.
- **Location / Environment:** Stylized editorial map + clean cream-paper data plate (`#F5EFE4`).
- **Characters & Objects:** Regional supply corridor pins, cold-chain truck → motorbike → foot-path relay icons.
- **Visual Composition:** Progressive geographic route reveal (`west-africa` stylized corridor) transitioning to clean thermal danger-band diagram.
- **Lighting:** Editorial warm archival daylight on map, shadowless clean plate on diagram.
- **Transitions:** In: `wipe-left` (`450 ms`); Out: `match-dissolve` (`500 ms`) into Scene 3 clinic window.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S2-SH1` | `14,000–19,000 ms` (`5,000 ms`) | **Establish Geography** · Overhead stylized corridor map | Gentle `push-in` `zoom 0.96→1.08` following route curve | Map occupies middle `62%` of vertical frame (`y:18%–80%`), progressive 3-node route (Port → District Hub → Kora Ridge) | `Existing`: `map-2d` (`region:west-africa`, `style:editorial-flat`), `illustration:cargo-ship`, `illustration:vehicle-car`; `Proposed`: `illust-motorbike-courier` | Route segment 1 draws `14,300–16,000 ms`, segment 2 draws `16,000–17,600 ms`, final rural ridge pin pulses at `17,800 ms` (progressive pin labels, max 3 visible). | Subtle pulsing radar ring on final Kora Ridge pin. | **Narration:** *"A vaccine can cross oceans in refrigerated cargo holds, only to lose potency in the final forty kilometers."*<br>**Subs:** `[14200..16600]` "Vaccines cross oceans in refrigerated holds—" / `[16700..18900]` "only to fail in the final 40 kilometers." | Steady documentary pulse bed (`-15 dB`); soft `paper-flip` at `14,200 ms`, `radar-ping` at `17,800 ms`. | Zero map label overlap (`MAP_LEGIBILITY_RISK` clean); no more than 3 pins shown simultaneously. |
| `B1-S2-SH2` | `19,000–24,000 ms` (`5,000 ms`) | **Diagram / Explain** · Flat editorial thermal-band diagram | Static locked `settle` (`zoom 1.0`) for instant mobile readability | Vertical thermometer bar centered (`x:38%`), 3 annotated zones right (`x:66%`): Freeze `<0 °C`, Safe `2–8 °C`, Heat `>8 °C` | `Existing`: `cutaway` (`orientation:vertical`, 3 strata), `caliper`, `text`; `Proposed`: `diagram-thermal-window-plate` | Safe cyan zone (`2–8 °C`) highlights while upper red (heat) and lower violet-blue (freeze) zones pulse warning icons; source footnote *"Illustrative WHO PQS thermal band (2–8 °C)"* sits cleanly above subtitle safe area. | Gentle shimmer sweep inside `2–8 °C` cyan band. | **Narration:** *"Both heat and accidental freezing ruin liquid vaccines permanently—once spoiled, a vial looks identical to a safe one."*<br>**Subs:** `[19200..21600]` "Both heat and accidental freezing ruin vaccines." / `[21700..23900]` "Once spoiled, a vial looks identical." | Soft `typewriter` tick as each zone label pops (`19,500`, `20,600`, `21,800 ms`). | Quantitative graphic includes explicit unit (`°C`) and source note (`UNSUPPORTED_QUANTITATIVE_GRAPHIC` clean). |
| `B1-S2-SH3` | `24,000–29,000 ms` (`5,000 ms`) | **Contrast / Bridge** · Medium split-card beat | `pan-right` micro-drift (`camX -16→+16`) | Upper card: `"Grid Outage: 8–14 hrs/day"` (`#EF4444` accent); Lower card: `"Required Cold Hold: 72+ hrs"` (`#38BDF8` accent) | `Existing`: `shape:callout-box`, `gauge:resource-bar`, `illustration:storm-cloud` | Top bar drains from `100%→18%` (`24,400–26,400 ms`); bottom bar fills cyan to `72h` target (`26,500–28,400 ms`). | Subtle glow lock when `72h` bar reaches target. | **Narration:** *"Where grid electricity flickers out for hours—or days—a rural clinic needs a fridge that stores cold itself."*<br>**Subs:** `[24200..26500]` "Where grid power drops for hours or days," / `[26600..28800]` "a clinic needs a fridge that stores cold itself." | Warm chord swell at `26,500 ms` signaling solution turn. | Cards preserve `>= 36 px` vertical separation; contrast ratio `>= 7:1`. |

##### Scene `B1-S3` — Introducing the Protagonist & Her Workspace (`29,000 ms – 44,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Ground the engineering solution in Nurse Amara's real routine; introduce `obj-sdd-fridge` in morning daylight.
- **Location / Environment:** `env-kora-clinic-interior` (daylight state, blue sky & rooftop PV array visible through window).
- **Characters & Objects:** `char-amara`, `obj-sdd-fridge`, clinic logbook on wooden desk.
- **Visual Composition:** Warm sunlit interior; diagonal window light shafts anchor the eye from rooftop solar cable down to the white SDD cabinet.
- **Lighting:** Morning daylight (`timeOfDay: 'day'`, golden key from upper-left window).
- **Transitions:** In: `match-dissolve` (`500 ms`); Out: `slide-up` (`450 ms`) to Scene 4 metaphor.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S3-SH1` | `29,000–34,000 ms` (`5,000 ms`) | **Establish Daylight World** · Wide interior, slight low angle | `pull-out` `zoom 1.12→1.0` revealing rooftop solar lead-in wire above fridge | SDD fridge left-center (`x:36%`), Amara walking in from right (`x:74%→62%`), sunny ridge outside window | `Existing`: `environment:hospital-room` (`day`), `character` (`char-amara`), `light-cone:vertical-shaft`; `Proposed`: `prop-sdd-fridge-closed`, `prop-solar-conduit` | Amara walks smoothly left (`pose:walk`, `29,000–31,400 ms`), stops facing fridge (`pose:present`, `expr:confident`, `31,500 ms`). | Soft sunlit dust motes in window light shaft. | **Narration:** *"Meet Amara's solution at Kora Health Post: a Solar Direct-Drive refrigerator wired straight to two rooftop panels."*<br>**Subs:** `[29200..31600]` "At Kora Health Post, Amara relies on" / `[31700..33900]` "a Solar Direct-Drive vaccine refrigerator." | Bright acoustic guitar & marimba motif enters `29,200 ms`; soft footsteps foley `29,300–31,300 ms`. | Same room layout as S1 (desk right, fridge left, window center); weather shifted cleanly to morning sun. |
| `B1-S3-SH2` | `34,000–39,000 ms` (`5,000 ms`) | **Action / Interaction** · Medium two-beat character + object interaction | `push-in` `zoom 1.0→1.12` toward fridge lid & Amara's hands | Amara center-right (`x:58%`), top-opening chest/upright SDD lid center-left (`x:36%`) | `Existing`: `character` (`char-amara`); `Proposed`: `prop-sdd-fridge-open`, `prop-vaccine-vial-tray` | Amara reaches left hand onto lid latch (`pose:interact`), lifts lid smoothly (`34,600–36,200 ms`, articulated lid angle `0°→65°`), inspects basket with `expr:happy`; front LED reads steady `4.2 °C`. | Cool pale-cyan vapor wisp rises gently (`400 ms`) when lid opens (`proposed:fx-cold-mist`). | **Narration:** *"Notice what is missing beside the cabinet: no room full of heavy batteries, and no diesel generator humming outside."*<br>**Subs:** `[34200..36600]` "Notice what's missing beside the cabinet:" / `[36700..38900]` "no battery bank and no diesel generator." | Crisp latch click at `34,600 ms`, subtle cold air hiss `35,100 ms`. | Hand stays attached to lid handle throughout opening arc (zero floating prop gap). |
| `B1-S3-SH3` | `39,000–44,000 ms` (`5,000 ms`) | **Insert / Question Setup** · Close-up on solar conduit entering chassis | `reframe-down` tracing copper-jacketed solar cable from ceiling to fridge compressor bay | Conduit runs vertically down left-center (`x:42%`), callout badge right: `"Direct PV → Zero Lead Batteries"` | `Existing`: `path` (animated golden energy pulses), `shape:badge`, `text` | Golden pulses travel down cable into compressor housing (`39,200–43,600 ms`). | Subtle amber pulse glow along conduit path. | **Narration:** *"So how does a refrigerator with no battery keep vaccines chilled all night—and through days of rain?"*<br>**Subs:** `[39200..41600]` "So how does a battery-free fridge" / `[41700..43800]` "keep vaccines cold all night—and in rain?" | Soft inquisitive pizzicato rise `40,000–43,500 ms`; `whoosh` transition at `43,600 ms`. | Sets up the exact mechanistic question answered in Scenes 4 & 5. |

##### Scene `B1-S4` — Visual Metaphor: Why Battery Systems Fail Off-Grid (`44,000 ms – 59,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Use a crystal-clear visual metaphor (lead-acid battery vs thermal ice bank) before diving into the cutaway.
- **Location / Environment:** Clean cream-paper editorial explainer stage (`#F5EFE4`).
- **Characters & Objects:** Stylized battery pack icon aging/swelling vs crystalline ice block glowing steady cyan; Amara cameo presenter in Shot 3.
- **Visual Composition:** Bold asymmetric visual metaphors with generous negative space (`>= 38%` clear canvas).
- **Lighting:** Clean editorial shadowless plate with crisp soft drop shadows (`blur: 14, offsetY: 6`).
- **Transitions:** In: `slide-up` (`450 ms`); Out: `zoom-cut` (`350 ms`) into Scene 5 cutaway.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S4-SH1` | `44,000–49,000 ms` (`5,000 ms`) | **Metaphor / Problem** · Medium centered object metaphor | Gentle `push-in` `zoom 0.98→1.06` | Solar panel top-left → Lead-acid battery center → Fridge bottom-right connected by dashed power arrows | `Proposed`: `illust-solar-panel`, `illust-battery-bank`, `prop-sdd-fridge-closed`; `Existing`: `path`, `gauge:flip-calendar` | Calendar flips `"Year 1 → Year 3"` (`45,000–47,500 ms`); battery capacity bar drops `100%→35%` and tint shifts amber→coral with heat-wave lines. | Heat shimmer ripples above aging battery (`proposed:fx-heat-shimmer`). | **Narration:** *"Traditional solar fridges store electricity in chemical batteries—which degrade quickly in thirty-eight-degree heat and cost a fortune to replace."*<br>**Subs:** `[44200..46600]` "Traditional solar fridges rely on chemical batteries," / `[46700..48900]` "which degrade quickly in 38°C heat." | Crisp mechanical calendar ticks (`45,200`, `46,000`, `46,800 ms`); low power-down tone at `47,500 ms`. | Every visual element stays inside `10%` horizontal and `18%` bottom subtitle margins. |
| `B1-S4-SH2` | `49,000–54,000 ms` (`5,000 ms`) | **Metaphor / Insight** · Medium transformation reveal | Crisp `pan-right` sliding battery off-left while crystalline ice bank glides in center | Glowing translucent ice block centered (`x:50%, y:46%`), clean label above: `"Store Cold, Not Electricity"` | `Proposed`: `illust-ice-bank-block`, `illust-solar-panel`; `Existing`: `path`, `text` | Sunbeam pulses directly into compressor icon → ice block crystallizes layer by layer from outer rim inward (`50,200–53,200 ms`, `revealProgress 0→1`). | Crisp radial frost sparkle (6 minimal geometric crystals, not noisy confetti). | **Narration:** *"Solar Direct-Drive flips the idea: instead of storing electricity in a battery, it stores cold directly inside a frozen water-and-ice bank."*<br>**Subs:** `[49200..51600]` "Solar Direct-Drive flips the idea:" / `[51700..53900]` "it stores cold directly inside frozen ice." | Bright crystalline `chime` at `50,800 ms`; marimba melody returns fuller. | Color shifts cleanly from coral stress (`#EF4444`) to ice cyan (`#38BDF8`). |
| `B1-S4-SH3` | `54,000–59,000 ms` (`5,000 ms`) | **Presenter Bridge** · Medium presenter + inset preview | `push-in` `zoom 1.0→1.10` toward mini-cutaway preview | Amara left-lower (`x:30%, y:60%`, `pose:point`, `expr:curious`), glowing cutaway preview frame upper-right (`x:66%, y:40%`) | `Existing`: `character` (`char-amara`), `shape:callout-box`; `Proposed`: `diagram-sdd-cutaway-preview` | Amara gestures upward toward cutaway frame (`pose:point`, `54,400 ms`); frame expands outward smoothly into Scene 5 zoom-cut. | Subtle cyan rim pulse around cutaway preview box. | **Narration:** *"Let's slice open the cabinet wall to see how simple physics keeps the vaccines safe—without ever freezing them."*<br>**Subs:** `[54200..56600]` "Let's slice open the cabinet wall" / `[56700..58800]` "to see how it chills without freezing." | Rising transitional swell (`57,800–58,900 ms`). | Seamless spatial match into Scene 5 full cutaway (`zoom-cut`). |

##### Scene `B1-S5` — Technical Cutaway: Inside the Phase-Change Ice Bank (`59,000 ms – 77,000 ms`, Duration: `18,000 ms`)
- **Purpose:** Core scientific/engineering explanation: 4 sequential beats explaining solar compression, ice-bank freezing, phase-change thermal buffering, and freeze-protection barrier.
- **Location / Environment:** Clean engineering cutaway plate (`#F5EFE4` paper background with blueprint micro-grid at `6%` opacity).
- **Characters & Objects:** Full architectural cross-section of `obj-sdd-fridge`: rooftop PV → variable-speed DC compressor → evaporator coils → water/ice bank jacket → insulated thermal buffer wall → vaccine basket (`2–8 °C`).
- **Visual Composition:** Centered vertical cutaway (`68%` frame height) with progressive callouts appearing only on their relevant beat (max 2 callouts active at once).
- **Lighting:** Flat shadowless technical diagram lighting; subtle emissive accents on active fluid/thermal pathways.
- **Transitions:** In: `zoom-cut` (`350 ms`); Out: `fade` (`450 ms`) to Scene 6 outdoor relay.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S5-SH1` | `59,000–63,500 ms` (`4,500 ms`) | **Cutaway Establish** · Medium-wide full cross-section | `pull-out` `zoom 1.15→1.0` revealing entire fridge architecture top-to-bottom | Cutaway cabinet centered (`x:50%, y:48%`), rooftop PV icon at top (`y:14%`) | `Existing`: `cutaway` (`frameStyle:device-shell`), `path`; `Proposed`: `diagram-sdd-full-cutaway` | Cabinet outer door slides transparent (`opacity 1→0.15`, `59,200–60,400 ms`); amber DC pulses flow from solar panel directly into bottom DC compressor (`60,500–63,200 ms`). | Animated amber energy dashes along DC bus. | **Narration:** *"Whenever sunlight hits the roof, direct current drives a compact compressor—automatically adjusting speed as clouds pass."*<br>**Subs:** `[59200..61400]` "Sunlight drives a variable-speed DC compressor," / `[61500..63400]` "scaling naturally as clouds pass." | Gentle electric hum + rhythmic marimba pulse. | Cutaway silhouette matches `obj-sdd-fridge` proportions from Scene 3 exactly. |
| `B1-S5-SH2` | `63,500–68,000 ms` (`4,500 ms`) | **Detail / Mechanism** · Close-up on evaporator coils & water jacket | `push-in` `zoom 1.0→1.22`, `camY -40` focusing on upper-left ice jacket | Ice jacket occupies center-left (`x:42%`), callout right: `"0 °C Ice Bank Charges"` | `Existing`: `caliper`, `path`; `Proposed`: `diagram-sdd-evaporator-ice-layer` | Refrigerant arrows circulate cold blue through coils; water jacket visually freezes from `15% → 100%` crystalline ice band (`64,000–67,600 ms`). | Subtle crystalline freeze front line advances downward. | **Narration:** *"Cold refrigerant loops through a sealed water jacket lining the walls, freezing it solid during bright midday hours."*<br>**Subs:** `[63700..65800]` "Cold coils freeze a sealed water jacket" / `[65900..67900]` "lining the cabinet walls at midday." | Crisp subtle ice-freeze crackle foley (`65,000–67,000 ms`). | Zero label collision with caliper or cutaway borders. |
| `B1-S5-SH3` | `68,000–72,500 ms` (`4,500 ms`) | **Detail / Phase-Change Physics** · Close-up on thermal buffer wall & vaccine basket | `pan-right` (`camX -35→+25`) from ice wall across insulation buffer into vaccine vials | Ice wall left (`0 °C`), thermal barrier center, vaccine basket right (`4.2 °C`) | `Existing`: `caliper` (`"Buffer Wall"`), `counter` (`4.2 °C`); `Proposed`: `diagram-phase-change-heat-arrows` | Warm exterior heat arrows (`#F59E0B`) hit the ice jacket and get absorbed as ice slowly melts (`100%→82%`), while temperature inside vaccine basket stays locked at `4.2 °C`. | Gentle oscillating thermal absorption waves on ice edge. | **Narration:** *"Because melting ice absorbs enormous latent heat without warming up, the jacket acts like a giant thermal sponge—holding steady all night."*<br>**Subs:** `[68200..70400]` "Melting ice absorbs latent heat without warming," / `[70500..72400]` "acting as a silent thermal sponge all night." | Warm sustained pad swell; soft chime confirming steady `4.2 °C`. | Scientifically accurate latent-heat explanation (flagged note: exact holdover hours vary by WHO PQS model & ambient class; 72h+ is representative of WHO PQS E003 SDD units). |
| `B1-S5-SH4` | `72,500–77,000 ms` (`4,500 ms`) | **Safety Detail** · Insert on freeze-protection air/water barrier | `punch-in` `zoom 1.12→1.24` on inner liner separating ice from vials | Inner shield highlighted teal (`#0F766E`), badge: `"WHO PQS Grade A Freeze-Free Zone"` | `Existing`: `shape:badge`, `caliper`; `Proposed`: `diagram-freeze-shield-insert` | Shield glows teal; cold frost arrows stop cleanly at barrier while inner basket reads `2.0 °C min / 8.0 °C max` safe bracket. | Clean protective shimmer pass along inner liner (`73,500–75,500 ms`). | **Narration:** *"And an engineered thermal liner prevents vials from ever touching the ice directly—eliminating accidental freeze damage."*<br>**Subs:** `[72700..74900]` "An engineered liner keeps vials off the ice," / `[75000..76900]` "preventing accidental freeze damage." | Clean locking `chime` at `74,200 ms`; soft fade out `76,550 ms`. | Clear distinction between `0 °C` ice wall and `2–8 °C` vaccine zone. |

##### Scene `B1-S6` — Field Journey: The Last-Mile Carrier Handoff (`77,000 ms – 92,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Return to human world; show courier Kofi bringing fresh vials along the laterite road and handing the insulated carrier to Amara (exercising paired two-character handoff choreography).
- **Location / Environment:** `env-kora-valley-road` → exterior doorway of Kora Health Post (`Existing` `rural-landscape` with 3-plane parallax hills).
- **Characters & Objects:** `char-kofi`, `char-amara`, `obj-carrier-box`, motorbike courier.
- **Visual Composition:** Dynamic lateral travel shot (Shot 1) → exterior clinic arrival (Shot 2) → paired two-character handoff (Shot 3).
- **Lighting:** Warm late-afternoon sunlight (`timeOfDay: 'dusk'`), soft amber rim lighting.
- **Transitions:** In: `fade` (`450 ms`); Out: `wipe-left` (`450 ms`) to Scene 7 comparison.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S6-SH1` | `77,000–82,000 ms` (`5,000 ms`) | **Action / Travel** · Wide 2.5D parallax tracking shot | Lateral `pan-right` tracking Kofi left→right across layered valley ridge | Far hills (`parallaxDepth: 0.30`), acacia trees (`0.65`), road + Kofi on motorbike (`1.0`), foreground grass tufts (`1.35`) | `Existing`: `environment:rural-landscape`, `illustration:nature-tree`, `illustration:nature-mountain`; `Proposed`: `illust-motorbike-courier`, `prop-vaccine-carrier-box` | Kofi rides smoothly along Bezier road path (`x:18%→78%`), blue `obj-carrier-box` strapped securely behind seat; dust puffs trail rear wheel. | Subtle warm dust trail particles behind rear tire (`count: 14`). | **Narration:** *"Even the best clinic fridge is only half the relay. Every month, district courier Kofi carries fresh stock up forty kilometers of unpaved ridge."*<br>**Subs:** `[77200..79600]` "Every month, courier Kofi brings fresh doses" / `[79700..81900]` "up 40 kilometers of unpaved ridge." | Upbeat travel marimba + light shaker groove; distant motorbike hum foley (`-20 dB`). | Smooth 3-plane parallax with zero layer popping or road misalignment. |
| `B1-S6-SH2` | `82,000–87,000 ms` (`5,000 ms`) | **Paired Interaction** · Medium two-shot at clinic porch | Slow `push-in` `zoom 1.0→1.08` centering the handoff arc | Kofi left (`x:34%`, `facing:right`, `interactionRole:giver`), Amara right (`x:66%`, `facing:left`, `interactionRole:receiver`) | `Existing`: `character` (`char-kofi`, `char-amara`, `interactionGroupId:'kora-handoff-1'`, `prop:parcel`), `architecture-house` (clinic porch backdrop); `Proposed`: `prop-vaccine-carrier-box` | Uses `evaluatePairedCharacterChoreography`: Kofi extends `obj-carrier-box` (`82,400–84,200 ms`), both hands contact carrier (`84,200–84,900 ms`), ownership transfers cleanly to Amara (`85,000–86,800 ms`) with palm/thumb layered over carrier handle. | Subtle warm sunbeam behind clinic roofline. | **Narration:** *"Inside his insulated carrier, frozen ice packs keep every vial locked inside the two-to-eight-degree window until it reaches Amara's hands."*<br>**Subs:** `[82200..84600]` "Insulated ice packs protect every vial" / `[84700..86900]` "right into Amara's hands." | Soft carrier handle clack at `84,500 ms`; warm chord accent. | **Mandatory Phase 4 parity rule:** Zero floating gap between hands and carrier; receiver's palm renders cleanly over parcel at `85,000 ms` (`CHARACTER_INTERACTION_INVALID` clean). |
| `B1-S6-SH3` | `87,000–92,000 ms` (`5,000 ms`) | **Detail / Verification** · Insert on vaccine vial monitor (VVM) dot | `punch-in` `zoom 1.05→1.18` on vial cap | Single vial centered (`x:50%, y:46%`), crisp magnifier callout pointing to VVM inner square lighter than outer purple ring (`"Safe to Use"`) | `Proposed`: `prop-vvm-vial-closeup`; `Existing`: `caliper`, `shape:badge` | Amara's gloved/clean thumb tilts vial slightly (`rotation -8°→+4°`); green checkmark badge pops at `89,800 ms`. | Gentle specular gleam travels across glass vial shoulder. | **Narration:** *"A tiny heat-sensitive sticker on each vial confirms no cold break happened along the road—ready to load into the solar bank."*<br>**Subs:** `[87200..89600]` "A heat-sensitive sticker confirms zero breaks" / `[89700..91800]` "before doses enter the solar ice bank." | Crisp clinical `chime` at `89,800 ms`. | Accurately depicts WHO Vaccine Vial Monitor (VVM) principle: inner square lighter than outer circle = usable. |

##### Scene `B1-S7` — Comparison Split: Diesel vs Battery Solar vs Solar Direct-Drive (`92,000 ms – 107,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Analytical comparison helping viewers understand operational durability and lifecycle tradeoffs without text walls.
- **Location / Environment:** Clean cream-paper comparison canvas (`#F5EFE4`).
- **Characters & Objects:** 3 stacked horizontal comparison bands (mobile `9:16` friendly—never cramped 3 narrow vertical columns on `720px` width!).
- **Visual Composition:** Top-to-bottom progressive reveal of 3 options with bold visual icons, 1 metric bar each, and 1 concise verdict badge.
- **Lighting:** Clean editorial plate.
- **Transitions:** In: `wipe-left` (`450 ms`); Out: `crossfade` (`500 ms`) to Scene 8 monsoon storm.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S7-SH1` | `92,000–97,000 ms` (`5,000 ms`) | **Compare Tier 1 & 2** · Clean split-stack diagram | Locked `settle` (`zoom 1.0`) for effortless reading | Row 1 (`y:25%`): Diesel/Kerosene (`"Fuel Delivery Risk"` coral); Row 2 (`y:46%`): Battery Solar (`"3–4 Yr Battery Swap"` amber) | `Existing`: `shape:callout-box`, `gauge:resource-bar`, `text`; `Proposed`: `illust-diesel-generator`, `illust-battery-bank` | Row 1 slides in `92,300 ms` with maintenance bar (`High`); Row 2 slides in `94,500 ms` with replacement bar (`Medium-High`). | Crisp spring ease-out on row entry; zero idle bounce after settle. | **Narration:** *"Compare three ways to cool a remote clinic. Fuel fridges stall whenever supply roads wash out; battery solar needs costly replacements every few years."*<br>**Subs:** `[92200..94600]` "Fuel fridges stall when supply roads wash out;" / `[94700..96900]` "battery solar needs frequent replacements." | Two crisp `paper-flip` cues (`92,300`, `94,500 ms`). | Stacked horizontal cards keep font sizes `>= 26 px` on `720×1280` (`SMALL_FONT_SIZE` clean). |
| `B1-S7-SH2` | `97,000–102,000 ms` (`5,000 ms`) | **Compare Tier 3** · Highlighted winning row | Subtle `push-in` `zoom 1.0→1.06` emphasizing Row 3 | Row 3 (`y:67%`) expands slightly with cyan border: Solar Direct-Drive (`"10+ Yr Lifespan · 72h+ Holdover"` cyan) | `Existing`: `shape:callout-box`, `gauge:resource-bar`; `Proposed`: `prop-sdd-fridge-closed` | Row 1 & 2 dim to `opacity: 0.58`; Row 3 illuminates cyan `#38BDF8` and fills reliability bar to `92%` (`97,600–100,200 ms`). Source footnote: *"Illustrative comparison based on WHO PQS / Gavi cold-chain guidance."* | Subtle cyan border highlight sweep. | **Narration:** *"Solar Direct-Drive cuts out the weakest chemical link, running ten years or more with minimal maintenance."*<br>**Subs:** `[97200..99600]` "Solar Direct-Drive removes the weakest link," / `[99700..101900]` "running 10+ years with minimal maintenance." | Uplifting harmonic `chime` at `97,800 ms`. | Explicit source note present (`UNSUPPORTED_QUANTITATIVE_GRAPHIC` clean). |
| `B1-S7-SH3` | `102,000–107,000 ms` (`5,000 ms`) | **Escalation / Caveat** · Medium transition card | `push-in` `zoom 1.06→1.14` as storm shadow sweeps across top edge | Top solar icon dims behind rolling dark cloud; question text: `"What if the sun disappears for 3 days?"` | `Existing`: `illustration:storm-cloud`, `text`; `Proposed`: `illust-solar-panel` | Dark indigo cloud glides across upper third (`102,600–106,400 ms`), dimming background cream toward storm slate. | Distant soft thundercloud rim flash (`105,600 ms`). | **Narration:** *"Still, every skeptic asks the same fair question: what happens when monsoon clouds hide the sun for three straight days?"*<br>**Subs:** `[102200..104600]` "Yet one fair question remains:" / `[104700..106800]` "what if monsoon clouds last three days?" | Subtle rain ambience fades in `104,500 ms`; low `ambient-swell`. | Smooth tonal bridge from bright editorial plate into dark storm Scene 8. |

##### Scene `B1-S8` — Crisis Test: Three Days of Monsoon Clouds (`107,000 ms – 122,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Dramatic stress-test proving the thermal ice-bank holds across 72 sunless hours; combines exterior weather with interior ice-melt telemetry.
- **Location / Environment:** `env-kora-clinic-interior` + exterior monsoon storm (`Existing` `night-storm` + `hospital-room` split/cutaway).
- **Characters & Objects:** `char-amara`, `obj-sdd-fridge`, live 72-hour clock + ice-reserve gauge + internal thermometer.
- **Visual Composition:** Exterior storm establishing shot → interior split showing ice melting slowly while vial chamber stays rock-solid at `4.6 °C` → Day 3 sunrise break.
- **Lighting:** Cool storm indigo `#132238` shifting gradually at Shot 3 to warm golden dawn `#F59E0B`.
- **Transitions:** In: `crossfade` (`500 ms`); Out: `flash-flare` (gentle warm sunrise bloom, `500 ms`) into Scene 9.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S8-SH1` | `107,000–112,000 ms` (`5,000 ms`) | **Establish Storm** · Wide exterior of Kora Health Post in rain | Slow `pan-left` across storm ridge (`camX +20→-20`) | Clinic sits on hilltop center-left (`x:44%, y:56%`), rooftop solar panels dark wet slate, warm lamp glow in clinic window | `Existing`: `environment:night-storm`, `particles:rain` (`count: 65`), `illustration:storm-cloud`; `Proposed`: `env-clinic-exterior-hilltop` | Heavy diagonal rain sheets down; day-counter badge advances `"Day 1 → Day 2"` (`108,500–111,400 ms`); rooftop PV wattage meter drops to `0 W`. | Deterministic diagonal rain (`seed: 801`), subtle window light flicker. | **Narration:** *"Heavy monsoon rain rolls over the ridge. For seventy-two straight hours, the rooftop solar panels produce almost zero power."*<br>**Subs:** `[107200..109600]` "Monsoon rain blankets the ridge." / `[109700..111900]` "For 72 hours, the panels draw near-zero power." | Steady rain ambience (`-18 dB`) + muted tense marimba ostinato; soft distant thunder rumble at `108,200 ms`. | Exterior clinic architecture matches interior window sightline & solar roof placement. |
| `B1-S8-SH2` | `112,000–117,000 ms` (`5,000 ms`) | **Tension / Telemetry** · Split cutaway + interior readout | Slow `push-in` `zoom 1.0→1.10` on ice reserve & thermometer | Upper-mid (`y:38%`): ice jacket melting smoothly `95%→32%` across `0h→68h`; Lower-mid (`y:64%`): Amara checking readout `4.2 °C → 5.1 °C` (`pose:inspect`, `expr:focused`) | `Existing`: `character` (`char-amara`), `gauge:resource-bar`, `counter`; `Proposed`: `diagram-ice-melt-progress` | Ice reserve bar drains calmly from `95%` to `32%` (still cyan, never red); thermometer creeps only `+0.9 °C` (`4.2→5.1 °C`), staying squarely inside `2–8 °C` green/cyan zone. | Gentle water-melt droplets inside jacket cutaway. | **Narration:** *"Inside the walls, the frozen bank melts millimeter by millimeter—absorbing the room's heat while the vaccine chamber barely shifts one degree."*<br>**Subs:** `[112200..114600]` "The ice melts millimeter by millimeter—" / `[114700..116900]` "while the vaccine chamber shifts under 1°C." | Steady clock-tick pulse syncing with hour counter (`24h`, `48h`, `68h`). | Consistent `4.2→5.1 °C` cyan safe color; zero visual stagnation (ice bar, hour counter, and Amara expression evolve). |
| `B1-S8-SH3` | `117,000–122,000 ms` (`5,000 ms`) | **Relief / Turn** · Medium window + Amara reaction | `reframe-up` (`camY +18→-10`) toward breaking clouds | Amara center-left (`x:38%`), clinic window right (`x:64%`) flooding with gold morning light | `Existing`: `character` (`char-amara`), `light-cone:vertical-shaft`; `Proposed`: `env-window-sunrise-break` | Rain tapers off (`117,400–119,000 ms`); clouds part revealing golden sun; Amara shifts `expr:focused → expr:relieved` (`119,200 ms`), rooftop PV badge jumps `0 W → 210 W` and ice bank resumes freezing. | Warm amber light shaft expands cleanly across room. | **Narration:** *"By the third morning, clouds break—and before the ice bank is even two-thirds spent, sunlight starts refreezing the reserve."*<br>**Subs:** `[117200..119600]` "On morning three, sunlight returns—" / `[119700..121800]` "refreezing the ice reserve before it runs dry." | Rain fades out `118,500 ms`; uplifting warm strings & acoustic chime swell at `119,200 ms`. | Clean transition into Scene 9 bright morning clinic. |

##### Scene `B1-S9` — Community Payoff: Morning Vaccination Clinic (`122,000 ms – 136,000 ms`, Duration: `14,000 ms`)
- **Purpose:** Human payoff showing why cold-chain engineering matters: families arrive safely, doses remain potent, community trust holds.
- **Location / Environment:** `env-kora-clinic-interior` (bright sunlit clinic morning).
- **Characters & Objects:** `char-amara`, `char-mother-ada` (with child silhouette/figure), `obj-sdd-fridge`, `obj-carrier-box`.
- **Visual Composition:** Warm open community staging (clear spacing, distinct poses and expressions—passes `CHARACTER_GROUP_STAGING`).
- **Lighting:** Bright golden morning daylight.
- **Transitions:** In: `flash-flare` (`500 ms`); Out: `crossfade` (`500 ms`) to Scene 10 closing synthesis.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S9-SH1` | `122,000–126,500 ms` (`4,500 ms`) | **Payoff Establish** · Wide clinic morning scene | Gentle `push-in` `zoom 0.96→1.04` | SDD fridge left (`x:24%`, steady `4.1 °C`), Amara center (`x:48%`, `facing:right`, `pose:present`, `expr:happy`), Ada right (`x:74%`, `facing:left`, `pose:sit`, `expr:relieved`) | `Existing`: `environment:hospital-room`, `character` (`char-amara`, `char-mother-ada`); `Proposed`: `prop-sdd-fridge-closed`, `prop-vaccine-vial-tray` | Amara greets Ada with gentle gesture; sunlit trees sway softly outside window. | Warm morning dust motes (`count: 10`), gentle foliage sway outside window. | **Narration:** *"When mothers walk two hours to reach the clinic, they do not have to turn back empty-handed."*<br>**Subs:** `[122200..124400]` "Families who walk two hours to clinic" / `[124500..126400]` "never have to turn back empty-handed." | Full warm marimba + acoustic string payoff melody (`-13 dB`). | Distinct positions (`>= 24%` width spacing) and contrasting poses/facings for Amara & Ada (`CHARACTER_GROUP_STAGING` clean). |
| `B1-S9-SH2` | `126,500–131,500 ms` (`5,000 ms`) | **Action / Completion** · Medium close-up on Amara & checklist | `pan-right` micro-drift | Amara left-mid (`x:38%`, `pose:present`, `expr:confident`), clinic log card right (`x:68%`) showing `"400 / 400 Doses Potent · 4.1 °C"` | `Existing`: `character` (`char-amara`, `prop:clipboard`), `gauge:checklist`, `counter` (`0→400`) | Counter reaches exact target `400` at `129,600 ms` (never ends unfinished!); all 3 checklist items tick green (`Temp 2–8 °C`, `VVM Clear`, `Stock Verified`). | Soft warm radial highlight behind completed checkmark. | **Narration:** *"Every single dose stayed inside its thermal window—verified on the temperature log and the vial monitor."*<br>**Subs:** `[126700..129100]` "Every single dose stayed potent—" / `[129200..131400]` "verified on the log and vial monitor." | Three soft rising `chime` ticks (`127,800`, `128,800`, `129,800 ms`). | Final metric reaches exact completion (`400/400`) with clear unit & illustrative-story context note. |
| `B1-S9-SH3` | `131,500–136,000 ms` (`4,500 ms`) | **Emotional Hold** · Medium wide through clinic doorway | Slow `pull-out` `zoom 1.06→0.98` framing clinic & solar roof against valley | Amara waving gently at porch (`x:42%`, `pose:celebrate`, `expr:happy`), sunlit solar roof gleaming above | `Existing`: `character` (`char-amara`); `Proposed`: `env-clinic-exterior-hilltop`, `illust-solar-panel` | Solar roof catches golden gleam (`133,000 ms`); clinic porch holds calm, warm human warmth. | Soft cloud drift across bright morning sky. | **Narration:** *"Simple thermodynamics—ice, sunlight, and smart insulation—turned a fragile chain into quiet reliability."*<br>**Subs:** `[131700..133900]` "Ice, sunlight, and smart insulation" / `[134000..135900]` "turned a fragile chain into quiet reliability." | Music swells warmly into final resolution phrase. | Same hilltop clinic exterior from Scene 8, now transformed into bright morning daylight. |

##### Scene `B1-S10` — Closing Synthesis: Design Takeaway (`136,000 ms – 150,000 ms`, Duration: `14,000 ms`)
- **Purpose:** Crisp, memorable closing takeaway summarizing the 3-step resilient principle and resolving the opening hook cleanly.
- **Location / Environment:** Warm deep dusk-to-dawn gradient editorial plate (`#132238` → `#1E3A5F` with subtle paper grain).
- **Characters & Objects:** Minimal 3-icon visual synthesis (`Sunlight → Frozen Ice Bank → Safe 2–8 °C Doses`) + closing headline.
- **Visual Composition:** High-contrast centered editorial takeaway with clean negative space and zero cluttered HUD.
- **Lighting:** Warm amber-gold & cyan dual accent glow on deep navy canvas.
- **Transitions:** In: `crossfade` (`500 ms`); Out: `fade` (`600 ms` to clean end hold).

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B1-S10-SH1` | `136,000–140,500 ms` (`4,500 ms`) | **Synthesis Diagram** · Clean 3-stage vertical chain | Gentle `push-in` `zoom 0.96→1.02` | 3 connected circular nodes vertically centered (`y:28%`, `y:46%`, `y:64%`): `1. Harvest Sun` → `2. Freeze Water` → `3. Hold 2–8 °C` | `Proposed`: `illust-solar-panel`, `illust-ice-bank-block`, `prop-vvm-vial-closeup`; `Existing`: `path`, `shape:circle` | Nodes illuminate sequentially (`136,400`, `137,800`, `139,200 ms`) with connecting cyan energy arcs drawing downward. | Subtle glowing ring lock on each completed node. | **Narration:** *"The best off-grid engineering doesn't fight harsh environments with fragile parts—it stores energy in the simplest physical form."*<br>**Subs:** `[136200..138400]` "Great off-grid engineering avoids fragile parts—" / `[138500..140400]` "storing cold in the simplest physical form." | Warm acoustic chord cadence (`136,400`, `137,800`, `139,200 ms`). | Complete visual symmetry with Scenes 4 & 5 icons; high contrast (`> 8:1`). |
| `B1-S10-SH2` | `140,500–145,000 ms` (`4,500 ms`) | **Payoff Statement** · Bold editorial typography card | Slow `settle` (`zoom 1.02→1.0`) | Headline center (`y:42%`): *"Store Cold, Not Batteries."* Subtitle (`y:54%`): *"Solar Direct-Drive · 72+ Hours Without Grid Power"* | `Existing`: `text` (`revealMode:word`), `shape:divider` | Headline words reveal crisply (`140,800–142,400 ms`); golden divider line sweeps center-out (`142,500–143,400 ms`). | Subtle warm amber glow behind divider. | **Narration:** *"When a clinic stores cold instead of batteries, a power outage stops being an emergency."*<br>**Subs:** `[140700..142900]` "When a clinic stores cold instead of batteries," / `[143000..144900]` "a power outage stops being an emergency." | Final resolving tonic chord at `143,000 ms`. | Headline font `>= 44 px`, clean safe margins, zero overlap with lower subtitle band. |
| `B1-S10-SH3` | `145,000–150,000 ms` (`5,000 ms`) | **Closing Hold** · Quiet end plate with attribution/source note | Deliberate static `settle` (`holdJustification`: final reflective takeaway & attribution read) | Compact emblem center (`y:40%`), concise source note (`y:66%`): *"Technical reference: WHO PQS E003 Solar Direct-Drive performance specifications (illustrative clinic narrative)."* | `Existing`: `text`, `shape:badge` | Clean calm hold (`145,000–149,400 ms`), gentle `600 ms` fade-out on audio & subtle vignette settle at `149,400–150,000 ms`. | Zero distracting motion; deliberate stillness. | **Narration:** *(Silence / musical tail `145,000–150,000 ms` for reflective landing.)*<br>**Subs:** *(Clear — allows end card & source note to breathe.)* | Acoustic guitar final harmonic rings out and fades smoothly (`145,000–149,800 ms`). | Explicit `holdJustification` recorded; final frame resolves cleanly with no mid-animation freeze. |

*(Duration verification: `14,000 + 15,000 + 15,000 + 15,000 + 18,000 + 15,000 + 15,000 + 15,000 + 14,000 + 14,000 = 150,000 ms` = `150.0 s` exact.)*

#### D. Asset Requirements (Blueprint 1)

| Asset ID | Status | Family | Visual Purpose | Variants / Parameters | Actions Supported | Dependencies | Rendering Approach |
|---|---|---|---|---|---|---|---|
| `hospital-room`, `rural-landscape`, `night-storm` | **Existing** | Environment | Clinic interior, valley road parallax, monsoon storm sky | `timeOfDay: day/dusk/night`, `depthPlane: far/mid/fore`, `stageBaselineY` | Ambient sky shift, light shafts | `motionNativePrimitives.ts` | Procedural 2.5D Canvas |
| `character` (`clinical-professional`, `field-worker`, `community-member`) | **Existing** (extended via `Proposed` wardrobe/prop bindings) | Characters | Nurse Amara, Courier Kofi, Mother Ada | `hairStyle`, `bodyType`, `wardrobe`, `identitySeed`, `facing`, `pose (17)`, `expression (11)` | `walk`, `inspect`, `alert`, `present`, `point`, `interact`, `sit`, `celebrate`, paired `giver/receiver` handoff | `motionCharacterChoreography.ts` | Procedural 2D Canvas Rig |
| `medical-capsule`, `cargo-ship`, `vehicle-car`, `storm-cloud`, `architecture-house`, `nature-tree`, `nature-mountain` | **Existing** | 2D Cutouts | Supporting geography, clinic porch, and storm props | `accentColor`, `secondaryColor`, `motionPath`, `orientToPath` | Path translation, gentle sway | `motionCutoutLibrary.ts` | Procedural 2D Canvas |
| `map-2d`, `cutaway`, `gauge`, `caliper`, `counter`, `light-cone`, `particles`, `path`, `text`, `shape` | **Existing** | Diagrams / FX / Typography | Corridor map, vertical thermal strata, temperature counters, flashlight beam, rain/dust | Existing typed configs in `motionTypes.ts` | `pathProgress`, `revealProgress`, deterministic seeded particles | `motionCanvasEngine.ts` | Procedural 2D Canvas |
| `proposed:prop-sdd-fridge-closed` / `prop-sdd-fridge-open` | **Proposed** | Props | Hero Solar Direct-Drive refrigerator with articulated lid & front LED readout | `lidAngleDeg (0..65)`, `tempDisplayC`, `statusColor`, `conduitAttached: boolean` | Lid open/close, LED value update | Hand-anchor bind for `char-amara` | Procedural 2D/SVG Rigged Prop |
| `proposed:prop-vaccine-carrier-box` | **Proposed** | Props | Hard-shell blue insulated carrier handed from Kofi to Amara | `latchState: open/closed`, `vvmStatus: safe/warn` | Paired handoff grip attachment (`drawPairedPropWithGrip`) | Extends `parcel` prop slot in `motionNativePrimitives.ts` | Procedural 2D Prop |
| `proposed:prop-vaccine-vial-tray` / `prop-vvm-vial-closeup` | **Proposed** | Props / Scientific | Glass vaccine vials & close-up WHO VVM heat-indicator cap | `vvmInnerLuminance (0..1)`, `condensationLevel (0..1)` | Tilt, specular glint, VVM compare | Sanitized SVG/Canvas primitive | Procedural 2D / SVG |
| `proposed:illust-solar-panel`, `illust-battery-bank`, `illust-ice-bank-block`, `illust-diesel-generator`, `illust-motorbike-courier` | **Proposed** | Illustrations / Vehicles | Metaphor & comparison icons + last-mile courier bike | `chargeLevel (0..1)`, `freezeRatio (0..1)`, `heatStress (0..1)` | Crystal freeze reveal, wheel spin, capacity drain | Canonical registration in `assetRegistry.ts` | Procedural 2D Canvas |
| `proposed:diagram-sdd-full-cutaway` / `diagram-ice-melt-progress` | **Proposed** | Technical Diagrams | Multi-layer cutaway of PV → DC compressor → coils → ice jacket → thermal liner → vials | `iceFreezeFraction (0..1)`, `activeSection`, `heatArrowsVisible` | Progressive section reveal, continuous ice-thickness interpolation | Extends `cutaway` layer or sanitized SVG template | Hybrid Canvas + Sanitized SVG |
| `proposed:env-clinic-exterior-hilltop` / `env-window-sunrise-break` | **Proposed** | Environments | Exterior clinic hilltop silhouette with rooftop PV & dynamic window weather mask | `weather: clear/monsoon/dawn`, `windowGlow (0..1)` | Sky-state morph, rain integration | Multi-plane `environment` extension | Procedural 2.5D Canvas |

#### E. Animation & Audio Synchronization (Blueprint 1)
- **Synchronized Event Spine:**
  - `1,600 ms`: Overhead lamp blackout (`opacity` stepped) locks identically to relay-clack SFX + marimba cut.
  - `7,200 ms`: Thermometer crosses `8.0 °C` (cyan→coral) locks to `radar-ping` warning cue.
  - `34,600 ms`: Amara's hand reaches fridge latch (`pose:interact`) locks to latch-click foley + cold-mist rise.
  - `84,500 ms`: Kofi→Amara carrier handoff midpoint locks to carrier-handle clack + warm musical accent.
  - `119,200 ms`: Rain stops & sunbeam breaks through window locks to Amara's `expr:relieved` + warm string swell.
  - `129,600 ms`: Vaccine counter finishes at `400/400` locks to final ascending chime.
- **Narration & Subtitles:** Every shot uses sequential non-overlapping caption chunks (`1.9–2.4 s` each, `<= 42 chars/line`, max `2 lines`, `<= 16 CPS` reading rate), positioned strictly in the lower safe band (`y: 83%–92%`, `fontSize >= 28 px` on `720×1280` with `rgba(19, 34, 56, 0.86)` pill/plate backing, contrast `>= 10:1`).
- **Audio Mix Target:** Voiceover `-16 LUFS` (`true peak <= -1.5 dBTP`), music bed `-30 LUFS` under speech (`-22 LUFS` during `145–150 s` outro), rain/foley ambience `-34 LUFS` with smooth `400 ms` crossfades at scene cuts.

#### F. Continuity Rules (Blueprint 1)
1. **Character Lock:** `char-amara` (`identitySeed: 4107`, teal headwrap, white coat, amber badge) appears in Scenes 1, 3, 4, 6, 8, 9 with zero color, wardrobe, or proportion drift.
2. **Spatial Room Consistency:** Inside Kora Health Post (Scenes 1, 3, 8, 9), `obj-sdd-fridge` is always stage-left, the louvered ridge window is center-back, and the wooden log desk is stage-right.
3. **Color-Code Semantics:** Cyan `#38BDF8` exclusively represents `2–8 °C` cold safety / ice reserve; Coral `#EF4444` exclusively represents thermal risk / failure; Amber `#F59E0B` exclusively represents solar energy / morning light.
4. **Weather Causality:** Outdoor lighting and window view progress logically: Dusk outage (S1) → Clear morning (S3) → Late-afternoon ridge delivery (S6) → 72h monsoon storm (S8) → Clear post-rain morning (S9).

#### G. Acceptance Criteria (Blueprint 1)
- **Visual & Motion:** Zero static intervals `> 4.5 s` (except explicitly justified `B1-S10-SH3` end hold); every character handoff (`B1-S6-SH2`) and fridge-lid interaction (`B1-S3-SH2`) passes contact-anchor inspection with zero floating prop gaps; `analyzeMotionProjectVisualQa` emits `0` errors (`VISUAL_STAGNATION`, `ASSET_RESOLUTION_FAILURE`, `SAFE_AREA_VIOLATION`, `CHARACTER_IDENTITY_DRIFT`, `CHARACTER_INTERACTION_INVALID`, `UNSUPPORTED_QUANTITATIVE_GRAPHIC`).
- **Readability:** All subtitles remain inside bottom safe zone at `720×1280` and `1280×720`, contrast `>= 7:1`, zero overlap with characters' faces, thermometers, or comparison cards.
- **Audio & Export Parity:** Narration, SFX sync points (`1.6 s`, `7.2 s`, `34.6 s`, `84.5 s`, `119.2 s`, `129.6 s`), and subtitles stay within `<= 40 ms` drift across browser preview, WebM, and Server MP4; Preview vs WebM vs Server MP4 SSIM `>= 0.90` across sampled keyframes in every scene.

---
### Blueprint 2 — Low-Poly 3D Technical Simulation
#### *"Gravity Into Grid: How Regenerative Freight Locomotives Turn Braking Into Power"*

#### A. Production Brief
- **Single natural-language input prompt:**
  > *"Create a 2-minute 6-second vertical low-poly 3D technical simulation explaining how heavy electric freight locomotives descending a mountain grade convert gravitational energy into electricity through regenerative braking. Show a persistent industrial rail yard and mountain viaduct, reveal the chassis cutaway, explode the traction motor to show stator/rotor reversal, trace power through the inverter and pantograph back into the overhead catenary wire to power an ascending train, and note the mechanical limits of brake blending. Use crisp faceted low-poly PBR 3D styling, deterministic mechanical motion, spatially anchored callouts, and studio-clean engineering lighting."*
- **Production title:** `Gravity Into Grid: How Regenerative Freight Locomotives Turn Braking Into Power`
- **Intended audience:** Engineering-curious viewers, transport/energy audiences, STEM educators, technical explainers on mobile video.
- **Narrative objective:** Demystify electromechanical regenerative braking on heavy electric rail by uniting macro rail-corridor geography with micro kinematic traction-motor and inverter assemblies—while remaining strictly honest about authored deterministic kinematics vs physics simulation and electrical engineering constraints.
- **Genre & tone:** Low-poly 3D technical engineering simulation / precision industrial explainer. Crisp, lucid, authoritative, mechanically tactile.
- **Target duration:** `126.0 s` (`126,000 ms` exactly across 8 scenes and 26 shots).
- **Aspect ratio & resolution:** `9:16` vertical (`720×1280` primary golden fixture; `16:9` `1280×720` secondary layout variant).
- **Frame rate:** `30 fps` (`3,780` frames total; pixel workload = `720 × 1280 × 3780 = 3.484B`, `46.7%` of `MAX_SERVER_MOTION_PIXEL_BUDGET`).
- **Visual direction:** Faceted low-poly native Three.js PBR (`flatShading: true` on faceted industrial hulls + smooth machined cylinders on axles, gears, and copper stator windings), `Existing` `technical-3d-cutaway` style foundation paired with `industrial-hard` and `scientific-clinical` lighting rigs, clean orthographic-feel or low-FOV (`32°–38°`) perspective inspection cameras, anchored 3D→2D leader callouts.
- **Audio direction:** Clear technical male/neutral narrator (`-16 LUFS`, ~142 WPM), subtle precision electronic pulse bed (`-30 LUFS` under voice), synchronized mechanical foley (rail flange clack, pantograph spring hum, inverter harmonic pitch-shift descending in frequency as train slows, pneumatic air-brake hiss in Scene 8).

#### B. Visual Bible
- **Color Palette:**
  - Deep Slate Railbed: `#0F172A` (industrial shadows, technical UI cards)
  - Faceted Steel Chassis: `#334155` & `#64748B` (locomotive hull, bogie frames, viaduct piers)
  - Industrial Safety Ochre: `#EAB308` (locomotive livery stripe, pantograph insulator markers)
  - Copper Winding Bronze: `#D97706` (stator coils, busbars, overhead catenary contact wire)
  - Motoring Traction Blue: `#38BDF8` (power drawn **from** catenary **to** wheels)
  - Regenerative Return Emerald: `#10B981` (power generated **by** wheels **back to** catenary)
  - Friction Heat Orange-Red: `#F97316` / `#EF4444` (brake-shoe thermal waste & resistor-grid heat)
- **Visual Language:** Clean low-poly industrial diorama + surgical cutaway/exploded engineering stages. Matte painted steel (`roughness: 0.55, metalness: 0.35`), brushed machined axles (`roughness: 0.25, metalness: 0.85`), copper windings (`roughness: 0.32, metalness: 0.90`), emissive energy-flow conduits (`emissiveIntensity: 1.4` with restrained bloom threshold `0.85`).
- **Lighting Direction:** Outdoor rail scenes use `Existing` `architectural-daylight` / `industrial-hard` 3-point directional key (`40°` azimuth, `50°` elevation) with soft ground contact shadow (`resolveMotionThreeContactShadowState`); chassis cutaway and exploded motor stages use `Existing` `scientific-clinical` studio lighting (neutral cool key + warm rim separation). *Note:* External Poly Haven HDRIs (`industrial_workshop_foundry`, `kloppenheim_06`) remain strictly **`pending`**—production lighting uses procedural Three.js `RoomEnvironment` PMREM + multi-light rigs until human approval is granted.
- **Camera Language:** Deliberate mechanical cinematography: tracking dolly parallel to moving freight consist (`FOV 36°`), controlled orbital inspection (`turntable` / `camPos` arc `±35°`) around cutaway chassis, macro push-in (`FOV 28°`) on stator-rotor magnetic flux, overhead technical elevation (`45°` pitch) for two-train substation exchange. Zero uncontrolled whip-zooms.
- **Object & Environment Identities:**
  - `obj-loco-e400` (`Proposed`): Six-axle Bo-Bo-Bo or Co-Co low-poly electric freight locomotive (`18.0` world units long, slate `#334155` body with `#EAB308` horizontal safety band, number plate `E-400`, dual roof pantographs—rear pantograph raised in contact with catenary at `y = +5.4`). Coupled to 4 matching low-poly ore hoppers (`obj-hopper-car`).
  - `obj-loco-e402` (`Proposed`): Identical sister locomotive class in muted blue-slate livery (`E-402`) ascending on parallel Track 2 in Scene 7.
  - `env-pass-viaduct` (`Proposed`): Persistent mountain rail corridor (`-160..+160` world X, uniform `2.2%` downward grade left-to-right), double-track ballasted bed, steel catenary gantries every `24` world units, concrete arch viaduct spanning rocky gorge, traction substation compound at `x = +60, z = -18`.
- **Scientific & Technical Accuracy Guardrail:**
  - All mechanical motions (wheel rotation `ω = v / r`, gear meshing, pantograph height tracking, rotor spin, exploded axial offset) are **deterministic authored kinematics** computed from timeline time `t`—this blueprint explicitly does **not** claim real-time rigid-body or finite-element electromagnetic physics simulation.
  - **Flagged technical nuance for engineering verification:** Real AC traction systems feed regenerative power back to the catenary only when a receptive load (another train, trackside energy storage, or reversible substation) is present on the same electrical feeder section; otherwise excess energy is dumped into onboard dynamic braking resistor grids as heat, and pneumatic friction brakes always blend in at low speeds (`< ~10–15 km/h`) and emergency stops. Scene 8 explicitly teaches this engineering boundary so the explainer remains accurate.

#### C. Scene & Shot Breakdown (Exact Total = `126,000 ms`)

##### Scene `B2-S1` — Establishing Hook: Heavy Freight on a 2.2% Mountain Grade (`0 ms – 14,000 ms`, Duration: `14,000 ms`)
- **Purpose:** Establish the persistent industrial rail corridor, locomotive `E-400`, mass/gravity stakes, and visual language immediately.
- **Location / Environment:** `env-pass-viaduct` (clear crisp alpine industrial daylight).
- **Characters & Objects:** `obj-loco-e400` + 4 coupled `obj-hopper-car` units, catenary gantries, overhead contact wire, gorge viaduct.
- **Visual Composition:** High three-quarter establishing shot looking along descending viaduct → low tracking side-angle on spinning bogie wheels → roof pantograph close-up.
- **Lighting:** `Existing` `architectural-daylight` rig, crisp directional sun shadows on ballast.
- **Transitions:** In: `none` (`0 ms`); Out: `wipe-left` (`400 ms`) to Scene 2 friction-braking problem.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S1-SH1` | `0–5,000 ms` (`5,000 ms`) | **Establish World** · Wide high-angle 3/4 establishing shot | Tracking crane sweep (`camPos [-28, 16, 26] → [-14, 13, 22]`, `FOV 38°`) following consist descending `2.2%` grade | Viaduct spans diagonal upper-left to lower-right; `E-400` crosses center frame at `t = 2,500 ms` | `Proposed`: `env-pass-viaduct`, `obj-loco-e400`, `obj-hopper-car` (×4 instanced), `env-catenary-gantry` (×6 instanced); `Existing`: `text` (title card) | Consist translates smoothly along `2.2%` grade spline (`v = 12 u/s`); all 28 wheelsets rotate deterministically at exact `ω = v / r_wheel` (zero wheel slip). Title `"GRAVITY INTO GRID"` reveals cleanly upper-third (`600–2,200 ms`). | Crisp directional shadow tracks under viaduct deck; zero decorative confetti. | **Narration:** *"A four-thousand-ton freight train rolling down a mountain pass carries staggering kinetic energy."*<br>**Subs:** `[200..2500]` "A 4,000-ton freight train descending a mountain" / `[2600..4900]` "carries staggering gravitational energy." | Tight low-end industrial pulse enters `0 ms`; authentic steel-wheel rail rhythm (`-18 dB`). | Wheel angular velocity matches linear track displacement (`Δθ = Δs / r`) within `<= 1%` across all frames. |
| `B2-S1-SH2` | `5,000–9,500 ms` (`4,500 ms`) | **Action / Scale** · Low-angle medium tracking shot beside bogie | Locked lateral track (`camOffset [0, 1.4, 7.5]` relative to `E-400` chassis) | Lead bogie & 3 steel wheels fill lower-mid frame (`y:58%`), ochre livery stripe above (`y:38%`) | `Proposed`: `obj-loco-e400` (bogie sub-assembly), `prop-rail-track-segment`; `Existing`: `caliper` (`"2.2% Downward Grade"`) | Bogie suspension springs execute subtle deterministic micro-oscillation (`amplitude 0.025 u`) synchronized to rail joint intervals every `1,200 ms`; anchored 3D→2D grade angle callout tracks railbed cleanly. | Subtle cool metallic specular sheen along wheel tread. | **Narration:** *"Without braking, gravity would accelerate this consist to runaway speeds within minutes."*<br>**Subs:** `[5200..7300]` "Without braking, gravity pushes this train" / `[7400..9400]` "toward runaway speed within minutes." | Rail joint click every `1,200 ms` (`5,400`, `6,600`, `7,800`, `9,000 ms`). | Same `E-400` bogie and railbed coordinates; callout clears bottom subtitle band. |
| `B2-S1-SH3` | `9,500–14,000 ms` (`4,500 ms`) | **Detail / Hook** · Close-up on raised rear pantograph & overhead wire | Slow `push-in` (`camPos` tracking roof at `y = +5.6`) | Articulated scissor pantograph centered (`x:50%, y:48%`), copper catenary wire runs horizontally across upper-mid | `Proposed`: `obj-pantograph-rig`, `env-catenary-wire`; `Existing`: `path` (emerald return pulse preview) | Pantograph spring-arm flexes `±0.08 u` vertically to maintain exact flush contact with catenary wire height; subtle emerald pulse glints upward from carbon shoe into copper wire (`11,500–13,800 ms`). | Tiny controlled cyan-emerald contact glint (not chaotic fireworks). | **Narration:** *"Instead of wasting all that momentum as heat, modern electric locomotives turn the entire train into a rolling power plant."*<br>**Subs:** `[9700..11800]` "Instead of wasting momentum as heat," / `[11900..13900]` "electric trains become rolling power plants." | Rising high-tech inverter harmonic hum (`11,500–13,800 ms`); `whoosh` cut into S2. | Pantograph carbon collector stays mathematically flush (`Δy <= 0.01 u`) with catenary wire. |

##### Scene `B2-S2` — The Energy Problem: Friction Braking Thermal Waste (`14,000 ms – 29,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Contrast conventional mechanical friction braking (heat loss + shoe wear) against electrical recovery.
- **Location / Environment:** Isolated bogie test stage (`Existing` `industrial-grid` / dark studio cyclorama `#0F172A` with subtle rail track).
- **Characters & Objects:** Close-up wheelset + pneumatic brake caliper + cast-iron/composite brake shoes + thermal gauge.
- **Visual Composition:** Centered wheelset assembly (`56%` frame height), rising heat plumes above brake shoes, clean telemetry gauge top-right.
- **Lighting:** `Existing` `industrial-hard` with emissive thermal glow on brake shoes.
- **Transitions:** In: `wipe-left` (`400 ms`); Out: `match-dissolve` (`450 ms`) into Scene 3 full locomotive cutaway.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S2-SH1` | `14,000–19,000 ms` (`5,000 ms`) | **Mechanism / Problem** · Medium close-up on wheel & friction brake shoe | Slow orbit (`-18° → +12°` azimuth, `FOV 34°`) | Steel wheel center (`x:48%, y:50%`), dual pneumatic brake calipers left & right of rim | `Proposed`: `obj-wheelset-brake-assembly`; `Existing`: `gauge:dial` (`"Rim Temp °C"`) | Brake cylinder pistons translate inward (`14,800–15,800 ms`), clamping shoes flush onto spinning wheel rim; wheel angular velocity decelerates linearly (`ω: 10→4 rad/s`). | Brake shoe material emissive ramps `#000000 → #F97316` (`15,800–18,800 ms`); subtle orange heat-shimmer particles rise (`count: 24`). | **Narration:** *"Ordinary friction brakes press pads directly against spinning steel wheels—converting motion straight into waste heat."*<br>**Subs:** `[14200..16600]` "Friction brakes clamp pads onto steel wheels," / `[16700..18900]` "converting kinetic energy straight into waste heat." | Pneumatic brake clamp hiss (`14,800 ms`) + metallic friction scrub (`15,800–18,800 ms`). | Piston stroke terminates flush at rim surface (zero interpenetration clipping). |
| `B2-S2-SH2` | `19,000–24,000 ms` (`5,000 ms`) | **Telemetry / Cost** · Close-up thermal cutaway + energy-loss bar | Locked `settle` (`FOV 32°`) with clean split telemetry band above | Glowing wheel rim lower-mid (`y:58%`), horizontal energy dissipation bar upper-mid (`y:28%`): `"100% Kinetic → Heat (Lost)"` | `Proposed`: `obj-wheelset-brake-assembly`; `Existing`: `gauge:resource-bar`, `text` (illustrative energy label + footnote) | Thermal bar fills `#F97316` (`19,400–22,600 ms`); floating waste-heat arrows drift upward and fade out. Source note: *"Illustrative energy balance — continuous grade braking."* | Soft emissive thermal pulse on rim edge. | **Narration:** *"On long mountain grades, friction shoes overheat rapidly, wear down fast, and throw away megawatts of usable energy."*<br>**Subs:** `[19200..21600]` "On long grades, shoes overheat and wear down," / `[21700..23900]` "throwing away megawatts of usable energy." | Steady tense synth pulse; muted metallic thermal tick. | Quantitative graphic carries unit (`MW` / `%`) and explicit illustrative note (`UNSUPPORTED_QUANTITATIVE_GRAPHIC` clean). |
| `B2-S2-SH3` | `24,000–29,000 ms` (`5,000 ms`) | **Reveal / Transition** · Pull-out & caliper release | `pull-out` (`camPos` retreats `z: 5.5 → 11.0`) revealing full `E-400` silhouette fading in around wheelset | Wheelset locks into exact front-axle mount of full `E-400` hull (`x:50%, y:52%`) | `Proposed`: `obj-wheelset-brake-assembly`, `obj-loco-e400` | Brake pistons retract cleanly (`24,500–25,400 ms`); orange glow cools to steel gray (`25,400–26,800 ms`); full locomotive hull materializes around bogie (`26,800–28,800 ms`). | Clean cyan wireframe scan sweep reveals full hull (`27,000–28,600 ms`). | **Narration:** *"Regenerative braking takes a smarter path—using the locomotive's own electric traction motors in reverse."*<br>**Subs:** `[24200..26500]` "Regenerative braking takes a smarter path:" / `[26600..28800]` "running the traction motors in reverse." | Friction scrub cuts out `25,000 ms`; clean resonant electronic chord enters `26,800 ms`. | Seamless spatial match from wheelset into Scene 3 locomotive chassis. |

##### Scene `B2-S3` — Chassis Cutaway: Inside the Electric Locomotive Powertrain (`29,000 ms – 45,000 ms`, Duration: `16,000 ms`)
- **Purpose:** Show the 4 core internal subsystems inside `E-400` in exact physical layout: Pantograph → Main Transformer → Bidirectional Inverter → Axle Traction Motors.
- **Location / Environment:** Clean studio cutaway stage (`#0F172A` deep technical stage with calibrated floor grid).
- **Characters & Objects:** `obj-loco-e400` with animated cutaway outer shell (`opacity: 1 → 0.14` ghosted steel) revealing color-coded internal bays.
- **Visual Composition:** Broad side-three-quarter cutaway (`FOV 34°`) with progressive 4-stage component highlight + single active leader callout per beat.
- **Lighting:** `Existing` `scientific-clinical` rig (clean neutral visibility across copper, blue, and emerald internals).
- **Transitions:** In: `match-dissolve` (`450 ms`); Out: `zoom-cut` (`350 ms`) into Scene 4 exploded traction motor.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S3-SH1` | `29,000–33,000 ms` (`4,000 ms`) | **Cutaway Reveal** · Wide 3/4 side view of `E-400` | Slow orbital sweep (`-25° → -12°`) | `E-400` spans horizontal mid-frame (`y:50%`), outer side hull slides upward/transparent (`29,400–31,200 ms`) | `Proposed`: `obj-loco-e400` (with separable `hull-side-panel` child node), internal powertrain bay nodes | Side hull panel detaches vertically `+1.6 u` and fades to `opacity: 0.12`, exposing Transformer (center), Inverter Cabinet (mid-left), and 6 Axle Traction Motors (lower bogies). | Subtle scanline highlight sweeps nose-to-tail (`29,400–31,000 ms`). | **Narration:** *"Strip away the steel shell, and an electric locomotive is one continuous power pathway from roof to rail."*<br>**Subs:** `[29200..31100]` "Strip away the shell: one continuous pathway" / `[31200..32900]` "connects roof wire to steel rail." | Soft mechanical panel-slide whoosh (`29,400 ms`). | Internal components stay rigidly parented to chassis coordinates (zero drift). |
| `B2-S3-SH2` | `33,000–37,000 ms` (`4,000 ms`) | **Motoring Direction** · Medium cutaway focus (Top → Bottom flow) | Subtle `reframe-down` tracing roof pantograph down to bogie axles | Active cyan energy flow (`#38BDF8`) travels Pantograph → Transformer → Inverter → Motors | `Proposed`: `obj-loco-e400`, `fx-3d-energy-conduit` (blue directional beads); `Existing`: `shape:badge` (`"MODE 1: MOTORING"`) | Cyan glowing pulses stream downward along 3D busbar spline (`speed: 1.8 u/s`); wheels accelerate forward under motor torque. | Clean directional arrow beads along busbars (`#38BDF8`). | **Narration:** *"Climbing uphill, current flows downward—from the overhead wire, through transformer and inverter, spinning the traction motors."*<br>**Subs:** `[33200..35100]` "Climbing uphill, current flows downward—" / `[35200..36900]` "powering the axle traction motors." | Ascending clean electronic pitch hum (`33,400–36,600 ms`). | Blue `#38BDF8` = Motoring direction established clearly. |
| `B2-S3-SH3` | `37,000–41,000 ms` (`4,000 ms`) | **Reversal Shift** · Medium cutaway focus (Bottom → Top flow) | Subtle `reframe-up` tracing bogie motors back up to roof pantograph | Busbar flow reverses cleanly to emerald (`#10B981`), streaming Wheels → Motors → Inverter → Transformer → Pantograph | `Proposed`: `obj-loco-e400`, `fx-3d-energy-conduit` (emerald reversed beads); `Existing`: `shape:badge` (`"MODE 2: REGENERATING"`) | At `37,600 ms` flow pauses `200 ms`, switches color `#38BDF8 → #10B981`, and reverses velocity upward along identical busbars. | Emerald glowing flow pulses move upward toward roof pantograph. | **Narration:** *"Descending downhill, the control system reverses the electrical torque: now the wheels drive the motors as generators."*<br>**Subs:** `[37200..39100]` "Descending downhill, electrical torque reverses:" / `[39200..40900]` "the wheels spin the motors as generators." | Crisp relay switch click at `37,600 ms`; harmonic tone shifts to rich emerald fifth. | Unambiguous directional + color inversion (`Blue Down` vs `Emerald Up`). |
| `B2-S3-SH4` | `41,000–45,000 ms` (`4,000 ms`) | **Target Isolation** · Push-in onto lead axle traction motor | Smooth `push-in` (`camPos` zooms directly onto bogie axle motor #1, `FOV 34°→28°`) | Traction motor #1 isolates center frame (`x:50%, y:50%`) as surrounding bogie dims (`opacity: 0.2`) | `Proposed`: `obj-traction-motor-assembly`; `Existing`: `caliper` (`"3-Phase AC Traction Motor"`) | Axle motor highlights copper stator housing; camera locks on shaft axis to match Scene 4 exploded view. | Subtle emerald rim outline around motor casing. | **Narration:** *"To see how a motor becomes a generator without changing a single gear, let's open the traction motor itself."*<br>**Subs:** `[41200..43100]` "How does one motor become a generator?" / `[43200..44900]` "Let's open the traction motor itself." | Rising zoom swell (`44,000–44,900 ms`). | Exact axial framing match into Scene 4 Shot 1. |

##### Scene `B2-S4` — Exploded View: Traction Motor Stator, Rotor & Slip Reversal (`45,000 ms – 63,000 ms`, Duration: `18,000 ms`)
- **Purpose:** Core electromechanical explanation using deterministic axial exploded-view choreography (`explode` behavior / kinematic part offsets) and magnetic-field vector visualization.
- **Location / Environment:** Clean studio technical stage (`#0F172A` with radial floor spot).
- **Characters & Objects:** `obj-traction-motor-assembly` composed of 5 separable child meshes: Outer Cooling Casing, Copper Stator Ring, Squirrel-Cage Rotor, Pinion Gear & Axle Gear, Magnetic Field Ring overlay.
- **Visual Composition:** Diagonal 3/4 exploded axis running upper-left to lower-right (`9:16` friendly—avoids clipping horizontally on `720px` width!).
- **Lighting:** `Existing` `scientific-clinical` with subtle warm copper bounce on windings.
- **Transitions:** In: `zoom-cut` (`350 ms`); Out: `wipe-left` (`400 ms`) to Scene 5 Inverter & Catenary Return.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S4-SH1` | `45,000–49,500 ms` (`4,500 ms`) | **Explode Reveal** · Medium close-up axial disassembly | Slow orbit (`+15° → -15°`, `FOV 32°`) around diagonal motor axis | 5 sub-parts separate cleanly along diagonal `(0.4, 0.85, 0)` axis (`45,400–47,600 ms`, `ease-in-out`) with zero mesh collision | `Proposed`: `obj-traction-motor-assembly` (5 named child parts); `Existing`: `caliper` labels (`"Stator Coils"`, `"Rotor"`, `"Pinion Gear"`) | Outer housing slides upper-left, copper stator holds center, rotor slides lower-right, pinion meshes with axle bull-gear at lower-right corner. | Crisp hairline leader dots connect 2 max labels (`Stator`, `Rotor`). | **Narration:** *"Inside the housing sit two key partners: a stationary ring of copper stator coils and a spinning metal rotor geared to the axle."*<br>**Subs:** `[45200..47300]` "Inside sit two partners: copper stator coils" / `[47400..49400]` "and a spinning rotor geared to the axle." | Precision mechanical unlatch + servo slide foley (`45,400–47,400 ms`). | All 5 separated sub-meshes stay comfortably inside `720×1280` safe area; zero Z-fighting. |
| `B2-S4-SH2` | `49,500–54,000 ms` (`4,500 ms`) | **Detail / Motoring Slip** · Macro front-oblique view along shaft axis | `push-in` (`FOV 32°→26°`) looking into stator bore | Copper stator ring surrounds rotor (`x:50%, y:48%`), rotating blue magnetic field ring spins slightly **faster** than rotor | `Proposed`: `obj-traction-motor-assembly`, `fx-3d-magnetic-field-ring` | Rotating blue field vector spins at `ω_field = 1.15 × ω_rotor` (`49,800–53,800 ms`); clean top badge reads `"Field Faster Than Rotor → Pulls Train"`. | Clean translucent cyan magnetic arc bands orbiting smoothly (`#38BDF8`). | **Narration:** *"Under power, the inverter spins a magnetic field slightly faster than the rotor—pulling the axle forward."*<br>**Subs:** `[49700..51800]` "Under power, the magnetic field spins faster—" / `[51900..53900]` "pulling the rotor and axle forward." | Smooth tonal hum matching `ω_field`. | Visual speed difference (`ω_field > ω_rotor`) is genuinely legible at `30 fps` (not blurred into aliasing). |
| `B2-S4-SH3` | `54,000–58,500 ms` (`4,500 ms`) | **Detail / Braking Slip** · Macro reversal of relative slip | Locked `settle` so eye reads relative angular speed clearly | Stator field ring turns emerald (`#10B981`) and slows to `ω_field = 0.85 × ω_rotor` while gravity drives rotor faster than field | `Proposed`: `obj-traction-motor-assembly`, `fx-3d-magnetic-field-ring` | At `54,600 ms` inverter drops excitation frequency; emerald magnetic lines lag behind the gravity-driven rotor, creating opposing electromagnetic drag torque + copper stator coils pulse bright emerald. | Emerald current pulses emerge outward from stator terminal leads. | **Narration:** *"To brake, the inverter dials that magnetic field slightly slower than the spinning rotor. Pushing against the field creates smooth resistance—and induces current back into the coils."*<br>**Subs:** `[54200..56300]` "To brake, the field slows below rotor speed—" / `[56400..58400]` "creating drag while inducing return current." | Frequency-shift hum drops cleanly at `54,600 ms`; bright electrical resonance builds. | Scientifically accurate 3-phase asynchronous/induction traction-motor negative-slip explanation. |
| `B2-S4-SH4` | `58,500–63,000 ms` (`4,500 ms`) | **Reassembly** · Medium close-up kinematic re-pack | `pull-out` (`FOV 26°→34°`) as parts glide smoothly back into assembled motor | All 5 sub-parts slide deterministically back to `offset = 0` (`59,000–61,400 ms`), emerald cable pulses out top terminal | `Proposed`: `obj-traction-motor-assembly`, `fx-3d-energy-conduit` | Exact reverse axial animation re-seats rotor, stator, and cooling shell flush (`61,400 ms`), triggering clean locking highlight. | Emerald power pulse shoots up output busbar out top of frame. | **Narration:** *"Not a single brake pad touches steel—yet hundreds of kilowatts of braking force hold the train steady."*<br>**Subs:** `[58700..60800]` "No brake pad touches steel—" / `[60900..62900]` "yet smooth electromagnetic drag holds the train." | Crisp mechanical lock click (`61,400 ms`); `whoosh` into Scene 5. | Reassembled motor matches Scene 3 exact dimensions with zero gap/offset residue. |

##### Scene `B2-S5` — Power Electronics: Inverter Conditioning & Catenary Feed (`63,000 ms – 79,000 ms`, Duration: `16,000 ms`)
- **Purpose:** Explain why raw variable-frequency generator power cannot go straight onto the grid—the bidirectional inverter + transformer match overhead catenary frequency/voltage (e.g., `25 kV AC` or DC catenary, explicitly noted as representative `25 kV 50/60 Hz` AC mainline).
- **Location / Environment:** Interior electronics bay cutaway → locomotive roof transformer & pantograph.
- **Characters & Objects:** `obj-inverter-cabinet` (IGBT/SiC power module racks + DC link capacitors), `obj-main-transformer`, `obj-pantograph-rig`.
- **Visual Composition:** Modular 3D rack cutaway paired with clean live waveform insert (variable AC → smooth DC link → grid-locked AC).
- **Lighting:** `Existing` `cool-tech` lighting rig with emerald/amber status LEDs.
- **Transitions:** In: `wipe-left` (`400 ms`); Out: `fade` (`450 ms`) to Scene 6 mountain viaduct descent.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S5-SH1` | `63,000–68,000 ms` (`5,000 ms`) | **Establish Subsystem** · Medium 3/4 view of inverter cabinet | Slow `push-in` (`camPos` gliding past heatsink fins) | Inverter cabinet center (`x:50%, y:50%`), waveform HUD card clean upper band (`y:20%`) | `Proposed`: `obj-inverter-cabinet`, `diagram-ac-dc-ac-waveform`; `Existing`: `text`, `shape:callout-box` | Raw irregular variable-frequency AC waveform enters left busbar (`63,400 ms`), converts to flat steady emerald DC link in middle capacitor bank (`65,200 ms`). | Subtle emerald busbar pulse + synchronized waveform phase scroll. | **Narration:** *"As the train slows, the generator's frequency constantly drops—so raw motor current can't go straight onto the overhead line."*<br>**Subs:** `[63200..65500]` "As the train slows, generator frequency drops—" / `[65600..67900]` "so raw current can't hit the overhead line yet." | Clean rhythmic semiconductor switching pulse (`-22 dB`). | Waveform HUD never overlaps 3D inverter fins (`TEXT_FOCAL_COLLISION` clean). |
| `B2-S5-SH2` | `68,000–73,500 ms` (`5,500 ms`) | **Mechanism / Sync** · Close-up on IGBT switching stage & transformer | `pan-right` tracking emerald busbar from inverter output into copper-wound main transformer | Inverter left (`x:32%`), copper transformer right (`x:68%`), clean phase-lock badge `"Grid Frequency Matched"` | `Proposed`: `obj-inverter-cabinet`, `obj-main-transformer`, `fx-3d-energy-conduit` | Second inverter stage synthesizes crisp synchronized sine wave (`68,800–71,200 ms`); transformer steps voltage up (`1.5 kV → 25 kV` representative mainline label with illustrative note). | Clean synchronized emerald sine wave locks to golden reference grid wave. | **Narration:** *"High-speed solid-state inverters reshape that current into clean DC, then synchronize it precisely to the overhead line's voltage and frequency."*<br>**Subs:** `[68200..70800]` "Solid-state inverters reshape the current" / `[70900..73400]` "to match overhead voltage and frequency." | Harmonic phase-lock `chime` at `71,200 ms`. | Explicit unit (`kV`) & representative mainline footnote present. |
| `B2-S5-SH3` | `73,500–79,000 ms` (`5,500 ms`) | **Exit to Roof** · Tilt-up following high-voltage bushing through roof to pantograph | Smooth `reframe-up` (`camPosY 1.8 → 6.2`) breaking cleanly out through locomotive roof into daylight | Roof insulator bushing lower-mid (`y:68%`), raised pantograph center (`y:44%`), copper catenary wire upper (`y:28%`) | `Proposed`: `obj-pantograph-rig`, `obj-loco-e400`, `env-catenary-wire`, `fx-3d-energy-conduit` | Emerald energy pulses travel up ceramic insulator, across articulated pantograph arms, and split outward left and right along the copper overhead contact wire. | Crisp emerald flow pulses race outward along overhead wire. | **Narration:** *"Stepped back up through the main transformer, recovered electricity flows right back up the pantograph into the copper catenary."*<br>**Subs:** `[73700..76200]` "Stepped up through the main transformer," / `[76300..78800]` "power flows right back into the catenary wire." | Electric surge transition swell (`77,500–78,900 ms`). | Seamless spatial bridge back to exterior mountain corridor in Scene 6. |

##### Scene `B2-S6` — Track-Level Kinematics: Controlled Descent Along the Viaduct (`79,000 ms – 95,000 ms`, Duration: `16,000 ms`)
- **Purpose:** Reconnect internal electrical flow to macro train motion on the same `env-pass-viaduct` corridor—showing speed holding steady while megawatts flow upward into the catenary.
- **Location / Environment:** `env-pass-viaduct` (consistent alpine daylight, further downrange along viaduct piers).
- **Characters & Objects:** `obj-loco-e400` + 4 `obj-hopper-car`, catenary gantries, live speed & regeneration readout.
- **Visual Composition:** Hero 3/4 exterior tracking with translucent X-ray energy overlay showing green flow rising from all 6 bogie motors to the roof wire.
- **Lighting:** `Existing` `architectural-daylight`.
- **Transitions:** In: `fade` (`450 ms`); Out: `pull-out` / `match-dissolve` (`500 ms`) into Scene 7 wide two-train substation exchange.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S6-SH1` | `79,000–84,000 ms` (`5,000 ms`) | **Macro Proof** · Wide tracking 3/4 view of `E-400` on viaduct | Smooth parallel dolly matching train velocity (`v = 9.5 u/s`) | `E-400` + 2 lead hoppers cross stone-concrete viaduct arches; translucent emerald energy ribbon flows up pantograph into wire | `Proposed`: `env-pass-viaduct`, `obj-loco-e400`, `obj-hopper-car`, `fx-3d-energy-conduit` | Train descends smoothly at steady `60 km/h` (speedometer steady, zero acceleration); catenary overhead glows emerald ahead of locomotive. | Clean emerald current pulses streaming along catenary ahead toward substation. | **Narration:** *"Now watch the entire consist on the mountain grade: speed stays locked at sixty kilometers per hour—without overheating a single brake shoe."*<br>**Subs:** `[79200..81600]` "On the grade, speed holds steady at 60 km/h—" / `[81700..83900]` "without overheating a single brake shoe." | Confident rhythmic synth groove + smooth rail roll (`-20 dB`). | Identical viaduct arch geometry, ballast color, and `E-400` livery as Scene 1. |
| `B2-S6-SH2` | `84,000–89,500 ms` (`5,500 ms`) | **Telemetry Insert** · Medium high-angle with dual clean gauges | Gentle `push-in` on roof pantograph + clean upper HUD telemetry strip | Upper band (`y:22%`): `"Speed: 60 km/h (Steady)"` + `"Regen Output: +3.8 MW"` (illustrative heavy-haul figure, explicitly labeled) | `Proposed`: `obj-loco-e400`, `env-catenary-wire`; `Existing`: `counter` (`0.0→3.8 MW`), `gauge:dial` | Power counter ramps cleanly `0.0 → 3.8 MW` (`84,400–87,800 ms`) and locks; source footnote `"Illustrative heavy electric freight loco rating (typically 3–6 MW peak)"` stays legible above captions. | Subtle emerald glow lock on counter at `3.8 MW`. | **Narration:** *"A heavy electric freight locomotive can feed several megawatts of electrical power back into the traction line during a steady descent."*<br>**Subs:** `[84200..86800]` "One heavy freight locomotive can feed" / `[86900..89400]` "several megawatts back into the line." | Soft ascending data chime at `87,800 ms`. | Explicit illustrative note & realistic `3–6 MW` range (avoids fabricated precision). |
| `B2-S6-SH3` | `89,500–95,000 ms` (`5,500 ms`) | **Bridge to Grid** · Camera pulls high above catenary wire, tracking emerald pulses forward | Crane `pull-out` & `pan-right` chasing emerald wire pulses ahead of `E-400` toward distant traction substation | Emerald pulses streak along overhead wire from left (`E-400`) toward glowing traction substation compound right-mid | `Proposed`: `env-pass-viaduct`, `obj-traction-substation`, `fx-3d-energy-conduit` | Camera lifts cleanly to `45°` overhead technical elevation, revealing parallel Track 2 and the traction substation ahead. | Emerald pulses brighten as they reach substation feeder bus. | **Narration:** *"But electricity has to go somewhere the instant it's generated—so who catches all those megawatts?"*<br>**Subs:** `[89700..92200]` "Electricity needs an instant destination—" / `[92300..94900]` "so who catches all those megawatts?" | Building pulse transition into Scene 7 payoff. | Continuous spatial camera lift into Scene 7 overhead rail network. |

##### Scene `B2-S7` — Grid-Scale Exchange: Powering an Ascending Sister Train (`95,000 ms – 111,000 ms`, Duration: `16,000 ms`)
- **Purpose:** Show the system-level payoff: descending `E-400` feeds Track 1 catenary → traction substation busbar → Track 2 catenary → ascending sister train `E-402` climbing the opposite grade!
- **Location / Environment:** `env-pass-viaduct` wide double-track sector with `obj-traction-substation` beside tracks.
- **Characters & Objects:** `obj-loco-e400` (descending Track 1, emerald regen), `obj-loco-e402` (ascending Track 2, drawing blue/emerald power), `obj-traction-substation`.
- **Visual Composition:** High overhead 3/4 technical layout (`48°` pitch) keeping both tracks, substation, and energy arc completely readable on `720×1280`.
- **Lighting:** `Existing` `architectural-daylight` with crisp emissive feeder lines.
- **Transitions:** In: `match-dissolve` (`500 ms`); Out: `wipe-left` (`400 ms`) to Scene 8 engineering limits & closing.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S7-SH1` | `95,000–100,500 ms` (`5,500 ms`) | **System Layout** · Overhead 3/4 two-track technical view | Slow orbital pan (`-10° → +8°`, `FOV 38°`) framing both tracks & substation | Track 1 upper-left (`E-400` descending), Traction Substation center-right (`x:68%, y:46%`), Track 2 lower-left (`E-402` climbing uphill) | `Proposed`: `env-pass-viaduct`, `obj-loco-e400`, `obj-loco-e402`, `obj-traction-substation`, `fx-3d-energy-conduit` | Both trains move smoothly in opposite directions on parallel tracks; emerald pulses exit `E-400` pantograph, cross feeder bridge at substation, and stream directly into `E-402`'s raised pantograph. | Glowing emerald-to-cyan transfer arc across overhead cross-feeder. | **Narration:** *"Often, another train climbing the same mountain pass draws that recovered energy directly through the shared overhead wire."*<br>**Subs:** `[95200..97800]` "Often, another train climbing the same grade" / `[97900..100400]` "draws that recovered power straight from the wire." | Full triumphant technical synth theme enters `95,400 ms`; harmonic lock on cross-feeder transfer. | Both trains maintain exact track alignment (`Track 1` vs `Track 2` separation `>= 4.5 u`), zero wheel/rail drift. |
| `B2-S7-SH2` | `100,500–106,000 ms` (`5,500 ms`) | **Substation Detail** · Medium close-up on traction substation & wayside storage | Slow `push-in` onto substation transformer yard & battery/grid tie | Substation transformers left (`x:36%`), reversible inverter / wayside storage right (`x:66%`), 2 clean labels: `"1. Nearby Train"`, `"2. Reversible Grid / Storage"` | `Proposed`: `obj-traction-substation`, `fx-3d-energy-conduit`; `Existing`: `shape:badge` | When `E-402` crests ridge (`102,400 ms`), excess emerald pulses route cleanly through reversible substation inverter into outgoing high-voltage utility pylons. | Crisp green flow splits cleanly between Track 2 and grid pylon. | **Narration:** *"If no nearby train needs the power, modern reversible substations—or trackside battery banks—capture it and return it to the utility grid."*<br>**Subs:** `[100700..103300]` "With no climbing train nearby, reversible substations" / `[103400..105900]` "or trackside batteries return power to the grid." | Crisp electrical relay transfer click (`102,400 ms`) + uplifting chord. | Accurately explains grid-receptivity requirement (does not falsely imply all legacy substations are reversible). |
| `B2-S7-SH3` | `106,000–111,000 ms` (`5,000 ms`) | **Payoff Crossing** · Dynamic low-mid 3/4 as `E-400` and `E-402` pass on viaduct | Locked low-3/4 tripod shot (`settle`) as two consists cross cleanly in opposite directions | `E-400` passes foreground left→right, `E-402` passes midground right→left, bright emerald arc links overhead wires | `Proposed`: `env-pass-viaduct`, `obj-loco-e400`, `obj-loco-e402`, `fx-3d-energy-conduit` | Clean deterministic crossing at `108,200 ms`; subtle Doppler air-rush foley. | Subtle overhead wire energy pulse connecting the two pantographs at crossing beat. | **Narration:** *"One train descending literally helps lift another train up the mountain—cutting total corridor electricity demand substantially."*<br>**Subs:** `[106200..108600]` "One descending train literally helps lift another—" / `[108700..110900]` "slashing corridor electricity demand." | Clean train-pass air whoosh at `108,200 ms` + resonant synth swell. | Visual payoff reads clearly on `720px` vertical screen without overlapping train hulls. |

##### Scene `B2-S8` — Engineering Limits & Closing Synthesis: Brake Blending (`111,000 ms – 126,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Preserve scientific/engineering credibility by showing real-world limits (rheostatic resistor-grid fallback + low-speed pneumatic brake blending to a full stop) and delivering a clean finished closing state.
- **Location / Environment:** `env-pass-viaduct` arriving at valley yard platform (`x = +140`) → clean dark slate closing plate.
- **Characters & Objects:** `obj-loco-e400` slowing smoothly from `30 km/h → 0 km/h` into yard, brake-blend progress bar (`Regen %` vs `Pneumatic Friction %`).
- **Visual Composition:** Split-readout locomotive arrival → final closing synthesis card with completed `0 km/h` parked state.
- **Lighting:** `Existing` `architectural-daylight` fading cleanly to `#0F172A` closing card.
- **Transitions:** In: `wipe-left` (`400 ms`); Out: `fade` (`600 ms` end hold).

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B2-S8-SH1` | `111,000–116,000 ms` (`5,000 ms`) | **Engineering Limit** · Medium cutaway of roof resistor bay + bogie brake blend | `push-in` on roof dynamic-brake fan louvers & lower brake caliper | Upper HUD bar shows live blending: `Regen 85% → 0%` as speed drops `30 → 0 km/h`, `Friction 15% → 100%` below `10 km/h` | `Proposed`: `obj-loco-e400` (roof resistor louver bay), `obj-wheelset-brake-assembly`; `Existing`: `gauge:resource-bar` | If line is non-receptive, roof resistor fan spins (`ω = 12 rad/s`) venting amber heat; below `10 km/h` (`113,800 ms`), pneumatic calipers clamp smoothly to bring wheels to exact `0 rad/s` stop at `115,600 ms`. | Controlled warm amber shimmer from roof louvers (`111,800–113,400 ms`), then pneumatic brake settle. | **Narration:** *"Regeneration has limits: if the line can't accept power, onboard resistor grids vent the excess—and at walking speed, air brakes smoothly blend in to hold a full stop."*<br>**Subs:** `[111200..113600]` "If the line is full, resistor grids vent excess—" / `[113700..115900]` "and air brakes blend in for the final stop." | Soft pneumatic air-brake hiss at `113,800 ms`, clean steel halt at `115,600 ms`. | Wheel angular velocity reaches exact `0.00 rad/s` at `115,600 ms` (no lingering creep). |
| `B2-S8-SH2` | `116,000–121,000 ms` (`5,000 ms`) | **Completed Payoff** · Medium 3/4 hero shot of parked `E-400` in valley yard | Slow `pull-out` (`camPos` orbiting gently `+10°` around halted `E-400`) | `E-400` stands gleaming at yard siding (`y:56%`); clean 3-item summary badge upper-mid: `"1. Reverse Slip · 2. Grid Sync · 3. Blended Stop"` | `Proposed`: `obj-loco-e400`, `env-pass-viaduct` (valley yard end); `Existing`: `text`, `shape:badge` | Summary badges illuminate cleanly (`116,500`, `117,800`, `119,100 ms`); headlight dims softly to yard parking mode. | Calm daylight shadow hold; zero frantic particles. | **Narration:** *"By turning motors into generators and synchronizing every watt back to the wire, heavy electric rail turns gravity from a hazard into fuel."*<br>**Subs:** `[116200..118600]` "Turning motors into generators turns gravity" / `[118700..120900]` "from a braking hazard into clean fuel." | Warm resolving final synth chord at `119,200 ms`. | Final scene resolves cleanly in a finished state (train halted, metrics complete). |
| `B2-S8-SH3` | `121,000–126,000 ms` (`5,000 ms`) | **Closing Hold** · Technical end card & engineering scope note | Deliberate static `settle` (`holdJustification`: closing takeaway & simulation disclosure) | Headline center (`y:42%`): `"GRAVITY INTO GRID"`; disclosure footer (`y:66%`): *"Deterministic kinematic visualization · Illustrative 25 kV AC electric freight traction architecture."* | `Existing`: `text`, `shape:divider` | Clean static hold `121,000–125,400 ms`, `600 ms` smooth fade-out on audio/visuals. | Zero distracting motion. | **Narration:** *(Musical resolution tail `121,000–126,000 ms`.)*<br>**Subs:** *(Clear.)* | Clean harmonic tail fades to silence at `125,800 ms`. | Explicitly discloses deterministic kinematic visualization (no false physics-engine claim). |

*(Duration verification: `14,000 + 15,000 + 16,000 + 18,000 + 16,000 + 16,000 + 16,000 + 15,000 = 126,000 ms` = `126.0 s` exact.)*

#### D. Asset Requirements (Blueprint 2)

| Asset ID | Status | Family | Visual Purpose | Variants / Parameters | Actions Supported | Dependencies | Rendering Approach |
|---|---|---|---|---|---|---|---|
| `industrial-turbine`, `data-towers`, `architectural-monument` | **Existing** | Native 3D Primitives | Reference baseline PBR geometry patterns & industrial fallback archetypes | Existing `threeConfig` (`metalness`, `roughness`, `lightingPreset`, `animationBehaviors`) | `rotate`, `orbit`, `explode`, `path-follow` | `motionThreeRenderer.ts`, `motionThreeBehaviors.ts` | Native Three.js PBR |
| `gauge`, `caliper`, `counter`, `text`, `shape`, `path` | **Existing** | Technical Overlays | Speed/MW readouts, grade calipers, waveforms, badges | Existing `motionTypes.ts` configs | Keyframed `revealProgress`, `pathProgress` | `motionCanvasEngine.ts` | Procedural 2D Canvas Overlay |
| `proposed:obj-loco-e400` / `obj-loco-e402` | **Proposed** | Vehicles / Machinery (3D) | Articulated low-poly electric freight locomotive with separable cutaway side hull, bogies, roof resistor fan, dual pantographs | `liveryColor`, `stripeColor`, `cutawayShellOpacity (0..1)`, `wheelAngleRad`, `pantographHeight`, `resistorFanAngle` | Deterministic track spline travel, wheel rotation `v/r`, shell cutaway lift, roof fan spin | Shared multi-entity 3D scene graph + hierarchical child joints | Native Three.js Low-Poly PBR |
| `proposed:obj-hopper-car` | **Proposed** | Vehicles (3D) | Coupled low-poly freight ore hopper car (instanced ×4 per consist) | `loadFill (0..1)`, `wheelAngleRad` | Spline-offset coupling behind locomotive | Instanced mesh / shared scene graph | Native Three.js Instanced PBR |
| `proposed:obj-wheelset-brake-assembly` | **Proposed** | Machinery (3D) | Close-up steel wheelset + pneumatic brake calipers + emissive thermal brake shoes | `wheelAngleRad`, `caliperClamp (0..1)`, `shoeHeatGlow (0..1)` | Caliper clamp/retract, thermal emissive ramp, synchronized wheel spin | Hierarchical pivot/prismatic joint rig | Native Three.js PBR |
| `proposed:obj-traction-motor-assembly` | **Proposed** | Machinery / Scientific (3D) | 5-part separable 3-phase AC traction motor (casing, copper stator, squirrel-cage rotor, pinion/bull gears) | `explodeFactor (0..1)`, `rotorAngleRad`, `fieldAngleRad`, `mode: motor/regen` | Axial explode/reassemble, independent rotor vs magnetic-field angular velocity | Named child transforms + `fx-3d-magnetic-field-ring` | Native Three.js PBR |
| `proposed:obj-inverter-cabinet` / `obj-main-transformer` / `obj-pantograph-rig` | **Proposed** | Machinery / Power Electronics (3D) | Internal IGBT power bay, stepped copper main transformer, articulated scissor pantograph | `activeBusColor`, `pantographExtension (0..1)` | Scissor linkage IK/analytic angle keeping collector horizontal & flush to wire | Analytic 4-bar scissor kinematics | Native Three.js PBR |
| `proposed:env-pass-viaduct` / `obj-traction-substation` | **Proposed** | Environments / Infrastructure (3D) | Persistent `320 u` double-track `2.2%` mountain grade viaduct, instanced catenary gantries, overhead wire, traction substation yard | `trackGradePct`, `catenaryFlowColor`, `catenaryFlowDir (-1..+1)` | Persistent world coordinate staging across Scenes 1, 6, 7, 8 | Shared 3D world scene + instanced gantries | Native Three.js Low-Poly World |
| `proposed:fx-3d-energy-conduit` / `fx-3d-magnetic-field-ring` | **Proposed** | Technical VFX (3D) | Deterministic shader/instanced directional current pulses along 3D splines + rotating magnetic flux arcs | `direction (-1..+1)`, `speed`, `colorHex`, `intensity` | Instant color & flow-direction reversal driven by timeline `t` | Shared 3D scene spline evaluator | Native Three.js Instanced/Shader |
| `proposed:diagram-ac-dc-ac-waveform` | **Proposed** | Technical Diagrams (2D) | Synchronized 3-stage waveform insert (variable AC → DC link → grid-locked AC) | `inputFreqHz`, `gridLocked: boolean` | Continuous deterministic phase scroll | Canvas 2D overlay layer | Procedural 2D Canvas |

#### E. Animation & Audio Synchronization (Blueprint 2)
- **Synchronized Event Spine:**
  - `5,400 / 6,600 / 7,800 / 9,000 ms`: Bogie suspension micro-dip locks to steel rail-joint clack foley.
  - `14,800 ms`: Pneumatic brake pistons clamp wheel rim locks to air-brake clamp hiss + thermal ramp start.
  - `37,600 ms`: Busbar flow switches blue→emerald & reverses upward locks to relay click + harmonic pitch shift.
  - `45,400–47,600 ms`: 5-part traction motor axial explode locks to precision mechanical servo slide.
  - `54,600 ms`: Magnetic field slows below rotor speed (`ω_field < ω_rotor`) locks to descending inverter harmonic.
  - `108,200 ms`: `E-400` and `E-402` pass on viaduct locks to subtle air-pass whoosh + peak musical chord.
  - `115,600 ms`: Wheels halt at exact `0.00 rad/s` locks to final pneumatic release puff.
- **Audio & Subtitles:** Voiceover `-16 LUFS`, technical underscore `-30 LUFS` under voice, foley `-22..-18 LUFS`. Subtitles strictly lower safe zone (`y: 83%–92%`, `<= 40 chars/line`, `<= 16 CPS`), zero collision with anchored 3D callouts (callouts restricted to `y: 14%–76%`).

#### F. Continuity Rules (Blueprint 2)
1. **Persistent Corridor Geometry:** `env-pass-viaduct` retains identical `2.2%` downward slope (left-to-right), viaduct pier spacing (`24 u`), gantry spacing (`24 u`), and substation position (`x = +60, z = -18`) across Scenes 1, 6, 7, and 8.
2. **Locomotive Identity Lock:** `obj-loco-e400` keeps slate `#334155` hull, `#EAB308` stripe, number `E-400`, rear-raised pantograph, and 4 ore hoppers across every exterior and cutaway scene.
3. **Color Grammar Lock:** Motoring = Cyan `#38BDF8`, Regeneration = Emerald `#10B981`, Thermal Friction/Resistor Waste = Orange-Red `#F97316` / `#EF4444`.
4. **Kinematic Truthfulness:** Wheel spin always satisfies `Δθ = Δs / r_wheel`; scissor pantograph top shoe stays parallel and flush (`Δy <= 0.01 u`) with catenary wire; exploded motor parts reassemble back to exact `0.000` local offset.

#### G. Acceptance Criteria (Blueprint 2)
- **Kinematic & Geometric Integrity:** Zero wheel-slip drift (`|Δθ - Δs/r| < 1%`), zero caliper-into-rim clipping, zero exploded-part out-of-frame cropping on `720×1280`, zero Z-fighting across all 26 shots.
- **3D Rendering & Governance:** Renders with native Three.js WebGL (zero pending GLTF/HDRI bypass; `REVIEW_STATUS_PENDING` assets remain untouched); WebGL failure fails closed in WebM/Chromium export with explicit diagnostic.
- **Parity & Performance:** Total frame render time stays within server export budget (`3,780` frames @ `720×1280`), Preview vs WebM vs Server MP4 SSIM `>= 0.90` at all sampled keyframes, zero `ASSET_RESOLUTION_FAILURE` / `VISUAL_STAGNATION` / `UNSUPPORTED_QUANTITATIVE_GRAPHIC` QA errors.

---
### Blueprint 3 — Isometric Miniature World
#### *"Four Seasons on the Alder River: How a Valley Village Adapts From Thaw to Snow"*

#### A. Production Brief
- **Single natural-language input prompt:**
  > *"Create a 2-minute vertical isometric miniature-world visual story following one persistent riverside village called Alderbrook across a complete year—from spring snowmelt and timber barge launches, through busy summer market footpaths and terraced wheat harvests, into autumn foliage shifts and a rising river squall managed at the watermill sluice, and finally into winter snowfall with glowing hearth windows and frozen river margins. Keep the exact same village buildings, stone bridge, watermill, cedar forest, roads, river, boats, and villagers recognizable from every camera angle."*
- **Production title:** `Four Seasons on the Alder River: How a Valley Village Adapts From Thaw to Snow`
- **Intended audience:** General storytelling, environmental/geography, cultural-history, and miniature-world audiences on mobile video.
- **Narrative objective:** Demonstrate persistent spatial world-building where one coherent miniature diorama transforms continuously across weather, lighting, water level, vegetation, and seasonal cycles while every architectural, geographic, and human entity retains its identity and exact world coordinates across all camera pans, zooms, and scene cuts.
- **Genre & tone:** Poetic isometric miniature documentary / living diorama storytelling. Tactile, serene, observant, richly detailed without clutter.
- **Target duration:** `120.0 s` (`120,000 ms` exactly across 8 scenes and 24 shots).
- **Aspect ratio & resolution:** `9:16` vertical (`720×1280` primary golden fixture; `16:9` `1280×720` secondary layout variant).
- **Frame rate:** `30 fps` (`3,600` frames total; pixel workload = `720 × 1280 × 3600 = 3.318B`, `44.5%` of `MAX_SERVER_MOTION_PIXEL_BUDGET`).
- **Visual direction:** True orthographic isometric projection (locked `45°` azimuth, `35.264°` isometric elevation `atan(1/√2)` via `THREE.OrthographicCamera` — **Proposed** extension to `motionThreeRenderer.ts`) with crisp stylized low-poly/diorama craft materials, miniature tabletop bevel edge on the `120×120` world plateau, warm sun-cast shadow silhouettes, restrained atmospheric haze, and clean minimal typographic season markers.
- **Audio direction:** Warm calm documentary narrator (`-16 LUFS`, ~135 WPM with generous scenic breathing room), acoustic chamber ensemble (woodwind/harp/cello motif evolving instrumentally by season: light flute in spring, acoustic guitar in summer, viola/percussion in autumn storm, soft celesta/strings in winter), continuous spatialized river ambience shifting smoothly from spring rush → gentle summer stream → autumn surge → muffled icy winter trickle.

#### B. Visual Bible
- **Seasonal Color Palette Progression (`seasonProgress: 0.00 → 1.00`):**
  - **Spring (`0.00–0.25`):** Fresh Meadow `#7CB342`, Alder River Glacial Teal `#38BDF8`, Timber Roof `#A16207`, Blossom Pink `#F9A8D4`, Clear Morning Sky Tint `#E0F2FE`.
  - **Summer (`0.25–0.50`):** Deep Cedar `#2E6F40`, Golden Wheat Terrace `#EAB308`, Warm River Azure `#0284C7`, Sun-Baked Cobble `#D6C7B2`, Sun Key `#FFF7ED`.
  - **Autumn (`0.50–0.75`):** Maple Rust `#D97706`, Birch Ochre `#F59E0B`, Storm Slate Water `#334155`, Wet Timber `#574133`, Squall Cloud Ambient `#475569`.
  - **Winter (`0.75–1.00`):** Snow Mantle `#F1F5F9`, Shadow Snow Blue `#CBD5E1`, Dark Pine Needle `#1E3A2F`, Frozen Margin Ice `#BAE6FD`, Warm Hearth Window Glow `#FBBF24`.
- **Visual Language:** Tactile stylized wooden/clay miniature diorama (`flatShading: true` on rocks/cliffs/foliage clusters, crisp beveled eaves on timber-framed cottages, animated normal/UV flow ripple on river surface). No photorealistic noisy bark textures that shimmer at `720px` width.
- **Lighting Direction:** Single primary directional sun casting crisp soft PCF shadows across the plateau, plus hemisphere sky/ground fill and practical warm emissive windows (`#FBBF24`) & lanterns that turn on automatically as `timeOfDay` transitions into storm/dusk/winter.
- **Camera Language:** **Strict orthographic isometric continuity** (`azimuth: 45°` canonical default; optional deliberate `±90°` stepped cardinal orbit only on major establishing transitions—never free perspective drift!). Camera movement uses orthographic pan (`targetX`, `targetZ`) along river/road splines and smooth orthographic zoom (`orthoHalfHeight: 38 → 14` wide-to-close-up) so parallel rooflines and cobblestone roads remain mathematically parallel at every zoom level.
- **Persistent World Coordinate System (`Alderbrook Valley`, `120 × 120` world units, origin `(0, 0, 0)` at Stone Bridge center):**
  - **Alder River Spline (`R-01`):** Flows strictly **North-West `(-58, 0, -56)` → South-East `(+58, 0, +56)`** (`+X, +Z` downstream vector) along carved valley channel (`y = 0.0` nominal water surface, rising to `y = +0.55` during Scene 6 autumn squall).
  - **Landmark Fixed Coordinates (Immutable across all 8 scenes):**
    - `bld-stone-bridge` `(0, 0, 0)`: Two-arch stone bridge spanning Alder River along NE–SW road axis (`R-Road-Main`).
    - `bld-watermill` `(-12, 0.2, -10)`: West-bank timber mill with rotating wooden waterwheel (`r = 2.2 u`) + controllable wooden sluice gate on side flume.
    - `bld-market-hall` `(+16, 1.8, -8)`: East-bank stone-and-timber market square with 4 cloth awnings (terracotta & cream stripes).
    - `bld-cottages-cluster` (`6` uniquely placed cottages with fixed IDs `cot-01..cot-06`): East terrace `(+22, 2.0, -22)`, `(+30, 2.2, -12)`, `(+24, 1.8, +8)`; West bank `(-24, 1.5, +6)`, `(-18, 1.6, +18)`, `(-30, 2.4, -20)`.
    - `zone-terraced-fields` `(+26..+50, 2.5..6.0, +10..+42)`: 3 stepped agricultural terraces on sunny SE hillslope.
    - `zone-cedar-forest` `(-54..-22, 2.0..12.0, -54..-14)`: NW upland conifer & deciduous ridge (mix of evergreen pines + seasonal maples/alders).
    - `zone-timber-wharf` `(-34, 0.2, -32)`: Upper-river log landing where river barges launch.
- **Recurring Miniature Entities (Persistent IDs):**
  - `veh-barge-alder1`: Flat-bottomed oak river barge (`6.0 × 2.2 u`) with red-ochre pennant, navigated downstream along `R-01` by boatman `vil-tomas`.
  - `veh-oxcart-01`: Wooden two-wheel grain/timber cart traversing `R-Road-Main` across `bld-stone-bridge` to `bld-market-hall`.
  - `vil-mira` (red shawl, miller), `vil-tomas` (navy tunic, boatman), `vil-harlan` (ochre cloak, farmer/cart driver), plus 8 deterministic background villagers following road/square waypoint schedules.

#### C. Scene & Shot Breakdown (Exact Total = `120,000 ms`)

##### Scene `B3-S1` — Spring Thaw: Establishing Alderbrook Valley (`0 ms – 15,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Establish the full persistent `120×120` Alderbrook plateau, exact geographic layout, river flow direction, and spring snowmelt transition.
- **Location / Environment:** Full Alderbrook Valley (`seasonProgress: 0.04 → 0.14`, early spring morning).
- **Characters & Objects:** Entire village plateau, receding winter snow patches on NW ridge, active watermill wheel, `vil-mira` at mill deck.
- **Visual Composition:** High orthographic overview pulling gently closer onto the stone bridge and watermill junction; subtle season badge upper-left (`"SPRING · THAW"`).
- **Lighting:** Crisp pale-gold spring morning sun (`azimuth 35°, elevation 44°`).
- **Transitions:** In: `none` (`0 ms`); Out: `match-dissolve` (`450 ms`) panning up to timber wharf.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S1-SH1` | `0–5,500 ms` (`5,500 ms`) | **Establish World** · Wide isometric plateau overview | Orthographic zoom-in (`orthoHalfHeight: 42 → 32`, target `(-4, 0, -4) → (0, 0, 0)`) | Entire beveled valley plateau visible: NW forest, Alder River cutting NW→SE, Stone Bridge dead center `(0,0,0)`, East Market Square & cottages | `Proposed`: `world-alderbrook-terrain`, `water-river-alder`, `kit-village-cottages`, `bld-stone-bridge`, `bld-watermill`, `bld-market-hall`, `kit-trees-seasonal`; `Existing`: `text` (title card) | Upland ridge snow mask recedes smoothly (`snowCoverage: 0.28 → 0.08`, `500–4,500 ms`); river surface UV flows steadily NW→SE (`speed: 1.4 u/s`). Title `"FOUR SEASONS ON THE ALDER"` reveals upper-third (`600–2,400 ms`). | Gentle meltwater whitewater foam streaks at bridge piers (`proposed:fx-water-foam`). | **Narration:** *"High in a cedar valley sits Alderbrook—one small riverside village shaped entirely by the rhythm of four seasons."*<br>**Subs:** `[200..2700]` "High in a cedar valley sits Alderbrook—" / `[2800..5400]` "a village shaped by the rhythm of four seasons." | Light spring flute & harp arpeggio enters `0 ms`; crisp rushing snowmelt river ambience (`-20 dB`). | Orthographic lines strictly parallel; all landmarks match canonical world coordinates. |
| `B3-S1-SH2` | `5,500–10,000 ms` (`4,500 ms`) | **Detail / Living World** · Medium isometric shot on watermill & bridge | Smooth orthographic pan `(0,0,0) → (-12,0,-10)` & zoom (`orthoHalfHeight: 32 → 18`) | `bld-watermill` center-left, spinning wheel dipping into mill race, `bld-stone-bridge` lower-right edge | `Proposed`: `bld-watermill`, `bld-stone-bridge`, `vil-mira`, `water-river-alder` | Waterwheel rotates deterministically (`ω = 1.6 rad/s`) synced to river flow speed; `vil-mira` walks out onto mill walkway (`waypoint W-mill-1 → W-mill-2`) and checks wooden sluice handle. | Subtle water spray droplets off ascending mill paddles (`count: 16`). | **Narration:** *"In April, snowmelt swells the Alder River—waking the wooden mill wheel after months of frost."*<br>**Subs:** `[5700..7800]` "In April, snowmelt swells the Alder River—" / `[7900..9900]` "waking the mill wheel after winter frost." | Rhythmic wooden waterwheel creak + splash cycle synced to paddle rotation. | `bld-watermill` remains at exact `(-12, 0.2, -10)` with `bld-stone-bridge` visible at `(0,0,0)`. |
| `B3-S1-SH3` | `10,000–15,000 ms` (`5,000 ms`) | **Action / Reveal** · Medium isometric pan up-river to timber wharf | Orthographic pan `(-12,0,-10) → (-34,0,-32)` (`orthoHalfHeight: 18`) | `zone-timber-wharf` center frame, `veh-barge-alder1` moored beside stacked pine logs, `vil-tomas` stepping aboard | `Proposed`: `zone-timber-wharf`, `veh-barge-alder1`, `vil-tomas`, `kit-trees-seasonal` (spring blossoms) | `vil-tomas` walks down wharf plank onto barge stern (`10,400–12,200 ms`), pushes off with pole (`12,400 ms`), barge detaches smoothly from mooring post into river spline `R-01`. | Pink blossom petals drift gently across wharf (`count: 14`, deterministic wind vector). | **Narration:** *"Up at the timber wharf, the spring current finally runs deep enough to launch the first cedar barge downstream."*<br>**Subs:** `[10200..12500]` "At the timber wharf, spring water runs deep enough" / `[12600..14900]` "to launch the first cedar barge downstream." | Soft wooden mooring-rope release & water lap at `12,400 ms`. | Barge hull sits cleanly at water plane `y = 0.0` (zero sinking or floating above river). |

##### Scene `B3-S2` — River Artery: Timber Barge Journey Downstream (`15,000 ms – 30,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Track `veh-barge-alder1` continuously down Alder River past `bld-watermill` and underneath `bld-stone-bridge`, proving persistent spatial geography and smooth spline navigation.
- **Location / Environment:** Alder River corridor `(-34, 0, -32) → (+14, 0, +14)` (`seasonProgress: 0.16 → 0.24`, late spring).
- **Characters & Objects:** `veh-barge-alder1`, `vil-tomas`, `bld-watermill`, `bld-stone-bridge`, `vil-mira` waving from mill bank.
- **Visual Composition:** Smooth orthographic tracking camera keeping barge centered while riverbank landmarks glide past in exact geographical order.
- **Lighting:** Bright late-spring noon sunlight.
- **Transitions:** In: `match-dissolve` (`450 ms`); Out: `pan-right` / `crossfade` (`450 ms`) into Scene 3 Market Square.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S2-SH1` | `15,000–20,000 ms` (`5,000 ms`) | **Tracking Journey** · Medium isometric tracking shot | Orthographic follow-cam locked smoothly to `veh-barge-alder1` (`orthoHalfHeight: 16`) | Barge moves NW→SE along spline `R-01` past cedar evergreens and rocky bend `(-26,-24) → (-16,-14)` | `Proposed`: `veh-barge-alder1`, `vil-tomas`, `water-river-alder`, `kit-trees-seasonal`, `kit-rocks-shoreline` | Barge follows Catmull-Rom spline tangent with gentle pitch/roll bob (`amplitude 1.2°`); wake V-ribbon trails stern cleanly. | Deterministic V-wake foam ribbon behind barge hull. | **Narration:** *"The river is Alderbrook's oldest highway—carrying upland timber past mossy bends straight toward the heart of the village."*<br>**Subs:** `[15200..17600]` "The river is Alderbrook's oldest highway," / `[17700..19900]` "carrying upland timber toward the village heart." | Flowing flute & acoustic plucked rhythm; steady water hull-rush foley (`-22 dB`). | Barge remains strictly inside river bank clearance (`margin >= 1.2 u` from banks). |
| `B3-S2-SH2` | `20,000–25,000 ms` (`5,000 ms`) | **Landmark Continuity** · Medium isometric pass beneath Stone Bridge | Orthographic track glides over `bld-watermill` and `bld-stone-bridge` (`orthoHalfHeight: 17`) | Barge passes `bld-watermill` `(-12,-10)` at `20,600 ms`, dips cleanly through central stone arch of `bld-stone-bridge` `(0,0,0)` at `23,200 ms` | `Proposed`: `veh-barge-alder1`, `bld-watermill`, `bld-stone-bridge`, `vil-mira`, `veh-oxcart-01` (crossing bridge above!) | Simultaneously, `veh-oxcart-01` crosses over the bridge deck above (`22,600–24,400 ms`) while the barge passes underneath—layered vertical diorama traffic! | Bridge arch casts clean deterministic shadow band across barge deck at `23,200 ms`. | **Narration:** *"As Tomas steers beneath the stone arch, grain carts already cross overhead—connecting upland woods to east-bank markets."*<br>**Subs:** `[20200..22600]` "As Tomas steers beneath the stone arch," / `[22700..24900]` "carts cross overhead toward east-bank markets." | Muffled bridge-arch acoustic echo on river rush (`22,800–23,600 ms`); wooden cart wheel rattle above. | Zero collision between barge mast/pennant and bridge arch underside (`clearance >= 0.8 u`). |
| `B3-S2-SH3` | `25,000–30,000 ms` (`5,000 ms`) | **Arrival / Dock** · Medium close isometric at east-bank landing | Orthographic zoom-in (`orthoHalfHeight: 17 → 14`) settling on East Landing `(+12, 0, +6)` | Barge eases gently against wooden landing pilings; `vil-tomas` steps ashore carrying timber bundle toward `bld-market-hall` | `Proposed`: `veh-barge-alder1`, `vil-tomas`, `bld-market-hall`, `kit-village-props` (crates, barrels) | Barge speed eases smoothly `v → 0` (`25,200–27,400 ms`); `vil-tomas` steps onto pier and walks NE along cobblestone path toward market square. | Gentle ripple rings expand once as hull bumps pier (`27,400 ms`). | **Narration:** *"Within minutes of docking at the stone landing, fresh logs and spring produce move uphill into the market square."*<br>**Subs:** `[25200..27600]` "Docked at the stone landing, timber and produce" / `[27700..29900]` "move uphill into the market square." | Soft hull-bump thud (`27,400 ms`) + gentle market murmur fading in. | East landing links seamlessly into `R-Road-Main` leading to `bld-market-hall` `(+16, 1.8, -8)`. |

##### Scene `B3-S3` — Village Morning: Market Square, Mill & Footpaths (`30,000 ms – 45,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Showcase modular village life, deterministic pedestrian navigation paths, collision-free crowd circulation, and recognizable recurring villagers.
- **Location / Environment:** East-bank Market Square `(+16, 1.8, -8)` and surrounding cottages (`seasonProgress: 0.28`, early summer morning).
- **Characters & Objects:** `bld-market-hall`, `cot-01..03`, `vil-tomas`, `vil-harlan`, `vil-mira`, 8 villagers walking along cobblestone graph.
- **Visual Composition:** Intimate isometric close-up on bustling market awnings → medium pull-out showing cobblestone network connecting cottages, market, and bridge.
- **Lighting:** Warm golden summer morning (`elevation 48°`, long crisp crisp awning shadows).
- **Transitions:** In: `crossfade` (`450 ms`); Out: `wipe-left` (`450 ms`) to Scene 4 Summer Terraces.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S3-SH1` | `30,000–35,000 ms` (`5,000 ms`) | **Establish Village Hub** · Close isometric on Market Square | Orthographic settle (`orthoHalfHeight: 14`, target `(+16, 1.8, -8)`) with gentle slow drift | Market hall upper-center, 4 striped stall awnings arranged around central stone well; villagers walk collision-free waypoint loops | `Proposed`: `bld-market-hall`, `kit-market-stalls`, `vil-tomas`, `vil-harlan`, `kit-villager-crowd` (8 instanced/distinct outfits) | `vil-tomas` arrives from SW pier lane, hands timber slip to `vil-harlan` at stall #2 (`32,200 ms`); 8 background villagers traverse footpaths with `>= 1.4 u` separation radius (zero overlap/clipping). | Market stall cloth awnings ripple subtly in summer breeze (`windStrength: 0.25`). | **Narration:** *"By June, the east-bank square hums with motion—linked to every cottage by narrow stone footpaths."*<br>**Subs:** `[30200..32600]` "By June, the east-bank square hums with motion—" / `[32700..34900]` "linked to every cottage by stone footpaths." | Warm acoustic guitar & light wooden percussion (`-15 dB`); soft lively market chatter ambience (`-26 dB`). | Zero villagers walk through walls, stalls, or each other; `bld-market-hall` stays at `(+16, 1.8, -8)`. |
| `B3-S3-SH2` | `35,000–40,000 ms` (`5,000 ms`) | **Spatial Continuity** · Medium isometric pull-out showing village topology | Orthographic zoom-out (`orthoHalfHeight: 14 → 24`, target `(+16,-8) → (+10,-2)`) | Market square upper-right, cottages `cot-01..03` framing right ridge, Stone Bridge & West cottages coming cleanly into lower-left frame | `Proposed`: `kit-village-cottages`, `bld-market-hall`, `bld-stone-bridge`, `veh-oxcart-01` | `veh-oxcart-01` departs Market Square heading SE along `R-Road-Farm` toward terraced fields (`36,000–39,800 ms`); villagers step politely aside along road verge. | Subtle warm dust puffs under cart wheels on dry summer road. | **Narration:** *"Nothing in Alderbrook is placed by accident: cottages hug the dry ridge above flood level, leaving the fertile slope for summer crops."*<br>**Subs:** `[35200..37600]` "Cottages hug the dry ridge above flood level—" / `[37700..39900]` "leaving the sunlit slope for summer crops." | Wooden cart wheels rolling on stone → dirt transition at `37,800 ms`. | Cottage elevations (`y >= 1.5 u`) visibly sit above river floodplain (`y = 0.0 u`). |
| `B3-S3-SH3` | `40,000–45,000 ms` (`5,000 ms`) | **Transition / Focus** · Medium isometric tracking `veh-oxcart-01` toward terraced fields | Orthographic pan `(+10,-2) → (+32,+22)` (`orthoHalfHeight: 19`) following cart | Golden wheat terraces fill right/bottom half as cart rolls onto lower terrace lane | `Proposed`: `zone-terraced-fields`, `veh-oxcart-01`, `vil-harlan`, `kit-trees-seasonal` (deep summer green) | Cart follows exact road spline up first terrace switchback (`40,000–44,800 ms`). | Gentle golden wave ripple across wheat terrace mesh (`windStrength: 0.35`). | **Narration:** *"Follow the ridge road south-east, and the village opens onto three stepped tiers of summer wheat."*<br>**Subs:** `[40200..42500]` "Follow the ridge road south-east—" / `[42600..44800]` "onto three stepped tiers of summer wheat." | Warm summer cicada/breeze bed fades in cleanly. | Road connects continuously from Market Square to Terraced Fields with zero discontinuity. |

##### Scene `B3-S4` — Summer Peak: Terraced Fields & Harvest Rhythm (`45,000 ms – 60,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Showcase summer biome peak, agricultural harvest state change (standing golden wheat → bundled sheaves loaded onto cart), and warm sun lighting.
- **Location / Environment:** `zone-terraced-fields` `(+26..+50, 2.5..6.0, +10..+42)` (`seasonProgress: 0.42 → 0.50`, `"SUMMER · HARVEST"`).
- **Characters & Objects:** `vil-harlan`, 4 field harvesters, `veh-oxcart-01` filling with golden sheaves, stone terrace retaining walls.
- **Visual Composition:** Isometric tiered steps sweeping diagonally across vertical frame—ideal for `9:16` vertical diorama composition.
- **Lighting:** High warm summer sun (`elevation 58°`, saturated ochre/emerald contrast).
- **Transitions:** In: `wipe-left` (`450 ms`); Out: `match-dissolve` (`600 ms`) driving continuous summer→autumn foliage morph.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S4-SH1` | `45,000–50,000 ms` (`5,000 ms`) | **Establish Summer** · Medium-wide isometric of 3 terraced tiers | Slow orthographic pan `(34,24) → (38,28)` (`orthoHalfHeight: 20`) | 3 curved stone-walled wheat tiers stacked bottom-to-top; season badge upper-left `"SUMMER · HARVEST"` | `Proposed`: `zone-terraced-fields`, `veh-oxcart-01`, `vil-harlan`, `kit-villager-crowd` | Harvesters advance neatly across middle tier (`45,200–49,800 ms`), wheat tile rows smoothly transition from `standing` → `stubble + tied sheaf` deterministically as they pass. | Golden wheat wind-wave shader ripples across uncut rows. | **Narration:** *"In July and August, long sunlit days turn the south-east terraces pure gold—the harvest that must feed the valley all winter."*<br>**Subs:** `[45200..47600]` "Long sunlit days turn the terraces pure gold—" / `[47700..49900]` "the harvest that feeds the valley all winter." | Bright summer acoustic guitar + light violin harmony (`-14 dB`); dry wheat rustle foley. | Stepped stone terrace walls stay snapped to heightfield with zero floating edges. |
| `B3-S4-SH2` | `50,000–55,000 ms` (`5,000 ms`) | **Action / Load** · Close isometric on `veh-oxcart-01` loading & departing | Orthographic zoom-in (`orthoHalfHeight: 20 → 14`) on cart lane | `veh-oxcart-01` center (`+32, +18`), `vil-harlan` loading golden sheaves into wagon bed (`loadFill: 0.2 → 1.0`) | `Proposed`: `veh-oxcart-01`, `vil-harlan`, `zone-terraced-fields` | Cart load volume increments cleanly across 3 beats (`50,800`, `51,800`, `52,800 ms`); at `53,200 ms` cart turns back NW toward `bld-watermill` to grind grain. | Tiny chaff dust motes drift in warm sun (`count: 12`). | **Narration:** *"Stacked high with grain sheaves, Harlan's cart winds back toward the river mill before the first autumn rains arrive."*<br>**Subs:** `[50200..52600]` "Stacked high with sheaves, Harlan's cart" / `[52700..54900]` "winds back toward the river mill." | Rhythmic sheaf-stacking foley + warm cello underscore entering gently. | Cart load state persists visually when it crosses the bridge in Scene 5! |
| `B3-S4-SH3` | `55,000–60,000 ms` (`5,000 ms`) | **Seasonal Hinge** · Medium-wide isometric pulling back across bridge toward NW forest | Orthographic pan `(+32,+18) → (-8,-8)` & zoom-out (`orthoHalfHeight: 14 → 28`) | Loaded cart crosses `bld-stone-bridge` toward `bld-watermill`; NW deciduous ridge begins warming from green to gold-amber (`seasonProgress: 0.50 → 0.58`) | `Proposed`: `world-alderbrook-terrain`, `veh-oxcart-01`, `bld-stone-bridge`, `bld-watermill`, `kit-trees-seasonal` | Continuous material-parameter morph shifts maple/alder foliage `#2E6F40 → #D97706` while evergreens stay deep pine `#1E3A2F` (botanically accurate contrast!). | First scattered amber autumn leaves drift across bridge (`count: 18`). | **Narration:** *"By late September, the upland maples begin to turn—signaling the valley's brief, electric autumn."*<br>**Subs:** `[55200..57600]` "By late September, upland maples turn amber—" / `[57700..59900]` "signaling the valley's brief autumn." | Flute shifts to warm mellow viola motif (`56,000 ms`); crisp autumn breeze enters. | Evergreen conifers stay green while deciduous trees shift gold/rust (no lazy global hue-filter hack!). |

##### Scene `B3-S5` — Autumn Shift: Foliage Morph, Timber Stockpile & Gathering Clouds (`60,000 ms – 75,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Demonstrate continuous seasonal foliage/lighting transformation across the identical village + pre-winter firewood preparation and darkening storm sky.
- **Location / Environment:** NW upland ridge & west-bank village (`seasonProgress: 0.58 → 0.68`, `"AUTUMN · TURN"`).
- **Characters & Objects:** `kit-trees-seasonal` (peak rust/gold), cottages stacking winter firewood beside doors, `veh-barge-alder1` tied down at wharf, gathering storm shadows.
- **Visual Composition:** Rich warm-rust vs cool-slate contrast as cloud shadows glide steadily across the miniature plateau.
- **Lighting:** Low golden autumn sun (`elevation 30°`) gradually transitioning to cool overcast slate (`cloudCover: 0.1 → 0.85`).
- **Transitions:** In: `match-dissolve` (`600 ms`); Out: `crossfade` (`450 ms`) into Scene 6 Autumn Squall.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S5-SH1` | `60,000–65,000 ms` (`5,000 ms`) | **Seasonal Transformation** · Wide isometric over NW forest & west cottages | Slow orthographic pan `(-24,-24) → (-14,-12)` (`orthoHalfHeight: 26`) | Deciduous maples blaze rust `#D97706` & ochre `#F59E0B` beside dark evergreens; `cot-04..06` visible below ridge; season badge `"AUTUMN · TURN"` | `Proposed`: `kit-trees-seasonal`, `kit-village-cottages`, `world-alderbrook-terrain` | Foliage vertex sway intensifies (`windStrength: 0.35 → 0.60`); ground grass tint shifts warm olive `#8A9A45` → autumn ochre `#A68A4B`. | Golden leaves swirl deterministically downwind (`SE` vector, `count: 35`). | **Narration:** *"October paints the hillside rust and amber while evergreen cedars hold their dark winter green."*<br>**Subs:** `[60200..62600]` "October paints the hillside rust and amber," / `[62700..64900]` "while cedars hold their deep green." | Expressive viola & cello duet (`-15 dB`); brisk wind rustling leaves (`-24 dB`). | Exact same tree coordinates as Scene 1—only foliage color/sway/leaf-drop state changes. |
| `B3-S5-SH2` | `65,000–70,000 ms` (`5,000 ms`) | **Village Prep** · Close isometric on west-bank cottages & firewood stacks | Orthographic zoom-in (`orthoHalfHeight: 26 → 14`, target `(-22, 1.5, +8)`) | `cot-04` and `cot-05` center frame; neat firewood ricks appear stacked under eaves; `vil-tomas` secures `veh-barge-alder1` with double ropes at west dock | `Proposed`: `kit-village-cottages` (with `firewoodStackVisible: true`), `vil-tomas`, `veh-barge-alder1` | Chimney smoke wisps begin curling gently from `cot-04` (`emissiveWindow: 0.0 → 0.85` as light dims); `vil-tomas` pulls tarp over barge deck. | Soft rising chimney smoke puffs (`proposed:fx-chimney-smoke`). | **Narration:** *"Beside every cottage door, split cedar stacks climb higher—and along the wharf, boats are lashed tight before the October squalls."*<br>**Subs:** `[65200..67600]` "Split cedar stacks climb beside every door—" / `[67700..69900]` "and boats are lashed tight for October squalls." | Crisp wood-stack foley + muffled chimney crackle; distant low wind gust. | Cottage coordinates & roof pitches identical to Scenes 1 & 3; firewood neatly flush against foundation. |
| `B3-S5-SH3` | `70,000–75,000 ms` (`5,000 ms`) | **Storm Build** · Medium-wide isometric as cloud shadow sweeps valley | Orthographic pan `(-22,+8) → (-6,-4)` (`orthoHalfHeight: 24`) | Moving cloud-shadow band darkens NW ridge first, sweeping smoothly across `bld-watermill` and `bld-stone-bridge` | `Proposed`: `world-alderbrook-terrain`, `water-river-alder`, `bld-watermill`, `bld-stone-bridge`, `fx-cloud-shadow-plane` | Sunlight intensity dims `1.0 → 0.35`, river color shifts azure → storm slate `#334155`, all cottage & market windows switch on warm `#FBBF24` glow (`72,400–74,000 ms`). | First diagonal rain streaks begin at `73,500 ms`. | **Narration:** *"As storm clouds darken the ridge, warm hearth windows flicker on across both banks—just before the river rises."*<br>**Subs:** `[70200..72600]` "As storm clouds darken the ridge," / `[72700..74900]` "warm hearth windows flicker on before the surge." | Low thunder rumble at `73,200 ms`; rain patter builds into Scene 6. | Practical window lights activate across the entire persistent village (no missing lit buildings in S6). |

##### Scene `B3-S6` — Autumn Squall: Rising River & Mill Sluice Response (`75,000 ms – 90,000 ms`, Duration: `15,000 ms`)
- **Purpose:** Demonstrate dynamic environmental interaction: rain raises river plane `y: 0.0 → +0.55`, water flow accelerates, and `vil-mira` lowers the mill sluice gate to protect the wooden wheel!
- **Location / Environment:** `bld-watermill` `(-12, 0.2, -10)` & `bld-stone-bridge` `(0, 0, 0)` (`seasonProgress: 0.72`, heavy autumn squall).
- **Characters & Objects:** `vil-mira` (in hooded rain cloak variant), `bld-watermill` (animated sluice gate + fast wheel), surging `water-river-alder`, moored `veh-barge-alder1` bobbing safely.
- **Visual Composition:** Dramatic slate-blue rain contrasted against warm amber mill lantern glow.
- **Lighting:** Cool storm overcast + warm local point light at mill porch & bridge lanterns.
- **Transitions:** In: `crossfade` (`450 ms`); Out: `match-dissolve` (`600 ms`) as rain slows and freezes into winter snow.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S6-SH1` | `75,000–80,000 ms` (`5,000 ms`) | **Environmental Force** · Medium isometric on bridge arches & rising water | Orthographic settle (`orthoHalfHeight: 19`, target `(-4, 0, -4)`) | River surface rises deterministically (`waterLevelY: 0.0 → +0.55`, `75,400–79,400 ms`), river flow velocity doubles (`speed: 1.4 → 2.9 u/s`), foam surges against `bld-stone-bridge` piers | `Proposed`: `water-river-alder`, `bld-stone-bridge`, `bld-watermill`; `Existing`: `particles:rain` (`count: 85`) | Waterline creeps clearly up stone bridge cutwaters while dry ridge cottages remain high and safe (`y >= 1.5 u`); moored barge rises `+0.55 u` tracking water plane automatically! | Heavy slanted rain + surging whitewater foam crests at bridge piers. | **Narration:** *"Overnight rain turns the calm Alder into a brown-slate surge—testing the stone bridge arches and the mill race."*<br>**Subs:** `[75200..77600]` "Overnight rain turns the Alder into a surge—" / `[77700..79900]` "testing the stone arches and the mill race." | Dramatic rhythmic cello ostinato; heavy rain + rushing high-water river ambience (`-16 dB`). | Water plane physically elevates moored barge (`barge.y = waterLevelY`) while staying cleanly below ridge cottages. |
| `B3-S6-SH2` | `80,000–85,000 ms` (`5,000 ms`) | **Human Agency** · Close isometric on `bld-watermill` sluice gate | Orthographic zoom-in (`orthoHalfHeight: 19 → 13`, target `(-12, 0.2, -10)`) | Mill wooden sluice flume center frame, `vil-mira` turning iron sluice crank on deck under warm porch lantern | `Proposed`: `bld-watermill` (animated `sluiceGateY` child mesh), `vil-mira`, `water-river-alder` | `vil-mira` turns crank (`80,800–83,200 ms`); wooden sluice timber drops cleanly into channel (`sluiceGateY: +1.4 → 0.0`); mill wheel slows safely from `ω = 3.2 → 0.2 rad/s` (`82,400–84,600 ms`). | Splash foam redirects down bypass spillway away from wheel. | **Narration:** *"At the watermill, Mira drops the timber sluice gate—diverting floodwater down the spillway so the oak wheel won't splinter."*<br>**Subs:** `[80200..82600]` "Mira drops the timber sluice gate—" / `[82700..84900]` "diverting floodwater to protect the oak wheel." | Heavy wooden sluice drop thud (`82,600 ms`); wheel groan eases into calm click. | Sluice gate mesh closes flush inside flume guides; wheel deceleration tracks gate closure deterministically. |
| `B3-S6-SH3` | `85,000–90,000 ms` (`5,000 ms`) | **Weather Shift** · Medium-wide isometric as rain turns to first snowflakes | Orthographic zoom-out (`orthoHalfHeight: 13 → 25`, target `(-4,0,-4)`) | Valley calms as river recedes slightly (`+0.55 → +0.25`); diagonal rain streaks slow and morph cleanly into soft white snow flurries (`87,200–89,800 ms`) | `Proposed`: `world-alderbrook-terrain`, `water-river-alder`; `Existing`: `particles:rain` crossfading to `particles:snow` | Temperature drop cues rain opacity `1→0` while soft snow particles fade `0→1` (`87,200–89,500 ms`); crisp pale frost rims appear along roof ridges. | Smooth rain→snow particle crossfade; zero harsh cut. | **Narration:** *"By dawn, the temperature plunges—the storm slows, and cold rain turns softly into the first snow of winter."*<br>**Subs:** `[85200..87600]` "By dawn, the temperature plunges—" / `[87700..89900]` "turning cold rain softly into winter snow." | Rain roar softens; crystalline celesta notes enter at `87,800 ms`. | Clean seasonal meteorological bridge into Scene 7 full winter. |

##### Scene `B3-S7` — Winter Transformation: Snowfall, Hearth Smoke & Frozen Margins (`90,000 ms – 106,000 ms`, Duration: `16,000 ms`)
- **Purpose:** Deliver the signature isometric seasonal transformation: continuous snow blanket accumulation on terrain, roofs, bridge parapets, and cedar boughs; partial realistic river-margin ice shelf (leaving fast central channel dark liquid!); warm hearth glow across all cottages.
- **Location / Environment:** Full Alderbrook Valley (`seasonProgress: 0.78 → 0.96`, `"WINTER · STILLNESS"`).
- **Characters & Objects:** Entire village blanketed in snow, 6 smoking chimneys, warm glowing windows, 2 villagers crossing snow-dusted bridge carrying lanterns, ice shelves along quiet river banks.
- **Visual Composition:** Serene cool-blue snow shadow vs glowing amber hearth windows—high visual magic with crisp mobile readability.
- **Lighting:** Low crisp pale-blue winter twilight-sun (`elevation 22°`) + warm emissive cottage windows & bridge lanterns (`#FBBF24`).
- **Transitions:** In: `match-dissolve` (`600 ms`); Out: `crossfade` (`500 ms`) to Scene 8 full-cycle finale.

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S7-SH1` | `90,000–95,500 ms` (`5,500 ms`) | **Snow Accumulation** · Wide isometric plateau transformation | Slow orthographic drift `(-6,-4) → (+4,-2)` (`orthoHalfHeight: 30`) | Entire village visible as `snowCoverage` smoothly morphs `0.05 → 0.92` (`90,400–94,800 ms`) on upward-facing terrain, cottage roofs, bridge ledges, and conifer boughs; season badge `"WINTER · STILLNESS"` | `Proposed`: `world-alderbrook-terrain`, `kit-village-cottages`, `kit-trees-seasonal`, `water-river-alder`; `Existing`: `particles:snow` (`count: 55`) | Slope-aware snow shader accumulates only on upward normals (`normal.y > 0.55`), keeping vertical timber walls and stone arches crisp and dark; deciduous maples show bare winter branch silhouettes while cedars hold snowy caps! | Soft drifting snow + 6 gentle rising chimney plumes (`proposed:fx-chimney-smoke`). | **Narration:** *"Snow settles over roofs, terraces, and cedar boughs—transforming every sharp edge of Alderbrook into quiet white geometry."*<br>**Subs:** `[90200..92800]` "Snow settles over roofs, terraces, and boughs—" / `[92900..95400]` "turning the valley into quiet white geometry." | Delicate celesta & warm string chords (`-14 dB`); muffled winter hush + faint wind chime. | Physically plausible slope-based snow coverage + bare deciduous vs snowy evergreen contrast. |
| `B3-S7-SH2` | `95,500–101,000 ms` (`5,500 ms`) | **Hydrological Realism** · Close isometric on river bank & frozen ice shelf | Orthographic zoom-in (`orthoHalfHeight: 30 → 15`, target `(-6, 0, -6)`) | Quiet river margins grow translucent pale-cyan shore ice (`iceMarginWidth: 0.0 → 1.8 u`), while swifter central channel flows slowly dark slate-blue; `bld-watermill` wheel sits safely parked | `Proposed`: `water-river-alder` (`iceMarginProgress: 0→1`), `bld-watermill`, `bld-stone-bridge` | Ice shelf grows calmly inward from both shorelines (`96,000–99,800 ms`); central channel slows (`speed: 0.45 u/s`); `vil-mira` and `vil-harlan` cross `bld-stone-bridge` with warm handheld lanterns casting soft pools on snow. | Subtle warm amber glow pools moving beneath lantern bearers across bridge snow. | **Narration:** *"Ice creeps inward along the quiet banks while the deeper center channel keeps moving—and inside warm cottages, the summer harvest endures."*<br>**Subs:** `[95700..98300]` "Ice creeps along quiet banks while the center flows—" / `[98400..100900]` "and inside warm homes, summer's harvest endures." | Soft muffled crunch of footsteps on snow + hushed icy water trickle (`-26 dB`). | Realistic partial-margin freeze (fast central river channel remains liquid, respecting physical plausibility). |
| `B3-S7-SH3` | `101,000–106,000 ms` (`5,000 ms`) | **Village Warmth** · Medium isometric framing Market Square & cottages at dusk | Smooth orthographic pan `(-6,-6) → (+16,-8)` (`orthoHalfHeight: 18`) | Market square lanterns glowing warm amber around snow-capped central well; cottages `cot-01..03` glowing warmly with steady chimney smoke | `Proposed`: `bld-market-hall`, `kit-village-cottages`, `fx-chimney-smoke`; `Existing`: `particles:snow` (`count: 35`) | Warm lantern lights flicker subtly (`secondaryMotion: flicker`, low amplitude `0.06`); snow drifts serenely across glowing cobblestones. | Gentle warm hearth glow reflection on snow-dusted cobblestones. | **Narration:** *"Every bridge stone, timber beam, and stored sack of grain now earns its keep through the shortest days of the year."*<br>**Subs:** `[101200..103600]` "Every bridge stone and stored sack of grain" / `[103700..105900]` "earns its keep through winter's shortest days." | Rich warm string resolution swelling smoothly toward finale. | Same `bld-market-hall` & `cot-01..03` positions as Scene 3—instantly recognizable in winter dress. |

##### Scene `B3-S8` — Full-Cycle Pull-Back: One Persistent Valley Across Four Seasons (`106,000 ms – 120,000 ms`, Duration: `14,000 ms`)
- **Purpose:** Pull back to the exact Scene 1 Shot 1 establishing framing (`orthoHalfHeight: 42`, target `(0,0,0)`) and run a crisp, poetic 4-season time-lapse sweep across the identical plateau—proving complete geographical continuity and delivering a serene resolved finale.
- **Location / Environment:** Full `120×120` Alderbrook Valley plateau (`seasonProgress` sweeping smoothly `0.95 → 1.00 / 0.00 → 0.25`).
- **Characters & Objects:** Full plateau + synchronized seasonal river, foliage, snow, and lighting cycle.
- **Visual Composition:** Exact framing match to `B3-S1-SH1`—circular narrative bookend.
- **Lighting:** Smooth golden-winter → pale-spring dawn lighting sweep.
- **Transitions:** In: `crossfade` (`500 ms`); Out: `fade` (`600 ms` clean end hold).

| Shot ID | Exact Timing / Duration | Shot Purpose & Size / Angle | Camera Position & Movement | Subject Positioning | Assets (`Existing` / `Proposed`) | Actions & Animation Instructions | VFX & Secondary Motion | Narration & Subtitle Timing (`[start..end ms]`) | Music & SFX Cues | Continuity & Visual Acceptance |
|---|---|---|---|---|---|---|---|---|---|---|
| `B3-S8-SH1` | `106,000–110,500 ms` (`4,500 ms`) | **Bookend Pull-Out** · Wide isometric overview matching S1-SH1 | Smooth orthographic zoom-out (`orthoHalfHeight: 18 → 42`, target `(+16,-8) → (0,0,0)`) | Entire beveled Alderbrook plateau re-centers identically to Scene 1 Shot 1, blanketed in crisp winter twilight | `Proposed`: Full Alderbrook persistent world state | Winter snow holds clean as entire village geometry reveals its full cohesive layout from NW cedar forest to SE terraces. | Gentle snow tapering off cleanly (`count: 35 → 8`). | **Narration:** *"Pull back above the valley, and not a single house, bridge, or path ever moved—only the season moving through them."*<br>**Subs:** `[106200..108400]` "Pull back above the valley: nothing moved—" / `[108500..110400]` "only the seasons moving through one home." | Full chamber ensemble theme (flute + guitar + cello + celesta) uniting all 4 seasonal voices. | Pixel-aligned plateau framing match to `B3-S1-SH1` (`|Δbuilding_xy| <= 1 px` at matched camera pose). |
| `B3-S8-SH2` | `110,500–115,000 ms` (`4,500 ms`) | **Rebirth / Cycle** · Wide isometric spring thaw return | Locked orthographic bookend (`orthoHalfHeight: 42`, target `(0,0,0)`) | Warm sunrise sweeps NW→SE across plateau; snow melts cleanly (`0.92 → 0.12`), river shore ice recedes, mill wheel begins turning again, fresh spring green returns | `Proposed`: Full Alderbrook persistent world state (`seasonProgress: 0.96 → 1.00 → 0.10`) | Deterministic seamless wrap from Winter back into Spring morning sun; subtle 4-dot seasonal cycle bar illuminates cleanly at top (`Spring · Summer · Autumn · Winter`). | Fresh sunlit glint along thawed Alder River. | **Narration:** *"And when April sun warms the ridge once more, the ice lets go, the mill turns, and Alderbrook begins the circle again."*<br>**Subs:** `[110700..112900]` "When April sun returns, the ice lets go—" / `[113000..114900]` "and Alderbrook begins the circle again." | Bright returning spring flute harmonic at `112,200 ms`; rushing thawed river returns softly. | Seamless wraparound with zero texture popping or geometry jump. |
| `B3-S8-SH3` | `115,000–120,000 ms` (`5,000 ms`) | **Closing Hold** · Serene wide diorama end plate | Deliberate calm static hold (`holdJustification`: poetic visual landing; river and mill continue gentle steady motion) | Clean compact title upper-third (`"ALDERBROOK · ONE VALLEY, FOUR SEASONS"`), sunlit miniature world softly alive below | `Proposed`: Full Alderbrook persistent world state; `Existing`: `text` | Subtle river UV flow & mill wheel turn continue calmly while audio & vignette ease smoothly out (`119,400–120,000 ms`). | Zero noisy particles; serene daylight stillness. | **Narration:** *(Musical resolution tail `115,000–120,000 ms`.)*<br>**Subs:** *(Clear.)* | Final warm acoustic harp/flute chord fades smoothly to silence at `119,800 ms`. | Explicit `holdJustification` recorded; final frame resolves completely and peacefully. |

*(Duration verification: `15,000 + 15,000 + 15,000 + 15,000 + 15,000 + 15,000 + 16,000 + 14,000 = 120,000 ms` = `120.0 s` exact.)*

#### D. Asset Requirements (Blueprint 3)

| Asset ID | Status | Family | Visual Purpose | Variants / Parameters | Actions Supported | Dependencies | Rendering Approach |
|---|---|---|---|---|---|---|---|
| `particles` (`rain`, `snow`), `text`, `shape` | **Existing** | Environmental FX / Typography | Slanted squall rain, soft winter snowfall, season markers & captions | Existing `particlesConfig`, `textConfig` | Deterministic seeded particle flow | `motionCanvasEngine.ts` | Procedural 2D Canvas Overlay |
| `proposed:world-alderbrook-terrain` | **Proposed** | Terrain (3D Isometric) | Persistent `120×120` beveled miniature diorama heightfield with carved NW→SE river channel, ridge bench, & 3 SE stepped terraces | `seasonProgress (0..1)`, `snowCoverage (0..1)`, `grassTint`, `wetness (0..1)` | Continuous slope-aware snow accumulation & grass biome tint morph | `MotionWorldState` + Three.js Orthographic Camera | Native Three.js Heightfield + Custom Material/Uniforms |
| `proposed:water-river-alder` | **Proposed** | Water / Rivers (3D) | Spline-carved flowing river surface with pier foam & bank ice-shelf expansion | `waterLevelY (0..0.6)`, `flowSpeed (0.4..3.0)`, `waterTint`, `iceMarginProgress (0..1)` | Deterministic UV flow along spline tangent, flood elevation, realistic bank-only freeze | River spline `R-01` + terrain carve mask | Native Three.js Animated Shader / UV Mesh |
| `proposed:kit-village-cottages`, `bld-watermill`, `bld-stone-bridge`, `bld-market-hall`, `zone-timber-wharf` | **Proposed** | Buildings / Infrastructure (3D) | Modular timber-and-stone village kit with persistent IDs, emissive window masks, snow-cap normals, firewood stacks, rotating mill wheel & sluice gate | `roofSnow (0..1)`, `windowEmissive (0..1)`, `firewoodStackVisible`, `wheelAngleRad`, `sluiceGateY` | Mill wheel rotation, sluice gate vertical travel, window light switch, snow roof cap | World coordinate placement registry + terrain height snap | Native Three.js Modular Low-Poly PBR |
| `proposed:kit-trees-seasonal` / `kit-rocks-shoreline` | **Proposed** | Vegetation & Rocks (3D) | Instanced evergreen cedars + seasonal deciduous maples/alders + mossy river boulders | `species: cedar/maple/alder`, `seasonProgress (0..1)`, `windStrength (0..1)`, `snowCap (0..1)` | Botanically accurate deciduous color shift & leaf drop vs evergreen snow-capped stability; vertex wind sway | `THREE.InstancedMesh` with seeded deterministic placement & zero overlap | Native Three.js Instanced Low-Poly PBR |
| `proposed:zone-terraced-fields` | **Proposed** | Terrain / Crops (3D) | 3-tier stone-walled agricultural terraces with harvestable wheat rows | `cropStage: sprout/green/gold/harvested/snow`, `harvestProgress (0..1)`, `windStrength` | Progressive row-by-row harvest transition + wind wave | Linked to `world-alderbrook-terrain` SE hillslope | Native Three.js Instanced Crop Rows |
| `proposed:veh-barge-alder1`, `veh-oxcart-01` | **Proposed** | Vehicles / Boats (3D) | Oak river barge (tracks `waterLevelY` + spline `R-01`) and two-wheel grain cart (tracks road spline + `loadFill`) | `splineT (0..1)`, `waterLevelY`, `loadFill (0..1)`, `tarpCovered: boolean` | Spline-locked navigation, wheel spin, bobbing, cargo fill increments | Shared world spline & waypoint engine | Native Three.js Low-Poly PBR |
| `proposed:vil-mira`, `vil-tomas`, `vil-harlan`, `kit-villager-crowd` | **Proposed** | People / Villagers (3D) | Low-poly stylized villagers with distinct color-coded cloaks/shawls, lantern props, and deterministic walk-cycle locomotion | `outfitPalette`, `pose: walk/idle/work/carry`, `lanternOn: boolean`, `rainCloak: boolean` | Waypoint graph locomotion with spacing constraint (`>= 1.4 u`), sluice crank interaction | World navigation waypoint graph | Native Three.js Stylized Low-Poly Rigs |
| `proposed:fx-chimney-smoke`, `fx-water-foam`, `fx-cloud-shadow-plane` | **Proposed** | Environmental VFX (3D) | Rising miniature chimney plumes, pier/wake whitewater ribbons, sweeping cloud shadow gobo | `windVector`, `intensity (0..1)`, `seed` | Deterministic frame-indexed drift & opacity envelope | Shared 3D world scene | Native Three.js Instanced/Shader FX |

#### E. Animation & Audio Synchronization (Blueprint 3)
- **Synchronized Event Spine:**
  - `12,400 ms`: `vil-tomas` pushes barge from wharf → mooring rope release + water lap foley.
  - `23,200 ms`: `veh-barge-alder1` passes beneath `bld-stone-bridge` while `veh-oxcart-01` crosses overhead → muffled stone-arch echo + wooden cart rattle.
  - `50,800 / 51,800 / 52,800 ms`: Three wheat-sheaf cart loading steps → subtle rhythmic loading foley.
  - `72,400–74,000 ms`: Cottage hearth windows switch on before storm → distant thunder rumble (`73,200 ms`) + rain fade-in (`73,500 ms`).
  - `82,600 ms`: `vil-mira` drops timber sluice gate → heavy wooden drop thud + wheel deceleration.
  - `87,800 ms`: Rain morphs into winter snow → rain roar softens + crystalline celesta enters.
  - `112,200 ms`: Full-plateau snow melts back into spring thaw → flute melody returns cleanly.
- **Audio & Subtitles:** Voiceover `-16 LUFS`, seasonal chamber music `-30 LUFS` under voice (`-21 LUFS` in `115–120 s` outro), continuous river bed modulated smoothly by `waterLevelY` and `iceMarginProgress`. Subtitles lower safe zone (`y: 83%–92%`, `<= 15 CPS`), never obscuring the stone bridge or active focal entity.

#### F. Continuity Rules (Blueprint 3)
1. **Immutable World Registry:** Every building (`bld-stone-bridge`, `bld-watermill`, `bld-market-hall`, `cot-01..06`), tree instance, rock, road node, and river spline point is generated once from `worldSeed: 7741` and persisted across all 8 scenes—zero re-rolling between scenes.
2. **Orthographic Projection Lock:** Camera stays strictly `THREE.OrthographicCamera` at canonical `45°` azimuth and `35.264°` elevation (`atan(1/√2)`); only orthographic target `(x, z)` and `orthoHalfHeight` animate.
3. **Hydrological & Seasonal Causality:** River always flows strictly NW→SE (`+X, +Z`); moored barge tracks `waterLevelY`; evergreens keep pine foliage while deciduous maples turn gold→bare; shore ice forms along low-velocity banks first while central channel flows.
4. **Bookend Alignment:** `B3-S8-SH1` returns to the exact world camera coordinates and `orthoHalfHeight: 42` of `B3-S1-SH1` so every building silhouette aligns to within `<= 1 px`.

#### G. Acceptance Criteria (Blueprint 3)
- **Spatial & Projection Integrity:** Pixel-difference check of static building centroids between `B3-S1-SH1` (`t = 5,000 ms`) and `B3-S8-SH1` (`t = 110,500 ms`) at matched camera target confirms `<= 1 px` drift; orthographic parallel lines show `0°` perspective convergence distortion.
- **Zero Placement Clutter:** Automated world-layout validator verifies `0` building-road overlaps, `0` tree-in-river placements, `0` villager/cart interpenetration collisions, and `>= 1.2 u` barge bank clearance across all 24 shots.
- **Seasonal & Export Verification:** Contact sheets confirm visually unmistakable Spring, Summer, Autumn, Squall, and Winter states on the *same* recognizable village; Preview vs WebM vs Server MP4 SSIM `>= 0.90`, zero audio/subtitle drift `> 40 ms`, and deterministic re-render parity under fixed `worldSeed: 7741`.

---
## Deliverable 2 — Reusable Storyboard Intelligence & Scene/Shot Specification

### 2.1 Four-Level Production Hierarchy (`Sequence → Scene → Shot → Beat`)

Today (`Existing` in `src/lib/motion/motionAiTypes.ts`), a storyboard contains `scenes[]` and each scene contains optional `beats[]` (max `8`) sharing a **single** scene layer stack and camera track. That design works for single-stage motion graphics, but forces multi-angle scenes to either fake cuts through violent camera jumps or split one continuous narrative beat into disconnected scenes (breaking location continuity and subtitle flow).

The **Proposed** extension formalizes four distinct levels inside the existing `MotionAiStoryboard` / `MotionProject` pipeline without replacing `MotionProjectSchema`:

1. **Sequence (`Proposed` `MotionAiSequencePlan`):** A narrative act or thematic movement (`Hook`, `Problem Context`, `Mechanism Deep-Dive`, `Stress Test`, `Resolution`) governing tone, musical motif, and allowable visual-modality shifts.
2. **Scene (`Existing` `MotionAiScenePlan` / `MotionScene`):** A unified narrative beat with one primary location/world state (or deliberate explanatory plate), continuous narration segment, and explicit `transition` into/out of adjacent scenes.
3. **Shot (`Proposed` `MotionAiShotPlan` — extends `MotionAiVisualBeat`):** A single uninterrupted camera framing and visual composition inside a scene (`2,500–8,000 ms`, hard cut or smooth camera move between shots within the same persistent environment/world). Each shot owns its own `shotSize`, `cameraAngle`, `cameraPose` / `cameraMove`, `focalSubjectIds`, `activeAssets`, `actions`, `vfx`, `narrationSpan`, `subtitleChunks`, `audioCues`, and `acceptanceCriteria`.
4. **Visual Event / Sub-Beat (`Existing` keyframes + `Proposed` event markers):** Frame-accurate micro-events inside a shot (e.g., lamp blackout at `1,600 ms`, thermometer crossing `8.0 °C` at `7,200 ms`, sluice drop at `82,600 ms`) that synchronize visual keyframes with SFX and spoken words.

### 2.2 Storyboard Decision Matrices (Eliminating Slideshow Drift)

The AI Director (`server/motionAiDirector.ts`) and Production Compiler (`src/lib/motion/motionProductionCompiler.ts`) should apply deterministic cinematic selection rules rather than repeating centered hero cards or arbitrary camera pans:

#### A. Shot-Size & Camera-Angle Selection Matrix

| Narrative Need | Mandatory Shot Size | Camera Angle | When to Use | Disallowed Anti-Pattern |
|---|---|---|---|---|
| Introduce a new place, world geography, or multi-entity spatial relationship | `wide` / `establishing` | Eye-level (2.5D), high 3/4 (3D), or wide orthographic (`orthoHalfHeight 32–42`) | Opening beat of every new location (`continuesLocationFromPrev === false`) and bookend pull-outs | Starting in a tight close-up with no spatial orientation (unless deliberate mystery hook resolved within 5 s) |
| Character dialogue, paired handoff, human choice, or machine-in-context | `medium` / `two-shot` | Eye-level or slight 3/4 | Character-object interactions, two-person exchanges, exterior vehicle/village context | Placing a tiny character in a vast empty frame or cropping off interacting hands |
| Emotional turn, decisive gauge crossing, grip contact, or mechanism proof | `close-up` / `insert` | Straight-on or tight 3/4 | Thermometer crossing threshold, VVM sticker check, pantograph-to-wire contact, sluice crank | Holding a wide shot while narration explains a millimeter-scale detail |
| Internal mechanics, magnetic flux, microscopic/biological barrier | `macro` / `cutaway-close` | Axial or perpendicular cutaway plane | Stator-rotor slip reversal, evaporator ice jacket, NIH glomerulus barrier (when approved) | Using a generic spinning 3D cube instead of domain-specific cutaway/schematic |
| Multi-route geography, two-track rail exchange, persistent valley overview | `overhead` / `isometric` | `45°–90°` top-down or locked `35.264°` isometric | Corridor maps, two-train substation power transfer, Alderbrook village topology | Flat 2D text bullets when spatial topology is the actual point |
| Side-by-side tradeoffs, before/after, cause/effect contrast | `split` / `stacked-split` | Locked flat graphic plane (`9:16` uses vertical stack; `16:9` uses horizontal split) | Diesel vs Battery vs SDD fridge; Motoring vs Regen waveform | Cramming 3 narrow vertical columns onto `720×1280` portrait screens |

#### B. Camera-Movement Selection Matrix

| Camera Movement | Narrative Motivation | Modality Constraints |
|---|---|---|
| `tracking` / `dolly` | Following a moving vehicle, courier, river barge, or descending locomotive along a spatial spline | Match subject velocity (`0.85–1.05×` subject speed); in isometric worlds, pan orthographic target `(x, z)` only |
| `orbit` | Revealing 3D volume, exploded motor symmetry, or cutaway depth | Bounded arc (`±15°` to `±45°`) in Technical 3D; **forbidden** as free perspective orbit in Isometric worlds (use locked `45°` or deliberate `90°` stepped cuts) |
| `push-in` / `zoom-in` | Escalating focus, narrowing from world/room to a key gauge, face, or mechanical joint | Max `1.0 → 1.25×` per shot so raster/vector sharpness holds on `720p` |
| `pull-out` / `reveal` | Contextualizing a detail inside a larger machine, clinic, or valley; closing bookends | Always reveal meaningful new spatial context (never pull out into empty solid void) |
| `static-settle` (`holdJustification` required if `> 4.5 s`) | Dense comparison cards, relative-speed demonstrations (stator vs rotor slip), reflective closing end plates | Mandatory whenever camera motion would impair reading or obscure subtle relative motion |

#### C. Visual Modality, Diagram & Asset-Reuse Decision Rules

1. **When to use diagrams, cutaways, comparisons, typography, or visual metaphors:**
   - **Cutaway / Exploded View:** Trigger when narration explains *what happens inside* an opaque enclosure (`fridge wall`, `locomotive chassis`, `traction motor`, `organ/cell`).
   - **Comparison Split:** Trigger when narration contrasts `2–3` distinct alternatives on `1–2` clear criteria (max `3` rows/columns, explicit unit + source note).
   - **Visual Metaphor:** Trigger when explaining an invisible physical/economic principle (`ice as thermal battery`, `gravity as stored potential`) *before* showing technical schematics.
   - **Typography-Led Beat:** Reserve strictly for title hooks, chapter pivots, or 1-line closing takeaways (`<= 6 words`), never as a substitute for visual storytelling across consecutive scenes.
2. **When to introduce new assets vs reuse existing assets:**
   - **Reuse (Continuity Default):** Whenever the same protagonist, hero object, vehicle, or persistent world location recurs, MUST bind to the exact `canonicalId` (`char-amara`, `obj-loco-e400`, `bld-watermill`) from `productionBible` / `worldState`. Never substitute a different cutout or primitive for the same entity across scenes.
   - **Introduce New Asset:** Only when a new story beat introduces a genuinely new physical entity, subsystem cutaway, or secondary character—and cap net-new hero assets to `<= 2` per scene so viewers can parse each frame within `2 seconds`.
3. **When to shift environments or visual styles (Coherence vs Variety):**
   - **Within a Story World:** Keep one consistent visual grammar (palette, lighting language, line weight/material finish). Create variety through **shot size**, **camera angle**, **subject staging**, **time-of-day/weather**, and **intentional story-world vs diagram-plate contrast** (e.g., Blueprint 1 switching from textured dusk clinic `#132238` to clean cream engineering plate `#F5EFE4` for cutaways, then returning cleanly to the clinic).
   - **Hard Anti-Slideshow Invariants:**
     - Never repeat identical `(archetype, shotSize, titlePlacement)` on two consecutive scenes.
     - Never allow `> 4,500 ms` without genuine focal visual change (camera-only drift, decorative particles, idle breathing, and caption swaps do **not** count — matches `Existing` `motionVisualQa.ts` rule!).
     - Require `>= 3` distinct shot sizes across any 5-scene stretch.

### 2.3 Reusable Scene/Shot Schema Extension (`Existing` + `Proposed` Fields Clearly Marked)

The contract below extends `src/lib/motion/motionAiTypes.ts` and `src/lib/motion/motionTypes.ts` **additively** (all new fields optional so `schemaVersion: 1` projects and all 20 curated stories stay 100% backward compatible):

```ts
// Status legend inline: [Existing] = in main today | [Proposed] = additive extension

export interface MotionProductionBriefV2 /* [Proposed] extends MotionAiBrief [Existing] */ {
  briefVersion: 2;                                // [Proposed]
  prompt: string;                                 // [Existing]
  durationSec: number;                            // [Existing] 15..180 (extend to 300 max to match server/motionLimits.ts)
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5' | '21:9'; // [Existing]
  fps: 24 | 25 | 30 | 60;                         // [Existing]
  productionTrack?: 'illustrated-explainer' | 'technical-3d-sim' | 'isometric-world' | 'hybrid'; // [Proposed]
  audience?: string;                              // [Proposed]
  contentConstraints?: string[];                  // [Proposed] factual/safety/brand guardrails
  narrationVoiceProfile?: {                       // [Proposed]
    tone: 'documentary' | 'friendly' | 'technical' | 'dramatic' | 'editorial'; // [Existing values]
    targetWpm: number;                            // [Proposed] 125..155
    language: string;                             // [Existing]
  };
  seed: number;                                   // [Existing as visualVariationSeed]
}

export interface MotionAiShotPlan /* [Proposed] extends MotionAiVisualBeat [Existing] */ {
  id: string;                                     // [Existing] e.g. "B2-S4-SH2"
  startOffsetMs: number;                          // [Existing] exact scene-relative start
  durationMs: number;                             // [Existing] exact shot duration (sum === scene.durationMs)
  purpose: 'establish' | 'escalate' | 'reveal' | 'action' | 'detail' | 'contrast' | 'payoff' | 'transition'; // [Existing]
  shotType: 'wide' | 'medium' | 'close-up' | 'insert' | 'overhead' | 'split' | 'macro' | 'isometric'; // [Existing + Proposed: macro, isometric]
  cameraAngle?: 'eye-level' | 'low-angle' | 'high-3q' | 'top-down' | 'axial' | 'isometric-45'; // [Proposed]
  cameraAction: 'push-in' | 'pull-out' | 'pan-left' | 'pan-right' | 'reframe-up' | 'reframe-down' | 'punch-in' | 'settle' | 'track-entity' | 'orbit-bounded'; // [Existing + Proposed last 2]
  cameraTargetEntityId?: string;                  // [Proposed] world/scene entity ID to track or frame
  orthoHalfHeight?: { from: number; to: number }; // [Proposed] isometric zoom bounds (world units)
  focalEntityIds?: string[];                      // [Proposed] canonical character/object/building IDs active in shot
  assetBindings?: Array<{                         // [Proposed] explicit registry/world bindings
    entityId: string;
    registryAssetId: string;                      // must resolve in assetRegistry.ts or world kit
    variant?: Record<string, string | number | boolean>;
  }>;
  actions?: Array<{                               // [Proposed] deterministic timed actions
    entityId: string;
    actionType: string;                           // e.g. 'walk-path' | 'handoff' | 'explode-axial' | 'sluice-drop' | 'spline-travel'
    startMs: number;                              // shot-relative
    endMs: number;
    params?: Record<string, unknown>;
  }>;
  lightingOverride?: {                            // [Proposed]
    timeOfDay?: 'day' | 'dusk' | 'night' | 'archival' | 'clinical'; // [Existing values]
    lightingPreset?: string;                      // [Existing MotionThreeLightingPreset]
    keyIntensity?: number;
  };
  worldStatePatch?: {                             // [Proposed] persistent world deltas for this shot
    seasonProgress?: number;                      // 0..1
    snowCoverage?: number;                        // 0..1
    waterLevelY?: number;                         // world units
    cloudCover?: number;                          // 0..1
    windowEmissive?: number;                      // 0..1
  };
  narrationSpan?: {                               // [Proposed] exact spoken text & timing aligned to shot
    text: string;
    startMs: number;
    endMs: number;
  };
  subtitleChunks?: Array<{                        // [Proposed] replaces single captionChunk when shot spans 2 lines
    text: string;
    startMs: number;
    endMs: number;
    safeZone: 'bottom-center' | 'top-center';
  }>;
  audioCues?: Array<{                             // [Proposed] richer than single sfxCue
    timeMs: number;
    channel: 'sfx' | 'ambience' | 'music-stinger';
    cueId: string;
    gainDb?: number;
  }>;
  continuityRefs?: string[];                      // [Proposed] IDs of entities/landmarks that must match prior shot
  acceptanceChecks?: string[];                    // [Proposed] machine- or reviewer-checkable criteria for this shot
  holdJustification?: string;                     // [Existing]
}
```

### 2.4 Narration, Dialogue & Subtitle Synchronization Contract (`Proposed`)

1. **Audio-First / Timing-Locked Compilation:** When narration TTS audio (or user-supplied voiceover) is generated or uploaded per scene/shot, measured audio duration becomes the authoritative driver for shot `durationMs` (padded by `+300 ms` leading breath and `+350–600 ms` trailing visual landing pause; never truncating speech!).
2. **Subtitle Reading-Speed & Safe-Zone Law:**
   - Maximum `2` lines per subtitle cue, `<= 40` characters/line on `9:16` (`720×1280`) and `<= 52` characters/line on `16:9` (`1280×720`).
   - Reading speed capped at `<= 16` characters/second (`CPS`); minimum cue display time `1,400 ms`, maximum `3,400 ms`.
   - Zero overlapping subtitle intervals; zero duplicated tail phrases across consecutive beats (reinforcing `Existing` `splitCaptionIntoBeatChunks` discipline in `motionProductionCompiler.ts`).
   - Strictly pinned to `y: 83%–92%` (`parallaxDepth: 0`) with translucent dark backing plate (`contrast >= 7:1`), protecting mobile platform UI chrome on `9:16`.

---

## Deliverable 3 — Character, World & Technical Continuity Specifications

### 3.1 Illustrated Explainer & Character Continuity System (Style 1)

#### A. Canonical Character Identity Bible (`Existing` + `Proposed` Extensions)
- **Existing Foundation:** `MotionCharacterConfig` (`src/lib/motion/motionTypes.ts:244`), `MOTION_CHARACTER_PROFILES` (`src/lib/motion/motionCharacterProfiles.ts`), `CHARACTER_IDENTITY_DRIFT` validator (`src/lib/motion/motionVisualQa.ts:684–745`), and `evaluateCharacterChoreography` / `evaluatePairedCharacterChoreography` (`src/lib/motion/motionCharacterChoreography.ts`).
- **Locked Identity Fields (Immutable per `characterId` across an entire project):** `name`, `style`, `skinColor`, `hairColor`, `hairStyle`, `bodyType`, `wardrobe`, `primaryColor`, `secondaryColor`, `accentColor`, `identitySeed`, plus **Proposed** `proportionProfile` (`headToBodyRatio`, `shoulderWidthRatio`), `accessories[]` (`glasses`, `badge`, `headwrap-band`, `satchel`, `rain-cloak-override`), and `defaultPropAnchorMap`.
- **Mutable Per-Shot Acting Fields:** `pose` (`17` existing values), `expression` (`11` existing values), `facing` (`left | right`), `prop`, `interactionGroupId`, `interactionRole`, `worldStageX/Y`, `scale`.
- **Controlled Wardrobe Variant Rule (`Proposed`):** If a story spans weather changes (e.g., `vil-mira` wearing a rain cloak in a storm or Amara putting on clinic gloves), the character retains the same `characterId` and marks `wardrobeOverlay: 'rain-cloak'` rather than changing base `primaryColor`/`identitySeed`—preventing false `CHARACTER_IDENTITY_DRIFT` warnings while keeping silhouette identity unmistakable.

#### B. Character-Object Interaction Protocol (No Floating Side-by-Side Props)
Extending `resolveHeldPropAnchor`, `resolveInspectMagnifierAnchor`, and `drawPairedPropWithGrip` (`Existing` in `src/lib/motion/motionNativePrimitives.ts`):
1. **Three Explicit Interaction Modes:**
   - **Held-Rig Attachment (`Existing` for 6 props; `Proposed` extensible anchor socket):** Every handheld prop (`clipboard`, `flashlight`, `phone`, `magnifier`, `parcel`, `stethoscope`, plus proposed `vaccine-carrier`, `thermometer`, `vial-tray`, `lantern`) defines a local `gripOrigin (gx, gy)` and `gripAngleOffsetDeg`. Renderer translates the prop strictly to the evaluated wrist/palm coordinate `(handX, handY)` computed by `resolveCharacterArmAngles()` and draws fingers/thumb **over** the grip zone so the prop never floats.
   - **Environment-Object Interaction (`Proposed`):** When a character operates a world prop (opening `obj-sdd-fridge` lid, turning `bld-watermill` sluice crank), the compiler binds a shared `interactionClockMs` and `contactTargetPoint (tx, ty)` so the character's reaching wrist curve (`reachProgress 0→1`) touches `(tx, ty)` on the exact millisecond the lid/crank begins moving.
   - **Two-Character Handoff (`Existing` `evaluatePairedCharacterChoreography`):** Both characters share `interactionGroupId`, opposite `facing`, matching `startMs/endMs`, and one active `prop`; ownership transfers cleanly at `cycle = 0.50` with the active owner's palm/thumb drawn above the prop (`drawPairedPropWithGrip`).

#### C. Layered 2.5D Composition & Depth Plane Contract
- **Standard 4-Plane Parallax Stack (`Existing` `parallaxDepth` on `MotionLayer`):**
  - `Plane 0 — Sky & Far Horizon` (`zIndex: 0–9`, `parallaxDepth: 0.25–0.35`): Atmospheric sky gradient, distant ridges, slow drifting clouds.
  - `Plane 1 — Midground Set & Architecture` (`zIndex: 10–29`, `parallaxDepth: 0.70–0.85`): Clinic walls, windows, roadbed, midground trees, grounded along `environmentConfig.stageBaselineY`.
  - `Plane 2 — Hero Stage` (`zIndex: 30–59`, `parallaxDepth: 1.00`): Characters, interactive props, vehicles, primary diagrams—feet/bases strictly locked to `stageBaselineY` with soft elliptical contact shadow.
  - `Plane 3 — Foreground Framing` (`zIndex: 60–74`, `parallaxDepth: 1.25–1.40`): Subtle out-of-focus foliage tufts, doorframe edge, or desk corner (`blur: 2–4 px`, never blocking faces or focal objects).
  - `Plane 4 — Pinned HUD & Subtitles` (`zIndex: 80–99`, `parallaxDepth: 0.00`): Captions, source notes, title cards, gauges—strictly immune to camera parallax drift.

#### D. Six Reusable Illustrated Explainer Shot Recipes (`Proposed` Compiler Templates)

| Recipe ID (`Proposed`) | Use Case | 9:16 Staging (`720×1280`) | 16:9 Staging (`1280×720`) | Camera & Timing Grammar |
|---|---|---|---|---|
| `recipe-presenter-led` | Presenter introducing a problem or bridging to a diagram | Character lower-left (`x:32%, y:62%`), floating visual inset upper-right (`x:64%, y:34%`) | Character left third (`x:26%, y:58%`), visual inset right two-thirds (`x:66%, y:46%`) | Gentle `push-in` `1.0→1.08`; character transitions `present → point` on inset entry |
| `recipe-character-story` | Narrative beat in a lived location (clinic, road, home) | Full 4-plane environment, hero grounded at `stageBaselineY: 0.76`, clear upper sky for optional 3-word kicker | Wide 4-plane rule-of-thirds staging, `stageBaselineY: 0.80` | `pan` or `pull-out` with `0.30/1.0/1.32` parallax; zero HUD clutter |
| `recipe-product-demo` | Showcasing a hero object/device + 2 feature beats | Hero centered (`x:50%, y:46%`, `52%` height), single callout badge alternating top/side | Hero left-center (`x:42%`), progressive feature callouts right (`x:72%`) | `push-in` on feature 1, `reframe` on feature 2; clean specular highlight pass |
| `recipe-comparison-stack` | Comparing 2–3 systems/options cleanly | Vertical stacked horizontal cards (`y:24%, 46%, 68%`, width `84%`) — never 3 narrow vertical columns! | Side-by-side 2 or 3 columns (`x:20%, 50%, 80%`) | Locked `settle` (`zoom 1.0`) while rows enter sequentially; losing rows dim `0.58` on verdict beat |
| `recipe-cutaway-plate` | Explaining internal layers/processes | Clean `#F5EFE4` cream plate, cutaway centered (`64%` height), max 2 active caliper labels | Cutaway left-center (`x:44%`), progressive callouts & legend right (`x:74%`) | `pull-out` full view → `push-in` active stratum → `pan` across thermal/flow boundary |
| `recipe-visual-metaphor` | Turning abstract mechanics into tactile icons | Centered visual transformation (`x:50%, y:46%`), clean 4-word headline (`y:18%`), `>= 38%` negative space | Centered horizontal A→B morph (`x:30% → 70%`) | `pan-right` swipe swapping Problem icon out left and Solution icon in center |

---

### 3.2 Isometric Miniature World Production System (Style 3)

**Current Reality (`Unsupported`):** `src/lib/motion/motionThreeRenderer.ts` currently uses only `THREE.PerspectiveCamera` and builds one isolated `THREE.Scene` per `object-3d` layer. A persistent isometric village requires a **shared persistent 3D world scene** rendered through a **locked orthographic camera** inside the existing `MotionThreeRenderer` class.

#### A. World Coordinate System & Locked Isometric Projection
- **Right-Handed World Coordinates (`Proposed` `MotionWorldCoordinateSystem`):**
  - `X`: West (`-`) to East (`+`), `Y`: Elevation (`0.0` = nominal river surface datum, `+Y` up), `Z`: North (`-`) to South (`+`).
  - Canonical miniature plateau footprint: `[-60..+60]` in `X` and `Z` (`120 × 120` world units), with a beveled cross-section skirt (`y: -6..0`) showing rock strata and soil cutaway along the miniature edge.
- **Strict Orthographic Isometric Camera Profile (`Proposed`):**
  - Uses `THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.1, 400)` where `halfW = halfH * aspect` (`aspect = width / height`).
  - **Canonical Camera Direction Vector:** Azimuth `α = 45°`, true isometric elevation `β = atan(1 / √2) ≈ 35.264°` (so unit camera offset from `target (tx, ty, tz)` is `d * [cos(β)cos(α), sin(β), cos(β)sin(α)]` with `d = 120`).
  - **Allowed Camera Controls:** Smooth pan of `(targetX, targetZ)` along world coordinates or entity splines, smooth orthographic zoom via `orthoHalfHeight` (`12` close-up to `46` full-plateau establishing), and optional deliberate `90°` stepped cardinal azimuth changes on hard cuts only. Continuous perspective tilt/FOV drift is **forbidden** so isometric parallel lines stay invariant.

#### B. Terrain, Elevation & River Hydrology Rules (`Proposed`)
1. **Deterministic Seeded Heightfield (`HeightField2D`):**
   - `129 × 129` height grid generated deterministically from `worldSeed` + explicit semantic macro features (valley slope, river spline channel carve, flat terraced building pads, 3 stepped SE agricultural terraces).
   - **Rule — Building Pads Flatten First:** Every registered landmark (`bld-stone-bridge`, `bld-watermill`, `bld-market-hall`, `cot-01..06`) stamps a level graded foundation pad into the heightfield (`±0.05 u` flatness) with a retaining stone plinth if slope `> 12°`—preventing floating corners or buried doors!
2. **River Spline & Water Animation (`RiverChannelSpec`):**
   - Defined by an ordered 3D Catmull-Rom centerline spline (`flowDirection`: always strictly downhill from higher `entryElevation` to lower `exitElevation`) plus variable channel `halfWidth(s)` and `bankSlope`.
   - Water surface mesh uses a deterministic UV-scrolling flow shader/canvas texture (`uOffset = (timeSec * flowSpeed) % 1`), foam mask around bridge pier footprints and mill wheel contact, dynamic vertical elevation `waterLevelY` (raising moored boats automatically via `boat.y = waterLevelY + bob(t)`), and velocity-weighted bank freezing (`iceMarginProgress 0..1` freezes edges first while leaving high-velocity center liquid).

#### C. Modular Kits, Placement Constraints & Collision-Free World Layout (`Proposed`)
To eliminate random cluttered scattering and guarantee geographical continuity:
1. **Semantic Placement Layers (Evaluated in Strict Priority Order):**
   - `Tier 1 — Hydrology & Terrain` (river channel, shorelines, cliffs)
   - `Tier 2 — Primary Infrastructure` (roads, stone bridge anchored to river banks, wharf piers, watermill anchored to mill race)
   - `Tier 3 — Landmarks & Buildings` (market hall, cottages snapped to graded pads facing nearest road segment with `>= 2.0 u` setback)
   - `Tier 4 — Agricultural Terraces & Props` (wheat plots, fences, firewood ricks aligned to cottage walls, market stalls aligned around square)
   - `Tier 5 — Vegetation & Rocks` (Poisson-disc seeded placement rejecting any point inside River Mask `+ 1.5 u`, Road Buffer `+ 1.2 u`, or Building Footprint `+ 1.8 u`, rendered via `THREE.InstancedMesh`)
2. **Automated Layout Validation:** Before rendering, a deterministic validator checks `0` building-road intersections, `0` tree-in-water overlaps, `0` entity-building interpenetrations, and enforces instance/triangle budgets (`<= 45,000` total triangles across entire miniature world for smooth 30 fps WebGL + SwiftShader CI rendering!).

#### D. Navigation Paths & Environmental Interactions (`Proposed`)
- **Boats & Vehicles:** Traverse named `CatmullRomCurve3` splines (`R-01` river spline, `R-Road-Main`, `R-Road-Farm`) evaluated purely as a deterministic function of timeline time `t` (zero non-deterministic physics stepping).
- **Villagers & Crowds:** Traverse a directed pedestrian waypoint graph (`nodes[]`, `edges[]`) with deterministic phase-offset schedules and minimum pairwise separation (`>= 1.4 u`); bridge crossings and wharf arrivals align to explicit timeline cue timestamps.
- **Environmental Interactions:** Rising `waterLevelY` elevates boats and increases mill wheel speed `ω`; lowering `sluiceGateY` decouples mill wheel speed cleanly; cloud shadow gobos darken terrain and trigger practical cottage `windowEmissive` smoothly.

#### E. Lighting, Time-of-Day & Continuous Seasonal State Machine (`Proposed`)
Instead of swapping unrelated scenes, every seasonal and weather transformation is driven by one serializable `MotionWorldEnvironmentState` struct interpolated across timeline tracks:

```ts
export interface MotionWorldEnvironmentState /* [Proposed] */ {
  worldId: string;                     // e.g. "alderbrook-valley-v1"
  worldSeed: number;                   // immutable deterministic seed (e.g. 7741)
  seasonProgress: number;              // 0.00 (Spring) -> 0.25 (Summer) -> 0.50 (Autumn) -> 0.75 (Winter) -> 1.00 (Spring wrap)
  timeOfDayHours: number;              // 0..24 drives sun azimuth/elevation, key color & sky hemisphere
  snowCoverage: number;                // 0..1 applied via slope-aware normal.y > 0.55 shader/material blend
  foliageDeciduousHueShift: number;    // 0..1 green -> gold -> rust -> bare branch LOD (evergreens exempt!)
  waterLevelY: number;                 // world units (e.g. 0.0 nominal, +0.55 flood surge)
  waterFlowSpeed: number;              // world units/sec (0.4 winter -> 2.9 autumn squall)
  iceMarginProgress: number;           // 0..1 shoreline ice shelf width
  windStrength: number;                // 0..1 drives foliage vertex sway, awning ripple, chimney smoke tilt
  cloudCover: number;                  // 0..1 dims directional sun & sweeps cloud shadow gobo
  precipitation: { type: 'none' | 'rain' | 'snow' | 'petals' | 'leaves'; intensity: number };
  windowEmissive: number;              // 0..1 activates warm cottage/market/bridge lanterns
}
```

#### F. Cross-Scene Persistence Contract (`Proposed`)
- Stored once at project level (`project.worldStates?: Record<string, MotionWorldDefinition>` — **Proposed** additive field on `MotionProject`).
- Any scene referencing `worldId: "alderbrook-valley-v1"` mounts the **exact same** cached `THREE.Scene` world instance inside `MotionThreeRenderer`, updating only the shot's camera `(targetX, targetZ, orthoHalfHeight)`, entity spline/waypoint timestamps, and `MotionWorldEnvironmentState` keyframes. Rebuilding the village per scene is explicitly disallowed.

---

### 3.3 Technical Simulation Production System (Style 2)

#### A. Authored Deterministic Kinematics vs Physics Simulation (Strict Honesty Boundary)
Motion Studio does **not** include a rigid-body, soft-body, fluid, or finite-element physics engine (`Unsupported`), and introducing non-deterministic physics stepping would threaten frame-exact Browser Preview ↔ WebM ↔ Server MP4 parity (`SSIM >= 0.90`). Therefore, all technical simulations use **Deterministic Authored Kinematics**:
- Every mechanical displacement, angular rotation, scissor-linkage pose, exploded offset, and fluid/current pulse position is a pure closed-form function `f(timelineMs, seed, kinematicParams)`.
- **Kinematic Coupling Laws Enforced Deterministically:**
  - **Rolling without slip:** `wheelAngleRad(t) = trackArcLength(t) / wheelRadius`.
  - **Meshed gear ratio:** `gear2AngleRad(t) = -gear1AngleRad(t) * (teeth1 / teeth2) + phaseOffset`.
  - **4-bar scissor pantograph:** Collector pan stays strictly horizontal (`pitch = 0`) and flush to catenary wire height `y_wire(x)` via analytic inverse kinematics `armAngle = asin((y_wire - y_base) / (2 * armLength))`.
  - **Synchronized brake-caliper clamp:** Piston travel `d(t) ∈ [0, d_max]` halts strictly at `r_wheel + padHalfThickness` (guaranteed zero clipping).
- **Disclosure Rule:** Technical videos must never claim *"real-time CFD / finite-element physics simulation"* when driven by authored kinematics; use *"deterministic kinematic visualization"* or *"engineering mechanism visualization"*.

#### B. Hierarchical Assembly, Pivots, Hinges, Joints & Attachment/Detachment (`Proposed`)
Today (`Existing`), `motionThreeBehaviors.ts` evaluates transforms only at the root `THREE.Object3D` level of a single primitive, and `explode` applies a uniform radial/axial heuristic. Technical simulations require a **Named Sub-Assembly Node Tree** inside `threeConfig`:

```ts
export interface MotionThreeJointSpec /* [Proposed] */ {
  nodeName: string;                      // named child mesh/group in procedural assembly or approved GLTF
  parentNodeName?: string;               // supports parent-child transform inheritance
  jointType: 'fixed' | 'revolute' | 'prismatic' | 'scissor-ik' | 'exploded-offset';
  pivotLocal: [number, number, number];  // exact hinge/axle pivot in parent local space
  axis: [number, number, number];        // unit rotation or translation axis
  limits?: [number, number];             // radians (revolute) or world units (prismatic)
  coupling?: {                           // deterministic mechanical coupling
    driver: 'timeline-linear' | 'spline-arc-length' | 'parent-ratio' | 'keyframe-track';
    ratio?: number;                      // e.g. 1 / wheelRadius or -teeth1/teeth2
    trackId?: string;
  };
  attachmentTimeline?: Array<{           // deterministic attach/detach ownership (e.g. hull panel lift, coupler)
    startMs: number;
    endMs: number;
    parentEntityId: string | 'world';
    localOffset: [number, number, number];
  }>;
}
```

#### C. Cutaways, Exploded Views & 3D Flow Visualizations (`Proposed`)
1. **Separable Cutaway Shells:** Technical assemblies organize outer housings into explicit named child groups (`hull-side-panel`, `outer-cooling-casing`) that animate via `opacity` (`1.0 → 0.14` ghosted steel) or prismatic slide (`+1.6 u`), OR via Three.js local `clippingPlanes` (`renderer.localClippingEnabled = true`) for surgical cross-sections without needing duplicate geometry.
2. **Guided Axial Exploded Views:** Every sub-part declares an explicit `explodeVector: [dx, dy, dz]` and `explodeOrder` so `explodeFactor (0..1)` separates components along a clean camera-safe diagonal (critical on `9:16` `720×1280` vertical frames where pure horizontal explosion clips left/right edges!).
3. **Deterministic Flow & Particle Conduits:** Energy pulses, coolant streams, and magnetic flux arcs render as instanced capsule/arrow markers or shader-scrolled ribbons along `CatmullRomCurve3` splines parameterized by `(flowSpeed, flowDirection: -1 | +1, colorHex, intensity)`—allowing instant, frame-exact visual reversal (e.g. Motoring Blue → Regenerative Emerald at `37,600 ms`).

#### D. Camera Choreography, Anchored Technical Callouts & Lighting Tiers
- **Camera Shot Recipes (`Proposed` extensions to `MotionThreeCameraConfig`):**
  - `tech-track-parallel`: Camera position = `entityWorldPos(t) + localOffset`, looking at `entityWorldPos(t) + lookAhead`.
  - `tech-orbit-inspect`: Bounded spherical arc (`azimuthFrom → azimuthTo`, `elevationDeg`, `radius`, `FOV 28°–36°`) — extends `Existing` `motionThreeTurntable.ts`.
  - `tech-cutaway-orthogonal`: Low-FOV (`26°–30°`) telephoto framing perpendicular to cutaway plane to minimize perspective distortion on calipers and labels.
  - `tech-overhead-network`: `45°–55°` pitch framing multi-train / industrial plant layouts.
- **Anchored 3D→2D Callouts (`Proposed`):** A technical callout specifies a `worldAnchorNode` (or `[x, y, z]` local offset on a named 3D part). Each frame, `MotionThreeRenderer` projects the 3D point through the active camera into normalized screen coordinates `(sx, sy)` and passes it to `motionCanvasEngine.ts`, which draws a crisp elbow leader line + badge routed automatically into collision-free screen margins (`y: 14%–76%`, strictly clear of the `83%–92%` subtitle band!).
- **Lighting & Material Quality Tiers:**
  - Uses existing `11` `MotionThreeLightingPreset` rigs (`industrial-hard`, `scientific-clinical`, `architectural-daylight`, `cool-tech`, `soft-product`, etc.) plus procedural `RoomEnvironment` PMREM and contact shadows (`resolveMotionThreeContactShadowState`).
  - External Poly Haven HDRIs remain strictly gated (`reviewStatus: "pending"` until human sign-off); once approved, high-tier industrial/product exports opt into approved HDRI IBL while interactive preview uses fast procedural PMREM.

#### E. Scientific & Medical Accuracy Policy (Preserving Track A Governance)
- **Zero Geometric Faking:** Never substitute generic spheres, capsules, or cubes for anatomical or specialized scientific structures (reaffirming `nih3d-kidney-glomerulus-ftu` governance in `motionRealismDemoStories.ts` and `motionGlomerulusSchematics.ts`).
- **Model vs Schematic Distinction:** Actual anatomical/scientific meshes (e.g., NIH 3D FTU GLTF once approved) must always be visually and textually distinguished from explanatory cross-section schematics (`motionGlomerulusSchematics.ts`) via explicit mode labels (`"3D Anatomical Reference"` vs `"Explanatory Schematic"`).
- **Mandatory Uncertainty Flagging:** Whenever quantitative parameters vary across real-world models or operating regimes (e.g., SDD holdover hours across WHO PQS ambient classes, locomotive peak MW `3–6 MW`, brake-blending cutoff `~10–15 km/h`), the visual label and storyboard metadata must mark the figure as *"Representative / Illustrative"* rather than fabricating universal exactness.

---

## Deliverable 4 — Asset-Family Briefs (`Proposed` — Engineering Handoff Specs)

> **Governance Notice:** Every identifier prefixed `proposed:` below is **Proposed** and does **not** exist in `src/lib/motion/assetRegistry.ts`, `motionCutoutLibrary.ts`, `motionNativePrimitives.ts`, or `motionThreeStarterCollection.ts`. No proposed asset is marked `available` or `aiSelectable`. All `8` existing external assets in `public/assets/motion/attribution-ledger.json` (`nih3d-kidney-glomerulus-ftu`, `polyhaven-camera-01`, `polyhaven-industrial-microscope`, and `5` Poly Haven HDRIs) remain strictly `reviewStatus: "pending"`.

---

### 4.1 Family A — Illustrated Explainer Characters, Interactive Props & 2.5D Environments (`Proposed`)

| Asset Brief ID (`Proposed`) | Display Name | Category / Subcategory | Rendering Approach | Variants / Parameters | Poses / Actions / States |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `proposed:prop-sdd-fridge-exterior` | Solar Direct-Drive Vaccine Refrigerator (Exterior) | `illustration` / `medical-cold-chain` | Parametric 2D Canvas (`motionNativePrimitives.ts`) with articulated lid socket | `lidAngleDeg: 0..85`, `tempDisplayC: number`, `statusLed: 'green' \| 'amber' \| 'red'`, `finishColor` | Closed idle, lid hinged open (`0°→82°`), LED pulse, subtle cold vapor plume when open |
| `proposed:prop-sdd-fridge-cutaway` | SDD Vaccine Refrigerator (Full Thermal Cutaway) | `diagram` / `engineering-cutaway` | Parametric 2D cutaway layer extending `drawCutawayVisualisation` | `compressorActive: boolean`, `iceThicknessNorm: 0..1`, `ambientTempC: 15..45`, `flowMode: 'day-freeze' \| 'night-hold'` | Compressor spin, cyan refrigerant loop chevron pulse, ice-bank wall grow/recede, heat-arrow bounce off polyurethane wall |
| `proposed:prop-vaccine-carrier-box` | Insulated Vaccine Carrier Box | `illustration` / `medical-cold-chain` | Parametric 2D prop with grip socket (`resolveHeldPropAnchor` extension) | `lidOpen: boolean`, `icePackCount: 0..4`, `bodyColor`, `strapVisible: boolean` | Carried by handle (`grip-right`), set on table, open top showing 4 blue ice packs + vial rack |
| `proposed:prop-vvm-vial-closeup` | Vaccine Vial & VVM Heat-Monitor Disc | `illustration` / `medical-detail` | Parametric 2D macro prop | `vvmStage: 1 \| 2 \| 3 \| 4` (1=valid bright square, 4=discard dark square), `fillLevel: 0..1`, `labelText` | Macro rotate/tilt, inner square darkening transition (`stage 1 → stage 4`), condensation sheen |
| `proposed:illust-solar-panel` | Rooftop Photovoltaic Solar Array | `illustration` / `clean-energy` | Procedural 2D illustration (`ILLUSTRATION_CATALOG` extension) | `cellCount: 6 \| 12 \| 24`, `sunAngleDeg`, `powerFlowActive: boolean` | Specular diagonal sun sweep, DC cable energy pulse |
| `proposed:illust-battery-bank` | Lead-Acid Battery Bank (Corrosion/Failure Variant) | `illustration` / `clean-energy` | Procedural 2D illustration | `healthState: 'healthy' \| 'degraded' \| 'failed'`, `chargePct: 0..100` | Corrosion dust flicker, terminal spark (subtle), red-X invalidation badge |
| `proposed:illust-ice-bank-block` | Crystalline Ice-Bank Thermal Block | `illustration` / `thermal-science` | Procedural 2D illustration | `freezeProgress: 0..1`, `frostSparkle: boolean` | Crystal facet shimmer, solidifying edge sweep |
| `proposed:illust-diesel-generator` | Portable Field Diesel Generator | `illustration` / `infrastructure` | Procedural 2D illustration | `running: boolean`, `exhaustIntensity: 0..1`, `fuelLow: boolean` | Engine vibration jitter (`1.5 px` high-freq), grey exhaust puff emitter, sputter-stop |
| `proposed:illust-motorbike-courier` | Rural Cold-Chain Motorbike Courier | `illustration` / `transport-logistics` | Procedural 2D articulated composite (wheels + rider + rear carrier rack) | `wheelSpinSpeed`, `headlightOn: boolean`, `dustTrail: boolean` | Wheel rotation matched to `pathProgress`, suspension bounce over dirt road polyline |
| `proposed:env-clinic-exterior-hilltop` | Rural Hilltop Clinic Exterior (Day / Dusk / Storm / Dawn) | `environment` / `documentary-civic` | Multi-plane 2.5D procedural environment (`drawEnvironmentLayer` extension) | `timeOfDay: 'dawn' \| 'day' \| 'dusk' \| 'night'`, `weather: 'clear' \| 'heat-haze' \| 'monsoon'`, `solarRoofInstalled: boolean` | 4-plane parallax (`0.2 / 0.55 / 1.0 / 1.15`), cloud drift, rain slant, warm window glow at night |
| `proposed:env-window-sunrise-break` | Clinic Interior Window with Clearing Storm Sunrise | `environment` / `documentary-interior` | Multi-plane 2.5D interior environment | `cloudClearProgress: 0..1`, `sunBeamIntensity: 0..1` | Storm clouds parting outside window, diagonal volumetric dawn light shaft sweeping across floor |

#### Family A — Shared Specification Details
- **Semantic Tags & Synonyms:** `solar`, `photovoltaic`, `vaccine`, `cold-chain`, `refrigeration`, `off-grid`, `rural clinic`, `health worker`, `thermal battery`, `ice-bank`, `WHO PQS`, `VVM`, `last-mile delivery`, `public health`, `explainer`.
- **Target Genres & Tone:** Documentary explainers, public-health & science communication, clean-energy narratives, human-centered journalism. Tone: warm, editorial, tactile paper/gouache warmth (`editorial-gouache` palette tokens), zero neon/AI-slop glow.
- **Visual Description:** Clean dark-ink architectural silhouettes (`#1E242B`, `2.2–2.8 px` stroke width at `720×1280`), muted earth-and-ceramic fills with warm sunlight rim highlights (`#F4A261`) contrasted against clinical glacier ice cyan (`#38BDF8`) and clean cream paper ground (`#F8F5EE`). Proportions remain grounded and human-scaled (`1.72 m` reference height for adult parametric characters).
- **Dependencies:** Extends `motionCutoutLibrary.ts` (`ILLUSTRATION_CATALOG`), `motionNativePrimitives.ts` (`drawEnvironmentLayer`, `drawCutawayVisualisation`, extensible `PropSocketAnchor` map on `drawParametricCharacter`), and `assetRegistry.ts`.
- **Provenance & Licensing:** 100% first-party original procedural TypeScript/Canvas geometry (CC0 / repo-native, zero third-party asset restrictions).
- **Performance / Memory Budget:** `< 1.2 ms` draw time per frame per 2D prop on software Chromium Canvas2D; `< 35 KB` minified JS total for entire Family A module (loaded lazily with Motion Studio renderer chunk, keeping initial bundle strictly under `512,192 B` JS / `92,160 B` CSS).
- **Visual Acceptance Criteria:**
  1. Zero clipping or floating gaps at hand-to-prop grip sockets across all `4` supported poses (`standing-neutral`, `walking-side`, `presenting-right`, `crouched-inspect`).
  2. Legible silhouette and internal color separation at `50%` viewport preview scale (`360×640`) and full `720×1280` export.
  3. All quantitative gauges (`+2°C to +8°C`, `72 h+` representative holdover) remain razor-sharp at `DPR 1`, `1.5`, and `2` with contrast ratio `>= 4.5:1`.

---

### 4.2 Family B — Low-Poly 3D Technical, Rail, Industrial & Scientific Assemblies (`Proposed`)

| Asset Brief ID (`Proposed`) | Display Name | Category / Subcategory | Rendering Approach | Variants / Parameters | Poses / Actions / Animated Sub-Parts |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `proposed:obj-loco-e400` | Heavy Electric Freight Locomotive (E-400 Modular Rig) | `3d-assembly` / `rail-engineering` | Parametric multi-part Three.js hierarchy (`motionThreeStarterCollection.ts` extension) | `shellOpacity: 0..1`, `cutawayPlaneX: -1..1`, `liveryPrimary`, `liveryAccent`, `headlightIntensity` | 6 rotating wheelsets (coupled to `distanceMeters`), animated pantograph scissor arms (`pantographLift`), translucent shell dissolve exposing chassis internals |
| `proposed:obj-hopper-car` | Bulk Ore Freight Hopper Car (Instanced Consist) | `3d-assembly` / `rail-engineering` | Three.js `InstancedMesh` consist behind hero loco | `carCount: 1..12`, `loadFill: 0..1`, `trackSlopeDeg: -4..+4` | Coupled wheelset rotation, grade-aligned coupler articulation following track spline |
| `proposed:obj-wheelset-brake-assembly` | Bogie Wheelset, Axle Gear & Friction Brake Caliper | `3d-assembly` / `mechanical-drivetrain` | Parametric Three.js mechanical sub-assembly | `wheelRadiusM: 0.625`, `brakeShoeClamp: 0..1`, `thermalGlow: 0..1` | Exact kinematic angular rotation (`ω = v / r`), brake caliper linear clamping (`0..18 mm`), thermal emissive ramp on disc/tread (`#475569 → #F97316`) |
| `proposed:obj-traction-motor-assembly` | 3-Phase AC Traction Motor (Cutaway Stator + Rotor) | `3d-assembly` / `electromechanical` | Parametric Three.js cutaway assembly with local clipping plane | `rotorRpm: -1800..1800`, `mode: 'motor' \| 'generator'`, `cutawayAngleDeg: 0..180`, `fieldVisibility: 0..1` | Rotor shaft spin, copper stator coil glow shift (amber `#F59E0B` drive vs teal `#14B8A6` regen), directional magnetic flux rings |
| `proposed:obj-inverter-cabinet` | IGBT Traction Inverter & DC-Link Cabinet | `3d-assembly` / `power-electronics` | Parametric Three.js cabinet with exploded layer toggle | `explodeFactor: 0..1`, `flowDirection: 'forward' \| 'reverse'`, `coolingFanRpm` | Modular IGBT heatsink banks sliding outward on explode axis, busbar energy pulse direction reversal |
| `proposed:obj-main-transformer` | Oil-Cooled Main Step-Up / Step-Down Transformer | `3d-assembly` / `power-electronics` | Parametric Three.js sub-assembly | `cutawayActive: boolean`, `windingFlow: 'step-down' \| 'step-up'` | Primary/secondary winding inductive pulse, radiator fin cooling indicators |
| `proposed:obj-pantograph-rig` | Roof-Mounted Diamond/Single-Arm Pantograph + Catenary Contact | `3d-assembly` / `rail-electrification` | Parametric Three.js articulated 4-bar linkage | `contactHeightM: 4.8..6.2`, `arcPulse: boolean`, `powerFlowDir: 'in' \| 'out'` | Exact 4-bar kinematic height tracking against overhead catenary wire with zero gap or penetration |
| `proposed:env-pass-viaduct` | Mountain Rail Pass & Concrete Arch Viaduct | `3d-environment` / `civil-infrastructure` | Parametric Three.js terrain + spline viaduct + catenary masts | `gradePct: 0..3.5`, `lengthMeters: 160`, `lightingMood: 'overcast-alpine' \| 'industrial-dusk'` | Static structural backdrop with evenly spaced catenary portals (`25 m` pitch) and ballasted track bed |
| `proposed:obj-traction-substation` | Trackside Traction Substation & Grid Feeder | `3d-assembly` / `grid-infrastructure` | Parametric Three.js low-poly facility | `gridFeedActive: boolean`, `transformerLoadNorm: 0..1` | Busbar & transmission tower energy flow pulse, status indicator bar |
| `proposed:fx-3d-energy-conduit` | Directional 3D Electrical / Mechanical Energy Flow Conduit | `3d-fx` / `scientific-overlay` | Procedural Three.js `TubeGeometry` with animated UV dash shader | `colorHex`, `flowSpeed: -3..+3`, `radiusM`, `pulseDensity` | Reversing luminous directional dashes along arbitrary 3D control-point splines |
| `proposed:fx-3d-magnetic-field-ring` | Toroidal Electromagnetic Flux Ring Overlay | `3d-fx` / `scientific-overlay` | Procedural Three.js translucent instanced chevrons/toroids | `polarity: 'drive' \| 'regen'`, `fluxStrength: 0..1` | Coherent phase-locked rotation coupled to rotor RPM and stator field |
| `proposed:diagram-ac-dc-ac-waveform` | Synchronized 3-Phase AC ↔ DC Link ↔ 25 kV AC Waveform Strip | `diagram` / `electrical-schematic` | Parametric 2D Canvas overlay synchronized to 3D `flowDirection` | `mode: 'traction' \| 'regen'`, `frequencyHz: 15..60`, `gridSyncLocked: boolean` | Smooth phase-continuous sine wave morphing into flat DC rail and synchronized 50/60 Hz grid sine |

#### Family B — Shared Specification Details
- **Semantic Tags & Synonyms:** `locomotive`, `freight train`, `regenerative braking`, `traction motor`, `inverter`, `IGBT`, `transformer`, `pantograph`, `catenary`, `substation`, `electromagnetic`, `energy recovery`, `engineering simulation`, `cutaway`, `exploded view`, `low-poly 3D`, `technical explainer`.
- **Target Genres & Tone:** Industrial engineering explainers, transportation/energy documentaries, STEM mechanical/electrical visualizations. Tone: crisp, faceted low-poly industrial precision (`#1E293B` matte slate steel, `#D97706` safety amber, `#14B8A6` clean electrical regen teal, `#CBD5E1` brushed aluminum), clean bevels and subtle AO shadows—never glossy toy plastic.
- **Dependencies:** Extends `motionThreeStarterCollection.ts`, `motionThreeBehaviors.ts`, `motionThreeRenderer.ts` (hierarchical `MotionThreeJointSpec`, local clipping planes, 3D→2D anchor projection), `motionTypes.ts`, and `assetRegistry.ts`.
- **Provenance & Licensing:** 100% first-party procedural Three.js BufferGeometry (repo-native, zero external licenses required). Optional future enhancement: approved Poly Haven industrial HDRI IBL once human review transitions `reviewStatus` from `"pending"` to `"approved"`.
- **Performance / Polygon / Memory Budget:**
  - Hero locomotive + cutaway internals: `<= 28,000` triangles total (`<= 14` draw calls via merged static sub-parts + instanced bolts/fins).
  - Full scene (locomotive + 6 instanced hopper cars + viaduct + catenary masts + energy conduits): `<= 65,000` triangles, `<= 32` draw calls, `< 45 MB` GPU geometry/texture memory, `<= 18 ms/frame` on SwiftShader CPU-WebGL at `720×1280`.
  - Dynamic import chunk: `< 90 KB` minified JS.
- **Visual Acceptance Criteria:**
  1. Zero wheel-to-rail vertical penetration or floating (`|z_contact| < 2 mm` world-space tolerance) and zero wheel slip (`Δθ = Δs / r`).
  2. Pantograph collector head remains locked to catenary wire height across the entire viaduct span.
  3. Cutaway plane cleanly reveals stator, rotor, inverter, and transformer without Z-fighting (`polygonOffset` or explicit inner-wall clearance `>= 4 mm`).
  4. Anchored 3D→2D callouts never collide with each other or intrude into the `83%–92%` subtitle band.

---

### 4.3 Family C — Isometric Miniature World Kits (`Proposed`)

| Asset Brief ID (`Proposed`) | Display Name | Category / Subcategory | Rendering Approach | Variants / Parameters | Poses / Actions / Seasonal States |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `proposed:world-alderbrook-terrain` | Modular Valley Heightfield & Terraced Diorama Base | `3d-world` / `isometric-terrain` | Deterministic Three.js heightfield (`64×64` grid) with beveled wooden diorama plinth skirt | `seed: number`, `seasonBlend: 0..1` (`spring→summer→autumn→winter`), `snowCover: 0..1`, `plinthWoodTone` | Continuous vertex-color & shader morph from thaw mud/spring grass → lush green → ochre/rust → crisp snow drift |
| `proposed:water-river-alder` | Spline-Carved Animated River Surface | `3d-world` / `isometric-water` | Procedural Three.js ribbon mesh + custom flow/ice GLSL shader | `flowSpeed: 0..2`, `waterLevelOffsetM: -0.3..+0.6`, `iceFreezePct: 0..1`, `clarityColor` | Directional UV ripple flow, spring snowmelt swell, whitewater weir foam, winter translucent shore-ice sheet freezing inward |
| `proposed:kit-village-cottages` | Modular Timber-Framed Village Cottages (8 Archetypes) | `3d-kit` / `isometric-architecture` | Three.js modular low-poly kit (`InstancedMesh` where identical, shared palette atlas) | `archetype: 0..7`, `roofPitch`, `plasterHex`, `roofTileHex`, `windowWarmGlow: 0..1`, `snowRoofMask: 0..1` | Warm interior window glow ramp at dusk/winter, roof snow accumulation, optional chimney smoke emitter anchor |
| `proposed:bld-watermill` | Alderbrook Stone Watermill & Overshot Timber Wheel | `3d-landmark` / `isometric-architecture` | Hero Three.js architectural assembly with kinematic wheel joint | `wheelRpm: 0..18`, `sluiceOpen: boolean`, `snowRoofMask: 0..1`, `windowWarmGlow: 0..1` | Smooth wheel rotation driven by `riverFlowSpeed`, slowed/halted in deep winter freeze |
| `proposed:bld-stone-bridge` | Three-Arch Masonry Valley Bridge | `3d-landmark` / `isometric-architecture` | Hero Three.js static masonry structure with road-node anchor | `lanternGlow: 0..1`, `snowLedgeMask: 0..1` | Persistent spatial anchor linking west & east banks across all 8 scenes; warm bridge-post lanterns in winter |
| `proposed:bld-market-hall` | Open Timber Market Hall & Seasonal Awning Stalls | `3d-landmark` / `isometric-architecture` | Parametric Three.js structure + toggleable seasonal market props | `marketActive: boolean`, `stallCount: 0..6`, `awningPalette`, `festivalLanterns: boolean` | Spring setup, summer bustle, autumn harvest crates, winter sheltered warm glow |
| `proposed:zone-timber-wharf` | Riverfront Timber Wharf & Bollard Pier | `3d-landmark` / `isometric-infrastructure` | Parametric Three.js pier with barge docking node | `cargoCrateCount: 0..8`, `craneSwivelDeg: -45..45`, `snowMask: 0..1` | Deterministic crate loading/unloading state synced to barge arrival |
| `proposed:zone-terraced-fields` | Stepped Hillside Agricultural Terraces | `3d-world` / `isometric-landscape` | Procedural Three.js stepped strips + instanced crop rows | `cropStage: 'plowed' \| 'sprout' \| 'lush' \| 'golden-harvest' \| 'snow-fallow'` | Continuous seasonal progression from plowed dark loam → emerald shoots → golden wheat sway → harvested stubble → snow blanket |
| `proposed:kit-trees-seasonal` | Instanced Deciduous & Conifer Miniature Tree Kit | `3d-kit` / `isometric-foliage` | Three.js `InstancedMesh` (3 deciduous + 2 conifer silhouettes, `<= 120` instanced trees) | `species: 'alder' \| 'oak' \| 'birch' \| 'pine' \| 'spruce'`, `leafDensity: 0..1`, `foliageColorHex`, `windSwayAmp` | Smooth seasonal canopy color shift (budding lime → deep summer → amber/crimson → bare branches with snow caps on conifers), gentle wind sway |
| `proposed:kit-rocks-shoreline` | Instanced Riverbed Boulders, Reeds & Stone Walls | `3d-kit` / `isometric-props` | Three.js `InstancedMesh` | `wetness: 0..1`, `snowCap: 0..1` | Static terrain-snapped shoreline grounding |
| `proposed:veh-barge-alder1` | River Cargo Barge ("Alder-1") | `3d-vehicle` / `isometric-transport` | Parametric Three.js vessel following river navigation spline | `cargoType: 'timber' \| 'grain' \| 'provisions' \| 'empty'`, `lanternOn: boolean`, `bobAmp` | Spline-coupled sailing along river centerline, gentle buoyancy pitch/roll, trailing wake foam |
| `proposed:veh-oxcart-01` | Village Wooden Harvest Cart & Draft Oxen | `3d-vehicle` / `isometric-transport` | Parametric Three.js wheeled cart following road graph | `loadFill: 0..1`, `wheelSpinRad` | Road-graph traversal across stone bridge with kinematic wheel spin |
| `proposed:vil-named-miniatures` | Named Isometric Miniature Villagers (`vil-mira`, `vil-tomas`, `vil-harlan`) | `3d-character` / `isometric-people` | Stylized low-poly miniature figurines (`1.75 u` tall, distinct cloak/hat silhouette) | `role: 'miller' \| 'boatman' \| 'farmer'`, `winterCoat: boolean`, `pose: 'walk' \| 'carry' \| 'tend' \| 'wave'` | Deterministic walking stride along road/path waypoints, seasonal coat swap while keeping signature hat/scarf color constant |
| `proposed:kit-villager-crowd` | Instanced Ambient Village Figures | `3d-kit` / `isometric-people` | Three.js `InstancedMesh` (`<= 28` ambient figures) | `activityMode: 'market' \| 'harvest' \| 'sheltered-winter'`, `cloakPaletteSeed` | Deterministic path loops around market square and wharf; automatically reduced to `<= 6` figures in winter blizzard |
| `proposed:fx-chimney-smoke` | Soft Rising Miniature Chimney Smoke Puffs | `3d-fx` / `isometric-atmosphere` | Instanced translucent low-poly spheres rising from registered chimney sockets | `intensity: 0..1`, `windVector: [x, z]` | Buoyant drift + scale-up + fade-out, highest intensity in autumn/winter |
| `proposed:fx-water-foam` | Animated Weir Spray & Barge Wake Foam | `3d-fx` / `isometric-atmosphere` | Procedural alpha-blended ribbon & foam particles | `intensity: 0..1` | Synchronized to `waterwheelRpm` and `veh-barge-alder1` velocity |
| `proposed:fx-cloud-shadow-plane` | Drifting Soft Cloud Shadow Gobo Plane | `3d-fx` / `isometric-lighting` | Low-cost projected shadow mask above terrain | `cloudCoverage: 0..1`, `driftSpeed` | Slow diagonal shadow sweep across valley floor adding miniature tactile depth |

#### Family C — Shared Specification Details
- **Semantic Tags & Synonyms:** `isometric`, `diorama`, `miniature world`, `tilt-shift`, `village`, `river valley`, `four seasons`, `watermill`, `stone bridge`, `low-poly town`, `city builder`, `living world`, `orthographic`, `tabletop`.
- **Target Genres & Tone:** World-building narratives, environmental/geographical explainers, urban planning, history/seasonal cycles, cozy architectural stories. Tone: warm tactile miniature craft (hand-painted wood/ceramic matte roughness `0.78–0.92`, soft hemisphere bounce light, zero plastic specular glare).
- **Dependencies:** Requires `THREE.OrthographicCamera` support and persistent shared `MotionThreeWorldSession` in `motionThreeRenderer.ts`, `MotionWorldState` in `motionTypes.ts`, and `isometric-miniature-diorama` style profile in `motionStyles.ts`.
- **Provenance & Licensing:** 100% first-party procedural Three.js meshes and GLSL shaders (repo-native, zero external asset copyright/attribution encumbrance).
- **Performance / Polygon / Memory Budget:**
  - Entire Alderbrook Valley (`48 × 48` world units): `<= 75,000` triangles total, `<= 36` draw calls via heavy instancing of cottages, trees, rocks, crops, and ambient villagers.
  - Shared `512×512` stylized palette/roughness lookup texture (`< 1 MB` VRAM) + `<= 1024×1024` orthographic shadow map (`PCFSoftShadowMap`), `< 55 MB` total GPU footprint, `<= 22 ms/frame` on SwiftShader CPU-WebGL at `720×1280`.
  - Dynamic import chunk: `< 110 KB` minified JS.
- **Visual Acceptance Criteria:**
  1. True orthographic projection locked (`fov` unused; parallel building edges remain parallel across full frame, zero perspective keystoning).
  2. Zero building/tree/river intersections (verified automatically against the 4-tier collision placement rules in Deliverable 3.2).
  3. All 5 persistent hero landmarks (`bld-watermill`, `bld-stone-bridge`, `bld-market-hall`, `zone-timber-wharf`, `zone-terraced-fields`) preserve identical `(x, y, z, rotY)` world coordinates across all 8 scenes (`0.000 u` centroid drift).
  4. Seasonal transitions alter foliage, crops, river flow/ice, roof snow, and window warmth coherently without popping geometry or resetting entity positions.

---

### 4.4 Family D — Governed External Assets & Audio / Narration / SFX Assets

#### 1. Existing External 3D & HDRI Asset Governance (`Existing` — Strictly Preserved)
All `8` external assets tracked in `public/assets/motion/attribution-ledger.json`, `src/lib/motion/motionGltfManifest.ts`, and `src/lib/motion/motionHdriManifest.ts` remain **`reviewStatus: "pending"`** and **`productionApproved: false`** until independent human sign-off via `motionAssetReviewCenter.ts`:
- `nih3d-kidney-glomerulus-ftu` (`CC-BY-4.0`, NIH 3D) — `experimental`, `pending`
- `polyhaven-camera-01` (`CC0-1.0`, Poly Haven) — `pending`
- `polyhaven-industrial-microscope` (`CC0-1.0`, Poly Haven) — `pending`
- `5` Poly Haven HDRI environments (`CC0-1.0`) — `pending`

**No proposed blueprint or single-prompt production workflow may auto-approve or bypass review gating for these assets.** Production exports only consume `approved` external assets or repo-native procedural/parametric assets.

#### 2. Proposed Audio, Narration TTS & Deterministic SFX Asset Family (`Proposed`)

| Asset Brief ID (`Proposed`) | Display Name | Category / Subcategory | Rendering / Synthesis Approach | Variants / Parameters | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `proposed:audio-narration-tts-segment` | Scene/Shot Narration Voiceover Track | `audio` / `voiceover` | Server-side TTS synthesis returning WAV/M4A + word-level timestamps (`wordTimingsMs[]`), with deterministic offline silence-timed fallback if TTS provider unavailable | `voiceProfile: 'warm-documentary' \| 'crisp-technical' \| 'calm-storyteller'`, `targetWpm: 135..155`, `loudnessTargetLufs: -16` | Word-timestamp drift `<= 40 ms` vs subtitle cue; true peak `<= -1.0 dBTP`; zero clipping |
| `proposed:audio-sfx-procedural-bank` | Deterministic Procedural WebAudio / PCM Foley Bank | `audio` / `sfx-bed` | Deterministic seeded PCM synthesis (offline WebAudio / Node PCM buffer generator) cached by cue hash | `cueId: 'diesel-hum' \| 'rain-ambience' \| 'fridge-latch' \| 'rail-wheel-clack' \| 'inverter-whine' \| 'river-flow' \| 'waterwheel-creak' \| 'wind-snow' \| 'soft-chime'` | Zero external copyright risk; sample-accurate alignment (`<= 1 frame / 33 ms`) to visual cue timestamp; smooth `50–250 ms` fade envelopes |
| `proposed:audio-music-bed-procedural` | Adaptive Section-Aware Music Bed | `audio` / `music` | Curated CC0 stem loops or deterministic harmonic pad/pulse generator with automatic smooth voiceover ducking | `mood: 'warm-acoustic' \| 'clean-tech-pulse' \| 'pastoral-chamber'`, `intensityCurve: number[]` | Automatically ducks `-10 to -12 dB` with `180 ms` attack / `420 ms` release during active narration; never masks speech intelligibility |

---

## Deliverable 5 — Repository Integration Recommendations & Prioritized Implementation Backlog

> **Architecture Principle:** Every recommendation below extends Motion Studio's existing canonical registries, schemas, compiler, renderers, QA gate, and export pipeline. **No competing registry, compiler, storyboard engine, scene graph, or renderer is proposed.** All proposed extensions are additive and backward-compatible with `schemaVersion: 1` projects and all `20` existing curated stories.

---

### 5.1 End-to-End Pipeline Gap Matrix (Verified Live Repo Audit)

| Pipeline Seam | Verified Current State (`Existing`) | Critical Gap Blocking Single-Prompt Coherent Productions | Priority |
| :--- | :--- | :--- | :--- |
| **AI Planning → Compiler** | `server/motionAiDirector.ts:800–804` parses `continuesLocationFromPrev`, `heroObjectId`, `lightingPreset`, `compositionLayout`, `particleSignature` into `MotionAiScenePlan`. | `motionProductionCompiler.ts` does **not** consume those 5 continuity/visual fields, lacks shot-level (`Shot[]`) framing plans, and has no persistent `worldBible` / `objectBible`. | **P0** |
| **Storyboard → Audio & Narration** | `motionProductionCompiler.ts:4141` emits metadata-only `soundCues`; line `4195` hardcodes `audioTracks: []`. `motionTypes.ts` caps `audioTracks` at `16`. | One-prompt videos compile silent! `16` tracks is insufficient for 120–164 s multi-scene productions with voiceover + music + ambience + SFX without bus/clip consolidation. | **P0** |
| **Asset Selection → Rendering** | `assetRegistry.ts` has `68` assets (`52` 2D, `16` 3D; only `7/16` 3D `aiSelectable`). `motionThreeRenderer.ts` creates an isolated `PerspectiveCamera` scene per 3D layer. | Zero `THREE.OrthographicCamera` support (blocks Isometric), zero shared multi-entity persistent 3D world graph, zero articulated hierarchical joints/cutaways/3D→2D callout anchors, and `6` 3D primitives still lack 2D fallbacks. | **P0 / P1** |
| **Browser Preview → Server Export** | `motionServerRenderer.ts` routes 3D/character/environment/cutaway projects to `motionChromiumRenderer.ts`; `server/motionLimits.ts` supports up to `300 s` / `9,000` frames / `7.46B` pixels. | No scene-hash frame caching (editing 1 scene re-renders all 4,500 frames), no progressive proxy/contact-sheet export endpoint, and `MotionAiJobManager` stores jobs only in ephemeral RAM (`server/motionAiDirector.ts:1456`). | **P1 / P2** |
| **Snapshot Code Integrity (`Risk`)** | `server/motionAiDirector.ts:21` imports `../src/lib/motion/motionDiversityScorer`. | File `src/lib/motion/motionDiversityScorer.ts` is **missing from this workspace snapshot** (`ERR_MODULE_NOT_FOUND` on direct execution). Must be restored or stubbed by engineering before running AI Director tests. | **P0 (Blocker)** |

---

### 5.2 Per-File Repository Integration Specifications (10-Field Engineering Contracts)

#### 1. `src/lib/motion/motionTypes.ts`
- **Current Behavior (`Existing`):** Defines `MotionProjectSchema` (`schemaVersion: 1`, max `40` scenes, max `80` layers/scene, max `16` audio tracks), `23` layer kinds, `20` environment presets, `15` background kinds, `15` native 3D primitives, `11` lighting presets, `12` transitions, `13` particle styles, `17` character poses, `11` character expressions, `4` character styles, `7` character props, `8` `MotionThreeAnimationBehavior` types, and `23` track properties.
- **What Is Missing / Insufficient:** No `worldStates` project-level persistence map; no `projection: 'perspective' | 'orthographic'` or `orthoHalfHeight` on `MotionCameraState`; no `shots[]` shot-cut metadata on `MotionScene`; no hierarchical `joints` / `cutawayPlane` / `explodeFactor` / `anchorNodes` on `threeConfig`; no `worldAnchor` on callout/label layers; no `wardrobeOverlay` or extensible `customPropId` on `characterConfig`; `audioTracks` cap of `16` is too tight for 120–164 s productions unless clips are grouped per bus track.
- **Proposed Extension (`Proposed`):** Add strictly optional additive fields to `MotionProjectSchema`, `MotionSceneSchema`, `MotionCameraStateSchema`, `MotionThreeConfigSchema`, `MotionCharacterConfigSchema`, and `MotionCalloutConfigSchema` (keeping `schemaVersion: 1` valid via Zod `.optional().default(...)`); extend `MotionAudioTrack` with optional `clips[]` timeline segments (or raise max tracks from `16` to `48` with `role: 'voiceover' | 'music' | 'ambience' | 'sfx'`) plus `duckAttackMs` / `duckReleaseMs`.
- **Input / Output Contract:** Zod `parse()` accepts both legacy `v1` JSON projects and extended single-prompt projects, returning typed `MotionProject` with deterministic defaults (`projection: 'perspective'`, `shots: undefined`, `worldStates: undefined`).
- **Renderer & Export Implications:** Enables `motionTimeline.ts`, `motionThreeRenderer.ts`, `motionCanvasEngine.ts`, and `motionChromiumRenderer.ts` to read orthographic projection, joint tracks, anchored callouts, and audio envelopes deterministically from the single canonical project schema.
- **Backward-Compatibility Impact:** Zero breaking changes; all existing saved projects, tests, and `20` curated stories validate without migration.
- **Performance Considerations:** Negligible runtime cost; Zod schema validation stays `< 2 ms` per project. Keep large world heightfield arrays out of project JSON (store deterministic `seed` + compact entity table instead of raw vertex buffers!).
- **Automated Tests Required:** Round-trip Zod parse/serialize tests for legacy v1 fixtures + new v1-extended fixtures across all 3 styles; invalid field rejection tests (negative `orthoHalfHeight`, out-of-range `explodeFactor`).
- **Rendered Evidence Required:** N/A (schema-only; verified downstream via compiler + renderer golden fixtures).

#### 2. `src/lib/motion/motionCutoutLibrary.ts`
- **Current Behavior (`Existing`):** Houses `52` procedural 2D illustrations (`ILLUSTRATION_CATALOG`), all `available` and `aiSelectable`, covering documentary, nature, finance, people, and civic icons.
- **What Is Missing / Insufficient:** Missing clean-energy, cold-chain, health-logistics, and everyday technical-explainer illustrations needed for Blueprint 1 (`solar-panel`, `battery-bank`, `ice-bank-block`, `diesel-generator`, `motorbike-courier`, `vaccine-vial-rack`).
- **Proposed Extension (`Proposed`):** Add Family A procedural illustrations (`proposed:illust-*`) as cleanly parameterized Canvas2D draw functions with semantic tags and palette token overrides so they inherit the active `MotionStyleProfile` automatically.
- **Input / Output Contract:** `(ctx: CanvasRenderingContext2D, w: number, h: number, opts: IllustrationRenderOptions & { stateProgress?: number; variant?: string }) => void`.
- **Renderer & Export Implications:** Works identically in browser Canvas2D preview, client WebM export, and server Chromium MP4 export (zero WebGL dependency).
- **Backward-Compatibility Impact:** Additive catalog entries only; zero edits to the existing `52` illustration IDs or visuals.
- **Performance Considerations:** Keep each procedural draw routine `< 0.5 ms/frame`; avoid allocating gradients or `Path2D` inside tight loops where avoidable; keep module under dynamic renderer chunk to protect `512,192 B` initial JS budget.
- **Automated Tests Required:** Registry parity test ensuring every new ID in `motionCutoutLibrary.ts` is registered in `assetRegistry.ts`; non-empty pixel render test at `128×128` and `512×512`.
- **Rendered Evidence Required:** Contact sheet of all new Family A illustrations rendered on light (`editorial-gouache`) and dark (`editorial-dark`) canvases at `DPR 1` and `DPR 2`.

#### 3. `src/lib/motion/motionNativePrimitives.ts`
- **Current Behavior (`Existing`):** Implements `drawParametricCharacter`, `drawPairedPropWithGrip`, `resolveHeldPropAnchor`, `resolveInspectMagnifierAnchor`, `drawEnvironmentLayer` (`20` presets), `drawCutawayVisualisation`, `drawGaugeVisualisation`, `drawCaliperCallout`, `drawLightCone`, `drawTimelineRibbon`, and `drawMotionThreePrimitiveFallback` (`10` 3D primitives).
- **What Is Missing / Insufficient:** Character prop socket map only handles `7` hardcoded props; no `wardrobeOverlay` support (e.g., rain cloak without mutating character identity); no articulated prop-environment interaction bindings (e.g., opening SDD fridge lid while checking VVM); missing `6` 3D fallback approximations (`assetRegistry.ts` still marks 6 as `unavailable`); missing Family A interactive cutaway (`prop-sdd-fridge-cutaway`) and environments (`env-clinic-exterior-hilltop`, `env-window-sunrise-break`).
- **Proposed Extension (`Proposed`):** Generalize `resolvePropSocketAnchor(characterState, socketId)` to support custom/parametric prop sockets (`grip-left`, `grip-right`, `table-front`, `shoulder-strap`); add additive `wardrobeOverlay` rendering pass; add the `2` new environment presets and `prop-sdd-fridge-*` / `prop-vaccine-carrier-box` / `prop-vvm-vial-closeup` parametric drawers; close the remaining `6` 2D fallback gaps for 3D primitives.
- **Input / Output Contract:** Pure deterministic draw functions keyed only on `(ctx, evaluatedLayer, sceneLocalTimeMs, styleTokens)`.
- **Renderer & Export Implications:** Guarantees pixel-identical character-prop alignment and WebGL-fallback legibility between interactive preview and Chromium MP4 export.
- **Backward-Compatibility Impact:** Fully additive; existing 17 poses, 11 expressions, 7 props, and 20 environments render identically.
- **Performance Considerations:** Cache static background environment layers when camera parallax & weather state are static within a shot; `< 2.5 ms/frame` per full illustrated scene.
- **Automated Tests Required:** Unit tests asserting valid non-NaN hand/prop anchor coordinates across all pose × prop combinations; visual QA test verifying zero `CHARACTER_INTERACTION_INVALID` or `CHARACTER_IDENTITY_DRIFT` across Blueprint 1 scenes 1–10.
- **Rendered Evidence Required:** Side-by-side frame renders of Nurse Amina across all 6 shot recipes (Establishing, Medium Interaction, Over-the-Shoulder, Macro Insert, Split Comparison, Closing Horizon) verifying identity continuity.

#### 4. `src/lib/motion/motionThreeRenderer.ts`
- **Current Behavior (`Existing`):** Instantiates an isolated `CachedSceneBundle` with a `THREE.PerspectiveCamera` per `object-3d` / `map-3d` layer (`lines 33, 1068, 1581, 1759, 1908, 2046, 2064`), supporting `15` native primitives, GLTF loading (`motionGltfManifest.ts`), HDRI/PMREM lighting (`11` presets), contact shadows, and `8` `MotionThreeAnimationBehavior` types.
- **What Is Missing / Insufficient:**
  1. Zero `THREE.OrthographicCamera` support (hard blocker for Isometric Miniature Worlds).
  2. Zero shared persistent multi-entity 3D world scene graph (`MotionThreeWorldSession`) — each layer creates its own isolated WebGL scene, making cross-entity spatial continuity and multi-building isometric villages impossible.
  3. Zero hierarchical child joint/kinematic rigs (`MotionThreeJointSpec`), zero local `THREE.Plane` cutaway clipping (`localClippingEnabled`), and zero `explodeFactor` sub-assembly offset drivers.
  4. Zero `THREE.InstancedMesh` modular terrain/foliage/consist builder or seasonal shader morph uniforms.
  5. Zero 3D→2D screen-space anchor projection API (`projectAnchorsToViewport`) for elbow callouts.
- **Proposed Extension (`Proposed`):**
  - Add camera projection switcher (`PerspectiveCamera` | `OrthographicCamera` driven by `camera.orthoHalfHeight` + viewport aspect ratio) while preserving exact existing perspective defaults.
  - Introduce a lazy-loaded `MotionThreeWorldSession` cache keyed by `worldId` so multiple entities, terrain heightfield, river spline, lighting rig, and seasonal state coexist in one deterministic `THREE.Scene` across scene cuts.
  - Add `applyKinematicJoints(root, joints, timeMs)` and `localClippingEnabled` cutaway plane support for Family B assemblies.
  - Expose `projectAnchorNodes(camera, width, height): Record<string, { x: number; y: number; visible: boolean }>` per rendered frame for `motionCanvasEngine.ts`.
- **Input / Output Contract:** `renderThreeLayerOrWorld(params: MotionThreeRenderRequest): MotionThreeRenderResult` returning `{ canvas, projectedAnchors, loadDiagnostics, triangleCount, drawCalls }`.
- **Renderer & Export Implications:** Unlocks both Blueprint 2 (Low-Poly 3D Technical Simulation) and Blueprint 3 (Isometric Miniature World) in preview and Chromium MP4 export while keeping WebGL context reuse disciplined (1 shared renderer context, explicit `.dispose()` on world teardown).
- **Backward-Compatibility Impact:** Zero impact on existing `object-3d`, `map-3d`, kidney glomerulus, or headphone demos when `projection` and `worldId` are omitted.
- **Performance Considerations:** Enforce `<= 75,000` triangles and `<= 36` draw calls per world via `THREE.InstancedMesh`; reuse one `WebGLRenderer` across all 4,500 frames in Chromium export to avoid WebGL context exhaustion; dynamically import Family B & C geometry builders (`import('./threeKits/...')`) so initial JS stays `<= 512,192 B`.
- **Automated Tests Required:** Deterministic camera projection unit tests (orthographic parallel-edge invariance, perspective default preservation); kinematic wheel-spin & pantograph contact tests (`|error| < 2 mm`); WebGL resource disposal leak test across 10 scene switches.
- **Rendered Evidence Required:** Full Chromium MP4 + contact sheets for Blueprint 2 (locomotive cutaway + energy flow + anchored callouts) and Blueprint 3 (orthographic Alderbrook valley across all 4 seasons) plus SwiftShader frame-time telemetry (`<= 22 ms/frame`).

#### 5. `src/lib/motion/motionCanvasEngine.ts`
- **Current Behavior (`Existing`):** Renders deterministic Canvas2D frames with 4-plane `parallaxDepth`, `secondaryMotion`, `15` backgrounds, `20` environments, sanitized SVG caching, Three.js compositing, and `WEBGL_FALLBACK` diagnostics.
- **What Is Missing / Insufficient:** Cannot accept projected 3D→2D screen anchors from `MotionThreeRenderer` to render collision-free elbow leader callouts; no automatic subtitle-vs-lower-third safe-zone arbitration; no shot-level hard-cut viewport switching inside a multi-shot scene without creating separate top-level transitions.
- **Proposed Extension (`Proposed`):**
  - Consume `projectedAnchors` from `MotionThreeRenderer` and run a deterministic greedy margin-placement solver (`y: 14%–76%`, strictly above `83%–92%` subtitle band) for 2D elbow leader lines and technical badges.
  - Add deterministic safe-zone guard clamping lower-thirds and callouts clear of active subtitles.
  - Support active `shotId` camera/framing overrides evaluated by `motionTimeline.ts` for crisp zero-duration intra-scene cuts.
- **Input / Output Contract:** `renderMotionFrame(ctx, evaluatedFrame, options)` returns `MotionFrameDiagnostics` including `calloutCollisions: number`, `subtitleOverlap: boolean`, and `webglFallbackTriggered: boolean`.
- **Renderer & Export Implications:** Guarantees callout legibility and zero subtitle overlap in both `9:16` (`720×1280`) and `16:9` (`1280×720`) exports at `DPR 1`, `1.5`, and `2`.
- **Backward-Compatibility Impact:** Purely additive; existing scenes without `projectedAnchors` or `shots[]` render bit-for-bit identically.
- **Performance Considerations:** Greedy callout layout runs on `<= 6` badges per frame (`< 0.1 ms`).
- **Automated Tests Required:** Callout collision-avoidance unit test (6 clustered anchors resolve with zero overlap and zero subtitle-band intrusion); DPR parity test (`DPR 1` vs `DPR 2` SSIM `>= 0.96`).
- **Rendered Evidence Required:** Annotated safe-zone overlay frames for Blueprint 1, 2, and 3 showing zero collisions across `9:16` and `16:9`.

#### 6. `src/lib/motion/motionAssets.ts`
- **Current Behavior (`Existing`):** Provides `collectMotionObjectKeys`, `getLayerObjectKey`, `isEphemeralMediaUrl`, `lookupMotionMediaFromCache`, and `sanitizeMotionProjectForCloud` for image/svg/video/audio media references.
- **What Is Missing / Insufficient:** Does not track generated TTS audio segment keys, deterministic procedural SFX cache keys, or content-hashed scene-render cache manifests.
- **Proposed Extension (`Proposed`):** Extend `collectMotionObjectKeys` to collect clip-level audio object keys (`audioTracks[].clips[].objectKey` if clips are adopted) and add a deterministic `computeSceneContentHash(scene, worldState, styleId)` helper for incremental scene-level caching and single-scene re-render isolation.
- **Input / Output Contract:** `computeSceneContentHash(...) => string` (SHA-256 / FNV-1a hex digest deterministic across browser and Node).
- **Renderer & Export Implications:** Enables editing Scene 4 of a 10-scene video without re-synthesizing unaffected TTS clips or re-rendering unchanged scenes in Chromium export.
- **Backward-Compatibility Impact:** Additive utility exports; existing cloud sanitization behavior unchanged.
- **Performance Considerations:** Hashing a serialized scene takes `< 0.2 ms`.
- **Automated Tests Required:** Determinism test (identical scene produces identical hash; modifying one keyframe or subtitle changes only that scene's hash).
- **Rendered Evidence Required:** Export log demonstrating cache hit on 7/8 unchanged scenes after editing 1 scene.

#### 7. `src/lib/motion/motionAiTypes.ts`
- **Current Behavior (`Existing`):** `MotionAiBriefSchema` (`durationSec <= 180`), `MotionAiStoryboardSchema` (`5..24` scenes), `MotionAiScenePlanSchema` (`3,000..35,000 ms`, `<= 8` beats) with `visualModality`, `continuesLocationFromPrev`, `heroObjectId`, `lightingPreset`, `compositionLayout`, `particleSignature`, `visualVariationSeed`, and `recentVisualFingerprints[14]`.
- **What Is Missing / Insufficient:** Missing `sequences[]` grouping; missing shot-level `MotionAiShotPlan` (`shotId`, `cameraAngle`, `shotScale`, `projection`, `orthoHalfHeight`, `actions[]`, `narrationSpan`, `subtitleChunks[]`, `audioCues[]`, `worldStatePatch`); missing project-level `characterBible`, `objectBible`, and `worldBible` schemas; missing `productionStyle: 'illustrated-explainer' | 'low-poly-tech-sim' | 'isometric-world' | 'hybrid-documentary'`.
- **Proposed Extension (`Proposed`):** Add optional `productionStyle`, `characterBible`, `objectBible`, `worldBible`, `sequences[]`, and per-scene `shots[]` schemas as specified in Deliverable 2.3. Keep `beats[]` fully supported so legacy storyboards continue to validate and compile.
- **Input / Output Contract:** Zod validation of structured AI Director output (`MotionAiStoryboard`) with strict timing invariants (`sum(shots.durationMs) === scene.durationMs`).
- **Renderer & Export Implications:** Gives `motionProductionCompiler.ts` concrete, deterministic shot and continuity parameters instead of requiring heuristic guessing.
- **Backward-Compatibility Impact:** 100% additive; legacy storyboards without `shots[]` or `worldBible` validate cleanly.
- **Performance Considerations:** Schema size stays compact (`< 25 KB` JSON for a 10-scene / 31-shot storyboard).
- **Automated Tests Required:** Schema validation tests for all 3 blueprint storyboards (valid sums pass; mismatched shot/scene ms sums or unknown asset IDs fail loudly).
- **Rendered Evidence Required:** Verified JSON storyboard snapshots for Blueprints 1, 2, and 3 compiling cleanly without warnings.

#### 8. `src/lib/motion/motionStyles.ts`
- **Current Behavior (`Existing`):** Defines `11` style profiles (`MOTION_STYLE_LIBRARY`).
- **What Is Missing / Insufficient:** No dedicated first-class style profiles calibrated for Low-Poly 3D Technical Simulations (industrial slate/amber/teal, telephoto orthographic cutaway typography, zero neon bloom) or Isometric Miniature Worlds (matte diorama roughness, warm seasonal sky ramps, subtle serif/editorial captions).
- **Proposed Extension (`Proposed`):** Add `2` new opt-in style profiles: `low-poly-technical-sim` and `isometric-miniature-diorama` (bringing count to `13`) with explicit color tokens, typography hierarchy, lighting defaults, and safe-margin caption styling. Do **not** mutate any of the existing `11` profiles.
- **Input / Output Contract:** Registered in `MOTION_STYLE_LIBRARY` and selectable via `project.styleId` and `MotionAiBrief.styleId`.
- **Renderer & Export Implications:** Drives consistent palette, lighting, and callout styling across Canvas2D and Three.js layers.
- **Backward-Compatibility Impact:** Purely additive; all existing `11` style IDs and visuals remain untouched.
- **Performance Considerations:** Zero runtime overhead (`< 2 KB` static config).
- **Automated Tests Required:** Style registry completeness test + WCAG contrast check (`>= 4.5:1`) for title, callout, and subtitle foreground/background token pairs in both new styles.
- **Rendered Evidence Required:** Style swatch + caption legibility contact sheet for `low-poly-technical-sim` and `isometric-miniature-diorama`.

#### 9. `src/lib/motion/motionStoryCatalog.ts`
- **Current Behavior (`Existing`):** Contains `20` curated stories (`MOTION_CURATED_STORIES`).
- **What Is Missing / Insufficient:** Currently no curated golden reference fixtures exercising full multi-shot illustrated explainers, kinematic 3D technical cutaways, or orthographic 4-season isometric worlds.
- **Proposed Extension (`Proposed`):** **Keep all `20` existing curated stories completely untouched.** Optionally add a separate exported array `MOTION_GOLDEN_PRODUCTION_FIXTURES` (or dedicated fixture module `src/lib/motion/motionGoldenFixtures.ts`) housing the `3` blueprint fixtures (Solar Cold Chain, Regenerative Locomotive, Alderbrook Four Seasons) only after their underlying asset families and renderer features are implemented and verified.
- **Input / Output Contract:** Each golden fixture supplies `{ id, prompt, productionStyle, expectedDurationMs, expectedSceneCount, expectedShotCount, expectedAssetIds, seed }`.
- **Renderer & Export Implications:** Powers automated CI regression rendering and human creative review baselines.
- **Backward-Compatibility Impact:** Zero impact on the `20` existing stories or UI story picker until explicitly opted in.
- **Performance Considerations:** Lazy-loaded or test-only module so zero bytes enter initial app bundle.
- **Automated Tests Required:** Automated check asserting the original `20` stories retain exact IDs and valid schemas.
- **Rendered Evidence Required:** Full rendered MP4 + contact sheets for all 3 golden fixtures once P0/P1 work lands.

#### 10. `src/lib/motion/motionProductionCompiler.ts`
- **Current Behavior (`Existing`):** Compiles `MotionAiStoryboard → MotionProject`, placing 2D/3D layers, camera pans, and text captions. Currently **ignores** `continuesLocationFromPrev`, `heroObjectId`, `lightingPreset`, `compositionLayout`, and `particleSignature`; emits metadata-only `soundCues` (`line 4141`) while hardcoding `audioTracks: []` (`line 4195`); does not compile multi-shot cuts, persistent `worldStates`, or kinematic joint tracks.
- **What Is Missing / Insufficient:** Largest single functional bottleneck between AI planning and rendered output.
- **Proposed Extension (`Proposed`):**
  1. Wire all `5` currently ignored scene-plan continuity/visual fields into compiled scenes (`continuesLocationFromPrev` locks environment/world state + prevents jarring location reset; `heroObjectId` locks persistent hero entity ID; `lightingPreset`, `compositionLayout`, `particleSignature` map directly to scene configs).
  2. Compile `scene.shots[]` into deterministic intra-scene camera/framing/visibility tracks (`stepped` cut boundaries at exact `shot.startMs`) instead of a single continuous pan.
  3. Compile `worldBible` + per-scene `worldStatePatch` into `project.worldStates` for Isometric and 3D Technical styles.
  4. Compile `narrationSpan` + `audioCues[]` into real `project.audioTracks` (connecting synthesized TTS segments + deterministic procedural SFX + ducked music bed), replacing the hardcoded `audioTracks: []`!
  5. Emit deterministic `MotionThreeJointSpec` tracks and anchored 3D→2D callout layers for technical simulations.
- **Input / Output Contract:** `compileMotionProduction(storyboard: MotionAiStoryboard, options?: CompileOptions): MotionProject` — strictly deterministic for a given `(storyboard, seed)`.
- **Renderer & Export Implications:** Transforms silent single-framing slideshows into genuinely choreographed, multi-shot, audio-synced editable `MotionProject` files.
- **Backward-Compatibility Impact:** Storyboards without `shots[]` / `worldBible` fall back cleanly to existing scene compilation path; existing kidney and headphone demos remain untouched.
- **Performance Considerations:** Full 10-scene / 31-shot compilation must complete in `< 80 ms` on Node and browser main thread.
- **Automated Tests Required:** Determinism test (`compile(sb, seed)` deep-equal across runs); audio-track compilation test (non-empty `audioTracks` when narration/cues present); continuity propagation test (`continuesLocationFromPrev: true` preserves environment/world entity coordinates); shot timing sum test.
- **Rendered Evidence Required:** Before/after comparison renders proving distinct shot framings, persistent world layout, and synchronized audio waveform + subtitles on all 3 golden fixtures.

#### 11. `src/lib/motion/motionVisualQa.ts`
- **Current Behavior (`Existing`):** Evaluates `24` deterministic QA codes (`VISUAL_STAGNATION`, `FOCAL_COLLISION`, `CHARACTER_IDENTITY_DRIFT`, `CHARACTER_INTERACTION_INVALID`, `UNSUPPORTED_QUANTITATIVE_GRAPHIC`, `MAP_LEGIBILITY_RISK`, `OVERLAY_PRIORITY_CONFLICT`, etc.).
- **What Is Missing / Insufficient:** No QA checks for isometric orthographic projection lock (`ISOMETRIC_PROJECTION_DRIFT`), cross-scene 3D world landmark centroid persistence (`WORLD_ENTITY_TELEPORT`), 3D kinematic wheel-slip/contact bounds (`KINEMATIC_CONTACT_VIOLATION`), 3D→2D callout overlap or subtitle-band intrusion (`SUBTITLE_SAFE_ZONE_VIOLATION`), audio-subtitle drift or loudness clipping (`AUDIO_SYNC_DRIFT`, `AUDIO_CLIPPING`), or structured scene-scoped repair instructions.
- **Proposed Extension (`Proposed`):** Add the `6` new deterministic QA issue codes (bringing total to `30`), returning `{ severity, code, sceneId, shotId?, repairHint }` so `server/motionAiDirector.ts` can run a bounded scene-only repair pass without regenerating the entire video.
- **Input / Output Contract:** `evaluateMotionVisualQa(project: MotionProject, runtimeDiagnostics?: MotionRuntimeQaSignals): MotionVisualQaReport`.
- **Renderer & Export Implications:** Acts as an automated pre-export gate before expensive 4,500-frame Chromium MP4 renders run.
- **Backward-Compatibility Impact:** Purely additive codes; existing `24` codes and thresholds unchanged.
- **Performance Considerations:** Static project QA `< 15 ms`; runtime frame-sampled QA piggybacks on contact-sheet probe frames (`<= 30` frames per video).
- **Automated Tests Required:** Dedicated positive + negative unit tests for each of the `6` new QA codes (triggering and clearing each defect deterministically).
- **Rendered Evidence Required:** QA JSON reports attached alongside every golden fixture render showing `0` blocking errors.

#### 12. `server/motionAiDirector.ts`
- **Current Behavior (`Existing`):** Orchestrates multi-stage AI brief → storyboard → compiled project generation via `MotionAiJobManager`, which currently keeps job state in an ephemeral in-memory `Map` (`line 1456`). Imports `../src/lib/motion/motionDiversityScorer` at `line 21` (currently **missing in this snapshot**!).
- **What Is Missing / Insufficient:**
  1. Missing `src/lib/motion/motionDiversityScorer.ts` breaks direct module execution in this snapshot.
  2. Ephemeral RAM job `Map` loses all progress on server restart and cannot resume a 150 s generation or re-run only one failing scene.
  3. No structured single-prompt style router (Illustrated Explainer vs Low-Poly 3D Tech Sim vs Isometric Miniature World) or asset-registry-grounded prompt injection preventing hallucinated asset IDs.
  4. No bounded scene-only repair loop (max `2` retries per failing scene driven by `motionVisualQa.ts` `repairHint`).
  5. No orchestration step for TTS narration synthesis + exact word-timing alignment back onto shot durations before final compilation.
- **Proposed Extension (`Proposed`):**
  - Restore/implement `src/lib/motion/motionDiversityScorer.ts` first (P0 blocker).
  - Persist job checkpoints (`brief → bibles → storyboard → audio_timings → compiled_project → qa_report`) via pluggable `MotionJobStore` (local filesystem JSON in dev; Firestore/GCS in production) with `max 2` bounded scene-only repair passes.
  - Inject the live `assetRegistry.ts` eligible catalog (`aiSelectable === true` and `reviewStatus !== 'pending'`) into the director prompt and strictly validate every emitted asset ID against the registry before compilation.
  - Add TTS synthesis + word-timing alignment stage so shot durations automatically snap to actual spoken narration + `250–400 ms` breathing pauses.
- **Input / Output Contract:** `POST /api/motion/ai/produce` accepts `{ prompt, targetDurationSec?, aspectRatio?, stylePreference?, seed? }` and returns `{ jobId, stage, progressPct, project?, qaReport?, audioManifest? }`.
- **Renderer & Export Implications:** Ensures every single-prompt output is a complete, audio-synced, QA-validated, editable `MotionProject`.
- **Backward-Compatibility Impact:** Preserves existing `/api/motion/ai/*` endpoints and brief schemas; new fields are optional.
- **Performance Considerations:** Parallelize independent per-scene TTS synthesis and QA checks; enforce strict per-job token/cost caps and `300 s` duration ceiling (`server/motionLimits.ts`).
- **Automated Tests Required:** Mocked-LLM end-to-end director pipeline test (prompt → valid storyboard → registry validation → repair loop capped at 2 iterations → valid `MotionProject`); job-resume test across simulated process restart; hallucinated-asset-ID rejection test.
- **Rendered Evidence Required:** End-to-end single-prompt generation logs + compiled project JSON + rendered MP4 for each of the 3 reference styles.

#### 13. `server/motionServerRenderer.ts`
- **Current Behavior (`Existing`):** Routes simple SVG-only scenes through fast server SVG rendering and detects `14` Chromium-required features (`detectFeaturesRequiringChromium`: 3D, characters, environments, cutaways, particles, etc.) to delegate to `motionChromiumRenderer.ts`.
- **What Is Missing / Insufficient:** `detectFeaturesRequiringChromium` must also route `worldStates`, `shots[]` with orthographic 3D worlds, anchored 3D→2D callouts, and multi-track audio mixes through Chromium + FFmpeg muxing; lacks a dedicated fast contact-sheet & proxy preview mode (`360×640 @ 15 fps`) so users can verify a 150 s single-prompt video in seconds before committing to a full `720×1280 @ 30 fps` MP4 export.
- **Proposed Extension (`Proposed`):** Update `detectFeaturesRequiringChromium` for new world/3D/audio features; add `renderMode: 'contact-sheet' | 'proxy-preview' | 'production-mp4'` with deterministic FFmpeg audio mixing (loudness-normalized `-16 LUFS`, true-peak `-1.0 dBTP` via `loudnorm`/`alimiter`) when `project.audioTracks.length > 0`.
- **Input / Output Contract:** `renderMotionProjectOnServer(project, options: { renderMode, aspectRatio, sceneHashCacheDir? }) => { mp4Path?, contactSheetPath?, ffprobeMetadata, renderTelemetry }`.
- **Renderer & Export Implications:** Closes the gap between silent visual frames and broadcast-ready audiovisual MP4 deliverables.
- **Backward-Compatibility Impact:** Default `renderMode: 'production-mp4'` preserves existing export API contract.
- **Performance Considerations:** `contact-sheet` renders only `2` representative frames per shot (`~60` frames vs `4,500` frames — `75×` faster validation!).
- **Automated Tests Required:** Routing test confirming all 3 blueprint styles route to Chromium; FFmpeg audio muxing test verifying `ffprobe` detects both video (`h264`, `30 fps`) and audio (`aac`, `48 kHz`) streams with duration parity (`|audioDur - videoDur| <= 100 ms`).
- **Rendered Evidence Required:** `ffprobe` JSON outputs + contact sheets + final MP4 files for all 3 golden fixtures.

#### 14. `server/motionChromiumRenderer.ts`
- **Current Behavior (`Existing`):** Serves built `dist/` and local media with HTTP Range support, drives deterministic frame capture in headless Chromium, logs WebGL/GLTF/HDRI diagnostics via `onLoadResult`, and enforces `403` on non-production `localReviewPreview` assets in production.
- **What Is Missing / Insufficient:** No scene-hash frame caching (editing 1 scene in a 150 s video re-renders all 4,500 frames); no periodic memory/WebGL heap telemetry or soft recovery hook for long-form exports (`> 3,000` frames); does not capture per-frame `MotionFrameDiagnostics` (`calloutCollisions`, `subtitleOverlap`, `webglFallbackTriggered`) into an export QA report.
- **Proposed Extension (`Proposed`):**
  - Integrate `computeSceneContentHash` scene-segment caching so unchanged scenes reuse cached PNG/intermediate segments during iterative edits.
  - Collect `MotionFrameDiagnostics` and `performance.memory` / SwiftShader frame-time percentiles (`p50`, `p95`) during render and fail export if `webglFallbackTriggered` occurs on a 3D-required scene without explicit fallback opt-in.
  - Preserve the strict `403` production review gate on `pending` external assets.
- **Input / Output Contract:** Returns `{ framesDir, telemetry: { p50FrameMs, p95FrameMs, peakRssMb, cachedSceneCount, webglFallbacks, qaViolations } }`.
- **Renderer & Export Implications:** Makes iterative editing and 120–164 s production rendering practical on CI and server nodes without OOM crashes.
- **Backward-Compatibility Impact:** Fully additive telemetry and optional cache directory; existing export route behavior unchanged.
- **Performance Considerations:** Target `p95FrameMs <= 45 ms` at `720×1280` on headless Chromium, peak RSS `< 1.8 GB` across a 4,500-frame render, zero WebGL context leaks.
- **Automated Tests Required:** Long-sequence smoke test (`300+` frames across multi-scene 3D + 2D transitions) verifying constant RSS and zero `webglFallbackTriggered`; scene-cache hit test; `403` gate test on pending GLTF/HDRI assets.
- **Rendered Evidence Required:** Browser preview vs Chromium MP4 parity SSIM report (`>= 0.90` on deterministic keyframes) across all 3 production styles.

#### 15. Key Supporting Files (`assetRegistry.ts`, `assetResolver.ts`, `motionTimeline.ts`, `server/motionLimits.ts`)
- **`src/lib/motion/assetRegistry.ts` (`Existing`: `68` assets, `7/16` 3D `aiSelectable`):** Extend `MotionAssetDomain` with `'3d-assembly' | '3d-world-kit' | 'audio-sfx'` while preserving all `68` existing entries and keeping `nih3d-kidney-glomerulus-ftu` + all pending external assets non-`aiSelectable` until human approval. Tests: registry uniqueness + `aiSelectable` governance invariant test.
- **`src/lib/motion/assetResolver.ts` (`Existing`: resolves registry IDs to runtime loaders/fallbacks):** Extend resolver to support lazy dynamic imports for Family B & C Three.js kits and audio bank assets, with explicit telemetry whenever a 2D fallback is substituted. Tests: fallback contract test + zero-broken-ID resolution test.
- **`src/lib/motion/motionTimeline.ts` (`Existing`: deterministic `evaluateMotionProjectAtTime`, `evaluateCameraAtTime`, `computeAudioTrackGainWithDucking`):** Extend `EvaluatedCamera` with `projection` and `orthoHalfHeight`; add `activeShotId` evaluation; upgrade `computeAudioTrackGainWithDucking` from instant step (`0.35`) to smooth cosine attack/release ramps (`180 ms` / `420 ms`) to eliminate audible pumping artifacts. Tests: deterministic timestamp evaluation + smooth ducking ramp envelope test.
- **`server/motionLimits.ts` (`Existing`: `300,000 ms` / `9,000` frames / `7.46B` pixels):** Document and verify that `150 s` at `720×1280 @ 30 fps` consumes `4.15B` pixels (`55.6%` of budget — passes today!), whereas `1080×1920 @ 30 fps` for `150 s` consumes `9.33B` pixels (`125%`) and steps down via `computeSafeExportDimensionsClient`. Keep caps unchanged unless server RAM/timeout SLAs are upgraded.

---

### 5.3 Prioritized Implementation Backlog (P0 / P1 / P2 — Aligned with Master Roadmap)

> **Prioritization Rule:** Foundations that unlock **all 3 production styles simultaneously** come first (P0), followed by shared 3D/world/explainer kit primitives (P1), followed by long-form caching, scale polish, and expanded golden fixtures (P2).

| Priority | Backlog Item | Target Files | Styles Unlocked | Master Roadmap Alignment |
| :--- | :--- | :--- | :--- | :--- |
| **P0-1 (Blocker)** | Restore missing `motionDiversityScorer.ts` & verify clean AI Director test execution | `src/lib/motion/motionDiversityScorer.ts`, `server/motionAiDirector.ts` | All 3 | Stabilization / CI Hygiene |
| **P0-2** | Additive schema extensions (`shots[]`, `projection`/`orthoHalfHeight`, `worldStates`, `joints`, `worldAnchor`, audio clips/ducking ramps) | `motionTypes.ts`, `motionAiTypes.ts`, `motionTimeline.ts` | All 3 | Phase P1–P2 (Schema & Storyboard) |
| **P0-3** | Wire ignored continuity fields (`continuesLocationFromPrev`, `heroObjectId`, `lightingPreset`, `compositionLayout`, `particleSignature`) + shot-level framing into compiler | `motionProductionCompiler.ts` | All 3 | Phase P2–P3 (Compiler & Continuity) |
| **P0-4** | End-to-end Audio Pipeline: TTS narration + word timings + deterministic procedural SFX + smooth ducked music bed + FFmpeg audio muxing (eliminate hardcoded `audioTracks: []`) | `motionProductionCompiler.ts`, `motionTimeline.ts`, `server/motionAiDirector.ts`, `server/motionServerRenderer.ts` | All 3 | Phase P4 (Audio & Sync) |
| **P0-5** | Registry-grounded AI Director with durable job checkpoints (`MotionJobStore`) & bounded (`<= 2`) scene-only QA repair loop | `server/motionAiDirector.ts`, `motionVisualQa.ts`, `assetRegistry.ts` | All 3 | Phase P3–P5 (Director & QA) |
| **P1-1** | `MotionThreeRenderer` upgrade: `THREE.OrthographicCamera`, persistent shared `MotionThreeWorldSession`, hierarchical `MotionThreeJointSpec`, local cutaway clipping planes, & `projectAnchorNodes` (3D→2D callouts) | `motionThreeRenderer.ts`, `motionCanvasEngine.ts`, `motionThreeBehaviors.ts` | Styles 2 & 3 | Phase P5–P6 (3D & Isometric Core) |
| **P1-2** | Family A Illustrated Explainer kit (6 cold-chain/energy props, 2 environments, extensible character prop sockets, `wardrobeOverlay`, SDD cutaway) | `motionCutoutLibrary.ts`, `motionNativePrimitives.ts`, `assetRegistry.ts` | Style 1 | Phase P5 (2D/2.5D Asset Expansion) |
| **P1-3** | Family B Low-Poly 3D Technical kit (E-400 locomotive cutaway, wheelset/motor/inverter/transformer/pantograph, viaduct, substation, energy conduits) + `low-poly-technical-sim` style | `motionThreeStarterCollection.ts`, `motionStyles.ts`, `assetRegistry.ts` | Style 2 | Phase P6 (3D Technical Assets) |
| **P1-4** | Family C Isometric Miniature World kit (heightfield + spline river + 4-season shaders + modular village/mill/bridge/market/wharf/trees/barge/villagers) + `isometric-miniature-diorama` style | `motionThreeStarterCollection.ts` (lazy chunk), `motionStyles.ts`, `assetRegistry.ts` | Style 3 | Phase P6 (Isometric World Kits) |
| **P1-5** | Extended Visual QA (`6` new codes: orthographic lock, world centroid persistence, kinematic contact, callout/subtitle safe-zone, audio sync/clipping) + close remaining `6` 3D→2D fallback gaps | `motionVisualQa.ts`, `motionNativePrimitives.ts`, `assetRegistry.ts` | All 3 | Phase P7 (Automated QA Gate) |
| **P2-1** | Contact-sheet & proxy preview render mode (`360×640 @ 15 fps`) + scene-hash incremental Chromium render caching & RSS/frame-time telemetry | `motionAssets.ts`, `server/motionServerRenderer.ts`, `server/motionChromiumRenderer.ts` | All 3 | Phase P7–P8 (Production Export Scale) |
| **P2-2** | Golden single-prompt production fixtures (`3` styles) + automated CI SSIM/DPR/ffprobe regression suite + human review sign-off workflow | `motionStoryCatalog.ts` (separate fixtures export), CI scripts | All 3 | Phase P8 (Production Acceptance) |
| **P2-3** | Independent human review of the `8` existing `pending` external assets (NIH glomerulus + 2 Poly Haven 3D + 5 Poly Haven HDRIs) | `motionAssetReviewCenter.ts`, `attribution-ledger.json` | Documentary / Realism | Governance (Human-Only) |

---

### 5.4 Dependencies & Implementation Order (Execution DAG)

```text
[P0-1 Restore motionDiversityScorer.ts]
          │
          ▼
[P0-2 Additive Schemas & Timeline (motionTypes, motionAiTypes, motionTimeline)]
          │
     ┌────┴────────────────────────────┬──────────────────────────────┐
     ▼                                 ▼                              ▼
[P0-3 Compiler Continuity & Shots] [P0-4 Audio/TTS/SFX + FFmpeg] [P1-1 ThreeRenderer Ortho/World/Joints/Callouts]
     │                                 │                              │
     └──────────────┬──────────────────┘                              │
                    ▼                                                 ├──► [P1-3 Family B: Tech 3D Kit]
     [P0-5 Durable Director + Scene Repair Loop]                      ├──► [P1-4 Family C: Isometric World Kit]
                    │                                                 │
                    ├──► [P1-2 Family A: Illustrated Explainer Kit] ──┤
                    │                                                 │
                    └─────────────────────────┬───────────────────────┘
                                              ▼
                               [P1-5 Extended Visual QA (30 codes)]
                                              │
                                              ▼
                   [P2-1 Contact-Sheet / Proxy + Scene-Hash Render Cache]
                                              │
                                              ▼
                    [P2-2 Golden 3-Style Fixtures & Full Verification Suite]
                                              │
                                              ▼
                       [P2-3 Independent Human Creative & Asset Sign-Off]
```

---

### 5.5 Unresolved Questions, Unverified Capabilities & Technical Risks

#### A. Unresolved Questions Requiring Engineering / Product Decision
1. **TTS Provider & Offline Fallback:** Which server-side TTS engine (e.g., Gemini TTS / Google Cloud TTS / local deterministic fallback) will synthesize narration segments and return word-level timestamps in CI vs production? What voice-licensing terms apply to exported user MP4s?
2. **Durable Job Store Backend:** Should `MotionJobStore` in `server/motionAiDirector.ts` use local disk JSON for single-node dev and Firestore/GCS for multi-instance deployment, or SQLite?
3. **Audio Track Schema Strategy:** Should we adopt a **bus-and-clip model** (`4–8` audio bus tracks each containing `clips[]`, preserving compact track UI) or raise the flat `audioTracks` cap from `16` to `48`? (Bus-and-clip is strongly recommended for 120–164 s videos.)
4. **External Pending Assets Review Timeline:** When will independent human visual review evaluate the `8` `pending` assets (`nih3d-kidney-glomerulus-ftu`, `polyhaven-camera-01`, `polyhaven-industrial-microscope`, `5` HDRIs)? Until then, all single-prompt productions must rely strictly on repo-native procedural/parametric assets.
5. **Dual Aspect Ratio Policy:** Should single-prompt generation default to `9:16` (`720×1280`) with automatic responsive re-framing to `16:9` (`1280×720`), or require an explicit aspect ratio selection in the brief?

#### B. Capabilities That Cannot Yet Be Verified (`Unverified`)
- **`server/motionAiDirector.ts` runtime execution:** Blocked in this snapshot because `../src/lib/motion/motionDiversityScorer` (imported at `server/motionAiDirector.ts:21`) does not exist on disk.
- **120–164 s (3,600–4,920 frame) Chromium MP4 export wall-clock time & peak RSS:** Not yet benchmarked on CI SwiftShader hardware; pixel budget math (`4.15B / 7.46B` at `720×1280 @ 30 fps`) is verified, but actual memory stability over 4,500 Three.js frames remains **Unverified** until P1-1 and P2-1 are built and profiled.
- **Uploaded visual reference videos:** The three user-referenced video styles (illustrated explainer, low-poly 3D technical simulation, isometric miniature world) are specified from domain craft principles and Motion Studio's live codebase; no external `.mp4` reference binaries were present inside this repository workspace for frame-level inspection.
- **TTS word-timestamp synchronization accuracy (`<= 40 ms`):** Cannot be measured until the P0-4 TTS/FFmpeg audio pipeline replaces `audioTracks: []`.

#### C. Technical Risks & Mitigations

| Risk | Concrete Impact | Mitigation |
| :--- | :--- | :--- |
| **Initial Bundle Budget Breach (`scripts/check-bundle-budget.mjs`)** | CI fails if initial JS exceeds `512,192 B` (`500 KB + 192 B`) or initial CSS exceeds `92,160 B` (`90 KB`). | Load Family A/B/C asset kits, isometric terrain/shader modules, and procedural audio synths strictly behind dynamic `import()` chunks inside the Motion Studio renderer. |
| **WebGL Context Loss on 4,500-Frame Exports** | Creating a new `WebGLRenderer` per scene or failing to `.dispose()` geometries/materials triggers Chromium OOM or silent fallback to blank frames. | Enforce a single shared `WebGLRenderer`, reuse `MotionThreeWorldSession` across scenes, explicitly `.dispose()` on world teardown, and fail CI if `webglFallbackTriggered === true` on 3D scenes. |
| **16-Track Audio Ceiling (`motionTypes.ts`)** | A 150 s video with 10 narration clips + 1 music bed + 4 ambience loops + 12 SFX cues (`27` clips) overflows the current `16`-track max. | Adopt bus-based `clips[]` segments (4 buses: `voiceover`, `music`, `ambience`, `sfx`) or raise cap to `48` in P0-2. |
| **Isometric & Technical Shader Slowdown on SwiftShader** | Heavy shadows or high-poly non-instanced trees/hopper cars push CPU-WebGL frame times past `100 ms/frame` (`> 7.5 min` per 150 s export). | Enforce strict triangle (`<= 75k`), draw-call (`<= 36`), instancing (`InstancedMesh`), and `<= 1024×1024` shadow-map budgets; add `contact-sheet` + scene-hash caching. |
| **AI Asset Hallucination & Style Drift** | LLM invents non-existent asset IDs or shifts characters/buildings between scenes. | Inject live `assetRegistry.ts` eligible IDs into the prompt, reject unknown IDs deterministically at schema validation, and enforce `characterBible`/`worldBible` continuity via `motionVisualQa.ts`. |
| **Backward-Compatibility Regression** | Modifying `MotionProjectSchema` or `motionProductionCompiler.ts` could break existing saved projects, `20` curated stories, or kidney/headphone realism demos. | Strictly additive Zod fields with defaults; mandatory CI regression suite covering all `20` curated stories + kidney & headphone demos on every change. |

---

## Deliverable 6 — Visual Acceptance Criteria by Production Style

> **Verification Separation Principle:** Automated QA checks prove technical correctness, determinism, continuity invariants, and export health—they **never** substitute for human creative acceptance. Every production style below enforces two distinct, non-interchangeable gates: **Gate A (Automated Engineering Verification)** and **Gate B (Human Creative Sign-Off)**.

---

### 6.1 Universal Baseline Gate (Applies to All Three Production Styles)

| Check ID | Metric / Invariant | Automated Threshold (Gate A) | Verification Tooling |
| :--- | :--- | :--- | :--- |
| **U-01** | **Deterministic Reproducibility** | Same `(prompt, seed)` produces identical `MotionProject` JSON hash and bit-identical keyframe timeline evaluation | Unit test (`motionProductionCompiler` + `motionTimeline`) |
| **U-02** | **Preview-to-Export Visual Parity** | Browser Canvas/WebGL preview vs headless Chromium MP4 sampled keyframes achieve `SSIM >= 0.90` across every scene | Playwright + Chromium export parity harness |
| **U-03** | **DPR Crispness Parity** | Rendering at `DPR 1.0`, `1.5`, and `2.0` shows zero clipped text, zero offset callouts, and `SSIM >= 0.95` (downsampled to base resolution) | Canvas2D + Three.js DPR harness |
| **U-04** | **Zero Visual Stagnation** | No shot exceeds `2.5 s` without meaningful motion delta (mean absolute frame difference `>= 0.8%` on active motion beats) | `motionVisualQa.ts` (`VISUAL_STAGNATION`) + frame diff |
| **U-05** | **Subtitle & Safe-Zone Hygiene** | Subtitles stay strictly inside `y: 83%–92%`, max `2` lines / `<= 42` chars/line, WCAG contrast `>= 4.5:1`, `0` overlaps with lower-thirds or callouts | `motionVisualQa.ts` (`SUBTITLE_SAFE_ZONE_VIOLATION`, `OVERLAY_PRIORITY_CONFLICT`) |
| **U-06** | **Audio-Visual Sync & Broadcast Loudness** | `ffprobe` confirms valid `h264` (`30 fps`) + `aac` (`48 kHz`), `|audioDur - videoDur| <= 100 ms`, word-to-subtitle drift `<= 40 ms`, integrated loudness `-16 ± 1.5 LUFS`, true peak `<= -1.0 dBTP` | `ffprobe` + FFmpeg `ebur128` loudness audit |
| **U-07** | **Governance & Bundle Compliance** | `0` unapproved/pending external assets (`reviewStatus === 'pending'`) used in production exports; initial app bundle stays `<= 512,192 B` JS and `<= 92,160 B` CSS | `assetRegistry` gate + `scripts/check-bundle-budget.mjs` |
| **U-08** | **Single-Scene Edit Isolation** | Editing `1` scene in a `>= 8`-scene project leaves all other scene hashes unchanged and re-renders only the edited scene when cache is enabled | `computeSceneContentHash` + cache hit telemetry |

---

### 6.2 Style 1 — Illustrated Storytelling & Animated Explainer Acceptance Criteria

#### Gate A — Automated Engineering Checks
- **Character Identity Continuity:** Zero `CHARACTER_IDENTITY_DRIFT` violations across all scenes (Nurse Amina's skin tone, hair silhouette, coat/badge tokens, and baseline head-to-body ratio remain locked even when `wardrobeOverlay: 'rain-cloak'` is active).
- **Character-Prop Socket Accuracy:** Zero `CHARACTER_INTERACTION_INVALID` violations across all `6` shot recipes; prop grip anchors remain within `<= 3 px` of active hand/table sockets at `720×1280`.
- **Shot Variety & Framing Cadence:** Every scene of `>= 10 s` contains `>= 2` distinct shot framings (never `3` consecutive identical medium-wide static pans); parallax depth separation verified across `4` planes (`0.2 / 0.55 / 1.0 / 1.15`).
- **Diagram & Quantitative Truthfulness:** Zero `UNSUPPORTED_QUANTITATIVE_GRAPHIC` alerts; cutaway temperature band (`+2°C to +8°C`), VVM stage transition (`1 → 4`), and representative holdover figures match storyboard metadata verbatim.
- **Audio & Breathing Cadence:** Spoken narration averages `135–155 WPM` with `>= 250 ms` pause at scene cuts; ambient rain/generator beds duck `-10 to -12 dB` smoothly (`180 ms` attack / `420 ms` release) underneath voiceover.

#### Gate B — Human Creative Sign-Off Checklist (Required Before Release)
- [ ] **Emotional & Narrative Arc:** Opening stakes (power failure threatening rural vaccines), technical turning point (solar ice-bank mechanism), and closing relief read clearly even on muted playback with subtitles alone.
- [ ] **Editorial Craft (Anti-AI-Slop):** Palette feels warm, tactile, and cohesive (`editorial-gouache` paper grain & crisp ink contours); zero glossy neon gradients, zero muddy contrast, zero mismatched clip-art styles.
- [ ] **Acting & Staging Readability:** Nurse Amina's poses, gaze direction, and prop interactions feel intentional and grounded—never stiff sliding stickers or floating objects.
- [ ] **Cutaway Clarity:** Non-technical viewers immediately grasp why storing energy as *ice* beats storing energy in *lead-acid batteries* within the cutaway sequence without pausing.

---

### 6.3 Style 2 — Low-Poly 3D Technical Simulation Acceptance Criteria

#### Gate A — Automated Engineering Checks
- **Deterministic Kinematic Precision:** Zero `KINEMATIC_CONTACT_VIOLATION` errors:
  - Locomotive and hopper wheelsets satisfy `|Δθ - Δs / r| < 0.005 rad` (zero wheel slip) and `|railContactErrorY| < 2 mm`.
  - Pantograph collector head stays locked to overhead catenary wire height (`|contactGapY| < 5 mm`) along the entire viaduct grade.
- **Cutaway & Explode Cleanliness:** Local `THREE.Plane` cutaway renders with zero Z-fighting and zero inside-out backface holes; exploded IGBT inverter banks return cleanly to `0.000` offset when collapsed.
- **3D→2D Anchored Callout Integrity:** All technical elbow callouts project accurately from named 3D anchor nodes (`screenDelta <= 2 px`), maintain `0` badge-to-badge collisions, and never enter the `y: 83%–92%` subtitle band.
- **Scientific & Quantitative Guardrails:** Representative physical values (`3–6 MW`, `25 kV AC`, `~10–15 km/h` brake-blending cutoff) carry explicit `"Representative / Illustrative"` metadata/captions where operating regimes vary; zero generic primitive faking of specialized assemblies.
- **3D Performance & Fallback Integrity:** Hero scene stays `<= 65,000` triangles, `<= 32` draw calls, `< 45 MB` GPU memory, `p95 <= 18 ms/frame` on SwiftShader, and `webglFallbackTriggered === false`.

#### Gate B — Human Creative Sign-Off Checklist (Required Before Release)
- [ ] **Engineering Legibility:** A viewer can visually trace the complete reversible energy chain (`wheelset → traction motor/generator → IGBT inverter → main transformer → pantograph → catenary → substation/second train`) without confusion.
- [ ] **Visual Direction of Energy Flow:** Drive mode (warm amber `#F59E0B`) vs regenerative braking mode (clean teal `#14B8A6`) is unmistakable at a glance; waveform schematic visibly synchronizes with 3D flow reversals.
- [ ] **Industrial Material Discipline:** Faceted low-poly surfaces read as matte industrial steel, copper windings, and brushed aluminum with crisp rim/key lighting—never toy-like glossy plastic.
- [ ] **Camera Authority:** Telephoto orthogonal cutaways (`26°–30°` FOV) feel like an intentional technical documentary rather than erratic 3D turntable spinning.

---

### 6.4 Style 3 — Isometric Miniature World Acceptance Criteria

#### Gate A — Automated Engineering Checks
- **Orthographic Projection Lock:** Zero `ISOMETRIC_PROJECTION_DRIFT` errors across all `8` scenes (`projection === 'orthographic'`, locked `~35.264°` elevation and `45°` azimuth ± permitted micro-drift `<= 2°`, parallel architectural edges remain parallel across viewport).
- **Persistent Spatial World Continuity:** Zero `WORLD_ENTITY_TELEPORT` errors: all `5` hero landmarks (`bld-watermill`, `bld-stone-bridge`, `bld-market-hall`, `zone-timber-wharf`, `zone-terraced-fields`) preserve exact `(x, y, z, rotY)` coordinates across every scene (`centroidDrift === 0.000 u`).
- **4-Tier Collision-Free Placement:** Automated spatial validator confirms `0` building-in-river intersections, `0` tree-through-roof or tree-on-road intersections, and `0` floating structures (`foundationPenetration >= 0.15 u` into terrain skirt).
- **Navigation & Seasonal State Continuity:** Barge (`veh-barge-alder1`), oxcart (`veh-oxcart-01`), and named villagers (`vil-mira`, `vil-tomas`, `vil-harlan`) remain strictly on their river/road splines; seasonal `MotionWorldEnvironmentState` parameters (`seasonBlend`, `snowCover`, `iceFreezePct`, `windowWarmGlow`) transition monotonically without frame pops.
- **World Performance & Memory Budget:** Full valley (`48 × 48 u`) stays `<= 75,000` triangles, `<= 36` draw calls via `THREE.InstancedMesh`, `< 55 MB` GPU memory, `p95 <= 22 ms/frame` on SwiftShader, and `webglFallbackTriggered === false`.

#### Gate B — Human Creative Sign-Off Checklist (Required Before Release)
- [ ] **Tactile Miniature Illusion:** Lighting, matte wood/plaster roughness (`0.78–0.92`), beveled diorama plinth, soft cloud gobos, and subtle chimney smoke create a genuinely cozy, handcrafted miniature world—not a flat CAD grid.
- [ ] **Living World Cohesion:** River flow speed, waterwheel RPM, terraced crop colors, market activity, villager coats, and warm interior windows tell the story of the four seasons in harmony.
- [ ] **Spatial Memory Reward:** By Scene 8 (winter closing pull-out), viewers immediately recognize the exact bridge, watermill, wharf, and terraced hillside they met in Scene 1, creating genuine world attachment.
- [ ] **Readable Framing at Vertical & Horizontal Scales:** Key landmarks and miniature activity remain legible without visual clutter in both `9:16` (`720×1280`) and `16:9` (`1280×720`) framing.

---

### 6.5 Single-Prompt End-to-End Golden Fixture Verification Protocol (`Proposed`)

Before declaring Motion Studio's single-prompt production capability **production-ready**, engineering and creative leads must execute this exact 6-step release gate across **all 3 golden prompts** (Illustrated Explainer, Low-Poly 3D Technical Simulation, Isometric Miniature World):

1. **One-Prompt Generation:** Submit a single natural-language prompt per style (`seed` fixed) to `POST /api/motion/ai/produce` with zero manual project patching; record full stage timings and verify `0` hallucinated asset IDs and `<= 2` automated scene-repair passes.
2. **Automated QA & Contact Sheet:** Run `evaluateMotionVisualQa` (`0` blocking errors across all `30` QA codes) and generate a fast `contact-sheet` (`2` frames/shot) proving shot variety, continuity, and safe-zone compliance.
3. **Full Audiovisual Production Export:** Render full `720×1280 @ 30 fps` MP4 (and `1280×720 @ 30 fps` variant) via `server/motionChromiumRenderer.ts` + FFmpeg audio muxing; archive `ffprobe` JSON, `ebur128` loudness report, `p50/p95` frame times, peak RSS, and browser-vs-export `SSIM >= 0.90` report.
4. **Editable Project & Single-Scene Isolation Proof:** Open the generated `MotionProject` in Motion Studio's editor UI, modify `1` caption and `1` camera zoom keyframe in a single mid-video scene, re-export with scene-hash cache enabled, and confirm only that single scene re-renders while all other scenes remain bit-identical.
5. **Regression Safety:** Verify all `20` existing curated stories, both realism demos (kidney glomerulus & headphones), `scripts/check-bundle-budget.mjs`, and `reviewStatus: "pending"` governance on all `8` external assets pass with zero regressions.
6. **Independent Human Creative Sign-Off:** Complete Gate B checklists (Sections 6.2–6.4) by watching all 3 rendered MP4s end-to-end with sound on and sound off, recording explicit reviewer approval before marking any milestone release-ready.

---
*End of Creative Production Engineering Blueprints (`docs/MOTION_STUDIO_CREATIVE_PRODUCTION_BLUEPRINTS.md`).*
