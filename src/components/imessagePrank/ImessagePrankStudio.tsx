import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Copy,
  Download,
  Eraser,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  auditionPrankMusic,
  auditionPrankSfx,
  PrankLiveAudioPlayer,
} from '../../lib/imessagePrank/prankAudioEngine';
import {
  preloadPrankProjectImages,
  renderPrankFrame,
  type LoadedPrankImageMap,
} from '../../lib/imessagePrank/prankCanvasRenderer';
import { loadPrankReelProjects, savePrankReelProjects } from '../../lib/imessagePrank/prankStorage';
import { compilePrankTimeline, hashVoiceoverText } from '../../lib/imessagePrank/prankTimeline';
import {
  createManualBlankPrankProject,
  createOilTrenchPrankStarter,
  createPainterPrankStarter,
  DEFAULT_PRANK_ENDING,
  DEFAULT_PRANK_REALISM,
  DEFAULT_PRANK_STAGING,
  DEFAULT_PRANK_VOICEOVER,
  PRANK_BACKDROP_CATALOG,
  PRANK_ENDING_CATALOG,
  PRANK_FONT_SIZE_CATALOG,
  PRANK_HAND_SKIN_TONES,
  PRANK_MUSIC_CATALOG,
  PRANK_PROMPT_IDEAS,
  PRANK_SFX_CATALOG,
  PRANK_SOUND_FX_PRESETS,
  PRANK_STAGING_MODE_CATALOG,
  PRANK_VOICEOVER_VOICES,
  type PrankBeat,
  type PrankEndingType,
  type PrankHandMotion,
  type PrankHandSkinTone,
  type PrankMessageFontSize,
  type PrankMusicMood,
  type PrankReaction,
  type PrankReelFormat,
  type PrankReelProject,
  type PrankSfxCue,
  type PrankSoundPreset,
  type PrankStageBackdrop,
  type PrankStagingMode,
  type PrankTypingSpeed,
  type PrankVoiceoverClip,
  type PrankVoiceoverScope,
  type PrankVoiceoverVoice,
} from '../../lib/imessagePrank/prankTypes';
import { createViralStarterProjects, VIRAL_STARTER_CATALOG } from '../../lib/imessagePrank/viralStarterProjects';
import {
  exportPrankReelVideo,
  type PrankExportProgress,
  type PrankExportQuality,
  type PrankExportResult,
} from '../../lib/imessagePrank/prankVideoExporter';
import { apiUrl } from '../../services/apiUrl';
import type { FirebaseSession } from '../../services/firebaseRest';
import './imessagePrankStudio.css';

type ImessagePrankStudioProps = {
  session?: FirebaseSession | null;
  onRequireSignIn?: (reason: string) => void;
};

type LeftTab = 'create' | 'stage' | 'script' | 'photos' | 'sound';

const REACTION_OPTIONS: ReadonlyArray<{ id: PrankReaction; label: string }> = [
  { id: 'none', label: 'No Tapback' },
  { id: 'exclamation', label: '!! Exclamation' },
  { id: 'question', label: '? Question' },
  { id: 'haha', label: 'HA Haha' },
  { id: 'heart', label: '♥ Heart' },
  { id: 'thumbs-down', label: '👎 Dislike' },
];

function formatTimecode(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec * 10) % 10);
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Unable to read image file.'));
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

function isPanicLine(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (trimmed.length < 4) return false;
  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  const upper = trimmed.replace(/[^A-Z]/g, '');
  return trimmed.includes('?!') || trimmed.includes('!!') || (letters.length >= 6 && upper.length / letters.length >= 0.72);
}

export default function ImessagePrankStudio({
  session,
  onRequireSignIn,
}: ImessagePrankStudioProps) {
  const [projects, setProjects] = useState<PrankReelProject[]>(() => loadPrankReelProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadPrankReelProjects()[0]?.id ?? 'prank-painter-starter',
  );
  const [leftTab, setLeftTab] = useState<LeftTab>('create');

  // Auto-detect whether server Gemini API key is configured
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);

  // Prompt-to-Video AI controls
  const [promptInput, setPromptInput] = useState<string>(
    'A suspenseful chat mystery: my boyfriend sent one message, then disappeared. An unknown number says he is not who I think he is. His best friend says there are photos proving there are two of him. Build a gripping story with a final twist.',
  );
  const [targetFormat, setTargetFormat] = useState<PrankReelFormat>('ios-keyboard');
  const [targetMood, setTargetMood] = useState<PrankMusicMood>('dramatic-strings');
  const [includeNotification, setIncludeNotification] = useState<boolean>(false);
  const [aiBusy, setAiBusy] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');
  const [aiStatus, setAiStatus] = useState<string>('');
  const [aiProgress, setAiProgress] = useState<{ status: 'running' | 'complete' | 'failed'; stage: string; label: string; percent: number; startedAt: number; updatedAt: number; completedPhotos?: number; totalPhotos?: number } | null>(null);
  const [aiElapsedSeconds, setAiElapsedSeconds] = useState<number>(0);
  const [regeneratingPhotoId, setRegeneratingPhotoId] = useState<string | null>(null);
  const [soundBanner, setSoundBanner] = useState<string>('');
  const [voBusy, setVoBusy] = useState<boolean>(false);
  const [voError, setVoError] = useState<string>('');
  const [voStatus, setVoStatus] = useState<string>('');

  // Playback & Canvas state
  const [playing, setPlaying] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(0);
  const [imagesVersion, setImagesVersion] = useState<number>(0);

  // Export state
  const [exportQuality, setExportQuality] = useState<PrankExportQuality>('1080p');
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<PrankExportProgress | null>(null);
  const [exportError, setExportError] = useState<string>('');
  const [lastExport, setLastExport] = useState<{ url: string; result: PrankExportResult } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<LoadedPrankImageMap>(new Map());
  const audioPlayerRef = useRef<PrankLiveAudioPlayer | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartPerfRef = useRef<number>(0);
  const playStartTimeMsRef = useRef<number>(0);
  const exportAbortRef = useRef<AbortController | null>(null);

  const activeProject = useMemo(
    () => projects.find(p => p.id === activeProjectId) ?? projects[0] ?? createPainterPrankStarter(),
    [projects, activeProjectId],
  );

  const realism = activeProject.realism ?? DEFAULT_PRANK_REALISM;
  const staging = activeProject.staging ?? DEFAULT_PRANK_STAGING;
  const ending = activeProject.ending ?? DEFAULT_PRANK_ENDING;
  const voiceover = activeProject.voiceover ?? DEFAULT_PRANK_VOICEOVER;
  const compiled = useMemo(() => compilePrankTimeline(activeProject), [activeProject]);

  // Check server AI capabilities quietly (manual mode always works even if offline / no key)
  useEffect(() => {
    let alive = true;
    fetch(apiUrl('/api/imessage-prank/capabilities'))
      .then(res => (res.ok ? res.json() : { available: false }))
      .then((data: { available?: boolean }) => {
        if (alive) setAiAvailable(Boolean(data?.available));
      })
      .catch(() => {
        if (alive) setAiAvailable(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Persist projects locally in isolated key
  useEffect(() => {
    savePrankReelProjects(projects);
  }, [projects]);

  useEffect(() => {
    if (!aiBusy) return;
    const timer = window.setInterval(() => setAiElapsedSeconds(seconds => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [aiBusy]);

  // Cleanup audio & object URLs on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      audioPlayerRef.current?.stop();
      exportAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (lastExport?.url) URL.revokeObjectURL(lastExport.url);
    };
  }, [lastExport]);

  // Preload all project photos + contact avatar whenever image URLs change
  const imageSignature = useMemo(
    () =>
      [
        activeProject.contact.avatarUrl ?? '',
        ...activeProject.photos.map(p => `${p.id}:${p.imageUrl.slice(0, 64)}:${p.imageUrl.length}`),
        ...activeProject.decoyPhotos.map(p => `${p.id}:${p.imageUrl.slice(0, 64)}:${p.imageUrl.length}`),
      ].join('|'),
    [activeProject],
  );

  useEffect(() => {
    let alive = true;
    void preloadPrankProjectImages(activeProject).then(map => {
      if (!alive) return;
      imagesRef.current = map;
      setImagesVersion(v => v + 1);
    });
    return () => {
      alive = false;
    };
  }, [activeProject, imageSignature]);

  // Render current frame deterministically whenever time, project, or images update
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderPrankFrame(ctx, compiled, currentTimeMs, imagesRef.current);
  }, [compiled, currentTimeMs, imagesVersion]);

  // Keep currentTimeMs clamped when timeline shrinks
  useEffect(() => {
    setCurrentTimeMs(prev => Math.min(prev, compiled.totalDurationMs));
  }, [compiled.totalDurationMs]);

  const stopPlayback = useCallback(() => {
    setPlaying(false);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    audioPlayerRef.current?.stop();
  }, []);

  const startPlayback = useCallback(
    (fromMs?: number) => {
      const startAt =
        fromMs !== undefined
          ? fromMs
          : currentTimeMs >= compiled.totalDurationMs - 80
            ? 0
            : currentTimeMs;

      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      audioPlayerRef.current?.stop();

      if (!muted) {
        if (!audioPlayerRef.current) audioPlayerRef.current = new PrankLiveAudioPlayer();
        audioPlayerRef.current.start(compiled, startAt);
      }

      playStartPerfRef.current = performance.now();
      playStartTimeMsRef.current = startAt;
      setCurrentTimeMs(startAt);
      setPlaying(true);

      const tick = (now: number) => {
        const nextMs = playStartTimeMsRef.current + (now - playStartPerfRef.current);
        if (nextMs >= compiled.totalDurationMs) {
          setCurrentTimeMs(compiled.totalDurationMs);
          setPlaying(false);
          audioPlayerRef.current?.stop();
          rafRef.current = null;
          return;
        }
        setCurrentTimeMs(nextMs);
        if (!muted) {
          audioPlayerRef.current?.syncToTime(compiled, nextMs);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [compiled, currentTimeMs, muted],
  );

  const updateActiveProject = useCallback(
    (updater: (prev: PrankReelProject) => PrankReelProject) => {
      setProjects(list =>
        list.map(item =>
          item.id === activeProject.id
            ? { ...updater(item), updatedAt: new Date().toISOString() }
            : item,
        ),
      );
    },
    [activeProject.id],
  );

  const handleCreateManualBlank = (format: PrankReelFormat) => {
    stopPlayback();
    const blank = createManualBlankPrankProject(format, `prank-manual-${Date.now()}`);
    setProjects(prev => [blank, ...prev.slice(0, 18)]);
    setActiveProjectId(blank.id);
    setTargetFormat(format);
    setCurrentTimeMs(0);
    setAiError('');
    setLeftTab('script');
  };

  const handleDuplicateProject = () => {
    stopPlayback();
    const now = new Date().toISOString();
    const copy: PrankReelProject = {
      ...activeProject,
      id: `prank-copy-${Date.now()}`,
      title: `${activeProject.title} (Copy)`.slice(0, 118),
      createdAt: now,
      updatedAt: now,
      photos: activeProject.photos.map(ph => ({ ...ph })),
      decoyPhotos: activeProject.decoyPhotos.map(ph => ({ ...ph })),
      beats: activeProject.beats.map(b => ({ ...b })),
      hook: { ...activeProject.hook, photoIds: [...activeProject.hook.photoIds] },
      contact: { ...activeProject.contact },
      audio: { ...activeProject.audio },
      realism: { ...realism },
      staging: { ...staging },
      ending: { ...ending },
      voiceover: { ...voiceover, clips: voiceover.clips.map(c => ({ ...c })) },
    };
    setProjects(prev => [copy, ...prev.slice(0, 18)]);
    setActiveProjectId(copy.id);
    setCurrentTimeMs(0);
  };

  const handleDeleteProject = () => {
    if (projects.length <= 1) return;
    stopPlayback();
    const remaining = projects.filter(p => p.id !== activeProject.id);
    setProjects(remaining);
    setActiveProjectId(remaining[0].id);
    setCurrentTimeMs(0);
  };

  const handleGenerateWithAi = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (aiAvailable === false) {
      setAiError('AI generation requires a server Gemini API key. Use Manual Mode or Reference Starters below.');
      return;
    }
    const cleaned = promptInput.trim();
    if (cleaned.length < 5) {
      setAiError('Describe your prank idea in at least 5 characters.');
      return;
    }
    stopPlayback();
    setAiBusy(true);
    setAiError('');
    setAiElapsedSeconds(0);
    setAiProgress({ status: 'running', stage: 'starting', label: 'Starting Gemini generation…', percent: 5, startedAt: Date.now(), updatedAt: Date.now() });
    setAiStatus('Starting Gemini generation…');
    const generationId = crypto.randomUUID();
    const pollProgress = async (): Promise<PrankReelProject> => {
      const deadline = Date.now() + 10 * 60_000;
      while (Date.now() < deadline) {
        try {
          const progressResponse = await fetch(apiUrl(`/api/imessage-prank/generate/${generationId}/progress`), { headers: session?.idToken ? { Authorization: `Bearer ${session.idToken}` } : undefined, cache: 'no-store' });
          if (progressResponse.ok) {
            const progress = await progressResponse.json();
            setAiProgress(progress);
            setAiStatus(progress.label || 'Generating your prank reel…');
            if (progress.status === 'complete' && progress.project) return progress.project as PrankReelProject;
            if (progress.status === 'failed') throw new Error(progress.label || 'Prank reel generation failed.');
          }
        } catch (error) {
          if (error instanceof Error && !/fetch|network/i.test(error.message)) throw error;
        }
        await new Promise(resolve => window.setTimeout(resolve, 1000));
      }
      throw new Error('Generation is taking longer than expected. The job may still be running; please retry the status check before starting another generation.');
    };

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.idToken) {
        headers.Authorization = `Bearer ${session.idToken}`;
      }
      const response = await fetch(apiUrl('/api/imessage-prank/generate'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: cleaned,
          format: targetFormat,
          includeNotification,
          musicMood: targetMood,
          generationId,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        project?: PrankReelProject;
        generationId?: string;
        status?: string;
        error?: string;
        message?: string;
      };

      if (response.status === 401 && onRequireSignIn) {
        onRequireSignIn('Sign in to generate AI prank reels.');
        setAiBusy(false);
        setAiStatus('');
        return;
      }

      if (!response.ok || !payload.generationId) {
        throw new Error(payload.message || 'Unable to start prank reel generation.');
      }

      const generated = await pollProgress();
      setAiProgress(prev => prev ? { ...prev, status: 'complete', stage: 'complete', label: 'Your complete prank reel is ready.', percent: 100 } : prev);
      setProjects(prev => [generated, ...prev.slice(0, 18)]);
      setActiveProjectId(generated.id);
      setCurrentTimeMs(0);
      setAiStatus('Reel ready! Press Play or export directly to 9:16 MP4.');
    } catch (err) {
      setAiProgress(prev => prev ? { ...prev, status: 'failed', stage: 'failed', label: 'Generation failed.', percent: prev.percent } : prev);
      setAiError(err instanceof Error ? err.message : 'Unable to generate prank reel.');
      setAiStatus('');
    } finally {
      setAiBusy(false);
    }
  };

  const handleLoadStarter = (kind: 'painter' | 'oil' | string) => {
    stopPlayback();
    const viral = createViralStarterProjects().find(project => project.id === kind);
    const fresh = viral
      ? { ...viral, id: viral.id + '-' + Date.now(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      : kind === 'painter'
        ? createPainterPrankStarter('prank-painter-' + Date.now())
        : createOilTrenchPrankStarter('prank-oil-' + Date.now());
    setProjects(prev => {
      const existing = prev.find(p => p.id === kind || p.id.startsWith(kind + '-'));
      if (existing) { setActiveProjectId(existing.id); return prev; }
      setActiveProjectId(fresh.id);
      return [fresh, ...prev.slice(0, 18)];
    });
    setTargetFormat(fresh.format);
    setCurrentTimeMs(0);
    setAiError('');
    setLeftTab('script');
  };

  const handleUploadPhoto = async (photoId: string, file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateActiveProject(p => ({
        ...p,
        photos: p.photos.map(ph => (ph.id === photoId ? { ...ph, imageUrl: dataUrl } : ph)),
      }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not load image file.');
    }
  };

  const handleUploadDecoyPhoto = async (decoyId: string, file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateActiveProject(p => ({
        ...p,
        decoyPhotos: p.decoyPhotos.map(ph => (ph.id === decoyId ? { ...ph, imageUrl: dataUrl } : ph)),
      }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not load decoy image file.');
    }
  };

  const handleDeletePhoto = (photoId: string) => {
    if (activeProject.photos.length <= 1) return;
    const fallbackId = activeProject.photos.find(ph => ph.id !== photoId)?.id;
    updateActiveProject(p => ({
      ...p,
      photos: p.photos.filter(ph => ph.id !== photoId),
      hook: { ...p.hook, photoIds: p.hook.photoIds.filter(id => id !== photoId) },
      backgroundPhotoId: p.backgroundPhotoId === photoId ? fallbackId : p.backgroundPhotoId,
      beats: p.beats.map(b =>
        b.kind === 'photo' && b.photoId === photoId ? { ...b, photoId: fallbackId } : b,
      ),
    }));
  };

  const handleUploadAvatar = async (file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateActiveProject(p => ({
        ...p,
        contact: { ...p.contact, avatarUrl: dataUrl },
      }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not load avatar file.');
    }
  };

  const handleRegenerateVisual = async (photoId: string) => {
    if (aiAvailable === false) return;
    const idx = activeProject.photos.findIndex(p => p.id === photoId);
    if (idx < 0) return;
    const photo = activeProject.photos[idx];
    setRegeneratingPhotoId(photoId);
    setAiError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.idToken) headers.Authorization = `Bearer ${session.idToken}`;
      const response = await fetch(apiUrl('/api/imessage-prank/regenerate-visual'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: photo.captionPrompt || photo.label,
          label: photo.label,
          escalationStage: Math.min(5, idx + 1),
          aspectRatio: photo.aspectRatio,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { imageUrl?: string; message?: string };
      if (!response.ok || !data.imageUrl) {
        throw new Error(data.message || 'Unable to regenerate scene visual.');
      }
      updateActiveProject(p => ({
        ...p,
        photos: p.photos.map(ph => (ph.id === photoId ? { ...ph, imageUrl: data.imageUrl! } : ph)),
      }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to regenerate scene visual.');
    } finally {
      setRegeneratingPhotoId(null);
    }
  };

  const handleGenerateVoiceover = async () => {
    if (aiAvailable === false) {
      setVoError('Voiceover narration requires a server Gemini API key.');
      return;
    }
    setVoBusy(true);
    setVoError('');
    setVoStatus('Synthesizing Gemini voiceover clips…');

    try {
      const existingById = new Map<string, PrankVoiceoverClip>(
        voiceover.clips.map(clip => [clip.id, clip] as const),
      );
      const requiredLines: Array<{
        id: string;
        role: 'hook' | 'me' | 'them';
        text: string;
        voice: PrankVoiceoverVoice;
      }> = [];

      if (activeProject.hook.enabled && activeProject.hook.caption.trim()) {
        requiredLines.push({
          id: 'hook',
          role: 'hook',
          text: activeProject.hook.caption.trim(),
          voice: voiceover.narratorVoice,
        });
      }

      if (voiceover.scope === 'all-messages') {
        for (const beat of activeProject.beats) {
          if (beat.kind === 'text' && (beat.sender === 'me' || beat.sender === 'them') && beat.text?.trim()) {
            requiredLines.push({
              id: beat.id,
              role: beat.sender,
              text: beat.text.trim(),
              voice: beat.sender === 'me' ? voiceover.senderVoice : voiceover.contactVoice,
            });
          }
        }
      }

      if (requiredLines.length === 0) {
        throw new Error('No caption or message lines available to narrate. Enable a hook caption or switch scope to Hook + All Messages.');
      }

      const toGenerate = requiredLines.filter(line => {
        const cached = existingById.get(line.id);
        return !cached || cached.textHash !== hashVoiceoverText(line.text, line.voice);
      });

      let generatedClips: PrankVoiceoverClip[] = [];
      if (toGenerate.length > 0) {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (session?.idToken) headers.Authorization = `Bearer ${session.idToken}`;
        const response = await fetch(apiUrl('/api/imessage-prank/voiceover'), {
          method: 'POST',
          headers,
          body: JSON.stringify({ lines: toGenerate }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          clips?: PrankVoiceoverClip[];
          message?: string;
        };

        if (response.status === 401 && onRequireSignIn) {
          onRequireSignIn('Sign in to generate AI voiceover narration.');
          setVoBusy(false);
          setVoStatus('');
          return;
        }

        if (!response.ok || !Array.isArray(payload.clips)) {
          throw new Error(payload.message || 'Unable to generate voiceover narration.');
        }
        generatedClips = payload.clips;
      }

      const mergedMap = new Map(existingById);
      for (const clip of generatedClips) {
        mergedMap.set(clip.id, clip);
      }
      const nextClips = requiredLines
        .map(line => mergedMap.get(line.id))
        .filter((clip): clip is PrankVoiceoverClip => Boolean(clip));

      updateActiveProject(p => ({
        ...p,
        voiceover: {
          ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER),
          enabled: true,
          clips: nextClips,
        },
      }));
      setVoStatus(
        toGenerate.length > 0
          ? `Generated ${generatedClips.length} voiceover clip${generatedClips.length === 1 ? '' : 's'} and synced to timeline.`
          : 'All voiceover clips are already up to date and enabled.',
      );
    } catch (err) {
      setVoError(err instanceof Error ? err.message : 'Unable to generate voiceover narration.');
      setVoStatus('');
    } finally {
      setVoBusy(false);
    }
  };

  const handleExportVideo = async () => {
    stopPlayback();
    setExporting(true);
    setExportError('');
    setExportProgress({ stage: 'preparing', percent: 2, label: 'Preparing 9:16 Reels export…' });
    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const result = await exportPrankReelVideo(activeProject, {
        quality: exportQuality,
        fps: 30,
        preferMp4: true,
        authToken: session?.idToken,
        signal: controller.signal,
        onProgress: setExportProgress,
      });

      const url = URL.createObjectURL(result.blob);
      setLastExport(prev => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return { url, result };
      });

      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      if ((err as Error)?.message !== 'Export cancelled.') {
        setExportError(err instanceof Error ? err.message : '9:16 export failed.');
      }
    } finally {
      setExporting(false);
      exportAbortRef.current = null;
    }
  };

  const applySoundPreset = (preset: PrankSoundPreset, applyToBeats = false) => {
    updateActiveProject(p => {
      let photoSeen = 0;
      const nextBeats = applyToBeats
        ? p.beats.map(beat => {
            if (beat.kind === 'notification') {
              return { ...beat, sfx: 'notif-ping' as PrankSfxCue };
            }
            if (beat.kind === 'photo') {
              photoSeen += 1;
              return {
                ...beat,
                sfx: photoSeen === 1 ? ('none' as PrankSfxCue) : preset.defaultPhotoSfx,
              };
            }
            if (beat.kind === 'text' && beat.sender === 'them' && isPanicLine(beat.text)) {
              return { ...beat, sfx: preset.defaultPanicSfx };
            }
            return { ...beat, sfx: 'none' as PrankSfxCue };
          })
        : p.beats;

      return {
        ...p,
        audio: { ...preset.audio },
        realism: { ...(p.realism ?? DEFAULT_PRANK_REALISM), impactShake: preset.impactShake },
        beats: nextBeats,
      };
    });
    setSoundBanner(
      applyToBeats
        ? `Applied "${preset.name}" mix & synced viral SFX cues across your script.`
        : `Applied "${preset.name}" sound & FX mix.`,
    );
  };

  const matchedPreset = useMemo(
    () =>
      PRANK_SOUND_FX_PRESETS.find(
        preset =>
          preset.audio.musicMood === activeProject.audio.musicMood &&
          preset.audio.keyboardSfxEnabled === activeProject.audio.keyboardSfxEnabled &&
          preset.impactShake === realism.impactShake,
      ) ?? null,
    [activeProject.audio.musicMood, activeProject.audio.keyboardSfxEnabled, realism.impactShake],
  );

  const updateBeat = (beatId: string, patch: Partial<PrankBeat>) => {
    updateActiveProject(p => ({
      ...p,
      beats: p.beats.map(b => (b.id === beatId ? { ...b, ...patch } : b)),
    }));
  };

  const moveBeat = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= activeProject.beats.length) return;
    updateActiveProject(p => {
      const copy = [...p.beats];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return { ...p, beats: copy };
    });
  };

  const duplicateBeat = (idx: number) => {
    const original = activeProject.beats[idx];
    if (!original) return;
    const cloned: PrankBeat = { ...original, id: `beat-${Date.now()}-${idx}` };
    updateActiveProject(p => {
      const copy = [...p.beats];
      copy.splice(idx + 1, 0, cloned);
      return { ...p, beats: copy };
    });
  };

  const deleteBeat = (beatId: string) => {
    if (activeProject.beats.length <= 1) return;
    updateActiveProject(p => ({
      ...p,
      beats: p.beats.filter(b => b.id !== beatId),
    }));
  };

  const addBeat = (kind: PrankBeat['kind'], sender: PrankBeat['sender']) => {
    const id = `beat-${Date.now()}`;
    const newBeat: PrankBeat =
      kind === 'photo'
        ? {
            id,
            sender,
            kind: 'photo',
            photoId: activeProject.photos[0]?.id,
            typingMs: sender === 'them' ? 900 : undefined,
            pauseAfterMs: 1100,
            sfx: 'vine-boom',
            reaction: 'none',
            clockDeltaMin: 0,
          }
        : kind === 'notification'
          ? {
              id,
              sender: 'notification',
              kind: 'notification',
              notificationApp: 'SideShift',
              notificationTitle: 'SideShift',
              notificationSubtitle: 'You just earned $2,563.40',
              pauseAfterMs: 600,
              sfx: 'notif-ping',
              reaction: 'none',
              clockDeltaMin: 0,
            }
          : kind === 'clear-screen'
            ? {
                id,
                sender: 'me',
                kind: 'clear-screen',
                pauseAfterMs: 260,
                sfx: 'none',
                reaction: 'none',
                clockDeltaMin: 0,
              }
            : {
                id,
                sender,
                kind: 'text',
                text: sender === 'me' ? 'wait look at this 💀' : 'STOP WHAT ARE YOU DOING?!',
                typingMs: sender === 'them' ? 950 : undefined,
                pauseAfterMs: 800,
                sfx: sender === 'them' ? 'dramatic-hit' : 'none',
                reaction: 'none',
                clockDeltaMin: 0,
              };

    updateActiveProject(p => ({ ...p, beats: [...p.beats, newBeat] }));
  };

  const jumpToBeat = (beatId: string) => {
    const seg = compiled.segments.find(s => s.beat.id === beatId);
    if (!seg) return;
    stopPlayback();
    // Show beat right after delivery (and Tapback pop if one is set)
    const targetMs = Math.min(
      compiled.totalDurationMs,
      seg.deliveredMs + (seg.beat.reaction !== 'none' ? 560 : 120),
    );
    setCurrentTimeMs(targetMs);
  };

  const beatMarkers = useMemo(() => {
    const markers: Array<{ pct: number; kind: 'hook' | 'photo' | 'ending' }> = [];
    if (compiled.hookEnabled && compiled.totalDurationMs > 0) {
      markers.push({ pct: (compiled.hookEndMs / compiled.totalDurationMs) * 100, kind: 'hook' });
    }
    compiled.segments.forEach(seg => {
      if (seg.beat.kind === 'photo' && compiled.totalDurationMs > 0) {
        markers.push({ pct: (seg.deliveredMs / compiled.totalDurationMs) * 100, kind: 'photo' });
      }
    });
    if (compiled.endingWindow && compiled.totalDurationMs > 0) {
      markers.push({ pct: (compiled.endingWindow.startMs / compiled.totalDurationMs) * 100, kind: 'ending' });
    }
    return markers;
  }, [compiled]);

  return (
    <div className="prank-studio" data-testid="imessage-prank-studio">
      {/* Left Column: Create, Manual Script, Photos & Sound/FX */}
      <section className="prank-sidebar">
        <div className="prank-sidebar-header">
          <div className="prank-header-title-row">
            <div>
              <h2>iMessage Prank Reels</h2>
              <p>Manual &amp; AI 9:16 Instagram Reels / TikTok studio</p>
            </div>
          </div>

          <div className="prank-project-bar">
            <select
              className="prank-project-select"
              aria-label="Select prank reel project"
              value={activeProject.id}
              onChange={e => {
                stopPlayback();
                setActiveProjectId(e.target.value);
                setCurrentTimeMs(0);
              }}
            >
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="prank-icon-sm"
              title="New blank manual reel"
              aria-label="New blank manual reel"
              onClick={() => handleCreateManualBlank(activeProject.format)}
            >
              <Plus size={14} />
            </button>
            <button
              type="button"
              className="prank-icon-sm"
              title="Duplicate current reel"
              aria-label="Duplicate current reel"
              onClick={handleDuplicateProject}
            >
              <Copy size={14} />
            </button>
            <button
              type="button"
              className="prank-icon-sm"
              title="Delete current reel"
              aria-label="Delete current reel"
              disabled={projects.length <= 1}
              onClick={handleDeleteProject}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <div className="prank-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={leftTab === 'create'}
            className={leftTab === 'create' ? 'active' : ''}
            onClick={() => setLeftTab('create')}
          >
            <Sparkles size={13} /> Create
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={leftTab === 'stage'}
            className={leftTab === 'stage' ? 'active' : ''}
            onClick={() => setLeftTab('stage')}
          >
            <Smartphone size={13} /> Stage
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={leftTab === 'script'}
            className={leftTab === 'script' ? 'active' : ''}
            onClick={() => setLeftTab('script')}
          >
            <MessageSquare size={13} /> Script
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={leftTab === 'photos'}
            className={leftTab === 'photos' ? 'active' : ''}
            onClick={() => setLeftTab('photos')}
          >
            <ImageIcon size={13} /> Photos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={leftTab === 'sound'}
            className={leftTab === 'sound' ? 'active' : ''}
            onClick={() => setLeftTab('sound')}
          >
            <Sliders size={13} /> Sound
          </button>
        </div>

        <div className="prank-tab-body">
          {leftTab === 'stage' && (
            <div className="prank-stage-pane">
              <div className="prank-section-block first">
                <div className="prank-block-head">
                  <span>PRESENTATION STAGING</span>
                </div>
                <p className="prank-muted-hint">
                  Live preview and 9:16 MP4 export render the exact same staged camera frame 1-to-1.
                </p>
                <div className="prank-seg-grid cols-3">
                  {PRANK_STAGING_MODE_CATALOG.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`prank-seg-btn ${staging.mode === opt.id ? 'active' : ''}`}
                      onClick={() =>
                        updateActiveProject(p => ({
                          ...p,
                          staging: { ...(p.staging ?? DEFAULT_PRANK_STAGING), mode: opt.id as PrankStagingMode },
                        }))
                      }
                    >
                      <strong>{opt.label}</strong>
                    </button>
                  ))}
                </div>

                {staging.mode !== 'fullscreen' && (
                  <>
                    <div>
                      <label className="prank-label">SCENE BACKDROP</label>
                      <div className="prank-backdrop-grid">
                        {PRANK_BACKDROP_CATALOG.map(bg => (
                          <button
                            key={bg.id}
                            type="button"
                            className={`prank-backdrop-card ${staging.backdrop === bg.id ? 'active' : ''}`}
                            onClick={() =>
                              updateActiveProject(p => ({
                                ...p,
                                staging: {
                                  ...(p.staging ?? DEFAULT_PRANK_STAGING),
                                  backdrop: bg.id as PrankStageBackdrop,
                                },
                              }))
                            }
                          >
                            <img src={bg.imageUrl} alt={bg.label} />
                            <span>{bg.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {staging.mode === 'pov-hand' && (
                      <div>
                        <label className="prank-label">HAND SKIN TONE</label>
                        <div className="prank-swatch-row">
                          {PRANK_HAND_SKIN_TONES.map(tone => (
                            <button
                              key={tone.id}
                              type="button"
                              className={`prank-swatch-btn ${staging.skinTone === tone.id ? 'active' : ''}`}
                              onClick={() =>
                                updateActiveProject(p => ({
                                  ...p,
                                  staging: {
                                    ...(p.staging ?? DEFAULT_PRANK_STAGING),
                                    skinTone: tone.id as PrankHandSkinTone,
                                  },
                                }))
                              }
                            >
                              <span className="prank-swatch-dot" style={{ background: tone.base }} />
                              <span>{tone.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="prank-label">HANDHELD CAMERA MOTION</label>
                      <div className="prank-seg-grid cols-3">
                        {(['off', 'subtle', 'natural'] as PrankHandMotion[]).map(level => (
                          <button
                            key={level}
                            type="button"
                            className={`prank-seg-btn ${staging.handMotion === level ? 'active' : ''}`}
                            onClick={() =>
                              updateActiveProject(p => ({
                                ...p,
                                staging: { ...(p.staging ?? DEFAULT_PRANK_STAGING), handMotion: level },
                              }))
                            }
                          >
                            <strong>{level === 'off' ? 'Static' : level === 'subtle' ? 'Subtle' : 'Natural'}</strong>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <label className="prank-checkbox-row compact">
                  <input
                    type="checkbox"
                    checked={staging.twistZoom}
                    onChange={e =>
                      updateActiveProject(p => ({
                        ...p,
                        staging: { ...(p.staging ?? DEFAULT_PRANK_STAGING), twistZoom: e.target.checked },
                      }))
                    }
                  />
                  <span>Dynamic camera punch-in on shock twists &amp; SFX</span>
                </label>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>CHAT MESSAGE TEXT SIZE</span>
                </div>
                <div className="prank-seg-grid cols-2">
                  {PRANK_FONT_SIZE_CATALOG.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`prank-seg-btn stacked ${realism.messageFontSize === preset.id ? 'active' : ''}`}
                      onClick={() =>
                        updateActiveProject(p => ({
                          ...p,
                          realism: {
                            ...(p.realism ?? DEFAULT_PRANK_REALISM),
                            messageFontSize: preset.id as PrankMessageFontSize,
                          },
                        }))
                      }
                    >
                      <strong>
                        {preset.label} · {preset.px}px
                      </strong>
                      <span>{preset.shortDesc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>DRAMATIC ENDING</span>
                  {compiled.endingWindow && (
                    <button
                      type="button"
                      className="prank-mini-btn accent"
                      onClick={() => {
                        if (!compiled.endingWindow) return;
                        startPlayback(Math.max(0, compiled.endingWindow.startMs - 500));
                      }}
                    >
                      <Film size={12} /> Preview Ending
                    </button>
                  )}
                </div>

                <div className="prank-seg-grid cols-2">
                  {PRANK_ENDING_CATALOG.map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`prank-seg-btn stacked ${ending.type === opt.id ? 'active' : ''}`}
                      onClick={() =>
                        updateActiveProject(p => ({
                          ...p,
                          ending: { ...(p.ending ?? DEFAULT_PRANK_ENDING), type: opt.id as PrankEndingType },
                        }))
                      }
                    >
                      <strong>{opt.label}</strong>
                      <span>{opt.shortDesc}</span>
                    </button>
                  ))}
                </div>

                {ending.type === 'incoming-call' && (
                  <div className="prank-field-grid">
                    <div>
                      <label className="prank-label">CALLER NAME</label>
                      <input
                        className="prank-input"
                        placeholder={activeProject.contact.name}
                        value={ending.callerName}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            ending: { ...(p.ending ?? DEFAULT_PRANK_ENDING), callerName: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="prank-label">CALL LABEL</label>
                      <input
                        className="prank-input"
                        placeholder="mobile"
                        value={ending.callerSubtitle}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            ending: { ...(p.ending ?? DEFAULT_PRANK_ENDING), callerSubtitle: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                )}

                {ending.type === 'part-2-card' && (
                  <>
                    <div className="prank-field">
                      <label className="prank-label">CLIFFHANGER HEADLINE</label>
                      <input
                        className="prank-input"
                        value={ending.cliffhangerText}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            ending: { ...(p.ending ?? DEFAULT_PRANK_ENDING), cliffhangerText: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="prank-field">
                      <label className="prank-label">SUBTITLE / COMMENT PROMPT</label>
                      <input
                        className="prank-input"
                        value={ending.cliffhangerSubtext}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            ending: { ...(p.ending ?? DEFAULT_PRANK_ENDING), cliffhangerSubtext: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </>
                )}

                {ending.type !== 'none' && (
                  <div className="prank-slider-row">
                    <label className="prank-label">
                      ENDING DURATION ({(ending.durationMs / 1000).toFixed(1)}s)
                    </label>
                    <input
                      type="range"
                      min={1800}
                      max={6000}
                      step={200}
                      value={ending.durationMs}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          ending: { ...(p.ending ?? DEFAULT_PRANK_ENDING), durationMs: Number(e.target.value) },
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          )}
          {leftTab === 'create' && (
            <div className="prank-ai-pane">
              {/* Manual Start (Always works with zero API key) */}
              <div className="prank-manual-hero">
                <div className="prank-block-head">
                  <span>MANUAL BUILD · NO API KEY NEEDED</span>
                </div>
                <p className="prank-muted-hint">
                  Create either viral 9:16 prank format from scratch using your own texts, camera-roll photos, iOS keyboard typing, Tapbacks, and built-in Sound &amp; FX presets.
                </p>
                <div className="prank-manual-grid">
                  <button
                    type="button"
                    className="prank-manual-btn"
                    onClick={() => handleCreateManualBlank('ios-keyboard')}
                  >
                    <Plus size={15} />
                    <div>
                      <strong>New Format A</strong>
                      <span>iOS Keyboard + Recents Picker</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="prank-manual-btn"
                    onClick={() => handleCreateManualBlank('overlay-bg')}
                  >
                    <Plus size={15} />
                    <div>
                      <strong>New Format B</strong>
                      <span>Dimmed Scene Overlay</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* AI Director */}
              <form className="prank-prompt-form prank-section-block" onSubmit={handleGenerateWithAi}>
                <div className="prank-block-head">
                  <span>AI PROMPT DIRECTOR (OPTIONAL)</span>
                </div>

                {aiAvailable === false && (
                  <div className="prank-info-box">
                    No server Gemini API key detected — AI generation is paused, while Manual Build, Script, Photos, Sound &amp; FX, and 9:16 MP4 Export all work 100% locally.
                  </div>
                )}

                <label className="prank-label" htmlFor="prank-prompt-box">
                  PRANK VIDEO PROMPT
                </label>
                <textarea
                  id="prank-prompt-box"
                  className="prank-textarea"
                  rows={3}
                  value={promptInput}
                  onChange={e => setPromptInput(e.target.value)}
                  placeholder="Describe the prank story, who you are texting, and how the photos escalate…"
                />

                <div className="prank-field-grid">
                  <div>
                    <label className="prank-label" htmlFor="prank-format-select">
                      REEL FORMAT
                    </label>
                    <select
                      id="prank-format-select"
                      className="prank-select"
                      value={targetFormat}
                      onChange={e => setTargetFormat(e.target.value as PrankReelFormat)}
                    >
                      <option value="ios-keyboard">Format A · iOS Keyboard &amp; Picker</option>
                      <option value="overlay-bg">Format B · Dimmed Scene Overlay</option>
                    </select>
                  </div>
                  <div>
                    <label className="prank-label" htmlFor="prank-mood-select">
                      MUSIC SCORE
                    </label>
                    <select
                      id="prank-mood-select"
                      className="prank-select"
                      value={targetMood}
                      onChange={e => setTargetMood(e.target.value as PrankMusicMood)}
                    >
                      {PRANK_MUSIC_CATALOG.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="prank-checkbox-row">
                  <input
                    type="checkbox"
                    checked={includeNotification}
                    onChange={e => setIncludeNotification(e.target.checked)}
                  />
                  <span>Include mid-story floating iOS push notification banner</span>
                </label>

                <button
                  type="submit"
                  className="prank-btn-primary"
                  disabled={aiBusy || aiAvailable === false}
                >
                  {aiBusy ? (
                    <>
                      <Loader2 size={16} className="prank-spin" /> Generating Complete Reel…
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} /> Generate Complete 9:16 Reel
                    </>
                  )}
                </button>

                {aiBusy && aiProgress && (
                  <div className="prank-generation-progress" role="status" aria-live="polite">
                    <div className="prank-generation-progress-head"><strong>{aiProgress.label}</strong><span>{aiProgress.percent}%</span></div>
                    <div className="prank-generation-progress-track"><div style={{ width: `${aiProgress.percent}%` }} /></div>
                    <div className="prank-generation-progress-meta"><span>{aiProgress.completedPhotos !== undefined && aiProgress.totalPhotos !== undefined ? `Scenes: ${aiProgress.completedPhotos} of ${aiProgress.totalPhotos}` : 'Gemini is processing your request'}</span><span>Elapsed {Math.floor(aiElapsedSeconds / 60)}:{String(aiElapsedSeconds % 60).padStart(2, '0')}</span></div>
                    {Date.now() - aiProgress.updatedAt > 30000 && <p className="prank-generation-stale">No progress update for a while. The request is still running; waiting for Gemini or a fallback model.</p>}
                  </div>
                )}
                {!aiBusy && aiStatus && <div className="prank-status-box">{aiStatus}</div>}
                {aiError && (
                  <div className="prank-error-box" role="alert">
                    {aiError}
                  </div>
                )}
              </form>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>REFERENCE STARTER REELS</span>
                </div>
                <p className="prank-muted-hint">Ten ready-to-edit stories. Scene images are placeholders for now — replace each one in the Photos tab when your visuals are ready.</p>
                <div className="prank-starter-grid">
                  {VIRAL_STARTER_CATALOG.map((starter, index) => (
                    <button key={starter.id} type="button" className={"prank-starter-card " + (activeProject.id.startsWith(starter.id) ? "active" : "")} onClick={() => handleLoadStarter(starter.id)}>
                      <img src="/assets/prank-studio/starter-visual-placeholder.svg" alt="" />
                      <div>
                        <strong>{String(index + 1).padStart(2, "0")}. {starter.title}</strong>
                        <span>{starter.format === "ios-keyboard" ? "Format A · Keyboard + Recents" : "Format B · Scene Overlay"}</span>
                        <small>{starter.hook}</small>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>QUICK STORY IDEAS</span>
                </div>
                <div className="prank-idea-list">
                  {PRANK_PROMPT_IDEAS.map(idea => (
                    <button
                      key={idea.label}
                      type="button"
                      className="prank-idea-btn"
                      onClick={() => {
                        setPromptInput(idea.prompt);
                        setTargetFormat(idea.format);
                      }}
                    >
                      <span>{idea.label}</span>
                      <small>{idea.format === 'ios-keyboard' ? 'Format A' : 'Format B'}</small>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {leftTab === 'script' && (
            <div className="prank-script-pane">
              <div className="prank-section-block first">
                <div className="prank-block-head">
                  <span>PROJECT, FORMAT &amp; HOOK</span>
                </div>

                <div className="prank-field">
                  <label className="prank-label">PROJECT TITLE</label>
                  <input
                    className="prank-input"
                    value={activeProject.title}
                    onChange={e => updateActiveProject(p => ({ ...p, title: e.target.value }))}
                  />
                </div>

                <div className="prank-field-grid">
                  <div>
                    <label className="prank-label">DISPLAY FORMAT</label>
                    <select
                      className="prank-select"
                      value={activeProject.format}
                      onChange={e =>
                        updateActiveProject(p => ({ ...p, format: e.target.value as PrankReelFormat }))
                      }
                    >
                      <option value="ios-keyboard">Format A · iOS Keyboard</option>
                      <option value="overlay-bg">Format B · Overlay BG</option>
                    </select>
                  </div>
                  <div>
                    <label className="prank-label">TYPING CADENCE</label>
                    <select
                      className="prank-select"
                      value={activeProject.typingSpeed}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          typingSpeed: e.target.value as PrankTypingSpeed,
                        }))
                      }
                    >
                      <option value="fast">Fast (Viral Snappy)</option>
                      <option value="natural">Natural iOS</option>
                      <option value="dramatic">Dramatic Pauses</option>
                    </select>
                  </div>
                </div>

                <label className="prank-checkbox-row">
                  <input
                    type="checkbox"
                    checked={activeProject.hook.enabled}
                    onChange={e =>
                      updateActiveProject(p => ({
                        ...p,
                        hook: { ...p.hook, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>Cold-open hook montage</span>
                </label>

                {activeProject.hook.enabled && (
                  <>
                    <div className="prank-field">
                      <label className="prank-label">HOOK CAPTION OVERLAY</label>
                      <input
                        className="prank-input"
                        value={activeProject.hook.caption}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            hook: { ...p.hook, caption: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="prank-slider-row">
                      <label className="prank-label">
                        HOOK CLIP SPEED ({(activeProject.hook.clipDurationMs / 1000).toFixed(2)}s / clip)
                      </label>
                      <input
                        type="range"
                        min={450}
                        max={2200}
                        step={50}
                        value={activeProject.hook.clipDurationMs}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            hook: { ...p.hook, clipDurationMs: Number(e.target.value) },
                          }))
                        }
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>CONTACT HEADER</span>
                </div>

                <div className="prank-field-grid">
                  <div>
                    <label className="prank-label">CONTACT NAME</label>
                    <input
                      className="prank-input"
                      value={activeProject.contact.name}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          contact: {
                            ...p.contact,
                            name: e.target.value,
                            avatarInitials: (e.target.value.trim()[0] || 'C').toUpperCase(),
                          },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="prank-label">SUBTITLE (OPTIONAL)</label>
                    <input
                      className="prank-input"
                      placeholder="e.g. Texas 🇺🇸"
                      value={activeProject.contact.subtitle ?? ''}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          contact: { ...p.contact, subtitle: e.target.value || undefined },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="prank-field-grid">
                  <div>
                    <label className="prank-label">START CLOCK</label>
                    <input
                      className="prank-input"
                      placeholder="11:53"
                      value={activeProject.contact.startTime}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          contact: { ...p.contact, startTime: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="prank-label">UNREAD BADGE</label>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      className="prank-input"
                      placeholder="None"
                      value={activeProject.contact.unreadBadge ?? ''}
                      onChange={e => {
                        const raw = e.target.value.trim();
                        const parsed = raw === '' ? undefined : Math.max(0, Math.min(999, Number(raw)));
                        updateActiveProject(p => ({
                          ...p,
                          contact: {
                            ...p.contact,
                            unreadBadge: parsed && parsed > 0 ? parsed : undefined,
                          },
                        }));
                      }}
                    />
                  </div>
                </div>

                <div className="prank-field-grid">
                  <div>
                    <label className="prank-label">THREAD TIMESTAMP</label>
                    <input
                      className="prank-input"
                      value={activeProject.contact.threadTimestamp}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          contact: { ...p.contact, threadTimestamp: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="prank-label">AVATAR &amp; COLOR</label>
                    <div className="prank-avatar-row">
                      <label className="prank-upload-inline compact">
                        <Upload size={13} /> Upload
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={e => void handleUploadAvatar(e.target.files?.[0] ?? null)}
                        />
                      </label>
                      {activeProject.contact.avatarUrl && (
                        <button
                          type="button"
                          className="prank-icon-sm"
                          title="Remove avatar image"
                          aria-label="Remove avatar image"
                          onClick={() =>
                            updateActiveProject(p => ({
                              ...p,
                              contact: { ...p.contact, avatarUrl: undefined },
                            }))
                          }
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <input
                        type="color"
                        aria-label="Fallback avatar color"
                        className="prank-color-input"
                        value={activeProject.contact.avatarColor}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            contact: { ...p.contact, avatarColor: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>IPHONE REALISM DETAILS</span>
                </div>
                <div className="prank-realism-checks">
                  <label className="prank-checkbox-row compact">
                    <input
                      type="checkbox"
                      checked={realism.showDynamicIsland}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          realism: { ...(p.realism ?? DEFAULT_PRANK_REALISM), showDynamicIsland: e.target.checked },
                        }))
                      }
                    />
                    <span>Dynamic Island pill</span>
                  </label>
                  <label className="prank-checkbox-row compact">
                    <input
                      type="checkbox"
                      checked={realism.showReadReceipts}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          realism: { ...(p.realism ?? DEFAULT_PRANK_REALISM), showReadReceipts: e.target.checked },
                        }))
                      }
                    />
                    <span>Delivered / Read receipts</span>
                  </label>
                  <label className="prank-checkbox-row compact">
                    <input
                      type="checkbox"
                      checked={realism.impactShake}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          realism: { ...(p.realism ?? DEFAULT_PRANK_REALISM), impactShake: e.target.checked },
                        }))
                      }
                    />
                    <span>Shock micro-shake on impact SFX</span>
                  </label>
                </div>

                <div className="prank-field-grid">
                  <div>
                    <label className="prank-label">NETWORK SIGNAL</label>
                    <select
                      className="prank-select"
                      value={realism.carrierLabel}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          realism: {
                            ...(p.realism ?? DEFAULT_PRANK_REALISM),
                            carrierLabel: e.target.value as '5G' | 'LTE' | 'Wi-Fi',
                          },
                        }))
                      }
                    >
                      <option value="5G">5G</option>
                      <option value="LTE">LTE</option>
                      <option value="Wi-Fi">Wi-Fi</option>
                    </select>
                  </div>
                  <div className="prank-slider-row">
                    <div className="prank-battery-head">
                      <label className="prank-label">BATTERY ({realism.batteryPercent}%)</label>
                      <button
                        type="button"
                        className="prank-link-btn"
                        onClick={() =>
                          updateActiveProject(p => ({
                            ...p,
                            realism: { ...(p.realism ?? DEFAULT_PRANK_REALISM), batteryPercent: 14 },
                          }))
                        }
                      >
                        14% Low
                      </button>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      step={1}
                      value={realism.batteryPercent}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          realism: {
                            ...(p.realism ?? DEFAULT_PRANK_REALISM),
                            batteryPercent: Number(e.target.value),
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>CONVERSATION BEATS</span>
                </div>
                <div className="prank-add-row">
                  <button type="button" className="prank-mini-btn" onClick={() => addBeat('text', 'me')}>
                    <Plus size={12} /> My Text
                  </button>
                  <button type="button" className="prank-mini-btn" onClick={() => addBeat('text', 'them')}>
                    <Plus size={12} /> Reply
                  </button>
                  <button type="button" className="prank-mini-btn" onClick={() => addBeat('photo', 'me')}>
                    <ImageIcon size={12} /> My Photo
                  </button>
                  <button type="button" className="prank-mini-btn" onClick={() => addBeat('photo', 'them')}>
                    <ImageIcon size={12} /> Their Photo
                  </button>
                  <button type="button" className="prank-mini-btn" onClick={() => addBeat('notification', 'notification')}>
                    <Bell size={12} /> Alert
                  </button>
                  <button type="button" className="prank-mini-btn" onClick={() => addBeat('clear-screen', 'me')}>
                    <Eraser size={12} /> Clear
                  </button>
                </div>

                <div className="prank-beat-list">
                  {activeProject.beats.map((beat, idx) => (
                    <div key={beat.id} className={`prank-beat-card sender-${beat.sender}`}>
                      <div className="prank-beat-top">
                        <span className="prank-beat-index">#{idx + 1}</span>
                        <select
                          className="prank-beat-select"
                          value={`${beat.sender}:${beat.kind}`}
                          onChange={e => {
                            const [sender, kind] = e.target.value.split(':') as [
                              PrankBeat['sender'],
                              PrankBeat['kind'],
                            ];
                            updateBeat(beat.id, {
                              sender,
                              kind,
                              photoId: kind === 'photo' ? beat.photoId || activeProject.photos[0]?.id : undefined,
                            });
                          }}
                        >
                          <option value="me:text">Me · Typed Text</option>
                          <option value="me:photo">Me · Photo Pick &amp; Send</option>
                          <option value="them:text">Contact · Reply</option>
                          <option value="them:photo">Contact · Photo Reply</option>
                          <option value="notification:notification">iOS Notification Banner</option>
                          <option value="me:clear-screen">Clear Screen Batch</option>
                        </select>

                        <div className="prank-beat-actions">
                          <button
                            type="button"
                            title="Jump preview to this beat"
                            aria-label="Jump preview to this beat"
                            onClick={() => jumpToBeat(beat.id)}
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            title="Duplicate beat"
                            aria-label="Duplicate beat"
                            onClick={() => duplicateBeat(idx)}
                          >
                            <Copy size={12} />
                          </button>
                          <button type="button" aria-label="Move up" onClick={() => moveBeat(idx, -1)}>
                            <ArrowUp size={13} />
                          </button>
                          <button type="button" aria-label="Move down" onClick={() => moveBeat(idx, 1)}>
                            <ArrowDown size={13} />
                          </button>
                          <button type="button" aria-label="Delete beat" onClick={() => deleteBeat(beat.id)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {beat.kind === 'text' && (
                        <textarea
                          className="prank-beat-input"
                          rows={2}
                          value={beat.text ?? ''}
                          onChange={e => updateBeat(beat.id, { text: e.target.value })}
                        />
                      )}

                      {beat.kind === 'photo' && (
                        <select
                          className="prank-select"
                          value={beat.photoId ?? ''}
                          onChange={e => updateBeat(beat.id, { photoId: e.target.value })}
                        >
                          {activeProject.photos.map(ph => (
                            <option key={ph.id} value={ph.id}>
                              {ph.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {beat.kind === 'notification' && (
                        <div className="prank-field-grid">
                          <input
                            className="prank-input"
                            placeholder="App / Title"
                            value={beat.notificationTitle ?? ''}
                            onChange={e =>
                              updateBeat(beat.id, {
                                notificationApp: e.target.value,
                                notificationTitle: e.target.value,
                              })
                            }
                          />
                          <input
                            className="prank-input"
                            placeholder="Message body"
                            value={beat.notificationSubtitle ?? ''}
                            onChange={e => updateBeat(beat.id, { notificationSubtitle: e.target.value })}
                          />
                        </div>
                      )}

                      {beat.kind === 'clear-screen' && (
                        <div className="prank-clear-note">
                          Clears previous bubbles for the next Format B overlay batch.
                        </div>
                      )}

                      {/* FX, Tapback Reaction & Timing controls */}
                      <div className="prank-beat-meta-row">
                        <div className="prank-sfx-inline">
                          <select
                            className="prank-beat-select"
                            aria-label="Sound effect"
                            value={beat.sfx}
                            onChange={e => updateBeat(beat.id, { sfx: e.target.value as PrankSfxCue })}
                          >
                            {PRANK_SFX_CATALOG.map(cue => (
                              <option key={cue.id} value={cue.id}>
                                {cue.label}
                              </option>
                            ))}
                          </select>
                          {beat.sfx !== 'none' && (
                            <button
                              type="button"
                              className="prank-sfx-play"
                              title={`Preview ${beat.sfx}`}
                              aria-label={`Preview ${beat.sfx}`}
                              onClick={() => auditionPrankSfx(beat.sfx as Exclude<PrankSfxCue, 'none'>, activeProject.audio.sfxVolume)}
                            >
                              <Volume2 size={12} />
                            </button>
                          )}
                        </div>

                        {(beat.kind === 'text' || beat.kind === 'photo') && (
                          <select
                            className="prank-beat-select"
                            aria-label="iOS Tapback reaction"
                            value={beat.reaction ?? 'none'}
                            onChange={e => updateBeat(beat.id, { reaction: e.target.value as PrankReaction })}
                          >
                            {REACTION_OPTIONS.map(opt => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div className="prank-timing-row">
                        <label>
                          <span>Pause ms</span>
                          <input
                            type="number"
                            min={100}
                            max={6000}
                            step={50}
                            value={beat.pauseAfterMs}
                            onChange={e =>
                              updateBeat(beat.id, {
                                pauseAfterMs: Math.max(100, Math.min(6000, Number(e.target.value) || 600)),
                              })
                            }
                          />
                        </label>
                        {beat.sender === 'them' && (
                          <label>
                            <span>Typing ms</span>
                            <input
                              type="number"
                              min={200}
                              max={6000}
                              step={50}
                              value={beat.typingMs ?? 900}
                              onChange={e =>
                                updateBeat(beat.id, {
                                  typingMs: Math.max(200, Math.min(6000, Number(e.target.value) || 900)),
                                })
                              }
                            />
                          </label>
                        )}
                        <label>
                          <span>Clock +m</span>
                          <input
                            type="number"
                            min={0}
                            max={15}
                            value={beat.clockDeltaMin}
                            onChange={e =>
                              updateBeat(beat.id, {
                                clockDeltaMin: Math.max(0, Math.min(15, Number(e.target.value) || 0)),
                              })
                            }
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {leftTab === 'photos' && (
            <div className="prank-photos-pane">
              <div className="prank-block-head">
                <span>ESCALATING STORY PHOTOS</span>
                <button
                  type="button"
                  className="prank-mini-btn"
                  onClick={() => {
                    const id = `photo-${Date.now()}`;
                    updateActiveProject(p => ({
                      ...p,
                      photos: [
                        ...p.photos,
                        {
                          id,
                          label: `Escalation step ${p.photos.length + 1}`,
                          captionPrompt: 'Funny escalating prank scene',
                          imageUrl: '/assets/prank-studio/painter-step2.jpg',
                          aspectRatio: p.format === 'overlay-bg' ? '9:16' : '3:4',
                        },
                      ],
                    }));
                  }}
                >
                  <Plus size={12} /> Add Slot
                </button>
              </div>
              <p className="prank-muted-hint">
                Upload your own camera-roll snapshots directly — no AI needed. Photos appear in the iOS Recents picker, chat bubbles, and cold-open hook montage.
              </p>

              <div className="prank-photo-grid">
                {activeProject.photos.map((photo, idx) => {
                  const inHook = activeProject.hook.photoIds.includes(photo.id);
                  const isBg = activeProject.backgroundPhotoId === photo.id;
                  return (
                    <div key={photo.id} className="prank-photo-card">
                      <div className="prank-photo-thumb">
                        <img src={photo.imageUrl} alt={photo.label} />
                        <span className="prank-photo-step">Step {idx + 1}</span>
                        {activeProject.photos.length > 1 && (
                          <button
                            type="button"
                            className="prank-photo-del"
                            title="Delete photo slot"
                            aria-label="Delete photo slot"
                            onClick={() => handleDeletePhoto(photo.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                      <input
                        className="prank-input"
                        value={photo.label}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            photos: p.photos.map(ph =>
                              ph.id === photo.id ? { ...ph, label: e.target.value } : ph,
                            ),
                          }))
                        }
                      />
                      <div className={`prank-photo-actions ${aiAvailable === false ? 'single' : ''}`}>
                        <label className="prank-mini-btn">
                          <Upload size={12} /> Upload
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={e => void handleUploadPhoto(photo.id, e.target.files?.[0] ?? null)}
                          />
                        </label>
                        {aiAvailable !== false && (
                          <button
                            type="button"
                            className="prank-mini-btn"
                            disabled={regeneratingPhotoId === photo.id}
                            onClick={() => void handleRegenerateVisual(photo.id)}
                          >
                            {regeneratingPhotoId === photo.id ? (
                              <Loader2 size={12} className="prank-spin" />
                            ) : (
                              <RefreshCw size={12} />
                            )}{' '}
                            AI Art
                          </button>
                        )}
                      </div>
                      {activeProject.format === 'overlay-bg' && (
                        <button
                          type="button"
                          className={`prank-mini-btn full ${isBg ? 'active' : ''}`}
                          onClick={() => updateActiveProject(p => ({ ...p, backgroundPhotoId: photo.id }))}
                        >
                          {isBg ? 'Active Overlay BG' : 'Set as Overlay BG'}
                        </button>
                      )}
                      <label className="prank-checkbox-row compact">
                        <input
                          type="checkbox"
                          checked={inHook}
                          onChange={e => {
                            updateActiveProject(p => {
                              const nextIds = e.target.checked
                                ? [...p.hook.photoIds, photo.id]
                                : p.hook.photoIds.filter(id => id !== photo.id);
                              return { ...p, hook: { ...p.hook, photoIds: nextIds } };
                            });
                          }}
                        />
                        <span>Include in Hook Montage</span>
                      </label>
                    </div>
                  );
                })}
              </div>

              {/* Decoy Camera Roll Photos for Format A Recents Picker */}
              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>DECOY CAMERA ROLL (IOS RECENTS DRAWER)</span>
                </div>
                <p className="prank-muted-hint">
                  These extra photos sit beside your prank shots inside the iOS Recents picker drawer for authentic camera-roll realism.
                </p>
                <div className="prank-decoy-grid">
                  {activeProject.decoyPhotos.map(decoy => (
                    <div key={decoy.id} className="prank-decoy-card">
                      <img src={decoy.imageUrl} alt={decoy.label} />
                      <label className="prank-mini-btn full">
                        <Upload size={11} /> Swap
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={e => void handleUploadDecoyPhoto(decoy.id, e.target.files?.[0] ?? null)}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {leftTab === 'sound' && (
            <div className="prank-sound-pane">
              <div className="prank-section-block first">
                <div className="prank-block-head">
                  <span>AI VOICEOVER NARRATION (GEMINI TTS)</span>
                </div>
                <p className="prank-muted-hint">
                  Narrate the opening hook or full conversation with distinct voices and automatic background music ducking in live preview and MP4 export.
                </p>

                <label className="prank-checkbox-row compact">
                  <input
                    type="checkbox"
                    checked={voiceover.enabled}
                    onChange={e =>
                      updateActiveProject(p => ({
                        ...p,
                        voiceover: { ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER), enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>Enable Voiceover Track ({voiceover.clips.length} clip{voiceover.clips.length === 1 ? '' : 's'} synced)</span>
                </label>

                <div className="prank-seg-grid cols-2">
                  {([
                    { id: 'hook-only', label: 'Hook Only' },
                    { id: 'all-messages', label: 'Hook + All Texts' },
                  ] as const).map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`prank-seg-btn ${voiceover.scope === opt.id ? 'active' : ''}`}
                      onClick={() =>
                        updateActiveProject(p => ({
                          ...p,
                          voiceover: {
                            ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER),
                            scope: opt.id as PrankVoiceoverScope,
                          },
                        }))
                      }
                    >
                      <strong>{opt.label}</strong>
                    </button>
                  ))}
                </div>

                <div className="prank-field-grid">
                  <div>
                    <label className="prank-label">HOOK NARRATOR</label>
                    <select
                      className="prank-select"
                      value={voiceover.narratorVoice}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          voiceover: {
                            ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER),
                            narratorVoice: e.target.value as PrankVoiceoverVoice,
                          },
                        }))
                      }
                    >
                      {PRANK_VOICEOVER_VOICES.map(v => (
                        <option key={v.id} value={v.id}>
                          {v.label} · {v.tone}
                        </option>
                      ))}
                    </select>
                  </div>
                  {voiceover.scope === 'all-messages' && (
                    <div>
                      <label className="prank-label">MY VOICE (BLUE)</label>
                      <select
                        className="prank-select"
                        value={voiceover.senderVoice}
                        onChange={e =>
                          updateActiveProject(p => ({
                            ...p,
                            voiceover: {
                              ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER),
                              senderVoice: e.target.value as PrankVoiceoverVoice,
                            },
                          }))
                        }
                      >
                        {PRANK_VOICEOVER_VOICES.map(v => (
                          <option key={v.id} value={v.id}>
                            {v.label} · {v.tone}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {voiceover.scope === 'all-messages' && (
                  <div className="prank-field">
                    <label className="prank-label">CONTACT VOICE (GRAY)</label>
                    <select
                      className="prank-select"
                      value={voiceover.contactVoice}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          voiceover: {
                            ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER),
                            contactVoice: e.target.value as PrankVoiceoverVoice,
                          },
                        }))
                      }
                    >
                      {PRANK_VOICEOVER_VOICES.map(v => (
                        <option key={v.id} value={v.id}>
                          {v.label} · {v.tone}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="prank-field-grid">
                  <div className="prank-slider-row">
                    <label className="prank-label">VOICE VOL ({Math.round(voiceover.volume * 100)}%)</label>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={Math.round(voiceover.volume * 100)}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          voiceover: {
                            ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER),
                            volume: Number(e.target.value) / 100,
                          },
                        }))
                      }
                    />
                  </div>
                  <div className="prank-slider-row">
                    <label className="prank-label">MUSIC DUCK ({Math.round(voiceover.duckMusicLevel * 100)}%)</label>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={Math.round(voiceover.duckMusicLevel * 100)}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          voiceover: {
                            ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER),
                            duckMusicLevel: Number(e.target.value) / 100,
                          },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="prank-vo-actions">
                  <button
                    type="button"
                    className="prank-btn-primary"
                    disabled={voBusy || aiAvailable === false}
                    onClick={() => void handleGenerateVoiceover()}
                  >
                    {voBusy ? (
                      <>
                        <Loader2 size={15} className="prank-spin" /> Synthesizing Voice…
                      </>
                    ) : (
                      <>
                        <Mic size={15} /> {voiceover.clips.length > 0 ? 'Update Voiceover' : 'Generate Voiceover'}
                      </>
                    )}
                  </button>
                  {voiceover.clips.length > 0 && (
                    <button
                      type="button"
                      className="prank-btn-secondary"
                      disabled={voBusy}
                      onClick={() => {
                        updateActiveProject(p => ({
                          ...p,
                          voiceover: { ...(p.voiceover ?? DEFAULT_PRANK_VOICEOVER), enabled: false, clips: [] },
                        }));
                        setVoStatus('Cleared generated voiceover clips.');
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {voStatus && <div className="prank-status-box">{voStatus}</div>}
                {voError && (
                  <div className="prank-error-box" role="alert">
                    {voError}
                  </div>
                )}
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>READY-TO-GO SOUND &amp; FX PRESET PACKS</span>
                </div>
                <p className="prank-muted-hint">
                  One-click studio audio mixes synthesized locally for both live preview and 48kHz stereo MP4 export.
                </p>

                {soundBanner && <div className="prank-status-box">{soundBanner}</div>}

                <div className="prank-preset-list">
                  {PRANK_SOUND_FX_PRESETS.map(preset => {
                    const isActive = matchedPreset?.id === preset.id;
                    return (
                      <div key={preset.id} className={`prank-preset-card ${isActive ? 'active' : ''}`}>
                        <div className="prank-preset-top">
                          <div>
                            <strong>{preset.name}</strong>
                            <p>{preset.description}</p>
                          </div>
                        </div>
                        <div className="prank-preset-actions">
                          <button
                            type="button"
                            className="prank-mini-btn"
                            onClick={() => applySoundPreset(preset, false)}
                          >
                            Apply Mix
                          </button>
                          <button
                            type="button"
                            className="prank-mini-btn accent"
                            onClick={() => applySoundPreset(preset, true)}
                          >
                            <Wand2 size={12} /> Apply Mix + Auto-Tag Beats
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>BACKGROUND MUSIC SCORE</span>
                </div>
                <div className="prank-music-list">
                  {PRANK_MUSIC_CATALOG.map(track => {
                    const selected = activeProject.audio.musicMood === track.id;
                    return (
                      <div key={track.id} className={`prank-music-row ${selected ? 'active' : ''}`}>
                        <button
                          type="button"
                          className="prank-music-select"
                          onClick={() =>
                            updateActiveProject(p => ({
                              ...p,
                              audio: {
                                ...p.audio,
                                musicMood: track.id,
                                musicVolume: track.id === 'silent' ? 0 : Math.max(0.35, p.audio.musicVolume),
                              },
                            }))
                          }
                        >
                          <Music size={14} />
                          <div>
                            <strong>{track.label}</strong>
                            <span>{track.shortDesc}</span>
                          </div>
                        </button>
                        {track.id !== 'silent' && (
                          <button
                            type="button"
                            className="prank-icon-sm"
                            title={`Audition ${track.label}`}
                            aria-label={`Audition ${track.label}`}
                            onClick={() => auditionPrankMusic(track.id, Math.max(0.42, activeProject.audio.musicVolume))}
                          >
                            <Play size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>AUDIO MIXER &amp; IOS SOUND FX</span>
                </div>

                <div className="prank-slider-row">
                  <label className="prank-label">
                    MUSIC VOLUME ({Math.round(activeProject.audio.musicVolume * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={2}
                    value={Math.round(activeProject.audio.musicVolume * 100)}
                    onChange={e =>
                      updateActiveProject(p => ({
                        ...p,
                        audio: { ...p.audio, musicVolume: Number(e.target.value) / 100 },
                      }))
                    }
                  />
                </div>

                <div className="prank-slider-row">
                  <label className="prank-label">
                    SFX VOLUME ({Math.round(activeProject.audio.sfxVolume * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={2}
                    value={Math.round(activeProject.audio.sfxVolume * 100)}
                    onChange={e =>
                      updateActiveProject(p => ({
                        ...p,
                        audio: { ...p.audio, sfxVolume: Number(e.target.value) / 100 },
                      }))
                    }
                  />
                </div>

                <div className="prank-realism-checks">
                  <label className="prank-checkbox-row compact">
                    <input
                      type="checkbox"
                      checked={activeProject.audio.sfxEnabled}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          audio: { ...p.audio, sfxEnabled: e.target.checked },
                        }))
                      }
                    />
                    <span>Enable all Sound Effects</span>
                  </label>
                  <label className="prank-checkbox-row compact">
                    <input
                      type="checkbox"
                      checked={activeProject.audio.keyboardSfxEnabled ?? true}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          audio: { ...p.audio, keyboardSfxEnabled: e.target.checked },
                        }))
                      }
                    />
                    <span>iOS Keyboard Clicks &amp; Send Swooshes</span>
                  </label>
                  <label className="prank-checkbox-row compact">
                    <input
                      type="checkbox"
                      checked={realism.impactShake}
                      onChange={e =>
                        updateActiveProject(p => ({
                          ...p,
                          realism: { ...(p.realism ?? DEFAULT_PRANK_REALISM), impactShake: e.target.checked },
                        }))
                      }
                    />
                    <span>Screen Impact Micro-Shake on Boom/Crash SFX</span>
                  </label>
                </div>
              </div>

              <div className="prank-section-block">
                <div className="prank-block-head">
                  <span>VIRAL SFX SOUNDBOARD (CLICK TO AUDITION)</span>
                </div>
                <div className="prank-sfx-grid">
                  {PRANK_SFX_CATALOG.filter(cue => cue.id !== 'none').map(cue => (
                    <button
                      key={cue.id}
                      type="button"
                      className="prank-sfx-pad"
                      onClick={() =>
                        auditionPrankSfx(
                          cue.id as Exclude<PrankSfxCue, 'none'>,
                          Math.max(0.5, activeProject.audio.sfxVolume),
                        )
                      }
                    >
                      <Volume2 size={14} />
                      <div>
                        <strong>{cue.label}</strong>
                        <span>{cue.shortDesc}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Right / Center Stage: Dominant 9:16 Canvas Preview + Export */}
      <section className="prank-stage">
        <div className="prank-stage-topbar">
          <div className="prank-stage-meta">
            <Layers size={15} />
            <strong>{activeProject.title}</strong>
            <span className="prank-dim">
              9:16 · {PRANK_STAGING_MODE_CATALOG.find(m => m.id === staging.mode)?.label ?? 'POV Hand'} ·{' '}
              {PRANK_FONT_SIZE_CATALOG.find(f => f.id === realism.messageFontSize)?.px ?? 49}px ·{' '}
              {formatTimecode(compiled.totalDurationMs)}
            </span>
          </div>

          <div className="prank-export-controls">
            <select
              className="prank-select compact"
              aria-label="Export resolution"
              value={exportQuality}
              onChange={e => setExportQuality(e.target.value as PrankExportQuality)}
              disabled={exporting}
            >
              <option value="1080p">1080×1920 (Reels HD)</option>
              <option value="720p">720×1280 (Fast)</option>
            </select>

            {exporting ? (
              <button
                type="button"
                className="prank-btn-secondary"
                onClick={() => exportAbortRef.current?.abort()}
              >
                Cancel Export
              </button>
            ) : (
              <button
                type="button"
                className="prank-btn-export"
                onClick={() => void handleExportVideo()}
              >
                <Download size={15} /> Export 9:16 MP4
              </button>
            )}
          </div>
        </div>

        {exportProgress && exporting && (
          <div className="prank-export-bar" role="status">
            <div className="prank-export-bar-text">
              <span>{exportProgress.label}</span>
              <strong>{exportProgress.percent}%</strong>
            </div>
            <div className="prank-export-track">
              <div style={{ width: `${exportProgress.percent}%` }} />
            </div>
          </div>
        )}

        {exportError && (
          <div className="prank-error-box" role="alert">
            {exportError}
          </div>
        )}

        {lastExport && !exporting && (
          <div className="prank-export-done">
            <span>
              Exported <strong>{lastExport.result.filename}</strong> ({lastExport.result.width}×
              {lastExport.result.height} · {lastExport.result.format.toUpperCase()})
            </span>
            <a href={lastExport.url} download={lastExport.result.filename} className="prank-mini-btn">
              <Download size={13} /> Save Again
            </a>
          </div>
        )}

        <div className="prank-canvas-wrap">
          <div className={`prank-phone-bezel ${staging.mode !== 'fullscreen' ? 'is-stage-frame' : ''}`}>
            <canvas
              ref={canvasRef}
              width={1080}
              height={1920}
              className="prank-canvas"
              data-testid="prank-reel-canvas"
            />
          </div>
        </div>

        <div className="prank-transport">
          <button
            type="button"
            className="prank-play-btn"
            aria-label={playing ? 'Pause preview' : 'Play preview'}
            onClick={() => (playing ? stopPlayback() : startPlayback())}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>

          <button
            type="button"
            className="prank-icon-btn"
            aria-label="Restart from beginning"
            onClick={() => startPlayback(0)}
          >
            <RotateCcw size={16} />
          </button>

          <div className="prank-scrubber-wrap">
            <input
              type="range"
              min={0}
              max={compiled.totalDurationMs}
              step={16}
              value={Math.round(currentTimeMs)}
              aria-label="Reel timeline scrubber"
              className="prank-scrubber"
              onChange={e => {
                const nextMs = Number(e.target.value);
                stopPlayback();
                setCurrentTimeMs(nextMs);
              }}
            />
            <div className="prank-marker-track" aria-hidden="true">
              {beatMarkers.map((m, idx) => (
                <span
                  key={idx}
                  className={`prank-marker marker-${m.kind}`}
                  style={{ left: `${Math.min(99, Math.max(1, m.pct))}%` }}
                />
              ))}
            </div>
          </div>

          <span className="prank-timecode">
            {formatTimecode(currentTimeMs)} / {formatTimecode(compiled.totalDurationMs)}
          </span>

          <button
            type="button"
            className="prank-icon-btn"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              if (nextMuted) audioPlayerRef.current?.stop();
            }}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </section>
    </div>
  );
}
