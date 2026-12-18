#!/usr/bin/env node
/** Download and Meshopt-compress the NIH 3D glomerulus model after checking its exact page license. */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const pageUrl = 'https://3d.nih.gov/entries/3DPX-023604?version=2';
const page = await fetch(pageUrl).then(async response => {
  if (!response.ok) throw new Error(`NIH 3D page request failed: ${response.status}`);
  return response.text();
});
const normalizedPage = page.replaceAll('\\\"', '"').replaceAll('<!-- -->', ' ');
const licenseMatch = normalizedPage.match(/href="(https:\/\/creativecommons\.org\/licenses\/by\/4\.0\/)"/i);
if (!licenseMatch) throw new Error('NIH 3D page does not explicitly expose CC BY 4.0; refusing ingestion.');
const creatorMatch = normalizedPage.match(/Creator\(s\):(?:.|\n){0,400}?<strong>([^<]+)<\/strong>/i);
if (!creatorMatch) throw new Error('NIH 3D creator is not explicit on the entry page.');
const fileMatch = normalizedPage.match(/"fileId":(\d+),"s3Location":"[^"]+","uploadDate":"[^"]+","name":"glomerulus-nih3d\.glb"/);
const runMatch = normalizedPage.match(/"prefectRunId":"([0-9a-f-]+)"/i);
const submissionMatch = normalizedPage.match(/"submissionId":(\d+)/);
const versionMatch = normalizedPage.match(/Version:\s*([0-9a-f]{20,})/i);
if (!fileMatch || !runMatch || !submissionMatch || !versionMatch) throw new Error('NIH 3D versioned GLB download metadata is incomplete.');
const creator = creatorMatch[1].trim();
const fileId = fileMatch[1];
const sourceRevision = versionMatch[1];
const directory = path.resolve('public/assets/motion/models/nih3d-glomerulus');
await mkdir(directory, { recursive: true });
const target = path.join(directory, 'glomerulus-nih3d.glb');
const manifestPath = path.join(directory, 'ingestion-manifest.json');
let manifest;
try { manifest = JSON.parse(await readFile(manifestPath, 'utf8')); } catch { manifest = null; }
let validCache = false;
if (manifest?.sourceRevision === sourceRevision && manifest?.license?.spdxId === 'CC-BY-4.0') {
  try {
    const bytes = await readFile(target);
    validCache = createHash('sha256').update(bytes).digest('hex') === manifest.sha256;
  } catch {}
}
if (!validCache) {
  const downloadUrl = `https://3d.nih.gov/api/submissions/${submissionMatch[1]}/runs/${runMatch[1]}/output-files/${fileId}`;
  const response = await fetch(downloadUrl);
  if (!response.ok) throw new Error(`NIH 3D GLB download failed: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 1024 * 1024 || bytes.toString('ascii', 0, 4) !== 'glTF') throw new Error('NIH 3D response is not a valid GLB payload.');
  const rawPath = `${target}.source`;
  await writeFile(rawPath, bytes);
  try {
    execFileSync('npx', ['--yes', '@gltf-transform/cli@4.2.1', 'optimize', rawPath, target, '--compress', 'meshopt', '--simplify', 'false', '--texture-compress', 'false'], { stdio: 'inherit' });
  } finally {
    await import('node:fs/promises').then(fs => fs.rm(rawPath, { force: true }));
  }
}
const bytes = await readFile(target);
const sha256 = createHash('sha256').update(bytes).digest('hex');
const record = {
  id: 'nih3d-kidney-glomerulus-ftu', version: '2.0.0', title: 'Kidney, Glomerulus Functional Tissue Unit (FTU), 3D',
  source: '/assets/motion/models/nih3d-glomerulus/glomerulus-nih3d.glb',
  sourceUrl: pageUrl,
  sourceRevision,
  creator,
  organization: 'Human Reference Atlas (HRA)',
  license: {
    name: 'Creative Commons Attribution 4.0 International', spdxId: 'CC-BY-4.0',
    url: licenseMatch[1], attributionRequired: true,
    attributionText: `${creator} / Human Reference Atlas. Kidney, Glomerulus Functional Tissue Unit (FTU), 3D. NIH 3D entry 3DPX-023604, version 2. Licensed under CC BY 4.0. ${pageUrl}`,
    sourceUrl: pageUrl, sourceRevision, retrievedAt: new Date().toISOString(), author: creator,
  },
  units: 'm', unitScale: 1, pivot: [0, 0, 0], memoryBudgetBytes: 192 * 1024 * 1024,
  fallbackPrimitive: 'medical-molecule', fallbackPolicy: 'none', reviewStatus: 'pending',
  retrievedAt: new Date().toISOString(), bytes: bytes.length, sha256,
  upstreamFileId: fileId, sourceLicenseVerified: true,
  scientificReview: 'pending', runtimeReview: 'pending', visualReview: 'pending',
  approvalRequirements: ['review anatomy and all labelled structures against source', 'measure decoded GPU memory on target devices', 'review close-up and wide renders', 'verify CC BY 4.0 attribution in rendered export', 'record reviewer identity and date before approval'],
};
await writeFile(manifestPath, `${JSON.stringify(record, null, 2)}\n`);
console.log(`NIH glomerulus ingested: ${bytes.length} bytes, SHA-256 ${sha256}; status=pending.`);
