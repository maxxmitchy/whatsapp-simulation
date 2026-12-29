# QUIZARE — Brand Motion Treatment, Sound Design, Asset Provenance & Social Kit

---

## 1. Brand Motion Treatment & Visual Identity System

### Core Palette (Audited Directly from `maxxmitchy/quizare/src/index.css`)

| Token | Hex | Role in Campaign |
| :--- | :--- | :--- |
| `--quizare-canvas-ink` | `#0b100e` | Deep Obsidian master cinema canvas & theatrical shadows |
| `--quizare-brand-deepest` | `#0d1b17` | Primary architectural dark-forest surface |
| `--quizare-brand-ink` | `#172d29` | Signature QUIZARE botanical slate container & light-theme ink |
| `--quizare-brand-mid` | `#203c33` | Elevated UI panels & subtle architectural depth |
| `--quizare-accent-ink` | `#f3b76b` | Burnished warm gold focal accent (brand emblem, key emphasis words, primary CTA) |
| `--quizare-accent-hover` | `#f8c987` | Countdown alert highlight & specular gold accent |
| `--quizare-canvas-warm` | `#f7f7f3` | Warm Limestone light-theme canvas (demonstrated in Film 02 dual-theme wipe) |
| `--quizare-text-on-ink` | `#f4f1e9` | Warm Ivory primary display typography on dark surfaces |
| Verification Accent | `#34d399` | Independent reviewer sign-off & server-authoritative verification markers |

### Typography Hierarchy
- **Display & Brand Wordmark:** `Plus Jakarta Sans` (Weights 500, 600, 700). Tight editorial tracking (`-0.028em`) for headlines; poised architectural wide tracking (`0.16em`) for the uppercase **QUIZARE** wordmark.
- **Body & Supporting Copy:** `DM Sans` (Weights 400, 500, 600). Generous line-height (`1.5–1.6`) with disciplined negative space.
- **Timers, Standings & Verification Metadata:** `JetBrains Mono` with `font-variant-numeric: tabular-nums` so countdown clocks (`00:15` → `00:01`) and standing tables hold rock-steady vertical alignment.

### Brand Mark, Primary Reveal & Placement System
- **Architectural Precision Ring (`Q` Emblem):** Derived from QUIZARE's concentric ring motif in `HomeView.tsx`. An outer warm-gold precision ring (`#f3b76b`) and inner ivory aperture ring draw in sequentially via SVG `stroke-dashoffset` over `3.2 seconds`, anchored by a centered focal point and diagonal index mark. Never stretched, skewed, or altered.
- **Brand Name Spelling:** Always strictly **QUIZARE**.
- **Corner Lockup System:** During middle narrative acts, a subtle 26px emblem + wide-tracked `QUIZARE` wordmark rests cleanly at `(64px, 46px)` inside title-safe bounds, fading out smoothly before every primary brand reveal and end card.
- **9:16 Vertical Adaptation Safety:** All focal emblems, primary display headlines, countdown rings, and final CTAs sit centered within the central 9:16 corridor (`608×1080` core zone inside `1920×1080`) so vertical social cuts preserve 100% of core messaging without text clipping.
- **High-Resolution 4K End Cards (`3840×2160` PNG):**
  - `public/campaigns/quizare/endcards/quizare-endcard-film-01-4k.png`
  - `public/campaigns/quizare/endcards/quizare-endcard-film-02-4k.png`
  - `public/campaigns/quizare/endcards/quizare-endcard-film-03-4k.png`
  - `public/campaigns/quizare/endcards/quizare-endcard-master-4k.png`

---

## 2. Music & Sound Design Architecture

All three films share a unified broadcast engineering standard: **48 kHz stereo PCM mixing, AAC 256 kbps delivery, EBU R128 `-14 LUFS` integrated loudness (`-1.5 dBTP` true peak ceiling)**, with **lookahead automated music ducking (`-7.1 dB`, 240 ms cosine attack, 420 ms release)** anchored to the exact millisecond timestamps of every spoken narration phrase so dialogue stays effortless and crystal clear.

### Voiceover Performance & Chain
- **Consistent Campaign Voice:** Single warm, poised, articulate English narrator (`Charon`, synthesized via Gemini 3.8 Flash TTS in cohesive single-take film passes for natural phrasing and consistent vocal timbre across the trilogy).
- **Vocal Mastering Chain:** 75 Hz high-pass rumble cut, +2.4 dB clarity presence shelf at 2.7 kHz, +1.2 dB chest warmth at 180 Hz, gentle 2.8:1 broadcast compression, and transparent peak limiting.

### Three Complementary Original Musical Scores (100% Original, Royalty-Free)
1. **Film 01 — A New Era of Knowledge (`72 BPM`, D Major / B Minor):**
   - *0–15s:* Intimate solo felt piano + airy dark studio atmosphere + crystalline harmonic opening shimmer (`1.5s`).
   - *15–52s:* Bowed cello bass joins with warm Bm9 → Gmaj7 → Dmaj9 → Aadd9 ensemble pads.
   - *52–82s:* Subtle polyrhythmic muted pluck and heartbeat pulse rise into a 4.2-second shimmer swell (`78.2s`).
   - *82–120s:* Sweeping orchestral-electronic bloom on the `QUIZARE` reveal (`82.4s`), resolving cleanly on a lingering Dmaj9 felt piano chord (`111.5s`) into clean silence.
2. **Film 02 — Inside QUIZARE (`104 BPM`, F Major / D Minor):**
   - *0–58s:* Crisp modern marimba/plucked groove + clean warm bassline + subtle double-tap tactile UI transition clicks synced to screen reveals (`14.2s`, `23.0s`, `34.0s`, `46.5s`, `93.0s`).
   - *54.5s:* Harmonic emerald verification chime synced to **Independent Review Approved**.
   - *64–78s:* Precision 1-second **Server Countdown Ticks** synced 1-to-1 with the visual Live Arena countdown ring, rising subtly in pitch during the final 5 seconds.
   - *81.4s:* Crisp ascending verification chime as **Server-Authoritative Final Standings** resolve.
3. **Film 03 — Your Knowledge. Your Moment. (`116 BPM`, A Minor → C Major lift):**
   - *0–22s:* Focused felt piano and warm cello beneath late-night preparation.
   - *22–55s:* Energetic rhythmic groove, driving stereo arpeggios, and synchronized countdown pulses (`33–43s`).
   - *55–96s:* Uplifting harmonic expansion across participation montage and second countdown climax (`74–82s`).
   - *96–120s:* Full-spectrum anthemic chord swell resolving cleanly on *"Your knowledge. Your moment."* and `quizare.ai.studio`.

---

## 3. Original Generated Assets, Provenance & Commercial Licensing Ledger

### A. Original Commercial Photographic Plates Created for This Campaign (100% Original)
All six primary cinematic plates were newly created exclusively for the QUIZARE Global Product Introduction Campaign with zero third-party stock footage dependencies:

| Asset Filename | Aspect / Resolution | Films Used | Subject & Creative Role | Provenance & Commercial Status |
| :--- | :--- | :--- | :--- | :--- |
| `quizare_f1_focused_curiosity_1798543305959.jpg` | 16:9 (`1376×768`) | Film 01, Film 03 | Poised West African female clinical pharmacist in architectural dawn study | Original campaign generation (AI Studio) — cleared for campaign delivery |
| `quizare_f1_community_learning_1798543307048.jpg` | 16:9 (`1376×768`) | Film 01, Film 03 | Diverse young African professionals & students in sunlit limestone symposium hall | Original campaign generation (AI Studio) — cleared for campaign delivery |
| `quizare_f2_creator_review_studio_1798543307013.jpg` | 16:9 (`1376×768`) | Film 01, Film 02, Film 03 | Two African healthcare professionals reviewing structured binders across glass partition | Original campaign generation (AI Studio) — cleared for campaign delivery |
| `quizare_f3_student_preparation_1798543308589.jpg` | 16:9 (`1376×768`) | Film 01, Film 03 | Determined young African pharmacy student studying at dusk under brass lamp | Original campaign generation (AI Studio) — cleared for campaign delivery |
| `quizare_f3_friends_discussing_1798543310258.jpg` | 16:9 (`1376×768`) | Film 03 | Three diverse young African professionals & students animatedly discussing a question | Original campaign generation (AI Studio) — cleared for campaign delivery |
| `quizare_campaign_architectural_finale_1798543309531.jpg` | 16:9 (`1376×768`) | Film 01, Film 02, Film 03, 4K End Cards | Monumental travertine, dark slate & emerald-glass dawn atrium for brand reveal | Original campaign generation (AI Studio) — cleared for campaign delivery |

### B. First-Party QUIZARE Application Assets Audited from `maxxmitchy/quizare`

| Source Path in `maxxmitchy/quizare` | Role in Campaign | Provenance |
| :--- | :--- | :--- |
| `public/assets/aistudio/Screenshot_20261228_234754_Chrome_acda3d19.jpg` | Live production mobile capture in Film 02 smartphone chassis (also verifies `quizare.ai.studio`) | First-party product capture from `maxxmitchy/quizare` |
| `public/assets/aistudio/image_c57366f9.png` | Authentic 3-pillar bar (`Timed sittings · Independent review · Verified rankings`) in Film 02 | First-party product capture from `maxxmitchy/quizare` |
| `src/assets/images/hero_quiz_arena_1795386449040.jpg` | Sculptural brushed-steel & glass prism study in Film 01 & Film 03 | First-party asset from `maxxmitchy/quizare` |
| `src/assets/images/cover_medical_sciences_1795386447934.jpg` | Pharmacy / Medical Sciences visual card in Film 01 & Film 02 | First-party asset from `maxxmitchy/quizare` |
| `src/assets/images/cover_tech_computing_1795386448750.jpg` | Conceptual future-horizon card (explicitly labeled *Future Horizon · Conceptual*) in Film 01 | First-party asset from `maxxmitchy/quizare` |
| `src/assets/images/cover_economics_policy_1795386448920.jpg` | Conceptual future-horizon card (explicitly labeled *Future Horizon · Conceptual*) in Film 01 | First-party asset from `maxxmitchy/quizare` |

### C. Rights Exclusion Confirmation (`story-06`)
- **Zero assets** from `public/assets/motion/showcases/story-06/` (`gallery-keyart.jpg`, `act1-split-desks.jpg`, `act2-creator-studio.jpg`, `act4-reviewer-desk.jpg`, `act6-verified-stage.jpg`) were used in any rendered film, end card, or commercial deliverable. They were inspected strictly as tonal inspiration only, respecting their non-commercial showcase boundary.

### D. Audio & Typography Provenance
- **Voiceover:** Synthesized originally for this campaign via Gemini 3.8 Flash TTS (`scripts/quizare-campaign/generate-audio-and-subtitles.mjs`).
- **Musical Scores & SFX:** 100% original procedural studio synthesis (`scripts/quizare-campaign/compose-scores.mjs`) — zero copyrighted recordings or third-party loops.
- **Typography:** `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono` (SIL Open Font License 1.1 — commercial broadcast and digital use permitted).

---

## 4. Short Descriptions & Social Media Captions

### Film 01 — A New Era of Knowledge
- **Short Description (YouTube / Landing Page):**
  > Every great discovery begins with a question. Introducing QUIZARE — a professional knowledge and engagement platform built around learning, participation, connection, and growth. Starting with pharmacy and designed to expand across professional communities.
- **LinkedIn Caption:**
  > Knowledge should be more than something we quietly read, memorise, and leave behind. It should challenge us, sharpen us, and connect us.
  >
  > Meet **QUIZARE** — a professional knowledge and engagement platform where structured challenges, independent review, and timed participation turn curiosity into meaningful growth. Starting with pharmacy, and built to expand across professions.
  >
  > LEARN. PARTICIPATE. CONNECT. GROW.
  > Explore more at quizare.ai.studio
- **X / Instagram Caption:**
  > Every great discovery begins with a question.
  > Introducing QUIZARE — where learning becomes participation. Starting with pharmacy, built to expand across professions.
  > LEARN. PARTICIPATE. CONNECT. GROW. → quizare.ai.studio

### Film 02 — Inside QUIZARE
- **Short Description (YouTube / Product Page):**
  > Step inside QUIZARE. See how professionals discover independently reviewed pharmacy challenges, author structured question sets, participate in focused server-clocked sittings, and build a verified record of their participation — in both light and dark themes.
- **LinkedIn Caption:**
  > Serious knowledge engagement deserves serious architecture.
  >
  > Go inside **QUIZARE** to see the real end-to-end journey:
  > 1. Discover structured challenges starting with the pharmacy community
  > 2. Author question sets with clear options, rationales, and pacing
  > 3. Independent question review before publication
  > 4. Focused, server-clocked sittings and verified final standings
  > 5. Personal participation history across responsive light and dark themes
  >
  > LEARN. PARTICIPATE. CONNECT. GROW.
  > Experience the platform at quizare.ai.studio
- **X / Instagram Caption:**
  > Discover. Create. Review. Participate.
  > Take a two-minute tour inside QUIZARE — timed sittings, independent question review, and server-authoritative standings in one focused platform.
  > quizare.ai.studio

### Film 03 — Your Knowledge. Your Moment.
- **Short Description (YouTube / Launch Campaign):**
  > You have spent years learning, practising, and asking harder questions. Now give your knowledge a place to participate. Step into timed, independently reviewed challenges on QUIZARE. Your knowledge. Your moment.
- **LinkedIn Caption:**
  > You have spent years reading, practising, debating ideas with peers, and sharpening your craft.
  >
  > There is something unmistakably different about the moment the clock begins, the question appears, and only your understanding can answer. No shortcuts. No assumptions. Just what you know — and what you are ready to master next.
  >
  > Beginning with pharmacy and building toward a wider community connected by curiosity and rigour.
  >
  > **QUIZARE.** LEARN. PARTICIPATE. CONNECT. GROW.
  > Your knowledge. Your moment. Begin at quizare.ai.studio
- **X / Instagram Caption:**
  > When the clock begins and the question appears — no shortcuts, no assumptions. Just what you know.
  > Your knowledge matters. Give it a place to participate.
  > QUIZARE · LEARN. PARTICIPATE. CONNECT. GROW.
  > quizare.ai.studio
