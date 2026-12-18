import { getMobilePreviewPreset, type MobilePreviewSize } from './deviceProfiles';

export const DESKTOP_SCENE_DIMENSIONS = {
  width: 900,
  height: 520,
} as const;

export interface ResolvedSceneDimensions {
  deviceWidth: number;
  deviceHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  inset: number;
}

export function resolveSceneDimensions(
  device: 'mobile' | 'desktop',
  previewSize?: MobilePreviewSize | string | null,
  showDeviceFrame = true,
  frameInset?: number,
): ResolvedSceneDimensions {
  const inset = showDeviceFrame ? (frameInset ?? 16) : 0;
  if (device === 'desktop') {
    return {
      deviceWidth: DESKTOP_SCENE_DIMENSIONS.width + inset,
      deviceHeight: DESKTOP_SCENE_DIMENSIONS.height + inset,
      viewportWidth: DESKTOP_SCENE_DIMENSIONS.width,
      viewportHeight: DESKTOP_SCENE_DIMENSIONS.height,
      inset,
    };
  }
  const preset = getMobilePreviewPreset(previewSize);
  return {
    deviceWidth: preset.viewportWidth + inset,
    deviceHeight: preset.viewportHeight + inset,
    viewportWidth: preset.viewportWidth,
    viewportHeight: preset.viewportHeight,
    inset,
  };
}

/**
 * Resolve the simulated viewport size passed to html2canvas so host desktop or
 * tiny mobile browser windows cannot leak unrelated media-query breakpoints.
 */
export function resolveSceneCaptureViewport(
  width: number,
  height: number,
  minimumSize = 1,
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Scene capture viewport dimensions must be positive numbers.');
  }
  return {
    width: Math.max(minimumSize, Math.round(width)),
    height: Math.max(minimumSize, Math.round(height)),
  };
}

let sharedMeasureCanvas: HTMLCanvasElement | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!sharedMeasureCanvas) {
    sharedMeasureCanvas = document.createElement('canvas');
  }
  try {
    return sharedMeasureCanvas.getContext('2d');
  } catch {
    return null;
  }
}

export function measureTextAdvancePx(
  text: string,
  font = '400 15px Arial, Helvetica, sans-serif',
  fallbackPxPerChar = 8.2,
): number {
  if (!text) return 0;
  const context = getMeasureContext();
  if (!context) return text.length * fallbackPxPerChar;
  context.font = font;
  return context.measureText(text).width;
}

function measureTextOpticalMetrics(
  text: string,
  font: string,
): { ascent: number; descent: number } | null {
  if (!text) return null;
  const context = getMeasureContext();
  if (!context) return null;
  context.font = font;
  const metrics = context.measureText(text);
  const ascent = metrics.actualBoundingBoxAscent;
  const descent = metrics.actualBoundingBoxDescent;
  if (Number.isFinite(ascent) && Number.isFinite(descent) && ascent > 0) {
    return { ascent, descent };
  }
  return null;
}

function createOpticallyCenteredSvgText(
  doc: Document,
  options: {
    text: string;
    width: number;
    height: number;
    font: string;
    fontFamily: string;
    fontSize: string;
    fontWeight: string;
    fontStyle: string;
    letterSpacing: string;
    color: string;
    textAlign: string;
  },
): Element {
  if (typeof doc.createElementNS !== 'function') {
    const span = doc.createElement('span');
    span.style.setProperty('display', 'block', 'important');
    span.style.setProperty('width', '100%', 'important');
    span.style.setProperty('font-family', options.fontFamily, 'important');
    span.style.setProperty('font-size', options.fontSize, 'important');
    span.style.setProperty('font-weight', options.fontWeight, 'important');
    span.style.setProperty('font-style', options.fontStyle, 'important');
    span.style.setProperty('letter-spacing', options.letterSpacing, 'important');
    span.style.setProperty('line-height', '1', 'important');
    span.style.setProperty('text-align', options.textAlign, 'important');
    span.style.setProperty('color', options.color, 'important');
    span.textContent = options.text;
    return span;
  }
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const safeWidth = Math.max(1, Math.ceil(options.width));
  const safeHeight = Math.max(1, Math.ceil(options.height));
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('width', String(safeWidth));
  svg.setAttribute('height', String(safeHeight));
  svg.setAttribute('viewBox', `0 0 ${safeWidth} ${safeHeight}`);
  svg.style.setProperty('display', 'block', 'important');
  svg.style.setProperty('width', `${safeWidth}px`, 'important');
  svg.style.setProperty('height', `${safeHeight}px`, 'important');
  svg.style.setProperty('overflow', 'visible', 'important');
  svg.style.setProperty('flex-shrink', '0', 'important');

  const textEl = doc.createElementNS(SVG_NS, 'text');
  const align = options.textAlign;
  const anchor = align === 'center' ? 'middle' : align === 'right' || align === 'end' ? 'end' : 'start';
  const x = anchor === 'middle' ? safeWidth / 2 : anchor === 'end' ? safeWidth : 0;
  textEl.setAttribute('x', String(x));
  textEl.setAttribute('text-anchor', anchor);

  const optical = measureTextOpticalMetrics(options.text, options.font);
  if (optical) {
    // Place the midpoint of the string's actual ink ascent and descent directly
    // on the box's vertical centerline so Chromium's SVG rasterizer aligns text
    // identically with adjacent Lucide SVG icons (bypassing html2canvas's
    // legacy FontMetrics.baseline offset).
    const baselineY = safeHeight / 2 + (optical.ascent - optical.descent) / 2;
    textEl.setAttribute('y', baselineY.toFixed(2));
  } else {
    textEl.setAttribute('y', (safeHeight / 2).toFixed(2));
    textEl.setAttribute('dominant-baseline', 'central');
  }

  textEl.setAttribute('fill', options.color);
  textEl.style.fontFamily = options.fontFamily;
  textEl.style.fontSize = options.fontSize;
  textEl.style.fontWeight = options.fontWeight;
  textEl.style.fontStyle = options.fontStyle;
  if (options.letterSpacing && options.letterSpacing !== 'normal') {
    textEl.style.letterSpacing = options.letterSpacing;
  }
  textEl.textContent = options.text;
  svg.appendChild(textEl);
  return svg;
}

export function truncateTextToWidth(
  text: string,
  availableWidth: number,
  measureFn: (value: string) => number,
  ellipsis = '…',
): string {
  if (!text || availableWidth <= 0) return '';
  if (measureFn(text) <= availableWidth) return text;
  if (measureFn(ellipsis) > availableWidth) return '';

  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = text.slice(0, mid).trimEnd() + ellipsis;
    if (measureFn(candidate) <= availableWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  if (low <= 0) return ellipsis;
  return text.slice(0, low).trimEnd() + ellipsis;
}

export interface WaitForSceneRenderReadinessOptions {
  fontTimeoutMs?: number;
  imageTimeoutMs?: number;
}

// Resource readiness is checked on every captured frame, but fonts and image
// sources usually remain unchanged across many frames. Cache successful readiness
// so capture does not repeatedly decode the same image or await the same font set.
const decodedImageSources = new WeakMap<HTMLImageElement, string>();
const readyFontSets = new WeakSet<FontFaceSet>();

export async function waitForSceneRenderReadiness(
  root?: HTMLElement | null,
  options: WaitForSceneRenderReadinessOptions = {},
): Promise<void> {
  const fontTimeoutMs = options.fontTimeoutMs ?? 2_000;
  const imageTimeoutMs = options.imageTimeoutMs ?? 4_000;

  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    await new Promise<void>(resolve => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve()));
    });
  }

  if (typeof document !== 'undefined' && document.fonts?.ready && !readyFontSets.has(document.fonts)) {
    const fontSet = document.fonts;
    await Promise.race([
      fontSet.ready.then(() => { readyFontSets.add(fontSet); }).catch(() => undefined),
      new Promise<void>(resolve => setTimeout(resolve, fontTimeoutMs)),
    ]);
  }

  if (!root) return;
  const images = Array.from(root.querySelectorAll('img')).filter(img => {
    const src = img.currentSrc || img.getAttribute('src') || '';
    return src.length > 0 && decodedImageSources.get(img) !== src;
  });

  if (!images.length) return;

  await Promise.race([
    Promise.all(
      images.map(async img => {
        const source = img.currentSrc || img.getAttribute('src') || '';
        if (!img.complete) {
          await new Promise<void>(resolve => {
            const done = () => {
              img.removeEventListener('load', done);
              img.removeEventListener('error', done);
              resolve();
            };
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
          });
        }
        let decoded = true;
        if (typeof img.decode === 'function') {
          try {
            await img.decode();
          } catch {
            decoded = false;
          }
        }
        // Cache only a successful, completed resource. A failed decode is retried
        // on the next frame, and a changed src naturally invalidates this entry.
        if (decoded && img.complete && source) decodedImageSources.set(img, source);
      }),
    ),
    new Promise<void>(resolve => setTimeout(resolve, imageTimeoutMs)),
  ]);
}

export interface StickyHeaderRule {
  scrollerSelector: string;
  headerSelector: string;
}

interface InputMeasurement {
  path: number[];
  value: string;
  placeholder: string;
  clientWidth: number;
  clientHeight: number;
  paddingLeft: number;
  paddingRight: number;
  paddingTop: number;
  paddingBottom: number;
  font: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  fontStyle: string;
  letterSpacing: string;
  color: string;
  placeholderColor: string;
  textAlign: string;
}

interface ScrollMeasurement {
  path: number[];
  scrollTop: number;
  scrollLeft: number;
  scrollerHeight: number;
  scrollerDisplay: string;
  flexDirection: string;
  gap: string;
  alignItems: string;
  justifyContent: string;
  stickyHeaderPath: number[] | null;
  stickyHeaderHeight: number;
  overlayChildIndices: number[];
}

interface EllipsisMeasurement {
  path: number[];
  availableWidth: number;
  font: string;
}

export interface SvgTextMirrorMeasurement {
  path: number[];
  text: string;
  width: number;
  height: number;
  boxHeight?: number;
  font: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  fontStyle: string;
  letterSpacing: string;
  color: string;
  textAlign: string;
}

export interface ExportSourceSnapshot {
  inputs: InputMeasurement[];
  scrollers: ScrollMeasurement[];
  ellipses: EllipsisMeasurement[];
  svgTextMirrors?: SvgTextMirrorMeasurement[];
}

export interface NormalizeExportCloneOptions {
  sourceRoot: HTMLElement;
  cloneRoot: HTMLElement;
  clonedDocument: Document;
  sourceWidth: number;
  sourceHeight: number;
  frameMode?: 'device' | 'screen';
  stripFrameBorderInScreenMode?: boolean;
  freezeAnimations?: boolean;
  hideSelectors?: string[];
  ellipsisSelectors?: string[];
  svgTextMirrorSelectors?: string[];
  stickyHeaderRules?: StickyHeaderRule[];
  snapshot?: ExportSourceSnapshot;
}

const TEXT_LIKE_INPUT_TYPES = new Set(['', 'text', 'search', 'url', 'email', 'tel']);

function getElementPath(root: HTMLElement, target: Element): number[] | null {
  const path: number[] = [];
  let current: Element | null = target;
  while (current && current !== root) {
    const parent = current.parentElement;
    if (!parent) return null;
    const index = Array.prototype.indexOf.call(parent.children, current);
    if (index < 0) return null;
    path.unshift(index);
    current = parent;
  }
  return current === root ? path : null;
}

function resolveElementPath<T extends Element = HTMLElement>(root: HTMLElement, path: number[]): T | null {
  let current: Element = root;
  for (const index of path) {
    // html2canvas materializes ::before/::after pseudo-elements as synthetic
    // <html2canvaspseudoelement> children in the clone before calling onclone.
    // Skip them so path indices remain 1:1 with the live source DOM.
    let realIndex = 0;
    let matched: Element | null = null;
    for (let i = 0; i < current.children.length; i += 1) {
      const candidate = current.children.item(i);
      if (!candidate) continue;
      if (candidate.tagName.toLowerCase() === 'html2canvaspseudoelement') continue;
      if (realIndex === index) {
        matched = candidate;
        break;
      }
      realIndex += 1;
    }
    if (!matched) return null;
    current = matched;
  }
  return current as T;
}

function resolvePlaceholderColor(input: HTMLInputElement, fallbackTextColor: string, view: Window): string {
  try {
    const placeholderStyle = view.getComputedStyle(input, '::placeholder');
    const color = placeholderStyle?.color;
    if (
      color &&
      color !== 'rgba(0, 0, 0, 0)' &&
      color !== 'transparent' &&
      color !== fallbackTextColor
    ) {
      return color;
    }
  } catch {
    // Fallback below.
  }
  return input.closest('.dark') ? '#bdc1c6' : '#5f6368';
}

export function collectExportSourceSnapshot(
  sourceRoot: HTMLElement,
  options: {
    stickyHeaderRules?: StickyHeaderRule[];
    ellipsisSelectors?: string[];
    svgTextMirrorSelectors?: string[];
  } = {},
): ExportSourceSnapshot {
  const view = sourceRoot.ownerDocument.defaultView ?? window;
  const inputs: InputMeasurement[] = [];
  sourceRoot.querySelectorAll('input').forEach(input => {
    const type = (input.getAttribute('type') ?? input.type ?? 'text').toLowerCase();
    if (!TEXT_LIKE_INPUT_TYPES.has(type)) return;
    const path = getElementPath(sourceRoot, input);
    if (!path) return;
    const style = view.getComputedStyle(input);
    const fontSize = style.fontSize || '15px';
    const fontWeight = style.fontWeight || '400';
    const fontStyle = style.fontStyle || 'normal';
    const fontFamily = style.fontFamily || 'Arial, Helvetica, sans-serif';
    const font = style.font && style.font.trim().length > 0
      ? style.font
      : `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;

    inputs.push({
      path,
      value: input.value ?? '',
      placeholder: input.getAttribute('placeholder') ?? '',
      clientWidth: input.clientWidth || Math.round(input.getBoundingClientRect().width),
      clientHeight: input.clientHeight || Math.round(input.getBoundingClientRect().height),
      paddingLeft: Number.parseFloat(style.paddingLeft) || 0,
      paddingRight: Number.parseFloat(style.paddingRight) || 0,
      paddingTop: Number.parseFloat(style.paddingTop) || 0,
      paddingBottom: Number.parseFloat(style.paddingBottom) || 0,
      font,
      fontFamily,
      fontSize,
      fontWeight,
      fontStyle,
      letterSpacing: style.letterSpacing || 'normal',
      color: style.color || (input.closest('.dark') ? '#e8eaed' : '#202124'),
      placeholderColor: resolvePlaceholderColor(input, style.color || '', view),
      textAlign: style.textAlign || 'left',
    });
  });

  const scrollers: ScrollMeasurement[] = [];
  const stickyHeaderRules = options.stickyHeaderRules ?? [];
  const scrollerCandidates: HTMLElement[] = [sourceRoot, ...Array.from(sourceRoot.querySelectorAll<HTMLElement>('*'))];
  for (const scroller of scrollerCandidates) {
    if (scroller.scrollTop <= 0 && scroller.scrollLeft <= 0) continue;
    const path = getElementPath(sourceRoot, scroller);
    if (!path) continue;
    const scrollerStyle = view.getComputedStyle(scroller);

    let stickyHeader: HTMLElement | null = null;
    for (const rule of stickyHeaderRules) {
      if (scroller.matches(rule.scrollerSelector)) {
        const candidate = scroller.querySelector<HTMLElement>(rule.headerSelector);
        if (candidate && candidate.parentElement === scroller && view.getComputedStyle(candidate).display !== 'none') {
          stickyHeader = candidate;
          break;
        }
      }
    }
    if (!stickyHeader) {
      for (const child of Array.from(scroller.children)) {
        if (child instanceof HTMLElement) {
          const childStyle = view.getComputedStyle(child);
          if (childStyle.position === 'sticky' && childStyle.display !== 'none') {
            stickyHeader = child;
            break;
          }
        }
      }
    }

    const stickyHeaderHeight = stickyHeader ? Math.max(0, stickyHeader.offsetHeight) : 0;
    const stickyHeaderPath = stickyHeader && stickyHeaderHeight > 0 ? getElementPath(sourceRoot, stickyHeader) : null;
    const overlayChildIndices: number[] = [];
    Array.from(scroller.children).forEach((child, index) => {
      if (!(child instanceof HTMLElement)) return;
      const pos = view.getComputedStyle(child).position;
      if (pos === 'absolute' || pos === 'fixed') {
        overlayChildIndices.push(index);
      }
    });

    scrollers.push({
      path,
      scrollTop: scroller.scrollTop,
      scrollLeft: scroller.scrollLeft,
      scrollerHeight: scroller.clientHeight || scroller.offsetHeight,
      scrollerDisplay: scrollerStyle.display || 'block',
      flexDirection: scrollerStyle.flexDirection || 'column',
      gap: scrollerStyle.gap || '0px',
      alignItems: scrollerStyle.alignItems || 'stretch',
      justifyContent: scrollerStyle.justifyContent || 'flex-start',
      stickyHeaderPath,
      stickyHeaderHeight,
      overlayChildIndices,
    });
  }

  const ellipses: EllipsisMeasurement[] = [];
  for (const selector of options.ellipsisSelectors ?? []) {
    sourceRoot.querySelectorAll<HTMLElement>(selector).forEach(el => {
      if (el.children.length > 0) return;
      // Do not artificially truncate text that fits cleanly in the live browser.
      if (el.scrollWidth > 0 && el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1) return;
      const path = getElementPath(sourceRoot, el);
      if (!path) return;
      const style = view.getComputedStyle(el);
      const font = style.font && style.font.trim().length > 0
        ? style.font
        : `${style.fontStyle || 'normal'} ${style.fontWeight || '400'} ${style.fontSize || '12px'} ${style.fontFamily || 'Arial, Helvetica, sans-serif'}`;
      ellipses.push({
        path,
        availableWidth: el.clientWidth || Math.round(el.getBoundingClientRect().width),
        font,
      });
    });
  }

  const svgTextMirrors: SvgTextMirrorMeasurement[] = [];
  for (const selector of options.svgTextMirrorSelectors ?? []) {
    sourceRoot.querySelectorAll<HTMLElement>(selector).forEach(el => {
      if (el.children.length > 0) return;
      const text = (el.textContent ?? '').trim();
      if (!text) return;
      const path = getElementPath(sourceRoot, el);
      if (!path) return;
      const style = view.getComputedStyle(el);
      const fontSize = style.fontSize || '12px';
      const fontWeight = style.fontWeight || '500';
      const fontStyle = style.fontStyle || 'normal';
      const fontFamily = style.fontFamily || 'Arial, Helvetica, sans-serif';
      const font = style.font && style.font.trim().length > 0
        ? style.font
        : `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
      const padLeft = Number.parseFloat(style.paddingLeft) || 0;
      const padRight = Number.parseFloat(style.paddingRight) || 0;
      const padTop = Number.parseFloat(style.paddingTop) || 0;
      const padBottom = Number.parseFloat(style.paddingBottom) || 0;
      const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0;
      const borderRight = Number.parseFloat(style.borderRightWidth) || 0;
      const borderTop = Number.parseFloat(style.borderTopWidth) || 0;
      const borderBottom = Number.parseFloat(style.borderBottomWidth) || 0;
      const rect = el.getBoundingClientRect();
      const outerWidth = el.offsetWidth || Math.ceil(rect.width);
      const outerHeight = el.offsetHeight || Math.ceil(rect.height);
      const innerWidth = Math.max(0, outerWidth - padLeft - padRight - borderLeft - borderRight);
      const innerHeight = Math.max(12, outerHeight - padTop - padBottom - borderTop - borderBottom);
      let lineBoxCount = 1;
      try {
        const range = sourceRoot.ownerDocument.createRange();
        range.selectNodeContents(el);
        const rects = Array.from(range.getClientRects()).filter(r => r.width > 0.5 && r.height > 0.5);
        if (rects.length > 1) {
          // Group rects by distinct vertical line baselines (> 4px apart)
          const tops: number[] = [];
          for (const r of rects) {
            if (!tops.some(top => Math.abs(top - r.top) < 4)) tops.push(r.top);
          }
          lineBoxCount = tops.length;
        }
      } catch {
        lineBoxCount = 1;
      }
      if (text.includes('\n') || lineBoxCount > 1) return;
      const isTruncated = innerWidth > 0 && el.scrollWidth > el.clientWidth + 1;
      const displayText = isTruncated
        ? truncateTextToWidth(text, Math.max(0, innerWidth - 1), candidate => measureTextAdvancePx(candidate, font))
        : text;
      const width = isTruncated
        ? innerWidth
        : Math.max(
            innerWidth,
            Math.ceil(measureTextAdvancePx(displayText, font)) + 2,
          );
      const height = innerHeight;
      const isBoxCentered = (style.display.includes('flex') && style.justifyContent === 'center')
        || (style.display.includes('grid') && (style.justifyItems === 'center' || style.justifyContent === 'center'));
      const textAlign = isBoxCentered ? 'center' : (style.textAlign || 'left');
      svgTextMirrors.push({
        path,
        text: displayText,
        width,
        height,
        boxHeight: Math.max(height, outerHeight),
        font,
        fontFamily,
        fontSize,
        fontWeight,
        fontStyle,
        letterSpacing: style.letterSpacing || 'normal',
        color: style.color || (el.closest('.dark') ? '#e8eaed' : '#202124'),
        textAlign,
      });
    });
  }

  return { inputs, scrollers, ellipses, svgTextMirrors };
}

export function normalizeExportCloneDOM({
  sourceRoot,
  cloneRoot,
  clonedDocument,
  sourceWidth,
  sourceHeight,
  frameMode = 'device',
  stripFrameBorderInScreenMode = false,
  freezeAnimations = true,
  hideSelectors = [],
  ellipsisSelectors = [],
  svgTextMirrorSelectors = [],
  stickyHeaderRules = [],
  snapshot,
}: NormalizeExportCloneOptions): void {
  const resolvedSnapshot = snapshot ?? collectExportSourceSnapshot(sourceRoot, {
    stickyHeaderRules,
    ellipsisSelectors,
    svgTextMirrorSelectors,
  });

  // Resolve DOM node paths before mutating or removing any elements so indices stay 1:1.
  const resolvedInputs = resolvedSnapshot.inputs
    .map(item => ({ item, cloneInput: resolveElementPath<HTMLInputElement>(cloneRoot, item.path) }))
    .filter((entry): entry is { item: InputMeasurement; cloneInput: HTMLInputElement } => Boolean(entry.cloneInput));

  const resolvedScrollers = resolvedSnapshot.scrollers
    .map(item => ({
      item,
      cloneScroller: resolveElementPath<HTMLElement>(cloneRoot, item.path),
      cloneStickyHeader: item.stickyHeaderPath ? resolveElementPath<HTMLElement>(cloneRoot, item.stickyHeaderPath) : null,
    }))
    .filter((entry): entry is { item: ScrollMeasurement; cloneScroller: HTMLElement; cloneStickyHeader: HTMLElement | null } => Boolean(entry.cloneScroller));

  const resolvedEllipses = resolvedSnapshot.ellipses
    .map(item => ({ item, cloneEl: resolveElementPath<HTMLElement>(cloneRoot, item.path) }))
    .filter((entry): entry is { item: EllipsisMeasurement; cloneEl: HTMLElement } => Boolean(entry.cloneEl));

  const resolvedSvgTextMirrors = (resolvedSnapshot.svgTextMirrors ?? [])
    .map(item => ({ item, cloneEl: resolveElementPath<HTMLElement>(cloneRoot, item.path) }))
    .filter((entry): entry is { item: SvgTextMirrorMeasurement; cloneEl: HTMLElement } => Boolean(entry.cloneEl));

  // Unscale DeviceViewportFrame wrapper and expose host when present.
  const host = cloneRoot.closest<HTMLElement>('[data-export-capture-host]');
  if (host) {
    host.style.setProperty('visibility', 'visible', 'important');
  }
  const stage = cloneRoot.closest<HTMLElement>('[data-preview-size]');
  if (stage) {
    stage.style.setProperty('width', `${sourceWidth}px`, 'important');
    stage.style.setProperty('height', `${sourceHeight}px`, 'important');
    stage.style.setProperty('overflow', 'visible', 'important');
    const scaledSurface = stage.firstElementChild as HTMLElement | null;
    if (scaledSurface) {
      scaledSurface.style.setProperty('position', 'relative', 'important');
      scaledSurface.style.setProperty('top', '0', 'important');
      scaledSurface.style.setProperty('left', '0', 'important');
      scaledSurface.style.setProperty('width', `${sourceWidth}px`, 'important');
      scaledSurface.style.setProperty('height', `${sourceHeight}px`, 'important');
      scaledSurface.style.setProperty('transform', 'none', 'important');
      scaledSurface.style.setProperty('transform-origin', 'top left', 'important');
    }
  }

  // Lock root export dimensions.
  cloneRoot.style.setProperty('visibility', 'visible', 'important');
  cloneRoot.style.setProperty('width', `${sourceWidth}px`, 'important');
  cloneRoot.style.setProperty('height', `${sourceHeight}px`, 'important');
  cloneRoot.style.setProperty('min-width', `${sourceWidth}px`, 'important');
  cloneRoot.style.setProperty('max-width', `${sourceWidth}px`, 'important');
  cloneRoot.style.setProperty('min-height', `${sourceHeight}px`, 'important');
  cloneRoot.style.setProperty('max-height', `${sourceHeight}px`, 'important');
  cloneRoot.style.setProperty('margin', '0', 'important');
  cloneRoot.style.setProperty('transform', 'none', 'important');
  cloneRoot.style.setProperty('box-sizing', 'border-box', 'important');

  if (frameMode === 'screen' && stripFrameBorderInScreenMode) {
    cloneRoot.style.setProperty('border', '0', 'important');
    cloneRoot.style.setProperty('border-radius', '0', 'important');
    cloneRoot.style.setProperty('box-shadow', 'none', 'important');
  }

  // Freeze CSS transitions and animations inside the capture clone so caret/pulse
  // animations never flicker inconsistently across frames.
  if (freezeAnimations) {
    cloneRoot.setAttribute('data-export-capture-freeze', 'true');
    if (clonedDocument.head && !clonedDocument.head.querySelector('style[data-export-freeze="true"]')) {
      const styleEl = clonedDocument.createElement('style');
      styleEl.setAttribute('data-export-freeze', 'true');
      styleEl.textContent = [
        '[data-export-capture-freeze="true"], [data-export-capture-freeze="true"] * {',
        '  transition: none !important;',
        '  animation: none !important;',
        '  caret-color: transparent !important;',
        '}',
      ].join('\n');
      clonedDocument.head.appendChild(styleEl);
    }
  }

  // Remove editor-only interactive overlays cleanly.
  for (const selector of hideSelectors) {
    cloneRoot.querySelectorAll(selector).forEach(el => el.remove());
  }

  // Replace text-like <input> controls with flex-centered mirrors so html2canvas
  // renders placeholders, ink centrelines, and ellipsis truncation identically.
  for (const { item, cloneInput } of resolvedInputs) {
    if (!cloneInput.isConnected) continue;
    const isPlaceholder = !item.value && item.placeholder.length > 0;
    const rawText = item.value || item.placeholder;
    const contentWidth = Math.max(0, item.clientWidth - item.paddingLeft - item.paddingRight);
    const displayText = contentWidth > 0
      ? truncateTextToWidth(rawText, Math.max(0, contentWidth - 2), text => measureTextAdvancePx(text, item.font))
      : rawText;

    const mirror = clonedDocument.createElement('div');
    mirror.setAttribute('data-export-input-mirror', 'true');
    const existingClass = cloneInput.getAttribute('class');
    if (existingClass) mirror.className = existingClass;

    mirror.style.setProperty('box-sizing', 'border-box', 'important');
    mirror.style.setProperty('display', 'flex', 'important');
    mirror.style.setProperty('align-items', 'center', 'important');
    mirror.style.setProperty(
      'justify-content',
      item.textAlign === 'center' ? 'center' : item.textAlign === 'right' ? 'flex-end' : 'flex-start',
      'important',
    );
    mirror.style.setProperty('flex', '1 1 0%', 'important');
    mirror.style.setProperty('width', '100%', 'important');
    mirror.style.setProperty('max-width', '100%', 'important');
    mirror.style.setProperty('min-width', '0', 'important');
    mirror.style.setProperty('height', 'auto', 'important');
    mirror.style.setProperty('min-height', `${Math.max(20, item.clientHeight)}px`, 'important');
    mirror.style.setProperty('margin', '0', 'important');
    mirror.style.setProperty(
      'padding',
      `${item.paddingTop}px ${item.paddingRight}px ${item.paddingBottom}px ${item.paddingLeft}px`,
      'important',
    );
    mirror.style.setProperty('border', '0', 'important');
    mirror.style.setProperty('background', 'transparent', 'important');
    mirror.style.setProperty('overflow', 'visible', 'important');
    mirror.style.setProperty('white-space', 'nowrap', 'important');

    const mirrorHeight = Math.max(20, item.clientHeight);
    const svgHeight = Math.max(18, mirrorHeight - item.paddingTop - item.paddingBottom);
    const svgWidth = Math.max(
      1,
      contentWidth > 0 ? contentWidth : Math.ceil(measureTextAdvancePx(displayText, item.font)) + 4,
    );
    const svgText = createOpticallyCenteredSvgText(clonedDocument, {
      text: displayText,
      width: svgWidth,
      height: svgHeight,
      font: item.font,
      fontFamily: item.fontFamily,
      fontSize: item.fontSize,
      fontWeight: item.fontWeight,
      fontStyle: item.fontStyle,
      letterSpacing: item.letterSpacing,
      color: isPlaceholder ? item.placeholderColor : item.color,
      textAlign: item.textAlign,
    });

    mirror.appendChild(svgText);
    // Chrome's 24px search input has a 3px optical ink-baseline offset in the
    // exported SVG mirror. Correct only the export clone; keep the live input
    // box geometrically centred in its 56px pill.
    if (typeof cloneInput.matches === 'function' && cloneInput.matches('.chrome-search-pill > input')) {
      mirror.style.setProperty('transform', 'translateY(3px)', 'important');
    }
    cloneInput.replaceWith(mirror);
  }

  // Materialize single-line icon-aligned labels via optically centered SVG text
  // inside the export clone so labels share the exact vertical ink centerline
  // of flanking Lucide icons without html2canvas FontMetrics baseline drift.
  for (const { item, cloneEl } of resolvedSvgTextMirrors) {
    if (!cloneEl.isConnected) continue;
    const targetHeight = item.boxHeight ?? item.height;
    const justifyContent = item.textAlign === 'center'
      ? 'center'
      : item.textAlign === 'right' || item.textAlign === 'end'
        ? 'flex-end'
        : 'flex-start';
    cloneEl.textContent = '';
    cloneEl.style.setProperty('box-sizing', 'border-box', 'important');
    cloneEl.style.setProperty('display', 'inline-flex', 'important');
    cloneEl.style.setProperty('align-items', 'center', 'important');
    cloneEl.style.setProperty('justify-content', justifyContent, 'important');
    cloneEl.style.setProperty('height', `${targetHeight}px`, 'important');
    cloneEl.style.setProperty('min-height', `${targetHeight}px`, 'important');
    cloneEl.style.setProperty('line-height', '1', 'important');
    cloneEl.appendChild(createOpticallyCenteredSvgText(clonedDocument, item));
  }

  // Materialize ellipsis truncation cleanly for leaf text nodes.
  for (const { item, cloneEl } of resolvedEllipses) {
    if (!cloneEl.isConnected || cloneEl.children.length > 0) continue;
    const text = cloneEl.textContent ?? '';
    if (!text || item.availableWidth <= 0) continue;
    cloneEl.textContent = truncateTextToWidth(
      text,
      item.availableWidth,
      candidate => measureTextAdvancePx(candidate, item.font),
    );
  }

  // Materialize live scroll offsets while keeping sticky headers pinned and
  // absolute/fixed overlays outside the scrolled track (deepest scrollers first).
  for (let i = resolvedScrollers.length - 1; i >= 0; i -= 1) {
    const { item, cloneScroller, cloneStickyHeader } = resolvedScrollers[i];
    if (!cloneScroller.isConnected) continue;
    const overlaySet = new Set(item.overlayChildIndices);
    const allChildren = Array.from(cloneScroller.children);
    const flowChildren: Element[] = [];
    allChildren.forEach((child, index) => {
      if (child === cloneStickyHeader || overlaySet.has(index)) return;
      flowChildren.push(child);
    });
    if (!flowChildren.length) continue;

    cloneScroller.style.setProperty('overflow', 'hidden', 'important');
    cloneScroller.scrollTop = 0;
    cloneScroller.scrollLeft = 0;

    const track = clonedDocument.createElement('div');
    track.setAttribute('data-export-scroll-track', 'true');
    if (item.scrollerDisplay === 'flex' || item.scrollerDisplay === 'inline-flex') {
      track.style.display = 'flex';
      track.style.flexDirection = item.flexDirection;
      track.style.gap = item.gap;
      track.style.alignItems = item.alignItems;
      track.style.justifyContent = item.justifyContent;
    }
    track.style.width = '100%';
    track.style.marginTop = `-${Math.round(item.scrollTop)}px`;
    track.style.marginLeft = `-${Math.round(item.scrollLeft)}px`;

    if (cloneStickyHeader && item.stickyHeaderHeight > 0) {
      cloneStickyHeader.style.setProperty('position', 'relative', 'important');
      cloneStickyHeader.style.setProperty('top', '0', 'important');
      cloneStickyHeader.style.setProperty('z-index', '10', 'important');

      const viewport = clonedDocument.createElement('div');
      viewport.setAttribute('data-export-scroll-viewport', 'true');
      viewport.style.setProperty('position', 'relative', 'important');
      viewport.style.setProperty('width', '100%', 'important');
      viewport.style.setProperty(
        'height',
        `${Math.max(0, item.scrollerHeight - item.stickyHeaderHeight)}px`,
        'important',
      );
      viewport.style.setProperty('overflow', 'hidden', 'important');
      viewport.style.setProperty('box-sizing', 'border-box', 'important');

      const insertAnchor = flowChildren[0];
      cloneScroller.insertBefore(viewport, insertAnchor);
      flowChildren.forEach(child => track.appendChild(child));
      viewport.appendChild(track);
    } else {
      const insertAnchor = flowChildren[0];
      cloneScroller.insertBefore(track, insertAnchor);
      flowChildren.forEach(child => track.appendChild(child));
    }
  }
}
