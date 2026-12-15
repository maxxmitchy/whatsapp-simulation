import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AnimationClip, Group, Object3D } from 'three';
import type { MotionThreePrimitive } from './motionTypes';

export type MotionGltfUnit = 'm' | 'cm' | 'mm';

export interface MotionGltfManifestEntry {
  id: string;
  version: string;
  title: string;
  source: string;
  license: {
    name: string;
    url?: string;
    attributionRequired: boolean;
    attributionText?: string;
  };
  units: MotionGltfUnit;
  unitScale: number;
  pivot: [number, number, number];
  expectedBounds?: {
    min: [number, number, number];
    max: [number, number, number];
  };
  memoryBudgetBytes: number;
  fallbackPrimitive: MotionThreePrimitive;
  animationNames?: string[];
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

const SEMVER_PATTERN = /^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/;
const MIN_MODEL_BUDGET_BYTES = 1024 * 1024;
const MAX_MODEL_BUDGET_BYTES = 512 * 1024 * 1024;

export function validateMotionGltfManifestEntry(entry: MotionGltfManifestEntry): string[] {
  const issues: string[] = [];
  if (!/^[a-z0-9][a-z0-9._-]{1,79}$/.test(entry.id)) issues.push('Asset ID must be a stable lowercase identifier.');
  if (!SEMVER_PATTERN.test(entry.version)) issues.push('Asset version must use MAJOR.MINOR.PATCH.');
  if (!entry.title.trim() || entry.title.length > 120) issues.push('Asset title must contain 1–120 characters.');
  if (!entry.source.trim()) issues.push('Asset source URL is required.');
  if (!entry.license.name.trim()) issues.push('License name is required.');
  if (entry.license.attributionRequired && !entry.license.attributionText?.trim()) {
    issues.push('Required license attribution text is missing.');
  }
  if (!['m', 'cm', 'mm'].includes(entry.units)) issues.push('Model units must be m, cm or mm.');
  if (!Number.isFinite(entry.unitScale) || entry.unitScale <= 0 || entry.unitScale > 1000) {
    issues.push('Unit scale must be greater than 0 and no greater than 1000.');
  }
  if (!entry.pivot.every(Number.isFinite)) issues.push('Pivot coordinates must be finite numbers.');
  if (!Number.isInteger(entry.memoryBudgetBytes) ||
      entry.memoryBudgetBytes < MIN_MODEL_BUDGET_BYTES ||
      entry.memoryBudgetBytes > MAX_MODEL_BUDGET_BYTES) {
    issues.push('Memory budget must be between 1 MiB and 512 MiB.');
  }
  if (entry.expectedBounds) {
    for (let axis = 0; axis < 3; axis += 1) {
      if (!Number.isFinite(entry.expectedBounds.min[axis]) ||
          !Number.isFinite(entry.expectedBounds.max[axis]) ||
          entry.expectedBounds.min[axis] >= entry.expectedBounds.max[axis]) {
        issues.push('Expected model bounds must contain finite, increasing min/max coordinates.');
        break;
      }
    }
  }
  return issues;
}

export function resolveMotionGltfSourceUrl(source: string, appOrigin: string): string {
  const url = new URL(source, appOrigin);
  const app = new URL(appOrigin);
  const isSecure = url.protocol === 'https:';
  const isSameOriginHttp = url.protocol === 'http:' && url.origin === app.origin;
  if (!isSecure && !isSameOriginHttp) {
    throw new Error('3D model sources must use HTTPS or the application origin.');
  }
  if (url.username || url.password) {
    throw new Error('3D model source URLs must not contain embedded credentials.');
  }
  return url.href;
}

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
  root.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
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
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
  root.clear();
}

export async function loadMotionGltfAsset(
  entry: MotionGltfManifestEntry,
  options: { appOrigin: string },
): Promise<MotionGltfLoadResult> {
  const issues = validateMotionGltfManifestEntry(entry);
  if (issues.length) throw new Error(`Invalid 3D asset manifest: ${issues.join(' ')}`);
  const sourceUrl = resolveMotionGltfSourceUrl(entry.source, options.appOrigin);
  const manager = new THREE.LoadingManager();
  const dependencyBase = new URL('.', sourceUrl).href;
  manager.setURLModifier(url => {
    if (url.startsWith('data:')) return url;
    return resolveMotionGltfSourceUrl(url, dependencyBase);
  });
  const loader = new GLTFLoader(manager);
  const gltf = await loader.loadAsync(sourceUrl);
  const scene = gltf.scene;
  normalizeMotionGltfScene(scene, entry);
  const estimatedMemoryBytes = estimateMotionGltfMemoryBytes(scene);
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
  promise: Promise<MotionGltfLoadResult>;
  result?: MotionGltfLoadResult;
  refCount: number;
  lastAccess: number;
}

export type MotionGltfAssetLoader = (
  entry: MotionGltfManifestEntry,
  options: { appOrigin: string },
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

  private makeKey(entry: MotionGltfManifestEntry): string {
    return `${entry.id}@${entry.version}`;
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
    options: { appOrigin: string },
  ): Promise<MotionGltfAssetCacheLease> {
    if (this.disposed) throw new Error('3D asset cache has been disposed.');
    const key = this.makeKey(entry);
    let cached = this.entries.get(key);
    if (!cached) {
      const cacheEntry: MotionGltfAssetCacheEntry = {
        key,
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
