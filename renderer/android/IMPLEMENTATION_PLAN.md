# Android Chrome recording renderer

## Status

Design for the next rendering stage. This document does not install Android tooling in the existing production container, deploy an emulator, or change the active export path.

The dedicated Chromium worker remains the intermediate renderer and fallback. The Android renderer will be introduced as a separate, opt-in service after a host and capture proof-of-concept are validated.

## Why this stage exists

The current Chromium worker uses Playwright to render the web application in headless desktop Chromium, capture the `.browser-device-frame`, then compose and encode the frames. This removes `html2canvas` from that export path, but it is still a desktop browser emulating a mobile viewport.

The next renderer should launch the Android Chrome application on a real Android runtime (initially an emulator), render the project at a calibrated Android display size and density, and record the device display. The recording must come from the Android display pipeline; the application must not reconstruct the video by rasterising DOM nodes.

## Non-negotiable isolation

- Run Android Emulator, ADB and FFmpeg in a dedicated renderer service or dedicated VM.
- Do not install the Android SDK, emulator, ADB or Chrome into the main API / MP4 conversion container.
- Do not share emulator memory, temporary recordings or FFmpeg work files with the API service.
- Start with one emulator and one render at a time. Add concurrency only after memory, CPU, storage and cleanup behaviour are measured.
- Keep the existing Chromium endpoint and export path available until Android output passes the visual comparison gate.

A Linux emulator host must expose usable KVM acceleration. Verify it before accepting work with `emulator -accel-check`. Android's documentation explains that Linux VM acceleration relies on KVM and that unaccelerated software emulation is very slow: https://developer.android.com/studio/run/emulator-acceleration

## Rendering contract

### The page being recorded

Add a dedicated Android render entry mode to Browser Studio. It should:

1. Load the exact validated `BrowserProject` and selected export settings.
2. Bypass the creator/editor panels and the responsive preview wrapper.
3. Render the scene at the intended logical device viewport, without `DeviceViewportFrame` auto-scaling or a desktop-parent width affecting the result.
4. Preserve the project's content, uploaded assets, section order, typography, CSS media queries, browser-scene controls and scroll container.
5. Expose a deterministic render controller for the worker to select scenes, drive the timeline and apply actions.

The render page must wait for web fonts, image decoding and required assets before recording. External assets must either be available to the worker or fail with a useful diagnostic; missing images must not silently become empty placeholders.

### Avoid duplicate browser controls

There must never be two competing browser toolbars in the recording. Support an explicit capture profile:

- **Immersive simulation:** Android Chrome is the real rendering engine, while the project's simulated Chrome toolbar remains part of the page. The native Chrome toolbar is hidden for the capture.
- **Native Chrome UI:** The actual Chrome toolbar is visible, and the matching simulated toolbar is hidden.

The reference recording determines which profile is correct. The first proof-of-concept must capture both variants of a single scene and compare them with the reference before we commit to one as the default. Do not ship a mode that accidentally records both toolbars.

## Android worker architecture

The worker is private and only accepts requests from the authenticated API service using a shared service token. The browser client must never receive that token.

1. The API authenticates the Firebase user, validates the project with `BrowserProjectSchema`, validates resolution and duration, applies a per-user rate limit, and forwards the request to the private Android worker.
2. The worker checks emulator health, resets the previous job's browser state, locks orientation, configures the device profile and confirms the expected logical viewport.
3. The worker starts the Android Chrome package and opens the dedicated render URL.
4. ADB / Chrome DevTools automation waits for the render-ready signal, font readiness, image readiness and the requested initial scene.
5. The worker starts Android screen recording, then drives the ordered scene timeline and supported `BrowserActionSchema` actions (tap, type, wait, scroll, navigate and expand) against a monotonic job clock.
6. The worker stops recording, pulls the native recording, validates it with FFprobe, and performs only proportional scaling, padding or intentional composition. It must never stretch the screen to fill an output canvas.
7. The worker streams the completed file to the API and removes the temporary recording and job state, even on cancellation or failure.

Use a fresh browser profile/context for each job. Pin the Android image, Chrome version, locale, timezone, font set and relevant display settings so a future Chrome auto-update does not unexpectedly change output.

## Resolution and responsive-layout rules

1080p and 4K must use the same logical CSS viewport for a given device preset. Change the physical pixel resolution and density together, then verify the actual runtime values (including `window.innerWidth`, `window.innerHeight` and `window.devicePixelRatio`) before capture. For the current Standard profile (412 × 924 CSS px), a phone-native 9:20 canvas produces 1080 × 2400 at 1080p and 2160 × 4800 at 4K; a 9:16 social canvas remains available but must letterbox or deliberately crop rather than stretch the phone surface.

ADB supports display-size and display-density overrides for emulator testing; see https://developer.android.com/tools/adb

Do not assume an Android emulator can record every requested native resolution. Android's `screenrecord` records at a supported display resolution, but some devices cannot record at their native display resolution. The maximum recording duration is 180 seconds, screenrecord does not include audio, and rotations during capture are unsupported. See https://developer.android.com/tools/adb

For 4K:

- Prove that the selected emulator image and video encoder can actually capture the target 2160 × 3840 profile.
- Verify the resulting file dimensions with FFprobe.
- Do not label an upscaled 1080p capture as native 4K.
- If native 4K capture is unsupported on the chosen host, report that limitation and select a suitable host / encoder rather than silently lowering quality.

The current three-minute Browser Studio project limit fits the documented Android screenrecord limit. Keep the worker limit at or below 180 seconds unless a different capture mechanism is proven.

## Timing, interactions and motion

A screen recording is continuous, so the worker must not simply take occasional screenshots and encode them as a video.

- Use a monotonic clock for scene boundaries and action timestamps.
- Drive scene progress and all project actions from the same timeline.
- Wait for browser paint after state changes, but do not use arbitrary long sleeps as a substitute for readiness checks.
- Reproduce scrolling, typing, taps and navigation in their authored order.
- Ensure CSS transitions and animated content advance naturally at capture time.
- Detect failed navigation, unavailable external assets and stalled media; include a clear error rather than exporting a blank or partially rendered video.

ADB screenrecord does not capture audio. If browser-scene audio becomes a requirement, record or produce that track separately and mux it after capture. Do not assume screenrecord contains audio.

## Output and composition

Keep the same project export settings and API security model. Prefer native Android capture as the source. Apply the device frame, background, advert region and other output composition with FFmpeg or a dedicated browser composition surface; do not route the captured Android page back through `html2canvas`.

Validate the final encoded dimensions, display aspect ratio, duration, frame rate, codec and audio streams before returning a file. Preserve aspect ratio throughout. Letterboxing is preferable to stretching when source and canvas ratios differ.

## Visual validation gate

Use the same saved project, same scene sequence, same starting state, same action timestamps and same scroll positions for every comparison.

Compare:

- The original phone recording against Android output at 1080p.
- The original phone recording against Android output at 4K.
- Chromium output against Android output for the same inputs.

Use the repository helper:

```sh
npm run compare:video-fidelity -- reference.mp4 generated.webm
```

The helper reports time-aligned SSIM after proportional resizing. It assumes equivalent content and timing; it is not meaningful when the two videos contain different text, scenes or playback positions. Inspect matched frame overlays and difference frames as well. SSIM alone is not acceptance.

Do not declare success until the comparison confirms:

- No clipped, overlapping, wrapped or horizontally stretched text.
- No missing fonts, images, CSS effects or responsive sections.
- Matching logical viewport, aspect ratio, element positions and scroll state.
- No editor chrome or duplicate browser toolbar.
- Both 1080p and 4K recordings are genuine target dimensions, not stretched outputs.
- The final video looks right when inspected at full resolution, not only as a small preview.

## Delivery milestones

1. **Host proof:** confirm usable KVM, boot one Android image, install and launch the pinned Chrome version.
2. **Display proof:** calibrate logical viewport and density; capture one static website scene at 1080p and 4K; verify actual output dimensions.
3. **Interaction proof:** record a short scene with scroll, typing, tap and navigation; check that action timing is stable over repeated runs.
4. **Reference comparison:** compare the same project and timeline with the original phone recording. Correct all visible mismatches before proceeding.
5. **Service integration:** add the private worker, authenticated API proxy, rate limits, cancellation, cleanup and explicit feature flag.
6. **Controlled rollout:** enable for test accounts first. Keep Chromium available as fallback until Android output has passed the full visual gate.

No Android renderer is enabled in production by this design document. Deployment remains contingent on a KVM-capable host and successful 1080p / 4K capture tests.
