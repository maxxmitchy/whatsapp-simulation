# Phase 11 — Production Release Acceptance Scorecard

**Purpose:** Provide an objective, un-gameable go/no-go release gate separating **Automated Technical Acceptance** from **Creative Human Visual Acceptance**.  
**Threshold Disclosure:** Live enforced CI gates are explicitly tagged **`[LIVE CI GATE]`**; new or tightened release targets are explicitly tagged **`[PROPOSED THRESHOLD]`**.

---

## 1. Two-Pillar Scoring Structure (Both Pillars Required to Ship)

A release candidate **FAILS** if either Pillar 1 OR Pillar 2 misses its mandatory bar—green unit tests and SSIM cannot compensate for visually broken frames, and great screenshots cannot compensate for silent or frozen exports.

### Pillar 1 — Automated Technical & Pipeline Integrity Gates (Pass/Fail Binary)

| Gate ID | Metric | Threshold (Live vs Proposed) | Verification Source | Live Codebase Status (17 Dec 2026) |
| :--- | :--- | :--- | :--- | :--- |
| **AUTO-01** | Unit, Registry & Fidelity Test Suite | `100%` pass, `0` skipped regressions (`[LIVE CI GATE]`) | `npm test` / CI | Implemented; live CI run status (`#2643`) must be verified by release owner |
| **AUTO-02** | AI Allowlist ↔ Canonical Registry Parity | `100%` of `aiSelectable && status === 'available'` 2D (`52`) & 3D (`7` + `'globe-3d'` + `'none'`) synced (`[LIVE CI GATE]`) | `src/lib/motion/motionAiProduction.test.ts:52–75` | **IMPLEMENTED IN SOURCE** (`server/motionAiDirector.ts:129–145, 952`); verify green on live CI |
| **AUTO-03** | Preview / WebM / MP4 Visual Parity | **`[LIVE CI GATE]`:** `overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82`, 4-timestamp preview `>= 0.90`. **`[PROPOSED THRESHOLD]` tightening:** mean `> 0.95`, worst `> 0.90` | `e2e/motion-export-parity.spec.ts:221–240` | **PASS against live `>= 0.90` gate on 6 fixtures (CI #2629 / `50153327609`; `0.9579–0.9672` specifically logged on 4 character fixtures)** |
| **AUTO-04** | Export Audio Stream Integrity | `streams.audio >= 1` (`48 kHz` AAC MP4 / `48 kHz` Opus WebM), RMS `> -40 dBFS`, A/V drift `<= 120 ms` (`[PROPOSED THRESHOLD]`) | `ffprobe` on new narrated golden fixture (`PROPOSED`) | **OPEN (`DEF-002` — 6 current parity fixtures are silent; WebM fail-closed active-audio guard exists in `motionVideoExporter.ts:126–131`)** |
| **AUTO-05** | Browser WebM Frame Cadence (VP9) | `max(pkt_dts_delta) <= 1.5 / fps`, `keyFrameInterval <= 2.0 s` (`[PROPOSED THRESHOLD]`) | `ffprobe` packet check (`PROPOSED`) | **PENDING VALIDATION (`DEF-012` — `keyFrameInterval: 2` implemented in `motionVideoExporter.ts:205`)** |
| **AUTO-06** | Zero Blocking Visual QA Diagnostics | `0` `ASSET_RESOLUTION_FAILURE`, `0` `VISUAL_STAGNATION`, `0` `MISSING_BEAT_PROGRESSION` (`[LIVE]`) + `0` `UNSUPPORTED_QUANTITATIVE_GRAPHIC`, `0` `CHARACTER_INTERACTION_INVALID` (`[PROPOSED]`) | `src/lib/motion/motionVisualQa.ts` | **PARTIAL (`3` error codes live; `DEF-003` provenance guard pending Phase 9)** |
| **AUTO-07** | Diversity Score Threshold | Mean `overallDiversityScore >= 75/100` (min `>= 70`), 5-genre pairwise cosine `< 0.45` (`[PROPOSED THRESHOLD]`) | `motionDiversityScorer.ts` (`PROPOSED`) | **NOT YET IMPLEMENTED (Phase 10)** |
| **AUTO-08** | Bundle, Typecheck & Cross-Studio Regressions | `npm run typecheck`, `npm run build`, `npm run check:bundle`, `npm run test:e2e` green (`[LIVE CI GATE]`) | `.github/workflows/ci.yml` | **MUST RE-VERIFY ON RELEASE CANDIDATE** |

---

## 2. Pillar 2 — Human Rendered-Frame Creative Quality Scorecard (`100` Points Per Golden Story — `[PROPOSED THRESHOLD]`)

Evaluated strictly by human visual inspection of rendered PNG keyframe strips (`16:9` + `9:16`) and playable exported MP4/WebM files across all **12 Golden Stories (`GS-01`–`GS-12`)**:

| Category | Max Points | Rubric Criteria (`1` = Broken, `5` = Broadcast-Ready) | Proposed Min Passing Score |
| :--- | :---: | :--- | :---: |
| **1. Story & Factual Truth** | **20** | Accurate depiction of prompt, zero fabricated metrics, zero script corruption, domain guardrails honored | `>= 17 / 20` |
| **2. Visual Identity & Genre Authenticity** | **15** | Distinct world palette/lighting matching 1 of 24 genres; zero generic dark-atlas template leakage | `>= 12 / 15` |
| **3. Subject & Character Realism** | **15** | Grounded characters, clean anatomy/prop grip, consistent identity, crisp silhouettes & contact shadows | `>= 12 / 15` |
| **4. Composition, Hierarchy & Mobile 9:16 Safety** | **15** | Zero text/focal collisions, Reels/TikTok safe zones (`y: 13%–79%`), crisp `720p` readability (`>= 7:1` captions) | `>= 13 / 15` |
| **5. Cinematography, Pacing & Motion Craft** | **15** | Intentional shot-scale rhythm, smooth easing, justified stillness holds, motivated transitions | `>= 12 / 15` |
| **6. Visual Diversity (Anti-Repetition)** | **10** | Fresh scene progression without fatigue while protecting entity/world continuity | `>= 8 / 10` |
| **7. Playback, Audio Sync & Render Polish** | **10** | Smooth 30fps cadence, `48 kHz` audio/caption sync, preview/WebM/MP4 parity, fail-closed WebGL integrity | `>= 9 / 10` |
| **TOTAL CREATIVE QUALITY SCORE** | **100** | **Proposed Release Bar:** Every golden story `>= 80/100`, 12-story average `>= 85/100`, **0 P0 defects**, **0 unresolved P1 defects in release-blocking genres** | **`>= 80 / 100`** |

---

## 3. Golden Story Sign-Off Ledger (Live Release Tracking Template)

*Populated ONLY with real verified render evidence and real commit SHAs after engineering runs the release candidate builds—never pre-filled.*

| Story ID | Genre | `AUTO` Gates | `9:16` Frame Review | `16:9` Frame Review | Creative Score (`/100`) | Open Items | Reviewer & Commit SHA | Decision |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| `GS-01` | History / Documentary (Biafran War) | Pending | Pending | Pending | `—` | `DEF-002/003/007/008` | *Unverified* | **`HOLD`** |
| `GS-02` | Healthcare / Business (`story-01`) | Pending | Pending | Pending | `—` | `DEF-006/017`, Tier 1 assets | *Unverified* | **`HOLD`** |
| `GS-03` | Pharmacy Operations (`story-02/04`) | Partial (`>=0.90` SSIM) | Partial | Partial | `—` | `DEF-014` (`2700ms` polish) | *Partial CI #50153327609* | **`HOLD`** |
| `GS-04` | Science / Medicine (Kidney Bio-Filter) | Pending | Pending | Pending | `—` | `DEF-012` (`ffprobe` cadence) | *Unverified* | **`HOLD`** |
| `GS-05` | Product Marketing (Headphones 3D) | Partial (`>=0.90` SSIM) | Partial | Partial | `—` | `DEF-015` (360° + fallback review) | *Partial CI #50153327609* | **`HOLD`** |
| `GS-06` | Instructional / Quiz (`story-07`) | Pending | Pending | Pending | `—` | Tier 1 timer, visual review | *Unverified* | **`HOLD`** |
| `GS-07` | Aerospace / Physics (`story-15`) | Pending | Pending | Pending | `—` | Tier 1 airfoil, visual review | *Unverified* | **`HOLD`** |
| `GS-08` | Clean Energy (`story-19`) | Pending | Pending | Pending | `—` | Tier 1 solar/battery, contrast | *Unverified* | **`HOLD`** |
| `GS-09` | Suspense / Cyber (`story-17`) | Pending | Pending | Pending | `—` | `DEF-013`, Tier 1 phishing | *Unverified* | **`HOLD`** |
| `GS-10` | Urban Hydrology (`story-16`) | Pending | Pending | Pending | `—` | Tier 1 drain, rain cadence | *Unverified* | **`HOLD`** |
| `GS-11` | Wildlife / Marine (Coral Reef) | Pending | Pending | Pending | `—` | `P3-002`, marine 2D assets | *Unverified* | **`HOLD`** |
| `GS-12` | Lifestyle / Food (`story-20`) | Pending | Pending | Pending | `—` | Human visual review | *Unverified* | **`HOLD`** |

---

## 4. Honest Sign-Off Rules
1. **No Synthetic Approvals:** Never mark any row `PASS` based solely on code reading, unit tests, or SSIM without opening and inspecting rendered PNG keyframe strips and playable WebM/MP4 exports.
2. **Scoped Rollout Option:** Any unverified asset family (e.g., Phase 6 third-party GLTF binaries or `product-headphones-over-ear` before full rotation review) MUST remain strictly `aiSelectable: false` and documented transparently in `PHASE_12_RELEASE_READINESS.md`.
