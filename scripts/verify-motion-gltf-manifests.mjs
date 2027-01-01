#!/usr/bin/env node
/** Fail the asset build if any downloaded GLTF manifest violates governance, budgets, or runtime parity. */
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { validateMotionGltfManifestEntry } from '../src/lib/motion/motionGltfManifest.ts';
import { MOTION_INGESTED_MODEL_SNAPSHOTS } from '../src/lib/motion/motionAssetReviewCenter.ts';

const root = path.resolve('public/assets/motion/models');
let verified = 0;

const MAX_BINARY_BYTES = 2 * 1024 * 1024;
const MAX_TRIANGLES = 30_000;

function parseGltfDocument(filePath, bytes) {
  if (filePath.toLowerCase().endsWith('.gltf')) return JSON.parse(bytes.toString('utf8'));
  if (filePath.toLowerCase().endsWith('.glb')) {
    if (bytes.byteLength < 20 || bytes.readUInt32LE(0) !== 0x46546c67) throw new Error('Invalid GLB header.');
    const declaredLength = bytes.readUInt32LE(8);
    if (declaredLength !== bytes.byteLength) throw new Error('GLB declared length does not match the downloaded payload.');
    let offset = 12;
    while (offset + 8 <= bytes.byteLength) {
      const chunkLength = bytes.readUInt32LE(offset);
      const chunkType = bytes.readUInt32LE(offset + 4);
      offset += 8;
      if (offset + chunkLength > bytes.byteLength) throw new Error('GLB chunk exceeds the downloaded payload.');
      if (chunkType === 0x4e4f534a) return JSON.parse(bytes.subarray(offset, offset + chunkLength).toString('utf8').replace(/\0+$/g, '').trim());
      offset += chunkLength;
    }
    throw new Error('GLB is missing its JSON chunk.');
  }
  throw new Error(`Unsupported GLTF document extension: ${filePath}`);
}

function readImageDimensions(filePath, bytes) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === '.png' && bytes.byteLength >= 24) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (extension === '.jpg' || extension === '.jpeg') {
    let offset = 2;
    while (offset + 9 < bytes.byteLength) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      const marker = bytes[offset + 1];
      offset += 2;
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const segmentLength = bytes.readUInt16BE(offset);
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return { height: bytes.readUInt16BE(offset + 3), width: bytes.readUInt16BE(offset + 5) };
      }
      offset += Math.max(2, segmentLength);
    }
  }
  throw new Error(`Cannot read decoded texture dimensions from ${filePath}.`);
}

function countVisibleTriangles(gltf) {
  const meshInstances = new Map();
  for (const node of gltf.nodes ?? []) {
    if (!Number.isInteger(node.mesh)) continue;
    let instances = 1;
    const attributes = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
    if (attributes && typeof attributes === 'object') {
      const accessorIndex = Object.values(attributes).find(Number.isInteger);
      const instanceCount = Number.isInteger(accessorIndex) ? gltf.accessors?.[accessorIndex]?.count : undefined;
      if (Number.isInteger(instanceCount) && instanceCount > 0) instances = instanceCount;
    }
    meshInstances.set(node.mesh, (meshInstances.get(node.mesh) ?? 0) + instances);
  }
  let triangles = 0;
  for (const [meshIndex, mesh] of (gltf.meshes ?? []).entries()) {
    const instances = meshInstances.get(meshIndex) ?? 0;
    if (!instances) continue;
    for (const primitive of mesh.primitives ?? []) {
      const mode = primitive.mode ?? 4;
      if (![4, 5, 6].includes(mode)) continue;
      const accessor = Number.isInteger(primitive.indices)
        ? gltf.accessors?.[primitive.indices]
        : gltf.accessors?.[primitive.attributes?.POSITION];
      const count = accessor?.count ?? 0;
      const primitiveTriangles = mode === 4 ? Math.floor(count / 3) : Math.max(0, count - 2);
      triangles += primitiveTriangles * instances;
    }
  }
  return triangles;
}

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
  if (!['pending', 'approved'].includes(entry.reviewStatus)) {
    throw new Error(`${slug} has unsupported reviewStatus "${entry.reviewStatus}".`);
  }
  if (entry.reviewStatus === 'pending' && (entry.reviewedBy !== undefined || entry.reviewedAt !== undefined)) {
    throw new Error(`${slug} is pending and must not declare top-level reviewedBy/reviewedAt (use ownerApprovalOverride for authorization records).`);
  }

  const provenance = entry.license;
  if (typeof provenance.spdxId !== 'string' || !provenance.spdxId.trim()) throw new Error(`${slug} is missing its exact SPDX license identifier.`);
  if (typeof provenance.sourceUrl !== 'string' || !/^https:\/\//i.test(provenance.sourceUrl)) throw new Error(`${slug} is missing its original HTTPS source URL.`);
  if (typeof provenance.sourceRevision !== 'string' || !/^[a-f0-9]{7,64}$/i.test(provenance.sourceRevision)) throw new Error(`${slug} is missing its immutable source content revision.`);
  if (typeof provenance.author !== 'string' || !provenance.author.trim()) throw new Error(`${slug} is missing its creator or rights-holder record.`);
  if (typeof provenance.retrievedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(provenance.retrievedAt) || !Number.isFinite(Date.parse(provenance.retrievedAt))) {
    throw new Error(`${slug} is missing a valid UTC binary retrieval timestamp.`);
  }

  const sourcePrefix = `/assets/motion/models/${slug}/`;
  if (typeof entry.source !== 'string' || !entry.source.startsWith(sourcePrefix)) {
    throw new Error(`${slug} source must resolve to a file inside its own asset directory.`);
  }
  const sourcePath = path.resolve(directory, entry.source.slice(sourcePrefix.length));

  if (entry.id === 'nih3d-kidney-glomerulus-ftu') {
    if (entry.reviewStatus !== 'pending') {
      throw new Error('NIH 3D glomerulus mesh must remain pending while exceeding the 2 MiB budget and lacking runtime metadata.');
    }
    if (!entry.ownerApprovalOverride?.approvedBy || !entry.ownerApprovalOverride?.approvedAt) {
      throw new Error('NIH 3D glomerulus manifest must preserve its ownerApprovalOverride authorization record.');
    }
    let hasLocalNihBinary = true;
    try {
      await stat(sourcePath);
    } catch (error) {
      if (error?.code === 'ENOENT') {
        hasLocalNihBinary = false;
      } else {
        throw error;
      }
    }
    if (!hasLocalNihBinary) {
      if (typeof entry.sha256 !== 'string' || typeof entry.bytes !== 'number' || entry.bytes <= MAX_BINARY_BYTES) {
        throw new Error(`${slug} pending manifest is missing valid recorded checksum/size metadata.`);
      }
      console.warn(
        `${slug}: pending-only 19 MiB binary is not cached locally (upstream NIH 3D unavailable); verified manifest provenance and fail-closed pending governance.`,
      );
      verified += 1;
      continue;
    }
  }

  let binaryBytes = 0;
  if (Array.isArray(entry.files) && entry.files.length > 0) {
    for (const file of entry.files) {
      await verifyPayloadFile(directory, file.path, file);
      if (typeof file.path === 'string' && /\.(?:bin|glb)$/i.test(file.path)) {
        binaryBytes += file.bytes ?? (await stat(path.resolve(directory, file.path))).size;
      }
    }
  } else if (typeof entry.sha256 === 'string' && typeof entry.bytes === 'number') {
    await verifyPayloadFile(directory, entry.source.slice(sourcePrefix.length), {
      bytes: entry.bytes,
      sha256: entry.sha256,
    });
  } else {
    throw new Error(`${slug} has no checksummed model payload declaration.`);
  }

  const sourceBytes = await readFile(sourcePath);
  const gltf = parseGltfDocument(sourcePath, sourceBytes);
  const triangles = countVisibleTriangles(gltf);
  if (binaryBytes === 0 && sourcePath.toLowerCase().endsWith('.glb')) binaryBytes = sourceBytes.byteLength;

  if (binaryBytes > MAX_BINARY_BYTES && entry.reviewStatus === 'approved') {
    throw new Error(`${slug} approved binary payload exceeds the 2 MiB production limit (${binaryBytes} bytes).`);
  }
  if (binaryBytes > MAX_BINARY_BYTES) {
    console.warn(`${slug}: pending-only binary payload is ${binaryBytes} bytes (> 2 MiB); it remains non-promotable until reduced and re-reviewed.`);
  }
  if (triangles <= 0 || (triangles > MAX_TRIANGLES && entry.reviewStatus === 'approved')) {
    throw new Error(`${slug} approved triangle budget must be 1–${MAX_TRIANGLES}; found ${triangles}.`);
  }
  if (triangles > MAX_TRIANGLES) {
    console.warn(`${slug}: pending-only model has ${triangles} triangles (> ${MAX_TRIANGLES}); it remains non-promotable until reduced and re-reviewed.`);
  }

  const registered = MOTION_INGESTED_MODEL_SNAPSHOTS.find(snapshot => snapshot.manifest.id === entry.id)?.manifest;
  if (registered) {
    const registryIssues = validateMotionGltfManifestEntry(registered);
    if (registryIssues.length) throw new Error(`${slug} runtime review manifest is invalid: ${registryIssues.join(' ')}`);
    if (registered.reviewStatus !== entry.reviewStatus) {
      throw new Error(`${slug} runtime reviewStatus (${registered.reviewStatus}) does not match disk ingestion-manifest.json (${entry.reviewStatus}).`);
    }
    if (registered.triangleCount !== undefined && registered.triangleCount !== triangles) {
      throw new Error(`${slug} runtime triangle count mismatch: registry=${registered.triangleCount}, source=${triangles}.`);
    }
    if (registered.binarySource) {
      const binaryRelativePath = registered.binarySource.slice(sourcePrefix.length);
      const binaryFile = entry.files?.find(file => file.path === binaryRelativePath);
      if (!binaryFile || binaryFile.bytes !== registered.binarySizeBytes || binaryFile.sha256 !== registered.binarySha256) {
        throw new Error(`${slug} runtime binary URL/size/SHA-256 metadata does not match the checksummed ingestion manifest.`);
      }
    }
    if (registered.textureCount !== undefined || registered.maxTextureDimension !== undefined) {
      const textureFiles = (entry.files ?? []).filter(file => /\.(?:jpe?g|png)$/i.test(file.path));
      const dimensions = await Promise.all(textureFiles.map(async file => readImageDimensions(file.path, await readFile(path.resolve(directory, file.path)))));
      const maxTextureDimension = dimensions.reduce((max, image) => Math.max(max, image.width, image.height), 0);
      if (registered.textureCount !== textureFiles.length || registered.maxTextureDimension !== maxTextureDimension) {
        throw new Error(`${slug} runtime texture inventory does not match the ingested image files.`);
      }
    }
  }

  verified += 1;
  console.log(`${entry.id}@${entry.version}: valid, ${triangles} visible triangles, ${binaryBytes} binary bytes, rights metadata complete, review=${entry.reviewStatus}`);
}

if (verified < 3) throw new Error(`Expected at least three curated GLTF manifests; found ${verified}.`);
console.log(`Verified ${verified} GLTF manifest(s).`);
