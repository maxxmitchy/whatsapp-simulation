# Motion Studio — Visual Asset Expansion & Production Brilliance Master Plan

> **Purpose of this document:** This is the durable source of truth for the Motion Studio visual-asset expansion. It is deliberately self-contained so work can resume in a new ChatGPT conversation without relying on chat history. Update the execution log and current checkpoint whenever a phase is completed or the plan changes.

**Project:** `maxxmitchy/whatsapp-simulation`  
**Working branch:** `main` (the project owner has directed that implementation work be made on `main`)  
**Architecture decision:** **Hybrid** — procedural 2D/2.5D + native Three.js + curated/imported 3D and generated media where justified.  
**Initial priority:** **Balanced genre coverage** — do not optimize the system around documentary/geography alone, and do not overcorrect by making every video cartoon-like.  
**Quality ambition:** **Absolute production brilliance** — the system should consistently produce visually distinctive, coherent, polished, export-safe videos across genres, not merely pass type checks or contain a large asset count.

---

## 1. The problem we are solving

Motion Studio has a capable production foundation, but its visual vocabulary and selection behavior do not yet match the breadth of video genres it is expected to produce. The observed symptom is that a batch of 29 generated videos looks too similar. The diagnosis from the repository audit is that the system has a limited and uneven asset vocabulary, a documentary/geography-heavy procedural illustration collection, keyword-driven compiler inference and fallback behavior that can repeatedly select similar visual motifs, and gaps between declared capabilities and what the AI schema can actually request.

This is an architectural and production-quality problem, not simply a request to add more pictures.

The goal is to make the visual system capable of expressing the subject and emotional intent of each story. A video about a person, a wildlife story, a product launch, a medical explanation, a historical event, a scientific mechanism, a business concept, a mystery, or a travel story should not all inherit the same visual grammar.

### The outcome we want

Given a story and its creative brief, Motion Studio should be able to:

1. Understand the subject, genre, tone, emotional arc, audience, and visual opportunities.
2. Select an appropriate visual language and style.
3. Build a scene-by-scene visual plan with intentional subjects, assets, environments, compositions, camera language, motion, lighting, and transitions.
4. Resolve every requested asset to a real, supported implementation.
5. Render consistently in browser preview and production/server export.
6. Produce visual variety across scenes and across different videos without arbitrary randomness or loss of narrative coherence.
7. Detect weak, repetitive, empty, broken, or visually unbalanced output before a video is considered production-ready.
8. Preserve the story, dialogue, narration, timing, and creative content that the user or Gemini authored.

### What success is not

- A large registry containing IDs that have no renderer.
- Randomly changing assets to create superficial variety.
- Replacing all existing visual styles with one new style.
- Making every video depend on expensive external model downloads or network calls.
- Treating a successful build as proof that the exported videos look excellent.
- Rewriting story catalog content to make visuals easier to implement.
- Declaring success based on a handful of attractive screenshots while other genres fail.

---

## 2. Non-negotiable principles and guardrails

### 2.1 Preserve existing creative content

Unless the project owner explicitly authorizes it, do not rewrite, regenerate, normalize, truncate, reorder, or otherwise alter:

- Existing story catalog entries and story text.
- Gemini-authored scripts, dialogue, narration, scene descriptions, and creative direction.
- Existing story timing, scene durations, and audio/subtitle synchronization.
- Existing project data, saved projects, and user-created assets.
- Existing style definitions and visual identities merely to make the new architecture easier.

Visual infrastructure may be improved around existing content. Any necessary data migration must be backward-compatible, reversible where practical, and separately tested.

### 2.2 Backward compatibility

- Preserve existing asset IDs and meanings.
- Treat persisted projects as contracts: old projects must still load and render.
- New schema fields should be optional or versioned with explicit migration/default behavior.
- Never silently reinterpret an old asset ID as a different visual.
- Unknown or unsupported AI asset requests must produce a documented safe fallback and a diagnostic.
- Do not remove existing render paths until equivalent coverage and regression tests exist.

### 2.3 Honest capability declarations

An asset is not available merely because it appears in a TypeScript union, Zod enum, prompt, or registry. It is available only when the full path exists:

**AI/schema (where applicable) → validation → resolver → renderer implementation → browser preview → server/export renderer → tests.**

The registry must distinguish:
- Implemented and renderable.
- Implemented but not AI-selectable.
- Experimental.
- Planned / not implemented.
- Deprecated but retained for old-project compatibility.

Never market or expose a planned asset as available.

### 2.4 Deterministic quality

- Prefer seeded, reproducible variation.
- Randomness must be bounded, seeded, and story-aware.
- Visual diversity must not override semantic relevance.
- The same project should render consistently across repeated runs, within documented rendering tolerances.
- Avoid arbitrary external URLs and runtime dependencies.

### 2.5 Hybrid architecture

Use the right technique for the visual:

- **Procedural Canvas/SVG/2D:** reusable illustrations, icons, diagrams, character variants, stylized objects, labels, effects, and quick-to-render visual metaphors.
- **2.5D composition:** layered depth, parallax, cutouts, foreground/midground/background, lighting overlays, and camera movement.
- **Native Three.js:** reusable geometry, materials, lighting, camera movement, scientific objects, products, architecture, machinery, and abstract 3D compositions.
- **Curated/imported GLB/GLTF:** detailed objects or characters that would be wasteful or visually weak to recreate procedurally.
- **Generated raster/vector media:** hero imagery or unique visual material where an asset library or procedural renderer cannot meet the brief. Generated media must still have provenance, safe storage, licensing review, fallback, and export handling.

Do not force all content through one renderer.

### 2.6 Two-agent operating model: Gemini creative workstream + ChatGPT engineering workstream

The project uses a deliberate division of responsibility. The agents collaborate through explicit, versioned creative briefs and structured implementation contracts; they must not create competing registries, renderers, or undocumented asset IDs.

#### Gemini owns creative intelligence and visual-design deliverables

Gemini is the creative director and visual-research partner. Its responsibilities are:

1. **Story-to-visual planning:** interpret the story, genre, tone, audience, emotional arc, and individual story beats; propose a scene-by-scene visual plan with subject, composition, shot size, camera language, environment, lighting, motion, transition, and visual purpose.
2. **Asset-family design briefs:** propose balanced, genre-aware families and meaningful variants across people, characters, animals, wildlife, vehicles, architecture, infrastructure, nature, weather, science, medicine, technology, everyday objects, food, products, history, culture, editorial, business, finance, society, and abstract concepts.
3. **Visual concepts and references:** provide concrete design specifications, reference research, style frames, character sheets, object turnarounds, expression/action references, environment concepts, and scene-specific SVG concepts when requested. Identify provenance, source, licensing constraints, and uncertainty for external references.
4. **Character and object continuity:** define reusable character bibles, canonical appearance, wardrobe/prop rules, object variants, and interaction intent across scenes.
5. **Genre-specific visual languages:** propose distinct visual grammars rather than reusing one documentary, map, scrapbook, cartoon, or generic 3D treatment for unrelated subjects.
6. **Rendered-output critique:** inspect supplied preview frames, contact sheets, and exports; report concrete defects with scene/time references and actionable visual corrections.
7. **Creative acceptance proposals:** recommend whether a visual treatment communicates the story, is distinctive, and avoids repetition. Gemini may recommend acceptance but cannot certify renderer support, export parity, or production readiness.

Gemini's outputs must be actionable. For asset proposals, return a structured brief containing at minimum: proposed stable ID (clearly marked as proposed, never assumed registered), display name, category/subcategory, semantic tags and synonyms, intended genres/tone, visual description, variants/parameters, supported poses/actions if relevant, intended rendering approach, dependencies, reference/provenance and licensing notes, and visual acceptance criteria. For scene plans, identify each visual beat and its relationship to narration/story content. Do not invent factual historical/scientific details; flag uncertain claims for verification.

Gemini may generate SVG or other visual source concepts only within the agreed safety, sanitization, licensing, and renderer constraints. It must not modify production code, the canonical registry, schema allowlists, renderer implementations, or existing story content as part of this creative assignment.

#### ChatGPT owns architecture, implementation, and technical verification

ChatGPT is the engineering owner. Its responsibilities are:

1. Maintain the canonical registry, taxonomy, stable IDs, versioning, resolver, diagnostics, and AI/schema-to-renderer contracts.
2. Audit each Gemini proposal for usefulness, duplication, semantic coverage, implementation cost, licensing/provenance, performance, and compatibility before accepting it into the backlog.
3. Implement reusable production assets and renderer adapters using the appropriate procedural 2D/2.5D, native Three.js, curated/imported media, or generated-media path.
4. Integrate approved creative briefs into the Gemini schema, AI director, normalization, compiler, preview, and export pipelines without silently rewriting user-authored stories, narration, timing, or creative content.
5. Implement animation, camera, composition, lighting, effects, environment/set dressing, resource management, caching, and responsive/export behavior.
6. Build automated tests, golden fixtures, asset coverage and diversity metrics, accessibility/readability checks, visual QA diagnostics, and browser/WebM/server-MP4 parity verification.
7. Review Gemini's visual critique against actual renders, make the code changes, and record evidence and unresolved limitations in this roadmap.

#### Shared handoff and acceptance protocol

1. Gemini proposes a creative brief or visual correction; proposals remain unregistered until reviewed.
2. ChatGPT checks semantic coverage, overlap, feasibility, source/licensing, renderer fit, backward compatibility, and expected value. Rejected or deferred proposals receive a reason rather than being silently dropped.
3. ChatGPT converts approved proposals into a technical implementation plan and adds only genuinely supported capabilities to the canonical registry and AI schema.
4. The implementation must pass the full path: schema/validation → resolver → renderer → browser preview → browser WebM → Chromium/server MP4 → tests and diagnostics.
5. Representative outputs are captured at intended aspect ratios and mobile/production sizes. Gemini may critique those outputs; ChatGPT verifies technical evidence and implements accepted corrections.
6. The roadmap records what is implemented, experimental, planned, or unsupported. Neither agent may claim an asset is production-ready based only on a concept, prompt, registry entry, or successful build.

**Boundary:** Gemini is accountable for the quality and usefulness of creative direction; ChatGPT is accountable for making approved directions real, deterministic, performant, compatible, testable, and export-safe. Both contribute to visual quality review, but technical production acceptance remains evidence-based and owned by the engineering workstream.

---

## 3. Repository baseline and known starting point

The following reflects the repository inspection performed during the initial audit. Reconfirm counts and implementation details before changing the relevant systems; these counts are a baseline snapshot, not permanent truths.

### Existing systems found

- Procedural cutout/illustration library: **22 illustration presets** in `motionCutoutLibrary.ts`, with a strong documentary, geography, scrapbook, science, and civic bias.
- Declared native 3D primitive type: **14 primitives** in `motionTypes.ts`.
- Gemini scene-plan schema exposed only **7 of those 3D primitive values** at the time of inspection.
- Environment preset type: **12 environments**.
- Scene archetypes: hero hook, character explainer, cutaway/cross-section, comparison split, process flow, data telemetry, map corridor, cinematic finale.
- Creative blocks: lower-third, ticker, chapter title, presentation bullets, product promo card, KPI dashboard, 3D data sculpture, progress milestone.
- Existing character configuration supports styles, poses, expressions, colors, and selected props.
- Existing animation vocabulary includes camera moves, transitions, particles, keyframe properties, and secondary motion.
- Existing Three.js renderer has dedicated geometry for a subset of primitives and a generic geometric fallback for others.
- Existing Canvas and server-rendering infrastructure should be reused rather than duplicated.
- The production compiler includes keyword-based environment, illustration, 3D visual, secondary-depth, and visual-layer inference.
- The AI director can generate/sanitize procedural SVG for some scene archetypes, but this is not a complete asset ecosystem.
- Style/catalog identifiers have previously been found that did not match the style library and therefore fell through to a generic style fallback. This class of mismatch must be audited and eliminated safely.

### Key source files to re-audit during implementation

- `src/lib/motion/motionTypes.ts`
- `src/lib/motion/motionCutoutLibrary.ts`
- `src/lib/motion/motionNativePrimitives.ts`
- `src/lib/motion/motionThreeRenderer.ts`
- `src/lib/motion/motionCanvasEngine.ts`
- `src/lib/motion/motionAssets.ts`
- `src/lib/motion/motionAiTypes.ts`
- `src/lib/motion/motionStyles.ts`
- `src/lib/motion/motionStoryCatalog.ts`
- `src/lib/motion/motionProductionCompiler.ts`
- `src/lib/motion/motionVisualQa.ts`
- `server/motionAiDirector.ts`
- `server/motionServerRenderer.ts`
- `server/motionChromiumRenderer.ts`
- `server/motionFidelity.test.ts`
- `server/motionServerRenderer.test.ts`

The repository may evolve. Before each phase, inspect the current versions and actual call paths rather than relying on this list as a substitute for code review.

---

## 4. Target architecture

The asset system should have one canonical description of each asset and explicit adapters into the renderers.

### 4.1 Conceptual pipeline

```text
Story + creative brief
        |
        v
Genre / tone / audience / story-beat analysis
        |
        v
Visual direction (style, palette, visual grammar)
        |
        v
Scene storyboard and visual-beat plan
        |
        v
Asset intent (subject, role, category, variant, action)
        |
        v
Schema validation + registry resolution
        |
        +----------------+------------------+
        |                |                  |
        v                v                  v
Procedural 2D/2.5D   Native Three.js   Curated/imported media
        |                |                  |
        +----------------+------------------+
                         |
                         v
                Composition + camera + motion
                         |
                         v
             Browser preview / server renderer
                         |
                         v
              Export + visual QA + diagnostics
                         |
                         v
              Approved production video
```

### 4.2 Registry and resolver responsibilities

The registry is the source of truth for:
- Stable ID and human-readable name.
- Domain (2D, 2.5D, 3D, media, environment, effect, character).
- Semantic category and subcategory.
- Tags, synonyms, and supported subjects.
- Genre and tone suitability.
- Rendering strategy and renderer capabilities.
- Supported variants, parameters, poses, and actions.
- AI-selectability and schema exposure.
- Asset version, status, provenance, license, attribution, and source.
- Performance cost, memory/texture budget, and fallback.
- Accessibility/semantic description where appropriate.

The resolver must:
- Resolve stable IDs and supported aliases.
- Validate requested variants and parameters.
- Check renderer capability and export compatibility.
- Select explicit fallbacks with reason codes.
- Return structured diagnostics rather than silently substituting.
- Support old project versions.
- Never execute arbitrary markup or fetch arbitrary URLs supplied by model output.

### 4.3 Suggested modular structure

Adapt to existing conventions; do not move stable production files wholesale just to match this illustration.

```text
src/lib/motion/assets/
  registry/
    assetRegistry.ts
    assetTypes.ts
    assetResolver.ts
    assetValidation.ts
    assetDiagnostics.ts
    assetVersioning.ts
  2d/
    characters/
    people/
    animals/
    vehicles/
    architecture/
    nature/
    science/
    everyday/
    products/
    historical/
    editorial/
    abstract/
  3d/
    characters/
    vehicles/
    architecture/
    machinery/
    science/
    nature/
    products/
    environments/
  environments/
  animation/
  effects/
  materials/
  composition/
  manifests/
  previews/
  tests/
```

The first registry implementation already exists at `src/lib/motion/assetRegistry.ts`. Treat it as a starting point and evolve it deliberately; avoid creating competing registries.

---

## 5. Complete asset and visual capability scope

The categories below define the breadth we must cover. They are a target taxonomy, not a claim that all these assets already exist.

### 5.1 People and characters

- Adult, child, older adult, presenter, professional, worker, customer, student, scientist, doctor, nurse, engineer, farmer, driver, pilot, journalist, public official, historical figure archetypes.
- Human silhouettes, editorial cutouts, flat vector, storybook, stylized 2D, anime-inspired, semi-realistic illustrated, and 3D-ready forms.
- Distinct body types, clothing, uniforms, hairstyles, accessories, skin-tone palettes, and cultural/contextual variants handled respectfully and without stereotypes.
- Poses: idle, walk, run, sit, stand, point, hold, carry, inspect, explain, operate, react, celebrate, worry, collaborate, hand over, and interact.
- Expressions: neutral, curious, happy, concerned, surprised, focused, confused, confident, sad, relieved, determined.
- Character continuity: recurring characters must retain visual identity across scenes and across the same story.
- Props and hand/object interactions where the renderer can support them.
- Group scenes, crowds, teams, families, classrooms, workplaces, and one-to-one interactions.

### 5.2 Animals and living systems

- Mammals, birds, reptiles, amphibians, fish, insects, marine life, microorganisms, and selected extinct species.
- Domestic, wild, farm, urban, and habitat-specific variants.
- Poses/actions such as walking, running, flying, swimming, feeding, hunting, resting, migration, and life-cycle transitions.
- Anatomy and biological diagrams where appropriate.
- Habitat, ecosystem, food-chain, and environmental interactions.

### 5.3 Vehicles and transport

- Cars, buses, trucks, motorcycles, bicycles, trains, aircraft, helicopters, ships, boats, submarines, spacecraft, emergency vehicles, construction vehicles, and logistics fleets.
- Front/side/top/three-quarter views, moving and stationary variants, doors/panels/cutaways where supported.
- Roads, rail, ports, airports, traffic, routes, cargo, and passenger contexts.

### 5.4 Architecture, places, and infrastructure

- Homes, apartments, offices, schools, hospitals, laboratories, factories, warehouses, shops, restaurants, farms, stadiums, airports, stations, ports, bridges, roads, tunnels, power plants, data centers, civic buildings, monuments, and city skylines.
- Interior and exterior environments.
- Urban, suburban, rural, industrial, historical, futuristic, and natural settlement types.
- Day/night, weather, season, and lighting variants.

### 5.5 Nature, landscapes, and weather

- Mountains, hills, valleys, plains, forests, deserts, rivers, lakes, oceans, beaches, islands, caves, volcanoes, glaciers, wetlands, coral reefs, and skies.
- Trees, flowers, crops, grasses, fungi, and vegetation groups.
- Sun, moon, clouds, rain, snow, fog, storms, lightning, wind, fire, smoke, and seasonal effects.
- Layered landscapes suitable for parallax and camera travel.

### 5.6 Science, medicine, and technology

- Human anatomy, organs, cells, DNA, proteins, molecules, atoms, microbes, plants, ecosystems, and biological processes.
- Medical equipment, diagnostic tools, medication forms, clinical environments, and treatment mechanisms.
- Electronics, circuit boards, chips, batteries, phones, computers, servers, networks, sensors, robots, AI concepts, and data systems.
- Physics, chemistry, energy, electricity, optics, mechanics, materials, engineering, and industrial processes.
- Scientific cutaways, exploded views, transparent housings, flow diagrams, and scale comparisons.

### 5.7 Everyday objects, food, and products

- Furniture, clothing, bags, tools, household appliances, kitchen objects, stationery, money, documents, books, packaging, toys, sports equipment, and personal devices.
- Ingredients, meals, fruit, vegetables, drinks, cooking utensils, and food preparation.
- Consumer products, retail packaging, product hero shots, feature callouts, and comparison scenes.
- Configurable colors, materials, labels, shapes, and brand-safe generic variants.

### 5.8 History, culture, and editorial

- Period-appropriate buildings, clothing, tools, transport, artifacts, maps, documents, books, newspapers, photographs, letters, archives, and historical settings.
- Editorial graphics, evidence boards, timelines, headlines, stamps, annotations, and document treatments.
- Cultural and historical context must be accurate to the story; avoid generic archival treatments when the subject calls for a different visual language.

### 5.9 Business, finance, society, and abstract concepts

- Shops, offices, factories, marketplaces, supply chains, logistics, payments, banking, cashless transactions, agriculture, education, government, justice, and community settings.
- Graphs, charts, dashboards, financial metaphors, process systems, networks, flows, and comparisons.
- Abstract concepts represented through coherent metaphors, not the same generic floating cubes and glowing nodes in every video.

### 5.10 3D model families

Where native geometry or imported models are justified:
- People and characters.
- Animals.
- Vehicles.
- Buildings and interiors.
- Industrial machinery and tools.
- Scientific/medical models.
- Consumer products and packaging.
- Landscapes and terrain.
- Abstract data/geometry.
- Environmental props and set dressing.

Prioritize high-reuse models and clear visual storytelling. Detailed models are not automatically better than well-designed stylized geometry.

---

## 6. Visual styles and genre coverage

The goal is not to create one universal style. Motion Studio must select and combine visual language intentionally.

### Required genre test matrix

1. Documentary / investigative.
2. Historical reconstruction.
3. Geography / travel / infrastructure.
4. Cartoon / character-led explainer.
5. Children's / family-friendly educational explainer.
6. Scientific / medical / biological explainer.
7. Engineering / technical / industrial explainer.
8. Cinematic human story.
9. Mystery / suspense / noir.
10. Product showcase / advertising / commercial.
11. Business / finance / entrepreneurship.
12. News / current affairs / editorial.
13. Nature / wildlife / climate.
14. Food / lifestyle / everyday how-to.
15. Abstract / philosophical / conceptual story.
16. Data-heavy / statistics / comparison.
17. Tutorial / step-by-step / process.
18. Social impact / community / public education.

For each genre, define:
- Appropriate style families and palettes.
- Suitable 2D/3D asset categories.
- Environment families.
- Camera and composition conventions.
- Animation and pacing vocabulary.
- Typography and caption treatment.
- Transition and sound-design cues.
- Common failure modes and disallowed mismatches.

A genre must not be reduced to a single template. Two documentaries should still be able to look meaningfully different when their subject, tone, or narrative structure differs.

### Style system work

- Audit every style ID referenced by catalogs, templates, prompts, and stored projects.
- Eliminate silent fallback caused by unknown style IDs; use diagnostics and an explicit compatibility map.
- Distinguish style family from scene-level visual treatment.
- Support intentional hybrid styles where justified.
- Ensure style controls palette, texture, lighting, camera, typography, transitions, and composition coherently.
- Avoid style changes that break old projects.
- Add tests for every known style ID and every catalog reference.

---

## 7. Animation, effects, and visual storytelling

Assets must be alive and useful in scenes, not static stickers placed on a background.

### 7.1 Character and object actions

Build reusable, renderer-supported action primitives:
- Enter/exit, walk, run, jump, fly, swim, drive, rotate, turn, look, point, gesture, present, hold, pick up, put down, open, close, assemble, disassemble, reveal, inspect, interact, collide, react, celebrate, and transition.
- Object-specific actions: spin, unfold, open panel, explode into parts, flow, pulse, grow, shrink, transform, and assemble.
- Ensure actions have duration, easing, direction, origin, and composability.

### 7.2 Environment and simulation effects

- Rain, snow, wind, fog, smoke, steam, fire, sparks, dust, debris, bubbles, underwater caustics, lightning, water flow, waves, leaves, falling objects, light rays, shadows, reflections, and atmospheric particles.
- Scientific/technical effects: electrical arcs, signal pulses, fluid flow, molecular motion, particle paths, energy transfer, and data flow.
- Effects must be restrained and motivated by the scene. Avoid adding decorative particles to every scene by default.

### 7.3 Camera and composition language

- Push-in, pull-out, pan, tilt, orbit, tracking, crane, dolly, parallax travel, rack-focus simulation, overhead, close-up, macro, wide establishing shot, reveal, and match movement.
- Camera movement must support the subject and not obscure captions or important facts.
- Use shot-size variation: wide, medium, close-up, extreme close-up, insert, and detail.
- Composition recipes: centered hero, rule-of-thirds, leading lines, foreground frame, split-screen, grid, comparison, process sequence, layered cutaway, character-and-object interaction, product hero, and cinematic reveal.
- Respect safe zones for captions and platform aspect ratios.

### 7.4 Timing and choreography

- Coordinate motion with narration, subtitles, music, and sound effects.
- Use meaningful entrance, emphasis, hold, and exit beats.
- Avoid continuous movement when a deliberate still frame would be stronger.
- Ensure motion is readable at mobile size and during compressed social-video playback.
- All animation must remain deterministic under export frame timing.

---

## 8. AI art direction and asset selection

Gemini should function as a visual director operating within known capabilities, not as an unrestricted source of arbitrary asset names or markup.

### 8.1 Structured scene direction

For each scene/visual beat, the AI plan should be able to specify:
- Story beat and intended audience takeaway.
- Subject and semantic entities.
- Primary visual, supporting visuals, and visual role.
- Asset IDs, category, variant, and safe parameters.
- Character identity, pose, expression, clothing/prop choices.
- Environment and time/lighting conditions.
- Visual style and palette intent.
- Composition recipe and shot size.
- Camera movement and depth layers.
- Animation/action and effect cues.
- Caption-safe region and negative space.
- Transition into and out of the scene.
- Fallback intent if an exact asset is unavailable.

Use Zod or the existing validation layer to constrain all output. Bound array lengths, string sizes, numeric values, colors, and nested structures. Do not accept executable SVG/HTML or arbitrary URLs from model output.

### 8.2 Selection hierarchy

The preferred decision sequence:

1. Semantic relevance to the current story beat.
2. Genre and style compatibility.
3. Continuity with recurring characters and objects.
4. Composition and shot intent.
5. Variety relative to nearby scenes and recent videos.
6. Performance and export capability.
7. Safe fallback.

Diversity is a constraint and quality signal, not the top-level objective. Do not select a less relevant animal or vehicle merely because it has not appeared recently.

### 8.3 Keyword inference

- Retain keyword-based inference as a fallback for legacy projects and incomplete AI plans.
- Reduce brittle keyword maps as the primary art-direction mechanism.
- Make fallback choices explicit and observable.
- Use semantic synonyms/tags from the registry rather than duplicating unrelated keyword maps.- Add tests for ambiguous terms, false positives, and no-match cases.

### 8.4 Schema/capability parity

- Compare TypeScript unions, Zod enums, Gemini prompts, server allowlists, compiler switches, and renderer cases.
- Generate shared enums/allowlists from one source where practical.
- Test that every AI-selectable asset can be resolved and rendered.
- Do not expose unsupported Three.js primitives to Gemini merely because the TypeScript union contains them.
- Resolve style catalog IDs that do not exist in the style library through explicit migrations or compatibility aliases.

---

## 9. Imported and generated asset pipeline

Procedural assets will not be the right answer for every subject. A controlled media pipeline is required for high-fidelity imagery and models.

### 9.1 Supported formats and metadata

Evaluate and explicitly support only what the renderer can handle reliably:
- Images: PNG, JPEG, WebP, SVG only through sanitization and trusted internal generation.
- 3D: GLB/GLTF initially, with texture and animation constraints.
- Video: existing supported browser/server formats and codecs.
- Audio: existing project audio pipeline.

Every imported asset manifest should include:
- Stable asset ID and version.
- File path/object key and content hash.
- Format, dimensions, file size, texture sizes, polygon/vertex estimates where applicable.
- License, source, attribution, and rights status.
- Creator/generation provenance.
- Semantic tags, categories, and genre suitability.
- Renderer requirements and supported features.
- Thumbnail/preview.
- Fallback asset or procedural substitute.
- Review/approval status.

### 9.2 Model loading and lifecycle

Before enabling imported 3D assets, verify:
- GLTF loader integration and code-splitting.
- Texture loading and color-space handling.
- Material compatibility.
- Skeleton/rig/animation support, if required.
- Resource disposal and object URL cleanup.
- Cache key/versioning and deduplication.
- Failure/loading states.
- Browser and server render compatibility.
- Offline and export-safe behavior.
- Memory budgets and concurrent model limits.
- Safe handling of malformed or oversized assets.

Never let a broken model block an entire export. Provide a clear fallback and diagnostic.

### 9.3 Licensing and security

- Use assets with clear rights for the intended commercial use.
- Record licenses and attribution obligations.
- Do not scrape or redistribute assets without permission.
- Sanitize SVG and other active formats.
- Validate MIME type and file signatures; do not trust extensions.
- Enforce file size, dimension, texture, and polygon limits.
- Do not allow arbitrary external URLs from Gemini to be loaded in production.
- Review generated assets for trademarks, copyrighted characters, and inappropriate content.

---

## 10. Performance, reliability, and production constraints

The visual expansion must not destroy Motion Studio's ability to preview, render, and export reliably.

### Performance budgets to establish and enforce

Measure before setting final hard limits:
- Initial editor bundle size and incremental renderer chunks.
- Scene memory footprint and total decoded texture memory.
- Number of simultaneous Three.js contexts and active meshes.
- Canvas draw time per frame.
- Frame render time at supported output resolutions and frame rates.
- Model load time and cache hit rate.
- Export wall-clock time and peak memory.
- Server-render concurrency and cleanup.
- Mobile preview responsiveness.

### Required engineering behavior

- Lazy-load heavy renderers and model families.
- Reuse geometry, materials, textures, and asset instances where safe.
- Dispose GPU resources and event listeners deterministically.
- Use stable cache keys and invalidate on asset version changes.
- Avoid repeated decode/load of the same asset.
- Limit scene complexity adaptively for preview while preserving export quality.
- Keep render output deterministic.
- Ensure fallback rendering works if WebGL or a model fails.
- Preserve audio, subtitle, and timeline synchronization.
- Keep browser preview and server export visually consistent.
- Add cancellation and timeout handling for expensive generation/loading tasks.

---

## 11. Production-quality visual QA

This is the most important release discipline. Passing TypeScript and tests is necessary but insufficient.

### 11.1 Automated QA

Extend the existing visual QA infrastructure to assess:
- Empty or near-empty frames.
- Missing/failed assets.
- Invalid or unresolved asset IDs.
- Duplicate assets and repeated compositions.
- Subject scale and visibility.
- Contrast and text readability.
- Caption-safe zones and clipping.
- Excessive overlap and visual clutter.
- Aspect-ratio safe zones.
- Scene-to-scene continuity.
- Excessive identical backgrounds or camera moves.
- Color/palette coherence.
- Renderer fallback frequency.
- 2D/3D render errors and asset load failures.

### 11.2 Diversity metrics

Track at project and batch level:
- Unique assets and categories used.
- Asset frequency and concentration.
- Environment reuse.
- Style-family reuse.
- Shot-size and composition distribution.
- Camera movement distribution.
- Effect and transition frequency.
- Repeated visual motif across adjacent scenes.
- Repeated visual motif across separate generated videos.
- Genre/category coverage.
- Semantic match between story entities and selected visuals.

Metrics should surface patterns for review, not enforce arbitrary quotas that damage storytelling.

### 11.3 Human review

For each representative test video:
- Inspect the opening hook, middle scenes, transitions, and ending.
- Inspect both full frames and mobile-size playback.
- Review the complete exported video, not just a single preview frame.
- Confirm the visuals explain or strengthen the narration.
- Check continuity of characters, props, environments, and style.
- Check pacing and whether the viewer has enough time to understand each visual.
- Review captions, safe zones, and text hierarchy.
- Compare multiple videos of the same genre and different genres.
- Record defects with frame/time references and severity.

### 11.4 Golden test suite

Create a maintained collection of representative stories and expected visual outputs. Preserve their original story content. Use fixed seeds and controlled generation settings where possible.

Every renderer, registry, AI schema, compiler, and style change must run the relevant golden tests. Visual diffs should be reviewed rather than blindly accepted.

---

## 12. Phased implementation roadmap and acceptance gates

Phases may overlap only when dependencies are clear. Do not skip gates to increase asset count.

### Phase 0 — Baseline, scope freeze, and system audit

**Objective:** Establish exactly what exists and where repetition enters the pipeline.

Work:
- Record the starting commit, branch, workflow state, and current test baseline.
- Re-inventory 2D illustrations, characters, primitives, environments, styles, creative blocks, animation presets, particles, transitions, and scene archetypes.
- Trace Gemini output through schema validation, AI director, production compiler, Canvas/Three.js, browser preview, and server export.
- Identify every fallback and default selection.
- Identify style ID/catalog mismatches and schema/renderer mismatches.
- Inspect representative generated projects/videos if available; do not assume all 29 share one cause without inspecting them.
- Capture baseline screenshots/frames and current visual diversity metrics.

Deliverables:
- Inventory and call-path map.
- Repetition root-cause report.
- Baseline CI and render report.
- Regression fixture list.

**Acceptance gate:** Every key path and fallback is understood; no creative content is changed.

### Phase 1 — Canonical registry, taxonomy, and diagnostics

**Objective:** Establish one truthful source of asset capabilities.

Work:
- Complete and test the initial registry already added at `src/lib/motion/assetRegistry.ts`.
- Add typed metadata and explicit status/capability semantics.
- Ensure complete parity with current illustration catalog and primitive types.
- Mark which 3D assets are AI-selectable versus merely typed/renderable.
- Add asset resolver, validation, fallback reason codes, and diagnostics.
- Establish stable ID/versioning conventions.
- Add integrity tests and integrate them into the normal test command.
- Document current versus planned inventory.

Deliverables:
- Canonical typed registry.
- Resolver and validation contract.
- Inventory tests.
- Developer documentation.

**Acceptance gate:** No duplicate IDs; no unsupported asset marked available; unknown IDs have explicit fallback behavior; all old projects remain compatible; CI passes.

### Phase 2 — Renderer capability contract and parity

**Objective:** Ensure that an asset really renders wherever Motion Studio claims it can.

Work:
- Define capability declarations for Canvas, browser Three.js, Chromium/server renderer, and export.
- Map every registry asset to actual render implementation(s).
- Identify browser/server differences.
- Add missing safe fallback paths.
- Verify resource cleanup and caching.
- Add tests for renderer support and unsupported combinations.
- Fix style/schema mismatches with compatibility aliases or migrations, not silent substitutions.
- Add diagnostics for renderer fallback and asset failure.

Deliverables:
- Renderer capability matrix.
- Parity tests.
- Compatibility map.
- Explicit fallback behavior.

**Acceptance gate:** Every production asset has a supported render path or is clearly marked experimental; no silent renderer mismatch; old projects still render.

### Phase 3 — Balanced 2D visual library expansion

**Objective:** Broaden visual vocabulary with efficient, reusable, expressive assets.

Priority batches:
1. People and character variants.
2. Animals and wildlife.
3. Vehicles and transport.
4. Architecture and places.
5. Nature, landscapes, and weather.
6. Science, medicine, and technology.
7. Everyday objects, food, and products.
8. Historical/editorial and civic objects.
9. Business, finance, and abstract metaphors.

For each batch:
- Design a consistent visual family with reusable parameters.
- Add meaningful variants rather than near-duplicate IDs.
- Define semantic tags and genre suitability.
- Implement Canvas/SVG drawing or an appropriate renderer adapter.
- Add pose/action support where relevant.
- Provide preview thumbnails and sample scenes.
- Add tests for rendering, parameters, fallback, and stable IDs.
- Review at multiple aspect ratios and output sizes.

Deliverables:
- Expanded procedural 2D library.
- Asset previews and manifests.
- Tests and representative scenes.

**Acceptance gate:** Assets are visually distinct, legible at mobile size, semantically relevant, renderable in production, and do not introduce regressions.

### Phase 4 — Character system and continuity

**Objective:** Make character-led storytelling reliable and expressive.

Work:
- Expand character archetypes, styles, body/clothing/accessory variants.
- Add action and expression coverage.
- Support recurring character identity across scenes.
- Support interactions with props and other characters where feasible.
- Establish pose interpolation and animation consistency.
- Add crowd/group composition only where it remains performant and readable.
- Avoid stereotyped or culturally careless representations.
- Add golden character continuity tests.

Deliverables:
- Character catalog and configuration model.
- Action/pose library.
- Continuity rules.
- Character-led golden videos.

**Acceptance gate:** A recurring character remains recognizable across scenes; actions read clearly; characters do not break captions, layout, or exports.

### Phase 5 — Native 3D expansion and scene environments

**Objective:** Make 3D useful across science, products, nature, architecture, engineering, and storytelling—not only technical documentary scenes.

Work:
- Audit all existing Three.js primitives and generic fallbacks.
- Expand dedicated native geometry for high-value reusable families.
- Add environment presets across studio, home, office, classroom, hospital, laboratory, factory, city, rural, nature, underwater, space, historical, and abstract contexts as appropriate.
- Expand lighting, materials, shadows, reflections, fog, and atmosphere.
- Add composition templates for hero objects, turntables, cutaways, exploded views, and spatial diagrams.
- Add camera and depth presets.
- Ensure efficient geometry/material reuse and disposal.
- Keep unsupported assets out of AI-selectable schemas.

Deliverables:
- Expanded 3D primitive library.
- Environment and material catalog.
- Preview fixtures and render tests.

**Acceptance gate:** 3D scenes are coherent, performant, export-safe, and visually distinct from one another; browser/server parity is verified.

### Phase 6 — Curated/imported model and generated media pipeline

**Objective:** Add fidelity where procedural assets cannot meet production requirements.

Work:
- Evaluate GLB/GLTF loader and animation support.
- Define asset manifest, metadata, license/provenance, versioning, and review status.
- Implement lazy loading, caching, loading/error states, disposal, and fallback.
- Establish model/texture/polygon limits.
- Create a curated high-value model starter set.
- Add generated image/vector pipeline with sanitization and storage controls.
- Validate all external/generated media for export and offline behavior.
- Add licensing and attribution review process.

Deliverables:
- Imported asset pipeline.
- Curated model collection.
- Generated media rules.
- Security/performance tests.

**Acceptance gate:** Imported assets cannot crash exports; license/provenance is recorded; all models have tested fallbacks and bounded resource use.

### Phase 7 — Environments, visual worlds, and set dressing

**Objective:** Make scenes feel like places rather than floating objects on generic backgrounds.

Work:
- Expand environment taxonomy and presets.
- Add interior/exterior, time-of-day, season, and weather variations.
- Add reusable set dressing: furniture, equipment, vegetation, signage, lighting, props, and background activity.
- Support foreground/midground/background planes and parallax.
- Add scene-level environment selection and continuity.
- Ensure environments are not repeated mechanically across unrelated videos.

Deliverables:
- Environment catalog.
- Set-dressing library.
- Environment selection rules and tests.

**Acceptance gate:** Scene environments support the subject and tone; foreground/background layering is coherent; no unnecessary performance cost.

### Phase 8 — Animation, effects, camera, and composition library

**Objective:** Build a coherent motion vocabulary.

Work:
- Expand reusable character and object actions.
- Expand environmental and scientific effects.
- Add camera movement and shot-size recipes.
- Add transitions and choreography presets.
- Coordinate with captions, narration, and audio.
- Add deterministic seeds and stable timing.
- Add mobile readability and reduced-motion considerations where appropriate.
- Avoid default effects that make every scene look alike.

Deliverables:
- Animation/action registry.
- Effects library.
- Camera and composition recipes.
- Timing and motion tests.

**Acceptance gate:** Motion is purposeful, smooth, deterministic, synchronized, and export-safe.

### Phase 9 — Gemini visual director and semantic asset resolution

**Gemini's creative ownership for this phase:** story/genre/tone interpretation, visual-beat planning, semantic asset intent, style direction, character/object continuity briefs, reference-backed visual concepts, and critique of supplied rendered outputs.

**ChatGPT's engineering ownership for this phase:** prompts and structured output contracts, schema validation, resolver/compiler integration, deterministic selection, diagnostics, renderer capability checks, backward compatibility, and all automated/export verification. Gemini proposes intent; the production system resolves only registered and supported capabilities. Unknown or proposed IDs must never be treated as available assets.

**Objective:** Make the AI choose visuals intentionally using the actual asset library.

Work:
- Extend structured scene plans with asset roles, IDs, variants, actions, environment, shot, composition, lighting, and transitions.
- Add semantic tags/synonyms and entity-to-asset matching.
- Validate all output against the registry and Zod schemas.
- Bound model-generated values and reject unsafe markup/URLs.
- Preserve current story and narration content.
- Make AI direction primary where reliable; retain keyword inference as explicit fallback.
- Add continuity memory for characters and important props within a project.
- Add fallback explanations and diagnostics.
- Resolve style IDs and schema allowlists from shared definitions where practical.
- Create genre-specific prompt guidance and test fixtures without forcing a single style per genre.

Deliverables:
- Updated AI visual schema and prompt.
- Validated asset resolver integration.
- Genre and fallback tests.
- Compatibility tests for stored projects.

**Acceptance gate:** Gemini requests only supported assets; generated visual plans match the story; unsupported requests degrade gracefully; old projects remain compatible.

### Phase 10 — Diversity engine and anti-repetition intelligence

**Objective:** Reduce visual sameness while protecting narrative relevance.

Work:
- Build a per-video visual fingerprint from asset IDs/categories, style, environment, shot, composition, camera, effects, and palette.
- Measure repetition within adjacent scenes and across recent videos where project history is available.
- Detect repeated generic fallback motifs and excessive default environment reuse.
- Apply soft diversity penalties, not hard quotas.
- Prefer semantic variety: alternate relevant visual explanations, shot sizes, compositions, and asset families.
- Maintain character and prop continuity where repetition is intentional.
- Add seeded diversity so output is reproducible.
- Provide diagnostics explaining why a repeated visual was retained or changed.

Deliverables:
- Diversity scoring and diagnostics.
- Batch comparison reports.
- Repetition regression tests.

**Acceptance gate:** Similar stories can share visual language, but unrelated stories no longer collapse into the same recurring asset/composition pattern; meaningful continuity is preserved.

### Phase 11 — Visual QA, golden videos, and production review

**Objective:** Turn visual quality into a measurable, repeatable release gate.

Work:
- Expand automated frame and scene checks.
- Build a representative golden story suite covering the full genre matrix.
- Generate full videos using fixed inputs and seeds.
- Inspect hooks, middle sections, transitions, finales, and complete exports.
- Review at mobile playback size and full resolution.
- Compare browser preview with server/export output.
- Measure render performance, frame drops, memory, export time, and failure rate.
- Add defect severity and acceptance criteria.
- Run visual review after every major asset, compiler, AI, or renderer change.

Deliverables:
- Golden video suite.
- Visual QA reports.
- Regression snapshots.
- Performance and export report.

**Acceptance gate:** All critical visual defects are fixed; no regression in story/audio/subtitle integrity; representative videos meet agreed production standards.

### Phase 12 — Release hardening, rollout, and ongoing governance

**Objective:** Ship the expanded system safely and keep it excellent.

Work:
- Run full typecheck, lint, unit, integration, server-render, browser, E2E, bundle, security, and production-container checks.
- Verify deployment independently; CI green does not prove production deployment.
- Roll out behind a feature flag or controlled cohort if risk warrants.
- Monitor render errors, fallback rates, asset load failures, performance, and user feedback.
- Preserve an emergency fallback to known stable rendering paths.
- Document rollback and asset deprecation procedures.
- Establish a regular asset quality review and curation process.
- Add new genres/assets through the same registry, renderer, and QA gates.

Deliverables:
- Release checklist and evidence.
- Deployment verification.
- Rollback plan.
- Operations and asset governance documentation.

**Acceptance gate:** Production is stable, observable, reversible, and demonstrably better across the genre matrix.

---

## 13. Balanced first-release targets

These are ambitious planning targets, not current inventory claims. Revisit them after the baseline and performance audits.

- **50+** production-ready reusable 2D assets across the balanced taxonomy.
- **20+** useful 3D assets/primitives or curated models.
- **10+** character/people variants, with continuity and action support.
- **15+** meaningful environment presets.
- **20+** animation/effect presets.
- Representative golden videos across at least **10 distinct genres** for the first major acceptance milestone, expanding to the full genre matrix before final production sign-off.

Asset counts are secondary to quality. A smaller library of beautifully rendered, configurable, reusable assets is better than hundreds of weak or nonfunctional entries.

---

## 14. Definition of production brilliance

The project is complete only when the following are true:

### Visual quality
- Videos are visually engaging from the opening hook to the ending.
- Visuals directly reinforce the story and narration.- Each genre has an appropriate visual vocabulary.
- Unrelated stories do not look like variants of the same template.
- Assets are polished, proportionate, well-composed, and legible on mobile.
- Character identity, environments, props, lighting, and style remain coherent within a story.
- Motion, camera, effects, and transitions feel intentional rather than decorative.

### Coverage
- The balanced taxonomy is represented by real, production-ready assets.
- 2D, 2.5D, and 3D are all useful, not merely nominally supported.
- Imported/generated assets work through a safe, governed pipeline.
- Every AI-selectable asset has a complete render path.

### Reliability
- Browser preview and exported output are acceptably consistent.
- Old projects and saved stories remain compatible.
- Audio, narration, subtitles, timing, and aspect ratios remain correct.
- Missing assets and renderer failures degrade gracefully.
- Performance budgets and memory cleanup are enforced.

### Diversity
- Repetition is measured and controlled.
- Variety is semantic and intentional.
- The system can generate multiple distinct visual treatments for similar subjects without sacrificing accuracy.
- No single asset family, environment, camera move, or visual effect dominates without a story reason.

### Verification
- Typecheck, build, unit, integration, browser, server-render, and export checks pass.
- Golden videos are inspected end-to-end.
- Critical visual defects are resolved.
- Deployment is independently verified.
- The team can explain what is implemented, what is experimental, and what remains planned.

**Final success statement:** Motion Studio can take a broad range of stories and consistently produce visually distinctive, coherent, polished, reliable, production-ready videos—with the right visual language for each story—without requiring a bespoke engineering redesign for every new genre.

---

## 15. Working protocol for future chats and implementation sessions

Every new chat should begin by reading this file from the repository's current `main` branch. Do not rely on a pasted summary if the latest file is accessible.

### At the start of every work session

1. Read this master plan from the current repository.
2. Check the current `main` commit and working tree/branch state.
3. Read the execution log and current checkpoint below.
4. Inspect the latest CI run and relevant job/step results.
5. Re-open the files involved in the next task; do not rely on stale snippets.
6. Confirm the next phase's dependencies and acceptance gate.
7. Make the smallest coherent implementation increment.

### During implementation

- Work directly on `main`, as instructed by the project owner.
- Make surgical, reviewable changes.
- Do not modify story content, narration, or Gemini-authored creative content unless explicitly authorized.
- Keep registry, schema, compiler, and renderer changes synchronized.
- Add tests with each capability, not at the end of the project.
- Run the narrowest relevant tests first, then the full required suite.
- Inspect actual rendered output for visual changes.
- Do not claim CI passed until the exact current commit's run is complete and green.
- Do not claim deployment succeeded based only on a green GitHub Actions run.
- Record every discovered regression and its resolution.

### At the end of every work session

Update this file's:
- Current checkpoint.
- Completed work.
- Commit SHA.
- CI run and exact status.
- Test results.
- Open issues and risks.
- Exact next action.

Do not mark a phase complete until its acceptance gate has evidence.

---

## 16. Execution log and current checkpoint

### Decisions confirmed by the project owner

- Hybrid architecture.
- Balanced initial priority.
- Expand the visual asset system across 2D and 3D genres.
- Preserve existing story content.
- Verify each stage.
- Work toward production brilliance, not a superficial asset-count milestone.
- Work on `main`.

### Work already committed during initial setup

1. `src/lib/motion/assetRegistry.ts` — initial typed inventory for the existing 22 procedural illustrations and 14 declared 3D primitives, with category, tags, renderer strategy, genre suitability, and explicit AI-selectability.
2. `src/lib/motion/motionVisualAssetExpansion.test.ts` — initial registry integrity and capability tests.
3. `package.json` — included the new test file in the standard test command.
4. This document — master plan and durable handoff.

### Current checkpoint (verified 2026-12-15)

- **Current main code SHA:** `e725a93f4d7237301c9fccee17f2fcc9d6fd5406`.
- **Phase 1 status:** <b>Complete</b>. Acceptance evidence is present for the canonical registry, duplicate/metadata/version/lifecycle diagnostics, explicit resolver behavior, AI schema parity, stable renderer mapping declarations, and representative saved-project compatibility.
- **Latest verification:** GitHub Actions run `49427564348` on `e725a93f4d7237301c9fccee17f2fcc9d6fd5406`. The required checks completed successfully: TypeScript validation, production build, bundle budget, browser credential scan, project schema and server-render tests, production app container build/health, Chromium renderer container build/health, and backend Firestore emulator tests. The browser E2E step was still running when this checkpoint was written; it is configured as non-blocking and is tracked separately.
- **SemVer correction:** The preceding run exposed two failing SemVer diagnostic tests. Commit `e725a93f4d7237301c9fccee17f2fcc9d6fd5406` corrected the prerelease validation expression. The corrected source passed the subsequent complete project schema/server-render test step.
- **Registry and compatibility evidence:** `assetRegistry.ts` contains the current 22 procedural illustration assets and 14 declared 3D primitives, with explicit semantic metadata, version, lifecycle status, renderer strategy, genre suitability, and AI-selectability. Tests assert inventory parity, AI schema allowlist parity, renderer branch parity, stable IDs, and saved-project round-trip compatibility without fallback or loss of visual content/timing.
- **Renderer fallback boundary:** `server/motionFidelity.test.ts` verifies that a project containing 3D/video features is rejected with `UNSUPPORTED_SERVER_RENDER_FEATURES` (422) when Chromium is disabled. A separate test verifies the pure-2D SVG fallback. These tests passed in run `49427564348`.
- **Historical FFmpeg discrepancy:** Run `49406024710` had two pixel-format assertion failures (`yuvj420p` versus `yuv420p`). They did not reproduce in successful run `49407687734`; retain as historical, not an active failure.
- **Deployment:** not verified; no deployment was attempted.
- **Creative-content integrity:** no story catalog, narration, script, scene timing, or Gemini-authored content was intentionally modified.
- **E2E policy:** E2E remains non-blocking. The latest run's E2E step had not finished at checkpoint time; it does not block Phase 1 acceptance or Phase 2 implementation. Report its result separately if/when available.

### Immediate next actions

1. Begin Phase 2 by creating an evidence-based renderer capability matrix for Canvas 2D, browser Three.js, Chromium/server rendering, and export.
2. Map every canonical asset ID to its actual renderer implementation and identify mismatches between registry strategy, browser preview, and server/export support.
3. Verify the full set of asset kinds, visual effects, backgrounds, transitions, media, and 3D configurations against renderer behavior; distinguish native rendering from deliberate SVG approximations.
4. Add targeted parity tests for any uncovered asset or feature families, including unsupported combinations and explicit fallback/error diagnostics.
5. Audit Three.js resource lifecycle and bundle/cache behavior for geometry, materials, textures, and animation resources; fix concrete leaks or stale-cache risks.
6. Preserve existing project IDs and visual content; use compatibility aliases or migrations for any schema/catalog mismatches rather than silent substitutions.
7. Keep required TypeScript, unit/backend, build, and lint checks as blockers. E2E remains separately tracked and non-blocking.
### Open questions to resolve through repository evidence (not assumptions)

- Which declared 3D primitives have dedicated geometry versus generic fallback?
- Which of the 14 primitives can safely be exposed to Gemini today?
- Which assets render in browser preview and which also render in the server/export path?
- Does the server renderer share the browser Three.js implementation or have independent constraints?
- What GLB/GLTF loading and animation infrastructure already exists, if any?
- Which existing character actions are fully rendered versus configuration-only?
- Which effects and camera movements are available in every output path?
- Which style IDs in story catalogs/templates are missing from the style library?
- Which of the reported 29 similar videos can be inspected as actual projects/exports to quantify repetition?
- What are the current bundle, frame-time, memory, and export performance baselines?

Resolve these questions as part of the relevant phases and update this file with evidence.

---

## 17. Change log

| Date | Change |
|---|---|
| 2026-12-14 | Initial master plan created and expanded into a complete 13-phase roadmap. Hybrid architecture and balanced priority recorded. Initial registry and tests committed. CI checkpoint updated with passing TypeScript/build/schema-render steps and outstanding test/remediation workflow failures. |



## 18. Real-video production benchmark: Biafran War

A complete review of a user-supplied 120-second Motion Studio export is recorded in [`docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`](./MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md). This is now a real-world historical-documentary benchmark for the roadmap, not a replacement for the 18-genre golden suite.

The audit identified these evidence-based priorities:
- The supplied WebM has a VP9 1280×720 24 fps video stream and **no audio stream**. Confirm whether the source project expected narration/music before treating this as an export defect; preserve explicit silent-export support.
- The same archival scrapbook cards, pinned documents, red headline labels, navy dashboards, map panels and generic silhouettes recur across distinct narrative beats.
- Human-impact and diplomacy scenes need more contextual, expressive and respectful people/group representation.
- A “BIAFRA DECLARED” gauge visibly changes through several percentages without explaining what they measure; quantitative visuals must be grounded in named metrics and data, or use a non-quantitative treatment.
- Timeline/status panels and dashboard overlays sometimes compete with or obscure the scene's primary artwork.
- The displacement map needs stronger geographic context, route/label hierarchy and mobile legibility.
- The ending returns to the opening card grammar and may need a stronger aftermath/resolution beat, subject to the original story brief and editorial approval.

### How this benchmark changes execution

- Phase 1 remains complete according to the registry/schema/resolver/compatibility evidence above; use the audit to confirm taxonomy coverage for people/groups, maps, data graphics, editorial documents, overlays, shot types and composition roles.
- Phase 2 must explicitly include export stream integrity (audio expected vs silent), text/caption layout, overlay occlusion and map/text renderer parity.
- Phases 3–8 must address visual vocabulary, human/character representation, contextual environments, shot grammar and overlay discipline—not just add asset counts.
- Phase 9 must distinguish evidence-backed quantitative data from decorative metrics and direct visual choices from narrative beat semantics.
- Phase 10 must measure repetition in composition, asset family, palette, camera and overlay usage, not asset IDs alone.
- Phase 11 must include this exact project/export as a historical-documentary golden fixture, with mobile readability and visual QA.
- Phase 12 must verify complete export integrity, including expected audio tracks.

Do not modify the story, script or narration to make this benchmark easier to pass. The supplied export lacks audio, so sound design and narration quality remain unreviewed until the source project or an audio-bearing export is available.


### Video audit follow-up and current repository checkpoint (2026-12-15)

- **Current main documentation checkpoint:** `146528d597a9afbe399802da3ad2a39c43639262` (the Biafran video audit's audio-path clarification; the roadmap integration commit is `024157bab2af1a53487831ff48dfab8e7f9ac187`).
- **Phase 1:** remains complete per the verified registry/resolver/schema/compatibility evidence above. Do not reopen or duplicate Phase 1 work solely because the video audit adds new requirements; carry those requirements into the relevant phases.
- **New real-video audit:** `docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`, based on a full 120-second, 1280×720, 24 fps WebM review. It identifies repetitive scrapbook/dashboard grammar, generic human silhouettes, unexplained changing gauge values, overlay competition, map readability, weak ending resolution, and no audio stream in the supplied file.
- **Audio investigation refinement:** repository inspection found that both server renderers use `server/motionAudioGraph.ts`; its FFmpeg graph intentionally creates a silent stereo clock when a project has no audio sources. Therefore, the file's lack of an audio stream does not yet identify a server-render bug. Determine which export route generated the file and whether its source project contained audio before changing behavior.
- **Latest workflow observed:** run `49435670642` (run #1912) for the roadmap/audit documentation update was in progress at the time of inspection. The typecheck/build job was still installing locked dependencies; no pass/fail result is claimed.
- **Next implementation priority:** Phase 2 renderer capability and preview/server/export parity, including actual audio stream expectations, text/caption safe areas, overlay occlusion, map readability and the semantic integrity of chart/gauge data. Keep TypeScript, backend, unit, build and lint checks blocking; E2E remains non-blocking and separately reported.
- **No source project was supplied:** do not infer the exact compiler/AI/renderer root cause of visual symptoms from the final video alone. Locate the saved project/scene plan/audio configuration before changing generated content. Preserve the existing script and narration.


---

## Real-world production benchmark: The Biafran War

**Benchmark artifact:** `THE-BIAFRAN-WAR-THE-STORY-OF-A-NATION-DIVIDED.webm` (user-supplied; retain the original unchanged).  
**Companion audit:** [`docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`](./MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md).

This is a real Motion Studio output and must be used as a production benchmark across the roadmap, not treated as a one-off visual critique.

### Verified export facts

- WebM container, VP9 video, 1280×720, 16:9, 24 fps, approximately 120 seconds.
- The supplied file contains a video stream and **no audio stream**.
- This is P0 only if the intended deliverable includes narration, music or sound effects. First establish the source project's audio configuration and the exact export route. Do not rewrite narration or blindly add audio.
- Repository inspection found the server-side audio graph can create a silent stereo clock with `anullsrc` when no audio sources exist, and both server and Chromium renderer paths use the shared graph. This does not identify the route that produced this particular WebM. Browser/client export or post-processing remains possible.

### Production findings to carry through the phases

1. **Narrow/repetitive visual grammar (P1):** archival scrapbook cards, pinned documents, red “SPECIAL EDITION” cards, navy dashboard/timeline panels, simplified maps, generic silhouettes and lower caption strips recur across different narrative beats. More assets alone will not fix this; scene intent and visual direction must vary the visual grammar.
2. **Human representation (P1):** generic silhouettes and abstract symbols are insufficient for diplomacy, displacement and human-impact scenes. Expand expressive people, groups, contextual clothing/props/environments and character continuity. Do not fabricate photorealistic likenesses of real historical people; use clearly illustrative/symbolic treatments unless approved references exist.
3. **Unsupported/unexplained metrics (P1):** the “BIAFRA DECLARED” gauge displays values including 31%, 42.9%, 52.5%, 66.5%, 83.5% and 94% without communicating what is measured. Nearby graph labels (“Surface”, “Mid-Zone”, “Deep Zone”, “Peak”) lack a clear visible relationship to the event. Do not assert the values are false; the demonstrated defect is missing meaning/provenance. Every quantitative visual must have a named metric, unit/context, grounded data/source or derivation, and meaningful scale. Otherwise use a non-quantitative visual.
4. **Overlay/information hierarchy collisions (P1):** timelines, status panels, callouts, map labels and captions compete with or obscure the principal artwork. Establish safe zones, overlay priority/mutual exclusion, progressive disclosure, label collision avoidance and resolution-aware readability.
5. **Map legibility/geographic storytelling (P1):** the “FLIGHT TO THE EAST” map has crowded small labels and insufficient geographic context at 720p. Support locator, regional, route, movement-density and destination/arrival map shot types; reveal geography and routes progressively; never invent routes or quantities.
6. **Repeated composition/weak shot grammar (P2):** centered card/dashboard arrangements recur. Add intentional shot types (establishing wide, medium, close-up, detail insert, over-the-shoulder, top-down evidence, tracking map, environmental shot, full-bleed hero) and subject/negative-space/camera rules.
7. **Underdeveloped environments (P2):** clean white/beige canvases and floating panels dominate. Add inhabited interiors/exteriors, foreground/midground/background, set dressing and contextual places where the story supports them; keep editorial surfaces as a deliberate choice.
8. **Caption/embedded text legibility (P2):** small labels and stacked caption/panel combinations are hard to read at 720p/mobile size. Define role-based type tokens, minimum sizes, safe areas, contrast and clipping/overflow checks.
9. **Ending/aftermath opportunity (editorial review):** the closing states that the war ended in January 1970 and that Nigeria remained changed, but the visual ending returns to the opening card grammar. Consider a stronger resolution/aftermath beat only after editorial review; do not rewrite story content automatically.

### Approximate review anchors

| Time | Section | Benchmark concern |
|---|---|---|
| 00:00–00:12 | A Nation Divided | Establishing hook; archival cards should not dominate too long. |
| 00:12–00:25 | Fragile Independence | Timeline/status overlays compete with documents. |
| 00:25–00:35 | The Coups of 1966 | Red headline cards become repetitive; event/date hierarchy. |
| 00:35–00:45 | Flight to the East | Map context, route and label legibility. |
| 00:45–00:55 | Diplomacy Breaks Down | Generic silhouette and repeated document grammar. |
| 00:55–01:05 | Biafra Declared | Unexplained percentage gauge and graph labels. |
| 01:05–01:15 | July 1967: War Begins | Conflict represented with repeated scrapbook cards. |
| 01:15–01:25 | A Shrinking Enclave | Dashboard/gauge lacks clearly communicated semantic meaning. |
| 01:25–01:45 | The Human Cost | Panels compete with imagery; human stakes need contextual treatment. |
| 01:45–02:00 | A Nation Forever Changed | Ending repeats opening visual motif; aftermath opportunity. |

Timecodes are approximate navigation anchors, not frame-accurate edit instructions.

### Phase integration and acceptance criteria

- **Phase 1 — Registry/taxonomy/diagnostics:** ensure the canonical capability model can describe people/groups, environments, maps and map-shot types, evidence/editorial graphics, data visualizations, overlays, shot types and composition roles. Categories must not be misrepresented as implemented assets.
- **Phase 2 — Renderer contract/parity:** trace the exact export route for this file; verify audio stream behavior for narrated and intentionally silent projects; compare browser preview, Chromium and server output; test caption/overlay safe areas, map/text rendering and deterministic output.
- **Phase 3 — 2D library:** prioritize contextual people/groups, historical props, environments, map symbols and editorial alternatives to paper cards and silhouettes.
- **Phase 4 — Character continuity:** expressive, respectful human representation and recurring identity.
- **Phase 5 — Native 3D:** use 3D only where spatial storytelling benefits; add suitable environments/objects without forcing the technique.
- **Phase 6 — Curated/imported/generated media:** provenance, licensing, historical reference controls and safe fallbacks.
- **Phase 7 — Environments/set dressing:** meaningful places and layered depth.
- **Phase 8 — Animation/composition:** shot grammar, camera intent, progressive disclosure, map choreography and overlay priority.
- **Phase 9 — Gemini visual director:** plan by narrative beat and semantic intent; quantitative graphics require grounded data; preserve script/narration.
- **Phase 10 — Diversity:** detect repetition in asset families, composition, palette, camera and overlays within/across videos.
- **Phase 11 — Visual QA:** make this a golden historical-documentary fixture; add checks for audio integrity, unexplained metrics, overlay occlusion, mobile/720p text and map legibility, human representation and ending quality.
- **Phase 12 — Release hardening:** verify muxing, export integrity, preview/server parity, performance and diagnostics.

**Benchmark acceptance gate:** the project should render with its expected audio contract; contain no unexplained quantitative graphics; preserve readable maps/captions; keep critical subjects unobscured; demonstrate beat-appropriate visual variation; and maintain story/narration/timing unchanged. The same project/seed must remain deterministic within documented tolerances.

### Required investigation before attributing root cause

The WebM alone does not reveal whether a visual issue originated in Gemini's scene plan, compiler inference, registry resolution, renderer layout or post-processing. Obtain the exact saved project, scene plan/JSON, AI prompt/response, asset manifest and render logs before assigning ownership. Trace the unexplained gauge and overlays to their source. The supplied export has no audio, so its narration, music, sound effects, mixing and audio/subtitle synchronization could not be assessed. This is not a full historical fact-check; factual claims and causal framing need separate editorial review.

### Working rule

Use this video as a cross-phase benchmark throughout implementation. Fix root causes in the phase where they belong; do not create one-off hardcoded fixes for this video. Preserve the source story and narration.

### Fast implementation checkpoint (2026-12-15)

The project owner has changed the development cadence: **CI is not an implementation gate during active work.** Do not poll or wait for Actions after each commit, and do not interrupt a coherent engineering batch because a workflow is pending. Continue directly on `main`; use focused local/static validation when practical; run the accumulated CI suite at major milestones. This supersedes earlier checkpoint wording that treated every CI run as a blocking gate. It does not authorize deployment.

#### Latest engineering batch

- `2b58d613` — browser WebM now fails closed when a visible video layer is not explicitly muted and has non-zero volume. The current browser audio mixer handles project audio tracks but cannot reliably demux embedded video audio; the exporter now directs these projects to server MP4 or asks the user to mute those video layers. This is intentionally conservative because browser metadata support is inconsistent; silent video clips may also require explicit muting.
- `e2bbe8d0` — regression tests cover the embedded-video-audio guard, including muted, hidden and zero-volume video layers.
- `3278c03b`, `9370d376`, `c5b23e96`, `b2799f04` — quantitative visual QA now warns when visible charts, counters or numeric gauges lack a meaningful metric label, unit/measurement basis, data points where applicable, or a visible text-layer source/methodology/estimate note. Tests cover unsupported charts and unlabeled gauges. These are QA warnings, not claims that the values are factually false; the system must distinguish ungrounded presentation from verified falsity.

#### Current phase status

- Phase 1 is complete.
- Phase 2 is complete. Consolidated acceptance run [49451061475](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49451061475) passed the typecheck/build, schema and server-render suites, container health checks, Firestore emulator tests, and browser E2E checks. Browser WebM still fails closed for embedded video audio that the browser mixer cannot reliably demux; native embedded-audio mixing remains a separately scoped future capability.
- The Biafran export remains confirmed as VP9 video with no audio stream. Its exact source project and intended audio configuration remain unknown; no root cause is attributed.
- Development cadence: implement coherent phase batches directly on `main`; do not poll or wait for CI after every commit. Use static/targeted checks during implementation and run consolidated CI at phase completion. No deployment is authorized by this cadence change.

#### Visual-diversity and human-story QA extension

- `dd74633c`, `9586068c` — added consecutive-scene visual-grammar comparison using focal subject family, coarse position, relative scale and environment preset. This catches identical compositions that a layer-kind inventory misses.
- `3d904997`, `d2d01cb7`, `a4599fc6`, `b177462f` — added a warning when a scene explicitly describes a human-centred beat (for example, civilian impact, displacement, diplomacy, families or famine) but contains no explicit character or contextually identified human visual. The check is deliberately a prompt for review, not an automatic instruction to fabricate historical likenesses.
- The checks are heuristic diagnostics. They must be tuned against the full golden-project set to avoid false positives for deliberate visual callbacks, maps-only explanatory beats, or scenes where people appear inside imported footage without descriptive metadata.
- **Current implementation head at this checkpoint:** `b177462fd5e0b4b9daf102c0ee183f510f3b0987`. CI has not been polled or used as a gate under the new fast-development cadence; targeted tests were added but are not claimed as executed.

#### Map readability and internal label-density QA extension

- `589dcc60`, `2d206d04` — added a map-legibility risk diagnostic for dense pin/route/country-label configurations in undersized map canvases, long labels likely to compress, and excessive pin badges. This complements existing inter-layer collision and text-size checks; it is a density heuristic, not pixel-level label-collision proof.
- This benchmark work now adds QA coverage for metric provenance, human-centred visual representation, repeated focal composition, and map label density. The warnings are designed to guide the AI director/editor toward a stronger treatment while preserving authored narrative content.

#### Native map-label collision handling

- `567f7ad3`, `dc907c5c`, `b7bbddf9`, `bd037d8c` — introduced a deterministic map pin-label layout helper and integrated it into the Canvas map renderer. Badge placement now evaluates multiple positions around each pin and minimizes overlap with previously placed labels while clamping badges inside the map viewport. Unit tests cover clustered pins and edge clamping.
- This improves the native 2D map renderer used by browser preview and shared rendering paths. It is not a guarantee that every label can fit in a very small map; the map QA density warning remains necessary.

#### Overlay hierarchy and Gemini shot-direction extension

- `441feb8d`, `b5bec440` — visual QA now classifies common headline, lower-third, caption, timeline, HUD, watermark and generic text overlays, then flags overlapping elements with conflicting hierarchy. The diagnostic identifies the higher-priority and lower-priority layers and recommends repositioning, shortening or suppressing the latter. It supplements—not replaces—the existing general text/focal collision checks.
- `38bd5cfa` — strengthened the Gemini creative-director system instruction to rotate supported shot types (wide, medium, close-up, insert, overhead, split), vary composition/subject scale/depth, and treat camera movement as distinct from shot composition. Added explicit respectful human-representation and overlay/mobile-legibility direction. These are generation constraints; they do not retroactively alter existing projects or authored stories.
- `956a9e5e` — expanded deterministic map-label candidate positions vertically so clustered pins have more opportunity to avoid overlap while remaining inside the map viewport.
- Tests were added for overlay hierarchy and map-label placement. They have not yet been executed in this checkpoint; no CI result is claimed.


#### Fallback storyboard shot progression

- `d5e38276` — expanded the deterministic fallback beat shot matrix from five positions to six by adding an overhead framing beat. The generated sequence now covers wide, medium, insert, close-up and overhead before returning to medium, reducing the previous early medium-shot repetition.
- `a5f49b5a` — added a regression test for the fallback sequence and its first-five shot-type diversity.
- This applies only when a scene has fewer than two authored beats and the compiler must synthesize a fallback sequence. Existing authored beat shot choices remain untouched. No narration, captions, story timing or existing project content was edited.
- The new test has not yet been executed in this checkpoint; no CI result is claimed.


#### Recurring character identity continuity QA

- `e64f5e5f` — added project-level character identity diagnostics. Layers sharing a `characterId` are expected to retain their defining name, style and colour palette across scenes and beats. A mismatch produces a warning identifying the affected layers.
- Pose, expression and facing are deliberately excluded from the identity signature so characters can act, react and turn naturally without being treated as redesigned.
- `4c4fef5b` — added regression coverage proving that pose/expression changes remain valid while a defining colour change is flagged.
- This is a warning-only QA check. It does not rewrite existing projects, force a particular character into a scene, or fabricate historical likenesses. The test has not yet been executed in this checkpoint.


#### Group-scene character blocking QA

- `a14c45bf` — added a warning for distinct recurring character IDs that overlap in time, occupy nearly the same position and share the same pose/facing. This catches stacked cutouts and mechanically duplicated group staging.
- The diagnostic ignores repeated beat layers belonging to the same character, requires at least one second of overlap, and remains warning-only. It does not reposition characters or rewrite authored scenes.
- `7fdb2f2f` — added tests for stacked identical actors, separated actors and actors with distinct actions.
- Group staging is a review signal, not a universal rule: intentional close groupings can be retained after human review. Tests have not yet been executed in this checkpoint.

- `2c74af65` — refined the group-staging heuristic to treat expression as part of acting variety, reducing warnings when characters share a pose but visibly react differently.


#### Explicit character-reference integrity

- `57b29971` — the production compiler no longer substitutes the first Production Bible character when a scene explicitly names an unknown `characterId`. An omitted ID may still use the established default; an invalid explicit ID now produces no character layer rather than silently depicting the wrong person.
- `5741c3a2` — added a regression assertion using a valid Production Bible character plus an invalid explicit scene reference. This protects story continuity from accidental identity substitution.
- Existing narration, scene content and timings are unchanged. Verification is pending.


#### Phase 2 — capability contract hardening (still in progress)

- `4b37cdf2`, `e33e071b`, `975674f5` — made browser WebM export an explicit capability alongside browser Canvas, browser Three.js, Chromium MP4 export, WebGL fallback, and the SVG-only fallback. Both 2D Canvas assets and 3D assets declare native browser WebM support; their WebGL-unavailable outcomes remain separately declared and visible.
- `535fcc16` — registry diagnostics now reject missing/invalid renderer capability declarations and capability/strategy mismatches. Available assets must declare a native Chromium export path.
- `7eedb2f6`, `a1befae7`, `02749ab9`, `b87a3f30` — added regression coverage for browser WebM declarations, missing/invalid capability values, and strategy mismatch diagnostics.
- `f55bf40b`, `1774afa2`, `e5e4dc13` — corrected the renderer strategy metadata: terrain and globe use dedicated Three.js scene builders; only orbital-node uses the generic icosahedral/orbit object treatment. Tests now compare registry declarations with those actual implementation paths.
- `3c27c688`, `f093b8a3` — added export-gate coverage proving visible 3D and procedural illustration layers require Chromium while hidden 3D layers do not force that renderer. The existing `server/motionFidelity.test.ts` integration test covers the 422 response when Chromium is disabled; `899567ef` keeps that server-renderer integration check in the fidelity suite rather than duplicating it in the registry unit suite.
- These are contract and regression-test additions, not a claim of completed renderer parity. Phase 2 remains open until the complete test suite and representative browser/Chromium exports are verified together.


#### Phase 2 — fail-closed asset resolution and runtime fallback diagnostics

- `7623083f` — procedural 2D illustration rendering rejects unknown preset IDs rather than drawing an empty/partial placeholder.
- `8e4b63e3`, `97d48b73` — Three.js object rendering validates the primitive against the canonical registry; unknown primitives and unknown explicit map styles now fail with `MOTION_ASSET_UNRESOLVED` instead of falling through to a generic orbital object or terrain map. Omitted legacy object primitives retain the established silicon-wafer default.
- `8eec561c`, `b1304589` — project visual QA now emits the blocking `ASSET_RESOLUTION_FAILURE` error for unknown or domain-incompatible registry-backed layer references.
- `02aac909`, `882eddbb` — browser Canvas rendering exposes a typed `WEBGL_FALLBACK` diagnostic, deduplicated per layer in Motion Studio preview. Motion Studio logs the diagnostic while retaining the visible on-canvas approximation/unavailable label; browser WebM export instead fails closed if WebGL is unavailable. A temporary WebM callback wiring experiment was removed when the exporter became strictly fail-closed.
- `05580291`, `9611861d`, `1749d5f1`, `24eb1e6a` — added regression assertions for invalid asset IDs, runtime fallback reporting, preview integration, and renderer cleanup.
- `48d66ff0`, `cb3d7cec` — preview now allocates WebGL only when a visible 3D layer exists and disposes the renderer when the project no longer needs visible 3D. This closes the hidden-layer resource retention gap.
- These changes strengthen the failure contract; they do not complete the Phase 2 acceptance gate. Full CI and representative export parity checks remain intentionally deferred until the Phase 2 implementation batch is finished.


#### Browser WebM parity — fail closed for unavailable 3D

- `097b7713` — browser WebM export now checks native WebGL availability before encoding whenever the project contains visible 3D layers. It rejects with `WEBGL_UNAVAILABLE_ON_BROWSER_EXPORT` and directs the user to server MP4 export rather than successfully producing a file containing 3D placeholders.
- Browser preview retains its labelled map approximation / 3D-unavailable states and emits the fallback diagnostic. Chromium MP4 already rejects when its WebGL context cannot initialize. Browser WebM now follows the same export-integrity rule.
- `113c9688` — added direct regression coverage for projects without 3D, projects with an available WebGL renderer, and projects requiring 3D while WebGL is unavailable.


#### Phase 2 — export integrity and explicit asset failure

- `6ff8b3c2`, `b35c3acd` — visual QA now catches invalid explicit 3D map styles as asset-resolution errors instead of treating every unknown style as terrain.
- `097b7713`, `113c9688` — browser WebM export refuses to encode when visible 3D layers require WebGL but the native renderer is unavailable. Preview fallback remains visible and diagnostic; actual export no longer records an unavailable object as if it were rendered.
- `9d165565` — updated the WebGL fallback regression assertion to cover the new diagnostic-first rendering branch.
- `1749d5f1` — regression coverage verifies the Three.js renderer rejects unknown primitives/map styles rather than entering its generic orbital-node branch.
- Server MP4 remains fail-closed with an explicit 422 when Chromium is unavailable for a Chromium-required project, and with a 503 when Chromium cannot initialize WebGL.


- `da6bcd1a` — added regression assertions for the Three.js renderer's bounded 24-bundle cache, stale-bundle disposal, environment cleanup, renderer disposal, and WebGL context listener removal.

- `f4d71108`, `35d59596` — browser WebM now rechecks WebGL availability before every frame, so context loss during encoding aborts instead of producing a partially placeholder-based export.


#### Phase 2 — style/schema mismatch handling

- `07094593` — removed the silent fallback in `getMotionStyleById`. An omitted style ID still uses the explicit established default, `technical-3d-cutaway`; a supplied unknown primary or secondary style ID now fails with `MOTION_STYLE_UNRESOLVED`.
- Added a dedicated compatibility-alias map as the single approved location for future confirmed legacy style IDs. It is intentionally empty until an actual persisted alias is evidenced; no speculative aliases are introduced.
- `df2a65a2` — added regression tests for the explicit default, a known style ID, and unknown primary/secondary style IDs.

- `7121e45e` — extended the legacy project round-trip fixture with a retired/unknown style ID in metadata, verifying that already-compiled scene assets and timing remain loadable without resolving or rewriting the obsolete style metadata.

- `bedbb6c2` — added a parity contract test tying interactive Motion Studio preview, headless Chromium rendering, and the existing decoded-MP4 pixel fidelity test to the same `renderMotionFrameToCanvas` implementation. The existing fidelity gate compares sample frames with MAE < 18 across Three.js, video, image and mixed audio content.

- `027385a8`, `85dbea60` — asset QA now also catches visible illustration layers with no preset reference, not just unknown or wrong-domain IDs.

- `76c258b6`, `00ec94b3` — visual QA warns when a saved project's primary or secondary style metadata references a retired/unknown style ID, while keeping already-compiled scenes renderable. Regeneration requires an explicit alias or migration rather than an assumed replacement.

- `0ae941c7`, `ba6d0557` — expanded the SVG-only server fallback contract test across every renderer-only layer kind (3D, video, procedural illustration/icon, character, cutaway, gauge, caliper, light-cone, environment, timeline ribbon, custom SVG and media-backed evidence card).

- `d8a38342`, `353ce120` — browser WebM export computes visible 3D requirements once per export and reuses that result for the initial and per-frame WebGL integrity checks.

- `55fcecd7` — strengthened the legacy replay test to assert that retired style metadata is preserved byte-for-byte through parsing, rather than silently rewritten or discarded.

- `fd5c6d7a`, `69d371db` — registry diagnostics now also validate the render domain and strategy values and reject domain/strategy contradictions, preventing a descriptor from claiming a renderer family that does not match its asset domain.

- `00147768`, `5d432819` — empty-but-explicit map style values are now rejected and diagnosed just like unknown non-empty styles; only an omitted legacy style retains the terrain default.

- `71cb49a1`, `3c451524` — empty explicit primary/secondary style IDs now fail just like unknown IDs; only an omitted style ID uses the documented default.

- `35432677` — added a focused regression case where capability declarations are internally valid but the renderer strategy contradicts the asset's 2D domain.

- `7d89badd`, `2a8fe5b0` — centralized and directly tested the Chromium WebGL guard: a missing server WebGL context yields `WEBGL_UNAVAILABLE_ON_RENDERER` with HTTP 503.


#### Explicit legacy asset defaults (backward compatibility)

- `a0f65d29` — introduced a single compatibility map for schema-v1 layers that historically omitted explicit asset references: illustration/icon → `wafer-chip`, object-3D → `silicon-wafer`, map-3D → `terrain-map`.
- `550c57cf`, `103f7fe9`, `428354ca` — browser Canvas and Three.js renderers now consume those centralized defaults rather than maintaining scattered implicit substitutions.
- `3a60bfc3`, `0fa8a29f` — visual QA reports `LEGACY_ASSET_DEFAULT_APPLIED` warnings for old layers that rely on those defaults. Unknown explicit IDs remain errors; no guessed replacement is applied.
- `af8c121a` — regression coverage verifies the defaults are centralized and used by the actual renderer paths.

- `480a2c4b`, `5cac2e9d` — QA now distinguishes an omitted legacy asset ID (explicit compatibility warning/default) from an empty explicit ID (asset-resolution error), matching runtime renderer behavior.

- `a66c70b1`, `488e63b0` — empty explicit primary/secondary style metadata is now diagnosed as unresolved, matching strict style resolution while leaving compiled scenes intact.

- `93ee1ac7`, `52206822`, `56893275` — legacy illustration defaults now also fill partially populated configuration objects (not only entirely missing configs), with QA warnings retained.


### Phase 2 acceptance checkpoint — 15 December 2026

**Phase 2 status: COMPLETE — acceptance verification passed.**

- The consolidated workflow run [49451061475](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49451061475) completed successfully on commit `74db34e1079f1ffb098592335a960f41b04a34d0`.
- The workflow's complete job passed: dependency audit, TypeScript validation, production build, asset bundle budgets, browser credential isolation, project schema/server-render tests, production app container build and health, Chromium renderer container build and health, Firestore emulator tests, and browser end-to-end tests.
- This verifies the Phase 2 renderer capability contract, fail-closed export behavior, registry/renderer mapping, resource cleanup, compatibility behavior, and the existing renderer fidelity tests exercised by the workflow.
- No deployment was performed or inferred from CI.

### Phase 3 implementation checkpoint — 15 December 2026

**Phase 3 status: IN PROGRESS — balanced library implementation substantially expanded; consolidated CI and final visual acceptance are intentionally deferred until the phase is complete.**

#### Implemented asset inventory

The procedural 2D library now contains **52 registered illustration presets**, each with a stable ID, Canvas renderer branch, category, semantic tags, genre suitability, TypeScript type, and Gemini Zod allowlist entry.

The 30 new presets added during this sprint cover:
- **People:** presenter, worker, student, doctor, farmer, journalist, nurse, child.
- **Animals:** bird, elephant, fish, dog, lion, butterfly.
- **Vehicles:** car and passenger train, alongside the existing aircraft, cargo ship, parachute and vessel.
- **Architecture and places:** family house and factory, alongside existing control tower and civic architecture.
- **Nature and weather:** tree, mountain range and ocean wave, alongside existing storm cloud.
- **Science and technology:** DNA helix and server rack, alongside existing microscope, capsule, chip, satellite and neural network.
- **Everyday life and food:** apple, meal bowl, hardcover book and desk lamp.
- **Editorial and business:** megaphone, storefront and shopping bag, alongside the existing archival, evidence, finance and civic objects.

#### Renderer and schema integration

- New presets use the existing Canvas cutout renderer; no second rendering pipeline or external runtime dependency was introduced.
- The canonical registry metadata and renderer capability declarations include the expanded catalog. Static consistency checks confirmed 52 catalog entries, 52 preset-union entries, 52 Gemini schema entries, 52 renderer switch branches, and no missing category/tag/genre mappings.
- The existing renderer parity test compares the complete procedural catalog with the actual Canvas switch branches.
- Added drawing-path tests for all 52 presets at portrait (180×320) and landscape (320×180) sizes, plus semantic registry coverage. The test now iterates the canonical catalogue rather than only the 30 new IDs.
- Added `createBalanced2DAssetShowcaseTemplate`, with four sample scenes for people/professions, wildlife/nature, everyday/commercial objects, and science/technology/transport. It is available from Motion Studio's template library as **Balanced 2D Asset Showcase**.
- Added a compact live Canvas thumbnail strip to the template card, covering 20 representative assets across the expanded categories; previews are drawn by the same production illustration renderer, not separate placeholder artwork.
- Increased the thumbnail canvases' intrinsic resolution from 120×88 to 240×176 while retaining the same 120px CSS display size, so the 20-item preview strip stays compact but renders more crisply on high-density screens.
- Added an opt-in full asset atlas directly beneath the showcase preview. It renders every catalogue item in both portrait (96×144) and landscape (144×96) using the production Canvas renderer, with a scrollable four-column desktop/two-column mobile layout. The atlas is only mounted and rendered when expanded, avoiding the cost of 104 canvases during normal template browsing.
- Added regression assertions for all 52 atlas entries, both canvas orientations, and reuse of the production renderer.
- Refined the showcase composition: each of the 12 sample illustrations now has a visible, high-contrast caption beneath it, with the artwork resized and repositioned to leave a clear title/artwork/caption hierarchy.
- Added consistent sticker-cutout silhouette outlines across human figures, wildlife, nature, transport, architecture, food, everyday objects, editorial, commerce and technology assets where a solid silhouette is appropriate. Human heads, torsos and arms now receive a consistent outline treatment, with arm borders sized to remain visible around the skin strokes. The regression suite asserts the outline treatment is active for 28 representative presets at portrait and landscape sizes; line-based scientific diagrams remain intentionally unoutlined.
- Added sample-scene regression coverage for its preset inventory, scene timing, per-asset captions, and illustration/caption spacing.
- Improved showcase typography from 30/22 px to 40/34 px for scene headings and asset captions, respectively, and added regression assertions so the stronger hierarchy is not accidentally reduced. This improves the intended 16:9 composition when scaled down for mobile, but still requires visual confirmation in the actual Motion Studio preview.
- Refined compound animal cutouts: the dog now receives separate sticker outlines around its ears and limb/tail strokes as well as its central body, and the butterfly's body/antennae receive their own outline. Added portrait/landscape regression coverage that counts the actual shadowed outline passes for these compound silhouettes.
- Extended the same silhouette treatment to secondary parts across additional families: bird legs, elephant trunk and legs, fish fin, lion face, car wheels, train bogies, lamp stand, and megaphone handle. Corrected a storefront rendering defect where its outline path was stroked but the path itself was never subsequently filled.
- Expanded the drawing-path regression from only the 30 new presets to the complete 52-preset catalogue in both portrait and landscape dimensions.
- Completed smaller cutout details on the elephant (ear), apple (leaf and stem), and shopping bag (handle), with explicit outline-pass regression expectations for each.
- Strengthened outline tests to count actual strokes while the Canvas shadow is active, with save/restore state modeled in the test double. The 28-preset regression no longer passes merely because a mocked `shadowBlur` property was assigned; separate tests enforce multiple outline passes for compound assets in both orientations.

#### Initial rendered screenshot review — 15 December 2026

The project owner supplied nine screenshots covering the Balanced 2D Asset Showcase and the scrollable asset review atlas. This is an initial visual review of the supplied captures, not final pixel-level acceptance of every preset at native output resolution.

**What the captures support**
- The dark card treatment, thin borders, bright fills and white cutout outlines form a consistent visual system across the shown asset families.
- The visible people, wildlife, transport, architecture, nature, food, everyday-object, editorial, business and science/technology assets are generally recognisable at thumbnail scale.
- The screenshots do not show an obvious widespread blank-canvas, missing-renderer or broken-outline failure.
- Portrait and landscape renderings are both present in the atlas. The landscape canvases are intentionally shorter due to their 3:2 aspect ratio; the captures alone do not establish a scaling defect.
- Several card names are ellipsized because of the compact four-column grid. This is a discoverability issue rather than an illustration-rendering defect.

**Targeted usability correction**
- Added the full preset name as a native title tooltip to each live preview-strip label and atlas label, preserving the compact layout while making truncated names discoverable.
- Added an accessible card label that includes the preset name, category, and the presence of portrait and landscape previews.
- Added source-level regression assertions for these full-name and accessibility affordances. These assertions have been authored but have not yet been executed.

**Items still requiring a closer review**
- Inspect character faces, hands and limb separation at actual mobile playback size, not only in the atlas thumbnail.
- Inspect compound silhouettes and thin details at native portrait and landscape output sizes, including dog, bird, fish, butterfly, vehicle and small-object variants.
- Confirm contrast and cutout outline consistency against light and dark scene backgrounds.
- Inspect the 16:9 showcase playback itself, especially scene headings, captions and overlays at mobile display size.

Do not infer final visual acceptance from these screenshots alone. Continue the detailed review and make only evidence-backed refinements.

#### Showcase playback review — aspect-ratio and synchronization findings

The project owner supplied eight Motion Studio screenshots of the Balanced 2D Asset Showcase at 16:9 HD, 16:9 Full HD, 9:16 vertical, and 1:1 square settings. These captures expose composition and persistence issues that were not visible in the static asset atlas.

**Confirmed composition defects**
- The showcase is authored with fixed 1280×720 coordinates: the three asset centers are x=260, 640 and 1020; the heading is centered at x=640; the illustration row is y=380 and labels are y=565.
- At 9:16 (720×1280), the third asset is outside the visible frame and the heading is clipped. The vertical canvas does not have a native vertical scene arrangement.
- At 1:1 (1080×1080), the rightmost asset and label are clipped. The widescreen coordinates are also being reused without a square-safe layout.
- At 16:9 Full HD (1920×1080), the original 1280×720 coordinate composition is preserved but appears smaller within the larger output, so verify the editor's scale/fit behavior separately from scene-coordinate correctness.
- The same scene assets are not sufficient to guarantee responsive composition. The showcase needs explicit native layouts for each supported aspect ratio, not merely a canvas resize.

**Required correction**
- Keep the current 16:9 layout as the landscape master.
- Add a dedicated 9:16 variant with a vertically stacked three-item composition, safe margins, centered heading and labels, and no overlap.
- Add a dedicated 1:1 square composition with a balanced two-row or otherwise square-safe arrangement; do not squeeze three wide-spaced items into a square.
- Preserve scene IDs, layer IDs where possible, timing, asset identity, colours and editability across variants.
- Verify 16:9 HD and Full HD, 9:16 HD, 1:1, and 4:5 before declaring the template responsive. Confirm preview and export use the same variant.
- Add regression tests that assert all visible layer bounds remain within each variant's logical canvas, with a small explicit safe-area inset.

**Separate cloud synchronization defect**
- A screenshot taken after changing output formats displays: “Could not save Motion project: This Motion Studio project is invalid and cannot be synchronized.”
- This is a persistence/validation failure, not an illustration or composition defect. The exact rejected field and validation issue have not yet been captured, so do not attribute it to aspectVariants or the template without reproducing the schema failure and recording the Zod issue path/message.
- Trace the cloud-save validation path, surface structured validation details in development diagnostics, and add a regression test that validates the Balanced 2D Asset Showcase before and after switching 16:9 → 9:16 → 1:1 → 16:9.
- Ensure a failed cloud save does not silently discard the locally edited project or falsely show a successful sync state.

**Visual assessment**
- The 16:9 compositions shown are balanced and the three asset silhouettes are recognisable. The scene heading and object labels have strong contrast.
- The 9:16 and 1:1 captures are not acceptable as responsive outputs because essential content is clipped.
- This review does not yet constitute mobile-device playback, final export, or full visual acceptance.

**Implementation update — responsive showcase and cloud validation diagnostics**

Completed on `main`:
- Added native showcase compositions for 9:16, 1:1, 4:5 and 21:9 while retaining the original 16:9 master layout.
- Added format-aware placement for heading, illustrations and captions. The vertical composition stacks all three assets; square uses a two-row arrangement; 4:5 uses a compact vertical arrangement.
- Added aspect-variant schema/type support for all five non-custom ratios and updated cloud sanitization so every saved variant is retained.
- Updated resolution switching to preserve per-ratio scene edits, reuse saved variants, generate missing showcase variants, and scale showcase compositions when changing resolution within the same ratio (e.g. HD to Full HD).
- Added regression coverage for schema validity, layer identity preservation, all native variants, and safe-canvas bounds.
- Normalized wide-layout generation against the target canvas rather than the source scene coordinates, so generating a landscape variant after editing a portrait or square variant does not inherit the wrong coordinate system.
- Made portrait and square layout coordinates proportional to the selected output dimensions. This covers vertical Full HD (1080×1920) and 4:5 Full HD (1080×1350), not just their HD/base aspect variants.
- Added a Three.js render-target helper and unit coverage for exact 720p/1080p dimensions, rounding, lower/upper bounds and invalid numeric inputs. The offscreen WebGL drawing buffer now remains 1:1 with project pixels.
- Cloud-save validation now includes the first eight Zod issue paths and messages in the returned error instead of hiding the cause behind a generic message. The precise original failing field still needs to be captured from a real save attempt; do not mark the cloud-sync defect fully resolved until that is observed and verified.
- Updated the renderer's offscreen WebGL canvas to use a fixed pixel ratio of 1. This canvas feeds project-resolution frames into the 2D compositor; device pixel ratio is a presentation concern and must not multiply export-frame dimensions. This also removes the mismatch that could cause `setSize()` to run on every frame at DPR greater than 1.

**Three.js workstream progress**
- [x] Foundation A — deterministic resolution and output dimensions: fixed the offscreen pixel ratio at 1, normalized and bounded render-target dimensions, and added focused unit tests.
- [x] Foundation B — device/capability-aware quality profiles and measured-performance adaptation.
  - Added explicit performance, balanced, high and production profiles with documented geometry budgets and optional environment lighting.
  - Automatic preview selection uses WebGL software-renderer detection, maximum texture/renderbuffer dimensions and multisampling capability rather than user-agent or device labels.
  - Automatic preview quality uses a 30-frame rolling render-time window. It steps down after sustained averages above 24 ms and recovers after sustained averages below 12 ms; the hysteresis prevents quality oscillation.
  - Preview defaults to automatic quality. Owned WebM and headless export renderers explicitly request production quality, so adaptive preview changes cannot silently lower export quality.
  - Added focused unit coverage for all profile budgets, capability selection, explicit profile stability and adaptive thresholds. These tests are authored but not executed; CI remains deferred until the full workstream is complete.
- [x] Foundation C — reusable lighting and material presets.
  - Replaced scattered MeshStandardMaterial construction with a shared material factory that clamps roughness, metalness, environment intensity and emissive intensity to safe physical ranges.
  - Centralized seven reusable lighting rigs: studio, editorial-warm, night-radar, dramatic-noir, cool-tech, architectural-daylight and scientific-clinical.
  - Lighting rigs share a key/fill/rim structure with preset-specific colours, intensities and positions; existing terrain, globe and object lighting assignments remain stable.
  - Expanded the persisted lighting-preset TypeScript contract to include architectural and clinical presets.
  - Added focused tests for lighting registry coverage and physical material parameter normalization. Tests are authored but not executed.
- [x] Foundation D — selective, deterministic post-processing.
  - Added an opt-in Unreal Bloom pipeline for individual 3D object layers. Bloom is not applied to maps, 2D illustrations, text or the general canvas compositor, keeping information-heavy layers sharp by default.
  - Bloom strength, radius and luminance threshold are explicit layer settings with bounded values and stable defaults.
  - The pipeline uses the same fixed project-pixel render dimensions and fixed settings for a given frame; it is disabled unless a layer explicitly opts in.
  - Added a colour-grade shader pass for contrast, saturation, warmth and vignette while preserving the source alpha channel.
  - Added inspector sliders for bloom, contrast, saturation, warmth and vignette. Values are bounded in the persisted schema and normalized again at render time.
  - Bloom render targets are allocated only when bloom is enabled; colour grading/vignette can run without the bloom pyramid.
  - Added lazy composer creation, render-size synchronization and disposal on renderer teardown, context loss and quality-profile changes.
  - Added regression coverage for opt-in behaviour, layer eligibility, colour-grade ranges, non-finite values and settings clamping. Tests are authored but not executed.
  - Remaining effects (ambient occlusion, depth of field and motion blur) remain deliberately deferred until their alpha, text-sharpness and export costs can be validated.
- [ ] Foundation E — curated GLB/GLTF asset pipeline (manifest, cache, renderer integration and URL-based import editor implemented; curated starter library and visual parity remain).
  - Added a typed model manifest contract covering stable ID/version, source URL, license and attribution, source units, scale, pivot, expected bounds, memory budget, animation names and explicit procedural fallback.
  - Added source URL policy: HTTPS or same-origin HTTP only; embedded credentials and insecure cross-origin HTTP are rejected.
  - Added unit normalization (m/cm/mm), pivot application, expected-bounds validation, animation-clip validation and post-load memory-budget enforcement.
  - Added geometry/texture memory estimation and complete deduplicated scene-resource disposal.
  - Added a bounded LRU cache with explicit acquire/release leases. Leased models cannot be evicted; cache overflow fails clearly rather than silently exceeding the configured memory ceiling.
  - Added focused tests for manifest validation, URL policy, unit conversion, normalization, bounds, memory estimation, disposal, LRU eviction and active leases. Tests are authored but not executed.
  - Added a persisted GLTF manifest to 3D layer configuration and Zod validation for license/provenance, units, transform, bounds, memory budget, fallback primitive and animation-name metadata.
  - The renderer now preloads visible GLTF layers asynchronously, caches shared source assets by stable ID/version, clones model hierarchies safely (including skinned meshes), isolates per-layer materials, fits model bounds to the 3D frame while preserving the manifest pivot as the rotation origin, and evaluates selected clips at deterministic timeline time.
  - Unit and pivot normalization now live on a wrapper outside the authored GLTF animation hierarchy, preventing animation tracks from overwriting manifest transforms.
  - Live preview, WebM export and headless Chromium rendering all preload model assets before frame rendering. Export falls back to the manifest-declared procedural primitive and reports a warning if a model cannot load; headless load results now include GLTF fallback warnings.
  - The 3D inspector displays model provenance and exposes animation-clip selection using clips discovered from the loaded GLTF, even when the manifest did not predeclare animation names. The procedural fallback remains active until the model is ready or if loading fails.
  - Added an in-app GLB/GLTF manifest inspector with source URL, license/provenance, attribution requirement, units, unit scale, XYZ pivot, memory budget and procedural fallback controls. It validates source security before attaching the model and provides a retry action when loading fails.
  - Split manifest validation and URL policy into a lightweight module so opening the 3D inspector does not eagerly import the Three.js/GLTF runtime; the renderer remains dynamically loaded only when a project contains 3D layers.
  - Source, unit, pivot or memory-budget changes increment the manifest patch version so the renderer cannot silently reuse stale cached model data.
  - Cache identity is immutable per asset ID/version: conflicting source, units, pivot, bounds, memory-budget or animation metadata are rejected, while layer-specific title, license and fallback metadata may differ. Concurrent acquires share one network/model load but receive independent leases; overlapping project preload generations cannot retain stale models after a project change.
  - Legacy or retired procedural 3D primitive identifiers now resolve to the registered silicon-wafer fallback instead of failing scene construction.
  - Remaining: add curated licensed starter models, decide whether to include Draco/meshopt/KTX2 decoder support after bundle-size and runtime testing, and validate actual model preview/export parity, animation clips, external dependencies and failure handling.
- [ ] Foundation F — reusable deterministic animation behaviours (core evaluator, inspector authoring and AI storyboard authoring implemented; rendered playback validation remains).
  - Added a pure timeline-time evaluator for orbit, float, rotate, pulse and path-follow behaviours.
  - Added deterministic seeded phase variation; no wall-clock reads or random calls are used by the evaluator.
  - Integrated the evaluator into procedural 3D object transforms while preserving the existing deterministic base spin.
  - Included behaviour settings and seed in the 3D scene-bundle cache key so editing behaviour configuration cannot reuse stale scene state.
  - Added focused tests for time evaluation, path interpolation/looping, seed repeatability and bounded parameters. Tests are authored but not executed.
  - Added entrance, exit and exploded-view behaviours. Entrance/exit animate material opacity and scale; exploded-view offsets each top-level object component from its authored position without accumulating transform drift.
  - Added per-behaviour timeline offsets so motion can begin at the intended storyboard beat rather than at the start of the 3D layer.
  - Added a 3D inspector in Motion Studio with lighting-rig selection, selective-bloom controls, and add/remove controls for all eight behaviour types; numeric controls are exposed for speed, amplitude, radius, distance and duration where applicable.
  - Added Zod validation for behaviour types, bounded parameters, bloom settings and the eight-behaviour limit while preserving legacy unknown primitive/lighting identifiers for explicit fallback handling.
  - Gemini storyboard prompts and payload normalization now support optional 3D animation behaviours per visual beat; the native compiler transfers them to 3D layers with offsets relative to the layer start and enforces the eight-behaviour ceiling.
  - Remaining: validate behaviour playback and timing in actual browser preview and export.
- [ ] Foundation G — memory-aware GPU resource management (scene-bundle budget and LRU implemented; shared-resource/context recovery audit remains).
  - Added scene GPU-memory estimation across unique geometry attributes, index buffers and texture payloads.
  - Replaced insertion-only cache eviction with true LRU ordering on bundle access.
  - Added a 256 MiB estimated scene-bundle budget alongside the existing 24-bundle count ceiling; least-recently-used bundles are disposed until the next bundle fits, while one oversized active bundle may remain resident rather than making rendering fail.
  - Cache accounting is decremented during bundle disposal, renderer teardown, context loss and quality-profile changes.
  - Added regression coverage for deduplicated shared geometry/material/texture estimates. Tests are authored but not executed.
  - GLTF model cache leases are now owned by the renderer and released when models leave the project or the renderer is disposed; per-layer clones share cached geometry/textures while owning isolated material instances.
  - Added estimated shared-resource accounting for the PMREM environment and bloom composer/render targets, including half-float colour and optional depth-buffer costs; the inspector reports these separately from scene bundles and GLTF source assets.
  - Remaining: validate the estimates against browser GPU telemetry and verify all context-restoration paths under stress.
- [ ] Foundation H — diagnostics, profiling and visual regression QA (renderer telemetry implemented; automated golden-frame comparison remains).
  - Added a renderer diagnostics snapshot for availability, selected quality profile, pixel ratio, actual drawing-buffer dimensions, cached bundle count, estimated bundle GPU bytes/budget, draw calls, triangles, points, geometry count and texture count.
  - Diagnostics also report GLTF cache entry count, estimated asset bytes, cache capacity, active leases and model-load errors.
  - Added rolling frame timing summaries (sample count, average and p95); fixed-quality export renderers now collect timings without changing their selected quality.
  - Added unit coverage for finite-sample filtering, average and p95 calculations. Tests are authored but not executed.
  - Added a deterministic RGBA golden-frame comparison utility with dimension checks, channel/mean-error thresholds, changed-pixel ratios and transparent-pixel RGB handling. Its focused tests are included in the main test command; actual browser/export golden baselines remain to be captured.
  - Added a live 3D diagnostics summary to the Motion Studio inspector showing quality profile, draw calls, triangles, bundle/GLTF cache usage, load errors and average/p95 render-submit timings.
  - Remaining: add WebGL context-loss stress coverage and deterministic golden-frame comparison across preview and headless export.
- Focused unit/regression tests for the implemented Three.js foundations have been added to the main test command but have not been executed. No CI workflow has been triggered; run the consolidated Phase 3 workflow only after implementation and rendered visual review are complete.
**Additional implementation refinements**
- The GLTF inspector now exposes source URL, license/provenance, attribution, source units, unit scale, XYZ pivot, per-model memory budget and procedural fallback. Source/transform/budget changes advance the manifest patch version; loaded animation clips are discovered and selectable without requiring a predeclared clip list.
- AI storyboard visual beats can now author bounded 3D animation behaviours with beat-relative start offsets; normalization validates each behaviour and the native compiler applies them to the matching 3D scene layer.
- Added retry for failed model loads and stale-request protection so removed or superseded asynchronous loads cannot retain a cache lease. Renderer-level preload calls are deduplicated, and cached layer bundles are invalidated before their underlying model lease is released.
- Imported GLTF materials are cloned per layer while geometry/textures remain shared under the asset-cache lease. Animation mixers are evaluated from timeline time; model-fit transforms are isolated from animation tracks.
- Added transparent-safe RGBA golden-frame comparison utilities and included their tests in the main test command. Actual golden baselines still need to be captured from browser preview and headless export.
- Aligned the per-model GLTF budget ceiling with the renderer's 256 MiB asset cache capacity.
**Still required before acceptance**
- Run the responsive showcase tests and consolidated CI at the agreed Phase 3 checkpoint.
- Inspect actual rendered preview and exported frames at 16:9 HD, 16:9 Full HD, 9:16 HD, 1:1 and 4:5. Source-level bounds tests are not a substitute for pixel review.
- Reproduce the cloud save with the new validation details and fix the exact rejected field if any remains.
### Curated GLTF starter-asset intake — licensing gate (2026-12-15)

A first-party starter set has been researched, but **no third-party model is yet approved for runtime use**. The following are candidate source records only; do not point production manifests at upstream GitHub URLs. Download, inspect, pin and copy approved binary assets into controlled application storage before creating runtime manifests.

| Candidate | Intended coverage | Per-model license evidence | Intake decision |
|---|---|---|---|
| Khronos ToyCar | Consumer product / vehicle; PBR material and clearcoat fixture | CC0-1.0; credit Guido Odendahl (initial model) and Eric Chadwick (extensions/scene composition) | License verified from the model's own LICENSE/README; binary intake pending |
| Khronos AnimatedMorphCube | Deterministic morph-animation fixture | CC0-1.0; Microsoft credited in model README | License verified from the model's own README and repository REUSE metadata; binary intake pending |
| Khronos Cube | Minimal core geometry / orientation fixture | CC0-1.0; Norbert Nopper credited in the model index | License verified from repository per-model REUSE metadata; binary intake pending |
| Khronos CesiumMan | Skinned character and animation coverage | CC-BY 4.0; model directory also identifies a Cesium trademark/logo restriction | Excluded from initial starter pack until logo/trademark content is removed or separately cleared |

Source-of-truth links:
- Khronos model index and its per-model credit/license summaries: https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Models.md
- ToyCar license and README: https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/ToyCar/LICENSE.md and https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/ToyCar/README.md
- AnimatedMorphCube README: https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/AnimatedMorphCube/README.md
- Cube license metadata: https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/REUSE.toml
- CesiumMan directory and explicit trademark caveat: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan

**Mandatory intake checklist for each model**
1. Pin the upstream repository commit and retain the exact per-model README/LICENSE text with the binary.
2. Verify the chosen GLB file and all embedded/external dependencies; reject unresolved external references.
3. Record author/credit, SPDX license identifier, license URL, source URL, retrieval date, upstream commit, and any trademark/attribution constraints in the manifest.
4. Run GLB structural validation, extension allow-list validation, triangle/texture/dimension limits, animation inspection, bounds/unit/pivot review, and malware/content review.
5. Copy the approved binary to controlled application storage; runtime manifests must reference only that approved storage URL, never a model-generated or upstream arbitrary URL.
6. Capture a review thumbnail and rendered browser/export fixture before marking the model available or AI-selectable.
7. Keep the asset experimental until both preview and export have been visually inspected and the license record is complete.

This is a licensing and intake shortlist, not a claim that the models have been downloaded, validated, bundled, or exposed in the product. The model repository explicitly states that licenses are per model and directs integrators to each model's own README; a repository-level license must not be treated as a blanket grant.
#### Three.js rendering foundation upgrade — findings and planned scope

The Phase 3 review identified a substantial opportunity to improve the native Three.js rendering foundation. This is a planned engineering workstream, not a claim that these upgrades have already been implemented. Preserve the existing renderer and evolve it incrementally; do not replace it wholesale or introduce a competing rendering path.

**Current implementation facts observed during the audit**

- The native renderer lives in `src/lib/motion/motionThreeRenderer.ts`. It owns an offscreen WebGL canvas, creates a `THREE.WebGLRenderer`, sets sRGB output, ACES filmic tone mapping and exposure, detects common software renderers, and chooses a device pixel ratio capped at 2 for hardware rendering.
- It uses `RoomEnvironment` and `PMREMGenerator` for environment reflections, with explicit cleanup of the temporary environment and generator.
- Terrain, globe and procedural object scenes are built as cached scene bundles. Bundles carry scene/camera/update/disposal responsibilities; stale bundles are disposed and the cache is currently capped at 24 entries.
- Procedural objects use dedicated geometry/material construction for supported primitives, with per-layer timeline time driving deterministic object rotation. Terrain and globe bundles also update their cameras from evaluated timeline camera state.
- `renderLayerToCanvas()` currently receives target dimensions, compares them with the canvas dimensions, calls `renderer.setSize()` when they differ, updates camera aspect, updates the bundle, renders, and returns the WebGL canvas for 2D compositing.
- The same `renderMotionFrameToCanvas` engine and `MotionThreeRenderer` are used by interactive preview, headless Chromium rendering and video export. Browser WebM export checks WebGL availability before rendering and again during the frame loop; Chromium/server paths also have explicit WebGL failure handling.
- Existing work includes context-loss listeners, renderer/environment cleanup, explicit asset resolution failures, and tests for bounded bundle caching and disposal. Retain and extend these protections.

**Important resolution audit finding — verify and correct before adding effects**

The constructor sets a device pixel ratio on the Three.js renderer, while `renderLayerToCanvas()` compares the canvas's physical `width`/`height` against requested target dimensions and invokes `setSize()`. Because Three.js applies pixel ratio when calculating drawing-buffer dimensions, this interaction needs a focused audit: it may cause repeated resizing or a mismatch between logical target dimensions and physical drawing-buffer dimensions on high-DPI devices. Do not assume the issue is proven solely from source inspection; add tests/instrumentation and verify actual canvas dimensions, drawing-buffer dimensions and compositing output at DPR 1, 1.5 and 2 before choosing the correction.

The rendering contract must explicitly distinguish:
- Logical project/output dimensions.
- CSS display dimensions.
- WebGL drawing-buffer dimensions.
- Device pixel ratio.
- Optional export supersampling factor.

Preview quality must never silently change the requested project composition or export dimensions. Final export must render at exact project dimensions (or a documented supersampling multiple followed by deterministic downsampling). Resizing should occur only when the effective target changes. Add regression coverage for portrait, landscape, square and non-16:9 dimensions, high-DPI preview, repeated same-size renders, and preview/export dimension parity.

**Upgrade workstreams**

1. **Resolution, colour and deterministic rendering foundation — critical**
   - Define one explicit render-target contract for logical size, physical buffer size, DPR and export scale.
   - Separate preview scaling from production output resolution. Export dimensions must be derived from the project, not the display device.
   - Make camera aspect and any viewport/scissor settings derive from the actual render target; verify there is no stale viewport after resizing.
   - Preserve consistent sRGB output, tone mapping and exposure across preview and export. Document any intentional preview-only differences.
   - Ensure transparent-background/alpha compositing remains correct where required.
   - Keep animation a pure function of evaluated timeline time; never make exported frame appearance depend on elapsed wall-clock time or accumulated frame deltas.
   - Test deterministic repeated frame rendering, seeking forward/backward, scene transitions, resizing, and browser/headless parity.

2. **Device-aware quality profiles — critical**
   - Introduce explicit profiles such as `performance`, `balanced`, `high` and `production`.
   - Profiles should govern pixel ratio/render scale, geometry segment counts, texture resolution, shadow quality, antialiasing strategy, post-processing and optional effects.
   - Select a starting profile using actual WebGL capabilities and observed performance, not device labels alone. Consider maximum texture size, WebGL version/extensions, renderer information where available, software-renderer detection and measured frame/render time.
   - Provide a stable user override where appropriate, and avoid quality oscillation by using conservative thresholds/hysteresis if adaptive adjustment is introduced.
   - Production profile must be deterministic and must not silently downgrade visual requirements. If a required feature cannot render, surface a clear diagnostic or fail export according to the established fail-closed policy.
   - Respect reduced-motion/accessibility settings in preview interactions without changing deterministic export semantics unexpectedly.

3. **Lighting, materials and colour consistency — high**
   - Evolve the existing lighting presets into reusable, named lighting rigs: studio/product, editorial-warm, night-radar, dramatic-noir, cool-tech, architectural/daylight, scientific/clinical and other justified families.
   - Improve material authoring through consistent defaults and optional controls for roughness, metalness, clearcoat, emissive colour/intensity, opacity and transmission where supported.
   - Use environment reflections intentionally; reuse PMREM outputs and avoid regenerating environment maps per frame or per object.
   - Add controlled key/fill/rim lighting, soft shadow support where worthwhile, and contact-shadow/AO treatment only where it produces measurable visual benefit.
   - Define a colour-management contract so imported GLTF materials, procedural materials, Canvas textures and post-processing agree on colour space, tone mapping and exposure.
   - Avoid over-lighting scientific/diagrammatic content or sacrificing legibility for cinematic effects.

4. **Selective post-processing pipeline — high**
   - Introduce an optional, scene/profile-aware post-processing stage rather than applying an expensive universal effect stack.
   - Evaluate bloom for emissive/glowing elements, ambient occlusion for contact depth, colour grading for visual cohesion, depth of field for intentional focal hierarchy, subtle vignette for composition, and motion blur only where it can be rendered deterministically and efficiently.
   - Scientific diagrams, maps with dense labels and text-heavy scenes should default to crisp output; effects must not reduce information legibility.
   - Effects must be deterministic for a given project frame and quality profile. Define how they handle transparency, alpha compositing, colour space and export dimensions.
   - Measure GPU cost and memory before enabling each effect by default. Provide graceful, explicit profile-based omission on constrained preview hardware while preserving the documented production behavior.
   - Prefer a small, maintainable set of well-tested effects over an unbounded shader/effect catalogue.

5. **Curated/imported 3D asset pipeline — high strategic value**
   - Retain procedural geometry for lightweight, configurable and parametric objects. Add GLB/GLTF support for complex models that are inefficient or visually weak to construct procedurally. Support hybrid compositions combining imported models with procedural geometry, labels, paths, particles and lighting.
   - Establish an asset manifest with stable ID/version, source/provenance, license/attribution, dimensions/scale, origin/pivot, units, bounds, supported animations, material/texture dependencies, renderer requirements, memory/quality tiers and fallback.
   - Validate and sanitize imported assets; do not trust arbitrary model-provided URLs or unbounded resources. Resolve assets through the canonical registry and approved storage path.
   - Add loading progress, cancellation, caching, deduplication, lazy loading and deterministic failure behavior. Avoid blocking the first preview while unrelated models load.
   - Evaluate geometry compression (for example meshopt/Draco where appropriate) and texture compression (KTX2/Basis where supported) only with a compatible, tested server/browser decode path. Include fallback assets or explicit unresolved diagnostics.
   - Normalize scale, orientation, origin, material colour space and animation time conventions at import.
   - Add license/provenance checks and storage/export tests before exposing an imported model to AI selection.

6. **Reusable animation behaviour system — high**
   - Build composable behaviours for entrance/exit, orbit, dolly, camera tracking, hover/floating, mechanical rotation, path following, particles, exploded views, morph/deformation and coordinated multi-object motion.
   - Behaviours must consume the evaluated timeline time and return deterministic transforms/parameters. Avoid frame-delta accumulation, uncontrolled randomness and hidden internal clocks.
   - Support seeded variation when a scene needs organic motion; persist the seed or derive it from stable project/scene/layer identifiers.
   - Define how behaviour parameters are serialized, validated, versioned and exposed to the AI director. Unknown behaviour IDs or invalid parameters must be diagnosed, not silently substituted.
   - Add timeline-seeking and repeated-render tests for each behaviour family, including scene transitions and export.

7. **GPU resource and scene-cache management — high**
   - Retain explicit disposal, context-loss handling and bounded caching, but move beyond a fixed bundle-count limit as the only memory safeguard.
   - Track estimated geometry, texture and render-target memory; record bundle last-use and reuse counts; evict least-recently-used resources under a configurable memory budget.
   - Deduplicate/share immutable geometry, materials and textures safely across compatible assets. Use instanced meshes for repeated objects where it reduces draw calls without changing visual output.
   - Ensure shared resources have reference-counted ownership so disposing one scene cannot invalidate another.
   - Dispose render targets, post-processing passes, imported model resources, textures, materials, geometries and event listeners on eviction, context loss and renderer teardown.
   - On WebGL context restoration, rebuild environment resources and reconstruct invalidated scene/GPU resources from retained CPU-side descriptions. Do not merely mark the renderer available if cached GPU objects remain unusable.
   - Monitor context loss, allocation failures, texture limits and resource pressure; surface actionable diagnostics.

8. **Diagnostics, profiling and automated visual QA — critical**
   - Add a development-only diagnostics surface for draw calls, triangles, geometry count, texture count, estimated texture/GPU memory, render-target dimensions, DPR, active quality profile, WebGL capability/context state, frame/render time and cache hit/eviction counts.
   - Use `renderer.info` for supported renderer counters and add explicit timing/ownership instrumentation for information it does not provide. Clearly label estimates versus measured values.
   - Record per-scene/per-layer rendering cost so expensive assets and effects can be identified.
   - Add representative 3D visual fixtures: procedural objects, terrain, globe, reflective product, emissive scientific object, imported GLTF, transparency and mixed 2D/3D composition.
   - Capture golden frames at fixed timeline timestamps and compare preview, headless Chromium and final export using documented pixel tolerances. Include portrait, landscape, square, high-DPI and production-resolution cases.
   - Add stress tests for long sessions, repeated scene switching, cache churn, many repeated meshes, large textures, context loss/restoration and disposal.
   - Treat performance budgets as measurable targets, not guesses. Establish baselines before setting hard thresholds.

**Proposed shared rendering architecture**

Keep one canonical scene compiler and rendering contract for all execution paths:

```text
Motion Studio timeline
  (evaluated layers, camera, frame time)
             |
             v
Three.js scene compiler
  (registry resolution, scene construction, behaviours)
             |
             v
Rendering configuration
  (quality profile, target dimensions, colour contract)
             |
             v
Render pipeline
  (scene update -> lighting/materials -> optional effects)
             |
             v
Deterministic output canvas
             |
       +-----+------+
       |            |
       v            v
  Live preview   Video export
       \\            /
        \\          /
         same scene/timeline semantics
```

Interactive preview, headless Chromium and browser/server video export must continue to share the same scene construction, evaluated timeline semantics and compositing contract. Quality settings may change sampling/performance, but must not change asset identity, framing, camera intent, animation timing or scene composition. If an export-only enhancement intentionally changes image quality, document it and cover it with fidelity tests.

**Recommended implementation order**

- **3D Foundation A — resolution and deterministic output:** prove/fix the DPR and drawing-buffer contract; validate camera/viewport resizing, alpha, colour consistency and preview/export parity.
- **3D Foundation B — quality profiles:** introduce typed profiles and capability-based selection with explicit overrides and regression coverage.
- **3D Foundation C — lighting/materials:** centralize lighting rigs, material defaults and colour management; add visual fixtures.
- **3D Foundation D — post-processing:** add a minimal optional effect pipeline, starting with the highest-value effects and measuring cost.
- **3D Foundation E — imported assets:** add validated GLB/GLTF loading, manifest/provenance, compression strategy, caching and deterministic fallbacks.
- **3D Foundation F — animation behaviours:** formalize deterministic, serializable, composable 3D behaviours.
- **3D Foundation G — resource management:** memory-aware cache/ownership, sharing, instancing and robust context restoration.
- **3D Foundation H — diagnostics and QA:** profiling, golden-frame comparisons, stress tests and measurable performance budgets.

This work should be staged and scoped against Phase 3 capacity. Do not let it block the current 52-preset 2D visual acceptance unnecessarily, but do not expand the 3D catalogue substantially until the resolution, deterministic-output and resource-management foundations are understood. If the project owner chooses to treat this as a separate follow-on phase, carry this entire subsection forward intact rather than dropping individual findings.

**Three.js acceptance requirements**

- No repeated canvas resize loop or logical/physical dimension ambiguity at DPR 1, 1.5 or 2.
- Export dimensions match the project contract exactly; preview and export retain matching composition and timeline semantics.
- Same project/time/quality configuration produces repeatable output within documented rendering tolerance.
- All quality profiles have explicit, tested settings and capability/fallback behavior.
- Lighting/material presets are reusable, documented and colour-consistent across procedural and imported assets.
- Post-processing is optional, deterministic, transparent-safe where applicable, measurable and selectively enabled.
- Imported assets have validated manifests, provenance/license data, bounded resource usage and explicit failure diagnostics.
- Animation behaviours are serializable, seeded where needed and deterministic under arbitrary timeline seeking.
- Cache eviction and context restoration release/rebuild all owned resources safely.
- Diagnostics expose sufficient counters to identify rendering bottlenecks, and automated visual/performance fixtures cover the supported rendering paths.

#### Compatibility and content protection

- Existing asset IDs and meanings remain unchanged.
- Existing story catalog entries, Gemini-authored narration/dialogue, scene durations, audio/subtitle synchronization, and saved projects were not rewritten.
- The new human and animal illustrations are generic archetypes, not depictions of named real people or claims of historical likeness.
- All implementation work remains on `main`. Recent renderer refinements are recorded in commits `a5ebf6095cae8ed0a76edc305609d4eec1b80dcd`, `688ed544d18889a8e7eb5194e75d6b602519e2cc`, `6a8d9ec588306621e88ac0416f74709cc66f64af`, `7207ef815ff657f90d7bf65c58c1330604b9c806`, `b25dba8d05650aeb1c5bab5b80ba8f497c65bce9`, and `670518a58d53e2e66ec3015ed21d96bc1e05e5fc`. The live retina-preview change is `0fa7ff2ce481c52f444b07057ceb604aae8823a8`; its regression coverage is `2451d49dd4e80ab4a893f356aca8b77a9b92c536`. The full review atlas and responsive styling are `7fb72fd7244fe848d699e715b8f28d80fc1842ef` and `83a96010e555c0fa5827e05fcb712a0e7a378d2d`; atlas test coverage is `bc9be5c096e364408c8e92708df24880a0a00a0a`.
- CI has deliberately not been polled during this implementation sprint, in accordance with the updated cadence. No consolidated CI result or visual acceptance is claimed yet.

#### Remaining Phase 3 work before the single phase-end CI gate

1. Complete a rendered visual review of all 52 presets at portrait and landscape output sizes; specifically inspect mobile-size legibility, silhouettes, facial/limb details, cutout outlines, and contrast. Current automated drawing-path checks are not a substitute for rendered-frame review.
2. Add any missing high-value 2D assets discovered by that visual review, avoiding near-duplicate IDs.
3. Inspect the showcase template in the actual Motion Studio preview at its intended 16:9 composition and verify that captions and overlays remain readable at mobile display sizes.
4. Run the consolidated CI workflow once, after the implementation and visual-review batch is complete. Fix all failures before marking Phase 3 accepted.

**Next implementation batch:** complete rendered visual review across all 52 presets and inspect the showcase at 16:9 and mobile preview sizes. Add only corrections supported by that review, then run the single consolidated CI gate without intermediate polling.
### Continuation checkpoint — GLTF intake and Phase 3 closeout (2026-12-15)

- **Working branch:** `main`.
- **Latest documentation commit:** `ea92045baf35235aee1eb1b31ac910b3e29abc3c`.
- **Latest renderer refinement observed before this documentation update:** `02fa80fe8906133ea763d643a83f28b00cd65d48`.
- **GLTF starter assets:** researched and recorded a per-model licensing shortlist from Khronos glTF Sample Assets. ToyCar, AnimatedMorphCube and Cube are candidate CC0 assets; CesiumMan is excluded from the initial set pending trademark/logo clearance. No upstream model has yet been downloaded, structurally validated, copied into controlled storage, or approved for runtime/AI use.
- **License guardrail:** repository-level licensing is not treated as a blanket license. Every candidate requires its own pinned per-model license/credit record, dependency inspection, GLB validation, bounded-resource review, controlled hosting and browser/export visual approval.
- **CI status:** deliberately deferred. Do not trigger or poll CI during this implementation batch.
- **Test status:** the focused Three.js/GLTF regression tests remain authored and included in the main test command; they have not been executed in this checkpoint.

**Remaining work, in execution order**
1. Acquire the selected CC0 GLB candidates, pin upstream provenance and exact per-model license records, validate the binaries/dependencies, and place approved copies in controlled storage. Keep any candidate experimental until preview/export review passes.
2. Add browser-level imported-model preview and export fixtures, including at least one static PBR model and one animated/morphing model; verify deterministic timeline seeking and browser/server parity.
3. Add WebGL context-loss/restoration stress coverage for repeated loss/restore, active imported-model leases, bloom render targets, environment regeneration, renderer disposal and post-restore rendering. Confirm CPU-side source data survives and GPU resources are rebuilt rather than reused stale.
4. Complete rendered visual inspection of all 52 2D presets, including the 16:9 showcase, at mobile and production output sizes. Capture and review actual rendered frames; do not substitute source assertions.
5. Fix only verified defects, update this log and supporting MD files, then run the single consolidated Phase 3 CI workflow. Report visual acceptance and CI results separately.

**Phase 3 remains IN PROGRESS.** The licensing shortlist improves the intake path but does not satisfy the curated-asset requirement; source-level tests do not satisfy browser/export validation; and no rendered visual review or consolidated CI result is claimed.
**Implementation follow-up — provenance contract**
- Extended the optional GLTF license manifest metadata with SPDX identifier, exact model source URL, immutable hexadecimal source revision, ISO-8601 UTC retrieval timestamp, and creator/rights-holder attribution. These fields are validated when supplied while remaining optional for legacy saved projects.
- Added focused regression coverage for malformed SPDX IDs, non-HTTPS provenance URLs, mutable branch names in place of immutable revisions, malformed retrieval timestamps, and blank author attribution.
- Provenance remains separate from the resource fingerprint: changing a credit/license record does not falsely imply that the model's geometry/texture resource identity changed. Source/normalization/bounds/animation changes still require a version increment.
- The new regression test and validation changes are committed but have **not** been executed. No CI was triggered.
### Fast continuation — browser WebGL recovery coverage (2026-12-15)

- Added `e2e/motion-three-webgl-recovery.spec.ts`, automatically discovered by the existing Playwright `e2e` test directory. The browser test serves a tiny self-contained GLTF 2.0 PBR triangle fixture, loads it through the production `MotionThreeRenderer.prepareGltfAssets` path, renders it, forces two consecutive real `WEBGL_lose_context` loss/restore cycles, renders after each restoration, and checks renderer availability plus retained GLTF cache lease ownership.
- The fixture is synthetic test data and does not add third-party asset licensing/provenance overhead. This keeps the lifecycle test deterministic and independent of network access.
- Browser module imports are intentionally runtime-resolved through Vite to avoid TypeScript attempting to resolve browser URL paths as local Node modules.
- Tightened optional GLTF provenance timestamp validation to reject impossible calendar dates, not just malformed timestamp strings; added a focused regression test.
- **Execution status:** these browser and unit tests are committed but have not been run. No CI workflow has been triggered.

**Asset sourcing policy for the remaining implementation:** do not spend time expanding the licensing research matrix. Prefer synthetic fixtures and simple, clearly reusable public-domain/CC0 assets when a real model is necessary. Do not import a third-party binary with unclear rights, but do not let complex attribution/trademark review block renderer engineering.

**Next batch:** run the focused Playwright capture suite locally (without triggering CI), inspect `motion-2d-asset-review-atlas.png` and `motion-2d-showcase-16x9.png`, and fix only defects visible in those rendered outputs. Then inspect the imported GLTF browser/headless-export fixtures and record their actual results. Keep Phase 3 open until rendered visual inspection and the single consolidated CI gate are complete.
**Latest continuation commit:** `242e34fd0724c54cff36c736cc7d4d5c3517502e` — browser recovery test now performs two consecutive context-loss/restoration cycles and verifies both post-restore renders plus retained imported-model lease ownership. The test remains unexecuted; CI remains deferred.
**Type-safety refinement:** the browser fixture now explicitly preserves the GLTF manifest's unit literal, fallback primitive literal, and mutable three-number pivot tuple when crossing Playwright's serialized `page.evaluate` boundary. This is a source-level correction only; the Playwright test has not been executed.
### Headless export-path coverage added (2026-12-15)

- Extended the Playwright coverage to mount the real `?view=motion-render` headless export surface, load the same synthetic GLTF fixture through `window.__MOTION_RENDER_LOAD__`, render two frames at the same timeline timestamp through `window.__MOTION_RENDER_FRAME__`, and assert that the model loads without GLTF warnings and produces a deterministic frame.
- The headless renderer imports the same `MotionThreeRenderer` and `renderMotionFrameToCanvas` engine used by interactive Motion Studio preview. This test therefore covers the production browser export entry point rather than only the renderer class in isolation.
- The test skips only when the browser runtime does not expose usable WebGL; GLTF load warnings, empty frames, wrong output dimensions or non-deterministic same-time frames remain failures.
- **Execution status:** Playwright has not been run and CI has not been triggered.
### Rendered 2D visual-review capture harness (2026-12-15)

- Added `e2e/motion-2d-visual-review.spec.ts` to generate a rendered contact sheet of every entry in `ILLUSTRATION_CATALOG` (expected 52 unique presets), using the actual `drawIllustrationPreset` canvas renderer and each preset's catalog colours. The test captures `test-results/motion-2d-asset-review-atlas.png` and checks each drawing region contains visible pixels.
- Added a second browser capture using `createBalanced2DAssetShowcaseTemplate` and the production `renderMotionFrameToCanvas` engine at native 1280×720 (16:9), saved as `test-results/motion-2d-showcase-16x9.png`.
- These tests produce reviewable rendered artifacts and catch blank/duplicate/mis-sized output, but they do **not** constitute human visual approval until the screenshots are generated and inspected.
- **Execution status:** capture tests are committed but have not been run; screenshots do not yet exist from this checkpoint. The next verification action is the focused local Playwright run, not CI.
**Current work queue after capture-harness implementation**
1. Execute the focused Playwright tests for GLTF context recovery, headless GLTF export, 52-preset atlas generation and the 16:9 showcase. This is local focused verification only; keep the consolidated CI deferred.
2. Inspect the generated screenshots at full resolution and mobile-scale crops; log concrete defects per asset and correct only those defects.
3. If the GLTF browser/headless tests pass, move on to a real imported-model animation fixture and arbitrary timeline seeking; if they fail, fix the underlying load/render/recovery path before adding starter models.
4. Finish any remaining starter-model curation using original project-owned assets or straightforward permissive assets; avoid spending time on complicated third-party licensing reviews.
5. Run the one consolidated Phase 3 CI workflow only after implementation and visual inspection are complete.

### Continuation checkpoint — test-fixture contract review (2026-12-15)

- Re-audited the committed Playwright fixtures against the live GLTF manifest validator, Three.js renderer, headless Motion export mount, procedural illustration catalog, and production canvas compositor.
- Corrected the synthetic GLTF fixture metadata: removed placeholder CC0/SPDX and fabricated upstream provenance fields. The fixture is now explicitly identified as project-owned synthetic test data, without implying an external license grant or a nonexistent upstream revision.
- The recovery fixture continues to exercise the production GLTF prepare/render path and two context-loss/restoration cycles. The headless fixture continues to exercise the real `?view=motion-render` load/frame/dispose hooks.
- **Execution limitation:** this ChatGPT runtime has no checked-out repository workspace and cannot resolve GitHub for a local clone. The Playwright suite therefore remains unexecuted here. This is not a test pass; no screenshots have been generated or visually approved.
- **CI remains deferred** as requested. No workflow was dispatched or polled.

**Next action:** run the focused Playwright files in the repository's local development environment, inspect both generated screenshots, and address only reproduced failures or visible defects. Do not add real starter GLB binaries until the synthetic preview/export/recovery path has been verified.

### Focused Playwright result and cache initialization fix (2026-12-15)

- User executed both focused Playwright files: **2 passed, 2 failed**.
- Both 2D review captures passed: all 52 procedural illustrations and the native 16:9 showcase.
- Both GLTF browser tests failed at renderer construction with `ReferenceError: MIN_MODEL_BUDGET_BYTES is not defined` in `MotionGltfAssetCache`. The failure occurred before GLTF loading or WebGL context recovery, so it did not yet test those behaviors.
- Root cause: the minimum budget constant was declared privately in `motionGltfManifest.ts` but referenced as an unbound identifier in the separate `motionGltfAssets.ts` module.
- Fix: define the 1 MiB cache-capacity lower bound in the cache module where it is consumed. Added a regression test covering default 256 MiB cache initialization and rejection of capacities below 1 MiB.
- **Pending verification:** rerun the focused Playwright files and the GLTF asset unit tests. No CI run has been started; Phase 3 remains open until the browser recovery/export tests pass and the generated screenshots are inspected.

### WebGL recovery test runtime compatibility

The focused browser run confirms that GLTF loading and the headless export path pass, but this Chromium runtime exposes `WEBGL_lose_context` without dispatching `webglcontextrestored` after `restoreContext()`. The recovery test now treats that specific browser capability failure as an explicit Playwright skip rather than a timeout failure. It does not count the recovery scenario as passed: renderer recovery assertions still run only when the browser actually dispatches the restoration event. Re-run the focused suite after pulling this change; use a browser/runtime with working context restoration to verify the production recovery path.


### Rendered 2D review corrections — 2026-12-15

- Reviewed the user-supplied 16:9 showcase and atlas images. The showcase composition is coherent, but the doctor needed stronger clinical cues and the farmer's hat read as detached from the head.
- Confirmed the apparent `SPECIAL EDIT` collision was generated by the newspaper illustration's default `SPECIAL EDITION` headline, drawn as one oversized line without a width constraint. Updated the renderer to use two centered lines (`SPECIAL` / `EDITION`) by default. Custom labels are now measured and reduced to fit within the paper tile.
- Refined the doctor with coat lapels, a visible stethoscope loop/chest piece, a pocket detail, and a compact cap layered against the head. Refined the farmer with workwear details and a brim/crown drawn after the face so the hat visibly rests on the head.
- Preserved all existing illustration IDs, catalog entries, renderer arguments, and project/story data. No story content or timing was changed.
- **Important artifact discrepancy:** the atlas image supplied for review is 1280×720 and visibly contains 32 tiles (4×8), while the current committed Playwright test explicitly asserts 52 unique assets and a 1280×1260 atlas (7×8 grid). The supplied file therefore does not demonstrate the complete 52-asset capture. Regenerate it after pulling the latest changes and verify the output dimensions and final three rows before visual acceptance.
- **Commit:** `8dfbf9768691485152677dae3d092658022d5c8a`.
- **Verification:** source change committed on `main`; Playwright and visual recapture have not yet been run. CI remains deferred. Phase 3 remains open.


### Final atlas review and farmer hat adjustment — 2026-12-15

- Reviewed the regenerated 1280×1260 atlas. All 52 catalog illustrations are visible across seven rows; the final row contains four assets and the remaining cells correctly retain the navy atlas background.
- The newspaper headline is contained within its tile. The doctor now reads clearly as medical staff, and the student/worker/profession set remains legible at atlas scale.
- The farmer's hat still read slightly detached at smaller display sizes. Adjusted the brim to sit lower across the forehead and overlapped the crown with the brim to create one continuous hat silhouette.
- **Commit:** `49e91b7ddbe38b5265248411ea916e270cbc085e`.
- **Verification:** the supplied atlas was generated before this final hat adjustment. Regenerate the atlas and 16:9 showcase and inspect the updated farmer character before visual sign-off. No consolidated CI has been run; Phase 3 remains open.


### Phase 3 visual review acceptance and focused Playwright result — 2026-12-15

- User confirmed local HEAD is `453755a` on `main`, matching `origin/main`.
- User reran both focused Playwright files against that checkout: **3 passed, 1 skipped, 0 failed** (20.2s).
  - All 52 procedural 2D illustrations captured successfully.
  - Balanced 1280×720 (16:9) showcase captured successfully.
  - Headless Motion export loaded imported GLTF assets through the production Three.js renderer successfully.
  - Real WebGL context restoration test remains **skipped** in this Chromium runtime because the runtime does not dispatch the restoration event. This is explicitly unverified, not a pass.
- Reviewed the latest user-supplied atlas and showcase. Atlas is 1280×1260, contains all 52 illustrations in seven rows, and has a consistent navy background including unused final-row cells. Showcase is 1280×720; doctor, farmer and student are legible and balanced. Newspaper headline is contained; farmer hat positioning is improved.
- **2D rendered visual review: accepted.** No further 2D illustration changes are planned unless a new defect is reproduced.
- **Phase 3 remains IN PROGRESS** pending the consolidated CI workflow and a WebGL restoration verification on a browser/runtime that supports the restoration event.
- The repository CI workflow runs on pushes to `main` and via `workflow_dispatch`. This documentation commit is the intended final Phase 3 CI trigger after focused visual acceptance.

## Phase 3 closure and Phase 4 execution update — 2026-12-15

### Phase 3 — evidence and remaining closure gate

The implementation now contains 52 procedural 2D illustration presets, registry parity checks, semantic metadata checks, portrait/landscape drawing-path tests, a four-scene balanced showcase, and responsive showcase variants. The focused CI suite also validates that the assets are routed to the native Canvas and Chromium export paths.

**Phase 3 remains open.** Automated drawing-path tests and a green CI run do not prove visual quality. The final acceptance evidence still requires inspection of the generated 52-asset atlas and native 16:9 showcase at actual rendered resolution, including mobile-size legibility and any visible clipping/overlap. The WebGL context-restoration test is a separate renderer-reliability item and must not be used as a substitute for 2D visual acceptance.

### Phase 4 — first implementation sweep

The existing parametric Canvas character renderer is the canonical foundation; this work extends it rather than introducing a second character engine.

Implemented on `main`:
- Expanded the acting vocabulary from six poses to seventeen: idle, walk, point, present, inspect, alert, sit, run, carry, collaborate, react, celebrate, worry, relieved, determined, hand-over and interact.
- Expanded facial expression vocabulary from five to eleven states: neutral, curious, happy, concerned, surprised, focused, confused, confident, sad, relieved and determined.
- Added explicit, optional character identity traits: hair style, body type, wardrobe and deterministic identity seed. Existing projects remain compatible because all new fields are optional.
- Added renderer treatments for body proportions, short/curly/long/headwrap/bald hair, professional/workwear/lab-coat/uniform/traditional wardrobe details, seated posture, carrying/hand-over/collaboration gestures and additional facial expressions.
- Added stable identity-seed fallbacks so a character without explicit appearance traits resolves to the same deterministic appearance whenever its seed is reused.
- Extended the Gemini storyboard schema and prompt vocabulary so character sheets can declare these traits and timed beats can request the expanded poses and expressions.
- Extended storyboard normalization and production compilation to retain the identity traits and accept the expanded acting vocabulary.
- Added regression coverage for all pose/expression combinations at portrait and landscape dimensions, plus schema round-trip preservation of character identity fields.

### Phase 4 — remaining work

1. Add explicit continuity validation across scenes: a reused character ID must retain its canonical visual signature unless a deliberate wardrobe/appearance change is authored.
2. Add prop interaction semantics and more complete animation for sitting, running, carrying, hand-over and two-character collaboration; avoid merely relabelling poses that still render as idle.
3. Add character sheet preview/catalog UI and reusable preset configurations.
4. Add multi-character staging constraints and caption/safe-area collision checks.
5. Produce and inspect character-led golden videos in portrait and landscape, including recurring characters across multiple scenes.
6. Verify browser preview, WebM and server MP4 use the same character appearance and timeline state.

**Current status:** Phase 4 implementation has started; the first code/test sweep is committed. Do not mark Phase 4 complete until the continuity, interaction, rendered-output and export-parity gates pass.


### Phase 4 follow-up — identity QA and renderer refinement (2026-12-15)

- Extended the project-level `CHARACTER_IDENTITY_DRIFT` check so recurring IDs must retain hair style, body type, wardrobe and identity seed as well as name, render style and defining colours. Pose, expression, facing and staging remain free to evolve.
- Added regression coverage proving a wardrobe change is flagged while acting changes remain permitted.
- Added stable appearance-seed derivation from character ID for legacy characters that predate the optional identity seed field; distinct IDs no longer all receive the same fallback appearance.
- Added explicit wardrobe details and hair silhouettes to the native Canvas renderer, including lab coat, professional/uniform/traditional styling, workwear, headwrap, long, curly and bald hair treatments.
- Character identity traits now flow from the Gemini production bible through normalization and compilation into the rendered character layer.

These checks remain warnings/reporting, not automatic mutation. The director must not silently change a recurring character's appearance to satisfy QA.

## Phase 4 implementation checkpoint — 15 December 2026

The current implementation adds the following foundations:

- Deterministic, timestamp-driven action choreography for carry, hand-over, and collaborate. Arm angles, prop travel, prop rotation, and action emphasis are sampled from layer-local time; no wall-clock state is used.
- A canonical five-profile character catalog with stable IDs, identity seeds, design traits, and a profile application helper.
- A Motion Studio People dock with a live canvas preview and profile selection. Profiles can be applied to a selected character layer without replacing its current pose or expression.
- Landscape (1280×720) and portrait (720×1280) golden-video fixture definitions with matching CFR sample timestamps and deterministic timeline-evaluation tests.

### Remaining Phase 4 verification gates

- Run full CI after this implementation batch and resolve all type, lint, unit, integration, and browser failures.
- Extend the continuity QA contract so canonical profile identity is checked in addition to recurring-ID drift across scenes.
- Add export-level golden-frame comparisons that decode the actual browser WebM and server MP4 outputs at the same CFR timestamps. The fixture/timeline tests currently verify deterministic source timestamps; they do not by themselves prove codec-output pixel parity.
- Verify browser preview, WebM, and server MP4 against the same golden fixtures, recording renderer-specific tolerances and any unsupported feature differences.

Do not mark Phase 4 complete until these export-level checks pass.

## Two-agent collaboration decision — 15 December 2026

The project owner approved formalizing the Gemini/ChatGPT division of responsibility in this master roadmap.

- **Gemini workstream:** creative direction, story-to-visual planning, genre-specific visual languages, asset-family and variation briefs, character/object/environment concepts, reference research, structured scene/asset proposals, and critique of rendered outputs.
- **ChatGPT workstream:** architecture, canonical asset registry, production asset implementation, 2D/2.5D/3D and media renderer integration, AI/schema/compiler wiring, animation/effects/composition systems, compatibility, automated QA, golden videos, export parity, and technical acceptance.
- **Shared workflow:** Gemini supplies structured creative proposals; ChatGPT reviews them, approves and implements the useful capabilities, then returns actual rendered outputs for creative critique. The canonical registry remains the sole source of truth for what is implemented and available.
- **Important constraint:** Gemini is not being asked to implement competing production code or independently edit the registry. A creative concept does not become a production asset until its full schema-to-export path is implemented and verified.
- **Next planning action:** create a genre-by-asset-family coverage matrix from the existing inventory, identify under-covered genres and missing asset families, then prioritize implementation batches by breadth, reuse, semantic value, and renderer feasibility. Do not set an arbitrary asset-count target.
- This is a responsibility and workflow decision, not a claim that the remaining asset library or all 13 roadmap phases are complete.


## Genre × asset-family coverage matrix — 15 December 2026

### How to read this audit

This is a repository-source audit of the current `main` branch, not a claim that every visual family has been judged artistically. A family is counted as production-capable only where there is a concrete implementation path. A declared type, taxonomy entry, AI enum, catalog label, or generic 3D fallback alone is not proof of a dedicated asset. Ratings below describe practical breadth for the named genre, not whether the application can render any scene at all.

**Evidence snapshot (main, 15 December 2026):**
- **52 procedural 2D illustration presets**, each with a `drawIllustrationPreset` Canvas case, represented in the asset registry, exposed through the AI illustration enum, and covered by the 52-entry rendered atlas test. These are mostly compact cutout illustrations, not complete hero scenes or a library of detailed illustrations.
- **14 registered 3D primitives.** Registry metadata classifies 13 as dedicated-three and one (`orbital-node`) as generic-three. The dedicated-renderer parity test explicitly excludes `terrain-map` and `globe` from the non-map dedicated list and separately verifies both map renderers. Only **7 of the 14** are currently in the Gemini/AI primitive enum. The other declared/registered primitives are not therefore automatically story-directable by Gemini.
- **12 environment presets**, with matching preset cases in `drawEnvironmentLayer`. Environments are layered Canvas backdrops, not 12 imported 3D locations.
- **11 motion style profiles**, **8 scene archetypes**, **8 creative blocks**, and **12 transition values** are declared. These provide layout and visual-grammar building blocks; they are not equivalent to subject-specific asset families.
- An imported GLTF loader, normalizer, manifest validator, and resource cache exist. The inspected manifest module defines the contract but no populated curated model catalogue. Imported GLTF support is therefore marked as infrastructure/experimental rather than broad off-the-shelf model coverage.
- The current scene effects interface declares color grade, vignette, letterbox, and texture overlay. It is useful post-treatment, not a comprehensive genre-specific VFX library.

### Status definitions

- **Strong foundation:** meaningful, reusable implemented coverage for core needs of this genre, while still leaving room to expand.
- **Partial:** useful capabilities exist but coverage is shallow, uneven, or not sufficiently specific to reliably produce distinctive output.
- **Weak:** only isolated objects or generic building blocks exist; a coherent family is missing.
- **Experimental / infrastructure:** an engine, loader, or generic mechanism exists, but no dependable curated production-ready asset family has been demonstrated.

### Coverage matrix

| Genre | People / characters | Objects / props | Animals / nature | Places / environments | 3D / imported models | Graphics / story grammar | Overall | Evidence and principal gap |
|---|---|---|---|---|---|---|---|---|
| Explainer / education | Partial | Partial | Weak | Partial | Partial | Strong foundation | Partial | Character rig, cutaway/gauge/caliper/timeline and process-flow/comparison layouts exist. Need subject-specific educational manipulatives, everyday demonstrations, models and visual examples. |
| Documentary / history | Partial | Partial | Weak | Partial | Partial | Strong foundation | Partial | Paper-cutout treatment, dossier, newspaper, archival photo, aircraft, ship, civic objects, archival desk and historical town exist. Needs broader historical people, period-specific artefacts, locations and real visual variety beyond paper collage. |
| Science / medicine | Partial | Partial | Partial | Partial | Partial | Strong foundation | Partial | Medical molecule, microscope, capsule, DNA, satellite, clinical lab, microscopic field and cutaway primitives exist. Major gaps: anatomy, organs, cells, instruments, mechanisms, medical procedures, ecology and richer scientific models. |
| Technology / engineering | Partial | Partial | Weak | Partial | Partial | Strong foundation | Partial | Wafer, server, phone, camera lens, network, turbine, data sculpture and industrial grid exist. Needs real breadth for consumer devices, electronics, robotics, cyber-security, infrastructure and engineering mechanisms. |
| Wildlife / nature | Partial | Partial | Partial | Partial | Weak | Partial | Partial | Bird, elephant, fish, dog, lion, butterfly, tree, mountain, wave, storm, coastal and valley backdrops exist. No robust species/habitat/ecosystem library, animal action catalogue or detailed wildlife model collection. |
| Travel / geography | Partial | Partial | Partial | Strong foundation | Strong foundation | Strong foundation | Strong foundation | Dedicated terrain/globe, regional map data/layouts, route geometry, city skyline, coastal horizon, historical town, mountain valley, transport and maritime/aviation cutouts. Still needs landmarks, transport variants and culturally specific street/architecture sets. |
| Product / advertising | Weak | Weak | Not central | Partial | Partial | Partial | Weak | Product phone, product box, camera lens, shopping bag, minimal-object style and promo card exist. Missing broad product categories, accurate silhouettes, materials, exploded views, packaging families, studio rigs and consistent product turnarounds. |
| Business / finance | Partial | Partial | Not central | Partial | Partial | Partial | Partial | Storefront, shopping bag, cash, briefcase, data towers, KPI dashboard, 3D data sculpture and industrial grid exist. Missing offices, teams, retail interiors, supply chains, finance concepts, market environments and a richer business-object family. |
| News / editorial | Partial | Partial | Weak | Partial | Weak | Strong foundation | Partial | Journalist, megaphone, newspaper, archival print, dossier, lower-third, ticker and chapter title exist. Missing broadcast studio packages, camera/reportage gear, interview staging, press environments, civic event coverage and editorial chart families. |
| Lifestyle / food | Partial | Weak | Partial | Partial | Weak | Weak | Weak | Child/person, apple, meal bowl, book, lamp, family house and simple nature elements exist. Missing complete food groups, kitchen/cooking, home interiors, daily routines, fitness, fashion, travel/lifestyle props and coherent location sets. |
| Fiction / mystery / fantasy | Partial | Weak | Partial | Weak | Weak | Partial | Weak | Reusable character rig, general animals, storm and atmospheric styles give a base. Missing genre-specific cast archetypes, costumes, signature props, creatures, interiors/exteriors, magical/suspense effects and scene kits. |
| Social / creator / music | Partial | Partial | Weak | Partial | Weak | Partial | Weak | Presenter, character rig, camera lens, studio cyclorama, lower-third/ticker and transitions exist. Missing microphone/audio rigs, instruments, stage/live-performance environments, creator desks, ring lights, camera gear, social-native motion packages and music-reactive visuals. |

### Cross-cutting asset-family gaps and priority

Priorities below are ordered by the number of weakly served genres, reuse across stories, and the risk of visually generic output. They are not quotas for how many assets to create.

**P0 — Product and everyday object families.** This is the clearest practical weakness for commercial, instructional, lifestyle and business content. Define reusable product families (consumer electronics, household appliances, personal care, packaged goods, medical products, tools and vehicles) with front/side/three-quarter views, scale cues, material/finish variants, exploded/feature views, packaging and a neutral studio staging system. Do not make all products as the same box or generic primitive.

**P0 — Environments and scene kits beyond documentary backdrops.** Add reusable interiors and exteriors for home, kitchen, retail, office, classroom, clinic, laboratory, workshop, newsroom, creator studio, performance stage, street/transport hub and fantasy/mystery settings. A background gradient or a generic skyline is not a complete environment. Brief foreground/midground/background layers, depth, practical lights, set dressing, camera positions and scene-specific props.

**P1 — Science, medicine and engineering subject models.** Expand from isolated molecule/wafer/turbine examples into coherent families: anatomy and organs, cells and tissue, lab instruments, diagnostic devices, mechanical assemblies, electronics, robotics, energy systems and cross-section/exploded educational models. Preserve scientific accuracy and flag uncertain details for research.

**P1 — Animals, wildlife and ecology.** Build distinguishable species and action/pose variations plus habitat sets and environmental interactions. Six animal cutouts are a useful start, not broad wildlife coverage. Include life stage/scale cues only where the story needs them, and avoid treating species as interchangeable silhouettes.

**P1 — Character and costume breadth.** The current rig provides reusable poses, expressions, identity traits and five profiles, but a rig does not automatically create a cast. Define role-based visual bibles, costume/wardrobe variants, action sheets, group staging and continuity references across genres without stereotyping.

**P2 — Editorial, creator and social-specific visual packages.** Extend the current eight generic creative blocks into distinct broadcast/news, interview, creator, podcast, tutorial, live music, social-story and product-launch packages. Each should specify typography hierarchy, safe areas, motion timing, lower-third and data styles, not merely recolour an existing block.

**P2 — Genre-specific motion and VFX grammar.** The transition enum and simple scene effects are a foundation. Gemini should propose when a transition/effect is narratively justified, while engineering determines implementation. Explore practical camera behaviours, lighting changes, volumetrics/particles, weather, environmental motion, object interaction, match cuts, typography choreography and sound-synchronised visual accents. Avoid adding effects for decoration alone.

**P2 — Curated/imported 3D starter families.** The GLTF loader/cache/manifest architecture exists, but the inspected repository does not yet demonstrate a populated curated model library. Start with project-owned synthetic fixtures or straightforward permissive, provenance-recorded models representing categories where procedural 3D is weakest. Record model version, exact source, licence, attribution, expected bounds, units, memory and fallback. Do not count a loader or a manifest type as an asset.

### Gemini creative assignment — first coordinated deliverable

**Role:** act as visual creative director and asset researcher for Motion Studio. Do not write or alter production code, asset registry entries, schemas, renderer code, test files, or story catalogue content.

**Goal:** produce a prioritized creative design pack that fills the gaps above and makes Motion Studio capable of producing genuinely different visual treatments across genres. The existing implementation must be treated as the baseline; do not propose a second asset system or duplicate any of the implemented families without a clear reason.

**First assignment: deliver 6 family briefs, in this priority order:**
1. Product and consumer-object system (consumer devices, home appliances, personal care, packaged goods, medical products and tools).
2. Everyday life and home/kitchen/food props plus matching environment kits.
3. Interior/exterior environment kits for office, retail, classroom, clinic, newsroom, workshop, creator studio and stage.
4. Science/medicine/engineering models (anatomy, instruments, cells, mechanisms, electronics and robotics).
5. Wildlife/ecology families (distinct species, action/pose sheets and habitats).
6. Fiction/mystery/fantasy visual kits (cast archetypes, creatures, signature props and atmospheric locations).

For each family, return:
- Family purpose and genres served; what existing gap it addresses.
- 6–12 distinct *concepts* selected for semantic usefulness (not a required asset quota), each with proposed stable ID, display name, category/subcategory, search tags/synonyms, genres and tone fit.
- For each concept: distinctive silhouette/form language, key visual details, variants, viewpoints/turnaround, poses/actions or animation beats, scale cues, material/palette guidance, and contextual use.
- Recommended production path per concept: procedural 2D/2.5D, native Three.js, curated GLB/GLTF, or generated media. Explain why; do not default everything to 3D.
- A scene-kit proposal where multiple assets should work together, with foreground/midground/background, lighting, camera framing, set dressing and reusable composition rules.
- Three representative story beats/scenes demonstrating actual use across at least two genres.
- References for factual/model accuracy where relevant, with exact provenance and licence notes. Mark unknown/uncertain facts clearly; never invent licences or claim rights are cleared.
- Visual acceptance checks: recognizability at small/mobile size, distinct silhouette, story relevance, composition, legibility, continuity, variant quality and asset differentiation from existing library.

**Output contract:** one structured Markdown pack, with an executive gap summary, then one section per family. Include a compact comparison table of proposed concepts and recommended renderer. Mark every ID as **proposed/unregistered**. Do not send giant undifferentiated asset lists, generic prompts such as “make more icons,” or code. Include a “do not duplicate” list for the current 52 illustration presets, 14 3D primitive IDs, 12 environments, 11 style profiles and 8 creative blocks. Gemini must explicitly identify which proposals are genuinely new and why existing assets are insufficient.

### ChatGPT engineering execution after Gemini handoff

1. Review the creative pack for semantic coverage, duplicates, feasibility, implementation effort, accuracy, licensing, performance and value across genres.
2. Convert accepted concepts to a single canonical backlog; keep proposed IDs unregistered until the implementation is real.
3. Implement one reusable family at a time using the proper renderer path. Do not grow the 2D list indiscriminately if an environment, scene-kit or native 3D family is the right answer.
4. Keep schema/director/normalization/compiler/registry/preview/export capabilities aligned. Explicitly mark AI-selectability and renderer support separately.
5. Add renderable fixtures and visual-review atlases/contact sheets. Tests must verify visible geometry/output and renderer paths, not only catalogue membership.
6. Compare representative outputs across browser preview, browser WebM and server MP4 at portrait and landscape sizes. Record actual evidence and unresolved export differences.

### Audit caveats and next engineering gate

- This matrix assesses asset-family breadth from source code and existing tests. It does not claim that every 3D model has been visually reviewed or that all styles work equally well for every subject.
- The 52 illustrations are registered as a 2D family; their visual style is largely a shared cutout/sticker vocabulary. Count is not the same as style diversity.
- The 14 3D registry entries do not all have equal dedicated renderer coverage, and only seven are exposed in the Gemini primitive enum. The generic `orbital-node` fallback must not be represented as a bespoke model.
- Imported GLTF infrastructure must not be represented as a populated production library without actual catalogued models and browser/export test evidence.
- Scene archetypes, transitions, styles, creative blocks, and post-effects are composition tools, not substitute assets.
- Phase 4 remains open. The CI run `49584444986` failed three project visual-QA tests because the stricter caption-safe-area check reports existing curated 16:9 and 9:16 story captions/text entering the reserved lower margin (plus a few quantitative-graphic documentation warnings). TypeScript and production build passed; the project schema/server-render test step failed, so later workflow jobs were skipped. Fix these production story/layout regressions without weakening the safe-area evaluator or rewriting user-authored story content, then rerun the consolidated workflow.


## Phase 4 verification checkpoint — 16 December 2026

**Verified on main commit `853efa1d9d0cc682822951acae747a26b6cdaa65` (CI run [49682173735](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49682173735)):**

- Dependency audit and clean-audit enforcement passed.
- TypeScript validation and production build passed.
- Project schema and server-render tests passed.
- Production application and Chromium renderer containers built and passed non-root startup/health checks.
- Firestore emulator tests passed.
- Blocking Motion export parity passed for browser preview, browser WebM, and server MP4; parity evidence upload completed.
- General browser end-to-end tests were still running at the time of this checkpoint. They remain non-blocking for Motion Studio progression under the project owner's explicit instruction; any actionable failure should still be reviewed and fixed.

The interaction contract was also tightened: paired giver/receiver layers must have distinct `characterId` values. A regression test verifies that two layers representing the same identity cannot pass as a two-person handoff.

**Phase 4 remains open.** The successful export-parity gate does not by itself close the phase. Remaining work includes visual review of representative paired/group staging, identity continuity across scenes, any renderer-specific differences exposed by golden frames, and a final consolidated acceptance record after the remaining visual QA is complete.


### Portrait golden-frame review — 16 December 2026

The portrait staging adjustment in commit `37741ac6cb50f2b02e657acce56bd68527eec9be` has now passed the blocking preview/WebM/server-MP4 parity workflow (run [49684319139](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49684319139)).

- Fresh portrait server MP4 frames were visually inspected at the fixture's sampled interaction beats. Both participants remain fully inside the 720×1280 frame, are larger than in the previous fixture, and the parcel handoff reads at mobile scale.
- The fixture now asserts both horizontal and vertical character bounds and asserts that portrait character proportions exceed landscape proportions.
- Portrait export: 720×1280, 30 fps, 7.2 seconds; WebM VP9 and server MP4 H.264, both `yuv420p`.
- Portrait WebM/MP4 comparison: 108 frames at 15 fps, overall SSIM 0.967185, fifth-percentile frame SSIM 0.958359, worst frame SSIM 0.953166; no frames below 0.90.
- Preview-to-server-MP4 SSIM at the four golden timestamps ranged from 0.972842 to 0.974426.
- Landscape remains stable: overall WebM/MP4 SSIM 0.957832, fifth percentile 0.948291, worst frame 0.946383.

This closes the specific portrait fixture scale/clipping concern for the current golden interaction scene. It does not establish that every portrait project composition is optimal; broader authoring/layout guidance remains a separate product-quality concern. Phase 4 remains open pending the remaining staging/continuity review and final acceptance.


## Gemini visual-asset specification review and engineering checkpoint — 16 December 2026

### Creative handoff received

Gemini delivered the six-family visual asset specification as a read-only creative handoff. It proposes 54 concepts across product/consumer objects, everyday/home/kitchen/food, interior/exterior environments, science/medicine/engineering, wildlife/ecology, and fiction/mystery/fantasy. All proposal IDs remain **PROPOSED / UNREGISTERED**. No concept in the handoff is automatically accepted into the production registry.

The proposed first wave focuses on a small product showcase rather than implementing all 54 concepts at once:
- studio turntable rig;
- over-ear headphones;
- skincare dropper set;
- packaged carton/pouch;
- smartwatch wearable;
- espresso machine;
- medical autoinjector pack.

The proposed showcase beats are a headphone product launch, a packaging/personal-care lineup, and a smartwatch-to-medical-instruction sequence. These are candidate acceptance scenes, not yet implemented assets.

### Repository verification and corrections

The first source audit on current `main` confirms the following:
- The canonical registry already separates asset domain, render strategy, renderer capability, AI selectability, version and lifecycle status. Extend this registry; do not create a parallel asset catalogue.
- The registry contains 52 procedural 2D entries and 14 3D entries. Only seven 3D primitives are exposed through the AI primitive enum.
- The 14 3D entries have explicit browser-WebGL fallback metadata. The two map/globe entries declare approximation; the remaining 12 declare unavailable. This is a real production gap, not merely a documentation issue.
- The Three.js renderer already contains reusable CanvasTexture generation for terrain, phone screens, solar panels, globes and wafer surfaces. Dynamic Canvas texture support therefore exists in limited asset-specific implementations; the next task is to extract/test a reusable deterministic texture/material contract, not to invent CanvasTexture support from scratch.
- The renderer explicitly sets its export drawing-buffer pixel ratio to the project render ratio (1:1), with comments explaining that device DPR belongs to the editor presentation layer. Its render target is resized to project dimensions. This is a sound export invariant, but does not yet prove correct editor behavior at DPR 1, 1.5 and 2. Add browser tests that exercise those DPR values and verify stable logical dimensions, backing-buffer dimensions, no repeated resize loop, and preview/export output consistency.
- The GLTF manifest already requires source and license metadata, units, pivot, memory budget and a fallback primitive, with optional immutable source revision, retrieval timestamp, author, expected bounds and animation names. A manifest fallback primitive is not by itself proof of a visually appropriate per-asset fallback; each accepted GLTF needs an explicit deterministic fallback review and visual fixture.
- Existing animal illustrations are mapped to the broad `nature` category even though the taxonomy has an `animals` category. Do not rewrite historical category mappings in bulk. Prefer backward-compatible dual tags/aliases and resolver tests if taxonomy cleanup is accepted.

### Creative specification issues to resolve before implementation

1. Gemini's executive summary says five categories but enumerates six. The six detailed family briefs are the intended scope.
2. The renderer-path allocation and hybrid counts need a per-concept reconciliation before estimating implementation totals. The total of 54 concepts is the stable planning count; renderer totals are not yet a reliable additive breakdown.
3. The 54 proposals must not be dumped as a flat AI enum. AI exposure should be semantic, grouped and gated by tested capability.
4. Native Three.js performance budgets (triangle and draw-call targets) are useful proposed constraints, but need representative profiling on the actual renderer and target devices before becoming hard acceptance thresholds.
5. No third-party GLB is approved by the creative handoff alone. Source, exact binary revision, licence, attribution, trademark/IP review, bounds, memory and deterministic fallback must be checked per model.

### Engineering execution order

**Workstream A — close the existing Phase 4 group-staging evidence**
- Verify the latest three-person collaboration fixture through the blocking preview/WebM/server-MP4 parity job.
- Inspect the actual portrait and landscape golden frames for visibility, readable collaboration, distinct participants/props, identity continuity and overlap.
- Record numerical parity and visual observations only from the latest successful artifact.
- Keep Phase 4 open until paired/group staging, recurring identity continuity and final acceptance are evidenced.

**Workstream B — prepare the first product-asset system**
1. Audit the current Three.js renderer's primitive dispatch, materials, texture lifecycle, disposal/cache behavior, dimensions, camera framing and WebGL-unavailable path.
2. Add actual DPR 1 / 1.5 / 2 browser coverage and check that DPR does not alter logical project dimensions or trigger repeated buffer resizing.
3. Define a reusable product-asset descriptor and deterministic scene-builder contract that can express geometry, material, texture, animation beats, studio staging and fallback.
4. Prove the contract with one representative procedural/native Three.js asset and one deterministic 2D/2.5D fallback before adding the full Wave 1 set.
5. Integrate each accepted asset through registry, schema/director, validation, compiler, preview, WebM, server MP4, visual atlas and diagnostics. Expose AI-selectability only after all required paths pass.
6. Use the three Gemini showcase scenes as candidate golden fixtures after the underlying reusable system is proven.

### CI blocker observed on 16 December 2026

The latest `main` head at this checkpoint is `b5571ee2734ec721fdb90ae0fa5b3baf4f5afe22` (`chore: remove unused dependencies`). Its CI run [49695978461](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49695978461) failed immediately in `npm ci`, before typecheck, build, or Motion parity could run. npm reports that `package.json` requires `@types/compression@1.8.1`, `compression@1.8.2`, `mediabunny@1.66.7` and transitive packages that are missing from `package-lock.json`. This is a package-manifest/lockfile synchronization blocker, not a Motion renderer or three-person fixture failure. Do not mark the latest commit green until the dependency state is reconciled and the full workflow is rerun.

The preceding run [49694707699](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49694707699) was cancelled after being superseded; it is not a passing verification run.

**Phase status: Phase 4 remains OPEN.** The next engineering gate is to restore a reproducible clean install, verify the three-person fixture on the resulting current-main CI run, and then continue the DPR/fallback/product-system audit. No new Gemini prompt is required until this audit identifies a specific creative decision or research question that Gemini can answer better than the engineering workstream.


### Dependency-manifest reconciliation follow-up — 16 December 2026

The CI install failure was traced to a concrete manifest mismatch: the latest package lock already no longer contains `@types/compression`, `compression`, or `mediabunny`, while `package.json` still declared all three. Repository code search found no direct source references to these packages. The manifest has now been aligned with the lockfile by removing those stale direct dependency declarations. This is a targeted reconciliation of the dependency-removal change, not a renderer change. The next CI run must confirm `npm ci` succeeds; only then can typecheck/build and the blocking Motion parity gate provide fresh evidence.


### Security-gate remediation — semver transitive dependency — 16 December 2026

The clean install is now confirmed on CI, but the audit gate correctly blocked the build on `node-abi/node_modules/semver@7.7.4` (moderate ReDoS advisory affecting semver through 7.8.5). The remediation pins the `node-abi` transitive semver dependency to the patched `7.8.6` through a scoped npm override and updates the corresponding lockfile package record/integrity. This avoids weakening the audit or applying a broad dependency refresh. The subsequent CI run must confirm the lockfile is accepted by `npm ci`, `npm audit` is clean, and the full pipeline reaches Motion parity.

### CI dependency correction — 16 December 2026

- The first dependency cleanup removed `compression`, `@types/compression`, and `mediabunny` even though production code still imports them (server compression middleware and the Motion/iMessage WebCodecs exporters). The next clean CI install correctly exposed the mistake at TypeScript.
- Restored those three direct dependencies and their lockfile graph from the last known-good manifest/lockfile state. Retained the scoped `node-abi → semver 7.8.6` override and lock entry to keep the transitive ReDoS fix.
- This is a dependency graph correction, not a source-code workaround. CI must now confirm clean install, audit, typecheck, build, and the blocking Motion preview/WebM/server-MP4 parity suite.
- Phase 4 remains open until the three-person collaboration fixture has fresh parity evidence and the staging/identity gates pass.


### Phase 5 implementation checkpoint — 16 December 2026

**First Wave 1 asset: procedural over-ear headphones**

- Added `product-headphones-over-ear` as a dedicated Three.js primitive with a continuous headband, padded inner band, articulated yokes, ear cups, cushions, trim and badge details. It is registered as a product asset and accepted by the project schema.
- Added a deterministic Canvas 2D fallback for WebGL-unavailable preview. The fallback draws a recognisable headphone silhouette and reports an explicit approximation diagnostic; it does not pretend to be native 3D.
- Updated the renderer capability matrix to mark this one asset's WebGL fallback as `approximation`. The asset remains deliberately non-AI-selectable until preview, WebM and server MP4 visual parity are verified.
- Added portrait/landscape fallback drawing coverage and corrected the canonical 3D inventory test to include the new primitive.

**CI feedback and current gate**

- CI for `1f59983` passed dependency installation/audit, TypeScript validation, production build, bundle budgets and browser-bundle credential checks. It failed in the project schema/server-render test stage because the expected 3D primitive inventory had not yet been updated for the newly registered headphones primitive (411 passed, 1 failed, 5 skipped).
- The inventory contract was corrected in `7ecc539`; the 2D fallback and capability contract were added in `240897b`; fallback diagnostics were clarified in `44be258`.
- CI for `240897b` was in progress at this checkpoint. The newer `44be258` run was queued. Do not treat either as passing until the latest-main run completes.
- Motion export parity did not run in the failed `1f59983` workflow because the earlier test stage stopped the job. Phase 4 remains OPEN; no fresh three-person portrait/landscape parity evidence is available from that run.

**Next acceptance work**

1. Confirm clean CI on the latest main commit, including the new Canvas fallback tests.
2. Exercise the actual headphones Three.js render and Canvas fallback at portrait and landscape dimensions; verify framing and recognizable silhouette, not only that drawing calls execute.
3. Add a product-asset golden fixture and compare preview, browser WebM and server MP4 before enabling AI selection.
4. Continue the reusable studio presentation system and remaining Wave 1 product assets only after the first asset's rendering contract is stable.
5. Resume Phase 4's latest three-person portrait/landscape export parity and inspect the actual evidence frames.


### Latest export evidence and visual review — 16 December 2026

**Verified on `56bac74321e6eaf6a53fc8f7119014255e2f307a` (CI run [49723438338](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49723438338)):**

- The blocking Motion preview/WebM/server-MP4 parity step passed after the test preview was changed to use the native Three.js renderer for 3D fixtures. The original 0.90 acceptance threshold was retained.
- Headphones landscape (1280×720): WebM/MP4 overall SSIM 0.952212; fifth percentile 0.928924; worst frame 0.927499. Preview/WebM SSIM at sampled beats: 0.982980–0.984739; preview/MP4: 0.975862–0.976594.
- Headphones portrait (720×1280): WebM/MP4 overall SSIM 0.960618; fifth percentile 0.932222; worst frame 0.930343. Preview/WebM: 0.983942–0.985578; preview/MP4: 0.978522–0.978840.
- Both exports are 30 fps, 7.2 seconds, VP9 WebM and H.264 MP4 at the requested dimensions, with 108 frames compared at 15 fps and no frames below 0.90.
- Three-person collaboration parity also passed: landscape overall SSIM 0.958738 and portrait 0.966718; all sampled preview-to-export comparisons exceeded 0.968.

**Visual review found defects that SSIM does not measure:**

- The headphone headband crown is clipped by the layer render viewport in several landscape and portrait MP4 sample frames. This is a composition/viewport defect, not an encoder mismatch.
- The three-person portrait group is technically inside the frame and passes the automated non-collision layout report, but the visible arm gestures cross through the centre and the composition reads as static rather than a clearly staged collaboration sequence. It is not accepted as visually complete.

**Corrective work started on `main`:**

- Commit `0f7a123` expands the headphone layer's render viewport in both orientations (landscape 62% width / 94% height; portrait 82% width / 82% height) to provide additional crown clearance during rotation.
- A fresh CI run for this framing correction is required. The actual rendered frames must be inspected again; this sizing change is not yet accepted as a verified visual fix.
- The next group-staging pass must address gesture intersections and meaningful temporal beats, not merely keep each character's layer rectangle within the frame.

The browser end-to-end job in run 49723438338 was still completing its diagnostics upload at review time; it remains non-blocking for Motion Studio progression under the owner's instruction. The blocking Motion export parity step itself passed.

**Phase status: Phase 4 remains OPEN.** The product asset has passed its first technical preview/WebM/MP4 parity gate, but headphone framing and three-person visual choreography remain unresolved visual acceptance items. The reusable studio turntable rig and additional Wave 1 assets must follow only after the first product asset's framing and presentation are accepted.


### Continuation checkpoint — 17 December 2026

This entry is the current handoff point for continuing the Motion Studio visual-asset expansion work across chat sessions. Treat the repository and CI evidence as the source of truth; update this section as work progresses rather than relying on chat history.

**Repository state**
- Repository: `maxxmitchy/whatsapp-simulation`
- Branch: `main`
- Latest known commit at this checkpoint: `d365e00e368100b1e7663637fb2f90b014bd110b` — `fix(motion): keep magnifier lens outside hand grip`.
- This checkpoint is documentation of the state observed on 17 December 2026; always re-read the current branch head before making further changes.

**Latest active CI run**
- Run [50038188713](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50038188713) was still `in_progress` at the time this checkpoint was written.
- The workflow had reached `Project schema and server-render tests` in the `Typecheck and production build` job. No failed steps had been reported at that observation point.
- This is not a passing CI result. Recheck the run and all jobs before treating the commit as validated. If it fails, inspect the failing step and fix the underlying issue before proceeding.

**Three-person magnifier / hand-grip correction**
- Earlier fresh exports from run [49914572989](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/49914572989) passed CI but visual inspection showed the orange magnifier lens overlapping the analyst's forearm; the small hand did not clearly read as gripping the handle. This was recorded as a real visual defect despite passing numerical parity.
- Commit `d365e00e368100b1e7663637fb2f90b014bd110b` changes the inspect-pose magnifier orientation so the lens extends outward beyond the gripping hand, accounting for the outer character mirror transform. It also repaints palm/finger details over the prop and adds a geometry regression test for both left- and right-facing characters.
- The test checks that the lens extends away from the torso and is visibly separated from the palm. This is a geometric guard, not proof of visual acceptance.
- Once run 50038188713 completes successfully, download its fresh `motion-export-parity-evidence` artifact and inspect the actual three-person landscape and portrait MP4 frames (especially the 900 ms interaction frame). Confirm the lens is outside the forearm, the handle visibly meets the hand, the hand reads as gripping it, and the full collaboration staging remains clear. Also inspect fresh headphone landscape/portrait frames for crown clipping and framing.
- Do not accept the correction from the unit test alone. If the visual still fails, revise the geometry/pose and repeat the full CI + artifact review.

**Immediate continuation sequence**
1. Poll run 50038188713 to a terminal state; inspect every job and failed/retried step.
2. If successful, download and inspect fresh motion parity frames for the three-person landscape/portrait and headphones landscape/portrait fixtures. Record only metrics and observations present in that run's artifacts.
3. If the lens/hand still reads incorrectly, correct it and rerun CI. Do not mark Phase 4 complete.
4. Recheck the Phase 4 acceptance requirements already listed in this roadmap: representative paired/group staging; identity continuity across scenes (including canonical profile identity, not only recurring-ID drift); actual browser WebM and server MP4 golden-frame comparison at matching CFR timestamps; and preview/WebM/server-MP4 agreement.
5. Verify the DPR 1, 1.5 and 2 browser coverage and the reusable product-asset/WebGL fallback contract. Confirm the actual headphones native Three.js and deterministic 2D fallback presentation in both orientations.
6. Write a consolidated Phase 4 acceptance record only after all gates are evidenced by current-main CI and fresh visual inspection. Keep Phase 4 OPEN until then.
7. Only after Phase 4 exit criteria pass, formally proceed with the 13-phase roadmap's Phase 5 Native 3D expansion. Do not confuse this phase numbering with the separate Engineering Roadmap or Production Quality Reset tracks.

**Known distinction / caution**
- A green CI run proves the automated gates in that run passed; it does not prove that composition, hand/prop contact, visual hierarchy or framing are aesthetically acceptable. Fresh rendered evidence must be inspected.
- Earlier browser diagnostics contained transient retried failures (including an SSL handshake/server-render 500 and a Firebase emulator timeout) even though run 49914572989 ultimately passed. Note whether such retries recur; distinguish a recovered flaky retry from a terminal job failure.
- Keep Gemini creative proposals read-only and UNREGISTERED until engineering reviews and accepts them through the existing canonical registry/schema/renderer pipeline.
- The controlling plan remains this 13-phase document, `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`. Do not use phase numbers from `docs/ENGINEERING_ROADMAP.md` or `docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md` as substitutes.

**New-chat resume instruction**
Start by reading this document, especially the latest dated continuation checkpoint and the Phase 4 acceptance gates. Then inspect the current `main` SHA and the newest relevant GitHub Actions run; never assume the commit or CI state recorded here is still current. Continue from the first incomplete acceptance item, update this document after each meaningful implementation/verification batch, and commit the documentation with the corresponding code changes where practical.


### Magnifier regression-test correction — 17 December 2026

- The first CI run triggered after the documentation-routing commit also exercised the magnifier regression test and failed in the new diagonal-direction assertion. The production build and the remaining schema/server-render tests reached this failure; the test suite reported 428 tests with one failure.
- Root cause: the test used a strict `abs(localLensY) > 0.5` threshold, but the intended `+π/2` orientation yields an exact local vertical component of `-0.5`. The geometry is diagonal and the assertion was incorrectly excluding its exact boundary.
- Corrected the assertion to accept `abs(localLensY) >= 0.45`, retaining the separate outward-horizontal and palm-separation checks. Code/test commit: `792fe34302c23a9eb48d71220d36dc0dcf896782`.
- The prior run [50039123606](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50039123606) is **FAILED** on this test assertion; it is not a passing verification of the magnifier correction. The earlier run [50038188713](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50038188713) was cancelled when newer commits superseded it.
- **Next gate:** verify the latest-main CI run after `792fe343` completes. If green, inspect fresh landscape/portrait exported frames before accepting the hand/lens correction. Phase 4 remains OPEN.


### Firebase emulator CI runtime compatibility fix — 17 December 2026

- Rechecked CI run [50040404647](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50040404647). The full Node test stage completed with **428 tests, 0 failures**. The workflow then failed when starting Firebase emulators because the installed Firebase CLI now requires Java 25 or newer; CI was provisioning Temurin Java 21.
- This is a CI environment compatibility failure, not a failing application test or Motion export parity result. The blocking Motion parity stage had not yet run.
- Updated `.github/workflows/ci.yml` to provision Temurin Java 25 for Firebase emulator stages. Commit: `afff30d9480dc3e2225f56791de5cf057ac76790`.
- The magnifier regression test threshold correction is included in the code history at `792fe34302c23a9eb48d71220d36dc0dcf896782`; its prior run was cancelled by a subsequent documentation commit before completing the workflow. The 428-test result in run 50040404647 confirms the suite, including the corrected assertion, passed.
- **Next gate:** wait for CI on the Java 25 workflow change. Confirm emulator tests, blocking Motion export parity, browser DPR checks and E2E diagnostics. Then inspect fresh landscape/portrait frames for the magnifier and headphones. Do not treat the old run's cancelled/failed status as a passing full workflow.
- Phase 4 remains **OPEN** pending fresh export inspection, staging/identity continuity review and the remaining acceptance gates.


## Execution checkpoint — 17 December 2026 (magnifier readability follow-up)

- **CI:** Workflow run [#50052790562](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50052790562) completed successfully for commit `6097581f00dc14af1f37bb4a703c0f251f0bd89f`. All workflow stages passed, including dependency audit, typecheck/build, schema and server-render tests, container health, Firebase emulator tests, blocking preview/WebM/server-MP4 parity, and browser end-to-end tests.
- **Code change:** `src/lib/motion/motionNativePrimitives.ts` increased magnifier lens/handle stroke weights and added an inner rim while retaining the existing grip-point transform.
- **Fresh artifact review:** inspected landscape and portrait three-person MP4 frames at 900 ms and 2700 ms, plus the portrait headphone product frame at 900 ms. Headphone crown is intact in the sampled portrait frame. The magnifier lens is visibly separated from the palm and the hand remains attached to the animated arm, but the narrow handle still does not read clearly between lens and hand at export scale; this is a remaining visual defect, not an acceptance pass.
- **Phase status:** Phase 4 remains OPEN. Do not begin/accept Phase 5 Native 3D on the strength of CI alone. Continue with a focused magnifier grip/handle composition correction and rerun the export evidence; then inspect the full landscape/portrait timestamp set, headphone rotation frames, DPR coverage, identity continuity, and export parity evidence.
- **Latest known main code commit:** `6097581f00dc14af1f37bb4a703c0f251f0bd89f` (the roadmap update itself follows this code commit).


## Execution checkpoint — 17 December 2026 (extended magnifier grip verified)

- **CI:** Workflow [#50064900348](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50064900348) completed successfully for `90e9fd14ac0156c0b426f5c99a3659046ab3995a`. All workflow stages passed, including dependency audit, TypeScript/build, schema/server rendering, container health, Firebase emulator tests, blocking preview/WebM/server-MP4 parity, and browser E2E.
- **Implementation:** The magnifier stem now has a dark outline, warm metal core and pale grip ferrule; the grip endpoint is extended and remains anchored to the animated hand. The geometry regression test was updated for the new endpoint and passed in the full suite.
- **Fresh artifact review:** Downloaded and inspected landscape and portrait MP4 frames at 900 ms, 2700 ms and 5100 ms. In landscape, the handle is now distinctly readable from lens to palm, with the hand visibly gripping it; the 2700 ms and 5100 ms frames show the animated grip following the hand. Portrait also retains visible lens/stem/palm contact through the sampled frames, although the 900 ms approach frame is visually tighter because the stem and reaching forearm share a similar diagonal. This is a substantial improvement and passes the focused readability check in the sampled export frames, not a blanket Phase 4 acceptance.
- **Phase status:** Phase 4 remains OPEN. Remaining work includes the full paired/group staging review, canonical identity continuity, DPR 1/1.5/2 browser coverage, headphone native Three.js/fallback review across rotation and both orientations, and complete preview/WebM/server-MP4 comparison evidence.
- **Next action:** inspect the headphone rotation frames and browser DPR diagnostics from this same run; then address the next failing visual acceptance item. Do not start Phase 5 until the Phase 4 gates are fully evidenced.


## Execution checkpoint — 17 December 2026 (paired parcel grip verified)

- **Code:** Commit `4d6944f2d2fa7bdecb39b2d140901c1fb827275d` renders the active parcel owner's palm, finger creases and crossing thumb in front of the parcel during paired handoff choreography. This addresses the previous floating-parcel / obscured-hand visual defect without changing the shared choreography clock or ownership transfer.
- **CI:** Workflow [#50075751858](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50075751858) completed successfully for the code commit. The complete workflow passed, including TypeScript/build, schema and server-render tests, Firebase emulator tests, blocking preview/WebM/server-MP4 parity, and browser E2E.
- **Fresh export review:** Downloaded the run's `motion-export-parity-evidence` artifact and inspected the actual landscape and portrait handoff MP4 frames at 900 ms, 2700 ms and 5100 ms. At 900 ms both participants visibly contact the parcel; at 2700 ms the receiver's hand is clearly layered over the parcel after ownership transfer; at 5100 ms both participants remain visually connected through the handoff beat. The grip reads substantially more clearly in both aspect ratios. This is a focused handoff visual pass, not full Phase 4 acceptance.
- **Parity evidence:** All six paired/group/product fixtures include 108 compared WebM-to-server-MP4 frames at 15 fps, with no frames below SSIM 0.90. The paired handoff fixture overall SSIM is 0.957882 landscape and 0.967156 portrait; three-person collaboration is 0.958005 landscape and 0.966453 portrait. Preview-to-WebM and preview-to-server-MP4 sampled-frame SSIM is also recorded at the four golden timestamps in the artifact reports.
- **Other visual review:** Three-person collaboration staging remains distinct in landscape and portrait; the analyst's magnifier remains attached at the sampled timestamps, though the 2700 ms recovery pose places the prop low beside the body. Headphone rotation remains in-frame in the inspected portrait 5100 ms side-on frame; the full timestamp/orientation and native-versus-fallback review is still outstanding.
- **Phase status:** Phase 4 remains **OPEN**. Remaining acceptance work: inspect the full headphone rotation set and deterministic 2D fallback in both orientations; complete canonical identity continuity across scenes; retain DPR 1/1.5/2 browser evidence; and finish the representative paired/group visual staging review. Continue Phases 4, 5 and 6 concurrently; Phase 4 visual acceptance remains open and must not block Phase 5/6 implementation.
- **Next build target:** strengthen the character visual acceptance tests so they validate the rendered prop/hand contact and identity continuity, not only choreography metadata and geometry. Then inspect fresh output from the next full CI run.


## Execution checkpoint — 17 December 2026 (parallel Phases 4–6 continuation)

- Development remains direct-to-`main`; no PR workflow. The accidental parcel-grip draft PR #33 was closed after its renderer/test changes were transferred to main.
- Phase 4 renderer draw-order regression fix: `8d0cf1eaed727f8a98baeac7bc83a5a82758f769`. The malformed declaration in the prepared branch was corrected before the direct commit.
- Phase 6 governance: `ab83a804266d2ebefaaa267a6b403c903ee9a26b` adds explicit pending/approved/rejected review state, reviewer identity and review timestamp; GLTF loading and cache acquisition reject non-approved assets.
- Phase 6 provenance follow-up: `cd085277dd6d72b244b1ceb04d744113e3215aa6` requires approved assets to record SPDX identifier, original source URL, immutable source revision, binary retrieval timestamp and creator/rights holder; the inspector exposes those fields.
- Phase 5 lighting expansion: `fd19330d8c6299aa60e803cfcaafe18ce23ed7c2` adds soft-product, underwater-caustics, sunset-nature and industrial-hard lighting rigs with registry coverage tests.
- Verification: CI run `50087755282` on pre-batch main `a49a507` completed successfully. The later code commits have not yet received a successful consolidated CI result. Do not claim the new changes are tested until the current-main workflow completes.
- Phase status: Phase 4 remains OPEN; Phase 5 and Phase 6 are IN PROGRESS. This batch advances Phase 5 lighting variety and Phase 6 approval/provenance governance; it does not satisfy the curated starter model, full environment/composition, generated-media, or visual acceptance deliverables.

## Execution checkpoint — 17 December 2026 (editor integration and governance hardening)

- **CI #2606 passed:** run [50108031469](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50108031469) on `c002b3a`. TypeScript validation, production build, schema/server-render tests, container checks, Firestore emulator tests, Motion preview/WebM/server-MP4 parity and browser E2E all passed.
- **Phase 5 editor integration:** commit `499a852a2747f8e4a81785329913360b3561ee1b` wires the four reusable scene-composition presets into the Scene & Camera Inspector and exposes the curated 3D starter collection in the model selector.
- **Lighting coverage:** commit `06dcf369f9d5f8de6b1c5199dd24bcccc349bdfd` exposes the complete lighting-rig catalog in both 3D inspector surfaces, including soft product, underwater, sunset and industrial rigs.
- **Phase 6 identity hardening:** commit `8743aacc3c44f6112486572ca4f13f605dd3d312` includes license/provenance and review metadata in the immutable GLTF resource fingerprint. Commit `c9bf32acbf2ea7665415ead87fd0ae0defd93490` adds cache-conflict tests for changed source revision and reviewer identity under a reused asset version.
- **Verification:** the editor and fingerprint changes are committed to `main`. CI #2607 was superseded during the next push; CI #2608 was also superseded before its TypeScript/build stage. The consolidated latest-main run is #2609, run ID `50116270543`, queued at this checkpoint. No pass is claimed for these latest changes until that run completes.
- **Phase status:** Phase 4 remains OPEN. Phase 5 and Phase 6 remain IN PROGRESS; editor integration and governance hardening do not close their visual acceptance, curated model intake, or generated-media requirements.

## Execution checkpoint — 17 December 2026 (composition-driven lighting and GLTF identity)

- **CI #2614 passed:** run [50123409243](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50123409243) completed successfully for `9ab60c50e3a6fa70d0261524c96846487ae54c1f`. TypeScript, production build, schema/server-render tests, container checks, Firebase emulator tests, Motion preview/WebM/server-MP4 parity, and browser E2E all passed.
- **Phase 6 identity correction:** `9ab60c5` makes the GLTF inspector increment the asset patch version when the immutable resource fingerprint changes (including binary provenance and review identity), while leaving display-only attribution/fallback edits version-neutral. This prevents a changed resource from reusing the same `(id, version)` cache identity.
- **Phase 5 composition/lighting integration:** `39272da` makes each scene composition apply a matching native Three.js lighting rig to 3D layers: Studio Product → soft-product, Documentary Archive → editorial-warm, Scientific Clinical → scientific-clinical, and Cinematic Night → dramatic-noir. Existing 3D material/configuration fields are preserved; non-3D layers are untouched; scene updates remain immutable.
- **Regression coverage:** `6165dab` adds coverage for all four mappings, preservation of unrelated 3D configuration, non-3D layer identity, and source-scene immutability. This new batch is committed to `main`; its CI run has not yet completed and is not claimed as verified.
- **Phase status:** Phase 4 remains OPEN. Phases 5 and 6 remain IN PROGRESS and continue in parallel; neither is blocked on Phase 4. Next work should extend scene-level production controls and curated/imported asset intake while continuing the outstanding Phase 4 visual acceptance checks.

## Execution checkpoint — 17 December 2026 (parallel runtime hardening)

- **CI #2629 passed:** run [50153327609](https://github.com/maxxmitchy/whatsapp-simulation/actions/runs/50153327609) completed successfully on `9bd4dc3`.
- **Phase 5 / camera determinism:** commit `88c788a` normalizes malformed turntable timing values and non-finite camera base vectors/FOV before pose evaluation; focused regression tests cover both paths. Its consolidated CI run is #2630 and is still running at this checkpoint.
- **Phase 6 / intake validation:** manifest validation is being hardened to treat imported JSON as untrusted input. Malformed title/source/license structures, pivots, animation-name arrays and expected bounds now produce validation issues rather than throwing during validation; regression cases cover malformed payloads.
- **Phase status:** Phase 4 remains OPEN pending visual acceptance. Phases 5 and 6 remain IN PROGRESS and continue concurrently; no phase is being gated on another.

## Execution checkpoint — 18 December 2026 (Phases 4–6 parallel completion batch)

- **Phase 4 implementation:** Raised the inspect-pose magnifier's recovery arc by 0.06 torso-height units, addressing the documented portrait recovery placement defect. Added a regression assertion that the 2.85 s recovery position clears the low torso-side placement. This is a code/test correction; fresh rendered portrait evidence is still required before visual sign-off.
- **Phase 5 implementation:** Added deterministic Canvas 2D approximations for all seven AI-selectable procedural 3D primitives: silicon wafer, data towers, product phone, medical molecule, orbital satellite, architectural monument, and industrial turbine. The canonical asset registry now declares these assets as having an approximation fallback, and the Canvas renderer emits an explicit fallback diagnostic/label rather than an unavailable placeholder.
- **Phase 6 governance:** Existing external GLTF/HDRI assets remain pending human review. No asset was silently approved; the strict reviewer, provenance, integrity and production-eligibility gates remain in force. Final approval requires a real human visual/license review.
- **Verification:** The implementation is committed on `main`; automated tests and full CI have not yet been run for this batch. The current CI workflow must be checked against the final consolidated commit. Visual review of the recovery frame, fallback assets at portrait/landscape sizes, and imported model approval remains outstanding.

## Phase 4 recovery correction — 18 December 2026

- Re-timed the inspect recovery to begin at 60% of the choreography cycle and complete over the following 18%, so the documented 2700 ms portrait frame is already in a clear recovery pose.
- Removed an additive arm-angle recovery term that caused the arm to overshoot beyond its natural rest angle. The arm now returns through the same interpolation used for the reach.
- Added direct regression checks at 2700 ms for at least 6% torso-height prop clearance and a natural resting arm angle. CI and rendered-frame evidence are still required for acceptance.


## Execution checkpoint — 19 December 2026 (parallel Phases 5–6 continuation)

- **CI policy for this workstream:** Continue implementation without waiting for the Firebase-backed Playwright browser E2E stage. Keep the stage observable and report its status honestly; do not disable or weaken the automated browser tests. Blocking typecheck, schema/server-render, emulator, Motion export parity, realism rendering and DPR gates remain useful implementation evidence.
- **Phase 6 taxonomy correction:** Commit `d805f4e` adds secondary taxonomy memberships to the canonical asset descriptor and exposes category-based lookup. The six existing animal illustrations are now discoverable through the `animals` category while retaining their original `nature` primary category and stable IDs. Registry validation rejects unknown secondary categories.
- **Regression coverage:** Added tests for all six animal category results, preservation of primary taxonomy, and rejection of invalid secondary memberships. These tests are part of the existing `assetResolver.test.ts` suite.
- **Verification:** CI run #2719 was queued for `d805f4e` at this checkpoint. No test pass is claimed until its relevant steps complete. Earlier run #2718 passed the QR compiled-story test and the rendering/export gates but remained stuck at Firebase-backed browser E2E; that stage is not being used as a gate for continuing implementation.
- **Phase status:** Phase 4 remains OPEN for visual acceptance. Phases 5 and 6 remain IN PROGRESS. External GLTF/HDRI assets remain pending human review; no approval status is being inferred from successful ingestion or CI.
- **Next engineering focus:** Continue Phase 5 reusable native-3D/product asset quality and Phase 6 governed media intake. Preserve the fail-closed approval gate and do not promote unreviewed imported assets to AI-selectable.


## Single-prompt production capability — 19 December 2026

### Product decision

Motion Studio's target experience is **one natural-language prompt to a complete, editable, multi-scene video**. This is a product-level orchestration capability, not a promise that one model call can directly produce a finished, high-quality video. The prompt starts a staged production workflow; the user should not have to manually author every shot, object, animation, or timeline event.

The three supplied vertical references establish three distinct acceptance tracks:

1. **Illustrated explainer:** stylised 2D/2.5D scene sequences, recurring character identity, expressive poses, readable large-format text, scene-specific compositions, narration and cinematic transitions.
2. **3D technical simulation:** coherent low-poly/native/imported 3D assets, mechanical or scientific object motion, spatially legible camera angles, lighting/shadows, timed labels and explanatory choreography.
3. **Isometric miniature world:** a persistent world coordinate system, terrain and modular set dressing, villages/buildings, vegetation, rivers/water, boats/vehicles, people, overhead/isometric camera continuity, and environment/season transformations.

The three uploaded references are 720×1280, 30 fps. Their approximate durations are 164, 128 and 123 seconds. They must be treated as long-form scene-sequence acceptance fixtures, not as single-shot demos. Keep their original files as reference material; do not claim a reproduction passes without rendering and inspecting comparable full-length outputs.

### Required user experience

A user supplies a single prompt describing (where known) the subject, purpose, audience, style, duration, aspect ratio, language, and any constraints. Missing nonessential details receive sensible defaults. Motion Studio then:

1. Creates a versioned production brief and extracts explicit constraints.
2. Chooses or asks for a visual modality only when ambiguity materially changes the result; otherwise infer a suitable style and explain the choice in the project.
3. Produces a complete story outline, scene/shot list, timing plan, narration/subtitle draft and audio direction.
4. Creates a visual bible: style rules, palette, typography, character/object identity, environment rules, asset references and continuity constraints.
5. Compiles each scene into a validated, renderer-neutral scene specification.
6. Resolves assets and capabilities against the canonical registry; imports or procedurally constructs missing supported assets through governed pipelines.
7. Generates deterministic animation, camera, environment and transition tracks.
8. Builds a frame-accurate timeline for narration, music, sound effects, captions and visual events.
9. Renders preview proxies and representative contact sheets before full-resolution export.
10. Runs automated structural, semantic, visual, temporal, audio and export QA.
11. Repairs only failing scenes where possible, then renders the final output and preserves an editable project with provenance and diagnostics.

The production plan and all generated scene specifications must be persisted. Each stage must be resumable and idempotent; a failed scene must not require regenerating the whole video. Users must be able to revise the brief, one scene, one shot, an asset, or a timeline segment without losing unrelated approved work.

### Target orchestration architecture

```text
One natural-language prompt
        |
        v
Prompt parser + constraints + project defaults
        |
        v
Creative director / genre / modality selector
        |
        v
Story outline + scene / shot / beat planner
        |
        v
Visual bible + character / object / world continuity
        |
        v
Typed scene graph + renderer-neutral scene specification
        |
        v
Asset resolver + procedural world builder + governed media intake
        |
        v
Animation / camera / environment / effects choreography
        |
        v
Audio + narration + subtitle + timeline compiler
        |
        v
Scene proxy rendering + contact sheets + QA
        |
        +---- failing scene repair loop ----+
        |                                   |
        +-----------------------------------+
        |
        v
Full preview / WebM / server MP4 + editable project
```

Use the existing AI director, production compiler, canonical asset registry, native Three.js, Canvas/2D fallback, GLTF governance, server renderer and export pipeline. Extend these systems rather than creating parallel registries, competing scene formats or a second renderer.

### Core implementation workstreams

#### A. Prompt-to-production orchestration

- Define a versioned `MotionProductionBrief` with prompt, target duration, aspect ratio, frame rate, audience, language, tone, genre, visual modality, content constraints, audio requirements and quality target.
- Define a staged job state machine: brief → story → visual bible → storyboard → scene specs → assets → animation → audio/timeline → preview QA → final render → complete/failed.
- Every stage records inputs, outputs, model/provider/version, seed, diagnostics, timestamps and retry state.
- Support partial regeneration and scene-level overrides. Never silently overwrite user edits.
- Use bounded model output schemas, strict validation, schema versions, token/scene budgets, timeouts, retries and explicit fallback behavior.
- Distinguish an incomplete draft, preview-ready project and production-ready export in both UI and API.
- Do not claim a single prompt guarantees perfect output; it should produce a complete first draft and an inspectable repair workflow.

#### B. Storyboard, shot grammar and continuity

- Model a video as sequences → scenes → shots → visual beats, not as one visual object per scene.
- Each shot needs purpose, subject, staging, shot size, camera, composition, duration, transition, narration range, subtitle range, visual events and acceptance criteria.
- Support establishing shots, wide/medium/close-up/insert/macro, overhead/isometric, tracking, orbit, reveal, cutaway, split-screen, match cuts and deliberate static holds.
- Maintain canonical identity records for recurring characters, objects, vehicles and locations. Define appearance, proportions, palette, wardrobe, props, scale, orientation and allowed changes.
- Validate continuity across cuts: identity, location, object ownership, world coordinates, lighting/time, weather, season, motion direction and spatial relationships.
- Build deterministic shot/scene transitions with explicit timing and no arbitrary visual resets.

#### C. Scene graph and world-building engine

- Introduce or formalize a typed, serializable scene graph for entities, transforms, materials, geometry, lights, cameras, environment, animation tracks, audio cues and semantic roles.
- Support parent-child transforms, attachment points, constraints, instancing, reusable prefabs, object interaction and stable entity IDs.
- Build a modular environment/set-dressing system: terrain, roads/paths, buildings, vegetation, rocks, water, props, vehicles, people, background layers, sky and atmosphere.
- Add world-layout constraints: scale, grid/snap, collision/overlap checks, navigation corridors, camera bounds, occlusion and density budgets.
- Use deterministic seeds and semantic placement rules. Avoid random scattering that creates visual clutter or breaks geography.
- Support persistent world state across shots, with intentional camera changes and environment transformations rather than rebuilding the world every scene.

#### D. Isometric miniature-world capability

- Implement a consistent isometric camera/projection profile with stable world axes, elevation, focal length/orthographic scale and camera-safe framing.
- Add modular terrain tiles/height fields, biomes, rivers/shorelines, bridges, roads, paths, village/building kits, tree/plant families, rocks, fences, boats, vehicles, people and environmental props.
- Implement water surfaces and flow direction, shoreline transitions, boat movement, vegetation sway, walking paths and simple crowd schedules.
- Support time-of-day, weather and seasonal state transitions: snow coverage, foliage changes, ground tint, water/ice state where physically plausible, lighting and atmospheric changes.
- Ensure persistent entity IDs and world transforms so the same village remains recognisable across a sequence.
- Add camera path and parallax rules that preserve the isometric read; prevent accidental perspective drift.
- Acceptance scenes: village establishing shot, river/boat journey, people moving through the village, forest/river transition, and summer-to-winter transformation.

#### E. 3D technical simulation capability

- Extend reusable native 3D asset families for machinery, vehicles, scientific models, products, industrial environments, tools and explanatory props.
- Support model assembly, pivots, hinges, joints, path-following, rotation, translation, deformation only where safe, cutaways, exploded views, flow/particle paths and labelled callouts.
- Define physically-inspired motion primitives with deterministic timing; do not imply a validated physics engine where only authored kinematics exist.
- Add scene lighting presets, contact shadows, ambient occlusion strategy, reflections and material quality tiers with explicit performance budgets.
- Add camera shot recipes for close inspection, overhead technical layouts, orbit, tracking and cutaway.
- Use imported GLTF only after sanitization, manifest verification, provenance/license checks, resource limits and required human approval. Pending assets remain unavailable to production selection.
- Acceptance scenes: moving train/industrial environment, machinery process explanation, close-up technical insert and multi-angle object demonstration.

#### F. Illustrated explainer capability

- Expand reusable 2D/2.5D character rigs, poses, expressions, hand/prop attachment, mouth/gesture beats and group staging.
- Support layered backgrounds, foreground/midground/background parallax, scene-specific illustration families, vector diagrams and animated typography.
- Preserve character design, wardrobe and palette across scenes. Avoid repetitive cutout composition when a diagram, environment or object-led visual is more appropriate.
- Add readable title cards, large emphasis text, labels and lower-thirds with safe-area and contrast validation.
- Support scene changes that follow story beats: location changes, visual metaphors, comparisons, reveals and explanatory diagrams.
- Acceptance scenes: recurring presenter/character, character holding or interacting with an object, text-card beat, location change and a coherent closing scene.

#### G. Animation, simulation and environmental behaviour

- Create reusable, composable tracks for transform, pose, camera, material, lighting, environment, particles and effects.
- Define action contracts with start/end state, duration, easing, coordinate space, interruption and dependency rules.
- Support walk cycles/path following, object pickup/placement, vehicles on paths, trains on rails, rotating machinery, flowing water, wind, rain, snow, smoke, steam, foliage movement and seasonal morphs.
- Add optional collision/constraint support where implemented; otherwise expose authored path/kinematic movement honestly.
- Use fixed-step or frame-indexed deterministic evaluation for export. Avoid wall-clock animation drift.
- Provide motion blur only where stable and parity-safe; protect text and fine details from blur.

#### H. Audio, narration and temporal editing

- Build an audio timeline with narration, dialogue, music, ambience and sound-effect tracks.
- Align scene and shot durations to narration segments and semantic beat markers; handle silence and intentional pauses.
- Support subtitle generation/editing, word/phrase timing where available, line breaks, reading speed, safe zones and speaker labels.
- Add ducking/mixing rules, gain envelopes, fades, crossfades and clipping/loudness checks.
- Preserve user-supplied audio and script unless explicitly asked to change them.
- Make preview and export use the same timeline clock and frame/audio mapping.

#### I. Visual QA and repair loop

- Produce contact sheets and representative frames for every scene and shot before full export.
- Detect empty frames, missing assets, unresolved fallbacks, clipping, off-screen subjects, overlap, unreadable text, unsafe margins, lighting discontinuity, camera jumps, broken attachments, character identity drift, world-layout changes, z-fighting, flicker and frame-to-frame instability.
- Evaluate semantic relevance: the rendered scene must depict the requested subject/action, not merely contain a generic object from the same broad category.
- Evaluate style consistency and meaningful diversity across scenes and recent videos. Use the existing 14-dimension diversity fingerprint as a diagnostic, not a goal that overrides story relevance.
- Add temporal checks for continuity, motion smoothness, animation completion, subtitle timing and transition overlap.
- Add audio checks for missing tracks, silence, clipping, desynchronisation and subtitle/narration mismatch.
- Repair at scene/shot scope, retain before/after evidence, cap automatic repair attempts and surface unresolved issues to the user.
- Human review remains required for subjective creative quality and governed imported assets; automated scores are not proof of artistic quality.

#### J. Performance, recovery and export

- Use proxy quality for interactive preview and progressively refine to target quality.
- Budget polygons, draw calls, texture memory, shadows, particles, audio buffers and render time per scene.
- Cache reusable assets and unchanged scene renders by content hash and renderer version.
- Add cancellation, pause/resume, checkpointing, retry and cleanup for long productions.
- Test WebGL context loss/restoration, renderer disposal, resource leases, GPU limits and fallback behavior.
- Verify preview → browser WebM → server MP4 parity at intended aspect ratios, frame rates and representative scene complexity.
- Keep the existing DPR 1, 1.5 and 2 checks and add mobile/low-memory profiles.
- Never silently reduce visual quality; report any selected quality tier and why.

### Delivery phases and acceptance gates

The following are implementation targets. A phase is complete only when code, automated tests and actual rendered evidence agree.

| Phase | Deliverable | Minimum acceptance evidence |
|---|---|---|
| P0 — Contract | Versioned prompt/production brief, job state machine, resumable stage outputs | Schema tests, idempotency/retry tests, backward-compatible saved-project fixtures |
| P1 — Storyboard | Story → sequence/scene/shot/beat planner and visual bible | Three complete storyboards matching the three reference styles; narration/shot timing validation |
| P2 — Scene graph | Typed renderer-neutral scene specification and stable entity IDs | Round-trip serialization, resolver coverage, deterministic scene fixtures |
| P3 — World engine | Modular environment, set dressing, persistent world state and isometric camera | Village/forest/river world with stable entities across multiple shots |
| P4 — Modality pipelines | Illustrated, technical 3D and isometric pipelines end-to-end | At least one multi-scene representative video per style, preview and export |
| P5 — Motion | Character/object actions, camera choreography, water/weather/seasonal state changes | Frame-indexed deterministic animation tests and inspected motion contact sheets |
| P6 — Audio/timeline | Narration, subtitles, music/SFX and scene synchronisation | Long-form timeline fixtures, drift and clipping checks |
| P7 — QA/repair | Scene contact sheets, semantic/visual/temporal checks and bounded repair | Injected-defect tests prove detection and scene-scoped correction |
| P8 — Production hardening | Performance budgets, caching, recovery, parity and editable project persistence | Long-form 9:16 and 16:9 renders, DPR/device matrix, context recovery and full export evidence |

Phases may proceed in parallel when contracts are stable, but no downstream stage may claim completion while its required inputs or acceptance evidence are missing.

### End-to-end acceptance suite

Create three durable golden production briefs based on the uploaded references. Do not merely compare dimensions or a few attractive frames.

- **Illustrated explainer fixture:** multi-scene story, recurring character, several camera/composition treatments, text cards, narration and timed subtitles.
- **Technical simulation fixture:** persistent industrial setting, moving train/machinery, multiple camera angles, labels/callouts, lighting and timed motion.
- **Isometric world fixture:** persistent village/forest/river, people and boats, camera travel, weather/season transformation and consistent world layout.

For each fixture:
- Generate from one prompt with no manual scene authoring.
- Save the prompt, production brief, storyboard, visual bible, scene graph, asset manifest, timeline and diagnostics.
- Render the complete target duration at 720×1280, 30 fps, plus a landscape variant where the composition supports it.
- Inspect full-video contact sheets and representative motion intervals, not only the first frame.
- Check character/object/world continuity, semantic accuracy, readability, motion, audio sync and transitions.
- Compare preview, WebM and server MP4 for frame and audio parity.
- Re-run with the same seed and verify deterministic output within documented tolerances.
- Make one scene-level edit and prove only affected outputs are regenerated.
- Record objective test results separately from human creative acceptance.

**Single-prompt acceptance criterion:** a new user can submit one natural-language prompt, receive a coherent editable multi-scene project, preview it, make a local correction, and export the result without manually building the storyboard, scene graph, animation tracks or timeline. A prompt that only generates a rough draft, a single scene, or a generic montage does not pass.

### Gemini implementation assignment

Gemini should work as a bounded parallel contributor, not create a competing architecture. Ask Gemini to:

1. Inspect the current `main` branch and this roadmap before proposing changes.
2. Focus on creative/technical design deliverables for the scene grammar, visual bibles, character/world continuity, isometric world composition, technical simulation shot recipes and the three golden production briefs.
3. Return concrete JSON/TypeScript schema proposals, example scene specifications, acceptance fixtures and visual QA checklists.
4. Identify existing components that can be reused and list exact repository paths; do not duplicate the registry, renderer or compiler.
5. Do not edit production code, merge branches, change the canonical asset registry, approve pending assets, or rewrite story catalog content unless separately assigned.
6. Mark every proposal as existing, proposed, experimental or unverified. Do not claim a capability is implemented without tracing schema → compiler → resolver → renderer → export.
7. Prioritise the three reference styles and provide scene-by-scene production plans with shot durations, camera, composition, assets, animation, audio/subtitle beats and continuity rules.

ChatGPT remains responsible for integrating approved proposals into the existing codebase, testing, export evidence and updating this roadmap.

### Main-branch and pull-request policy

- The project owner has directed that development remains on `main`; do not create new feature branches or open PRs for routine implementation.
- Before merging any already-open PR, inspect its base/head relationship, changed files, age/activity, CI status and overlap with current `main`.
- Merge only if it is current (not stale), contains changes not already present on `main`, and has acceptable verification evidence. Do not merge stale, duplicate, superseded or unverified work merely to clear the PR list.
- After a merge, verify the resulting `main` head and rerun or inspect the relevant workflow. Record merged PR number, strategy, merge SHA and any caveats.
- PR #35, **Complete Motion Studio Phase 5–6 foundation**, was merged into `main` on 19 December 2026 using squash merge. Merge commit: `816ee39f8c8e15bb7c7cf2f8816b8ec2b9a73acb`. Before merging, comparison showed its head was 8 commits ahead of `main`, 0 commits behind, with 28 changed files; the changes were not already on `main`.
- PR #35 adds eight environment families, deterministic 14-dimension diversity scoring, continuity-aware/cross-video diagnostics, seeded camera variation, stricter GLTF manifest/runtime verification, review UI and SVG sanitization. The NIH glomerulus remains pending size/triangle optimization and independent scientific review.
- PR #35's description reports lint/build/bundle checks, 491 passing tests, 5 emulator-dependent skips in its non-emulator run, 5/5 realism rendering fixtures and DPR 1/1.5/2 passing. Its description also states full browser E2E is informational (`continue-on-error: true`), not a blocking acceptance gate. Preserve that distinction in all status reports.
- The merged PR is not evidence that all P0–P8 single-prompt production work above is complete. The three long-form golden video fixtures and one-prompt end-to-end acceptance remain outstanding until actually implemented and inspected.

### Execution checkpoint — 19 December 2026 (single-prompt production scope)

- Added the complete single-prompt production target and implementation workstreams A–J above, covering prompt orchestration, storyboard/shot grammar, scene graph, persistent world building, the three modality pipelines, animation/simulation, audio/timeline, QA/repair, performance and export.
- Added P0–P8 delivery phases and three reference-derived golden acceptance fixtures. These are planned acceptance requirements, not claims of implementation.
- Merged current, non-stale PR #35 after confirming its changes were not already on `main`; squash merge SHA `816ee39f8c8e15bb7c7cf2f8816b8ec2b9a73acb`.
- Remaining product gap: no evidence yet that one prompt automatically produces and exports a coherent long-form video across all three reference styles. Treat that as the central product acceptance goal.
