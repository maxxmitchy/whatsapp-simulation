# Platform Expansion Architecture Roadmap

This document defines the modular architecture used by Conversation Studio to support the active studios (**WhatsApp Simulation Studio** and **Google Chrome & Search Studio**) and cleanly onboard future platforms (**Facebook**, **Snapchat**, **TikTok**, and **Instagram**) without duplicating persistence, lifecycle reconciliation, or export rendering infrastructure.

## 1. Core Architectural Layers

1. **Platform Registry (`src/platforms/`)**
   - `types.ts` defines the `PlatformStudioDescriptor<TProject>` contract and `PlatformCapabilityFlags`.
   - `registry.ts` registers active studios (`whatsapp`, `chrome`) and planned studios (`facebook`, `snapchat`, `tiktok`, `instagram`).
   - Every studio declares its storage key, Firestore collection, target FPS, supported scene types, starter factory, untouched-starter predicate, and duplicate fingerprint function.

2. **Deterministic Project Lifecycle Engine (`src/lib/projectLifecycle.ts`)**
   - Shared across all platforms.
   - Enforces the strict hydration order: `Auth -> Local -> Cloud -> Reconcile -> Starter creation ONLY if genuinely empty`.
   - Tracks `createdAt`, `updatedAt`, `revision`, and `origin` (`starter | user | imported | duplicated`).
   - Suppresses untouched local starter projects whenever a signed-in user already has cloud projects.
   - Guarantees dirty-only cloud writes and provides non-destructive duplicate diagnostics.

3. **Unified Scene Render Contract (`src/lib/sceneRenderContract.ts`)**
   - Single source of truth for viewport sizing, `DeviceViewportFrame` unscaling, web font/image/video readiness, scroll offset materialization, sticky headers, and input/ellipsis capture fidelity.
   - Every new platform mounts its simulation inside `DeviceViewportFrame` and passes its root into `waitForSceneRenderReadiness` + `normalizeExportCloneDOM`.

4. **Deterministic Export Pipeline (`src/lib/exportCanvas.ts`, `src/lib/deterministicVideoRecorder.ts`, `server/videoExport.ts`, `renderer/server.ts`)**
   - Separates **frame rendering** from **video encoding/timing** so heavy DOM captures never distort output duration or frame rate.
   - Guarantees continuous audio tracks when muxing MP4/WebM and version-aware FFmpeg transcoding (`-fps_mode` vs `-vsync`).

---

## 2. Phased Onboarding Plan for Future Platforms

### Phase 1: Instagram Studio (`instagram`)
- **Scenes**: `dm-thread`, `feed-post`, `story-viewer`, `reels-overlay`.
- **Shared reuse**: Reuses messaging timeline engine (`src/lib/timeline.ts`), voice-note audio muxing, reaction animations, and background video compositing from WhatsApp.
- **Storage**: `users/{uid}/instagramProjects/{projectId}` with identical `firestore.rules` allowlist and `reconcileProjectLibrary`.

### Phase 2: Snapchat Studio (`snapchat`)
- **Scenes**: `snap-chat`, `story-frame`, `friend-list`.
- **Shared reuse**: Vertical mobile viewport contract (`DeviceViewportFrame`), typing/screenshot alerts, ephemeral message replay state machine, 30 FPS deterministic capture.

### Phase 3: TikTok Studio (`tiktok`)
- **Scenes**: `for-you-feed`, `comment-drawer`, `creator-profile`, `direct-message`.
- **Shared reuse**: Background video layer + right-rail social overlay already proven in WhatsApp Reels background mode, plus timed scroll choreography from `BrowserStudio`.

### Phase 4: Facebook Studio (`facebook`)
- **Scenes**: `feed-post`, `comment-thread`, `messenger-chat`, `profile-header`.
- **Shared reuse**: Responsive mobile/desktop viewport switching (`resolveSceneDimensions`) and rich card/accordion/media layouts from `BrowserStudio` + `WebsiteScene`.

---

## 3. Onboarding Checklist for Each New Platform

1. Create `src/platforms/<platform>Platform.ts` implementing `PlatformStudioDescriptor<TProject>`.
2. Define Zod schema in `src/lib/<platform>Project.ts` with `createdAt`, `updatedAt`, `revision`, and `origin`.
3. Add matching `users/{uid}/<collection>/{projectId}` rule in `firestore.rules` and emulator rule test.
4. Register the descriptor as `status: 'active'` in `src/platforms/registry.ts` and lazy-load its editor workspace chunk in `src/App.tsx`.
5. Add unit tests (schema, lifecycle reconciliation, duplicate fingerprinting) and Playwright visual/export parity tests using the unified render contract.
