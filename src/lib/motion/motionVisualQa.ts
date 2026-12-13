import { evaluateSceneAtTime } from './motionTimeline';
import type { MotionLayer, MotionProject, MotionScene } from './motionTypes';

export interface MotionVisualQaIssue {
  severity: 'error' | 'warning';
  code:
    | 'VISUAL_STAGNATION'
    | 'LOW_SCENE_VARIETY'
    | 'WALL_OF_TEXT'
    | 'SAFE_AREA_VIOLATION'
    | 'NARROW_WIDESCREEN_LAYOUT'
    | 'MISSING_BEAT_PROGRESSION';
  sceneId?: string;
  sceneIndex?: number;
  message: string;
}

export interface MotionSceneVisualQaReport {
  sceneId: string;
  sceneName: string;
  durationMs: number;
  maxStaticGapMs: number;
  visualBeatCount: number;
  dominantKinds: string[];
  hasEnvironmentOrWorld: boolean;
  hasCameraMotion: boolean;
  passed: boolean;
}

export interface MotionProjectVisualQaReport {
  passed: boolean;
  score: number; // 0..100
  summary: string;
  aspectRatio: string;
  maxStaticGapMs: number;
  averageBeatsPerScene: number;
  sceneReports: MotionSceneVisualQaReport[];
  issues: MotionVisualQaIssue[];
}

const DECORATIVE_KINDS = new Set<MotionLayer['kind']>(['particles', 'light-cone']);

interface FrameVisualSignature {
  camZoom: number;
  camX: number;
  camY: number;
  camPosX: number;
  camPosZ: number;
  activeIds: string;
  focalState: Map<
    string,
    {
      x: number;
      y: number;
      scaleX: number;
      opacity: number;
      pathProgress: number;
      revealProgress: number;
    }
  >;
}

function layerUsesPathProgress(layer: MotionLayer): boolean {
  if (layer.tracks.some(t => t.property === 'pathProgress' && t.keyframes.length >= 2)) return true;
  if (layer.kind === 'map-2d' || layer.kind === 'map-3d' || layer.kind === 'path') return true;
  if (layer.kind === 'illustration' && (layer.illustrationConfig?.motionPath?.length ?? 0) >= 2) return true;
  return false;
}

function layerUsesRevealProgress(layer: MotionLayer): boolean {
  if (layer.tracks.some(t => t.property === 'revealProgress' && t.keyframes.length >= 2)) return true;
  if (
    layer.kind === 'chart' ||
    layer.kind === 'counter' ||
    layer.kind === 'timeline-ribbon' ||
    layer.kind === 'gauge' ||
    layer.kind === 'cutaway' ||
    layer.kind === 'evidence-card'
  ) {
    return true;
  }
  if (layer.kind === 'text' && layer.textConfig?.revealMode && layer.textConfig.revealMode !== 'none') {
    return true;
  }
  return false;
}

function captureSignature(scene: MotionScene, sceneIndex: number, timeMs: number): FrameVisualSignature {
  const frame = evaluateSceneAtTime(scene, sceneIndex, timeMs);
  const activeIds: string[] = [];
  const focalState = new Map<
    string,
    {
      x: number;
      y: number;
      scaleX: number;
      opacity: number;
      pathProgress: number;
      revealProgress: number;
    }
  >();

  for (const ev of frame.layers) {
    if (!ev.visible || ev.opacity < 0.08) continue;
    if (DECORATIVE_KINDS.has(ev.layer.kind)) continue;
    activeIds.push(ev.layer.id);
    focalState.set(ev.layer.id, {
      x: ev.x,
      y: ev.y,
      scaleX: ev.scaleX,
      opacity: ev.opacity,
      pathProgress: layerUsesPathProgress(ev.layer) ? ev.pathProgress : 0,
      revealProgress: layerUsesRevealProgress(ev.layer) ? ev.revealProgress : 0,
    });
  }

  return {
    camZoom: frame.camera.zoom,
    camX: frame.camera.x,
    camY: frame.camera.y,
    camPosX: frame.camera.posX,
    camPosZ: frame.camera.posZ,
    activeIds: activeIds.sort().join('|'),
    focalState,
  };
}

/**
 * Determines whether two consecutive sampled frames represent a meaningful visual progression
 * (ignoring ambient particles and tiny idle float/breathe oscillation).
 */
function hasMeaningfulVisualChange(prev: FrameVisualSignature, next: FrameVisualSignature): boolean {
  // 1. Structural change: a focal layer entered, exited, or switched pose/subtitle beat
  if (prev.activeIds !== next.activeIds) return true;

  // 2. Deliberate camera cinematography shift (push-in, pan, 3D dolly)
  if (
    Math.abs(next.camZoom - prev.camZoom) >= 0.012 ||
    Math.abs(next.camX - prev.camX) >= 5.5 ||
    Math.abs(next.camY - prev.camY) >= 5.5 ||
    Math.abs(next.camPosX - prev.camPosX) >= 0.14 ||
    Math.abs(next.camPosZ - prev.camPosZ) >= 0.18
  ) {
    return true;
  }

  // 3. Meaningful animation progress on focal elements (path draw, chart/cutaway/timeline/counter sweep, staging motion)
  for (const [id, curr] of next.focalState.entries()) {
    const before = prev.focalState.get(id);
    if (!before) return true;
    if (
      Math.abs(curr.pathProgress - before.pathProgress) >= 0.045 ||
      Math.abs(curr.revealProgress - before.revealProgress) >= 0.045 ||
      Math.abs(curr.opacity - before.opacity) >= 0.22 ||
      Math.abs(curr.scaleX - before.scaleX) >= 0.04 ||
      Math.hypot(curr.x - before.x, curr.y - before.y) >= 10
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Programmatic Visual Stagnation & Production Craft QA Analyzer.
 * Samples every scene at 500ms intervals to detect static slideshow stalls (>4.5s without meaningful progression),
 * text walls, safe-area violations, consecutive layout monotony, and widescreen horizontal collapse.
 */
export function analyzeMotionProjectVisualQa(
  project: MotionProject,
  options: { maxAllowedStaticGapMs?: number; sampleStepMs?: number } = {},
): MotionProjectVisualQaReport {
  const maxAllowedStaticGapMs = options.maxAllowedStaticGapMs ?? 4500;
  const sampleStepMs = options.sampleStepMs ?? 500;
  const issues: MotionVisualQaIssue[] = [];
  const sceneReports: MotionSceneVisualQaReport[] = [];
  const isWide = project.width > project.height;

  let projectMaxGap = 0;
  let totalBeats = 0;
  let prevLayoutSignature = '';

  project.scenes.forEach((scene, sceneIndex) => {
    const dur = Math.max(500, scene.durationMs);
    let lastMeaningfulChangeMs = 0;
    let maxStaticGapMs = 0;
    let visualBeatCount = 1; // opening beat at t=0
    let prevSig = captureSignature(scene, sceneIndex, 0);

    for (let t = sampleStepMs; t <= dur; t += sampleStepMs) {
      const sampleT = Math.min(dur, t);
      const sig = captureSignature(scene, sceneIndex, sampleT);
      if (hasMeaningfulVisualChange(prevSig, sig)) {
        const gap = sampleT - lastMeaningfulChangeMs;
        if (gap > maxStaticGapMs) maxStaticGapMs = gap;
        if (sampleT - lastMeaningfulChangeMs >= 900) {
          visualBeatCount += 1;
        }
        lastMeaningfulChangeMs = sampleT;
        prevSig = sig;
      } else {
        const gap = sampleT - lastMeaningfulChangeMs;
        if (gap > maxStaticGapMs) maxStaticGapMs = gap;
      }
    }

    if (maxStaticGapMs > projectMaxGap) projectMaxGap = maxStaticGapMs;
    totalBeats += visualBeatCount;

    const dominantKinds = Array.from(
      new Set(
        scene.layers
          .filter(l => !DECORATIVE_KINDS.has(l.kind) && l.kind !== 'text' && l.kind !== 'shape')
          .map(l => l.kind),
      ),
    );
    const hasEnvironmentOrWorld = scene.layers.some(
      l => l.kind === 'environment' || l.kind === 'map-2d' || l.kind === 'map-3d' || l.kind === 'object-3d',
    );
    const hasCameraMotion = scene.camera.tracks.some(tr => tr.keyframes.length >= 2);

    // 1. Stagnation check
    let scenePassed = true;
    if (dur >= 5500 && maxStaticGapMs > maxAllowedStaticGapMs) {
      scenePassed = false;
      issues.push({
        severity: 'error',
        code: 'VISUAL_STAGNATION',
        sceneId: scene.id,
        sceneIndex,
        message: `Scene "${scene.name}" stays visually stagnant for ${(maxStaticGapMs / 1000).toFixed(1)}s (limit ${(maxAllowedStaticGapMs / 1000).toFixed(1)}s).`,
      });
    }

    // 2. Beat progression check for scenes >= 6s
    if (dur >= 6000 && visualBeatCount < 2) {
      scenePassed = false;
      issues.push({
        severity: 'error',
        code: 'MISSING_BEAT_PROGRESSION',
        sceneId: scene.id,
        sceneIndex,
        message: `Scene "${scene.name}" (${(dur / 1000).toFixed(1)}s) lacks multi-beat visual progression.`,
      });
    }

    // 3. Wall-of-text & safe-area checks
    for (const layer of scene.layers) {
      if (layer.kind === 'text' && layer.textConfig) {
        const contentLen = layer.textConfig.content.trim().length;
        if (contentLen > 165) {
          issues.push({
            severity: 'warning',
            code: 'WALL_OF_TEXT',
            sceneId: scene.id,
            sceneIndex,
            message: `Text layer "${layer.name}" in "${scene.name}" has ${contentLen} characters; split across shorter beat chunks.`,
          });
        }
        const topEdge = layer.y - layer.height / 2;
        const bottomEdge = layer.y + layer.height / 2;
        if (topEdge < 4 || bottomEdge > project.height - 2) {
          issues.push({
            severity: 'warning',
            code: 'SAFE_AREA_VIOLATION',
            sceneId: scene.id,
            sceneIndex,
            message: `Text layer "${layer.name}" in "${scene.name}" sits too close to the viewport edge.`,
          });
        }
      }
    }

    // 4. Widescreen horizontal utilization check (16:9 shouldn't look like a centered 9:16 strip)
    if (isWide) {
      const focalLayers = scene.layers.filter(
        l =>
          !DECORATIVE_KINDS.has(l.kind) &&
          l.kind !== 'environment' &&
          !l.name.toLowerCase().includes('subtitle') &&
          !l.name.toLowerCase().includes('note'),
      );
      if (focalLayers.length >= 2) {
        const minLeft = Math.min(...focalLayers.map(l => l.x - l.width / 2));
        const maxRight = Math.max(...focalLayers.map(l => l.x + l.width / 2));
        const horizontalSpanRatio = (maxRight - minLeft) / project.width;
        if (horizontalSpanRatio < 0.45) {
          issues.push({
            severity: 'warning',
            code: 'NARROW_WIDESCREEN_LAYOUT',
            sceneId: scene.id,
            sceneIndex,
            message: `16:9 scene "${scene.name}" only uses ${Math.round(horizontalSpanRatio * 100)}% of horizontal frame width.`,
          });
        }
      }
    }

    // 5. Consecutive compositional monotony check
    const layoutSig = dominantKinds.slice().sort().join('+') || 'text-only';
    if (sceneIndex > 0 && layoutSig === 'text-only' && prevLayoutSignature === 'text-only') {
      issues.push({
        severity: 'warning',
        code: 'LOW_SCENE_VARIETY',
        sceneId: scene.id,
        sceneIndex,
        message: `Consecutive text-only scenes detected at "${scene.name}".`,
      });
    }
    prevLayoutSignature = layoutSig;

    sceneReports.push({
      sceneId: scene.id,
      sceneName: scene.name,
      durationMs: dur,
      maxStaticGapMs,
      visualBeatCount,
      dominantKinds,
      hasEnvironmentOrWorld,
      hasCameraMotion,
      passed: scenePassed,
    });
  });

  const errorCount = issues.filter(i => i.severity === 'error').length;
  const warningCount = issues.filter(i => i.severity === 'warning').length;
  const avgBeats = project.scenes.length ? Number((totalBeats / project.scenes.length).toFixed(1)) : 0;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 22 - warningCount * 6));
  const passed = errorCount === 0 && score >= 75;

  const summary = passed
    ? `Cinema QA passed (${score}/100) · avg ${avgBeats} visual beats/scene · max static gap ${(projectMaxGap / 1000).toFixed(1)}s.`
    : `Cinema QA flagged ${errorCount} blocking issue(s) and ${warningCount} warning(s) · score ${score}/100.`;

  return {
    passed,
    score,
    summary,
    aspectRatio: project.aspectRatio,
    maxStaticGapMs: projectMaxGap,
    averageBeatsPerScene: avgBeats,
    sceneReports,
    issues,
  };
}

/**
 * Computes real pixel difference ratio (0..1) between two equal-length RGBA buffers.
 * Used during real headless Chromium rendered-frame visual QA checks.
 */
export function computePixelBufferDelta(rgbaA: Uint8Array, rgbaB: Uint8Array, channelThreshold = 14): number {
  const len = Math.min(rgbaA.length, rgbaB.length);
  if (len < 4) return 0;
  const pixelCount = Math.floor(len / 4);
  let changed = 0;
  for (let i = 0; i < pixelCount * 4; i += 4) {
    const dr = Math.abs(rgbaA[i] - rgbaB[i]);
    const dg = Math.abs(rgbaA[i + 1] - rgbaB[i + 1]);
    const db = Math.abs(rgbaA[i + 2] - rgbaB[i + 2]);
    if (dr + dg + db > channelThreshold * 2) {
      changed += 1;
    }
  }
  return changed / Math.max(1, pixelCount);
}
