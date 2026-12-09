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

// Readiness is checked for every captured frame, but fonts and image sources
// usually remain unchanged for dozens or hundreds of frames. Remember successful
// readiness per resource so repeated frame captures do not repeatedly decode the
// same images or await the same document font set.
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
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => undefined);
        }
        // Cache only after the load/decode attempt completes. If the src changes,
        // the new source is naturally checked on the next frame.
        if (img.complete && source) decodedImageSources.set(img, source);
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

export interface ExportSourceSnapshot {
  inputs: InputMeasurement[];
  scrollers: ScrollMeasurement[];
  ellipses: EllipsisMeasurement[];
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
    const child = current.children.item(index);
    if (!child) return null;
    current = child;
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

  return { inputs, scrollers, ellipses };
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
  stickyHeaderRules = [],
  snapshot,
}: NormalizeExportCloneOptions): void {
  const resolvedSnapshot = snapshot ?? collectExportSourceSnapshot(sourceRoot, { stickyHeaderRules, ellipsisSelectors });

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

    const span = clonedDocument.createElement('span');
    span.style.setProperty('display', 'block', 'important');
    span.style.setProperty('width', '100%', 'important');
    span.style.setProperty('min-width', '0', 'important');
    span.style.setProperty('overflow', 'visible', 'important');
    span.style.setProperty('white-space', 'nowrap', 'important');
    span.style.setProperty('font-family', item.fontFamily, 'important');
    span.style.setProperty('font-size', item.fontSize, 'important');
    span.style.setProperty('font-weight', item.fontWeight, 'important');
    span.style.setProperty('font-style', item.fontStyle, 'important');
    span.style.setProperty('letter-spacing', item.letterSpacing, 'important');
    span.style.setProperty('line-height', '1.15', 'important');
    span.style.setProperty('text-align', item.textAlign, 'important');
    span.style.setProperty('color', isPlaceholder ? item.placeholderColor : item.color, 'important');
    span.textContent = displayText;

    mirror.appendChild(span);
    cloneInput.replaceWith(mirror);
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
