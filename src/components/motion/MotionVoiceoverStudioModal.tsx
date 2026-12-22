import { AlertCircle, CheckCircle2, Loader2, Mic, Music, Trash2, Volume2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { MotionScoreMood, MotionVoiceoverVoice } from '../../lib/motion/motionAiTypes';
import type { MotionProject } from '../../lib/motion/motionTypes';
import { requestMotionProjectVoiceover } from '../../services/motionAiService';
import type { FirebaseSession } from '../../services/firebaseRest';

interface MotionVoiceoverStudioModalProps {
  open: boolean;
  onClose: () => void;
  project: MotionProject;
  session: FirebaseSession | null;
  onRequireSignIn: (reason: string) => void;
  onApplyProject: (next: MotionProject) => void;
}

const VOICE_OPTIONS: Array<{ id: MotionVoiceoverVoice; label: string; note: string }> = [
  { id: 'Charon', label: 'Charon', note: 'Calm editorial documentary narrator' },
  { id: 'Kore', label: 'Kore', note: 'Poised keynote presenter' },
  { id: 'Zephyr', label: 'Zephyr', note: 'Warm conversational explainer' },
  { id: 'Fenrir', label: 'Fenrir', note: 'Grounded investigative voice' },
  { id: 'Puck', label: 'Puck', note: 'Bright modern pace' },
];

const SCORE_OPTIONS: Array<{ id: MotionScoreMood; label: string; note: string }> = [
  { id: 'editorial-pulse', label: 'Editorial Pulse', note: 'Warm keynote & Vox pad (auto-ducked)' },
  { id: 'scientific-ambient', label: 'Scientific Ambient', note: 'Clean crystalline atmosphere (auto-ducked)' },
  { id: 'noir-tension', label: 'Noir Investigation', note: 'Deep atmospheric documentary bed' },
  { id: 'none', label: 'Voiceover Only', note: 'No background music track' },
];

export default function MotionVoiceoverStudioModal({
  open,
  onClose,
  project,
  session,
  onRequireSignIn,
  onApplyProject,
}: MotionVoiceoverStudioModalProps) {
  const [voice, setVoice] = useState<MotionVoiceoverVoice>(
    (project.ttsConfig?.voiceId as MotionVoiceoverVoice) || 'Charon',
  );
  const [scoreMood, setScoreMood] = useState<MotionScoreMood>('editorial-pulse');
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
  const [autoFitTiming, setAutoFitTiming] = useState(false);
  const [narrationTone, setNarrationTone] = useState('documentary');
  const [language, setLanguage] = useState(project.aiMeta?.language || 'English');
  const [sceneScripts, setSceneScripts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuccessNote(null);
    setWarnings([]);
    setLanguage(project.aiMeta?.language || 'English');
    const initial: Record<string, string> = {};
    for (const scene of project.scenes) {
      const seg = project.aiMeta?.narrationSegments?.find(s => s.sceneId === scene.id);
      initial[scene.id] = (scene.notes || seg?.text || scene.name || '').trim();
    }
    setSceneScripts(initial);
  }, [open, project.id, project.scenes, project.aiMeta?.language, project.aiMeta?.narrationSegments]);

  const existingAiAudioCount = useMemo(
    () => project.audioTracks.filter(t => t.id.startsWith('ai-vo-') || t.id === 'ai-score-bed').length,
    [project.audioTracks],
  );

  if (!open) return null;

  const handleGenerate = async () => {
    if (!includeVoiceover && scoreMood === 'none') {
      setError('Enable spoken voiceover or choose a background score mood to generate audio.');
      return;
    }
    if (!session?.idToken) {
      onRequireSignIn('Sign in to synthesize Gemini voiceover narration and documentary score.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccessNote(null);
    setWarnings([]);

    try {
      const projectWithScripts: MotionProject = {
        ...project,
        scenes: project.scenes.map(scene => ({
          ...scene,
          notes: sceneScripts[scene.id]?.trim() || scene.notes || scene.name,
        })),
      };

      const result = await requestMotionProjectVoiceover(
        {
          project: projectWithScripts,
          voice,
          scoreMood,
          includeVoiceover,
          includeScore: scoreMood !== 'none',
          narrationTone,
          language: language.trim() || 'English',
          autoFitSceneTiming: autoFitTiming,
        },
        session.idToken,
      );

      onApplyProject(result.project);
      setWarnings(result.warnings);
      const parts: string[] = [];
      if (result.generatedVoiceoverTracks > 0) {
        parts.push(`${result.generatedVoiceoverTracks} synced voiceover track${result.generatedVoiceoverTracks === 1 ? '' : 's'}`);
      }
      if (result.scoreAttached) {
        parts.push('auto-ducked documentary score');
      }
      setSuccessNote(
        parts.length > 0
          ? `Attached ${parts.join(' + ')}. Press Play in Motion Studio to preview the full mix.`
          : 'Audio update applied.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate voiceover audio.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAiAudio = () => {
    const cleaned: MotionProject = {
      ...project,
      updatedAt: new Date().toISOString(),
      revision: (project.revision ?? 1) + 1,
      assets: project.assets.filter(a => !a.id.startsWith('ai-vo-asset-') && a.id !== 'ai-score-asset'),
      audioTracks: project.audioTracks.filter(t => !t.id.startsWith('ai-vo-') && t.id !== 'ai-score-bed'),
    };
    onApplyProject(cleaned);
    setSuccessNote('Removed generated voiceover and score tracks from this project.');
  };

  return (
    <div className="ms-modal-backdrop" role="dialog" aria-modal="true" aria-label="Voiceover and Documentary Score Studio">
      <div className="ms-modal-shell ms-modal-shell--wide" style={{ maxWidth: 920 }}>
        <div className="ms-modal-header">
          <div className="ms-modal-title-group">
            <Mic size={16} className="ms-accent-icon" />
            <div>
              <h3>Voiceover &amp; Documentary Score</h3>
              <p>
                Synthesize synced Gemini narration per act and an auto-ducked background bed for “{project.title}”
              </p>
            </div>
          </div>
          <button type="button" className="ms-icon-btn" onClick={onClose} aria-label="Close voiceover studio">
            <X size={16} />
          </button>
        </div>

        <div className="ms-modal-body">
          {error && (
            <div className="ms-ai-banner ms-ai-banner--error">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}
          {successNote && (
            <div className="ms-ai-banner" style={{ borderColor: 'rgba(16, 185, 129, 0.4)', background: 'rgba(16, 185, 129, 0.1)', color: '#a7f3d0' }}>
              <CheckCircle2 size={15} />
              <span>{successNote}</span>
            </div>
          )}
          {warnings.length > 0 && (
            <div className="ms-producing-warnings" style={{ marginBottom: 12 }}>
              {warnings.map((w, idx) => (
                <div key={idx}>• {w}</div>
              ))}
            </div>
          )}

          <div className="ms-ai-grid" style={{ gridTemplateColumns: '1fr 1.15fr' }}>
            <div className="ms-ai-col">
              <div className="ms-ai-card">
                <div className="ms-ai-card-title">
                  <Volume2 size={14} /> Narrator &amp; Delivery
                </div>
                <label className="ms-ai-toggle">
                  <input
                    type="checkbox"
                    checked={includeVoiceover}
                    onChange={e => setIncludeVoiceover(e.target.checked)}
                  />
                  <span>Synthesize spoken narration for every scene (Gemini TTS)</span>
                </label>

                {includeVoiceover && (
                  <>
                    <div className="ms-ai-form-grid" style={{ marginTop: 10 }}>
                      <div>
                        <label className="ms-ai-sublabel">Narrator Voice</label>
                        <select
                          className="ms-input"
                          value={voice}
                          onChange={e => setVoice(e.target.value as MotionVoiceoverVoice)}
                        >
                          {VOICE_OPTIONS.map(v => (
                            <option key={v.id} value={v.id}>
                              {v.label} — {v.note}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="ms-ai-sublabel">Delivery Tone</label>
                        <select
                          className="ms-input"
                          value={narrationTone}
                          onChange={e => setNarrationTone(e.target.value)}
                        >
                          <option value="documentary">Documentary</option>
                          <option value="editorial">Editorial Keynote</option>
                          <option value="technical">Technical / Science</option>
                          <option value="friendly">Friendly Explainer</option>
                          <option value="dramatic">Investigative Noir</option>
                        </select>
                      </div>
                    </div>

                    <div className="ms-ai-form-grid" style={{ marginTop: 8 }}>
                      <div>
                        <label className="ms-ai-sublabel">Language</label>
                        <input
                          className="ms-input"
                          value={language}
                          onChange={e => setLanguage(e.target.value)}
                          placeholder="English"
                        />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                        <label className="ms-ai-toggle" style={{ marginBottom: 4 }}>
                          <input
                            type="checkbox"
                            checked={autoFitTiming}
                            onChange={e => setAutoFitTiming(e.target.checked)}
                          />
                          <span>Auto-extend scenes if narration runs long</span>
                        </label>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="ms-ai-card" style={{ marginTop: 12 }}>
                <div className="ms-ai-card-title">
                  <Music size={14} /> Documentary Score Bed
                </div>
                <label className="ms-ai-sublabel">Background Music Mood</label>
                <select
                  className="ms-input"
                  value={scoreMood}
                  onChange={e => setScoreMood(e.target.value as MotionScoreMood)}
                >
                  {SCORE_OPTIONS.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.label} — {m.note}
                    </option>
                  ))}
                </select>
                <p className="ms-ai-help" style={{ marginTop: 8 }}>
                  Background score automatically ducks to 24% volume whenever narration is speaking, in both browser playback and exported MP4s.
                </p>
              </div>
            </div>

            <div className="ms-ai-col">
              <div className="ms-ai-card" style={{ height: '100%' }}>
                <div className="ms-ai-card-title" style={{ justifyContent: 'space-between' }}>
                  <span>Scene Narration Script ({project.scenes.length} acts)</span>
                  <span className="ms-ai-muted" style={{ fontWeight: 400 }}>
                    {existingAiAudioCount > 0 ? `${existingAiAudioCount} AI audio tracks attached` : 'No AI audio yet'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 360, overflowY: 'auto', paddingRight: 4 }}>
                  {project.scenes.map((scene, idx) => (
                    <div key={scene.id}>
                      <label className="ms-ai-sublabel" style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{scene.name || `Act ${idx + 1}`}</span>
                        <span>{(scene.durationMs / 1000).toFixed(1)}s</span>
                      </label>
                      <textarea
                        className="ms-ai-textarea ms-ai-textarea--sm"
                        rows={2}
                        value={sceneScripts[scene.id] ?? ''}
                        onChange={e =>
                          setSceneScripts(prev => ({
                            ...prev,
                            [scene.id]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="ms-modal-footer">
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ms-btn ms-btn-ghost" onClick={onClose} disabled={busy}>
              Close
            </button>
            {existingAiAudioCount > 0 && (
              <button
                type="button"
                className="ms-btn ms-btn-ghost"
                onClick={handleRemoveAiAudio}
                disabled={busy}
                title="Remove generated voiceover and score tracks"
              >
                <Trash2 size={13} />
                <span>Clear AI Audio</span>
              </button>
            )}
          </div>
          <button
            type="button"
            className="ms-btn ms-btn-primary"
            onClick={handleGenerate}
            disabled={busy}
            data-testid="motion-generate-voiceover-submit"
          >
            {busy ? <Loader2 size={14} className="ms-spin" /> : <Mic size={14} />}
            <span>
              {busy
                ? 'Synthesizing voiceover & score…'
                : includeVoiceover && scoreMood !== 'none'
                  ? 'Generate Voiceover & Score'
                  : includeVoiceover
                    ? 'Generate Voiceover Narration'
                    : 'Generate Documentary Score'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
