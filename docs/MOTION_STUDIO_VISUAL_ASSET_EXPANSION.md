# Motion Studio Visual Asset Expansion

## Direction

**Architecture:** hybrid. Use procedural Canvas/SVG/2.5D assets for broad coverage and fast deterministic rendering; retain native Three.js primitives for reusable 3D scenes; add imported GLB/GLTF or generated raster/vector assets only where procedural construction is not a good fit.

**Initial priority:** balanced genre coverage. The first release should improve characters and people, animals, vehicles, architecture, nature, science, everyday objects, products, historical/editorial props, and abstract visual metaphors without allowing geography/documentary assets to dominate unrelated stories.

## Guardrails

- Preserve all existing story catalog entries, story text, narration, timing, and Gemini-authored creative content.
- Keep existing asset IDs and rendering behavior backward compatible.
- The registry describes assets that are actually renderable today. Planned taxonomy categories must not be mistaken for implemented assets.
- AI may request only validated registry IDs. Unknown IDs must resolve through an explicit safe fallback, never silently masquerade as a different asset.
- Do not add remote asset URLs as implicit dependencies. Imported assets need provenance, licensing, format, size, loading, and fallback policies.
- Keep renderer-specific implementations behind stable asset metadata and resolver APIs.
- Prefer deterministic, testable selection. Diversity should reduce repetitive output without randomizing away story relevance.

## Implementation stages and gates

### Stage 0 — Baseline and compatibility audit
- Record the current main commit and current CI state.
- Inventory procedural illustrations, character configuration, environments, native 3D primitives, scene archetypes, and animation/effect capabilities.
- Trace each asset from Gemini schema through validation, compilation, and both browser/server rendering.
- Identify schema/render support mismatches before adding new AI-selectable assets.

**Gate:** inventory is evidence-based; no story or production output changes.

### Stage 1 — Asset registry and taxonomy (current)
- Add one typed registry for existing 2D and 3D renderable assets.
- Attach domain, category, renderer strategy, tags, genre suitability, and AI-selectability metadata.
- Separate current inventory from planned categories.
- Add registry integrity tests for unique IDs, catalog parity, and explicit 3D AI support.

**Gate:** tests pass; existing IDs remain unchanged; no rendering behavior changes.

### Stage 2 — Expand balanced 2D coverage
- Add representative reusable families: people/characters, animals, vehicles, buildings, nature, food/everyday objects, science, and product objects.
- Favor configurable variants (pose, expression, palette, materials, scale) over one-off hard-coded illustrations.
- Add preview fixtures and visual regression samples.

**Gate:** each new asset has metadata, renderer coverage, safe fallback, and a representative test/preview.

### Stage 3 — Expand 3D and environment coverage
- Audit actual Three.js geometry/material support and model-loading lifecycle.
- Add new native primitives where they can be rendered cleanly and efficiently.
- Add GLB/GLTF loading only with explicit asset manifests, loading/error states, disposal, caching, and offline/export-safe fallbacks.
- Broaden environment presets and lighting/material combinations without forcing every genre into a documentary look.

**Gate:** browser and server render parity, bounded memory/resource disposal, and export tests.

### Stage 4 — AI-directed asset selection
- Extend Gemini scene planning with structured asset IDs, variants, roles, animation intent, composition, and camera intent.
- Validate all generated IDs against the registry before compilation.
- Keep keyword inference as a fallback, not the primary art director.
- Fix mismatches between style IDs, schema enums, and renderer capability declarations.

**Gate:** schema tests, invalid-ID tests, genre fixtures, and backward compatibility for stored projects.

### Stage 5 — Animation, effects, and composition
- Add reusable action presets (walk, run, point, rotate, assemble, reveal) and environment effects (rain, smoke, fire, water, dust, sparks) where supported.
- Add composition recipes for establishing shots, character-led scenes, product showcases, comparisons, cutaways, and finales.

**Gate:** deterministic timing, reduced visual repetition, and no regression in subtitle/audio synchronization.

### Stage 6 — Diversity QA and release
- Measure repeated asset/environment frequency, composition repetition, and genre coverage across generated scenes.
- Test documentary, cartoon, educational, scientific, cinematic, product/commercial, and abstract explainers.
- Inspect actual rendered frames and exports, not just schema output.
- Run the complete CI suite and verify deployment separately.

**Gate:** representative videos visibly differ in visual vocabulary while retaining story coherence; CI and deployment status are reported independently.

## Balanced first-release targets

These are targets, not claims about the current repository:

- 50+ reusable 2D assets across the balanced taxonomy.
- 20+ useful 3D assets/primitives or imported models.
- 10+ character/people variations.
- 15+ environment presets.
- 20+ animation/effect presets.

Delivery is incremental. A smaller, fully rendered and tested asset set is preferable to a large catalog of IDs that do not render.
