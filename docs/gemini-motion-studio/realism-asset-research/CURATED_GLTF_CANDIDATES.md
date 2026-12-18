# Motion Studio — Curated GLTF / 3D Model Candidates

**Programme:** Motion Studio Realism Asset Sourcing Programme  
**Date:** 17 December 2026  
**Target Infrastructure:** `src/lib/motion/motionGltfManifest.ts`, `src/lib/motion/motionGltfAssets.ts`, `src/lib/motion/motionThreeRenderer.ts`  
**Status of All Entries:** `CANDIDATE — PENDING DOWNLOAD, TECHNICAL INSPECTION & HUMAN VISUAL APPROVAL` (zero models registered as `approved`).

---

## 1. Visual & Technical Ranking Rubric

Every candidate below is scored (`1–5`, max `50`) using **Desk / Reference Inspection** (based on verified source documentation, preview renders, and licensing records). **Measured Runtime Telemetry** (exact triangle count, draw calls, decoded GPU bytes in `estimateMotionGltfMemoryBytes`, Chromium SSIM) is explicitly marked `UNMEASURED — PENDING INGESTION` until binaries are downloaded and inspected via `gltf-transform inspect` and Three.js headless tests.

| Criterion (1–5) | Meaning |
| :--- | :--- |
| **PR** — Photorealism | Believability of silhouette, proportions, and surface wear for documentary/commercial shots |
| **GD** — Geometric Detail | Silhouette fidelity, bevels, and micro-detail under hero camera framing |
| **MQ** — Material Quality | PBR metallic/roughness calibration and realistic shader separation |
| **TQ** — Texture Quality | High-res authored maps vs flat/untextured meshes |
| **LS** — Lighting Suitability | Response to 3-point lighting rigs + PMREM environment reflections in `motionThreeRenderer.ts` |
| **AQ** — Animation Quality | Native glTF skeletal/node clips (`5` = verified rigged clips; `3` = rigid turntable/explode-friendly; `1` = static monolithic) |
| **CD** — Camera-Distance Suitability | Usability across close-up macro and wide establishing shots |
| **CL** — Commercial Licensing Suitability | `5` = CC0-1.0; `4` = CC-BY-4.0; `3` = Conditional Public Domain (NASA guidelines); `1` = Rejected (`CC-BY-NC` / `CC-BY-SA`) |
| **TJ** — Three.js Compatibility | Standard PBR glTF 2.0 compatibility with plain `GLTFLoader` (higher = fewer extension/conversion blockers) |
| **PS** — Performance Suitability | Expected GPU footprint after `1K–2K` texture normalization within `MotionGltfAssetCache` (`256 MiB`) |

---

## 2. Master Candidate Comparison & Quality Ranking Table (27 Curated + 2 Explicit Rejections)

*(Note: 7 additional NIH 3D / HuBMAP medical `.glb` entries — 5 verified CC-BY, 1 pending exact CC badge verification, and 1 rejected CC-BY-SA group — are detailed in full in `MEDICAL_AND_SCIENTIFIC_ASSETS.md` and summarized in `ENGINEERING_HANDOFF.md`, bringing total researched 3D model entries to **36**: **32 commercially usable/conditional + 1 pending license check + 3 explicit rejections**.)*

| Rank | ID / Slug | Source | Category | License (SPDX) | Commercial Use? | PR | GD | MQ | TQ | LS | AQ | CD | CL | TJ | PS | Desk Score (/50) | Verdict |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :--- |
| 1 | `camera_01` | Poly Haven | 4. Consumer Electronics | `CC0-1.0` | **Yes** | 5 | 5 | 5 | 5 | 5 | 3 | 5 | 5 | 4 | 4 | **46** | **WAVE 1 PRIORITY** |
| 2 | `vintage_video_camera` | Poly Haven | 9. Historical / Product | `CC0-1.0` | **Yes** | 5 | 5 | 5 | 5 | 5 | 3 | 5 | 5 | 4 | 4 | **46** | **WAVE 1 PRIORITY** |
| 3 | `industrial_microscope` | Poly Haven | 2/3. Medical & Lab | `CC0-1.0` | **Yes** | 5 | 5 | 5 | 5 | 5 | 3 | 5 | 5 | 4 | 4 | **46** | **WAVE 1 PRIORITY** |
| 4 | `ChronographWatch` | Khronos Sample | 4. Premium Product | `CC-BY-4.0` | **Yes** (Attr) | 5 | 5 | 5 | 5 | 5 | 3 | 5 | 4 | 4 | 4 | **45** | **WAVE 1 PRIORITY** |
| 5 | `FlightHelmet` | Khronos Sample | 5/9. Aviation / Historical | `CC0-1.0` | **Yes** | 5 | 5 | 5 | 5 | 5 | 3 | 5 | 5 | 5 | 3 | **46** | **WAVE 1 PRIORITY** |
| 6 | `utility_box_02` | Poly Haven | 6. Industrial / Urban | `CC0-1.0` | **Yes** | 5 | 4 | 5 | 5 | 4 | 2 | 4 | 5 | 4 | 5 | **43** | **WAVE 1 PRIORITY** |
| 7 | `wooden_crate_01` | Poly Haven | 6/9. Logistics / Historical | `CC0-1.0` | **Yes** | 5 | 4 | 5 | 5 | 4 | 2 | 5 | 5 | 4 | 5 | **44** | **WAVE 1 PRIORITY** |
| 8 | `GlamVelvetSofa` | Khronos Sample | 1. Interiors / Furniture | `CC-BY-4.0` | **Yes** (Attr) | 5 | 4 | 5 | 5 | 5 | 2 | 4 | 4 | 4 | 4 | **42** | **WAVE 2** |
| 9 | `BoomBox` | Khronos Sample | 4. Electronics / Audio | `CC-BY-4.0` | **Yes** (Attr) | 4 | 4 | 5 | 5 | 4 | 2 | 4 | 4 | 5 | 5 | **42** | **WAVE 2** |
| 10 | `AntiqueCamera` | Khronos Sample | 9. Historical / Product | `CC-BY-4.0` | **Yes** (Attr) | 5 | 5 | 5 | 4 | 4 | 2 | 5 | 4 | 5 | 4 | **43** | **WAVE 2** |
| 11 | `CommercialRefrigerator` | Khronos Sample | 6/11. Appliance / Retail | `CC-BY-4.0` | **Yes** (Attr) | 5 | 4 | 5 | 5 | 5 | 2 | 4 | 4 | 4 | 4 | **42** | **WAVE 2** |
| 12 | `steel_frame_shelves_01` | Poly Haven | 1/6. Workplace / Warehouse | `CC0-1.0` | **Yes** | 5 | 4 | 4 | 5 | 4 | 2 | 4 | 5 | 4 | 5 | **42** | **WAVE 2** |
| 13 | `modular_factory_facade` | Poly Haven | 6/7. Factory / Architecture | `CC0-1.0` | **Yes** | 5 | 4 | 5 | 5 | 4 | 2 | 4 | 5 | 4 | 4 | **42** | **WAVE 1 PRIORITY** |
| 14 | `modular_electric_cables` | Poly Haven | 6. Industrial / Energy | `CC0-1.0` | **Yes** | 4 | 4 | 4 | 5 | 4 | 2 | 4 | 5 | 4 | 5 | **41** | **WAVE 2** |
| 15 | `food_apple_01` | Poly Haven | 11. Food / Everyday | `CC0-1.0` | **Yes** | 5 | 4 | 4 | 5 | 4 | 2 | 5 | 5 | 4 | 5 | **43** | **WAVE 2** |
| 16 | `fern_02` | Poly Haven | 8. Nature / Habitat | `CC0-1.0` | **Yes** | 4 | 4 | 4 | 4 | 4 | 2 | 4 | 5 | 4 | 4 | **39** | **WAVE 2** |
| 17 | `dead_tree_trunk` | Poly Haven | 8. Nature / Habitat | `CC0-1.0` | **Yes** | 5 | 4 | 4 | 5 | 4 | 2 | 4 | 5 | 4 | 4 | **41** | **WAVE 2** |
| 18 | `industrial_coffee_table` | Poly Haven | 1. Home Interior | `CC0-1.0` | **Yes** | 5 | 4 | 4 | 5 | 4 | 2 | 4 | 5 | 4 | 5 | **42** | **WAVE 2** |
| 19 | `CarConcept` | Khronos Sample | 5. Vehicles / Transport | `CC-BY-4.0` | **Yes** (Attr) | 5 | 5 | 5 | 4 | 5 | 2 | 4 | 4 | 4 | 3 | **41** | **WAVE 2** |
| 20 | `MosquitoInAmber` | Khronos Sample | 3/8. Macro Nature / Science | `CC-BY-4.0` | **Yes** (Attr) | 5 | 5 | 5 | 5 | 5 | 2 | 5 | 4 | 3 | 4 | **43** | **WAVE 3 (Transmission Test)** |
| 21 | `Fox` | Khronos Sample | 8. Wildlife (Stylized/Rigged) | `CC0-1.0` + `CC-BY-4.0` | **Yes** (Attr) | 2 | 3 | 3 | 3 | 3 | 5 | 2 | 4 | 5 | 5 | **35** | **TEST RIG ONLY (Not photoreal close-up)** |
| 22 | `Apollo 11 Command Module` | Smithsonian 3D | 9/10. Historical / Aerospace | `CC0-1.0` | **Yes** | 5 | 5 | 4 | 4 | 4 | 2 | 5 | 5 | 3 | 2 | **39** | **WAVE 2 (Decimation Req.)** |
| 23 | `1903 Wright Flyer` | Smithsonian 3D | 5/9. Historical Aviation | `CC0-1.0` | **Yes** | 5 | 5 | 4 | 4 | 4 | 2 | 4 | 5 | 3 | 2 | **38** | **WAVE 2 (Decimation Req.)** |
| 24 | `Triceratops horridus` | Smithsonian 3D | 8/9. Natural History | `CC0-1.0` | **Yes** | 5 | 5 | 4 | 4 | 4 | 2 | 4 | 5 | 3 | 2 | **38** | **WAVE 3 (Decimation Req.)** |
| 25 | `James Webb Space Telescope (B)` | NASA 3D | 10. Spacecraft / Astronomy | `NASA Media Guidelines` | **Conditional** | 5 | 5 | 5 | 4 | 5 | 2 | 5 | 3 | 4 | 3 | **41** | **WAVE 2 (Editorial Only)** |
| 26 | `International Space Station` | NASA 3D | 10. Spacecraft / Orbital | `NASA Media Guidelines` | **Conditional** | 5 | 5 | 4 | 4 | 5 | 2 | 4 | 3 | 4 | 3 | **39** | **WAVE 2 (Editorial Only)** |
| 27 | `Earth (NASA 3D)` | NASA 3D | 10. Planetary Science | `NASA Media Guidelines` | **Conditional** | 5 | 4 | 4 | 5 | 5 | 2 | 4 | 3 | 5 | 4 | **41** | **WAVE 2 (Editorial Only)** |
| — | `DamagedHelmet` | Khronos Sample | 4/10. Sci-Fi Prop | **`CC-BY-NC-4.0`** (base) | **NO — REJECTED** | 5 | 5 | 5 | 5 | 5 | 2 | 5 | **1** | 5 | 4 | **REJECT** | **REJECTED (Non-Commercial)** |
| — | `CesiumMan` | Khronos Sample | Character Test | Trademark Risk | **NO — REJECTED** | 2 | 2 | 2 | 2 | 2 | 4 | 2 | **1** | 5 | 5 | **REJECT** | **REJECTED (Trademark / Low-Poly)** |

---

## 3. Detailed Technical & Licensing Specification Cards

### 3.1 Poly Haven Verified CC0 1.0 Models (12 Candidates)

*Shared verified repository properties for all 12 Poly Haven models below:*
- **License:** CC0 1.0 Universal (`CC0-1.0`) — `https://polyhaven.com/license` / `https://creativecommons.org/publicdomain/zero/1.0/`
- **Commercial Use:** Permitted without restriction.
- **Attribution Required:** `false` for downloaded assets (if live Poly Haven API is queried in end-user UI, display `"Powered by Poly Haven"`).
- **Modification & Redistribution:** Unrestricted.
- **Direct Download Discovery:** Query `GET https://api.polyhaven.com/files/<slug>` (with descriptive `User-Agent` header) → inspect `gltf["1k"]` or `gltf["2k"]` for `.gltf` + texture `include` map, then pack into a self-contained `.glb` (`gltf-transform copy` / `gltf-transform resize --width 2048 --height 2048`) and hash to 64-char SHA-256 for `license.sourceRevision`.
- **PBR Material Availability:** Yes (Metallic-Roughness PBR: Diffuse/BaseColor, Roughness, Metalness where applicable, Normal, AO).
- **Animation Availability:** None (static rigid models; compatible with `motionThreeTurntable.ts` and `evaluateMotionThreeBehaviors`).
- **Three.js Importable:** Yes (after packing `.gltf` + sidecar textures into single `.glb` and resizing textures to `<= 2K` so `estimateMotionGltfMemoryBytes` stays far below `256 MiB`).

| Asset Name | Exact Source Page URL | Direct Download URL | Format | Poly Count | Texture Res & Maps | Close-Up? | Wide Shot? | Prep Required | Why Superior to Procedural 2D / 3D Primitives |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **Camera 01** (`camera_01`) | `https://polyhaven.com/a/camera_01` | Via `https://api.polyhaven.com/files/camera_01` | glTF / FBX / Blend | `UNKNOWN` (inspect via API/binary) | Up to 4K/8K PBR (Albedo, Roughness, Metallic, Normal) — resize to `2K` | **Yes** | **Yes** | Pack to `.glb`; resize textures to `2K`; verify pivot/bounds | Replaces generic `camera-lens` cylinder primitive with authentic knurled dials, viewfinder optics, coated glass, and micro-scratched magnesium body for product ads. |
| **Vintage Video Camera** (`vintage_video_camera`) | `https://polyhaven.com/a/vintage_video_camera` | Via `https://api.polyhaven.com/files/vintage_video_camera` | glTF / FBX / Blend | `UNKNOWN` | Up to 8K PBR (worn metal, leatherette, glass) — resize to `2K` | **Yes** | **Yes** | Pack to `.glb`; resize 8K textures to `2K` (8K exceeds GPU budget!) | Delivers authentic WWII-era patina, mechanical turret lenses, and optical film housing impossible to fake with procedural Canvas vectors. |
| **Industrial Microscope** (`industrial_microscope`) | `https://polyhaven.com/a/industrial_microscope` | Via `https://api.polyhaven.com/files/industrial_microscope` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (cast metal, brushed brass/steel, optics) — resize to `2K` | **Yes** | **Yes** | Pack to `.glb`; resize textures to `2K` | Anchors medical, laboratory, and scientific documentary establishing and macro cutaway shots with real optical stage geometry. |
| **Modular Factory Facade** (`modular_factory_facade`) | `https://polyhaven.com/a/modular_factory_facade` | Via `https://api.polyhaven.com/files/modular_factory_facade` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (brick/concrete/steel/glass) — resize to `2K` | **Partial** (architectural mid-close) | **Yes** | Pack to `.glb`; normalize ground pivot `[0, minY, 0]` | Provides real weathered industrial brickwork, window mullions, and structural depth instead of flat 2D factory silhouettes. |
| **Utility Box 02** (`utility_box_02`) | `https://polyhaven.com/a/utility_box_02` | Via `https://api.polyhaven.com/files/utility_box_02` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (weathered riveted green metal) — resize to `1K–2K` | **Yes** | **Yes** | Pack to `.glb`; resize to `1K–2K` | Grounded industrial/energy infrastructure prop with realistic rivets, grime, and metallic specular breakup. |
| **Modular Electric Cables** (`modular_electric_cables`) | `https://polyhaven.com/a/modular_electric_cables` | Via `https://api.polyhaven.com/files/modular_electric_cables` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (rubber/plastic sheathing) — resize to `1K` | **Yes** | **Yes** | Pack to `.glb`; check sub-mesh hierarchy | Adds authentic power-grid and industrial floor/wall cable dressing that breaks sterile CG emptiness. |
| **Steel Frame Shelves 01** (`steel_frame_shelves_01`) | `https://polyhaven.com/a/steel_frame_shelves_01` | Via `https://api.polyhaven.com/files/steel_frame_shelves_01` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (powder-coated steel & wood) — resize to `1K–2K` | **Yes** | **Yes** | Pack to `.glb`; set base pivot | Realistic warehouse, workshop, and studio shelving structure that holds hero props credibly. |
| **Industrial Coffee Table** (`industrial_coffee_table`) | `https://polyhaven.com/a/industrial_coffee_table` | Via `https://api.polyhaven.com/files/industrial_coffee_table` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (wood & dark metal) — resize to `1K–2K` | **Yes** | **Yes** | Pack to `.glb`; set base pivot | High-realism interior hero furniture stage for lifestyle, product, and domestic establishing shots. |
| **Wooden Crate 01** (`wooden_crate_01`) | `https://polyhaven.com/a/wooden_crate_01` | Via `https://api.polyhaven.com/files/wooden_crate_01` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (weathered timber + rope handles) — resize to `1K–2K` | **Yes** | **Yes** | Pack to `.glb`; resize to `1K–2K` | Authentic historical shipping, logistics, and relief-supply crate with weathered planks and rope grain. |
| **Food Apple 01** (`food_apple_01`) | `https://polyhaven.com/a/food_apple_01` | Via `https://api.polyhaven.com/files/food_apple_01` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (organic skin blemishes & specular wax) — resize to `1K–2K` | **Yes** | **Yes** | Pack to `.glb`; resize to `1K–2K` | Replaces flat 2D `food-apple` illustration with photorealistic organic micro-blemishes for nutrition/health/everyday product shots. |
| **Fern 02** (`fern_02`) | `https://polyhaven.com/a/fern_02` | Via `https://api.polyhaven.com/files/fern_02` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (alpha-cutout foliage + normal) — resize to `1K–2K` | **Partial** (mid-close) | **Yes** | Pack to `.glb`; verify `alphaMode: MASK` (avoid `BLEND` sorting issues in Three.js) | Realistic botanical foliage for wildlife and nature habitats rather than flat layered vector shrubs. |
| **Dead Tree Trunk** (`dead_tree_trunk`) | `https://polyhaven.com/a/dead_tree_trunk` | Via `https://api.polyhaven.com/files/dead_tree_trunk` | glTF / FBX / Blend | `UNKNOWN` | Up to 4K PBR (photogrammetry bark & decay) — resize to `2K` | **Yes** | **Yes** | Pack to `.glb`; inspect triangle count | Real organic woodland silhouette and lichen/bark relief for nature documentary foreground framing. |

---

### 3.2 KhronosGroup `glTF-Sample-Assets` Verified Candidates (9 Commercially Usable + 2 Rejected)

*Shared repository root:* `https://github.com/KhronosGroup/glTF-Sample-Assets`  
*Immutable Provenance Advantage:* Every Khronos model lives in Git, providing a native 40-character hexadecimal Git commit SHA for `license.sourceRevision` (`motionGltfManifest.ts:145`).

| Asset Name | Exact Source Page URL | Direct Download URL (`.glb` Pattern) | License & URL | Commercial Use | Attribution Requirement | Poly Count & Textures | PBR / Anim | Close-Up / Wide | Three.js Prep & Notes | Why Better Than Procedural |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **ChronographWatch** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChronographWatch` | `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/ChronographWatch/glTF-Binary/ChronographWatch.glb` *(verify binary path at pinned SHA)* | `CC-BY-4.0` (`https://creativecommons.org/licenses/by/4.0/`) | **Yes** | **Required:** Credit Eric Chadwick / Darmstadt Graphics Group & `graphiccompressor` (per folder `README.md`) | `UNKNOWN` poly count; multi-material PBR metal/glass/dial | **PBR: Yes** (incl. transmission/clearcoat) / **Anim: No** | **Yes / Yes** | Verify `KHR_materials_transmission` rendering against transparent WebGL canvas (`alpha: true` in `motionThreeRenderer.ts:795`). | Showcase luxury macro product detail — subdials, metallic hands, bevels, and crystal refraction impossible procedurally. |
| **FlightHelmet** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/FlightHelmet` | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/FlightHelmet/glTF` *(verify GLB or pack from glTF)* | `CC0-1.0` (`https://creativecommons.org/publicdomain/zero/1.0/`) | **Yes** | None required (Gary Hsu conversion noted for provenance) | `UNKNOWN` poly count; multi-texture PBR (leather, hose, lenses, metal) | **PBR: Yes** / **Anim: No** | **Yes / Yes** | Pack `.gltf` + textures to self-contained `.glb`; verify total decoded texture memory `<= 64 MiB`. | Museum-grade aviation/historical equipment with distinct stitched leather, rubber hose, and tinted visor glass materials. |
| **BoomBox** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BoomBox` | `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/BoomBox/glTF-Binary/BoomBox.glb` *(verify at pinned SHA)* | `CC-BY-4.0` (`https://creativecommons.org/licenses/by/4.0/`) | **Yes** | **Required** (per folder `README.md` at pinned SHA) | `UNKNOWN` poly count; 2K PBR (BaseColor, ORM, Normal, Emissive) | **PBR: Yes** / **Anim: No** | **Yes / Yes** | Directly compatible with plain `GLTFLoader`; note default scale is very small (`~0.02 m`), handled automatically by `fitScale` + `unitScale`. | Authentic metallic speaker mesh, knobs, and weathered casing for retro/audio product showcases. |
| **AntiqueCamera** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/AntiqueCamera` | `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/AntiqueCamera/glTF-Binary/AntiqueCamera.glb` *(verify at pinned SHA)* | `CC-BY-4.0` (`https://creativecommons.org/licenses/by/4.0/`) | **Yes** | **Required** (per folder `README.md`) | `UNKNOWN` poly count; PBR wood, brass, leather bellows, glass | **PBR: Yes** / **Anim: No** | **Yes / Yes** | Standard glTF 2.0 PBR; zero exotic decoder requirements. | Rich historical mechanical craft (accordion bellows, brass fittings, wood chassis) for historical documentaries. |
| **CommercialRefrigerator** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CommercialRefrigerator` | `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CommercialRefrigerator/glTF-Binary/CommercialRefrigerator.glb` *(verify at pinned SHA)* | `CC-BY-4.0` (`https://creativecommons.org/licenses/by/4.0/`) | **Yes** | **Required:** Credit Sean Thomas & Eric Chadwick / Darmstadt Graphics Group | `UNKNOWN` poly count; PBR glass/metal/interior shelving | **PBR: Yes** (glass transmission) / **Anim: No** | **Yes / Yes** | Verify glass transmission transparency in `MotionThreeRenderer`; check GPU texture budget. | Credible commercial retail/industrial cold-chain appliance far beyond box-primitive stand-ins. |
| **GlamVelvetSofa** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa` | `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/GlamVelvetSofa/glTF-Binary/GlamVelvetSofa.glb` *(verify at pinned SHA)* | `CC-BY-4.0` (`https://creativecommons.org/licenses/by/4.0/`) | **Yes** | **Required:** Credit Wayfair, LLC / Eric Chadwick | `UNKNOWN` poly count; PBR velvet sheen + metallic legs | **PBR: Yes** (`KHR_materials_sheen`) / **Anim: No** | **Yes / Yes** | Three.js `GLTFLoader` supports `KHR_materials_sheen` via `MeshPhysicalMaterial`; confirm lighting response. | Soft fabric sheen and tufted silhouette elevate interior/lifestyle scenes dramatically. |
| **CarConcept** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept` | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept/glTF` *(verify GLB/draco at pinned SHA)* | `CC-BY-4.0` (`https://creativecommons.org/licenses/by/4.0/`) | **Yes** | **Required:** Credit Eric Chadwick / Darmstadt Graphics Group & Unity Fan | `UNKNOWN` poly count; automotive clearcoat paint & glass | **PBR: Yes** (clearcoat) / **Anim: No** | **Yes / Yes** | Check for Draco compression before ingestion; decompress if present. | Real automotive curved surfacing and clearcoat reflections for transport/industrial/ad shots. |
| **MosquitoInAmber** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MosquitoInAmber` | `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/MosquitoInAmber/glTF-Binary/MosquitoInAmber.glb` *(verify at pinned SHA)* | `CC-BY-4.0` (`https://creativecommons.org/licenses/by/4.0/`) | **Yes** | **Required:** Credit Loïc Norgeot & Geoffrey Marchal / Sketchfab | `UNKNOWN` poly count; refractive amber volume + macro insect scan | **PBR: Yes** (`KHR_materials_volume` / `transmission`) / **Anim: No** | **Yes / Yes** | **Test Required:** Verify `KHR_materials_transmission` + `volume` on transparent WebGL canvas (`preserveDrawingBuffer: true`). | Breathtaking scientific/natural-history macro visual impossible to construct procedurally. |
| **Fox** | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox` | `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb` *(verify at pinned SHA)* | Model `CC0-1.0` + Rig/Anim `CC-BY-4.0` | **Yes** | **Required:** Credit PixelMannen, tomkranis, `@AsoboStudio` | Low-poly stylized; skeletal rig | **PBR: Basic** / **Anim: Yes** (`Survey`, `Walk`, `Run` — verify exact names on load) | **No (low-poly)** / **Stylized only** | **Use ONLY for validating `motionGltfAssets.ts` skeletal animation + `SkeletonUtils.clone` pipeline — REJECT for photoreal wildlife close-ups.** | Validates deterministic `mixer.setTime(seconds)` playback in Motion Studio; not a photoreal documentary substitute. |
| **DamagedHelmet** *(REJECTED)* | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/DamagedHelmet` | N/A — Do not ingest | **`CC-BY-NC-4.0`** (original by `theblueturtle_`) | **NO** | N/A | N/A | N/A | N/A | **HARD REJECT:** Non-Commercial clause prohibits commercial video production. | Rejected despite high visual quality — demonstrates strict license-first gating. |
| **CesiumMan** *(REJECTED)* | `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan` | N/A — Do not ingest | Unresolved trademark concerns (noted in master roadmap) | **NO** | N/A | N/A | N/A | N/A | **HARD REJECT:** Excluded by existing Motion Studio governance (`PHASE_12_RELEASE_READINESS.md`). | Rejected for both trademark exposure and low-poly visual quality. |

---

### 3.3 Smithsonian Open Access 3D (`3d.si.edu`) — Verified CC0 Candidates (3 Models)

*Shared properties:* Explicitly marked **CC0 1.0 Universal** (`https://creativecommons.org/publicdomain/zero/1.0/`, `https://www.si.edu/openaccess`), commercially usable without attribution (courtesy credit recommended). Direct `.glb` download packages must be retrieved via `3d.si.edu` download modal or `https://3d-api.si.edu` and decimated to `<= 30,000–50,000` triangles + `2K` textures before ingestion.

| Asset Name | Exact Source Page URL | Direct Download URL | Format | Poly / Texture Specs | PBR / Anim | Close-Up / Wide | Prep Required | Why Superior to Procedural |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **Apollo 11 Command Module ("Columbia")** | `https://3d.si.edu` (search: *Apollo 11 Command Module*, Open Access CC0) | `UNKNOWN` (retrieve via `3d-api.si.edu` / download panel) | `.glb` / `.obj` | High-res museum laser/photogrammetry scan (`UNKNOWN` exact web-tier tris; typically multi-tier LOD) | **PBR: Partial** (photogrammetry albedo + normals; verify roughness) / **Anim: No** | **Yes / Yes** | Select web-optimized `.glb` LOD or decimate; decompress Draco if present; verify pivot; compute SHA-256 for `sourceRevision`. | Genuine scan of the historic heat-shielded spacecraft and cockpit instrument switches — unmatched historical authenticity. |
| **1903 Wright Flyer** | `https://3d.si.edu` (search: *1903 Wright Flyer*, Open Access CC0) | `UNKNOWN` (retrieve via `3d-api.si.edu` / download panel) | `.glb` / `.obj` | High-res museum scan (`UNKNOWN` exact web-tier tris) | **PBR: Partial** (albedo/normal) / **Anim: No** | **Yes / Yes** | Inspect thin wire/strut alpha & geometry after decimation; pack `.glb` `<= 2K` textures. | Captures authentic muslin wings, wooden spars, and twin-propeller rigging for aviation/history documentaries. |
| **Triceratops horridus** | `https://3d.si.edu` (search: *Triceratops*, Open Access CC0) | `UNKNOWN` (retrieve via `3d-api.si.edu` / download panel) | `.glb` / `.obj` | High-res paleontological skeletal scan (`UNKNOWN` exact tris) | **PBR: Partial** / **Anim: No** | **Yes / Yes** | Decimate to web-safe mesh; verify bone roughness calibration (`roughness ~0.65–0.8`). | Real museum fossil specimen for natural-history & science documentaries. |

---

### 3.4 NASA 3D Resources — Conditional Commercial Candidates (3 Models)

*Shared governance caveat:* U.S. Federal Government works under **NASA Media Usage Guidelines** (`https://www.nasa.gov/nasa-brand-center/images-and-media/`). Permitted for **editorial / documentary commercial videos** provided no NASA endorsement is implied and protected NASA insignia (14 CFR 1221) are not abused in product advertisements or merchandising.

| Asset Name | Exact Source Page URL | Direct Download URL | Format | Poly / Texture Specs | PBR / Anim | Close-Up / Wide | Prep Required | Why Superior to Procedural |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **James Webb Space Telescope (B)** | `https://science.nasa.gov/3d-resources` (search: *James Webb Space Telescope (B)*; mirrored at `https://github.com/nasa/NASA-3D-Resources`) | `UNKNOWN` (retrieve direct `.glb` from `science.nasa.gov/3d-resources` or pinned GitHub SHA) | `.glb` / `.usdz` | `UNKNOWN` exact tris/res (gold hexagonal primary mirror + 5-layer Kapton sunshield) | **PBR: Yes** (metallic gold mirror + foil) / **Anim: No** | **Yes / Yes** | Verify no Draco compression; check mirror metalness under `night-radar` lighting; tag `"editorial-only"` (no ad endorsement). | Replaces generic `orbital-satellite` box-and-wings primitive with the real 18-segment gold beryllium mirror observatory. |
| **International Space Station (ISS)** | `https://science.nasa.gov/3d-resources` (search: *International Space Station*; mirrored at `https://github.com/nasa/NASA-3D-Resources`) | `UNKNOWN` (retrieve direct `.glb` at pinned GitHub SHA) | `.glb` / `.usdz` | `UNKNOWN` exact tris/res (modular truss, pressurized modules, solar arrays) | **PBR: Yes** / **Anim: No** | **Partial** (hero exterior) / **Yes** | Verify draw-call count (ISS models often have many sub-meshes — merge static meshes by material via `gltf-transform weld/join`). | True orbital complex silhouette with recognizable solar trusses and docking modules. |
| **Earth (NASA 3D Resource)** | `https://science.nasa.gov/3d-resources` (search: *Earth*; mirrored at `https://github.com/nasa/NASA-3D-Resources`) | `UNKNOWN` (retrieve direct `.glb` at pinned SHA) | `.glb` / `.usdz` | `UNKNOWN` exact res (satellite-derived albedo/cloud layers) | **PBR: Yes** / **Anim: No** | **Yes / Yes** | Resize cloud/albedo maps to `2K–4K` max (`<= 64 MiB` GPU); pairs seamlessly with native `globe` route splines when editorial realism is required. | True photoreal satellite cloud cover & bathymetry vs stylized vector `createGlobeAlbedoTexture` (`motionThreeRenderer.ts:271`). |

---

## 4. Rejection Criteria Applied During Research

Assets were explicitly rejected during sourcing whenever they hit any of the following blockers:
1. **Non-Commercial Restriction (`CC-BY-NC`):** e.g., Khronos `DamagedHelmet` (`theblueturtle_` base model is `CC-BY-NC-4.0`).
2. **Viral ShareAlike Restriction (`CC-BY-SA`):** e.g., `BodyParts3D` derivatives and NIH `3DPX-003765` (`CC-BY-SA`) which conflict with proprietary commercial video delivery.
3. **Trademark / Likeness Exposure:** e.g., Khronos `CesiumMan`, branded modern consumer electronics on Sketchfab.
4. **Low-Poly Photorealism Failure:** e.g., Khronos `Fox` (retained *solely* as a pipeline animation test fixture, rejected as a documentary wildlife close-up asset), generic Quaternius/Kenney low-poly packs.
5. **Unverifiable Provenance:** Random Sketchfab uploads lacking verifiable original authorship or clear CC0/CC-BY lineage.
