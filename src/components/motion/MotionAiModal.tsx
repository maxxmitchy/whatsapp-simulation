import {
  AlertCircle,
  CheckCircle2,
  Film,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import type { MotionAspectRatio, MotionFps, MotionProject, MotionTransitionType } from '../../lib/motion/motionTypes';
import {
  computeSafeExportDimensionsClient,
  type MotionAiBrief,
  type MotionAiCapabilities,
  type MotionAiJobSnapshot,
  type MotionAiScenePlan,
  type MotionAiStoryboard,
  type MotionPacingProfile,
  type MotionSceneArchetype,
  type MotionScoreMood,
  type MotionVoiceoverVoice,
} from '../../lib/motion/motionAiTypes';
import { MOTION_STYLE_LIBRARY, resolveMotionStyleSpec } from '../../lib/motion/motionStyles';
import { compileStoryboardToMotionProject, ensureSceneBeats } from '../../lib/motion/motionProductionCompiler';
import { analyzeMotionProjectVisualQa } from '../../lib/motion/motionVisualQa';
import {
  cancelMotionAiJob,
  fetchMotionAiCapabilities,
  pollMotionAiJob,
  requestMotionAiStoryboard,
  retryMotionAiJobScene,
  startMotionAiJob,
} from '../../services/motionAiService';
import type { FirebaseSession } from '../../services/firebaseRest';

interface MotionAiModalProps {
  open: boolean;
  onClose: () => void;
  session: FirebaseSession | null;
  onRequireSignIn: (reason: string) => void;
  onApplyProject: (project: MotionProject) => void;
  initialBrief?: Partial<MotionAiBrief> | null;
}

const GENERAL_PROMPT_IDEAS: Array<{ label: string; prompt: string; styleId: string }> = [
  {
    label: 'Aircraft Black Box',
    prompt:
      'Explain how an aircraft flight data recorder ("black box") survives extreme crashes, why it is painted bright orange, how its underwater locator beacon pings for 30 days, and how investigators reconstruct the final minutes of a flight.',
    styleId: 'technical-3d-cutaway',
  },
  {
    label: 'Noise-Cancelling Headphones',
    prompt:
      'Explain how active noise-cancelling headphones silence airplane cabin roar using external microphones, real-time phase-inverted sound waves, destructive interference, and passive earcup seals.',
    styleId: 'minimal-object-studio',
  },
  {
    label: 'Abandoned Alpine Railway',
    prompt:
      'Tell the atmospheric story of a forgotten high-altitude mountain railway built in 1912—how granite tunnels were blasted, why winter storms finally closed the line, and what explorers find along the rusted tracks today.',
    styleId: 'paper-cutout-documentary',
  },
  {
    label: 'Deep-Sea Hydrothermal Vents',
    prompt:
      'Journey 3,000 meters down into total ocean darkness to discover hydrothermal vents—where superheated mineral chimneys power entire ecosystems through chemosynthesis instead of sunlight.',
    styleId: 'atmospheric-documentary',
  },
];

const ARCHETYPE_LABELS: Array<{ value: MotionSceneArchetype; label: string }> = [
  { value: 'hero-hook', label: 'Hero Hook' },
  { value: 'character-explainer', label: 'Character Explainer' },
  { value: 'cutaway-cross-section', label: 'Cutaway / Cross-Section' },
  { value: 'comparison-split', label: 'Comparison Split' },
  { value: 'process-flow', label: 'Process / Checklist' },
  { value: 'data-telemetry', label: 'Data / Telemetry' },
  { value: 'map-corridor', label: 'Map / Corridor' },
  { value: 'cinematic-finale', label: 'Cinematic Finale' },
];

const TRANSITION_OPTIONS: MotionTransitionType[] = [
  'fade', 'wipe-left', 'slide-up', 'zoom-cut', 'page-turn',
  'flash-flare', 'iris-wipe', 'whip-pan', 'grid-zoom', 'match-dissolve', 'crossfade',
];

async function downscaleReferenceImage(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode reference image.'));
      el.src = objectUrl;
    });
    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function MotionAiModal({
  open,
  onClose,
  session,
  onRequireSignIn,
  onApplyProject,
  initialBrief,
}: MotionAiModalProps) {
  const [phase, setPhase] = useState<'brief' | 'storyboard' | 'producing'>('brief');
  const [capabilities, setCapabilities] = useState<MotionAiCapabilities | null>(null);
  const [prompt, setPrompt] = useState('');
  const [primaryStyleId, setPrimaryStyleId] = useState('technical-3d-cutaway');
  const [enableBlend, setEnableBlend] = useState(false);
  const [secondaryStyleId, setSecondaryStyleId] = useState('paper-cutout-documentary');
  const [blendWeight, setBlendWeight] = useState(0.3);
  const [customStylePrompt, setCustomStylePrompt] = useState('');
  const [styleIntensity, setStyleIntensity] = useState(1);
  const [durationSec, setDurationSec] = useState(60);
  const [aspectRatio, setAspectRatio] = useState<MotionAspectRatio>('9:16');
  const [fps, setFps] = useState<MotionFps>(30);
  const [language, setLanguage] = useState('English');
  const [narrationTone, setNarrationTone] = useState<MotionAiBrief['narrationTone']>('documentary');
  const [pacingProfile, setPacingProfile] = useState<MotionPacingProfile>('auto');
  const [skipStoryboardReview, setSkipStoryboardReview] = useState(false);
  const [enrichSvgWithGemini, setEnrichSvgWithGemini] = useState(true);
  const [flagshipEditorialMode, setFlagshipEditorialMode] = useState(true);
  const [generateVoiceover, setGenerateVoiceover] = useState(true);
  const [voiceoverVoice, setVoiceoverVoice] = useState<MotionVoiceoverVoice>('Charon');
  const [scoreMood, setScoreMood] = useState<MotionScoreMood>('editorial-pulse');
  const [referenceNotes, setReferenceNotes] = useState('');
  const [referenceImageDataUrl, setReferenceImageDataUrl] = useState<string | undefined>(undefined);
  const [referenceImageName, setReferenceImageName] = useState<string | null>(null);
  const [sourceStoryId, setSourceStoryId] = useState<string | undefined>(undefined);
  const [sourceAccuracyNote, setSourceAccuracyNote] = useState<string | undefined>(undefined);

  const [storyboard, setStoryboard] = useState<MotionAiStoryboard | null>(null);
  const [storyboardCached, setStoryboardCached] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<MotionAiJobSnapshot | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    let cancelled = false;
    fetchMotionAiCapabilities()
      .then(caps => {
        if (!cancelled) setCapabilities(caps);
      })
      .catch(() => {
        if (!cancelled) setCapabilities(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !initialBrief) return;
    setPhase('brief');
    setStoryboard(null);
    setActiveJob(null);
    setError(null);
    if (initialBrief.prompt !== undefined) setPrompt(initialBrief.prompt);
    if (initialBrief.primaryStyleId) setPrimaryStyleId(initialBrief.primaryStyleId);
    if (initialBrief.durationSec) setDurationSec(initialBrief.durationSec);
    if (initialBrief.aspectRatio) setAspectRatio(initialBrief.aspectRatio);
    if (initialBrief.fps) setFps(initialBrief.fps);
    if (initialBrief.language) setLanguage(initialBrief.language);
    if (initialBrief.narrationTone) setNarrationTone(initialBrief.narrationTone);
    if (initialBrief.pacingProfile) setPacingProfile(initialBrief.pacingProfile);
    setSourceStoryId(initialBrief.sourceStoryId);
    setSourceAccuracyNote(initialBrief.sourceAccuracyNote);
  }, [open, initialBrief]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);

  const resolvedStyle = useMemo(
    () =>
      resolveMotionStyleSpec({
        primaryStyleId,
        secondaryStyleId: enableBlend ? secondaryStyleId : undefined,
        blendWeight: enableBlend ? blendWeight : 0,
        customStylePrompt: customStylePrompt.trim() || undefined,
      }),
    [primaryStyleId, enableBlend, secondaryStyleId, blendWeight, customStylePrompt],
  );

  const exportEstimate = useMemo(
    () =>
      computeSafeExportDimensionsClient({
        aspectRatio: aspectRatio === 'custom' ? '9:16' : aspectRatio,
        durationSec,
        fps,
      }),
    [aspectRatio, durationSec, fps],
  );

  const storyboardQaPreview = useMemo(() => {
    if (!storyboard) return null;
    try {
      const compiled = compileStoryboardToMotionProject(storyboard, { styleIntensity, flagshipEditorialMode });
      return analyzeMotionProjectVisualQa(compiled.project);
    } catch {
      return null;
    }
  }, [storyboard, styleIntensity, flagshipEditorialMode]);

  if (!open) return null;

  const buildBrief = (): MotionAiBrief => ({
    prompt: prompt.trim(),
    primaryStyleId,
    ...(enableBlend && secondaryStyleId !== primaryStyleId ? { secondaryStyleId, blendWeight } : {}),
    ...(customStylePrompt.trim() ? { customStylePrompt: customStylePrompt.trim() } : {}),
    styleIntensity,
    pacingProfile,
    durationSec,
    aspectRatio: aspectRatio === 'custom' ? '9:16' : aspectRatio,
    fps,
    language: language.trim() || 'English',
    narrationTone,
    skipStoryboardReview,
    flagshipEditorialMode,
    generateVoiceover,
    voiceoverVoice,
    scoreMood,
    ...(sourceStoryId ? { sourceStoryId } : {}),
    ...(sourceAccuracyNote ? { sourceAccuracyNote } : {}),
    ...(referenceNotes.trim() ? { referenceNotes: referenceNotes.trim() } : {}),
    ...(referenceImageDataUrl ? { referenceImageDataUrl } : {}),
  });

  const handleReferenceUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a PNG, JPG, or WebP reference image.');
      return;
    }
    try {
      setError(null);
      const dataUrl = await downscaleReferenceImage(file);
      setReferenceImageDataUrl(dataUrl);
      setReferenceImageName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process reference image.');
    }
  };

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const startAsyncProduction = async (brief: MotionAiBrief, approvedStoryboard?: MotionAiStoryboard) => {
    if (!session?.idToken) {
      onRequireSignIn('Sign in to direct and generate a Motion Studio project with Gemini.');
      return;
    }
    setError(null);
    setBusy(true);
    setPhase('producing');
    stopPolling();

    try {
      const createdJob = await startMotionAiJob(
        {
          brief,
          storyboard: approvedStoryboard,
          enrichSvgWithGemini,
        },
        session.idToken,
      );
      setActiveJob(createdJob);
      setBusy(false);

      pollTimerRef.current = window.setInterval(async () => {
        try {
          const latest = await pollMotionAiJob(createdJob.id, session.idToken);
          setActiveJob(latest);
          if (latest.status === 'completed' || latest.status === 'failed' || latest.status === 'cancelled') {
            stopPolling();
          }
        } catch (pollErr) {
          stopPolling();
          setError(pollErr instanceof Error ? pollErr.message : 'Lost connection while tracking AI job.');
        }
      }, 1100);
    } catch (err) {
      setBusy(false);
      setPhase(approvedStoryboard ? 'storyboard' : 'brief');
      setError(err instanceof Error ? err.message : 'Could not start AI production job.');
    }
  };

  const handlePlanOrGenerate = async () => {
    const trimmed = prompt.trim();
    if (trimmed.length < 10) {
      setError('Describe your video idea in at least a sentence (10+ characters).');
      return;
    }
    if (!session?.idToken) {
      onRequireSignIn('Sign in to generate a Motion Studio storyboard and project with Gemini.');
      return;
    }

    const brief = buildBrief();
    if (skipStoryboardReview) {
      await startAsyncProduction(brief);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const result = await requestMotionAiStoryboard(brief, session.idToken);
      setStoryboard(result.storyboard);
      setStoryboardCached(result.cached);
      setPhase('storyboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gemini could not draft the storyboard.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob || !session?.idToken) return;
    stopPolling();
    try {
      const updated = await cancelMotionAiJob(activeJob.id, session.idToken);
      setActiveJob(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel job.');
    }
  };

  const handleRetryScene = async (sceneIndex: number) => {
    if (!activeJob || !session?.idToken) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await retryMotionAiJobScene(activeJob.id, sceneIndex, session.idToken);
      setActiveJob(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not retry scene.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickLocalCompile = () => {
    if (!storyboard) return;
    const compiled = compileStoryboardToMotionProject(storyboard, {
      prompt: prompt.trim(),
      modelUsed: storyboard.usageEstimate.model,
      styleIntensity,
      flagshipEditorialMode,
    });
    onApplyProject(compiled.project);
    onClose();
  };

  const updateStoryboardScene = (index: number, patch: Partial<MotionAiScenePlan>) => {
    setStoryboard(prev => {
      if (!prev) return prev;
      const nextScenes = prev.scenes.map((scene, idx) => (idx === index ? { ...scene, ...patch } : scene));
      return { ...prev, scenes: nextScenes };
    });
  };

  const totalStoryboardSec = storyboard
    ? Math.round(storyboard.scenes.reduce((sum, s) => sum + s.durationMs, 0) / 1000)
    : durationSec;

  return (
    <div className="ms-modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Motion Studio Project with AI">
      <div className="ms-modal-shell ms-modal-shell--wide">
        <div className="ms-modal-header">
          <div className="ms-modal-title-group">
            <Sparkles size={16} className="ms-accent-icon" />
            <div>
              <h3>Create with Gemini AI</h3>
              <p>
                Native Motion Studio production · Editable scenes, diagrams, characters, camera & keyframes
              </p>
            </div>
          </div>
          <div className="ms-modal-steps">
            <span className={phase === 'brief' ? 'active' : 'done'}>1. Brief & Style</span>
            <span className={phase === 'storyboard' ? 'active' : phase === 'producing' ? 'done' : ''}>
              2. Storyboard
            </span>
            <span className={phase === 'producing' ? 'active' : ''}>3. Produce</span>
          </div>
          <button type="button" className="ms-icon-btn" onClick={onClose} aria-label="Close AI modal">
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

          {capabilities && !capabilities.available && (
            <div className="ms-ai-banner ms-ai-banner--warn">
              <AlertCircle size={15} />
              <span>
                Server <code>GEMINI_API_KEY</code> is not configured yet. Add it in Settings &gt; Secrets to enable live Gemini storyboarding, or browse the 24 built-in $0 templates.
              </span>
            </div>
          )}

          {phase === 'brief' && (
            <div className="ms-ai-grid">
              <div className="ms-ai-col">
                <label className="ms-ai-label" htmlFor="ms-ai-prompt">
                  What video do you want to produce?
                </label>
                <textarea
                  id="ms-ai-prompt"
                  className="ms-ai-textarea"
                  rows={5}
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  placeholder="Describe any topic, story, process, or narrative—for example: how an airplane black box survives a crash, how kidneys filter blood, or a documentary about an abandoned mountain railway..."
                />
                <div className="ms-ai-chip-row">
                  <span className="ms-ai-muted">Try a fresh idea:</span>
                  {GENERAL_PROMPT_IDEAS.map(idea => (
                    <button
                      key={idea.label}
                      type="button"
                      className="ms-ai-chip"
                      onClick={() => {
                        setPrompt(idea.prompt);
                        setPrimaryStyleId(idea.styleId);
                        setSourceStoryId(undefined);
                        setSourceAccuracyNote(undefined);
                      }}
                    >
                      {idea.label}
                    </button>
                  ))}
                </div>

                <div className="ms-ai-section-head">
                  <span>Visual Style Library (11 Reference-Derived Families)</span>
                  <span className="ms-ai-muted">Active: {resolvedStyle.name}</span>
                </div>
                <div className="ms-style-grid">
                  {MOTION_STYLE_LIBRARY.map(style => {
                    const selected = style.id === primaryStyleId;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        className={`ms-style-card ${selected ? 'selected' : ''}`}
                        onClick={() => setPrimaryStyleId(style.id)}
                      >
                        <div className="ms-style-swatches">
                          {[style.palette.bgPrimary, style.palette.accent, style.palette.accentSecondary, style.palette.textPrimary].map((hex, i) => (
                            <span key={`${hex}-${i}`} style={{ backgroundColor: hex }} />
                          ))}
                        </div>
                        <div className="ms-style-name">{style.name}</div>
                        <div className="ms-style-tag">{style.summary}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ms-ai-col ms-ai-col--side">
                <div className="ms-ai-card">
                  <div className="ms-ai-card-title">
                    <Sliders size={14} /> Style Blending & Custom Direction
                  </div>
                  <label className="ms-ai-toggle">
                    <input
                      type="checkbox"
                      checked={enableBlend}
                      onChange={e => setEnableBlend(e.target.checked)}
                    />
                    <span>Blend a secondary style</span>
                  </label>
                  {enableBlend && (
                    <div className="ms-ai-blend-box">
                      <select
                        className="ms-input"
                        value={secondaryStyleId}
                        onChange={e => setSecondaryStyleId(e.target.value)}
                      >
                        {MOTION_STYLE_LIBRARY.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <div className="ms-ai-range-row">
                        <span>Secondary weight: {Math.round(blendWeight * 100)}%</span>
                        <input
                          type="range"
                          min={0.1}
                          max={0.5}
                          step={0.05}
                          value={blendWeight}
                          onChange={e => setBlendWeight(Number(e.target.value))}
                        />
                      </div>
                    </div>
                  )}

                  <label className="ms-ai-sublabel">Custom free-text visual style (optional)</label>
                  <input
                    className="ms-input"
                    value={customStylePrompt}
                    onChange={e => setCustomStylePrompt(e.target.value)}
                    placeholder="e.g. Warm 1970s architectural blueprint with terracotta accents"
                  />

                  <div className="ms-ai-range-row" style={{ marginTop: 8 }}>
                    <span>Motion & style intensity: {Math.round(styleIntensity * 100)}%</span>
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.1}
                      value={styleIntensity}
                      onChange={e => setStyleIntensity(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="ms-ai-card">
                  <div className="ms-ai-card-title">
                    <ImagePlus size={14} /> Reference Visual (Optional)
                  </div>
                  <p className="ms-ai-help">
                    Attach a still frame or moodboard image. Gemini extracts palette, lighting, and visual grammar without copying it shot-for-shot.
                  </p>
                  <div className="ms-ai-ref-row">
                    <label className="ms-btn ms-btn-ghost">
                      <ImagePlus size={13} />
                      <span>{referenceImageName ? 'Replace image' : 'Attach image'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        hidden
                        onChange={handleReferenceUpload}
                      />
                    </label>
                    {referenceImageDataUrl && (
                      <button
                        type="button"
                        className="ms-btn ms-btn-ghost"
                        onClick={() => {
                          setReferenceImageDataUrl(undefined);
                          setReferenceImageName(null);
                        }}
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    )}
                  </div>
                  {referenceImageDataUrl && (
                    <div className="ms-ai-ref-preview">
                      <img src={referenceImageDataUrl} alt="Visual style reference" />
                      <span>{referenceImageName}</span>
                    </div>
                  )}
                  <input
                    className="ms-input"
                    style={{ marginTop: 8 }}
                    value={referenceNotes}
                    onChange={e => setReferenceNotes(e.target.value)}
                    placeholder="Optional pacing or reference notes..."
                  />
                </div>

                <div className="ms-ai-card">
                  <div className="ms-ai-card-title">
                    <Film size={14} /> Format & Export Safety
                  </div>
                  <div className="ms-ai-form-grid">
                    <div>
                      <label className="ms-ai-sublabel">Duration</label>
                      <select
                        className="ms-input"
                        value={durationSec}
                        onChange={e => setDurationSec(Number(e.target.value))}
                      >
                        <option value={30}>30s (Quick)</option>
                        <option value={60}>60s (Standard)</option>
                        <option value={90}>90s (Deep Dive)</option>
                        <option value={120}>120s (2-Min Story)</option>
                      </select>
                    </div>
                    <div>
                      <label className="ms-ai-sublabel">Aspect</label>
                      <select
                        className="ms-input"
                        value={aspectRatio}
                        onChange={e => setAspectRatio(e.target.value as MotionAspectRatio)}
                      >
                        <option value="9:16">9:16 Vertical</option>
                        <option value="16:9">16:9 Landscape</option>
                        <option value="1:1">1:1 Square</option>
                        <option value="4:5">4:5 Portrait</option>
                      </select>
                    </div>
                    <div>
                      <label className="ms-ai-sublabel">FPS</label>
                      <select
                        className="ms-input"
                        value={fps}
                        onChange={e => setFps(Number(e.target.value) as MotionFps)}
                      >
                        <option value={24}>24 fps</option>
                        <option value={30}>30 fps</option>
                        <option value={60}>60 fps</option>
                      </select>
                    </div>
                    <div>
                      <label className="ms-ai-sublabel">Tone</label>
                      <select
                        className="ms-input"
                        value={narrationTone}
                        onChange={e => setNarrationTone(e.target.value as MotionAiBrief['narrationTone'])}
                      >
                        <option value="documentary">Documentary</option>
                        <option value="friendly">Friendly Explainer</option>
                        <option value="technical">Technical</option>
                        <option value="dramatic">Dramatic / Noir</option>
                        <option value="editorial">Editorial</option>
                      </select>
                    </div>
                  </div>
                  <div className="ms-ai-form-grid" style={{ marginTop: 8 }}>
                    <div>
                      <label className="ms-ai-sublabel">Pacing Profile</label>
                      <select
                        className="ms-input"
                        value={pacingProfile}
                        onChange={e => setPacingProfile(e.target.value as MotionPacingProfile)}
                      >
                        <option value="auto">Auto (Story-Adapted)</option>
                        <option value="fast-explainer">Fast Explainer (1.8–2.5s beats)</option>
                        <option value="cinematic-documentary">Cinematic Documentary</option>
                        <option value="historical-reconstruction">Historical Reconstruction</option>
                        <option value="investigative">Investigative / Dossier</option>
                        <option value="educational-visual">Educational Visual</option>
                        <option value="dramatic-political">Dramatic / Political</option>
                      </select>
                    </div>
                    <div>
                      <label className="ms-ai-sublabel">Language</label>
                      <input
                        className="ms-input"
                        value={language}
                        onChange={e => setLanguage(e.target.value)}
                        placeholder="English"
                      />
                    </div>
                  </div>
                  <div className="ms-ai-budget-note">
                    <strong>Output:</strong> {exportEstimate.width}×{exportEstimate.height} @ {exportEstimate.fps}fps
                    ({Math.round(exportEstimate.budgetUsageRatio * 100)}% of server MP4 budget)
                    {exportEstimate.note ? ` · ${exportEstimate.note}` : ''}
                  </div>
                  <label className="ms-ai-toggle" style={{ marginTop: 8 }}>
                    <input
                      type="checkbox"
                      checked={flagshipEditorialMode}
                      onChange={e => setFlagshipEditorialMode(e.target.checked)}
                    />
                    <span>Flagship Editorial Documentary (photo plates, 3D props &amp; dual 16:9 / 9:16)</span>
                  </label>
                  <label className="ms-ai-toggle">
                    <input
                      type="checkbox"
                      checked={generateVoiceover}
                      onChange={e => setGenerateVoiceover(e.target.checked)}
                    />
                    <span>Generate synced Gemini voiceover narration per act</span>
                  </label>
                  <div className="ms-ai-form-grid" style={{ marginTop: 6 }}>
                    <div>
                      <label className="ms-ai-sublabel">Narrator Voice</label>
                      <select
                        className="ms-input"
                        value={voiceoverVoice}
                        disabled={!generateVoiceover}
                        onChange={e => setVoiceoverVoice(e.target.value as MotionVoiceoverVoice)}
                      >
                        <option value="Charon">Charon (Documentary)</option>
                        <option value="Kore">Kore (Editorial Keynote)</option>
                        <option value="Zephyr">Zephyr (Warm Explainer)</option>
                        <option value="Fenrir">Fenrir (Investigative)</option>
                        <option value="Puck">Puck (Energetic)</option>
                      </select>
                    </div>
                    <div>
                      <label className="ms-ai-sublabel">Documentary Score</label>
                      <select
                        className="ms-input"
                        value={scoreMood}
                        onChange={e => setScoreMood(e.target.value as MotionScoreMood)}
                      >
                        <option value="editorial-pulse">Editorial Pulse (Auto-Ducked)</option>
                        <option value="scientific-ambient">Scientific Ambient</option>
                        <option value="noir-tension">Noir Investigation</option>
                        <option value="none">No Music Bed</option>
                      </select>
                    </div>
                  </div>
                  <label className="ms-ai-toggle" style={{ marginTop: 6 }}>
                    <input
                      type="checkbox"
                      checked={enrichSvgWithGemini}
                      onChange={e => setEnrichSvgWithGemini(e.target.checked)}
                    />
                    <span>Generate bespoke procedural SVG diagrams per scene</span>
                  </label>
                  <label className="ms-ai-toggle">
                    <input
                      type="checkbox"
                      checked={skipStoryboardReview}
                      onChange={e => setSkipStoryboardReview(e.target.checked)}
                    />
                    <span>Skip storyboard review and produce immediately</span>
                  </label>
                  <p className="ms-ai-cost-notice">
                    Directs native flagship scenes with {capabilities?.planningModel ?? 'gemini-helium'} and synthesizes spoken narration with Gemini 3.8 TTS.
                  </p>
                </div>
              </div>
            </div>
          )}

          {phase === 'storyboard' && storyboard && (
            <div className="ms-storyboard-view">
              <div className="ms-storyboard-header">
                <div>
                  <input
                    className="ms-storyboard-title-input"
                    value={storyboard.title}
                    onChange={e => setStoryboard({ ...storyboard, title: e.target.value })}
                  />
                  <div className="ms-storyboard-meta">
                    <span>Style: {storyboard.resolvedStyleName}</span>
                    <span>· {storyboard.scenes.length} scenes</span>
                    <span>· {totalStoryboardSec}s total</span>
                    <span>· {storyboard.width}×{storyboard.height} ({storyboard.aspectRatio}) @ {storyboard.fps}fps</span>
                    {storyboardCached && <span>· Instant cache hit</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {(['9:16', '16:9'] as const).map(ar => (
                      <button
                        key={ar}
                        type="button"
                        className={`ms-btn ${storyboard.aspectRatio === ar ? 'ms-btn-primary' : 'ms-btn-ghost'}`}
                        style={{ padding: '4px 9px', fontSize: 11 }}
                        onClick={() => {
                          const dims = computeSafeExportDimensionsClient({
                            aspectRatio: ar,
                            durationSec: Math.max(15, totalStoryboardSec),
                            fps: storyboard.fps,
                          });
                          setAspectRatio(ar);
                          setStoryboard({
                            ...storyboard,
                            aspectRatio: ar,
                            width: dims.width,
                            height: dims.height,
                            fps: dims.fps,
                          });
                        }}
                      >
                        {ar === '9:16' ? '9:16 Vertical' : '16:9 Widescreen'}
                      </button>
                    ))}
                  </div>
                  <div className="ms-style-swatches ms-style-swatches--lg">
                    {storyboard.productionBible.palette.slice(0, 6).map(hex => (
                      <span key={hex} style={{ backgroundColor: hex }} title={hex} />
                    ))}
                  </div>
                </div>
              </div>

              <div className="ms-storyboard-bible">
                <span><strong>Lighting:</strong> {storyboard.productionBible.lighting}</span>
                <span><strong>Camera:</strong> {storyboard.productionBible.cameraMotif}</span>
                {storyboard.creativeVision?.retentionArc && (
                  <span><strong>Arc:</strong> {storyboard.creativeVision.retentionArc}</span>
                )}
                {storyboard.productionBible.characters.length > 0 && (
                  <span>
                    <strong>Recurring cast:</strong>{' '}
                    {storyboard.productionBible.characters.map(c => c.name).join(', ')}
                  </span>
                )}
                {storyboardQaPreview && (
                  <span>
                    <strong>Visual QA:</strong> {storyboardQaPreview.summary}
                  </span>
                )}
              </div>

              <div className="ms-storyboard-list">
                {storyboard.scenes.map((scene, idx) => (
                  <div key={scene.id} className="ms-storyboard-card">
                    <div className="ms-storyboard-card-top">
                      <span className="ms-storyboard-num">Scene {idx + 1}</span>
                      <input
                        className="ms-input ms-storyboard-scene-title"
                        value={scene.title}
                        onChange={e => updateStoryboardScene(idx, { title: e.target.value })}
                      />
                      <select
                        className="ms-input ms-storyboard-select"
                        value={scene.archetype}
                        onChange={e =>
                          updateStoryboardScene(idx, { archetype: e.target.value as MotionSceneArchetype })
                        }
                      >
                        {ARCHETYPE_LABELS.map(opt => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <select
                        className="ms-input ms-storyboard-select"
                        value={scene.transition}
                        onChange={e =>
                          updateStoryboardScene(idx, { transition: e.target.value as MotionTransitionType })
                        }
                      >
                        {TRANSITION_OPTIONS.map(tr => (
                          <option key={tr} value={tr}>
                            {tr}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        className="ms-input ms-storyboard-dur"
                        min={3}
                        max={30}
                        value={Math.round(scene.durationMs / 1000)}
                        onChange={e =>
                          updateStoryboardScene(idx, {
                            durationMs: Math.max(3000, Math.min(30000, Number(e.target.value) * 1000)),
                          })
                        }
                        title="Scene duration in seconds"
                      />
                      <span className="ms-ai-muted">s</span>
                    </div>
                    <div className="ms-storyboard-card-fields">
                      <div>
                        <label className="ms-ai-sublabel">Narration</label>
                        <textarea
                          className="ms-ai-textarea ms-ai-textarea--sm"
                          rows={2}
                          value={scene.narration}
                          onChange={e => updateStoryboardScene(idx, { narration: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="ms-ai-sublabel">Visual Direction</label>
                        <textarea
                          className="ms-ai-textarea ms-ai-textarea--sm"
                          rows={2}
                          value={scene.visualDirection}
                          onChange={e => updateStoryboardScene(idx, { visualDirection: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="ms-ai-chip-row" style={{ marginTop: 6 }}>
                      <span className="ms-ai-muted">Visual beats:</span>
                      {ensureSceneBeats(scene, idx, storyboard.pacingProfile || 'auto').map((b, bi) => (
                        <span key={b.id} className="ms-ai-chip" style={{ cursor: 'default' }}>
                          B{bi + 1} · {(b.startOffsetMs / 1000).toFixed(1)}s · {b.shotType} ({b.cameraAction})
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {phase === 'producing' && (
            <div className="ms-producing-view">
              <div className="ms-producing-card">
                <div className="ms-producing-head">
                  {activeJob?.status === 'completed' ? (
                    <CheckCircle2 size={22} className="ms-success-icon" />
                  ) : activeJob?.status === 'failed' || activeJob?.status === 'cancelled' ? (
                    <AlertCircle size={22} className="ms-error-icon" />
                  ) : (
                    <Loader2 size={22} className="ms-spin ms-accent-icon" />
                  )}
                  <div>
                    <h4>{activeJob?.stepLabel ?? 'Starting Gemini production job…'}</h4>
                    <p>
                      {activeJob?.totalScenes
                        ? `Scene ${activeJob.completedScenes} of ${activeJob.totalScenes} · ${activeJob.progress}%`
                        : `${activeJob?.progress ?? 8}% complete`}
                    </p>
                  </div>
                </div>

                <div className="ms-progress-track">
                  <div
                    className="ms-progress-fill"
                    style={{ width: `${Math.max(4, activeJob?.progress ?? 8)}%` }}
                  />
                </div>

                {activeJob?.error && (
                  <div className="ms-ai-banner ms-ai-banner--error" style={{ marginTop: 12 }}>
                    <AlertCircle size={15} />
                    <span>{activeJob.error}</span>
                  </div>
                )}

                {activeJob && activeJob.warnings.length > 0 && (
                  <div className="ms-producing-warnings">
                    {activeJob.warnings.map((w, i) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                {activeJob && activeJob.failedSceneIndices.length > 0 && (
                  <div className="ms-retry-row">
                    <span>Retry procedural SVG enrichment for scenes:</span>
                    {activeJob.failedSceneIndices.map(idx => (
                      <button
                        key={idx}
                        type="button"
                        className="ms-btn ms-btn-ghost"
                        disabled={busy}
                        onClick={() => handleRetryScene(idx)}
                      >
                        <RefreshCw size={12} /> Scene {idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="ms-modal-footer">
          {phase === 'brief' && (
            <>
              <button type="button" className="ms-btn ms-btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="ms-btn ms-btn-primary"
                disabled={busy || prompt.trim().length < 10}
                onClick={handlePlanOrGenerate}
              >
                {busy ? <Loader2 size={14} className="ms-spin" /> : <Wand2 size={14} />}
                <span>
                  {busy
                    ? 'Directing storyboard…'
                    : skipStoryboardReview
                      ? 'Generate Editable Project'
                      : 'Draft Storyboard with Gemini'}
                </span>
              </button>
            </>
          )}

          {phase === 'storyboard' && storyboard && (
            <>
              <button
                type="button"
                className="ms-btn ms-btn-ghost"
                onClick={() => setPhase('brief')}
                disabled={busy}
              >
                Back to Brief
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="ms-btn ms-btn-ghost"
                  onClick={handleQuickLocalCompile}
                  title="Compile this storyboard immediately using native parametric Motion Studio visuals without extra SVG calls"
                >
                  Fast Native Compile ($0 extra)
                </button>
                <button
                  type="button"
                  className="ms-btn ms-btn-primary"
                  disabled={busy}
                  onClick={() => startAsyncProduction(buildBrief(), storyboard)}
                >
                  <Sparkles size={14} />
                  <span>Approve & Generate Scenes</span>
                </button>
              </div>
            </>
          )}

          {phase === 'producing' && (
            <>
              {activeJob && !['completed', 'failed', 'cancelled'].includes(activeJob.status) ? (
                <button type="button" className="ms-btn ms-btn-ghost" onClick={handleCancelJob}>
                  Cancel Production
                </button>
              ) : (
                <button type="button" className="ms-btn ms-btn-ghost" onClick={() => setPhase('brief')}>
                  Back to Brief
                </button>
              )}

              {activeJob?.status === 'completed' && activeJob.project && (
                <button
                  type="button"
                  className="ms-btn ms-btn-primary"
                  onClick={() => {
                    onApplyProject(activeJob.project!);
                    onClose();
                  }}
                >
                  <CheckCircle2 size={14} />
                  <span>Open Project in Motion Studio</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
