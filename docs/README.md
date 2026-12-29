# Documentation map

This page is the entry point for repository documentation. Use the active roadmap for the workstream being changed; supporting audits and dated execution logs are evidence, not competing plans.

## Which roadmap is authoritative?

| Scope | Source of truth | Use it for |
|---|---|---|
| Whole Conversation Studio product and platform | [Engineering Roadmap](ENGINEERING_ROADMAP.md) | Cross-product sequence, security, data model, workspace, asset lifecycle, export, AI API, accounts, billing and launch gates |
| Motion Studio visual production system | [Visual Asset Expansion & Production Brilliance Master Plan](MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md) | The 13-phase Motion Studio roadmap, creative/engineering split, Gemini handoffs, asset capability and visual-quality acceptance |
| Motion Studio real-output benchmark | [Biafra Video Audit](MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md) | Evidence-based requirements derived from a real documentary export; supplements, does not replace, the 13-phase plan |
| Motion Studio current technical recovery track | [Production Quality Reset](MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md) | Focused reset/acceptance work for frame integrity, composition, timeline integrity and native 3D; its phase numbers are local to this track |
| Google Search / Chrome simulation | [Google Search Simulation Plan](GOOGLE_SEARCH_SIMULATION_PLAN.md) | Separate product scope, design references, phases and acceptance checklist |

**Important phase-numbering rule:** Phase numbers are local to each roadmap. In particular, the whole-product Engineering Roadmap Phase 5 is Asset Lifecycle. Motion Studio Phase 5 in the 13-phase visual roadmap is Native 3D. Do not transfer status or phase numbers between these programmes.

## Gemini and ChatGPT responsibilities

The authoritative Gemini/ChatGPT duty split for Motion Studio is in [MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md, section 2.6](MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md#26-two-agent-operating-model-gemini-creative-workstream--chatgpt-engineering-workstream), with the detailed Phase 9 assignment in [section 12, Phase 9](MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md#phase-9--gemini-visual-director-and-semantic-asset-resolution).

- **Gemini owns creative intelligence:** story-to-visual plans, genre and style direction, asset-family briefs, visual references, continuity briefs, and critique of supplied renders.
- **ChatGPT owns engineering:** audits proposals, maintains the canonical registry/contracts, implements approved capabilities, and proves schema-to-renderer/export behavior.
- **Shared review does not transfer technical sign-off:** Gemini can critique creative quality; production readiness requires engineering evidence and acceptance.

## Supporting documents and their roles

### Architecture and implementation contracts
- [Infrastructure Architecture](INFRASTRUCTURE_ARCHITECTURE.md) — trust boundaries, Firebase, R2, Cloud Run and infrastructure decisions.
- [Browser Scene Render Contract](browser-scene-render-contract.md) — browser simulation rendering contract.
- [Cloud Run Exports](cloud-run-exports.md) and [Render Deployment](render-deployment.md) — export and deployment details.
- [Deployment](DEPLOYMENT.md) — deployment procedure.
- [Motion Studio Production Readiness](MOTION_STUDIO_PRODUCTION_READINESS.md) — durable orchestration, worker recovery, observability, acceptance and release gates.
- [Local Emulator Testing](LOCAL_EMULATOR_TESTING.md) — local Firebase emulator workflow.
- [R2 CORS Policy](R2_CORS_POLICY.json) — machine-readable CORS policy.
- [Billing Setup](billing-setup.md) — TransactPay configuration and security contract.

### Audits, research and reference material
- [Technical Audit](TECHNICAL_AUDIT.md) — historical baseline plus dated implementation/verification updates; consult the latest dated section and cross-check the active roadmap.
- [Motion Studio Reference and Capability Audit](MOTION_STUDIO_REFERENCE_AND_CAPABILITY_AUDIT.md) — source/reference and renderer capability analysis.
- [Motion Studio Template Production System](MOTION_STUDIO_20_TEMPLATE_PRODUCTION_SYSTEM.md) — template-production design reference.
- [Motion Studio Visual Asset Expansion](MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md) also contains a long dated execution log; its latest checkpoint governs next actions.

## Reading and update rules

1. Start here, then open only the active roadmap for the task.
2. Read the roadmap's current checkpoint and remaining acceptance gates before relying on older dated notes.
3. Treat audits as evidence and requirements supplements, not independent execution roadmaps unless explicitly stated.
4. Do not infer completion from old CI references; verify current main, the latest relevant workflow and its artifacts.
5. Keep dated history when it explains decisions or evidence. Correct stale current-status summaries, but do not erase useful audit history.
6. When a new workstream-specific plan is created, link it here and state whether it supersedes or supplements an existing source of truth.


## Start-work routing — read this before choosing a document

Use the following routing table as the mandatory decision rule. Select **one primary roadmap** for the requested workstream. Supporting documents may supply contracts or evidence, but must not silently become a second roadmap.

| User request / work area | Primary document to open first | Supporting documents (only when relevant) | Do not use as the primary plan |
|---|---|---|---|
| Motion Studio visual assets, genre coverage, choreography, characters, product assets, Gemini handoffs, Native 3D expansion | [MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md](MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md) | [MOTION_STUDIO_REFERENCE_AND_CAPABILITY_AUDIT.md](MOTION_STUDIO_REFERENCE_AND_CAPABILITY_AUDIT.md), [MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md](MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md), [MOTION_STUDIO_20_TEMPLATE_PRODUCTION_SYSTEM.md](MOTION_STUDIO_20_TEMPLATE_PRODUCTION_SYSTEM.md), relevant renderer contracts | Production Quality Reset, Technical Audit, Engineering Roadmap |
| Motion Studio silent-video defects: frame cadence, timestamp integrity, composition QA, timeline/export correctness, quality recovery | [MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md](MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md) **only for that focused recovery track** | [browser-scene-render-contract.md](browser-scene-render-contract.md), [cloud-run-exports.md](cloud-run-exports.md), [MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md](MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md) | Do not transfer its local phase numbers to the 13-phase visual roadmap |
| Whole Conversation Studio product sequencing, workspace, accounts, security, billing, asset lifecycle, platform-wide launch | [ENGINEERING_ROADMAP.md](ENGINEERING_ROADMAP.md) | [PRODUCT_BLUEPRINT.md](PRODUCT_BLUEPRINT.md), [INFRASTRUCTURE_ARCHITECTURE.md](INFRASTRUCTURE_ARCHITECTURE.md), [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) | Motion Studio-specific roadmaps |
| Google Search / Chrome simulation studio | [GOOGLE_SEARCH_SIMULATION_PLAN.md](GOOGLE_SEARCH_SIMULATION_PLAN.md) | [PRODUCT_BLUEPRINT.md](PRODUCT_BLUEPRINT.md), [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) | Motion Studio roadmaps |
| Renderer/export implementation contract or deployment | No new roadmap: open the relevant contract below, then return to the active workstream roadmap | [browser-scene-render-contract.md](browser-scene-render-contract.md), [cloud-run-exports.md](cloud-run-exports.md), [render-deployment.md](render-deployment.md), [DEPLOYMENT.md](DEPLOYMENT.md) | Do not treat a technical contract as a product roadmap |
| Firebase emulator setup/testing | [LOCAL_EMULATOR_TESTING.md](LOCAL_EMULATOR_TESTING.md) | [INFRASTRUCTURE_ARCHITECTURE.md](INFRASTRUCTURE_ARCHITECTURE.md) | All product roadmaps unless the task changes product scope |
| Billing / TransactPay | [billing-setup.md](billing-setup.md) | [ENGINEERING_ROADMAP.md](ENGINEERING_ROADMAP.md), [INFRASTRUCTURE_ARCHITECTURE.md](INFRASTRUCTURE_ARCHITECTURE.md) | Motion Studio visual plan |
| R2 CORS configuration | [R2_CORS_POLICY.json](R2_CORS_POLICY.json) is the machine-readable policy | [INFRASTRUCTURE_ARCHITECTURE.md](INFRASTRUCTURE_ARCHITECTURE.md) | Markdown audit documents |

### Precedence when documents disagree

1. **Current code and current CI/artifact evidence** determine what is implemented and verified.
2. The **single primary roadmap selected above** determines scope, sequencing, phase status and next work.
3. A focused implementation contract determines the technical behavior within its stated scope.
4. Audits, research, benchmark reports and dated logs provide evidence or requirements; they do not override the primary roadmap unless that roadmap explicitly accepts the change.
5. Chat history is not a source of truth when the repository has a newer checkpoint.

If two primary roadmaps appear to claim the same task, stop and resolve the scope in this index before implementation. Do not guess based on whichever document has the newest timestamp.

## Complete Markdown document inventory

This inventory is intentionally explicit so similarly named documents are not mistaken for competing plans.

### Active execution roadmaps — only choose one per task
- [ENGINEERING_ROADMAP.md](ENGINEERING_ROADMAP.md) — whole-product Conversation Studio roadmap.
- [MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md](MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md) — authoritative 13-phase Motion Studio visual-asset roadmap; current active plan for the visual asset expansion work.
- [MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md](MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md) — separate, narrowly scoped silent-video technical recovery track; phase numbering is local.
- [GOOGLE_SEARCH_SIMULATION_PLAN.md](GOOGLE_SEARCH_SIMULATION_PLAN.md) — separate Google Search / Chrome simulation plan.

### Supporting audits, benchmarks and design references — not competing roadmaps
- [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) — broad technical audit and dated evidence log; cross-check the relevant active roadmap.
- [MOTION_STUDIO_REFERENCE_AND_CAPABILITY_AUDIT.md](MOTION_STUDIO_REFERENCE_AND_CAPABILITY_AUDIT.md) — Motion Studio source/reference and renderer-capability findings.
- [MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md](MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md) — real-output documentary benchmark and derived quality requirements.
- [MOTION_STUDIO_20_TEMPLATE_PRODUCTION_SYSTEM.md](MOTION_STUDIO_20_TEMPLATE_PRODUCTION_SYSTEM.md) — template-production design reference, not the asset-expansion phase plan.
- [PRODUCT_BLUEPRINT.md](PRODUCT_BLUEPRINT.md) — product definition and intended behavior; not an execution status tracker.

### Technical contracts, operations and setup — consult for the specific implementation detail
- [INFRASTRUCTURE_ARCHITECTURE.md](INFRASTRUCTURE_ARCHITECTURE.md) — infrastructure topology, trust boundaries and hosting decisions.
- [browser-scene-render-contract.md](browser-scene-render-contract.md) — browser scene-rendering contract.
- [cloud-run-exports.md](cloud-run-exports.md) — Cloud Run export behavior and requirements.
- [render-deployment.md](render-deployment.md) — renderer deployment details.
- [DEPLOYMENT.md](DEPLOYMENT.md) — application deployment procedure.
- [LOCAL_EMULATOR_TESTING.md](LOCAL_EMULATOR_TESTING.md) — local Firebase emulator setup and test workflow.
- [billing-setup.md](billing-setup.md) — billing and TransactPay setup/security details.
- [R2_CORS_POLICY.json](R2_CORS_POLICY.json) — machine-readable R2 CORS policy (listed for completeness; not Markdown).

## Required pre-implementation checklist

Before editing code:
1. Identify the user's requested workstream and choose its one primary roadmap from the routing table.
2. Read that roadmap's latest dated checkpoint, current phase/workstream status, open blockers and acceptance criteria.
3. Inspect the current `main` head, relevant source files, latest relevant CI run and artifacts. Treat old checkpoint SHAs and CI links as historical until revalidated.
4. Open supporting documents only when the task touches their exact scope. Do not read every document by default.
5. If the requested work crosses roadmaps, state the boundary and update this index/roadmaps before implementation so ownership is explicit.
6. After meaningful work, update the selected primary roadmap with the commit, tests, CI/artifact evidence, decisions and next incomplete action. Update this index only when document ownership or routing changes.

**Current active work context (17 December 2026):** the ongoing Motion Studio visual asset expansion work belongs to `MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`. Its Phase 4 remains open pending current-main CI and fresh visual artifact inspection. The Production Quality Reset and whole-product Engineering Roadmap are separate tracks; do not switch to either unless the user changes the requested workstream.


## QUIZARE campaign production

- [Three-film production runbook](campaigns/quizare/PRODUCTION_RUNBOOK.md) — narration import, score mixing, native 4K rendering, subtitles, verification and release gates.
- [Campaign scripts and storyboards](campaigns/quizare/CAMPAIGN_SCRIPTS_AND_STORYBOARDS.md) — the three-film creative bible.
- [Brand, sound, asset provenance and social copy](campaigns/quizare/BRAND_SOUND_ASSETS_AND_SOCIAL.md) — visual identity, asset sources, rights boundaries and launch captions.
