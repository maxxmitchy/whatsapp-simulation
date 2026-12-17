# Phase 9 — 18-Genre Creative Direction Guide & 6 Complete Example Storyboards

**Asset Honesty Rule:** Every single asset, environment, lighting rig, style, and recipe ID referenced below is explicitly tagged:
- **`[VERIFIED]`** — Confirmed implemented and registered on `main` (`17 Dec 2026`). Note: `person-*`, `animal-*`, `food-*`, `business-*`, `science-dna`, etc. are `[VERIFIED in assetRegistry.ts — requires P3-001 allowlist sync in server/motionAiDirector.ts]`.
- **`[PROPOSED / UNREGISTERED]`** — Designed in Phases 3, 7, or 8 specifications; not yet implemented in production code.

---

## Part 1 — Genre-Specific Creative Direction Modules (All 18 Genres)

Each genre module defines a **distinct visual world, camera cadence, lighting mood, and explicit anti-cliché rule** so Motion Studio never collapses diverse prompts into one dark-atlas explainer template.

### 1. Historical Documentary
- **Visual Language:** Warm archival restraint, dignified human figures, geographic context only when clarifying movement/borders, tactile primary sources (`archive-photo [VERIFIED]`, `newspaper-clip [VERIFIED]`, `history-vintage-radio [PROPOSED]`).
- **Style & Lighting:** `archival-aerial-doc [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `documentary-archive [VERIFIED]` composition; `editorial-warm [VERIFIED]` lighting.
- **Pacing & Camera:** Measured `2.8–4.5 s` beats, generous `settle` holds on testimony/impact, `match-dissolve` & `crossfade`.
- **Anti-Cliché Rule:** NEVER invent percentages, gauges, neon telemetry bars, or radar-war-room sci-fi graphics for human historical tragedies.

### 2. Science & Medical Explainer
- **Visual Language:** Crisp anatomical/molecular clarity, bright cleanroom warmth (never cold horror green), seamless macro-to-micro dives (`zoom-cut`) connecting human experience to internal mechanism (`medical-molecule [VERIFIED 3D]`, `science-dna [VERIFIED]`, `health-kidney-nephron [PROPOSED]`, `health-brain-synapse [PROPOSED]`).
- **Style & Lighting:** `technical-3d-cutaway [VERIFIED]` or `flat-vector-cross-section [VERIFIED]`; `scientific-clinical [VERIFIED]` rig.
- **Pacing & Camera:** Rhythmic cause-and-effect beats (`rec-obj-streamline-flow [PROPOSED]`, `rec-cam-match-zoom-dive [PROPOSED]`).
- **Anti-Cliché Rule:** Show the human patient/body context before zooming into microscopic diagrams; label every biological layer accurately.

### 3. Technology & Engineering
- **Visual Language:** Precision isometric/3D mechanisms (`silicon-wafer [VERIFIED 3D]`, `industrial-turbine [VERIFIED 3D]`, `orbital-satellite [VERIFIED 3D]`), clean light-beam signal paths, exploded assemblies.
- **Style & Lighting:** `stylised-technical-process [VERIFIED]` or `technical-3d-cutaway [VERIFIED]`; `cool-tech [VERIFIED]` or `industrial-hard [VERIFIED]`.
- **Pacing & Camera:** Crisp `none` hard cuts and `zoom-cut` reveals; `rec-obj-exploded-cutaway [PROPOSED]`.
- **Anti-Cliché Rule:** Avoid generic glowing "matrix rain" or arbitrary spinning cubes (`cube-cluster`) when a specific real mechanism (airfoil, barcode laser, packet routing) can be depicted.

### 4. Product Showcase & Commercial
- **Visual Language:** Sculptural minimal studio elegance, generous negative space, crisp 3D turntables with deliberate inspection pauses (`product-phone [VERIFIED 3D]`, `product-headphones-over-ear [VERIFIED 3D — pending Phase 5 AI promotion]`).
- **Style & Lighting:** `minimal-object-studio [VERIFIED]`; `studio-product [VERIFIED]` composition; `soft-product [VERIFIED]` lighting.
- **Pacing & Camera:** Confident `rec-obj-turntable-hero-pause [PROPOSED]`, tight silhouette close-ups, minimal 2–4 word headlines.
- **Anti-Cliché Rule:** Never bury a sleek product behind busy editorial callout cards, arrows, or newspaper clippings.

### 5. Everyday Life & Lifestyle
- **Visual Language:** Warm relatable human interiors (`env-home-living-room [PROPOSED]`, `env-market-street [PROPOSED]`), natural daylight, grounded character routines (`everyday-mug [VERIFIED]`, `everyday-book [VERIFIED]`, `everyday-lamp [VERIFIED]`).
- **Style & Lighting:** `playful-2d-character [VERIFIED]` or `cinematic-illustrated-realism [VERIFIED]`; `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Natural medium conversational framing, gentle lateral dollies, `whip-pan` between daily moments.
- **Anti-Cliché Rule:** Keep palettes sunlit and inviting; strictly avoid dark noir gradients or corporate pitch-deck charts.

### 6. Food & Culinary
- **Visual Language:** Tactile warmth, appetizing rich colors (terracotta, saffron, herb green, warm cream), tabletop flat-lays (`overhead`) and curling steam (`food-bowl [VERIFIED]`, `food-bread [VERIFIED]`, `food-coffee [VERIFIED]`, `food-cooking-pot [PROPOSED]`).
- **Style & Lighting:** `cinematic-illustrated-realism [VERIFIED]` or `flat-storybook-geometric [VERIFIED]`; `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Rhythmic ingredient assembly beats, overhead inserts, warm kitchen push-ins (`rec-env-kitchen-steam-warmth [PROPOSED]`).
- **Anti-Cliché Rule:** Zero clinical sterile blue lighting; food must look warm, fresh, and seated on physical kitchen surfaces.

### 7. Wildlife & Nature
- **Visual Language:** Wide atmospheric landscapes (`mountain-valley [VERIFIED]`, `env-african-savanna [PROPOSED]`, `env-underwater-reef [PROPOSED]`), authentic animal silhouettes (`animal-elephant [VERIFIED]`, `animal-lion [VERIFIED]`, `animal-bird [VERIFIED]`, `animal-sea-turtle [PROPOSED]`), dappled light shafts and wind sway.
- **Style & Lighting:** `atmospheric-documentary [VERIFIED]` or `cinematic-illustrated-realism [VERIFIED]`; `sunset-nature [VERIFIED]` or `underwater-caustics [VERIFIED]`.
- **Pacing & Camera:** Patient wide pans, telephoto stillness, graceful `match-dissolve` between habitats.
- **Anti-Cliché Rule:** Never turn wildlife documentaries into cartoon mascots talking over corporate charts.

### 8. Climate & Environment
- **Visual Language:** Honest contrast between natural ecosystems and human infrastructure (`nature-tree [VERIFIED]`, `nature-wave [VERIFIED]`, `energy-solar-array [PROPOSED]`, `food-compost-digester [PROPOSED]`), day-to-night lighting shifts (`rec-env-day-to-dusk-grid-shift [PROPOSED]`).
- **Style & Lighting:** `flat-vector-cross-section [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `architectural-daylight [VERIFIED]` → `sunset-nature [VERIFIED]`.
- **Pacing & Camera:** Clear before/after `wipe-left` splits and vertical underground/sky pedestals.
- **Anti-Cliché Rule:** Avoid apocalyptic red-alert sirens when the story focuses on solutions, circular economy, or ecological science.

### 9. Children & Educational
- **Visual Language:** Bright, joyful, uncluttered geometric clarity (`flat-storybook-geometric [VERIFIED]`, `playful-2d-character [VERIFIED]`), expressive `person-child [VERIFIED]` / `person-student [VERIFIED]` characters, big legible words, `page-turn` and `iris-wipe` transitions.
- **Style & Lighting:** `flat-storybook-geometric [VERIFIED]`; `architectural-daylight [VERIFIED]` / `soft-product [VERIFIED]`.
- **Pacing & Camera:** Warm unhurried `2.5–3.5 s` beats, gentle playful bounce (`<= 4%`), crystal-clear visual cause and effect.
- **Anti-Cliché Rule:** Never use dark noir backgrounds, frightening sharp red alerts, or dense multi-paragraph captions.

### 10. Business & Economics
- **Visual Language:** Clean editorial authority combining real human enterprise (`business-storefront [VERIFIED]`, `business-shopping-bag [VERIFIED]`, `person-worker [VERIFIED]`, `cargo-ship [VERIFIED]`) with grounded comparisons (`retail-price-tag-pair [PROPOSED]`).
- **Style & Lighting:** `minimal-object-studio [VERIFIED]` or `paper-cutout-documentary [VERIFIED]`; `studio [VERIFIED]` / `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Crisp `slide-up` editorial cards, clean `comparison-split` (stacked in `9:16`), decisive `punch-in` on key verified figures.
- **Anti-Cliché Rule:** Only draw bar/line charts when real figures are supplied; otherwise tell the economic story through real products, shops, and people.

### 11. News & Investigative
- **Visual Language:** Tactile editorial journalism (`paper-cutout-documentary [VERIFIED]`, `archival-aerial-doc [VERIFIED]`), crisp primary evidence cards (`document-dossier [VERIFIED]`, `newspaper-clip [VERIFIED]`), grounded `person-journalist [VERIFIED]` framing, accurate maps.
- **Style & Lighting:** `paper-cutout-documentary [VERIFIED]`; `documentary-archive [VERIFIED]`.
- **Pacing & Camera:** Brisk investigative momentum, `rec-obj-archival-document-reveal [PROPOSED]`, `rec-cam-focal-punch-in [PROPOSED]`.
- **Anti-Cliché Rule:** Distinguish verified facts from speculation visually; never fabricate dramatic fake "confidence meters."

### 12. Architecture & Urbanism
- **Visual Language:** Clean elevation lines, sunlight casting structural shadows, scale comparisons with human figures (`architecture-house [VERIFIED]`, `architecture-factory [VERIFIED]`, `architectural-monument [VERIFIED 3D]`, `env-city-avenue [PROPOSED]`).
- **Style & Lighting:** `architectural-daylight [VERIFIED]` / `technical-3d-cutaway [VERIFIED]`.
- **Pacing & Camera:** Measured architectural tilts (`reframe-up`), street-to-subsurface pedestals (`urban-storm-drain [PROPOSED]`), 3D monument orbits.
- **Anti-Cliché Rule:** Always include human scale silhouettes so buildings and urban systems feel sized for real people.

### 13. Travel & Geography
- **Visual Language:** Inviting sunlit horizons (`coastal-horizon [VERIFIED]`, `mountain-valley [VERIFIED]`, `env-market-street [PROPOSED]`), crisp animated map corridors (`rec-cam-map-corridor-sweep [PROPOSED]`) alternating with vibrant ground-level local color.
- **Style & Lighting:** `cinematic-illustrated-realism [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `sunset-nature [VERIFIED]`.
- **Pacing & Camera:** Energetic `whip-pan` and `zoom-cut` from map pin down to bustling street/coastline.
- **Anti-Cliché Rule:** Never stay trapped on a map for > 30% of runtime—cut down into real landscapes, transport, food, and people.

### 14. Sports & Fitness
- **Visual Language:** High-energy kinetic clarity, clean motion arcs, bold figure silhouettes (`sport-runner-stride [PROPOSED]`, `sport-football-pitch [PROPOSED]`, `product-smartwatch [PROPOSED]`), dynamic stadium/outdoor light.
- **Style & Lighting:** `stylised-technical-process [VERIFIED]` or `cinematic-illustrated-realism [VERIFIED]`; `industrial-hard [VERIFIED]` / `architectural-daylight [VERIFIED]`.
- **Pacing & Camera:** Snappy `1.4–2.2 s` kinetic beats, crisp hard cuts (`none`), punch-in impact highlights.
- **Anti-Cliché Rule:** Avoid sluggish `crossfade` dissolves during peak athletic action.

### 15. Human Interest & Biography
- **Visual Language:** Empathetic eye-level character framing, warm intimate lighting, meaningful personal objects (`everyday-book [VERIFIED]`, `archive-photo [VERIFIED]`, `person-elder [PROPOSED]`), quiet reflective holds.
- **Style & Lighting:** `cinematic-illustrated-realism [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Unhurried `rec-human-emotional-turn [PROPOSED]`, subtle `push-in` on facial expression shifts, `rec-cam-solemn-pull-out-finale [PROPOSED]`.
- **Anti-Cliché Rule:** Keep on-screen text sparse (`minimal-whisper`); let character emotion and narration carry the frame.

### 16. Civic Education & Quiz / Fairplay (Supporting Quizare `story-06`–`story-08`)
- **Visual Language:** Crisp, trustworthy studio/classroom geometry (`env-classroom-hall [PROPOSED]`, `studio-cyclorama [VERIFIED]`), clear independent-reviewer character staging (`person-presenter [VERIFIED]`, `person-student [VERIFIED]`), tactile question cards & fairplay timer (`edu-quiz-timer-ring [PROPOSED]`, `edu-question-card-stack [PROPOSED]`).
- **Style & Lighting:** `flat-storybook-geometric [VERIFIED]` or `minimal-object-studio [VERIFIED]`; `studio [VERIFIED]` / `architectural-daylight [VERIFIED]`.
- **Pacing & Camera:** Clean rule-of-thirds presenter framing, decisive countdown focus, crisp `slide-up` and `none` cuts.
- **Anti-Cliché Rule:** Avoid dark casino/gambling aesthetics; emphasize fairness, clarity, and intellectual curiosity.

### 17. Thriller & Cybersecurity (Supporting `story-17-fake-message-steals-password`)
- **Visual Language:** High-contrast dramatic noir lighting (`anime-noir-typography [VERIFIED]`, `cinematic-night [VERIFIED]`, `dramatic-noir [VERIFIED]`), clear smartphone/message focal inspection (`product-phone [VERIFIED 3D]`, `cyber-phishing-hook [PROPOSED]`, `cyber-encryption-shield [PROPOSED]`).
- **Style & Lighting:** `anime-noir-typography [VERIFIED]`; `night-radar [VERIFIED]` or `dramatic-noir [VERIFIED]`.
- **Pacing & Camera:** Tense push-ins, `flash-flare` breach reveal, `rec-obj-scanner-sweep [PROPOSED]` exposing fake link, calm emerald resolution.
- **Anti-Cliché Rule:** Explain the *real* deception mechanism (spoofed URL / urgency trick) clearly rather than relying on meaningless green hacker gibberish.

### 18. Cultural Heritage & Arts
- **Visual Language:** Rich respectful artisanal palettes (indigo, ochre, terracotta, gold leaf), tactile paper/fabric texture overlays (`risograph [VERIFIED]`), dignified community gathering and heritage instruments (`culture-talking-drum [PROPOSED]`, `env-civic-plaza [PROPOSED]`, `env-market-street [PROPOSED]`).
- **Style & Lighting:** `paper-cutout-documentary [VERIFIED]` or `cinematic-illustrated-realism [VERIFIED]`; `editorial-warm [VERIFIED]` / `sunset-nature [VERIFIED]`.
- **Pacing & Camera:** Musical rhythmic cuts, `match-dissolve` across generations, warm golden-hour pull-outs.
- **Anti-Cliché Rule:** Zero stereotypes or generic museum-void isolation; always place cultural artifacts inside living human community context.

---

## Part 2 — Six Complete Reference Storyboards

### Storyboard 1 — Historical Documentary: *The Biafran War — Voices Behind the Blockade* (9:16, 60s)
*Directly remedies every P0/P1 defect found in `MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md` (zero fake gauges, grounded human cast, rich non-repetitive visual grammar).*
- **Treatment:** `genre: historical-documentary` | `style: archival-aerial-doc [VERIFIED]` | `requiresHumanCast: true` | `verifiedNumbers: ["1967", "1970"]` | `antiClichéGuardrail: "No ungrounded percentage dials or neon depth zones."`
- **Cast:** `char-amara` (`community-member [VERIFIED]`, `wardrobe: traditional [VERIFIED]`, `identitySeed: 196701`), `char-journalist` (`documentary-subject [VERIFIED]`, `wardrobe: professional [VERIFIED]`, `identitySeed: 196702`).

| Scene | Duration | Modality & Environment | Assets (`VERIFIED` / `PROPOSED`) | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `9s` | `character-2d` / `historical-town [VERIFIED]` (`env-civic-plaza [PROPOSED]`) | `char-amara`, `parliament-dome [VERIFIED]` | `rec-cam-establish-slow-push`, `rec-human-crowd-silhouette-pulse` | `crossfade [VERIFIED]` |
| **S2** | `10s` | `illustration-2d` / `archival-desk [VERIFIED]` (`env-archival-broadcast-room [PROPOSED]`) | `history-vintage-radio [PROPOSED]` (fallback: `radio-tower [VERIFIED]`), `newspaper-clip [VERIFIED]` | `rec-obj-archival-document-reveal`, `rec-env-sunbeam-motes` | `match-dissolve [VERIFIED]` |
| **S3** | `10s` | `map-corridor` / `dark-atlas` (`west-africa [VERIFIED]`) | Regional corridor pins (max 4 legible labels: Lagos, Enugu, Port Harcourt, Uli) | `rec-cam-map-corridor-sweep` | `zoom-cut [VERIFIED]` |
| **S4** | `11s` | `character-2d` / `night-storm [VERIFIED]` (`env-relief-airfield [PROPOSED]`) | `jet-727 [VERIFIED]`, `history-relief-crate [PROPOSED]` (fallback: `parachute [VERIFIED]`), `char-journalist` + `field-worker [VERIFIED]` | `rec-human-carry-task`, `rec-human-parcel-handoff` | `fade [VERIFIED]` |
| **S5** | `10s` | `character-2d` / `historical-town [VERIFIED]` (`env-civic-plaza [PROPOSED]`) | `char-amara` + `person-elder [PROPOSED]` (fallback: `person-worker [VERIFIED]`) | `rec-human-emotional-turn` (`holdJustification: "Human cost reflection"`) | `crossfade [VERIFIED]` |
| **S6** | `10s` | `illustration-2d` / `archival-desk [VERIFIED]` | `archive-photo [VERIFIED]`, `timeline-ribbon` (`1967–1970` only, verified dates!) | `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 2 — Healthcare / Consumer: *The Same Medicine. Different Prices.* (`story-01-same-medicine-different-prices`, 9:16, 45s)
*Preserves existing Careflux curated story intent while unlocking Phase 3 & 7 realism.*
- **Treatment:** `genre: business-economics` + healthcare | `style: minimal-object-studio [VERIFIED]` | `requiresHumanCast: true` | `heroObjects: [{ objectId: 'med-pack', assetId: 'health-blister-pack [PROPOSED]' (fallback: 'medical-capsule [VERIFIED]') }]`

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `8s` | `illustration-2d` / `studio-cyclorama [VERIFIED]` | `health-blister-pack [PROPOSED]` (fallback: `medical-capsule [VERIFIED]`), `retail-price-tag-pair [PROPOSED]` | `rec-obj-tabletop-settle`, `rec-cam-focal-punch-in` | `slide-up [VERIFIED]` |
| **S2** | `10s` | `character-2d` / `env-pharmacy-dispensary [PROPOSED]` (fallback: `clinical-lab [VERIFIED]`) | `person-pharmacist [PROPOSED]` (fallback: `person-doctor [VERIFIED]`), `community-member [VERIFIED]` | `rec-human-walk-in-settle`, `rec-human-emotional-turn` | `wipe-left [VERIFIED]` |
| **S3** | `9s` | `comparison-split` (stacked in `9:16`) / `studio-cyclorama [VERIFIED]` | `business-storefront [VERIFIED]` (×2 color-differentiated), `health-blister-pack [PROPOSED]` | `rec-obj-scale-compare-balance` (qualitative contrast, no invented prices!) | `zoom-cut [VERIFIED]` |
| **S4** | `10s` | `native-3d` / `studio-cyclorama [VERIFIED]` (`studio-product [VERIFIED]`) | `product-phone [VERIFIED 3D]` (`soft-product [VERIFIED]` lighting) | `rec-obj-turntable-hero-pause` | `match-dissolve [VERIFIED]` |
| **S5** | `8s` | `character-2d` / `env-pharmacy-dispensary [PROPOSED]` | `person-pharmacist` handing pack to customer (`interactionGroupId: 'rx-1'`) | `rec-human-parcel-handoff`, `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 3 — Science / Medicine: *The Silent Bio-Filter: How Kidneys Cleanse Blood* (16:9, 55s)
- **Treatment:** `genre: science-medical-explainer` | `style: technical-3d-cutaway [VERIFIED]` | `requiresHumanCast: true` | `composition: scientific-clinical [VERIFIED]`

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `8s` | `character-2d` / `env-hospital-clinic [PROPOSED]` (fallback: `clinical-lab [VERIFIED]`) | `person-doctor [VERIFIED]` + patient (`community-member [VERIFIED]`) | `rec-cam-establish-slow-push`, `rec-human-present-callout` | `zoom-cut [VERIFIED]` |
| **S2** | `12s` | `cutaway-2d` / `microscopic-field [VERIFIED]` (`env-microscopic-biofield [PROPOSED]`) | `health-kidney-nephron [PROPOSED]` (fallback: `cutaway` strata: Cortex / Medulla / Pelvis) | `rec-cam-match-zoom-dive`, `rec-obj-streamline-flow` | `zoom-cut [VERIFIED]` |
| **S3** | `12s` | `native-3d` / `clinical-lab [VERIFIED]` (`scientific-clinical [VERIFIED]`) | `medical-molecule [VERIFIED 3D]` (electrolytes & filtrate separation) | `rec-cam-3d-orbit-hero`, `rec-obj-exploded-cutaway` | `match-dissolve [VERIFIED]` |
| **S4** | `12s` | `illustration-2d` / `env-microscopic-biofield [PROPOSED]` | `health-kidney-nephron [PROPOSED]` (clean return vein vs waste outflow) | `rec-obj-streamline-flow` | `crossfade [VERIFIED]` |
| **S5** | `11s` | `character-2d` / `env-home-living-room [PROPOSED]` (fallback: `studio-cyclorama [VERIFIED]`) | Healthy person drinking water (`everyday-mug [VERIFIED]`) | `rec-human-celebrate-relief`, `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 4 — Product Showcase: *Acoustic Clarity — Over-Ear Studio Headphones* (9:16, 30s)
- **Treatment:** `genre: product-showcase-commercial` | `style: minimal-object-studio [VERIFIED]` | `requiresHumanCast: false` | `composition: studio-product [VERIFIED]` | `lighting: soft-product [VERIFIED]`

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `6s` | `native-3d` / `studio-cyclorama [VERIFIED]` | `product-headphones-over-ear [VERIFIED 3D — pending Phase 5 AI promotion]` (`framingPreset: 'portrait'`) | `rec-cam-establish-slow-push` (dramatic rim reveal) | `none` |
| **S2** | `9s` | `native-3d` / `studio-cyclorama [VERIFIED]` | `product-headphones-over-ear [VERIFIED 3D]` (`evaluateMotionThreeTurntable`, pause at 135°) | `rec-obj-turntable-hero-pause` | `zoom-cut [VERIFIED]` |
| **S3** | `8s` | `cutaway-2d` / `studio-cyclorama [VERIFIED]` | Acoustic driver cutaway (`cutaway` strata: Cushion / Driver / Acoustic Mesh) | `rec-obj-exploded-cutaway` | `match-dissolve [VERIFIED]` |
| **S4** | `7s` | `native-3d` / `env-creator-newsroom [PROPOSED]` (fallback: `studio-cyclorama [VERIFIED]`) | `product-headphones-over-ear [VERIFIED 3D]` hero finale + clean 3-word tagline | `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 5 — Wildlife & Nature: *Guardians of the Coral Reef* (16:9, 50s)
- **Treatment:** `genre: wildlife-nature` | `style: atmospheric-documentary [VERIFIED]` | `requiresHumanCast: false` | `lighting: underwater-caustics [VERIFIED]`

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `9s` | `illustration-2d` / `coastal-horizon [VERIFIED]` (`env-ocean-horizon [PROPOSED]`) | `nature-wave [VERIFIED]`, `animal-bird [VERIFIED]` | `rec-env-ocean-swell-horizon`, `rec-cam-vertical-pedestal-reveal` | `zoom-cut [VERIFIED]` |
| **S2** | `11s` | `illustration-2d` / `env-underwater-reef [PROPOSED]` (fallback: `coastal-horizon [VERIFIED]`) | `animal-sea-turtle [PROPOSED]` (fallback: `animal-fish [VERIFIED]`), `nature-coral-reef [PROPOSED]` | `rec-env-underwater-caustics-drift`, `rec-cam-lateral-dolly-reveal` | `crossfade [VERIFIED]` |
| **S3** | `10s` | `illustration-2d` / `env-underwater-reef [PROPOSED]` | Schooling `animal-fish [VERIFIED]` weaving through `nature-coral-reef [PROPOSED]` | `rec-obj-streamline-flow` (organic swim arcs) | `wipe-left [VERIFIED]` |
| **S4** | `10s` | `comparison-split` / `env-underwater-reef [PROPOSED]` | Healthy vs bleached `nature-coral-reef [PROPOSED]` (visual contrast, zero fake stats) | `rec-obj-scale-compare-balance` | `match-dissolve [VERIFIED]` |
| **S5** | `10s` | `illustration-2d` / `env-underwater-reef [PROPOSED]` | `animal-sea-turtle [PROPOSED]` ascending into sunlit surface rays | `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 6 — Clean Energy & Urban Infrastructure: *Can Sunshine Power a City After Dark?* (`story-19-can-sunshine-power-city-after-dark`, 9:16, 50s)
- **Treatment:** `genre: climate-environment` | `style: flat-storybook-geometric [VERIFIED]` | `requiresHumanCast: true` | `lighting: architectural-daylight [VERIFIED]` → `cool-tech [VERIFIED]`

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `9s` | `illustration-2d` / `env-clean-energy-yard [PROPOSED]` (fallback: `industrial-grid [VERIFIED]`) | `nature-sun [VERIFIED]`, `energy-solar-array [PROPOSED]` | `rec-cam-establish-slow-push`, `rec-obj-growth-unfurl` | `whip-pan [VERIFIED]` |
| **S2** | `10s` | `character-2d` / `env-residential-neighborhood [PROPOSED]` (fallback: `city-skyline [VERIFIED]`) | `person-child [VERIFIED]` + `person-worker [VERIFIED]`, `architecture-house [VERIFIED]` | `rec-human-present-callout`, `rec-env-day-to-dusk-grid-shift` | `zoom-cut [VERIFIED]` |
| **S3** | `11s` | `illustration-2d` / `env-clean-energy-yard [PROPOSED]` | `energy-grid-battery [PROPOSED]` (charging → discharging flow), `energy-power-pylon [PROPOSED]` | `rec-obj-streamline-flow`, `rec-obj-growth-unfurl` | `wipe-left [VERIFIED]` |
| **S4** | `10s` | `native-3d` / `industrial-grid [VERIFIED]` | `industrial-turbine [VERIFIED 3D]` paired with grid supply balance | `rec-cam-3d-orbit-hero` | `match-dissolve [VERIFIED]` |
| **S5** | `10s` | `character-2d` / `env-home-living-room [PROPOSED]` (fallback: `city-skyline [VERIFIED]`) | Family reading under warm `everyday-lamp [VERIFIED]` (`home-wall-socket [PROPOSED]`) | `rec-human-seated-dialogue`, `rec-cam-solemn-pull-out-finale` | `none` |
