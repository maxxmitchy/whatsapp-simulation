#!/usr/bin/env node
/** Build a reproducible attribution ledger from verified local Motion assets without altering review state. */
import { createHash } from 'node:crypto';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('public/assets/motion');
const output = path.join(root, 'attribution-ledger.json');
const polyHavenLicense = {
  spdxId: 'CC0-1.0',
  name: 'Creative Commons Zero v1.0 Universal',
  url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  attributionRequired: false,
};
const sha256 = async file => createHash('sha256').update(await readFile(file)).digest('hex');
const entries = [];

async function verifyFiles(directory, files) {
  if (!Array.isArray(files) || files.length === 0) throw new Error(`No file fingerprints declared in ${directory}`);
  const verifiedFiles = [];
  for (const file of files) {
    if (!file.path || file.path.startsWith('/') || file.path.split('/').includes('..')) {
      throw new Error(`Unsafe asset path in ${directory}`);
    }
    const fullPath = path.join(directory, file.path);
    const actualBytes = (await stat(fullPath)).size;
    const actualHash = await sha256(fullPath);
    if (actualBytes !== file.bytes || actualHash !== file.sha256) {
      throw new Error(`Asset integrity mismatch: ${fullPath}`);
    }
    verifiedFiles.push({ ...file, verified: true });
  }
  return verifiedFiles;
}

function normalizeCreators(manifest) {
  if (Array.isArray(manifest.creator) && manifest.creator.length > 0) {
    return manifest.creator.map(item => String(item).trim()).filter(Boolean);
  }
  if (typeof manifest.creator === 'string' && manifest.creator.trim()) {
    return manifest.creator.split(',').map(item => item.trim()).filter(Boolean);
  }
  if (typeof manifest.author === 'string' && manifest.author.trim()) {
    return manifest.author.split(',').map(item => item.trim()).filter(Boolean);
  }
  if (typeof manifest.license?.author === 'string' && manifest.license.author.trim()) {
    return manifest.license.author.split(',').map(item => item.trim()).filter(Boolean);
  }
  return [];
}

for (const slug of await readdir(path.join(root, 'models'))) {
  const directory = path.join(root, 'models', slug);
  if (!(await stat(directory)).isDirectory()) continue;
  const manifestPath = path.join(directory, 'ingestion-manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (!manifest.sourceUrl?.startsWith('https://polyhaven.com/a/')) continue;

  const creators = normalizeCreators(manifest);
  if (!creators.length || !manifest.sourceRevision) {
    throw new Error(`Creator or upstream revision missing in local manifest for ${slug}`);
  }
  const files = await verifyFiles(directory, manifest.files);
  const sourceUrl = `https://polyhaven.com/a/${slug}`;
  const reviewStatus = manifest.reviewStatus ?? 'pending';
  entries.push({
    id: manifest.id,
    title: manifest.title ?? slug,
    kind: 'model',
    sourceUrl,
    sourceRevision: manifest.sourceRevision,
    creators,
    license: polyHavenLicense,
    files,
    reviewStatus,
    ...(manifest.ownerApprovalOverride ? { ownerApprovalOverride: manifest.ownerApprovalOverride } : {}),
    creditLine: `${creators.join(', ')} / Poly Haven — ${manifest.title ?? slug} (CC0 1.0; attribution appreciated, not required). ${sourceUrl}`,
  });
}

const hdriManifestPath = path.join(root, 'hdri', 'ingestion-manifest.json');
const hdriRecords = JSON.parse(await readFile(hdriManifestPath, 'utf8'));
for (const manifest of hdriRecords) {
  const slug = path.basename(manifest.source, '.hdr');
  const creators = normalizeCreators(manifest);
  if (!creators.length || !manifest.sourceRevision) {
    throw new Error(`Creator or upstream revision missing in local HDRI manifest for ${slug}`);
  }
  const filePath = path.join(root, 'hdri', `${slug}.hdr`);
  const actualBytes = (await stat(filePath)).size;
  const actualHash = await sha256(filePath);
  if (actualBytes !== manifest.bytes || actualHash !== manifest.sha256) {
    throw new Error(`HDRI integrity mismatch: ${filePath}`);
  }
  const sourceUrl = `https://polyhaven.com/a/${slug}`;
  const reviewStatus = manifest.reviewStatus ?? 'pending';
  entries.push({
    id: manifest.id,
    title: manifest.title ?? slug,
    kind: 'hdri',
    sourceUrl,
    sourceRevision: manifest.sourceRevision,
    creators,
    license: polyHavenLicense,
    files: [{ path: path.basename(filePath), bytes: actualBytes, sha256: actualHash }],
    reviewStatus,
    ...(manifest.ownerApprovalOverride ? { ownerApprovalOverride: manifest.ownerApprovalOverride } : {}),
    creditLine: `${creators.join(', ')} / Poly Haven — ${manifest.title ?? slug} (CC0 1.0; attribution appreciated, not required). ${sourceUrl}`,
  });
}

const nihDirectory = path.join(root, 'models', 'nih3d-glomerulus');
try {
  const nihManifest = JSON.parse(await readFile(path.join(nihDirectory, 'ingestion-manifest.json'), 'utf8'));
  if (nihManifest.license?.spdxId !== 'CC-BY-4.0' || !nihManifest.license?.attributionText || !nihManifest.creator) {
    throw new Error('NIH glomerulus rights metadata is incomplete.');
  }
  const nihFile = path.join(nihDirectory, path.basename(nihManifest.source));
  let actualBytes = nihManifest.bytes;
  let actualHash = nihManifest.sha256;
  try {
    actualBytes = (await stat(nihFile)).size;
    actualHash = await sha256(nihFile);
    if (actualBytes !== nihManifest.bytes || actualHash !== nihManifest.sha256) {
      throw new Error('NIH glomerulus binary integrity mismatch.');
    }
  } catch (fileError) {
    if (fileError?.code !== 'ENOENT' || nihManifest.reviewStatus !== 'pending') {
      throw fileError;
    }
    console.warn('NIH glomerulus pending binary is not cached locally; recording manifest attribution metadata only.');
  }
  entries.push({
    id: nihManifest.id,
    title: nihManifest.title,
    kind: 'model',
    sourceUrl: nihManifest.sourceUrl,
    sourceRevision: nihManifest.sourceRevision,
    creators: [nihManifest.creator],
    license: nihManifest.license,
    files: [{ path: path.basename(nihFile), bytes: actualBytes, sha256: actualHash }],
    reviewStatus: nihManifest.reviewStatus ?? 'pending',
    ...(nihManifest.ownerApprovalOverride ? { ownerApprovalOverride: nihManifest.ownerApprovalOverride } : {}),
    creditLine: nihManifest.license.attributionText,
  });
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

entries.sort((a, b) => a.id.localeCompare(b.id));
await writeFile(output, `${JSON.stringify({ schemaVersion: 1, generatedAt: new Date().toISOString(), entries }, null, 2)}\n`);
console.log(`Wrote ${entries.length} verified asset credit record(s) to ${output}`);
