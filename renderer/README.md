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

Enable the client path by setting `VITE_CHROMIUM_RENDERER_ENABLED=true` at frontend build time. The client sends the project through the authenticated main API; the shared worker secret is never exposed to the browser.

## Resource and safety limits

- One render at a time per worker instance.
- Maximum 3-minute project duration / 2,700 frames at 15 FPS.
- Browser runs headless with a fresh isolated context per job.
- Screenshots are written to a temporary directory and deleted after encoding/response.
- Worker is not publicly authenticated by Firebase; it accepts requests only from the API using the shared secret.
- The main API rate-limits dedicated Chromium renders per authenticated user.

## Rendering surface

The worker opens the actual application in Chromium, seeds the validated browser project into a clean browser context, and captures the `.browser-device-frame` element. This uses Chromium's own layout, font shaping, CSS and responsive rendering instead of DOM reconstruction through html2canvas.

The first implementation captures scene progress deterministically. Complex interactions whose state is driven by wall-clock timers or external network resources still need dedicated frame-state coverage before claiming perfect fidelity. Website scrolling and embedded media should be validated with real output samples.
