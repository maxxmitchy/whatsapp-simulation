import { AlertCircle, CheckCircle2, Loader2, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MotionLayer, MotionProject, MotionScene } from '../../lib/motion/motionTypes';
import { requestMotionAiRevision } from '../../services/motionAiService';
import type { FirebaseSession } from '../../services/firebaseRest';

interface MotionAiReviseDrawerProps {
  open: boolean;
  onClose: () => void;
  project: MotionProject;
  activeScene: MotionScene | null;
  selectedLayer: MotionLayer | null;
  session: FirebaseSession | null;
  onRequireSignIn: (reason: string) => void;
  onCommitRevision: (nextProject: MotionProject) => void;
}

const QUICK_REVISIONS = [
  'Make the pacing tighter and punchier with crisper transitions',
  'Restyle the color palette and mood to Paper-Cutout Documentary',
  'Rewrite the captions so every headline is punchier and easier to read on mobile',
  'Shift to a Dark Noir / Suspense visual mood with stronger contrast',
  'Add clearer educational callouts and smooth breathing secondary motion',
];

export default function MotionAiReviseDrawer({
  open,
  onClose,
  project,
  activeScene,
  selectedLayer,
  session,
  onRequireSignIn,
  onCommitRevision,
}: MotionAiReviseDrawerProps) {
  const [scope, setScope] = useState<'project' | 'scene' | 'layers'>('scene');
  const [instruction, setInstruction] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!open) {
      requestSeqRef.current += 1;
      setBusy(false);
    }
  }, [open]);

  if (!open) return null;

  const effectiveScope =
    scope === 'layers' && !selectedLayer
      ? 'scene'
      : scope === 'scene' && !activeScene
        ? 'project'
        : scope;

  const handleApply = async () => {
    const trimmed = instruction.trim();
    if (trimmed.length < 4) {
      setError('Describe what you would like Gemini to revise.');
      return;
    }
    if (!session?.idToken) {
      onRequireSignIn('Sign in to revise Motion Studio scenes with Gemini AI.');
      return;
    }

    const seq = ++requestSeqRef.current;
    setBusy(true);
    setError(null);
    setSummary(null);
    try {
      const response = await requestMotionAiRevision(
        {
          project,
          scope: effectiveScope,
          activeSceneId: activeScene?.id,
          selectedLayerIds: selectedLayer ? [selectedLayer.id] : undefined,
          instruction: trimmed,
        },
        session.idToken,
      );
      if (!mountedRef.current || requestSeqRef.current !== seq) return;
      if (response.changedScenes > 0) {
        onCommitRevision(response.project);
      }
      setSummary(response.summary || 'Revision applied to your timeline (undoable with Ctrl/Cmd+Z).');
      setInstruction('');
    } catch (err) {
      if (!mountedRef.current || requestSeqRef.current !== seq) return;
      setError(err instanceof Error ? err.message : 'Unable to apply AI revision.');
    } finally {
      if (mountedRef.current && requestSeqRef.current === seq) {
        setBusy(false);
      }
    }
  };

  return (
    <aside className="ms-revise-drawer" aria-label="AI Revise Panel">
      <div className="ms-revise-head">
        <div className="ms-revise-title">
          <Sparkles size={14} className="ms-accent-icon" />
          <span>AI Revise</span>
        </div>
        <button type="button" className="ms-icon-btn" onClick={onClose} aria-label="Close AI Revise">
          <X size={14} />
        </button>
      </div>

      <div className="ms-revise-body">
        <div className="ms-ai-sublabel">Revision Scope</div>
        <div className="ms-revise-scopes">
          <button
            type="button"
            className={`ms-tab-pill ${effectiveScope === 'project' ? 'active' : ''}`}
            onClick={() => setScope('project')}
          >
            Entire Project
          </button>
          <button
            type="button"
            className={`ms-tab-pill ${effectiveScope === 'scene' ? 'active' : ''}`}
            disabled={!activeScene}
            onClick={() => setScope('scene')}
          >
            Active Scene
          </button>
          <button
            type="button"
            className={`ms-tab-pill ${effectiveScope === 'layers' ? 'active' : ''}`}
            disabled={!selectedLayer}
            onClick={() => setScope('layers')}
          >
            Selected Layer
          </button>
        </div>

        <div className="ms-revise-target">
          {effectiveScope === 'project' && `Targeting all ${project.scenes.length} scenes`}
          {effectiveScope === 'scene' && activeScene && `Targeting scene: ${activeScene.name}`}
          {effectiveScope === 'layers' && selectedLayer && `Targeting layer: ${selectedLayer.name}`}
        </div>

        <label className="ms-ai-sublabel" htmlFor="ms-revise-input">
          Describe your change
        </label>
        <textarea
          id="ms-revise-input"
          className="ms-ai-textarea ms-ai-textarea--sm"
          rows={4}
          value={instruction}
          onChange={e => setInstruction(e.target.value)}
          placeholder="e.g. Slow down the camera push-in, switch palette to warm paper-cutout, or make the caption sharper…"
        />

        <div className="ms-ai-chip-row">
          {QUICK_REVISIONS.map(chip => (
            <button
              key={chip}
              type="button"
              className="ms-ai-chip"
              onClick={() => setInstruction(chip)}
            >
              {chip}
            </button>
          ))}
        </div>

        {error && (
          <div className="ms-ai-banner ms-ai-banner--error">
            <AlertCircle size={14} />
            <span>{error}</span>
          </div>
        )}

        {summary && (
          <div className="ms-ai-banner ms-ai-banner--success">
            <CheckCircle2 size={14} />
            <span>{summary}</span>
          </div>
        )}
      </div>

      <div className="ms-revise-foot">
        <button
          type="button"
          className="ms-btn ms-btn-primary ms-btn-full"
          disabled={busy || instruction.trim().length < 4}
          onClick={handleApply}
        >
          {busy ? <Loader2 size={14} className="ms-spin" /> : <Sparkles size={14} />}
          <span>{busy ? 'Applying revision…' : 'Apply AI Revision (Undoable)'}</span>
        </button>
      </div>
    </aside>
  );
}
