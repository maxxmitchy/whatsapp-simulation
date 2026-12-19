import type {
  AnimationTrack,
  MotionCameraState,
  MotionEasingType,
  MotionKeyframe,
  MotionLayer,
  MotionPathPoint,
  MotionPresetId,
  MotionProject,
  MotionScene,
  MotionTrackProperty,
  MotionTransitionType,
} from './motionTypes';

export interface SceneTimeRange {
  sceneId: string;
  sceneIndex: number;
  startMs: number;
  endMs: number;
  durationMs: number;
}

export interface EvaluatedCamera {
  x: number;
  y: number;
  zoom: number;
  rotation: number;
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
  projection: 'perspective' | 'orthographic';
  orthoScale: number;
  projectionConfig?: import('./motionTypes').MotionCameraProjection;
}

export interface EvaluatedParticle {
  x: number;
  y: number;
  size: number;
  rotation: number;
  opacity: number;
  variant: number;
}

export interface EvaluatedLayer {
  layer: MotionLayer;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  blur: number;
  color: string;
  pathProgress: number;
  revealProgress: number;
  localTimeMs: number;
  layerDurationMs: number;
  displayText?: string;
  activeWordIndex?: number;
  counterValue?: number;
  counterText?: string;
  pathPosition?: { x: number; y: number; angleDeg: number };
  particles?: EvaluatedParticle[];
}

export interface EvaluatedSceneState {
  scene: MotionScene;
  sceneIndex: number;
  localTimeMs: number;
  camera: EvaluatedCamera;
  layers: EvaluatedLayer[];
}

export interface EvaluatedMotionFrame {
  timeMs: number;
  totalDurationMs: number;
  activeScene: EvaluatedSceneState;
  outgoingScene: EvaluatedSceneState | null;
  transitionType: MotionTransitionType;
  transitionProgress: number; // 0 = outgoing only, 1 = incoming complete
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function cubicBezierY(t: number, p1x: number, p1y: number, p2x: number, p2y: number): number {
  const clampedT = clamp(t, 0, 1);
  // Solve x(u) = t with Newton-Raphson (6 iterations is sub-1e-5 accurate).
  let u = clampedT;
  for (let i = 0; i < 6; i += 1) {
    const inv = 1 - u;
    const x = 3 * inv * inv * u * p1x + 3 * inv * u * u * p2x + u * u * u;
    const dx = 3 * inv * inv * p1x + 6 * inv * u * (p2x - p1x) + 3 * u * u * (1 - p2x);
    if (Math.abs(dx) < 1e-6) break;
    u = clamp(u - (x - clampedT) / dx, 0, 1);
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * p1y + 3 * inv * u * u * p2y + u * u * u;
}

export function applyEasing(
  t: number,
  easing: MotionEasingType,
  bezier?: [number, number, number, number],
): number {
  const x = clamp(t, 0, 1);
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x * x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'cubic-bezier': {
      const [p1x, p1y, p2x, p2y] = bezier ?? [0.22, 1, 0.36, 1];
      return cubicBezierY(x, p1x, p1y, p2x, p2y);
    }
    case 'spring': {
      if (x === 0 || x === 1) return x;
      // Critically/lightly underdamped spring curve with subtle overshoot
      return 1 - Math.exp(-6.5 * x) * Math.cos(10.5 * x);
    }
    case 'stepped': {
      // Tactile stop-motion / paper-cutout cadence (6 discrete beats per transition)
      const steps = 6;
      return Math.min(1, Math.floor(x * steps) / steps);
    }
  }
}

function parseHexColor(color: string): [number, number, number] | null {
  const cleaned = color.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const r = Number.parseInt(cleaned[0] + cleaned[0], 16);
    const g = Number.parseInt(cleaned[1] + cleaned[1], 16);
    const b = Number.parseInt(cleaned[2] + cleaned[2], 16);
    if ([r, g, b].every(Number.isFinite)) return [r, g, b];
  }
  if (cleaned.length === 6) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    if ([r, g, b].every(Number.isFinite)) return [r, g, b];
  }
  return null;
}

export function interpolateColor(from: string, to: string, progress: number): string {
  const a = parseHexColor(from);
  const b = parseHexColor(to);
  if (!a || !b) return progress < 0.5 ? from : to;
  const t = clamp(progress, 0, 1);
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export function evaluateNumericTrack(
  tracks: AnimationTrack[],
  property: MotionTrackProperty,
  timeMs: number,
  fallback: number,
): number {
  const track = tracks.find(item => item.property === property);
  if (!track || track.keyframes.length === 0) return fallback;
  const sorted = [...track.keyframes].sort((a, b) => a.timeMs - b.timeMs);
  if (timeMs <= sorted[0].timeMs) {
    return typeof sorted[0].value === 'number' ? sorted[0].value : fallback;
  }
  const last = sorted[sorted.length - 1];
  if (timeMs >= last.timeMs) {
    return typeof last.value === 'number' ? last.value : fallback;
  }
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const current = sorted[i];
    const next = sorted[i + 1];
    if (timeMs >= current.timeMs && timeMs <= next.timeMs) {
      const span = Math.max(1, next.timeMs - current.timeMs);
      const rawT = (timeMs - current.timeMs) / span;
      const easedT = applyEasing(rawT, next.easing ?? current.easing, next.bezier ?? current.bezier);
      const v0 = typeof current.value === 'number' ? current.value : fallback;
      const v1 = typeof next.value === 'number' ? next.value : fallback;
      return v0 + (v1 - v0) * easedT;
    }
  }
  return fallback;
}

export function evaluateColorTrack(
  tracks: AnimationTrack[],
  property: MotionTrackProperty,
  timeMs: number,
  fallback: string,
): string {
  const track = tracks.find(item => item.property === property);
  if (!track || track.keyframes.length === 0) return fallback;
  const sorted = [...track.keyframes].sort((a, b) => a.timeMs - b.timeMs);
  if (timeMs <= sorted[0].timeMs) return String(sorted[0].value);
  const last = sorted[sorted.length - 1];
  if (timeMs >= last.timeMs) return String(last.value);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const current = sorted[i];
    const next = sorted[i + 1];
    if (timeMs >= current.timeMs && timeMs <= next.timeMs) {
      const span = Math.max(1, next.timeMs - current.timeMs);
      const easedT = applyEasing((timeMs - current.timeMs) / span, next.easing ?? current.easing, next.bezier);
      return interpolateColor(String(current.value), String(next.value), easedT);
    }
  }
  return fallback;
}

export function evaluateBooleanTrack(
  tracks: AnimationTrack[],
  property: MotionTrackProperty,
  timeMs: number,
  fallback: boolean,
): boolean {
  const track = tracks.find(item => item.property === property);
  if (!track || track.keyframes.length === 0) return fallback;
  const sorted = [...track.keyframes].sort((a, b) => a.timeMs - b.timeMs);
  let active = fallback;
  for (const kf of sorted) {
    if (timeMs >= kf.timeMs) active = Boolean(kf.value);
    else break;
  }
  return active;
}

export function samplePolylineAtProgress(
  points: MotionPathPoint[],
  progress: number,
): { x: number; y: number; angleDeg: number } {
  if (points.length === 0) return { x: 0, y: 0, angleDeg: 0 };
  if (points.length === 1) return { x: points[0].x, y: points[0].y, angleDeg: 0 };

  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalLength += len;
  }

  if (totalLength <= 1e-4) {
    return { x: points[0].x, y: points[0].y, angleDeg: 0 };
  }

  const targetDist = clamp(progress, 0, 1) * totalLength;
  let traversed = 0;
  for (let i = 0; i < segLengths.length; i += 1) {
    const len = segLengths[i];
    if (traversed + len >= targetDist || i === segLengths.length - 1) {
      const localT = len > 1e-4 ? clamp((targetDist - traversed) / len, 0, 1) : 0;
      const p0 = points[i];
      const p1 = points[i + 1];
      const angleDeg = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
      return {
        x: p0.x + (p1.x - p0.x) * localT,
        y: p0.y + (p1.y - p0.y) * localT,
        angleDeg,
      };
    }
    traversed += len;
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y, angleDeg: 0 };
}

function seededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function evaluateParticles(
  layer: MotionLayer,
  localTimeMs: number,
): EvaluatedParticle[] {
  const cfg = layer.particlesConfig;
  if (!cfg) return [];
  const rand = seededRandom(cfg.seed + 17);
  const count = Math.min(80, Math.max(4, cfg.count));
  const sec = localTimeMs / 1000;
  const particles: EvaluatedParticle[] = [];

  for (let i = 0; i < count; i += 1) {
    const baseX = rand();
    const baseY = rand();
    const speedFactor = 0.65 + rand() * 0.7;
    const size = 0.55 + rand() * 0.9;
    const phase = rand() * Math.PI * 2;
    const variant = Math.floor(rand() * 3);

    let nx = baseX;
    let ny = baseY;
    let rotation = 0;
    let opacity = 0.85;

    if (cfg.style === 'rain') {
      ny = (baseY + sec * cfg.speed * 0.75 * speedFactor) % 1;
      nx = (baseX - sec * cfg.speed * 0.14 * speedFactor + 10) % 1;
      rotation = -14;
      opacity = 0.45 + (i % 3) * 0.15;
    } else if (cfg.style === 'snow') {
      ny = (baseY + sec * cfg.speed * 0.22 * speedFactor) % 1;
      nx = (baseX + Math.sin(sec * 1.4 + phase) * 0.045 + 1) % 1;
      opacity = 0.45 + (i % 4) * 0.12;
    } else if (cfg.style === 'bubbles') {
      ny = (1 - ((baseY + sec * cfg.speed * 0.28 * speedFactor) % 1) + 1) % 1;
      nx = (baseX + Math.sin(sec * 2.2 + phase) * 0.03 + 1) % 1;
      opacity = 0.35 + (i % 3) * 0.18;
    } else if (cfg.style === 'sparks') {
      ny = (1 - ((baseY + sec * cfg.speed * 0.48 * speedFactor) % 1) + 1) % 1;
      nx = (baseX + Math.cos(sec * 3.1 + phase) * 0.05 + 1) % 1;
      opacity = 0.5 + 0.45 * Math.abs(Math.sin(sec * 6 + phase));
    } else if (cfg.style === 'sonar-rings') {
      nx = 0.5;
      ny = 0.5;
      const pulse = (sec * cfg.speed * 0.35 + i / Math.max(1, count)) % 1;
      rotation = pulse * 100; // carries normalized ring expansion [0..100]
      opacity = (1 - pulse) * 0.75;
    } else if (cfg.style === 'water-caustics') {
      nx = (baseX + Math.sin(sec * 0.7 + phase) * 0.06 + 1) % 1;
      ny = (baseY + Math.cos(sec * 0.5 + phase) * 0.03 + 1) % 1;
      opacity = 0.16 + 0.14 * (0.5 + 0.5 * Math.sin(sec * 2.1 + phase));
    } else if (cfg.style === 'smoke-plume') {
      ny = (1 - ((baseY + sec * cfg.speed * 0.18 * speedFactor) % 1) + 1) % 1;
      nx = (baseX + Math.sin(sec * 0.8 + phase) * 0.06 + 1) % 1;
      opacity = 0.14 + (1 - ny) * 0.22;
    } else if (cfg.style === 'film-dust') {
      const stepSec = Math.floor(sec * 10) / 10;
      nx = (baseX + stepSec * 0.37 * speedFactor) % 1;
      ny = (baseY + stepSec * 0.53 * speedFactor) % 1;
      opacity = (i + Math.floor(sec * 8)) % 3 === 0 ? 0.4 : 0.12;
    } else if (cfg.style === 'cash-bills' || cfg.style === 'parachutes') {
      ny = (baseY + sec * cfg.speed * 0.24 * speedFactor) % 1.15 - 0.08;
      nx = baseX + Math.sin(sec * 2.1 + phase) * 0.055;
      rotation = Math.sin(sec * 2.6 + phase) * (cfg.style === 'cash-bills' ? 28 : 12);
      opacity = ny < 0 || ny > 1.02 ? 0.2 : 0.95;
    } else if (cfg.style === 'data-nodes') {
      nx = (baseX + Math.cos(sec * 0.4 * cfg.speed + phase) * 0.04 + 1) % 1;
      ny = (baseY + Math.sin(sec * 0.35 * cfg.speed + phase) * 0.04 + 1) % 1;
      opacity = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(sec * 3 + phase));
    } else {
      nx = (baseX + sec * 0.02 * cfg.speed * speedFactor) % 1;
      ny = (baseY + Math.sin(sec * 0.9 + phase) * 0.03 + 1) % 1;
      opacity = 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(sec * 1.5 + phase));
    }

    particles.push({
      x: nx * layer.width,
      y: ny * layer.height,
      size,
      rotation,
      opacity,
      variant,
    });
  }
  return particles;
}

export function getSceneTimeRanges(project: MotionProject): SceneTimeRange[] {
  let cursor = 0;
  return project.scenes.map((scene, sceneIndex) => {
    const startMs = cursor;
    const durationMs = Math.max(500, scene.durationMs);
    const endMs = startMs + durationMs;
    cursor = endMs;
    return { sceneId: scene.id, sceneIndex, startMs, endMs, durationMs };
  });
}

export function getProjectDurationMs(project: MotionProject): number {
  const ranges = getSceneTimeRanges(project);
  return ranges.length ? ranges[ranges.length - 1].endMs : 0;
}

export function evaluateCameraAtTime(camera: MotionCameraState, localTimeMs: number): EvaluatedCamera {
  return {
    x: evaluateNumericTrack(camera.tracks, 'camX', localTimeMs, camera.x),
    y: evaluateNumericTrack(camera.tracks, 'camY', localTimeMs, camera.y),
    zoom: clamp(evaluateNumericTrack(camera.tracks, 'camZoom', localTimeMs, camera.zoom), 0.2, 6),
    rotation: evaluateNumericTrack(camera.tracks, 'rotation', localTimeMs, camera.rotation),
    posX: evaluateNumericTrack(camera.tracks, 'camPosX', localTimeMs, camera.posX),
    posY: evaluateNumericTrack(camera.tracks, 'camPosY', localTimeMs, camera.posY),
    posZ: evaluateNumericTrack(camera.tracks, 'camPosZ', localTimeMs, camera.posZ),
    targetX: evaluateNumericTrack(camera.tracks, 'camTargetX', localTimeMs, camera.targetX),
    targetY: evaluateNumericTrack(camera.tracks, 'camTargetY', localTimeMs, camera.targetY),
    targetZ: evaluateNumericTrack(camera.tracks, 'camTargetZ', localTimeMs, camera.targetZ),
    fov: clamp(evaluateNumericTrack(camera.tracks, 'camFov', localTimeMs, camera.fov), 18, 100),
    projection: typeof camera.projection === 'object'
      ? camera.projection.type
      : camera.projection === 'orthographic' ? 'orthographic' : 'perspective',
    orthoScale: clamp(evaluateNumericTrack(
      camera.tracks, 'camOrthoScale', localTimeMs,
      camera.orthoScale ?? (typeof camera.projection === 'object' ? camera.projection.orthographicScale : undefined) ?? 5,
    ), 0.5, 100),
    ...(typeof camera.projection === 'object' ? { projectionConfig: camera.projection } : {}),
  };
}

export function evaluateLayerAtTime(layer: MotionLayer, sceneTimeMs: number): EvaluatedLayer {
  const layerDurationMs = Math.max(100, layer.endMs - layer.startMs);
  const inRange = sceneTimeMs >= layer.startMs && sceneTimeMs <= layer.endMs;
  const trackVisible = evaluateBooleanTrack(layer.tracks, 'visible', sceneTimeMs, layer.visible);
  const visible = layer.visible && trackVisible && inRange;
  const localTimeMs = clamp(sceneTimeMs - layer.startMs, 0, layerDurationMs);
  const normalizedLayerProgress = clamp(localTimeMs / layerDurationMs, 0, 1);

  let x = evaluateNumericTrack(layer.tracks, 'x', sceneTimeMs, layer.x);
  let y = evaluateNumericTrack(layer.tracks, 'y', sceneTimeMs, layer.y);
  const width = Math.max(1, evaluateNumericTrack(layer.tracks, 'width', sceneTimeMs, layer.width));
  const height = Math.max(1, evaluateNumericTrack(layer.tracks, 'height', sceneTimeMs, layer.height));
  let scaleX = evaluateNumericTrack(layer.tracks, 'scaleX', sceneTimeMs, layer.scaleX);
  let scaleY = evaluateNumericTrack(layer.tracks, 'scaleY', sceneTimeMs, layer.scaleY);
  let rotation = evaluateNumericTrack(layer.tracks, 'rotation', sceneTimeMs, layer.rotation);
  let opacity = clamp(evaluateNumericTrack(layer.tracks, 'opacity', sceneTimeMs, layer.opacity), 0, 1);
  const blur = Math.max(0, evaluateNumericTrack(layer.tracks, 'blur', sceneTimeMs, layer.blur));
  const color = evaluateColorTrack(layer.tracks, 'color', sceneTimeMs, layer.color);
  const pathProgress = clamp(
    evaluateNumericTrack(layer.tracks, 'pathProgress', sceneTimeMs, normalizedLayerProgress),
    0,
    1,
  );
  const revealProgress = clamp(
    evaluateNumericTrack(layer.tracks, 'revealProgress', sceneTimeMs, 1),
    0,
    1,
  );

  // Deterministic procedural secondary motion cycles (breathe, float, pulse, flicker, sway)
  if (layer.secondaryMotion) {
    const sec = localTimeMs / 1000;
    const wave = Math.sin(sec * layer.secondaryMotion.speed * Math.PI);
    const amp = layer.secondaryMotion.amplitude;
    if (layer.secondaryMotion.type === 'float') {
      y += wave * amp;
    } else if (layer.secondaryMotion.type === 'breathe') {
      const delta = wave * (amp / 100);
      scaleX *= 1 + delta;
      scaleY *= 1 + delta * 1.15;
    } else if (layer.secondaryMotion.type === 'pulse') {
      const delta = (0.5 + 0.5 * wave) * (amp / 100);
      scaleX *= 1 + delta;
      scaleY *= 1 + delta;
    } else if (layer.secondaryMotion.type === 'sway') {
      rotation += wave * amp;
    } else if (layer.secondaryMotion.type === 'flicker') {
      const flick = Math.sin(sec * layer.secondaryMotion.speed * 13) > -0.6 ? 1 : 0.72;
      opacity = clamp(opacity * flick, 0, 1);
    }
  }

  // Follow motion path if configured on illustration layers
  let pathPosition: { x: number; y: number; angleDeg: number } | undefined;
  if (layer.illustrationConfig?.motionPath && layer.illustrationConfig.motionPath.length >= 2) {
    pathPosition = samplePolylineAtProgress(layer.illustrationConfig.motionPath, pathProgress);
    x = pathPosition.x;
    y = pathPosition.y;
    if (layer.illustrationConfig.orientToPath) {
      rotation += pathPosition.angleDeg;
    }
  }

  // Evaluate typewriter / word-reveal / karaoke / selection-box / neon-beat / redacted-scramble text deterministically
  let displayText = layer.textConfig?.content;
  let activeWordIndex: number | undefined;
  if (layer.textConfig) {
    const raw = layer.textConfig.uppercase
      ? layer.textConfig.content.toUpperCase()
      : layer.textConfig.content;
    if (layer.textConfig.revealMode === 'typewriter') {
      const charCount = Math.round(raw.length * revealProgress);
      displayText = raw.slice(0, charCount);
    } else if (layer.textConfig.revealMode === 'word') {
      const words = raw.split(/(\s+)/);
      const visibleWords = Math.round(words.length * revealProgress);
      displayText = words.slice(0, visibleWords).join('');
    } else if (
      layer.textConfig.revealMode === 'karaoke' ||
      layer.textConfig.revealMode === 'selection-box' ||
      layer.textConfig.revealMode === 'neon-beat'
    ) {
      const wordTokens = raw.trim().split(/\s+/).filter(Boolean);
      const progressVal = layer.tracks.some(t => t.property === 'revealProgress')
        ? revealProgress
        : normalizedLayerProgress;
      activeWordIndex = wordTokens.length
        ? Math.min(wordTokens.length - 1, Math.floor(progressVal * wordTokens.length))
        : 0;
      displayText = raw;
    } else if (layer.textConfig.revealMode === 'redacted-scramble') {
      const scrambleGlyphs = '█▓▒░#@$%&*';
      const settled = Math.floor(raw.length * Math.min(1, normalizedLayerProgress * 1.45));
      const tick = Math.floor(localTimeMs / 75);
      displayText = raw
        .split('')
        .map((ch, idx) =>
          ch === ' ' || idx < settled ? ch : scrambleGlyphs[(idx * 7 + tick) % scrambleGlyphs.length],
        )
        .join('');
    } else {
      displayText = raw;
    }
  }

  // Evaluate animated numeric counter deterministically
  let counterValue: number | undefined;
  let counterText: string | undefined;
  if (layer.counterConfig) {
    const { from, to, prefix = '', suffix = '', decimals = 0 } = layer.counterConfig;
    const progressTrack = layer.tracks.find(t => t.property === 'revealProgress');
    const p = progressTrack
      ? revealProgress
      : applyEasing(clamp(localTimeMs / Math.min(layerDurationMs, 1800), 0, 1), 'ease-out');
    counterValue = from + (to - from) * p;
    const formatted =
      decimals > 0
        ? counterValue.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : Math.round(counterValue).toLocaleString('en-US');
    counterText = `${prefix}${formatted}${suffix}`;
  }

  const particles = layer.kind === 'particles' ? evaluateParticles(layer, localTimeMs) : undefined;

  return {
    layer,
    visible,
    x,
    y,
    width,
    height,
    scaleX,
    scaleY,
    rotation,
    opacity,
    blur,
    color,
    pathProgress,
    revealProgress,
    localTimeMs,
    layerDurationMs,
    displayText,
    activeWordIndex,
    counterValue,
    counterText,
    pathPosition,
    particles,
  };
}

export function evaluateSceneAtTime(scene: MotionScene, sceneIndex: number, localTimeMs: number): EvaluatedSceneState {
  const clampedTime = clamp(localTimeMs, 0, scene.durationMs);
  const camera = evaluateCameraAtTime(scene.camera, clampedTime);
  const layers = scene.layers
    .map(layer => evaluateLayerAtTime(layer, clampedTime))
    .sort((a, b) => a.layer.zIndex - b.layer.zIndex);

  return {
    scene,
    sceneIndex,
    localTimeMs: clampedTime,
    camera,
    layers,
  };
}

/**
 * Deterministic renderAt(time) evaluator.
 * Every object, camera, particle, counter, route and transition is computed purely
 * from the absolute timeline timestamp `timeMs`.
 */
export function evaluateMotionProjectAtTime(
  project: MotionProject,
  timeMs: number,
): EvaluatedMotionFrame {
  const ranges = getSceneTimeRanges(project);
  const totalDurationMs = ranges.length ? ranges[ranges.length - 1].endMs : 0;
  const clampedMs = clamp(timeMs, 0, totalDurationMs);

  let activeIndex = ranges.length - 1;
  for (let i = 0; i < ranges.length; i += 1) {
    if (clampedMs < ranges[i].endMs || i === ranges.length - 1) {
      activeIndex = i;
      break;
    }
  }

  const activeRange = ranges[activeIndex];
  const activeSceneRaw = project.scenes[activeIndex];
  const localTimeMs = clampedMs - activeRange.startMs;
  const activeScene = evaluateSceneAtTime(activeSceneRaw, activeIndex, localTimeMs);

  let outgoingScene: EvaluatedSceneState | null = null;
  let transitionType: MotionTransitionType = 'none';
  let transitionProgress = 1;

  if (
    activeIndex > 0 &&
    activeSceneRaw.transition !== 'none' &&
    activeSceneRaw.transitionDurationMs > 0 &&
    localTimeMs < activeSceneRaw.transitionDurationMs
  ) {
    const prevSceneRaw = project.scenes[activeIndex - 1];
    outgoingScene = evaluateSceneAtTime(prevSceneRaw, activeIndex - 1, prevSceneRaw.durationMs);
    transitionType = activeSceneRaw.transition;
    transitionProgress = applyEasing(localTimeMs / activeSceneRaw.transitionDurationMs, 'ease-in-out');
  }

  return {
    timeMs: clampedMs,
    totalDurationMs,
    activeScene,
    outgoingScene,
    transitionType,
    transitionProgress,
  };
}

function makeKfId(prefix: string, index: number): string {
  return `${prefix}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

function upsertTrack(tracks: AnimationTrack[], property: MotionTrackProperty, keyframes: MotionKeyframe[]): AnimationTrack[] {
  const filtered = tracks.filter(t => t.property !== property);
  return [
    ...filtered,
    {
      id: `trk-${property}-${Math.random().toString(36).slice(2, 7)}`,
      property,
      keyframes,
    },
  ];
}

/**
 * Generates real, editable keyframe tracks on a layer for any of the Motion Studio presets.
 */
export function applyMotionPresetToLayer(
  layer: MotionLayer,
  preset: MotionPresetId,
): MotionLayer {
  const start = layer.startMs;
  const dur = Math.max(400, layer.endMs - layer.startMs);
  const intro = Math.min(750, Math.round(dur * 0.35));
  const mid = start + Math.round(dur * 0.5);
  const end = layer.endMs;
  let tracks = [...layer.tracks];
  let textConfig = layer.textConfig ? { ...layer.textConfig } : undefined;
  let mask = layer.mask;

  switch (preset) {
    case 'fade':
      tracks = upsertTrack(tracks, 'opacity', [
        { id: makeKfId('fade', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('fade', 1), timeMs: start + intro, value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'zoom':
      tracks = upsertTrack(tracks, 'scaleX', [
        { id: makeKfId('zx', 0), timeMs: start, value: 0.72, easing: 'ease-out' },
        { id: makeKfId('zx', 1), timeMs: start + intro, value: 1, easing: 'ease-out' },
      ]);
      tracks = upsertTrack(tracks, 'scaleY', [
        { id: makeKfId('zy', 0), timeMs: start, value: 0.72, easing: 'ease-out' },
        { id: makeKfId('zy', 1), timeMs: start + intro, value: 1, easing: 'ease-out' },
      ]);
      tracks = upsertTrack(tracks, 'opacity', [
        { id: makeKfId('zo', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('zo', 1), timeMs: start + Math.round(intro * 0.65), value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'slide':
      tracks = upsertTrack(tracks, 'y', [
        { id: makeKfId('sy', 0), timeMs: start, value: layer.y + 72, easing: 'ease-out' },
        { id: makeKfId('sy', 1), timeMs: start + intro, value: layer.y, easing: 'ease-out' },
      ]);
      tracks = upsertTrack(tracks, 'opacity', [
        { id: makeKfId('so', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('so', 1), timeMs: start + Math.round(intro * 0.6), value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'pop':
      tracks = upsertTrack(tracks, 'scaleX', [
        { id: makeKfId('px', 0), timeMs: start, value: 0.35, easing: 'spring' },
        { id: makeKfId('px', 1), timeMs: start + intro, value: 1, easing: 'spring' },
      ]);
      tracks = upsertTrack(tracks, 'scaleY', [
        { id: makeKfId('py', 0), timeMs: start, value: 0.35, easing: 'spring' },
        { id: makeKfId('py', 1), timeMs: start + intro, value: 1, easing: 'spring' },
      ]);
      tracks = upsertTrack(tracks, 'opacity', [
        { id: makeKfId('po', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('po', 1), timeMs: start + 180, value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'bounce':
      tracks = upsertTrack(tracks, 'y', [
        { id: makeKfId('by', 0), timeMs: start, value: layer.y - 90, easing: 'ease-in' },
        { id: makeKfId('by', 1), timeMs: start + Math.round(intro * 0.5), value: layer.y + 10, easing: 'ease-out' },
        { id: makeKfId('by', 2), timeMs: start + Math.round(intro * 0.78), value: layer.y - 18, easing: 'ease-in-out' },
        { id: makeKfId('by', 3), timeMs: start + intro, value: layer.y, easing: 'ease-out' },
      ]);
      break;
    case 'scale-reveal':
      tracks = upsertTrack(tracks, 'scaleX', [
        { id: makeKfId('srx', 0), timeMs: start, value: 0.05, easing: 'cubic-bezier', bezier: [0.16, 1, 0.3, 1] },
        { id: makeKfId('srx', 1), timeMs: start + intro, value: 1, easing: 'cubic-bezier', bezier: [0.16, 1, 0.3, 1] },
      ]);
      tracks = upsertTrack(tracks, 'revealProgress', [
        { id: makeKfId('srr', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('srr', 1), timeMs: start + intro, value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'typewriter':
      if (textConfig) textConfig.revealMode = 'typewriter';
      tracks = upsertTrack(tracks, 'revealProgress', [
        { id: makeKfId('tw', 0), timeMs: start, value: 0, easing: 'linear' },
        { id: makeKfId('tw', 1), timeMs: start + Math.min(dur, 1800), value: 1, easing: 'linear' },
      ]);
      break;
    case 'word-reveal':
      if (textConfig) textConfig.revealMode = 'word';
      tracks = upsertTrack(tracks, 'revealProgress', [
        { id: makeKfId('wr', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('wr', 1), timeMs: start + Math.min(dur, 1600), value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'wipe':
      mask = 'wipe-left';
      tracks = upsertTrack(tracks, 'revealProgress', [
        { id: makeKfId('wp', 0), timeMs: start, value: 0, easing: 'ease-in-out' },
        { id: makeKfId('wp', 1), timeMs: start + intro, value: 1, easing: 'ease-in-out' },
      ]);
      break;
    case 'blur-reveal':
      tracks = upsertTrack(tracks, 'blur', [
        { id: makeKfId('br', 0), timeMs: start, value: 16, easing: 'ease-out' },
        { id: makeKfId('br', 1), timeMs: start + intro, value: 0, easing: 'ease-out' },
      ]);
      tracks = upsertTrack(tracks, 'opacity', [
        { id: makeKfId('bro', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('bro', 1), timeMs: start + intro, value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'path-move':
      tracks = upsertTrack(tracks, 'pathProgress', [
        { id: makeKfId('pm', 0), timeMs: start, value: 0, easing: 'ease-in-out' },
        { id: makeKfId('pm', 1), timeMs: end, value: 1, easing: 'ease-in-out' },
      ]);
      break;
    case 'rotate':
      tracks = upsertTrack(tracks, 'rotation', [
        { id: makeKfId('rot', 0), timeMs: start, value: layer.rotation - 14, easing: 'ease-in-out' },
        { id: makeKfId('rot', 1), timeMs: end, value: layer.rotation + 14, easing: 'ease-in-out' },
      ]);
      break;
    case 'float':
      tracks = upsertTrack(tracks, 'y', [
        { id: makeKfId('fl', 0), timeMs: start, value: layer.y, easing: 'ease-in-out' },
        { id: makeKfId('fl', 1), timeMs: mid, value: layer.y - 16, easing: 'ease-in-out' },
        { id: makeKfId('fl', 2), timeMs: end, value: layer.y, easing: 'ease-in-out' },
      ]);
      break;
    case 'ken-burns-in':
      tracks = upsertTrack(tracks, 'scaleX', [
        { id: makeKfId('kbix', 0), timeMs: start, value: 1.0, easing: 'linear' },
        { id: makeKfId('kbix', 1), timeMs: end, value: 1.18, easing: 'linear' },
      ]);
      tracks = upsertTrack(tracks, 'scaleY', [
        { id: makeKfId('kbiy', 0), timeMs: start, value: 1.0, easing: 'linear' },
        { id: makeKfId('kbiy', 1), timeMs: end, value: 1.18, easing: 'linear' },
      ]);
      tracks = upsertTrack(tracks, 'x', [
        { id: makeKfId('kbip', 0), timeMs: start, value: layer.x - 16, easing: 'linear' },
        { id: makeKfId('kbip', 1), timeMs: end, value: layer.x + 16, easing: 'linear' },
      ]);
      break;
    case 'ken-burns-out':
      tracks = upsertTrack(tracks, 'scaleX', [
        { id: makeKfId('kbox', 0), timeMs: start, value: 1.2, easing: 'linear' },
        { id: makeKfId('kbox', 1), timeMs: end, value: 1.0, easing: 'linear' },
      ]);
      tracks = upsertTrack(tracks, 'scaleY', [
        { id: makeKfId('kboy', 0), timeMs: start, value: 1.2, easing: 'linear' },
        { id: makeKfId('kboy', 1), timeMs: end, value: 1.0, easing: 'linear' },
      ]);
      tracks = upsertTrack(tracks, 'x', [
        { id: makeKfId('kbop', 0), timeMs: start, value: layer.x + 16, easing: 'linear' },
        { id: makeKfId('kbop', 1), timeMs: end, value: layer.x - 16, easing: 'linear' },
      ]);
      break;
    case 'lower-third-in':
      tracks = upsertTrack(tracks, 'x', [
        { id: makeKfId('ltx', 0), timeMs: start, value: layer.x - 150, easing: 'ease-out' },
        { id: makeKfId('ltx', 1), timeMs: start + intro, value: layer.x, easing: 'ease-out' },
      ]);
      tracks = upsertTrack(tracks, 'opacity', [
        { id: makeKfId('lto', 0), timeMs: start, value: 0, easing: 'ease-out' },
        { id: makeKfId('lto', 1), timeMs: start + Math.round(intro * 0.75), value: 1, easing: 'ease-out' },
      ]);
      break;
    case 'ticker-scroll':
      tracks = upsertTrack(tracks, 'x', [
        { id: makeKfId('tkx', 0), timeMs: start, value: layer.x + 280, easing: 'linear' },
        { id: makeKfId('tkx', 1), timeMs: end, value: layer.x - 280, easing: 'linear' },
      ]);
      break;
    default:
      break;
  }

  return {
    ...layer,
    mask,
    textConfig,
    tracks,
  };
}

/**
 * Computes the deterministic media playback position (in seconds) for a video layer
 * at its evaluated localTimeMs, honoring trimStartMs, trimEndMs, playbackRate, and loop.
 */
export function computeVideoLayerTimeSec(evalLayer: EvaluatedLayer): number {
  const cfg = evalLayer.layer.mediaConfig;
  const trimStartSec = Math.max(0, (cfg?.trimStartMs ?? 0) / 1000);
  const trimEndSec = cfg?.trimEndMs && cfg.trimEndMs > (cfg.trimStartMs ?? 0)
    ? cfg.trimEndMs / 1000
    : null;
  const rate = Math.max(0.25, Math.min(4, cfg?.playbackRate ?? 1));
  const rawElapsedSec = Math.max(0, (evalLayer.localTimeMs / 1000) * rate);

  if (trimEndSec !== null) {
    const clipSpan = Math.max(0.05, trimEndSec - trimStartSec);
    if (cfg?.loop) {
      return trimStartSec + (rawElapsedSec % clipSpan);
    }
    return Math.min(trimEndSec, trimStartSec + rawElapsedSec);
  }
  return trimStartSec + rawElapsedSec;
}

/**
 * Computes the exact linear gain [0..1.5] of an audio track at a global timeline timestamp,
 * honoring startMs, durationMs, muted, volume, fadeInMs, and fadeOutMs.
 */
export function computeAudioTrackGainAtTime(
  track: import('./motionTypes').MotionAudioTrack,
  globalTimeMs: number,
): number {
  if (track.muted || track.volume <= 0) return 0;
  const localMs = globalTimeMs - track.startMs;
  if (localMs < 0 || localMs > track.durationMs) return 0;

  let env = 1;
  const fadeIn = Math.max(0, Math.min(track.durationMs * 0.5, track.fadeInMs ?? 0));
  const fadeOut = Math.max(0, Math.min(track.durationMs * 0.5, track.fadeOutMs ?? 0));

  if (fadeIn > 0 && localMs < fadeIn) {
    env = Math.min(env, localMs / fadeIn);
  }
  if (fadeOut > 0 && localMs > track.durationMs - fadeOut) {
    env = Math.min(env, Math.max(0, (track.durationMs - localMs) / fadeOut));
  }
  const gain = track.volume * Math.pow(10, Math.max(-60, Math.min(12, track.gainDb ?? 0)) / 20);
  return Math.max(0, Math.min(1.5, gain * env));
}

/**
 * Estimates narration speech duration in milliseconds from word count and WPM (default 145 WPM).
 */
export function estimateNarrationDurationMs(text: string, wpm = 145): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (!words) return 3000;
  const safeWpm = Math.max(90, Math.min(220, wpm));
  return Math.max(2500, Math.round((words / safeWpm) * 60_000));
}

/**
 * Computes music-bed gain with smooth automatic ducking whenever an unmuted voiceover track
 * is active at `globalTimeMs`.
 */
export function computeAudioTrackGainWithDucking(
  track: import('./motionTypes').MotionAudioTrack,
  allTracks: import('./motionTypes').MotionAudioTrack[],
  globalTimeMs: number,
  duckMultiplier = 0.35,
): number {
  const baseGain = computeAudioTrackGainAtTime(track, globalTimeMs);
  if (baseGain <= 0) return 0;

  const duckingExplicitlyDisabled = track.ducking?.enabled === false;
  const shouldDuck = !duckingExplicitlyDisabled && (
    track.duckingDb !== undefined ||
    track.ducking?.enabled === true ||
    track.role === 'music' ||
    track.bus === 'music' ||
    track.role === 'ambience' ||
    track.bus === 'ambience'
  );
  if (!shouldDuck) return baseGain;

  const targetGain = clamp(
    track.duckingDb !== undefined
      ? Math.pow(10, Math.max(-36, Math.min(0, track.duckingDb)) / 20)
      : track.ducking?.targetGain ?? duckMultiplier,
    0.05,
    1,
  );
  const attackMs = Math.max(0, track.ducking?.attackMs ?? 0);
  const releaseMs = Math.max(0, track.ducking?.releaseMs ?? 0);

  let maxDuckAmount = 0;
  for (const other of allTracks) {
    if (other.id === track.id || other.muted || other.volume <= 0) continue;
    if (other.role !== 'voiceover' && other.bus !== 'voiceover') continue;
    const voStart = other.startMs;
    const voEnd = other.startMs + other.durationMs;

    if (globalTimeMs >= voStart && globalTimeMs <= voEnd) {
      if (attackMs > 0 && globalTimeMs < voStart + attackMs) {
        const t = clamp((globalTimeMs - voStart) / attackMs, 0, 1);
        maxDuckAmount = Math.max(maxDuckAmount, 0.5 - 0.5 * Math.cos(Math.PI * t));
      } else {
        maxDuckAmount = 1;
      }
    } else if (releaseMs > 0 && globalTimeMs > voEnd && globalTimeMs <= voEnd + releaseMs) {
      const t = clamp((globalTimeMs - voEnd) / releaseMs, 0, 1);
      maxDuckAmount = Math.max(maxDuckAmount, 0.5 + 0.5 * Math.cos(Math.PI * t));
    }
  }

  const effectiveMultiplier = 1 - (1 - targetGain) * maxDuckAmount;
  return baseGain * effectiveMultiplier;
}

/**
 * Generates real camera keyframe tracks on a scene for camera motion presets.
 */
export function applyCameraPresetToScene(
  scene: MotionScene,
  preset: 'camera-pan' | 'camera-orbit' | 'camera-push-in' | 'camera-pull-out',
): MotionScene {
  const dur = scene.durationMs;
  let tracks = [...scene.camera.tracks];

  switch (preset) {
    case 'camera-pan':
      tracks = upsertTrack(tracks, 'camX', [
        { id: makeKfId('cpan', 0), timeMs: 0, value: -36, easing: 'ease-in-out' },
        { id: makeKfId('cpan', 1), timeMs: dur, value: 36, easing: 'ease-in-out' },
      ]);
      tracks = upsertTrack(tracks, 'camPosX', [
        { id: makeKfId('cpan3', 0), timeMs: 0, value: -1.8, easing: 'ease-in-out' },
        { id: makeKfId('cpan3', 1), timeMs: dur, value: 1.8, easing: 'ease-in-out' },
      ]);
      break;
    case 'camera-orbit':
      tracks = upsertTrack(tracks, 'camPosX', [
        { id: makeKfId('corbx', 0), timeMs: 0, value: -4.2, easing: 'ease-in-out' },
        { id: makeKfId('corbx', 1), timeMs: Math.round(dur * 0.5), value: 0, easing: 'ease-in-out' },
        { id: makeKfId('corbx', 2), timeMs: dur, value: 4.2, easing: 'ease-in-out' },
      ]);
      tracks = upsertTrack(tracks, 'camPosZ', [
        { id: makeKfId('corbz', 0), timeMs: 0, value: 6.4, easing: 'ease-in-out' },
        { id: makeKfId('corbz', 1), timeMs: Math.round(dur * 0.5), value: 7.8, easing: 'ease-in-out' },
        { id: makeKfId('corbz', 2), timeMs: dur, value: 6.4, easing: 'ease-in-out' },
      ]);
      break;
    case 'camera-push-in':
      tracks = upsertTrack(tracks, 'camZoom', [
        { id: makeKfId('cpush', 0), timeMs: 0, value: 1.0, easing: 'ease-in-out' },
        { id: makeKfId('cpush', 1), timeMs: dur, value: 1.16, easing: 'ease-in-out' },
      ]);
      tracks = upsertTrack(tracks, 'camPosZ', [
        { id: makeKfId('cpush3', 0), timeMs: 0, value: 8.6, easing: 'ease-in-out' },
        { id: makeKfId('cpush3', 1), timeMs: dur, value: 5.4, easing: 'ease-in-out' },
      ]);
      break;
    case 'camera-pull-out':
      tracks = upsertTrack(tracks, 'camZoom', [
        { id: makeKfId('cpull', 0), timeMs: 0, value: 1.18, easing: 'ease-in-out' },
        { id: makeKfId('cpull', 1), timeMs: dur, value: 1.0, easing: 'ease-in-out' },
      ]);
      tracks = upsertTrack(tracks, 'camPosZ', [
        { id: makeKfId('cpull3', 0), timeMs: 0, value: 5.2, easing: 'ease-in-out' },
        { id: makeKfId('cpull3', 1), timeMs: dur, value: 8.8, easing: 'ease-in-out' },
      ]);
      break;
  }

  return {
    ...scene,
    camera: {
      ...scene.camera,
      tracks,
    },
  };
}

const NON_INTERACTIVE_LAYER_KINDS = new Set(['environment', 'particles', 'light-cone', 'path']);

/**
 * Inverse-transforms a composition-space canvas point (canvasX, canvasY) through
 * a layer's exact camera parallax and local rotation/scale/anchor transform,
 * returning the topmost visible, unlocked, interactive layer hit.
 */
export function hitTestEvaluatedLayers(
  sceneState: EvaluatedSceneState,
  canvasX: number,
  canvasY: number,
  width: number,
  height: number,
): EvaluatedLayer | null {
  const cam = sceneState.camera;
  const layersTopDown = [...sceneState.layers].reverse();

  for (const item of layersTopDown) {
    if (!item.visible || item.opacity <= 0.01 || item.layer.locked) continue;
    if (NON_INTERACTIVE_LAYER_KINDS.has(item.layer.kind)) continue;
    if (Math.abs(item.scaleX) < 1e-4 || Math.abs(item.scaleY) < 1e-4) continue;

    // 1. Inverse camera parallax transform
    let wx = canvasX;
    let wy = canvasY;
    const depth = typeof item.layer.parallaxDepth === 'number' ? item.layer.parallaxDepth : 1;
    if (depth > 0.001) {
      const layerZoom = 1 + (cam.zoom - 1) * depth;
      if (Math.abs(layerZoom) < 1e-4) continue;
      const camRotRad = -((cam.rotation * Math.min(1.2, depth)) * Math.PI) / 180;
      const dx = (canvasX - (width / 2 - cam.x * depth)) / layerZoom;
      const dy = (canvasY - (height / 2 - cam.y * depth)) / layerZoom;
      const cosC = Math.cos(camRotRad);
      const sinC = Math.sin(camRotRad);
      wx = dx * cosC - dy * sinC + width / 2;
      wy = dx * sinC + dy * cosC + height / 2;
    }

    // 2. Inverse layer translate -> rotate -> scale -> anchor
    const relX = wx - item.x;
    const relY = wy - item.y;
    const layerRotRad = (-item.rotation * Math.PI) / 180;
    const cosL = Math.cos(layerRotRad);
    const sinL = Math.sin(layerRotRad);
    const unrotX = relX * cosL - relY * sinL;
    const unrotY = relX * sinL + relY * cosL;

    const lx = unrotX / item.scaleX + item.width * item.layer.anchorX;
    const ly = unrotY / item.scaleY + item.height * item.layer.anchorY;

    if (lx >= 0 && lx <= item.width && ly >= 0 && ly <= item.height) {
      return item;
    }
  }

  return null;
}

/**
 * Converts a composition-space drag delta (dx, dy) into scene-world delta
 * compensated for the active scene camera's zoom, rotation, and layer parallaxDepth.
 */
export function canvasDeltaToLayerWorldDelta(
  dx: number,
  dy: number,
  camera: EvaluatedCamera,
  parallaxDepth = 1,
): { dx: number; dy: number } {
  if (parallaxDepth <= 0.001) return { dx, dy };
  const layerZoom = Math.max(0.05, 1 + (camera.zoom - 1) * parallaxDepth);
  const camRotRad = -((camera.rotation * Math.min(1.2, parallaxDepth)) * Math.PI) / 180;
  const sx = dx / layerZoom;
  const sy = dy / layerZoom;
  const cos = Math.cos(camRotRad);
  const sin = Math.sin(camRotRad);
  return {
    dx: sx * cos - sy * sin,
    dy: sx * sin + sy * cos,
  };
}

