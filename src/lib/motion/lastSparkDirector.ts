import {
  createDefaultCamera,
  createDefaultShadow,
  type MotionAsset,
  type MotionAudioTrack,
  type MotionFps,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
} from './motionTypes';
import {
  fadeInOutTrack,
  fadeInTrack,
  makeEditorialLayer,
  registerFlagshipShowcaseDirector,
  type FlagshipShowcaseBuildOptions,
  type FlagshipShowcaseDirector,
} from './flagshipShowcaseDirector';
import {
  LAST_SPARK_SHOT_COUNT,
  LAST_SPARK_SHOT_DURATION_SEC,
  LAST_SPARK_TOTAL_DURATION_MS,
} from './lastSparkThreeScene';

export const LAST_SPARK_PROJECT_ID = 'the-last-spark-short-film';
export const LAST_SPARK_STORY_ID = 'the-last-spark';

export const LAST_SPARK_AUDIO_URLS = {
  score: '/assets/motion/showcases/last-spark/score-orchestral.mp3',
  sfx: '/assets/motion/showcases/last-spark/sfx-cinema-foley.mp3',
  line01: '/assets/motion/showcases/last-spark/vo-elias-01-dismiss.mp3',
  line02: '/assets/motion/showcases/last-spark/vo-elias-02-reel.mp3',
  line03: '/assets/motion/showcases/last-spark/vo-elias-03-anna.mp3',
  line04: '/assets/motion/showcases/last-spark/vo-elias-04-inscription.mp3',
} as const;

export interface LastSparkShotSpec {
  shotNumber: number;
  id: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  locationAndEnvironment: string;
  charactersPresent: string[];
  exactActionsAndMovements: string;
  facialExpressionsAndEmotionalBeats: string;
  cameraMovementAndFraming: string;
  lightingAndAtmosphere: string;
  dialogueSfxAndMusic: string;
  dialogueLine?: {
    speaker: string;
    text: string;
    startMs: number;
    endMs: number;
    audioUrl: string;
  };
  transitionToNextShot: string;
  visualContinuityRequirements: string;
}

export const LAST_SPARK_CHARACTER_LOCKS = {
  pip: {
    assetId: 'PipRobot_LockedAsset',
    heightMeters: 0.66,
    silhouetteAndProportions:
      'Tiny battered maintenance robot (~0.66m tall) with compact beveled rectangular ochre-mustard painted steel torso, rounded CRT-like visor head on articulated neck, bent copper roof antenna with cyan tip, two short hydraulic bipedal legs with heavy charcoal rubber feet, and dual articulated arms with brushed-steel two-finger pincer claws.',
    materialsAndPalette:
      'Weathered ochre-mustard painted steel (#be8124, roughness 0.54, metalness 0.44) with chipped paint scratches and rivet rust; gunmetal joints (#252f3f, metalness 0.84); copper pivot rings (#b8682c, metalness 0.88); deep obsidian visor screen with animated high-contrast cyan LED eyes; flickering circular blue chest core; recessed brushed brass lower chest plaque covered in grime until Shot 07 revealing etched lettering: "Property of Elias Cinema. Built by Anna."',
  },
  mrElias: {
    assetId: 'MrElias_LockedAsset',
    heightMeters: 1.76,
    silhouetteAndProportions:
      'Elderly former cinema projectionist (~1.76m tall) with gentle forward shoulder stoop, weathered warm skin, combed silver-white hair and trimmed mustache, thin round gold wire-rimmed spectacles, charcoal-navy herringbone wool overcoat with brass buttons, burgundy knit scarf tucked at collar, dark wool trousers, and scuffed brown leather Oxford shoes.',
    materialsAndPalette:
      'Woven charcoal-navy wool coat (#1e2636, roughness 0.86), burgundy knit scarf (#6a2232, roughness 0.92), weathered skin (#d4a787, roughness 0.68), silver-white hair (#dce2ec), polished brass spectacles & buttons (#d4af63, metalness 0.88), articulated brows/eyelids/pupils/mouth plus subtle tear speculars in Shots 06–08.',
  },
  environment: {
    assetId: 'AbandonedCinema_LockedEnvironment',
    layout:
      'Continuous 18m × 24m Art-Deco abandoned cinema hall. Flat timber-and-crimson-carpet center aisle (Y=0), five rows of dusty faded-crimson velvet seats flanking left/right, gilded proscenium arch and 9.6m screen at Z=-12.35, broken high left clerestory windows revealing futuristic neon-cyan & amber mega-towers outside, leaning demolition notice at rear right (X=2.85, Z=4.15), wooden crate beside the hero 35mm vintage cast-iron & brass projector stationed at (0, 0, 2.35).',
  },
} as const;

export const LAST_SPARK_SHOT_SPECS: readonly LastSparkShotSpec[] = [
  {
    shotNumber: 1,
    id: 'shot-01',
    title: 'Shot 01 · The Forgotten Palace',
    durationSec: 15,
    startSec: 0,
    endSec: 15,
    locationAndEnvironment:
      'Main auditorium of the abandoned Elias Grand Cinema. Dusty crimson velvet seat rows flank a worn gold-trimmed carpet runner; broken high clerestory windows frame towering futuristic neon spires through twilight mist; the vintage 35mm projector sits silent at rear center aisle.',
    charactersPresent: ['Pip (hero foreground)', 'Mr. Elias (enters rear doorway at 10s)'],
    exactActionsAndMovements:
      'Pip walks out from shadowed left seats across the crimson aisle on short rhythmic mechanical legs, scanning the hall with independent head turns. Spotting a glinting metal 35mm film reel labelled "For the day you forget" on the carpet, Pip halts, crouches forward, reaches out with mechanical claws to tap and gently tilt the reel. At 12s, hearing footsteps, Pip snaps its head toward the rear entrance as Mr. Elias walks slowly into the doorway.',
    facialExpressionsAndEmotionalBeats:
      'Pip shifts from cautious curiosity (quizzical eye tilt) to eager wonder (brightening blue eyes, perking antenna), then startled alertness as Elias enters. Mr. Elias enters weary and guarded, gazing up at the decaying auditorium.',
    cameraMovementAndFraming:
      'High-wide establishing crane shot descending smoothly over the dusty seat rows and twilight shafts into a low-angle tracking close-up beside Pip and the glinting film reel, gently racking focus to reveal Elias entering in deep background.',
    lightingAndAtmosphere:
      'Cool cyan-slate twilight shafts streaming diagonally from broken clerestory skylights, floating dust motes, subtle warm amber glow from distant city towers, and Pip’s soft flickering blue chest light reflecting on the carpet.',
    dialogueSfxAndMusic:
      'No dialogue. Hollow abandoned cinema wind ambience, distant futuristic city hum, Pip’s delicate servo whirs and soft metallic footsteps, clink of tin film reel, heavy slow footsteps at 10s. Sparse melancholic solo piano motif over low cello drone.',
    transitionToNextShot:
      'Cut on Pip turning purposefully with the reel toward the 35mm projector, preserving exact aisle orientation and skylight direction.',
    visualContinuityRequirements:
      'Pip ochre chassis & flickering blue chest core, "For the day you forget" reel masking tape intact, Elias in charcoal herringbone coat & burgundy scarf entering along rear aisle at Z=5.15.',
  },
  {
    shotNumber: 2,
    id: 'shot-02',
    title: 'Shot 02 · Sparks in the Dark',
    durationSec: 15,
    startSec: 15,
    endSec: 30,
    locationAndEnvironment:
      'Center aisle leading directly up to the cast-iron & brass 35mm cinema projector pedestal (Z=2.35) with its misaligned drive gear and dangling copper conduit.',
    charactersPresent: ['Pip (foreground action)', 'Mr. Elias (midground aisle stroll)'],
    exactActionsAndMovements:
      'Pip strains with believable mechanical weight carrying the heavy tin reel up to the projector base, props it carefully against the pedestal, and stretches upward to pull the red-knobbed brass start lever. At 9s, electrical sparks erupt from the broken drive gear; Pip recoils, stumbles backward onto its rear with legs kicking, shakes its head dizzily, and scrambles upright looking toward Elias. Meanwhile Elias walks slowly down the aisle looking wistfully at the darkened hall.',
    facialExpressionsAndEmotionalBeats:
      'Pip moves from straining determination to wide-eyed shock during the spark burst, then stubborn resolve as it rights itself. Elias remains lost in quiet grief, barely registering the machine.',
    cameraMovementAndFraming:
      'Low-angle tracking shot gliding right alongside Pip as it hauls the reel, rising smoothly into a medium-wide composition framing the looming projector sparks in foreground and Mr. Elias walking past in midground.',
    lightingAndAtmosphere:
      'Cool twilight ambience sharply punctuated at 9–10.5s by a sudden electric blue-amber strobe from the sparking projector gears casting dynamic shadows across the aisle.',
    dialogueSfxAndMusic:
      'No dialogue. Heavy mechanical strain servos, metallic reel clunk, rusty lever creak, sharp electric short-circuit crackle and spark burst, hollow tumble thud and resilient mechanical chirp. Music introduces tentative plucked strings.',
    transitionToNextShot:
      'Direct action cut as Pip rushes off the projector pedestal straight toward Mr. Elias standing two meters ahead.',
    visualContinuityRequirements:
      'Reel remains propped at projector base (0.34, 0.19, 2.02); lever stays partially pulled; Elias reaches (-0.62, 0, 1.52) facing the empty auditorium.',
  },
  {
    shotNumber: 3,
    id: 'shot-03',
    title: 'Shot 03 · Not Today, Little Machine',
    durationSec: 15,
    startSec: 30,
    endSec: 45,
    locationAndEnvironment:
      'Mid-aisle just forward of the vintage projector, framed between dusty crimson seat rows and the demolition notice visible further back.',
    charactersPresent: ['Mr. Elias', 'Pip'],
    exactActionsAndMovements:
      'Pip hurries up to Mr. Elias, hopping lightly and waving both mechanical arms eagerly toward the projector and film reel. Mr. Elias pauses, looks down skeptically, gives a weary head shake and dismissive hand wave, then turns and walks away down the aisle. Pip’s posture sags in dejection—then Pip spots the film reel, walks back to scoop it up with both claws, and determinedly hobbles after Elias.',
    facialExpressionsAndEmotionalBeats:
      'Pip shifts from bright hopeful eagerness to wounded sadness (drooping blue eyes, dim chest light) and finally fierce determination (angled brow visor). Elias displays tired resignation behind gold spectacles.',
    cameraMovementAndFraming:
      'Over-the-shoulder shot past Mr. Elias’s wool overcoat looking down at pleading Pip, smoothly orbiting around into a low foreground two-shot showing Pip’s emotional reaction as Elias walks away down the aisle.',
    lightingAndAtmosphere:
      'Cool desaturated cyan skylight backlighting Elias’s silver hair and wool collar while Pip’s blue chest core flickers dimmer during rejection, brightening slightly with renewed resolve.',
    dialogueSfxAndMusic:
      'Elias (weary, quiet): "Not today, little machine. It’s all coming down tomorrow." Pip replies with soft descending sad electronic tone, then determined mechanical footsteps and tin reel pickup. Cello holds a poignant minor suspension.',
    dialogueLine: {
      speaker: 'Mr. Elias',
      text: "Not today, little machine. It's all coming down tomorrow.",
      startMs: 3800,
      endMs: 9900,
      audioUrl: LAST_SPARK_AUDIO_URLS.line01,
    },
    transitionToNextShot:
      'Cut on motion as Pip hobbles forward carrying the film reel directly in pursuit of Elias’s retreating heels.',
    visualContinuityRequirements:
      'Elias walks from Z=1.52 toward Z=-0.35; Pip retrieves the exact same "For the day you forget" reel from the projector base and follows into the aisle.',
  },
  {
    shotNumber: 4,
    id: 'shot-04',
    title: 'Shot 04 · For the Day You Forget',
    durationSec: 15,
    startSec: 45,
    endSec: 60,
    locationAndEnvironment:
      'Center crimson aisle halfway toward the darkened cinema screen, beneath a crisp diagonal beam of cool twilight dust.',
    charactersPresent: ['Pip', 'Mr. Elias'],
    exactActionsAndMovements:
      'Pip scurries urgently behind Elias carrying the heavy tin reel, trips over a lifted carpet seam at 3.6s, stumbles forward with realistic weight, and catches itself against Elias’s leather shoe—thrusting the reel straight upward in both trembling claws. Feeling the tap, Elias halts, turns around, and slowly kneels onto one knee. He gently takes the reel, brushes dust from the masking-tape label, and freezes as he reads "For the day you forget".',
    facialExpressionsAndEmotionalBeats:
      'Pip flashes startled balance recovery into hopeful upward pleading. Elias transforms visibly—guarded weariness melting into stunned curiosity and dawning recognition as his brows lift behind his spectacles.',
    cameraMovementAndFraming:
      'Low kinetic tracking shot behind Pip chasing Elias, sweeping seamlessly into an intimate eye-level close-up of Elias kneeling opposite Pip with the "For the day you forget" film reel framed clearly between them.',
    lightingAndAtmosphere:
      'A crisp cool skylight shaft catches the aged cream tape label and silver metal rim of the reel, creating a delicate rim light around Elias’s hands and Pip’s glowing blue eyes.',
    dialogueSfxAndMusic:
      'Soft stumble clatter against leather boot, gentle coat wool rustle as Elias kneels, delicate brushing sound on masking tape. Elias (soft whisper): "For the day you forget..." Piano motif resolves warmly into major seventh harmony.',
    dialogueLine: {
      speaker: 'Mr. Elias',
      text: 'For the day you forget...',
      startMs: 11400,
      endMs: 14100,
      audioUrl: LAST_SPARK_AUDIO_URLS.line02,
    },
    transitionToNextShot:
      'Emotional beat dissolve/cut directly back to the 35mm projector workbench as both unite to repair it.',
    visualContinuityRequirements:
      'Exact handwritten "For the day you forget" reel label clearly legible in Elias’s hands; Elias kneels cleanly with grounded knee & boot geometry.',
  },
  {
    shotNumber: 5,
    id: 'shot-05',
    title: 'Shot 05 · Mending the Light',
    durationSec: 15,
    startSec: 60,
    endSec: 75,
    locationAndEnvironment:
      'Close around the vintage 35mm cinema projector pedestal (Z=2.35) and adjacent wooden maintenance crate (X=0.76, Z=2.28).',
    charactersPresent: ['Mr. Elias', 'Pip'],
    exactActionsAndMovements:
      'Elias lifts and locks the "For the day you forget" film reel cleanly onto the projector’s upper supply spindle. Perched on the wooden crate beside the housing, Pip grips the loose copper conduit steady in both claws and illuminates the exposed mechanism with its blue chest beam. Elias realigns the brass drive gear until it seats flush, tightens tension, and shares an encouraging nod with Pip. Pip eagerly pulls down the red-knobbed brass start lever—one clean ignition spark pops, the gears mesh, both reels begin spinning, and the lens blooms warm gold!',
    facialExpressionsAndEmotionalBeats:
      'Elias shifts from quiet craftsman focus to a warm shared smile and nod toward Pip. Pip beams with determined concentration turning into pure joyful excitement as the lamp ignites.',
    cameraMovementAndFraming:
      'Intimate medium close-up starting over Pip’s glowing shoulder toward Elias’s skilled hands, arcing smoothly around the front-right of the 35mm projector to frame the meshing brass gears, lever pull, and lens flaring golden.',
    lightingAndAtmosphere:
      'Transition from cool twilight and Pip’s intimate cyan work-light into a rich amber-gold bloom radiating outward from the projector lamphouse and brass lens barrel.',
    dialogueSfxAndMusic:
      'Crisp metallic click of reel seating on spindle, brass ratchet turns, mechanical snap of aligned gear, decisive lever clunk, warm tungsten relay click, rising 35mm film motor whir and steady rhythmic sprocket flutter. Orchestral strings begin a warm rising swell.',
    transitionToNextShot:
      'Seamless energetic cut from the igniting brass lens straight down the erupting golden projection beam.',
    visualContinuityRequirements:
      'The "For the day you forget" reel is now permanently mounted on the upper spindle; loose conduit and brass drive gear remain repaired and spinning steadily for Shots 06–08.',
  },
  {
    shotNumber: 6,
    id: 'shot-06',
    title: 'Shot 06 · Anna’s Laughter',
    durationSec: 15,
    startSec: 75,
    endSec: 90,
    locationAndEnvironment:
      'Full length of the abandoned cinema auditorium transformed by the warm volumetric golden 35mm projection beam stretching from projector lens to the illuminated 9.6m proscenium screen.',
    charactersPresent: ['Mr. Elias', 'Pip', 'Young Anna (animated vintage 35mm footage on screen)'],
    exactActionsAndMovements:
      'Both projector reels spin steadily as the luminous golden beam cuts through dancing dust motes. On the grand screen, animated vintage 35mm footage comes alive showing young Anna twirling, waving joyfully, and laughing inside the sunny cinema while hugging a tiny homemade robot toy. Mr. Elias walks slowly down the golden center aisle, stops transfixed, and slowly raises his right hand toward his heart. Pip trots happily beside him, looking back and forth between laughing Anna on screen and Elias’s tear-lit face.',
    facialExpressionsAndEmotionalBeats:
      'Elias is overcome with tender awe and bittersweet joy—eyes wide and glistening with tears behind his glasses. Pip bounces with happy curved LED eyes, though its blue chest light subtly begins to soften toward the end of the shot.',
    cameraMovementAndFraming:
      'Sweeping cinematic dolly push starting tight on the glowing golden beam, gliding forward down the aisle to showcase Anna laughing on the giant screen, then arcing into an intimate warm golden close-up on Mr. Elias’s emotional face.',
    lightingAndAtmosphere:
      'Rich nostalgic golden-amber 35mm flicker illuminating the faded crimson velvet rows, sparkling dust motes suspended in the volumetric cone, and warm golden bounce light dancing across Elias’s silver hair and tears.',
    dialogueSfxAndMusic:
      'Steady comforting 35mm projector sprocket rhythm and warm vintage film hum. Elias (soft, trembling whisper): "Anna..." Full emotional orchestral crescendo with soaring strings, warm French horn, and delicate piano.',
    dialogueLine: {
      speaker: 'Mr. Elias',
      text: 'Anna...',
      startMs: 10100,
      endMs: 12300,
      audioUrl: LAST_SPARK_AUDIO_URLS.line03,
    },
    transitionToNextShot:
      'Gentle visual pull down from Elias’s tear-lit gaze toward the sputtering blue flicker at his boots.',
    visualContinuityRequirements:
      'Projector continues running cleanly with volumetric beam active; Anna’s animated 35mm footage stays in continuous playback; Elias & Pip positioned at center aisle Z=-1.65 / -1.45.',
  },
  {
    shotNumber: 7,
    id: 'shot-07',
    title: 'Shot 07 · Built by Anna',
    durationSec: 15,
    startSec: 90,
    endSec: 105,
    locationAndEnvironment:
      'Center crimson aisle bathed in warm flickering golden projector bounce light, with illuminated velvet rows softly out of focus behind.',
    charactersPresent: ['Pip', 'Mr. Elias'],
    exactActionsAndMovements:
      'Pip’s chest light flickers erratically and dims as its battery drains; its rear charge bars fall to one pulsing amber bar and its short mechanical legs wobble and buckle gently onto the carpet. Seeing Pip weaken, Elias turns with immediate tenderness, kneels down, and scoops Pip gently into both hands. Turning Pip toward the golden projector light, Elias notices metal beneath grime on Pip’s chest. His right hand sweeps smoothly across the plaque, wiping away the dust to reveal crisp engraved brass lettering: "Property of Elias Cinema. Built by Anna."',
    facialExpressionsAndEmotionalBeats:
      'Pip’s blue eyes droop sleepily with serene affection locked on Elias. Elias moves from worried urgency to breathless, tear-filled revelation as the inscription emerges.',
    cameraMovementAndFraming:
      'Starts low beside wobbling Pip, lifts seamlessly upward as Elias kneels and raises Pip into his hands, then pushes cleanly into a crystal-clear macro close-up of Pip’s gleaming brass chest plate as Elias wipes away the dust.',
    lightingAndAtmosphere:
      'Warm golden 35mm bounce light catches every brushed brass highlight of the newly cleaned chest engraving while Pip’s dying blue core pulses faintly against Elias’s fingers.',
    dialogueSfxAndMusic:
      'Faint sputtering power-down chime from Pip, soft leather and wool rustle, delicate brush of thumb across dusty brass, quiet 35mm reel hum. Elias (soft choked recognition): "Built by Anna..." Music strips back to intimate, fragile solo cello and piano.',
    dialogueLine: {
      speaker: 'Mr. Elias',
      text: 'Built by Anna...',
      startMs: 11400,
      endMs: 14300,
      audioUrl: LAST_SPARK_AUDIO_URLS.line04,
    },
    transitionToNextShot:
      'Intimate seamless continuity cut as Elias draws Pip gently against his chest in embrace.',
    visualContinuityRequirements:
      'Pip’s chest dust layer is permanently cleared (opacity 0) revealing "Property of Elias Cinema. Built by Anna." cleanly; projector beam and Anna’s screen continue illuminating the room.',
  },
  {
    shotNumber: 8,
    id: 'shot-08',
    title: 'Shot 08 · The Last Spark',
    durationSec: 15,
    startSec: 105,
    endSec: 120,
    locationAndEnvironment:
      'Grand panoramic view of the illuminated abandoned cinema hall — the spinning 35mm projector casting its radiant golden beam over dusty red velvet seats toward Anna’s smiling silhouette on the big screen.',
    charactersPresent: ['Mr. Elias', 'Pip', 'Young Anna (projected on cinema screen)'],
    exactActionsAndMovements:
      'Mr. Elias tenderly draws Pip close against his overcoat chest with a peaceful, tearful smile, cradling the tiny robot safely in both arms and swaying softly. Pip’s fading blue eyes lift one last time to meet Elias, give a slow loving blink, and its chest core emits one final gentle blue heartbeat spark before resting in a tranquil ember. Elias holds Pip close as golden dust motes drift like stars through the cinema.',
    facialExpressionsAndEmotionalBeats:
      'Elias achieves serene, heartwarming closure—tears glistening alongside a genuine gentle smile. Pip radiates quiet loyalty and contentment in its final spark.',
    cameraMovementAndFraming:
      'Opens on an intimate close-up of Elias embracing Pip, then executes a majestic, uninterrupted slow dolly pull-back rising gently along the golden volumetric beam until the entire illuminated cinema, projector, Elias holding Pip, and glowing screen are held in timeless widescreen balance.',
    lightingAndAtmosphere:
      'Luminous warm golden cinema glow enveloping the entire abandoned hall, counterpointed by the last soft sapphire pulse on Pip’s chest and cool cyan twilight glowing faintly beyond the clerestory arches.',
    dialogueSfxAndMusic:
      'No dialogue. One final soft crystalline blue-spark chime at 5.2s, steady nostalgic 35mm projector hum, and a warm, heartbreakingly tender solo piano and string resolution lingering softly into silence.',
    transitionToNextShot:
      'Clean hold on the luminous wide frame as the ivory-gold title "THE LAST SPARK" fades in gracefully at 10.8s and holds cleanly to 120.0s.',
    visualContinuityRequirements:
      'Clean gleaming brass chest inscription visible on Pip; golden projector beam & spinning reels uninterrupted; exact total runtime 120,000ms (8 × 15,000ms).',
  },
] as const;

export function isLastSparkProject(project: MotionProject | null | undefined): boolean {
  if (!project) return false;
  return project.id === LAST_SPARK_PROJECT_ID || project.title.trim().toUpperCase() === 'THE LAST SPARK';
}

function buildLastSparkAudioAssets(createdAt: string): MotionAsset[] {
  const entries: Array<{ id: string; name: string; url: string; size: number }> = [
    { id: 'asset-last-spark-score', name: 'The Last Spark — Orchestral Score (120s)', url: LAST_SPARK_AUDIO_URLS.score, size: 2881454 },
    { id: 'asset-last-spark-sfx', name: 'The Last Spark — Cinema Foley & Pip SFX (120s)', url: LAST_SPARK_AUDIO_URLS.sfx, size: 2881454 },
    { id: 'asset-last-spark-vo-1', name: 'Elias Dialogue — Shot 03 ("Not today, little machine...")', url: LAST_SPARK_AUDIO_URLS.line01, size: 144240 },
    { id: 'asset-last-spark-vo-2', name: 'Elias Dialogue — Shot 04 ("For the day you forget...")', url: LAST_SPARK_AUDIO_URLS.line02, size: 50199 },
    { id: 'asset-last-spark-vo-3', name: 'Elias Dialogue — Shot 06 ("Anna...")', url: LAST_SPARK_AUDIO_URLS.line03, size: 15090 },
    { id: 'asset-last-spark-vo-4', name: 'Elias Dialogue — Shot 07 ("Built by Anna...")', url: LAST_SPARK_AUDIO_URLS.line04, size: 30764 },
  ];
  return entries.map(entry => ({
    id: entry.id,
    name: entry.name,
    kind: 'audio',
    mimeType: 'audio/mpeg',
    size: entry.size,
    createdAt,
    localUrl: entry.url,
  }));
}

function buildLastSparkAudioTracks(): MotionAudioTrack[] {
  return [
    {
      id: 'track-last-spark-score',
      assetId: 'asset-last-spark-score',
      name: 'Orchestral Film Score',
      role: 'music',
      src: LAST_SPARK_AUDIO_URLS.score,
      startMs: 0,
      durationMs: LAST_SPARK_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.78,
      muted: false,
      fadeInMs: 1200,
      fadeOutMs: 2800,
      ducking: {
        enabled: true,
        targetGain: 0.42,
        attackMs: 220,
        releaseMs: 520,
      },
    },
    {
      id: 'track-last-spark-sfx',
      assetId: 'asset-last-spark-sfx',
      name: 'Cinema Ambience, Pip Servos & 35mm Projector SFX',
      role: 'sfx',
      src: LAST_SPARK_AUDIO_URLS.sfx,
      startMs: 0,
      durationMs: LAST_SPARK_TOTAL_DURATION_MS,
      trimStartMs: 0,
      volume: 0.85,
      muted: false,
      fadeInMs: 600,
      fadeOutMs: 1800,
    },
    {
      id: 'track-last-spark-vo-01',
      assetId: 'asset-last-spark-vo-1',
      name: 'Elias — Shot 03 ("Not today, little machine...")',
      role: 'voiceover',
      src: LAST_SPARK_AUDIO_URLS.line01,
      startMs: 30000 + 3800,
      durationMs: 6050,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 50,
      fadeOutMs: 140,
    },
    {
      id: 'track-last-spark-vo-02',
      assetId: 'asset-last-spark-vo-2',
      name: 'Elias — Shot 04 ("For the day you forget...")',
      role: 'voiceover',
      src: LAST_SPARK_AUDIO_URLS.line02,
      startMs: 45000 + 11400,
      durationMs: 2200,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 50,
      fadeOutMs: 140,
    },
    {
      id: 'track-last-spark-vo-03',
      assetId: 'asset-last-spark-vo-3',
      name: 'Elias — Shot 06 ("Anna...")',
      role: 'voiceover',
      src: LAST_SPARK_AUDIO_URLS.line03,
      startMs: 75000 + 10200,
      durationMs: 1200,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 40,
      fadeOutMs: 160,
    },
    {
      id: 'track-last-spark-vo-04',
      assetId: 'asset-last-spark-vo-4',
      name: 'Elias — Shot 07 ("Built by Anna...")',
      role: 'voiceover',
      src: LAST_SPARK_AUDIO_URLS.line04,
      startMs: 90000 + 11500,
      durationMs: 1800,
      trimStartMs: 0,
      volume: 1.0,
      muted: false,
      fadeInMs: 40,
      fadeOutMs: 160,
    },
  ];
}

function buildShotScene(spec: LastSparkShotSpec, width: number, height: number): MotionScene {
  const shotIndex = spec.shotNumber - 1;
  const durationMs = LAST_SPARK_SHOT_DURATION_SEC * 1000;
  const isWarmAct = shotIndex >= 4;

  const layers: MotionLayer[] = [
    // Primary Full-Frame 3D Animated Film Stage (real Three.js PBR characters, cinema & camera)
    makeEditorialLayer({
      id: `last-spark-shot-0${spec.shotNumber}-3d-stage`,
      name: `${spec.title} (3D Stage)`,
      kind: 'object-3d',
      x: width / 2,
      y: height / 2,
      width,
      height,
      zIndex: 1,
      startMs: 0,
      endMs: durationMs,
      color: '#38bdf8',
      threeConfig: {
        primitive: 'last-spark-cinema',
        lightingPreset: isWarmAct ? 'editorial-warm' : 'dramatic-noir',
        accentColor: isWarmAct ? '#fbbf24' : '#38bdf8',
        animationSeed: shotIndex,
        spinSpeed: 0,
        postProcessing: {
          bloom: {
            enabled: true,
            strength: isWarmAct ? 0.17 : 0.15,
            radius: 0.36,
            threshold: 0.94,
          },
          colorGrade: {
            contrast: 1.05,
            saturation: isWarmAct ? 1.06 : 0.98,
            warmth: isWarmAct ? 0.10 : -0.05,
            vignette: 0.22,
          },
        },
      },
    }),
  ];

  // Clean subtle cinema dialogue subtitle only during concise spoken moments
  if (spec.dialogueLine) {
    const line = spec.dialogueLine;
    const subWidth = Math.round(width * 0.72);
    const subHeight = Math.round(height * 0.085);
    const subY = Math.round(height * 0.865);
    layers.push(
      makeEditorialLayer({
        id: `last-spark-shot-0${spec.shotNumber}-subtitle`,
        name: `Dialogue · ${line.speaker}`,
        kind: 'text',
        x: width / 2,
        y: subY,
        width: subWidth,
        height: subHeight,
        zIndex: 14,
        startMs: line.startMs,
        endMs: line.endMs,
        color: '#f8f4e8',
        backgroundColor: 'rgba(8, 11, 18, 0.56)',
        borderRadius: 10,
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(0, 0, 0, 0.85)',
          blur: 14,
          offsetY: 2,
        },
        textConfig: {
          content: `“${line.text}”`,
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.max(20, Math.round(width * 0.021)),
          fontWeight: 500,
          lineHeight: 1.25,
          letterSpacing: 0.4,
          align: 'center',
          revealMode: 'none',
          backgroundPadding: 14,
        },
        tracks: [
          fadeInOutTrack(
            `last-spark-sub-fade-${spec.shotNumber}`,
            line.startMs,
            line.startMs + 320,
            line.endMs - 380,
            line.endMs,
            0.96,
          ),
        ],
      }),
    );
  }

  // Final Screen Title in Shot 08: "THE LAST SPARK" (clean theatrical floating serif typography)
  if (spec.shotNumber === LAST_SPARK_SHOT_COUNT) {
    layers.push(
      makeEditorialLayer({
        id: 'last-spark-end-title-text',
        name: 'Final Title · THE LAST SPARK',
        kind: 'text',
        x: width / 2,
        y: Math.round(height * 0.20),
        width: Math.round(width * 0.82),
        height: Math.round(height * 0.15),
        zIndex: 20,
        startMs: 10800,
        endMs: durationMs,
        color: '#fff6de',
        shadow: {
          ...createDefaultShadow(true),
          color: 'rgba(10, 8, 6, 0.92)',
          blur: 28,
          offsetY: 4,
        },
        textConfig: {
          content: 'THE LAST SPARK',
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: Math.round(width * 0.058),
          fontWeight: 700,
          lineHeight: 1.05,
          letterSpacing: Math.round(width * 0.0095),
          align: 'center',
          revealMode: 'none',
          uppercase: true,
        },
        tracks: [fadeInTrack('last-spark-title-text-in', 10800, 12600, 1)],
      }),
    );
  }

  return {
    id: `scene-last-spark-0${spec.shotNumber}`,
    name: spec.title,
    durationMs,
    background: {
      kind: 'solid',
      color: '#070b14',
    },
    camera: createDefaultCamera(),
    transition: spec.shotNumber === 1 ? 'fade' : 'crossfade',
    transitionDurationMs: spec.shotNumber === 1 ? 650 : 420,
    layers,
  };
}

export function createLastSparkMotionProject(options: FlagshipShowcaseBuildOptions = {}): MotionProject {
  const width = options.width ?? 1280;
  const height = options.height ?? 720;
  const fps: MotionFps = options.fps === 30 || options.fps === 60 ? options.fps : 24;
  const now = new Date().toISOString();

  return {
    schemaVersion: 1,
    id: options.projectId ?? LAST_SPARK_PROJECT_ID,
    title: 'THE LAST SPARK',
    aspectRatio: '16:9',
    width,
    height,
    fps,
    assets: buildLastSparkAudioAssets(now),
    audioTracks: buildLastSparkAudioTracks(),
    scenes: LAST_SPARK_SHOT_SPECS.map(spec => buildShotScene(spec, width, height)),
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

export const LAST_SPARK_FLAGSHIP_DIRECTOR: FlagshipShowcaseDirector = {
  storyId: LAST_SPARK_STORY_ID,
  meta: {
    storyId: LAST_SPARK_STORY_ID,
    showcaseId: LAST_SPARK_PROJECT_ID,
    featured: true,
    eyebrow: '3D ANIMATED SHORT FILM · 2:00',
    title: 'THE LAST SPARK',
    summary:
      '8 continuous 15-second 3D shots with locked articulated characters (Pip & Mr. Elias), vintage 35mm cinema projector, animated film footage, orchestral score, and natural dialogue.',
    visualStyle: 'Cinematic 3D PBR Animation · Volumetric Light',
    formatLabel: '16:9 Widescreen · 120s · 24fps',
    capabilities: ['3D Character Rigs', '8 × 15s Shot Continuity', 'Volumetric Beam', 'Orchestral Score & Dialogue'],
    previewTimeMs: 82000,
    supportsPortraitVariant: false,
  },
  buildProject: createLastSparkMotionProject,
};

registerFlagshipShowcaseDirector(LAST_SPARK_FLAGSHIP_DIRECTOR);
