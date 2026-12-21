#!/usr/bin/env node
/** Verify every ingested Poly Haven HDRI's provenance, dimensions, review governance, and runtime mirror parity. */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  MOTION_HDRI_INGESTION_MANIFEST,
  validateMotionHdriManifestEntry,
} from '../src/lib/motion/motionHdriManifest.ts';

const root = path.resolve('public/assets/motion/hdri');
const manifestPath = path.join(root, 'ingestion-manifest.json');
const entries = JSON.parse(await readFile(manifestPath, 'utf8'));
if (!Array.isArray(entries) || entries.length < 5) {
  throw new Error(`Expected at least five curated HDRI manifests; found ${Array.isArray(entries) ? entries.length : 'invalid data'}.`);
}

const seen = new Set();
for (const entry of entries) {
  if (!entry || typeof entry !== 'object') throw new Error('HDRI manifest entries must be objects.');
  if (typeof entry.slug !== 'string' || !/^[a-z0-9_]+$/.test(entry.slug) || seen.has(entry.slug)) {
    throw new Error(`HDRI slug is invalid or duplicated: ${String(entry.slug)}`);
  }
  seen.add(entry.slug);
  const issues = validateMotionHdriManifestEntry(entry);
  if (issues.length > 0) {
    throw new Error(`${entry.slug} failed HDRI manifest validation: ${issues.join(' ')}`);
  }
  if (!['pending', 'approved'].includes(entry.reviewStatus)) {
    throw new Error(`${entry.slug} has unsupported HDRI reviewStatus "${entry.reviewStatus}".`);
  }
  if (!/^[a-f0-9]{7,64}$/i.test(entry.sourceRevision ?? '')) throw new Error(`${entry.slug} is missing an immutable upstream revision.`);
  if (!/^[a-f0-9]{64}$/i.test(entry.sha256 ?? '')) throw new Error(`${entry.slug} is missing a SHA-256 checksum.`);
  if (!Number.isSafeInteger(entry.bytes) || entry.bytes < 1024) throw new Error(`${entry.slug} has an invalid byte count.`);
  if (!entry.author || typeof entry.author !== 'string' || !entry.author.trim()) throw new Error(`${entry.slug} is missing its creator record.`);
  if (
    entry.license?.spdxId !== 'CC0-1.0' ||
    entry.license?.sourceRevision !== entry.sourceRevision ||
    entry.license?.sourceUrl !== entry.sourceUrl ||
    entry.license?.author !== entry.author ||
    entry.license?.retrievedAt !== entry.retrievedAt
  ) {
    throw new Error(`${entry.slug} has incomplete or inconsistent CC0 provenance metadata.`);
  }
  if (
    !entry.dimensions ||
    !Number.isSafeInteger(entry.dimensions.width) ||
    !Number.isSafeInteger(entry.dimensions.height) ||
    entry.dimensions.width < 16 ||
    entry.dimensions.height < 8
  ) {
    throw new Error(`${entry.slug} has invalid Radiance dimensions.`);
  }
  const expectedSource = `/assets/motion/hdri/${entry.slug}.hdr`;
  if (entry.source !== expectedSource) throw new Error(`${entry.slug} source path does not match its canonical slug.`);

  const bytes = await readFile(path.join(root, `${entry.slug}.hdr`));
  if (bytes.byteLength !== entry.bytes) throw new Error(`${entry.slug} byte count mismatch.`);
  if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error(`${entry.slug} SHA-256 integrity check failed.`);
  if (bytes.subarray(0, 10).toString('ascii') !== '#?RADIANCE') throw new Error(`${entry.slug} is not a valid Radiance HDR.`);
  const header = bytes.subarray(0, Math.min(bytes.length, 8192)).toString('ascii');
  const resolution = header.match(/(?:^|\n)([+-])([XY])\s+(\d+)\s+([+-])([XY])\s+(\d+)(?:\r?\n)/);
  if (!resolution || resolution[2] === resolution[5]) throw new Error(`${entry.slug} has no valid XY resolution header.`);
  const first = Number(resolution[3]);
  const second = Number(resolution[6]);
  const actualWidth = resolution[2] === 'X' ? first : second;
  const actualHeight = resolution[2] === 'Y' ? first : second;
  if (actualWidth !== entry.dimensions.width || actualHeight !== entry.dimensions.height) {
    throw new Error(`${entry.slug} declared dimensions do not match its Radiance header.`);
  }

  const runtimeMirror = MOTION_HDRI_INGESTION_MANIFEST.find(item => item.slug === entry.slug);
  if (!runtimeMirror) {
    throw new Error(`${entry.slug} is missing from runtime MOTION_HDRI_INGESTION_MANIFEST.`);
  }
  if (
    runtimeMirror.sha256 !== entry.sha256 ||
    runtimeMirror.bytes !== entry.bytes ||
    runtimeMirror.sourceRevision !== entry.sourceRevision ||
    runtimeMirror.reviewStatus !== entry.reviewStatus
  ) {
    throw new Error(`${entry.slug} runtime HDRI manifest mirror does not match disk ingestion-manifest.json.`);
  }

  console.log(`${entry.id}@${entry.version}: provenance and binary verified; ${actualWidth}x${actualHeight}; review=${entry.reviewStatus}`);
}
console.log(`Verified ${entries.length} Poly Haven HDRI(s).`);
