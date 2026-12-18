# Motion Studio — Five Golden Story Multi-Modality Asset Maps

**Programme:** Motion Studio Realism Asset Sourcing Programme  
**Date:** 17 December 2026  
**Core Production Principle:** Professional realism is achieved by assigning each narrative beat to the **single strongest visual modality** — never forcing 2D vectors to imitate photoreal photography, never forcing static 3D meshes to imitate living wildlife, and never forcing stock footage to explain microscopic physiology or geopolitical routes.

---

## Scenario A — Medical Documentary: Kidney Anatomy, Nephron & Glomerular Filtration

**Creative Goal:** Broadcast-grade medical documentary (e.g., BBC Horizon / Kurzgesagt-meets-medical-documentary realism) taking the viewer seamlessly from a human clinical context into macro kidney morphology, cross-sectional nephron architecture, and microscopic glomerular blood filtration.

### Modality Mix & Justification
| Visual Modality | Selected Verified Assets | Exact Scene Role | Why This Modality Is Optimal |
| :--- | :--- | :--- | :--- |
| **1. Real Photography / Video** | **Pexels / Unsplash** clinical hospital/lab plates (non-identifiable hands/silhouettes only); **Wellcome Collection** verified PDM/CC0/CC-BY scanning-electron microscopy (SEM) kidney tissue stills | Opening establishing context (patient/clinician diagnostic reality) + brief real-microscopy authenticity cutaways | Grounds the documentary in real human medicine immediately; real clinical lighting and real SEM tissue micrographs establish scientific credibility. |
| **2. Imported 3D Models (`.glb`)** | **NIH 3D / HuBMAP HRA** `3DPX-020967` / `3DPX-021002` (Male/Female Kidney Reference Organ, `CC-BY-4.0`); **NIH 3D** `3DPX-023604` (Kidney Glomerulus FTU 3D with podocytes & arterioles, `CC-BY`); **Poly Haven** `industrial_microscope` (`CC0-1.0`); *(Optional: `3DPX-023373` macro/micro kidney ONLY after exact CC badge is verified)* | Hero 3D macro kidney orbit → laboratory microscope transition → hero 3D Glomerulus FTU spatial rotation | True Visible Human anatomical geometry and podocyte capillary tufts cannot be approximated credibly with spheres/cylinders; 3D rotation communicates 3D vascular depth. |
| **3. Lighting / Native 3D Geometry** | **Poly Haven HDRIs** `hospital_room` & `studio_small_08` (`CC0-1.0`) + Motion Studio `scientific-clinical` lighting preset + native procedural glowing particle stream (native 3D spheres along spline) | Realistic moist-tissue specular sheen (`roughness: 0.34`, `metalness: 0.04`) + animated red blood cell / filtrate flow markers around the static NIH `.glb` | NIH `.glb` models are static scientific meshes; pairing them with `studio_small_08` IBL and lightweight native 3D flow particles creates dynamic physiological motion without skeletal rigging. |
| **4. Procedural 2D Graphics** | Motion Studio 2D callout pins, leader lines, clean typography, and `docs/gemini-motion-studio/svg-concepts/health-kidney-nephron.svg` (once integrated into `motionCutoutLibrary.ts`) | Annotated cross-sectional nephron schematic (Bowman's capsule → Loop of Henle → collecting duct) & crisp filtration pressure callouts | Explaining multi-stage osmotic reabsorption requires ultra-clean, high-contrast schematic labels that remain readable on `9:16` mobile screens where dense 3D meshes would clutter. |
| **5. Data Visualization** | Grounded telemetry cards (e.g., `~180 L/day` filtrate vs `~1.5 L/day` urine, `~1 million` nephrons per kidney — strictly `dataProvenance`-verified facts from narration) | Concise comparative scale bar synced to narration | Quantitative physiological scale hits hardest with crisp animated typography rather than decorative ungrounded gauges. |

### Shot-by-Shot Flow (5-Beat Documentary Arc)
1. **Beat 1 (Hook — Real Footage + Data Overlay):** 4K Pexels muted clinical lab establishing plate + grounded scale stat (`180 Liters Filtered Daily`).
2. **Beat 2 (Macro Anatomy — Imported 3D `.glb` + `hospital_room` HDRI):** Slow hero turntable of NIH/HRA `3DPX-020967` Kidney `.glb` with clean 2D leader callouts pointing to Renal Artery, Renal Vein, and Ureter.
3. **Beat 3 (Scale Bridge — Imported 3D Lab Prop → 2D Cutaway):** Push-in past Poly Haven `industrial_microscope` (`CC0`) transitioning cleanly into the annotated 2D Nephron cutaway (`health-kidney-nephron`) illustrating cortex vs. medulla zones.
4. **Beat 4 (Microscopic Climax — Imported 3D Glomerulus FTU + Native Particles):** Hero close-up orbit on NIH `3DPX-023604` Glomerulus FTU `.glb` under `studio_small_08` HDRI with native 3D translucent filtrate particles passing through podocyte slits.
5. **Beat 5 (Synthesis — Clean 2D Recap Card):** High-contrast clinical takeaway summary + mandatory `CC-BY` end-card attribution to HuBMAP / Human Reference Atlas / NIH 3D.

---

## Scenario B — Premium Product Advertisement: Headphones, Electronics & Macro Studio Craft

**Creative Goal:** Apple/Sony-grade commercial product launch reel combining razor-sharp metallic/leather macro detail, dramatic studio softbox specular sweeps, and clean feature callouts — with zero trademark infringement or unverified model-release liability.

### Modality Mix & Justification
| Visual Modality | Selected Verified Assets | Exact Scene Role | Why This Modality Is Optimal |
| :--- | :--- | :--- | :--- |
| **1. Real Photography / Video** | **Pexels / Unsplash** abstract moody studio textures, dark acoustic waves, silhouette/non-identifiable hands adjusting studio gear (strictly **no recognizable faces or third-party brand logos**) | Atmospheric intro/outro transitions & lifestyle texture cutaways | Real bokeh, atmospheric light leaks, and fabric micro-motion add luxury polish without incurring stock model-release exposure. |
| **2. Imported 3D Models (`.glb`)** | **Poly Haven** `camera_01` (`CC0-1.0`); **Khronos** `ChronographWatch` (`CC-BY-4.0`, attribution in credits) & `BoomBox` (`CC-BY-4.0`); **Poly Haven** `industrial_coffee_table` (`CC0-1.0`) for lifestyle staging | Hero luxury precision macro showcases (dials, crystal reflections, anodized chassis) and companion electronics | Real beveled industrial-design geometry and multi-material PBR (brushed steel, knurled dials, sapphire crystal) hold up under tight macro close-ups. |
| **3. Native 3D Geometry + PBR/HDRI Upgrade** | Existing Motion Studio native `product-headphones-over-ear` (`motionThreeRenderer.ts:1793`) & `product-phone` (`line 1683`) upgraded with **Poly Haven HDRIs** `studio_small_09` & `studio_small_08` (`CC0-1.0`) + **Poly Haven PBR textures** `brown_leather` / `leather_red_02` (earcup cushions), `fabric_pattern_05` (acoustic mesh), `marble_01` (pedestal) | Hero over-ear headphones 360° reveal, exploded-view acoustic chamber demo (`explode` behavior), and companion smartphone pairing shot | Third-party headphone scans on Sketchfab carry heavy brand trade-dress risk (Sony/Apple/Bose silhouettes); upgrading our own original `product-headphones-over-ear` with real CC0 HDRI softbox reflections + real CC0 leather/fabric PBR maps gives 100% trademark-safe commercial photorealism. |
| **4. Procedural 2D Graphics** | Minimal kinetic typography, acoustic frequency waveform strips, precision dimension rules (`40mm Driver`, `42h Battery`), subtle callout brackets | Crisp commercial spec callouts anchored to `9:16` / `16:9` safe zones | Sharp vector typography and animated EQ waveforms read cleanly over dark glossy 3D renders without muddying product reflections. |
| **5. Maps / Data Visualization** | Real-time Active Noise Cancellation (ANC) frequency attenuation curve (2D animated spline chart) | Visual proof of acoustic isolation (`-38 dB` low-frequency attenuation) | Technical audio buyers respond to clean visual proof of frequency response alongside tactile hardware glamour. |

### Shot-by-Shot Flow (5-Beat Commercial Arc)
1. **Beat 1 (Teaser Silhouette — Native 3D + `studio_small_09` HDRI):** Dramatic rim-lit close-up sweep across `product-headphones-over-ear` metallic yoke and `brown_leather` earcup grain on dark `marble_01` plinth.
2. **Beat 2 (Craft Macro — Imported 3D `.glb` Companion / Detail):** Tight turntable orbit showcasing brushed metallic precision (`camera_01` or `ChronographWatch` depending on product line).
3. **Beat 3 (Feature Engineering — Exploded 3D + 2D Spec Callout):** Deterministic `explode` animation behavior separating earcup shell, cushion, and accent ring with animated 2D callouts and ANC attenuation graph.
4. **Beat 4 (Ecosystem Shot — Native `product-phone` + `studio_small_08`):** Paired smartphone telemetry screen + orbital audio ring in soft wraparound cyclorama lighting.
5. **Beat 5 (Hero Packshot — Clean Lockup):** Three-quarter studio product lockup with `UnrealBloomPass` subtle highlight kiss and bold CTA typography.

---

## Scenario C — Historical Documentary: Archival Artefacts, Period Environments & Reconstruction

**Creative Goal:** Museum-authority historical documentary (Ken Burns / Smithsonian Channel standard) honoring archival authenticity, period mood, and clear geographic context — avoiding cartoonish modern 2D vectors and hallucinated statistics.

### Modality Mix & Justification
| Visual Modality | Selected Verified Assets | Exact Scene Role | Why This Modality Is Optimal |
| :--- | :--- | :--- | :--- |
| **1. Real Archival Photography / Film** | **Smithsonian Open Access 2D** (`CC0`), **Library of Congress** (verified `"No Known Restrictions"` / PD archival stills), **NARA** (verified federal PD newsreels), **Prelinger Archives** (verified PD 20th-century ephemeral footage), **Wellcome Collection** (PD/CC0 historical plates) | Primary emotional & evidentiary backbone: authentic period streets, historical figures, archival documents, and real newsreel film | Historical documentaries live or die on real primary-source evidence; period emulsion grain and genuine photography cannot be replaced by CG. |
| **2. Imported 3D Models (`.glb`)** | **Smithsonian 3D** `Apollo 11 Command Module` (`CC0-1.0`) & `1903 Wright Flyer` (`CC0-1.0`); **Poly Haven** `vintage_video_camera` (`CC0-1.0`) & `wooden_crate_01` (`CC0-1.0`); **Khronos** `AntiqueCamera` (`CC-BY-4.0`) & `FlightHelmet` (`CC0-1.0`) | Museum-turntable artifact inspection beats (rotating historic objects in dark documentary spotlighting) | Genuine Smithsonian laser scans and weathered historical props let viewers inspect three-dimensional artifacts from angles archival 2D photos never captured. |
| **3. Lighting / Native 3D Geometry** | **Poly Haven HDRI** `abandoned_factory_canteen_01` (`CC0-1.0`) + `dramatic-noir` / `editorial-warm` lighting + `wood_table` / `concrete_wall_008` PBR plinths | Somber, grounded directional museum/documentary lighting for 3D artifacts | Muted window-fill HDRI reflections match archival documentary color palettes instead of bright synthetic studio chrome. |
| **4. Procedural 2D Graphics** | Archival timeline scrubber bar, lower-third historical date stamps, clean paper-grain vignette, and restrained `history-vintage-radio` / editorial divider accents | Chronological orientation, quote highlight boxes, and documentary chapter titles | Clean editorial typography anchors dates and historical quotes without competing against archival imagery. |
| **5. Maps / Data Visualization** | Existing Motion Studio **3D Terrain Relief Map & Orbital Globe** (`motionThreeRenderer.ts:39, 271`) with animated route splines (`map-3d` `globe-3d` / `satellite-relief`) | Geopolitical movement, flight paths, maritime corridors, and territorial context | Animated 3D terrain relief and geodesic route arcs explain *where* and *how* historical events unfolded across real geography. |

### Shot-by-Shot Flow (5-Beat Historical Arc)
1. **Beat 1 (Archival Hook — LOC / Smithsonian Plate):** Slow 2.5D Ken Burns push-in on verified public-domain archival photograph with period date stamp (`1903` / `1969`).
2. **Beat 2 (Geographic Context — Native 3D Map):** Motion Studio `map-3d` relief terrain tracing historical corridor with animated route spline and verified historical place pins.
3. **Beat 3 (Artifact Inspection — Imported Smithsonian / Poly Haven `.glb`):** Slow museum turntable of `1903 Wright Flyer`, `Apollo 11 Command Module`, or `vintage_video_camera` under `abandoned_factory_canteen_01` HDRI.
4. **Beat 4 (Primary Footage — Verified NARA / Prelinger Clip):** Muted/Server-MP4 archival newsreel footage paired with authoritative narration and restrained lower-third citation.
5. **Beat 5 (Legacy Reflection — Archival Still + Clean Timeline):** Cross-dissolve to closing archival portrait/monument plate with full museum provenance credits.

---

## Scenario D — Industrial Documentary: Factories, Machinery, Energy Infrastructure & Transportation

**Creative Goal:** High-impact engineering & supply-chain documentary (MegaFactories / Vox-industrial realism) combining real heavy-industry scale with exploded mechanical insight and global trade logistics visualization.

### Modality Mix & Justification
| Visual Modality | Selected Verified Assets | Exact Scene Role | Why This Modality Is Optimal |
| :--- | :--- | :--- | :--- |
| **1. Real Photography / Video** | **Pexels / Pixabay** 4K muted industrial footage (steel mills, robotic assembly arms, wind/solar farms, container ports, freight trains); **Prelinger Archives** (PD historical factory comparisons) | Wide establishing scale of active factories, glowing steel, cargo vessels, and heavy transport in motion | Active multi-acre industrial plants with sparks, steam, and synchronized robotics are far more convincing via real 4K footage than browser WebGL scenes. |
| **2. Imported 3D Models (`.glb`)** | **Poly Haven** `modular_factory_facade`, `utility_box_02`, `modular_electric_cables`, `steel_frame_shelves_01`, `wooden_crate_01` (all `CC0-1.0`); **Khronos** `CommercialRefrigerator` & `CarConcept` (`CC-BY-4.0`) | Hero industrial infrastructure components, logistics hardware, and transportation cutaways | Photoreal weathered metal, rivets, cables, and automotive clearcoat provide credible physical engineering props for close-up inspection. |
| **3. Native 3D Geometry + PBR/HDRI Upgrade** | Existing Motion Studio native `industrial-turbine` (`motionThreeRenderer.ts:2210`) & `silicon-wafer` (`line 1655`) upgraded with **Poly Haven HDRI** `industrial_workshop_foundry` (`CC0-1.0`) + **Poly Haven PBR** `metal_plate`, `corrugated_iron`, `rusty_metal`, `asphalt_02` | Spinning cutaway turbine rotor explanation + semiconductor/energy engineering breakdown using deterministic `explode` & rotation behaviors | Native cutaway `industrial-turbine` already exposes internal pitched blades and supports deterministic `explode` + `spinSpeed` — adding real `industrial_workshop_foundry` IBL transforms its metallic realism immediately. |
| **4. Procedural 2D Graphics** | Engineering blueprint callouts, power-flow schematic overlays (`energy-solar-array` SVG concept), hazard-stripe telemetry dividers, and technical spec badges | System architecture diagrams (generation → substation → grid distribution) | Explains invisible electrical/supply-chain flows cleanly over physical imagery. |
| **5. Maps / Data Visualization** | Native Motion Studio **3D Globe / Terrain Route Maps** (`map-3d`) + grounded throughput/capacity bar charts (`dataProvenance`-verified) | Global shipping corridors, energy pipeline routes, and verified output comparisons | Connects local factory machinery to continental/global trade and energy networks. |

### Shot-by-Shot Flow (5-Beat Industrial Arc)
1. **Beat 1 (Scale Establishing — 4K Industrial Footage):** Pexels 4K wide shot of active manufacturing plant / port cranes with crisp industrial lower-third title.
2. **Beat 2 (Infrastructure Close-Up — Imported Poly Haven `.glb` + `industrial_workshop_foundry` HDRI):** Slow camera dolly past `modular_factory_facade` / `utility_box_02` + `modular_electric_cables` establishing physical grid hardware.
3. **Beat 3 (Mechanical Cutaway — Native `industrial-turbine` + `explode`):** Rotating cutaway turbine under foundry HDRI reflections with animated 2D engineering callouts explaining airflow and power generation.
4. **Beat 4 (Global Logistics — Native 3D Globe Route Map):** Animated shipping/freight corridors across `globe-3d` connecting production hub to destination ports, paired with `wooden_crate_01` / `CarConcept` transport inset.
5. **Beat 5 (Output Metric — Grounded Data Viz + Real Footage):** Verified capacity comparison graphic transitioning over dusk industrial skyline footage.

---

## Scenario E — Wildlife Documentary: Animals, Habitats, Vegetation & Environmental Context

**Creative Goal:** Natural-history broadcast documentary (Planet Earth / National Geographic aesthetic) prioritizing genuine animal behavior, rich atmospheric lighting, and ecological habitat mapping — explicitly avoiding uncanny low-poly 3D animals.

### Modality Mix & Justification
| Visual Modality | Selected Verified Assets | Exact Scene Role | Why This Modality Is Optimal |
| :--- | :--- | :--- | :--- |
| **1. Real Photography / Video (PRIMARY HERO)** | **Pexels / Pixabay** 4K wildlife & habitat footage (mammals, birds, underwater reefs, rainforest canopies); **NOAA Photo Library** (U.S. Gov PD marine wildlife, coral, oceans, storms); **Wikimedia Commons** (strictly verified `CC0`/`PD`/`CC-BY` wildlife stills — zero `CC-BY-SA`) | **Primary hero visual for all living animals and dynamic nature behavior** | Living fur, feathers, eye glint, natural gait, and predator/prey interaction are infinitely more realistic in real 4K footage than any free CC0 3D animal mesh. *(Explicitly reject Khronos `Fox` for photoreal wildlife close-ups!)* |
| **2. Imported 3D Models (`.glb`)** | **Poly Haven** `fern_02` & `dead_tree_trunk` (`CC0-1.0`); **Khronos** `MosquitoInAmber` (`CC-BY-4.0`, macro biology/entomology); **Smithsonian 3D** `Triceratops horridus` (`CC0-1.0`, evolutionary/paleontology tie-in); **NASA 3D** `Earth` (planetary biome zoom-in) | Macro botanical/entomology specimens, habitat foreground framing, evolutionary fossil comparisons, and planetary Earth-to-biome zoom | Static organic scans (foliage, bark, amber-preserved insects, fossils, planetary Earth) look genuinely photorealistic in Three.js without uncanny animal animation artifacts. |
| **3. Lighting / Native 3D Geometry** | **Poly Haven HDRIs** `kloppenheim_06` & `venice_sunset` (`CC0-1.0`) + **Poly Haven PBR** `forest_ground_04` (`CC0-1.0`) + `sunset-nature` / `underwater-caustics` lighting presets | Golden-hour natural sky IBL and forest-floor diorama staging for botanical/macro 3D segments | Real 24K sky HDRIs cast organic golden-hour directional warmth and cool sky fill onto vegetation and geological specimens. |
| **4. Procedural 2D Graphics** | Clean minimalist field-guide species cards (binomial Latin name, conservation status badge, wingspan/mass scale bar), delicate ecological food-web arrows | Unobtrusive natural-history HUD overlays that respect wildlife photography composition | Keeps 85%+ of the frame clear for breathtaking nature visuals while providing educational depth. |
| **5. Maps / Data Visualization** | Native Motion Studio **3D Terrain Relief Map** (`satellite-relief`) & **3D Globe** (`globe-3d`) | Species migration routes, biome range boundaries, and elevation profiles | Essential natural-history storytelling device connecting individual animal footage to continental migration and habitat loss. |

### Shot-by-Shot Flow (5-Beat Wildlife Arc)
1. **Beat 1 (Planetary-to-Biome Zoom — NASA `Earth` / Native `satellite-relief` Map):** Orbital Earth view diving into target biome region with animated migration/range boundary.
2. **Beat 2 (Living Wildlife Hero — 4K Pexels / NOAA Footage):** Uninterrupted high-resolution wildlife clip with restrained field-guide binomial caption in bottom safe zone.
3. **Beat 3 (Habitat & Micro-Ecology — Imported `fern_02` / `dead_tree_trunk` / `MosquitoInAmber` + `kloppenheim_06` HDRI):** Macro botanical/entomology 3D cutaway showcasing understory micro-habitat detail.
4. **Beat 4 (Migration / Range Evidence — Native 3D Terrain Route):** Animated seasonal migration path across 3D relief topography with verified distance/elevation callouts.
5. **Beat 5 (Conservation Closing — Golden-Hour Nature Plate + Grounded Fact):** Warm sunset wildlife/habitat footage (`venice_sunset` grade) with verified conservation takeaway and attribution credits.
