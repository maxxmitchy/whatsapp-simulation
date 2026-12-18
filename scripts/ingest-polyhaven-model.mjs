#!/usr/bin/env node
/** Ingest a Poly Haven glTF model and its sidecars without silently approving it. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const slug = process.argv[2];
const resolution = process.argv[3] ?? '2k';
if (!slug || !/^[A-Za-z0-9_]+$/.test(slug) || !['1k', '2k'].includes(resolution)) {
  console.error('Usage: node scripts/ingest-polyhaven-model.mjs Camera_01 [1k|2k]');
  process.exit(2);
}
const metadataResponse = await fetch(`https://api.polyhaven.com/files/${slug}`);
if (!metadataResponse.ok) throw new Error(`Poly Haven metadata request failed: ${metadataResponse.status}`);
const metadata = await metadataResponse.json();
const variant = metadata.gltf?.[resolution]?.gltf;
if (!variant || typeof variant.url !== 'string' || !variant.include || typeof variant.include !== 'object') {
  throw new Error(`No ${resolution} glTF package found for ${slug}; no files were written.`);
}
const directory = path.resolve(`public/assets/motion/models/${slug}`);
await mkdir(directory, { recursive: true });
const records = [];
const download = async (relativePath, url, expectedMd5) => {
  if (relativePath.startsWith('/') || relativePath.split('/').includes('..')) throw new Error(`Unsafe sidecar path: ${relativePath}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed for ${relativePath}: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length) throw new Error(`Empty Poly Haven asset file: ${relativePath}`);
  const md5 = createHash('md5').update(bytes).digest('hex');
  if (expectedMd5 && md5 !== expectedMd5) throw new Error(`MD5 mismatch for ${relativePath}`);
  const target = path.join(directory, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  records.push({ path: relativePath, bytes: bytes.length, md5, sha256: createHash('sha256').update(bytes).digest('hex') });
};
const gltfUrl = variant.url;
const gltfResponse = await fetch(gltfUrl);
if (!gltfResponse.ok) throw new Error(`glTF JSON download failed: ${gltfResponse.status}`);
const gltfText = await gltfResponse.text();
const gltf = JSON.parse(gltfText);
const normalizedGltf = `${JSON.stringify(gltf, null, 2)}\n`;
await writeFile(path.join(directory, `${slug}.gltf`), normalizedGltf);
records.push({ path: `${slug}.gltf`, bytes: Buffer.byteLength(normalizedGltf), sha256: createHash('sha256').update(normalizedGltf).digest('hex') });
for (const [relativePath, file] of Object.entries(variant.include)) {
  if (!file || typeof file.url !== 'string') throw new Error(`Invalid include entry: ${relativePath}`);
  await download(relativePath, file.url, file.md5);
}
const record = {
  id: `polyhaven-${slug.toLowerCase().replaceAll('_', '-')}`, version: '1.0.0', title: slug,
  source: `/assets/motion/models/${slug}/${slug}.gltf`, sourceUrl: `https://polyhaven.com/a/${slug}`,
  license: { name: 'CC0-1.0', spdxId: 'CC0-1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/', attributionRequired: false },
  units: 'm', unitScale: 1, pivot: [0, 0, 0], memoryBudgetBytes: 128 * 1024 * 1024,
  fallbackPrimitive: slug.toLowerCase().includes('microscope') ? 'medical-molecule' : 'camera-lens',
  resolution, files: records, reviewStatus: 'pending',
  retrievedAt: new Date().toISOString(),
  approvalRequirements: ['verify asset-specific license and creator', 'inspect model hierarchy, bounds, pivot and triangle count', 'measure decoded texture and GPU memory', 'render close-up and wide visual QA', 'review commercial suitability'],
};
await writeFile(path.join(directory, 'ingestion-manifest.json'), `${JSON.stringify(record, null, 2)}\n`);
console.log(`Ingested ${slug} (${resolution}) with ${records.length} verified files; status=pending.`);
console.log(`Model: ${record.source}`);
