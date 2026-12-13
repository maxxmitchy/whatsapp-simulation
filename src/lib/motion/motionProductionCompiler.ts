import { sanitizeSvgMarkup } from './motionNativePrimitives';
import { resolveMotionStyleSpec, type MotionStyleSpec } from './motionStyles';
import { applyCameraPresetToScene, applyMotionPresetToLayer } from './motionTimeline';
import {
  createDefaultCamera,
  createDefaultShadow,
  MotionProjectSchema,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
} from './motionTypes';
import type { MotionAiScenePlan, MotionAiStoryboard } from './motionAiTypes';

function uid(prefix: string, idx: number): string {
  return `${prefix}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeBaseLayer(
  overrides: Partial<MotionLayer> & Pick<MotionLayer, 'id' | 'name' | 'kind' | 'x' | 'y' | 'width' | 'height' | 'endMs'>,
): MotionLayer {
  return {
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    anchorX: 0.5,
    anchorY: 0.5,
    zIndex: 10,
    color: '#f8fafc',
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    borderRadius: 12,
    shadow: createDefaultShadow(false),
    blur: 0,
    mask: 'none',
    blendMode: 'source-over',
    clipOverflow: false,
    visible: true,
    locked: false,
    startMs: 0,
    tracks: [],
    parallaxDepth: 1,
    ...overrides,
  };
}

function isLightBackground(hex: string): boolean {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length !== 6) return false;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (![r, g, b].every(Number.isFinite)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 > 158;
}

function buildSceneLayers(
  plan: MotionAiScenePlan,
  sceneIdx: number,
  totalScenes: number,
  storyboard: MotionAiStoryboard,
  style: MotionStyleSpec,
  W: number,
  H: number,
): MotionLayer[] {
  const isVertical = H > W;
  const dur = plan.durationMs;
  const layers: MotionLayer[] = [];
  const lightBg = isLightBackground(style.palette.bgPrimary);
  const textPrimary = lightBg ? '#0f172a' : style.palette.textPrimary;
  const textMuted = lightBg ? '#475569' : style.palette.textMuted;
  const cardBg = lightBg ? 'rgba(241, 245, 249, 0.94)' : 'rgba(15, 23, 42, 0.84)';
  const cardBorder = lightBg ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.28)';
  const safeTop = isVertical ? Math.round(H * 0.085) : Math.round(H * 0.09);
  const safeCaptionY = isVertical ? Math.round(H * 0.855) : Math.round(H * 0.86);
  const heroCenterY = isVertical ? Math.round(H * 0.49) : Math.round(H * 0.51);
  const maxContentW = Math.round(W * (isVertical ? 0.86 : 0.84));
  const titleFont = isVertical ? Math.round(W * 0.056) : Math.round(H * 0.062);
  const captionFont = isVertical ? Math.round(W * 0.036) : Math.round(H * 0.038);

  // 1. Optional atmospheric particles on far/near parallax plane
  if (style.particleStyle) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-particles`, 0),
        name: `Atmosphere · ${style.particleStyle}`,
        kind: 'particles',
        x: W / 2,
        y: H / 2,
        width: W,
        height: H,
        zIndex: 2,
        opacity: 0.72,
        endMs: dur,
        parallaxDepth: 0.45,
        particlesConfig: {
          style: style.particleStyle,
          count: style.particleStyle === 'sonar-rings' ? 6 : 28,
          speed: style.pacing === 'brisk' ? 1.2 : 0.75,
          seed: 101 + sceneIdx * 37,
          color: style.particleStyle === 'bubbles' ? '#e0f2fe' : style.palette.accent,
          secondaryColor: style.palette.accentSecondary,
        },
      }),
    );
  }

  // 2. Optional volumetric light cone / practical glow
  const lightVariant =
    plan.useLightCone && plan.useLightCone !== 'none'
      ? plan.useLightCone
      : plan.archetype === 'cutaway-cross-section' && style.id === 'flat-vector-cross-section'
        ? 'flashlight'
        : style.id === 'atmospheric-documentary' && sceneIdx === totalScenes - 1
          ? 'vertical-shaft'
          : null;

  if (lightVariant) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-light`, 1),
        name: `Lighting · ${lightVariant}`,
        kind: 'light-cone',
        x: lightVariant === 'flashlight' ? W * 0.54 : W * 0.5,
        y: lightVariant === 'vertical-shaft' ? H * 0.42 : heroCenterY,
        width: Math.round(W * 0.86),
        height: Math.round(H * 0.64),
        zIndex: 4,
        blendMode: 'screen',
        endMs: dur,
        parallaxDepth: 0.65,
        lightConeConfig: {
          variant: lightVariant,
          color: style.palette.accent,
          intensity: 0.42,
          flicker: style.id === 'anime-noir-typography',
        },
      }),
    );
  }

  // 3. Pinned Top Chapter / Status Pill (parallaxDepth = 0 so HUD never drifts)
  const kickerLabel = (plan.kicker || `SCENE ${String(sceneIdx + 1).padStart(2, '0')} · ${style.shortLabel}`).slice(0, 44);
  layers.push(
    applyMotionPresetToLayer(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-kicker`, 2),
        name: 'Chapter Pill',
        kind: 'shape',
        x: W / 2,
        y: safeTop,
        width: Math.min(maxContentW, Math.max(210, kickerLabel.length * 10 + 36)),
        height: 36,
        zIndex: 32,
        color: lightBg ? '#ffffff' : style.palette.textPrimary,
        backgroundColor: lightBg ? '#0f172a' : 'rgba(15, 23, 42, 0.82)',
        borderColor: style.palette.accent,
        borderWidth: 1.5,
        borderRadius: 100,
        endMs: dur,
        parallaxDepth: 0,
        shapeConfig: {
          shapeType: 'badge',
          label: kickerLabel.toUpperCase(),
          accentColor: style.palette.accent,
        },
      }),
      'fade',
    ),
  );

  // 4. Scene Headline Title
  const headlineY = safeTop + (isVertical ? 84 : 68);
  layers.push(
    applyMotionPresetToLayer(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-title`, 3),
        name: 'Scene Headline',
        kind: 'text',
        x: W / 2,
        y: headlineY,
        width: maxContentW,
        height: isVertical ? 116 : 92,
        zIndex: 30,
        color: textPrimary,
        endMs: dur,
        parallaxDepth: 0.15,
        textConfig: {
          content: plan.title,
          fontFamily: style.typography.displayFont,
          fontSize: titleFont,
          fontWeight: 900,
          align: 'center',
          letterSpacing: -0.5,
          lineHeight: 1.12,
          strokeColor: style.typography.strokeCaptions && !lightBg ? 'rgba(2, 6, 23, 0.85)' : undefined,
          strokeWidth: style.typography.strokeCaptions && !lightBg ? 4 : 0,
          revealMode: style.id === 'paper-cutout-documentary' && sceneIdx === 0 ? 'cutout-ransom' : 'word',
          uppercase: style.typography.uppercaseTitles,
        },
      }),
      style.pacing === 'brisk' ? 'pop' : 'slide',
    ),
  );

  // Resolve recurring character from Production Bible for cross-scene consistency
  const bibleChar =
    storyboard.productionBible.characters.find(c => c.id === plan.characterId) ??
    storyboard.productionBible.characters[0];

  // 5. Optional custom sanitized inline SVG illustration directed by Gemini
  const cleanSvg = plan.customSvgMarkup ? sanitizeSvgMarkup(plan.customSvgMarkup) : '';
  if (cleanSvg) {
    layers.push(
      applyMotionPresetToLayer(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-svg`, 4),
          name: `Vector Visual · ${plan.title.slice(0, 28)}`,
          kind: 'svg',
          x: plan.archetype === 'character-explainer' ? W * 0.64 : W * 0.5,
          y: heroCenterY,
          width: Math.round(maxContentW * (plan.archetype === 'character-explainer' ? 0.56 : 0.82)),
          height: Math.round(H * (isVertical ? 0.34 : 0.44)),
          zIndex: 14,
          endMs: dur,
          parallaxDepth: 1.0,
          shadow: createDefaultShadow(style.cutoutBorders),
          secondaryMotion: { type: 'float', amplitude: 6, speed: 0.8 },
          svgConfig: { svgMarkup: cleanSvg },
          mediaConfig: { fit: 'contain', cutoutBorder: style.cutoutBorders },
        }),
        'zoom',
      ),
    );
  }

  // 6. Archetype-specific native visual choreography (prevents generic slideshows!)
  switch (plan.archetype) {
    case 'cutaway-cross-section': {
      const strata = plan.cutawayStrata?.length
        ? plan.cutawayStrata
        : [
            { label: 'Outer Shell / Surface', sublabel: 'Primary protective boundary', color: style.palette.surfaceAlt || '#334155', ratio: 0.24, pattern: 'grid' as const },
            { label: 'Active Core / Mechanism', sublabel: 'Operational interior layer', color: style.palette.accentSecondary || '#0284c7', ratio: 0.42, pattern: 'circuit' as const },
            { label: 'Foundation / Structural Base', sublabel: 'Load & containment substrate', color: '#1e293b', ratio: 0.34, pattern: 'rock' as const },
          ];
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-cutaway`, 10),
            name: 'Technical Cutaway',
            kind: 'cutaway',
            x: W * 0.5,
            y: heroCenterY - (isVertical ? 14 : 0),
            width: Math.round(maxContentW * 0.94),
            height: Math.round(H * (isVertical ? 0.36 : 0.46)),
            zIndex: 15,
            endMs: dur,
            parallaxDepth: 1.0,
            shadow: createDefaultShadow(true),
            cutawayConfig: {
              title: plan.title.slice(0, 42),
              subtitle: 'SECTIONAL DIAGRAM · ILLUSTRATIVE VIEW',
              frameStyle: style.id === 'technical-3d-cutaway' ? 'device-shell' : 'terrain-slice',
              strata,
              highlightIndex: 1,
              fluidLevel: plan.fluidLevel,
              fluidColor: 'rgba(56, 189, 248, 0.38)',
              revealAxis: 'left-to-right',
              callouts: [
                { label: strata[0]?.label.slice(0, 18) || 'Surface', yRatio: 0.18, side: 'right' },
                { label: strata[1]?.label.slice(0, 18) || 'Core', value: plan.metricTo !== undefined ? `${plan.metricTo}${plan.metricUnit ?? ''}` : undefined, yRatio: 0.54, side: 'right' },
              ],
            },
          }),
          'scale-reveal',
        ),
      );

      // Pair with precision caliper callout
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-caliper`, 11),
            name: 'Dimension Caliper',
            kind: 'caliper',
            x: W * 0.5,
            y: heroCenterY + Math.round(H * (isVertical ? 0.22 : 0.27)),
            width: Math.round(maxContentW * 0.68),
            height: 62,
            zIndex: 20,
            startMs: Math.min(900, Math.round(dur * 0.15)),
            endMs: dur,
            parallaxDepth: 1.15,
            caliperConfig: {
              measurement: plan.caliperMeasurement || (plan.metricTo ? `${plan.metricTo} ${plan.metricUnit ?? 'mm'}` : 'CROSS-SECTION'),
              label: plan.caliperLabel || 'MEASURED PROFILE',
              orientation: 'horizontal',
              color: style.palette.accent,
            },
          }),
          'scale-reveal',
        ),
      );
      break;
    }

    case 'character-explainer': {
      const charW = isVertical ? Math.round(W * 0.36) : Math.round(W * 0.22);
      const charH = Math.round(charW * 1.48);
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-char`, 12),
            name: bibleChar?.name || 'Lead Character',
            kind: 'character',
            x: cleanSvg ? W * 0.26 : W * 0.32,
            y: heroCenterY + 24,
            width: charW,
            height: charH,
            zIndex: 18,
            endMs: dur,
            parallaxDepth: 1.12,
            secondaryMotion: { type: 'breathe', amplitude: 1.8, speed: 0.9 },
            characterConfig: {
              characterId: bibleChar?.id || 'char-1',
              name: bibleChar?.name || 'Narrator',
              style: bibleChar?.style || style.characterStyle,
              pose: plan.characterPose || 'present',
              expression: plan.characterExpression || 'curious',
              primaryColor: bibleChar?.primaryColor || style.palette.accentSecondary,
              secondaryColor: bibleChar?.secondaryColor || style.palette.surfaceAlt,
              accentColor: bibleChar?.accentColor || style.palette.accent,
              prop: bibleChar?.prop || 'clipboard',
              badgeLabel: bibleChar?.role?.slice(0, 18),
              cutoutBorder: style.cutoutBorders,
            },
          }),
          'slide',
        ),
      );

      // Pair with contextual callout card / checklist on right
      if (!cleanSvg) {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-check`, 13),
              name: 'Key Points Card',
              kind: 'gauge',
              x: W * 0.67,
              y: heroCenterY,
              width: Math.round(maxContentW * 0.52),
              height: Math.round(H * (isVertical ? 0.24 : 0.34)),
              zIndex: 16,
              startMs: 450,
              endMs: dur,
              parallaxDepth: 0.95,
              gaugeConfig: {
                variant: 'checklist',
                label: plan.metricLabel || 'KEY FACTORS',
                accentColor: style.palette.accent,
                checklistItems: plan.checklistItems?.length
                  ? plan.checklistItems
                  : [
                      { text: plan.requiredAssets[0] || 'Primary visual subject', status: 'done' },
                      { text: plan.requiredAssets[1] || 'Verified operational step', status: 'done' },
                      { text: plan.requiredAssets[2] || 'Clear user outcome', status: 'done' },
                    ],
              },
            }),
            'pop',
          ),
        );
      }
      break;
    }

    case 'comparison-split': {
      const cards = plan.comparisonCards?.length
        ? plan.comparisonCards.slice(0, 4)
        : [
            { title: 'Option A', detail: 'First verified comparison point', badge: 'COMPARE 01', color: style.palette.accent },
            { title: 'Option B', detail: 'Second distinct operational view', badge: 'COMPARE 02', color: style.palette.accentSecondary },
          ];
      const cols = cards.length >= 3 && !isVertical ? 3 : 2;
      const rows = Math.ceil(cards.length / cols);
      const gap = 16;
      const cardW = Math.round((maxContentW - gap * (cols - 1)) / cols);
      const cardH = Math.round((H * (isVertical ? 0.34 : 0.42) - gap * (rows - 1)) / rows);
      const gridStartX = (W - (cardW * cols + gap * (cols - 1))) / 2 + cardW / 2;
      const gridStartY = heroCenterY - ((rows - 1) * (cardH + gap)) / 2;

      cards.forEach((card, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = gridStartX + col * (cardW + gap);
        const cy = gridStartY + row * (cardH + gap);
        const cardDelay = idx * 280;
        const accent = card.color || (idx % 2 === 0 ? style.palette.accent : style.palette.accentSecondary);

        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-cmp-bg`, idx),
              name: `Card · ${card.title}`,
              kind: 'shape',
              x: cx,
              y: cy,
              width: cardW,
              height: cardH,
              zIndex: 14,
              backgroundColor: cardBg,
              borderColor: accent,
              borderWidth: 2,
              borderRadius: 16,
              shadow: createDefaultShadow(true),
              startMs: cardDelay,
              endMs: dur,
              parallaxDepth: 1.0,
              shapeConfig: {
                shapeType: 'callout-box',
                accentColor: accent,
              },
            }),
            'pop',
          ),
        );

        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-cmp-txt`, idx),
              name: `Card Copy · ${card.title}`,
              kind: 'text',
              x: cx,
              y: cy,
              width: cardW - 24,
              height: cardH - 22,
              zIndex: 16,
              color: textPrimary,
              startMs: cardDelay + 120,
              endMs: dur,
              parallaxDepth: 1.0,
              textConfig: {
                content: `${card.badge ? `${card.badge}\n` : ''}${card.title}\n${card.detail}`,
                fontFamily: style.typography.bodyFont,
                fontSize: isVertical ? Math.round(W * 0.029) : Math.round(H * 0.03),
                fontWeight: 700,
                align: 'left',
                letterSpacing: 0,
                lineHeight: 1.32,
                revealMode: 'none',
              },
            }),
            'fade',
          ),
        );
      });
      break;
    }

    case 'data-telemetry': {
      const chartData = plan.chartData?.length
        ? plan.chartData.map((d, idx) => ({
            label: d.label,
            value: d.value,
            color: d.color || (idx % 2 === 0 ? style.palette.accent : style.palette.accentSecondary),
          }))
        : [
            { label: 'Stage 1', value: 35, color: style.palette.accentSecondary },
            { label: 'Stage 2', value: 72, color: style.palette.accent },
            { label: 'Stage 3', value: 94, color: '#10b981' },
          ];
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-chart`, 14),
            name: 'Animated Data Chart',
            kind: 'chart',
            x: W * 0.5,
            y: heroCenterY - (isVertical ? 45 : 15),
            width: Math.round(maxContentW * 0.92),
            height: Math.round(H * (isVertical ? 0.28 : 0.42)),
            zIndex: 15,
            color: textPrimary,
            backgroundColor: cardBg,
            borderColor: cardBorder,
            borderWidth: 1.5,
            borderRadius: 16,
            shadow: createDefaultShadow(true),
            endMs: dur,
            parallaxDepth: 1.0,
            chartConfig: {
              chartType: sceneIdx % 2 === 0 ? 'bar' : 'area',
              title: plan.metricLabel || plan.title.slice(0, 36),
              data: chartData,
              showValues: true,
              unit: plan.metricUnit ?? '',
            },
          }),
          'scale-reveal',
        ),
      );

      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-gauge`, 15),
            name: 'Telemetry Gauge',
            kind: 'gauge',
            x: W * 0.5,
            y: heroCenterY + Math.round(H * (isVertical ? 0.17 : 0.24)),
            width: Math.round(maxContentW * 0.72),
            height: isVertical ? 96 : 82,
            zIndex: 17,
            startMs: 500,
            endMs: dur,
            parallaxDepth: 1.08,
            gaugeConfig: {
              variant: 'resource-bar',
              label: plan.metricLabel || 'SYSTEM METRIC',
              fromValue: plan.metricFrom ?? 12,
              toValue: plan.metricTo ?? 88,
              unit: plan.metricUnit ?? '%',
              accentColor: style.palette.accent,
              dangerColor: style.palette.danger,
            },
          }),
          'slide',
        ),
      );
      break;
    }

    case 'map-corridor': {
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-map`, 16),
            name: 'Geographic Corridor Map',
            kind: 'map-2d',
            x: W * 0.5,
            y: heroCenterY,
            width: Math.round(maxContentW * 0.94),
            height: Math.round(H * (isVertical ? 0.36 : 0.48)),
            zIndex: 14,
            borderRadius: 18,
            clipOverflow: true,
            shadow: createDefaultShadow(true),
            endMs: dur,
            parallaxDepth: 0.9,
            mapConfig: {
              region: 'world',
              style: lightBg ? 'editorial-flat' : 'dark-radar',
              showGrid: true,
              highlightCountries: [
                { code: 'EU', fill: style.palette.accentSecondary, stroke: '#ffffff', label: 'ORIGIN' },
                { code: 'NA', fill: style.palette.accent, stroke: '#ffffff', label: 'HUB' },
              ],
              pins: [
                { id: 'pin-a', label: 'Origin Node', lon: 2.35, lat: 48.85, color: style.palette.accent, pulse: true },
                { id: 'pin-b', label: 'Destination', lon: -74.0, lat: 40.71, color: style.palette.accentSecondary, pulse: true },
              ],
              routes: [
                {
                  id: 'route-1',
                  fromLon: 2.35,
                  fromLat: 48.85,
                  toLon: -74.0,
                  toLat: 40.71,
                  color: style.palette.accent,
                  glow: true,
                  dashed: true,
                },
              ],
            },
          }),
          'zoom',
        ),
      );
      break;
    }

    case 'process-flow': {
      const steps = plan.comparisonCards?.length
        ? plan.comparisonCards.slice(0, 3)
        : [
            { title: '01 · Trigger', detail: plan.requiredAssets[0] || 'Input signal initiates flow' },
            { title: '02 · Process', detail: plan.requiredAssets[1] || 'Core system verifies & routes' },
            { title: '03 · Outcome', detail: plan.requiredAssets[2] || 'Reliable result delivered' },
          ];

      const stepW = isVertical ? Math.round(maxContentW * 0.88) : Math.round((maxContentW - 40) / 3);
      const stepH = isVertical ? 96 : Math.round(H * 0.28);

      // Animated curved connector path behind process nodes
      const pts = steps.map((_, idx) => ({
        x: isVertical ? W * 0.5 : (W - maxContentW) / 2 + stepW / 2 + idx * (stepW + 20),
        y: isVertical ? heroCenterY - 120 + idx * 120 : heroCenterY,
      }));
      layers.push(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-flow-path`, 17),
          name: 'Process Flow Connector',
          kind: 'path',
          x: 0,
          y: 0,
          width: W,
          height: H,
          zIndex: 12,
          endMs: dur,
          parallaxDepth: 1.0,
          pathConfig: {
            points: pts,
            strokeColor: style.palette.accent,
            strokeWidth: 4,
            dashed: true,
            glow: !lightBg,
            arrowHead: true,
          },
        }),
      );

      steps.forEach((step, idx) => {
        const px = pts[idx].x;
        const py = pts[idx].y;
        const delay = idx * 450;
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-step-box`, idx),
              name: `Stage · ${step.title}`,
              kind: 'shape',
              x: px,
              y: py,
              width: stepW,
              height: stepH,
              zIndex: 15,
              backgroundColor: cardBg,
              borderColor: idx === 1 ? style.palette.accent : cardBorder,
              borderWidth: 2,
              borderRadius: 14,
              shadow: createDefaultShadow(true),
              startMs: delay,
              endMs: dur,
              parallaxDepth: 1.0,
              shapeConfig: {
                shapeType: 'callout-box',
                accentColor: idx === 1 ? style.palette.accent : style.palette.accentSecondary,
              },
            }),
            'slide',
          ),
        );
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-step-txt`, idx),
              name: `Stage Copy · ${step.title}`,
              kind: 'text',
              x: px,
              y: py,
              width: stepW - 26,
              height: stepH - 16,
              zIndex: 17,
              color: textPrimary,
              startMs: delay + 120,
              endMs: dur,
              parallaxDepth: 1.0,
              textConfig: {
                content: `${step.title}\n${step.detail}`,
                fontFamily: style.typography.bodyFont,
                fontSize: isVertical ? Math.round(W * 0.028) : Math.round(H * 0.028),
                fontWeight: 700,
                align: 'left',
                letterSpacing: 0,
                lineHeight: 1.28,
                revealMode: 'none',
              },
            }),
            'fade',
          ),
        );
      });
      break;
    }

    case 'cinematic-finale': {
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-finale-card`, 18),
            name: 'Closing Statement Card',
            kind: 'shape',
            x: W / 2,
            y: heroCenterY,
            width: Math.round(maxContentW * 0.9),
            height: Math.round(H * (isVertical ? 0.24 : 0.34)),
            zIndex: 14,
            backgroundColor: cardBg,
            borderColor: style.palette.accent,
            borderWidth: 2,
            borderRadius: 18,
            shadow: createDefaultShadow(true),
            endMs: dur,
            parallaxDepth: 1.0,
            shapeConfig: { shapeType: 'rect' },
          }),
          'zoom',
        ),
      );
      layers.push(
        applyMotionPresetToLayer(
          makeBaseLayer({
            id: uid(`s${sceneIdx}-finale-quote`, 19),
            name: 'Closing Takeaway',
            kind: 'text',
            x: W / 2,
            y: heroCenterY,
            width: Math.round(maxContentW * 0.82),
            height: Math.round(H * (isVertical ? 0.2 : 0.28)),
            zIndex: 18,
            color: textPrimary,
            startMs: 250,
            endMs: dur,
            parallaxDepth: 1.0,
            textConfig: {
              content: plan.captionText || storyboard.hook,
              fontFamily: style.typography.displayFont,
              fontSize: isVertical ? Math.round(W * 0.044) : Math.round(H * 0.048),
              fontWeight: 800,
              align: 'center',
              letterSpacing: -0.3,
              lineHeight: 1.25,
              revealMode: 'word',
            },
          }),
          'fade',
        ),
      );
      break;
    }

    case 'hero-hook':
    default: {
      // Dramatic opening composition: counter/dial OR evidence card + character/visual focal point
      if (style.id === 'paper-cutout-documentary' || style.id === 'archival-aerial-doc') {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-evidence`, 20),
              name: 'Hero Evidence Frame',
              kind: 'evidence-card',
              x: W * 0.5,
              y: heroCenterY,
              width: Math.round(maxContentW * 0.72),
              height: Math.round(H * (isVertical ? 0.34 : 0.46)),
              rotation: -2.5,
              zIndex: 15,
              shadow: createDefaultShadow(true),
              endMs: dur,
              parallaxDepth: 1.05,
              evidenceConfig: {
                title: plan.title.slice(0, 32).toUpperCase(),
                subtitle: storyboard.hook.slice(0, 56),
                pinColor: style.palette.accent,
                tapeAngle: 14,
                showRedCircle: true,
                illustrationPreset: 'control-tower',
              },
            }),
            'pop',
          ),
        );
      } else if (!cleanSvg) {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-hero-dial`, 21),
              name: 'Hero Focal Gauge',
              kind: 'gauge',
              x: W * 0.5,
              y: heroCenterY - 24,
              width: Math.round(Math.min(maxContentW * 0.72, 340)),
              height: Math.round(Math.min(H * 0.28, 250)),
              zIndex: 15,
              shadow: createDefaultShadow(true),
              endMs: dur,
              parallaxDepth: 1.02,
              gaugeConfig: {
                variant: plan.metricLabel?.toLowerCase().includes('day') ? 'flip-calendar' : 'dial',
                label: plan.metricLabel || plan.kicker || 'SIGNAL FOCUS',
                fromValue: plan.metricFrom ?? 0,
                toValue: plan.metricTo ?? 100,
                unit: plan.metricUnit ?? '%',
                accentColor: style.palette.accent,
                dangerColor: style.palette.danger,
              },
            }),
            'zoom',
          ),
        );
      }

      if (bibleChar) {
        layers.push(
          applyMotionPresetToLayer(
            makeBaseLayer({
              id: uid(`s${sceneIdx}-host`, 22),
              name: `${bibleChar.name} (Host)`,
              kind: 'character',
              x: W * 0.82,
              y: safeCaptionY - (isVertical ? 148 : 112),
              width: isVertical ? 132 : 118,
              height: isVertical ? 146 : 132,
              zIndex: 25,
              startMs: 350,
              endMs: dur,
              parallaxDepth: 0.2,
              characterConfig: {
                characterId: bibleChar.id,
                name: bibleChar.name,
                style: style.characterStyle === 'presenter-avatar' ? 'presenter-avatar' : bibleChar.style,
                pose: plan.characterPose || 'present',
                expression: plan.characterExpression || 'curious',
                primaryColor: bibleChar.primaryColor,
                secondaryColor: bibleChar.secondaryColor,
                accentColor: bibleChar.accentColor || style.palette.accent,
                badgeLabel: bibleChar.name.slice(0, 14),
              },
            }),
            'pop',
          ),
        );
      }
      break;
    }
  }

  // 7. Optional dramatic impact stamp (e.g., TOO LATE, VERIFIED, LOCKED)
  if (plan.stampText) {
    layers.push(
      applyMotionPresetToLayer(
        makeBaseLayer({
          id: uid(`s${sceneIdx}-stamp`, 23),
          name: `Stamp · ${plan.stampText}`,
          kind: 'stamp',
          x: W * 0.5,
          y: heroCenterY + Math.round(H * (isVertical ? 0.16 : 0.18)),
          width: Math.min(maxContentW * 0.72, 330),
          height: 82,
          rotation: -7,
          zIndex: 28,
          startMs: Math.round(dur * 0.45),
          endMs: dur,
          parallaxDepth: 1.2,
          stampConfig: {
            text: plan.stampText.toUpperCase(),
            inkColor: style.palette.danger,
            distressed: true,
          },
        }),
        'pop',
      ),
    );
  }

  // 8. Pinned Mobile-Safe Synced Caption Track (parallaxDepth = 0)
  const captionBg =
    style.captionMode === 'selection-box'
      ? 'rgba(15, 23, 42, 0.74)'
      : lightBg
        ? 'rgba(255, 255, 255, 0.92)'
        : 'rgba(2, 6, 23, 0.72)';

  layers.push(
    makeBaseLayer({
      id: uid(`s${sceneIdx}-caption`, 24),
      name: 'Synced Caption',
      kind: 'text',
      x: W / 2,
      y: safeCaptionY,
      width: maxContentW,
      height: isVertical ? 126 : 96,
      zIndex: 40,
      color: lightBg && style.captionMode !== 'selection-box' ? '#0f172a' : '#ffffff',
      backgroundColor: captionBg,
      borderColor: style.captionMode === 'neon-beat' ? style.palette.accent : 'transparent',
      borderWidth: style.captionMode === 'neon-beat' ? 1.5 : 0,
      borderRadius: 14,
      endMs: dur,
      parallaxDepth: 0,
      textConfig: {
        content: plan.captionText || plan.narration.slice(0, 140),
        fontFamily: style.typography.bodyFont,
        fontSize: captionFont,
        fontWeight: 800,
        align: 'center',
        letterSpacing: 0,
        lineHeight: 1.32,
        strokeColor: style.typography.strokeCaptions && !lightBg ? '#020617' : undefined,
        strokeWidth: style.typography.strokeCaptions && !lightBg ? 3 : 0,
        activeWordColor: style.activeWordColor,
        activeBoxColor: style.activeBoxColor,
        revealMode: style.captionMode === 'cutout-ransom' ? 'karaoke' : style.captionMode,
      },
    }),
  );

  // Subtle decorative accent divider line under title for polish
  layers.push(
    makeBaseLayer({
      id: uid(`s${sceneIdx}-accent-rule`, 25),
      name: 'Visual Divider',
      kind: 'shape',
      x: W / 2,
      y: headlineY + (isVertical ? 66 : 52),
      width: Math.round(W * 0.16),
      height: 4,
      zIndex: 29,
      color: style.palette.accent,
      backgroundColor: style.palette.accent,
      endMs: dur,
      parallaxDepth: 0.1,
      shapeConfig: { shapeType: 'divider' },
    }),
  );

  // Clean muted footer attribution note for illustrative diagrams if present
  if (storyboard.sourceAccuracyNote && sceneIdx === totalScenes - 1) {
    layers.push(
      makeBaseLayer({
        id: uid(`s${sceneIdx}-note`, 26),
        name: 'Illustrative Source Note',
        kind: 'text',
        x: W / 2,
        y: H - 24,
        width: maxContentW,
        height: 28,
        zIndex: 42,
        color: textMuted,
        endMs: dur,
        parallaxDepth: 0,
        textConfig: {
          content: storyboard.sourceAccuracyNote.slice(0, 110),
          fontFamily: style.typography.monoFont,
          fontSize: 11,
          fontWeight: 600,
          align: 'center',
          letterSpacing: 0.3,
          lineHeight: 1.2,
          revealMode: 'none',
        },
      }),
    );
  }

  return layers;
}

/**
 * Compiles a structured MotionAiStoryboard into a complete, 100% native, editable MotionProject v1.
 * Applies the Quality & Validation Gate automatically before returning.
 */
export function compileStoryboardToMotionProject(
  storyboard: MotionAiStoryboard,
  options: {
    projectId?: string;
    prompt?: string;
    modelUsed?: string;
    styleIntensity?: number;
  } = {},
): { project: MotionProject; warnings: string[] } {
  const now = new Date().toISOString();
  const style = resolveMotionStyleSpec({
    primaryStyleId: storyboard.primaryStyleId,
    secondaryStyleId: storyboard.secondaryStyleId,
    blendWeight: storyboard.blendWeight,
    customStylePrompt: storyboard.customStylePrompt,
    styleIntensity: options.styleIntensity,
  });

  const W = storyboard.width;
  const H = storyboard.height;

  const scenes: MotionScene[] = storyboard.scenes.map((plan, idx) => {
    const rawTransition = idx === 0
      ? 'none'
      : plan.transition && plan.transition !== 'none'
        ? plan.transition
        : style.transitions[idx % style.transitions.length] || 'fade';

    // Alternate scientific white-canvas breakdown scenes on cinematic-illustrated-realism
    // (directly inspired by uploaded reference video5834440985437807296_0aab2f75.mp4)
    const useDiagramCanvas =
      style.id === 'cinematic-illustrated-realism' &&
      (plan.archetype === 'comparison-split' || plan.archetype === 'data-telemetry');

    const sceneStyle: MotionStyleSpec = useDiagramCanvas
      ? {
          ...style,
          backgroundKind: 'clean-white',
          palette: {
            ...style.palette,
            bgPrimary: '#ffffff',
            bgSecondary: '#f1f5f9',
            textPrimary: '#0f172a',
            textMuted: '#475569',
          },
          colorGrade: 'none',
          vignette: 0.04,
          particleStyle: null,
        }
      : style;

    const layers = buildSceneLayers(plan, idx, storyboard.scenes.length, storyboard, sceneStyle, W, H);
    const baseScene: MotionScene = {
      id: `scene-${idx + 1}-${plan.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'beat'}`,
      name: plan.title.slice(0, 110),
      durationMs: Math.max(3000, Math.min(60_000, Math.round(plan.durationMs))),
      background: {
        kind: sceneStyle.backgroundKind,
        color: sceneStyle.palette.bgPrimary,
        secondaryColor: sceneStyle.palette.bgSecondary,
        grain: sceneStyle.grain,
      },
      effects: {
        colorGrade: sceneStyle.colorGrade,
        vignette: sceneStyle.vignette,
        letterbox: sceneStyle.letterbox,
        textureOverlay: sceneStyle.textureOverlay,
      },
      transition: rawTransition,
      transitionDurationMs: idx === 0 ? 0 : style.pacing === 'brisk' ? 420 : 650,
      camera: createDefaultCamera(),
      layers,
      notes: `Narration: ${plan.narration}\nVisual Direction: ${plan.visualDirection}${plan.animationDirection ? `\nAnimation: ${plan.animationDirection}` : ''}`.slice(0, 2400),
    };

    return applyCameraPresetToScene(baseScene, plan.cameraMove || style.cameraLanguage.defaultPreset);
  });

  const fullScript = storyboard.scenes
    .map((s, i) => `[Scene ${i + 1}: ${s.title}]\n${s.narration}`)
    .join('\n\n');

  const rawProject: MotionProject = {
    id: options.projectId || `motion-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: storyboard.title.slice(0, 118),
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    revision: 1,
    aspectRatio: storyboard.aspectRatio,
    width: W,
    height: H,
    fps: storyboard.fps,
    scenes,
    assets: [],
    audioTracks: [],
    templateId: storyboard.sourceStoryId ? `story-${storyboard.sourceStoryId}` : 'ai-generated',
    aiMeta: {
      prompt: options.prompt,
      primaryStyleId: storyboard.primaryStyleId,
      secondaryStyleId: storyboard.secondaryStyleId,
      blendWeight: storyboard.blendWeight,
      customStylePrompt: storyboard.customStylePrompt,
      styleName: storyboard.resolvedStyleName || style.name,
      language: storyboard.language,
      narrationScript: fullScript.slice(0, 24_000),
      sourceStoryId: storyboard.sourceStoryId,
      sourceAccuracyNote: storyboard.sourceAccuracyNote,
      modelUsed: options.modelUsed || 'native-compiler',
      generatedAt: now,
      productionBible: {
        palette: storyboard.productionBible.palette,
        lighting: storyboard.productionBible.lighting,
        cameraMotif: storyboard.productionBible.cameraMotif,
        characters: storyboard.productionBible.characters,
      },
    },
  };

  return validateAndNormalizeMotionProject(rawProject);
}

/**
 * Quality & Validation Gate: validates project JSON against MotionProjectSchema,
 * enforces safe areas, strips unsafe SVG/blob URLs, and verifies export safety budget.
 */
export function validateAndNormalizeMotionProject(
  project: MotionProject,
): { project: MotionProject; warnings: string[] } {
  const warnings: string[] = [];
  const safeScenes = project.scenes.map(scene => {
    const dur = Math.max(500, Math.min(120_000, Math.round(scene.durationMs)));
    const safeLayers = scene.layers.map(layer => {
      const next: MotionLayer = {
        ...layer,
        startMs: Math.max(0, Math.min(dur - 100, layer.startMs)),
        endMs: Math.max(Math.min(dur, layer.startMs + 200), Math.min(dur, layer.endMs)),
        width: Math.max(1, layer.width),
        height: Math.max(1, layer.height),
        opacity: Math.max(0, Math.min(1, layer.opacity)),
        borderRadius: Math.max(0, Math.min(500, layer.borderRadius)),
      };
      if (next.kind === 'svg' && next.svgConfig?.svgMarkup) {
        const clean = sanitizeSvgMarkup(next.svgConfig.svgMarkup);
        if (!clean) {
          warnings.push(`Removed invalid SVG markup on layer "${next.name}".`);
          next.svgConfig = undefined;
        } else {
          next.svgConfig = { svgMarkup: clean };
        }
      }
      if (next.mediaConfig?.src?.startsWith('blob:') && !next.mediaConfig.objectKey) {
        warnings.push(`Cleared unresolvable blob URL on layer "${next.name}".`);
        next.mediaConfig = { ...next.mediaConfig, src: undefined };
      }
      return next;
    });
    return { ...scene, durationMs: dur, layers: safeLayers };
  });

  const normalized: MotionProject = {
    ...project,
    scenes: safeScenes,
  };

  // Verify export pixel budget headroom (warn if > 90%)
  const totalDurationMs = normalized.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  const totalFrames = Math.ceil((totalDurationMs / 1000) * normalized.fps);
  const maxPixels = 1920 * 1080 * 3600;
  const pixelRatio = (normalized.width * normalized.height * totalFrames) / maxPixels;
  if (pixelRatio > 0.9) {
    warnings.push(
      `Project export pixel load is ${Math.round(pixelRatio * 100)}% of the server ceiling; consider 720p or 24fps for faster MP4 rendering.`,
    );
  }

  const parsed = MotionProjectSchema.safeParse(normalized);
  if (!parsed.success) {
    const issueSummary = parsed.error.issues.slice(0, 3).map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`MOTION_QUALITY_GATE_FAILED: ${issueSummary}`);
  }

  return { project: parsed.data as unknown as MotionProject, warnings };
}
