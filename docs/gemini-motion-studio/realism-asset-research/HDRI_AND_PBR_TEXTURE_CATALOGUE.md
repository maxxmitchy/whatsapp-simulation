# Motion Studio — HDRI & PBR Texture Catalogue

**Programme:** Motion Studio Realism Asset Sourcing Programme  
**Date:** 17 December 2026  
**Repository Baseline Verified (`src/lib/motion/motionThreeRenderer.ts`):**
- `motionThreeRenderer.ts:844–846` currently generates `this.pmremEnv` exclusively from Three.js's synthetic **`RoomEnvironment()`** via `THREE.PMREMGenerator` (disabled on `performance` profile where `qualityProfile.environmentMap === false`, `lines 437, 831`).
- **No `RGBELoader` (`.hdr`) or `EXRLoader` (`.exr`) is currently wired into `motionThreeRenderer.ts`.**
- Replacing the single synthetic `RoomEnvironment()` with genre-matched real-world **CC0 HDRIs** (`1K–2K` `.hdr` processed through `PMREMGenerator.fromEquirectangular(...)`) is the **single highest-leverage photorealism upgrade** for every native 3D primitive and every imported GLTF model in Motion Studio — dramatically improving metallic reflections, glass speculars, roughness response, and environmental color bounce.

---

## 1. Curated CC0 HDRI Catalogue (10 Verified Poly Haven HDRIs)

*All 10 HDRIs below are verified **100% CC0 1.0 Universal** (`https://polyhaven.com/license` / `https://creativecommons.org/publicdomain/zero/1.0/`). Commercial use unrestricted; zero attribution required for downloaded assets.*  
*Direct Download Discovery:* `GET https://api.polyhaven.com/files/<slug>` (with descriptive `User-Agent`) → select `hdri["1k"]["hdr"]` (default runtime budget, typically `~1.5–2.5 MB`) or `hdri["2k"]["hdr"]` (hero reflection/close-up profile, typically `~5–8 MB`). **Never ship raw 16K/24K `.exr` files to browser WebGL.**

| # | HDRI Name & Slug | Exact Source Page URL | Native Dynamic Range / Res | Lighting Character & Color Temp | Target Motion Studio Lighting Preset Pairing | Best Production Scenarios | Close-Up / Wide Suitability | Desk Visual Quality (/10) |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :-: |
| 1 | **Studio Small 09** (`studio_small_09`) | `https://polyhaven.com/a/studio_small_09` | Unclipped up to 16K (ingest `1K`/`2K` `.hdr`) | Large octaboxes on white infinity cyclorama; neutral balanced studio light, medium contrast, crisp softbox specular strips | `studio`, `soft-product` | Premium product ads (headphones, watch, camera, phone), tech showcases | **Hero Close-Up: Yes** / Wide: Studio cyc | **9.5** |
| 2 | **Studio Small 08** (`studio_small_08`) | `https://polyhaven.com/a/studio_small_08` | Unclipped up to 16K (ingest `1K`/`2K` `.hdr`) | Wraparound softboxes, ultra-clean low-contrast fill, zero harsh shadow clipping | `scientific-clinical`, `soft-product` | Medical anatomy close-ups (kidney/glomerulus), clean clinical explainers, packaging | **Hero Close-Up: Yes** / Wide: Studio cyc | **9.5** |
| 3 | **Photo Studio Loft Hall** (`photo_studio_loft_hall`) | `https://polyhaven.com/a/photo_studio_loft_hall` | Unclipped up to 16K (ingest `1K`/`2K` `.hdr`) | Warm afternoon sunbeams through urban loft windows onto timber floor; natural lifestyle warmth | `editorial-warm` | Home/interior furniture (`GlamVelvetSofa`, `industrial_coffee_table`), lifestyle & food | **Yes / Yes** | **9.0** |
| 4 | **Hospital Room** (`hospital_room`) | `https://polyhaven.com/a/hospital_room` | Unclipped HDRI (ingest `1K` `.hdr`) | Cool overhead clinical fluorescent lighting, white-teal sterile specular reflections | `scientific-clinical` | Hospital scenes, clinical equipment (`industrial_microscope`), medical documentary framing | **Yes / Yes** | **9.0** |
| 5 | **Hospital Room 2** (`hospital_room_2`) | `https://polyhaven.com/a/hospital_room_2` | Unclipped HDRI (ingest `1K` `.hdr`) | Treatment-room clinical light with softer window/fluorescent mix | `scientific-clinical` | Secondary medical scene lighting variation to prevent visual repetition | **Yes / Yes** | **8.5** |
| 6 | **Industrial Workshop Foundry** (`industrial_workshop_foundry`) | `https://polyhaven.com/a/industrial_workshop_foundry` | Unclipped up to 24K (ingest `1K`/`2K` `.hdr`) | High-contrast active industrial hall: warm skylight + cool work lamps + bright metallic floor speculars | `industrial-hard` | Industrial documentary (factories, turbines, `utility_box_02`, `modular_factory_facade`) | **Yes / Yes** | **9.5** |
| 7 | **Abandoned Factory Canteen 01** (`abandoned_factory_canteen_01`) | `https://polyhaven.com/a/abandoned_factory_canteen_01` | Unclipped up to 16K (ingest `1K` `.hdr`) | Muted natural window fill mixed with weathered cool interior; low-contrast solemn mood | `dramatic-noir`, `industrial-hard` | Historical reconstructions (`vintage_video_camera`, `wooden_crate_01`), documentary investigations | **Yes / Yes** | **9.0** |
| 8 | **Kloppenheim 06** (`kloppenheim_06`) | `https://polyhaven.com/a/kloppenheim_06` | Unclipped up to 24K (ingest `1K`/`2K` `.hdr`) | Partly cloudy open-sky golden sunset rays over rolling natural terrain | `sunset-nature`, `architectural-daylight` | Wildlife/nature habitats (`fern_02`, `dead_tree_trunk`), outdoor vehicles (`CarConcept`), aviation | **Yes / Yes** | **9.5** |
| 9 | **Venice Sunset** (`venice_sunset`) | `https://polyhaven.com/a/venice_sunset` | Unclipped up to 16K (ingest `1K`/`2K` `.hdr`) | Warm golden horizon over calm water reflections and stone quays; rich warm/cool sky gradient | `sunset-nature`, `editorial-warm` | Travel, maritime, architectural heritage, dramatic golden-hour product reflections | **Yes / Yes** | **9.0** |
| 10 | **Modern Buildings 2** (`modern_buildings_2`) | `https://polyhaven.com/a/modern_buildings_2` | Unclipped up to 21K (ingest `1K`/`2K` `.hdr`) | Crisp daytime riverside plaza surrounded by glass & concrete towers under partly cloudy sky | `architectural-daylight`, `cool-tech` | Urban architecture, corporate/economic documentaries, automotive exterior reflections | **Yes / Yes** | **9.0** |

---

## 2. Curated CC0 PBR Texture Set Catalogue (10 Verified Poly Haven Sets + ambientCG Secondary Source)

*All 10 primary PBR sets below are verified **100% CC0 1.0 Universal** on Poly Haven (`https://polyhaven.com/license`).*  
*Standard Maps Included via `https://api.polyhaven.com/files/<slug>`:* Diffuse/Albedo (`diff`), Roughness (`rough`), Normal (`nor_gl` — **CRITICAL: always select OpenGL `nor_gl`, NOT DirectX `nor_dx`, for Three.js `MeshStandardMaterial.normalMap`**), Ambient Occlusion (`ao`), and optional Displacement (`disp`, generally omitted in real-time browser WebGL unless explicitly tessellated).  
*Target Ingestion Resolution:* **`1024×1024` (`1K`)** for background/architectural surfaces (`~5.3 MiB` RGBA mipmapped per map), **`2048×2048` (`2K`)** strictly for hero macro pedestals/product surfaces (`~21.3 MiB` per map).

| # | PBR Texture Name & Slug | Exact Source Page URL | Material Family | Visual Character | Included PBR Maps | Best Motion Studio Use Cases |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Asphalt 02** (`asphalt_02`) | `https://polyhaven.com/a/asphalt_02` | Road / Urban Ground | Weathered grey asphalt with coarse aggregate and tar cracks | Albedo, Roughness, `nor_gl`, AO | Ground plane under vehicles (`CarConcept`), urban/transport scenes, logistics shots |
| 2 | **Concrete Wall 008** (`concrete_wall_008`) | `https://polyhaven.com/a/concrete_wall_008` | Industrial / Architecture | Weathered concrete with chipped plaster, hairline cracks, bolt holes | Albedo, Roughness, `nor_gl`, AO | Industrial backdrops, bunker/historical architecture, studio brutalist plinths |
| 3 | **Metal Plate** (`metal_plate`) | `https://polyhaven.com/a/metal_plate` | Industrial Metal | Worn diamond-plate steel with chipped paint, rust, oily specular breakup | Albedo, Roughness, Metallic, `nor_gl`, AO | Factory floors, heavy machinery pedestals, industrial turbine housing textures |
| 4 | **Corrugated Iron** (`corrugated_iron`) | `https://polyhaven.com/a/corrugated_iron` | Industrial / Roofing | Weathered galvanized steel ridges with subtle oxidation | Albedo, Roughness, Metallic, `nor_gl`, AO | Warehouses, shipping/energy infrastructure, historical industrial structures |
| 5 | **Rusty Metal** (`rusty_metal`) | `https://polyhaven.com/a/rusty_metal` | Industrial / Historical | Dented corrugated metal with orange-brown rust corrosion | Albedo, Roughness, Metallic, `nor_gl`, AO | Aging infrastructure documentaries, historical artifact surfaces |
| 6 | **Wood Table** (`wood_table`) | `https://polyhaven.com/a/wood_table` | Domestic / Studio Surface | Warm coated pine planks with visible grain and knots | Albedo, Roughness, `nor_gl`, AO | Product photography tabletops, food/everyday lifestyle stages, interior desks |
| 7 | **Marble 01** (`marble_01`) | `https://polyhaven.com/a/marble_01` | Luxury / Architectural | Smooth cream-beige marble with subtle organic veining | Albedo, Roughness, `nor_gl`, AO | Luxury product ad pedestals (watch, headphones, fragrance), civic monuments |
| 8 | **Leather Red 02** (`leather_red_02`) | `https://polyhaven.com/a/leather_red_02` | Product / Craft Material | Smooth fine-pebbled leather grain (also available: `brown_leather` at `https://polyhaven.com/a/brown_leather`) | Albedo, Roughness, `nor_gl`, AO | Headphone earcups/headbands (`product-headphones-over-ear` realism upgrade!), watch straps, vintage camera wraps |
| 9 | **Fabric Pattern 05** (`fabric_pattern_05`) | `https://polyhaven.com/a/fabric_pattern_05` | Textile / Acoustic Mesh | Soft woven nubby cotton textile weave | Albedo, Roughness, `nor_gl`, AO | Speaker grilles, acoustic studio panels, soft interior furnishings |
| 10 | **Forest Ground 04** (`forest_ground_04`) | `https://polyhaven.com/a/forest_ground_04` | Nature / Habitat | Dry woodland soil scattered with small organic stones and debris | Albedo, Roughness, `nor_gl`, AO | Wildlife/nature diorama floors under `fern_02` and `dead_tree_trunk` |

*Verified Bonus Poly Haven CC0 Textures also confirmed during research:* `painted_plaster_wall` (`https://polyhaven.com/a/painted_plaster_wall`), `concrete_layers_02` (`https://polyhaven.com/a/concrete_layers_02`), `brown_leather` (`https://polyhaven.com/a/brown_leather`), `oak_veneer_01` (`https://polyhaven.com/a/oak_veneer_01`).

### Secondary CC0 PBR Repository: ambientCG (`https://ambientcg.com`)
- **License:** 100% **CC0 1.0 Universal** (`https://creativecommons.org/publicdomain/zero/1.0/`).
- **Best Complementary Role:** Fills clean modern industrial/product material gaps where Poly Haven skews weathered — specifically brushed anodized aluminum, matte carbon fiber, acoustic mesh, clean ceramic clinical tile, and brushed stainless steel for Scenario B (premium product ads) and Scenario A (clinical surfaces).
- **Important Technical Check:** ambientCG ZIP archives ship both `NormalGL` and `NormalDX` — ingestion scripts MUST exclusively extract `*_NormalGL.*` for Three.js compatibility.

---

## 3. Technical Integration Requirements for `motionThreeRenderer.ts`

*Do not modify renderer code during this research phase — documented here for engineering:*
1. **Wire `RGBELoader` (Three.js `three/examples/jsm/loaders/RGBELoader.js`):** Load locally hosted `1K` `.hdr` files, convert via existing `THREE.PMREMGenerator.fromEquirectangular(hdrTexture).texture`, dispose raw equirectangular texture immediately after PMREM bake, and cache the resulting PMREM cube-UV texture per preset (releasing it cleanly in `disposeBundlesAndEnv()` on WebGL context loss).
2. **Graceful Performance Fallback:** Preserve `qualityProfile.environmentMap === false` (`performance` profile / software WebGL) behavior so SwiftShader/headless fallback remains fast, falling back to `RoomEnvironment` if an HDRI fetch fails.
3. **Color Space Enforcement:** In Three.js r152+, `albedo/map` textures MUST set `texture.colorSpace = THREE.SRGBColorSpace`, while `roughnessMap`, `metalnessMap`, `normalMap`, and `aoMap` MUST remain linear (`THREE.NoColorSpace`).
4. **Immediate Upgrade to Native 3D Primitives:** Applying `studio_small_09.hdr` PMREM + `brown_leather` / `fabric_pattern_05` PBR maps to existing native `product-headphones-over-ear` (`motionThreeRenderer.ts:1793–1920`) and `industrial_workshop_foundry.hdr` + `metal_plate` to `industrial-turbine` (`lines 2210–2261`) can elevate Motion Studio's existing native 3D primitives dramatically at very low GPU cost.
