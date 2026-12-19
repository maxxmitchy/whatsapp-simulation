import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import type { ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { validateSceneGraph } from '../../src/lib/motion/engine/sceneGraph';
import { validateCharacterContinuity } from '../../src/lib/motion/realism/characterContinuity';
import { evaluateLightingConsistency } from '../../src/lib/motion/realism/cinematographyEngine';

export type QaIssueCategory =
  | 'scene-completeness'
  | 'character-continuity'
  | 'scene-graph'
  | 'camera-framing'
  | 'lighting-consistency'
  | 'audio-sync'
  | 'media-integrity'
  | 'black-frames';

export interface QaReviewIssue {
  id: string;
  category: QaIssueCategory;
  severity: 'error' | 'warning';
  sceneId?: string;
  autoFixable: boolean;
  code: string;
  message: string;
  recommendedAction: string;
}

export interface RenderedMediaProbeSummary {
  fileSizeBytes: number;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  videoCodec: string;
  hasAudioStream: boolean;
  audioCodec?: string;
  blackFrameSpans: Array<{ startSec: number; endSec: number; durationSec: number }>;
}

export interface QaReviewReport {
  reviewedAt: string;
  projectId: string;
  passed: boolean;
  score: number; // 0..100
  issues: QaReviewIssue[];
  mediaProbe?: RenderedMediaProbeSummary;
}

/**
 * Independent pre-render / IR quality review checking scene completeness, scene graph integrity,
 * character continuity, camera framing bounds, lighting consistency, and audio timing sync.
 */
export function reviewProductionIr(ir: ProductionIr): QaReviewReport {
  const issues: QaReviewIssue[] = [];
  let seq = 1;
  const push = (item: Omit<QaReviewIssue, 'id'>) => {
    issues.push({ id: `qa-${seq++}`, ...item });
  };

  let totalDurationMs = 0;
  for (const scene of ir.scenes) {
    totalDurationMs += scene.durationMs;

    if (scene.modality !== 'audio-led' && scene.layers.length === 0) {
      push({
        category: 'scene-completeness',
        severity: 'error',
        sceneId: scene.id,
        autoFixable: true,
        code: 'EMPTY_VISUAL_SCENE',
        message: `Scene "${scene.name}" (${scene.id}) has zero visual layers for modality "${scene.modality}".`,
        recommendedAction: 'Inject a styled fallback backdrop/title layer or switch modality to audio-led.',
      });
    }

    const graphCheck = validateSceneGraph(scene.sceneGraph);
    for (const err of graphCheck.errors) {
      push({
        category: 'scene-graph',
        severity: 'error',
        sceneId: scene.id,
        autoFixable: err.includes('missing parent'),
        code: 'INVALID_SCENE_GRAPH',
        message: err,
        recommendedAction: 'Re-parent orphan nodes to root or break parent cycle.',
      });
    }

    if (scene.camera.fov < 18 || scene.camera.fov > 100 || scene.camera.zoom <= 0.1) {
      push({
        category: 'camera-framing',
        severity: 'error',
        sceneId: scene.id,
        autoFixable: true,
        code: 'CAMERA_FRAMING_OUT_OF_BOUNDS',
        message: `Scene "${scene.id}" camera parameters (fov=${scene.camera.fov}, zoom=${scene.camera.zoom}) are outside safe framing bounds.`,
        recommendedAction: 'Clamp camera FOV to [24, 85] and zoom to [0.5, 4.0].',
      });
    }
  }

  // Character continuity audit
  const charAudit = validateCharacterContinuity(ir);
  for (const chIssue of charAudit.issues) {
    push({
      category: 'character-continuity',
      severity: chIssue.severity,
      sceneId: chIssue.sceneId,
      autoFixable: chIssue.code === 'WARDROBE_DRIFT',
      code: chIssue.code,
      message: chIssue.message,
      recommendedAction:
        chIssue.code === 'WARDROBE_DRIFT'
          ? 'Lock character wardrobeOverride back to primaryOutfit across consecutive scenes.'
          : 'Human review required to supply missing reference images or valid entity links.',
    });
  }

  // Lighting exposure / color temperature consistency audit
  const lightAudit = evaluateLightingConsistency(ir.scenes);
  for (const warn of lightAudit.warnings) {
    push({
      category: 'lighting-consistency',
      severity: 'warning',
      autoFixable: true,
      code: 'LIGHTING_JUMP',
      message: warn,
      recommendedAction: 'Normalize exposure and colorTemperatureK smoothly across consecutive scenes.',
    });
  }

  // Audio sync bounds check
  for (const track of ir.audioTracks) {
    if (!track.muted && track.startMs > totalDurationMs) {
      push({
        category: 'audio-sync',
        severity: 'error',
        autoFixable: true,
        code: 'AUDIO_TRACK_BEYOND_TIMELINE',
        message: `Audio track "${track.name}" starts at ${track.startMs}ms, beyond total project duration (${totalDurationMs}ms).`,
        recommendedAction: 'Clamp audio track startMs/durationMs to fit within total project duration.',
      });
    }
  }

  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;
  const score = Math.max(0, 100 - errorCount * 22 - warningCount * 7);

  return {
    reviewedAt: new Date().toISOString(),
    projectId: ir.projectId,
    passed: errorCount === 0,
    score,
    issues,
  };
}

function runCommandCollect(bin: string, args: string[], timeoutMs = 25_000): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`PROCESS_TIMEOUT: ${bin}`));
    }, timeoutMs);
    child.stdout?.on('data', chunk => { stdout += String(chunk); });
    child.stderr?.on('data', chunk => { stderr += String(chunk); });
    child.once('error', err => { clearTimeout(timer); reject(err); });
    child.once('close', code => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

function parseFrameRate(raw?: string): number {
  if (!raw) return 0;
  const [n, d] = raw.split('/').map(Number);
  if (Number.isFinite(n) && Number.isFinite(d) && d > 0) return n / d;
  return Number(raw) || 0;
}

/**
 * Audits an actual rendered video file using real `ffprobe` and `ffmpeg` `blackdetect`
 * to verify container integrity, resolution, FPS, duration, audio stream presence, and black frames.
 */
export async function reviewRenderedMediaFile(
  filePath: string,
  expected: {
    projectId: string;
    width?: number;
    height?: number;
    minDurationSec?: number;
    maxDurationSec?: number;
    requireAudio?: boolean;
    maxAllowedBlackSpanSec?: number;
  },
): Promise<QaReviewReport> {
  const issues: QaReviewIssue[] = [];
  let seq = 1;
  const push = (item: Omit<QaReviewIssue, 'id'>) => {
    issues.push({ id: `media-qa-${seq++}`, ...item });
  };

  let fileSizeBytes = 0;
  try {
    const st = await stat(filePath);
    fileSizeBytes = st.size;
  } catch {
    push({
      category: 'media-integrity',
      severity: 'error',
      autoFixable: false,
      code: 'MEDIA_FILE_MISSING',
      message: `Rendered output file does not exist at "${filePath}".`,
      recommendedAction: 'Re-run export pipeline.',
    });
    return {
      reviewedAt: new Date().toISOString(),
      projectId: expected.projectId,
      passed: false,
      score: 0,
      issues,
    };
  }

  const ffprobe = process.env.FFPROBE_PATH ?? 'ffprobe';
  const probeRes = await runCommandCollect(ffprobe, [
    '-v', 'error',
    '-show_streams',
    '-show_format',
    '-print_format', 'json',
    filePath,
  ]);

  if (probeRes.code !== 0) {
    push({
      category: 'media-integrity',
      severity: 'error',
      autoFixable: false,
      code: 'CORRUPTED_MEDIA_CONTAINER',
      message: `ffprobe rejected media file: ${probeRes.stderr.slice(0, 240)}`,
      recommendedAction: 'Re-encode video container with clean moov atom and valid streams.',
    });
    return {
      reviewedAt: new Date().toISOString(),
      projectId: expected.projectId,
      passed: false,
      score: 0,
      issues,
    };
  }

  const parsed = JSON.parse(probeRes.stdout) as {
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      avg_frame_rate?: string;
      r_frame_rate?: string;
      duration?: string;
    }>;
    format?: { duration?: string };
  };

  const videoStream = parsed.streams?.find(s => s.codec_type === 'video');
  const audioStream = parsed.streams?.find(s => s.codec_type === 'audio');
  if (!videoStream) {
    push({
      category: 'media-integrity',
      severity: 'error',
      autoFixable: false,
      code: 'MISSING_VIDEO_STREAM',
      message: 'Rendered media file contains no video stream.',
      recommendedAction: 'Check renderer frame piping into FFmpeg.',
    });
  }

  const width = videoStream?.width ?? 0;
  const height = videoStream?.height ?? 0;
  const fps = parseFrameRate(videoStream?.avg_frame_rate || videoStream?.r_frame_rate);
  const durationSec = Number(parsed.format?.duration ?? videoStream?.duration ?? 0) || 0;

  if (expected.width && width !== expected.width) {
    push({
      category: 'media-integrity',
      severity: 'error',
      autoFixable: false,
      code: 'RESOLUTION_MISMATCH',
      message: `Expected width ${expected.width}, got ${width}.`,
      recommendedAction: 'Match canvas and encoder output dimensions.',
    });
  }
  if (expected.height && height !== expected.height) {
    push({
      category: 'media-integrity',
      severity: 'error',
      autoFixable: false,
      code: 'RESOLUTION_MISMATCH',
      message: `Expected height ${expected.height}, got ${height}.`,
      recommendedAction: 'Match canvas and encoder output dimensions.',
    });
  }
  if (expected.minDurationSec && durationSec < expected.minDurationSec) {
    push({
      category: 'media-integrity',
      severity: 'error',
      autoFixable: false,
      code: 'DURATION_TOO_SHORT',
      message: `Rendered duration ${durationSec.toFixed(2)}s is below minimum ${expected.minDurationSec}s.`,
      recommendedAction: 'Verify all scenes rendered without premature termination.',
    });
  }
  if (expected.maxDurationSec && durationSec > expected.maxDurationSec) {
    push({
      category: 'media-integrity',
      severity: 'warning',
      autoFixable: false,
      code: 'DURATION_EXCEEDS_MAX',
      message: `Rendered duration ${durationSec.toFixed(2)}s exceeds maximum ${expected.maxDurationSec}s.`,
      recommendedAction: 'Trim trailing silence or frame padding.',
    });
  }
  if (expected.requireAudio && !audioStream) {
    push({
      category: 'audio-sync',
      severity: 'error',
      autoFixable: false,
      code: 'MISSING_AUDIO_STREAM',
      message: 'Expected audio stream in rendered export, but none was found.',
      recommendedAction: 'Ensure FFmpeg muxing includes the audio filter graph.',
    });
  }

  // Real FFmpeg blackdetect scan
  const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
  const blackMinDur = Math.max(0.15, expected.maxAllowedBlackSpanSec ?? 0.4);
  const blackRes = await runCommandCollect(ffmpeg, [
    '-hide_banner',
    '-i', filePath,
    '-vf', `blackdetect=d=${blackMinDur.toFixed(2)}:pix_th=0.10`,
    '-an',
    '-f', 'null',
    '-',
  ]);

  const blackFrameSpans: RenderedMediaProbeSummary['blackFrameSpans'] = [];
  const regex = /black_start:([0-9.]+)\s+black_end:([0-9.]+)\s+black_duration:([0-9.]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(blackRes.stderr)) !== null) {
    blackFrameSpans.push({
      startSec: Number(match[1]),
      endSec: Number(match[2]),
      durationSec: Number(match[3]),
    });
  }

  if (blackFrameSpans.length > 0) {
    const longest = Math.max(...blackFrameSpans.map(s => s.durationSec));
    push({
      category: 'black-frames',
      severity: 'error',
      autoFixable: false,
      code: 'BLACK_FRAMES_DETECTED',
      message: `Detected ${blackFrameSpans.length} black frame span(s) (longest ${longest.toFixed(2)}s).`,
      recommendedAction: 'Inspect failed layer/WebGL render frames and re-render affected scene.',
    });
  }

  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;
  const score = Math.max(0, 100 - errorCount * 25 - warningCount * 8);

  return {
    reviewedAt: new Date().toISOString(),
    projectId: expected.projectId,
    passed: errorCount === 0,
    score,
    issues,
    mediaProbe: {
      fileSizeBytes,
      width,
      height,
      fps: Number(fps.toFixed(2)),
      durationSec: Number(durationSec.toFixed(3)),
      videoCodec: videoStream?.codec_name ?? 'unknown',
      hasAudioStream: Boolean(audioStream),
      audioCodec: audioStream?.codec_name,
      blackFrameSpans,
    },
  };
}
