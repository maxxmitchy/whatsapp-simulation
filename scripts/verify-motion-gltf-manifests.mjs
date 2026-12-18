#!/usr/bin/env node
/** Fail the asset build if any downloaded GLTF manifest is incomplete or pre-approved. */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { validateMotionGltfManifestEntry } from '../src/lib/motion/motionGltfManifest.ts';

const root = path.resolve('public/assets/motion/models');
let verified = 0;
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
  verified += 1;
  console.log(`${entry.id}@${entry.version}: valid, rights metadata complete, review=pending`);
}
if (verified < 3) throw new Error(`Expected at least three curated GLTF manifests; found ${verified}.`);
console.log(`Verified ${verified} pending GLTF manifest(s).`);
