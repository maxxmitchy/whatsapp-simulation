#!/usr/bin/env node
/** Download and Meshopt-compress the NIH 3D glomerulus model while preserving verified review governance. */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const MAX_PRODUCTION_BINARY_BYTES = 2 * 1024 * 1024;
const pageUrl = 'https://3d.nih.gov/entries/3DPX-023604?version=2';
const directory = path.resolve('public/assets/motion/models/nih3d-glomerulus');
await mkdir(directory, { recursive: true });
const target = path.join(directory, 'glomerulus-nih3d.glb');
const manifestPath = path.join(directory, 'ingestion-manifest.json');
const forceRefresh = process.env.MOTION_FORCE_ASSET_REFRESH === '1';

let existingManifest = null;
try {
  existingManifest = JSON.parse(await readFile(manifestPath, 'utf8'));
} catch {
  existingManifest = null;
}

async function hasValidLocalCache(manifest) {
  if (!manifest || manifest.license?.spdxId !== 'CC-BY-4.0' || !manifest.sha256 || !manifest.sourceRevision) {
    return false;
  }
  try {
    const localBytes = await readFile(target);
    if (localBytes.length !== manifest.bytes) return false;
    return createHash('sha256').update(localBytes).digest('hex') === manifest.sha256;
  } catch {
    return false;
  }
}

if (!forceRefresh && (await hasValidLocalCache(existingManifest))) {
  // Never overwrite existing review metadata or owner-authorization records when the local GLB checksum matches.
  if (existingManifest.bytes > MAX_PRODUCTION_BINARY_BYTES && existingManifest.reviewStatus === 'approved') {
    throw new Error(
      `Refusing prebuild: ${existingManifest.id} is ${existingManifest.bytes} bytes (> 2 MiB) and cannot be marked approved.`,
    );
  }
  console.log(
    `NIH glomerulus verified from local cache: ${existingManifest.bytes} bytes, SHA-256 ${existingManifest.sha256}; status=${existingManifest.reviewStatus}.`,
  );
  process.exit(0);
}

const hasVerifiedPendingManifest =
  Boolean(existingManifest) &&
  existingManifest.reviewStatus === 'pending' &&
  existingManifest.license?.spdxId === 'CC-BY-4.0' &&
  Boolean(existingManifest.sha256) &&
  Boolean(existingManifest.sourceRevision) &&
  Number.isFinite(existingManifest.bytes) &&
  existingManifest.bytes > 0;

let page;
try {
  page = await fetch(pageUrl, { signal: AbortSignal.timeout(15_000) }).then(async response => {
    if (!response.ok) throw new Error(`NIH 3D page request failed: ${response.status}`);
    return response.text();
  });
} catch (error) {
  if (!forceRefresh && hasVerifiedPendingManifest) {
    console.warn(
      `NIH 3D entry page unreachable (${error instanceof Error ? error.message : String(error)}); preserving existing pending manifest (${existingManifest.bytes} bytes, SHA-256 ${existingManifest.sha256}).`,
    );
    process.exit(0);
  }
  throw error;
}
const normalizedPage = page.replaceAll('\\"', '"').replaceAll('<!-- -->', ' ');
const licenseMatch = normalizedPage.match(/href="(https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/)"/i);
if (!licenseMatch) throw new Error('NIH 3D page does not explicitly expose CC BY 4.0; refusing ingestion.');
const creatorMatch = normalizedPage.match(/Creator\(s\):(?:.|\n){0,400}?<strong>([^<]+)<\/strong>/i);
if (!creatorMatch) throw new Error('NIH 3D creator is not explicit on the entry page.');
const fileMatch = normalizedPage.match(/"fileId":(\d+),"s3Location":"[^"]+","uploadDate":"[^"]+","name":"glomerulus-nih3d\.glb"/);
const runMatch = normalizedPage.match(/"prefectRunId":"([0-9a-f-]+)"/i);
const submissionMatch = normalizedPage.match(/"submissionId":(\d+)/);
const versionMatch = normalizedPage.match(/Version:\s*([0-9a-f]{20,})/i);
if (!fileMatch || !runMatch || !submissionMatch || !versionMatch) {
  throw new Error('NIH 3D versioned GLB download metadata is incomplete.');
}
const creator = creatorMatch[1].trim();
const fileId = fileMatch[1];
const sourceRevision = versionMatch[1];

let validCache = false;
if (existingManifest?.sourceRevision === sourceRevision && existingManifest?.license?.spdxId === 'CC-BY-4.0') {
  validCache = await hasValidLocalCache(existingManifest);
}

if (!validCache) {
  const downloadUrl = `https://3d.nih.gov/api/submissions/${submissionMatch[1]}/runs/${runMatch[1]}/output-files/${fileId}`;
  let bytes;
  try {
    const response = await fetch(downloadUrl, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`NIH 3D GLB download failed: ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  } catch (error) {
    if (!forceRefresh && hasVerifiedPendingManifest) {
      console.warn(
        `NIH 3D GLB download unreachable (${error instanceof Error ? error.message : String(error)}); preserving existing pending manifest (${existingManifest.bytes} bytes, SHA-256 ${existingManifest.sha256}).`,
      );
      process.exit(0);
    }
    throw error;
  }
  if (bytes.length < 1024 * 1024 || bytes.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error('NIH 3D response is not a valid GLB payload.');
  }
  const rawPath = `${target}.source`;
  await writeFile(rawPath, bytes);
  try {
    execFileSync(
      'npx',
      ['--yes', '@gltf-transform/cli@4.2.1', 'optimize', rawPath, target, '--compress', 'meshopt', '--simplify', 'false', '--texture-compress', 'false'],
      { stdio: 'inherit' },
    );
  } finally {
    await rm(rawPath, { force: true });
  }
}

const bytes = await readFile(target);
const sha256 = createHash('sha256').update(bytes).digest('hex');
const unchangedBinary = existingManifest?.sha256 === sha256 && existingManifest?.sourceRevision === sourceRevision;
const retrievedAt = unchangedBinary && existingManifest?.retrievedAt ? existingManifest.retrievedAt : new Date().toISOString();

const record = {
  id: 'nih3d-kidney-glomerulus-ftu',
  version: '2.0.0',
  title: 'Kidney, Glomerulus Functional Tissue Unit (FTU), 3D',
  source: '/assets/motion/models/nih3d-glomerulus/glomerulus-nih3d.glb',
  sourceUrl: pageUrl,
  sourceRevision,
  creator,
  organization: 'Human Reference Atlas (HRA)',
  license: {
    name: 'Creative Commons Attribution 4.0 International',
    spdxId: 'CC-BY-4.0',
    url: licenseMatch[1],
    attributionRequired: true,
    attributionText: `${creator} / Human Reference Atlas. Kidney, Glomerulus Functional Tissue Unit (FTU), 3D. NIH 3D entry 3DPX-023604, version 2. Licensed under CC BY 4.0. ${pageUrl}`,
    sourceUrl: pageUrl,
    sourceRevision,
    retrievedAt: unchangedBinary && existingManifest?.license?.retrievedAt ? existingManifest.license.retrievedAt : retrievedAt,
    author: creator,
  },
  units: 'm',
  unitScale: 1,
  pivot: [0, 0, 0],
  memoryBudgetBytes: 192 * 1024 * 1024,
  fallbackPrimitive: 'medical-molecule',
  fallbackPolicy: 'none',
  // Oversized binaries (> 2 MiB) MUST stay pending; even on unchanged payload, never silently approve.
  reviewStatus:
    unchangedBinary && bytes.length <= MAX_PRODUCTION_BINARY_BYTES && existingManifest?.reviewStatus === 'approved'
      ? 'approved'
      : 'pending',
  retrievedAt,
  bytes: bytes.length,
  sha256,
  upstreamFileId: fileId,
  sourceLicenseVerified: true,
  scientificReview: unchangedBinary && existingManifest?.scientificReview ? existingManifest.scientificReview : 'pending',
  runtimeReview: unchangedBinary && existingManifest?.runtimeReview ? existingManifest.runtimeReview : 'pending',
  visualReview: unchangedBinary && existingManifest?.visualReview ? existingManifest.visualReview : 'pending',
  approvalRequirements: [
    'review anatomy and all labelled structures against source',
    'measure decoded GPU memory on target devices',
    'review close-up and wide renders',
    'verify CC BY 4.0 attribution in rendered export',
    'record reviewer identity and date before approval',
  ],
};

if (unchangedBinary && existingManifest?.ownerApprovalOverride) {
  record.ownerApprovalOverride = existingManifest.ownerApprovalOverride;
}
if (unchangedBinary && Array.isArray(existingManifest?.approvalOverrideLimitations)) {
  record.approvalOverrideLimitations = existingManifest.approvalOverrideLimitations;
}
if (record.reviewStatus === 'approved' && existingManifest?.reviewedBy && existingManifest?.reviewedAt) {
  record.reviewedBy = existingManifest.reviewedBy;
  record.reviewedAt = existingManifest.reviewedAt;
}

await writeFile(manifestPath, `${JSON.stringify(record, null, 2)}\n`);
console.log(`NIH glomerulus ingested: ${bytes.length} bytes, SHA-256 ${sha256}; status=${record.reviewStatus}.`);
