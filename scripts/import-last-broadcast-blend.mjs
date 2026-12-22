#!/usr/bin/env node
/**
 * Operator CLI: Verifies the hosted "The Last Broadcast" Revision 10 .blend file,
 * runs headless Blender inspection across all 12 shot cameras, extracts representative
 * 960x540 PNG preview frames, and stores the verified inspection manifest + previews
 * in Cloudflare R2 (when configured) and local cache.
 *
 * Usage:
 *   npm run import:last-broadcast-blend
 *   node --import tsx scripts/import-last-broadcast-blend.mjs --blend-file /path/to/scene.blend
 *   node --import tsx scripts/import-last-broadcast-blend.mjs --no-previews
 */
import { inspectHostedBlenderScene, getLastBroadcastRuntimeCapabilities } from '../server/autonomous/hostedBlenderSceneRenderer.ts';

function parseArgs(argv) {
  const args = { blendFile: undefined, renderPreviews: true, uploadToR2: true };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--blend-file' && argv[i + 1]) {
      args.blendFile = argv[i + 1];
      i += 1;
    } else if (token === '--no-previews') {
      args.renderPreviews = false;
    } else if (token === '--no-r2-upload') {
      args.uploadToR2 = false;
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const capabilities = await getLastBroadcastRuntimeCapabilities();
console.log('Runtime capabilities:', JSON.stringify(capabilities, null, 2));

if (!capabilities.blenderAvailable) {
  console.error('ERROR: Blender binary is not available in this environment. Set BLENDER_BINARY or run inside the Blender 5.2.5 worker container.');
  process.exit(1);
}
if (!args.blendFile && !capabilities.r2Configured) {
  console.error('ERROR: Neither --blend-file nor Cloudflare R2 credentials (R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY/R2_BUCKET) are configured.');
  process.exit(1);
}

const manifest = await inspectHostedBlenderScene({
  localBlendPath: args.blendFile,
  renderPreviews: args.renderPreviews,
  uploadToR2: args.uploadToR2 && capabilities.r2Configured,
});

console.log('Verified Last Broadcast Blender Inspection Manifest:');
console.log(JSON.stringify({
  inspectedAt: manifest.inspectedAt,
  blenderVersion: manifest.blenderVersion,
  sourceSha256: manifest.source.sha256,
  sourceByteLength: manifest.source.byteLength,
  all12CamerasPresent: manifest.all12CamerasPresent,
  all6CanonicalRigsPresent: manifest.all6CanonicalRigsPresent,
  totalObjects: manifest.totalObjects,
  materialCount: manifest.materialCount,
  lightCount: manifest.lights.length,
  previewCount: manifest.shots.filter(s => Boolean(s.previewSha256)).length,
}, null, 2));
