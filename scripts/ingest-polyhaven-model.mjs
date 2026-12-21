#!/usr/bin/env node
/** Ingest a Poly Haven glTF model and its sidecars without overwriting verified review governance. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const slug = process.argv[2];
const resolution = process.argv[3] ?? '2k';
if (!slug || !/^[A-Za-z0-9_]+$/.test(slug) || !['1k', '2k'].includes(resolution)) {
  console.error('Usage: node scripts/ingest-polyhaven-model.mjs Camera_01 [1k|2k]');
  process.exit(2);
}

const directory = path.resolve(`public/assets/motion/models/${slug}`);
await mkdir(directory, { recursive: true });
const manifestPath = path.join(directory, 'ingestion-manifest.json');
const forceRefresh = process.env.MOTION_FORCE_ASSET_REFRESH === '1';

let existingManifest = null;
try {
  existingManifest = JSON.parse(await readFile(manifestPath, 'utf8'));
} catch {
  existingManifest = null;
}

async function hasValidLocalCache(manifest) {
  if (!manifest || manifest.resolution !== resolution || !Array.isArray(manifest.files) || manifest.files.length === 0) {
    return false;
  }
  for (const file of manifest.files) {
    if (!file.path || file.path.startsWith('/') || file.path.split('/').includes('..')) return false;
    try {
      const target = path.join(directory, file.path);
      const localBytes = await readFile(target);
      if (localBytes.length !== file.bytes) return false;
      if (file.sha256 && createHash('sha256').update(localBytes).digest('hex') !== file.sha256) return false;
    } catch {
      return false;
    }
  }
  return true;
}

if (!forceRefresh && (await hasValidLocalCache(existingManifest))) {
  console.log(
    `Poly Haven ${slug} (${resolution}) verified from local cache (${existingManifest.files.length} files); status=${existingManifest.reviewStatus}.`,
  );
  process.exit(0);
}

const apiHeaders = {
  'User-Agent': 'WhatsAppSimulationMotionStudio/1.0 (https://github.com/maxxmitchy/whatsapp-simulation; curated asset ingestion)',
};
const [metadataResponse, infoResponse] = await Promise.all([
  fetch(`https://api.polyhaven.com/files/${slug}`, { headers: apiHeaders }),
  fetch(`https://api.polyhaven.com/info/${slug}`, { headers: apiHeaders }),
]);
if (!metadataResponse.ok) throw new Error(`Poly Haven file metadata request failed: ${metadataResponse.status}`);
if (!infoResponse.ok) throw new Error(`Poly Haven asset provenance request failed: ${infoResponse.status}`);
const metadata = await metadataResponse.json();
const info = await infoResponse.json();
const authors = info.authors && typeof info.authors === 'object' ? Object.keys(info.authors).filter(Boolean) : [];
if (!/^[a-f0-9]{7,64}$/i.test(info.files_hash ?? '')) {
  throw new Error(`Poly Haven did not provide an immutable content revision for ${slug}; refusing ingestion.`);
}
if (authors.length === 0) throw new Error(`Poly Haven did not provide creator metadata for ${slug}; refusing ingestion.`);
const sourceRevision = info.files_hash;
const creator = authors.join(', ');
const retrievedAt = new Date().toISOString();
const variant = metadata.gltf?.[resolution]?.gltf;
if (!variant || typeof variant.url !== 'string' || !variant.include || typeof variant.include !== 'object') {
  throw new Error(`No ${resolution} glTF package found for ${slug}; no files were written.`);
}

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
  records.push({
    path: relativePath,
    bytes: bytes.length,
    md5,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    verified: true,
  });
};

const gltfUrl = variant.url;
const gltfResponse = await fetch(gltfUrl);
if (!gltfResponse.ok) throw new Error(`glTF JSON download failed: ${gltfResponse.status}`);
const gltfText = await gltfResponse.text();
const gltf = JSON.parse(gltfText);
const normalizedGltf = `${JSON.stringify(gltf, null, 2)}\n`;
await writeFile(path.join(directory, `${slug}.gltf`), normalizedGltf);
records.push({
  path: `${slug}.gltf`,
  bytes: Buffer.byteLength(normalizedGltf),
  sha256: createHash('sha256').update(normalizedGltf).digest('hex'),
  verified: true,
});
for (const [relativePath, file] of Object.entries(variant.include)) {
  if (!file || typeof file.url !== 'string') throw new Error(`Invalid include entry: ${relativePath}`);
  await download(relativePath, file.url, file.md5);
}

const fingerprintFiles = files =>
  (files ?? [])
    .map(file => `${file.path}:${file.bytes}:${file.sha256}`)
    .sort()
    .join('|');
const unchangedPayload =
  existingManifest &&
  existingManifest.sourceRevision === sourceRevision &&
  fingerprintFiles(existingManifest.files) === fingerprintFiles(records);

const sourceUrl = `https://polyhaven.com/a/${slug}`;
const effectiveRetrievedAt = unchangedPayload && existingManifest?.retrievedAt ? existingManifest.retrievedAt : retrievedAt;
const record = {
  id: `polyhaven-${slug.toLowerCase().replaceAll('_', '-')}`,
  version: '1.0.0',
  title: typeof info.name === 'string' && info.name.trim() ? info.name : slug,
  description: typeof info.description === 'string' ? info.description : '',
  source: `/assets/motion/models/${slug}/${slug}.gltf`,
  sourceUrl,
  sourceRevision,
  creator: authors,
  organization: 'Poly Haven',
  license: {
    name: 'Creative Commons Zero v1.0 Universal',
    spdxId: 'CC0-1.0',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    attributionRequired: false,
    sourceUrl,
    sourceRevision,
    retrievedAt: unchangedPayload && existingManifest?.license?.retrievedAt ? existingManifest.license.retrievedAt : effectiveRetrievedAt,
    author: creator,
  },
  units: 'm',
  unitScale: 1,
  pivot: [0, 0, 0],
  memoryBudgetBytes: 128 * 1024 * 1024,
  fallbackPrimitive: slug.toLowerCase().includes('microscope') ? 'medical-molecule' : 'camera-lens',
  resolution,
  files: records,
  reviewStatus: unchangedPayload && existingManifest?.reviewStatus ? existingManifest.reviewStatus : 'pending',
  retrievedAt: effectiveRetrievedAt,
  approvalRequirements: [
    'verify asset-specific CC0-1.0 license and creator record',
    'inspect model hierarchy, bounds, pivot and triangle count',
    'measure decoded texture and GPU memory',
    'render close-up and wide visual QA',
    'review commercial suitability',
  ],
};

if (unchangedPayload && existingManifest?.reviewedBy && existingManifest?.reviewedAt && record.reviewStatus === 'approved') {
  record.reviewedBy = existingManifest.reviewedBy;
  record.reviewedAt = existingManifest.reviewedAt;
}
if (unchangedPayload && existingManifest?.ownerApprovalOverride) {
  record.ownerApprovalOverride = existingManifest.ownerApprovalOverride;
}
if (unchangedPayload && Array.isArray(existingManifest?.approvalOverrideLimitations)) {
  record.approvalOverrideLimitations = existingManifest.approvalOverrideLimitations;
}

await writeFile(manifestPath, `${JSON.stringify(record, null, 2)}\n`);
console.log(`Ingested ${slug} (${resolution}) with ${records.length} verified files; status=${record.reviewStatus}.`);
console.log(`Model: ${record.source}`);
