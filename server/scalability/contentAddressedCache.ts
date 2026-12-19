import { createHash } from 'node:crypto';
import { deleteR2Object, readR2Object, uploadR2Object } from '../r2';
import { fsGetServerRecord, fsListServerRecords, fsSaveServerRecordCAS } from '../exportFirestoreStore';

export type CacheArtifactDomain =
  | 'asset'
  | 'generated-media'
  | 'scene-prep'
  | 'intermediate-render'
  | 'audio-processing'
  | 'effect'
  | 'final-segment';

export interface CacheKeyInput {
  userId: string;
  projectId: string;
  domain: CacheArtifactDomain;
  qualityTier: 'draft' | 'balanced' | 'high' | 'master';
  inputs: Record<string, unknown>;
}

export interface CachedEntryMetadata {
  key: string;
  userId: string;
  projectId: string;
  domain: CacheArtifactDomain;
  qualityTier: string;
  byteLength: number;
  createdAtMs: number;
  expiresAtMs: number;
  lastAccessedAtMs: number;
  mimeType?: string;
}

export interface CacheTelemetryStats {
  entryCount: number;
  totalBytes: number;
  maxBytes: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRate: number;
  bytesSavedByHits: number;
}

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(v => canonicalize(v)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${canonicalize(record[k])}`).join(',')}}`;
}

/**
 * Computes a deterministic, tenant-isolated SHA-256 content-addressed cache key.
 * Because `userId`, `projectId`, `domain`, and `qualityTier` are always hashed into the key,
 * cross-project or cross-user cache contamination is impossible.
 */
export function buildContentAddressedCacheKey(input: CacheKeyInput): string {
  const payload = canonicalize({
    v: 1,
    userId: input.userId,
    projectId: input.projectId,
    domain: input.domain,
    qualityTier: input.qualityTier,
    inputs: input.inputs,
  });
  const digest = createHash('sha256').update(payload).digest('hex');
  return `${input.domain}:${digest}`;
}

export class ContentAddressedArtifactCache {
  private readonly entries = new Map<string, { meta: CachedEntryMetadata; data: Buffer }>();
  private totalBytes = 0;
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private bytesSavedByHits = 0;

  constructor(
    private readonly options: {
      maxBytes?: number;
      defaultTtlMs?: number;
      clock?: () => number;
    } = {},
  ) {}

  private get maxBytes(): number {
    return Math.max(1024, this.options.maxBytes ?? 128 * 1024 * 1024);
  }

  private get defaultTtlMs(): number {
    return Math.max(1000, this.options.defaultTtlMs ?? 30 * 60_000);
  }

  private now(): number {
    return this.options.clock ? this.options.clock() : Date.now();
  }

  set(
    keyInput: CacheKeyInput,
    data: Buffer,
    options: { ttlMs?: number; mimeType?: string } = {},
  ): CachedEntryMetadata {
    const key = buildContentAddressedCacheKey(keyInput);
    const now = this.now();
    const copy = Buffer.from(data);

    // Replace existing entry cleanly
    const existing = this.entries.get(key);
    if (existing) {
      this.totalBytes -= existing.meta.byteLength;
      this.entries.delete(key);
    }

    // Evict least-recently-used entries until within byte budget
    while (this.totalBytes + copy.length > this.maxBytes && this.entries.size > 0) {
      const oldestKey = this.entries.keys().next().value;
      if (!oldestKey) break;
      const oldest = this.entries.get(oldestKey)!;
      this.totalBytes -= oldest.meta.byteLength;
      this.entries.delete(oldestKey);
      this.evictions += 1;
    }

    const meta: CachedEntryMetadata = {
      key,
      userId: keyInput.userId,
      projectId: keyInput.projectId,
      domain: keyInput.domain,
      qualityTier: keyInput.qualityTier,
      byteLength: copy.length,
      createdAtMs: now,
      expiresAtMs: now + (options.ttlMs ?? this.defaultTtlMs),
      lastAccessedAtMs: now,
      mimeType: options.mimeType,
    };

    if (copy.length <= this.maxBytes) {
      this.entries.set(key, { meta, data: copy });
      this.totalBytes += copy.length;
    }
    return meta;
  }

  get(keyInput: CacheKeyInput): { meta: CachedEntryMetadata; data: Buffer } | null {
    const key = buildContentAddressedCacheKey(keyInput);
    const found = this.entries.get(key);
    if (!found) {
      this.misses += 1;
      return null;
    }
    const now = this.now();
    if (found.meta.expiresAtMs <= now) {
      this.totalBytes -= found.meta.byteLength;
      this.entries.delete(key);
      this.misses += 1;
      return null;
    }
    // Defense-in-depth tenant isolation assertion
    if (found.meta.userId !== keyInput.userId || found.meta.projectId !== keyInput.projectId) {
      this.misses += 1;
      return null;
    }

    // Refresh LRU order
    found.meta.lastAccessedAtMs = now;
    this.entries.delete(key);
    this.entries.set(key, found);

    this.hits += 1;
    this.bytesSavedByHits += found.meta.byteLength;
    return { meta: { ...found.meta }, data: Buffer.from(found.data) };
  }

  invalidateProject(userId: string, projectId: string): number {
    let removed = 0;
    for (const [key, entry] of this.entries.entries()) {
      if (entry.meta.userId === userId && entry.meta.projectId === projectId) {
        this.totalBytes -= entry.meta.byteLength;
        this.entries.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  getStats(): CacheTelemetryStats {
    const lookups = this.hits + this.misses;
    return {
      entryCount: this.entries.size,
      totalBytes: this.totalBytes,
      maxBytes: this.maxBytes,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: lookups === 0 ? 0 : Number((this.hits / lookups).toFixed(4)),
      bytesSavedByHits: this.bytesSavedByHits,
    };
  }
}


/** Durable production cache: Firestore owns metadata/expiry; R2 owns binary artifacts. */
export class FirestoreR2ArtifactCache {
  private readonly collection = 'serverProductionCache';
  private readonly maxEntryBytes: number;
  private readonly defaultTtlMs: number;
  constructor(options: { maxEntryBytes?: number; defaultTtlMs?: number } = {}) {
    this.maxEntryBytes = Math.max(1024, options.maxEntryBytes ?? 100 * 1024 * 1024);
    this.defaultTtlMs = Math.max(1000, options.defaultTtlMs ?? 30 * 60_000);
  }
  async set(keyInput: CacheKeyInput, data: Buffer, options: { ttlMs?: number; mimeType?: string } = {}): Promise<CachedEntryMetadata> {
    const key = buildContentAddressedCacheKey(keyInput);
    const now = Date.now();
    const bytes = Buffer.from(data);
    if (bytes.length > this.maxEntryBytes) throw new Error('CACHE_ENTRY_TOO_LARGE');
    const blobHash = createHash('sha256').update(bytes).digest('hex');
    const objectKey = `production-cache/${key.replace(':', '/')}/${blobHash}`;
    await uploadR2Object(objectKey, bytes, options.mimeType ?? 'application/octet-stream');
    const meta: CachedEntryMetadata & { objectKey: string; blobHash: string } = {
      key, userId: keyInput.userId, projectId: keyInput.projectId, domain: keyInput.domain,
      qualityTier: keyInput.qualityTier, byteLength: bytes.length, createdAtMs: now,
      expiresAtMs: now + (options.ttlMs ?? this.defaultTtlMs), lastAccessedAtMs: now,
      mimeType: options.mimeType, objectKey, blobHash,
    };
    const existing = await fsGetServerRecord<typeof meta>(this.collection, key);
    const saved = await fsSaveServerRecordCAS(this.collection, key, meta as unknown as Record<string, unknown>, existing?.updateTime ?? null);
    if (!saved) throw new Error('CACHE_METADATA_CONFLICT');
    return meta;
  }
  async get(keyInput: CacheKeyInput): Promise<{ meta: CachedEntryMetadata; data: Buffer } | null> {
    const key = buildContentAddressedCacheKey(keyInput);
    const stored = await fsGetServerRecord<CachedEntryMetadata & { objectKey: string; blobHash: string }>(this.collection, key);
    if (!stored) return null;
    const meta = stored.value;
    if (meta.userId !== keyInput.userId || meta.projectId !== keyInput.projectId) return null;
    if (meta.expiresAtMs <= Date.now()) {
      await deleteR2Object(meta.objectKey).catch(() => undefined);
      return null;
    }
    const object = await readR2Object(meta.objectKey, this.maxEntryBytes);
    const digest = createHash('sha256').update(object.body).digest('hex');
    if (digest !== meta.blobHash || object.body.length !== meta.byteLength) throw new Error('CACHE_ARTIFACT_INTEGRITY_FAILED');
    return { meta, data: object.body };
  }
  async invalidateProject(userId: string, projectId: string): Promise<number> {
    const entries = await fsListServerRecords<CachedEntryMetadata & { objectKey: string }>(this.collection, 1000);
    const matching = entries.filter(entry => entry.userId === userId && entry.projectId === projectId);
    await Promise.all(matching.map(async entry => {
      await deleteR2Object(entry.objectKey);
      const current = await fsGetServerRecord(this.collection, entry.key);
      if (current) await fsSaveServerRecordCAS(this.collection, entry.key, { ...entry, expiresAtMs: 0 }, current.updateTime);
    }));
    return matching.length;
  }
}
