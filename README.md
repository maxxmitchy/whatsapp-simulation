# Conversation Studio

**A universal creative studio for designing, directing, previewing and exporting fictional messaging experiences.**

The product is web-first and serves creators, educators, healthcare professionals, marketers, trainers and businesses. It is a creative simulation tool, not a real messaging client and not affiliated with WhatsApp or Meta.

## Current application

The React application now includes the first implementation of the approved studio design:

- Dark green workspace navigation and responsive dashboard.
- Project cards, project search and create-project flow.
- Conversation editor with message selection, editing, sender/time controls, reordering and deletion.
- Live phone preview with playback controls.
- Participant editing.
- Browser-local project persistence.
- JSON project import/export and PNG preview export.

**Current persistence is browser-local only.** Firebase Authentication and Firestore are planned but not yet connected. Cloudflare R2 uploads, authenticated AI generation, WebM rendering and animated GIF export are also not yet connected. UI controls for future integrations explain their current status rather than pretending those services are live.

## Product and architecture

- [Product blueprint](docs/PRODUCT_BLUEPRINT.md)
- [Technical audit](docs/TECHNICAL_AUDIT.md)
- [Engineering roadmap](docs/ENGINEERING_ROADMAP.md)
- [Infrastructure architecture](docs/INFRASTRUCTURE_ARCHITECTURE.md)

The Vite configuration no longer injects `GEMINI_API_KEY` into browser bundles. Legacy AI/TTS modules still need to be replaced with authenticated server API calls before those features are re-enabled. Rotate any real key that may have been exposed in a previous client build.

## Local development

Prerequisites: Node.js 22 LTS or later and npm.

```bash
npm ci
npm run dev
```

Available scripts:

```bash
npm run lint   # TypeScript check
npm run build  # Production frontend build
npm run preview
```

GitHub Actions now runs the TypeScript check and production build on pushes to `main`. Browser tests and a full automated test suite remain to be added. Do not treat a commit as verified until its workflow run is green.

## Cloud provider direction

- Firebase Authentication and Firestore for identity and project metadata.
- Cloudflare R2 Standard for uploaded and generated media.
- Google Cloud Run for private API workloads where a billing-aware deployment is justified.

See [Infrastructure Architecture](docs/INFRASTRUCTURE_ARCHITECTURE.md) for free-tier caveats, data flows, security boundaries and environment variables. Do not put Gemini or R2 secrets in `VITE_*` variables.

## Engineering principles

- Preserve the approved visual reference as the UI acceptance standard.
- Keep provider credentials server-side.
- Validate imported and AI-generated project data at runtime.
- Make preview and export consume the same deterministic timeline.
- Preserve user work with autosave, project migrations and recoverable errors.
- Clearly label fictional simulations and respect platform trademarks and media rights.
- All programme development lands directly on `main` in focused commits.
