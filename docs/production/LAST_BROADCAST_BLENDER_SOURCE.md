# The Last Broadcast — Blender source pin

- Hosted scene project: `a2e1cf05-66d4-4c59-86ac-0b9b4444e8c5`
- Committed scene revision: `10`
- Blender runtime observed from hosted source: `5.2.5 LTS`
- Source size: `17,066,655` bytes
- SHA-256: `fcc778fd0e72d1a3f6ab3c8e471736a44623050a79200a781a5b9737d7cb8340`
- R2 object: `production-sources/the-last-broadcast/revision-10/scene.blend`

The worker adapter only renders scenes carrying the versioned Last Broadcast shot marker. It pins the source project, revision, byte length and SHA-256; sets the exact camera and frame range; emits an H.264 MP4; reports frame progress; and terminates Blender on durable run cancellation or lease loss.

## One-time source ingestion

The hosted `.blend` file still needs to be placed in the application's configured R2 bucket. Download the exact revision 10 file from the hosted project, then run from a trusted checkout with the app's R2 environment configured:

```bash
npm run ingest:last-broadcast-blend -- /path/to/the-last-broadcast-r10.blend
```

The ingestion script verifies exact size and SHA-256 before upload, then downloads the stored object back from R2 and verifies its byte length and SHA-256 again. Do not replace this object with a later scene revision. A revision change requires a new object key and source pin.

## Dedicated worker deployment

Build `renderer/blender-worker.Dockerfile` and deploy it as a separate worker service with the same Firestore and R2 credentials as the application. The image pins Blender 5.2.5 LTS and verifies the executable version during build. The image runs as the unprivileged `node` user. Start with concurrency 1; increase only after measured memory and render-time tests. The ordinary Node application image intentionally remains Blender-free.

Required worker configuration: `NODE_ENV=production`, Firestore credentials, R2 credentials, and optionally `PRODUCTION_SCENE_WORKER_CONCURRENCY`, `PRODUCTION_WORKER_POLL_MS`, and `PRODUCTION_WORKER_ID`.

## Worker routing safety

Set `PRODUCTION_WORKER_ENABLED=false` on the ordinary API service so it does not claim Blender-backed shot tasks without the pinned Blender runtime. The dedicated Blender worker is the only process that should claim production scene tasks for this project. It uses the standalone `server/productionWorker.ts` entry point and Firestore leases; do not run the application server's in-process production worker loop on a Node-only instance.
