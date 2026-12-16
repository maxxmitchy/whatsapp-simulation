# Product Blueprint — WhatsApp Conversation Studio

**Product identity:** Universal Conversation Studio  
**Initial delivery:** Web-first SaaS, desktop-optimised and mobile-responsive  
**Repository:** `maxxmitchy/whatsapp-simulation`  
**Working rule:** All development commits directly to `main`; no PR-based workflow for this programme.

## 1. Product thesis

Build a professional browser-based creative studio that lets anyone design, direct, animate and export realistic messaging experiences. It serves creators, educators, healthcare professionals, marketers, trainers, businesses and storytellers.

**Core promise:** Turn a conversation idea or script into a polished, controllable messaging experience and publishable media without requiring video-editing expertise.

This is not a WhatsApp clone, a real messaging client or a tool for impersonating real people. It is a fictional conversation and storytelling production tool. The product should use clear fictional/simulation labelling where appropriate, avoid facilitating deceptive impersonation, and not imply affiliation with WhatsApp/Meta. Platform-inspired skins must be reviewed for trademark and trade-dress risk before commercial release.

## 2. Target audiences and jobs to be done

| Audience | Job to be done | High-value outcome |
|---|---|---|
| Social creators | Make chat-based stories, comedy and short-form videos | Publish-ready vertical videos |
| Educators | Teach through dialogue and scenario-based examples | Reusable interactive lesson assets |
| Healthcare educators | Demonstrate counselling, clinical communication and patient education | Accurate, clearly fictional learning scenarios |
| Businesses and marketers | Explain customer journeys, product use and support scenarios | Consistent branded demonstrations |
| Trainers and institutions | Simulate conversations for practice and assessment | Shareable training exercises |

The universal product shares one document model and editor. Audience-specific templates, language, prompt presets and export presets provide tailored workflows without splitting the codebase into separate products.

## 3. Product principles

1. **Creation first:** the editor should make the next useful action obvious.
2. **Preview is truthful:** preview and export must use the same timeline and media semantics.
3. **Professional output:** reliable typography, spacing, audio, pacing and export quality matter more than feature count.
4. **AI assists, the creator directs:** generated content is editable, validated and never silently replaces user work.
5. **Safe simulations:** support fictional scenarios and transparent educational/creative use; discourage deceptive real-person impersonation.
6. **Privacy by design:** protect uploaded scripts, images, voice and generated media; minimise retention and provide deletion controls.
7. **Progressive complexity:** a fast simple path for beginners; advanced timeline, media and brand controls for professionals.
8. **Responsive, not squeezed:** desktop is the primary production workspace; mobile supports review and lightweight editing.

## 4. Primary user journey

1. Create a project from blank, template or AI prompt.
2. Choose a conversation format and canvas preset.
3. Define participants and visual identity.
4. Write, import or generate dialogue.
5. Add message types: text, image, voice, video, document, location, reactions and replies.
6. Direct pacing and events in the timeline.
7. Preview the full sequence with sound and playback controls.
8. Validate assets and render settings.
9. Export, download or share a preview.
10. Save the project and duplicate it for future variations.

The journey must be achievable without using AI. AI is an accelerator, not a gate to core functionality.

## 5. Information architecture

### Public website
- Home / product overview
- Examples and template gallery
- Use cases
- Pricing
- Help / documentation
- Sign in / sign up

### Authenticated workspace
- Home / recent projects
- Project library
- Templates
- Brand kits (later milestone)
- Usage and plan
- Account and settings

### Conversation Studio
- Project title and save status
- Main canvas / phone preview
- Conversation script and message list
- Participant manager
- Timeline / scene tracks
- Contextual inspector
- Asset library
- Playback controls
- Export panel

On desktop, the editor uses a flexible multi-pane layout. On mobile, the experience switches between Editor, Preview and Timeline/Settings modes with clear navigation. Avoid making users scroll through one long page to reach the active control.

## 6. Core feature definition

### A. Project and document model
- Versioned project document with stable project and message IDs.
- Participants are an array of records; messages refer to participant IDs.
- Scene, canvas, skin, typography, media and export configuration are explicit.
- Autosave state and migration version are part of project lifecycle.
- Undo/redo history is separate from persisted project snapshots.
- Import/export validates schema, file size and asset references.

### B. Conversation editor
- Add, edit, duplicate, reorder and delete messages.
- Inline editing with keyboard shortcuts.
- Participant profiles, avatar, display name and status.
- Message types: text, image, voice note, video, file, location, reply, forwarded item and system event.
- Reactions, delivery/read states, date separators and typing events.
- Drafts and script import.
- Group conversations follow the same participant-ID model.

### C. Visual system / skins
- WhatsApp-inspired fictional chat skin as the initial showcase.
- Additional generic messaging, iMessage-inspired and social DM skins only after design/legal review.
- Theme tokens for light/dark, wallpaper, bubble styles, typography, density and safe-area treatment.
- No claim of official affiliation or authenticity.

### D. Timeline and playback
- One canonical timeline/event model shared by preview and renderer.
- Message reveal, typing indicator, delivery/read receipt, reactions, scroll position, audio and scene transition events.
- Timeline zoom, snapping, duration editing and track grouping.
- Playback: play, pause, resume, restart, seek and speed.
- Deterministic playback clock and cancellable scheduler.
- Reduced-motion and silent-preview options.

### E. AI creative assistant
- Prompt-to-conversation.
- Script-to-conversation.
- Dialogue refinement and tone/reading-level adaptation.
- Role and participant suggestions.
- Contextual image generation and voice generation.
- Pacing suggestions and scene breakdown.
- Language localisation.
- User approval before applying changes; preserve prior draft and allow undo.
- Server-side provider adapters, structured outputs, schema validation, cost limits and per-user quotas.

### F. Rendering and export
- Initial supported outputs: PNG still and WebM video, each correctly labelled.
- True GIF only after animated frame encoding is implemented and tested.
- Later: MP4 via a managed rendering pipeline if browser support/market need warrants it.
- Aspect ratios: 9:16, 16:9 and 1:1.
- Export presets with dimensions, frame rate, bitrate/quality, audio mix and safe-area guides.
- Render preflight for missing assets, unsupported codecs, cross-origin resources and empty scenes.
- Progress, cancel, retry and clear failure states.
- Preview and final export must be generated from the same timeline document.

### G. Assets and media
- Upload validation, MIME sniffing, size/duration/dimension limits.
- Asset metadata and storage references, not base64 blobs inside project JSON.
- Image/audio/video/document support.
- Owned or licensed stock library with provenance.
- Asset reuse, replacement and deletion.
- Signed URLs and access controls for private assets.

### H. SaaS and collaboration
- Accounts, sessions and recovery.
- Personal projects and ownership permissions.
- Cloud autosave and project versions.
- Usage metering for AI and rendering.
- Plans, billing, invoices and cancellation.
- Team workspaces and collaboration only after individual project lifecycle is stable.
- Export retention, deletion and privacy controls.

## 7. Technical architecture

Start as a modular monolith with clear package/service boundaries.

### Frontend
React + TypeScript + Vite + Tailwind. Motion for UI transitions. Keep domain logic outside components. A small central store (Zustand or equivalent) may manage editor session state; persisted projects remain API-backed. Zod validates API and imported/generated data.

### Domain modules
- `project-schema`: versioned project document and migrations.
- `conversation`: participants, messages and message variants.
- `timeline`: canonical events, duration calculation and playback clock.
- `assets`: asset metadata, validation and references.
- `render-spec`: validated export settings and renderer contract.

### Backend
Node.js + TypeScript modular API:
- Auth and user management.
- Projects and project versions.
- Uploads and asset access.
- AI orchestration and provider adapters.
- Usage metering and rate limits.
- Render jobs and export records.
- Billing adapter.

### Data and infrastructure
- PostgreSQL for users, projects, versions, usage, jobs and subscriptions.
- S3-compatible object storage for uploads and outputs.
- Background job queue for expensive AI/render operations when required.
- Secret manager for provider credentials.
- Structured logs, error reporting and privacy-aware telemetry.

Do not adopt microservices, a complex event bus or Kubernetes in the MVP without measured operational need.

## 8. Security, privacy and trust requirements

- No AI provider secret in browser bundles or source control.
- Authenticate all private project and asset operations.
- Authorise every project read/write by ownership or explicit membership.
- Validate and limit all uploads and imported project documents.
- Rate-limit AI generation and rendering by account and IP.
- Apply cost ceilings and user-visible usage estimates.
- Avoid logging prompts, uploaded content or voice data unless explicitly needed and disclosed.
- Provide project/asset deletion and a retention policy.
- Use HTTPS, secure cookies/session handling, CSRF protections where applicable, restrictive CORS and security headers.
- Validate external media URLs and prevent server-side request forgery if backend fetching is introduced.
- Label fictional/simulated conversations clearly in templates and exports where deception risk is material.
- Do not provide features intended to fabricate evidence or impersonate a real person's private communications.

## 9. Product quality bar

- No data loss on refresh after autosave confirmation.
- Preview and exported render are visually and temporally consistent.
- Every export has truthful format, MIME type, dimensions and filename.
- AI output is schema-valid, editable and recoverable after partial failures.
- All critical user journeys work with keyboard and touch.
- Responsive experience is intentionally designed for desktop, tablet and mobile.
- WCAG 2.2 AA is the accessibility target.
- Build, typecheck, lint, unit, integration and critical Playwright journeys pass on every push to `main`.
- Dependency and secret scans run continuously.
- Performance budgets are measured on representative project sizes and mobile hardware.

## 10. Commercial model (hypotheses)

Freemium with paid Creator, Professional and Team plans. Pricing is not final. Meter costs for AI tokens/media generation, storage, rendering time and export volume before fixing entitlements. The free tier should demonstrate the product's core value without allowing unlimited costly generation.

## 11. Explicit non-goals for the first release

- Real WhatsApp message sending or account integration.
- Real-time multiplayer collaboration.
- Full video editor replacement.
- Public social network or creator feed.
- Large public marketplace.
- Native iOS/Android applications.
- Microservice architecture.

## 12. MVP acceptance definition

A new user can open the web app, create a fictional two-person conversation without AI, edit and reorder messages, add supported media, preview a deterministic sequence, save and reopen the project, and export a correctly labelled PNG or WebM file. AI generation is available through a secure backend boundary with validated output, clear usage feedback and graceful failure. The complete journey is tested in desktop and mobile browser profiles.

Only after this bar is met should subscriptions and broader SaaS features become launch blockers.
