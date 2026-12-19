#!/usr/bin/env node
/** Fail the asset build if any downloaded GLTF manifest is incomplete or pre-approved. */
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { MOTION_GLTF_MAX_BINARY_BYTES, validateMotionGltfManifestEntry } from '../src/lib/motion/motionGltfManifest.ts';

const root = path.resolve('public/assets/motion/models');
let verified = 0;

async function verifyPayloadFile(directory, relativePath, expected) {
  if (typeof relativePath !== 'string' || !relativePath.trim() || path.isAbsolute(relativePath)) {
    throw new Error(`Unsafe GLTF payload path: ${String(relativePath)}`);
  }
  const target = path.resolve(directory, relativePath);
  const fromDirectory = path.relative(directory, target);
  if (!fromDirectory || fromDirectory.startsWith('..') || path.isAbsolute(fromDirectory)) {
    throw new Error(`GLTF payload path escapes its asset directory: ${relativePath}`);
  }
  const bytes = await readFile(target);
  const binaryLimit = Number.isInteger(expected.maxBinaryBytes)
    ? Math.min(MOTION_GLTF_MAX_BINARY_BYTES, expected.maxBinaryBytes)
    : MOTION_GLTF_MAX_BINARY_BYTES;
  if (/\.(?:glb|bin)$/i.test(relativePath) && bytes.byteLength > binaryLimit) {
    throw new Error(`${relativePath} exceeds its ${binaryLimit}-byte GLTF binary ceiling (${bytes.byteLength} bytes).`);
  }
  if (expected.bytes !== undefined && bytes.byteLength !== expected.bytes) {
    throw new Error(`${relativePath} byte count mismatch: expected ${expected.bytes}, received ${bytes.byteLength}.`);
  }
  if (expected.sha256 && createHash('sha256').update(bytes).digest('hex') !== expected.sha256) {
    throw new Error(`${relativePath} SHA-256 integrity check failed.`);
  }
  if (expected.md5 && createHash('md5').update(bytes).digest('hex') !== expected.md5) {
    throw new Error(`${relativePath} MD5 integrity check failed.`);
  }
  if (!expected.sha256 && !expected.md5) {
    throw new Error(`${relativePath} has no verifiable checksum.`);
  }
}
for (const slug of await readdir(root)) {
  const directory = path.join(root, slug);
  if (!(await stat(directory)).isDirectory()) continue;
  const manifestPath = path.join(directory, 'ingestion-manifest.json');
  let entry;
  try { entry = JSON.parse(await readFile(manifestPath, 'utf8')); } catch { continue; }
  if (!entry.source || !entry.id) continue;
  const issues = validateMotionGltfManifestEntry(entry);
  if (issues.length) throw new Error(`${slug} has an invalid Motion GLTF manifest: ${issues.join(' ')}`);
  if (entry.reviewStatus !== 'pending') throw new Error(`${slug} must remain pending until a human reviewer records approval.`);

  const provenance = entry.license;
  if (typeof provenance.spdxId !== 'string' || !provenance.spdxId.trim()) throw new Error(`${slug} is missing its exact SPDX license identifier.`);
  if (typeof provenance.sourceUrl !== 'string' || !/^https:\/\//i.test(provenance.sourceUrl)) throw new Error(`${slug} is missing its original HTTPS source URL.`);
  if (typeof provenance.sourceRevision !== 'string' || !/^[a-f0-9]{7,64}$/i.test(provenance.sourceRevision)) throw new Error(`${slug} is missing its immutable source content revision.`);
  if (typeof provenance.author !== 'string' || !provenance.author.trim()) throw new Error(`${slug} is missing its creator or rights-holder record.`);
  if (typeof provenance.retrievedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(provenance.retrievedAt) || !Number.isFinite(Date.parse(provenance.retrievedAt))) {
    throw new Error(`${slug} is missing a valid UTC binary retrieval timestamp.`);
  }

  if (Array.isArray(entry.files) && entry.files.length > 0) {
    for (const file of entry.files) {
      await verifyPayloadFile(directory, file.path, { ...file, maxBinaryBytes: entry.maxBinaryBytes });
    }
  } else if (typeof entry.sha256 === 'string' && typeof entry.bytes === 'number') {
    const prefix = `/assets/motion/models/${slug}/`;
    if (typeof entry.source !== 'string' || !entry.source.startsWith(prefix)) {
      throw new Error(`${slug} source must resolve to a file inside its own asset directory.`);
    }
    await verifyPayloadFile(directory, entry.source.slice(prefix.length), {
      bytes: entry.bytes,
      sha256: entry.sha256,
      maxBinaryBytes: entry.maxBinaryBytes,
    });
  } else {
    throw new Error(`${slug} has no checksummed model payload declaration.`);
  }

  verified += 1;
  console.log(`${entry.id}@${entry.version}: valid, rights metadata complete, review=pending`);
}
if (verified < 3) throw new Error(`Expected at least three curated GLTF manifests; found ${verified}.`);
console.log(`Verified ${verified} pending GLTF manifest(s).`);
