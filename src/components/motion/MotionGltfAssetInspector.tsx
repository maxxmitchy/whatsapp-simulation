import { useEffect, useMemo, useState } from 'react';
import type { MotionLayer, MotionThreePrimitive } from '../../lib/motion/motionTypes';
import {
  formatMotionGltfTimestampForInput,
  getMotionGltfResourceFingerprint,
  parseMotionGltfTimestampFromInput,
  resolveMotionGltfSourceUrl,
  validateMotionGltfManifestEntry,
  type MotionGltfManifestEntry,
} from '../../lib/motion/motionGltfManifest';

interface MotionGltfAssetInspectorProps {
  layer: MotionLayer;
  loadErrors: string[];
  animationNames: string[];
  onChange: (updater: (layer: MotionLayer) => MotionLayer) => void;
  onRetry: () => void;
}

function incrementPatchVersion(version: string): string {
  const [major, minor, patch] = version.split('.').map(Number);
  return `${major}.${minor}.${patch + 1}`;
}

export function MotionGltfAssetInspector({
  layer,
  loadErrors,
  animationNames,
  onChange,
  onRetry,
}: MotionGltfAssetInspectorProps) {
  const existing = layer.threeConfig?.gltfAsset;
  const [source, setSource] = useState(existing?.source ?? '');
  const [licenseName, setLicenseName] = useState(existing?.license.name ?? '');
  const [attributionRequired, setAttributionRequired] = useState(existing?.license.attributionRequired ?? true);
  const [attributionText, setAttributionText] = useState(existing?.license.attributionText ?? '');
  const [spdxId, setSpdxId] = useState(existing?.license.spdxId ?? '');
  const [sourceUrl, setSourceUrl] = useState(existing?.license.sourceUrl ?? '');
  const [sourceRevision, setSourceRevision] = useState(existing?.license.sourceRevision ?? '');
  const [retrievedAt, setRetrievedAt] = useState(existing?.license.retrievedAt ?? '');
  const [author, setAuthor] = useState(existing?.license.author ?? '');
  const [reviewStatus, setReviewStatus] = useState<MotionGltfManifestEntry['reviewStatus']>(existing?.reviewStatus ?? 'pending');
  const [reviewedBy, setReviewedBy] = useState(existing?.reviewedBy ?? '');
  const [reviewedAt, setReviewedAt] = useState(existing?.reviewedAt ?? '');
  const [units, setUnits] = useState<MotionGltfManifestEntry['units']>(existing?.units ?? 'm');
  const [unitScale, setUnitScale] = useState(existing?.unitScale ?? 1);
  const [pivotX, setPivotX] = useState(existing?.pivot[0] ?? 0);
  const [pivotY, setPivotY] = useState(existing?.pivot[1] ?? 0);
  const [pivotZ, setPivotZ] = useState(existing?.pivot[2] ?? 0);
  const [memoryBudgetMiB, setMemoryBudgetMiB] = useState((existing?.memoryBudgetBytes ?? 64 * 1024 * 1024) / (1024 * 1024));
  const [binarySource, setBinarySource] = useState(existing?.binarySource ?? '');
  const [binarySizeBytes, setBinarySizeBytes] = useState<number | undefined>(existing?.binarySizeBytes);
  const [triangleCount, setTriangleCount] = useState<number | undefined>(existing?.triangleCount);
  const [binarySha256, setBinarySha256] = useState(existing?.binarySha256 ?? '');
  const [textureCount, setTextureCount] = useState<number | undefined>(existing?.textureCount);
  const [maxTextureDimension, setMaxTextureDimension] = useState<number | undefined>(existing?.maxTextureDimension);
  const [fallbackPrimitive, setFallbackPrimitive] = useState<MotionThreePrimitive>(
    existing?.fallbackPrimitive ?? layer.threeConfig?.primitive ?? 'silicon-wafer',
  );
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setSource(existing?.source ?? '');
    setLicenseName(existing?.license.name ?? '');
    setAttributionRequired(existing?.license.attributionRequired ?? true);
    setAttributionText(existing?.license.attributionText ?? '');
    setSpdxId(existing?.license.spdxId ?? '');
    setSourceUrl(existing?.license.sourceUrl ?? '');
    setSourceRevision(existing?.license.sourceRevision ?? '');
    setRetrievedAt(existing?.license.retrievedAt ?? '');
    setAuthor(existing?.license.author ?? '');
    setReviewStatus(existing?.reviewStatus ?? 'pending');
    setReviewedBy(existing?.reviewedBy ?? '');
    setReviewedAt(existing?.reviewedAt ?? '');
    setUnits(existing?.units ?? 'm');
    setUnitScale(existing?.unitScale ?? 1);
    setPivotX(existing?.pivot[0] ?? 0);
    setPivotY(existing?.pivot[1] ?? 0);
    setPivotZ(existing?.pivot[2] ?? 0);
    setMemoryBudgetMiB((existing?.memoryBudgetBytes ?? 64 * 1024 * 1024) / (1024 * 1024));
    setBinarySource(existing?.binarySource ?? '');
    setBinarySizeBytes(existing?.binarySizeBytes);
    setTriangleCount(existing?.triangleCount);
    setBinarySha256(existing?.binarySha256 ?? '');
    setTextureCount(existing?.textureCount);
    setMaxTextureDimension(existing?.maxTextureDimension);
    setFallbackPrimitive(existing?.fallbackPrimitive ?? layer.threeConfig?.primitive ?? 'silicon-wafer');
    setValidationError('');
  }, [layer.id, existing?.id, existing?.version, existing?.source, existing?.license.name, existing?.license.attributionRequired, existing?.license.attributionText, existing?.license.spdxId, existing?.license.sourceUrl, existing?.license.sourceRevision, existing?.license.retrievedAt, existing?.license.author, existing?.units, existing?.unitScale, existing?.pivot[0], existing?.pivot[1], existing?.pivot[2], existing?.memoryBudgetBytes, existing?.binarySource, existing?.binarySizeBytes, existing?.triangleCount, existing?.binarySha256, existing?.textureCount, existing?.maxTextureDimension, existing?.fallbackPrimitive, existing?.reviewStatus, existing?.reviewedBy, existing?.reviewedAt, layer.threeConfig?.primitive]);

  const manifest = useMemo<MotionGltfManifestEntry>(() => ({
    id: existing?.id ?? `model-${layer.id.toLowerCase().replace(/[^a-z0-9._-]/g, '-').slice(0, 64)}`,
    version: existing?.version ?? '1.0.0',
    title: existing?.title ?? layer.name,
    source: source.trim(),
    license: {
      name: licenseName.trim(),
      ...(existing?.license.url ? { url: existing.license.url } : {}),
      attributionRequired,
      ...(attributionText.trim() ? { attributionText: attributionText.trim() } : {}),
      ...(spdxId.trim() ? { spdxId: spdxId.trim() } : {}),
      ...(sourceUrl.trim() ? { sourceUrl: sourceUrl.trim() } : {}),
      ...(sourceRevision.trim() ? { sourceRevision: sourceRevision.trim() } : {}),
      ...(retrievedAt.trim() ? { retrievedAt: parseMotionGltfTimestampFromInput(retrievedAt) } : {}),
      ...(author.trim() ? { author: author.trim() } : {}),
    },
    units,
    unitScale,
    pivot: [pivotX, pivotY, pivotZ],
    ...(existing?.expectedBounds ? { expectedBounds: existing.expectedBounds } : {}),
    memoryBudgetBytes: Math.round(memoryBudgetMiB * 1024 * 1024),
    ...(binarySource.trim() ? { binarySource: binarySource.trim() } : {}),
    ...(binarySizeBytes !== undefined ? { binarySizeBytes } : {}),
    ...(triangleCount !== undefined ? { triangleCount } : {}),
    ...(binarySha256.trim() ? { binarySha256: binarySha256.trim() } : {}),
    ...(textureCount !== undefined ? { textureCount } : {}),
    ...(maxTextureDimension !== undefined ? { maxTextureDimension } : {}),
    fallbackPrimitive,
    ...(existing?.animationNames ? { animationNames: existing.animationNames } : {}),
    reviewStatus,
    ...(reviewedBy.trim() ? { reviewedBy: reviewedBy.trim() } : {}),
    ...(reviewedAt.trim() ? { reviewedAt: parseMotionGltfTimestampFromInput(reviewedAt) } : {}),
  }), [existing, layer.id, layer.name, source, licenseName, attributionRequired, attributionText, spdxId, sourceUrl, sourceRevision, retrievedAt, author, units, unitScale, memoryBudgetMiB, binarySource, binarySizeBytes, triangleCount, binarySha256, textureCount, maxTextureDimension, fallbackPrimitive, pivotX, pivotY, pivotZ, reviewStatus, reviewedBy, reviewedAt]);

  const issues = useMemo(() => validateMotionGltfManifestEntry(manifest), [manifest]);
  const canApply = issues.length === 0 && Boolean(source.trim());

  const applyManifest = () => {
    try {
      resolveMotionGltfSourceUrl(manifest.source, window.location.origin);
      if (!canApply) {
        setValidationError(issues.join(' '));
        return;
      }
      // Keep the cache key/version aligned with the exact immutable resource
      // fingerprint. Provenance or reviewer changes must advance the version,
      // while display-only attribution and fallback changes must not.
      const requiresReload = !existing ||
        getMotionGltfResourceFingerprint(manifest) !== getMotionGltfResourceFingerprint(existing);
      const nextManifest = {
        ...manifest,
        version: existing && requiresReload ? incrementPatchVersion(existing.version) : manifest.version,
      };
      onChange(current => ({
        ...current,
        threeConfig: {
          ...(current.threeConfig ?? { primitive: fallbackPrimitive }),
          primitive: fallbackPrimitive,
          gltfAsset: nextManifest,
        },
      }));
      setValidationError('');
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : 'Invalid 3D model source URL.');
    }
  };

  const removeManifest = () => {
    onChange(current => {
      if (!current.threeConfig) return current;
      const threeConfig = { ...current.threeConfig };
      delete threeConfig.gltfAsset;
      delete threeConfig.gltfAnimationName;
      return { ...current, threeConfig };
    });
    setSource('');
    setLicenseName('');
    setAttributionText('');
    setReviewStatus('pending');
    setReviewedBy('');
    setReviewedAt('');
    setValidationError('');
  };

  const hasLoadError = Boolean(existing && loadErrors.some(error => error.startsWith(`${existing.id}@${existing.version}:`)));

  return (
    <section className="motion-gltf-inspector">
      <div className="motion-section-title"><span>Imported GLB / GLTF Model</span></div>
      <div className="motion-field">
        <label htmlFor={`gltf-source-${layer.id}`}>Model Source URL</label>
        <input
          id={`gltf-source-${layer.id}`}
          type="url"
          value={source}
          placeholder="https://cdn.example.com/model.glb"
          onChange={event => setSource(event.target.value)}
        />
      </div>
      <div className="motion-field">
        <label htmlFor={`gltf-license-${layer.id}`}>License / Provenance</label>
        <input
          id={`gltf-license-${layer.id}`}
          value={licenseName}
          placeholder="e.g. CC BY 4.0, CC0, commercial license"
          onChange={event => setLicenseName(event.target.value)}
        />
      </div>
      <div className="motion-field">
        <label>
          <input
            type="checkbox"
            checked={attributionRequired}
            onChange={event => setAttributionRequired(event.target.checked)}
          />
          Attribution is required
        </label>
      </div>
      {attributionRequired && (
        <div className="motion-field">
          <label htmlFor={`gltf-attribution-${layer.id}`}>Required Attribution</label>
          <input
            id={`gltf-attribution-${layer.id}`}
            value={attributionText}
            placeholder="Creator / attribution text"
            onChange={event => setAttributionText(event.target.value)}
          />
        </div>
      )}
      <div className="motion-field">
        <label htmlFor={`gltf-review-status-${layer.id}`}>Asset Review Status</label>
        <select id={`gltf-review-status-${layer.id}`} value={reviewStatus} onChange={event => setReviewStatus(event.target.value as MotionGltfManifestEntry['reviewStatus'])}>
          <option value="pending">Pending review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      {reviewStatus === 'approved' && <>
        <div className="motion-field-grid">
          <div className="motion-field">
            <label htmlFor={`gltf-reviewed-by-${layer.id}`}>Reviewed By</label>
            <input id={`gltf-reviewed-by-${layer.id}`} value={reviewedBy} onChange={event => setReviewedBy(event.target.value)} placeholder="Reviewer identity" />
          </div>
          <div className="motion-field">
            <label htmlFor={`gltf-reviewed-at-${layer.id}`}>Reviewed At (local time; stored as UTC)</label>
            <input id={`gltf-reviewed-at-${layer.id}`} type="datetime-local" value={formatMotionGltfTimestampForInput(reviewedAt)} onChange={event => setReviewedAt(parseMotionGltfTimestampFromInput(event.target.value))} />
          </div>
        </div>
        <div className="motion-field">
          <label htmlFor={`gltf-binary-source-${layer.id}`}>Binary Payload URL</label>
          <input id={`gltf-binary-source-${layer.id}`} value={binarySource} onChange={event => setBinarySource(event.target.value)} placeholder="/assets/models/model.bin" />
        </div>
        <div className="motion-field-grid">
          <div className="motion-field">
            <label htmlFor={`gltf-binary-size-${layer.id}`}>Compressed Binary Size (bytes)</label>
            <input id={`gltf-binary-size-${layer.id}`} type="number" min={1} max={2 * 1024 * 1024} value={binarySizeBytes ?? ''} onChange={event => setBinarySizeBytes(event.target.value ? Number(event.target.value) : undefined)} />
          </div>
          <div className="motion-field">
            <label htmlFor={`gltf-triangle-count-${layer.id}`}>Expanded Triangle Count</label>
            <input id={`gltf-triangle-count-${layer.id}`} type="number" min={1} max={30000} value={triangleCount ?? ''} onChange={event => setTriangleCount(event.target.value ? Number(event.target.value) : undefined)} />
          </div>
        </div>
        <div className="motion-field">
          <label htmlFor={`gltf-binary-sha256-${layer.id}`}>Primary Binary SHA-256</label>
          <input id={`gltf-binary-sha256-${layer.id}`} value={binarySha256} onChange={event => setBinarySha256(event.target.value)} placeholder="64-character SHA-256 digest" />
        </div>
        <div className="motion-field-grid">
          <div className="motion-field">
            <label htmlFor={`gltf-texture-count-${layer.id}`}>Unique Texture Count</label>
            <input id={`gltf-texture-count-${layer.id}`} type="number" min={0} max={16} value={textureCount ?? ''} onChange={event => setTextureCount(event.target.value ? Number(event.target.value) : undefined)} />
          </div>
          <div className="motion-field">
            <label htmlFor={`gltf-texture-dimension-${layer.id}`}>Maximum Texture Edge (px)</label>
            <input id={`gltf-texture-dimension-${layer.id}`} type="number" min={1} max={4096} value={maxTextureDimension ?? ''} onChange={event => setMaxTextureDimension(event.target.value ? Number(event.target.value) : undefined)} />
          </div>
        </div>
        <div className="motion-field-grid">
          <div className="motion-field">
            <label htmlFor={`gltf-spdx-${layer.id}`}>SPDX Identifier</label>
            <input id={`gltf-spdx-${layer.id}`} value={spdxId} onChange={event => setSpdxId(event.target.value)} placeholder="CC-BY-4.0" />
          </div>
          <div className="motion-field">
            <label htmlFor={`gltf-author-${layer.id}`}>Creator / Rights Holder</label>
            <input id={`gltf-author-${layer.id}`} value={author} onChange={event => setAuthor(event.target.value)} placeholder="Creator or rights holder" />
          </div>
        </div>
        <div className="motion-field">
          <label htmlFor={`gltf-source-page-${layer.id}`}>Original Model Page URL</label>
          <input id={`gltf-source-page-${layer.id}`} type="url" value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} placeholder="https://model-source.example/model" />
        </div>
        <div className="motion-field-grid">
          <div className="motion-field">
            <label htmlFor={`gltf-revision-${layer.id}`}>Immutable Source Revision</label>
            <input id={`gltf-revision-${layer.id}`} value={sourceRevision} onChange={event => setSourceRevision(event.target.value)} placeholder="Git commit SHA" />
          </div>
          <div className="motion-field">
            <label htmlFor={`gltf-retrieved-${layer.id}`}>Binary Retrieved At (local time; stored as UTC)</label>
            <input id={`gltf-retrieved-${layer.id}`} type="datetime-local" value={formatMotionGltfTimestampForInput(retrievedAt)} onChange={event => setRetrievedAt(parseMotionGltfTimestampFromInput(event.target.value))} />
          </div>
        </div>
      </>}
      <div className="motion-field-grid">
        <div className="motion-field">
          <label>Source Units</label>
          <select value={units} onChange={event => setUnits(event.target.value as MotionGltfManifestEntry['units'])}>
            <option value="m">Metres</option>
            <option value="cm">Centimetres</option>
            <option value="mm">Millimetres</option>
          </select>
        </div>
        <div className="motion-field">
          <label>Unit Scale</label>
          <input type="number" min={0.001} max={1000} step={0.01} value={unitScale} onChange={event => setUnitScale(Number(event.target.value))} />
        </div>
      </div>
      <div className="motion-field-grid">
        <div className="motion-field">
          <label>Pivot X</label>
          <input type="number" step={0.01} value={pivotX} onChange={event => setPivotX(Number(event.target.value))} />
        </div>
        <div className="motion-field">
          <label>Pivot Y</label>
          <input type="number" step={0.01} value={pivotY} onChange={event => setPivotY(Number(event.target.value))} />
        </div>
        <div className="motion-field">
          <label>Pivot Z</label>
          <input type="number" step={0.01} value={pivotZ} onChange={event => setPivotZ(Number(event.target.value))} />
        </div>
      </div>
      <div className="motion-field-grid">
        <div className="motion-field">
          <label>Memory Budget (MiB)</label>
          <input type="number" min={1} max={256} step={1} value={memoryBudgetMiB} onChange={event => setMemoryBudgetMiB(Number(event.target.value))} />
        </div>
        <div className="motion-field">
          <label>Procedural Fallback</label>
          <select value={fallbackPrimitive} onChange={event => setFallbackPrimitive(event.target.value as MotionThreePrimitive)}>
            <option value="silicon-wafer">Silicon Wafer</option>
            <option value="product-box">Product Box</option>
            <option value="product-phone">Product Phone</option>
            <option value="architectural-monument">Architectural Monument</option>
            <option value="industrial-turbine">Industrial Turbine</option>
            <option value="orbital-satellite">Orbital Satellite</option>
            <option value="prism">Prism</option>
            <option value="globe">Globe</option>
          </select>
        </div>
      </div>
      {(validationError || (issues.length > 0 && source.trim())) && (
        <div className="motion-hint" role="alert">{validationError || issues.join(' ')}</div>
      )}
      {existing && (
        <>
          <div className="motion-hint">
            <b>{existing.title}</b>
            <span>{existing.id} · v{existing.version}</span>
            <span>License: {existing.license.name}</span>
            {existing.license.attributionText && <span>{existing.license.attributionText}</span>}
          </div>
          {animationNames.length > 0 && (
            <div className="motion-field">
              <label>Animation Clip</label>
              <select
                value={layer.threeConfig?.gltfAnimationName ?? ''}
                onChange={event => onChange(current => {
                  const threeConfig: NonNullable<MotionLayer['threeConfig']> = {
                    ...(current.threeConfig ?? { primitive: fallbackPrimitive }),
                  };
                  if (event.target.value) threeConfig.gltfAnimationName = event.target.value;
                  else delete threeConfig.gltfAnimationName;
                  return { ...current, threeConfig };
                })}
              >
                <option value="">Default Clip</option>
                {animationNames.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
          )}
        </>
      )}
      <div className="motion-field-grid">
        <button type="button" className="motion-btn" disabled={!canApply} onClick={applyManifest}>
          {existing ? 'Update Model Manifest' : 'Attach 3D Model'}
        </button>
        {existing && <button type="button" className="motion-btn" onClick={removeManifest}>Remove Model</button>}
      </div>
      {hasLoadError && (
        <div className="motion-hint" role="status">
          Model unavailable. The declared procedural fallback is being used.
          <button type="button" className="motion-btn" onClick={onRetry}>Retry model</button>
        </div>
      )}
    </section>
  );
}
