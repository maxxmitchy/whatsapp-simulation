import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMotionGltfTimestampForInput, parseMotionGltfTimestampFromInput, resolveMotionGltfInspectorEdit } from './motionGltfManifest';
import * as THREE from 'three';
import {
  assertMotionGltfManifestUsable,
  disposeMotionGltfScene,
  createMotionGltfNormalizedRoot,
  estimateMotionGltfMemoryBytes,
  estimateMotionGltfTriangleCount,
  inspectMotionGltfTextureBudget,
  verifyApprovedMotionGltfBinary,
  getMotionGltfEffectiveUnitScale,
  normalizeMotionGltfScene,
  MotionGltfAssetCache,
  resolveMotionGltfSourceUrl,
  validateMotionGltfBounds,
  validateMotionGltfManifestEntry,
  type MotionGltfManifestEntry,
  type MotionGltfLoadResult,
} from './motionGltfAssets';

const validEntry = (): MotionGltfManifestEntry => ({
  id: 'editorial-city-model',
  version: '1.0.0',
  title: 'Editorial City Model',
  source: 'https://cdn.example.com/models/city.glb',
  license: {
    name: 'CC BY 4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    attributionRequired: true,
    attributionText: 'City model by Example Artist',
    spdxId: 'CC-BY-4.0',
    sourceUrl: 'https://github.com/example/city-model',
    sourceRevision: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0',
    retrievedAt: '2026-12-15T00:00:00Z',
    author: 'Example Artist',
  },
  units: 'm',
  unitScale: 1,
  pivot: [0, 0, 0],
  expectedBounds: { min: [-1, -1, -1], max: [1, 1, 1] },
  memoryBudgetBytes: 32 * 1024 * 1024,
  binarySource: 'https://cdn.example.com/models/city.bin',
  binarySizeBytes: 1024 * 1024,
  triangleCount: 12000,
  binarySha256: 'a'.repeat(64),
  textureCount: 4,
  maxTextureDimension: 2048,
  fallbackPrimitive: 'architectural-monument',
  reviewStatus: 'approved',
  reviewedBy: 'Test Reviewer',
  reviewedAt: '2026-12-15T00:00:00Z',
});

test('approved GLTF binary is streamed, size-bounded and checked against its exact SHA-256', async () => {
  const payload = new Uint8Array([1, 2, 3, 4, 5, 6]);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', payload);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const entry = { ...validEntry(), binarySource: '/assets/model.bin', binarySizeBytes: payload.byteLength, binarySha256: hash };
  await verifyApprovedMotionGltfBinary(entry, 'https://app.example.com', async () => new Response(payload, {
    status: 200,
    headers: { 'content-length': String(payload.byteLength) },
  }));
  await assert.rejects(
    verifyApprovedMotionGltfBinary({ ...entry, binarySha256: '0'.repeat(64) }, 'https://app.example.com', async () => new Response(payload)),
    /SHA-256/,
  );
  await assert.rejects(
    verifyApprovedMotionGltfBinary({ ...entry, binarySizeBytes: payload.byteLength + 1 }, 'https://app.example.com', async () => new Response(payload)),
    /size does not match/,
  );
});

test('approved GLTF manifests support texture-free models with a zero decoded texture dimension', () => {
  const entry = { ...validEntry(), textureCount: 0, maxTextureDimension: 0 };
  assert.deepEqual(validateMotionGltfManifestEntry(entry), []);
  assert.ok(validateMotionGltfManifestEntry({ ...entry, maxTextureDimension: -1 }).length > 0);
});

test('GLTF polygon budgets count repeated and InstancedMesh draw instances, while texture inventory is deduplicated', () => {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial();
  const instanced = new THREE.InstancedMesh(geometry, material, 3);
  const group = new THREE.Group();
  group.add(instanced);
  assert.equal(estimateMotionGltfTriangleCount(group), 36);
  const textureData = new Uint8Array(64 * 32 * 4);
  const texture = new THREE.DataTexture(textureData, 64, 32);
  material.map = texture;
  material.needsUpdate = true;
  const inventory = inspectMotionGltfTextureBudget(group);
  assert.deepEqual(inventory, { textureCount: 1, maxTextureDimension: 64 });
  texture.dispose(); material.dispose(); geometry.dispose();
});

test('GLTF manifest validation requires stable identity, semver, provenance and bounded resource metadata', () => {
  assert.deepEqual(validateMotionGltfManifestEntry(validEntry()), []);
  const invalid = validEntry();
  invalid.id = 'Unstable ID';
  invalid.version = 'latest';
  invalid.license.attributionText = '';
  invalid.unitScale = 0;
  invalid.memoryBudgetBytes = 32;
  assert.equal(validateMotionGltfManifestEntry(invalid).length, 5);
});


test('approved GLTF manifests require bounded binary size, expanded triangle count and exact SHA-256', () => {
  const missing = validEntry();
  delete missing.binarySource;
  delete missing.binarySizeBytes;
  delete missing.triangleCount;
  delete missing.binarySha256;
  delete missing.textureCount;
  delete missing.maxTextureDimension;
  const missingIssues = validateMotionGltfManifestEntry(missing);
  assert.ok(missingIssues.some(issue => issue.includes('binary source URL')));
  assert.ok(missingIssues.some(issue => issue.includes('compressed model binary size')));
  assert.ok(missingIssues.some(issue => issue.includes('expanded triangle count')));
  assert.ok(missingIssues.some(issue => issue.includes('binary SHA-256')));
  assert.ok(missingIssues.some(issue => issue.includes('texture count')));
  assert.ok(missingIssues.some(issue => issue.includes('maximum decoded texture')));

  const oversized = validEntry();
  oversized.binarySizeBytes = 2 * 1024 * 1024 + 1;
  oversized.triangleCount = 30_001;
  oversized.binarySha256 = 'not-a-digest';
  oversized.textureCount = 17;
  oversized.maxTextureDimension = 8192;
  const issues = validateMotionGltfManifestEntry(oversized);
  assert.ok(issues.some(issue => issue.includes('2 MiB')));
  assert.ok(issues.some(issue => issue.includes('30,000')));
  assert.ok(issues.some(issue => issue.includes('SHA-256')));
  assert.ok(issues.some(issue => issue.includes('texture count')));
  assert.ok(issues.some(issue => issue.includes('texture dimension')));
});

test('GLTF provenance metadata validates exact license, immutable source revision and retrieval timestamp', () => {
  const invalid = validEntry();
  invalid.license.spdxId = 'not a valid SPDX id';
  invalid.license.sourceUrl = 'http://example.com/model';
  invalid.license.sourceRevision = 'main';
  invalid.license.retrievedAt = 'yesterday';
  invalid.license.author = '   ';
  const issues = validateMotionGltfManifestEntry(invalid);
  assert.equal(issues.length, 5);
  assert.ok(issues.some(issue => issue.includes('SPDX')));
  assert.ok(issues.some(issue => issue.includes('source URL')));
  assert.ok(issues.some(issue => issue.includes('revision')));
  assert.ok(issues.some(issue => issue.includes('UTC timestamp')));
  assert.ok(issues.some(issue => issue.includes('author/rights holder')));
});

test('GLTF manifests require reviewer identity and timestamp before approval', () => {
  const pending = validEntry();
  pending.reviewStatus = 'pending';
  delete pending.reviewedBy;
  delete pending.reviewedAt;
  assert.deepEqual(validateMotionGltfManifestEntry(pending), []);

  const unreviewed = validEntry();
  delete unreviewed.reviewedBy;
  delete unreviewed.reviewedAt;
  assert.ok(validateMotionGltfManifestEntry(unreviewed).some(issue => issue.includes('reviewer')));
  assert.ok(validateMotionGltfManifestEntry(unreviewed).some(issue => issue.includes('review timestamp')));
});

test('approved GLTF assets require complete SPDX and immutable source provenance', () => {
  const incomplete = validEntry();
  delete incomplete.license.spdxId;
  delete incomplete.license.sourceUrl;
  delete incomplete.license.sourceRevision;
  delete incomplete.license.retrievedAt;
  delete incomplete.license.author;
  const issues = validateMotionGltfManifestEntry(incomplete);
  assert.ok(issues.some(issue => issue.includes('SPDX identifier')));
  assert.ok(issues.some(issue => issue.includes('original model source URL')));
  assert.ok(issues.some(issue => issue.includes('immutable source revision')));
  assert.ok(issues.some(issue => issue.includes('binary retrieval timestamp')));
  assert.ok(issues.some(issue => issue.includes('creator or rights holder')));
});

test('GLTF provenance rejects impossible UTC calendar dates', () => {
  const invalid = validEntry();
  invalid.license.retrievedAt = '2026-02-30T00:00:00Z';
  assert.ok(validateMotionGltfManifestEntry(invalid).some(issue => issue.includes('UTC timestamp')));
});
test('GLTF source URLs allow HTTPS and same-origin HTTP but reject unsafe protocols and credentials', () => {
  assert.equal(
    resolveMotionGltfSourceUrl('/assets/model.glb', 'http://localhost:5173'),
    'http://localhost:5173/assets/model.glb',
  );
  assert.equal(
    resolveMotionGltfSourceUrl('https://cdn.example.com/model.glb', 'https://app.example.com'),
    'https://cdn.example.com/model.glb',
  );
  assert.throws(
    () => resolveMotionGltfSourceUrl('http://cdn.example.com/model.glb', 'https://app.example.com'),
    /HTTPS or the application origin/,
  );
  assert.throws(
    () => resolveMotionGltfSourceUrl('https://user:pass@cdn.example.com/model.glb', 'https://app.example.com'),
    /embedded credentials/,
  );
});

test('GLTF normalization wrapper preserves manifest pivot when animation tracks modify the authored root', () => {
  const entry = validEntry();
  entry.units = 'cm';
  entry.unitScale = 2;
  entry.pivot = [1, 2, 3];
  const authoredRoot = new THREE.Group();
  const normalizedRoot = createMotionGltfNormalizedRoot(authoredRoot, entry);
  assert.equal(normalizedRoot.children[0], authoredRoot);
  assert.deepEqual(normalizedRoot.position.toArray(), [-0.02, -0.04, -0.06]);
  assert.deepEqual(normalizedRoot.scale.toArray(), [0.02, 0.02, 0.02]);

  authoredRoot.position.set(8, 4, 2);
  assert.deepEqual(normalizedRoot.position.toArray(), [-0.02, -0.04, -0.06]);
  disposeMotionGltfScene(normalizedRoot);
});

test('GLTF scene normalization applies unit scale and pivot before measuring bounds', () => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial());
  root.add(mesh);
  const result = normalizeMotionGltfScene(root, { units: 'm', unitScale: 0.5, pivot: [1, 0, 0] });
  assert.deepEqual(result.size.toArray().map(value => Number(value.toFixed(4))), [1, 1, 1]);
  assert.deepEqual(result.bounds.min.toArray().map(value => Number(value.toFixed(4))), [-1, -0.5, -0.5]);
  disposeMotionGltfScene(root);
});

test('GLTF memory estimation accounts for unique geometry buffers and disposal clears scene resources', () => {
  const root = new THREE.Group();
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial();
  root.add(new THREE.Mesh(geometry, material));
  root.add(new THREE.Mesh(geometry, material));
  assert.ok(estimateMotionGltfMemoryBytes(root) > 0);
  disposeMotionGltfScene(root);
  assert.equal(root.children.length, 0);
});

test('GLTF bounds validation rejects models that exceed their declared manifest envelope', () => {
  const actual = new THREE.Box3(new THREE.Vector3(-1.2, -0.5, -0.5), new THREE.Vector3(1.2, 0.5, 0.5));
  const expected = { min: [-1, -1, -1] as [number, number, number], max: [1, 1, 1] as [number, number, number] };
  assert.ok(validateMotionGltfBounds(actual, expected).some(issue => issue.includes('axis 0')));
  assert.deepEqual(validateMotionGltfBounds(actual, undefined), []);
});

test('GLTF source units convert to metres before applying manifest scale', () => {
  assert.equal(getMotionGltfEffectiveUnitScale({ units: 'm', unitScale: 1 }), 1);
  assert.equal(getMotionGltfEffectiveUnitScale({ units: 'cm', unitScale: 1 }), 0.01);
  assert.equal(getMotionGltfEffectiveUnitScale({ units: 'mm', unitScale: 2 }), 0.002);
});

test('GLTF cache blocks approved assets with non-commercial, no-derivatives or share-alike terms', async () => {
  const cache = new MotionGltfAssetCache(16 * 1024 * 1024);
  for (const spdxId of ['CC-BY-NC-4.0', 'CC-BY-ND-4.0', 'CC-BY-SA-4.0']) {
    const entry = validEntry();
    entry.license.spdxId = spdxId;
    await assert.rejects(cache.acquire(entry, { appOrigin: 'https://app.example.com' }), /rights review failed/);
  }
  cache.dispose();
});

test('GLTF cache refuses pending or rejected assets before invoking the loader', async () => {
  let loadCount = 0;
  const cache = new MotionGltfAssetCache(1024 * 1024, async entry => {
    loadCount += 1;
    return { assetId: entry.id, version: entry.version, scene: new THREE.Group(), animations: [],
      animationNames: [], bounds: new THREE.Box3(), estimatedMemoryBytes: 128 };
  });
  const pending = validEntry();
  pending.reviewStatus = 'pending';
  await assert.rejects(cache.acquire(pending, { appOrigin: 'https://app.example.com' }), /not approved for use/);
  const rejected = validEntry();
  rejected.reviewStatus = 'rejected';
  await assert.rejects(cache.acquire(rejected, { appOrigin: 'https://app.example.com' }), /not approved for use/);
  assert.equal(loadCount, 0);
  cache.dispose();
});

test('GLTF cache initializes with its default capacity and rejects capacities below 1 MiB', () => {
  const cache = new MotionGltfAssetCache();
  assert.equal(cache.getStats().maxBytes, 256 * 1024 * 1024);
  cache.dispose();
  assert.throws(() => new MotionGltfAssetCache(1024 * 1024 - 1), /at least 1 MiB/);
});

test('GLTF cache evicts least-recently-used unleased models within its memory budget', async () => {
  let loads = 0;
  const cache = new MotionGltfAssetCache(1024 * 1024, async entry => {
    loads += 1;
    return {
      assetId: entry.id,
      version: entry.version,
      scene: new THREE.Group(),
      animations: [],
      animationNames: [],
      bounds: new THREE.Box3(),
      estimatedMemoryBytes: 700 * 1024,
    };
  });
  const first = validEntry();
  const firstLease = await cache.acquire(first, { appOrigin: 'https://app.example.com' });
  firstLease.release();
  const second = { ...validEntry(), id: 'second-city-model' };
  const secondLease = await cache.acquire(second, { appOrigin: 'https://app.example.com' });
  assert.equal(loads, 2);
  assert.deepEqual(cache.getStats(), {
    entryCount: 1,
    usedBytes: 700 * 1024,
    maxBytes: 1024 * 1024,
    leasedEntries: 1,
  });
  secondLease.release();
  cache.dispose();
  assert.equal(cache.getStats().usedBytes, 0);
});

test('GLTF cache refuses to evict leased models and releases leases idempotently', async () => {
  const cache = new MotionGltfAssetCache(1024 * 1024, async entry => ({
    assetId: entry.id,
    version: entry.version,
    scene: new THREE.Group(),
    animations: [],
    animationNames: [],
    bounds: new THREE.Box3(),
    estimatedMemoryBytes: 700 * 1024,
  }));
  const lease = await cache.acquire(validEntry(), { appOrigin: 'https://app.example.com' });
  await assert.rejects(
    () => cache.acquire({ ...validEntry(), id: 'second-city-model' }, { appOrigin: 'https://app.example.com' }),
    /cache is full/,
  );
  lease.release();
  lease.release();
  assert.equal(cache.getStats().leasedEntries, 0);
  cache.dispose();
});

test('concurrent GLTF acquires share one load but receive independent releasable leases', async () => {
  let loadCount = 0;
  let resolveLoad: ((value: MotionGltfLoadResult) => void) | undefined;
  const cache = new MotionGltfAssetCache(1024 * 1024, () => {
    loadCount += 1;
    return new Promise<MotionGltfLoadResult>(resolve => {
      resolveLoad = resolve;
    });
  });
  const entry = validEntry();
  const firstPending = cache.acquire(entry, { appOrigin: 'https://app.example.com' });
  const secondPending = cache.acquire(entry, { appOrigin: 'https://app.example.com' });
  assert.equal(loadCount, 1);
  resolveLoad?.({
    assetId: entry.id,
    version: entry.version,
    scene: new THREE.Group(),
    animations: [],
    animationNames: [],
    bounds: new THREE.Box3(),
    estimatedMemoryBytes: 512,
  });
  const [first, second] = await Promise.all([firstPending, secondPending]);
  assert.equal(first.asset, second.asset);
  assert.equal(cache.getStats().leasedEntries, 1);
  first.release();
  assert.equal(cache.getStats().leasedEntries, 1);
  second.release();
  assert.equal(cache.getStats().leasedEntries, 0);
  cache.dispose();
});

test('GLTF cache disposes late model results when teardown happens during loading', async () => {
  let resolveLoad: ((value: MotionGltfLoadResult) => void) | undefined;
  const cache = new MotionGltfAssetCache(1024 * 1024, () => new Promise<MotionGltfLoadResult>(resolve => {
    resolveLoad = resolve;
  }));
  const pending = cache.acquire(validEntry(), { appOrigin: 'https://app.example.com' });
  cache.dispose();
  resolveLoad?.({
    assetId: 'editorial-city-model',
    version: '1.0.0',
    scene: new THREE.Group(),
    animations: [],
    animationNames: [],
    bounds: new THREE.Box3(),
    estimatedMemoryBytes: 512 * 1024,
  });
  await assert.rejects(pending, /disposed while the model was loading/);
  assert.equal(cache.getStats().usedBytes, 0);
});

test('GLTF cache permits layer-specific attribution and fallback metadata for the same model version', async () => {
  let loadCount = 0;
  const cache = new MotionGltfAssetCache(1024 * 1024, async entry => {
    loadCount += 1;
    return {
      assetId: entry.id,
      version: entry.version,
      scene: new THREE.Group(),
      animations: [],
      animationNames: [],
      bounds: new THREE.Box3(),
      estimatedMemoryBytes: 128,
    };
  });
  const entry = validEntry();
  const first = await cache.acquire(entry, { appOrigin: 'https://app.example.com' });
  const layerVariant = {
    ...entry,
    title: 'Alternate display title',
    license: { ...entry.license, name: 'Commercial license', attributionRequired: false },
    fallbackPrimitive: 'product-phone' as const,
  };
  const second = await cache.acquire(layerVariant, { appOrigin: 'https://app.example.com' });
  assert.equal(loadCount, 1);
  assert.equal(first.asset, second.asset);
  first.release();
  second.release();
  cache.dispose();
});

test('GLTF cache rejects different manifests that reuse the same stable asset ID and version', async () => {
  const cache = new MotionGltfAssetCache(1024 * 1024, async entry => ({
    assetId: entry.id,
    version: entry.version,
    scene: new THREE.Group(),
    animations: [],
    animationNames: [],
    bounds: new THREE.Box3(),
    estimatedMemoryBytes: 128,
  }));
  const entry = validEntry();
  const lease = await cache.acquire(entry, { appOrigin: 'https://app.example.com' });
  await assert.rejects(
    cache.acquire({ ...entry, source: 'https://cdn.example.com/models/other.glb' }, { appOrigin: 'https://app.example.com' }),
    /identity conflict/,
  );
  await assert.rejects(
    cache.acquire({
      ...entry,
      license: { ...entry.license, sourceRevision: 'b1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0' },
    }, { appOrigin: 'https://app.example.com' }),
    /identity conflict/,
    'the same version cannot silently change the immutable source revision',
  );
  await assert.rejects(
    cache.acquire({ ...entry, reviewedBy: 'Different Reviewer' }, { appOrigin: 'https://app.example.com' }),
    /identity conflict/,
    'review provenance is immutable for a published asset version',
  );
  lease.release();
  cache.dispose();
});

test('GLTF inspector timestamp helpers preserve local wall time and handle malformed legacy values safely', () => {
  const utc = '2026-12-15T12:34:00.000Z';
  const formatted = formatMotionGltfTimestampForInput(utc);
  assert.equal(formatted, (() => {
    const date = new Date(utc);
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  })());
  assert.equal(parseMotionGltfTimestampFromInput(formatted), new Date(formatted).toISOString());
  assert.equal(formatMotionGltfTimestampForInput('not-a-date'), '');
  assert.equal(parseMotionGltfTimestampFromInput('not-a-date'), 'not-a-date');
});

test('GLTF manifest validation reports malformed imported JSON instead of throwing', () => {
  const malformed = validEntry() as unknown as Record<string, unknown>;
  malformed.title = null;
  malformed.source = 42;
  malformed.pivot = [0, Number.NaN];
  malformed.animationNames = [null, 'walk'];
  malformed.expectedBounds = { min: [0], max: null };
  const issues = validateMotionGltfManifestEntry(malformed as unknown as MotionGltfManifestEntry);
  assert.ok(issues.some(issue => issue.includes('Asset title')));
  assert.ok(issues.some(issue => issue.includes('Asset source URL')));
  assert.ok(issues.some(issue => issue.includes('Pivot coordinates')));
  assert.ok(issues.some(issue => issue.includes('Animation names')));
  assert.ok(issues.some(issue => issue.includes('Expected model bounds')));
});

test('GLTF manifest fallback policy can explicitly forbid misleading procedural substitutes', () => {
  const entry = validEntry();
  entry.fallbackPolicy = 'none';
  assert.deepEqual(validateMotionGltfManifestEntry(entry), []);
  entry.fallbackPolicy = 'invented-fallback' as MotionGltfManifestEntry['fallbackPolicy'];
  assert.ok(validateMotionGltfManifestEntry(entry).some(issue => issue.includes('Fallback policy')));
});

test('GLTF manifest validation handles absent and malformed license metadata', () => {
  const missing = validEntry() as unknown as Record<string, unknown>;
  missing.license = null;
  assert.ok(validateMotionGltfManifestEntry(missing as unknown as MotionGltfManifestEntry)
    .some(issue => issue.includes('License metadata')));
  const malformed = validEntry() as unknown as Record<string, unknown>;
  malformed.license = { name: 12, attributionRequired: true, attributionText: 42 };
  const issues = validateMotionGltfManifestEntry(malformed as unknown as MotionGltfManifestEntry);
  assert.ok(issues.some(issue => issue.includes('License name')));
  assert.ok(issues.some(issue => issue.includes('attribution text')));
});

test('GLTF manifest rejects non-string provenance fields without throwing', () => {
  const malformed = validEntry() as unknown as Record<string, any>;
  malformed.license.spdxId = 123;
  malformed.license.url = false;
  malformed.license.sourceUrl = {};
  malformed.license.sourceRevision = 123;
  malformed.license.retrievedAt = 1700000000;
  malformed.reviewedAt = 1700000000;
  const issues = validateMotionGltfManifestEntry(malformed as MotionGltfManifestEntry);
  assert.ok(issues.some(issue => issue.includes('SPDX')));
  assert.ok(issues.some(issue => issue.includes('License URL')));
  assert.ok(issues.some(issue => issue.includes('source URL')));
  assert.ok(issues.some(issue => issue.includes('revision')));
  assert.ok(issues.some(issue => issue.includes('retrieval time')));
  assert.ok(issues.some(issue => issue.includes('Review timestamp')));
});


test('GLTF manifest rejects malformed attribution requirement flags', () => {
  const malformed = validEntry() as unknown as Record<string, any>;
  malformed.license.attributionRequired = 'yes';
  const issues = validateMotionGltfManifestEntry(malformed as MotionGltfManifestEntry);
  assert.ok(issues.some(issue => issue.includes('attribution requirement')));
});


test('GLTF cache validates approved manifests before computing resource fingerprints', async () => {
  let loadCount = 0;
  const cache = new MotionGltfAssetCache(1024 * 1024, async entry => {
    loadCount += 1;
    return { assetId: entry.id, version: entry.version, scene: new THREE.Group(), animations: [],
      animationNames: [], bounds: new THREE.Box3(), estimatedMemoryBytes: 128 };
  });
  const malformed = validEntry() as unknown as Record<string, any>;
  malformed.license = null;
  await assert.rejects(
    cache.acquire(malformed as MotionGltfManifestEntry, { appOrigin: 'https://app.example.com' }),
    /Invalid 3D asset manifest: License metadata must be an object/,
  );
  assert.equal(loadCount, 0, 'invalid imported metadata must never reach the loader');
  assert.equal(cache.getStats().entryCount, 0, 'invalid metadata must not poison the cache');
  cache.dispose();
});

test('GLTF manifest gate fails closed with a descriptive error for null and primitive payloads', () => {
  assert.throws(
    () => assertMotionGltfManifestUsable(null as never),
    /Invalid 3D asset manifest: Manifest entry must be an object/ ,
  );
  assert.throws(
    () => assertMotionGltfManifestUsable('approved' as never),
    /Invalid 3D asset manifest: Manifest entry must be an object/ ,
  );
});


test('GLTF inspector invalidates approval and advances the version after immutable resource edits', () => {
  const approved = validEntry();
  const changed = resolveMotionGltfInspectorEdit(approved, {
    ...approved,
    binarySha256: 'b'.repeat(64),
  });

  assert.equal(changed.error, undefined);
  assert.equal(changed.requiresReload, true);
  assert.equal(changed.approvalInvalidated, true);
  assert.equal(changed.manifest?.version, '1.0.1');
  assert.equal(changed.manifest?.reviewStatus, 'pending');
  assert.equal(changed.manifest?.reviewedBy, undefined);
  assert.equal(changed.manifest?.reviewedAt, undefined);
});

test('GLTF inspector cannot create production approval outside the human review workflow', () => {
  const pending = {
    ...validEntry(),
    reviewStatus: 'pending' as const,
    reviewedBy: undefined,
    reviewedAt: undefined,
  };
  const attempted = resolveMotionGltfInspectorEdit(pending, {
    ...pending,
    reviewStatus: 'approved',
    reviewedBy: 'Unverified Reviewer',
    reviewedAt: '2026-12-19T14:00:00Z',
  });

  assert.match(attempted.error ?? '', /human asset-review workflow/i);
  assert.equal(attempted.manifest, undefined);
  assert.equal(pending.reviewStatus, 'pending');
});

test('GLTF inspector preserves approval for display-only attribution edits', () => {
  const approved = validEntry();
  const changed = resolveMotionGltfInspectorEdit(approved, {
    ...approved,
    license: {
      ...approved.license,
      attributionText: 'Updated display attribution',
    },
  });

  assert.equal(changed.error, undefined);
  assert.equal(changed.requiresReload, false);
  assert.equal(changed.approvalInvalidated, false);
  assert.equal(changed.manifest?.version, approved.version);
  assert.equal(changed.manifest?.reviewStatus, 'approved');
});
