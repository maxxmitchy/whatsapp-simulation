export interface QuizareVoiceoverCue {
  id: string;
  startSec: number;
  timecode: string;
  text: string;
}

export interface QuizareStoryboardBeat {
  act: string;
  timeRange: string;
  visualDirection: string;
  cameraAndMotion: string;
  audioAndSfx: string;
}

export interface QuizareSocialPack {
  shortDescription: string;
  linkedin: string;
  xPost: string;
  instagramReels: string;
  youtubeDescription: string;
}

export interface QuizareCampaignFilm {
  id: string;
  number: '01' | '02' | '03';
  slug: string;
  title: string;
  subtitle: string;
  durationSec: number;
  fps: number;
  video1080Url: string;
  video4kUrl: string;
  subtitlesVttUrl: string;
  subtitlesSrtUrl: string;
  endCardUrl: string;
  qaContactSheetUrl: string;
  posterUrl: string;
  scoreProfile: {
    bpm: number;
    key: string;
    character: string;
    voiceDirection: string;
  };
  cues: QuizareVoiceoverCue[];
  storyboard: QuizareStoryboardBeat[];
  social: QuizareSocialPack;
}

export interface QuizareCampaignAsset {
  id: string;
  title: string;
  category: 'Original Campaign Plate' | 'First-Party QUIZARE Product Screen' | '4K End Card';
  path: string;
  resolution: string;
  usage: string;
  provenance: string;
}

export const QUIZARE_CAMPAIGN_BRAND = {
  name: 'QUIZARE',
  tagline: 'LEARN. PARTICIPATE. CONNECT. GROW.',
  url: 'quizare.ai.studio',
  fullUrl: 'https://quizare.ai.studio',
  initialCommunity: 'Pharmacy',
  expansionStatement: 'Starting with pharmacy. Designed to expand across professions over time.',
  palette: [
    { name: 'Obsidian Canvas', token: '--quizare-canvas-ink', hex: '#0b100e' },
    { name: 'Deep Pine Ink', token: '--quizare-brand-ink', hex: '#172d29' },
    { name: 'Forest Surface', token: '--quizare-brand-mid', hex: '#203c33' },
    { name: 'Warm Amber Gold', token: '--quizare-accent-ink', hex: '#f3b76b' },
    { name: 'Editorial Cream', token: '--quizare-canvas-warm', hex: '#f7f7f3' },
    { name: 'Text on Ink', token: '--quizare-text-on-ink', hex: '#f4f1e9' },
  ],
  truthCommitments: [
    'Brand identity strictly spelled QUIZARE with official URL quizare.ai.studio.',
    'Pharmacy presented accurately as the initial active professional community; additional professions framed honestly as expanding over time.',
    'Zero claims of accredited CPD, professional licensing, real-money prizes, active payments, or invented user statistics.',
    'AI-generated campaign plates and first-party QUIZARE captures are used; illustrative UI reconstructions are not live screen recordings, and commercial provider terms must be checked before paid distribution.',
  ],
} as const;

export const QUIZARE_CAMPAIGN_FILMS: QuizareCampaignFilm[] = [
  {
    id: 'film-01-a-new-era-of-knowledge',
    number: '01',
    slug: 'film-01-a-new-era-of-knowledge',
    title: 'A New Era of Knowledge',
    subtitle: 'Brand Manifesto & Global Introduction',
    durationSec: 120,
    fps: 24,
    video1080Url: '/campaigns/quizare/films/film-01-a-new-era-of-knowledge-1080p.mp4',
    video4kUrl: '/campaigns/quizare/films/film-01-a-new-era-of-knowledge-4k.mp4',
    subtitlesVttUrl: '/campaigns/quizare/subtitles/film-01-a-new-era-of-knowledge.vtt',
    subtitlesSrtUrl: '/campaigns/quizare/subtitles/film-01-a-new-era-of-knowledge.srt',
    endCardUrl: '/campaigns/quizare/endcards/quizare-endcard-film-01-4k.png',
    qaContactSheetUrl: '/campaigns/quizare/qa/film-01-a-new-era-of-knowledge-contact-sheet.jpg',
    posterUrl: '/campaigns/quizare/assets/quizare_f1_focused_curiosity_1798543305959.jpg',
    scoreProfile: {
      bpm: 72,
      key: 'D Major / B Minor',
      character: 'Atmospheric felt piano and dark air opening into cello, harmonic pulse, and sweeping orchestral-electronic finale.',
      voiceDirection: 'Poised, warm, authoritative cinematic documentary narrator with unhurried cadence and broadcast gravitas.',
    },
    cues: [
      { id: 'f1_01', startSec: 2.2, timecode: '00:02', text: 'Every great discovery begins with a question.' },
      { id: 'f1_02', startSec: 8.2, timecode: '00:08', text: 'A moment of curiosity. A desire to understand. A decision to know more.' },
      { id: 'f1_03', startSec: 17.5, timecode: '00:17', text: 'Across quiet studies, clinics, and lecture halls, knowledge is everywhere.' },
      { id: 'f1_04', startSec: 26.5, timecode: '00:26', text: 'Professionals and students pushing past surface answers, testing what they know against what matters.' },
      { id: 'f1_05', startSec: 37.5, timecode: '00:37', text: 'Yet knowledge should be more than something we quietly read, memorise, and leave behind.' },
      { id: 'f1_06', startSec: 46.5, timecode: '00:46', text: 'It should challenge us. Sharpen us. Connect us.' },
      { id: 'f1_07', startSec: 55.8, timecode: '00:55', text: 'Imagine a place where learning becomes active participation.' },
      { id: 'f1_08', startSec: 63.2, timecode: '01:03', text: 'Where questions are thoughtfully authored, independently reviewed, and faced in real time.' },
      { id: 'f1_09', startSec: 72.5, timecode: '01:12', text: 'Where what you know becomes the beginning of how you grow alongside your peers.' },
      { id: 'f1_10', startSec: 82.8, timecode: '01:22', text: 'Introducing QUIZARE.' },
      { id: 'f1_11', startSec: 88.2, timecode: '01:28', text: 'A professional knowledge and engagement platform built around learning, participation, connection, and growth.' },
      { id: 'f1_12', startSec: 98.2, timecode: '01:38', text: 'Starting with pharmacy, and designed to grow across professional communities.' },
      { id: 'f1_13', startSec: 106.0, timecode: '01:46', text: 'Learn. Participate. Connect. Grow.' },
      { id: 'f1_14', startSec: 112.0, timecode: '01:52', text: 'Your next question could take you further.' },
    ],
    storyboard: [
      {
        act: 'Act 1 · Opening Question',
        timeRange: '00:00 – 00:16',
        visualDirection: 'Dark obsidian studio stillness opens into sculptural typographic light: "Every great discovery begins with a question."',
        cameraAndMotion: 'Slow architectural push-in with amber horizon glow and crisp vertical alignment.',
        audioAndSfx: 'Felt piano motif in D Major with low sub-air swell.',
      },
      {
        act: 'Act 2 · Human Curiosity',
        timeRange: '00:16 – 00:36',
        visualDirection: 'Editorial photographic plate of focused study transitions to pharmacy/clinical study community dialogue.',
        cameraAndMotion: 'Controlled 1.06x optical Ken Burns drift with high-contrast protective top scrim.',
        audioAndSfx: 'Warm cello sustain joins piano; smooth -7.1 dB voiceover ducking.',
      },
      {
        act: 'Act 3 · Passive vs Active Shift',
        timeRange: '00:36 – 00:54',
        visualDirection: 'Kinetic typographic cadence: "Challenge us. Sharpen us. Connect us." over warm architectural glass framing.',
        cameraAndMotion: 'Precision staggered line reveals on beat with subtle grid-line parallax.',
        audioAndSfx: 'Muted rhythmic harmonic pulse enters at 72 BPM.',
      },
      {
        act: 'Act 4 · Platform Architecture Preview',
        timeRange: '00:54 – 01:21',
        visualDirection: 'Art-directed illustrative UI reconstructions explain authored challenges, independent review, and real-time sittings; the mobile landing and three-pillar visuals are first-party captures.',
        cameraAndMotion: 'Clean depth-layered UI stage reveal without visual clutter.',
        audioAndSfx: 'Subtle tactile UI clicks synced to interface state changes.',
      },
      {
        act: 'Act 5 · Introducing QUIZARE',
        timeRange: '01:21 – 01:45',
        visualDirection: 'Monumental architectural hall finale plate with QUIZARE monogram, Pharmacy launch anchor, and honest multi-profession horizon.',
        cameraAndMotion: 'Sweeping slow dolly lift into centered brand wordmark.',
        audioAndSfx: 'Full orchestral-electronic crest resolving cleanly into warm chord.',
      },
      {
        act: 'Act 6 · Signature End Card',
        timeRange: '01:45 – 02:00',
        visualDirection: '4K brand lockup: QUIZARE · LEARN. PARTICIPATE. CONNECT. GROW. · quizare.ai.studio.',
        cameraAndMotion: 'Poised hold with gentle golden shimmer across brand rule.',
        audioAndSfx: 'Final resonant piano chord decaying cleanly to silence.',
      },
    ],
    social: {
      shortDescription:
        'A cinematic introduction to QUIZARE — a professional knowledge and engagement platform turning passive study into active participation, starting with pharmacy.',
      linkedin:
        'Every great discovery begins with a question. Yet too often, professional knowledge stays trapped in quiet notes and passive reading.\n\nIntroducing QUIZARE — a structured knowledge and engagement platform built around four pillars: Learn. Participate. Connect. Grow.\n\nStarting with pharmacy and designed to expand thoughtfully across professional communities over time, QUIZARE brings authored challenges, independent review, and timed participation into one focused environment.\n\nExplore QUIZARE at quizare.ai.studio.',
      xPost:
        'Every great discovery begins with a question. Introducing QUIZARE — a professional knowledge & engagement platform starting with pharmacy. Learn. Participate. Connect. Grow. quizare.ai.studio',
      instagramReels:
        'Knowledge should do more than sit on a page. It should challenge us, sharpen us, and connect us.\n\nMeet QUIZARE — starting with pharmacy, built for active participation and peer growth.\n\nLearn. Participate. Connect. Grow.\nquizare.ai.studio',
      youtubeDescription:
        'QUIZARE — Film 01: A New Era of Knowledge (Official Global Introduction)\n\nQUIZARE is a professional knowledge and engagement platform designed to turn study into structured, active participation. Starting with pharmacy and built to expand across professions over time.\n\nVisit: https://quizare.ai.studio\nTagline: LEARN. PARTICIPATE. CONNECT. GROW.',
    },
  },
  {
    id: 'film-02-inside-quizare',
    number: '02',
    slug: 'film-02-inside-quizare',
    title: 'Inside QUIZARE',
    subtitle: 'Product Workflow Walkthrough & Architecture',
    durationSec: 120,
    fps: 24,
    video1080Url: '/campaigns/quizare/films/film-02-inside-quizare-1080p.mp4',
    video4kUrl: '/campaigns/quizare/films/film-02-inside-quizare-4k.mp4',
    subtitlesVttUrl: '/campaigns/quizare/subtitles/film-02-inside-quizare.vtt',
    subtitlesSrtUrl: '/campaigns/quizare/subtitles/film-02-inside-quizare.srt',
    endCardUrl: '/campaigns/quizare/endcards/quizare-endcard-film-02-4k.png',
    qaContactSheetUrl: '/campaigns/quizare/qa/film-02-inside-quizare-contact-sheet.jpg',
    posterUrl: '/campaigns/quizare/quizare-repo-assets/Screenshot_20261228_234754_Chrome_acda3d19.jpg',
    scoreProfile: {
      bpm: 104,
      key: 'F Major / D Minor',
      character: 'Modern, precise marimba and plucked pulse with subtle tactile UI clicks, synchronized countdown ticks, and clean harmonic resolution.',
      voiceDirection: 'Clear, confident contemporary technology keynote narrator — crisp, articulate, and intelligent without rushing.',
    },
    cues: [
      { id: 'f2_01', startSec: 1.8, timecode: '00:01', text: 'Meet QUIZARE.' },
      { id: 'f2_02', startSec: 5.2, timecode: '00:05', text: 'A professional knowledge and engagement platform designed to make participation structured, fair, and meaningful.' },
      { id: 'f2_03', startSec: 14.5, timecode: '00:14', text: 'Begin by discovering available knowledge challenges in your community, starting with pharmacy.' },
      { id: 'f2_04', startSec: 23.5, timecode: '00:23', text: 'Open any challenge to examine its focus, question count, timing structure, and clear participation rules before you enter.' },
      { id: 'f2_05', startSec: 34.5, timecode: '00:34', text: 'Knowledge practitioners can also build challenges of their own — crafting structured questions, options, and pacing inside the creator workspace.' },
      { id: 'f2_06', startSec: 46.8, timecode: '00:46', text: 'Quality matters. Before a challenge is published, questions pass through an independent review process designed to protect accuracy and integrity.' },
      { id: 'f2_07', startSec: 59.5, timecode: '00:59', text: 'When it is time to participate, distractions step aside. The sitting is focused, responsive, and timed by the server.' },
      { id: 'f2_08', startSec: 71.0, timecode: '01:11', text: 'Read carefully. Think clearly. Make every second count.' },
      { id: 'f2_09', startSec: 81.2, timecode: '01:21', text: 'Once complete, results are calculated through trusted, server-authoritative scoring — resolving into verified final standings you can rely on.' },
      { id: 'f2_10', startSec: 93.2, timecode: '01:33', text: 'And your journey does not end after a single sitting. Revisit your dashboard, review your participation history, and switch effortlessly between light and dark themes.' },
      { id: 'f2_11', startSec: 106.0, timecode: '01:46', text: 'From discovery to creation, from independent review to verified standings — QUIZARE brings serious knowledge engagement into one place.' },
      { id: 'f2_12', startSec: 114.2, timecode: '01:54', text: 'Learn. Participate. Connect. Grow.' },
    ],
    storyboard: [
      {
        act: 'Chapter 01 · Landing & Discovery',
        timeRange: '00:00 – 00:23',
        visualDirection: 'First-party mobile landing capture opens the film; the desktop Discovery catalog is an illustrative reconstruction of the documented Pharmacy challenge-discovery workflow.',
        cameraAndMotion: 'Crisp hardware-framed UI stage with subtle specular bevel and gentle pan.',
        audioAndSfx: 'Marimba pulse at 104 BPM + soft navigation click.',
      },
      {
        act: 'Chapter 02 · Challenge Inspection',
        timeRange: '00:23 – 00:34',
        visualDirection: 'Quiz Details screen highlighting focus area, question count, per-question pacing, and transparent rules prior to entry.',
        cameraAndMotion: 'Guided spotlight callouts over structured metadata cards.',
        audioAndSfx: 'Plucked acoustic accent + gentle UI confirmation tap.',
      },
      {
        act: 'Chapter 03 · Creator Workspace',
        timeRange: '00:34 – 00:46',
        visualDirection: 'Practitioner drafting studio plate paired with QUIZARE Creator Workspace question, options, and pacing controls.',
        cameraAndMotion: 'Split-stage editorial frame moving cleanly into focused authoring canvas.',
        audioAndSfx: 'Steady rhythmic groove underscoring deliberate authorship.',
      },
      {
        act: 'Chapter 04 · Independent Review',
        timeRange: '00:46 – 00:59',
        visualDirection: 'Moderation & Independent Review workflow verifying accuracy, clarity, and integrity before publication.',
        cameraAndMotion: 'Measured status transition from Submitted -> Under Review -> Approved.',
        audioAndSfx: 'Harmonic verification chime on review approval.',
      },
      {
        act: 'Chapter 05 · Focused Live Sitting',
        timeRange: '00:59 – 01:21',
        visualDirection: 'Distraction-free Trusted Live Arena with server-timed countdown, clinical pharmacology prompt, and clean answer selection.',
        cameraAndMotion: 'Tight focus zoom onto question card and tabular monospace timer.',
        audioAndSfx: 'Precision clock ticks synchronized to on-screen countdown seconds.',
      },
      {
        act: 'Chapter 06 · Verified Standings & Themes',
        timeRange: '01:21 – 01:46',
        visualDirection: 'Server-authoritative final standings leaderboard, personal participation dashboard, and effortless dark/light theme wipe.',
        cameraAndMotion: 'Crisp diagonal wipe revealing Editorial Cream light theme beside Obsidian Pine dark mode.',
        audioAndSfx: 'Clean chord lift + tactile theme-switch cue.',
      },
      {
        act: 'Chapter 07 · Summary End Card',
        timeRange: '01:46 – 02:00',
        visualDirection: 'Full workflow summary leading into 4K QUIZARE brand lockup and quizare.ai.studio.',
        cameraAndMotion: 'Smooth deceleration into crisp end card hold.',
        audioAndSfx: 'Resolved F Major cadence with natural studio tail.',
      },
    ],
    social: {
      shortDescription:
        'Step inside QUIZARE — from discovering pharmacy challenges and crafting questions in the creator workspace to independent review, server-timed sittings, and verified standings.',
      linkedin:
        'How do you design a knowledge platform built for seriousness, fairness, and trust?\n\nTake a two-minute look inside QUIZARE:\n1. Discover structured challenges starting with pharmacy.\n2. Inspect clear focus areas, question counts, and rules before entering.\n3. Author challenges in the Creator Workspace.\n4. Protect quality through independent pre-publication review.\n5. Participate in distraction-free, server-timed sittings with verified final standings.\n6. Track participation history across light and dark themes.\n\nExplore the platform at quizare.ai.studio.',
      xPost:
        'Inside QUIZARE: Challenge discovery, creator workspace, independent question review, server-timed live sittings, and verified standings — starting with pharmacy. Watch the walkthrough & visit quizare.ai.studio.',
      instagramReels:
        'Clean workflow. Independent review. Server-timed precision.\n\nTake a guided look inside QUIZARE — built to make serious professional knowledge engagement structured and rewarding.\n\nquizare.ai.studio',
      youtubeDescription:
        'QUIZARE — Film 02: Inside QUIZARE (Official Product Walkthrough)\n\nExplore the real QUIZARE experience: Discovery, Challenge Details, Creator Workspace, Independent Review, Trusted Live Sitting, Server-Authoritative Standings, and Personal Dashboard with Light & Dark themes.\n\nVisit: https://quizare.ai.studio',
    },
  },
  {
    id: 'film-03-your-knowledge-your-moment',
    number: '03',
    slug: 'film-03-your-knowledge-your-moment',
    title: 'Your Knowledge. Your Moment.',
    subtitle: 'Anthem Film & Global Invitation',
    durationSec: 120,
    fps: 24,
    video1080Url: '/campaigns/quizare/films/film-03-your-knowledge-your-moment-1080p.mp4',
    video4kUrl: '/campaigns/quizare/films/film-03-your-knowledge-your-moment-4k.mp4',
    subtitlesVttUrl: '/campaigns/quizare/subtitles/film-03-your-knowledge-your-moment.vtt',
    subtitlesSrtUrl: '/campaigns/quizare/subtitles/film-03-your-knowledge-your-moment.srt',
    endCardUrl: '/campaigns/quizare/endcards/quizare-endcard-film-03-4k.png',
    qaContactSheetUrl: '/campaigns/quizare/qa/film-03-your-knowledge-your-moment-contact-sheet.jpg',
    posterUrl: '/campaigns/quizare/assets/quizare_f3_student_preparation_1798543308589.jpg',
    scoreProfile: {
      bpm: 116,
      key: 'A Minor -> C Major',
      character: 'Rhythmic driving pulse, warm determined bass, rising tension under the countdown, and an exhilarating anthemic resolution.',
      voiceDirection: 'Energetic, inspiring, confident cinema launch narrator — crisp momentum, human warmth, and rising conviction.',
    },
    cues: [
      { id: 'f3_01', startSec: 2.0, timecode: '00:02', text: 'You have spent years learning.' },
      { id: 'f3_02', startSec: 6.2, timecode: '00:06', text: 'Reading late into the evening. Practising. Asking harder questions. Searching for sharper answers.' },
      { id: 'f3_03', startSec: 16.5, timecode: '00:16', text: 'You talk through ideas with peers who push you to think deeper.' },
      { id: 'f3_04', startSec: 24.5, timecode: '00:24', text: 'Yet there is something unmistakably different about putting your knowledge to the test.' },
      { id: 'f3_05', startSec: 33.2, timecode: '00:33', text: 'That moment when the clock begins. When the question appears. When only your understanding can answer.' },
      { id: 'f3_06', startSec: 44.5, timecode: '00:44', text: 'No shortcuts. No assumptions. Just what you know, what you grasp, and what you are ready to master next.' },
      { id: 'f3_07', startSec: 55.8, timecode: '00:55', text: 'With QUIZARE, preparation turns into participation.' },
      { id: 'f3_08', startSec: 62.5, timecode: '01:02', text: 'Step into independently reviewed challenges. Author questions that elevate your peers. Measure your progress on a trusted record.' },
      { id: 'f3_09', startSec: 74.8, timecode: '01:14', text: 'Every countdown sharpens your focus. Every standing reflects earned effort. Every challenge is a chance to discover something new.' },
      { id: 'f3_10', startSec: 87.5, timecode: '01:27', text: 'Beginning with pharmacy, and building toward a wider community connected by curiosity and rigour.' },
      { id: 'f3_11', startSec: 96.5, timecode: '01:36', text: 'Your knowledge matters. Now give it a place to participate.' },
      { id: 'f3_12', startSec: 103.5, timecode: '01:43', text: 'QUIZARE. Learn. Participate. Connect. Grow.' },
      { id: 'f3_13', startSec: 111.2, timecode: '01:51', text: 'Your knowledge. Your moment. Begin at quizare.ai.studio.' },
    ],
    storyboard: [
      {
        act: 'Act 1 · Evening Preparation',
        timeRange: '00:00 – 00:16',
        visualDirection: 'Intimate cinematic study portrait of evening preparation bathed in warm tungsten desk light.',
        cameraAndMotion: 'Deliberate push-in with balanced editorial typography.',
        audioAndSfx: 'Determined bass pulse enters in A Minor at 116 BPM.',
      },
      {
        act: 'Act 2 · Peer Rigour & Dialogue',
        timeRange: '00:16 – 00:32',
        visualDirection: 'Young African professionals and students debating clinical ideas with energy and mutual respect.',
        cameraAndMotion: 'Dynamic framing cut with clean kinetic statement lockups.',
        audioAndSfx: 'Percussive rhythmic layer lifts momentum.',
      },
      {
        act: 'Act 3 · The Countdown Moment',
        timeRange: '00:32 – 00:55',
        visualDirection: 'High-focus transition into the live QUIZARE arena countdown — clock ticking, crisp question typography, zero shortcuts.',
        cameraAndMotion: 'Rhythmic micro-cuts synchronized to countdown cadence.',
        audioAndSfx: 'Taut clock ticks + rising filtered synth tension.',
      },
      {
        act: 'Act 4 · Preparation Into Participation',
        timeRange: '00:55 – 01:26',
        visualDirection: 'Fast-paced showcase of reviewed challenges, question authoring, and verified standings records.',
        cameraAndMotion: 'Crisp kinetic UI montage balanced with human portraiture.',
        audioAndSfx: 'Modulation from A Minor into triumphant C Major chorus.',
      },
      {
        act: 'Act 5 · Community Horizon',
        timeRange: '01:26 – 01:43',
        visualDirection: 'Architectural sunlit hall plate anchoring Pharmacy today and wider curiosity-driven communities ahead.',
        cameraAndMotion: 'Expansive steady climb toward center-safe hero statement.',
        audioAndSfx: 'Anthemic harmonic crest with wide stereo sheen.',
      },
      {
        act: 'Act 6 · Global Invitation End Card',
        timeRange: '01:43 – 02:00',
        visualDirection: '4K QUIZARE finale card: "Your Knowledge. Your Moment." · LEARN. PARTICIPATE. CONNECT. GROW. · quizare.ai.studio.',
        cameraAndMotion: 'Confident hold for platform invitation.',
        audioAndSfx: 'Clean resonant final impact and warm decay.',
      },
    ],
    social: {
      shortDescription:
        'An anthem for learners and professionals ready to turn years of quiet preparation into active participation. Starting with pharmacy on QUIZARE.',
      linkedin:
        'You have spent years studying, practising, and asking harder questions.\n\nThere is something unmistakably different about stepping into the moment when the clock starts and only your understanding can answer.\n\nWith QUIZARE, preparation turns into participation — independently reviewed challenges, peer question authorship, and trusted standings starting with pharmacy.\n\nYour knowledge. Your moment. Begin at quizare.ai.studio.',
      xPost:
        'Years of preparation deserve a place to participate. Step into independently reviewed, server-timed challenges on QUIZARE — starting with pharmacy. Your knowledge. Your moment. quizare.ai.studio',
      instagramReels:
        'Late nights. Sharp questions. Peer conversations that push you deeper.\n\nWhen the clock starts, only your understanding answers.\n\nQUIZARE — Learn. Participate. Connect. Grow.\nBegin at quizare.ai.studio',
      youtubeDescription:
        'QUIZARE — Film 03: Your Knowledge. Your Moment. (Official Anthem Film)\n\nTurn preparation into active participation. Step into independently reviewed challenges, author questions for your peers, and track your growth on QUIZARE — beginning with pharmacy.\n\nBegin at https://quizare.ai.studio',
    },
  },
];

export const QUIZARE_CAMPAIGN_ASSETS: QuizareCampaignAsset[] = [
  {
    id: 'plate-f1-curiosity',
    title: 'Focused Curiosity — Evening Study Portrait',
    category: 'Original Campaign Plate',
    path: '/campaigns/quizare/assets/quizare_f1_focused_curiosity_1798543305959.jpg',
    resolution: '1376 × 768',
    usage: 'Film 01 Act 2 (Human Curiosity)',
    provenance: 'AI-generated campaign still created specifically for QUIZARE; provider terms and commercial-use clearance must be verified before paid distribution.',
  },
  {
    id: 'plate-f1-community',
    title: 'Pharmacy & Clinical Community Learning',
    category: 'Original Campaign Plate',
    path: '/campaigns/quizare/assets/quizare_f1_community_learning_1798543307048.jpg',
    resolution: '1376 × 768',
    usage: 'Film 01 Act 2–3 (Peer Knowledge Exchange)',
    provenance: 'AI-generated campaign still created specifically for QUIZARE; provider terms and commercial-use clearance must be verified before paid distribution.',
  },
  {
    id: 'plate-f2-creator',
    title: 'Knowledge Practitioner Creator Studio',
    category: 'Original Campaign Plate',
    path: '/campaigns/quizare/assets/quizare_f2_creator_review_studio_1798543307013.jpg',
    resolution: '1376 × 768',
    usage: 'Film 02 Chapter 03 (Creator Workspace & Review)',
    provenance: 'AI-generated campaign still created specifically for QUIZARE; provider terms and commercial-use clearance must be verified before paid distribution.',
  },
  {
    id: 'plate-f3-prep',
    title: 'Student Preparation — Warm Tungsten Focus',
    category: 'Original Campaign Plate',
    path: '/campaigns/quizare/assets/quizare_f3_student_preparation_1798543308589.jpg',
    resolution: '1376 × 768',
    usage: 'Film 03 Act 1 (Years of Learning)',
    provenance: 'AI-generated campaign still created specifically for QUIZARE; provider terms and commercial-use clearance must be verified before paid distribution.',
  },
  {
    id: 'plate-f3-peers',
    title: 'Young African Professionals Discussing Ideas',
    category: 'Original Campaign Plate',
    path: '/campaigns/quizare/assets/quizare_f3_friends_discussing_1798543310258.jpg',
    resolution: '1376 × 768',
    usage: 'Film 03 Act 2 (Peer Dialogue & Energy)',
    provenance: 'AI-generated campaign still created specifically for QUIZARE; provider terms and commercial-use clearance must be verified before paid distribution.',
  },
  {
    id: 'plate-finale',
    title: 'Architectural Knowledge Hall Finale',
    category: 'Original Campaign Plate',
    path: '/campaigns/quizare/assets/quizare_campaign_architectural_finale_1798543309531.jpg',
    resolution: '1376 × 768',
    usage: 'Film 01 Act 5 & Film 03 Act 5 (Brand Horizon)',
    provenance: 'AI-generated campaign still created specifically for QUIZARE; provider terms and commercial-use clearance must be verified before paid distribution.',
  },
  {
    id: 'repo-home-capture',
    title: 'Verified QUIZARE Home Screen Capture',
    category: 'First-Party QUIZARE Product Screen',
    path: '/campaigns/quizare/quizare-repo-assets/Screenshot_20261228_234754_Chrome_acda3d19.jpg',
    resolution: 'First-party capture',
    usage: 'Film 02 Chapter 01 (Verified URL & Brand Header)',
    provenance: 'First-party capture from github.com/maxxmitchy/quizare.',
  },
  {
    id: 'repo-hero-arena',
    title: 'QUIZARE Arena Hero Artwork',
    category: 'First-Party QUIZARE Product Screen',
    path: '/campaigns/quizare/quizare-repo-assets/hero_quiz_arena_1795386449040.jpg',
    resolution: 'First-party artwork',
    usage: 'Film 01 & Film 02 Product Stage Accent',
    provenance: 'First-party repository asset from github.com/maxxmitchy/quizare.',
  },
  {
    id: 'repo-medical-cover',
    title: 'Medical & Pharmacy Track Cover',
    category: 'First-Party QUIZARE Product Screen',
    path: '/campaigns/quizare/quizare-repo-assets/cover_medical_sciences_1795386447934.jpg',
    resolution: 'First-party cover',
    usage: 'Film 02 Discovery & Pharmacy Challenge Cards',
    provenance: 'First-party repository asset from github.com/maxxmitchy/quizare.',
  },
  {
    id: 'endcard-master',
    title: 'Master Campaign 4K End Card',
    category: '4K End Card',
    path: '/campaigns/quizare/endcards/quizare-endcard-master-4k.png',
    resolution: '3840 × 2160 PNG',
    usage: 'Master campaign global closing slate',
    provenance: 'Rendered natively at 4K UHD from QUIZARE design system tokens.',
  },
];

export const QUIZARE_ENDCARDS = [
  {
    id: 'master',
    label: 'Campaign Master Slate',
    resolution: '3840 × 2160 PNG',
    path: '/campaigns/quizare/endcards/quizare-endcard-master-4k.png',
  },
  {
    id: 'film-01',
    label: 'Film 01 · A New Era of Knowledge',
    resolution: '3840 × 2160 PNG',
    path: '/campaigns/quizare/endcards/quizare-endcard-film-01-4k.png',
  },
  {
    id: 'film-02',
    label: 'Film 02 · Inside QUIZARE',
    resolution: '3840 × 2160 PNG',
    path: '/campaigns/quizare/endcards/quizare-endcard-film-02-4k.png',
  },
  {
    id: 'film-03',
    label: 'Film 03 · Your Knowledge. Your Moment.',
    resolution: '3840 × 2160 PNG',
    path: '/campaigns/quizare/endcards/quizare-endcard-film-03-4k.png',
  },
] as const;
