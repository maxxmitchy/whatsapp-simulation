# Phase 8 — Reusable Animation & Cinematic Camera Recipes (36 Production Specs)

**Scope:** 36 deterministic, reusable motion recipes across 4 categories (**10 Human Actions**, **9 Object & Product Actions**, **8 Environmental Movements**, **9 Cinematic Camera Shots**).  
**Status:** Recipe IDs (`rec-*`) are **`PROPOSED / UNREGISTERED`** abstractions designed to compile cleanly onto existing `motionCharacterChoreography.ts`, `motionThreeBehaviors.ts`, `motionThreeTurntable.ts`, and `motionCanvasEngine.ts` primitives without creating a competing renderer.

---

## Category A — Human Action Recipes (10)

### 1. `rec-human-walk-in-settle` (Grounded Entrance Walk)
- **When to use:** Introducing a named character into a room, market, clinic, or street scene.
- **When NOT to use:** Tight close-ups, seated interviews, or rapid `< 1.5s` hooks.
- **Duration:** `1,800–2,400 ms` (walk `1,300 ms` + settle `500 ms`).
- **Direction:** Left-to-center (`x: 12% → 38%`) or right-to-center (`x: 88% → 62%`), facing travel direction.
- **Easing:** Walk stride `linear` horizontal with `ease-out` deceleration over final `450 ms`.
- **Start state:** `pose: 'walk'`, off-center entry, `expression: 'neutral'`.
- **End state:** `pose: 'idle'` or `'present'`, anchored cleanly to `stageBaselineY`, contact shadow locked.
- **Camera relationship:** Locked wide/medium or subtle `0.2×` counter-pan following subject.
- **Subject relationship:** Enters facing toward co-star, counter, or hero object.
- **Interaction requirements:** Foot baseline must never drift above/below floor line.
- **Common defects:** Foot sliding ("ice skating"), character clipping into side text column.
- **Acceptance criteria:** Zero vertical baseline bob jitter; crisp stride-to-idle blend; legible in `16:9` and `9:16`.

### 2. `rec-human-parcel-handoff` (Two-Person Object Exchange)
- **When to use:** Pharmacy dispensing (`story-02`), retail purchase, humanitarian aid delivery, peer review handoff (`story-06`).
- **When NOT to use:** Solo explainers or abstract data scenes.
- **Duration:** `2,400–3,200 ms` (extend `900 ms` → contact/transfer `600 ms` → retract/acknowledge `900 ms`).
- **Direction:** Horizontal exchange across center axis (`giver` left → `receiver` right, or mirrored).
- **Easing:** `ease-in-out` arm extension, crisp `ease-out` post-transfer settle.
- **Start state:** Giver `pose: 'hand-over'` holding `parcel`/`health-blister-pack`; Receiver `pose: 'interact'` reaching.
- **End state:** Receiver holds prop cleanly at chest height (`expression: 'relieved'` or `'happy'`); Giver settles to `'present'`.
- **Camera relationship:** Medium two-shot (`settle` or gentle `1.00 → 1.05` push-in on contact moment).
- **Subject relationship:** Uses existing `interactionGroupId` + `interactionRole: 'giver' | 'receiver'` (`motionCharacterChoreography.ts`).
- **Interaction requirements:** Prop z-order shifts behind receiver's front palm at exact `t = 50%` handoff midpoint (preserving CI #50075751858 fix).
- **Common defects:** Floating gap between hands, prop rendering behind both torsos, overlap with `9:16` lower captions.
- **Acceptance criteria:** Zero palm/prop clipping at `25%`, `50%`, `75%` frames in both `16:9` and `9:16`.

### 3. `rec-human-inspect-detail` (Curiosity & Magnifier/Object Investigation)
- **When to use:** Pharmacist verifying medicine batch (`story-03`), scientist checking specimen, consumer inspecting price tag or QR code.
- **When NOT to use:** High-speed action or broad crowd wide shots.
- **Duration:** `2,000–2,800 ms`.
- **Direction:** Lean forward `4°` toward hero object, raise prop (`magnifier` or `clipboard`) toward focal point, then recover smoothly.
- **Easing:** `ease-in-out` lean + `ease-out` recovery.
- **Start state:** `pose: 'idle'`, `expression: 'curious'`.
- **End state:** `pose: 'inspect'` holding focus cleanly (recovery wrist height `>= 48%` torso height—prevents `DEF-014` low-magnifier dip).
- **Camera relationship:** Gentle `push-in` (`1.00 → 1.12`) anchored to inspected object, optionally cueing `zoom-cut` into detail insert.
- **Subject relationship:** Character gaze vector aligns directly to hero object center.
- **Interaction requirements:** Prop grip anchored to palm center (preserving CI #50075751858 fix).
- **Common defects:** Magnifier hovering off hand or dropping awkwardly to hip on recovery.
- **Acceptance criteria:** Gaze and prop clearly frame target object with zero overlap over face.

### 4. `rec-human-present-callout` (Presenter / Teacher Explaining Visual)
- **When to use:** Educational explainers, Quizare, clinical guidance, consumer product walkthroughs.
- **When NOT to use:** Pure cinematic observational documentaries where a fourth-wall host feels artificial.
- **Duration:** `2,200–3,500 ms`.
- **Direction:** Open palm gesture toward opposite-third visual (`x: 65%` if presenter stands at `x: 32%`).
- **Easing:** `ease-out` gesture rise (`450 ms`) + gentle breathing hold (`breathe`, amp `0.15`).
- **Start state:** `pose: 'present'`, `expression: 'confident'`, facing hero graphic.
- **End state:** `pose: 'point'` synced `80 ms` before graphic highlight reveal.
- **Camera relationship:** Stable medium framing (`settle`); in `9:16`, presenter anchors lower-left/mid-left below top visual.
- **Subject relationship:** Strictly respects `>= 6%` horizontal separation from diagram/callout card.
- **Interaction requirements:** Pointing hand never crosses or obscures text inside callout.
- **Common defects:** Presenter hand covering numbers or floating above subtitle scrim.
- **Acceptance criteria:** Clear figure-ground hierarchy; zero `TEXT_FOCAL_COLLISION`.

### 5. `rec-human-group-collaborate` (3-Person Coordinated Teamwork)
- **When to use:** Pharmacy back-room operations (`story-04`), Quizare independent review (`story-06`), community decision-making.
- **When NOT to use:** Tiny `9:16` scenes also carrying dense text tables.
- **Duration:** `2,600–3,800 ms`.
- **Direction:** Staggered depth arc (center lead slightly further back or forward, flanking figures angled inward `15°`).
- **Easing:** Staggered `ease-out` micro-gestures (`0ms`, `280ms`, `540ms` offsets so characters don't move like synchronized robots).
- **Start state:** 3 distinct character identities (`identitySeed` unique, distinct `wardrobe`/`primaryColor`).
- **End state:** `pose: 'collaborate'` / `'inspect'` / `'present'` with shared visual focus on table/center object.
- **Camera relationship:** Wide-medium slow `push-in` (`1.00 → 1.06`); in `9:16`, use tiered depth scale (`0.88×` rear, `1.0×` front).
- **Subject relationship:** Zero shoulder-to-face overlap (`CHARACTER_GROUP_STAGING` clean).
- **Interaction requirements:** Shared center prop/workstation clearly visible between figures.
- **Common defects:** Cloned identical silhouettes, crowded portrait stacking, low prop recovery.
- **Acceptance criteria:** All 3 faces clearly visible and distinct; passes `CHARACTER_GROUP_STAGING` QA check.

### 6. `rec-human-emotional-turn` (Subtle Expression & Posture Shift)
- **When to use:** Realization moments ("fake message exposed" in `story-17`, reassurance from pharmacist in `story-05`, sober historical turning point).
- **When NOT to use:** Fast kinetic hooks or distant wide shots where facial nuance is invisible.
- **Duration:** `1,600–2,400 ms`.
- **Direction:** Micro-shift in head tilt (`±4°`) and shoulder drop/lift.
- **Easing:** `ease-in-out` over `500 ms` + deliberate `1,100 ms` hold (`holdJustification` required).
- **Start state:** `expression: 'concerned'` or `'confused'`, `pose: 'worry'`.
- **End state:** `expression: 'relieved'` or `'determined'` or `'surprised'`, `pose: 'relieved'` / `'alert'`.
- **Camera relationship:** Intimate `close-up` or `medium` slow `push-in` (`1.00 → 1.08`).
- **Subject relationship:** Triggered immediately upon visual reveal (message alert, test result, radio broadcast).
- **Interaction requirements:** Paired with subtle `chime` or `ambient-swell` SFX.
- **Common defects:** Abrupt single-frame expression pop without posture support.
- **Acceptance criteria:** Emotion reads unambiguously at `720p` and on a 6-inch mobile screen.

### 7. `rec-human-carry-task` (Physical Labor / Logistics Action)
- **When to use:** Unloading `history-relief-crate`, stocking `health-pharmacy-shelf`, carrying `food-produce-basket` in market.
- **When NOT to use:** Abstract tech/data scenes.
- **Duration:** `2,200–3,000 ms`.
- **Direction:** Grounded horizontal walk with subtle vertical weight cadence (`±4 px` rhythmic stride dip).
- **Easing:** Steady walking cadence (`linear` travel with sinusoidal vertical weight step).
- **Start state:** `pose: 'carry'` holding prop securely with both hands at waist/chest level.
- **End state:** Places item smoothly onto counter/stack (`pose: 'interact'`).
- **Camera relationship:** Tracking `pan-right` or `pan-left` matching 70% of walk speed for crisp parallax.
- **Subject relationship:** Prop moves strictly in locked offset with character torso/hands.
- **Interaction requirements:** Contact shadow slides smoothly underneath stride.
- **Common defects:** Prop detaching from hands or moving faster than torso.
- **Acceptance criteria:** Solid sense of weight; prop stays locked to hands across all frames.

### 8. `rec-human-seated-dialogue` (Table / Desk / Sofa Conversation)
- **When to use:** Clinic consultation (`env-hospital-clinic`), living room story (`env-home-living-room`), newsroom interview (`env-creator-newsroom`).
- **When NOT to use:** Outdoor action chases or wide landscapes.
- **Duration:** `2,500–4,000 ms`.
- **Direction:** Subtle alternating conversational gestures (speaker leans slightly forward `3°`, listener nods softly).
- **Easing:** Soft `ease-in-out` (`breathe` secondary motion at `0.12`).
- **Start state:** `pose: 'sit'`, torso cleanly seated behind desk/table plane (`counterY`).
- **End state:** Engaged conversational beat without stiff statue freeze.
- **Camera relationship:** Medium over-table framing (`settle`), optional `reframe` toward speaker.
- **Subject relationship:** Lower legs cleanly occluded behind foreground desk/table plane.
- **Interaction requirements:** Table surface aligns at `waistY` (`~58%` of seated figure height).
- **Common defects:** Character knees floating above tabletop or torso sunk too low.
- **Acceptance criteria:** Natural seated ergonomics; crisp foreground table masking.

### 9. `rec-human-celebrate-relief` (Payoff & Resolution Gesture)
- **When to use:** Problem solved, clean energy powering city (`story-19`), fair quiz win (`story-07`), safe patient outcome (`story-05`).
- **When NOT to use:** Solemn historical tragedy or ongoing crisis beats.
- **Duration:** `1,800–2,600 ms`.
- **Direction:** Gentle upward posture lift + warm open gesture (restrained for realistic/editorial genres; livelier for `playful-2d-character`).
- **Easing:** `ease-out` lift (`400 ms`) + warm hold.
- **Start state:** `pose: 'relieved'`, `expression: 'happy'`.
- **End state:** `pose: 'celebrate'` (cartoon/playful) or `'relieved'` (documentary/clinical).
- **Camera relationship:** Gentle `pull-out` (`1.06 → 1.00`) revealing supportive environment/community.
- **Subject relationship:** Anchored cleanly on floor plane; never leaps out of top safe band.
- **Interaction requirements:** Match gesture intensity to genre tone.
- **Common defects:** Over-exaggerated cartoon jumping inside a serious medical story.
- **Acceptance criteria:** Emotionally authentic to genre; zero top-margin head clipping.

### 10. `rec-human-crowd-silhouette-pulse` (Background Community Presence)
- **When to use:** Civic plaza (`env-civic-plaza`), market street (`env-market-street`), urban commute (`env-city-avenue`).
- **When NOT to use:** Intimate solo interior rooms.
- **Duration:** Continuous `3,000–6,000 ms` ambient loop.
- **Direction:** Slow asynchronous background drift (`8–16 px/s`) across mid-far depth plane.
- **Easing:** `linear` walk drift + staggered subtle head/shoulder sway.
- **Start state:** Muted low-contrast midground figures (`opacity: 0.45–0.65`) behind primary hero.
- **End state:** Continuous seamless drift without pop-in/pop-out at edges.
- **Camera relationship:** Parallax-coupled (`0.55×` midground speed).
- **Subject relationship:** Strictly lower contrast than hero character/object so foreground focus never muddies.
- **Interaction requirements:** Respects `stageBaselineY` perspective scale (`0.65×` hero height).
- **Common defects:** Cluttered high-contrast background people competing with main speaker.
- **Acceptance criteria:** Adds living world authenticity while keeping foreground contrast ratio `>= 4.5:1`.

---

## Category B — Object & Product Action Recipes (9)

### 11. `rec-obj-turntable-hero-pause` (3D Product Showcase with Inspection Pause)
- **When to use:** Flagship 3D product reveal (`product-headphones-over-ear`, `product-phone`, `silicon-wafer`, `medical-molecule`).
- **When NOT to use:** Rapid `< 1.8s` B-roll cuts or non-hero background props.
- **Duration:** `3,500–5,500 ms` (rotate `0° → 135°`, pause `1,000 ms` on signature 3/4 profile, resume to `220°`).
- **Direction:** Y-axis smooth rotation (`axis: 'y'`).
- **Easing:** `ease-in-out` via existing `evaluateMotionThreeTurntable` (`pauseAtMs`, `pauseDurationMs`, `holdAtEnd`).
- **Start state:** Clean front-three-quarter angle (`-30°`), studio lighting (`soft-product` or `studio`).
- **End state:** Signature silhouette held cleanly for callout legibility.
- **Camera relationship:** `resolveMotionThreeCameraPose` using `framingPreset: 'portrait'` (`9:16`) or `'landscape'` (`16:9`).
- **Subject relationship:** Centered in Hero Stage Band (`y: 24%–66%` in `9:16`).
- **Interaction requirements:** 2D fallback approximation must hold matching silhouette framing if WebGL unavailable.
- **Common defects:** Spinning too fast (motion nausea), clipping edges in `9:16`, or text overlapping object silhouette.
- **Acceptance criteria:** Smooth deterministic rotation (`speed <= 0.45 rad/s`); crisp pause readability; SSIM `> 0.95` across render paths.

### 12. `rec-obj-exploded-cutaway` (Mechanical / Scientific Assembly Separation)
- **When to use:** Showing internal layers of a device, battery, medicine capsule, or organ cutaway (`story-03`, `story-19`, Kidney explainer).
- **When NOT to use:** Simple narrative scenes that need holistic realism rather than engineering dissection.
- **Duration:** `2,600–3,800 ms` (intact hold `500 ms` → smooth explode `1,100 ms` → annotated hold `1,400 ms`).
- **Direction:** Axial expansion along vertical or isometric separation vector (`motionThreeBehaviors: 'explode'` or 2D `MotionCutawayConfig` `revealAxis`).
- **Easing:** `ease-out` expansion with subtle zero-overshoot settle.
- **Start state:** Closed intact shell/object.
- **End state:** Cleanly separated strata/components with `<= 3` crisp callout pointers.
- **Camera relationship:** Slight `pull-out` (`1.06 → 0.98`) during explosion so expanded pieces stay inside safe bounds.
- **Subject relationship:** Callout leader lines attach strictly to component edges, never crossing sibling labels.
- **Interaction requirements:** Every label must be domain-accurate (zero generic `"Surface / Mid-Zone / Peak"` placeholders).
- **Common defects:** Parts flying outside `9:16` frame bounds, overlapping callout pills.
- **Acceptance criteria:** All exploded parts remain inside `x: 10%–90%`, `y: 20%–72%`; zero text overlap.

### 13. `rec-obj-tabletop-settle` (Physical Prop Placement on Surface)
- **When to use:** Placing `health-blister-pack`, `food-cooking-pot`, `history-vintage-radio`, or `everyday-book` onto a desk/counter.
- **When NOT to use:** Space, underwater, or aerial scenes.
- **Duration:** `900–1,300 ms`.
- **Direction:** Short vertical descent (`-28 px → 0 px`) landing onto `counterY` plane.
- **Easing:** Cubic `ease-out` with `0%` cartoon bounce in documentary/clinical styles (`<= 2%` soft settle in playful style).
- **Start state:** Slightly elevated with faint wide shadow (`opacity: 0.06`).
- **End state:** Seated firmly on surface with crisp contact shadow (`opacity: 0.22`).
- **Camera relationship:** Stable `medium` or `close-up` framing.
- **Subject relationship:** Base flush with `counterY`.
- **Interaction requirements:** Optional subtle `paper-flip` or soft thud SFX at exact landing frame (`t = 82%`).
- **Common defects:** Exaggerated rubber-ball bouncing on heavy objects like radios or cast-iron pots.
- **Acceptance criteria:** Grounded physical weight; shadow tightens smoothly as distance approaches zero.

### 14. `rec-obj-scanner-sweep` (Optical / Diagnostic Verification Pass)
- **When to use:** `retail-barcode-scanner` (`story-18`), `tech-qr-matrix` (`story-13`), pharmacy batch check (`story-03`), security check (`story-17`).
- **When NOT to use:** Historical pre-digital eras or organic nature stories.
- **Duration:** `1,600–2,200 ms`.
- **Direction:** Crisp linear light bar traversing top-to-bottom or left-to-right across target object (`1.5×` back-and-lock).
- **Easing:** `linear` sweep + crisp `ease-out` lock-on confirmation highlight.
- **Start state:** Unverified neutral object.
- **End state:** Clean emerald check pulse (verified) or amber warning highlight (tampered/phishing).
- **Camera relationship:** Tight `insert` or `close-up` locked (`settle`).
- **Subject relationship:** Beam clipped tightly to target object bounds.
- **Interaction requirements:** Syncs cleanly with `chime` or `radar-ping` SFX at verification lock (`t = 78%`).
- **Common defects:** Blinding full-screen laser wash lowering text contrast.
- **Acceptance criteria:** Beam stays crisp and localized; state change reads clearly even on muted playback.

### 15. `rec-obj-streamline-flow` (Airflow, Water, Blood, Electricity, or Data Travel)
- **When to use:** `aero-wing-airfoil` (`story-15`), `urban-storm-drain` (`story-16`), `health-kidney-nephron`, `energy-power-pylon` (`story-12`), `net-packet-envelope` (`story-09`).
- **When NOT to use:** Static portraits or still-life emotional pauses.
- **Duration:** Continuous `2,500–5,000 ms` loop.
- **Direction:** Physically accurate vector path (leading edge → trailing edge; uphill → drain; source → socket).
- **Easing:** `linear` along spline with gentle fade-in/out at path endpoints.
- **Start state:** Clean anatomical/mechanical diagram established.
- **End state:** Seamless flowing pulses showing cause-and-effect direction without clutter.
- **Camera relationship:** Stable `medium` or slow `pan` tracking primary flow direction.
- **Subject relationship:** High-contrast stream color against dark or light conduit interior.
- **Interaction requirements:** Max `12–18` visible flow particles at once (clarity over confetti).
- **Common defects:** Particles moving backward relative to physical reality (e.g., water flowing uphill).
- **Acceptance criteria:** Direction immediately understandable without reading a single word of text.

### 16. `rec-obj-scale-compare-balance` (Visual Price, Size, or Trade-off Comparison)
- **When to use:** `story-01-same-medicine-different-prices`, `retail-price-tag-pair`, clean vs. legacy energy comparison (`story-19`).
- **When NOT to use:** When comparing `> 3` items (causes visual crowding).
- **Duration:** `2,200–3,200 ms`.
- **Direction:** Left/right reveal (`16:9`) or top/bottom reveal (`9:16`) with staggered `400 ms` beat emphasis on the contrasting item.
- **Easing:** `ease-out` entry (`500 ms`) + gentle scale focus (`1.00 → 1.08`) on highlighted item while sibling dims to `0.72` opacity.
- **Start state:** Neutral balanced comparison frame.
- **End state:** Clear visual dominance on key takeaway item.
- **Camera relationship:** Locked `split` shot (`settle`) for instant visual comparison.
- **Subject relationship:** Identical baseline scale on shared objects so differences are truthful, never distorted.
- **Interaction requirements:** Strictly forbids invented numbers—use prompt-grounded figures or qualitative labels only.
- **Common defects:** Cramped horizontal split in `9:16` portrait causing unreadable labels.
- **Acceptance criteria:** Automatically stacks vertically in `9:16`; both options readable at `>= 36 px` equivalent.

### 17. `rec-obj-vehicle-travel-arc` (Vehicle, Ship, Aircraft, or Convoy Motion)
- **When to use:** `jet-727`, `cargo-ship`, `traffic-car-convoy` (`story-11`), `transport-bus-transit`, `agri-tractor-field`.
- **When NOT to use:** Static product inspection.
- **Duration:** `2,400–4,200 ms`.
- **Direction:** Purposeful screen-left to screen-right (forward progress) or right-to-left (return/obstruction).
- **Easing:** `linear` cruise speed; `ease-in-out` for braking shockwave in `traffic-car-convoy`.
- **Start state:** Vehicle positioned at `x: 24%` (leading space ahead in frame!).
- **End state:** Vehicle advances smoothly to `x: 68%` while road/sky/sea scrolls inversely.
- **Camera relationship:** Tracking pan (`0.75×` vehicle speed) preserving generous lead room in front of vehicle nose.
- **Subject relationship:** Rotating wheels/wake/contrail synced proportionally to ground speed.
- **Interaction requirements:** Respects floor/sea horizon plane (`stageBaselineY`).
- **Common defects:** Vehicle crammed against front screen edge with zero lead room; static non-turning wheels.
- **Acceptance criteria:** Natural sense of momentum; smooth 30fps motion without judder.

### 18. `rec-obj-archival-document-reveal` (Primary Source Photo / Newspaper Inspection)
- **When to use:** Historical documentary (`archive-photo`, `newspaper-clip`, `document-dossier`) grounded on `env-archival-broadcast-room`.
- **When NOT to use:** Modern SaaS/product launches or children's cartoons.
- **Duration:** `2,400–3,600 ms`.
- **Direction:** Gentle angled glide onto desk (`rotate: -4° → -1.5°`) + subtle warm highlight band over key headline.
- **Easing:** `ease-out` placement (`650 ms`) + slow `1.00 → 1.06` optical inspection push-in.
- **Start state:** Slightly recessed off-edge with soft drop shadow.
- **End state:** Cleanly angled tactile document with crisp highlight ribbon.
- **Camera relationship:** Overhead desk framing (`overhead`) or angled 3/4.
- **Subject relationship:** Sits physically on wood desk plane—never floating in black void with neon borders.
- **Interaction requirements:** Optional subtle `paper-flip` SFX.
- **Common defects:** Unreadable microscopic faux-text, cheesy glowing red neon borders on somber historical docs.
- **Acceptance criteria:** Tactile archival credibility; headline text `>= 38 px` legible on mobile.

### 19. `rec-obj-growth-unfurl` (Organic Growth, Charge Fill, or Progressive Build)
- **When to use:** `nature-seedling-sprout`, `energy-grid-battery` charging (`story-19`), `edu-chalkboard-diagram` drawing, `food-compost-digester`.
- **When NOT to use:** Sudden shock/breach moments.
- **Duration:** `2,000–3,200 ms`.
- **Direction:** Bottom-to-top organic rise or left-to-right chalk/vector stroke reveal.
- **Easing:** `ease-in-out` organic curve.
- **Start state:** Seed/empty state (`progress: 0.05`).
- **End state:** Full vibrant bloom/charged state (`progress: 1.0`).
- **Camera relationship:** Subtle `reframe-up` (`3%` vertical tilt) following upward growth.
- **Subject relationship:** Rooted cleanly to soil/floor baseline.
- **Interaction requirements:** Pure deterministic `progress` parameter (no random frame flicker).
- **Common defects:** Abrupt pop-in of leaves/bars instead of continuous unfurl.
- **Acceptance criteria:** Satisfying, smooth physical continuity from start to end frame.

---

## Category C — Environmental & Atmospheric Movement Recipes (8)

### 20. `rec-env-sunbeam-motes` (Warm Interior Sunlight & Drifting Dust)
- **When to use:** `env-home-living-room`, `env-classroom-hall`, `env-archival-broadcast-room`, `env-tropical-forest`.
- **When NOT to use:** High-tech server vaults or rainy night streets.
- **Duration:** Continuous `6,000 ms` seamless loop.
- **Direction:** Diagonal volumetric light shaft (`315°`) with slow upward/diagonal `dust-motes` drift (`6–12 px/s`).
- **Easing:** Sinusoidal drift (`amplitude: 0.12`).
- **Start / End state:** Seamless periodic loop (`sin(2π * t / 6000)`).
- **Camera relationship:** Far/mid parallax (`0.35×`).
- **Subject relationship:** Always renders behind hero text and at `<= 0.18` alpha over characters.
- **Interaction requirements:** Max `18` motes on screen so encoding stays crisp.
- **Common defects:** Heavy milky fog washing out typography contrast.
- **Acceptance criteria:** Adds tactile cinematic depth without reducing text contrast below WCAG AA (`4.5:1`).

### 21. `rec-env-rain-wet-reflection` (Urban Rain & Street Shimmer)
- **When to use:** `env-city-avenue`, `story-16-where-does-rain-go`, `night-storm`, noir suspense (`story-17`).
- **When NOT to use:** Bright sunny lifestyle, pharmacy, or dry desert scenes.
- **Duration:** Continuous `2,000 ms` cycle.
- **Direction:** Crisp angled rainfall (`12°` wind slant) + subtle horizontal wet-asphalt reflection shimmer below `horizonRatio`.
- **Easing:** `linear` streak velocity.
- **Start / End state:** Seamless tiled rain streak field (`particleStyle: 'rain'`).
- **Camera relationship:** Fore plane streaks move `1.25×` faster than mid plane streaks for true depth.
- **Subject relationship:** Lower rain opacity (`0.22`) across hero face/text zone.
- **Interaction requirements:** Pair with `urban-storm-drain` runoff in hydrological explainers.
- **Common defects:** Dense white streaks creating VP9 compression blocking/blur.
- **Acceptance criteria:** Crisp atmospheric rain with clean encoding stability (`<= 45` thin streaks/frame).

### 22. `rec-env-day-to-dusk-grid-shift` (Time-of-Day Lighting Transition)
- **When to use:** `story-19-can-sunshine-power-city-after-dark`, `story-12-how-electricity-reaches-socket`, historical passage of time.
- **When NOT to use:** Single-moment dialogue beats.
- **Duration:** `3,200–4,800 ms`.
- **Direction:** Smooth color-temperature interpolation (`day` azure `#BAE6FD` → `dusk` amber `#FB923C` → `night` indigo `#0F172A`) as building windows and `energy-grid-battery` bars illuminate sequentially.
- **Easing:** `ease-in-out` sky & sun-arc interpolation.
- **Start state:** Bright daytime solar collection (`energy-solar-array` glowing).
- **End state:** Nighttime city skyline glowing warmly on stored clean power.
- **Camera relationship:** Slow grand `pull-out` (`1.06 → 1.00`) revealing entire neighborhood/city.
- **Subject relationship:** Text color smoothly swaps or maintains dark scrim so legibility never drops mid-transition!
- **Interaction requirements:** Subtitle scrim must remain active across the entire luminance transition.
- **Common defects:** Black text vanishing as sky darkens at `t = 65%`.
- **Acceptance criteria:** Continuous `>= 7:1` subtitle readability at `0%`, `33%`, `66%`, `100%` timestamps.

### 23. `rec-env-underwater-caustics-drift` (Subsurface Light & Bubble Column)
- **When to use:** `env-underwater-reef`, marine wildlife (`animal-sea-turtle`, `animal-fish`), ocean ecology.
- **When NOT to use:** Terrestrial or clinical scenes.
- **Duration:** Continuous `5,000 ms` fluid loop.
- **Direction:** Slow undulating surface caustic ribbons (`water-caustics`) + gently rising translucent `bubbles`.
- **Easing:** Layered harmonic sine wave (`linear` vertical bubble rise + sinusoidal horizontal wobble).
- **Start / End state:** Seamless aquatic shimmer + `underwater-caustics` lighting rig.
- **Camera relationship:** Gentle weightless `float` camera drift (`±4 px` vertical).
- **Subject relationship:** Soft blue-teal depth fog increases cleanly with distance.
- **Interaction requirements:** Grounded seabed stays darkened (`#082F49`) behind bottom captions.
- **Common defects:** Harsh neon disco ripple patterns distracting from marine animals.
- **Acceptance criteria:** Calm, authentic National-Geographic-grade aquatic light feel.

### 24. `rec-env-foliage-breeze-sway` (Natural Wind in Savanna, Farm, or Forest)
- **When to use:** `env-african-savanna`, `env-rural-farmland`, `env-tropical-forest`, `env-riverbank-wetlands`.
- **When NOT to use:** Sealed interiors.
- **Duration:** Continuous `4,500 ms` loop.
- **Direction:** Coordinated left-to-right breeze wave bending grass/reeds/fronds (`±5°` phase-offset across x-axis).
- **Easing:** Smooth harmonic sine wave.
- **Start / End state:** Seamless organic sway.
- **Camera relationship:** Fore-plane leaves sway with `1.18×` parallax at outer `10%` corners only.
- **Subject relationship:** Never sweeps across hero face or subtitle band.
- **Interaction requirements:** Deterministic phase function `sin(t * 0.0014 + x * 0.02)`.
- **Common defects:** Stiff synchronized wiper-blade oscillation.
- **Acceptance criteria:** Natural phase-lagged wind wave across landscape.

### 25. `rec-env-ocean-swell-horizon` (Maritime Multi-Band Sea Motion)
- **When to use:** `env-ocean-horizon`, maritime trade/shipping (`cargo-ship`), coastal geography.
- **When NOT to use:** Calm inland offices or labs.
- **Duration:** Continuous `4,000 ms` wave period.
- **Direction:** 3 horizontal wave bands scrolling at staggered speeds (`far: 10 px/s`, `mid: 22 px/s`, `fore: 38 px/s`) with gentle vessel pitch (`±2°`).
- **Easing:** Sinusoidal pitch/heave + `linear` horizontal wave phase.
- **Start / End state:** Seamless maritime motion.
- **Camera relationship:** Stable horizon line (`horizonRatio: 0.56`) so viewer never feels seasick.
- **Subject relationship:** Ship hull cleanly masked behind mid-wave crest line.
- **Interaction requirements:** Horizon stays strictly horizontal (zero Dutch-angle roll).
- **Common defects:** Vessel sitting awkwardly on top of waves like a sticker instead of tucked into waterline.
- **Acceptance criteria:** Clean waterline masking; calm cinematic rhythm.

### 26. `rec-env-datacenter-pulse` (Clean Network / Server Activity)
- **When to use:** `env-datacenter-vault`, `story-09-what-happens-when-you-press-send`, `story-17-fake-message-steals-password`.
- **When NOT to use:** Historical, culinary, or nature genres.
- **Duration:** Continuous `3,000 ms` deterministic cycle.
- **Direction:** Luminous packet streaks gliding along floor fiber conduits toward vanishing point + calm staggered rack LEDs (`<= 2 Hz`).
- **Easing:** `linear` fiber travel + smooth exponential LED decay.
- **Start / End state:** Seamless tech ambiance.
- **Camera relationship:** One-point perspective slow `push-in` (`1.00 → 1.08`).
- **Subject relationship:** Conduit highlights dim `40%` directly behind central focal card/character.
- **Interaction requirements:** Respect photosensitive safety (`<= 2 Hz` subtle pulse, zero harsh strobing).
- **Common defects:** Matrix-style visual spam drowning out foreground narration.
- **Acceptance criteria:** Sleek, restrained enterprise-tech aesthetic; zero flicker artifacts.

### 27. `rec-env-kitchen-steam-warmth` (Culinary Steam & Hearth Glow)
- **When to use:** `env-home-kitchen` `[PROPOSED]`, `food-cooking-pot` `[PROPOSED]`, `food-warm-mug` `[PROPOSED]`, `food-bowl` `[VERIFIED]`, culinary/lifestyle stories.
- **When NOT to use:** Cold clinical or outdoor storm scenes.
- **Duration:** Continuous `3,600 ms` loop.
- **Direction:** 3 soft translucent Bezier steam ribbons rising gently (`18 px/s`) and dissolving cleanly `110 px` above pot/mug.
- **Easing:** Smooth sine lateral curl + cubic opacity fade-out at top.
- **Start / End state:** Seamless rising warmth.
- **Camera relationship:** Intimate tabletop `close-up` or `medium`.
- **Subject relationship:** Steam curls cleanly behind any top chapter headline (`opacity <= 0.35`).
- **Interaction requirements:** Soft warm overhead pendant glow subtle breathing (`±3%` intensity).
- **Common defects:** Thick opaque cartoon smoke clouds obscuring the food.
- **Acceptance criteria:** Appetizing, warm, unmistakably domestic atmosphere.

---

## Category D — Cinematic Camera Shot & Transition Recipes (9)

### 28. `rec-cam-establish-slow-push` (Classic World-Opening Dolly In)
- **When to use:** Act 1 opening beat, introducing a new location (`env-civic-plaza`, `env-market-street`, `env-african-savanna`).
- **When NOT to use:** Immediately following another `push-in` beat.
- **Duration:** `2,800–4,200 ms`.
- **Direction:** Forward optical zoom (`1.00 → 1.09`) anchored to subject vanishing point `(focalX, focalY)` with 3-plane parallax (`0.25× / 0.70× / 1.15×`).
- **Easing:** Gentle `ease-out`.
- **Start state:** Wide world frame showing environment context.
- **End state:** Intimate medium-wide frame ready to cut to medium character action.
- **Camera relationship:** Primary establishing motion.
- **Subject relationship:** Keeps hero centered within safe band throughout zoom.
- **Interaction requirements:** Requires `focalAnchor` so horizon doesn't drift off-center.
- **Common defects:** Zooming past `1.18×` (causes soft raster scaling) or zooming into empty dead space.
- **Acceptance criteria:** Smooth parallax depth reveal; crisp vector/3D sharpness at end frame.

### 29. `rec-cam-focal-punch-in` (Decisive Emphasis Cut-In)
- **When to use:** Highlighting a crucial clue (fake URL in `story-17`, price gap in `story-01`, timer final 3s in `story-07`, key detail on map).
- **When NOT to use:** Calm relaxing wellness or sleepy bedtime scenes.
- **Duration:** `450–700 ms` punch + `1,400 ms` steady hold.
- **Direction:** Fast decisive scale (`1.00 → 1.16`) directly toward `(focalX, focalY)`.
- **Easing:** Quintic `ease-out` (snappy arrival, instant rock-solid lock).
- **Start state:** Medium context frame.
- **End state:** Tight emphasis close-up held cleanly.
- **Camera relationship:** Paired with crisp `bass-hit` or `stamp-thud` SFX at arrival (`t = 100%` of punch).
- **Subject relationship:** Target detail fills `45%–60%` of hero stage cleanly.
- **Interaction requirements:** Automatically hides secondary decorative peripheral cards during tight hold.
- **Common defects:** Sluggish linear zoom that feels accidental instead of intentional.
- **Acceptance criteria:** Editorial punch that immediately focuses viewer attention on both desktop and mobile.

### 30. `rec-cam-lateral-dolly-reveal` (Parallax Horizontal Pan Across World)
- **When to use:** Moving from pharmacy shelf to counter (`story-04`), scanning market stalls, showing a traffic convoy (`story-11`), revealing cause → effect horizontally.
- **When NOT to use:** Centered symmetrical 3D product turntables.
- **Duration:** `2,600–4,000 ms`.
- **Direction:** Smooth horizontal pan (`pan-right` for forward narrative progression, `pan-left` for flashback/return) traversing `14%–22%` of scene width.
- **Easing:** `ease-in-out` (gentle start, steady glide, soft settle on destination subject).
- **Start state:** Subject A framed cleanly on left/center.
- **End state:** Subject B framed cleanly in Hero Stage Band.
- **Camera relationship:** 3-plane parallax amplifies physical distance between foreground, midground, and sky.
- **Subject relationship:** Both start and end subjects must clear `9:16` side chrome buffers.
- **Interaction requirements:** Never pan faster than `12% width/sec` to prevent 24/30fps judder.
- **Common defects:** Stroboscopic judder on vertical lines; starting/ending mid-cut on a clipped face.
- **Acceptance criteria:** Silky horizontal glide; clean start and end compositions.

### 31. `rec-cam-vertical-pedestal-reveal` (Macro-to-Micro or Sky-to-Ground Tilt)
- **When to use:** Street surface descending underground into `urban-storm-drain` (`story-16`), sky/satellite tilting down to city (`story-10`), ocean surface descending to `env-underwater-reef`.
- **When NOT to use:** Flat single-level indoor dialogues.
- **Duration:** `2,400–3,600 ms`.
- **Direction:** Smooth vertical `reframe-down` or `reframe-up` (`18%–30%` vertical traverse).
- **Easing:** `ease-in-out`.
- **Start state:** Upper world cleanly framed (street, orbital limb, ocean surface).
- **End state:** Lower hidden layer centered in Hero Stage Band (culvert pipe, seafloor, roots).
- **Camera relationship:** Exceptionally powerful in `9:16` vertical Reels format!
- **Subject relationship:** Continuity anchor (falling raindrop, light beam, root stem) bridges start and end frames.
- **Interaction requirements:** Maintain unbroken visual bridge element across vertical shift.
- **Common defects:** Abrupt color band seam between above-ground and underground layers.
- **Acceptance criteria:** Seamless physical continuity revealing "what happens beneath."

### 32. `rec-cam-3d-orbit-hero` (Three.js Spatial Arc Around 3D Model)
- **When to use:** Architectural monument, `orbital-satellite`, `industrial-turbine`, `silicon-wafer`, `medical-molecule`, `product-headphones-over-ear`.
- **When NOT to use:** Flat 2D illustrations (creates papery distortion) or busy multi-character scenes.
- **Duration:** `3,200–5,000 ms`.
- **Direction:** Controlled azimuth arc (`±35°` to `±75°`, gentle elevation shift `±6°`) via `resolveMotionThreeCameraPose`.
- **Easing:** `ease-in-out` or calm `linear` orbital glide.
- **Start state:** Dramatic low or 3/4 establishing 3D angle.
- **End state:** Clean readable hero profile aligned with scene callout.
- **Camera relationship:** Native Three.js camera orbit (`orbitEnabled: true`, `orbitSpeed: 0.25–0.40`).
- **Subject relationship:** Model remains centered inside Hero Stage Band with zero bounding-box clip.
- **Interaction requirements:** Falls back deterministically to static/gently-scaled 2D approximation if WebGL unavailable.
- **Common defects:** Camera orbiting into back dark side of model where key light drops silhouette to muddy black.
- **Acceptance criteria:** Continuous rim-light separation across entire arc; zero mesh clipping.

### 33. `rec-cam-match-zoom-dive` (Seamless Macro Dive Transition)
- **When to use:** Transitioning from patient/doctor → `health-kidney-nephron` or `health-brain-synapse`; phone screen → `tech-qr-matrix`; world globe → `map-corridor`.
- **When NOT to use:** Unrelated scene jumps lacking a shared visual anchor.
- **Duration:** `900 ms` outgoing zoom acceleration + `zoom-cut` (`400 ms`) + `800 ms` incoming deceleration.
- **Direction:** Forward Z-axis plunge (`1.00 → 1.35` out, `0.82 → 1.00` in).
- **Easing:** `ease-in` outgoing → `ease-out` incoming (continuous velocity across cut!).
- **Start state:** Macro subject containing target anchor at `(focalX, focalY)`.
- **End state:** Micro/internal world centered at matching coordinates.
- **Camera relationship:** Uses verified `MotionTransitionType: 'zoom-cut'`.
- **Subject relationship:** Shared color/shape cue bridges the cut seamlessly.
- **Interaction requirements:** Pair with subtle `whoosh` SFX (`-80 ms` lead).
- **Common defects:** Awkward stop-start pause at cut boundary breaking illusion of continuous dive.
- **Acceptance criteria:** Feels like one continuous camera diving inside the subject.

### 34. `rec-cam-match-dissolve-metaphor` (Poetic Visual Bridge)
- **When to use:** Linking two distinct eras, scales, or ideas sharing geometry (e.g., sun disk → solar grid battery ring; vintage radio dial → modern map radar; blister pack pill → molecular structure).
- **When NOT to use:** Fast slapstick or aggressive hard-news cuts.
- **Duration:** `1,100–1,400 ms` overlap (`match-dissolve`).
- **Direction:** Locked static framing on both incoming and outgoing anchors so silhouettes align cleanly at `t = 50%`.
- **Easing:** Smooth `ease-in-out` alpha blend.
- **Start state:** Outgoing anchor centered at `(0.50, 0.45)`, radius `R`.
- **End state:** Incoming anchor centered at `(0.50, 0.45)`, radius `R`.
- **Camera relationship:** Uses verified `MotionTransitionType: 'match-dissolve'`.
- **Subject relationship:** Both scenes simplify background clutter during overlap window.
- **Interaction requirements:** Suppress competing text titles during the `1.1s` dissolve peak.
- **Common defects:** Ghostly double-exposure mess when two crowded scenes dissolve over each other.
- **Acceptance criteria:** Crisp, memorable editorial poetry at the `50%` midpoint frame.

### 35. `rec-cam-map-corridor-sweep` (Geographic Journey Camera Track)
- **When to use:** Trade routes, aviation paths, regional history (Biafran corridor), GPS triangulation (`story-10`), electrical transmission grid (`story-12`).
- **When NOT to use:** Purely interior character stories where geography adds no clarity.
- **Duration:** `3,200–4,800 ms`.
- **Direction:** Camera tracks smoothly along animated route spline from Origin Pin A → Destination Pin B (`zoom: 1.04 → 1.14 → 1.02`).
- **Easing:** `ease-in-out` along route curve.
- **Start state:** Origin region cleanly framed with legible `>= 28 px` label.
- **End state:** Full route corridor visible with destination highlight and clean margin padding (`MAP_LEGIBILITY_RISK` zero).
- **Camera relationship:** Uses `motionMapLayout.ts` collision-free label placement.
- **Subject relationship:** Route line draws progressively `10%` ahead of camera center.
- **Interaction requirements:** Maximum `4` place labels visible simultaneously; zero overlapping pin text.
- **Common defects:** Tiny unreadable city names, crowded pins overlapping in `9:16`.
- **Acceptance criteria:** Every visible map label reads effortlessly on a phone screen; zero label collisions.

### 36. `rec-cam-solemn-pull-out-finale` (Closing Emotional Release)
- **When to use:** Final scene (`cinematic-finale`) of documentaries, human-interest stories, brand stories, and scientific explainers.
- **When NOT to use:** High-urgency cliffhanger teasers.
- **Duration:** `3,200–4,500 ms` (smooth `pull-out` `2,200 ms` + serene final hold `1,400 ms`).
- **Direction:** Graceful reverse dolly (`1.10 → 1.00`) revealing broader sky, community, or quiet horizon.
- **Easing:** Smooth `ease-out` arriving at complete stillness (`settle`) for final closing title/takeaway.
- **Start state:** Intimate medium frame of human subject or hero outcome.
- **End state:** Expansive balanced wide frame with final closing takeaway resting cleanly in top or center-upper safe band.
- **Camera relationship:** Reverse of `rec-cam-establish-slow-push`—gives the entire video architectural bookend closure.
- **Subject relationship:** Final text fades in only after pull-out slows (`t = 55%`).
- **Interaction requirements:** Explicit `holdJustification: "Final visual resolution and closing narration breath"` prevents QA stagnation false-positives.
- **Common defects:** Cutting abruptly to black mid-motion or crowding final frame with too many badges.
- **Acceptance criteria:** Leaves an unmistakable sense of cinematic finish across `16:9` and `9:16`.

---

## Category E — Additional C1 & C3 Recipes (Completing All 13 Human & 13 Camera Behaviors)

### 37. `rec-human-run-urgency` (Purposeful Kinetic Sprint / Hurry)
- **When to use:** Sports (`sport-runner-stride` `[PROPOSED]`), emergency/delivery urgency, weather dash, or playful chase beats.
- **When NOT to use:** Calm clinical consultations, corporate boardrooms, or solemn memorial scenes.
- **Duration:** `1,600–2,400 ms`.
- **Direction:** Lateral traversal (`x: 10% → 78%`) with `12°` forward torso lean and grounded footfalls along `stageBaselineY`.
- **Easing:** Fast `ease-out` burst (`300 ms`) into steady rhythmic `linear` stride (`1,400 ms`), crisp `ease-out` halt (`300 ms`).
- **Lighting changes:** Optional subtle rim highlight shift (`+6%` intensity) as subject passes through sunlit gap.
- **Technical notes:** Maps to `characterPose: 'run'` (`motionCharacterChoreography.ts`) with horizontal camera tracking at `0.55×` midground parallax.
- **Reduced-motion alternative:** Hold clean dynamic mid-stride pose (`scale: 1.0 → 1.03` subtle settle) with zero rapid background parallax.
- **Acceptance criteria:** Zero foot-sliding; silhouette stays cleanly inside safe margins across `16:9` and `9:16`.

### 38. `rec-human-turn-listen` (Attentive Head/Body Turn Toward New Speaker or Reveal)
- **When to use:** Dialogue reversals, pharmacist listening to patient (`story-05`), student turning toward chalkboard (`story-06`), reacting to a breaking alert (`story-17`).
- **When NOT to use:** Rapid `< 1.2s` montage flashes.
- **Duration:** `1,400–2,200 ms` (turn `420 ms` + attentive listening hold `1,000–1,600 ms`).
- **Direction:** Facing inversion with head leading torso by `80 ms`, settling into `expression: 'focused'` or `'curious'`.
- **Easing:** Smooth `ease-in-out` orientation pivot.
- **Lighting changes:** Subtle key-side fill rebalance (`±5%`) so face never turns into muddy shadow.
- **Technical notes:** Evaluates via deterministic facing transition + `pose: 'idle'` / `'sit'` + explicit `holdJustification` during listening beat.
- **Reduced-motion alternative:** Clean `300 ms` crossfade from facing-left pose to facing-right pose.
- **Acceptance criteria:** Natural eye-line alignment toward the new focal subject; zero abrupt 1-frame flip pop.

### 39. `rec-cam-over-the-shoulder` (Intimate OTS Dialogue or Screen-Inspection Shot)
- **When to use:** Patient consulting pharmacist across counter (`env-pharmacy-dispensary`), user reading phishing message on `product-phone` (`story-17`), analyst reviewing boardroom display (`env-corporate-boardroom`).
- **When NOT to use:** Broad geographic overviews or symmetrical centered turntables.
- **Duration:** `2,400–3,800 ms`.
- **Direction:** Foreground shoulder/head silhouette anchored in outer `18%` `fore` plane (`opacity: 0.85`, soft `3 px` blur) framing clear focal subject/screen in opposite two-thirds (`x: 36%–86%`).
- **Easing:** Gentle `settle` or slow `1.00 → 1.05` `push-in` toward focal screen/speaker.
- **Lighting changes:** Slight foreground rim separation (`+10%`) so shoulder silhouette separates cleanly from midground subject.
- **Technical notes:** Uses `depthPlane: 'fore'` (`1.18×` parallax) for shoulder anchor and `focalAnchor` locked on the active speaker/device.
- **Reduced-motion alternative:** Locked static OTS frame (`zoom: 1.0`, zero parallax drift).
- **Acceptance criteria:** Foreground shoulder never crosses captions, faces, or device copy in either `16:9` or `9:16`.

### 40. `rec-cam-diagram-framing` (Editorial Locked Stage for Scientific & System Diagrams)
- **When to use:** `aero-wing-airfoil` `[PROPOSED]` (`story-15`), `health-kidney-nephron` `[PROPOSED]`, `health-brain-synapse` `[PROPOSED]` (`story-14`), `tech-qr-matrix` `[PROPOSED]` (`story-13`), `cutaway-cross-section` scenes.
- **When NOT to use:** High-drama narrative character chases.
- **Duration:** `3,000–5,000 ms` (clean `400 ms` entry settle + steady diagram stage + progressive annotation reveals).
- **Direction:** Locked zero-drift camera (`settle`) centered squarely on the diagram bounding box (`x: 50%`, `y: 44%` in `9:16`; `x: 42%` or `50%` in `16:9`).
- **Easing:** Crisp `ease-out` arrival (`400 ms`), then rock-solid zero-jitter hold while internal streamlines/strata animate deterministically.
- **Lighting changes:** Uniform high-legibility clinical/editorial illumination (`scientific-clinical` or `studio`, zero harsh vignette over outer labels).
- **Technical notes:** Pairs with `shotType: 'overhead'` or `'wide'`, `cameraAction: 'settle'`, and progressive `revealProgress` callouts.
- **Reduced-motion alternative:** Static diagram frame with sequential `300 ms` opacity fade-in of annotation labels (streamlines rendered as crisp static directional dashed arrows).
- **Acceptance criteria:** Every diagram label reads effortlessly at `720p` on a 6-inch screen; zero `TEXT_FOCAL_COLLISION`.

---

## Global Reduced-Motion & Lighting Specification Matrix (Applied Across All 40 Recipes)

Every recipe (`1–40`) obeys these deterministic compilation rules when `reducedMotion: true` is active or when lighting transitions occur:
1. **Camera Motion Cap (`reducedMotion: true`):** Replace all pans (`pan-left`/`pan-right`), tilts (`reframe-up`/`reframe-down`), whip-pans, and zoom dives (`zoom-cut`) with `300–400 ms` `crossfade` / `fade` transitions and locked `settle` framing (`scale delta <= 0.02`).
2. **3D & Turntable Cap (`reducedMotion: true`):** Set `turntableConfig.paused = true`, `cameraConfig.orbitEnabled = false`, and suppress `pulse`/`orbit`/`float` behaviors, presenting the clean signature 3/4 angle or static exploded still.
3. **Environmental & Particle Cap (`reducedMotion: true`):** Pause drifting particles (`rain`, `sparks`, `data-nodes`, `water-caustics`) to a calm static frame at `t = 50%` with opacity capped at `<= 0.20`; preserve photosensitive ceiling (`<= 2 Hz` luminance change even in standard motion mode).
4. **Lighting Continuity Rule:** Within a single environment, lighting changes only on motivated narrative beats (e.g., `story-19` day → dusk → night battery handoff, `story-17` normal → amber/crimson breach highlight, or `rec-cam-establish-slow-push` gentle `±8%` key emphasis)—never arbitrary flashing.

