import { useEffect, useMemo, useState } from 'react';
import type { MotionLayer, MotionThreePrimitive } from '../../lib/motion/motionTypes';
import {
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
  const [units, setUnits] = useState<MotionGltfManifestEntry['units']>(existing?.units ?? 'm');
  const [unitScale, setUnitScale] = useState(existing?.unitScale ?? 1);
  const [pivotX, setPivotX] = useState(existing?.pivot[0] ?? 0);
  const [pivotY, setPivotY] = useState(existing?.pivot[1] ?? 0);
  const [pivotZ, setPivotZ] = useState(existing?.pivot[2] ?? 0);
  const [memoryBudgetMiB, setMemoryBudgetMiB] = useState((existing?.memoryBudgetBytes ?? 64 * 1024 * 1024) / (1024 * 1024));
  const [fallbackPrimitive, setFallbackPrimitive] = useState<MotionThreePrimitive>(
    existing?.fallbackPrimitive ?? layer.threeConfig?.primitive ?? 'silicon-wafer',
  );
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setSource(existing?.source ?? '');
    setLicenseName(existing?.license.name ?? '');
    setAttributionRequired(existing?.license.attributionRequired ?? true);
    setAttributionText(existing?.license.attributionText ?? '');
    setUnits(existing?.units ?? 'm');
    setUnitScale(existing?.unitScale ?? 1);
    setPivotX(existing?.pivot[0] ?? 0);
    setPivotY(existing?.pivot[1] ?? 0);
    setPivotZ(existing?.pivot[2] ?? 0);
    setMemoryBudgetMiB((existing?.memoryBudgetBytes ?? 64 * 1024 * 1024) / (1024 * 1024));
    setFallbackPrimitive(existing?.fallbackPrimitive ?? layer.threeConfig?.primitive ?? 'silicon-wafer');
    setValidationError('');
  }, [layer.id, existing?.id, existing?.version, existing?.source, existing?.license.name, existing?.license.attributionRequired, existing?.license.attributionText, existing?.units, existing?.unitScale, existing?.pivot[0], existing?.pivot[1], existing?.pivot[2], existing?.memoryBudgetBytes, existing?.fallbackPrimitive, existing?.reviewStatus, existing?.reviewedBy, existing?.reviewedAt, layer.threeConfig?.primitive]);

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
    },
    units,
    unitScale,
    pivot: [pivotX, pivotY, pivotZ],
    ...(existing?.expectedBounds ? { expectedBounds: existing.expectedBounds } : {}),
    memoryBudgetBytes: Math.round(memoryBudgetMiB * 1024 * 1024),
    fallbackPrimitive,
    ...(existing?.animationNames ? { animationNames: existing.animationNames } : {}),
  }), [existing, layer.id, layer.name, source, licenseName, attributionRequired, attributionText, units, unitScale, memoryBudgetMiB, fallbackPrimitive, pivotX, pivotY, pivotZ]);

  const issues = useMemo(() => validateMotionGltfManifestEntry(manifest), [manifest]);
  const canApply = issues.length === 0 && Boolean(source.trim());

  const applyManifest = () => {
    try {
      resolveMotionGltfSourceUrl(manifest.source, window.location.origin);
      if (!canApply) {
        setValidationError(issues.join(' '));
        return;
      }
      const requiresReload = !existing ||
        source.trim() !== existing.source ||
        units !== existing.units ||
        unitScale !== existing.unitScale ||
        pivotX !== existing.pivot[0] || pivotY !== existing.pivot[1] || pivotZ !== existing.pivot[2] ||
        Math.round(memoryBudgetMiB * 1024 * 1024) !== existing.memoryBudgetBytes;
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
