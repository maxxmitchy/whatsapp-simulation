# THE MUSEUM THAT WOKE UP — 3D Animated Short Film Production Bible

> **Format:** 16:9 Cinematic Widescreen (`1280×720`, `24fps`)  
> **Total Runtime:** **EXACTLY 120.0 seconds** (`120,000ms` = `8` continuous shots × `15.0` seconds each)  
> **Genre & Tone:** Animated Family Sci-Fi Adventure & Comedy — Curious, suspenseful, energetic, heartwarming, and laugh-out-loud funny  
> **Engine Implementation:** Real-time Three.js PBR 3D character animation inside Motion Studio (`primitive: 'museum-woke-up'`), with locked reusable character assets (`Maya_LockedAsset`, `BoltRobot_LockedAsset`, `MechanicalDinosaur_LockedAsset`), one continuous spatial museum hall (`NaturalHistoryMuseum_LockedEnvironment`), controlled photographic exposure (zero blown-out highlights), orchestral adventure score, shot-synced foley, and separate post-production subtitle layers.

---

## 1. Visual Quality Upgrades Over *THE LAST SPARK*

1. **Controlled Photographic Exposure & Bloom:** Post-processing bloom is strictly restrained (`strength: 0.08`, `threshold: 0.97`, `radius: 0.28`) with balanced 3-point gallery lighting and ACES Filmic tone mapping. Bright museum spotlights, Bolt's glowing blue LED eyes, diagnostic displays, and the power cell preserve crisp surface detail and never wash out Maya's face or nearby props.
2. **Strict Grounded Kinematics & Contact Integrity:** All characters pivot from bottom-center (`Y = 0` on the travertine hall floor). Stride phases are directly coupled to traveled distance (`walkDistance`) so feet plant cleanly without sliding or floating. Every physical handoff—pressing the red button, throwing/catching the magnetic tool, climbing the dinosaur's leg, catching Bolt in the exhibit net, inserting the power cell, and tumbling into the bone pile—shows visible anticipation, contact, impact, and follow-through.
3. **Single Coherent Spatial Geography:** All 8 shots unfold inside one unified `32m × 44m` Beaux-Arts Natural History Museum hall. Every exhibit case, console, stanchion, cart, net rack, power locker, charging bay, and bone pit remains at its permanent world coordinate unless physically moved or tipped by a character.

---

## 2. Locked Reusable Character & Environment Assets

### 2.1 `Maya_LockedAsset` (~10-Year-Old Girl)
- **Height & Proportions:** `1.34m` tall grounded at `Y = 0`. Expressive stylized-cinematic head with large readable eyes, articulated eyelids/brows/mouth, short dark layered bob hair (`#1c1816`), warm skin tone (`#d9a583`, matte roughness `0.68`).
- **Wardrobe & Silhouette:** Bright crimson-red zip jacket (`#c92a2a`, roughness `0.78`) with dark charcoal collar/zipper placket and front pockets, dark navy-slate trousers (`#232c3d`, roughness `0.85`), white-soled red-and-slate sneakers, and a compact teal-and-tan school backpack (`#2a7f8a` / `#c89b6e`) strapped securely over her shoulders.
- **Articulation:** Full hierarchy (`root → hips → spine → chest → neck → head`, `shoulderL/R → elbowL/R → handL/R`, `hipL/R → kneeL/R → footL/R`) supporting natural walk, sprint, crouch/duck, finger-press reach, overhead throw, two-hand net hold, power-cell carry/insert, hand nudge, and comedic bone-pile tumble.

### 2.2 `BoltRobot_LockedAsset` (Museum Maintenance Robot)
- **Height & Proportions:** `0.70m` tall grounded at `Y = 0`. Compact industrial-yellow painted steel torso (`#e2a818`, roughness `0.42`, metalness `0.38`) accented with dark gunmetal armor trim (`#1e293b`, metalness `0.78`), rounded rectangular head on an independent articulated neck, dark obsidian face screen with two expressive controlled-emissive cyan-blue LED eyes (`#38bdf8`, emissive intensity capped at `1.25` to avoid bloom washout), small springy roof antenna with yellow-tipped sensor bead, articulated two-claw arms, and short weighted mechanical legs with dark rubberized treads.
- **Articulation:** Mechanical bipedal gait with realistic side-to-side weight shift, independent head pan/tilt, expressive eye states (`curious`, `happy`, `shocked`, `determined`, `worried`, `dizzy`, `scan`), tool-grip anchor in right claw, climb pose, airborne flail, and tumble pose.

### 2.3 `MechanicalDinosaur_LockedAsset` (Mechano-Rex Mk.IV)
- **Scale & Proportions:** Monumental `4.5m` tall, `9.2m` nose-to-tail articulated mechanical theropod! Built from multi-part brushed gunmetal (`#384454`, metalness `0.84`, roughness `0.34`), weathered titanium plates (`#7b8796`, metalness `0.78`, roughness `0.38`), exposed polished brass hydraulic pistons (`#c99738`, metalness `0.88`, roughness `0.26`), rotating bronze spine gears, articulated heavy bipedal legs (`thigh → shin → ankle → 3 mechanical toes`), 5-segment articulated counterbalancing tail, hinged jaw with sculpted metallic teeth, and expressive optical eyes + exposed chest diagnostic core whose color tells its internal state:
  - Dormant exhibit standby: cool dim slate-blue (`#3b5578`)
  - Malfunctioning surge (Shots 02–06): glitching warning amber-red (`#ef4444` / `#f59e0b`) with intermittent sparks
  - Powered & calmed (Shots 07–08): warm gentle cyan-emerald (`#34d399` / `#38bdf8`)

### 2.4 `NaturalHistoryMuseum_LockedEnvironment` (Unified Spatial Layout)
All world coordinates are permanently locked across all 8 shots (`Y = 0` polished travertine & dark slate checkerboard hall floor):

| Landmark / Prop | Locked World Position `(X, Y, Z)` | Narrative Function |
| :--- | :--- | :--- |
| **Grand Exhibition Hall** | `X ∈ [-14, +14]`, `Z ∈ [-21, +14]` | Vaulted Beaux-Arts hall with limestone columns, arch windows, fossil banners, overhead gallery tracks |
| **Control Console & Red Button** | `(2.6, 0, 4.2)` | Bolt's repair hatch (`-X` side) + physically depressible Red Button (`Y = 1.04`) pressed in Shot 02 |
| **Central Dinosaur Plinth** | `(0.0, 0, -4.5)` (`H = 0.42m`) | Octagonal marble platform + velvet stanchions where the Dinosaur starts mounted and breaks free |
| **West & East Glass Exhibit Cases** | `X = ±7.2`, `Z = +5, -1, -7, -13` | Fossils, ammonites, amber specimens, museum plaques, interactive touchscreens |
| **Rolling Maintenance Cart + Magnetic Wrench** | `(4.4, 0, -6.0)` | Maya grabs and throws the glowing Magnetic Wrench here in Shot 05 |
| **Exhibit Safety Net Stanchion** | `(-4.2, 0, -8.6)` | Maya retrieves the Museum Exhibit Net here to catch Bolt in Shot 06 |
| **Tipping Display Cases (Shot 06)** | `(4.2, 0, -8.2)` & `(-3.4, 0, -10.8)` | Narrowly avoided falling glass cases knocked by the Dinosaur's tail sweep |
| **Charging Station Bay** | `(0.0, 0, -16.5)` | Brushed-steel docking gantry, floor guide rails, status screen, and right-pillar Power Cell slot `(2.25, 0.96, -15.2)` |
| **Maintenance Power Locker (Missing Power Cell)** | `(4.8, 0, -13.6)` | Holds the missing glowing cylindrical Power Cell retrieved by Maya in Shot 07 |
| **Dinosaur Bone Pile Display** | `(-3.6, 0, -14.2)` | Sculpted mound of ivory dinosaur femurs, ribs, vertebrae & skulls where Maya & Bolt land in Shot 08 |

---

## 3. Shot-by-Shot Production Breakdown (8 × 15s = 120.0s)

### Shot 01 — THE DISCOVERY (`00:00 – 00:15` | `15s`)
- **Geography & Blocking:** Maya enters from the south hall (`X = -1.8, Z = 8.4`) looking up in wonder at the grand museum arches and the dormant Mechanical Dinosaur standing motionless on its central marble plinth (`Z = -4.5`). Hearing metallic tapping, she walks naturally across the checkered floor toward the Control Console (`X = 2.6, Z = 4.2`), where Bolt (`X = 1.65, Z = 4.35`) is crouched beside an open maintenance hatch turning a small wrench. Maya leans in curiously; Bolt turns its head independently, notices Maya with surprised wide cyan eyes, drops into a friendly cheerful wave, and gestures proudly at the console.
- **Physical Interactions:** Grounded walking footsteps with arm swing; Bolt turning wrench inside hatch; independent head turn & friendly claw wave; Maya kneeling slightly and pointing curiously toward the console deck.
- **Camera:** Sweeping wide establishing crane glide from upper south gallery descending into a warm eye-level medium two-shot framing Maya and Bolt cleanly beside the Control Console with the giant dormant Dinosaur readable in background depth.
- **Transition:** Direct continuity cut into close/medium interaction at the exact same Control Console (`X = 2.6, Z = 4.2`).

### Shot 02 — THE BUTTON (`00:15 – 00:30` | `15s`)
- **Geography & Blocking:** Tight at the Control Console (`X = 2.6, Z = 4.2`). Maya spots the prominent domed Red Button under its open guard. She leans forward curiously and asks: **"What does this button do?"** (`2.0s–4.4s`). Bolt waves frantically trying to stop her (`4.2s–5.2s`), too late—Maya's right index finger physically reaches out, contacts the red cap, and **visibly depresses the button into its housing** (`5.6s–6.5s`). Instantly, museum hall spotlights surge brighter with crisp amber-gold gallery accents, interactive screens flicker alive, and in the background (`Z = -4.5`) the Mechanical Dinosaur's **head lifts and turns FIRST** (`8.2s–10.8s`) with glowing amber-red optical sensors before its massive shoulders and torso groan into motion (`10.8s–13.0s`). Maya and Bolt spin around together in wide-eyed shock (`11.2s–14.8s`).
- **Camera:** Starts on an intimate over-the-shoulder close-up of Maya's hand depressing the physical Red Button, then racks and arcs smoothly around Maya and Bolt to reveal the giant Dinosaur awakening over their shoulders in the central hall.
- **Dialogue:** Maya (`17.0s–19.4s`): *"What does this button do?"*
- **Transition:** High-energy action cut as the Dinosaur steps off its plinth.

### Shot 03 — THE CHASE (`00:30 – 00:45` | `15s`)
- **Geography & Blocking:** Central Marble Plinth (`Z = -4.5`) south-to-north chase corridor! The Dinosaur plants one massive mechanical foot off the plinth (`0.5s–3.0s`), crushing a brass stanchion barrier, lowers its jaw in a dramatic mechanical roar (`3.2s–5.2s`), and begins lumbering down the center aisle with heavy earth-shaking strides (`5.2s–15.0s`). Maya and Bolt sprint together in the exact same direction along the west-central gallery lane (`Z = +3.6 → Z = -6.8`), glancing back in terror, vaulting a knocked velvet rope, and kicking up crisp running strides while Bolt pumps its short mechanical legs rapidly right beside Maya.
- **Camera:** Dramatic low-angle power shot emphasizing the Dinosaur's towering scale as it steps down, seamlessly transitioning into an energetic parallel tracking camera rushing alongside sprinting Maya and Bolt with the giant Dinosaur striding behind them.
- **Transition:** Cut on motion as Maya and Bolt dart behind a west glass display case for cover.

### Shot 04 — THE REAL PROBLEM (`00:45 – 01:00` | `15s`)
- **Geography & Blocking:** Mid-hall (`Z = -7.5` to `-12.5`). Maya and Bolt crouch behind a sturdy glass ammonite case (`X = -5.6, Z = -7.2`), catching their breath (`0.0s–3.2s`). Peeking out, Bolt notices sparks sputtering from the Dinosaur's exposed chest diagnostic panel as the giant machine halts mid-aisle (`X = 0.2, Z = -9.6`), staggers with a limping left knee, and visibly **turns its head and reaches toward the distant Charging Station Bay** (`Z = -16.5`) whose empty power-cell bay flashes amber (`5.0s–10.5s`). Bolt projects a restrained translucent blue optical scan cone onto the Dinosaur's chest core (`6.5s–10.2s`), displaying a clear `"LOW POWER — DOCK ERROR"` fault, then taps Maya's arm and points decisively toward the Charging Station Bay (`10.8s–14.8s`). Maya's fear melts into determined empathy.
- **Camera:** Medium cover shot peeking past Maya & Bolt, sweeping out into a clear wide diagnostic view showing BOTH the limping sparking Dinosaur and the Charging Station Bay in one readable frame, finishing on an expressive medium two-shot of Bolt showing Maya the problem.
- **Transition:** Purposeful action cut as Maya spots the maintenance cart and hatches a plan.

### Shot 05 — THE PLAN (`01:00 – 01:15` | `15s`)
- **Geography & Blocking:** East-central corridor near the Rolling Maintenance Cart (`X = 4.4, Z = -6.0`) and Dinosaur (`X = 0.4, Z = -10.4`). Maya sprints to the cart (`0.0s–3.2s`), physically grasps the bright steel-and-cyan **Magnetic Wrench** (`3.2s–4.4s`), plants her sneakers, winds her arm back in clear anticipation, and **throws the Magnetic Wrench in a smooth parabolic arc** across the aisle (`4.8s–6.5s`). Positioned near the Dinosaur's right flank (`X = 1.8, Z = -9.8`), Bolt hops up and **catches the Magnetic Wrench cleanly in both claws** (`6.5s–7.4s`), flashes happy determined eyes, leaps onto the Dinosaur's lowered ankle strut, and **climbs hand-over-hand up its articulated hydraulic leg onto its lower flank/shoulder** (`7.6s–14.8s`) to reach the jammed stabilizer latch!
- **Camera:** Dynamic action coverage: starts medium on Maya grabbing and throwing the wrench, tracks smoothly along the flying wrench straight into Bolt's outstretched claws, then tilts upward cleanly following Bolt climbing the massive metallic dinosaur leg.
- **Transition:** Tight suspense cut onto the Dinosaur's whipping tail and Bolt clinging to its flank.

### Shot 06 — THE ESCAPE (`01:15 – 01:30` | `15s`)
- **Geography & Blocking:** Mid-north hall around the Dinosaur (`X = 0.2, Z = -11.2`), Exhibit Net Stanchion (`X = -4.2, Z = -8.6`), and adjacent Display Cases. Startled by a sudden servo glitch, the Dinosaur **whips its massive 5-segment articulated tail** wide (`1.2s–3.6s`). The shockwave jolt knocks Bolt loose—Bolt loses grip with flailing claws and launches in a high dramatic arc across the hall (`3.4s–6.8s`)! Seeing Bolt flying, Maya sprints directly to the Exhibit Safety Net rack (`1.8s–4.2s`), pulls the braided museum net taut between both hands, plants her feet, and **catches falling Bolt right in the center of the net** (`6.8s–8.6s`)—the net visibly sags and rebounds! Immediately (`8.8s–12.5s`), the Dinosaur's tail clips a tall glass display case (`X = -3.4, Z = -10.8`), which tips and crashes heavily to the marble floor right beside them as Maya and Bolt dive and roll safely clear (`9.2s–14.8s`)!
- **Camera:** Kinetic wide-to-medium choreography keeping the tail sweep, airborne Bolt, Maya stretching the exhibit net, and the crashing glass display case 100% unobstructed and geographically clear.
- **Transition:** Action-to-determination beat cut as Maya & Bolt scramble upright right in front of the Charging Station Bay.

### Shot 07 — THE SOLUTION (`01:30 – 01:45` | `15s`)
- **Geography & Blocking:** North hall directly in front of the **Charging Station Bay** (`X = 0.0, Z = -16.5`) and **Maintenance Power Locker** (`X = 4.8, Z = -13.6`). Bolt waves its glowing blue beacon eyes and hops backward along the center floor guide rails (`0.0s–5.2s`), patiently guiding the limping Dinosaur step-by-step straight into the Charging Station Bay (`Z = -12.6 → Z = -15.6`). Simultaneously, Maya sprints east to the glass Maintenance Locker (`1.0s–4.2s`), opens the latch, grabs the glowing cylindrical **Power Cell** with both hands (`4.2s–5.5s`), runs directly to the right Charging Station pillar (`X = 2.25, Z = -15.2`), and **physically pushes the Power Cell flush into the waiting receptacle** (`7.8s–9.6s`)! Clunk—energy rings pulse smoothly up the steel gantry conduits (`9.6s–12.0s`), the Charging Bay status screen turns emerald `"POWER RESTORED"`, and the Dinosaur's sparking red eyes calm into warm gentle cyan-emerald as its massive hydraulic posture relaxes with a contented mechanical sigh (`10.2s–14.8s`).
- **Camera:** Wide-medium heroic tracking shot showing Bolt guiding the Dinosaur into the bay while Maya retrieves the Power Cell, moving smoothly into a clean medium close-up of Maya pushing the Power Cell home and the Dinosaur calming overhead.
- **Transition:** Warm emotional continuity cut right at the Charging Station Bay beside the Dinosaur Bone Pile Display (`X = -3.6, Z = -14.2`).

### Shot 08 — THE TWIST (`01:45 – 02:00` | `15s`)
- **Geography & Blocking:** Charging Station Bay (`Z = -15.6`) & adjacent **Dinosaur Bone Pile Display** (`X = -3.6, Z = -14.2`). Now gentle and fully charged, the Mechanical Dinosaur lowers its huge expressive head gracefully down to Maya (`0.0s–2.8s`) and **softly nudges Maya's outstretched hand** (`2.8s–4.4s`) while Bolt beams proudly beside her. Maya laughs softly, pats its metallic snout, and says: **"I think it likes us."** (`4.2s–6.1s`). Suddenly (`6.4s–8.1s`)—comic anticipation! A floating dust mote tickles the Dinosaur's nostrils; its eyelids squint, its mechanical snout twitches, and its massive head rears far back inhaling deeply... **ACHOO!!** (`8.2s`). A hilarious gust of air and puff of museum dust blasts outward from its nostrils, sending Maya and Bolt tumbling head-over-heels directly into the adjacent **Dinosaur Bone Pile** (`8.3s–10.6s`)—ivory ribs and femurs scatter comically across the marble floor! Maya and Bolt pop their heads up out of the bone mound blinking dazedly with a little fossil bone balanced on Bolt's antenna while the embarrassed Dinosaur tilts its head innocently (`10.8s–15.0s`).
- **Dialogue:** Maya (`109.2s–111.1s`): *"I think it likes us."*
- **Camera:** Warm intimate medium two-shot of the gentle nudge, pulling rapidly back on the sneeze launch to capture the full comedic arc into the bone pile, then rising smoothly into a joyful panoramic final frame as the crisp theatrical title **`THE MUSEUM THAT WOKE UP`** fades in cleanly at `11.4s` (`116.4s` global) and holds to `120.0s`.

---

## 4. Audio Soundscape & Post-Production Subtitles

- **Score (`score-museum-adventure.mp3`, `120.0s`):** Whimsical marimba/pizzicato woodwind wonder (Shots 01–02) → thrilling driving orchestral brass & percussion chase (Shots 03–06) → heroic soaring brass/strings restoration (Shot 07) → tender heartwarming strings abruptly interrupted by a comedic orchestral stinger and playful upbeat brass/woodwind finale (Shot 08).
- **Foley (`sfx-museum-foley.mp3`, `120.0s`):** Natural hall ambience, sneaker footsteps & sprints, Bolt's servos & expressive beeps, tactile red-button click + gallery power-up surge, heavy mechanical dinosaur footsteps & metallic roar, electric glitch sparks, wrench metallic toss/catch, safety net stretch/rebound & crashing glass case, power-cell lock-in & harmonic charging hum, gentle affectionate hydraulic purr, and a thunderous comedic **mechanical dinosaur sneeze** followed by cascading rattling dinosaur bones.
- **Dialogue (separate post-production Motion Studio subtitle layers — never baked into 3D):**
  - `vo-maya-01-button.mp3` (Shot 02): *"What does this button do?"*
  - `vo-maya-02-likes-us.mp3` (Shot 08): *"I think it likes us."*
