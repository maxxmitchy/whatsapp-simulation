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
  const apiHeaders = {
    'User-Agent': 'WhatsAppSimulationMotionStudio/1.0 (https://github.com/maxxmitchy/whatsapp-simulation; HDRI ingestion)',
  };
  const [response, infoResponse] = await Promise.all([
    fetch(`https://api.polyhaven.com/files/${slug}`, { headers: apiHeaders }),
    fetch(`https://api.polyhaven.com/info/${slug}`, { headers: apiHeaders }),
  ]);
  if (!response.ok) throw new Error(`Poly Haven file metadata request failed for ${slug}: ${response.status}`);
  if (!infoResponse.ok) throw new Error(`Poly Haven provenance request failed for ${slug}: ${infoResponse.status}`);
  const files = await response.json();
  const info = await infoResponse.json();
  const authors = info.authors && typeof info.authors === 'object' ? Object.keys(info.authors).filter(Boolean) : [];
  if (!/^[a-f0-9]{7,64}$/i.test(info.files_hash ?? '')) throw new Error(`Poly Haven did not provide an immutable content revision for ${slug}.`);
  if (authors.length === 0) throw new Error(`Poly Haven did not provide creator metadata for ${slug}.`);
  const sourceRevision = info.files_hash;
  const author = authors.join(', ');
  const retrievedAt = new Date().toISOString();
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
  const header = bytes.subarray(0, Math.min(bytes.length, 8192)).toString('ascii');
  const resolution = header.match(/(?:^|\\n)([+-])([XY])\\s+(\\d+)\\s+([+-])([XY])\\s+(\\d+)(?:\\r?\\n)/);
  if (!resolution || resolution[2] === resolution[5]) throw new Error(`Radiance HDR header has no valid XY resolution for ${slug}.`);
  const firstAxis = Number(resolution[3]);
  const secondAxis = Number(resolution[6]);
  const dimensions = {
    width: resolution[2] === 'X' ? firstAxis : secondAxis,
    height: resolution[2] === 'Y' ? firstAxis : secondAxis,
  };
  if (!Number.isSafeInteger(dimensions.width) || !Number.isSafeInteger(dimensions.height) || dimensions.width < 16 || dimensions.height < 8) {
    throw new Error(`Radiance HDR dimensions are invalid for ${slug}.`);
  }
  const sourceUrl = `https://polyhaven.com/a/${slug}`;
  records.push({
    id: `polyhaven-${slug.replaceAll('_', '-')}-hdri`,
    slug,
    version: '1.0.0',
    title: typeof info.name === 'string' && info.name.trim() ? info.name : slug.replaceAll('_', ' '),
    source: `/assets/motion/hdri/${filename}`,
    sourceUrl,
    sourceRevision,
    retrievedAt,
    sha256,
    bytes: bytes.length,
    dimensions,
    sourceFilePath: selected.trail.join('/'),
    author,
    license: {
      spdxId: 'CC0-1.0',
      name: 'Creative Commons Zero v1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
      attributionRequired: false,
      sourceUrl,
      sourceRevision,
      retrievedAt,
      author,
    },
    reviewStatus: 'pending',
    note: 'Pending human visual and runtime review. Creator, immutable source revision, Radiance dimensions and binary SHA-256 were verified at ingestion.',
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
