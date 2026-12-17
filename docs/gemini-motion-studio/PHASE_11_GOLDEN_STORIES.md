# Phase 11 — 12-Genre Golden Story Acceptance Suite

**Design Mandate:**
- Cover **12 distinct genres** (exceeding the `>= 10` minimum).
- Anchor wherever possible in **real existing stories** from `src/lib/motion/motionStoryCatalog.ts` (20 curated stories — **scripts, narration, timing, and audio/subtitle sync are strictly READ-ONLY and never modified**), the **Biafran War benchmark**, the **Kidney Bio-Filter benchmark**, and the **6 existing `motionGoldenVideoFixtures.ts` parity fixtures**.
- Every golden story tests BOTH **`9:16` (1080×1920 Reels/TikTok)** and **`16:9` (1280×720 or 1920×1080)** unless scoped specifically.

---

## Golden Suite Master Matrix (12 Distinct Genres)

| ID | Genre | Story Source & Exact Live Reference | Target Formats | Primary Stress Tests | Current Status (17 Dec 2026) |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **GS-01** | **Historical Documentary** | *The Biafran War — Voices Behind the Blockade* (benchmark from `MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`) | `16:9` & `9:16` | Zero fake telemetry (`DEF-003`), human cast (`DEF-007`), audio stream presence (`DEF-002`), anti-repetition (`DEF-008`) | **Pending Re-Run After P3-001 & Phase 9 Fixes** |
| **GS-02** | **Healthcare & Consumer Pricing** | Existing curated `story-01-same-medicine-different-prices` (*The Same Medicine. Different Prices.*) | `9:16` & `16:9` | Minimal white studio clarity, `9:16` vertical stacked comparison (`DEF-017`), Careflux human pharmacist grounding | **Baseline Exists (Needs P3-001 + Visual Review)** |
| **GS-03** | **Pharmacy Operations & Choreography** | Existing curated `story-02-phone-tap-to-pharmacy-counter` + `story-04-work-behind-pharmacy-shelf` (extends existing `motionGoldenVideoFixtures.ts` paired & 3-person choreography) | `9:16` & `16:9` | Paired `hand-over` palm layering, 3-person collaboration portrait `2700ms` magnifier recovery (`DEF-014`), character identity lock | **6 Choreography Fixtures SSIM > 0.95 (Portrait `2700ms` Polish Open)** |
| **GS-04** | **Science & Medical Anatomy** | *The Silent Bio-Filter: How Kidneys Cleanse Blood* (benchmark from `MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md`) | `16:9` & `9:16` | Mediabunny WebCodecs VP9 cadence (`DEF-012`), clinical cutaway readability, macro-to-micro `zoom-cut`, 3D `medical-molecule` | **Mediabunny Code Landed (`ffprobe` Cadence Sign-Off Pending)** |
| **GS-05** | **Product Showcase (Native 3D)** | *Acoustic Clarity — Over-Ear Studio Headphones* (extends existing `product-headphones-over-ear` `product-turntable` golden fixture) | `9:16` & `16:9` | Deterministic 3D turntable with pause, `soft-product` lighting, 360° frame review, 2D WebGL fallback (`DEF-015`), zero text overlap | **Turntable Fixture SSIM > 0.95 (Full Rotation + 2D Fallback Review Open)** |
| **GS-06** | **Civic Education & Fairplay Quiz** | Existing curated `story-07-question-clock-decision` (*The Question. The Clock. The Decision.*) | `9:16` & `16:9` | Legacy style alias resolution (`DEF-013`), countdown tension pacing, bright/crisp readability, clean presenter staging | **Baseline Exists (Needs Style Alias Verification)** |
| **GS-07** | **Aerospace & Physics** | Existing curated `story-15-why-airplane-doesnt-fall` (*Why Doesn't an Airplane Fall Out of the Sky?*) | `16:9` & `9:16` | Directional streamline physics, cutaway clarity, zero invented numbers, aviation realism | **Baseline Exists (Needs Tier-1 `aero-wing-airfoil` + Review)** |
| **GS-08** | **Clean Energy & Climate** | Existing curated `story-19-can-sunshine-power-city-after-dark` (*Can Sunshine Power a City After Dark?*) | `9:16` & `16:9` | Day-to-dusk-to-night luminance shift with unbroken caption contrast, 3D `industrial-turbine` + solar/battery narrative | **Baseline Exists (Needs P3-001 + Contrast Transition Check)** |
| **GS-09** | **Cybersecurity & Noir Suspense** | Existing curated `story-17-fake-message-steals-password` (*How Does a Fake Message Steal a Password?*) | `9:16` & `16:9` | `anime-noir-typography` high-contrast dark readability, 3D `product-phone`, `flash-flare` restraint, clear mechanism without hacker clichés | **Baseline Exists (Needs Style Alias + Review)** |
| **GS-10** | **Urban Hydrology & Architecture** | Existing curated `story-16-where-does-rain-go` (*Where Does the Rain Go After It Hits the Street?*) | `9:16` & `16:9` | Vertical street-to-underground pedestal reveal, rain particle VP9 compression stability, `atmospheric-documentary` palette | **Baseline Exists (Needs Rain Cadence + Cutaway Review)** |
| **GS-11** | **Wildlife & Marine Ecology** | *Guardians of the Coral Reef* (Phase 9 Storyboard 5 — new wildlife benchmark) | `16:9` & `9:16` | `underwater-caustics` lighting rig, `animals` registry category (`DEF-011`), natural palette free of corporate/dark-atlas drift | **Proposed Benchmark (Ready After P3-001 & P3-002)** |
| **GS-12** | **Food, Circular Economy & Everyday Life** | Existing curated `story-20-yesterdays-food-tomorrows-energy` (*Can Yesterday's Food Become Tomorrow's Energy?*) | `9:16` & `16:9` | Warm culinary/domestic tone (`food-bowl`, `food-apple`, `food-bread`), seamless kitchen → bio-energy arc, playful character legibility | **Baseline Exists (Unblocked Immediately by P3-001)** |

---

## Detailed Acceptance Criteria Per Golden Story Group

### Group A — Existing Curated Stories (`GS-02`, `GS-03`, `GS-06`, `GS-07`, `GS-08`, `GS-09`, `GS-10`, `GS-12`)
- **Zero Script Regression:** Narration text, scene boundaries, and story structure from `src/lib/motion/motionStoryCatalog.ts` remain 100% intact.
- **Visual Transformation Proof:** When compiled/directed with `P3-001` unlocked and Phase 9/10 active, every story visibly uses domain-accurate assets (pharmacy/food/solar/weather/cyber) instead of falling back to the 22 legacy documentary icons.
- **Mobile `9:16` Reels Readiness:** Every story renders cleanly at `1080×1920` with zero clipped captions, zero Reels-chrome overlap (`y: 13%–79%`), and `>= 36 px` caption legibility.

### Group B — Historical & Scientific Benchmarks (`GS-01`, `GS-04`)
- **GS-01 (Biafran War):** Zero unexplained percentages (`31% → 94%` eliminated), zero generic depth-zone strata, `>= 50%` scenes featuring grounded human characters, verified audio stream (`streams.audio >= 1`), `overallDiversityScore >= 75`.
- **GS-04 (Kidney Bio-Filter):** Fresh `ffprobe` report on Mediabunny WebCodecs WebM and Server Chromium MP4 confirms smooth 30fps frame cadence (`max_frame_delta <= 50 ms`) and crisp anatomical clarity.

### Group C — Flagship 3D & Wildlife Benchmarks (`GS-05`, `GS-11`)
- **GS-05 (Headphones 3D):** Full rotation keyframes (`0°, 45°, 90°, 180°, 270°`) plus forced-no-WebGL 2D fallback inspected at `DPR 1 / 1.5 / 2` in `16:9` and `9:16`; clean pass required before flipping `product-headphones-over-ear` to `aiSelectable: true`.
- **GS-11 (Coral Reef Wildlife):** Zero dark-atlas/dossier leakage; calm underwater lighting readability; `animal-*` assets selectable directly via `'animals'` category.
