# QUIZARE Three-Film Campaign — Production Runbook

## Current status

The repository contains the creative bible, storyboards, campaign plates, first-party product references, 4K end cards, sampled contact sheets, subtitle drafts, procedural score composer and browser/FFmpeg renderer. The six final MP4 exports and final audio masters are **not yet present**. The screening room deliberately reports an unavailable MP4 rather than presenting a broken player as a finished film.

## Product-truth boundary

- The first-party mobile landing capture and the first-party three-pillar image are real QUIZARE assets copied from `maxxmitchy/quizare`.
- Film 02's other desktop UI scenes are art-directed illustrative reconstructions of documented workflows. They are not direct screen recordings of the live application; example challenge data and standings are illustrative.
- Before paid media or a strict product-demo claim, replace the illustrative desktop scenes with verified recordings of the live app, or retain a clear on-screen “Illustrative interface” disclosure.
- AI-generated campaign plates were created for this campaign. Retain their generation provenance and confirm provider terms before commercial distribution.
- Do not imply accredited CPD, licensing, live real-money payouts, active payment functionality, or invented platform statistics.

## Prerequisites

- Node.js version declared by the repository and `npm ci` completed.
- FFmpeg and FFprobe available on `PATH`.
- Chromium installed for the repository's locked Playwright version (`npx playwright install chromium`).
- A consistent narration voice and the approved final narration text for each film.

The renderer resolves Chromium from Playwright first, then scans `PLAYWRIGHT_BROWSERS_PATH` and `/ms-playwright`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if the browser is installed in a non-standard location.

## Build the audio masters

The voiceover generator supports either:

1. Gemini TTS, when `GEMINI_API_KEY` is configured; or
2. Imported voiceover files, which avoids a dependency on a Gemini API key.

For imported narration, place one complete narration file per film in `.tmp-quizare-audio/imported/` using one of these names and extensions:

- `film-01-a-new-era-of-knowledge.wav` (or `.mp3` / `.m4a`)
- `film-02-inside-quizare.wav` (or `.mp3` / `.m4a`)
- `film-03-your-knowledge-your-moment.wav` (or `.mp3` / `.m4a`)

Keep the same narrator identity and consistent recording quality across the three films. Use natural pauses between paragraphs/cues. Imported files are converted to clean 48 kHz mono WAV working masters; the audio script aligns the spoken segments to the approved cue timeline and writes editable SRT/VTT subtitles.

```bash
npm run campaign:audio
npm run campaign:score
```

The score composer creates original procedural stereo music, ducks it under narration, and writes 48 kHz stereo WAV masters targeting -14 LUFS. Confirm the voiceover and subtitle timing manually before rendering.

## Render visual masters

The renderer samples the stage at 12 fps and uses FFmpeg frame interpolation to produce 24 fps CFR output. The master is captured natively at device scale factor 2 (3840×2160). The 1080p delivery file is then downscaled from that 4K master with Lanczos, ensuring exact visual and timing parity without a second browser render.

```bash
# Regenerate 4K end cards and 12-frame sampled contact sheets
npm run campaign:qa

# Render all three native 4K masters and matching 1080p delivery files
npm run campaign:render:4k

# If 4K masters already exist, regenerate only the 1080p delivery files
npm run campaign:render:1080
```

The renderer supports resumable per-film phases. For example:

```bash
node scripts/quizare-campaign/render-films.mjs 01 seg01 --pixel-ratio=2
node scripts/quizare-campaign/render-films.mjs 01 seg23 --pixel-ratio=2
node scripts/quizare-campaign/render-films.mjs 01 mux --pixel-ratio=2
```

The same segment phases can still be used with `--pixel-ratio=1` for a native 1080p preview render, but the release 1080p deliverables should be downscaled from the native 4K masters. Do not run overlapping render processes against the same segment cache.

## Verify before delivery

```bash
npm run campaign:verify
npm run campaign:verify -- --require-exports
```

The default verification checks all three 120-second/24-fps manifests, subtitle timecodes, posters, 4K end cards and sampled QA sheets. It reports missing MP4s as pending. `--require-exports` makes missing MP4s a release-blocking failure. When exports exist, FFprobe verifies H.264, exact dimensions, 24 fps, 120-second duration, AAC, 48 kHz and stereo channels.

Final human QA must additionally inspect the full-length 1080p and 4K exports, audio loudness and narration clarity, subtitle sync, transitions, typography, all product claims and the complete Film 02 interface for fidelity. A 12-frame contact sheet is a sampling aid, not complete frame-by-frame certification.

## Output locations

- End cards: `public/campaigns/quizare/endcards/`
- Sample contact sheets: `public/campaigns/quizare/qa/`
- Final MP4s: `public/campaigns/quizare/films/`
- Working audio and segment caches: `.tmp-quizare-audio/` and `.tmp-quizare-segments/` (do not commit these working directories)
- Editable subtitles: `public/campaigns/quizare/subtitles/`

The screening-room UI points to the MP4 paths in `src/data/quizareCampaign.ts`. Only mark the campaign complete after the exports exist, pass `campaign:verify -- --require-exports`, and pass human review.
