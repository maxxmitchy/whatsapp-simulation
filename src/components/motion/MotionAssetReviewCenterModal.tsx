import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  HardDrive,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { drawIllustrationPreset } from '../../lib/motion/motionCutoutLibrary';
import {
  buildMotionAssetReviewCatalog,
  filterMotionReviewCenterAssets,
  formatAssetBytes,
  validateHumanProductionReviewProposal,
  type MotionAssetReviewHistoryEntry,
  type MotionAssetReviewOrigin,
  type MotionAssetReviewStatus,
  type MotionDiscoveryCategory,
  type MotionReviewCenterAsset,
} from '../../lib/motion/motionAssetReviewCenter';
import {
  createMotionLocalReviewPreviewSession,
  isMotionLocalReviewPreviewAvailable,
  type MotionLocalReviewPreviewSession,
} from '../../lib/motion/motionReviewPreview';
import {
  createKidneyGlomerulusRealismProject,
  createPremiumHeadphoneRealismProject,
  createMotionGltfAssetReviewProject,
  createMotionHdriAssetReviewProject,
} from '../../lib/motion/motionRealismDemoStories';
import type { MotionProject } from '../../lib/motion/motionTypes';

interface MotionAssetReviewCenterModalProps {
  open: boolean;
  onClose: () => void;
  onLoadDemoProject?: (project: MotionProject, reviewSession?: MotionLocalReviewPreviewSession | null) => void;
}

const CATEGORY_TABS: Array<{ id: MotionDiscoveryCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Assets' },
  { id: 'products', label: 'Products' },
  { id: 'scientific-medical', label: 'Scientific & Medical' },
  { id: 'industrial', label: 'Industrial' },
  { id: 'environments', label: 'Environments' },
  { id: 'hdris', label: 'HDRIs' },
  { id: 'materials-textures', label: 'Materials & Textures' },
];

function statusLabel(status: MotionAssetReviewStatus, origin: MotionAssetReviewOrigin): string {
  if (status === 'pending') return 'Pending Review';
  if (status === 'rejected') return 'Rejected';
  return origin === 'built-in-procedural' ? 'Built-in Approved' : 'Production Approved';
}

function AssetThumbnail({ asset, compact = false }: { asset: MotionReviewCenterAsset; compact?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (asset.preview.kind !== 'illustration-2d' || !asset.preview.illustrationId) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawIllustrationPreset(ctx, asset.preview.illustrationId, canvas.width, canvas.height, {
      accentColor: asset.preview.accentColor,
      secondaryColor: asset.preview.secondaryColor,
      cutoutBorder: true,
    });
  }, [asset.preview]);

  const sizeClass = compact ? 'ms-review-thumb compact' : 'ms-review-thumb large';

  if (asset.preview.kind === 'illustration-2d') {
    return (
      <div className={sizeClass}>
        <canvas ref={canvasRef} width={200} height={120} className="ms-review-thumb-canvas" />
      </div>
    );
  }

  if (asset.preview.kind === 'material' && asset.preview.materialProps) {
    const { color, metalness, roughness } = asset.preview.materialProps;
    const highlightOpacity = Math.max(0.18, Math.min(0.85, (1 - roughness) * 0.8 + metalness * 0.25));
    const highlightSpread = Math.round(18 + roughness * 38);
    return (
      <div className={sizeClass}>
        <div
          className={compact ? 'ms-review-material-sphere compact' : 'ms-review-material-sphere'}
          style={{
            background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,${highlightOpacity.toFixed(2)}) 0%, ${color} ${highlightSpread}%, #070b12 96%)`,
          }}
        />
        <span className="ms-review-thumb-tag right">
          M {metalness.toFixed(2)} · R {roughness.toFixed(2)}
        </span>
      </div>
    );
  }

  if (asset.preview.kind === 'hdri') {
    return (
      <div
        className={`${sizeClass} hdri`}
        style={{
          background: `linear-gradient(180deg, ${asset.preview.secondaryColor} 0%, ${asset.preview.accentColor}44 48%, ${asset.preview.accentColor}22 52%, #090d14 100%)`,
        }}
      >
        <div className="ms-review-hdri-horizon" />
        <div
          className="ms-review-hdri-orb"
          style={{
            background: `radial-gradient(circle at 35% 30%, #ffffffcc 0%, ${asset.preview.accentColor}aa 40%, #090d14 95%)`,
          }}
        />
        <span className="ms-review-thumb-tag left">IBL · RGBE</span>
        <span className="ms-review-thumb-tag right">{asset.metrics.textureDimensions.split(' ')[0]}</span>
      </div>
    );
  }

  if (asset.preview.kind === 'environment') {
    return (
      <div
        className={sizeClass}
        style={{
          background: `linear-gradient(145deg, ${asset.preview.secondaryColor} 0%, ${asset.preview.accentColor}55 100%)`,
        }}
      >
        <svg viewBox="0 0 160 60" className="ms-review-env-ridge" aria-hidden="true">
          <path d="M0 44 L28 28 L56 38 L94 18 L130 34 L160 24 L160 60 L0 60 Z" fill="#020617" />
        </svg>
        <span className="ms-review-thumb-tag left">STAGE</span>
      </div>
    );
  }

  return (
    <div
      className={sizeClass}
      style={{
        background: `radial-gradient(circle at 50% 42%, ${asset.preview.accentColor}26 0%, #090d14 78%)`,
      }}
    >
      <svg viewBox="0 0 120 84" className="ms-review-iso-wire" aria-hidden="true">
        <g fill="none" stroke={asset.preview.accentColor} strokeWidth="1.4" opacity="0.88">
          <polygon points="60,12 96,29 60,46 24,29" fill={`${asset.preview.accentColor}1c`} />
          <polygon points="24,29 60,46 60,72 24,55" fill={`${asset.preview.accentColor}12`} />
          <polygon points="96,29 60,46 60,72 96,55" fill={`${asset.preview.accentColor}28`} />
          <line x1="60" y1="12" x2="60" y2="72" strokeDasharray="3 2" opacity="0.45" />
        </g>
      </svg>
      <span className="ms-review-thumb-tag left">
        {asset.assetKind === 'gltf-model' ? 'GLTF / GLB' : '3D PBR'}
      </span>
      {asset.metrics.fileSizeBytes > 0 && (
        <span className="ms-review-thumb-tag right">
          {formatAssetBytes(asset.metrics.fileSizeBytes)}
        </span>
      )}
    </div>
  );
}

export default function MotionAssetReviewCenterModal({
  open,
  onClose,
  onLoadDemoProject,
}: MotionAssetReviewCenterModalProps) {
  const catalogResult = useMemo(() => buildMotionAssetReviewCatalog(), []);
  const localPreviewAvailable = isMotionLocalReviewPreviewAvailable();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MotionDiscoveryCategory | 'all'>('all');
  const [reviewStatus, setReviewStatus] = useState<MotionAssetReviewStatus | 'all'>('all');
  const [origin, setOrigin] = useState<MotionAssetReviewOrigin | 'all'>('all');
  const [selectedKey, setSelectedKey] = useState<string>(
    catalogResult.items[0]?.canonicalKey ?? '',
  );

  const [localHistoryByKey, setLocalHistoryByKey] = useState<Record<string, MotionAssetReviewHistoryEntry[]>>({});
  const [checkedByKey, setCheckedByKey] = useState<Record<string, string[]>>({});
  const [proposalDecision, setProposalDecision] = useState<'approved' | 'rejected'>('approved');
  const [reviewerName, setReviewerName] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [generatedPatchJson, setGeneratedPatchJson] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredItems = useMemo(
    () =>
      filterMotionReviewCenterAssets(catalogResult.items, {
        query,
        category,
        reviewStatus,
        origin,
      }),
    [catalogResult.items, query, category, reviewStatus, origin],
  );

  const selectedAsset = useMemo(() => {
    const match = filteredItems.find(item => item.canonicalKey === selectedKey);
    return match ?? filteredItems[0] ?? catalogResult.items[0] ?? null;
  }, [filteredItems, selectedKey, catalogResult.items]);

  useEffect(() => {
    setGeneratedPatchJson(null);
  }, [selectedAsset?.canonicalKey, proposalDecision, reviewerName, reviewNote]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: catalogResult.items.length };
    for (const item of catalogResult.items) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [catalogResult.items]);

  const pendingExternalCount = useMemo(
    () => catalogResult.items.filter(i => i.origin === 'ingested-external' && i.reviewStatus === 'pending').length,
    [catalogResult.items],
  );

  if (!open) return null;

  const selectedChecked = selectedAsset ? checkedByKey[selectedAsset.canonicalKey] ?? [] : [];
  const mergedHistory = selectedAsset
    ? [...selectedAsset.reviewHistory, ...(localHistoryByKey[selectedAsset.canonicalKey] ?? [])]
    : [];

  const proposalValidation = selectedAsset
    ? validateHumanProductionReviewProposal(selectedAsset, {
        assetId: selectedAsset.id,
        assetVersion: selectedAsset.version,
        decision: proposalDecision,
        reviewer: reviewerName,
        timestamp: new Date().toISOString(),
        note: reviewNote,
        checkedRequirements: selectedChecked,
      })
    : null;

  const toggleRequirement = (req: string) => {
    if (!selectedAsset) return;
    const key = selectedAsset.canonicalKey;
    setCheckedByKey(prev => {
      const current = new Set(prev[key] ?? []);
      if (current.has(req)) current.delete(req);
      else current.add(req);
      return { ...prev, [key]: [...current] };
    });
  };

  const handleLocalPreviewAction = (asset: MotionReviewCenterAsset) => {
    if (!localPreviewAvailable) return;
    const entry: MotionAssetReviewHistoryEntry = {
      id: `${asset.id}:local-${Date.now()}`,
      reviewer: reviewerName.trim() || 'Local QA Session',
      timestamp: new Date().toISOString(),
      decision: 'local-preview',
      scope: 'local-review-preview',
      note: 'Opened isolated non-production local review preview. Production manifest status remains unchanged.',
    };
    setLocalHistoryByKey(prev => ({
      ...prev,
      [asset.canonicalKey]: [...(prev[asset.canonicalKey] ?? []), entry],
    }));

    if (onLoadDemoProject) {
      if (asset.id === 'nih3d-kidney-glomerulus-ftu' || asset.hdriManifest?.slug === 'studio_small_08') {
        const reviewSession = createMotionLocalReviewPreviewSession({
          purpose: 'Local visual QA of the NIH kidney glomerulus and studio_small_08 HDRI.',
          allowPendingGltfIds: ['nih3d-kidney-glomerulus-ftu'],
          allowPendingHdriSlugs: ['studio_small_08'],
        });
        onLoadDemoProject(createKidneyGlomerulusRealismProject({ aspectRatio: '16:9' }), reviewSession);
        onClose();
      } else if (asset.id === 'product-headphones-over-ear' || asset.hdriManifest?.slug === 'studio_small_09') {
        const reviewSession = createMotionLocalReviewPreviewSession({
          purpose: 'Local visual QA of the premium headphones and studio_small_09 HDRI.',
          allowPendingHdriSlugs: ['studio_small_09'],
        });
        onLoadDemoProject(createPremiumHeadphoneRealismProject({ aspectRatio: '16:9' }), reviewSession);
        onClose();
      } else if (asset.gltfManifest) {
        const reviewSession = createMotionLocalReviewPreviewSession({
          purpose: `Local visual QA of imported asset ${asset.id}@${asset.version}.`,
          allowPendingGltfIds: [asset.id],
        });
        onLoadDemoProject(createMotionGltfAssetReviewProject(asset.gltfManifest, { aspectRatio: '16:9' }), reviewSession);
        onClose();
      } else if (asset.hdriManifest) {
        const reviewSession = createMotionLocalReviewPreviewSession({
          purpose: `Local visual QA of HDRI ${asset.hdriManifest.slug}@${asset.hdriManifest.version}.`,
          allowPendingHdriSlugs: [asset.hdriManifest.slug],
        });
        onLoadDemoProject(
          createMotionHdriAssetReviewProject(asset.hdriManifest.slug, asset.title, { aspectRatio: '16:9' }),
          reviewSession,
        );
        onClose();
      }
    }
  };

  const handleGenerateReviewPatch = () => {
    if (!selectedAsset || !proposalValidation?.valid || !proposalValidation.manifestPatch) return;
    setGeneratedPatchJson(JSON.stringify(proposalValidation.manifestPatch, null, 2));
  };

  const handleCopyText = async (text: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(tag);
      window.setTimeout(() => setCopiedKey(current => (current === tag ? null : current)), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleDownloadPatch = () => {
    if (!selectedAsset || !generatedPatchJson) return;
    const blob = new Blob([generatedPatchJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedAsset.id}-review-decision.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="ms-review-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Motion Studio Asset Review and Discovery Center"
      data-testid="motion-asset-review-center-modal"
    >
      <div className="ms-review-shell">
        <header className="ms-review-header">
          <div className="ms-review-header-title">
            <div className="ms-review-title-row">
              <ShieldCheck size={18} className="ms-review-icon-sky" />
              <h2>Asset Review &amp; Discovery Center</h2>
            </div>
            <p className="ms-review-subtitle">
              {catalogResult.items.length} canonical assets · {pendingExternalCount} external pending human sign-off ·{' '}
              {catalogResult.duplicatesMerged} deduplicated · {catalogResult.conflicts.length} conflicts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Asset Review and Discovery Center"
            className="ms-review-close-btn"
          >
            <X size={16} />
          </button>
        </header>

        <div className="ms-review-filters">
          <div className="ms-review-filter-row">
            <div className="ms-review-search-wrap">
              <Search size={14} className="ms-review-search-icon" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search by asset title, ID, creator, SPDX license, or tag…"
                aria-label="Search assets"
                className="ms-review-search-input"
              />
            </div>
            <select
              aria-label="Filter by review status"
              value={reviewStatus}
              onChange={e => setReviewStatus(e.target.value as MotionAssetReviewStatus | 'all')}
              className="ms-review-select"
            >
              <option value="all">Status: All</option>
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <select
              aria-label="Filter by asset origin"
              value={origin}
              onChange={e => setOrigin(e.target.value as MotionAssetReviewOrigin | 'all')}
              className="ms-review-select"
            >
              <option value="all">Origin: All</option>
              <option value="ingested-external">External Ingested</option>
              <option value="built-in-procedural">Built-in Procedural</option>
            </select>
          </div>

          <nav className="ms-review-tabs" aria-label="Asset categories">
            {CATEGORY_TABS.map(tab => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`ms-review-tab ${active ? 'active' : ''}`}
                >
                  {tab.label}
                  <span className="ms-review-tab-count">{categoryCounts[tab.id] ?? 0}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="ms-review-body">
          <section className="ms-review-grid-pane" aria-label="Filtered asset catalog">
            {filteredItems.length === 0 ? (
              <div className="ms-review-empty">
                <p>No assets match the current filters.</p>
                <small>Clear the search query or switch category/status filters.</small>
              </div>
            ) : (
              <div className="ms-review-grid">
                {filteredItems.map(item => {
                  const isSelected = selectedAsset?.canonicalKey === item.canonicalKey;
                  return (
                    <button
                      key={item.canonicalKey}
                      type="button"
                      onClick={() => setSelectedKey(item.canonicalKey)}
                      className={`ms-review-card ${isSelected ? 'selected' : ''}`}
                    >
                      <AssetThumbnail asset={item} compact />
                      <div className="ms-review-card-head">
                        <span className="ms-review-card-title" title={item.title}>
                          {item.title}
                        </span>
                        <span className={`ms-review-status ${item.reviewStatus}`}>
                          <span className={`ms-review-dot ${item.reviewStatus}`} />
                          {item.reviewStatus === 'pending' ? 'Pending' : item.reviewStatus === 'rejected' ? 'Rejected' : 'Approved'}
                        </span>
                      </div>
                      <p className="ms-review-card-meta">
                        {item.provenance.licenseSpdxId} · {formatAssetBytes(item.metrics.fileSizeBytes)} · ~
                        {formatAssetBytes(item.metrics.estimatedGpuMemoryBytes)} GPU
                      </p>
                      <p className="ms-review-card-author">
                        {item.provenance.creator}
                        {item.provenance.organization ? ` · ${item.provenance.organization}` : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="ms-review-inspector" aria-label="Asset review inspector">
            {selectedAsset ? (
              <div className="ms-review-inspector-stack">
                <div>
                  <AssetThumbnail asset={selectedAsset} />
                  <div className="ms-review-inspector-head">
                    <div>
                      <h3>{selectedAsset.title}</h3>
                      <p className="ms-review-mono-muted">{selectedAsset.canonicalKey}</p>
                    </div>
                    <span className={`ms-review-status ${selectedAsset.reviewStatus}`}>
                      <span className={`ms-review-dot ${selectedAsset.reviewStatus}`} />
                      {statusLabel(selectedAsset.reviewStatus, selectedAsset.origin)}
                    </span>
                  </div>
                  <p className="ms-review-summary">{selectedAsset.summary}</p>
                </div>

                <div className="ms-review-panel">
                  <div className="ms-review-panel-title">
                    <HardDrive size={12} /> Technical &amp; GPU Memory Budget
                  </div>
                  <dl className="ms-review-kv-grid">
                    <div>
                      <dt>Payload Size</dt>
                      <dd className="ms-review-mono">
                        {formatAssetBytes(selectedAsset.metrics.fileSizeBytes)}
                        {selectedAsset.metrics.fileCount > 0 ? ` (${selectedAsset.metrics.fileCount} files)` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>Est. GPU Memory</dt>
                      <dd className="ms-review-mono">
                        ~{formatAssetBytes(selectedAsset.metrics.estimatedGpuMemoryBytes)}
                      </dd>
                    </div>
                    <div className="span-2">
                      <dt>Texture Dimensions</dt>
                      <dd className="ms-review-mono">{selectedAsset.metrics.textureDimensions}</dd>
                    </div>
                    <div>
                      <dt>Production Runtime</dt>
                      <dd className={selectedAsset.productionEligible ? 'ms-review-ok' : 'ms-review-warn'}>
                        {selectedAsset.productionEligible ? 'Enabled' : 'Blocked (fail-closed)'}
                      </dd>
                    </div>
                    <div>
                      <dt>AI Selection</dt>
                      <dd>{selectedAsset.aiSelectable ? 'Eligible' : 'Gated off'}</dd>
                    </div>
                  </dl>
                </div>

                <div className="ms-review-panel">
                  <div className="ms-review-panel-title">
                    <FileCheck2 size={12} /> Provenance &amp; Licensing
                  </div>
                  <dl className="ms-review-kv-list">
                    <div>
                      <dt>Creator</dt>
                      <dd>{selectedAsset.provenance.creator}</dd>
                    </div>
                    {selectedAsset.provenance.organization && (
                      <div>
                        <dt>Organization</dt>
                        <dd>{selectedAsset.provenance.organization}</dd>
                      </div>
                    )}
                    <div>
                      <dt>License</dt>
                      <dd className="ms-review-mono">
                        {selectedAsset.provenance.licenseSpdxId}
                        {selectedAsset.provenance.attributionRequired ? ' · Attribution Required' : ' · No Attribution Req.'}
                      </dd>
                    </div>
                    {selectedAsset.provenance.sourceRevision && (
                      <div>
                        <dt>Source Revision</dt>
                        <dd className="ms-review-mono" title={selectedAsset.provenance.sourceRevision}>
                          {selectedAsset.provenance.sourceRevision.slice(0, 16)}
                        </dd>
                      </div>
                    )}
                    {selectedAsset.provenance.sha256 && (
                      <div>
                        <dt>SHA-256</dt>
                        <dd className="ms-review-mono" title={selectedAsset.provenance.sha256}>
                          {selectedAsset.provenance.sha256.slice(0, 16)}…
                        </dd>
                      </div>
                    )}
                    {selectedAsset.provenance.retrievedAt && (
                      <div>
                        <dt>Retrieved UTC</dt>
                        <dd className="ms-review-mono">{selectedAsset.provenance.retrievedAt}</dd>
                      </div>
                    )}
                    {selectedAsset.provenance.sourceUrl && (
                      <div>
                        <dt>Upstream</dt>
                        <dd>
                          <a
                            href={selectedAsset.provenance.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ms-review-link"
                          >
                            Source record <ExternalLink size={11} />
                          </a>
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="ms-review-credit-box">
                    <span>Credit / Attribution Line</span>
                    <p>{selectedAsset.provenance.attributionText}</p>
                  </div>
                </div>

                <div className="ms-review-panel local-preview">
                  <div className="ms-review-panel-title warn">
                    <Eye size={12} /> Local Review Preview (Non-Production Only)
                  </div>
                  <p className="ms-review-note">
                    Local review preview uses an isolated non-production session token to visually inspect pending
                    assets. It never modifies manifests, never creates approval records, and is stripped from
                    production builds.
                  </p>
                  {selectedAsset.origin === 'ingested-external' ? (
                    localPreviewAvailable && selectedAsset.reviewStatus === 'pending' ? (
                      <button
                        type="button"
                        onClick={() => handleLocalPreviewAction(selectedAsset)}
                        className="ms-review-preview-btn"
                      >
                        <Eye size={13} /> Inspect in Isolated Local Preview
                      </button>
                    ) : (
                      <p className="ms-review-mono-muted">
                        {localPreviewAvailable
                          ? `Asset status is "${selectedAsset.reviewStatus}"; local review preview applies only to pending external assets.`
                          : 'Local review preview is unconditionally disabled in production builds.'}
                      </p>
                    )
                  ) : (
                    <p className="ms-review-mono-muted">
                      Built-in procedural asset — already available directly in Motion Studio.
                    </p>
                  )}
                </div>

                <div className="ms-review-panel">
                  <div className="ms-review-panel-title">
                    <ShieldAlert size={12} className="ms-review-icon-sky" /> Production Approval Requirements
                  </div>

                  {selectedAsset.validationIssues.length > 0 ? (
                    <ul className="ms-review-error-list">
                      {selectedAsset.validationIssues.map(issue => (
                        <li key={issue}>
                          <AlertTriangle size={12} />
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="ms-review-pass-line">
                      <CheckCircle2 size={12} /> Automated manifest, SHA-256, and SPDX provenance checks pass.
                    </p>
                  )}

                  <div className="ms-review-checklist">
                    {selectedAsset.approvalRequirements.map(req => {
                      const checked = selectedChecked.includes(req);
                      return (
                        <label key={req} className="ms-review-check-item">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={selectedAsset.origin !== 'ingested-external'}
                            onChange={() => toggleRequirement(req)}
                          />
                          <span>{req}</span>
                        </label>
                      );
                    })}
                  </div>

                  {selectedAsset.origin === 'ingested-external' && (
                    <div className="ms-review-proposal-form">
                      <div className="ms-review-decision-row">
                        <button
                          type="button"
                          onClick={() => setProposalDecision('approved')}
                          className={`ms-review-decision-btn approve ${proposalDecision === 'approved' ? 'active' : ''}`}
                        >
                          Propose Approval
                        </button>
                        <button
                          type="button"
                          onClick={() => setProposalDecision('rejected')}
                          className={`ms-review-decision-btn reject ${proposalDecision === 'rejected' ? 'active' : ''}`}
                        >
                          Propose Rejection
                        </button>
                      </div>

                      <input
                        type="text"
                        value={reviewerName}
                        onChange={e => setReviewerName(e.target.value)}
                        placeholder="Human reviewer identity (e.g. Dr. Elena Vance)"
                        aria-label="Human reviewer identity"
                        className="ms-review-input"
                      />
                      <textarea
                        rows={2}
                        value={reviewNote}
                        onChange={e => setReviewNote(e.target.value)}
                        placeholder={
                          proposalDecision === 'approved'
                            ? 'Verification notes (anatomy, GPU budget, visual QA renders, attribution)…'
                            : 'Rejection rationale (required)…'
                        }
                        aria-label="Review verification notes"
                        className="ms-review-input"
                      />

                      {proposalValidation && !proposalValidation.valid && (
                        <ul className="ms-review-blocking-list">
                          {proposalValidation.blockingIssues.map(issue => (
                            <li key={issue}>• {issue}</li>
                          ))}
                        </ul>
                      )}

                      <button
                        type="button"
                        disabled={!proposalValidation?.valid}
                        onClick={handleGenerateReviewPatch}
                        className="ms-review-submit-btn"
                      >
                        <ShieldCheck size={13} /> Export Validated Manifest Review Patch
                      </button>

                      {generatedPatchJson && (
                        <div className="ms-review-patch-box">
                          <div className="ms-review-patch-head">
                            <span>Manifest patch ready for repository commit</span>
                            <div>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(generatedPatchJson, 'patch')}
                                className="ms-review-mini-btn"
                              >
                                {copiedKey === 'patch' ? <Check size={11} /> : <Copy size={11} />}
                                {copiedKey === 'patch' ? 'Copied' : 'Copy'}
                              </button>
                              <button
                                type="button"
                                onClick={handleDownloadPatch}
                                className="ms-review-mini-btn"
                              >
                                <Download size={11} /> JSON
                              </button>
                            </div>
                          </div>
                          <pre className="ms-review-patch-pre">{generatedPatchJson}</pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="ms-review-panel">
                  <div className="ms-review-panel-title">Review History ({mergedHistory.length})</div>
                  <ol className="ms-review-history-list">
                    {mergedHistory.map(entry => (
                      <li key={entry.id}>
                        <div className="ms-review-history-top">
                          <strong>{entry.reviewer}</strong>
                          <span>{entry.timestamp.replace('T', ' ').slice(0, 19)}Z</span>
                        </div>
                        <p className="ms-review-history-scope">
                          {entry.decision} · {entry.scope}
                        </p>
                        <p className="ms-review-history-note">{entry.note}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  );
}
