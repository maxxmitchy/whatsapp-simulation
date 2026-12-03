# Engineering Roadmap — WhatsApp Conversation Studio

**Product choice:** Universal Conversation Studio  
**Delivery:** Web-first SaaS  
**Execution:** Direct commits to `main`; no PR workflow for this programme.

## Operating rules

1. Inspect current state before every change.
2. Keep each commit focused and reversible.
3. Run the narrowest relevant checks after each increment, then the full suite at milestone boundaries.
4. Never claim a check passed unless it was actually run and its output inspected.
5. Update this roadmap and the audit when evidence changes.
6. Preserve existing user work and provide schema migrations for document changes.
7. Do not ship secrets or provider calls in browser code.
8. Do not introduce paid infrastructure before a costed use case and acceptance criteria exist.

## Sequence

| # | Workstream | Why | Exit gate |
|---:|---|---|---|
| 0 | Baseline and reproducible environment | Establish real starting state | Clean install, typecheck/build results recorded; local preview launches |
| 1 | Security boundary | Protect Gemini credentials and quota | No provider secret in client bundle; authenticated/rate-limited server proxy tests |
| 2 | Domain/document model | Enable reliable growth without breaking projects | Versioned Zod schema, participant IDs, migrations and import validation |
| 3 | Workspace UX | Rebuild the approved HTML preview faithfully in React | Dashboard, editor, typography, spacing, colours, component hierarchy and responsive behaviour match the approved reference; desktop/mobile journeys pass |
| 4 | Playback/timeline engine | Make preview deterministic | One timeline model drives preview; playback lifecycle tests pass |
| 5 | Asset lifecycle | Make rich media safe and dependable | Upload validation, object storage contract, cleanup and CORS/error states |
| 6 | Rendering/export | Deliver publishable assets | Correct PNG/WebM semantics; cross-browser export matrix passes |
| 7 | AI creative suite | Accelerate content creation safely | Server-side provider adapters, validated output, quota and recovery tests |
| 8 | Projects and accounts | Turn prototype into SaaS | Auth, autosave, project CRUD, ownership and version history pass |
| 9 | Billing and usage | Monetise sustainably | Entitlements, usage accounting, subscription lifecycle and webhook tests |
| 10 | Launch readiness | Protect trust and reliability | Accessibility, security, performance, legal/asset and operational gates pass |

## Approved visual direction and infrastructure decisions

- [x] Approved the generated Conversation Studio HTML preview as the visual source of truth.
- [x] Confirmed Firebase for Authentication and Firestore.
- [x] Confirmed Cloudflare R2 Standard for binary media storage.
- [x] Selected Google Cloud Run as the candidate private API runtime, subject to billing-aware deployment controls.
- [x] Documented trust boundaries, free-tier caveats, data shape and rollout in `docs/INFRASTRUCTURE_ARCHITECTURE.md`.
- [x] Ported the first responsive workspace/editor implementation into React on `main`.
- [ ] Verify the React implementation with CI and browser testing.
- [x] Connect Firebase Authentication and Firestore project sync.\n- [x] Add the authenticated Gemini generation API.\n- [ ] Implement Cloudflare R2 signed media uploads and lifecycle controls.

## First implementation increment — baseline verification

- [ ] Obtain a reproducible local checkout of `main`.
- [ ] Record Node and package-manager versions.
- [ ] Install dependencies from the committed lockfile.
- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Inspect the built assets for `GEMINI_API_KEY` or other credentials.
- [ ] Run the app in a browser and capture current desktop/mobile behaviour.
- [ ] Exercise manual message creation, import/export, AI generation (only with a safe server-side key arrangement), playback, voice recording and video export.
- [ ] Record exact results and blockers in `docs/TECHNICAL_AUDIT.md`.

**Important:** These commands and browser checks have not been executed by the GitHub source-inspection tools. Do not mark them complete until run in a real checkout.

## Quality gates to add

- `typecheck`: TypeScript compiler.
- `lint`: ESLint with TypeScript/React rules.
- `format:check`: Prettier.
- `test`: Vitest unit and integration tests.
- `test:e2e`: Playwright critical journeys.
- `build`: Vite production build.
- `security`: dependency audit and secret scanning.
- GitHub Actions workflow on every push to `main`, with required checks and uploaded diagnostics.

## MVP critical journeys

1. Blank project → participants → messages → preview → PNG export.
2. Template → edit → reorder → preview → WebM export.
3. Import valid project → edit → export; reject malformed/oversized import safely.
4. Upload image/audio/video → validate → preview → export.
5. AI prompt → server generation → schema validation → editable draft → save.
6. Playback pause/resume/restart while messages are being edited.
7. Refresh after autosave → reopen exact project state.
8. Mobile create/edit/preview/export handoff.

## Definition of done for each increment

- Acceptance criteria written before implementation.
- Code and schema changes reviewed against existing projects.
- Tests added for changed behaviour and failure paths.
- Typecheck, lint and build pass.
- Relevant Playwright flow passes.
- No new secret exposure, console error or broken responsive state.
- Documentation and this roadmap updated.
- Commit lands directly on `main` with a meaningful message.

## Current status

- [x] Product identity confirmed: universal creative studio.
- [x] Initial delivery target confirmed: web.
- [x] Static source/configuration audit completed to the extent possible through connected GitHub source access.
- [x] Product blueprint documented.
- [ ] Reproducible local baseline and runtime verification.
- [x] Remove Vite's direct Gemini key injection.\n- [ ] Replace legacy direct browser AI/TTS SDK modules with authenticated server API calls.
- [ ] Versioned project/timeline architecture.
- [ ] Premium editor UX and production export.
- [x] Provider architecture and free-tier caveats documented.
