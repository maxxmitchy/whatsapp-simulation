import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  validateMotionAssetCommercialRights,
  validateMotionAssetLicenseProvenance,
} from './motionAssetAttribution';
import type { AnimationClip, Group, Object3D } from 'three';

import type { MotionGltfManifestEntry, MotionGltfUnit } from './motionGltfManifest';
import { getMotionGltfResourceFingerprint, resolveMotionGltfSourceUrl, validateMotionGltfManifestEntry } from './motionGltfManifest';
import {
  canLocalReviewPreviewPendingGltf,
  type MotionLocalReviewPreviewRuntimeCheck,
  type MotionLocalReviewPreviewSession,
} from './motionReviewPreview';

export interface MotionGltfLoadOptions {
  appOrigin: string;
  /**
   * Non-production capability token permitting visual inspection of an explicitly
   * allowlisted `pending` GLTF asset without mutating its manifest or fabricating approval.
   * Always ignored/rejected in production builds and for `rejected` assets.
   */
  localReviewPreview?: MotionLocalReviewPreviewSession | null;
  /** Test-only runtime environment override (cannot override Vite production builds). */
  runtimeOverride?: MotionLocalReviewPreviewRuntimeCheck;
}

export interface MotionGltfLoadResult {
  assetId: string;
  version: string;
  scene: Group;
  animations: AnimationClip[];
  animationNames: string[];
  bounds: THREE.Box3;
  estimatedMemoryBytes: number;
}
export { getMotionGltfResourceFingerprint, resolveMotionGltfSourceUrl, validateMotionGltfManifestEntry };
export type { MotionGltfManifestEntry, MotionGltfUnit } from './motionGltfManifest';

const MIN_MODEL_BUDGET_BYTES = 1024 * 1024;

function estimateTextureBytes(texture: THREE.Texture): number {
  const image = texture.image as { width?: number; height?: number; data?: ArrayBufferView } | undefined;
  if (!image) return 0;
  if (image.data && ArrayBuffer.isView(image.data)) {
    return texture.generateMipmaps ? Math.ceil(image.data.byteLength * 4 / 3) : image.data.byteLength;
  }
  const width = Number(image.width ?? 0);
  const height = Number(image.height ?? 0);
  if (width <= 0 || height <= 0) return 0;
  const bytes = width * height * 4;
  return texture.generateMipmaps ? Math.ceil(bytes * 4 / 3) : bytes;
}

export function estimateMotionGltfTriangleCount(root: Object3D): number {
  let triangles = 0;
  root.traverse(object => {
    const mesh = object as THREE.Mesh & { isInstancedMesh?: boolean; count?: number };
    if (!mesh.isMesh || !mesh.geometry) return;
    const geometry = mesh.geometry;
    const elementCount = geometry.index?.count ?? geometry.attributes.position?.count ?? 0;
    const drawCount = Number.isFinite(geometry.drawRange.count)
      ? Math.min(elementCount, Math.max(0, geometry.drawRange.count))
      : elementCount;
    const groupedCount = geometry.groups.length
      ? geometry.groups.reduce((sum, group) => sum + Math.min(group.count, drawCount), 0)
      : drawCount;
    const instanceCount = mesh.isInstancedMesh ? Math.max(1, mesh.count ?? 1) : 1;
    triangles += Math.floor(groupedCount / 3) * instanceCount;
  });
  return triangles;
}

export function inspectMotionGltfTextureBudget(root: Object3D): { textureCount: number; maxTextureDimension: number } {
  const textures = new Set<THREE.Texture>();
  let maxTextureDimension = 0;
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (!value || typeof value !== 'object' || !(value as THREE.Texture).isTexture) continue;
        const texture = value as THREE.Texture;
        if (textures.has(texture)) continue;
        textures.add(texture);
        const image = texture.image as { width?: number; height?: number; videoWidth?: number; videoHeight?: number } | undefined;
        maxTextureDimension = Math.max(maxTextureDimension, Number(image?.width ?? image?.videoWidth ?? 0), Number(image?.height ?? image?.videoHeight ?? 0));
      }
    }
  });
  return { textureCount: textures.size, maxTextureDimension };
}

export async function verifyApprovedMotionGltfBinary(
  entry: MotionGltfManifestEntry,
  appOrigin: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (!entry.binarySource || !entry.binarySizeBytes || !entry.binarySha256) {
    throw new Error(`Approved 3D asset "${entry.id}" is missing its binary integrity manifest.`);
  }
  const url = resolveMotionGltfSourceUrl(entry.binarySource, appOrigin);
  const response = await fetchImpl(url, { cache: 'force-cache' });
  if (!response.ok) throw new Error(`3D asset "${entry.id}" binary verification failed (${response.status}).`);
  const contentLength = Number(response.headers.get('content-length') ?? 0);
  if (contentLength > 2 * 1024 * 1024) throw new Error(`3D asset "${entry.id}" binary exceeds the 2 MiB production limit.`);
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > 2 * 1024 * 1024) {
          await reader.cancel();
          throw new Error(`3D asset "${entry.id}" binary exceeds the 2 MiB production limit.`);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    const payload = new Uint8Array(await response.arrayBuffer());
    totalBytes = payload.byteLength;
    if (totalBytes > 2 * 1024 * 1024) throw new Error(`3D asset "${entry.id}" binary exceeds the 2 MiB production limit.`);
    chunks.push(payload);
  }
  if (totalBytes !== entry.binarySizeBytes) {
    throw new Error(`3D asset "${entry.id}" binary size does not match its approved manifest.`);
  }
  if (!globalThis.crypto?.subtle) throw new Error(`3D asset "${entry.id}" cannot be verified because Web Crypto is unavailable.`);
  const payload = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) { payload.set(chunk, offset); offset += chunk.byteLength; }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', payload);
  const actualHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (actualHash.toLowerCase() !== entry.binarySha256.toLowerCase()) {
    throw new Error(`3D asset "${entry.id}" binary SHA-256 does not match its approved manifest.`);
  }
}


export function estimateMotionGltfMemoryBytes(root: Object3D): number {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const buffers = new Set<ArrayBufferLike>();
  let bytes = 0;
  const addBufferBytes = (array: ArrayBufferView | undefined) => {
    if (!array || buffers.has(array.buffer)) return;
    buffers.add(array.buffer);
    bytes += array.buffer.byteLength;
  };

  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !geometries.has(mesh.geometry)) {
      geometries.add(mesh.geometry);
      for (const attribute of Object.values(mesh.geometry.attributes)) {
        const bufferAttribute = attribute as THREE.BufferAttribute & { data?: THREE.InterleavedBuffer };
        addBufferBytes(bufferAttribute.array ?? bufferAttribute.data?.array);
      }
      if (mesh.geometry.index) addBufferBytes(mesh.geometry.index.array);
    }
    const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of list) {
      if (materials.has(material)) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value && typeof value === 'object' && (value as THREE.Texture).isTexture) {
          const texture = value as THREE.Texture;
          if (!textures.has(texture)) {
            textures.add(texture);
            bytes += estimateTextureBytes(texture);
          }
        }
      }
    }
  });
  return bytes;
}

export function validateMotionGltfBounds(
  actual: THREE.Box3,
  expected?: MotionGltfManifestEntry['expectedBounds'],
): string[] {
  if (!expected) return [];
  const actualMin = [actual.min.x, actual.min.y, actual.min.z];
  const actualMax = [actual.max.x, actual.max.y, actual.max.z];
  const issues: string[] = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const expectedSize = expected.max[axis] - expected.min[axis];
    const tolerance = Math.max(0.01, expectedSize * 0.05);
    if (actualMin[axis] < expected.min[axis] - tolerance ||
        actualMax[axis] > expected.max[axis] + tolerance) {
      issues.push(`Loaded model bounds exceed the declared manifest bounds on axis ${axis}.`);
    }
  }
  return issues;
}

export function getMotionGltfEffectiveUnitScale(entry: Pick<MotionGltfManifestEntry, 'units' | 'unitScale'>): number {
  const metersPerUnit: Record<MotionGltfUnit, number> = { m: 1, cm: 0.01, mm: 0.001 };
  return metersPerUnit[entry.units] * entry.unitScale;
}

export function createMotionGltfNormalizedRoot(
  sourceScene: Group,
  entry: Pick<MotionGltfManifestEntry, 'id' | 'units' | 'unitScale' | 'pivot'>,
): Group {
  const effectiveScale = getMotionGltfEffectiveUnitScale(entry);
  const normalizedRoot = new THREE.Group();
  normalizedRoot.name = `${entry.id}-normalized-root`;
  normalizedRoot.position.set(
    -entry.pivot[0] * effectiveScale,
    -entry.pivot[1] * effectiveScale,
    -entry.pivot[2] * effectiveScale,
  );
  normalizedRoot.scale.setScalar(effectiveScale);
  normalizedRoot.add(sourceScene);
  normalizedRoot.updateMatrixWorld(true);
  return normalizedRoot;
}

export function normalizeMotionGltfScene(
  root: Group,
  entry: Pick<MotionGltfManifestEntry, 'units' | 'unitScale' | 'pivot'>,
): { bounds: THREE.Box3; center: THREE.Vector3; size: THREE.Vector3 } {
  const effectiveScale = getMotionGltfEffectiveUnitScale(entry);
  root.position.set(
    -entry.pivot[0] * effectiveScale,
    -entry.pivot[1] * effectiveScale,
    -entry.pivot[2] * effectiveScale,
  );
  root.scale.setScalar(effectiveScale);
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  return { bounds, center, size };
}

export function disposeMotionGltfScene(root: Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) skeletons.add((mesh as THREE.SkinnedMesh).skeleton);
    if (mesh.geometry) geometries.add(mesh.geometry);
    const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of list) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value && typeof value === 'object' && (value as THREE.Texture).isTexture) {
          textures.add(value as THREE.Texture);
        }
      }
    }
  });
  skeletons.forEach(skeleton => skeleton.dispose());
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
  root.clear();
}

export function assertMotionGltfManifestUsable(
  entry: MotionGltfManifestEntry,
  options: Pick<MotionGltfLoadOptions, 'localReviewPreview' | 'runtimeOverride'> = {},
): 'approved' | 'local-review-preview' {
  if (!entry || typeof entry !== 'object') {
    throw new Error('Invalid 3D asset manifest: Manifest entry must be an object.');
  }
  const isApproved = entry.reviewStatus === 'approved';
  const isLocalReviewPreview =
    entry.reviewStatus === 'pending' &&
    canLocalReviewPreviewPendingGltf(options.localReviewPreview, entry, options.runtimeOverride);

  if (!isApproved && !isLocalReviewPreview) {
    throw new Error(`3D asset "${entry.id}" is not approved for use (review status: ${entry.reviewStatus}).`);
  }
  const issues = validateMotionGltfManifestEntry(entry);
  if (issues.length) throw new Error(`Invalid 3D asset manifest: ${issues.join(' ')}`);
  const rightsIssues = isApproved
    ? validateMotionAssetCommercialRights(entry)
    : validateMotionAssetLicenseProvenance(entry);
  if (rightsIssues.length) throw new Error(`3D asset rights review failed: ${rightsIssues.join(' ')}`);
  return isApproved ? 'approved' : 'local-review-preview';
}

export async function loadMotionGltfAsset(
  entry: MotionGltfManifestEntry,
  options: MotionGltfLoadOptions,
): Promise<MotionGltfLoadResult> {
  assertMotionGltfManifestUsable(entry, options);
  if (entry.reviewStatus === 'approved') await verifyApprovedMotionGltfBinary(entry, options.appOrigin);
  const sourceUrl = resolveMotionGltfSourceUrl(entry.source, options.appOrigin);
  const manager = new THREE.LoadingManager();
  const dependencyBase = new URL('.', sourceUrl).href;
  manager.setURLModifier(url => {
    if (url.startsWith('data:')) return url;
    return resolveMotionGltfSourceUrl(url, dependencyBase);
  });
  const loader = new GLTFLoader(manager);
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(sourceUrl);
  // Keep unit/pivot normalization on a wrapper so animation tracks targeting the
  // authored GLTF scene root cannot overwrite the manifest transform.
  const scene = createMotionGltfNormalizedRoot(gltf.scene, entry);
  const estimatedMemoryBytes = estimateMotionGltfMemoryBytes(scene);
  if (entry.reviewStatus === 'approved') {
    const actualTriangles = estimateMotionGltfTriangleCount(scene);
    const textureBudget = inspectMotionGltfTextureBudget(scene);
    if (actualTriangles !== entry.triangleCount || actualTriangles > 30_000) {
      disposeMotionGltfScene(scene);
      throw new Error(`3D asset "${entry.id}" triangle count differs from its approved manifest or exceeds 30,000 (${actualTriangles}).`);
    }
    if (textureBudget.textureCount !== entry.textureCount || textureBudget.textureCount > 16 || textureBudget.maxTextureDimension !== entry.maxTextureDimension || textureBudget.maxTextureDimension > 4096) {
      disposeMotionGltfScene(scene);
      throw new Error(`3D asset "${entry.id}" texture inventory differs from its approved manifest or exceeds production limits.`);
    }
  }
  const bounds = new THREE.Box3().setFromObject(scene);
  const boundsIssues = validateMotionGltfBounds(bounds, entry.expectedBounds);
  if (boundsIssues.length) {
    disposeMotionGltfScene(scene);
    throw new Error(`3D asset "${entry.id}" failed bounds validation: ${boundsIssues.join(' ')}`);
  }
  if (estimatedMemoryBytes > entry.memoryBudgetBytes) {
    disposeMotionGltfScene(scene);
    throw new Error(
      `3D asset "${entry.id}" exceeds its memory budget (${estimatedMemoryBytes} > ${entry.memoryBudgetBytes} bytes).`,
    );
  }
  const animationNames = gltf.animations.map(animation => animation.name).filter(Boolean);
  if (entry.animationNames?.length) {
    const missing = entry.animationNames.filter(name => !animationNames.includes(name));
    if (missing.length) {
      disposeMotionGltfScene(scene);
      throw new Error(`3D asset "${entry.id}" is missing declared animation clips: ${missing.join(', ')}.`);
    }
  }
  return {
    assetId: entry.id,
    version: entry.version,
    scene,
    animations: gltf.animations,
    animationNames,
    bounds,
    estimatedMemoryBytes,
  };
}


export interface MotionGltfAssetCacheLease {
  asset: MotionGltfLoadResult;
  release: () => void;
}

interface MotionGltfAssetCacheEntry {
  key: string;
  resourceFingerprint: string;
  promise: Promise<MotionGltfLoadResult>;
  result?: MotionGltfLoadResult;
  refCount: number;
  lastAccess: number;
}

export type MotionGltfAssetLoader = (
  entry: MotionGltfManifestEntry,
  options: MotionGltfLoadOptions,
) => Promise<MotionGltfLoadResult>;

export class MotionGltfAssetCache {
  private readonly entries = new Map<string, MotionGltfAssetCacheEntry>();
  private usedBytes = 0;
  private accessSequence = 0;
  private disposed = false;

  constructor(
    private readonly maxBytes = 256 * 1024 * 1024,
    private readonly loader: MotionGltfAssetLoader = loadMotionGltfAsset,
  ) {
    if (!Number.isInteger(maxBytes) || maxBytes < MIN_MODEL_BUDGET_BYTES) {
      throw new Error('3D asset cache capacity must be at least 1 MiB.');
    }
  }

  private makeKey(entry: MotionGltfManifestEntry, mode: 'approved' | 'local-review-preview' = 'approved'): string {
    return mode === 'local-review-preview'
      ? `${entry.id}@${entry.version}:local-review-preview`
      : `${entry.id}@${entry.version}`;
  }

  private evictFor(incomingBytes: number, protectedKey: string): boolean {
    if (incomingBytes > this.maxBytes) return false;
    const candidates = [...this.entries.values()]
      .filter(item => item.key !== protectedKey && item.result && item.refCount === 0)
      .sort((a, b) => a.lastAccess - b.lastAccess);
    for (const candidate of candidates) {
      if (this.usedBytes + incomingBytes <= this.maxBytes) break;
      if (candidate.result) {
        disposeMotionGltfScene(candidate.result.scene);
        this.usedBytes -= candidate.result.estimatedMemoryBytes;
      }
      this.entries.delete(candidate.key);
    }
    return this.usedBytes + incomingBytes <= this.maxBytes;
  }

  async acquire(
    entry: MotionGltfManifestEntry,
    options: MotionGltfLoadOptions,
  ): Promise<MotionGltfAssetCacheLease> {
    if (this.disposed) throw new Error('3D asset cache has been disposed.');
    const mode = assertMotionGltfManifestUsable(entry, options);
    const key = this.makeKey(entry, mode);
    const resourceFingerprint = getMotionGltfResourceFingerprint(entry);
    let cached = this.entries.get(key);
    if (cached && cached.resourceFingerprint !== resourceFingerprint) {
      throw new Error(`3D asset identity conflict: ${key} was already registered with different manifest content. Increment the asset version when changing its source or normalization settings.`);
    }
    if (!cached) {
      const cacheEntry: MotionGltfAssetCacheEntry = {
        key,
        resourceFingerprint,
        promise: Promise.resolve(null as unknown as MotionGltfLoadResult),
        refCount: 0,
        lastAccess: ++this.accessSequence,
      };
      cacheEntry.promise = this.loader(entry, options).then(result => {
        if (this.disposed || !this.entries.has(key)) {
          disposeMotionGltfScene(result.scene);
          throw new Error('3D asset cache was disposed while the model was loading.');
        }
        if (!this.evictFor(result.estimatedMemoryBytes, key)) {
          disposeMotionGltfScene(result.scene);
          throw new Error('3D asset cache is full; release another model before loading this asset.');
        }
        cacheEntry.result = result;
        this.usedBytes += result.estimatedMemoryBytes;
        return result;
      }).catch(error => {
        this.entries.delete(key);
        throw error;
      });
      cached = cacheEntry;
      this.entries.set(key, cached);
    }

    cached.refCount += 1;
    cached.lastAccess = ++this.accessSequence;
    let asset: MotionGltfLoadResult;
    try {
      asset = await cached.promise;
    } catch (error) {
      cached.refCount = Math.max(0, cached.refCount - 1);
      throw error;
    }
    if (this.disposed || this.entries.get(key) !== cached) {
      cached.refCount = Math.max(0, cached.refCount - 1);
      throw new Error('3D asset cache was disposed before the model lease could be issued.');
    }

    let released = false;
    return {
      asset,
      release: () => {
        if (released) return;
        released = true;
        const current = this.entries.get(key);
        if (current) {
          current.refCount = Math.max(0, current.refCount - 1);
          current.lastAccess = ++this.accessSequence;
        }
      },
    };
  }

  getStats(): { entryCount: number; usedBytes: number; maxBytes: number; leasedEntries: number } {
    return {
      entryCount: this.entries.size,
      usedBytes: this.usedBytes,
      maxBytes: this.maxBytes,
      leasedEntries: [...this.entries.values()].filter(item => item.refCount > 0).length,
    };
  }

  dispose(): void {
    this.disposed = true;
    for (const item of this.entries.values()) {
      if (item.result) disposeMotionGltfScene(item.result.scene);
    }
    this.entries.clear();
    this.usedBytes = 0;
  }
}
