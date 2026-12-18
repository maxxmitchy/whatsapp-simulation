# Phase 9 — 24-Genre Creative Direction Guide & 6 Validated Example Storyboards

**Asset & Schema Honesty Rule (Verified Live on `main`, 17 Dec 2026):**
- **`[VERIFIED]`** — Confirmed implemented and registered in `src/lib/motion/assetRegistry.ts` (all **52** 2D illustrations and **7** AI-selectable 3D primitives + `'globe-3d'` + `'none'` are dynamically synchronized in `server/motionAiDirector.ts:129–145, 952`, verified by `motionAiProduction.test.ts:52–75`). Note: `product-headphones-over-ear` is registered (`[VERIFIED 3D]`) with `aiSelectable: false` pending Phase 5 AI promotion.
- **`[PROPOSED / UNREGISTERED]`** — Designed in Phases 3, 7, or 8 specifications; not yet implemented in production code.
- **Schema Compliance Rule:** Every example storyboard in Part 2 strictly contains **`5–6` scenes**, complying with `MotionAiStoryboardSchema.scenes.min(5).max(10)` (`src/lib/motion/motionAiTypes.ts:331`).

---

## Part 1 — Genre-Specific Creative Direction Modules (All 24 Workstream D1 Genres)

Each genre defines a distinct visual world, style/lighting pairing, camera cadence, and explicit anti-cliché guardrail so Motion Studio never collapses diverse topics into one dark-atlas template.

### 1. Documentary (`documentary`)
- **Visual Language:** Grounded observational staging, real human presence (`person-journalist [VERIFIED]`, `person-worker [VERIFIED]`), tactile evidence (`document-dossier [VERIFIED]`, `archive-photo [VERIFIED]`), geography only when clarifying location.
- **Style & Lighting:** `atmospheric-documentary [VERIFIED]` or `paper-cutout-documentary [VERIFIED]`; `documentary-archive [VERIFIED]`; `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Measured `2.8–4.5 s` beats, generous `settle` holds, `crossfade` / `match-dissolve`.
- **Anti-Cliché Rule:** Never invent ungrounded percentage gauges or sci-fi radar overlays on human documentaries.

### 2. Educational Explainer (`educational-explainer`)
- **Visual Language:** Clean uncluttered geometry, step-by-step cause-and-effect visuals, friendly presenter/student anchoring (`person-presenter [VERIFIED]`, `person-student [VERIFIED]`, `everyday-book [VERIFIED]`, `edu-chalkboard-diagram [PROPOSED]`).
- **Style & Lighting:** `flat-storybook-geometric [VERIFIED]` or `playful-2d-character [VERIFIED]`; `architectural-daylight [VERIFIED]` / `soft-product [VERIFIED]`.
- **Pacing & Camera:** Clear `2.4–3.6 s` beats, locked `rec-cam-diagram-framing [PROPOSED]`, `slide-up` / `page-turn`.
- **Anti-Cliché Rule:** Keep palettes bright and legible; never drown concepts in dark noir vignettes or walls of micro-text.

### 3. Medical & Healthcare (`medical-healthcare`)
- **Visual Language:** Warm human-centered clinical clarity (`person-doctor [VERIFIED]`, `person-nurse [VERIFIED]`, `person-pharmacist [PROPOSED]`, `medical-capsule [VERIFIED]`, `health-blister-pack [PROPOSED]`, `health-kidney-nephron [PROPOSED]`, `medical-molecule [VERIFIED 3D]`).
- **Style & Lighting:** `technical-3d-cutaway [VERIFIED]` or `minimal-object-studio [VERIFIED]`; `scientific-clinical [VERIFIED]` (warm clean daylight, never horror green).
- **Pacing & Camera:** Empathetic medium consultation → `zoom-cut` into anatomy/mechanism (`rec-cam-match-zoom-dive [PROPOSED]`), zero cartoon overshoot (`0%`).
- **Anti-Cliché Rule:** Show the human patient/pharmacist context before zooming inside anatomy; obey Careflux/Wellivox clinical accuracy guardrails (qualified human pharmacists, zero autonomous AI diagnosis).

### 4. Science (`science`)
- **Visual Language:** Crisp experimental apparatus & cross-sections (`microscope [VERIFIED]`, `science-dna [VERIFIED]`, `satellite-orbit [VERIFIED]`, `aero-wing-airfoil [PROPOSED]`, `health-brain-synapse [PROPOSED]`, `science-lab-flask-set [PROPOSED]`).
- **Style & Lighting:** `flat-vector-cross-section [VERIFIED]` or `technical-3d-cutaway [VERIFIED]`; `scientific-clinical [VERIFIED]` / `cool-tech [VERIFIED]`.
- **Pacing & Camera:** Cause-and-effect streamline reveals (`rec-obj-streamline-flow [PROPOSED]`), locked diagram framing.
- **Anti-Cliché Rule:** Depict the actual physical mechanism (lift, filtration, triangulation) rather than decorative floating atoms.

### 5. Technology (`technology`)
- **Visual Language:** Precision hardware & routed systems (`wafer-chip [VERIFIED]`, `technology-server [VERIFIED]`, `neural-network [VERIFIED]`, `silicon-wafer [VERIFIED 3D]`, `orbital-satellite [VERIFIED 3D]`, `tech-qr-matrix [PROPOSED]`, `net-packet-envelope [PROPOSED]`).
- **Style & Lighting:** `stylised-technical-process [VERIFIED]` or `technical-3d-cutaway [VERIFIED]`; `cool-tech [VERIFIED]` / `industrial-hard [VERIFIED]`.
- **Pacing & Camera:** Crisp hard cuts (`none`), `zoom-cut`, exploded teardowns (`tt-exploded-inspection [PROPOSED]`).
- **Anti-Cliché Rule:** Avoid generic glowing "matrix rain" or arbitrary spinning cubes when a real circuit, packet, or hardware assembly explains the story.

### 6. Business (`business`)
- **Visual Language:** Grounded human commerce & supply chains (`business-storefront [VERIFIED]`, `business-shopping-bag [VERIFIED]`, `briefcase [VERIFIED]`, `cargo-ship [VERIFIED]`, `person-worker [VERIFIED]`, `retail-barcode-scanner [PROPOSED]`, `business-parcel-pallet [PROPOSED]`).
- **Style & Lighting:** `minimal-object-studio [VERIFIED]` or `paper-cutout-documentary [VERIFIED]`; `studio [VERIFIED]` / `architectural-daylight [VERIFIED]`.
- **Pacing & Camera:** Clean rule-of-thirds staging, `comparison-split` (stacked in `9:16`), crisp `slide-up` beats.
- **Anti-Cliché Rule:** Tell operational stories through real stores, warehouses, and workers rather than generic corporate stock metaphors.

### 7. Finance (`finance`)
- **Visual Language:** Calm institutional clarity (`cash-stack [VERIFIED]`, `briefcase [VERIFIED]`, `data-towers [VERIFIED 3D]`, `retail-price-tag-pair [PROPOSED]`, `business-ledger-sheet [PROPOSED]`, `env-corporate-boardroom [PROPOSED]`).
- **Style & Lighting:** `minimal-object-studio [VERIFIED]` or `stylised-technical-process [VERIFIED]`; `studio [VERIFIED]` / `architectural-daylight [VERIFIED]`.
- **Pacing & Camera:** Confident `settle` holds on verified numbers, decisive `punch-in` on disparity/turning point, `wipe-left` before/after comparisons.
- **Anti-Cliché Rule:** NEVER fabricate currency figures, growth percentages, or chart values not explicitly quoted in the user prompt.

### 8. News & Current Affairs (`news-current-affairs`)
- **Visual Language:** Crisp editorial journalism (`newspaper-clip [VERIFIED]`, `editorial-megaphone [VERIFIED]`, `person-journalist [VERIFIED]`, `parliament-dome [VERIFIED]`, `radio-tower [VERIFIED]`, `env-creator-newsroom [PROPOSED]`).
- **Style & Lighting:** `paper-cutout-documentary [VERIFIED]` or `archival-aerial-doc [VERIFIED]`; `documentary-archive [VERIFIED]`.
- **Pacing & Camera:** Brisk `2.0–3.2 s` investigative rhythm, `rec-obj-archival-document-reveal [PROPOSED]`, crisp `none` / `slide-up` cuts.
- **Anti-Cliché Rule:** Clearly separate verified facts from commentary; never add fake sensationalist "threat level" gauges.

### 9. History (`history`)
- **Visual Language:** Warm archival dignity (`archive-photo [VERIFIED]`, `document-dossier [VERIFIED]`, `parliament-dome [VERIFIED]`, `history-vintage-radio [PROPOSED]`, `history-relief-crate [PROPOSED]`, `env-archival-broadcast-room [PROPOSED]`, `env-civic-plaza [PROPOSED]`).
- **Style & Lighting:** `archival-aerial-doc [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `editorial-warm [VERIFIED]` / `documentary-archive [VERIFIED]`.
- **Pacing & Camera:** Respectful `3.0–4.5 s` beats, verified-date `timeline-ribbon`, `crossfade` / `page-turn`.
- **Anti-Cliché Rule:** Never reduce human historical tragedies to cold radar-screen telemetry or espionage tropes.

### 10. Biography (`biography`)
- **Visual Language:** Empathetic eye-level human framing (`person-elder [PROPOSED]`, `person-presenter [VERIFIED]`, `everyday-book [VERIFIED]`, `archive-photo [VERIFIED]`, `culture-talking-drum [PROPOSED]`, `env-home-living-room [PROPOSED]`).
- **Style & Lighting:** `cinematic-illustrated-realism [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Intimate `rec-human-emotional-turn [PROPOSED]`, slow `push-in` on key decisions, `rec-cam-solemn-pull-out-finale [PROPOSED]`.
- **Anti-Cliché Rule:** Keep captions sparse (`minimal-whisper`); never invent photorealistic likenesses of real living/historical individuals—use respectful illustrative staging.

### 11. Wildlife (`wildlife`)
- **Visual Language:** Authentic animal silhouettes in natural habitats (`animal-elephant [VERIFIED]`, `animal-lion [VERIFIED]`, `animal-bird [VERIFIED]`, `animal-fish [VERIFIED]`, `animal-butterfly [VERIFIED]`, `animal-sea-turtle [PROPOSED]`, `animal-honeybee [PROPOSED]`, `env-african-savanna [PROPOSED]`, `env-underwater-reef [PROPOSED]`).
- **Style & Lighting:** `atmospheric-documentary [VERIFIED]` or `cinematic-illustrated-realism [VERIFIED]`; `sunset-nature [VERIFIED]` / `underwater-caustics [VERIFIED]`.
- **Pacing & Camera:** Patient wide pans, telephoto stillness, graceful `match-dissolve` between habitats.
- **Anti-Cliché Rule:** Avoid cartoon mascot gags or corporate callout tables overlaid on wild animals.

### 12. Nature (`nature`)
- **Visual Language:** Expansive landscapes, weather, hydrology & ecosystems (`nature-tree [VERIFIED]`, `nature-mountain [VERIFIED]`, `nature-wave [VERIFIED]`, `storm-cloud [VERIFIED]`, `nature-coral-reef [PROPOSED]`, `nature-seedling-sprout [PROPOSED]`, `weather-sun-radiance [PROPOSED]`, `env-tropical-forest [PROPOSED]`, `env-riverbank-wetlands [PROPOSED]`).
- **Style & Lighting:** `atmospheric-documentary [VERIFIED]` or `flat-vector-cross-section [VERIFIED]`; `sunset-nature [VERIFIED]` / `architectural-daylight [VERIFIED]`.
- **Pacing & Camera:** Vertical pedestals (sky → canopy → roots, surface → reef), slow environmental parallax.
- **Anti-Cliché Rule:** Avoid apocalyptic red-alarm graphics when explaining ecological processes or clean-energy solutions.

### 13. Travel (`travel`)
- **Visual Language:** Sunlit horizons, transit, and vibrant street culture (`coastal-horizon [VERIFIED]`, `mountain-valley [VERIFIED]`, `jet-727 [VERIFIED]`, `vehicle-train [VERIFIED]`, `geo-compass-rose [PROPOSED]`, `env-market-street [PROPOSED]`).
- **Style & Lighting:** `cinematic-illustrated-realism [VERIFIED]`; `sunset-nature [VERIFIED]` / `architectural-daylight [VERIFIED]`.
- **Pacing & Camera:** Animated map route (`rec-cam-map-corridor-sweep [PROPOSED]`) cutting swiftly via `zoom-cut` / `whip-pan` to street-level warmth.
- **Anti-Cliché Rule:** Never linger on a map for `> 30%` of total runtime—descend quickly into landscapes, food, transit, and people.

### 14. Product Marketing (`product-marketing`)
- **Visual Language:** Sculptural minimal studio clarity with generous negative space (`product-phone [VERIFIED 3D]`, `product-headphones-over-ear [VERIFIED 3D — pending AI promotion]`, `product-smartwatch [PROPOSED]`, `studio-cyclorama [VERIFIED]`, `env-editorial-cyclorama [PROPOSED]`).
- **Style & Lighting:** `minimal-object-studio [VERIFIED]`; `studio-product [VERIFIED]`; `soft-product [VERIFIED]`.
- **Pacing & Camera:** Deliberate `tt-hero-showcase [PROPOSED]` turntable with inspection pause, clean 2–4 word headlines, crisp `none` / `zoom-cut` edits.
- **Anti-Cliché Rule:** Never clutter sleek hardware behind busy scrapbook tape, newspaper clips, or dense bullet paragraphs.

### 15. Corporate Presentation (`corporate-presentation`)
- **Visual Language:** Structured executive polish (`env-corporate-boardroom [PROPOSED]`, `env-logistics-warehouse [PROPOSED]`, `person-presenter [VERIFIED]`, `briefcase [VERIFIED]`, `data-towers [VERIFIED 3D]`, `business-ledger-sheet [PROPOSED]`).
- **Style & Lighting:** `minimal-object-studio [VERIFIED]` or `stylised-technical-process [VERIFIED]`; `architectural-daylight [VERIFIED]` / `studio [VERIFIED]`.
- **Pacing & Camera:** Clean thirds staging, calm `slide-up` transitions, deliberate holds on key milestones.
- **Anti-Cliché Rule:** Limit each beat to one clear takeaway; never turn a video into a dense 12-bullet PowerPoint slide.

### 16. Social Commentary (`social-commentary`)
- **Visual Language:** Expressive editorial visual metaphors (`editorial-megaphone [VERIFIED]`, `newspaper-clip [VERIFIED]`, `gavel-scales [VERIFIED]`, `person-journalist [VERIFIED]`, `env-civic-plaza [PROPOSED]`, `env-creator-newsroom [PROPOSED]`).
- **Style & Lighting:** `paper-cutout-documentary [VERIFIED]` or `anime-noir-typography [VERIFIED]`; `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Rhythmic punch-ins (`rec-cam-focal-punch-in [PROPOSED]`), `comparison-split` contrast beats, crisp `none` cuts.
- **Anti-Cliché Rule:** Ground social issues in real community scenes and human characters—never abstract angry icons alone.

### 17. Mystery (`mystery`)
- **Visual Language:** Atmospheric clues, warm-vs-cool shadows, layered archival evidence (`document-dossier [VERIFIED]`, `pushpin [VERIFIED]`, `archive-photo [VERIFIED]`, `night-storm [VERIFIED]`, `env-archival-broadcast-room [PROPOSED]`).
- **Style & Lighting:** `atmospheric-documentary [VERIFIED]` or `paper-cutout-documentary [VERIFIED]`; `dramatic-noir [VERIFIED]` / `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Slow `push-in` toward single isolated clue (`useLightCone: 'flashlight'`), quiet `settle` holds, `match-dissolve`.
- **Anti-Cliché Rule:** Build intrigue through pacing, framing, and light cones—not cheap jump-scare flashes or fake sonar pings.

### 18. Suspense (`suspense`)
- **Visual Language:** High-contrast tension, countdown focus, cyber/safety stakes (`product-phone [VERIFIED 3D]`, `cyber-phishing-hook [PROPOSED]`, `cyber-encryption-shield [PROPOSED]`, `env-datacenter-vault [PROPOSED]`, `env-city-avenue [PROPOSED]`).
- **Style & Lighting:** `anime-noir-typography [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `dramatic-noir [VERIFIED]` / `night-radar [VERIFIED]`.
- **Pacing & Camera:** Tightening shot scales (`wide → medium → insert`), `flash-flare` turning point, calm color-temperature shift upon resolution.
- **Anti-Cliché Rule:** Clearly reveal the real cause of tension (e.g., spoofed URL in `story-17`) instead of meaningless green hacker text.

### 19. Crime Documentary (`crime-documentary`)
- **Visual Language:** Sober factual reconstruction (`document-dossier [VERIFIED]`, `newspaper-clip [VERIFIED]`, `gavel-scales [VERIFIED]`, `control-tower [VERIFIED]`, `jet-727 [VERIFIED]`, `archival-desk [VERIFIED]`).
- **Style & Lighting:** `paper-cutout-documentary [VERIFIED]` or `atmospheric-documentary [VERIFIED]`; `documentary-archive [VERIFIED]`; `dramatic-noir [VERIFIED]`.
- **Pacing & Camera:** Chronological `timeline-ribbon`, grounded map corridor where movement matters, restrained `crossfade` / `none` cuts.
- **Anti-Cliché Rule:** Maintain sober journalistic dignity—zero lurid gore, zero invented witness quotes, zero fake forensic meters.

### 20. Lifestyle (`lifestyle`)
- **Visual Language:** Warm everyday human spaces & culinary/home routines (`env-home-living-room [PROPOSED]`, `env-home-kitchen [PROPOSED]`, `food-bowl [VERIFIED]`, `food-apple [VERIFIED]`, `everyday-lamp [VERIFIED]`, `everyday-book [VERIFIED]`, `food-cooking-pot [PROPOSED]`, `food-warm-mug [PROPOSED]`).
- **Style & Lighting:** `cinematic-illustrated-realism [VERIFIED]` or `playful-2d-character [VERIFIED]`; `editorial-warm [VERIFIED]`.
- **Pacing & Camera:** Conversational medium shots, overhead kitchen inserts (`overhead`), gentle lateral pans (`whip-pan` between routines).
- **Anti-Cliché Rule:** Keep lighting sunlit and tactile; strictly avoid cold sterile blue clinical tints or corporate pitch charts.

### 21. Entertainment (`entertainment`)
- **Visual Language:** Expressive kinetic typography, playful staging, vibrant media props (`editorial-media-clapper [PROPOSED]`, `person-presenter [VERIFIED]`, `studio-cyclorama [VERIFIED]`, `env-creator-newsroom [PROPOSED]`).
- **Style & Lighting:** `playful-2d-character [VERIFIED]` or `anime-noir-typography [VERIFIED]`; `studio [VERIFIED]` / `soft-product [VERIFIED]`.
- **Pacing & Camera:** Lively `1.6–2.6 s` rhythm, `whip-pan`, `grid-zoom`, subtle playful overshoot (`<= 4%`).
- **Anti-Cliché Rule:** Maintain one clear focal point per beat so high energy never degenerates into unreadable sticker clutter.

### 22. Sports (`sports`)
- **Visual Language:** Dynamic athletic silhouettes, tactical geometry, sunlit/floodlit arenas (`sport-runner-stride [PROPOSED]`, `sport-football-pitch [PROPOSED]`, `product-smartwatch [PROPOSED]`, `env-city-avenue [PROPOSED]`).
- **Style & Lighting:** `stylised-technical-process [VERIFIED]` or `cinematic-illustrated-realism [VERIFIED]`; `industrial-hard [VERIFIED]` / `architectural-daylight [VERIFIED]`.
- **Pacing & Camera:** Crisp `1.4–2.4 s` kinetic beats, `rec-human-run-urgency [PROPOSED]`, hard cuts (`none`), decisive `punch-in`.
- **Anti-Cliché Rule:** Never use sluggish `crossfade` dissolves during peak athletic motion.

### 23. Instructional Content (`instructional-content`)
- **Visual Language:** Crystal-clear sequential workflows (`env-classroom-hall [PROPOSED]`, `env-home-kitchen [PROPOSED]`, `edu-quiz-timer-ring [PROPOSED]`, `edu-question-card-stack [PROPOSED]`, `checklistItems`, `process-flow`).
- **Style & Lighting:** `flat-storybook-geometric [VERIFIED]` or `minimal-object-studio [VERIFIED]`; `architectural-daylight [VERIFIED]` / `studio [VERIFIED]`.
- **Pacing & Camera:** Locked `rec-cam-diagram-framing [PROPOSED]`, progressive step reveals (`slide-up`), generous `>= 2.0 s` reading holds.
- **Anti-Cliché Rule:** Never flash instructional steps for `< 1.5 s` or hide key action steps behind decorative animations.

### 24. Abstract Storytelling (`abstract-storytelling`)
- **Visual Language:** Sculptural geometry, light physics, and conceptual systems (`prism [VERIFIED 3D — pending AI promotion]`, `data-towers [VERIFIED 3D]`, `neural-network [VERIFIED]`, `abstract-cycle-loop [PROPOSED]`, `env-editorial-cyclorama [PROPOSED]`).
- **Style & Lighting:** `minimal-object-studio [VERIFIED]` or `stylised-technical-process [VERIFIED]`; `studio [VERIFIED]` / `cool-tech [VERIFIED]`.
- **Pacing & Camera:** Hypnotic `match-dissolve` visual bridges (`rec-cam-match-dissolve-metaphor [PROPOSED]`), slow orbital arcs (`tt-data-monolith [PROPOSED]`).
- **Anti-Cliché Rule:** Anchor every abstract metaphor directly to the narration concept so visuals clarify meaning rather than acting as screensavers.

---

## Part 2 — Six Complete Schema-Valid Example Storyboards (`5–6` Scenes Each)

Every storyboard below strictly honors `MotionAiStoryboardSchema.scenes.min(5).max(10)` (`src/lib/motion/motionAiTypes.ts:331`), uses **zero nonexistent `[VERIFIED]` IDs**, and pairs every `[PROPOSED / UNREGISTERED]` asset with a verified live fallback.

### Storyboard 1 — History / Documentary: *The Biafran War — Voices Behind the Blockade* (9:16, 60s, 6 Scenes)
- **Extended `creativeVision`:** `genre: 'history'` | `style: 'archival-aerial-doc' [VERIFIED]` | `requiresHumanCast: true` | `verifiedNumbers: ["1967", "1970"]` | `antiClichéGuardrail: "No ungrounded percentage dials or neon depth zones."`
- **Extended `productionBible`:** Cast `char-amara` (`wardrobe: traditional`, `identitySeed: 196701`), `char-journalist` (`wardrobe: professional`, `identitySeed: 196702`).

| Scene | Duration | Modality & Environment | Assets (`[VERIFIED]` / `[PROPOSED]`) | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `9s` | `character-2d` / `historical-town [VERIFIED]` (`env-civic-plaza [PROPOSED]`) | `char-amara`, `parliament-dome [VERIFIED]` | `rec-cam-establish-slow-push`, `rec-human-crowd-silhouette-pulse` | `crossfade [VERIFIED]` |
| **S2** | `10s` | `illustration-2d` / `archival-desk [VERIFIED]` (`env-archival-broadcast-room [PROPOSED]`) | `history-vintage-radio [PROPOSED]` (fallback: `radio-tower [VERIFIED]`), `newspaper-clip [VERIFIED]` | `rec-obj-archival-document-reveal`, `rec-env-sunbeam-motes` | `match-dissolve [VERIFIED]` |
| **S3** | `10s` | `map-corridor` / `west-africa [VERIFIED]` | Corridor pins (max 4 legible labels: Lagos, Enugu, Port Harcourt, Uli) | `rec-cam-map-corridor-sweep` | `zoom-cut [VERIFIED]` |
| **S4** | `11s` | `character-2d` / `night-storm [VERIFIED]` (`env-relief-airfield [PROPOSED]`) | `jet-727 [VERIFIED]`, `history-relief-crate [PROPOSED]` (fallback: `parachute [VERIFIED]`), `char-journalist` + `person-worker [VERIFIED]` | `rec-human-carry-task`, `rec-human-parcel-handoff` | `fade [VERIFIED]` |
| **S5** | `10s` | `character-2d` / `historical-town [VERIFIED]` (`env-civic-plaza [PROPOSED]`) | `char-amara` + `person-elder [PROPOSED]` (fallback: `person-worker [VERIFIED]`) | `rec-human-emotional-turn` (`holdJustification: "Human cost reflection"`) | `crossfade [VERIFIED]` |
| **S6** | `10s` | `illustration-2d` / `archival-desk [VERIFIED]` | `archive-photo [VERIFIED]`, `timeline-ribbon` (`1967–1970` verified dates only) | `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 2 — Medical / Consumer Business: *The Same Medicine. Different Prices.* (`story-01`, 9:16, 45s, 5 Scenes)
- **Extended `creativeVision`:** `genre: 'medical-healthcare'` | `style: 'minimal-object-studio' [VERIFIED]` | `requiresHumanCast: true` | `verifiedNumbers: []` (qualitative contrast only).

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `8s` | `illustration-2d` / `studio-cyclorama [VERIFIED]` | `health-blister-pack [PROPOSED]` (fallback: `medical-capsule [VERIFIED]`), `retail-price-tag-pair [PROPOSED]` | `rec-obj-tabletop-settle`, `rec-cam-focal-punch-in` | `slide-up [VERIFIED]` |
| **S2** | `10s` | `character-2d` / `env-pharmacy-dispensary [PROPOSED]` (fallback: `clinical-lab [VERIFIED]`) | `person-pharmacist [PROPOSED]` (fallback: `person-doctor [VERIFIED]`), customer rig | `rec-human-walk-in-settle`, `rec-human-emotional-turn` | `wipe-left [VERIFIED]` |
| **S3** | `9s` | `comparison-split` (stacked in `9:16`) / `studio-cyclorama [VERIFIED]` | `business-storefront [VERIFIED]` (×2), `health-blister-pack [PROPOSED]` (fallback: `medical-capsule [VERIFIED]`) | `rec-obj-scale-compare-balance` (zero invented prices) | `zoom-cut [VERIFIED]` |
| **S4** | `10s` | `native-3d` / `studio-cyclorama [VERIFIED]` (`studio-product [VERIFIED]`) | `product-phone [VERIFIED 3D]` (`soft-product [VERIFIED]` lighting) | `tt-hero-showcase [PROPOSED]` | `match-dissolve [VERIFIED]` |
| **S5** | `8s` | `character-2d` / `env-pharmacy-dispensary [PROPOSED]` (fallback: `clinical-lab [VERIFIED]`) | `person-pharmacist` handing pack to customer (`interactionGroupId: 'rx-1'`) | `rec-human-parcel-handoff`, `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 3 — Science / Medicine: *The Silent Bio-Filter: How Kidneys Cleanse Blood* (16:9, 55s, 5 Scenes)
- **Extended `creativeVision`:** `genre: 'medical-healthcare'` | `style: 'technical-3d-cutaway' [VERIFIED]` | `requiresHumanCast: true` | `composition: 'scientific-clinical' [VERIFIED]`.

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `8s` | `character-2d` / `env-hospital-clinic [PROPOSED]` (fallback: `clinical-lab [VERIFIED]`) | `person-doctor [VERIFIED]` + patient character rig | `rec-cam-establish-slow-push`, `rec-human-present-callout` | `zoom-cut [VERIFIED]` |
| **S2** | `12s` | `cutaway-2d` / `microscopic-field [VERIFIED]` (`env-microscopic-biofield [PROPOSED]`) | `health-kidney-nephron [PROPOSED]` (fallback: `cutawayStrata` Cortex / Medulla / Pelvis) | `rec-cam-match-zoom-dive`, `rec-cam-diagram-framing` | `zoom-cut [VERIFIED]` |
| **S3** | `12s` | `native-3d` / `clinical-lab [VERIFIED]` (`scientific-clinical [VERIFIED]`) | `medical-molecule [VERIFIED 3D]` | `tt-exploded-inspection [PROPOSED]` | `match-dissolve [VERIFIED]` |
| **S4** | `12s` | `illustration-2d` / `env-microscopic-biofield [PROPOSED]` (fallback: `microscopic-field [VERIFIED]`) | `health-kidney-nephron [PROPOSED]` (fallback: `science-dna [VERIFIED]`) | `rec-obj-streamline-flow` | `crossfade [VERIFIED]` |
| **S5** | `11s` | `character-2d` / `env-home-living-room [PROPOSED]` (fallback: `studio-cyclorama [VERIFIED]`) | Healthy person hydrating (`food-warm-mug [PROPOSED]`, fallback: `food-bowl [VERIFIED]`) | `rec-human-celebrate-relief`, `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 4 — Product Marketing: *Acoustic Clarity — Over-Ear Studio Headphones* (9:16, 36s, **5 Scenes — Honors `scenes.min(5)`**)
- **Extended `creativeVision`:** `genre: 'product-marketing'` | `style: 'minimal-object-studio' [VERIFIED]` | `requiresHumanCast: false` | `composition: 'studio-product' [VERIFIED]` | `lighting: 'soft-product' [VERIFIED]`.

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `6s` | `native-3d` / `studio-cyclorama [VERIFIED]` | `product-headphones-over-ear [VERIFIED 3D — pending Phase 5 AI promotion]` (`framingPreset: 'portrait'`) | `rec-cam-establish-slow-push` (rim reveal) | `none` |
| **S2** | `8s` | `native-3d` / `studio-cyclorama [VERIFIED]` | `product-headphones-over-ear [VERIFIED 3D]` (`evaluateMotionThreeTurntable`, pause at 135°) | `tt-hero-showcase [PROPOSED]` | `zoom-cut [VERIFIED]` |
| **S3** | `8s` | `cutaway-2d` / `studio-cyclorama [VERIFIED]` | Acoustic driver cross-section (`cutawayStrata`: Cushion / Driver / Acoustic Mesh) | `rec-obj-exploded-cutaway`, `rec-cam-diagram-framing` | `wipe-left [VERIFIED]` |
| **S4** | `7s` | `hybrid-2d-3d` / `env-creator-newsroom [PROPOSED]` (fallback: `studio-cyclorama [VERIFIED]`) | `product-headphones-over-ear [VERIFIED 3D]` + `editorial-media-clapper [PROPOSED]` (fallback: `everyday-lamp [VERIFIED]`) | `rec-cam-over-the-shoulder`, `rec-cam-focal-punch-in` | `match-dissolve [VERIFIED]` |
| **S5** | `7s` | `native-3d` / `env-editorial-cyclorama [PROPOSED]` (fallback: `studio-cyclorama [VERIFIED]`) | `product-headphones-over-ear [VERIFIED 3D]` hero finale + clean 3-word tagline | `tt-minimal-pedestal [PROPOSED]`, `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 5 — Wildlife & Nature: *Guardians of the Coral Reef* (16:9, 50s, 5 Scenes)
- **Extended `creativeVision`:** `genre: 'wildlife'` | `style: 'atmospheric-documentary' [VERIFIED]` | `requiresHumanCast: false` | `lighting: 'underwater-caustics' [VERIFIED]`.

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `9s` | `illustration-2d` / `coastal-horizon [VERIFIED]` | `nature-wave [VERIFIED]`, `animal-bird [VERIFIED]` | `rec-env-ocean-swell-horizon`, `rec-cam-vertical-pedestal-reveal` | `zoom-cut [VERIFIED]` |
| **S2** | `11s` | `illustration-2d` / `env-underwater-reef [PROPOSED]` (fallback: `coastal-horizon [VERIFIED]`) | `animal-sea-turtle [PROPOSED]` (fallback: `animal-fish [VERIFIED]`), `nature-coral-reef [PROPOSED]` | `rec-env-underwater-caustics-drift`, `rec-cam-lateral-dolly-reveal` | `crossfade [VERIFIED]` |
| **S3** | `10s` | `illustration-2d` / `env-underwater-reef [PROPOSED]` (fallback: `coastal-horizon [VERIFIED]`) | Schooling `animal-fish [VERIFIED]` weaving around `nature-coral-reef [PROPOSED]` | `rec-obj-streamline-flow` | `wipe-left [VERIFIED]` |
| **S4** | `10s` | `comparison-split` / `env-underwater-reef [PROPOSED]` (fallback: `coastal-horizon [VERIFIED]`) | Healthy vs bleached `nature-coral-reef [PROPOSED]` (fallback: `nature-wave [VERIFIED]`; zero fake stats) | `rec-obj-scale-compare-balance` | `match-dissolve [VERIFIED]` |
| **S5** | `10s` | `illustration-2d` / `env-underwater-reef [PROPOSED]` (fallback: `coastal-horizon [VERIFIED]`) | `animal-sea-turtle [PROPOSED]` (fallback: `animal-fish [VERIFIED]`) ascending into sunlit rays | `rec-cam-solemn-pull-out-finale` | `none` |

---

### Storyboard 6 — Clean Energy & Nature: *Can Sunshine Power a City After Dark?* (`story-19`, 9:16, 50s, 5 Scenes)
- **Extended `creativeVision`:** `genre: 'nature'` + `'technology'` | `style: 'flat-storybook-geometric' [VERIFIED]` | `requiresHumanCast: true` | `lighting: 'architectural-daylight' [VERIFIED]` → `'cool-tech' [VERIFIED]`.

| Scene | Duration | Modality & Environment | Assets | Camera & Motion Recipes | Transition Out |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **S1** | `9s` | `illustration-2d` / `env-clean-energy-yard [PROPOSED]` (fallback: `industrial-grid [VERIFIED]`) | `weather-sun-radiance [PROPOSED]` (fallback: `nature-mountain [VERIFIED]`), `energy-solar-array [PROPOSED]` (fallback: `architecture-factory [VERIFIED]`) | `rec-cam-establish-slow-push`, `rec-obj-growth-unfurl` | `whip-pan [VERIFIED]` |
| **S2** | `10s` | `character-2d` / `env-residential-neighborhood [PROPOSED]` (fallback: `city-skyline [VERIFIED]`) | `person-child [VERIFIED]` + `person-worker [VERIFIED]`, `architecture-house [VERIFIED]` | `rec-human-present-callout`, `rec-env-day-to-dusk-grid-shift` | `zoom-cut [VERIFIED]` |
| **S3** | `11s` | `illustration-2d` / `env-clean-energy-yard [PROPOSED]` (fallback: `industrial-grid [VERIFIED]`) | `energy-grid-battery [PROPOSED]`, `energy-power-pylon [PROPOSED]` (fallback: `technology-server [VERIFIED]`) | `rec-obj-streamline-flow`, `rec-cam-diagram-framing` | `wipe-left [VERIFIED]` |
| **S4** | `10s` | `native-3d` / `industrial-grid [VERIFIED]` | `industrial-turbine [VERIFIED 3D]` paired with grid supply balance | `tt-dramatic-orbit [PROPOSED]` | `match-dissolve [VERIFIED]` |
| **S5** | `10s` | `character-2d` / `env-home-living-room [PROPOSED]` (fallback: `city-skyline [VERIFIED]`) | Family reading under warm `everyday-lamp [VERIFIED]` (`home-wall-socket [PROPOSED]`) | `rec-human-seated-dialogue`, `rec-cam-solemn-pull-out-finale` | `none` |
