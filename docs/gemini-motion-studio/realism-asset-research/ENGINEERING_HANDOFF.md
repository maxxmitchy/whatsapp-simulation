# Motion Studio — Engineering Handoff: Realism Asset Integration

**Programme:** Motion Studio Realism Asset Sourcing Programme  
**Date:** 17 December 2026  
**Target Codebase Files Audited (Read-Only):**
- `src/lib/motion/motionGltfManifest.ts`
- `src/lib/motion/motionGltfAssets.ts`
- `src/lib/motion/motionThreeRenderer.ts`

**Status:** All external candidates remain **`reviewStatus: 'pending'`** (`NOT APPROVED`, `NOT REGISTERED`). Zero production files were modified during this research programme.

---

## 1. Critical Technical Findings From Existing GLTF & Renderer Code

Engineering MUST account for these five verified behaviors in the current implementation before ingesting any external `.glb` or HDRI asset:

1. **Plain `GLTFLoader` Without Compression Decoders (`motionGltfAssets.ts:179`):**
   - `new GLTFLoader(manager)` is instantiated with **no `DRACOLoader`**, **no `KTX2Loader`**, and **no `MeshoptDecoder`**.
   - **Action:** Either (a) decompress all curated `.glb` files offline during ingestion (`gltf-transform copy` / `gltf-transform optimize` with standard uncompressed meshes + PNG/JPEG textures) — **recommended for Wave 1 zero-code-change compatibility**, OR (b) register self-hosted WASM `DRACOLoader` / `KTX2Loader` in `motionGltfAssets.ts` before loading compressed Smithsonian/Khronos binaries.
2. **Uncompressed RGBA Texture Memory Accounting (`motionGltfAssets.ts:22–33, 191`):**
   - `estimateMotionGltfMemoryBytes` calculates `width * height * 4 * 4/3` per mipmapped texture and hard-rejects any asset exceeding `entry.memoryBudgetBytes` (max `256 MiB`, shared across `MotionGltfAssetCache` max `256 MiB`).
   - A single 4K (`4096×4096`) texture = `~89.5 MiB` decoded RGBA; 4 maps at 4K = `~358 MiB` (**instant rejection!**).
   - A `2K` (`2048×2048`) texture = `~22.4 MiB`; 3 maps at 2K = `~67 MiB`. A `1K` (`1024×1024`) texture = `~5.6 MiB`; 3 maps at 1K = `~16.8 MiB`.
   - **Mandatory Ingestion Rule:** Resize hero model PBR textures to **`1024×1024` (props/architecture) or `2048×2048` max (close-up heroes)** and pack ORM (`Occlusion/Roughness/Metallic`) into a single texture channel where possible! Target `memoryBudgetBytes` of `24 MiB – 64 MiB` per curated asset so 4+ models can coexist cleanly in the `256 MiB` cache.
3. **Self-Contained `.glb` Over Split `.gltf` (`motionGltfAssets.ts:175–178`):**
   - `manager.setURLModifier` enforces HTTPS / same-origin resolution on every external texture/bin URI.
   - **Mandatory Ingestion Rule:** Always pack Poly Haven `.gltf` + texture downloads into a single self-contained `.glb` hosted on Motion Studio's controlled same-origin/HTTPS asset storage (e.g., `/assets/motion/gltf/<id>/<version>/<id>.glb`). Never reference external third-party CDNs directly at runtime.
4. **Hexadecimal `sourceRevision` Enforcement (`motionGltfManifest.ts:145, 171`):**
   - Approved entries require `license.sourceRevision` matching `/^[A-Fa-f0-9]{7,64}$/`.
   - **Convention (Zero Schema Changes Needed):** Use the 40-char Git commit SHA for GitHub sources (`KhronosGroup/glTF-Sample-Assets`, `nasa/NASA-3D-Resources`), and the 64-char SHA-256 hex digest of the downloaded `.glb` binary (or Poly Haven 32-char MD5 `files_hash`) for non-Git portals (Poly Haven, NIH 3D, HuBMAP, Smithsonian).
5. **HDRI IBL Support Not Yet Wired (`motionThreeRenderer.ts:844–846`):**
   - `rebuildEnvironment()` currently bakes only Three.js's synthetic `RoomEnvironment()`.
   - **High-Leverage Engineering Upgrade:** Wire `RGBELoader` (`three/examples/jsm/loaders/RGBELoader.js`) with locally hosted `1K` CC0 `.hdr` maps baked via `PMREMGenerator.fromEquirectangular()`, caching per preset and falling back to `RoomEnvironment()` when `qualityProfile.environmentMap === false` (`performance` profile) or on load error.

---

## 2. Recommended Wave 1 Initial Assets for Immediate Integration (Top 10 Highest-Impact Assets)

Selected strictly for **highest visual realism lift per megabyte**, **cleanest commercial licensing (`CC0-1.0` / verified `CC-BY-4.0`)**, and **direct coverage of the Five Golden Scenarios**:

### Wave 1A — Top 6 Imported 3D `.glb` Models
| Priority | Asset ID (Proposed) | Source & Exact URL | License (SPDX) | Target Scenario(s) | Recommended `fallbackPrimitive` | Ingestion Pipeline Steps |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `ph-camera-01` | Poly Haven `https://polyhaven.com/a/camera_01` | `CC0-1.0` | **B (Product Ad)** | `camera-lens` | Fetch `2k` glTF via `api.polyhaven.com/files/camera_01` → pack `.glb` → inspect tris/bounds → verify GPU `<= 48 MiB` → SHA-256 `sourceRevision`. |
| **2** | `ph-industrial-microscope` | Poly Haven `https://polyhaven.com/a/industrial_microscope` | `CC0-1.0` | **A (Medical) / D (Industrial)** | `medical-molecule` | Fetch `2k` glTF via `api.polyhaven.com/files/industrial_microscope` → pack `.glb` → inspect tris/bounds → verify GPU `<= 48 MiB`. |
| **3** | `ph-vintage-video-camera` | Poly Haven `https://polyhaven.com/a/vintage_video_camera` | `CC0-1.0` | **C (Historical) / B** | `camera-lens` | Fetch `2k` glTF (DO NOT ingest raw 8K!) → pack `.glb` → verify GPU `<= 48 MiB`. |
| **4** | `ph-modular-factory-facade` *(pair with `utility_box_02`)* | Poly Haven `https://polyhaven.com/a/modular_factory_facade` | `CC0-1.0` | **D (Industrial)** | `architectural-monument` | Fetch `1k–2k` glTF → pack `.glb` → ground pivot `[0, minY, 0]` → verify GPU `<= 48 MiB`. |
| **5** | `khronos-chronograph-watch` | Khronos `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChronographWatch` | `CC-BY-4.0` | **B (Premium Product Ad)** | `product-box` | Pin 40-char Git SHA → verify `KHR_materials_transmission` with `alpha: true` canvas → populate mandatory `attributionText`. |
| **6** | `nih-hra-kidney-glomerulus-ftu` *(pair with `3DPX-020967` macro kidney)* | NIH 3D `https://3d.nih.gov` (`3DPX-023604` & `3DPX-020967`) / `https://humanatlas.io/3d-reference-library` | `CC-BY-4.0` *(confirm version on page)* | **A (Medical Documentary)** | `medical-molecule` | Download `.glb` → decimate if `> 45k` tris → verify clinical `roughness: 0.34` response under `studio_small_08.hdr` → populate mandatory `attributionText` & SHA-256 `sourceRevision`. |

### Wave 1B — Top 4 CC0 HDRIs (Instant Realism Upgrade Across ALL 3D Primitives & GLTFs)
| Priority | HDRI Slug | Source URL | License | Target Motion Studio Presets | Ingest Target |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | `studio_small_09` | `https://polyhaven.com/a/studio_small_09` | `CC0-1.0` | `studio`, `soft-product` | `1K` `.hdr` via `api.polyhaven.com/files/studio_small_09` |
| **2** | `studio_small_08` | `https://polyhaven.com/a/studio_small_08` | `CC0-1.0` | `scientific-clinical`, `soft-product` | `1K` `.hdr` |
| **3** | `industrial_workshop_foundry` | `https://polyhaven.com/a/industrial_workshop_foundry` | `CC0-1.0` | `industrial-hard`, `dramatic-noir` | `1K` `.hdr` |
| **4** | `kloppenheim_06` | `https://polyhaven.com/a/kloppenheim_06` | `CC0-1.0` | `sunset-nature`, `architectural-daylight` | `1K` `.hdr` |

*(Wave 1C Quick-Win PBR Upgrade for Existing Native `product-headphones-over-ear`: Apply Poly Haven CC0 `brown_leather` + `fabric_pattern_05` `1K` maps (`nor_gl`) + `studio_small_09.hdr` PMREM for an immediate, 100% trademark-safe Scenario B hero upgrade!)*

---

## 3. Exact `MotionGltfManifestEntry` Draft Templates (`reviewStatus: 'pending'`)

These draft templates conform strictly to `src/lib/motion/motionGltfManifest.ts:5–40` (zero invented fields). Placeholders marked `<POPULATE_ON_INGESTION>` MUST be filled by automated inspection (`gltf-transform inspect` + SHA-256) before flipping `reviewStatus` to `'approved'`:

```ts
// Example 1: Poly Haven CC0-1.0 Model (Self-hosted packed .glb)
export const DRAFT_PH_CAMERA_01: MotionGltfManifestEntry = {
  id: 'ph-camera-01',
  version: '1.0.0',
  title: 'Camera 01 (Poly Haven CC0)',
  source: '/assets/motion/gltf/ph-camera-01/1.0.0/camera_01.glb',
  license: {
    name: 'CC0 1.0 Universal',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    attributionRequired: false,
    spdxId: 'CC0-1.0',
    sourceUrl: 'https://polyhaven.com/a/camera_01',
    sourceRevision: '<POPULATE_ON_INGESTION_64_HEX_SHA256>',
    retrievedAt: '<POPULATE_ON_INGESTION_ISO_UTC>',
    author: 'Poly Haven',
  },
  units: 'm',
  unitScale: 1,
  pivot: [0, 0, 0], // Verify via gltf-transform inspect
  expectedBounds: {
    min: [-0.5, -0.5, -0.5], // Replace with measured bounds
    max: [0.5, 0.5, 0.5],
  },
  memoryBudgetBytes: 48 * 1024 * 1024, // 48 MiB ceiling (verify <= estimateMotionGltfMemoryBytes)
  fallbackPrimitive: 'camera-lens',
  reviewStatus: 'pending', // Do NOT flip to 'approved' until human visual QA passes
};

// Example 2: NIH 3D / HuBMAP HRA CC-BY-4.0 Medical Organ
export const DRAFT_NIH_GLOMERULUS_FTU: MotionGltfManifestEntry = {
  id: 'nih-hra-glomerulus-ftu',
  version: '1.0.0',
  title: 'Kidney Glomerulus Functional Tissue Unit (NIH 3D / HRA)',
  source: '/assets/motion/gltf/nih-hra-glomerulus-ftu/1.0.0/3dpx-023604.glb',
  license: {
    name: 'Creative Commons Attribution 4.0 International',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    attributionRequired: true,
    attributionText: 'Kidney, Glomerulus Functional Tissue Unit (FTU), 3D (3DPX-023604), HuBMAP Human Reference Atlas via NIH 3D, licensed under CC-BY-4.0.',
    spdxId: 'CC-BY-4.0', // Verify exact version on 3d.nih.gov page before approval
    sourceUrl: 'https://3d.nih.gov', // Replace with exact canonical 3DPX-023604 entry URL on download
    sourceRevision: '<POPULATE_ON_INGESTION_64_HEX_SHA256>',
    retrievedAt: '<POPULATE_ON_INGESTION_ISO_UTC>',
    author: 'HuBMAP Human Reference Atlas (NIH 3D)',
  },
  units: 'm',
  unitScale: 1,
  pivot: [0, 0, 0],
  memoryBudgetBytes: 48 * 1024 * 1024,
  fallbackPrimitive: 'medical-molecule',
  reviewStatus: 'pending',
};
```

---

## 4. Standardized Asset Ingestion & Verification Pipeline (Engineering Checklist)

Before any candidate transitions from `reviewStatus: 'pending'` → `'approved'`:
1. **License & Provenance Audit:** Confirm exact on-page license badge is `CC0-1.0`, `CC-BY-4.0`, or approved editorial-only `LicenseRef-NASA-Media-Guidelines` (hard-reject `CC-BY-NC`, `CC-BY-SA`, `BodyParts3D` lineage, and trademarked scans).
2. **Binary Normalization (`gltf-transform`):**
   - Pack `.gltf` + textures into single self-contained `.glb`.
   - Decompress `KHR_draco_mesh_compression` / `EXT_meshopt_compression` / `KHR_texture_basisu` (until decoders are wired into `motionGltfAssets.ts`).
   - Resize textures to `<= 2048×2048` (heroes) or `<= 1024×1024` (props); verify normal maps are OpenGL `+Y` (`nor_gl`).
   - Simplify excessive museum/medical scans (`> 50,000` triangles) while checking silhouette integrity.
3. **Manifest & Hash Generation:** Compute SHA-256 (or record pinned Git commit SHA), extract exact post-normalization `Box3` bounds, and confirm `validateMotionGltfManifestEntry(entry)` returns `0` issues.
4. **Automated Runtime Verification:** Load via `loadMotionGltfAsset()` in Chromium / Vitest to measure actual `estimatedMemoryBytes` (`<= entry.memoryBudgetBytes`), draw calls, triangle count, WebGL context-loss recovery (`e2e/motion-three-webgl-recovery.spec.ts`), and Browser Preview vs Server Chromium MP4 SSIM parity (`>= 0.90` live gate / `> 0.95` target).
5. **Human Visual Inspection:** Render 4 turntable angles (`0°`, `90°`, `180°`, `270°`) in both `16:9` (`1920×1080`) and `9:16` (`1080×1920`) against the intended HDRI/lighting preset before recording `reviewedBy`, `reviewedAt`, and `reviewStatus: 'approved'`.

---

## 5. Unresolved Technical & Licensing Questions for Engineering

1. **Transparent Canvas + `KHR_materials_transmission` (`ChronographWatch`, `CommercialRefrigerator`, `MosquitoInAmber`):** `motionThreeRenderer.ts:795` initializes `WebGLRenderer({ alpha: true, preserveDrawingBuffer: true })`. Verify how Three.js's internal transmission render pass composites glass/amber refraction over a transparent alpha canvas (may require rendering over a subtle opaque backdrop or disabling `transmission` fallback if alpha premultiplication darkens glass edges).
2. **Draco / KTX2 Decoder Decision:** Decide whether Wave 1 stays zero-decoder (offline decompressed `.glb` only) or whether engineering adds self-hosted `DRACOLoader` + `KTX2Loader` to `motionGltfAssets.ts` (note: self-hosted WASM only — never load decoders from external CDNs in headless Chromium MP4 export!).
3. **Direct Binary URLs & Exact Poly Counts Marked `UNKNOWN`:** Exact polygon counts, exact vertex buffer sizes, and dynamic session/API download URLs for Poly Haven, Smithsonian 3D (`3d-api.si.edu`), NIH 3D (`3DPX-*`), and NASA 3D must be fetched and measured programmatically during the ingestion script run (none were fabricated here).
4. **NIH 3D `3DPX-023373` Exact License Badge:** Confirm on `3d.nih.gov` whether `3DPX-023373` (macro/micro kidney) is `CC-BY`/`CC0` before downloading; if `NC` or `SA`, drop it cleanly and rely on `3DPX-020967` + `3DPX-023604` + `health-kidney-nephron.svg`.
5. **CC-BY Attribution Export Surface:** Add a project-level "Credits / Asset Attributions" exporter reading `license.attributionText` from every used `MotionGltfManifestEntry` (and API-sourced Pexels/Unsplash media) so commercial video producers can automatically satisfy `CC-BY-4.0` attribution obligations.
6. **Git Commit SHA Note:** `.git` metadata is absent in this workspace container (`git rev-parse HEAD` returned `fatal: not a git repository`); engineering / release owner must commit these 8 deliverables under `docs/gemini-motion-studio/realism-asset-research/` and record the resulting Git commit SHA.
