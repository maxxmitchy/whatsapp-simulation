# Phase 11 — Production Release Acceptance Scorecard

**Purpose:** Provide an objective, un-gameable go/no-go release gate for the 7-Day Production Readiness Milestone that **strictly separates automated test results from human visual sign-off**.

---

## 1. Two-Pillar Scoring Structure (Both Pillars Required to Ship)

A release candidate **FAILS** if either Pillar 1 OR Pillar 2 misses its minimum gate—high automated scores cannot compensate for visibly broken frames, and great screenshots cannot compensate for silent or frozen exports.

### Pillar 1 — Automated Technical & Pipeline Integrity Gates (Pass/Fail Binary)

| Gate ID | Metric | Mandatory Threshold | Verification Source | Current Baseline (17 Dec 2026) |
| :--- | :--- | :--- | :--- | :--- |
| **AUTO-01** | Unit, Registry & Fidelity Test Suite | `100%` pass, `0` skipped regressions on core director/registry tests | `npm test` / CI | Verified on `main` (needs new `P3-001` allowlist sync test) |
| **AUTO-02** | AI Allowlist ↔ Registry Parity | `100%` of `aiSelectable: true` 2D & 3D assets accepted by `server/motionAiDirector.ts` | `server/motionFidelity.test.ts` | **FAIL (`22/52` 2D hardcoded — `DEF-001`)** |
| **AUTO-03** | Preview / WebM / MP4 Visual Parity | Mean `SSIM > 0.95`, Worst Frame `SSIM > 0.90` across all golden parity fixtures | `motionGoldenVideoFixtures` CI | **PASS on 6 fixtures (CI #50153327609)** |
| **AUTO-04** | Export Audio Stream Integrity | `streams.audio >= 1`, RMS `> -40 dBFS`, A/V drift `<= 120 ms` on narrated exports | `ffprobe` E2E check | **OPEN (`DEF-002`)** |
| **AUTO-05** | Browser WebM Frame Cadence (VP9) | `max_frame_delta <= 1.5 / fps`, keyframe interval `<= 2.0 s` across `9:16` & `16:9` | `ffprobe` packet check | **PENDING VALIDATION (`DEF-012`)** |
| **AUTO-06** | Zero Blocking Visual QA Diagnostics | `0` `ASSET_RESOLUTION_FAILURE`, `0` `UNSUPPORTED_QUANTITATIVE_GRAPHIC`, `0` `CHARACTER_INTERACTION_INVALID` across 12 Golden Stories | `motionVisualQa.ts` | **OPEN (`DEF-003`)** |
| **AUTO-07** | Diversity Score Threshold | Mean `overallDiversityScore >= 75/100` (min `>= 70`) across 12 Golden Stories; pairwise 5-genre similarity `< 0.45` | `motionDiversityScorer.ts` (`PROPOSED`) | **NOT YET IMPLEMENTED** |
| **AUTO-08** | Zero Regression in Other Studios | WhatsApp Studio & all other studio routes pass E2E smoke tests with zero regressions | `e2e/studio.spec.ts` | **PASS (Must re-verify on release candidate)** |

---

## 2. Pillar 2 — Human Rendered-Frame Creative Quality Scorecard (100 Points Per Golden Story)

Evaluated by human visual review of rendered PNG keyframe strips (`16:9` + `9:16`) and playable exported MP4/WebM files across all **12 Golden Stories (`GS-01`–`GS-12`)**:

| Category | Max Points | Rubric Criteria (`1` = Broken, `5` = Broadcast-Ready) | Min Passing Score |
| :--- | :---: | :--- | :---: |
| **1. Story & Factual Truth** | **20** | Accurate depiction of prompt, zero fabricated metrics, zero script corruption, faithful emotional tone | `>= 17 / 20` |
| **2. Visual Identity & Genre Authenticity** | **15** | Distinct world palette/lighting matching the genre; zero generic dark-atlas template leakage | `>= 12 / 15` |
| **3. Subject & Character Realism** | **15** | Grounded human characters, clean anatomy/prop grip, consistent identity, crisp 3D silhouettes & floor shadows | `>= 12 / 15` |
| **4. Composition, Hierarchy & Mobile 9:16 Safety** | **15** | Zero text/focal collisions, Reels/TikTok safe zones (`y: 13%–79%`), crisp `720p` readability (`>= 7:1` captions) | `>= 13 / 15` |
| **5. Cinematography, Pacing & Motion Craft** | **15** | Intentional shot-scale rhythm, smooth easing, justified stillness holds, motivated transitions | `>= 12 / 15` |
| **6. Visual Diversity (Anti-Repetition)** | **10** | Fresh scene progression without visual fatigue while protecting entity/world continuity | `>= 8 / 10` |
| **7. Playback, Audio Sync & Render Polish** | **10** | Butter-smooth 30fps cadence, crisp audio/caption sync, clean preview/WebM/MP4 parity, graceful fallback | `>= 9 / 10` |
| **TOTAL CREATIVE QUALITY SCORE** | **100** | **Minimum Release Bar:** Every golden story `>= 80/100`, 12-story average `>= 85/100`, **0 P0 defects**, **0 unresolved P1 defects in release-blocking genres** | **`>= 80 / 100`** |

---

## 3. Golden Story Sign-Off Ledger (Live Release Tracking Template)

*Populated ONLY with real verified render evidence and real commit SHAs once engineering runs the release candidate builds—never pre-filled.*

| Story ID | Genre | `AUTO` Gates | `9:16` Frame Review | `16:9` Frame Review | Creative Score (`/100`) | P0/P1 Open | Reviewer & Commit SHA | Decision |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| `GS-01` | Historical Documentary (Biafran War) | Pending | Pending | Pending | `—` | `DEF-001/002/003/007` | *Unverified* | `HOLD` |
| `GS-02` | Healthcare / Consumer (`story-01`) | Pending | Pending | Pending | `—` | `DEF-001/006/017` | *Unverified* | `HOLD` |
| `GS-03` | Pharmacy Operations (`story-02/04`) | Partial (`SSIM`) | Partial | Partial | `—` | `DEF-014` | *Partial CI #50153327609* | `HOLD` |
| `GS-04` | Science / Medicine (Kidney Explainer) | Pending | Pending | Pending | `—` | `DEF-012` | *Unverified* | `HOLD` |
| `GS-05` | Product Showcase (Headphones 3D) | Partial (`SSIM`) | Partial | Partial | `—` | `DEF-015` | *Partial CI #50153327609* | `HOLD` |
| `GS-06` | Civic Education / Quiz (`story-07`) | Pending | Pending | Pending | `—` | `DEF-013` | *Unverified* | `HOLD` |
| `GS-07` | Aerospace / Physics (`story-15`) | Pending | Pending | Pending | `—` | `DEF-001` | *Unverified* | `HOLD` |
| `GS-08` | Clean Energy (`story-19`) | Pending | Pending | Pending | `—` | `DEF-001` | *Unverified* | `HOLD` |
| `GS-09` | Cybersecurity Noir (`story-17`) | Pending | Pending | Pending | `—` | `DEF-013` | *Unverified* | `HOLD` |
| `GS-10` | Urban Hydrology (`story-16`) | Pending | Pending | Pending | `—` | `DEF-001` | *Unverified* | `HOLD` |
| `GS-11` | Wildlife / Marine (Coral Reef) | Pending | Pending | Pending | `—` | `DEF-001/011` | *Unverified* | `HOLD` |
| `GS-12` | Food / Circular Economy (`story-20`) | Pending | Pending | Pending | `—` | `DEF-001` | *Unverified* | `HOLD` |

---

## 4. Honest Sign-Off Rules
1. **No Synthetic Approvals:** Never mark a row `PASS` based solely on code reading, unit tests, or SSIM without actually opening and inspecting the rendered PNGs and exported WebM/MP4.
2. **Scoped Rollout Option:** If at Day 7, `10/12` golden stories score `>= 85/100` with `0 P0` defects while 1–2 optional asset families (e.g., Phase 6 GLTF third-party binaries) remain `Experimental`, ship with those features strictly feature-flagged `aiSelectable: false` and honestly documented in `PHASE_12_RELEASE_READINESS.md`.
