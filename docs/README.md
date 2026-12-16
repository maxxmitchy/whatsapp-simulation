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