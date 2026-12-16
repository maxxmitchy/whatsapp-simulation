# Google Search Simulation — Implementation Plan

**Status:** Phase 1 foundation and unified dashboard integration are CI-verified. The first Phase 2 New Tab editing slice is implemented and CI-verified; screenshot matching and remaining browser controls are still open.  
**Primary branch:** `main`  
**Repository:** `maxxmitchy/whatsapp-simulation`  
**Detailed user-approved plan:** `GOOGLE_SEARCH_SIMULATION_PLAN.md` in the conversation deliverables. This repository copy is the durable project checklist.

## Product decision

Google Search is a new simulation type inside Conversation Studio, with Chrome as its browser environment. Keep browser project data, schemas, state and rendering separate from the existing messaging `ChatState`. Reuse existing project, authentication, media and export capabilities where safe. The first release uses manually authored search results; it does not depend on live Google Search.

## Visual acceptance references

The user supplied four screenshots:
1. Chrome mobile New Tab page: browser top bar, Google logo, search/address field, AI Mode, Incognito, shortcuts and Discover feed.
2. Chrome mobile overflow menu: toolbar and menu entries for tabs, history, downloads, bookmarks, Gemini, settings and help.
3. Google Search dark homepage: centered logo, query field, microphone, Google Search and I'm Feeling Lucky.
4. Google mobile results: query header, result category tabs, AI Overview with source and expansion, organic results.

These screenshots are the primary visual standard. Prioritize mobile Chrome fidelity, light/dark themes, accurate spacing, typography, icons, surfaces, overlays and responsive behaviour. Clearly label this as a creative simulation, not a real Google/Chrome product.

## Product scope

### Chrome New Tab
- Home, account avatar, tab count and overflow menu.
- Google logo/Doodle and search/address field with Lens affordance.
- AI Mode and Incognito.
- Editable shortcuts (add, rename, URL/icon, reorder, delete).
- Discover cards with images, title, publisher, description, date, share and more actions.
- Theme, wallpaper, avatar and feed visibility settings.

### Chrome controls
- New tab, Incognito, tab groups, history, clear browsing data, downloads, bookmarks, recent tabs.
- Simulated Gemini, settings, new-tab customization, help and default-browser prompt.
- Menu open/close, scrolling, separators and tab switcher.

### Google Search
- Search homepage, editable query, voice affordance, search actions, focus, typing, clearing, autocomplete, suggestions and loading.
- Results header and categories: AI Mode, All, Images, News, Forums, Videos, Shopping, Maps and Books.
- AI Overview with editable answer, formatting, sources, image/chart and Show more/less.
- Organic results with favicon, site, URL, title, snippet, date, thumbnail and options.
- Modular featured snippets, knowledge panels, People Also Ask, related searches, image/video/news/shopping/local/sponsored/rich results.

### Website navigation
Later phase: simulated websites, back/forward/reload, loading states, multiple tabs and navigation back to results.

## Editor and playback

Primary editor tabs: Scenes, Content, Browser, Appearance and Export. Support direct preview editing where practical. A browsing session is a deterministic timeline of scenes/actions: open new tab → focus search → type → autocomplete → submit → loading → results → expand AI Overview → open result → navigate back.

Playback: play, pause, resume, restart, speed, scene navigation, typing/scrolling/loading timing, cursor/touch indicator and optional sounds. Preview and exports must use the same timeline.

## Architecture and data

Use a dedicated versioned Zod schema and browser-specific types/state. Conceptual components:
- `BrowserProjectSchema`
- `BrowserTimeline`
- `BrowserState`
- `ChromeShell`
- `SearchResultsRenderer`
- `BrowserSceneEditor`
- `BrowserPreview`
- `BrowserExport`

Persistence requirements: local autosave, Firebase sync, import/export, schema migrations, owner-scoped access and media references. Do not merge browser fields into the conversation schema.

## Export

Reuse shared infrastructure for PNG, WebM, GIF and JSON. Support 9:16 mobile, 1:1 square, 16:9 desktop, custom sizes where supported, optional device frame, cursor/tap indicator and background. Export output must match preview.

## Implementation roadmap

### Phase 1 — Foundation
- [x] Dedicated browser project schema and types.
- [x] Default Chrome mobile New Tab project.
- [x] Local browser project parsing/deduplication.
- [x] Schema tests included in the test suite.
- [x] Initial Browser Studio editor/preview shell.
- [x] Browser project creation entry in the existing app.
- [x] Verify TypeScript, unit tests, production build, asset budgets, credential scan, container health and CI.
- [x] Complete browser project reload/save E2E test.
- [ ] Review and refine the New Tab, overflow menu, Search homepage and results against the supplied screenshots.
- [x] Add a dedicated owner-scoped Firestore collection for browser projects, separate from conversation `ChatState` documents.
- [x] Restore the existing Firebase session in Browser Studio, reconcile local and cloud browser projects by update time, and debounce cloud autosaves.
- [x] Add Firestore rules restricting browser-project reads/writes/deletes to the owning authenticated user.
- [x] Integrate browser projects into the unified project dashboard, including separate project cards, open actions, account-scoped cloud loading and delete actions.

### Phase 2 — Chrome New Tab
- [ ] High-fidelity New Tab page and screenshot-level visual refinement.
- [x] Editable search/address field, direct submission and Lens affordance.
- [x] AI Mode and Incognito actions (AI Mode opens the Search flow; Incognito opens a dedicated privacy scene).
- [x] Editable shortcuts: add, rename, URL/icon, reorder and delete.
- [x] Discover feed editor/cards: add, edit, remove, image, publisher, title, description, date, share and more-actions affordances.
- [ ] Chrome overflow menu and menu actions.
- [ ] Tab switcher and groups.

### Phase 3 — Search Experience
- [ ] Search homepage and light/dark themes.
- [x] Dedicated Live Search Autocomplete scene; typing in Search History creates/updates it automatically and carries matching suggestions forward.
- [ ] Submission and loading transition.
- [ ] Results page and category navigation.
- [ ] AI Overview and organic results.
- [ ] Featured snippets and special result types.

### Phase 4 — Editor and Interactions
- [ ] Scene management and direct editing.
- [ ] Result/card management.
- [ ] Browser menu editing.
- [ ] History and bookmarks.
- [ ] Website navigation.
- [ ] Deterministic playback and controls.

### Phase 5 — Advanced Content
- [ ] Images, News, Videos and Shopping results.
- [ ] Maps/local results.
- [ ] Knowledge panels and People Also Ask.
- [ ] Simulated Gemini/AI interactions.

### Phase 6 — Export and Quality
- [ ] PNG, WebM and GIF export.
- [ ] Project JSON import/export.
- [ ] Mobile/responsive and accessibility checks.
- [ ] Schema/state and Playwright tests.
- [ ] Full CI verification.

## Acceptance criteria

- Chrome homepage and overflow menu closely match user screenshots at mobile sizes.
- Search typing, clearing, suggestions and submission work.
- Results and AI Overview are editable and preserve order/content.
- AI Overview expand/collapse works.
- Browser back/forward/reload and tabs work when implemented.
- Scene timeline plays configured actions deterministically.
- Projects survive reload, reconcile local and cloud revisions, and are isolated by authenticated account.
- Exported media matches preview.
- No horizontal overflow at 320, 360, 390, 430, 768 and desktop widths.
- Existing conversation projects, media, billing, auth and exports do not regress.

## Working rules

1. Read this document and the detailed approved plan before continuing.
2. Inspect current `main`, latest commit and CI before each implementation session.
3. Implement focused changes directly on `main`, as requested.
4. Add tests with each meaningful feature.
5. If CI fails, inspect logs, fix the root cause and rerun; do not call a stage complete until checks pass.
6. Update this checklist and notes as progress changes.
7. Preserve existing Conversation Studio behaviour.

## Current implementation notes

- The existing project model is conversation-shaped, so the browser domain is intentionally isolated.
- Browser Studio retains its dedicated local browser-project store and synchronizes through `users/{uid}/browserProjects/{projectId}` when an existing Firebase session is available. Cloud documents use a separate `projectType: browser` payload validated with `BrowserProjectSchema`; they are not written into the conversation `projects` collection. Local and cloud copies are reconciled by `updatedAt`, with local data winning only when newer. Firestore rules enforce owner-only access. The unified dashboard lists browser projects separately, opens the selected project directly, and supports account-scoped cloud loading and deletion. The authenticated Firebase emulator suite passed in CI.
- The Search History input now creates or updates a dedicated Live Search Autocomplete scene as the user types, carries the query into that scene, and filters creator-defined suggestions live. The New Tab editor now supports an editable address/search input, Lens affordance, creator-managed shortcuts (including ordering and optional icon URLs), and editable Discover cards. Search submission creates a results scene. AI Mode opens the search-home scene. Incognito opens a dedicated, schema-validated privacy scene and can be launched from the New Tab or Chrome menu. Some Chrome menu actions and tab controls remain placeholders.
- Latest verified implementation commit: `213a4d3` (CI run #887).
- The first full CI run with the browser feature passed as run #844 on commit `62edd6d`.
- Initial preview supports a Chrome-style New Tab, a search-home scene, a results scene with editable AI Overview and first organic result, and an overflow menu. Several menu actions are placeholders for Phase 2.
- Initial JSON backup is supported. Shared PNG/WebM/GIF export integration is not yet implemented.
