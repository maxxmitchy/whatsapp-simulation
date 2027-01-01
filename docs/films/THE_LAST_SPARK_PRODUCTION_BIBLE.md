# THE LAST SPARK — 3D Animated Short Film Production Bible

> **Format:** 16:9 Cinematic Widescreen (`1280×720`, `24fps`)  
> **Total Runtime:** **EXACTLY 120.0 seconds** (`120,000ms` = `8` continuous shots × `15.0` seconds each)  
> **Genre & Tone:** Emotional Sci-Fi Adventure — Mysterious, engaging, heartwarming, and deeply satisfying  
> **Engine Implementation:** Continuous real-time Three.js PBR 3D animation inside Motion Studio (`primitive: 'last-spark-cinema'`), with reusable locked character rigs (`PipRobot_LockedAsset`, `MrElias_LockedAsset`), continuous locked cinema environment (`AbandonedCinema_LockedEnvironment`), volumetric lighting, orchestral score, shot-synced cinema foley, and natural spoken dialogue.

---

## 1. Definitive Locked Reusable Assets & Visual Continuity

Every shot instantiates the exact same locked procedural PBR character rigs, materials, proportions, and architectural stage so that Pip, Mr. Elias, the 35mm cinema projector, the `"For the day you forget"` film reel, and the abandoned Elias Grand Cinema remain visually identical across all 120 seconds.

### 1.1 `PipRobot_LockedAsset` (Hero Robot)
- **Height & Proportions:** `0.66m` tall compact maintenance robot. Rounded beveled rectangular torso on two short articulated hydraulic legs with heavy charcoal rubber feet, independent neck & CRT-style visor head, bent copper roof antenna with glowing cyan tip, and dual articulated arms with brushed-steel two-finger pincer claws.
- **Materials & Palette:** Weathered ochre-mustard painted steel chassis (`#be8124`, roughness `0.54`, metalness `0.44`) with chipped paint wear and rivet detail; gunmetal joints (`#252f3f`, metalness `0.84`); copper pivot rings (`#b8682c`, metalness `0.88`); deep obsidian visor glass hosting expressive animated cyan LED eyes (`#38e8ff`) capable of blinks, happy curves, quizzical tilts, shocked widenings, worried droops, and sleepy closes; flickering circular blue chest light core; rear vertical battery-bar meter (draining from 3 cyan bars to 1 pulsing amber bar in Shot 07).
- **Hidden Chest Inscription:** Recessed antique bronze lower chest plaque covered in removable grime (`opacity: 0.92` in Shots 01–06; wiped smoothly to `0.0` by Mr. Elias in Shot 07; stays clean in Shot 08) reading:  
  > **"Property of Elias Cinema. Built by Anna."**

### 1.2 `MrElias_LockedAsset` (Elderly Former Projectionist)
- **Height & Proportions:** `1.76m` tall elderly man with a gentle forward shoulder stoop, weathered warm skin (`#d4a787`), combed silver-white hair and trimmed mustache (`#dce2ec`), thin round gold wire-rimmed spectacles (`#d4af63`), charcoal-navy herringbone wool overcoat (`#1e2636`, roughness `0.86`) with brass buttons, burgundy knit scarf tucked at the collar (`#6a2232`), dark wool trousers, and scuffed brown leather Oxford shoes.
- **Articulation & Expression Rig:** Natural bipedal walk cycle, grounded one-knee kneel pose (`applyEliasKneelPose`), shoulder/elbow/wrist articulation for handling the film reel, repairing the drive gear, wiping Pip's chest plaque, and cradling Pip in embrace. Articulated eyebrows, eyelids, pupils, mouth curvature, and glistening specular teardrops in Shots 06–08.

### 1.3 `AbandonedCinema_LockedEnvironment` & Hero Props
- **Cinema Layout (`18m × 24m`):** Flat crimson-carpeted center aisle (`Y = 0`) with worn gold trim, flanked by five rows of dusty faded-crimson velvet auditorium seats on left and right. Gilded Art-Deco proscenium arch and `9.6m` cinema screen at `Z = -12.35`. High broken left clerestory windows revealing a futuristic twilight city skyline with distant neon-cyan and warm amber mega-towers. Leaning demolition notice sign at rear right (`X = 2.85, Z = 4.15`). Wooden maintenance crate beside the projector (`X = 0.76, Z = 2.28`).
- **Hero 35mm Cinema Projector (`Z = 2.35`):** Cast-iron pedestal, lamphouse, brass lens barrel, upper/lower spinning 35mm reel spindles, red-knobbed brass start lever, exposed brass drive gear (misaligned and sparking in Shot 02, aligned and meshing in Shot 05, spinning continuously in Shots 06–08), dangling copper conduit (held steady by Pip in Shot 05), and soft-feathered volumetric golden projection beam illuminating floating dust motes.
- **Hero Film Reel (`For the day you forget`):** Metallic 35mm perforated reel with aged cream masking-tape label hand-lettered `"For the day you forget"`. Tracked continuously from aisle floor (Shot 01) → projector base (Shots 02–03) → Pip's claws to Elias's hands (Shot 04) → permanently mounted and spinning on the projector's upper spindle (Shots 05–08).
- **Projected 35mm Footage (Shots 06–08):** Continuously animated vintage warm-grain 35mm film playing on the grand cinema screen showing young **Anna** laughing, twirling, and waving inside the bright cinema decades earlier while hugging a tiny homemade ochre robot toy.

---

## 2. Shot-by-Shot Production Breakdown (8 × 15s = 120.0s)

### Shot 01 · The Forgotten Palace (`00:00 – 00:15` | `15s`)
1. **Shot Number & Duration:** Shot 01 of 08 — `15.0` seconds (`0ms – 15,000ms`).
2. **Location & Environment:** Main auditorium of the abandoned Elias Grand Cinema. Dusty crimson velvet seat rows flank the gold-trimmed center aisle; broken clerestory arches reveal a futuristic neon skyline through cool twilight haze; the silent 35mm projector stands at center aisle (`Z = 2.35`).
3. **Characters Present:** Pip (hero foreground), Mr. Elias (enters through rear doorway at `10.0s`).
4. **Exact Character Actions & Movements:** Pip walks out from the shadowed left seat row onto the crimson aisle on short mechanical legs, scanning the empty hall with independent head turns. Spotting the glinting metal 35mm film reel labelled `"For the day you forget"`, Pip halts, crouches forward, and reaches out with both claws to tap and gently tilt the reel (`6.5s–10.0s`). Hearing footsteps at `12.0s`, Pip snaps its head toward the rear entrance as Mr. Elias walks slowly into the doorway.
5. **Facial Expressions & Emotional Beats:** Pip shifts from cautious curiosity (tilted visor, quizzical cyan eyes) to eager wonder (brightening LED eyes, perking antenna), then startled alertness as Elias enters. Mr. Elias enters weary and guarded, gazing up at the decaying auditorium.
6. **Camera Movement & Framing:** High-wide establishing crane descending smoothly over the dusty seat rows and diagonal skylight shafts into a low-angle front-3/4 tracking close-up beside Pip and the glinting reel, framing Elias's entrance in deep background.
7. **Lighting & Atmosphere:** Cool cyan-slate twilight shafts streaming from left clerestory windows, gently drifting dust motes, faint warm amber glow from distant city spires, and Pip's flickering blue chest light reflecting on the worn carpet.
8. **Dialogue, SFX & Music:** No dialogue. Hollow abandoned cinema ambience, distant futuristic city hum, Pip's delicate mechanical footsteps and servo whirs, tin film reel clink, curious rising beep, and Elias's slow heavy footsteps at `10.4s`. Sparse melancholic solo piano motif in D minor over a low cello drone.
9. **Transition into Next Shot:** Action cut on Pip turning purposefully with the film reel toward the 35mm cinema projector, preserving exact aisle orientation and skylight direction.
10. **Visual Continuity Requirements:** Pip's ochre chassis & flickering blue core locked; `"For the day you forget"` masking-tape label intact; Elias enters along rear aisle at `Z = 5.15` in charcoal herringbone coat & burgundy scarf.

---

### Shot 02 · Sparks in the Dark (`00:15 – 00:30` | `15s`)
1. **Shot Number & Duration:** Shot 02 of 08 — `15.0` seconds (`15,000ms – 30,000ms`).
2. **Location & Environment:** Center aisle directly beside the cast-iron & brass 35mm cinema projector pedestal (`Z = 2.35`) with its misaligned drive gear and loose copper conduit.
3. **Characters Present:** Pip (foreground hero action), Mr. Elias (walking slowly down the midground aisle).
4. **Exact Character Actions & Movements:** Pip strains with believable mechanical weight carrying the heavy tin reel up to the projector base, props it against the pedestal (`20.6s`), and stretches upward to yank the red-knobbed brass start lever (`22.3s`). At `24.0s` (`9.0s` local), electrical sparks erupt violently from the broken drive gear; Pip recoils, tumbles backward onto its rear with mechanical legs kicking (`25.1s`), shakes its head dizzily, and scrambles upright looking toward Mr. Elias (`26.8s–30.0s`). Meanwhile Elias strolls wistfully down the aisle looking up at the empty auditorium.
5. **Facial Expressions & Emotional Beats:** Pip transitions from straining determination to wide-eyed shock during the spark burst, then stubborn resolve as it rights itself. Elias remains absorbed in quiet nostalgia, barely noticing the broken machine.
6. **Camera Movement & Framing:** Low-angle tracking shot gliding alongside Pip as it hauls the reel, rising smoothly into a medium-wide composition framing the sparking projector in foreground and Mr. Elias walking past in midground.
7. **Lighting & Atmosphere:** Cool twilight ambience violently punctuated at `24.0s–25.4s` by electric cyan-amber spark strobes casting dynamic shadows across the aisle and seats.
8. **Dialogue, SFX & Music:** No dialogue. Straining hydraulic servos, metallic reel clunk, rusty lever creak, sharp electrical short-circuit crackle and spark burst, shocked Pip yelp, hollow tumble thud, and resilient double-chirp. Tentative pizzicato strings join the cello and piano.
9. **Transition into Next Shot:** Direct action cut as Pip rushes away from the projector straight toward Mr. Elias standing two meters ahead.
10. **Visual Continuity Requirements:** Tin reel remains propped against projector base `(0.34, 0.19, 2.02)`; brass lever remains partially pulled; Elias reaches `(-0.62, 0, 1.52)` facing the darkened screen.

---

### Shot 03 · Not Today, Little Machine (`00:30 – 00:45` | `15s`)
1. **Shot Number & Duration:** Shot 03 of 08 — `15.0` seconds (`30,000ms – 45,000ms`).
2. **Location & Environment:** Mid-aisle just forward of the vintage projector, framed between dusty crimson velvet rows and the leaning demolition notice further back.
3. **Characters Present:** Mr. Elias, Pip.
4. **Exact Character Actions & Movements:** Pip hurries up to Mr. Elias, hopping lightly and waving both mechanical arms eagerly toward the projector (`30.0s–33.6s`). Mr. Elias pauses, looks down skeptically, shakes his head with a dismissive wave as he speaks (`33.8s–39.9s`), then turns and walks away down the aisle. Pip's posture sags in dejection—then Pip turns back to the projector base, scoops up the film reel in both claws (`42.3s`), and determinedly hobbles after Elias.
5. **Facial Expressions & Emotional Beats:** Pip shifts from bright hopeful eagerness to wounded sadness (drooping blue LED eyes, dim chest core) and finally fierce determination (angled brow visor). Elias displays tired resignation behind his gold spectacles.
6. **Camera Movement & Framing:** Over-the-shoulder shot past Mr. Elias's wool overcoat looking down at pleading Pip, smoothly orbiting around into a low foreground two-shot showing Pip's emotional reaction as Elias retreats down the aisle.
7. **Lighting & Atmosphere:** Desaturated cool cyan skylight backlighting Elias's silver hair and coat collar while Pip's blue chest core dims visibly during rejection before brightening slightly with resolve.
8. **Dialogue, SFX & Music:**  
   - **Mr. Elias (`33.8s – 39.8s`, `vo-elias-01-dismiss.mp3`):** *"Not today, little machine. It's all coming down tomorrow."*  
   - **SFX & Music:** Cheerful pleading Pip chirps, quiet room hush under dialogue, sad descending electronic whimper at `39.25s`, Elias's retreating footsteps, tin reel pickup at `42.3s`. Poignant minor cello suspension with music ducking cleanly under dialogue.
9. **Transition into Next Shot:** Cut on motion as Pip hobbles urgently forward carrying the film reel in pursuit of Elias's heels.
10. **Visual Continuity Requirements:** Elias advances from `Z = 1.52` toward `Z = -0.35`; Pip retrieves the exact `"For the day you forget"` reel from the projector base and follows straight down the center aisle.

---

### Shot 04 · For the Day You Forget (`00:45 – 01:00` | `15s`)
1. **Shot Number & Duration:** Shot 04 of 08 — `15.0` seconds (`45,000ms – 60,000ms`).
2. **Location & Environment:** Center crimson aisle halfway toward the darkened screen, beneath a crisp diagonal beam of cool twilight dust.
3. **Characters Present:** Pip, Mr. Elias.
4. **Exact Character Actions & Movements:** Pip scurries urgently behind Elias carrying the heavy tin reel, trips over a lifted carpet seam at `48.6s` (`3.6s` local), stumbles forward with realistic weight, and catches itself against Elias's leather shoe—thrusting the reel upward in both trembling claws. Feeling the tap, Elias halts, turns around, and slowly kneels onto one knee (`51.0s`). He gently takes the reel, brushes dust off the masking-tape label (`54.3s`), and freezes as he reads `"For the day you forget"`.
5. **Facial Expressions & Emotional Beats:** Pip moves from startled recovery into hopeful upward pleading. Elias transforms visibly—guarded weariness melting into stunned curiosity and dawning recognition as his brows lift behind his spectacles.
6. **Camera Movement & Framing:** Low kinetic tracking shot behind Pip chasing Elias, sweeping seamlessly into an intimate eye-level close-up of Elias kneeling opposite Pip with the `"For the day you forget"` film reel framed legibly between them.
7. **Lighting & Atmosphere:** Crisp twilight skylight catches the aged cream tape label and silver metal rim of the reel, rim-lighting Elias's hands and Pip's glowing cyan eyes.
8. **Dialogue, SFX & Music:**  
   - **Mr. Elias (`56.4s – 58.5s`, `vo-elias-02-reel.mp3`):** *"For the day you forget..."*  
   - **SFX & Music:** Hurried mechanical steps, stumble clatter against leather boot, coat wool rustle while kneeling, soft brush on masking tape. Piano and strings open warmly from B♭ into an evocative Fmaj7 chord.
9. **Transition into Next Shot:** Emotional beat transition directly back to the 35mm projector workstation as Elias and Pip unite to repair it.
10. **Visual Continuity Requirements:** Exact handwritten `"For the day you forget"` masking tape clearly legible in Elias's hands; grounded knee and boot placement on the aisle floor.

---

### Shot 05 · Mending the Light (`01:00 – 01:15` | `15s`)
1. **Shot Number & Duration:** Shot 05 of 08 — `15.0` seconds (`60,000ms – 75,000ms`).
2. **Location & Environment:** Close around the vintage 35mm cinema projector pedestal (`Z = 2.35`) and adjacent wooden maintenance crate (`X = 0.76, Z = 2.28`).
3. **Characters Present:** Mr. Elias, Pip.
4. **Exact Character Actions & Movements:** Elias lifts and locks the `"For the day you forget"` reel cleanly onto the projector's upper supply spindle (`61.5s`). Perched on the wooden crate beside the housing, Pip grips the loose copper conduit steady in both claws and illuminates the exposed mechanism with its blue chest beam. Elias realigns the brass drive gear until it seats flush (`68.5s`), tightens tension, and shares an encouraging nod with Pip. Pip eagerly pulls down the red-knobbed brass start lever (`71.2s`)—one crisp ignition spark pops (`72.05s`), the brass gears mesh, both reels begin spinning, and the lens blooms warm golden light (`72.3s–75.0s`).
5. **Facial Expressions & Emotional Beats:** Elias moves from quiet craftsman concentration to a warm shared smile and nod toward Pip. Pip beams with focused pride turning into pure joyful excitement as the lamp ignites.
6. **Camera Movement & Framing:** Intimate medium close-up starting over Pip's glowing shoulder toward Elias's hands, arcing smoothly around the front-right of the 35mm projector to frame the meshing brass gears, lever pull, and golden lens flare.
7. **Lighting & Atmosphere:** Transitions from cool twilight and Pip's cyan work-light into a radiant amber-gold tungsten bloom pouring from the projector lamphouse and brass lens.
8. **Dialogue, SFX & Music:** No dialogue. Metallic spindle lock click, Pip servo brace, brass ratchet clicks, solid gear snap, decisive lever pull, ignition spark pop, warm tungsten relay click, and rising 35mm motor whir settling into steady 24fps sprocket flutter. Warm piano arpeggios, swelling strings, and French horn build toward the golden reveal.
9. **Transition into Next Shot:** Seamless energetic cut from the igniting brass lens straight down the erupting golden volumetric projection beam.
10. **Visual Continuity Requirements:** `"For the day you forget"` reel stays permanently mounted on the upper spindle; copper conduit and brass drive gear remain repaired and spinning steadily through Shots 06–08.

---

### Shot 06 · Anna's Laughter (`01:15 – 01:30` | `15s`)
1. **Shot Number & Duration:** Shot 06 of 08 — `15.0` seconds (`75,000ms – 90,000ms`).
2. **Location & Environment:** Full length of the abandoned cinema auditorium transformed by the warm volumetric golden 35mm projection beam stretching from the projector lens to the illuminated `9.6m` screen.
3. **Characters Present:** Mr. Elias, Pip, Young Anna (animated vintage 35mm footage on cinema screen).
4. **Exact Character Actions & Movements:** Both projector reels spin steadily as the luminous golden beam cuts through floating dust motes. On the grand screen, animated vintage 35mm footage shows young Anna twirling, waving joyfully, and laughing inside the sunny cinema while hugging a tiny homemade ochre robot toy. Mr. Elias walks slowly down the golden center aisle, stops transfixed, and gently lifts his right hand toward his heart. Pip trots happily beside him, glancing back and forth between laughing Anna on screen and Elias's tear-lit face.
5. **Facial Expressions & Emotional Beats:** Elias is overcome with tender awe and bittersweet joy—eyes wide and glistening with tears behind his gold spectacles. Pip bounces happily with curved cyan LED eyes, though its chest core begins to soften subtly toward the shot's end.
6. **Camera Movement & Framing:** Sweeping cinematic dolly push starting along the glowing golden beam, gliding forward down the aisle to showcase Anna laughing brightly on the giant screen, then arcing into a warm intimate close-up on Mr. Elias's tearful face.
7. **Lighting & Atmosphere:** Rich nostalgic golden-amber 35mm flicker illuminating the faded crimson velvet rows, sparkling suspended dust motes, and warm golden bounce light dancing across Elias's silver hair and tears.
8. **Dialogue, SFX & Music:**  
   - **Mr. Elias (`85.2s – 85.8s`, `vo-elias-03-anna.mp3`):** *"Anna..."*  
   - **SFX & Music:** Comforting continuous 24fps 35mm projector sprocket flutter and reel hum, Elias's slow aisle footsteps, Pip's joyful double-beep. Full soaring orchestral crescendo in F major (full strings, French horn, lyrical piano).
9. **Transition into Next Shot:** Gentle visual pull downward from Elias's tear-lit gaze toward the sputtering blue flicker beside his boots.
10. **Visual Continuity Requirements:** Projector runs continuously with golden volumetric beam active; Anna's 35mm footage plays continuously; Elias & Pip positioned in center aisle at `Z = -1.65 / -1.45`.

---

### Shot 07 · Built by Anna (`01:30 – 01:45` | `15s`)
1. **Shot Number & Duration:** Shot 07 of 08 — `15.0` seconds (`90,000ms – 105,000ms`).
2. **Location & Environment:** Center crimson aisle bathed in warm flickering golden projector bounce light, with illuminated velvet rows softly recessed behind.
3. **Characters Present:** Pip, Mr. Elias.
4. **Exact Character Actions & Movements:** Pip's blue chest core flickers erratically and dims as its battery drains; its rear charge meter drops to a single pulsing amber bar and its mechanical legs wobble and buckle gently onto the carpet (`93.4s`). Seeing Pip weaken, Elias turns with immediate tenderness, hurries to kneel (`94.3s–96.3s`), and scoops Pip gently into both hands. Turning Pip toward the golden projector light, Elias notices metal beneath grime on Pip's lower chest. His right hand sweeps smoothly across the plaque (`99.4s–100.6s`), wiping away the dust to reveal crisp engraved brass lettering: **"Property of Elias Cinema. Built by Anna."**
5. **Facial Expressions & Emotional Beats:** Pip's cyan eyes droop sleepily with serene affection fixed on Elias. Elias transitions from worried urgency to breathless, tear-filled revelation as the inscription emerges.
6. **Camera Movement & Framing:** Opens low beside wobbling Pip, lifts seamlessly as Elias kneels and raises Pip into his hands, then pushes smoothly into a razor-sharp macro close-up of Pip's antique bronze chest plate as Elias wipes away the grime.
7. **Lighting & Atmosphere:** Warm golden 35mm bounce light grazes off-axis across the brushed brass plaque (zero specular washout) so every engraved letter reads crisply while Pip's dying blue chest light pulses softly against Elias's fingers.
8. **Dialogue, SFX & Music:**  
   - **Mr. Elias (`101.5s – 102.8s`, `vo-elias-04-inscription.mp3`):** *"Built by Anna..."*  
   - **SFX & Music:** Faint power-down sigh from Pip, soft carpet collapse, Elias's hurried tender footsteps and wool rustle, gentle sweep across dusty brass, quiet 35mm reel hum. Music strips back to intimate, fragile solo cello and felt piano.
9. **Transition into Next Shot:** Seamless continuity cut as Elias draws Pip tenderly against his chest in embrace.
10. **Visual Continuity Requirements:** Pip's grime layer is permanently wiped clean (`opacity: 0`) revealing `"Property of Elias Cinema. Built by Anna."`; golden 35mm projection beam and Anna's screen remain continuously illuminated.

---

### Shot 08 · The Last Spark (`01:45 – 02:00` | `15s`)
1. **Shot Number & Duration:** Shot 08 of 08 — `15.0` seconds (`105,000ms – 120,000ms`).
2. **Location & Environment:** Grand panoramic view of the illuminated abandoned cinema hall — the spinning 35mm projector casting its radiant golden beam over dusty crimson velvet seats toward Anna's smiling silhouette on the proscenium screen.
3. **Characters Present:** Mr. Elias, Pip, Young Anna (projected on cinema screen).
4. **Exact Character Actions & Movements:** Mr. Elias tenderly draws Pip close against his overcoat chest with a peaceful, tearful smile, cradling the tiny robot safely in both arms and swaying softly. Pip's fading blue eyes lift one last time to meet Elias, give a slow loving blink, and its chest core emits one final gentle sapphire heartbeat spark at `110.2s` (`5.2s` local) before resting in a tranquil warm-blue ember. Elias holds Pip close as golden dust motes drift like stars through the cinema.
5. **Facial Expressions & Emotional Beats:** Elias achieves serene, heartwarming closure—tears glistening alongside a gentle, loving smile. Pip radiates quiet loyalty and contentment in its final spark.
6. **Camera Movement & Framing:** Begins on an intimate close-up of Elias embracing Pip, then executes a majestic uninterrupted slow dolly pull-back rising gently along the golden volumetric beam until the entire illuminated cinema, spinning projector, Elias holding Pip, and glowing screen are balanced in timeless widescreen composition.
7. **Lighting & Atmosphere:** Luminous warm golden cinema light enveloping the abandoned hall, counterpointed by Pip's last sapphire heartbeat pulse and faint cool cyan twilight beyond the upper clerestory arches.
8. **Dialogue, SFX & Music:** No dialogue. Tender coat-embrace rustle, one delicate crystalline sapphire heartbeat chime at `110.2s`, steady comforting 35mm projector hum softening gently into stillness, and a warm Picardy-third D major 9th solo piano & string resolution lingering peacefully to `120.0s`.
9. **Transition / Finale:** Clean hold on the luminous widescreen panorama as floating theatrical ivory-gold serif typography **`THE LAST SPARK`** fades in gracefully at `115.8s` (`10.8s` local) and holds cleanly to `120.0s`.
10. **Visual Continuity Requirements:** Clean brass chest engraving visible on Pip; golden volumetric beam & spinning reels uninterrupted; exact total runtime `120,000ms` (`8 × 15,000ms`).

---

## 3. Audio Asset Manifest & Sync Map

All audio files live under `/public/assets/motion/showcases/last-spark/` and are automatically wired into the Motion Studio timeline and server-side MP4 render graph:

| Asset File | Role | Timeline Window | Actual Duration |
| :--- | :--- | :--- | :--- |
| `score-orchestral.mp3` | Orchestral Score (with dialogue ducking) | `00:00.0 – 02:00.0` | `120.0s` |
| `sfx-cinema-foley.mp3` | Ambience, Pip Servos/Chirps & 35mm Projector | `00:00.0 – 02:00.0` | `120.0s` |
| `vo-elias-01-dismiss.mp3` | Mr. Elias Dialogue (Shot 03) | `00:33.8 – 00:39.9` | `5.98s` |
| `vo-elias-02-reel.mp3` | Mr. Elias Dialogue (Shot 04) | `00:56.4 – 00:58.6` | `2.06s` |
| `vo-elias-03-anna.mp3` | Mr. Elias Dialogue (Shot 06) | `01:25.2 – 01:26.4` | `0.60s` |
| `vo-elias-04-inscription.mp3` | Mr. Elias Dialogue (Shot 07) | `01:41.5 – 01:43.3` | `1.25s` |

---

## 4. Quality Control Checklist

- [x] **Exact Runtime:** `120,000ms` (`8` scenes × `15,000ms` each) verified against `MotionProjectSchema`.
- [x] **Widescreen 16:9 3D Animation:** Real-time Three.js PBR 3D stage (`1280×720`, `24fps`) — zero 2D slideshows or static image cuts.
- [x] **Continuous Character Animation:** Pip and Mr. Elias actively walk, turn heads, gesture, stumble, kneel, repair, react emotionally, and embrace across every shot.
- [x] **Locked Character & Set Identity:** Single shared `createPipRobotRig()`, `createMrEliasRig()`, and `createAbandonedCinemaSet()` across all 8 shots.
- [x] **Legible Hero Story Props:** `"For the day you forget"` film reel label (Shots 01 & 04), animated young Anna on screen (Shots 06–08), crisp `"Property of Elias Cinema. Built by Anna."` engraved plaque (Shot 07), and clean `THE LAST SPARK` end title (Shot 08).
- [x] **Complete Audio Soundscape:** Full 120s orchestral score, 120s shot-synced foley/projector SFX, and 4 natural spoken Mr. Elias lines generated and verified on disk.
