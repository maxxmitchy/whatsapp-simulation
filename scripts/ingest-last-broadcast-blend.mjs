import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { downloadR2ObjectToFile, inspectR2Object, uploadR2File } from '../server/r2.ts';
const sourcePath = process.argv[2];
if (!sourcePath) throw new Error('Usage: npm run ingest:last-broadcast-blend -- /path/to/scene.blend');
const path = resolve(sourcePath);
const info = await stat(path);
const expectedBytes = 17066655;
const expectedSha256 = 'fcc778fd0e72d1a3f6ab3c8e471736a44623050a79200a781a5b9737d7cb8340';
if (info.size !== expectedBytes) throw new Error('BLENDER_SOURCE_SIZE_MISMATCH');
const hash = createHash('sha256');
for await (const chunk of createReadStream(path)) hash.update(chunk);
if (hash.digest('hex') !== expectedSha256) throw new Error('BLENDER_SOURCE_CHECKSUM_MISMATCH');
const key = 'production-sources/the-last-broadcast/revision-10/scene.blend';
await uploadR2File(key, path, 'application/x-blender');
const verified = await inspectR2Object(key);
if (!verified.ok || Number(verified.headers.get('content-length') ?? 0) !== expectedBytes) throw new Error('BLENDER_SOURCE_R2_VERIFICATION_FAILED');
const verifyDir = await mkdtemp(join(tmpdir(), 'last-broadcast-source-verify-'));
const verifyPath = join(verifyDir, 'scene.blend');
try {
  if (!await downloadR2ObjectToFile(key, verifyPath, expectedBytes)) throw new Error('BLENDER_SOURCE_R2_READBACK_FAILED');
  const remoteHash = createHash('sha256');
  let remoteBytes = 0;
  for await (const chunk of createReadStream(verifyPath)) { remoteHash.update(chunk); remoteBytes += chunk.byteLength; }
  if (remoteBytes !== expectedBytes || remoteHash.digest('hex') !== expectedSha256) throw new Error('BLENDER_SOURCE_R2_CHECKSUM_MISMATCH');
} finally {
  await rm(verifyDir, { recursive: true, force: true });
}
process.stdout.write(JSON.stringify({ objectKey: key, bytes: expectedBytes, sha256: expectedSha256, verified: true, remoteReadback: true }) + '\n');