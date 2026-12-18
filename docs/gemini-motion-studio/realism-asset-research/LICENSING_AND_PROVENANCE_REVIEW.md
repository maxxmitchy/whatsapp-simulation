# Motion Studio — Licensing, Provenance & Legal Risk Review

**Programme:** Motion Studio Realism Asset Sourcing Programme  
**Date:** 17 December 2026  
**Governing Code Contract:** `src/lib/motion/motionGltfManifest.ts` (`MotionGltfManifestEntry`, `validateMotionGltfManifestEntry`, `getMotionGltfResourceFingerprint`)  
**Objective:** Establish a zero-guesswork commercial licensing policy so every visual asset ingested into Motion Studio can legally be incorporated into commercial documentary and advertising videos without copyleft contamination, non-commercial violations, trademark claims, or broken provenance.

---

## 1. Commercial Video License Decision Matrix

| License / SPDX Identifier | Commercial Video Allowed? | Attribution Required? | ShareAlike / Viral Risk? | Motion Studio Ingestion Policy | Representative Sources |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **`CC0-1.0`** (Creative Commons Zero 1.0 Universal) | **YES** | **No** *(note: Poly Haven live API UI requires "Powered by Poly Haven" notice; static downloaded assets do not)* | None | **ALLOW — TIER 1 PREFERRED** | Poly Haven (all models/HDRIs/textures), ambientCG, Smithsonian Open Access (CC0-badged), Khronos `FlightHelmet` / `WaterBottle` / `ToyCar` |
| **`CC-BY-4.0`** / **`CC-BY-3.0`** | **YES** | **YES (Mandatory)** — creator, title, license URL, changes indicated | None | **ALLOW — TIER 1 WITH ATTRIBUTION LEDGER** (`attributionRequired: true`, populate `attributionText` <= 500 chars) | HuBMAP HRA (`3DPX-020967`, `3DPX-021002`, `3DPX-020966`), NIH 3D CC-BY subset (`3DPX-023604`, `3DPX-021161`, `3DPX-023532`), Khronos (`ChronographWatch`, `BoomBox`, `AntiqueCamera`, `CommercialRefrigerator`, `GlamVelvetSofa`, `CarConcept`, `MosquitoInAmber`), Wellcome Collection CC-BY |
| **U.S. Federal Public Domain (NASA / NOAA / NARA / LOC)** | **CONDITIONAL YES** | Recommended (mandatory credit check for third-party contractor works) | None | **ALLOW FOR EDITORIAL / DOCUMENTARY ONLY — BLOCK FOR BRAND ENDORSEMENT ADS** | NASA 3D (`JWST`, `ISS`, `Earth`), NASA Image/Video Library, NOAA Photo Library, NARA federal records, LOC `"No Known Restrictions"` |
| **Stock Platform Licenses (Pexels / Unsplash / Pixabay)** | **YES** *(edited into video; no raw stock resale)* | **Website:** No. **API:** **YES** for Pexels & Unsplash (UTM links required by Unsplash!) | None | **ALLOW WITH NO-IDENTIFIABLE-PERSON / NO-TRADEMARK GUARD FOR ADS** | Pexels, Unsplash, Pixabay |
| **`CC-BY-SA-*`** (ShareAlike — incl. `CC-BY-SA-2.1-JP`, `CC-BY-SA-4.0`) | **CONFLICT** *(forces derivative video/mesh redistribution under CC-BY-SA)* | Yes | **HIGH — VIRAL COPYLEFT** | **HARD REJECT FOR PROPRIETARY COMMERCIAL VIDEO** | **BodyParts3D / Anatomography** (`CC-BY-SA-2.1-JP`), NIH `3DPX-003765` (`CC-BY-SA`), Wikimedia Commons CC-BY-SA files |
| **`CC-BY-NC-*`** / **`CC-BY-NC-SA-*`** | **NO** | Yes | Non-Commercial prohibition | **HARD REJECT** | Khronos **`DamagedHelmet`** (base model by `theblueturtle_` is `CC-BY-NC-4.0`), Sketchfab/NIH NC uploads |
| **Unverified UGC / Trademarked / Fair Use** | **NO** | Unknown | High litigation risk | **HARD REJECT** | Khronos **`CesiumMan`**, Sketchfab uploads lacking original creator verification, branded consumer-electronics ripoffs, Wikimedia Fair Use |

---

## 2. Deep-Dive Legal Traps Discovered During Research

### Trap 1 — Repository-Wide License Misconceptions
- **KhronosGroup `glTF-Sample-Assets`:** Although widely assumed to be open sample data, individual model folders have distinct licenses. Specifically, **`DamagedHelmet`** has a `CC-BY-NC-4.0` upstream base model and MUST be rejected for commercial video workflows.
- **NIH 3D (`3d.nih.gov`):** Hosts a mix of `CC0`, `CC-BY`, `CC-BY-SA`, `CC-BY-NC`, and Public Domain. Even within the same organ search (e.g., brain models), `3DPX-021161` is `CC-BY` while `3DPX-003765` is `CC-BY-SA`. Never ingest any `3DPX-*` file without checking its exact on-page badge.
- **Smithsonian, LOC, NARA, Wellcome, Prelinger:** All five institutions hold mixed collections containing both public-domain/CC0 items AND copyrighted/donor-restricted special holdings. Only items explicitly badged `CC0`, `PDM`, `CC-BY`, or verified federal-employee PD may be ingested.

### Trap 2 — Sketchfab Provenance Laundering (`BodyParts3D`)
- `BodyParts3D` (Database Center for Life Science, Japan) is licensed under **`CC BY-SA 2.1 Japan`**.
- Third-party uploaders on Sketchfab frequently convert and re-upload BodyParts3D anatomical meshes tagged erroneously as `CC0` or `CC-BY`. Under Creative Commons law, a downstream uploader cannot strip an upstream `ShareAlike` obligation.
- **Rule:** Prefer primary institutional medical sources (**HuBMAP HRA / Visible Human on NIH 3D**) over Sketchfab for all human anatomy. Reject any Sketchfab anatomical mesh unless original sculpting/CT provenance is independently proven.

### Trap 3 — NASA Commercial Endorsement & Insignia Restrictions (14 CFR 1221)
- NASA spacecraft 3D models and footage are free for documentary and educational storytelling, including commercial documentary distribution.
- However, **NASA identifiers ("meatball" insignia, "worm" logotype, official seal)** are protected under `14 CFR 1221`, and **NASA prohibits implied endorsement** ("NASA approved", "official NASA") in commercial advertising or product packaging. Identifiable NASA astronauts also retain right-of-publicity protections against commercial ad exploitation.
- **Rule:** Tag all NASA 3D models and NASA footage as `editorial-documentary-only` (exclude from Scenario B brand commercials unless cleared by NASA Office of Communications).

### Trap 4 — Free Stock Platforms Lack Model & Property Release Indemnification
- **Pexels, Unsplash, and Pixabay** permit commercial video editing, **but none provide legal indemnification**, and Unsplash/Pixabay explicitly state they cannot guarantee verified model or property releases for recognizable people, private buildings, or trademarks appearing in uploaded media.
- Additionally, using the **Unsplash API** or **Pexels API** inside an application triggers **mandatory visible attribution** (and Unsplash requires UTM referral URLs `?utm_source=<app>&utm_medium=referral`).
- **Rule:** For commercial product advertisements (Scenario B), restrict free stock photos/videos to non-identifiable hands/silhouettes, landscapes, and unbranded architectural/studio textures. If identifiable human talent is needed in paid ads, source from indemnified commercial stock or original shoots.

### Trap 5 — Existing Repository License Obligation Reminder (`mediabunny`)
- Separate from visual assets, note that Motion Studio's Browser WebM muxer dependency `mediabunny` is licensed under **MPL-2.0** (`MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md:119`) and remains subject to pre-release MPL-2.0 compliance review (`PHASE_12_RELEASE_READINESS.md`).

---

## 3. Mapping Provenance Strictly to `MotionGltfManifestEntry` (`motionGltfManifest.ts`)

Do NOT invent new fields in `motionGltfManifest.ts`. Every legal requirement above maps directly onto existing validated fields in `src/lib/motion/motionGltfManifest.ts:10–40, 128–180`:

| Existing Manifest Field | Exact Validation Rule in `motionGltfManifest.ts` | Required Population Standard for Curated Assets |
| :--- | :--- | :--- |
| `license.name` | String, `1–120` chars | Exact human-readable license name (e.g., `"CC0 1.0 Universal"`, `"Creative Commons Attribution 4.0 International"`). |
| `license.url` | Valid `https://` URL | Canonical HTTPS license deed URL (e.g., `https://creativecommons.org/publicdomain/zero/1.0/`, `https://creativecommons.org/licenses/by/4.0/`, `https://www.nasa.gov/nasa-brand-center/images-and-media/`). |
| `license.spdxId` | Required when `approved`; `/^[A-Za-z0-9.+-]{2,80}$/` | Exact SPDX ID: `CC0-1.0`, `CC-BY-4.0`, or `LicenseRef-NASA-Media-Guidelines` (validates cleanly against the live regex while explicitly signaling conditional NASA guidelines!). |
| `license.attributionRequired` | Boolean | `false` for `CC0-1.0`; `true` for `CC-BY-4.0` and `LicenseRef-NASA-Media-Guidelines`. |
| `license.attributionText` | Required if `attributionRequired: true`; max `500` chars | Exact creator + title + license + source citation (e.g., `"ChronographWatch by Eric Chadwick / Darmstadt Graphics Group & graphiccompressor (CC-BY-4.0), via KhronosGroup/glTF-Sample-Assets"`). |
| `license.sourceUrl` | Required when `approved`; valid `https://` URL | Exact individual asset page URL (e.g., `https://polyhaven.com/a/camera_01`, `https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ChronographWatch`). |
| `license.sourceRevision` | Required when `approved`; **`/^[A-Fa-f0-9]{7,64}$/`** | **Git repos (Khronos / NASA GitHub):** 40-char Git commit SHA. **Non-Git portals (Poly Haven / NIH 3D / Smithsonian / HuBMAP):** 64-char SHA-256 hex digest of the downloaded `.glb` binary (or Poly Haven 32-char MD5 `files_hash`). |
| `license.retrievedAt` | Required when `approved`; strict UTC ISO-8601 (`...Z`) | Exact UTC timestamp when binary was fetched into controlled storage. |
| `license.author` | Required when `approved`; `1–160` chars | Exact creator/institution from the individual model's record (`"Poly Haven"`, `"HuBMAP Human Reference Atlas / NIH 3D"`, etc.). |
| `reviewStatus` | `'pending' \| 'approved' \| 'rejected'` | **MUST stay `'pending'`** until binary download, license audit, bounds/memory verification, and human visual inspection pass; only then set `'approved'` with `reviewedBy` & `reviewedAt`. |

---

## 4. Open / Unresolved Licensing Questions Requiring Verification Before Ingestion

1. **NIH 3D `3DPX-023373` (Human Kidney Model 3D):** Search snippets confirmed `.glb` availability and macro/micro cortex-nephron-glomerulus geometry, but did NOT return the exact CC license badge (`CC-BY` vs `CC-BY-NC` vs `CC-BY-SA`). **Action:** Engineering/legal reviewer MUST inspect `https://3d.nih.gov` record `3DPX-023373` directly before downloading; reject if `NC` or `SA`.
2. **Exact CC-BY Version on NIH 3D Records (`3DPX-023604`, `3DPX-021161`, `3DPX-023532`):** Confirmed `CC-BY` in search results, but confirm exact version (`CC-BY-4.0` vs `CC-BY-3.0`) and named individual author strings on each `3d.nih.gov` record page before populating `license.spdxId` and `license.author`.
3. **Khronos `BarramundiFish` & `IridescenceLamp` Exact Folder `README.md`:** Verify exact author credit lines and SPDX version at the pinned Git commit SHA before adding to Wave 2+.
4. **End-Credit Export Automation for `CC-BY-4.0` Assets:** Currently `motionGltfManifest.ts` stores `license.attributionRequired` and `license.attributionText`, but Motion Studio does not yet auto-generate a downloadable credits ledger / optional end-card for exported videos containing `CC-BY-4.0` models. Engineering should expose an exportable attribution summary whenever any `attributionRequired: true` asset is rendered in a project.
5. **NASA Commercial Ad Guard:** Because `MotionGltfManifestEntry` has no `editorialOnly` boolean flag, confirm whether engineering will keep NASA models restricted to documentary/editorial presets via AI Director prompt rules or a registry metadata tag before promoting NASA `.glb` assets to `aiSelectable: true`.
