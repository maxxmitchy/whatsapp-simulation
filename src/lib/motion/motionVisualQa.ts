import { evaluateSceneAtTime } from './motionTimeline';
import { getMotionAssetById, MOTION_LEGACY_ASSET_DEFAULTS } from './assetRegistry';
import { resolveSemanticMotionAsset } from './assetResolver';
import { MOTION_STYLE_LIBRARY } from './motionStyles';
import { resolveMotionCharacterProfile } from './motionCharacterProfiles';
import type { MotionLayer, MotionProject, MotionScene } from './motionTypes';

export interface MotionVisualQaIssue {
  severity: 'error' | 'warning' | 'info';
  code:
    | 'VISUAL_STAGNATION'
    | 'LOW_SCENE_VARIETY'
    | 'WALL_OF_TEXT'
    | 'SAFE_AREA_VIOLATION'
    | 'NARROW_WIDESCREEN_LAYOUT'
    | 'MISSING_BEAT_PROGRESSION'
    | 'FOCAL_COLLISION'
    | 'TEXT_COLLISION'
    | 'TEXT_FOCAL_COLLISION'
    | 'SMALL_FONT_SIZE'
    | 'TEXT_OVERFLOW_ESTIMATE'
    | 'LOW_CONTRAST_TEXT'
    | 'SHORT_TEXT_DURATION'
    | 'UNSUPPORTED_QUANTITATIVE_GRAPHIC'
    | 'REPETITIVE_VISUAL_GRAMMAR'
    | 'HUMAN_STORY_WITHOUT_PEOPLE'
    | 'MAP_LEGIBILITY_RISK'
    | 'OVERLAY_PRIORITY_CONFLICT'
    | 'CHARACTER_IDENTITY_DRIFT'
    | 'CHARACTER_GROUP_STAGING'
    | 'CHARACTER_INTERACTION_INVALID'
    | 'ASSET_RESOLUTION_FAILURE'
    | 'STYLE_METADATA_UNRESOLVED'
    | 'LEGACY_ASSET_DEFAULT_APPLIED'
    | 'REQUIRED_SUBJECT_MISSING'
    | 'SUBJECT_VISIBILITY_FAILURE'
    | 'REQUIRED_SUBJECT_STATIC'
    | 'SEMANTIC_ASSET_MISMATCH'
    | 'VISUAL_ADVISORY';
  sceneId?: string;
  sceneIndex?: number;
  intervalMs?: [number, number];
  layerIds?: string[];
  message: string;
}

export interface MotionSceneVisualQaReport {
  sceneId: string;
  sceneName: string;
  durationMs: number;
  maxStaticGapMs: number;
  stagnantIntervalMs?: [number, number];
  stagnantFocalLayers?: string[];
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
  maxStati
…[1 chars truncated — re-run with head/grep/tail for full output]…
 const reason =
          visibleInFrameSamples === 0
            ? 'off-screen, invisible, or clipped >35%'
            : validScaleSamples === 0
              ? `smaller than minimum legible area (${(minAreaRatio * 100).toFixed(1)}% of frame)`
              : 'occluded >75% by an overlapping foreground layer';
        issues.push({
          severity: 'error',
          code: 'SUBJECT_VISIBILITY_FAILURE',
          sceneId: scene.id,
          sceneIndex,
          layerIds: matchingLayers.map(l => l.id),
          message: `Required subject "${subject.label}" in "${scene.name}" failed visibility check (${reason}).`,
        });
      }

      // Subject animation check when mustAnimate or visualAcceptance.requireSubjectMotion is true
      const mustAnimate = Boolean(subject.mustAnimate || pd?.visualAcceptance?.requireSubjectMotion);
      if (mustAnimate && dur >= 2500) {
        const motionTimes = [
          Math.round(dur * 0.1),
          Math.round(dur * 0.35),
          Math.round(dur * 0.65),
          Math.round(dur * 0.9),
        ];
        let anyLayerAnimated = false;
        for (const mLayer of matchingLayers) {
          if (typeof mLayer.illustrationConfig?.brakeLightAtMs === 'number') {
            anyLayerAnimated = true;
            break;
          }
          if (mLayer.kind === 'object-3d' && ((mLayer.threeConfig?.spinSpeed ?? 0) > 0 || (mLayer.threeConfig?.animationBehaviors?.length ?? 0) > 0 || (mLayer.threeConfig?.turntable != null && !mLayer.threeConfig.turntable.paused && mLayer.threeConfig.turntable.speed !== 0))) {
            anyLayerAnimated = true;
            break;
          }
          const snaps = motionTimes.map(tMs => {
            const ef = evaluateSceneAtTime(baseScene, sceneIndex, Math.min(dur, Math.max(0, tMs)));
            return ef.layers.find(el => el.layer.id === mLayer.id);
          }).filter(Boolean);
          if (snaps.length >= 2) {
            const first = snaps[0]!;
            for (let k = 1; k < snaps.length; k += 1) {
              const cur = snaps[k]!;
              const posDelta = Math.hypot(cur.x - first.x, cur.y - first.y);
              const scaleDelta = Math.abs(cur.scaleX - first.scaleX) + Math.abs(cur.scaleY - first.scaleY);
              const rotDelta = Math.abs(cur.rotation - first.rotation);
              const hasPathAnim = layerHasSubstantivePathAnimation(mLayer);
              const hasRevealAnim = layerHasSubstantiveRevealAnimation(mLayer, cur.localTimeMs);
              const progDelta =
                (hasPathAnim ? Math.abs(cur.pathProgress - first.pathProgress) : 0) +
                (hasRevealAnim ? Math.abs(cur.revealProgress - first.revealProgress) : 0);
              if (posDelta >= 10 || scaleDelta >= 0.04 || rotDelta >= 2 || progDelta >= 0.1) {
                anyLayerAnimated = true;
                break;
              }
            }
          }
          if (anyLayerAnimated) break;
        }
        if (!anyLayerAnimated) {
          scenePassed = false;
          issues.push({
            severity: 'error',
            code: 'REQUIRED_SUBJECT_STATIC',
            sceneId: scene.id,
            sceneIndex,
            layerIds: matchingLayers.map(l => l.id),
            message: `Required subject "${subject.label}" in "${scene.name}" is marked mustAnimate but shows no meaningful position, scale, rotation, or state animation across the scene.`,
          });
        }
      }
    }

    // 4. Quantitative graphics must explain what is measured and where the value comes from.
    for (const item of quantitativeGraphicIssues(scene)) {
      issues.push({
        severity: 'warning',
        code: 'UNSUPPORTED_QUANTITATIVE_GRAPHIC',
        sceneId: scene.id,
        sceneIndex,
        layerIds: [item.layer.id],
        message: `Quantitative graphic "${item.layer.name}" in "${scene.name}" is not adequately explained: ${item.reason}. Add a precise label, unit/basis, and a visible source or methodology note; do not present illustrative values as historical fact.`,
      });
    }

    // 5. Wall-of-text, safe-area & resolution-scaled typography readability checks
    const refScale = Math.min(project.width, project.height) / 1080;
    for (const layer of scene.layers) {
      if (layer.kind === 'text' && layer.textConfig) {
        const content = layer.textConfig.content.trim();
        const contentLen = content.length;
        const lowerName = layer.name.toLowerCase();
        const fontSize = layer.textConfig.fontSize;
        if (contentLen > 165) {
          issues.push({
            severity: 'warning',
            code: 'WALL_OF_TEXT',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Text layer "${layer.name}" in "${scene.name}" has ${contentLen} characters; split across shorter beat chunks.`,
          });
        }

        // Resolution-scaled comfortable minimum font sizes (reference 1080px short edge)
        const isSubtitle = lowerName.includes('subtitle') || lowerName.includes('caption');
        const isTitle = lowerName.includes('scene title') || lowerName.includes('main title');
        const isFootnote = lowerName.includes('source note') || lowerName.includes('accuracy note');
        const isHudOrEyebrow = lowerName.includes('dateline') || lowerName.includes('eyebrow') || lowerName.includes('beat readout');
        const minRefPx = isTitle
          ? 36
          : isSubtitle
            ? 28
            : isFootnote
              ? 18
              : isHudOrEyebrow
                ? 19
                : 22;
        const minScaledPx = Math.max(12, Math.round(minRefPx * refScale));
        if (fontSize < minScaledPx) {
          issues.push({
            severity: 'warning',
            code: 'SMALL_FONT_SIZE',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Text layer "${layer.name}" in "${scene.name}" uses ${fontSize}px font (below readable minimum ${minScaledPx}px at ${project.width}x${project.height}).`,
          });
        }

        // Estimated text wrap overflow against container height
        const estLines = estimateWrappedLineCount(content, fontSize, layer.width);
        const estHeight = estLines * fontSize * (layer.textConfig.lineHeight || 1.24);
        if (estHeight > layer.height * 1.38 && layer.height > 0) {
          issues.push({
            severity: 'warning',
            code: 'TEXT_OVERFLOW_ESTIMATE',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: `Text layer "${layer.name}" in "${scene.name}" (~${estLines} lines, ~${Math.round(estHeight)}px) likely overflows its ${Math.round(layer.height)}px container.`,
          });
        }

        // Foreground vs effective background contrast check (skip stroked text over dark scenes where stroke guarantees legibility)
        const fgRgb = parseColorRgb(layer.color);
        const bgRgb = resolveEffectiveBackdropColor(layer, scene);
        const hasStrongStroke = Boolean(layer.textConfig.strokeColor && (layer.textConfig.strokeWidth ?? 0) >= 2);
        if (fgRgb && bgRgb && !hasStrongStroke) {
          const cr = contrastRatioRgb(fgRgb, bgRgb);
          const minContrast = fontSize >= Math.round(28 * refScale) ? 3.0 : 3.8;
          if (cr < minContrast) {
            issues.push({
              severity: 'warning',
              code: 'LOW_CONTRAST_TEXT',
              sceneId: scene.id,
              sceneIndex,
              layerIds: [layer.id],
              message: `Text layer "${layer.name}" in "${scene.name}" has low contrast (${cr.toFixed(1)}:1, target >= ${minContrast.toFixed(1)}:1).`,
            });
          }
        }

        // Reading duration check for multi-word captions/callouts
        const activeDurMs = Math.max(0, Math.min(dur, layer.endMs) - Math.max(0, layer.startMs));
        const wordCount = content.split(/\s+/).filter(Boolean).length;
        if (wordCount >= 4 && activeDurMs > 0) {
          const minReadMs = Math.min(2600, Math.max(700, wordCount * 165));
          if (activeDurMs < minReadMs) {
            issues.push({
              severity: 'warning',
              code: 'SHORT_TEXT_DURATION',
              sceneId: scene.id,
              sceneIndex,
              layerIds: [layer.id],
              message: `Text layer "${layer.name}" in "${scene.name}" shows ${wordCount} words for only ${(activeDurMs / 1000).toFixed(2)}s.`,
            });
          }
        }

        // Use the same evaluated, anchor-aware and rotation-aware bounds as
        // collision QA; raw x/y ± width/2 is incorrect for non-centre anchors.
        const textSampleTimes = new Set<number>([0, dur]);
        // Sample between keyframes as well: linear/eased motion can cross a safe
        // boundary without placing a keyframe at the point of violation.
        for (let sampleMs = 100; sampleMs < dur; sampleMs += 100) textSampleTimes.add(sampleMs);
        for (const track of layer.tracks) {
          if (!['x', 'y', 'width', 'height', 'scaleX', 'scaleY', 'rotation', 'opacity', 'visible'].includes(track.property)) continue;
          for (const keyframe of track.keyframes) {
            if (keyframe.timeMs >= 0 && keyframe.timeMs <= dur) textSampleTimes.add(keyframe.timeMs);
          }
        }
        let violatesSafeArea = false;
        const isCaption = /subtitle|caption|transcript|karaoke/i.test(`${layer.id} ${layer.name}`);
        const horizontalInset = project.width * 0.035;
        const topInset = project.height * 0.03;
        const bottomInset = project.height * (isCaption ? 0.09 : 0.03);
        for (const sampleTimeMs of textSampleTimes) {
          const evaluated = evaluateSceneAtTime(baseScene, sceneIndex, sampleTimeMs).layers.find(item => item.layer.id === layer.id);
          if (!evaluated?.visible || evaluated.opacity < 0.08) continue;
          const bounds = rotatedBounds(layer, evaluated);
          const leftEdge = bounds.x - bounds.w / 2;
          const rightEdge = bounds.x + bounds.w / 2;
          const topEdge = bounds.y - bounds.h / 2;
          const bottomEdge = bounds.y + bounds.h / 2;
          if (
            leftEdge < horizontalInset ||
            rightEdge > project.width - horizontalInset ||
            topEdge < topInset ||
            bottomEdge > project.height - bottomInset
          ) {
            violatesSafeArea = true;
            break;
          }
        }
        if (violatesSafeArea) {
          issues.push({
            severity: 'warning',
            code: 'SAFE_AREA_VIOLATION',
            sceneId: scene.id,
            sceneIndex,
            layerIds: [layer.id],
            message: isCaption
              ? `Caption layer "${layer.name}" in "${scene.name}" enters the reserved caption-safe margin or crosses the viewport edge during its active interval.`
              : `Text layer "${layer.name}" in "${scene.name}" enters the text-safe margin or crosses the viewport edge during its active interval.`,
          });
        }
      }
    }

    // 5. Widescreen horizontal utilization check (16:9 shouldn't look like a centered 9:16 strip)
    if (isWide) {
      const wideFrame = evaluateSceneAtTime(baseScene, sceneIndex, Math.round(dur / 2));
      const focalLayers = wideFrame.layers.filter(
        ev =>
          ev.visible &&
          ev.opacity >= 0.08 &&
          !DECORATIVE_KINDS.has(ev.layer.kind) &&
          ev.layer.kind !== 'environment' &&
          !isSubtitleOrChromeLayer(ev.layer, project.height),
      );
      if (focalLayers.length >= 2) {
        const focalBounds = focalLayers.map(ev => rotatedBounds(ev.layer, ev));
        const minLeft = Math.min(...focalBounds.map(bounds => bounds.x - bounds.w / 2));
        const maxRight = Math.max(...focalBounds.map(bounds => bounds.x + bounds.w / 2));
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

    // 6. Consecutive compositional monotony check. Compare focal subject families,
    // coarse placement and relative scale, not just the layer-kind inventory.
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
    const visualGrammarSig = sceneVisualGrammarSignature(baseScene, sceneIndex, project);
    if (sceneIndex > 0 && visualGrammarSig && visualGrammarSig === prevVisualGrammarSignature) {
      issues.push({
        severity: 'warning',
        code: 'REPETITIVE_VISUAL_GRAMMAR',
        sceneId: scene.id,
        sceneIndex,
        message: `Scene "${scene.name}" repeats the previous scene's focal subject families, placement and scale. Change the shot type, visual subject, environment or composition while preserving the authored narrative.`,
      });
    }
    prevLayoutSignature = layoutSig;
    prevVisualGrammarSignature = visualGrammarSig;

    sceneReports.push({
      sceneId: scene.id,
      sceneName: scene.name,
      durationMs: dur,
      maxStaticGapMs,
      stagnantIntervalMs: stagnantInterval,
      stagnantFocalLayers: stagnantFocalLayers.length ? stagnantFocalLayers : undefined,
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

export interface RenderedFrameIntegrity {
  isBlank: boolean;
  uniqueBucketCount: number;
  meanLuminance: number;
  luminanceStdDev: number;
  nonBackgroundRatio: number;
}

/**
 * Inspects an RGBA pixel buffer (or sub-region bounding box) from a real rendered frame
 * to detect blank/uniform frames or empty subject boxes during automated raster QA.
 */
export function inspectRenderedFrameContent(
  rgba: Uint8Array,
  width: number,
  height: number,
  box?: { x: number; y: number; w: number; h: number },
): RenderedFrameIntegrity {
  const x0 = Math.max(0, Math.floor(box?.x ?? 0));
  const y0 = Math.max(0, Math.floor(box?.y ?? 0));
  const x1 = Math.min(width, Math.ceil((box?.x ?? 0) + (box?.w ?? width)));
  const y1 = Math.min(height, Math.ceil((box?.y ?? 0) + (box?.h ?? height)));
  const stepX = Math.max(1, Math.floor((x1 - x0) / 160));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 120));

  const buckets = new Set<number>();
  let count = 0;
  let lumSum = 0;
  let lumSqSum = 0;

  // Sample border reference color from top-left of region
  const refIdx = (y0 * width + x0) * 4;
  const refR = rgba[refIdx] ?? 0;
  const refG = rgba[refIdx + 1] ?? 0;
  const refB = rgba[refIdx + 2] ?? 0;
  let nonBgCount = 0;

  for (let y = y0; y < y1; y += stepY) {
    for (let x = x0; x < x1; x += stepX) {
      const idx = (y * width + x) * 4;
      if (idx + 3 >= rgba.length) continue;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lumSum += lum;
      lumSqSum += lum * lum;
      buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
      if (Math.abs(r - refR) + Math.abs(g - refG) + Math.abs(b - refB) > 28) {
        nonBgCount += 1;
      }
      count += 1;
    }
  }

  if (count === 0) {
    return { isBlank: true, uniqueBucketCount: 0, meanLuminance: 0, luminanceStdDev: 0, nonBackgroundRatio: 0 };
  }
  const meanLuminance = lumSum / count;
  const variance = Math.max(0, lumSqSum / count - meanLuminance * meanLuminance);
  const luminanceStdDev = Math.sqrt(variance);
  const nonBackgroundRatio = nonBgCount / count;
  const isBlank = buckets.size <= 3 || luminanceStdDev < 2.5;
  return {
    isBlank,
    uniqueBucketCount: buckets.size,
    meanLuminance: Number(meanLuminance.toFixed(2)),
    luminanceStdDev: Number(luminanceStdDev.toFixed(2)),
    nonBackgroundRatio: Number(nonBackgroundRatio.toFixed(4)),
  };
}
