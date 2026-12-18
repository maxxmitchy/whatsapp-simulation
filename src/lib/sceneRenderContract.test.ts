import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DESKTOP_SCENE_DIMENSIONS,
  measureTextAdvancePx,
  normalizeExportCloneDOM,
  resolveSceneCaptureViewport,
  resolveSceneDimensions,
  truncateTextToWidth,
  waitForSceneRenderReadiness,
  type ExportSourceSnapshot,
} from './sceneRenderContract';

class MockStyle {
  private values = new Map<string, string>();
  [prop: string]: unknown;

  constructor() {
    return new Proxy(this, {
      get: (target, prop: string) => {
        if (prop in target) {
          const val = (target as Record<string, unknown>)[prop];
          return typeof val === 'function' ? val.bind(target) : val;
        }
        const kebab = prop.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
        return target.values.get(kebab) ?? target.values.get(prop) ?? '';
      },
      set: (target, prop: string, value: string) => {
        const kebab = prop.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
        target.values.set(kebab, String(value));
        return true;
      },
    });
  }

  setProperty(name: string, value: string): void {
    this.values.set(name, value);
  }

  getPropertyValue(name: string): string {
    return this.values.get(name) ?? '';
  }
}

class MockElement {
  tagName: string;
  attributes = new Map<string, string>();
  children: MockElement[] & { item?: (index: number) => MockElement | null } = [];
  parentElement: MockElement | null = null;
  style = new MockStyle();
  textContent: string | null = null;
  scrollTop = 0;
  scrollLeft = 0;
  isConnected = true;

  constructor(tagName: string, attrs: Record<string, string> = {}) {
    this.tagName = tagName.toLowerCase();
    Object.entries(attrs).forEach(([k, v]) => this.attributes.set(k, v));
    this.children.item = (index: number) => this.children[index] ?? null;
  }

  get firstElementChild(): MockElement | null {
    return this.children[0] ?? null;
  }

  get className(): string {
    return this.attributes.get('class') ?? '';
  }

  set className(value: string) {
    this.attributes.set('class', value);
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  appendChild(child: MockElement): MockElement {
    if (child.parentElement) {
      const idx = child.parentElement.children.indexOf(child);
      if (idx >= 0) child.parentElement.children.splice(idx, 1);
    }
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  insertBefore(newNode: MockElement, referenceNode: MockElement | null): MockElement {
    if (!referenceNode) return this.appendChild(newNode);
    const idx = this.children.indexOf(referenceNode);
    if (idx < 0) return this.appendChild(newNode);
    newNode.parentElement = this;
    this.children.splice(idx, 0, newNode);
    return newNode;
  }

  replaceWith(replacement: MockElement): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx < 0) return;
    replacement.parentElement = this.parentElement;
    this.parentElement.children.splice(idx, 1, replacement);
    this.parentElement = null;
  }

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  matchesSelector(selector: string): boolean {
    if (selector.startsWith('.')) {
      return this.className.split(/\s+/).includes(selector.slice(1));
    }
    if (selector.startsWith('[')) {
      const match = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(selector);
      if (!match) return false;
      const val = this.attributes.get(match[1]);
      return match[2] !== undefined ? val === match[2] : val !== undefined;
    }
    return this.tagName === selector.toLowerCase();
  }

  closest<T = MockElement>(selector: string): T | null {
    let curr: MockElement | null = this;
    while (curr) {
      if (curr.matchesSelector(selector)) return curr as unknown as T;
      curr = curr.parentElement;
    }
    return null;
  }

  querySelector(selector: string): MockElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): MockElement[] {
    const out: MockElement[] = [];
    const visit = (node: MockElement) => {
      for (const child of node.children) {
        if (child.matchesSelector(selector)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

test('resolveSceneDimensions returns canonical mobile and desktop geometry', () => {
  const compact = resolveSceneDimensions('mobile', 'compact', true, 14);
  assert.deepEqual(compact, {
    deviceWidth: 389,
    deviceHeight: 826,
    viewportWidth: 375,
    viewportHeight: 812,
    inset: 14,
  });

  const screenOnly = resolveSceneDimensions('mobile', 'standard', false, 16);
  assert.deepEqual(screenOnly, {
    deviceWidth: 412,
    deviceHeight: 924,
    viewportWidth: 412,
    viewportHeight: 924,
    inset: 0,
  });

  const desktop = resolveSceneDimensions('desktop', 'standard', true, 16);
  assert.deepEqual(desktop, {
    deviceWidth: DESKTOP_SCENE_DIMENSIONS.width + 16,
    deviceHeight: DESKTOP_SCENE_DIMENSIONS.height + 16,
    viewportWidth: 900,
    viewportHeight: 520,
    inset: 16,
  });
});

test('resolveSceneCaptureViewport isolates capture breakpoints to scene bounds', () => {
  assert.deepEqual(resolveSceneCaptureViewport(412.4, 923.7), { width: 412, height: 924 });
  assert.throws(() => resolveSceneCaptureViewport(0, 500));
});

test('truncateTextToWidth preserves short strings and adds ellipsis when overflowing', () => {
  const monoMeasure = (value: string) => value.length * 10;
  assert.equal(truncateTextToWidth('Hello', 100, monoMeasure), 'Hello');
  assert.equal(
    truncateTextToWidth('Will Peter Obi Win the 2027 presidential election', 120, monoMeasure),
    'Will Peter…',
  );
  assert.equal(truncateTextToWidth('Anything', 5, monoMeasure), '');
  assert.ok(measureTextAdvancePx('Google') > 0);
});

test('normalizeExportCloneDOM mirrors inputs, materializes sticky scroll, unscales stage, and strips overlays', () => {
  const head = new MockElement('head');
  const stage = new MockElement('div', { 'data-preview-size': 'standard' });
  const surface = new MockElement('div');
  const cloneRoot = new MockElement('div', { class: 'chrome-screen' });
  const topbar = new MockElement('div', { class: 'chrome-topbar' });
  const searchForm = new MockElement('form', { class: 'chrome-search-entry-bar' });
  const input = new MockElement('input', { type: 'text' });
  const clearBtn = new MockElement('button', { class: 'clear' });
  const results = new MockElement('div', { class: 'chrome-results' });
  const overlay = new MockElement('div', { class: 'chrome-menu-overlay' });
  const reactTrigger = new MockElement('button', { class: 'phone-message-react-trigger' });

  searchForm.appendChild(input);
  searchForm.appendChild(clearBtn);
  cloneRoot.appendChild(topbar);
  cloneRoot.appendChild(searchForm);
  cloneRoot.appendChild(results);
  cloneRoot.appendChild(overlay);
  cloneRoot.appendChild(reactTrigger);
  surface.appendChild(cloneRoot);
  stage.appendChild(surface);

  const mockDocument = {
    head,
    createElement: (tag: string) => new MockElement(tag),
  } as unknown as Document;

  const snapshot: ExportSourceSnapshot = {
    inputs: [
      {
        path: [1, 0],
        value: 'Will Peter Obi Win he 2027 presidential election',
        placeholder: 'Search Google',
        clientWidth: 180,
        clientHeight: 24,
        paddingLeft: 0,
        paddingRight: 0,
        paddingTop: 0,
        paddingBottom: 0,
        font: '400 15px Arial, Helvetica, sans-serif',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '15px',
        fontWeight: '400',
        fontStyle: 'normal',
        letterSpacing: 'normal',
        color: '#202124',
        placeholderColor: '#5f6368',
        textAlign: 'left',
      },
    ],
    scrollers: [
      {
        path: [],
        scrollTop: 140,
        scrollLeft: 0,
        scrollerHeight: 924,
        scrollerDisplay: 'block',
        flexDirection: 'column',
        gap: '0px',
        alignItems: 'stretch',
        justifyContent: 'flex-start',
        stickyHeaderPath: [0],
        stickyHeaderHeight: 54,
        overlayChildIndices: [3],
      },
    ],
    ellipses: [],
  };

  normalizeExportCloneDOM({
    sourceRoot: cloneRoot as unknown as HTMLElement,
    cloneRoot: cloneRoot as unknown as HTMLElement,
    clonedDocument: mockDocument,
    sourceWidth: 412,
    sourceHeight: 924,
    frameMode: 'screen',
    stripFrameBorderInScreenMode: true,
    hideSelectors: ['.phone-message-react-trigger'],
    stickyHeaderRules: [{ scrollerSelector: '.chrome-screen', headerSelector: '.chrome-topbar' }],
    snapshot,
  });

  // Stage wrapper unscaled cleanly.
  assert.equal(stage.style.getPropertyValue('width'), '412px');
  assert.equal(stage.style.getPropertyValue('height'), '924px');
  assert.equal(surface.style.getPropertyValue('transform'), 'none');

  // Root dimensions locked and border stripped in screen mode.
  assert.equal(cloneRoot.style.getPropertyValue('width'), '412px');
  assert.equal(cloneRoot.style.getPropertyValue('height'), '924px');
  assert.equal(cloneRoot.style.getPropertyValue('border-radius'), '0');

  // Freeze stylesheet injected.
  assert.ok(head.querySelector('[data-export-freeze="true"]'));

  // Hidden editor overlay removed.
  assert.equal(cloneRoot.querySelector('.phone-message-react-trigger'), null);

  // Input replaced by flex-centered mirror with truncated ellipsis.
  assert.equal(cloneRoot.querySelector('input'), null);
  const mirror = cloneRoot.querySelector('[data-export-input-mirror="true"]');
  assert.ok(mirror);
  assert.equal(mirror.style.getPropertyValue('display'), 'flex');
  assert.ok((mirror.children[0]?.textContent ?? '').endsWith('…'));

  // Sticky topbar remains pinned outside scroll viewport; overlay stays outside scroll track.
  const viewport = cloneRoot.querySelector('[data-export-scroll-viewport="true"]');
  const track = cloneRoot.querySelector('[data-export-scroll-track="true"]');
  assert.equal(topbar.style.getPropertyValue('position'), 'relative');
  assert.ok(viewport);
  assert.equal(viewport.style.getPropertyValue('height'), '870px');
  assert.equal(track?.style.getPropertyValue('margin-top') || (track as unknown as { style: Record<string, string> })?.style?.marginTop, '-140px');
  assert.equal(overlay.parentElement, cloneRoot);
});

test('normalizeExportCloneDOM preserves padded pill boxHeight for svgTextMirrors', () => {
  const head = new MockElement('head');
  const cloneRoot = new MockElement('div', { class: 'gmail-phone' });
  const pill = new MockElement('span', { class: 'gm-cat-pill' });
  pill.textContent = '18 new';
  cloneRoot.appendChild(pill);

  const mockDocument = {
    head,
    createElement: (tag: string) => new MockElement(tag),
  } as unknown as Document;

  normalizeExportCloneDOM({
    sourceRoot: cloneRoot as unknown as HTMLElement,
    cloneRoot: cloneRoot as unknown as HTMLElement,
    clonedDocument: mockDocument,
    sourceWidth: 412,
    sourceHeight: 924,
    snapshot: {
      inputs: [],
      scrollers: [],
      ellipses: [],
      svgTextMirrors: [
        {
          path: [0],
          text: '18 new',
          width: 36,
          height: 16,
          boxHeight: 22,
          font: '700 11px Roboto, sans-serif',
          fontFamily: 'Roboto, sans-serif',
          fontSize: '11px',
          fontWeight: '700',
          fontStyle: 'normal',
          letterSpacing: 'normal',
          color: '#ffffff',
          textAlign: 'center',
        },
      ],
    },
  });

  assert.equal(pill.style.getPropertyValue('box-sizing'), 'border-box');
  assert.equal(pill.style.getPropertyValue('height'), '22px');
  assert.equal(pill.style.getPropertyValue('min-height'), '22px');
  assert.equal(pill.children[0]?.textContent, '18 new');
});


test('waitForSceneRenderReadiness caches successful image decode per source and retries changed sources', async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  let decodeCount = 0;
  let source = 'https://assets.example.test/scene-image.webp';
  const image = {
    get currentSrc() { return source; },
    complete: true,
    decode: async () => { decodeCount += 1; },
    getAttribute: (name: string) => name === 'src' ? source : null,
  } as unknown as HTMLImageElement;
  const fonts = { ready: Promise.resolve() } as unknown as FontFaceSet;
  const root = {
    querySelectorAll: (selector: string) => selector === 'img' ? [image] : [],
  } as unknown as HTMLElement;

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { requestAnimationFrame: (callback: FrameRequestCallback) => callback(0) },
  });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { fonts },
  });

  try {
    await waitForSceneRenderReadiness(root);
    await waitForSceneRenderReadiness(root);
    assert.equal(decodeCount, 1);

    source = 'https://assets.example.test/updated-image.webp';
    await waitForSceneRenderReadiness(root);
    assert.equal(decodeCount, 2);
  } finally {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});
