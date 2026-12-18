# Motion Studio — Reusable SVG Source Concept Library (Phase 3 Tier 1)

**Status:** `Source created — engineering integration pending`  
**Provenance & Licensing:** 100% original first-party vector concept assets created specifically for Motion Studio (`maxxmitchy/whatsapp-simulation`). Zero third-party artwork, zero external URLs, zero `<script>`, zero `<foreignObject>`, zero trademarked logos or restricted medical emblems.  
**Integration Target:** Engineering ports these validated vector layouts into deterministic Canvas 2D draw cases inside `src/lib/motion/motionCutoutLibrary.ts` (`drawIllustrationPreset`) and registers each `MotionAssetDescriptor` in `src/lib/motion/assetRegistry.ts`.

## Manifest (12 Reusable Tier 1 Vector Concept Files)

| File | Proposed Asset ID (`PROPOSED / UNREGISTERED`) | Canonical Category | `viewBox` | Animation-Hook Group (`<g id="...">`) | Primary Curated Story / Genre |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `health-blister-pack.svg` | `health-blister-pack` | `medicine` | `0 0 240 160` | `layer-anim-glint` | Careflux `story-01`, `story-03` |
| `health-kidney-nephron.svg` | `health-kidney-nephron` | `medicine` | `0 0 240 160` | `layer-anim-flow` | Medical / Kidney Bio-Filter |
| `health-brain-synapse.svg` | `health-brain-synapse` | `science` | `0 0 240 160` | `layer-anim-pulses` | Brain Science `story-14` |
| `retail-barcode-scanner.svg` | `retail-barcode-scanner` | `products` | `0 0 240 160` | `layer-anim-laser` | Retail Tech `story-18` |
| `tech-qr-matrix.svg` | `tech-qr-matrix` | `technology` | `0 0 180 180` | `layer-anim-scanline` | Digital Literacy `story-13` |
| `edu-quiz-timer-ring.svg` | `edu-quiz-timer-ring` | `civic` | `0 0 180 180` | `layer-anim-sweep` | Quizare `story-07` |
| `aero-wing-airfoil.svg` | `aero-wing-airfoil` | `science` | `0 0 240 160` | `layer-anim-streamlines` | Aerospace `story-15` |
| `traffic-car-convoy.svg` | `traffic-car-convoy` | `vehicles` | `0 0 240 160` | `layer-anim-brakewave` | Traffic Science `story-11` |
| `energy-solar-array.svg` | `energy-solar-array` | `technology` | `0 0 240 160` | `layer-anim-sunpulse` | Clean Energy `story-19` |
| `urban-storm-drain.svg` | `urban-storm-drain` | `architecture` | `0 0 240 160` | `layer-anim-runoff` | Water & Cities `story-16` |
| `cyber-phishing-hook.svg` | `cyber-phishing-hook` | `communications` | `0 0 240 160` | `layer-anim-lure` | Cybersecurity `story-17` |
| `history-vintage-radio.svg` | `history-vintage-radio` | `historical` | `0 0 240 160` | `layer-anim-waves` | Historical Documentary (Biafran Benchmark) |

## Shared Design Conventions
1. **Normalized Floor Baseline:** Grounded objects rest on `y = 140` (`0.875 * 160`) with a soft contact ellipse in `<g id="layer-shadow">`.
2. **Consistent Top-Left 315° Lighting:** Primary silhouette fill uses neutral/secondary tone, lower-right facet adds subtle shadow depth, top-left edge adds clean highlight, matching Motion Studio's Three.js key light azimuth.
3. **Style-Token Mapping:** When ported to `drawIllustrationPreset(ctx, preset, w, h, options)`, map the primary highlight/signal fill to `options.accentColor` and the structural body fill to `options.secondaryColor`.
4. **Visual Acceptance Gate:** Each ported preset must pass light-background (`minimal-object-studio`) and dark-background (`cinematic-illustrated-realism`) contact-sheet inspection at `1280×720` (`16:9`) and `1080×1920` (`9:16`) before being marked `aiSelectable: true`.
