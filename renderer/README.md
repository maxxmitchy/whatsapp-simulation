# Dedicated Chromium renderer

This service is intentionally separate from the main web/API container. It owns the Chromium process, frame files and FFmpeg WebM encoding so browser rendering cannot consume the API container's memory budget.

## Deployment

Build this directory's Dockerfile with the repository root as the Docker build context:

```sh
docker build -f renderer/Dockerfile -t conversation-studio-chromium .
```

Deploy it as a private service in the same region/network as the main API. Configure:

- `APP_PUBLIC_URL`: the HTTPS origin of the deployed Conversation Studio web app.
- `CHROMIUM_RENDERER_TOKEN`: a long random shared secret; configure the same value on the main API.
- `CHROMIUM_RENDERER_PORT`: optional, defaults to `8090`.

Configure the main API with:

- `CHROMIUM_RENDERER_URL`: the private internal URL of this service, including port 8090.
- `CHROMIUM_RENDERER_TOKEN`: the same shared secret.

The API proxies both browser-video renders (`POST /render`) and MP4 conversions (`POST /convert-mp4`) to this worker when the URL and token are both configured. The MP4 route keeps a single worker lock, validates the input WebM, transcodes it to H.264/AAC MP4, validates the output with FFprobe, and streams it back through the API. Without the worker URL/token, the API retains its local FFmpeg fallback for existing deployments.

Authenticated Browser Studio video exports attempt the dedicated worker through the main API. The API returns `503 CHROMIUM_RENDERER_NOT_CONFIGURED` until both `CHROMIUM_RENDERER_URL` and `CHROMIUM_RENDERER_TOKEN` are present; Browser Studio then falls back to its local capture path. The browser sends advert bytes only to the authenticated main API, and the shared worker secret is never exposed to the browser. The worker is not deployed by the current free-only `render.yaml`; provision it as a separate private service on a host with sufficient resources before expecting dedicated Chromium exports to run.

## Resource and safety limits

- One render at a time per worker instance.
- Maximum 3-minute project duration / 2,700 frames at 15 FPS.
- Browser runs headless with a fresh isolated context per job.
- Screenshots are written to a temporary directory and deleted after encoding/response.
- Worker is not publicly authenticated by Firebase; it accepts requests only from the API using the shared secret.
- The main API rate-limits dedicated Chromium renders per authenticated user.

## Rendering surface

The worker opens the actual application in Chromium, seeds the validated browser project into a clean browser context, and captures the `.browser-device-frame` element. This uses Chromium's own layout, font shaping, CSS and responsive rendering instead of DOM reconstruction through html2canvas.

Browser exports support the social 9:16 canvas and a phone-native 9:20 canvas. New browser projects default to 9:20 so the 412 × 924 mobile viewport fills the output height without being squeezed into a wider 9:16 frame. Existing projects keep their saved ratio and can switch to 9:20 in Export settings. At 1080p the phone-native canvas is 1080 × 2400; at 4K it is 2160 × 4800.

The first implementation captures scene progress deterministically. Complex interactions whose state is driven by wall-clock timers or external network resources still need dedicated frame-state coverage before claiming perfect fidelity. Website scrolling and embedded media should be validated with real output samples.

## Visual comparison

Use the repository helper to compare a reference phone recording with a generated export:

```sh
npm run compare:video-fidelity -- reference.mp4 generated.webm
```

The helper uses FFmpeg SSIM at 15 FPS by default and proportionally fits the reference to the candidate dimensions. It reports overall and per-frame summary metrics. Use the same project, scene sequence, starting point and timeline for both videos; comparing different content or different scroll positions is not a valid fidelity test. SSIM is a diagnostic metric, not a substitute for inspecting aligned frame overlays and the final video at full resolution.

## Android recording stage

The next-stage Android Chrome recording design is documented in [android/IMPLEMENTATION_PLAN.md](android/IMPLEMENTATION_PLAN.md). It remains a separate, opt-in worker design; the existing API and MP4 service do not host an Android emulator.



## Deterministic interaction timeline and advert composition

Browser scenes now replay their saved actions on one global 15 FPS clock. Actions are timestamped relative to the start of each scene:

- `tap` clicks one CSS-selector target once when its timestamp is reached.
- `type` progressively enters the configured text over its duration.
- `scroll` interpolates the target scroll container from its starting position to the requested offset.
- `expand` opens a details/summary region or activates an `aria-expanded` control.
- `wait` reserves a hold interval in the scene timeline.
- `navigate` cuts to the referenced scene at its timestamp for the remainder of the current scene interval.

The same action helpers are used by interactive Preview and the isolated Chromium render page. Targets are CSS selectors scoped to the rendered document; invalid/missing targets fail a dedicated Chromium render rather than silently producing a different frame.

The API validates the advert metadata and payload size against the advert reference persisted in the project, then forwards the private payload to the Chromium worker using its shared server-side token. The browser never receives that token. Chromium decodes the advert once, seeks video adverts to the timestamp for each output frame, and composes the phone capture, advert media and advert copy into a single final canvas before FFmpeg encoding.

Authenticated exports use this path for single-frame and advert compositions alike. If the dedicated worker is not configured or unavailable, the client falls back to local capture; the saved advert remains part of that fallback. Guest exports continue to use local capture.
