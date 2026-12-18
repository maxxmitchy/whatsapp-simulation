#!/usr/bin/env node
/** Build a reproducible attribution ledger from verified local Motion assets. */
import { createHash } from 'node:crypto';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('public/assets/motion');
const output = path.join(root, 'attribution-ledger.json');
const polyHavenLicense = { spdxId: 'CC0-1.0', name: 'Creative Commons Zero v1.0 Universal', url: 'https://creativecommons.org/publicdomain/zero/1.0/', attributionRequired: false };
const sha256 = async file => createHash('sha256').update(await readFile(file)).digest('hex');
const entries = [];

async function verifyFiles(directory, files) {
  if (!Array.isArray(files) || files.length === 0) throw new Error(`No file fingerprints declared in ${directory}`);
  for (const file of files) {
    if (!file.path || file.path.startsWith('/') || file.path.split('/').includes('..')) throw new Error(`Unsafe asset path in ${directory}`);
    const fullPath = path.join(directory, file.path);
    const actualBytes = (await stat(fullPath)).size;
    const actualHash = await sha256(fullPath);
    if (actualBytes !== file.bytes || actualHash !== file.sha256) throw new Error(`Asset integrity mismatch: ${fullPath}`);
    file.verified = true;
  }
  return files;
}

for (const slug of await readdir(path.join(root, 'models'))) {
  const directory = path.join(root, 'models', slug);
  if (!(await stat(directory)).isDirectory()) continue;
  const manifestPath = path.join(directory, 'ingestion-manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (!manifest.sourceUrl?.startsWith('https://polyhaven.com/a/')) continue;
  const infoResponse = await fetch(`https://api.polyhaven.com/info/${slug}`);
  if (!infoResponse.ok) throw new Error(`Poly Haven metadata failed for ${slug}: ${infoResponse.status}`);
  const info = await infoResponse.json();
  const creators = Object.keys(info.authors ?? {});
  if (!creators.length || !info.files_hash) throw new Error(`Creator or upstream revision missing for ${slug}`);
  const files = await verifyFiles(directory, manifest.files);
  const sourceUrl = `https://polyhaven.com/a/${slug}`;
  entries.push({ id: manifest.id, title: info.name ?? manifest.title, kind: 'model', sourceUrl, sourceRevision: info.files_hash, creators, license: polyHavenLicense, files, reviewStatus: 'pending', creditLine: `${creators.join(', ')} / Poly Haven — ${info.name ?? manifest.title} (CC0 1.0; attribution appreciated, not required). ${sourceUrl}` });
  manifest.creator = creators;
  manifest.sourceRevision = info.files_hash;
  manifest.license = { ...polyHavenLicense, sourceUrl, sourceRevision: info.files_hash, retrievedAt: manifest.retrievedAt, author: creators.join(', ') };
  manifest.files = files;
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

const hdriManifestPath = path.join(root, 'hdri', 'ingestion-manifest.json');
const hdriRecords = JSON.parse(await readFile(hdriManifestPath, 'utf8'));
for (const manifest of hdriRecords) {
  const slug = path.basename(manifest.source, '.hdr');
  const response = await fetch(`https://api.polyhaven.com/info/${slug}`);
  if (!response.ok) throw new Error(`Poly Haven metadata failed for ${slug}: ${response.status}`);
  const info = await response.json();
  const creators = Object.keys(info.authors ?? {});
  if (!creators.length || !info.files_hash) throw new Error(`Creator or upstream revision missing for ${slug}`);
  const filePath = path.join(root, 'hdri', `${slug}.hdr`);
  const actualBytes = (await stat(filePath)).size;
  const actualHash = await sha256(filePath);
  if (actualBytes !== manifest.bytes || actualHash !== manifest.sha256) throw new Error(`HDRI integrity mismatch: ${filePath}`);
  const sourceUrl = `https://polyhaven.com/a/${slug}`;
  manifest.author = creators.join(', ');
  manifest.sourceRevision = info.files_hash;
  manifest.license = { ...polyHavenLicense, sourceUrl, sourceRevision: info.files_hash, retrievedAt: manifest.retrievedAt, author: creators.join(', ') };
  entries.push({ id: manifest.id, title: info.name ?? manifest.title, kind: 'hdri', sourceUrl, sourceRevision: info.files_hash, creators, license: polyHavenLicense, files: [{ path: path.basename(filePath), bytes: actualBytes, sha256: actualHash }], reviewStatus: 'pending', creditLine: `${creators.join(', ')} / Poly Haven — ${info.name ?? manifest.title} (CC0 1.0; attribution appreciated, not required). ${sourceUrl}` });
}
const nihDirectory = path.join(root, 'models', 'nih3d-glomerulus');
try {
  const nihManifest = JSON.parse(await readFile(path.join(nihDirectory, 'ingestion-manifest.json'), 'utf8'));
  const nihFile = path.join(nihDirectory, path.basename(nihManifest.source));
  const actualBytes = (await stat(nihFile)).size;
  const actualHash = await sha256(nihFile);
  if (actualBytes !== nihManifest.bytes || actualHash !== nihManifest.sha256) throw new Error('NIH glomerulus binary integrity mismatch.');
  if (nihManifest.license?.spdxId !== 'CC-BY-4.0' || !nihManifest.license?.attributionText || !nihManifest.creator) throw new Error('NIH glomerulus rights metadata is incomplete.');
  entries.push({ id: nihManifest.id, title: nihManifest.title, kind: 'model', sourceUrl: nihManifest.sourceUrl, sourceRevision: nihManifest.sourceRevision, creators: [nihManifest.creator], license: nihManifest.license, files: [{ path: path.basename(nihFile), bytes: actualBytes, sha256: actualHash }], reviewStatus: 'pending', creditLine: nihManifest.license.attributionText });
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

entries.sort((a, b) => a.id.localeCompare(b.id));
await writeFile(hdriManifestPath, `${JSON.stringify(hdriRecords, null, 2)}\n`);
await writeFile(output, `${JSON.stringify({ schemaVersion: 1, generatedAt: new Date().toISOString(), entries }, null, 2)}\n`);
console.log(`Wrote ${entries.length} verified, pending asset credits to ${output}`);
