# Phase 9 — Gemini Visual Director Architecture & Whole-Story Direction

**Existing Implementation Inspected:** `server/motionAiDirector.ts` (1,621 lines), `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/assetRegistry.ts`.  
**Mission:** Evolve Motion Studio's existing Gemini director from a scene-by-scene card/icon generator into a **story-first film production intelligence**—preserving user scripts, narration, timing, audio sync, and the existing hybrid renderer architecture.

---

## 1. Root Cause of Current Director Limitations (Verified in Live Code)

1. **Allowlist Chokepoint (`DEF-001` & `DEF-004`):** `server/motionAiDirector.ts` lines 128–141 hardcode only 22 of 52 2D illustrations and 8 3D primitives (using `'globe-3d'` instead of `'globe'`). Even when Gemini chooses a great Phase 3 asset (`person-doctor`, `food-bowl`, `animal-lion`), server normalization silently throws it away.
2. **Missing Whole-Story Pre-Direction Pass:** Gemini currently jumps straight to emitting scenes without first committing to a story-level visual bible (genre tone, cast continuity, hero props, palette progression, shot-scale cadence, and data-evidence rules).
3. **Unchecked Quantitative Fabrication (`DEF-003`):** Without explicit `dataProvenance` validation, Gemini defaults to `data-telemetry` dials and generic cutaway layers (`"Surface / Mid-Zone / Deep Zone / Peak"`) when it runs out of visual ideas—destroying documentary trust as seen in the Biafran War benchmark.
4. **Template Archetype Collapsing (`DEF-008`):** Without Phase 10 visual diversity feedback, Gemini repeatedly recycles `hero-hook → map-corridor → data-telemetry → cutaway-cross-section → cinematic-finale` across unrelated topics.

---

## 2. Five-Stage Film-Team Direction Pipeline (Single or Dual-Pass Inside Existing Endpoint)

Rather than building a slow multi-agent server orchestration that times out requests, execute a structured **Two-Phase Reasoning Protocol** inside `server/motionAiDirector.ts` (either single structured JSON output with `storyTreatment` emitted *before* `scenes[]` so autoregressive decoding conditions every scene on the bible, OR optional fast pre-pass for > 90s documentaries):

### Stage 1 — Screenwriter & Story Analyst (`storyTreatment`)
Before choosing a single asset or camera angle, Gemini analyzes the entire prompt/script and locks:
- **Primary Genre & Sub-Genre:** Selected from the 18 canonical Phase 9 genres (`PHASE_09_GENRE_PROMPTS.md`).
- **Emotional & Narrative Arc:** Act 1 (Hook / Context), Act 2 (Mechanism / Conflict / Escalation), Act 3 (Resolution / Human Impact / Payoff).
- **Human Presence Verdict (`requiresHumanCast: boolean`):** Automatically `true` whenever the story involves citizens, patients, workers, shoppers, students, historical communities, families, or creators. Prevents `HUMAN_STORY_WITHOUT_PEOPLE`.
- **Grounded Numeric Ledger (`verifiedNumbers[]`):** Extracts *only* explicit numbers, dates, or percentages actually present in the user's prompt or `sourceAccuracyNote`. **If `verifiedNumbers` is empty, numeric gauges, percentages, and quantitative bar charts are strictly prohibited.**

### Stage 2 — Production Designer (`worldBible` & `entityContinuityLedger`)
- Selects **1 primary style profile** (from the 11 verified `motionStyles.ts` IDs) + optional lighting/composition pairing (`motionSceneComposition.ts` + 11 verified lighting rigs).
- Defines **2–4 coherent recurring worlds** (never jumping randomly among 8 unrelated backgrounds in a 60-second video; contiguous beats in the same room/city share environment and time-of-day unless the script explicitly changes setting or time!).
- Locks **Named Entity Continuity:**
  - Every recurring character gets a persistent `characterId`, `identitySeed`, `wardrobe`, `hairStyle`, `primaryColor`, `secondaryColor`, and canonical profile alignment.
  - Every recurring hero object (e.g., the blue blister pack in `story-01`, the red headphones, the vintage radio) gets a persistent `objectId`, asset preset ID, and consistent accent color across scenes.

### Stage 3 — Cinematographer & Animation Director (`scenes[]` + `beats[]`)
- Assigns each scene a distinct **renderer modality mix** suited to the story beat:
  - **Character-led 2D/2.5D** for human emotion, dialogue, pharmacy/market exchanges, civic stories.
  - **Procedural 2D Illustration + Cutaway** for biological, mechanical, culinary, traffic, and hydrological mechanisms.
  - **Native Three.js 3D** for flagship hero products (`product-phone`, `product-headphones-over-ear` once promoted), spatial tech (`silicon-wafer`, `orbital-satellite`, `medical-molecule`, `industrial-turbine`), and globes.
  - **Geographic Map Corridor** ONLY when distance, route, or regional borders directly explain the narration.
- Enforces **Shot-Scale Rhythm** (`wide → medium → close-up/insert → split → wide pull-out`) and assigns concrete motion recipes (`PHASE_08_MOTION_RECIPES.md`) + `focalAnchor` + `holdJustification` where stillness serves the story.
- Selects **Motivated Transitions** from the 12 verified `MotionTransitionType` values (never random `wipe-left` spam).

### Stage 4 — Script Supervisor & Diversity Gate (Deterministic Post-Generation Validation)
Executed synchronously in TypeScript inside `server/motionAiDirector.ts` right after Gemini returns JSON:
1. **Dynamic Registry Validation:** Validate every `illustrationPreset`, `threePrimitive`, `environmentPreset`, `characterPose`, `lightingPreset`, and `transition` directly against `assetRegistry.ts` (`aiSelectable === true && status === 'available'`). Zero hardcoded 22-item drift!
2. **Quantitative Provenance Audit:** Strip or convert any `data-telemetry` / `gauge` / numeric `chart` whose values do not appear in `storyTreatment.verifiedNumbers` and are not explicitly marked `metricType: 'qualitative-conceptual'`. Replace with a domain-matched visual illustration or character beat.
3. **Human Presence Audit:** If `storyTreatment.requiresHumanCast === true` and `< 25%` of scenes contain a character layer or `person-*` visual, trigger deterministic repair (or single fast correction pass) to ground human scenes.
4. **Phase 10 Diversity Penalty Check:** Compute the 14-dimension visual fingerprint across consecutive scenes and optional recent session history (`PHASE_10_SCORING_PROPOSAL.md`). If consecutive repetition exceeds threshold, deterministically vary shot scale, camera action, lighting/time-of-day, or secondary visual modality without hurting narrative relevance.

### Stage 5 — Compiler Safety & Responsive Adaptation (`motionProductionCompiler.ts`)
- Enforces mutually exclusive `9:16` / `16:9` vertical slot bands (`PHASE_07_SET_DRESSING.md`).
- Automatically stacks `comparison-split` vertically and flips `timeline-ribbon` to `'vertical'` on `9:16` and `4:5`.
- Preserves existing user scripts, narration text, timing, audio cues, and subtitle synchronization verbatim whenever `sourceStoryId` or user-supplied script text is provided.

---

## 3. Hard Creative Guardrails Embedded in System Prompt

Every Gemini Visual Director system prompt must enforce these 10 non-negotiable directives:
1. **Preserve the User's Story Verbatim:** Never alter the user's factual claim, narration meaning, tone, or requested pacing.
2. **Never Invent Numbers, Percentages, or Fake Telemetry:** If the prompt provides no percentages or measurements, DO NOT generate gauges, percentage counters, or depth-zone labels.
3. **Show People in Human Stories:** Historical conflicts, healthcare journeys, retail experiences, classrooms, and community stories MUST cast grounded human characters with consistent identities.
4. **Match Renderer to Subject Truth:** Do not force 3D `data-towers` or `silicon-wafer` into culinary, wildlife, or historical stories just to "look 3D." Use 2D/2.5D worlds and characters when they tell the story more authentically.
5. **Respect Cultural & Historical Dignity:** Use warm, grounded historical and cultural environments (`env-civic-plaza`, `env-archival-broadcast-room`, `env-market-street`) rather than espionage/conspiracy clichés (`radar-beacon`, `cash-stack`, neon dark-atlas) unless the story is actually espionage or finance.
6. **One Focal Subject + Max One Short Caption Per Beat:** Never cram 4 cards, 2 badges, a gauge, and a paragraph onto one frame.
7. **Earn Every Transition and Camera Move:** Vary shot scale (`wide`, `medium`, `close-up`, `insert`, `overhead`, `split`) intentionally; use `settle` holds on emotional or informational peaks.
8. **Respect `9:16` Reels / TikTok Mobile Chrome:** Keep critical faces, text, and hero props strictly inside `y: 13%–79%`, `x: 8%–86%`.
9. **Graceful 2D Fallback Pairing:** Whenever selecting a 3D primitive, also populate `visualFallbackIntent` (`fallbackIllustrationPreset` + framing note) so non-WebGL or low-power devices degrade seamlessly.
10. **Strict Registry Honesty:** Select ONLY from the dynamically injected list of verified `aiSelectable: true` IDs provided in the runtime prompt payload—never invent nonexistent preset IDs.

---

## 4. Engineering Handoff Specification (Phase 9)

- **Problem:** `server/motionAiDirector.ts` uses stale hardcoded allowlists (22/52 2D assets, 8/15 3D assets), lacks a whole-story `storyTreatment` world bible, allows ungrounded quantitative gauges, and does not feed Phase 10 diversity diagnostics back into scene normalization.
- **Existing Capability:** Zod schemas in `src/lib/motion/motionAiTypes.ts`, Gemini JSON director in `server/motionAiDirector.ts`, deterministic compiler in `src/lib/motion/motionProductionCompiler.ts`, and QA rules in `src/lib/motion/motionVisualQa.ts`.
- **Relevant Files:** `server/motionAiDirector.ts`, `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/assetRegistry.ts`, `src/lib/motion/motionProductionCompiler.ts`, `server/motionFidelity.test.ts`.
- **Implementation Approach:**
  1. Replace hardcoded `VALID_ILLUSTRATIONS` and `VALID_3D_VISUALS` with dynamic exports from `assetRegistry.ts` (preserving `'globe-3d' -> 'globe'` alias).
  2. Add backward-compatible optional fields from `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md` (`storyTreatment`, `dataProvenance`, `visualFallbackIntent`, `recipeId`, `focalAnchor`, `entityIds`) with safe defaults.
  3. Inject categorized verified asset IDs and genre-specific creative prompt modules (`PHASE_09_GENRE_PROMPTS.md`) selected by detected genre.
  4. Add deterministic post-parse guard stripping ungrounded numeric gauges (`DEF-003`) and enforcing human presence when `requiresHumanCast === true` (`DEF-007`).
- **Dependencies:** `P3-001` (dynamic registry export); optional Phase 10 scorer integration.
- **Backward Compatibility:** 100% additive; legacy storyboards without `storyTreatment` or `dataProvenance` continue compiling identically.
- **Performance Implications:** `+400–700` prompt tokens for dynamic categorized asset catalog and genre guidance (`< 150 ms` latency delta); deterministic TypeScript guard `< 2 ms`.
- **Security / Licensing:** Never expose server API keys to browser; sanitize all prompt strings before interpolation; reject arbitrary external URLs in storyboard JSON.
- **Regression Tests Required:** Unit tests in `server/motionFidelity.test.ts` verifying: (a) all 52 `aiSelectable` 2D assets survive normalization, (b) ungrounded numeric gauge in Biafran War fixture is stripped/converted, (c) human story triggers character casting, (d) legacy storyboard JSON compiles without errors.
- **Priority:** **P0/P1** | **Estimated Complexity:** **Medium (M)**.
