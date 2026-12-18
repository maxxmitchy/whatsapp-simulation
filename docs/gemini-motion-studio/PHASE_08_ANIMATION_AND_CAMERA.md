# Phase 8 — Animation, Effects, Turntables & Cinematic Camera Direction

**Repository:** `maxxmitchy/whatsapp-simulation` (`main`)  
**Verified Live Engine Foundations (17 Dec 2026):**
- **Character Choreography:** `src/lib/motion/motionCharacterChoreography.ts` (17 poses: `idle`, `walk`, `run`, `sit`, `point`, `present`, `inspect`, `alert`, `carry`, `collaborate`, `react`, `celebrate`, `worry`, `relieved`, `determined`, `hand-over`, `interact`; 11 expressions; 7 props; paired `giver`/`receiver` `interactionGroupId` handoff; 3-person collaboration).
- **3D Deterministic Behaviors:** `src/lib/motion/motionThreeBehaviors.ts` (`orbit`, `float`, `rotate`, `pulse`, `path-follow`, `entrance`, `exit`, `explode`), already wired into `MotionAiVisualBeatSchema.threeAnimationBehaviors` (`src/lib/motion/motionAiProduction.test.ts:77–96`, `server/motionAiDirector.ts:956`).
- **3D Turntable & Camera Rig:** `src/lib/motion/motionThreeTurntable.ts` (`evaluateMotionThreeTurntable` accepting `axis`, `speed`, `easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'`, `startOffsetMs`, `durationMs`, `pauseAtMs`, `pauseDurationMs`, `paused`, `holdAtEnd`; `resolveMotionThreeCameraPose` accepting `framingPreset: 'auto' | 'portrait' | 'landscape' | 'close-up' | 'wide'`, `radius`, `targetYOffset`, `orbitEnabled`, `orbitSpeed`, `elevation`).
- **Beat Camera Actions:** `MotionAiVisualBeatSchema.cameraAction` (`push-in`, `pull-out`, `pan-left`, `pan-right`, `reframe-up`, `reframe-down`, `punch-in`, `settle`).
- **Transitions (12):** `none`, `fade`, `wipe-left`, `slide-up`, `zoom-cut`, `page-turn`, `flash-flare`, `iris-wipe`, `whip-pan`, `grid-zoom`, `match-dissolve`, `crossfade`.
- **Particles (13):** `rain`, `cash-bills`, `dust`, `data-nodes`, `parachutes`, `snow`, `dust-motes`, `bubbles`, `sparks`, `water-caustics`, `sonar-rings`, `smoke-plume`, `film-dust`.

---

## 1. Core Motion Philosophy: Purposeful Choreography Over Ambient Drift

1. **Every Movement Must Have Narrative Motivation:** Never move a camera, spin a 3D object, or trigger particles merely to "keep the screen moving." Every beat motion serves one of four verbs: **Establish** (reveal space/scale), **Act** (depict physical cause and effect), **Emphasize** (isolate detail or emotional turn), or **Connect** (bridge space, time, or concept).
2. **Respect Stillness & `holdJustification`:** Emotional testimony, historical artifacts, solemn facts, and closing takeaways require deliberate `settle` holds (`1.2–2.8 s`) with minimal breathing (`amp <= 0.15`) and explicit `holdJustification`.
3. **Rule of One Primary Mover Per Beat:** At any timestamp `t`, at most **one** hero movement commands visual attention; secondary environmental drift remains below `20%` of primary velocity.
4. **Organic Physics & Genre-Locked Easing:**
   - Entrances & camera reframes: cubic/quintic `ease-out` (`cubic-bezier(0.22, 1, 0.36, 1)`).
   - Continuous spatial travel & 3D turntables: `ease-in-out` for deliberate start/stop; `linear` strictly for seamless loops (orbital arc, ocean swell, conveyor).
   - Overshoot (`<= 4%`) is permitted ONLY in playful/cartoon or high-energy social hooks and **strictly forbidden (`0%`)** in medical, clinical, historical, and investigative documentaries.
5. **100% Frame-Rate-Independent Determinism:** Every animation evaluates strictly as a pure function of `(timeMs, durationMs, seed)` so Browser Preview, Browser WebM, and Server Chromium MP4 stay aligned (live CI parity gate: `overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82` in `e2e/motion-export-parity.spec.ts:222–239`; proposed Phase 11 tightening: `> 0.95` mean / `> 0.90` worst).

---

## 2. Complete Behavioral Vocabulary Coverage (Workstreams C1, C2 & C3)

### 2.1 Human Behavior Library (13 Core Behaviors → Live `characterPose` + Phase 8 Recipes)
| Behavior (C1) | Live Pose / Expression Basis | Paired Phase 8 Recipe (`PHASE_08_MOTION_RECIPES.md`) | Reduced-Motion Alternative |
| :--- | :--- | :--- | :--- |
| Walking | `walk` + grounded `stageBaselineY` | `rec-human-walk-in-settle` | Fade-in already stationed at destination (`idle`) |
| Running | `run` + forward lean | `rec-human-run-urgency` | Static forward-lean mid-stride keyframe with subtle `1.00 → 1.03` push |
| Talking | `present` / `collaborate` + gentle cadence | `rec-human-seated-dialogue`, `rec-human-present-callout` | Hold speaker pose with gentle expression shift only |
| Listening | `idle` / `sit` + attentive head tilt | `rec-human-turn-listen`, `rec-human-seated-dialogue` | Static attentive posture (`expression: 'focused'`) |
| Pointing | `point` synced `-80 ms` to callout | `rec-human-present-callout` | Hold `point` without arm swing; fade callout in |
| Explaining | `present` + open palm | `rec-human-present-callout`, `rec-human-group-collaborate` | Clean crossfade between diagram states |
| Reacting | `react` / `alert` / `worry` | `rec-human-emotional-turn` | Smooth `300 ms` expression crossfade with locked camera |
| Celebrating | `celebrate` / `relieved` | `rec-human-celebrate-relief` | Gentle posture settle + warm lighting lift (zero jump) |
| Thinking | `inspect` / `worry` + `curious`/`focused` | `rec-human-inspect-detail` | Static contemplative pose with subtle light-rim shift |
| Looking at objects | `inspect` + gaze vector to hero | `rec-human-inspect-detail` | Static oriented gaze + soft highlight ring on object |
| Interacting with objects | `interact` / `hand-over` / `carry` | `rec-human-parcel-handoff`, `rec-human-carry-task` | Two-frame clean crossfade (before exchange → after exchange) |
| Sitting / Standing | `sit` ↔ `idle` / `present` | `rec-human-seated-dialogue` | Clean cut across shot scale (`wide` → `medium`) |
| Turning | Horizontal facing flip + head lead | `rec-human-turn-listen` | Dissolve across `300 ms` from profile A to profile B |

### 2.2 Object & System Behavior Library (11 Core Behaviors → Live `motionThreeBehaviors.ts` + Phase 8 Recipes)
| Object Behavior (C2) | Live Engine Mapping | Paired Phase 8 Recipe (`PHASE_08_MOTION_RECIPES.md`) | Reduced-Motion Alternative |
| :--- | :--- | :--- | :--- |
| Entrance | `entrance` / `ease-out` opacity+scale | `rec-obj-card-deck-fan`, `rec-obj-price-contrast-balance` | Simple `350 ms` opacity fade-in (`scale: 1.0`) |
| Exit | `exit` / `ease-in` fade | `rec-obj-card-deck-fan` | Simple `300 ms` opacity fade-out |
| Highlight / Emphasis | `pulse` (bounded) + rim highlight | `rec-obj-price-contrast-balance`, `rec-obj-laser-scan-verify` | Static accent border + gentle dim of background layers |
| Rotation / Turntable | `rotate` / `evaluateMotionThreeTurntable` | `rec-obj-turntable-hero-pause` + Section 5 presets | Static hero 3/4 view (`paused: true`) + subtle specular shift |
| Exploded View | `explode` (`distance`, `speed`) | `rec-obj-exploded-cutaway` | Crossfade from assembled state to labeled exploded still |
| Assembly | Reverse `explode` / sequential layers | `rec-obj-exploded-cutaway` | Sequential opacity fade-in of layers (`0.5s` stagger) |
| Comparison Shift | Side-by-side / top-bottom `split` | `rec-obj-price-contrast-balance` | Locked split frame with accent highlight toggle |
| Callout Reveal | Progressive `revealProgress` | `rec-obj-data-counter-reveal`, `rec-obj-timeline-progression` | Direct fade-in of verified labels (no flying arrows) |
| Cutaway / Cross-Section | `cutawayStrata` + fluid/flow lines | `rec-obj-exploded-cutaway`, `rec-obj-fluid-airfoil-flow` | Static cutaway strata with subtle color-band emphasis |
| Data Motion | `chartData` / `metricFrom → metricTo` | `rec-obj-data-counter-reveal`, `rec-obj-signal-packet-route` | Direct fade-in of verified values/bars without bounce |
| Subtle Idle Life | `float` (low amp) / deterministic phase | `rec-env-kitchen-steam-warmth`, `rec-env-canopy-breeze` | Completely static hero (`amp: 0`) |

### 2.3 Camera & Shot Language (13 Shot Types — Workstream C3)
| Shot Type (C3) | Live `shotType` / `cameraAction` Mapping | Visual Role & Aspect-Ratio Adaptation (`16:9` vs `9:16`) |
| :--- | :--- | :--- |
| Establishing Wide | `wide` + `push-in` / `settle` | Anchors world & horizon; `9:16` centers vertical focal landmark |
| Medium Shot | `medium` + `settle` / `reframe` | Waist-up human storytelling; `9:16` leaves lower `21%` chrome-free |
| Close-Up | `close-up` + `push-in` / `settle` | Expression or signature product detail; clears top header band |
| Detail Insert | `insert` + `punch-in` | Blister pack, barcode, QR matrix, radio dial, price tag |
| Over-the-Shoulder | `medium` + foreground silhouette (`fore` plane) | Dialogue/screen/counter inspection (`rec-cam-over-the-shoulder`) |
| Split Comparison | `split` + `settle` | Left/Right in `16:9`; Top/Bottom stacked cleanly in `9:16` |
| Diagram Framing | `overhead` / `wide` + locked `settle` | Airfoil, nephron, map corridor, timeline (`rec-cam-diagram-framing`) |
| Slow Push-In | `push-in` (`1.00 → 1.09`) | Escalation & intimacy (`rec-cam-establish-slow-push`) |
| Slow Pull-Out | `pull-out` (`1.10 → 1.00`) | Emotional release & context reveal (`rec-cam-solemn-pull-out-finale`) |
| Horizontal Pan | `pan-left` / `pan-right` (`<= 12% w/s`) | Cause→effect or market/shelf reveal (`rec-cam-lateral-dolly-reveal`) |
| Vertical Tilt / Pedestal | `reframe-up` / `reframe-down` | Above-ground to underground culvert (`rec-cam-vertical-pedestal-reveal`) |
| Focal Reframe | `punch-in` / `reframe` on `focalAnchor` | Redirects viewer eye without jarring jump cut (`rec-cam-focal-punch-in`) |
| 3D Orbit Arc | `camera-orbit` (`resolveMotionThreeCameraPose`) | Smooth `±35°–75°` spatial showcase (`rec-cam-3d-orbit-hero`) |

---

## 3. Motivated Transition Selection Guide (12 Verified `MotionTransitionType` Values)

| Transition | Narrative Meaning | Ideal Genre Pairing | Avoid When |
| :--- | :--- | :--- | :--- |
| `none` (Hard Cut) | Crisp rhythmic momentum, angle change | News, Investigative, Product, Sports, Suspense | Gentle memorial / bedtime |
| `match-dissolve` | Visual metaphor bridge (pill → molecule) | Science, Documentary, Brand | Cluttered unrelated frames |
| `crossfade` / `fade` | Time passage, reflective emotional breath | Historical, Biography, Nature | High-tempo social hooks |
| `zoom-cut` | Diving inside an organ, chip, or QR code | Medical, Science, Tech cutaway | Unrelated geography jumps |
| `whip-pan` | Energetic spatial jump or contrast | Travel, Lifestyle, Traffic, Entertainment | Solemn historical tragedy |
| `page-turn` | Archival documents, recipes, storybooks | History, Culinary, Instructional | Sleek 3D cybersecurity |
| `slide-up` | Clean editorial card/point progression | Business, Finance, Quizare | Continuous 3D environments |
| `wipe-left` | Before/after chronological shift | Clean energy day→night, Comparison | Unrelated interior cuts |
| `grid-zoom` | Expanding from one unit to full network | Infrastructure, Logistics, Community | Single-character intimate beat |
| `iris-wipe` | Playful spotlight or vintage archival focus | Children's, Retro history | Modern studio product film |
| `flash-flare` | Lightning, shutter, cyber breach hook | Cybersecurity, Thriller, Breaking news | Calm medical / wellness |

---

## 4. Audio-Visual Beat Synchronization Standards

1. **Anticipatory Visual Lead (`-120 ms` to `0 ms`):** Trigger visual transitions/entrances `60–120 ms` ahead of spoken emphasis or SFX peak (`stamp-thud`, `bass-hit`, `chime`).
2. **Caption Chunk Readability Ceiling:** Never flash `onScreenText` or `captionChunk` for `< 1,200 ms` (matches `SHORT_TEXT_DURATION` in `motionVisualQa.ts`); target `<= 16 chars/second` in `9:16`.
3. **SFX Restraint:** Maximum **1 foreground SFX cue per beat**; never fire `whoosh` on every subtitle chunk.

---

## 5. Six Dedicated 3D Turntable Creative Presets (Workstream C5)

All 6 creative presets map **directly onto the existing `MotionThreeTurntableConfig` + `MotionThreeCameraConfig` API** in `src/lib/motion/motionThreeTurntable.ts` (zero new turntable implementation required):

| Preset ID (`PROPOSED`) | Use Case / Ideal 3D Assets | Exact `evaluateMotionThreeTurntable` Parameters | Exact `resolveMotionThreeCameraPose` Parameters | Lighting Rig (`MotionThreeLightingPreset`) | Reduced-Motion Alternative |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`tt-hero-showcase`** | Flagship consumer product reveal (`product-headphones-over-ear`, `product-phone`, `camera-lens`) | `{ axis: 'y', speed: 0.65, easing: 'ease-in-out', startOffsetMs: 250, durationMs: 4200, pauseAtMs: 1800, pauseDurationMs: 1100, holdAtEnd: true }` | `{ framingPreset: 'auto', orbitEnabled: false, targetYOffset: 0 }` (`portrait` in `9:16`) | `soft-product` | `paused: true`, static 3/4 hero angle with `0.5s` fade-in |
| **`tt-exploded-inspection`** | Engineering / medical teardown (`silicon-wafer`, `medical-molecule`, `industrial-turbine`) | `{ axis: 'y', speed: 0.45, easing: 'ease-in-out', startOffsetMs: 0, durationMs: 4800, pauseAtMs: 2000, pauseDurationMs: 1400, holdAtEnd: true }` + `explode` beat behavior during pause | `{ framingPreset: 'close-up', orbitEnabled: false, targetYOffset: 0.05 }` | `scientific-clinical` / `cool-tech` | `paused: true`, crossfade from assembled to exploded still |
| **`tt-dramatic-orbit`** | Monumental / space / mystery (`orbital-satellite`, `architectural-monument`, `globe`) | `{ axis: 'y', speed: 0.28, easing: 'linear', startOffsetMs: 0 }` | `{ framingPreset: 'wide', orbitEnabled: true, orbitSpeed: 0.28, elevation: 1.4, targetYOffset: -0.1 }` | `dramatic-noir` / `cool-tech` | `orbitEnabled: false`, `paused: true`, locked dramatic 3/4 hero |
| **`tt-minimal-pedestal`** | Clean studio editorial comparison (`product-box`, `product-phone`, `prism`) | `{ axis: 'y', speed: 0.40, easing: 'ease-out', startOffsetMs: 200, durationMs: 3000, holdAtEnd: true }` | `{ framingPreset: 'landscape', orbitEnabled: false, targetYOffset: 0.08 }` (`portrait` in `9:16`) | `studio` | `paused: true`, static clean centered studio plinth |
| **`tt-data-monolith`** | Corporate / finance / tech telemetry (`data-towers`, `cube-cluster`, `orbital-node`) | `{ axis: 'y', speed: 0.32, easing: 'ease-in-out', startOffsetMs: 300, durationMs: 3600, holdAtEnd: true }` | `{ framingPreset: 'auto', orbitEnabled: true, orbitSpeed: 0.18, elevation: 2.2, targetYOffset: 0 }` | `cool-tech` / `architectural-daylight` | `orbitEnabled: false`, `paused: true`, gentle elevation framing |
| **`tt-warm-artifact`** | Documentary / heritage / travel (`terrain-map`, `architectural-monument`) | `{ axis: 'y', speed: 0.25, easing: 'ease-in-out', startOffsetMs: 400, durationMs: 4600, pauseAtMs: 2200, pauseDurationMs: 1000, holdAtEnd: true }` | `{ framingPreset: 'wide', orbitEnabled: false, targetYOffset: -0.05 }` | `editorial-warm` / `sunset-nature` | `paused: true`, static documentary 3/4 view |

---

## 6. Complete Engineering Handoff Contract (Phase 8)

- **Problem Statement:** Beat camera actions, 3D turntable configs, character choreography, and environment parallax currently operate as separate low-level fields without unified creative recipe presets, focal-anchor zoom targeting, or a reduced-motion compile flag.
- **Current Capability:** `motionCharacterChoreography.ts`, `motionThreeBehaviors.ts`, `motionThreeTurntable.ts`, and `MotionAiVisualBeatSchema.threeAnimationBehaviors` (`motionAiProduction.test.ts:77–96`) already execute deterministically from project timeline `timeMs`.
- **Exact Limitation:** `push-in`/`punch-in` always zooms toward canvas center `(0.5, 0.5)` instead of an explicit subject `focalAnchor`; `drawEnvironmentLayer` ignores `depthPlane`; no reusable recipe catalog or reduced-motion toggle compiles creative intent consistently.
- **Proposed Improvement:**
  1. Add a lightweight declarative **`src/lib/motion/motionRecipes.ts`** mapper compiling named `rec-*` and `tt-*` preset IDs directly into existing keyframes, `MotionThreeTurntableConfig`, `MotionThreeAnimationBehavior[]`, and parallax multipliers (zero new renderer).
  2. Add optional `focalAnchor?: { x: number; y: number }` and `reducedMotion?: boolean` on storyboard/beat compilation so camera zooms lock onto faces/details and reduced-motion exports automatically apply the accessible fallbacks defined above.
  3. Couple `MotionEnvironmentConfig.depthPlane` (`far: 0.15×`, `mid: 0.55×`, `fore: 1.18×`) to scene camera evaluation in `motionCanvasEngine.ts`.
- **Affected Files:** `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/motionNativePrimitives.ts`, `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/motionThreeTurntable.ts` (consumed as-is), new `src/lib/motion/motionRecipes.ts` (proposed).
- **Dependencies:** Shares `depthPlane` wiring with Phase 7; consumes `motionThreeTurntable.ts` and `motionThreeBehaviors.ts` without modifying their public contracts.
- **Backward Compatibility:** Strictly additive; scenes without `recipeId`, `focalAnchor`, or `reducedMotion` compile identically to today.
- **Performance Implications (Target Design Estimate — Unmeasured):** Pure arithmetic timeline interpolation (`< 0.05 ms/frame` target estimate); zero allocations inside frame loops.
- **Security / Licensing:** Pure first-party deterministic math; zero external packages.
- **Regression Tests Required:** Deterministic timestamp tests at `0 ms`, `50%`, and `100%` for core recipes + reduced-motion snapshot assertions + Preview/WebM/MP4 SSIM parity across `rec-cam-establish-slow-push`, `tt-hero-showcase`, and `rec-human-parcel-handoff`.
- **Visual Acceptance Criteria:** Human review of rendered clips confirms smooth easing (no robotic linear slides), zero foot-sliding, zero focal clipping on `focalAnchor` punch-ins, and calm legibility in `reducedMotion` mode.
- **Priority:** **P1** | **Estimated Complexity:** **Medium (M)**.
