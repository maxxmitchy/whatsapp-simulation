# Phase 8 — Animation, Effects & Cinematic Camera Direction

**Existing Engine Foundations Verified on `main` (17 Dec 2026):**
- **Character Choreography:** `src/lib/motion/motionCharacterChoreography.ts` (17 poses, 11 expressions, 7 props, paired `giver`/`receiver` `interactionGroupId` handoff, 3-person collaboration).
- **3D Deterministic Behaviors:** `src/lib/motion/motionThreeBehaviors.ts` (`orbit`, `float`, `rotate`, `pulse`, `path-follow`, `entrance`, `exit`, `explode`).
- **3D Turntable & Camera Rig:** `src/lib/motion/motionThreeTurntable.ts` (`evaluateMotionThreeTurntable` with `axis`, `speed`, `easing`, `startOffsetMs`, `pauseAtMs`, `pauseDurationMs`, `paused`, `holdAtEnd` + `resolveMotionThreeCameraPose` with `framingPreset: auto | portrait | landscape | close-up | wide`).
- **Beat Camera Actions:** `MotionAiVisualBeatSchema.cameraAction` (`push-in`, `pull-out`, `pan-left`, `pan-right`, `reframe-up`, `reframe-down`, `punch-in`, `settle`).
- **Transitions (12):** `none`, `fade`, `wipe-left`, `slide-up`, `zoom-cut`, `page-turn`, `flash-flare`, `iris-wipe`, `whip-pan`, `grid-zoom`, `match-dissolve`, `crossfade`.
- **Particles (13):** `rain`, `cash-bills`, `dust`, `data-nodes`, `parachutes`, `snow`, `dust-motes`, `bubbles`, `sparks`, `water-caustics`, `sonar-rings`, `smoke-plume`, `film-dust`.

---

## 1. Core Motion Philosophy: Purposeful Choreography Over Ambient Drift

Motion Studio videos currently risk feeling mechanical when every beat applies a uniform slow zoom (`push-in`) while static cards slide in from the edge. Professional film direction obeys five non-negotiable rules:

1. **Every Movement Must Have Narrative Motivation:** Never move a camera, spin a 3D object, or trigger particles merely to "keep the screen moving." Motion must answer one of four story verbs: **Establish** (reveal space/scale), **Act** (show physical cause and effect), **Emphasize** (isolate detail or emotional turn), or **Connect** (bridge space, time, or concept).
2. **Respect Stillness & `holdJustification`:** Stillness is a cinematic tool. Emotional testimony, historical photographs, solemn statistics, and punchline reveals require deliberate `settle` holds (`1.2–2.8 s`) with only subtle environmental life (`breathe` at `0.15` amplitude or `dust-motes`) so the viewer absorbs the narration.
3. **Rule of One Primary Mover Per Beat:** At any timestamp `t`, at most **one** hero motion (e.g., character handoff OR 3D cutaway explode OR camera push-in) commands visual attention. Secondary elements (environment drift, ambient particles, background sway) remain below `20%` of primary velocity.
4. **Easing Hierarchy (Organic Physics, Never Linear Robot Slides):**
   - **Entrances & Camera Reframes:** Cubic/Quintic ease-out (`cubic-bezier(0.22, 1, 0.36, 1)`) — decisive start, graceful settle.
   - **Continuous Spatial Travel & 3D Turntables:** `ease-in-out` for deliberate start/stop showcases; `linear` ONLY for seamless infinite background loops (scrolling sky, river shimmer, orbital sweep).
   - **Emotional / Impact Beats:** Slight anticipation (`80 ms`) + overshoot (`<= 4%` scale) reserved strictly for playful/cartoon or kinetic hooks; **strictly forbidden (`0%` overshoot)** in historical, medical, and investigative documentaries.
5. **100% Frame-Rate-Independent Determinism:** Every animation recipe must evaluate strictly as a pure function `f(timeMs, durationMs, seed)` so Browser Preview (`60fps`), Browser WebM (`30fps`), and Server Chromium MP4 (`24/30fps`) match within `SSIM > 0.95`.

---

## 2. Shot-Scale Rhythm & Camera Language

A scene sequence should breathe visually like an edited film—never three identical medium-centered shots in a row:

| Beat Position | Recommended Shot Scale (`shotType`) | Visual Role | Camera Energy |
| :--- | :--- | :--- | :--- |
| **Opening / World Establish** | `wide` or `overhead` | Anchor location, time of day, and human/object scale | Slow `push-in` (`1.00 → 1.07`) or steady `pan` |
| **Character / Action Core** | `medium` | Ground subject expression, gesture, or interpersonal exchange | Subtle `settle` or gentle `reframe` |
| **Mechanism / Evidence Reveal** | `close-up` or `insert` | Isolate product detail, blister pack, airfoil, barcode, or expression | Decisive `punch-in` or controlled `orbit` / `turntable` |
| **Comparison / Cause-Effect** | `split` | Show before/after, price contrast, or simultaneous events (top/bottom in `9:16`) | Locked frame (`settle`) so both halves compare cleanly |
| **Emotional / Story Payoff** | `wide` (`pull-out`) or intimate `close-up` | Release tension, show broader impact, or land final human note | Smooth `pull-out` (`1.08 → 1.00`) + deliberate `1.5s` hold |

### Shot-Scale Transition Rule
Never repeat the exact same `(shotType, cameraAction)` pair across more than **2 consecutive beats** unless explicitly justified by a `holdJustification` (e.g., uninterrupted monologue or continuous 360° product inspection).

---

## 3. Motivated Transition Selection Guide (12 Verified `MotionTransitionType` Values)

| Transition | Narrative Meaning | Ideal Genre Pairing | Avoid When |
| :--- | :--- | :--- | :--- |
| `none` (Hard Cut) | Crisp rhythmic momentum, dialogue cut, same-location angle change | Investigative, Product, News, Sports, Thriller | Gentle children's bedtime or solemn memorial |
| `match-dissolve` | Visual metaphor bridge (e.g., round pill → planet; eye → camera lens) | Science, Documentary, Brand film | Unrelated cluttered compositions |
| `crossfade` / `fade` | Passage of time, reflective emotional breath, act break | Historical, Human interest, Nature | Rapid high-energy Reels hooks |
| `zoom-cut` | Diving inside a system (human body → kidney nephron; phone → QR matrix) | Science, Tech cutaway, Medical | Unrelated geographic jumps |
| `whip-pan` | Fast spatial travel or energetic comparison between two places | Travel, Food, Lifestyle, Traffic, Youth explainers | Solemn historical tragedy |
| `page-turn` | Turning archival chapters, recipes, or illustrated storybook pages | Archival documentary, Children's storybook, Culinary | High-tech cybersecurity / 3D space |
| `slide-up` | New point/card ascending onto a clean editorial deck | Consumer finance, Quizare, Listicle explainers | Immersive 3D continuous worlds |
| `wipe-left` | Before/after chronological progression or side-by-side shift | Clean energy day→night, Traffic before→after | Two unrelated interiors |
| `grid-zoom` | Expanding from one person/unit to a whole network or city | Infrastructure, Community, Logistics | Single-character intimate beat |
| `iris-wipe` | Playful storybook spotlight or vintage archival focus | Children's, Retro history | Modern sleek product showcase |
| `flash-flare` | Lightning, camera shutter, security breach, high-impact hook | Cybersecurity, Thriller, Breaking news | Calm medical / wellness explainers |

---

## 4. Audio-Visual Beat Synchronization Standards

1. **Anticipatory Visual Lead (`-120 ms` to `0 ms`):** Start visual entrances/cuts `60–120 ms` ahead of a spoken emphasis word or SFX peak (`stamp-thud`, `bass-hit`, `chime`) so the eye registers the visual impact right on the audio transient.
2. **Caption Chunk Readability Ceiling:** Never flash `onScreenText` or `captionChunk` for less than `1,200 ms` (aligns with `SHORT_TEXT_DURATION` in `motionVisualQa.ts`), capping reading speed at `<= 16 characters/second` on mobile `9:16`.
3. **SFX Restraint:** Maximum **1 foreground SFX cue per beat** (`whoosh`, `paper-flip`, `chime`, `radar-ping`, `typewriter`, `stamp-thud`, `bass-hit`, `ambient-swell`); never stack repetitive `whoosh` cues on every subtitle change.

---

## 5. Engineering Handoff Specification (Phase 8)

- **Problem:** Camera actions and transitions are currently flat enum labels without parallax depth coupling, focal-anchor locks, or reusable recipe presets connecting character choreography, 3D turntable timing, and 2D motion curves.
- **Existing Capability:** `motionThreeBehaviors.ts`, `motionThreeTurntable.ts`, `motionCharacterChoreography.ts`, and `MotionAiVisualBeatSchema` already implement deterministic time evaluation.
- **Proposed Improvement:**
  1. Introduce a lightweight **`motionRecipes.ts`** preset resolver mapping named recipe IDs (from `PHASE_08_MOTION_RECIPES.md`) into existing deterministic keyframes, `MotionThreeTurntableConfig`, `MotionThreeAnimationBehavior[]`, and `MotionEnvironmentConfig` parallax multipliers—zero new rendering engine required.
  2. Couple `MotionEnvironmentConfig.depthPlane` (`far: 0.15×`, `mid: 0.55×`, `fore: 1.18×`) to scene camera pan/zoom in `motionCanvasEngine.ts`.
  3. Add optional `focalAnchor: { x: number; y: number }` on `MotionAiVisualBeatSchema` so `push-in` and `punch-in` zoom cleanly toward a character's face or hero prop rather than always zooming toward `(0.5, 0.5)`.
- **Relevant Files:** `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/motionThreeTurntable.ts`, new `src/lib/motion/motionRecipes.ts` (proposed).
- **Backward Compatibility:** Strictly additive; scenes omitting `recipeId` or `focalAnchor` compile identically to today.
- **Performance Implications:** Pure arithmetic interpolation (`< 0.05 ms/frame`).
- **Regression Tests Required:** Deterministic timestamp evaluation tests at `0ms`, `50%`, `100%` + Preview/WebM/MP4 SSIM parity check across 3 core recipes (`cam-push-anchor`, `obj-turntable-pause`, `human-parcel-handoff`).
- **Priority:** **P1** | **Estimated Complexity:** **Medium (M)**.
