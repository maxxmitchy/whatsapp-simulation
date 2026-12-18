#!/usr/bin/env node
/** Download and fingerprint reviewed Poly Haven HDRIs. All outputs remain pending. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const slugs = process.argv.slice(2);
if (!slugs.length) {
  console.error('Usage: node scripts/ingest-polyhaven-hdri.mjs studio_small_09 [studio_small_08 ...]');
  process.exit(2);
}
const root = path.resolve('public/assets/motion/hdri');
await mkdir(root, { recursive: true });
const records = [];
for (const slug of slugs) {
  if (!/^[a-z0-9_]+$/.test(slug)) throw new Error(`Invalid Poly Haven asset slug: ${slug}`);
  const response = await fetch(`https://api.polyhaven.com/files/${slug}`);
  if (!response.ok) throw new Error(`Poly Haven metadata request failed for ${slug}: ${response.status}`);
  const files = await response.json();
  const hdrCandidates = [];
  const walk = (node, trail = []) => {
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      const next = [...trail, key];
      if (value && typeof value === 'object' && typeof value.url === 'string' && /\.hdr(?:$|\?)/i.test(value.url)) hdrCandidates.push({ trail: next, ...value });
      else if (value && typeof value === 'object') walk(value, next);
    }
  };
  walk(files);
  const selected = hdrCandidates
    .filter(item => item.trail.some(part => /1k|1000/i.test(part)))
    .sort((a, b) => a.url.length - b.url.length)[0] ?? hdrCandidates.sort((a, b) => a.url.length - b.url.length)[0];
  if (!selected) throw new Error(`No downloadable .hdr file found for ${slug}; refusing to guess a file URL.`);
  const assetResponse = await fetch(selected.url);
  if (!assetResponse.ok) throw new Error(`HDRI download failed for ${slug}: ${assetResponse.status}`);
  const bytes = Buffer.from(await assetResponse.arrayBuffer());
  if (bytes.length < 1024 || bytes.subarray(0, 10).toString('ascii') !== '#?RADIANCE') throw new Error(`Downloaded file for ${slug} is not a valid Radiance HDR.`);
  const filename = `${slug}.hdr`;
  const target = path.join(root, filename);
  await writeFile(target, bytes);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  records.push({
    id: `polyhaven-${slug.replaceAll('_', '-')}-hdri`, version: '1.0.0', title: slug.replaceAll('_', ' '),
    source: `/assets/motion/hdri/${filename}`,
    sourceUrl: `https://polyhaven.com/a/${slug}`, license: 'CC0-1.0',
    retrievedAt: new Date().toISOString(), sha256, bytes: bytes.length,
    sourceFilePath: selected.trail.join('/'), reviewStatus: 'pending',
    note: 'Pending human verification of exact creator attribution, source revision, image dimensions, renderer appearance and production approval.',
  });
  console.log(`${slug}: ${bytes.length} bytes sha256=${sha256}`);
}
const manifestPath = path.join(root, 'ingestion-manifest.json');
let existing = [];
try { existing = JSON.parse(await readFile(manifestPath, 'utf8')); } catch {}
const byId = new Map(existing.map(item => [item.id, item]));
for (const record of records) byId.set(record.id, record);
await writeFile(manifestPath, `${JSON.stringify([...byId.values()], null, 2)}\n`);
console.log(`Wrote ${records.length} pending HDRI record(s) to ${manifestPath}`);
