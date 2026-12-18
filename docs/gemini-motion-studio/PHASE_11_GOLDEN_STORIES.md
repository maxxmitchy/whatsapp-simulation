# Phase 11 — 12-Genre Golden Story Acceptance Suite

**Design Mandate:**
- Cover **12 distinct genres** (exceeding the `>= 10` minimum).
- Anchor wherever possible in **real existing stories** from `src/lib/motion/motionStoryCatalog.ts` (20 curated stories — **scripts, narration, timing, and audio/subtitle sync are strictly READ-ONLY and never modified**), the **Biafran War benchmark**, the **Kidney Bio-Filter benchmark**, and the **6 existing `motionGoldenVideoFixtures.ts` parity fixtures**.
- Every golden story tests BOTH **`9:16`** (`720×1280` / `1080×1920`) and **`16:9`** (`1280×720` / `1920×1080`).
- **Honest Verification Policy:** All 12 golden stories remain **`HOLD` / Pending Visual Review** until real rendered PNG keyframe strips and playable WebM/MP4 exports are human-inspected on the release candidate.

---

## Golden Suite Master Matrix (12 Distinct Genres — Reconciled Against Live Code)

| ID | Genre | Story Source & Exact Live Reference | Target Formats | Primary Stress Tests | Verified Baseline Status (17 Dec 2026) |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **GS-01** | **History / Documentary** | *The Biafran War — Voices Behind the Blockade* (`docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`) | `16:9` & `9:16` | Zero fake telemetry (`DEF-003`), human cast (`DEF-007`), `48 kHz` audio stream presence (`DEF-002`), anti-repetition (`DEF-008`) | **HOLD — Needs Phase 9 provenance guard + audio fixture + human visual review** |
| **GS-02** | **Healthcare & Consumer Business** | Curated `story-01-same-medicine-different-prices` | `9:16` & `16:9` | Minimal white studio clarity, `9:16` stacked comparison (`DEF-017`), Careflux human pharmacist grounding | **HOLD — All 52 2D IDs now live in director; needs Tier 1 pharmacy assets + visual review** |
| **GS-03** | **Pharmacy Operations & Choreography** | Curated `story-02-phone-tap-to-pharmacy-counter` + `story-04-work-behind-pharmacy-shelf` (extends 4 character parity fixtures) | `9:16` & `16:9` | Paired `hand-over` palm layering, 3-person collaboration `2700ms` magnifier recovery (`DEF-014`), character identity lock | **HOLD — 4 character fixtures passed `>= 0.90` live CI gate (`0.9579–0.9672` in CI `50075751858`); portrait `2700ms` polish open** |
| **GS-04** | **Science & Medical Anatomy** | *The Silent Bio-Filter: How Kidneys Cleanse Blood* (`docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md`) | `16:9` & `9:16` | Mediabunny WebCodecs VP9 cadence (`DEF-012`), clinical cutaway readability, macro-to-micro `zoom-cut`, 3D `medical-molecule` | **HOLD — Mediabunny code landed; `ffprobe` packet cadence & human frame sign-off pending** |
| **GS-05** | **Product Marketing (Native 3D)** | *Acoustic Clarity — Over-Ear Studio Headphones* (extends `product-headphones-over-ear` `product-turntable` golden fixture) | `9:16` & `16:9` | Deterministic 3D turntable with pause, `soft-product` lighting, 360° frame review, 2D WebGL preview fallback (`DEF-015`), zero text overlap | **HOLD — Passed live CI parity (`>= 0.90`) on CI #2629 (`50153327609`); full rotation + no-WebGL preview review open before `aiSelectable: true`** |
| **GS-06** | **Instructional / Fairplay Quiz** | Curated `story-07-question-clock-decision` (QUIZARE) | `9:16` & `16:9` | QUIZARE domain guardrails (no webcam/mic surveillance), countdown pacing, bright/crisp readability, clean presenter staging | **HOLD — Needs visual review & Tier 1 `edu-quiz-timer-ring`** |
| **GS-07** | **Aerospace & Physics** | Curated `story-15-why-airplane-doesnt-fall` | `16:9` & `9:16` | Directional streamline physics, cutaway clarity, zero invented numbers, aviation realism | **HOLD — Needs Tier 1 `aero-wing-airfoil` + visual review** |
| **GS-08** | **Clean Energy & Nature** | Curated `story-19-can-sunshine-power-city-after-dark` | `9:16` & `16:9` | Day-to-dusk-to-night luminance shift with unbroken caption contrast, 3D `industrial-turbine` + solar/battery narrative | **HOLD — Needs Tier 1 solar/battery assets + contrast transition visual review** |
| **GS-09** | **Suspense & Cybersecurity** | Curated `story-17-fake-message-steals-password` | `9:16` & `16:9` | Resolves `recommendedStyleId: 'dark-noir-suspense'` → **`atmospheric-documentary`** via `MOTION_STYLE_COMPATIBILITY_ALIASES` (`motionStyles.ts:560`; `anime-noir-typography` only on explicit user style override); 3D `product-phone`; clear spoofed-URL mechanism | **HOLD — Needs Tier 1 `cyber-phishing-hook` + canonical style verification + visual review** |
| **GS-10** | **Urban Hydrology & Architecture** | Curated `story-16-where-does-rain-go` | `9:16` & `16:9` | Vertical street-to-underground pedestal reveal, rain particle VP9 compression stability, `atmospheric-documentary` palette | **HOLD — Needs Tier 1 `urban-storm-drain` + rain cadence visual review** |
| **GS-11** | **Wildlife & Marine Ecology** | *Guardians of the Coral Reef* (Phase 9 Storyboard 5) | `16:9` & `9:16` | `underwater-caustics` lighting rig, `animals` registry discovery (`P3-002`), natural palette free of dark-atlas drift | **HOLD — Proposed benchmark (needs `P3-002` + `animal-sea-turtle`/`nature-coral-reef` + visual review)** |
| **GS-12** | **Lifestyle & Circular Food Systems** | Curated `story-20-yesterdays-food-tomorrows-energy` | `9:16` & `16:9` | Warm culinary/domestic tone using live verified `food-bowl` & `food-apple` (plus proposed `food-cooking-pot` & `food-compost-digester`), playful character legibility | **HOLD — Verified `food-bowl`/`food-apple` now AI-selectable in live director; needs human visual review** |

---

## Detailed Acceptance Criteria Per Golden Story Group

### Group A — Existing Curated Stories (`GS-02`, `GS-03`, `GS-06`, `GS-07`, `GS-08`, `GS-09`, `GS-10`, `GS-12`)
- **Zero Script Regression:** Narration text, scene boundaries, and story structure from `src/lib/motion/motionStoryCatalog.ts` remain 100% read-only.
- **Visual Transformation Proof:** With live dynamic 52-asset AI director sync + Phase 3/7/9 upgrades, every story visibly uses domain-accurate assets instead of repeating legacy documentary icons.
- **Mobile `9:16` Safe-Zone Readiness:** Zero clipped captions, zero Reels/TikTok chrome overlap (`y: 13%–79%`, `x: 8%–86%`), crisp legibility at `720×1280` and `1080×1920`.

### Group B — Historical & Scientific Benchmarks (`GS-01`, `GS-04`)
- **GS-01 (Biafran War):** Zero invented percentages, zero generic depth-zone strata, `>= 50%` scenes featuring grounded human characters, verified `48 kHz` audio stream (`streams.audio >= 1`), `overallDiversityScore >= 75` (`PROPOSED THRESHOLD`).
- **GS-04 (Kidney Bio-Filter):** Fresh `ffprobe` report on Mediabunny WebCodecs WebM and Server Chromium MP4 confirms smooth 30fps cadence (`max_frame_delta <= 50 ms`, `PROPOSED THRESHOLD`) and crisp anatomical clarity.

### Group C — Flagship 3D & Wildlife Benchmarks (`GS-05`, `GS-11`)
- **GS-05 (Headphones 3D):** Full rotation keyframes (`0°, 45°, 90°, 180°, 270°`) plus forced-no-WebGL 2D preview fallback inspected at `DPR 1 / 1.5 / 2` in `16:9` and `9:16`; human pass required before setting `product-headphones-over-ear` to `aiSelectable: true` and adding it to `MotionThreePrimitiveEnum` (`motionAiTypes.ts:182–190`).
- **GS-11 (Coral Reef Wildlife):** Zero dark-atlas/dossier leakage; clean underwater legibility; `animal-*` assets discoverable via `'animals'` category (`P3-002`).
