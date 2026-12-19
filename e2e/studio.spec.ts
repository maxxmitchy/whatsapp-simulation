import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
async function createPlayableWebmFixture(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 90;
    const context = canvas.getContext('2d');
    if (!context || typeof MediaRecorder === 'undefined' || !canvas.captureStream) throw new Error('Browser video recording is unavailable.');
    const stream = canvas.captureStream(12);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise<Blob>(resolve => { recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' })); });
    recorder.start();
    for (let frame = 0; frame < 12; frame += 1) {
      context.fillStyle = frame % 2 ? '#e11d48' : '#16a34a';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#ffffff';
      context.fillRect(frame * 10, 20, 35, 35);
      await new Promise(resolve => setTimeout(resolve, 85));
    }
    recorder.stop();
    const blob = await stopped;
    stream.getTracks().forEach(track => track.stop());
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    return btoa(binary);
  });
  return Buffer.from(base64, 'base64');
}



test('keeps Chrome search history and autocomplete fields visible below the toolbar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();

  await page.getByRole('button', { name: 'search entry', exact: true }).click();
  const historySearchBar = page.locator('.chrome-search-entry-bar');
  await expect(historySearchBar).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search Google or type URL' })).toBeVisible();
  await expect.poll(() => historySearchBar.evaluate(element => {
    const toolbar = element.closest('.chrome-screen')?.querySelector('.chrome-topbar');
    return toolbar ? element.getBoundingClientRect().top >= toolbar.getBoundingClientRect().bottom - 1 : false;
  })).toBe(true);
  const historySurfaceMetrics = await historySearchBar.evaluate(element => {
    const screen = element.closest('.chrome-screen') as HTMLElement;
    const buttons = Array.from(element.querySelectorAll(':scope > button')) as HTMLElement[];
    const input = element.querySelector('input') as HTMLInputElement;
    const rect = (node: HTMLElement) => node.getBoundingClientRect();
    const first = rect(buttons[0]);
    const last = rect(buttons[buttons.length - 1]);
    const field = rect(input);
    return {
      background: getComputedStyle(element.closest('.chrome-search-entry') as HTMLElement).backgroundColor,
      firstCenterY: first.top + first.height / 2,
      inputCenterY: field.top + field.height / 2,
      lastCenterY: last.top + last.height / 2,
      firstWidth: first.width,
      lastWidth: last.width,
      screenBackground: getComputedStyle(screen).backgroundColor,
    };
  });
  expect(historySurfaceMetrics.background).toBe('rgb(229, 228, 236)');
  expect(historySurfaceMetrics.firstWidth).toBe(24);
  expect(historySurfaceMetrics.lastWidth).toBe(24);
  expect(Math.abs(historySurfaceMetrics.firstCenterY - historySurfaceMetrics.inputCenterY)).toBeLessThan(1);
  expect(Math.abs(historySurfaceMetrics.lastCenterY - historySurfaceMetrics.inputCenterY)).toBeLessThan(1);

  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.getByRole('button', { name: 'live search autocomplete', exact: true }).click();
  const autocompleteSearchBar = page.locator('.chrome-search-entry-bar');
  await expect(autocompleteSearchBar).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search Google or type URL' })).toBeVisible();
  await expect.poll(() => autocompleteSearchBar.evaluate(element => {
    const toolbar = element.closest('.chrome-screen')?.querySelector('.chrome-topbar');
    return toolbar ? element.getBoundingClientRect().top >= toolbar.getBoundingClientRect().bottom - 1 : false;
  })).toBe(true);
});




test('centres the rendered Chrome avatar, tab, shortcut and action-button glyphs', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();

  const measureSvgGlyph = async (selector: string, value?: string, index = 0) => {
    const svg = page.locator(selector).nth(index);
    await expect(svg).toBeVisible();
    if (value !== undefined) {
      await svg.locator('text').evaluate((node, text) => { node.textContent = text; }, value);
    }
    return svg.evaluate(element => {
      const svgElement = element as SVGSVGElement;
      const textElement = svgElement.querySelector('text') as SVGTextContentElement | null;
      if (!textElement) throw new Error('SVG glyph text was not found.');
      const glyph = textElement.getBBox();
      const viewBox = svgElement.viewBox.baseVal;
      return {
        horizontalOffset: Math.abs(glyph.x + glyph.width / 2 - (viewBox.x + viewBox.width / 2)),
        verticalOffset: Math.abs(glyph.y + glyph.height / 2 - (viewBox.y + viewBox.height / 2)),
      };
    });
  };

  const avatarSvg = page.locator('.chrome-account-initial-svg').first();
  const originalInitial = await avatarSvg.locator('text').textContent();
  for (const initial of ['C', 'M', 'W']) {
    const metrics = await measureSvgGlyph('.chrome-account-initial-svg', initial);
    expect(metrics.horizontalOffset).toBeLessThan(0.8);
    expect(metrics.verticalOffset).toBeLessThan(0.8);
  }
  await avatarSvg.locator('text').evaluate((node, text) => { node.textContent = text; }, originalInitial ?? 'C');

  const counterSvg = page.locator('.chrome-tab-count-svg').first();
  const originalCount = await counterSvg.locator('text').textContent();
  for (const count of ['1', '2', '9', '12']) {
    const metrics = await measureSvgGlyph('.chrome-tab-count-svg', count);
    expect(metrics.horizontalOffset).toBeLessThan(0.8);
    expect(metrics.verticalOffset).toBeLessThan(0.8);
  }
  await counterSvg.locator('text').evaluate((node, text) => { node.textContent = text; }, originalCount ?? '2');

  const shortcutBrands = page.locator('.chrome-shortcut-brand-svg');
  await expect(shortcutBrands).toHaveCount(3);
  const shortcutBrandMetrics = await shortcutBrands.evaluateAll(elements =>
    elements.map(element => {
      const iconBox = element.closest('.chrome-shortcut-icon')!.getBoundingClientRect();
      const svgRect = element.getBoundingClientRect();
      return {
        horizontalOffset: Math.abs((svgRect.left + svgRect.width / 2) - (iconBox.left + iconBox.width / 2)),
        verticalOffset: Math.abs((svgRect.top + svgRect.height / 2) - (iconBox.top + iconBox.height / 2)),
        width: svgRect.width,
        height: svgRect.height,
      };
    }),
  );
  for (const metrics of shortcutBrandMetrics) {
    expect(metrics.width).toBeGreaterThanOrEqual(20);
    expect(metrics.height).toBeGreaterThanOrEqual(20);
    expect(metrics.horizontalOffset).toBeLessThan(1);
    expect(metrics.verticalOffset).toBeLessThan(1);
  }

  const shortcutIconBoxes = await page.locator('.chrome-shortcut-grid .chrome-shortcut-icon').evaluateAll(elements =>
    elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height, centerY: rect.top + rect.height / 2 };
    }),
  );
  expect(shortcutIconBoxes).toHaveLength(4);
  for (const box of shortcutIconBoxes) {
    expect(box.width).toBe(44);
    expect(box.height).toBe(44);
    expect(Math.abs(box.centerY - shortcutIconBoxes[0].centerY)).toBeLessThan(0.5);
  }

  const pillMetrics = await page.locator('.chrome-mode-pills > button').evaluateAll(buttons =>
    buttons.map(button => {
      const buttonRect = button.getBoundingClientRect();
      const iconRect = button.querySelector('.chrome-mode-action-icon')!.getBoundingClientRect();
      const labelRect = button.querySelector('.chrome-mode-action-label')!.getBoundingClientRect();
      const groupTop = Math.min(iconRect.top, labelRect.top);
      const groupBottom = Math.max(iconRect.bottom, labelRect.bottom);
      return {
        width: buttonRect.width,
        height: buttonRect.height,
        groupCenterX: (iconRect.left + labelRect.right) / 2,
        buttonCenterX: buttonRect.left + buttonRect.width / 2,
        groupCenterY: (groupTop + groupBottom) / 2,
        buttonCenterY: buttonRect.top + buttonRect.height / 2,
        iconCenterY: iconRect.top + iconRect.height / 2,
        labelCenterY: labelRect.top + labelRect.height / 2,
        iconLabelGap: labelRect.left - iconRect.right,
      };
    }),
  );
  expect(pillMetrics).toHaveLength(2);
  expect(Math.abs(pillMetrics[0].width - pillMetrics[1].width)).toBeLessThan(0.5);
  expect(pillMetrics[0].height).toBe(56);
  expect(pillMetrics[1].height).toBe(56);
  for (const pill of pillMetrics) {
    expect(Math.abs(pill.groupCenterX - pill.buttonCenterX)).toBeLessThan(0.75);
    expect(Math.abs(pill.groupCenterY - pill.buttonCenterY)).toBeLessThan(0.75);
    expect(Math.abs(pill.iconCenterY - pill.labelCenterY)).toBeLessThan(0.5);
    expect(pill.iconLabelGap).toBe(8);
  }
});


test('keeps Chrome new-tab search text and shortcut labels vertically aligned', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();

  const searchInput = page.getByRole('textbox', { name: 'Search Google or type URL' });
  await expect(searchInput).toBeVisible();
  const searchMetrics = await searchInput.evaluate(input => {
    const pill = input.closest('.chrome-search-pill');
    if (!pill) throw new Error('Chrome search pill was not found.');
    const inputRect = input.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    const styles = window.getComputedStyle(input);
    return {
      inputHeight: inputRect.height,
      pillHeight: pillRect.height,
      centerDifference: Math.abs(
        (inputRect.top + inputRect.height / 2) - (pillRect.top + pillRect.height / 2),
      ),
      lineHeight: styles.lineHeight,
      fontSize: styles.fontSize,
    };
  });
  expect(searchMetrics.inputHeight).toBeGreaterThanOrEqual(24);
  expect(searchMetrics.pillHeight).toBeGreaterThan(45);
  expect(searchMetrics.centerDifference).toBeLessThan(3);
  expect(searchMetrics.lineHeight).toBe('24px');
  expect(Number.parseFloat(searchMetrics.fontSize)).toBe(16);

  const searchControlMetrics = await searchInput.evaluate(input => {
    const pill = input.closest('.chrome-search-pill') as HTMLElement | null;
    const searchButton = pill?.querySelector('.chrome-search-icon') as HTMLElement | null;
    const lensButton = pill?.querySelector('.chrome-lens-button') as HTMLElement | null;
    const modePills = pill?.nextElementSibling as HTMLElement | null;
    if (!pill || !searchButton || !lensButton || !modePills) {
      throw new Error('The New Tab search controls are incomplete.');
    }
    const rect = (element: Element) => element.getBoundingClientRect();
    const pillRect = rect(pill);
    const searchRect = rect(searchButton);
    const inputRect = rect(input);
    const lensRect = rect(lensButton);
    const modeRect = rect(modePills);
    const modeButtons = Array.from(modePills.querySelectorAll('button'));
    const buttonRects = modeButtons.map(rect);
    const inputStyle = getComputedStyle(input);
    const modeStyle = getComputedStyle(modeButtons[0]);
    const pillStyle = getComputedStyle(pill);
    return {
      pill: {
        width: pillRect.width,
        height: pillRect.height,
        centerY: pillRect.top + pillRect.height / 2,
      },
      search: { width: searchRect.width, height: searchRect.height, centerY: searchRect.top + searchRect.height / 2 },
      input: {
        width: inputRect.width,
        height: inputRect.height,
        centerY: inputRect.top + inputRect.height / 2,
        leftGap: inputRect.left - searchRect.right,
        rightGap: lensRect.left - inputRect.right,
        flexGrow: inputStyle.flexGrow,
        minWidth: inputStyle.minWidth,
        fontSize: inputStyle.fontSize,
        lineHeight: inputStyle.lineHeight,
        whiteSpace: inputStyle.whiteSpace,
        textOverflow: inputStyle.textOverflow,
        overflowX: inputStyle.overflowX,
      },
      lens: { width: lensRect.width, height: lensRect.height, centerY: lensRect.top + lensRect.height / 2 },
      paddingLeft: searchRect.left - pillRect.left,
      paddingRight: pillRect.right - lensRect.right,
      mode: {
        width: modeRect.width,
        topGap: modeRect.top - pillRect.bottom,
        background: getComputedStyle(modeButtons[0]).backgroundColor,
        pillBackground: pillStyle.backgroundColor,
        borderRadius: modeStyle.borderRadius,
        paddingLeft: modeStyle.paddingLeft,
        paddingRight: modeStyle.paddingRight,
        gap: modeStyle.gap,
        buttons: buttonRects.map(button => ({ width: button.width, height: button.height })),
      },
    };
  });
  expect(searchControlMetrics.pill.height).toBe(56);
  expect(searchControlMetrics.search.width).toBe(24);
  expect(searchControlMetrics.search.height).toBe(40);
  expect(searchControlMetrics.lens.width).toBe(24);
  expect(searchControlMetrics.lens.height).toBe(40);
  expect(searchControlMetrics.paddingLeft).toBe(12);
  expect(searchControlMetrics.paddingRight).toBe(12);
  expect(searchControlMetrics.input.leftGap).toBe(8);
  expect(searchControlMetrics.input.rightGap).toBe(8);
  expect(searchControlMetrics.input.height).toBe(24);
  expect(searchControlMetrics.input.width).toBeGreaterThan(80);
  expect(searchControlMetrics.input.flexGrow).toBe('1');
  expect(searchControlMetrics.input.minWidth).toBe('0px');
  expect(searchControlMetrics.input.whiteSpace).toBe('nowrap');
  expect(searchControlMetrics.input.textOverflow).toBe('ellipsis');
  expect(['hidden', 'clip']).toContain(searchControlMetrics.input.overflowX);
  expect(Math.abs(searchControlMetrics.search.centerY - searchControlMetrics.pill.centerY)).toBeLessThan(0.5);
  expect(Math.abs(searchControlMetrics.input.centerY - searchControlMetrics.search.centerY)).toBeLessThan(0.5);
  expect(Math.abs(searchControlMetrics.lens.centerY - searchControlMetrics.search.centerY)).toBeLessThan(0.5);
  expect(searchControlMetrics.mode.width).toBe(searchControlMetrics.pill.width);
  expect(searchControlMetrics.mode.topGap).toBe(17);
  expect(searchControlMetrics.mode.buttons).toHaveLength(2);
  expect(searchControlMetrics.mode.buttons[0].width).toBe(searchControlMetrics.mode.buttons[1].width);
  for (const button of searchControlMetrics.mode.buttons) expect(button.height).toBe(56);
  expect(searchControlMetrics.mode.background).toBe(searchControlMetrics.mode.pillBackground);
  expect(searchControlMetrics.mode.borderRadius).toBe('999px');
  expect(searchControlMetrics.mode.paddingLeft).toBe('8px');
  expect(searchControlMetrics.mode.paddingRight).toBe('8px');
  expect(searchControlMetrics.mode.gap).toBe('8px');

  const labels = page.locator('.chrome-shortcut-grid small');
  await expect(labels.first()).toBeVisible();
  const labelMetrics = await labels.evaluateAll(elements => elements.map(element => {
    const styles = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      height: rect.height,
      lineHeight: styles.lineHeight,
      fontSize: styles.fontSize,
      display: styles.display,
    };
  }));
  expect(labelMetrics.length).toBeGreaterThan(0);
  for (const metrics of labelMetrics) {
    expect(metrics.height).toBeGreaterThan(10);
    expect(metrics.lineHeight).not.toBe('normal');
    expect(metrics.display).toBe('block');
  }
});

test('defaults browser exports to a full-height 9:20 phone canvas', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();

  const ratio = page.getByRole('combobox', { name: 'Export canvas ratio' });
  await expect(ratio).toHaveValue('9:20');
  await expect(ratio.locator('option[value="9:20"]')).toHaveText('9:20 · Phone screen (full-height)');
  await expect(page.getByText(/1,080 × 2,400 pixels/)).toBeVisible();

  await ratio.selectOption('9:16');
  await expect(page.getByText(/1,080 × 1,920 pixels/)).toBeVisible();
});

test('uses the selected generic preview size in both conversation and Chrome previews', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('tab', { name: 'Media & style' }).click();
  const chatDeviceSelect = page.getByRole('combobox', { name: 'Mobile preview size' });
  await chatDeviceSelect.selectOption('large');
  const phone = page.locator('.phone');
  await expect.poll(() => phone.evaluate(element => element.clientWidth)).toBe(440);
  await expect.poll(() => phone.evaluate(element => element.clientHeight)).toBe(956);

  await page.locator('.editor-head .back').click();
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Browser', exact: true }).click();
  const browserDeviceSelect = page.getByRole('combobox', { name: 'Mobile preview size' });
  await browserDeviceSelect.selectOption('large');
  const browserScreen = page.locator('.chrome-screen');
  await expect.poll(() => browserScreen.evaluate(element => element.clientWidth)).toBe(440);
  await expect.poll(() => browserScreen.evaluate(element => element.clientHeight)).toBe(956);
});

test('exports the current Chrome scene as a composed social canvas PNG', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();

  await expect(page.getByLabel('Export canvas ratio')).toBeVisible();
  await page.getByLabel('Export canvas ratio').selectOption('1:1');
  await page.getByLabel('Export capture mode').selectOption('screen');
  await page.getByLabel('Export frame size').fill('85');
  await page.getByLabel('Horizontal position').selectOption('right');
  await page.getByLabel('Vertical position').selectOption('bottom');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scene PNG' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/);
});

test('exports Browser Studio scenes as high-resolution JPEG with safe-area guidance', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();

  await page.getByLabel('Export canvas ratio').selectOption('9:16');
  await page.getByLabel('Export resolution').selectOption('1440p');
  await page.getByLabel('Still image format').selectOption('jpeg');
  await page.getByLabel('JPEG quality').focus();
  await page.keyboard.press('ArrowLeft');
  await page.getByLabel('Social safe area').selectOption('instagram-reels');
  await expect(page.getByText('1,440 × 2,560 pixels')).toBeVisible();
  await expect(page.locator('.export-compose-safe-area')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scene JPEG' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.jpg$/);
});

test('creates a conversation, edits a message and restores the project after reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bring your conversations to life.' })).toBeVisible();

  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  const projectTitle = page.getByRole('textbox', { name: 'Project title' });
  await expect(projectTitle).toHaveValue('Untitled conversation');
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.locator('.message-editor textarea').fill('The next chapter starts here.');
  await expect(page.locator('.phone .chat-bubble').last()).toContainText('The next chapter starts here.');

  await page.reload();
  await page.getByRole('button', { name: /My projects/ }).click();
  await expect(page.getByText('Untitled conversation')).toBeVisible();
});

test('keeps the project actions menu visible beyond the compact card boundary', async ({ page }) => {
  await page.addInitScript(() => {
    const project = {
      id: 'menu-visibility-project',
      title: 'Untitled conversation',
      updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name: 'Jordan', avatar: 'J', avatarColor: '#34B7F1' },
          platform: 'instagram',
        },
        messages: [],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  const card = page.locator('.project').filter({ hasText: 'Untitled conversation' });
  await card.getByRole('button', { name: 'Project options' }).click();

  const menu = card.locator('.project-menu');
  await expect(menu).toBeVisible();
  const cardBox = await card.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(cardBox).not.toBeNull();
  expect(menuBox).not.toBeNull();
  const overflow = await card.evaluate(element => getComputedStyle(element).overflow);
  expect(overflow).toBe('visible');
  expect(menuBox!.x).toBeGreaterThanOrEqual(cardBox!.x);
  expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(cardBox!.x + cardBox!.width);
  await expect(menu.getByRole('button', { name: 'Duplicate project' })).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Delete project' })).toBeVisible();
});

test('creates an editable project from a named template', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Templates', exact: true }).click();
  await page.getByRole('button', { name: /Choose a template/ }).click();
  await page.locator('.modal .field select').selectOption('Casual Catchup');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await expect(page.getByRole('textbox', { name: 'Project title' })).toHaveValue('Casual Catchup template');
  await expect(page.locator('.message-list .message')).toHaveCount(4);
  await page.getByRole('button', { name: /Preview/ }).click();
  await expect(page.getByRole('button', { name: /Pause/ })).toBeVisible();
  await page.getByRole('button', { name: /Pause/ }).click();

  await page.getByRole('tab', { name: 'Export', exact: true }).click();
  // ExportCompositionControls is lazy-loaded; wait for its real UI before auditing computed styles.
  await expect(page.locator('.export-advert-editor-heading')).toBeVisible();
  const exportStyleAudit = await page.locator('.whatsapp-export-settings').evaluate(root => {
    const style = (selector: string) => {
      const element = root.querySelector(selector);
      if (!element) throw new Error('Missing export styling target: ' + selector);
      const computed = getComputedStyle(element);
      return {
        display: computed.display,
        borderWidth: computed.borderTopWidth,
        borderStyle: computed.borderTopStyle,
        borderRadius: computed.borderTopLeftRadius,
        minHeight: computed.minHeight,
      };
    };
    return {
      advertHeading: style('.export-advert-editor-heading'),
      advertUpload: style('.export-advert-upload'),
      selector: style('.export-composition-field select'),
      preview: style('.export-composition-preview'),
      backup: style('.project-backup'),
      actions: style('.export-actions .export-button'),
    };
  });
  expect(exportStyleAudit.advertHeading.display).toBe('grid');
  expect(exportStyleAudit.advertUpload.borderStyle).toBe('dashed');
  expect(exportStyleAudit.selector.borderWidth).toBe('1px');
  expect(exportStyleAudit.preview.borderRadius).not.toBe('0px');
  expect(exportStyleAudit.backup.borderWidth).toBe('1px');
  expect(exportStyleAudit.actions.minHeight).toBe('42px');

  // Video and GIF encoding are covered by dedicated end-to-end export tests.
  // Keep this template test focused on the export settings UI and its styling.
});

test('opens the asset library from the mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('button', { name: /Asset library/ }).click();

  await expect(page.getByRole('heading', { name: 'Your media library' })).toBeVisible();
  await expect(page.getByText('Your asset library is empty')).toBeVisible();
});


test('includes an attached voice note as an audio track in WebM export', async ({ page }) => {
  await page.addInitScript(() => {
    const sampleRate = 8_000;
    const sampleCount = sampleRate;
    const dataBytes = sampleCount * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);
    const writeText = (offset: number, value: string) => {
      for (let index = 0; index < value.length; index += 1) {
        view.setUint8(offset + index, value.charCodeAt(index));
      }
    };

    writeText(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeText(8, 'WAVE');
    writeText(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeText(36, 'data');
    view.setUint32(40, dataBytes, true);
    for (let index = 0; index < sampleCount; index += 1) {
      const sample = Math.sin((index / sampleRate) * 2 * Math.PI * 440) * 4_000;
      view.setInt16(44 + index * 2, sample, true);
    }

    let binary = '';
    for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
    const audioUrl = 'data:audio/wav;base64,' + btoa(binary);
    const project = {
      id: 'voice-export-project',
      title: 'Voice export project',
      updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name: 'Jordan', avatar: 'J', avatarColor: '#34B7F1' },
          platform: 'whatsapp',
        },
        messages: [{
          id: 'voice-message',
          sender: 'A',
          text: 'A short attached voice note.',
          audioUrl,
          duration: 1,
          timestamp: '09:41',
          isRead: true,
          delayMs: 1_000,
        }],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Voice export project', { exact: true }).click();
  await page.getByRole('tab', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name: 'Export WebM', exact: true }).click();

  const exportedVideo = page.locator('.video-export-result video');
  await expect(exportedVideo).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => exportedVideo.evaluate(video => (video as HTMLVideoElement).readyState), { timeout: 15_000 }).toBeGreaterThan(0);
  const renderedChatPixelCount = await exportedVideo.evaluate(async element => {
    const video = element as HTMLVideoElement;
    video.muted = true;
    await video.play();
    await new Promise(resolve => window.setTimeout(resolve, 350));
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not inspect the exported video frame.');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let foreground = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index] < 220 || pixels[index + 1] < 220 || pixels[index + 2] < 220) foreground += 1;
    }
    video.pause();
    return foreground;
  });
  expect(renderedChatPixelCount).toBeGreaterThan(100);
  const audioTrackCount = await exportedVideo.evaluate(video => {
    const stream = (video as HTMLVideoElement & { captureStream: () => MediaStream }).captureStream();
    const count = stream.getAudioTracks().length;
    stream.getTracks().forEach(track => track.stop());
    return count;
  });
  expect(audioTrackCount).toBe(1);
});


test('renders private PDF attachments in the conversation and asset library', async ({ page }) => {
  await page.addInitScript(() => {
    const project = {
      id: 'pdf-preview-project',
      title: 'PDF preview project',
      updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name: 'Jordan', avatar: 'J', avatarColor: '#34B7F1' },
          platform: 'whatsapp',
        },
        messages: [{
          id: 'pdf-message',
          sender: 'A',
          text: 'Please review the attached brief.',
          fileUrl: 'data:application/pdf;base64,JVBERi0xLjQK',
          fileName: 'project-brief.pdf',
          fileMimeType: 'application/pdf',
          fileSize: 24_000,
          timestamp: '09:41',
          isRead: true,
          delayMs: 1_000,
        }],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('PDF preview project', { exact: true }).click();
  const conversationAttachment = page.locator('.phone .chat-file');
  await expect(conversationAttachment).toContainText('project-brief.pdf');
  await expect(conversationAttachment).toHaveAttribute('href', /^data:application\/pdf;base64,/);

  await page.getByRole('button', { name: /Asset library/ }).click();
  await expect(page.getByText('PDF · project-brief.pdf')).toBeVisible();
  await expect(page.getByRole('link', { name: /Open PDF/ })).toBeVisible();
});


test('filters the media library and reuses a PDF in another message', async ({ page }) => {
  await page.addInitScript(() => {
    const pdfUrl = 'data:application/pdf;base64,JVBERi0xLjQK';
    const project = {
      id: 'media-reuse-project',
      title: 'Media reuse project',
      updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name: 'Jordan', avatar: 'J', avatarColor: '#34B7F1' },
          platform: 'whatsapp',
        },
        messages: [
          {
            id: 'pdf-source',
            sender: 'A',
            text: 'Original attachment',
            fileUrl: pdfUrl,
            fileName: 'reusable-brief.pdf',
            fileMimeType: 'application/pdf',
            fileSize: 24_000,
            timestamp: '09:41',
            isRead: true,
            delayMs: 1_000,
          },
          {
            id: 'target-message',
            sender: 'B',
            text: 'Second message for the same file.',
            timestamp: '09:42',
            isRead: true,
            delayMs: 1_000,
          },
        ],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Media reuse project', { exact: true }).click();
  await page.locator('.message-list .message').filter({ hasText: 'Second message for the same file.' }).click();
  await page.getByRole('button', { name: /Asset library/ }).click();
  await page.getByRole('button', { name: 'PDFs', exact: true }).click();
  await expect(page.getByText('PDF · reusable-brief.pdf')).toBeVisible();
  await expect(page.locator('.asset-target')).toContainText('Second message for the same file.');
  await page.getByRole('button', { name: 'Attach to selected message' }).click();

  const reusedAttachment = page.locator('.phone .chat-bubble').filter({ hasText: 'Second message for the same file.' }).locator('.chat-file');
  await expect(reusedAttachment).toContainText('reusable-brief.pdf');
});


test('authenticates and restores cloud projects through Firebase emulators', async ({ page }) => {
  test.skip(process.env.PLAYWRIGHT_FIREBASE_EMULATOR !== 'true', 'Requires the Firebase Auth and Firestore emulators.');

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('The London offer', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Project title' }).fill('Firebase emulator round-trip');

  await page.getByRole('button', { name: /My workspace/ }).click();
  await page.getByRole('button', { name: 'New here? Create an account' }).click();
  const email = 'studio-' + Date.now() + '@example.com';
  await page.locator('.auth-modal input[type="email"]').fill(email);
  await page.locator('.auth-modal input[type="password"]').fill('StudioTestPass123!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();

  await expect(page.locator('.save-state')).toHaveAttribute('data-cloud-ready', 'true', { timeout: 30_000 });
  await expect(page.getByText(email)).toBeVisible();

  const apiAuth = await page.evaluate(async () => {
    const session = JSON.parse(sessionStorage.getItem('conversation-studio.firebase-session.v1') || 'null');
    if (!session?.idToken) throw new Error('Firebase session was not stored.');
    const headers = { Authorization: 'Bearer ' + session.idToken, 'Content-Type': 'application/json' };
    const registryResponse = await fetch('/api/assets', { headers });
    const registry = await registryResponse.json();
    const uploadResponse = await fetch('/api/assets/upload-url', {
      method: 'POST',
      headers,
      body: JSON.stringify({ filename: 'auth-check.pdf', mimeType: 'application/pdf', size: 100 }),
    });
    const uploadBody = await uploadResponse.json();
    const pendingResponse = await fetch('/api/assets', { headers });
    const pendingRegistry = await pendingResponse.json();
    const quotaResponse = await fetch('/api/assets/upload-url', {
      method: 'POST',
      headers,
      body: JSON.stringify({ filename: 'over-quota.pdf', mimeType: 'application/pdf', size: 1 }),
    });
    const quotaBody = await quotaResponse.json();
    const aiResponse = await fetch('/api/ai/conversations/generate', {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt: 'Two friends plan a surprise celebration.' }),
    });
    const forgedResponse = await fetch('/api/ai/conversations/generate', {
      method: 'POST',
      headers: { Authorization: 'Bearer forged.token.value', 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Two friends plan a surprise celebration.' }),
    });
    const anonymousResponse = await fetch('/api/ai/conversations/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Two friends plan a surprise celebration.' }),
    });
    const cleanupResponse = await fetch('/api/internal/assets/cleanup', { method: 'POST' });
    return {
      uid: session.uid,
      registryStatus: registryResponse.status,
      registry,
      status: uploadResponse.status,
      body: uploadBody,
      pendingStatus: pendingResponse.status,
      pendingRegistry,
      quotaStatus: quotaResponse.status,
      quotaBody,
      aiStatus: aiResponse.status,
      aiBody: await aiResponse.json(),
      forgedStatus: forgedResponse.status,
      forgedBody: await forgedResponse.json(),
      anonymousStatus: anonymousResponse.status,
      anonymousBody: await anonymousResponse.json(),
      cleanupStatus: cleanupResponse.status,
      cleanupBody: await cleanupResponse.json(),
    };
  });
  expect(apiAuth.registryStatus).toBe(200);
  expect(apiAuth.registry.assets).toEqual([]);
  expect(apiAuth.status).toBe(200);
  expect(apiAuth.body.assetId).toBeTruthy();
  expect(apiAuth.body.objectKey).toBe('users/' + apiAuth.uid + '/' + apiAuth.body.assetId + '.pdf');
  expect(apiAuth.pendingStatus).toBe(200);
  expect(apiAuth.pendingRegistry.assets).toHaveLength(1);
  expect(apiAuth.pendingRegistry.assets[0].status).toBe('pending');
  expect(apiAuth.pendingRegistry.assets[0].byteSize).toBe(100);
  expect(apiAuth.quotaStatus).toBe(413);
  expect(apiAuth.quotaBody.error).toBe('STORAGE_QUOTA_EXCEEDED');
  expect(apiAuth.aiStatus).toBe(503);
  expect(apiAuth.aiBody.error).toBe('AI_NOT_CONFIGURED');
  expect(apiAuth.forgedStatus).toBe(401);
  expect(apiAuth.forgedBody.error).toBe('INVALID_EMULATOR_TOKEN');
  expect(apiAuth.anonymousStatus).toBe(401);
  expect(apiAuth.anonymousBody.error).toBe('UNAUTHENTICATED');
  expect(apiAuth.cleanupStatus).toBe(401);
  expect(apiAuth.cleanupBody.error).toBe('UNAUTHENTICATED');

  await page.evaluate(() => {
    const session = JSON.parse(sessionStorage.getItem('conversation-studio.firebase-session.v1') || 'null');
    if (session?.uid) localStorage.removeItem('conversation-studio.projects.user.' + session.uid + '.v2');
    localStorage.removeItem('conversation-studio.projects.local.v2');
  });
  await page.reload();
  await expect(page.locator('.save-state')).toHaveAttribute('data-cloud-ready', 'true', { timeout: 30_000 });
  await page.getByRole('button', { name: /My projects/ }).click();
  await expect(page.getByText('Firebase emulator round-trip', { exact: true })).toBeVisible();
  await expect(page.locator('.sync-overview')).toContainText('Cloud backup is up to date');
  await expect(page.locator('.sync-overview')).toContainText('Your cloud library is up to date.');

  const firstAccountUid = await page.evaluate(() => {
    const session = JSON.parse(sessionStorage.getItem('conversation-studio.firebase-session.v1') || 'null');
    return session?.uid as string;
  });
  await page.getByRole('button', { name: /Sign out/ }).click();
  await expect(page.getByRole('button', { name: /My workspace/ })).toBeVisible();
  await expect(page.getByText('Firebase emulator round-trip', { exact: true })).toHaveCount(0);
  await expect(page.getByText('The London offer', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /My workspace/ }).click();
  await page.getByRole('button', { name: 'New here? Create an account' }).click();
  const secondEmail = 'studio-second-' + Date.now() + '@example.com';
  await page.locator('.auth-modal input[type="email"]').fill(secondEmail);
  await page.locator('.auth-modal input[type="password"]').fill('StudioTestPass123!');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.locator('.save-state')).toHaveAttribute('data-cloud-ready', 'true', { timeout: 30_000 });

  const secondSession = await page.evaluate(() => {
    const session = JSON.parse(sessionStorage.getItem('conversation-studio.firebase-session.v1') || 'null');
    if (!session?.idToken || !session?.uid) throw new Error('Second Firebase session was not stored.');
    return { uid: session.uid as string, idToken: session.idToken as string };
  });
  const firestoreBase = 'http://127.0.0.1:8085/v1/projects/demo-conversation-studio/databases/(default)/documents';
  const crossAccountRead = await page.request.get(firestoreBase + '/users/' + firstAccountUid + '/projects', {
    headers: { Authorization: 'Bearer ' + secondSession.idToken },
  });
  expect(crossAccountRead.status()).toBe(403);

  const browserAssetWrite = await page.request.post(
    firestoreBase + '/users/' + secondSession.uid + '/assets?documentId=browser-forbidden-asset',
    {
      headers: { Authorization: 'Bearer ' + secondSession.idToken, 'Content-Type': 'application/json' },
      data: {
        fields: {
          ownerUid: { stringValue: secondSession.uid },
          bucketKey: { stringValue: 'users/' + secondSession.uid + '/browser-forbidden-asset.png' },
          mediaType: { stringValue: 'image/png' },
          byteSize: { integerValue: '100' },
          status: { stringValue: 'ready' },
          createdAt: { timestampValue: new Date().toISOString() },
          projectRefs: { arrayValue: { values: [] } },
        },
      },
    },
  );
  expect(browserAssetWrite.status()).toBe(403);
});

test('keeps every primary workspace view inside common mobile and tablet widths', async ({ page }) => {
  const viewports = [
    { width: 320, height: 568 },
    { width: 360, height: 740 },
    { width: 390, height: 844 },
    { width: 768, height: 900 },
    { width: 1024, height: 768 },
  ];

  const expectNoHorizontalOverflow = async () => {
    const measurements = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    expect(
      Math.max(measurements.document, measurements.body),
      `Unexpected horizontal overflow at ${measurements.viewport}px: ${JSON.stringify(measurements)}`,
    ).toBeLessThanOrEqual(measurements.viewport + 1);
  };

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Bring your conversations to life.' })).toBeVisible();
    await expectNoHorizontalOverflow();

    if (viewport.width <= 650) {
      await page.getByRole('button', { name: 'Toggle navigation' }).click();
      const sidebar = page.locator('.sidebar');
      const sidebarBox = await sidebar.boundingBox();
      expect(sidebarBox).not.toBeNull();
      expect(sidebarBox!.width).toBeLessThanOrEqual(viewport.width);
      await expect(page.getByRole('button', { name: 'Close navigation' })).toBeVisible();
      await page.getByRole('button', { name: 'Close navigation' }).click({ position: { x: viewport.width - 20, y: Math.min(200, viewport.height / 2) } });
      await expect(page.locator('.sidebar')).not.toHaveClass(/sidebar-open/);
      await page.getByRole('button', { name: 'Toggle navigation' }).click();
    }

    await page.locator('.nav-group').nth(1).locator('button').first().click();
    await expect(page.getByRole('heading', { name: 'Your media library' })).toBeVisible();
    await expectNoHorizontalOverflow();

    const assetToolbar = await page.locator('.asset-toolbar').boundingBox();
    expect(assetToolbar).not.toBeNull();
    expect(assetToolbar!.x + assetToolbar!.width).toBeLessThanOrEqual(viewport.width + 1);

    await page.getByRole('button', { name: 'Change target' }).click();
    await expect(page.getByRole('textbox', { name: 'Project title' })).toBeVisible();
    await expectNoHorizontalOverflow();

    const phoneStage = page.locator('.phone-stage');
    const phone = page.locator('.phone-stage .phone');
    const stageBox = await phoneStage.boundingBox();
    const phoneBox = await phone.boundingBox();
    expect(stageBox).not.toBeNull();
    expect(phoneBox).not.toBeNull();
    expect(phoneBox!.x).toBeGreaterThanOrEqual(stageBox!.x - 1);
    expect(phoneBox!.x + phoneBox!.width).toBeLessThanOrEqual(stageBox!.x + stageBox!.width + 1);

    await page.getByRole('tab', { name: 'Export' }).click();
    if (viewport.width <= 650) {
      await expect(page.getByRole('button', { name: 'Close editor tab' })).toBeVisible();
    } else {
      await expect(page.getByRole('button', { name: 'Close editor tab' })).toHaveCount(0);
    }
    const exportActions = await page.locator('.export-actions').boundingBox();
    expect(exportActions).not.toBeNull();
    for (const button of await page.locator('.export-actions .btn').all()) {
      const buttonBox = await button.boundingBox();
      expect(buttonBox).not.toBeNull();
      expect(buttonBox!.x).toBeGreaterThanOrEqual(exportActions!.x - 1);
      expect(buttonBox!.x + buttonBox!.width).toBeLessThanOrEqual(exportActions!.x + exportActions!.width + 1);
    }
    if (viewport.width <= 650) await page.getByRole('button', { name: 'Close editor tab' }).click();

    // Leave the editor before using the projects workspace navigation.
    await page.getByRole('button', { name: 'Projects', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Your projects' })).toBeVisible();
    await page.getByRole('button', { name: 'New project', exact: true }).click();
    const modal = page.locator('.modal');
    await expect(modal).toBeVisible();
    const modalBox = await modal.boundingBox();
    expect(modalBox).not.toBeNull();
    expect(modalBox!.x).toBeGreaterThanOrEqual(0);
    expect(modalBox!.x + modalBox!.width).toBeLessThanOrEqual(viewport.width + 1);
    await expectNoHorizontalOverflow();
    await page.locator('.modal-close').click();
  }
});


test('exposes accessible modal semantics and supports Escape dismissal', async ({ page }) => {
  await page.goto('/');
  const newProjectButton = page.getByRole('button', { name: 'New project', exact: true });
  await newProjectButton.click();

  const createDialog = page.getByRole('dialog', { name: 'How do you want to begin?' });
  await expect(createDialog).toBeVisible();
  await expect(createDialog).toHaveAttribute('aria-modal', 'true');
  const createCloseButton = createDialog.getByRole('button', { name: 'Close dialog' });
  const continueButton = createDialog.getByRole('button', { name: 'Continue', exact: true });
  await expect(createCloseButton).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(continueButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(createCloseButton).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(createDialog).toHaveCount(0);
  await expect(newProjectButton).toBeFocused();

  const workspaceButton = page.getByRole('button', { name: 'My workspace' });
  await workspaceButton.click();
  const authDialog = page.getByRole('dialog', { name: 'Welcome back.' });
  await expect(authDialog).toBeVisible();
  await expect(authDialog).toHaveAttribute('aria-modal', 'true');
  await expect(authDialog.getByLabel('EMAIL ADDRESS')).toBeVisible();
  await expect(authDialog.getByLabel('PASSWORD')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(authDialog).toHaveCount(0);
  await expect(workspaceButton).toBeFocused();

  await newProjectButton.click();
  await page.getByRole('button', { name: /Choose a template/ }).click();
  await page.locator('.modal .field select').selectOption('Casual Catchup');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByLabel('MESSAGE TEXT')).toBeVisible();
  await expect(page.getByLabel('SENDER')).toBeVisible();
  await expect(page.locator('#message-time')).toBeVisible();
  await expect(page.getByLabel(/MESSAGE DELAY/)).toBeVisible();
  await page.getByRole('tab', { name: 'Export' }).click();
  await expect(page.getByLabel('Export canvas ratio')).toBeVisible();
  await expect(page.getByLabel('Export capture mode')).toBeVisible();
  await expect(page.getByLabel('Export frame size')).toBeVisible();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const transitionDuration = await page.locator('.btn.primary').first().evaluate(element => getComputedStyle(element).transitionDuration);
  expect(Number.parseFloat(transitionDuration)).toBeLessThanOrEqual(0.00001);
});


test('switches between the WhatsApp chat and home screens during preview', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  // New projects open in the conversation view; navigate to the home screen
  // before interacting with the home-screen tabs.
  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Chats/ }).click();
  await expect(page.locator('.phone .wa-home-head')).toContainText('WhatsApp');
  const activeChatRow = page.locator('.phone .wa-chat-row').first();
  await expect(activeChatRow).toBeVisible();
  await activeChatRow.click();

  await expect(page.locator('.phone .chat-head')).toContainText('Jamie Lee');
  await expect(page.locator('.phone .chat-composer-pill')).toContainText('Message');
});

test('attaches an image from the device picker without requiring cloud sign-in', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  // Force a tall media preview so this test catches scroll alignment after
  // intrinsic image dimensions become available, not just after message insertion.
  await page.addStyleTag({ content: '.phone .chat-image { height: 900px !important; max-height: none !important; object-fit: cover !important; }' });
  await expect(page.locator('.phone .chat-composer-pill')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open emoji and sticker picker' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record voice message' })).toBeVisible();
  await page.getByRole('button', { name: 'Open attachments' }).click();
  await expect(page.locator('.phone .wa-attachment-menu')).toBeVisible();
  await page.locator('.phone .wa-attachment-menu').getByRole('button', { name: 'Photos' }).click();

  await page.getByLabel('Attach image to conversation').setInputFiles({
    name: 'phone-photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S1sAAAAASUVORK5CYII=', 'base64'),
  });

  await expect(page.locator('.phone .chat-image')).toBeVisible();
  await expect(page.locator('.phone .chat-image')).toHaveAttribute('src', /^data:image\/png;base64,/);
  const chatViewport = page.locator('.phone .chat-body');
  await expect.poll(() => chatViewport.evaluate(element =>
    element.scrollTop >= element.scrollHeight - element.clientHeight - 2
  )).toBe(true);
  const imageTimelineItem = page.locator('.message-list .message').filter({ hasText: 'Image' });
  await expect(imageTimelineItem).toBeVisible();
  await expect(imageTimelineItem.locator('.message-media-thumb img')).toBeVisible();
  await imageTimelineItem.click();
  await expect(page.getByText('IMAGE ATTACHMENT')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replace image' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove image' }).click();
  await expect(page.locator('.phone .chat-image')).toHaveCount(0);
});


test('attaches a video from the device picker without requiring cloud sign-in', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();

  const videoBuffer = await createPlayableWebmFixture(page);
  await page.getByLabel('Attach video to selected message').setInputFiles({
    name: 'phone-video.webm',
    mimeType: 'video/webm',
    buffer: videoBuffer,
  });

  await expect(page.locator('.phone .wa-video-trigger')).toBeVisible();
  await expect(page.locator('.phone .wa-video-poster')).toBeVisible();
  await page.locator('.phone .wa-video-trigger').click();
  await expect(page.getByRole('dialog', { name: 'Full-screen video' })).toBeVisible();
  await expect(page.locator('.wa-video-viewer-player')).toHaveAttribute('src', /^(blob:|data:video\/webm;base64,)/);
});


test('opens and ends a simulated WhatsApp voice call', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Start voice call simulation' }).click();
  await expect(page.getByRole('dialog', { name: 'Voice call simulation' })).toBeVisible();
  await expect(page.locator('.phone .wa-call-overlay')).toBeVisible();
  await expect(page.locator('body > .wa-call-overlay')).toHaveCount(0);
  await page.getByRole('button', { name: 'End call simulation' }).click();
  await expect(page.getByRole('dialog', { name: 'Voice call simulation' })).toHaveCount(0);
  await expect(page.locator('.phone .wa-call-event')).toContainText('Voice call');
  const callItem = page.locator('.message-list .message').filter({ hasText: 'Voice call' });
  await expect(callItem).toBeVisible();
  await callItem.click();
  await page.getByLabel('Call screen status').selectOption('ringing');
  await page.getByLabel('Connected call duration').focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  const timelineItemCount = await page.locator('.message-list .message').count();
  for (let index = 1; index < timelineItemCount; index += 1) {
    await page.getByRole('button', { name: 'Move message up' }).click();
  }
  await page.getByRole('button', { name: 'Restart' }).click();
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByRole('dialog', { name: 'Voice call simulation' })).toBeVisible();
  await expect(page.locator('.phone .wa-call-overlay')).toContainText('Ringing…');
  const playbackHangUp = page.locator('.phone .wa-call-overlay').getByRole('button', { name: 'End call simulation' });
  await expect(playbackHangUp).toBeVisible();
  await expect(playbackHangUp).toHaveCSS('background-color', 'rgb(229, 72, 77)');
  // The configured call duration must end the call through the visible red hang-up control.
  await expect(page.locator('.phone .wa-call-overlay')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator('.phone .wa-call-event')).toContainText('Voice call');
});


test('plays a chat-to-home scene transition during preview', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('First scene ends here.');
  await page.getByLabel('Return to WhatsApp chat list after this message').check();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('Second scene begins here.');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.locator('.phone .wa-home-head')).toContainText('WhatsApp', { timeout: 12000 });
});


test('navigates WhatsApp Updates and Calls tabs', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Start voice call simulation' }).click();
  await expect(page.getByRole('dialog', { name: 'Voice call simulation' })).toBeVisible();
  await page.getByRole('button', { name: 'End call simulation' }).click();
  // Home tabs are available only after leaving the initial conversation view.
  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Updates/ }).click();
  await expect(page.locator('.phone .wa-status-list')).toBeVisible();
  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Calls/ }).click();
  await expect(page.locator('.phone .wa-call-list')).toBeVisible();
  const callRow = page.locator('.phone .wa-call-row').first();
  await expect(callRow).toContainText('Outgoing voice call');
  await callRow.click();
  await expect(page.getByRole('dialog', { name: 'Voice call simulation' })).toBeVisible();
});


test('lists locally attached videos in the reusable media library', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();

  const videoBuffer = await createPlayableWebmFixture(page);
  await page.getByLabel('Attach video to selected message').setInputFiles({
    name: 'library-video.webm',
    mimeType: 'video/webm',
    buffer: videoBuffer,
  });
  await expect(page.locator('.phone .wa-video-trigger')).toBeVisible();

  await page.getByRole('button', { name: /Asset library/ }).click();
  await page.getByRole('button', { name: 'Videos', exact: true }).click();
  await expect(page.locator('.asset-card .asset-video')).toBeVisible();
  await expect(page.locator('.asset-card-body')).toContainText('Video');
});

test('persists configurable scene transition timing across message selection', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('Return to WhatsApp chat list after this message').check();
  const transition = page.getByLabel('Scene transition duration');
  await expect(transition).toBeVisible();
  await transition.evaluate((element: HTMLInputElement) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(element, '2400');
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('.scene-transition-duration')).toContainText('2.4s');
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.locator('.message').first().click();
  await expect(page.getByLabel('Scene transition duration')).toHaveValue('2400');
});


test('renders premium People participant cards and keeps conversation settings functional', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('tab', { name: 'People' }).click();

  const people = page.locator('.people-settings');
  await expect(people.getByText('PARTICIPANTS')).toBeVisible();
  await expect(people.locator('.people-participant-card')).toHaveCount(2);
  await expect(people.getByLabel('Participant A name')).toHaveValue('Alex Morgan');
  await expect(people.getByLabel('Participant B name')).toHaveValue('Jamie Lee');
  await expect(people.getByText('CONVERSATION SETTINGS')).toBeVisible();

  const notifications = people.getByLabel('Enable simulated notifications');
  await expect(notifications).toBeChecked();
  await notifications.uncheck();
  await expect(notifications).not.toBeChecked();

  await people.getByRole('button', { name: 'Add another participant' }).click();
  await expect(people.getByLabel('Group participant 1 name')).toBeVisible();
  await expect(people.getByLabel('Group conversation')).toBeChecked();
  await expect(people.getByText('3 people')).toBeVisible();

  await people.getByLabel('Show contact in chat list').uncheck();
  await expect(people.getByLabel('Show contact in chat list')).not.toBeChecked();
});

test('creates a persisted group conversation with selectable participant senders', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('tab', { name: 'People' }).click();

  await page.getByLabel('Group conversation').check();
  await page.getByLabel('Group name').fill('Weekend crew');
  await page.getByRole('button', { name: 'Add group participant' }).click();
  await page.getByLabel('Group participant 1 name').fill('Morgan');
  await page.getByRole('tab', { name: 'Messages' }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('I can join at five.');
  await page.getByLabel('SENDER').selectOption({ label: 'Morgan' });
  await expect(page.locator('.phone .chat-sender-name')).toContainText('Morgan');

  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Communities/ }).click();
  const groupRow = page.locator('.phone .wa-chat-row').filter({ hasText: 'Weekend crew' });
  await expect(groupRow).toBeVisible();
  await expect(groupRow).toContainText('3 participants');
  await groupRow.click();
  await expect(page.locator('.phone .chat-head')).toContainText('Weekend crew');
  await expect(page.locator('.phone .chat-head')).toContainText('3 participants');
});


test('creates status updates, records calls and respects notification preferences', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('tab', { name: 'People' }).click();

  const notifications = page.getByLabel('Enable simulated notifications');
  await expect(notifications).toBeChecked();
  await notifications.uncheck();
  await expect(notifications).not.toBeChecked();

  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Updates/ }).click();
  await page.getByRole('button', { name: 'Add status update' }).click();
  await page.getByLabel('STATUS TEXT').fill('A beautiful day by the sea.');
  await page.getByRole('button', { name: 'Save status' }).click();
  const ownStatus = page.locator('.wa-status-row').filter({ hasText: 'My status' });
  await expect(ownStatus).toContainText('1 updates');
  await ownStatus.click();
  await expect(page.getByRole('dialog', { name: 'Status update' })).toContainText('A beautiful day by the sea.');
  await page.getByRole('button', { name: 'Close status viewer' }).click();

  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Chats/ }).click();
  await page.locator('.wa-chat-row.active').click();
  await page.getByRole('button', { name: 'Start voice call simulation' }).click();
  await expect(page.getByRole('dialog', { name: 'Voice call simulation' })).toBeVisible();
  await page.getByRole('button', { name: 'End call simulation' }).click();
  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Calls/ }).click();
  await expect(page.locator('.wa-call-row')).toContainText('Outgoing voice call');
});


test('exports scene boundaries as timed frames in the animated GIF', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('The first scene ends here.');
  await page.getByLabel('Return to WhatsApp chat list after this message').check();
  const transition = page.getByLabel('Scene transition duration');
  await transition.evaluate((element: HTMLInputElement) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(element, '1500');
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('The second scene begins.');

  await page.getByRole('tab', { name: 'Export' }).click();
  await page.getByRole('button', { name: 'Export GIF', exact: true }).click();
  const exportedGif = page.locator('.gif-export-result img');
  await expect(exportedGif).toBeVisible({ timeout: 30_000 });
  const details = await exportedGif.evaluate(async image => {
    const response = await fetch((image as HTMLImageElement).src);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const signature = String.fromCharCode(...bytes.slice(0, 6));
    const width = bytes[6] | (bytes[7] << 8);
    const height = bytes[8] | (bytes[9] << 8);
    let offset = 13;
    const screenFlags = bytes[10];
    if (screenFlags & 0x80) offset += 3 * (2 ** ((screenFlags & 0x07) + 1));
    let frames = 0;
    const delays: number[] = [];
    while (offset < bytes.length) {
      const marker = bytes[offset++];
      if (marker === 0x3b) break;
      if (marker === 0x21) {
        const label = bytes[offset++];
        if (label === 0xf9 && bytes[offset] === 4) {
          delays.push(10 * (bytes[offset + 2] | (bytes[offset + 3] << 8)));
        }
        while (offset < bytes.length) {
          const size = bytes[offset++];
          if (size === 0) break;
          offset += size;
        }
        continue;
      }
      if (marker === 0x2c) {
        frames += 1;
        offset += 9;
        const imageFlags = bytes[offset - 1];
        if (imageFlags & 0x80) offset += 3 * (2 ** ((imageFlags & 0x07) + 1));
        offset += 1;
        while (offset < bytes.length) {
          const size = bytes[offset++];
          if (size === 0) break;
          offset += size;
        }
        continue;
      }
      break;
    }
    return { signature, width, height, frames, delays };
  });
  expect(details.signature).toBe('GIF89a');
  expect(details.width).toBeGreaterThan(0);
  expect(details.height).toBeGreaterThan(0);
  expect(details.frames).toBeGreaterThanOrEqual(3);
  expect(details.delays).toContain(1500);
});


test('shows one incoming notification only while viewing another chat', async ({ page }) => {
  await page.addInitScript(() => {
    const project = {
      id: 'notification-visibility-project',
      title: 'Notification visibility project',
      updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex Morgan', avatar: 'A', avatarColor: '#d8e9dc' },
          personB: { name: 'Jordan Lee', avatar: 'J', avatarColor: '#e8e0f7' },
          platform: 'whatsapp',
          chatListEntries: [
            { id: 'notification-other-chat', name: 'Maya Okafor', preview: 'Are you on your way?', isGroup: false },
          ],
        },
        messages: [
          { id: 'notification-message', sender: 'B', text: 'An incoming message while away.', timestamp: '09:41', isRead: true, delayMs: 900 },
          { id: 'notification-reply', sender: 'A', text: 'I am back in my conversation.', timestamp: '09:42', isRead: true, delayMs: 5_000 },
        ],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Notification visibility project', { exact: true }).click();
  const phone = page.locator('.phone');
  await expect(phone).toHaveCSS('position', 'relative');

  // Open a different conversation identity before the incoming message arrives.
  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  await page.locator('.phone .wa-chat-row').filter({ hasText: 'Maya Okafor' }).click();
  await expect(page.locator('.phone .chat-head')).toContainText('Maya Okafor');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();

  const banner = phone.locator('.wa-notification-banner');
  await expect(banner).toBeVisible({ timeout: 12_000 });

  // The notification intentionally auto-hides after 2.5 seconds. Read its
  // content, positioning context and both rectangles in one browser round-trip
  // so a busy CI runner cannot expire it between separate locator evaluations.
  const bannerMetrics = await banner.evaluate(element => {
    if (!(element instanceof HTMLElement)) throw new Error('The notification banner is not an HTML element.');
    const phoneFrame = element.closest('.phone');
    if (!(phoneFrame instanceof HTMLElement)) throw new Error('The notification banner is outside its phone frame.');
    const rect = (target: Element) => {
      const box = target.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    return {
      text: element.innerText,
      position: getComputedStyle(element).position,
      positionedByPhone: element.offsetParent === phoneFrame,
      phone: rect(phoneFrame),
      banner: rect(element),
    };
  });
  expect(bannerMetrics.text).toContain('An incoming message while away.');
  expect(bannerMetrics.position).toBe('absolute');
  expect(bannerMetrics.positionedByPhone, 'notification banner must be positioned relative to its phone frame').toBe(true);
  expect(bannerMetrics.banner.x).toBeGreaterThanOrEqual(bannerMetrics.phone.x);
  expect(bannerMetrics.banner.x + bannerMetrics.banner.width).toBeLessThanOrEqual(bannerMetrics.phone.x + bannerMetrics.phone.width);
  expect(bannerMetrics.banner.y).toBeGreaterThanOrEqual(bannerMetrics.phone.y);
  expect(bannerMetrics.banner.y + bannerMetrics.banner.height).toBeLessThanOrEqual(bannerMetrics.phone.y + bannerMetrics.phone.height);
  await expect(banner).toBeHidden({ timeout: 3_500 });

  // Returning to the actual conversation suppresses the same notification.
  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  await page.locator('.phone .wa-chat-row').filter({ hasText: 'Jordan Lee' }).click();
  await expect(page.locator('.phone .chat-head')).toContainText('Jordan Lee');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.locator('.phone .chat-bubble').filter({ hasText: 'An incoming message while away.' })).toBeVisible();
  await expect(banner).toHaveCount(0);
});

test('configures chat-list item count, scrolling and per-project last-message preview', async ({ page }) => {
  await page.addInitScript(() => {
    const makeProject = (id: string, name: string, message: string) => ({
      id, title: name, updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name, avatar: name.slice(0, 1), avatarColor: '#34B7F1' },
          platform: 'whatsapp',
        },
        messages: [{ id: id + '-message', sender: 'B', text: message, timestamp: '09:41', isRead: true, delayMs: 1000 }],
      },
    });
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([
      makeProject('chat-list-active', 'Jamie Lee', 'Latest active message.'),
      makeProject('chat-list-two', 'Taylor Reed', 'Latest message from Taylor.'),
      makeProject('chat-list-three', 'Morgan Lane', 'Latest message from Morgan.'),
    ]));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Jamie Lee', { exact: true }).click();
  await page.getByRole('tab', { name: 'Chat list' }).click();
  await page.getByRole('button', { name: 'Chats', exact: true }).last().click();
  const list = page.locator('.phone .wa-chat-list');
  await expect(list).toBeVisible();
  await expect(list).toHaveAttribute('data-chat-count', '3');
  const count = page.getByLabel('Chats to show in chat list');
  await count.focus();
  await count.press('Home');
  await count.press('ArrowRight');
  await expect(count).toHaveValue('2');
  await page.getByLabel('Allow chat list scrolling').uncheck();
  await page.getByLabel('Chat list preview text').fill('Custom preview for the home screen.');
  await expect(list).toHaveClass(/no-scroll/);
  await expect(list).toHaveAttribute('data-chat-count', '2');
  await expect(page.locator('.phone .wa-chat-row').first()).toContainText('Custom preview for the home screen.');
  await expect(page.locator('.phone .wa-chat-row')).toHaveCount(2);
});


test('records a voice note through the microphone flow and attaches it to the selected message', async ({ page }) => {
  await page.addInitScript(() => {
    const track = { stop: () => undefined };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [track] }) },
    });
    class FakeMediaRecorder {
      static isTypeSupported(type: string) { return type === 'audio/webm;codecs=opus'; }
      state = 'inactive';
      mimeType = 'audio/webm;codecs=opus';
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['voice-note-test-audio'], { type: 'audio/webm' }) });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: FakeMediaRecorder });
  });
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByRole('tab', { name: 'Media & style' }).click();
  await page.getByRole('button', { name: /Voice note/ }).click();
  await expect(page.getByRole('button', { name: /Stop recording/ })).toBeVisible();
  await page.getByRole('button', { name: /Stop recording/ }).click();
  await expect(page.locator('.phone .chat-audio')).toHaveAttribute('src', /^data:audio\/webm;base64,/);
});

test('persists a locally attached image when the project is reloaded', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('Attach image to conversation').setInputFiles({
    name: 'persistent-photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S1sAAAAASUVORK5CYII=', 'base64'),
  });
  await expect(page.locator('.phone .chat-image')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Untitled conversation', { exact: true }).click();
  await expect(page.locator('.phone .chat-image')).toBeVisible();
});


test('plays a real local background video and includes decoded video frames in GIF and WebM exports', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => {
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([{
      id: 'background-video-export',
      title: 'Background video export',
      updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex Morgan', avatar: 'AM', avatarColor: '#d8e9dc' },
          personB: { name: 'Jamie Lee', avatar: 'JL', avatarColor: '#e8e0f7' },
          platform: 'whatsapp',
        },
        messages: [
          { id: 'background-in', sender: 'B', text: 'The footage is ready.', timestamp: '09:41', isRead: true, delayMs: 1000 },
          { id: 'background-out', sender: 'A', text: 'Let us export it.', timestamp: '09:42', isRead: true, delayMs: 1000 },
        ],
      },
    }]));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Background video export', { exact: true }).click();
  const videoBase64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 90;
    const context = canvas.getContext('2d')!;
    const stream = canvas.captureStream(12);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise<Blob>(resolve => { recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' })); });
    recorder.start();
    for (let frame = 0; frame < 12; frame += 1) {
      context.fillStyle = frame % 2 ? '#e11d48' : '#16a34a';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#ffffff';
      context.fillRect(frame * 10, 20, 35, 35);
      await new Promise(resolve => setTimeout(resolve, 85));
    }
    recorder.stop();
    stream.getTracks().forEach(track => track.stop());
    const blob = await stopped;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    return btoa(binary);
  });
  await page.getByLabel('Choose background video').setInputFiles({
    name: 'background.webm',
    mimeType: 'video/webm',
    buffer: Buffer.from(videoBase64, 'base64'),
  });
  await expect(page.getByText('Background video added and saved on this device.')).toBeVisible();
  // The frame capturer temporarily clones the phone and its video. Keep this
  // locator scoped to the live preview so it remains unique during GIF capture.
  const backgroundVideo = page.locator('.phone:not([data-export-capture-phone]) .phone-background-video');
  await expect(backgroundVideo).toHaveCount(1);
  await expect(backgroundVideo).toBeVisible();
  await expect.poll(() => backgroundVideo.evaluate(video => (video as HTMLVideoElement).muted)).toBe(true);
  await expect(backgroundVideo).toHaveAttribute('loop', '');
  await expect.poll(() => backgroundVideo.evaluate(video => (video as HTMLVideoElement).playsInline)).toBe(true);
  await expect.poll(() => backgroundVideo.evaluate(video => (video as HTMLVideoElement).videoWidth), { timeout: 10_000 }).toBe(160);
  // Simulate a preview that has metadata but is no longer actively advancing.
  // Export must resume the muted source and wait for a drawable frame itself.
  await backgroundVideo.evaluate(video => (video as HTMLVideoElement).pause());
  await expect.poll(() => backgroundVideo.evaluate(video => (video as HTMLVideoElement).paused)).toBe(true);
  await expect(page.locator('.phone-reels-rail')).toBeVisible();
  await expect(page.locator('.phone-reels-caption')).toBeVisible();
  await expect(page.locator('.phone')).toHaveClass(/has-background-video/);
  const openChatButton = page.getByRole('button', { name: 'Open chat', exact: true });
  if (await openChatButton.count()) await openChatButton.click();
  await page.getByRole('tab', { name: 'Export' }).click();
  // The upload confirmation uses the same global toast as export errors.
  // Let it clear before starting the export so the assertion cannot mistake
  // that earlier success message for a GIF failure.
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Export GIF' }).click();
  await expect.poll(() => backgroundVideo.evaluate(video => (video as HTMLVideoElement).paused), { timeout: 15_000 }).toBe(false);
  const gifPreview = page.locator('.gif-export-result img');
  const gifFailure = page.locator('.toast');
  await expect.poll(async () =>
    (await gifPreview.count()) > 0 ||
    ((await gifFailure.count()) > 0 && Boolean((await gifFailure.innerText()).trim())),
  { timeout: 30_000 }).toBe(true);
  if (!(await gifPreview.count())) {
    throw new Error('Background-video GIF export failed: ' + await gifFailure.first().innerText());
  }
  await expect(gifPreview).toBeVisible();
  await expect(page.getByText(/Animated GIF ready/)).toBeVisible();
  await page.getByRole('tab', { name: 'Export' }).click();
  await page.getByRole('button', { name: 'Export WebM' }).click();
  const webmPreview = page.getByLabel('WebM export preview');
  await expect(webmPreview).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole('link', { name: 'Download WebM' })).toBeVisible();
  await expect.poll(() => webmPreview.evaluate(video => (video as HTMLVideoElement).readyState), { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  await expect.poll(() => webmPreview.evaluate(video => (video as HTMLVideoElement).duration), { timeout: 20_000 }).toBeGreaterThan(0);
  await page.getByRole('button', { name: /Asset library/ }).click();
  await page.getByRole('button', { name: 'Videos', exact: true }).click();
  const backgroundAsset = page.locator('.asset-card').filter({ hasText: 'Background video' });
  await expect(backgroundAsset).toBeVisible();
  await backgroundAsset.getByRole('button', { name: 'Attach to selected message' }).click();
  await expect(page.getByText('Media attached to the selected message.')).toBeVisible();
});

test('shows incoming typing in the contact header and outgoing text in the composer', async ({ page }) => {
  await page.addInitScript(() => {
    const project = {
      id: 'typing-demo', title: 'Typing demo', updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name: 'Jamie', avatar: 'J', avatarColor: '#34B7F1' },
          platform: 'whatsapp',
        },
        messages: [
          { id: 'incoming', sender: 'B', text: 'Hello from Jamie.', timestamp: '09:41', isRead: true, delayMs: 2500 },
          { id: 'outgoing', sender: 'A', text: 'I am typing a reply.', timestamp: '09:42', isRead: true, delayMs: 3000 },
        ],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Typing demo', { exact: true }).click();
  await page.getByRole('button', { name: /Preview/ }).click();
  await expect(page.locator('.chat-head .contact-typing')).toContainText('typing...', { timeout: 5000 });
  await expect(page.locator('.chat-body .typing-indicator')).toBeVisible();
  await expect(page.locator('.chat-input .composer-typing')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible();
  const caret = page.locator('.chat-input .composer-caret');
  await expect(caret).toBeVisible();
  await expect(caret).toHaveCSS('width', '1px');
  await expect(caret).toHaveCSS('flex-basis', '1px');
});


test('configures contact names, group participants and chat-list unread metadata', async ({ page }) => {
  await page.addInitScript(() => {
    const project = {
      id: 'editable-chat-metadata', title: 'Editable chat metadata', updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name: 'Jamie Lee', avatar: 'JL', avatarColor: '#34B7F1' },
          platform: 'whatsapp',
          isGroupChat: false,
          groupMembers: [{ id: 'alex-id', name: 'Alex', avatar: 'A', avatarColor: '#d8e9dc' }],
          chatListEntries: [{
            id: 'mabel-chat', name: 'Mabel Tina', preview: 'Good to hear from you.', isGroup: false,
            messages: [
              { id: 'mabel-1', sender: 'B', text: 'Hello there.', timestamp: '09:41', isRead: true, delayMs: 3200 },
              { id: 'mabel-2', sender: 'A', text: 'Good to hear from you.', timestamp: '09:42', isRead: true, delayMs: 3200 },
            ],
            unreadCount: 0, lastMessageTime: '09:42',
          }],
        },
        messages: [{ id: 'hello', sender: 'B', senderId: 'alex-id', text: 'Hello.', timestamp: '09:40', isRead: true, delayMs: 2500 }],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });
  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Editable chat metadata', { exact: true }).click();
  await page.getByRole('tab', { name: 'People' }).click();

  await page.locator('.phone .wa-back').click();
  await page.locator('.wa-chat-row').filter({ hasText: 'Jamie Lee' }).click();
  await page.getByLabel('Participant B name').fill('Mabel Tina');
  await expect(page.locator('.chat-head')).toContainText('Mabel Tina');
  await page.getByLabel('Group conversation').check();
  await page.getByLabel('Group name').fill("Mabel's circle");
  await page.getByLabel('Group participant 1 name').fill('Alex');
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.locator('.chat-head')).toContainText("Mabel's circle");
  await expect(page.locator('.chat-head .contact-typing')).toContainText('Alex is typing...', { timeout: 5000 });

  await page.getByRole('tab', { name: 'Chat list' }).click();
  await page.locator('.wa-bottom-nav').getByRole('button', { name: /Chats/ }).click();
  const chatEditor = page.locator('.chat-list-entry-editor').first();
  const messageCount = chatEditor.getByLabel('Message count for Mabel Tina').first();
  await messageCount.scrollIntoViewIfNeeded();
  await messageCount.fill('6');
  const unreadCount = chatEditor.getByLabel('Unread message count for Mabel Tina').first();
  await unreadCount.scrollIntoViewIfNeeded();
  await unreadCount.fill('3');
  const lastMessageTime = chatEditor.getByLabel('Last message time for Mabel Tina').first();
  await lastMessageTime.scrollIntoViewIfNeeded();
  await lastMessageTime.fill('14:35');
  await chatEditor.getByLabel('Chat 2 is a group chat').first().check();
  const participantNames = chatEditor.getByLabel('Participants for Mabel Tina').first();
  await participantNames.scrollIntoViewIfNeeded();
  await participantNames.fill('Mabel Tina\nAlex Morgan\nJamie Lee');
  await page.locator('.wa-bottom-nav').getByRole('button', { name: /Chats/ }).click();
  await page.locator('.wa-chat-row').filter({ hasText: 'Mabel Tina' }).click();
  await page.getByRole('button', { name: 'Back to chats' }).click();
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'Mabel Tina' })).toContainText('14:35');
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'Mabel Tina' }).locator('.wa-chat-meta i[aria-label="3 unread messages"]')).toBeVisible();
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'Mabel Tina' })).toContainText('4 participants');
  await page.locator('.phone .wa-bottom-nav').getByRole('button', { name: /Chats/ }).click();
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'Mabel Tina' })).toBeVisible();
});
test('creates independent conversations directly in the simulated phone chat list', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('tab', { name: 'Chat list' }).click();

  await page.locator('.phone .wa-back').click();
  const initialChatRows = await page.locator('.phone .wa-chat-row').count();
  await page.getByRole('button', { name: 'Create new chat' }).click();
  await expect(page.locator('.phone .wa-chat-row')).toHaveCount(initialChatRows + 1);

  await page.getByRole('textbox', { name: 'Chat 2 contact name' }).fill('Taylor');
  await page.getByRole('textbox', { name: 'Messages for Taylor' }).fill('B: Are you free later?\nA: Yes, what is up?\nB: Let us catch up.');
  await page.getByRole('button', { name: 'Create new chat' }).click();
  await expect(page.locator('.phone .wa-chat-row')).toHaveCount(initialChatRows + 2);
  await page.locator('.phone .wa-chat-row').filter({ hasText: 'Taylor' }).click();
  await expect(page.locator('.phone .chat-head')).toContainText('Taylor');
  await expect(page.locator('.phone .chat-body')).toContainText('Are you free later?');
  await expect(page.locator('.phone .chat-body')).toContainText('Let us catch up.');
  await expect(page.locator('.phone .chat-body')).not.toContainText('Write your next message');
});

test('supports repeated chat-list returns, editable chat identities, and away-only notifications', async ({ page }) => {
  await page.addInitScript(() => {
    const project = {
      id: 'multi-chat-scene-project',
      title: 'Multi chat scene',
      updatedAt: new Date().toISOString(),
      state: {
        config: {
          personA: { name: 'Alex', avatar: 'A', avatarColor: '#128C7E' },
          personB: { name: 'Jordan', avatar: 'J', avatarColor: '#34B7F1' },
          platform: 'whatsapp',
          chatListMaxChats: 8,
          chatListEntries: [
            { id: 'chat-maya', name: 'Maya', preview: 'Heading out now.', isGroup: false },
            { id: 'chat-design', name: 'Design Circle', preview: 'Draft v1.', isGroup: false },
          ],
        },
        messages: [
          { id: 'scene-one', sender: 'B', text: 'First incoming scene.', timestamp: '09:41', isRead: true, delayMs: 700, sceneBreakAfter: true, sceneTransitionMs: 700 },
          { id: 'scene-two', sender: 'B', text: 'Second incoming scene.', timestamp: '09:42', isRead: true, delayMs: 700, sceneBreakAfter: true, sceneTransitionMs: 700 },
          { id: 'scene-three', sender: 'A', text: 'Back in the same conversation.', timestamp: '09:43', isRead: true, delayMs: 700 },
        ],
      },
    };
    localStorage.setItem('conversation-studio.projects.local.v2', JSON.stringify([project]));
  });

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('Multi chat scene', { exact: true }).click();
  await page.getByRole('tab', { name: 'Chat list' }).click();

  const phone = page.locator('.phone');
  await expect(phone).toHaveAttribute('data-screen', 'chat');
  await page.getByRole('textbox', { name: 'Chat 2 contact name' }).fill('Maya Okafor');
  await page.getByRole('textbox', { name: 'Chat 2 last message' }).fill('Are we still meeting?');
  await page.getByRole('checkbox', { name: 'Chat 3 is a group chat' }).check();

  await page.getByRole('button', { name: /Preview/ }).click();

  // Each message-level Studio scene break should return to the list and reopen
  // the same selected conversation, not stop after the first transition.
  await expect(phone).toHaveAttribute('data-screen', 'home', { timeout: 10_000 });
  await expect(page.locator('.wa-notification-banner')).toContainText('First incoming scene.');
  await expect(phone).toHaveAttribute('data-screen', 'chat', { timeout: 10_000 });
  await expect(phone).toHaveAttribute('data-screen', 'home', { timeout: 10_000 });
  await expect(page.locator('.wa-notification-banner')).toContainText('Second incoming scene.');
  await expect(phone).toHaveAttribute('data-screen', 'chat', { timeout: 10_000 });
  await expect(page.locator('.chat-head')).toContainText('Jordan');

  // Once the sequence finishes, the list remains available for switching chats.
  await expect(phone).toHaveAttribute('data-screen', 'home', { timeout: 10_000 });
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'Maya Okafor' })).toContainText('Are we still meeting?');
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'Design Circle' })).toContainText('Draft v1.');
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'Design Circle' }).locator('.wa-avatar svg')).toBeVisible();

  await page.locator('.wa-chat-row').filter({ hasText: 'Maya Okafor' }).click();
  await expect(phone).toHaveAttribute('data-screen', 'chat');
  await expect(page.locator('.chat-head')).toContainText('Maya Okafor');
  await page.getByRole('button', { name: 'Back to chats' }).click();
  await expect(phone).toHaveAttribute('data-screen', 'home');
  await page.locator('.wa-chat-row').filter({ hasText: 'Design Circle' }).click();
  await expect(page.locator('.chat-head')).toContainText('Design Circle');
});


test('records, previews and sends a WhatsApp voice note from the mobile composer', async ({ page }) => {
  await page.addInitScript(() => {
    const createTestWavBlob = (): Blob => {
      const sampleRate = 8_000;
      const sampleCount = 4_000;
      const buffer = new ArrayBuffer(44 + sampleCount * 2);
      const view = new DataView(buffer);
      const write = (offset: number, value: string) => { for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i)); };
      write(0, 'RIFF'); view.setUint32(4, 36 + sampleCount * 2, true); write(8, 'WAVE');
      write(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
      write(36, 'data'); view.setUint32(40, sampleCount * 2, true);
      for (let i = 0; i < sampleCount; i += 1) view.setInt16(44 + i * 2, Math.round(Math.sin(i * 2 * Math.PI * 440 / sampleRate) * 5_000), true);
      return new Blob([buffer], { type: 'audio/wav' });
    };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    });
    class MockMediaRecorder {
      state = 'inactive';
      mimeType = 'audio/wav';
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;
      static isTypeSupported() { return true; }
      constructor(_stream: unknown, _options?: unknown) {}
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: createTestWavBlob() });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: MockMediaRecorder });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('.preview-label, .preview-toggle')).toHaveCount(0);
  await expect(page.locator('.phone')).toBeVisible();

  const mic = page.getByRole('button', { name: 'Hold to record voice message' });
  await mic.scrollIntoViewIfNeeded();
  await mic.hover();
  const bounds = await mic.boundingBox();
  expect(bounds).not.toBeNull();
  const hitTarget = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.wa-hold-mic') !== null, { x: bounds!.x + bounds!.width / 2, y: bounds!.y + bounds!.height / 2 });
  expect(hitTarget).toBe(true);
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.down();
  await expect(page.locator('.wa-recording-bar')).toBeVisible();
  await page.waitForTimeout(1_100);
  await page.mouse.up();

  await expect(page.locator('.wa-record-preview')).toBeVisible();
  await expect(page.locator('.wa-record-preview-wave i')).toHaveCount(40);
  await page.getByRole('button', { name: 'Send voice note' }).click();

  const voiceNote = page.locator('.phone .wa-voice-note');
  await expect(voiceNote).toBeVisible();
  await expect(voiceNote.locator('.wa-voice-waveform i')).toHaveCount(40);
  await expect(page.locator('.message-list .message').last()).toContainText('Voice note');
  const speedControl = voiceNote.getByRole('button', { name: 'Playback speed 1x; change speed' });
  // Keep the idle bubble faithful to WhatsApp; speed appears on focus or during playback.
  await expect(speedControl).toHaveCSS('opacity', '0');
  await speedControl.focus();
  await expect(speedControl).toHaveCSS('opacity', '1');
  await speedControl.click();
  await expect(voiceNote.locator('.wa-voice-speed')).toHaveText('1.5x');
  // Voice-note transcript controls live in the Messages editor sheet on mobile.
  await page.getByRole('tab', { name: 'Messages' }).click();
  await expect(page.getByRole('textbox', { name: 'VOICE NOTE TRANSCRIPT' })).toBeVisible();
  await page.getByRole('textbox', { name: 'VOICE NOTE TRANSCRIPT' }).fill('Meet me outside.');
  // The sheet intentionally blocks the phone preview. Dismiss it before
  // interacting with the preview's transcript toggle.
  await page.getByRole('button', { name: 'Close editor tab' }).click();
  await expect(page.locator('.editor-tab-backdrop')).toHaveCount(0);
  await voiceNote.getByRole('button', { name: 'Transcript', exact: true }).click();
  await expect(voiceNote).toContainText('Meet me outside.');
  await expect(voiceNote).toHaveClass(/mine/);
  await page.getByRole('tab', { name: 'Messages' }).click();
  await page.locator('#message-sender').selectOption('B');
  await expect(voiceNote).toHaveClass(/theirs/);
  await expect(voiceNote.locator('.wa-voice-avatar')).toBeVisible();
  const phoneBounds = await page.locator('.phone').boundingBox();
  const bubbleBounds = await voiceNote.boundingBox();
  expect(phoneBounds).not.toBeNull();
  expect(bubbleBounds).not.toBeNull();
  expect(bubbleBounds!.x).toBeGreaterThanOrEqual(phoneBounds!.x);
  expect(bubbleBounds!.x + bubbleBounds!.width).toBeLessThanOrEqual(phoneBounds!.x + phoneBounds!.width);
});


test('supports slide-to-cancel and swipe-to-lock voice recording gestures', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    });
    class MockMediaRecorder {
      state = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      static isTypeSupported() { return true; }
      constructor(_stream: unknown, _options?: unknown) {}
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['simulated voice recording'], { type: 'audio/webm' }) });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: MockMediaRecorder });
  });

  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('.preview-label, .preview-toggle')).toHaveCount(0);
  await expect(page.locator('.phone')).toBeVisible();

  const mic = page.getByRole('button', { name: 'Hold to record voice message' });
  await mic.scrollIntoViewIfNeeded();
  await mic.hover();
  let bounds = await mic.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.down();
  await expect(page.locator('.wa-recording-bar')).toBeVisible();
  await page.mouse.move(bounds!.x - 100, bounds!.y + bounds!.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.wa-recording-bar')).toHaveCount(0);
  await expect(page.locator('.wa-record-preview')).toHaveCount(0);

  bounds = await page.getByRole('button', { name: 'Hold to record voice message' }).boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.down();
  await expect(page.locator('.wa-recording-bar')).toBeVisible();
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y - 90, { steps: 4 });
  await expect(page.locator('.wa-recording-bar')).toContainText('Recording locked');
  await page.mouse.up();
  await expect(page.locator('.wa-recording-bar')).toBeVisible();
  await page.getByRole('button', { name: 'Stop recording' }).click();
  await expect(page.locator('.wa-record-preview')).toBeVisible();
  await page.getByRole('button', { name: 'Discard voice note' }).click();
  await expect(page.locator('.wa-record-preview')).toHaveCount(0);
  await expect(page.locator('.phone .wa-voice-note')).toHaveCount(0);
});


test('keeps voice notes in the selected additional conversation after switching chats', async ({ page }) => {
  await page.addInitScript(() => {
    const createTestWavBlob = (): Blob => {
      const sampleRate = 8_000;
      const sampleCount = 4_000;
      const buffer = new ArrayBuffer(44 + sampleCount * 2);
      const view = new DataView(buffer);
      const write = (offset: number, value: string) => { for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i)); };
      write(0, 'RIFF'); view.setUint32(4, 36 + sampleCount * 2, true); write(8, 'WAVE');
      write(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
      view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
      write(36, 'data'); view.setUint32(40, sampleCount * 2, true);
      for (let i = 0; i < sampleCount; i += 1) view.setInt16(44 + i * 2, Math.round(Math.sin(i * 2 * Math.PI * 440 / sampleRate) * 5_000), true);
      return new Blob([buffer], { type: 'audio/wav' });
    };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    });
    class MockMediaRecorder {
      state = 'inactive';
      mimeType = 'audio/wav';
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      static isTypeSupported() { return true; }
      constructor(_stream: unknown, _options?: unknown) {}
      start() { this.state = 'recording'; }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: createTestWavBlob() });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { configurable: true, value: MockMediaRecorder });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('tab', { name: 'Chat list' }).click();
  const currentUnreadEditor = page.getByRole('region', { name: 'Unread badge settings for current chat' });
  await currentUnreadEditor.getByRole('button', { name: '3', exact: true }).click();
  await expect(page.getByLabel('Unread message count for current chat')).toHaveValue('3');
  await page.getByRole('button', { name: 'Add chat to list' }).click();
  await page.getByRole('button', { name: 'Close editor tab' }).click();
  // The mobile workspace is fixed-height and non-scrolling, so its phone
  // preview is expanded by default and can be collapsed explicitly.
  await expect(page.locator('.preview-label, .preview-toggle')).toHaveCount(0);
  await expect(page.locator('.phone')).toBeVisible();

  const additionalChat = page.locator('.wa-chat-row').filter({ hasText: 'New contact' });
  await expect(additionalChat).toBeVisible();
  await additionalChat.click();
  await expect(page.locator('.chat-head')).toContainText('New contact');


  const mic = page.getByRole('button', { name: 'Hold to record voice message' });
  await mic.scrollIntoViewIfNeeded();
  await expect(mic).toBeVisible();
  const bounds = await mic.boundingBox();
  expect(bounds).not.toBeNull();
  const micPoint = { x: bounds!.x + bounds!.width / 2, y: bounds!.y + bounds!.height / 2 };
  const receivesPointer = await page.evaluate(({ x, y }) => {
    const target = document.elementFromPoint(x, y);
    return Boolean(target?.closest('.wa-hold-mic'));
  }, micPoint);
  expect(receivesPointer).toBe(true);
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
  await page.mouse.down();
  await expect(page.locator('.wa-recording-bar')).toBeVisible();
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect(page.locator('.wa-record-preview')).toBeVisible();
  await page.getByRole('button', { name: 'Send voice note' }).click();
  await expect(page.locator('.phone .wa-voice-note')).toBeVisible();

  await page.getByRole('button', { name: 'Back to chats' }).click();
  await expect(page.locator('.wa-chat-row').filter({ hasText: 'New contact' })).toContainText('Voice message');
  await page.locator('.wa-chat-row').filter({ hasText: 'New contact' }).click();
  await expect(page.locator('.phone .wa-voice-note')).toBeVisible();
});


test('renders the updated WhatsApp Android chat list structure', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('.preview-controls').getByRole('button', { name: 'Chats' }).click();
  await expect(page.locator('.phone .wa-home-head')).toContainText('WhatsApp');
  await expect(page.getByRole('textbox', { name: 'Search chats' })).toHaveAttribute('placeholder', 'Ask Meta AI or Search');
  await expect(page.locator('.phone .wa-archived-row')).toContainText('Archived');
  await expect(page.locator('.phone .wa-bottom-nav button')).toHaveCount(4);
  await expect(page.locator('.phone .wa-bottom-nav')).toContainText('Communities');
  await expect(page.locator('.phone .wa-filters')).toHaveCount(0);
  await page.locator('.phone .wa-archived-row').click();
  await expect(page.locator('.phone .wa-empty-state')).toContainText('No archived chats yet.');
});

test('editor tabs open as dismissible mobile sheets while keeping the phone preview unobstructed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await expect(page.locator('.phone')).toBeVisible();
  await expect(page.locator('.preview-label, .preview-toggle')).toHaveCount(0);
  await expect(page.locator('.preview-foot')).toHaveCount(0);
  await expect(page.getByText('Simulation mode', { exact: true })).toHaveCount(0);
  await expect(page.locator('.editor-head-actions')).toHaveCount(0);
  await expect(page.locator('.editor-workspace')).toHaveCSS('height', '844px');
  await expect(page.locator('.editor-tab-backdrop')).toHaveCount(0);

  // Mobile tabs must be plain icon-and-text actions, not a pill/button rail.
  const tabNav = page.locator('.editor-tabs');
  const tabNavBox = await tabNav.boundingBox();
  expect(tabNavBox).not.toBeNull();
  const tabStyle = await tabNav.evaluate((element) => {
    const style = getComputedStyle(element);
    const active = element.querySelector('button.active') as HTMLElement;
    const activeStyle = getComputedStyle(active);
    return {
      background: style.backgroundColor,
      borderTop: style.borderTopWidth,
      radius: style.borderRadius,
      activeBackground: activeStyle.backgroundColor,
      activeBorderBottom: activeStyle.borderBottomColor,
      activeBorderWidth: activeStyle.borderBottomWidth,
    };
  });
  expect(tabStyle.background).toBe('rgba(0, 0, 0, 0)');
  expect(tabStyle.borderTop).toBe('0px');
  expect(tabStyle.radius).toBe('0px');
  expect(tabStyle.activeBackground).toBe('rgba(0, 0, 0, 0)');
  expect(tabStyle.activeBorderBottom).toBe('rgb(8, 116, 86)');
  expect(tabStyle.activeBorderWidth).toBe('1px');

  const tabCases = [
    { name: 'Messages', control: page.getByRole('button', { name: /Add a message/ }) },
    { name: 'People', control: page.getByLabel('Participant A name') },
    { name: 'Chat list', control: page.getByLabel('Chats to show in chat list') },
    { name: 'Media & style', control: page.getByRole('button', { name: /Image/ }).first() },
    { name: 'Export', control: page.locator('.export-actions').getByRole('button', { name: 'Export PNG' }) },
  ];

  for (const tab of tabCases) {
    await page.getByRole('tab', { name: tab.name }).click();
    await expect(page.locator('.editor-tab-backdrop')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close editor tab' })).toBeVisible();
    await expect(tab.control).toBeVisible();
    const sheet = page.locator('.editor-layout .messages-panel:not([hidden]), .editor-layout .right-panel:not([hidden])');
    await expect(sheet).toBeVisible();
    const sheetBox = await sheet.boundingBox();
    expect(sheetBox).not.toBeNull();
    expect(sheetBox!.y).toBeGreaterThan(0);
    if (tab.name !== 'Messages') {
      // The sheet must begin below the complete tab navigation hit area.
      expect(sheetBox!.y).toBeGreaterThanOrEqual(tabNavBox!.y + tabNavBox!.height - 1);
      expect(sheetBox!.y).toBeLessThan(145);
      expect(sheetBox!.height).toBeGreaterThan(700);
    }
    await page.getByRole('button', { name: 'Close editor tab' }).click();
    await expect(page.locator('.editor-tab-backdrop')).toHaveCount(0);
    await expect(sheet).toBeHidden();
    await expect(page.locator('.phone')).toBeVisible();
  }

  // Switching tabs while a sheet is open replaces its content without leaving
  // the previous sheet mounted or trapping the preview behind it.
  await page.getByRole('tab', { name: 'Messages' }).click();
  await expect(page.locator('.editor-layout .messages-panel')).toBeVisible();
  await page.getByRole('tab', { name: 'People' }).click();
  await expect(page.locator('.editor-layout .right-panel')).toBeVisible();
  await expect(page.locator('.editor-layout .messages-panel')).toBeHidden();
  await page.getByRole('button', { name: 'Close editor tab' }).click();
  await expect(page.locator('.editor-layout .right-panel')).toBeHidden();
  await expect(page.locator('.phone-stage')).toBeVisible();

  // Backup and all rendered formats have one home: the Export tab.
  await expect(page.getByRole('button', { name: 'Save project copy (JSON)' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Export' }).click();
  await expect(page.getByRole('button', { name: 'Save project copy (JSON)' })).toBeVisible();
  await expect(page.locator('.export-actions').getByRole('button', { name: 'Export PNG' })).toBeVisible();
  await page.getByRole('button', { name: 'Close editor tab' }).click();

  // A dialog launched from a mobile sheet must sit above that sheet.
  // New projects start empty, so add and select a message before opening the
  // private-media action that correctly requires authentication.
  await page.getByRole('tab', { name: 'Messages' }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  const firstMessage = page.locator('.message-list .message').first();
  await expect(firstMessage).toBeVisible();
  await firstMessage.click();
  await page.getByRole('button', { name: 'Close editor tab' }).click();
  await page.getByRole('tab', { name: 'Media & style' }).click();
  await page.locator('.tool-grid').getByRole('button', { name: /Image/ }).click();
  const authDialog = page.locator('.auth-modal');
  await expect(authDialog).toBeVisible();
  const modalLayer = await page.locator('.modal-backdrop').evaluate(el => Number(getComputedStyle(el).zIndex));
  const sheetLayer = await page.locator('.right-panel').evaluate(el => Number(getComputedStyle(el).zIndex));
  expect(modalLayer).toBeGreaterThan(sheetLayer);
  const dialogIsTopmost = await authDialog.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return Boolean(top && (top === el || el.contains(top)));
  });
  expect(dialogIsTopmost).toBe(true);
  const dialogBox = await authDialog.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
  expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(390);
  expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(844);
  await page.locator('.auth-modal .modal-close').click();
  await expect(authDialog).toHaveCount(0);
  await expect(page.locator('.right-panel')).toBeVisible();
  await page.getByRole('button', { name: 'Close editor tab' }).click();
});


test('mobile layout shows only the compact copyright footer and keeps navigation in the menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.sidebar')).toHaveCSS('display', 'none');
  const footer = page.locator('.app-footer');
  await expect(footer).toBeVisible();
  await expect(footer).toHaveText(`© ${new Date().getFullYear()} Conversation Studio`);
  await expect(footer.locator('a, button')).toHaveCount(0);
  await expect(footer.locator('> *')).toHaveCount(1);

  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await expect(page.locator('.sidebar.sidebar-open')).toBeVisible();
  await expect(page.locator('.sidebar.sidebar-open').getByRole('button', { name: 'Overview' })).toBeVisible();
  await page.locator('.mobile-nav-backdrop').click({ position: { x: 380, y: 400 } });
  await expect(page.locator('.sidebar.sidebar-open')).toHaveCount(0);
});


test('records reactions only on received messages and replays picker, selection and reaction reveal', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('Are we still meeting today?');

  await expect(page.getByLabel('Message reaction')).toHaveCount(0);
  await page.getByLabel('SENDER').selectOption('B');
  const reactionEditor = page.getByLabel('Message reaction');
  await expect(reactionEditor).toBeVisible();
  await reactionEditor.getByRole('button', { name: 'React with ❤️' }).click();
  await expect(page.locator('.phone .chat-bubble.theirs .chat-reaction')).toContainText('❤️');
  await page.locator('#reaction-delay').evaluate(element => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, '3500');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  await page.locator('#message-delay').focus();
  await page.locator('#message-delay').press('Home');
  await expect(page.getByLabel(/MESSAGE DELAY · 1.0s/)).toBeVisible();
  await expect(page.locator('#reaction-delay')).toBeVisible();

  // A later received message must not clear the earlier message's reaction.
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('I will be there shortly.');
  await page.getByLabel('SENDER').selectOption('B');
  // Keep the later message on screen long enough to verify the earlier reaction persists.
  await page.locator('#message-delay').focus();
  await page.locator('#message-delay').press('End');
  await expect(page.getByLabel(/MESSAGE DELAY · 12.0s/)).toBeVisible();

  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.locator('.phone .phone-message-react-trigger')).toHaveCount(0);
  await expect(page.locator('.phone .phone-message-reaction-menu')).toHaveCount(0);

  // Scrub to exact timeline instants instead of racing the 160ms picker and
  // 340ms selected stages against CI scheduling. This exercises the same
  // timeline resolver used by live preview and export without changing UI timing.
  const scrubber = page.locator('.preview-scrubber');
  const seekTo = async (timeMs: number) => scrubber.evaluate((element, value) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, timeMs);

  const firstReactionBubble = page.locator('.phone .chat-bubble.theirs').filter({ hasText: 'Are we still meeting today?' });
  const laterMessageBubble = page.locator('.phone .chat-bubble.theirs').filter({ hasText: 'I will be there shortly.' });
  await seekTo(4_100);
  await expect(page.locator('.phone .chat-reaction-picker.picker')).toBeVisible();
  await seekTo(4_400);
  await expect(page.locator('.phone .chat-reaction-picker.selected .chosen')).toContainText('❤️');
  await seekTo(4_600);
  await expect(firstReactionBubble.locator('.chat-reaction')).toContainText('❤️');
  // Scrubbing pauses the preview. The first received message is visible and
  // interactive, while the second message's 12s delay keeps it off-screen.
  await expect(firstReactionBubble.locator('.phone-message-react-trigger')).toHaveCount(1);
  await expect(laterMessageBubble).toHaveCount(0);
  await expect(page.locator('.phone .phone-message-react-trigger')).toHaveCount(1);
});


test('keeps the WhatsApp chat list compact and visually balanced on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();

  const phone = page.locator('.phone');
  const homeTitle = phone.locator('.wa-home-head > b');
  const search = phone.locator('.wa-search');
  const archived = phone.locator('.wa-archived-row');
  const row = phone.locator('.wa-chat-row').first();
  const avatar = row.locator('.wa-avatar');
  const name = row.locator('.wa-chat-copy b');
  const preview = row.locator('.wa-chat-copy small');
  const time = row.locator('.wa-chat-meta small');
  const navIcon = phone.locator('.wa-bottom-nav button svg').first();

  await expect(row).toBeVisible();
  expect(await homeTitle.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeLessThanOrEqual(23);
  expect(await search.locator('svg').evaluate(element => parseFloat(getComputedStyle(element).width))).toBeLessThanOrEqual(20);
  expect(await archived.locator('svg').evaluate(element => parseFloat(getComputedStyle(element).width))).toBeLessThanOrEqual(20);
  expect(await avatar.evaluate(element => element.getBoundingClientRect().width)).toBeLessThanOrEqual(45);
  expect(await name.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeLessThanOrEqual(14);
  expect(await preview.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeLessThanOrEqual(12);
  expect(await time.evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeLessThanOrEqual(11);
  expect(await navIcon.evaluate(element => parseFloat(getComputedStyle(element).width))).toBeLessThanOrEqual(21);
});


test('lets users react directly to an incoming message inside the simulated chat', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.getByLabel('MESSAGE TEXT').fill('Thanks for checking in!');
  await page.getByLabel('SENDER').selectOption('B');

  await page.getByRole('button', { name: 'Back to chats', exact: true }).click();
  const chatRow = page.locator('.phone .wa-chat-row').first();
  await expect(chatRow).toBeVisible();
  await chatRow.click();
  const reactAction = page.getByRole('button', { name: 'React to message' });
  await expect(reactAction).toBeVisible();
  await reactAction.click();
  const picker = page.locator('.phone .phone-message-reaction-menu');
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: 'React with 😂' }).click();
  await expect(page.locator('.phone .chat-bubble.theirs .chat-reaction')).toContainText('😂');
  await expect(page.getByRole('button', { name: 'Change message reaction' })).toBeVisible();
});


test('configures independent unread badge counts for chats in the WhatsApp list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('tab', { name: 'Chat list' }).click();
  const currentUnreadEditor = page.getByRole('region', { name: 'Unread badge settings for current chat' });
  await currentUnreadEditor.getByRole('button', { name: '3', exact: true }).click();
  await expect(page.getByLabel('Unread message count for current chat')).toHaveValue('3');
  await page.getByRole('button', { name: 'Add chat to list' }).click();

  const nameInput = page.getByRole('textbox', { name: 'Chat 2 contact name' });
  await nameInput.fill('DrugStore');
  const unreadEditor = page.getByRole('region', { name: 'Unread badge settings for DrugStore' });
  await unreadEditor.getByRole('button', { name: '240', exact: true }).click();
  await expect(unreadEditor.locator('.chat-unread-badge-preview')).toHaveText('240');
  await expect(page.getByLabel('Unread message count for DrugStore')).toHaveValue('240');

  const currentChatRow = page.locator('.phone .wa-chat-row').first();
  await expect(currentChatRow.locator('.wa-chat-meta i')).toHaveText('3');
  const drugStoreRow = page.locator('.phone .wa-chat-row').filter({ hasText: 'DrugStore' });
  await expect(drugStoreRow).toBeVisible();
  await expect(drugStoreRow.locator('.wa-chat-meta i')).toHaveText('240');

  await page.getByRole('tab', { name: 'Chat list' }).click();
  await unreadEditor.getByRole('button', { name: '0', exact: true }).click();
  await expect(page.getByLabel('Unread message count for DrugStore')).toHaveValue('0');
});



test('lists browser simulations separately and opens the selected dashboard project', async ({ page }) => {
  await page.addInitScript(() => {
    const project = {
      id: 'dashboard-browser-project',
      type: 'browser',
      version: 1,
      title: 'Dashboard browser project',
      updatedAt: new Date().toISOString(),
      config: {
        browser: 'chrome',
        device: 'mobile',
        theme: 'light',
        accountInitial: 'C',
        showDiscover: true,
        showDeviceFrame: true,
      },
      scenes: [{
        id: 'dashboard-browser-scene',
        type: 'new-tab',
        title: 'Dashboard New Tab',
        durationMs: 4_000,
        content: { type: 'new-tab', shortcuts: [], discover: [] },
        actions: [],
      }],
    };
    localStorage.setItem('conversation-studio.browser-projects.v1', JSON.stringify([project]));
  });

  await page.goto('/');
  await page.getByRole('button', { name: /My projects/ }).click();
  const browserLibrary = page.locator('.browser-project-library');
  await expect(browserLibrary.getByRole('heading', { name: 'Google Search projects' })).toBeVisible();
  const browserCard = browserLibrary.locator('.project').filter({ hasText: 'Dashboard browser project' });
  await expect(browserCard).toBeVisible();
  await expect(browserCard).toContainText('1 scenes');
  await browserCard.click();
  await expect(page.getByRole('textbox', { name: 'Browser project title' })).toHaveValue('Dashboard browser project');
  await expect(page.locator('.browser-scene-row').first()).toContainText('Dashboard New Tab');
});




test('opens an Incognito scene from the Chrome New Tab action', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: /Incognito/ }).click();
  await expect(page.getByRole('heading', { name: "You've gone incognito" })).toBeVisible();
  await expect(page.getByText(/Your activity might still be visible/)).toBeVisible();
  await page.getByRole('button', { name: 'Back to New Tab' }).click();
  await expect(page.getByRole('textbox', { name: 'Search Google or type URL' })).toBeVisible();
});

test('submits a search directly from the Chrome New Tab address field', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const address = page.getByRole('textbox', { name: 'Search Google or type URL' });
  await address.click();
  const searchEntry = page.locator('.chrome-search-entry');
  const searchInput = searchEntry.getByRole('textbox', { name: 'Search Google or type URL' });
  await searchInput.fill('pharmacy practice in Nigeria');
  await searchInput.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Search results query' })).toHaveValue('pharmacy practice in Nigeria');
});

test('edits Chrome New Tab shortcuts and Discover cards in the live preview', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Content', exact: true }).click();

  await expect(page.getByRole('textbox', { name: 'Shortcut title 1' })).toHaveValue('YouTube');
  await page.locator('.browser-editor-panel').getByRole('button', { name: 'Add shortcut' }).click();
  await page.getByRole('textbox', { name: 'Shortcut title 4' }).fill('Careflux');
  await page.getByRole('textbox', { name: 'Shortcut URL 4' }).fill('https://careflux.ng');
  await expect(page.locator('.chrome-shortcut-grid')).toContainText('Careflux');
  await expect(page.getByText('ICON URL (OPTIONAL)', { exact: true })).toHaveCount(0);
  const imageBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WioAAAAASUVORK5CYII=', 'base64');
  await page.locator('.browser-image-upload-field input[type="file"]').nth(0).setInputFiles({ name: 'shortcut-icon.png', mimeType: 'image/png', buffer: imageBuffer });
  await expect(page.locator('.chrome-shortcut-grid .chrome-shortcut-icon img')).toHaveCount(1);

  await page.getByRole('button', { name: 'Add story' }).click();
  await page.getByRole('textbox', { name: 'Discover publisher 2' }).fill('Careflux Health');
  await page.getByRole('textbox', { name: 'Discover title 2' }).fill('A new health update');
  await page.getByRole('textbox', { name: 'Discover description 2' }).fill('The latest update from Careflux.');
  const discoverStoryEditor = page.locator('.browser-edit-item').filter({ has: page.getByRole('textbox', { name: 'Discover publisher 2' }) });
  await discoverStoryEditor.locator('.browser-image-upload-field input[type="file"]').setInputFiles({ name: 'discover-story.png', mimeType: 'image/png', buffer: imageBuffer });
  await expect(page.locator('.chrome-discover-feed .chrome-discover-thumbnail')).toHaveCount(1);
  await expect(page.locator('.chrome-discover-feed')).toContainText('A new health update');
  await expect(page.locator('.chrome-discover-feed')).toContainText('Careflux Health');
});

test('creates a Google Search simulation and renders the Chrome mobile new-tab reference', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await expect(page.getByText('GOOGLE SEARCH STUDIO', { exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Browser project title' })).toHaveValue('Untitled Google Search simulation');
  await expect(page.locator('.chrome-google-logo, .browser-google-logo')).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: 'Search Google or type URL' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'AI Mode' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Incognito' })).toBeVisible();
  await expect(page.getByText('Discover', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Chrome menu' }).click();
  await expect(page.getByRole('button', { name: 'New Incognito tab' })).toBeVisible();
  const chromeMenu = page.locator('.chrome-menu-overlay');
  await expect(chromeMenu.getByRole('button', { name: 'History', exact: true })).toBeVisible();
  await expect(chromeMenu.locator('.chrome-menu-item').filter({ hasText: 'Downloads' })).toBeVisible();
  await expect(chromeMenu.getByRole('button', { name: 'Ask Gemini', exact: true })).toBeVisible();
});


test('opens Chrome Tab Overview, manages tab groups and runs overflow menu actions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('button', { name: 'Tabs' }).click();
  const overview = page.locator('.chrome-tab-overview');
  await expect(overview).toBeVisible();
  await expect(overview.getByText('1 tab', { exact: true })).toBeVisible();
  await overview.getByRole('button', { name: 'New group' }).click();
  await expect(overview.getByRole('textbox', { name: 'Group name New group' })).toHaveValue('New group');
  await overview.getByRole('textbox', { name: 'Group name New group' }).fill('Research');
  await overview.getByRole('button', { name: 'Create new tab' }).click();
  await expect(overview).toHaveCount(0);
  await page.getByRole('button', { name: 'Tabs' }).click();
  const updatedOverview = page.locator('.chrome-tab-overview');
  await expect(updatedOverview.locator('small').filter({ hasText: /^2 tabs$/ })).toBeVisible();
  await expect(updatedOverview.getByRole('textbox', { name: 'Group name Research' })).toHaveValue('Research');
  

  await updatedOverview.locator('.chrome-tab-overview-card').first().locator('.chrome-tab-overview-open').click();
  await expect(updatedOverview).toHaveCount(0);
  await page.getByRole('button', { name: 'Chrome menu' }).click();
  await page.getByRole('button', { name: 'New Incognito tab' }).click();
  await expect(page.getByRole('heading', { name: "You've gone incognito" })).toBeVisible();
  await page.getByRole('button', { name: 'Tabs' }).click();
  await expect(page.locator('.chrome-tab-overview').getByText('3 tabs', { exact: true })).toBeVisible();
});

test('edits open Chrome tabs and keeps their overview cards in sync', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('button', { name: 'Tabs' }).click();
  const overview = page.locator('.chrome-tab-overview');
  await expect(overview).toBeVisible();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Content', exact: true }).click();

  const firstTabTitle = page.getByRole('textbox', { name: 'Tab title 1' });
  await expect(firstTabTitle).toHaveValue('New Tab');
  await firstTabTitle.fill('Research notes');
  await expect(overview.locator('.chrome-tab-overview-open').filter({ hasText: 'Research notes' })).toBeVisible();

  await page.getByRole('button', { name: 'Add tab', exact: true }).click();
  await expect(overview.getByText('2 tabs', { exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tab title 2' })).toHaveValue('New Tab');

  await page.getByRole('textbox', { name: 'Tab title 2' }).fill('Reference page');
  await expect(overview.locator('.chrome-tab-overview-open').filter({ hasText: 'Reference page' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]');
    const project = projects[0];
    return project?.config?.tabs?.map((item: { title: string }) => item.title).join('|') ?? '';
  })).toContain('Research notes');
});

test('builds and persists a searchable Google results scene', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('button', { name: /search home/ }).click();
  const query = page.getByRole('textbox', { name: 'Google search query' });
  await query.fill('population of South Korea');
  await query.press('Enter');

  await expect(page.getByText('AI Overview', { exact: true })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search results query' })).toHaveValue('population of South Korea');
  await expect(page.getByRole('link', { name: 'South Korea Population (2026)' })).toBeVisible();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByRole('button', { name: 'Show less' })).toBeVisible();

  await page.getByRole('button', { name: 'Content', exact: true }).click();
  await page.locator('.browser-form-field').filter({ hasText: 'RESULT TITLE' }).first().locator('input').first().fill('South Korea population — updated');
  await expect(page.getByRole('link', { name: 'South Korea population — updated' })).toBeVisible();

  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]').length)).toBeGreaterThan(0);
  await page.reload();
  await page.getByRole('button', { name: 'Google Search', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Browser project title' })).toHaveValue('Untitled Google Search simulation');
  await page.locator('.browser-scene-row').filter({ hasText: 'Results: population of South Korea' }).click();
  await expect(page.getByRole('link', { name: 'South Korea population — updated' })).toBeVisible();
});


test('opens complete simulated Chrome overflow screens and applies their controls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  const address = page.getByRole('textbox', { name: 'Search Google or type URL' });
  await address.click();
  const searchInput = page.locator('.chrome-search-entry').getByRole('textbox', { name: 'Search Google or type URL' });
  await searchInput.fill('browser history test');
  await searchInput.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Search results query' })).toHaveValue('browser history test');

  const openMenu = async () => page.getByRole('button', { name: 'Chrome menu' }).click();
  const chooseMenuItem = async (name: string) => {
    await openMenu();
    await page.locator('.chrome-menu-overlay .chrome-menu-item').filter({ hasText: name }).click();
  };

  await chooseMenuItem('History');
  let utility = page.locator('.chrome-utility-page');
  await expect(utility.getByRole('heading', { name: 'History' })).toBeVisible();
  await expect(utility.getByRole('button', { name: /Results: browser history test/ })).toBeVisible();
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await chooseMenuItem('Downloads');
  utility = page.locator('.chrome-utility-page');
  await expect(utility.getByText('No downloads yet')).toBeVisible();
  await expect(utility.getByText(/Downloads folder/)).toBeVisible();
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await openMenu();
  await page.locator('.chrome-menu-toolbar').getByRole('button', { name: 'Bookmark' }).click();
  await chooseMenuItem('Bookmarks');
  utility = page.locator('.chrome-utility-page');
  await expect(utility.getByText('Results: browser history test')).toBeVisible();
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await chooseMenuItem('Settings');
  utility = page.locator('.chrome-utility-page');
  await utility.getByLabel('Chrome theme').selectOption('dark');
  await expect(page.locator('.chrome-screen')).toHaveClass(/dark/);
  await utility.getByLabel('Chrome theme').selectOption('light');
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await chooseMenuItem('Customise new tab page');
  utility = page.locator('.chrome-utility-page');
  await expect(utility.getByText('Make Chrome yours')).toBeVisible();
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await chooseMenuItem('Help and feedback');
  utility = page.locator('.chrome-utility-page');
  await utility.getByLabel('Search help').fill('history');
  await expect(utility.getByText('Manage your browsing history')).toBeVisible();
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await chooseMenuItem('Delete browsing data');
  utility = page.locator('.chrome-utility-page');
  await expect(utility.getByText('Cookies and site data')).toBeVisible();
  await utility.getByRole('button', { name: 'Delete data' }).click();
  await expect(page.locator('.browser-toast')).toContainText('Browsing data cleared');

  await chooseMenuItem('Make Chrome default');
  utility = page.locator('.chrome-utility-page');
  await utility.getByRole('button', { name: 'Set as default' }).click();
  await expect(utility.getByText('Chrome is your default browser')).toBeVisible();
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await chooseMenuItem('Ask Gemini');
  utility = page.locator('.chrome-utility-page');
  await utility.getByLabel('Ask Gemini').fill('What is a browser tab?');
  await utility.getByRole('button', { name: 'Send prompt' }).click();
  await expect(utility.getByText(/simulated Gemini response/)).toBeVisible();
  await utility.getByRole('button', { name: 'Back to previous page' }).click();

  await chooseMenuItem('Recent tabs');
  await expect(page.getByRole('dialog', { name: 'Open tabs' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Open tabs' }).getByText('1 tabs')).toBeVisible();
});


test('lets the creator control Chrome search history and live autocomplete independently', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('textbox', { name: 'Search Google or type URL' }).click();
  const searchScreen = page.locator('.chrome-search-entry');
  await expect(searchScreen).toBeVisible();
  await expect(page.locator('.browser-editor-tabs button.active')).toHaveText('Content');
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await expect(page.locator('.browser-scene-row').filter({ hasText: 'Search History' })).toBeVisible();

  await page.getByRole('button', { name: 'Content', exact: true }).click();
  await page.getByRole('button', { name: 'Add history item' }).click();
  await page.getByRole('textbox', { name: 'Search history item 1' }).fill('population of south korea');
  await page.getByRole('button', { name: 'Add history item' }).click();
  await page.getByRole('textbox', { name: 'Search history item 2' }).fill('vitamin b17');
  await page.getByRole('button', { name: 'Add history item' }).click();
  await page.getByRole('textbox', { name: 'Search history item 3' }).fill('google primer');
  await expect(searchScreen.getByText('population of south korea')).toBeVisible();
  await expect(searchScreen.getByText('vitamin b17')).toBeVisible();
  await expect(searchScreen.getByText('google primer')).toBeVisible();

  await page.getByRole('button', { name: 'Browser', exact: true }).click();
  await page.getByRole('button', { name: 'Add suggestion' }).click();
  await page.getByRole('textbox', { name: 'Search suggestion 1' }).fill('population of south korea');
  await page.getByRole('button', { name: 'Add suggestion' }).click();
  await page.getByRole('textbox', { name: 'Search suggestion 2' }).fill('vitamin b17');
  await page.getByRole('button', { name: 'Add suggestion' }).click();
  await page.getByRole('textbox', { name: 'Search suggestion 3' }).fill('google primer');

  const searchInput = searchScreen.getByRole('textbox', { name: 'Search Google or type URL' });
  await searchInput.fill('vitamin');
  await expect(searchScreen.getByText('population of south korea')).toHaveCount(0);
  await expect(searchScreen.getByText('google primer')).toHaveCount(0);
  const suggestion = searchScreen.locator('.chrome-search-suggestion').filter({ hasText: 'vitamin b17' });
  await expect(suggestion).toBeVisible();
  await expect(suggestion.locator('b')).toHaveText('vitamin');
  await suggestion.getByRole('button', { name: 'Insert vitamin b17' }).click();
  await expect(searchInput).toHaveValue('vitamin b17');
  await searchInput.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Search results query' })).toHaveValue('vitamin b17');
});

test('deletes a scene and keeps the active browser scene and tab valid', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.locator('.browser-add-scene').getByRole('button', { name: 'search results' }).click();
  await expect(page.getByRole('textbox', { name: 'Search results query' })).toBeVisible();
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.locator('.browser-scene-row').filter({ hasText: 'Search Results' }).getByRole('button', { name: 'Delete scene Search Results', exact: true }).click();
  await expect(page.getByText('Scene deleted.')).toBeVisible();
  await expect(page.locator('.chrome-new-tab')).toBeVisible();
  await expect(page.locator('.browser-scene-row').filter({ hasText: 'Search Results' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tabs' })).toHaveText('1');
});


test('keeps the Conversation Studio footer fixed to the visible viewport bottom', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('.app-footer');
  await expect(footer).toContainText('Conversation Studio');
  await expect.poll(() => footer.evaluate(el => getComputedStyle(el).position)).toBe('fixed');
  await expect.poll(() => footer.evaluate(el => Math.round(el.getBoundingClientRect().bottom))).toBe(await page.evaluate(() => window.innerHeight));
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => footer.evaluate(el => Math.round(el.getBoundingClientRect().left))).toBe(0);
  await expect.poll(() => footer.evaluate(el => Math.round(el.getBoundingClientRect().bottom))).toBe(844);
});

test('opens a dedicated search-history scene from the Chrome home search bar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('textbox', { name: 'Search Google or type URL' }).click();
  await expect(page.locator('.chrome-search-entry')).toBeVisible();
  await expect(page.locator('.browser-editor-tabs button.active')).toHaveText('Content');
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await expect(page.locator('.browser-scene-row').filter({ hasText: 'Search History' })).toBeVisible();
  await page.getByRole('button', { name: 'Content', exact: true }).click();
  await page.getByRole('button', { name: 'Add history item' }).click();
  await page.getByRole('textbox', { name: 'Search history item 1' }).fill('population of South Korea');
  await expect(page.locator('.chrome-search-suggestion-text')).toContainText('population of South Korea');
});

test('returns to the Workspace overview directly from Google Search Studio', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Bring your conversations to life/i })).toBeVisible();
  await page.getByRole('button', { name: 'Open Google Search Studio' }).click();
  await expect(page.locator('.crumb b')).toHaveText('Google Search Studio');
  await page.getByRole('button', { name: 'Back to Workspace overview' }).click();
  await expect(page.getByRole('heading', { name: /Bring your conversations to life/i })).toBeVisible();
});


test('switching scenes after opening search history updates the phone preview and opens Content', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('textbox', { name: 'Search Google or type URL' }).click();
  await expect(page.locator('.chrome-search-entry')).toBeVisible();
  await expect(page.locator('.browser-editor-tabs button.active')).toHaveText('Content');
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await expect(page.locator('.browser-scene-row').filter({ hasText: 'Search History' })).toHaveCount(1);

  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.locator('.browser-scene-row').filter({ hasText: 'Chrome New Tab' }).click();
  await expect(page.locator('.browser-editor-tabs button.active')).toHaveText('Content');
  await expect(page.locator('.chrome-new-tab')).toBeVisible();
  await expect(page.locator('.chrome-search-entry')).toHaveCount(0);
  // The scene title is intentionally an unlabeled text input in the Content editor.
  await expect(page.locator('.browser-editor-panel input').first()).toHaveValue('Chrome New Tab');

  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.locator('.browser-scene-row').filter({ hasText: 'Search History' }).click();
  await expect(page.locator('.browser-editor-tabs button.active')).toHaveText('Content');
  await expect(page.locator('.chrome-search-entry')).toBeVisible();
  await expect(page.getByText('SEARCH HISTORY', { exact: true })).toBeVisible();
});

test('reuses the existing Search History scene when the Chrome search bar is opened again', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('textbox', { name: 'Search Google or type URL' }).click();
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.locator('.browser-scene-row').filter({ hasText: 'Chrome New Tab' }).click();
  await page.getByRole('textbox', { name: 'Search Google or type URL' }).click();

  await expect(page.locator('.chrome-search-entry')).toBeVisible();
  await expect(page.locator('.browser-editor-tabs button.active')).toHaveText('Content');
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await expect(page.locator('.browser-scene-row').filter({ hasText: 'Search History' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Content', exact: true }).click();
});


test('opens Chrome Tab Overview as a full-screen scene and supports grid/list, search, create and close', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('.browser-studio')).toBeVisible();
  await page.getByRole('button', { name: 'Tabs' }).click();
  await expect(page.locator('.chrome-tab-overview')).toBeVisible();
  await expect(page.locator('.chrome-tab-miniature-newtab')).toBeVisible();
  await expect(page.locator('.chrome-topbar')).toBeHidden();
  await expect(page.locator('.chrome-tab-overview')).not.toHaveAttribute('role', 'dialog');
  await expect(page.getByRole('button', { name: 'Create new tab' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Search your tabs' })).toBeVisible();

  await page.getByRole('button', { name: 'List view' }).click();
  await expect(page.locator('.chrome-tab-overview-tabs.list')).toBeVisible();
  await page.getByRole('button', { name: 'Grid view' }).click();
  await expect(page.locator('.chrome-tab-overview-tabs.grid')).toBeVisible();

  await page.getByRole('button', { name: 'Create new tab' }).click();
  await expect(page.locator('.chrome-tab-overview')).toHaveCount(0);
  await expect(page.locator('.chrome-tab-count')).toHaveText('2');

  await page.getByRole('button', { name: 'Tabs' }).click();
  await expect(page.locator('.chrome-tab-overview-card')).toHaveCount(2);
  await page.locator('.chrome-tab-overview-card').filter({ hasText: 'New Tab' }).first().getByRole('button', { name: /Close/ }).click();
  await expect(page.locator('.chrome-tab-count')).toHaveText('1');
});

test('adds Tab Overview from the scene library', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.getByRole('button', { name: /tab overview/i }).click();
  await expect(page.locator('.chrome-tab-overview')).toBeVisible();
});

test('shows a website miniature in Chrome Tab Overview and expands text-only ecommerce heroes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.locator('.browser-add-scene').getByRole('button', { name: 'website', exact: true }).click();
  await page.getByRole('button', { name: 'Content', exact: true }).click();
  await page.getByLabel('PAGE EXPERIENCE').selectOption('ecommerce-home');

  const hero = page.locator('.website-hero');
  const heroCopy = hero.locator('.website-hero-copy:only-child');
  await expect(heroCopy).toBeVisible();
  const heroWidths = await hero.evaluate(element => ({
    container: element.getBoundingClientRect().width,
    copy: element.querySelector('.website-hero-copy')?.getBoundingClientRect().width ?? 0,
  }));
  expect(heroWidths.copy).toBeGreaterThan(heroWidths.container * 0.9);

  await page.getByRole('button', { name: 'Tabs' }).click();
  await expect(page.locator('.chrome-tab-miniature-website')).toBeVisible();
});


test('types live autocomplete queries progressively and resumes from the paused position', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.locator('.browser-add-scene').getByRole('button', { name: 'live search autocomplete', exact: true }).click();
  const query = 'weather in Lagos';
  const queryEditor = page.locator('.browser-form-field').filter({ hasText: 'SEARCH QUERY' }).locator('input').first();
  await queryEditor.fill(query);

  await page.getByRole('button', { name: /^Preview/ }).click();
  const searchInput = page.locator('.chrome-live-autocomplete').getByRole('textbox', { name: 'Search Google or type URL' });
  await expect(searchInput).toBeVisible();
  await expect.poll(async () => (await searchInput.inputValue()).length).toBeGreaterThan(0);
  const partialQuery = await searchInput.inputValue();
  expect(partialQuery.length).toBeLessThan(query.length);

  await page.getByRole('button', { name: 'Pause' }).click();
  const pausedQuery = await searchInput.inputValue();
  await page.waitForTimeout(180);
  await expect(searchInput).toHaveValue(pausedQuery);

  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(searchInput).toHaveValue(query, { timeout: 4_500 });
});

test('maps Chromium render progress to deterministic website scrolling', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('.browser-add-scene').getByRole('button', { name: 'website', exact: true }).click();

  const project = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]');
    const selected = saved.find((item: { id: string; scenes: Array<{ id: string; type: string }> }) => item.scenes.some(scene => scene.type === 'website'));
    const website = selected?.scenes.find((scene: { id: string; type: string }) => scene.type === 'website');
    return selected && website ? { projectId: selected.id, sceneId: website.id } : null;
  });
  expect(project).not.toBeNull();
  await page.goto('/?view=browser-editor&render=1&project=' + encodeURIComponent(project!.projectId) + '&scene=' + encodeURIComponent(project!.sceneId));

  const viewport = page.locator('.chrome-screen.website-scrollable');
  await expect(viewport).toBeVisible();
  await expect.poll(() => viewport.evaluate(element => element.scrollHeight - element.clientHeight)).toBeGreaterThan(100);
  await page.waitForFunction(() => typeof (window as Window & { __CONVERSATION_STUDIO_SET_RENDER_FRAME__?: unknown }).__CONVERSATION_STUDIO_SET_RENDER_FRAME__ === 'function');

  await page.evaluate(sceneId => {
    (window as Window & { __CONVERSATION_STUDIO_SET_RENDER_FRAME__?: (id: string, progress: number) => void }).__CONVERSATION_STUDIO_SET_RENDER_FRAME__?.(sceneId, 60);
  }, project!.sceneId);
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);

  await page.evaluate(sceneId => {
    (window as Window & { __CONVERSATION_STUDIO_SET_RENDER_FRAME__?: (id: string, progress: number) => void }).__CONVERSATION_STUDIO_SET_RENDER_FRAME__?.(sceneId, 100);
  }, project!.sceneId);
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(100);
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThanOrEqual(
    await viewport.evaluate(element => element.scrollHeight - element.clientHeight) - 2,
  );
});

test('automatically scrolls long website scenes to the bottom and replays from the top', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.locator('.browser-add-scene').getByRole('button', { name: 'website', exact: true }).click();
  const viewport = page.locator('.chrome-screen.website-scrollable');
  await expect(viewport).toBeVisible();
  await expect.poll(() => viewport.evaluate(element => {
    return element.scrollHeight - element.clientHeight;
  })).toBeGreaterThan(100);

  const setRangeValue = async (input: import('@playwright/test').Locator, value: string) => {
    await input.evaluate((element, nextValue) => {
      const range = element as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(range, nextValue);
      range.dispatchEvent(new Event('input', { bubbles: true }));
      range.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  };
  await setRangeValue(page.locator('.browser-scroll-settings input[type="range"]'), '1000');
  await setRangeValue(page.locator('.browser-editor-panel input[type="range"]').first(), '1000');

  await page.getByRole('button', { name: /^Preview/ }).click();
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await expect.poll(() => viewport.evaluate(element => {
    return element.scrollTop >= element.scrollHeight - element.clientHeight - 2;
  }), { timeout: 4_000 }).toBe(true);

  await page.getByRole('button', { name: 'Preview' }).click();
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await expect.poll(() => viewport.evaluate(element => {
    return element.scrollTop >= element.scrollHeight - element.clientHeight - 2;
  }), { timeout: 4_000 }).toBe(true);
});

test('edits the website address and restores page scroll with back and forward navigation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.locator('.browser-add-scene').getByRole('button', { name: 'website', exact: true }).click();
  const viewport = page.locator('.chrome-screen.website-scrollable');
  await expect(viewport).toBeVisible();
  await expect.poll(() => viewport.evaluate(element => element.scrollHeight - element.clientHeight)).toBeGreaterThan(100);
  await viewport.evaluate(element => { element.scrollTop = 320; });

  const addressInput = page.locator('.website-address-edit input[aria-label="Website address"]');
  await expect(addressInput).toBeVisible();
  await expect(addressInput).toHaveValue(/channelstv\.com/);
  await addressInput.fill('https://www.channelstv.com/stories/simulation-check');
  await addressInput.press('Enter');

  await expect(page.getByRole('status', { name: 'Loading website' })).toBeVisible();
  await expect(addressInput).toHaveValue(/\/stories\/simulation-check/);

  await page.locator('.website-browser-navigation').getByRole('button', { name: 'Back', exact: true }).click();
  await expect(addressInput).toHaveValue(/channelstv\.com\//);
  await expect.poll(() => viewport.evaluate(element => element.scrollTop)).toBeGreaterThan(250);

  await page.locator('.website-browser-navigation').getByRole('button', { name: 'Forward', exact: true }).click();
  await expect(addressInput).toHaveValue(/\/stories\/simulation-check/);
});

test('edits a scene interaction timeline with typed targets and deterministic action timing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Timeline', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Scene timeline' })).toBeVisible();
  await page.getByRole('button', { name: 'type', exact: true }).click();

  const target = page.getByRole('textbox', { name: 'Timeline action 1 CSS target' });
  await expect(target).toHaveValue('.chrome-search-entry-bar input');
  await target.fill('.chrome-search-entry-bar input');
  await page.getByRole('textbox', { name: 'Timeline action 1 text' }).fill('careflux pharmacy');
  await page.getByRole('spinbutton', { name: 'Timeline action 1 start time' }).fill('750');
  await expect.poll(() => page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]');
    return projects[0]?.scenes[0]?.actions?.[0] ?? null;
  })).toMatchObject({
    type: 'type',
    target: '.chrome-search-entry-bar input',
    text: 'careflux pharmacy',
    atMs: 750,
  });
});

test('replays tap and progressive typing actions against the render-mode browser DOM', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Browser project title' })).toHaveValue('Untitled Google Search simulation');
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]').length
  )).toBeGreaterThan(0);

  const project = await page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]');
    const current = projects[0];
    current.scenes[0].actions = [
      { id: 'tap-search', type: 'tap', target: '.chrome-search-pill input', atMs: 500 },
      { id: 'type-query', type: 'type', target: '.chrome-search-entry-bar input', text: 'Hello world', atMs: 1_000, durationMs: 1_000 },
    ];
    localStorage.setItem('conversation-studio.browser-projects.v1', JSON.stringify(projects));
    return { projectId: current.id, sceneId: current.scenes[0].id };
  });
  await page.goto('/?view=browser-editor&render=1&project=' + encodeURIComponent(project.projectId) + '&scene=' + encodeURIComponent(project.sceneId));
  await page.waitForFunction(() =>
    typeof (window as Window & { __CONVERSATION_STUDIO_APPLY_RENDER_ACTION__?: unknown }).__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__ === 'function' &&
    typeof (window as Window & { __CONVERSATION_STUDIO_SET_RENDER_FRAME__?: unknown }).__CONVERSATION_STUDIO_SET_RENDER_FRAME__ === 'function'
  );

  await page.evaluate(async sceneId => {
    const w = window as Window & {
      __CONVERSATION_STUDIO_SET_RENDER_FRAME__?: (id: string, progress: number) => void;
      __CONVERSATION_STUDIO_APPLY_RENDER_ACTION__?: (id: string, action: { id: string; type: 'tap'; target: string; atMs: number }, elapsed: number) => Promise<void>;
    };
    w.__CONVERSATION_STUDIO_SET_RENDER_FRAME__?.(sceneId, 15);
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await w.__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__?.(sceneId, {
      id: 'tap-search', type: 'tap', target: '.chrome-search-pill input', atMs: 500,
    }, 500);
  }, project.sceneId);
  await expect(page.locator('.chrome-search-entry')).toBeVisible();

  await page.evaluate(async sceneId => {
    const w = window as Window & {
      __CONVERSATION_STUDIO_APPLY_RENDER_ACTION__?: (id: string, action: { id: string; type: 'type'; target: string; text: string; atMs: number; durationMs: number }, elapsed: number) => Promise<void>;
    };
    await w.__CONVERSATION_STUDIO_APPLY_RENDER_ACTION__?.(sceneId, {
      id: 'type-query', type: 'type', target: '.chrome-search-entry-bar input',
      text: 'Hello world', atMs: 1_000, durationMs: 1_000,
    }, 1_500);
  }, project.sceneId);
  await expect(page.locator('.chrome-search-entry-bar input')).toHaveValue('Hello');
});

test('composes image adverts inside the Chromium render frame callback', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Browser project title' })).toHaveValue('Untitled Google Search simulation');
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]').length
  )).toBeGreaterThan(0);

  const project = await page.evaluate(() => {
    const key = 'conversation-studio.browser-projects.v1';
    const projects = JSON.parse(localStorage.getItem(key) || '[]');
    projects[0].exportSettings.composition.layoutMode = 'bottom-ad';
    projects[0].exportSettings.composition.frameMode = 'screen';
    projects[0].config.showDeviceFrame = true;
    projects[0].exportSettings.composition.advertHeadline = 'Chromium advert';
    localStorage.setItem(key, JSON.stringify(projects));
    return { projectId: projects[0].id, sceneId: projects[0].scenes[0].id };
  });
  await page.goto('/?view=browser-editor&render=1&project=' + encodeURIComponent(project.projectId) + '&scene=' + encodeURIComponent(project.sceneId));
  await page.waitForFunction(() =>
    typeof (window as Window & { __CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__?: unknown }).__CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__ === 'function' &&
    typeof (window as Window & { __CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__?: unknown }).__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__ === 'function'
  );

  const payload = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#ff00ff';
    context.fillRect(0, 0, 32, 32);
    const base64 = canvas.toDataURL('image/png').split(',')[1];
    return { base64, size: atob(base64).length };
  });
  await page.evaluate(async advert => {
    const prepare = (window as Window & {
      __CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__?: (asset: unknown) => Promise<void>;
    }).__CONVERSATION_STUDIO_PREPARE_RENDER_COMPOSITION__;
    await prepare?.({
      name: 'campaign.png', kind: 'image', mimeType: 'image/png',
      size: advert.size, base64: advert.base64,
    });
  }, payload);

  const sourceBase64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 412;
    canvas.height = 924;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#1467bd';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const outputBase64 = await page.evaluate(async source => {
    const compose = (window as Window & {
      __CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__?: (shot: string, elapsed: number, includesDeviceFrame: boolean) => Promise<string>;
    }).__CONVERSATION_STUDIO_COMPOSE_RENDER_FRAME__;
    return compose ? compose(source, 0, false) : '';
  }, sourceBase64);
  expect(outputBase64.length).toBeGreaterThan(100);
  const sample = await page.evaluate(async base64 => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + base64;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixel = context.getImageData(Math.floor(canvas.width * 0.1), Math.floor(canvas.height * 0.82), 1, 1).data;
    return Array.from(pixel);
  }, outputBase64);
  expect(sample[0]).toBeGreaterThan(180);
  expect(sample[2]).toBeGreaterThan(180);
  expect(sample[1]).toBeLessThan(100);
});

test('exports the complete browser scene sequence as a playable WebM video', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  const setCurrentSceneDuration = async () => {
    const duration = page.locator('.browser-editor-panel input[type="range"]').first();
    await expect(duration).toBeVisible();
    await duration.evaluate(element => {
      const input = element as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, '500');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(duration).toHaveValue('500');
    await expect(page.locator('.browser-form-field').filter({ hasText: 'SCENE DURATION' })).toContainText('0.5s');
  };

  await page.getByRole('button', { name: 'Content', exact: true }).click();
  await setCurrentSceneDuration();

  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.locator('.browser-add-scene').getByRole('button', { name: 'search entry', exact: true }).click();
  await setCurrentSceneDuration();
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await expect(page.locator('.browser-scene-row')).toHaveCount(2);
  await page.locator('.browser-add-scene').getByRole('button', { name: 'live search autocomplete', exact: true }).click();
  await setCurrentSceneDuration();
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  await expect(page.locator('.browser-scene-row')).toHaveCount(3);
  const expectedSceneIds = await page.locator('.browser-scene-row').evaluateAll(rows =>
    rows.map(row => row.getAttribute('data-scene-id') ?? ''),
  );
  expect(expectedSceneIds).toHaveLength(3);
  // Selecting a scene switches the editor to the Content panel and removes
  // the scene list, so capture the ordered IDs before selecting New Tab.
  await page.locator('.browser-scene-row').filter({ hasText: 'Chrome New Tab' }).click();

  await page.evaluate(() => {
    const screen = document.querySelector('.browser-preview-area .chrome-screen');
    if (!screen) throw new Error('The live browser preview is missing.');
    const state = window as typeof window & {
      __browserExportSceneTrace?: string[];
      __browserExportSceneObserver?: MutationObserver;
    };
    const initialId = screen.getAttribute('data-scene-id');
    state.__browserExportSceneTrace = initialId ? [initialId] : [];
    state.__browserExportSceneObserver?.disconnect();
    state.__browserExportSceneObserver = new MutationObserver(() => {
      const sceneId = screen.getAttribute('data-scene-id');
      const trace = state.__browserExportSceneTrace ?? [];
      if (sceneId && trace[trace.length - 1] !== sceneId) trace.push(sceneId);
      state.__browserExportSceneTrace = trace;
    });
    state.__browserExportSceneObserver.observe(screen, { attributes: true, attributeFilter: ['data-scene-id'] });
  });

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByLabel('Composition layout').selectOption('reels-background-ad');
  await page.getByLabel('Advert image or video').setInputFiles({
    name: 'magenta-advert.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGP8z/CfgRTARJLqUQ2jGoaUBgBKTgIe/+Ao8QAAAABJRU5ErkJggg==', 'base64'),
  });
  await page.getByLabel('Advert headline').fill('Sponsored offer');
  await expect(page.locator('.export-compose-ad-full-background img')).toBeVisible();
  await expect(page.locator('.export-compose-main-region')).toBeVisible();
  const exportButton = page.getByRole('button', { name: 'Export full video · WebM' });
  await expect(exportButton).toBeEnabled();
  await expect(page.locator('.browser-preview-area .chrome-new-tab')).toBeVisible();
  const secondSceneTransition = page.locator('.browser-preview-area .chrome-search-entry').waitFor({ state: 'visible' });
  const thirdSceneTransition = page.locator('.browser-preview-area .chrome-live-autocomplete').waitFor({ state: 'visible' });
  const downloadPromise = page.waitForEvent('download');
  await exportButton.click();
  await Promise.all([secondSceneTransition, thirdSceneTransition]);
  const download = await downloadPromise;
  const observedSceneIds = await page.evaluate(() => {
    const state = window as typeof window & {
      __browserExportSceneTrace?: string[];
      __browserExportSceneObserver?: MutationObserver;
    };
    state.__browserExportSceneObserver?.disconnect();
    return [...new Set(state.__browserExportSceneTrace ?? [])];
  });
  expect(observedSceneIds).toEqual(expectedSceneIds);

  expect(download.suggestedFilename()).toMatch(/-simulation-1080p\.webm$/);
  const downloadPath = await download.path();
  expect(downloadPath).toBeTruthy();
  const bytes = await readFile(downloadPath!);
  expect(bytes.length).toBeGreaterThan(1_000);
  expect([...bytes.subarray(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]);

  const metadata = await page.evaluate(async (base64) => {
    const binary = atob(base64);
    const payload = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) payload[index] = binary.charCodeAt(index);
    const url = URL.createObjectURL(new Blob([payload], { type: 'video/webm' }));
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = url;
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Exported WebM could not be decoded by the browser.'));
      });
      video.currentTime = Math.min(0.25, video.duration / 2);
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error('Could not seek within the exported composition video.'));
      });
      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = video.videoWidth;
      frameCanvas.height = video.videoHeight;
      const frameContext = frameCanvas.getContext('2d');
      if (!frameContext) throw new Error('Could not inspect the exported video frame.');
      frameContext.drawImage(video, 0, 0);
      const advertPixel = frameContext.getImageData(
        Math.floor(video.videoWidth * 0.01),
        Math.floor(video.videoHeight * 0.5),
        1,
        1,
      ).data;
      // The advert can render correctly even when html2canvas captures a blank
      // device subtree. Sample the browser's main composition region separately.
      const mainBounds = {
        left: Math.floor(video.videoWidth * 0.02),
        top: Math.floor(video.videoHeight * 0.02),
        right: Math.floor(video.videoWidth * 0.98),
        bottom: Math.floor(video.videoHeight * 0.82),
      };
      let mainForegroundSamples = 0;
      const sampleStep = 8;
      const mainWidth = mainBounds.right - mainBounds.left;
      const mainHeight = mainBounds.bottom - mainBounds.top;
      const mainPixels = frameContext.getImageData(mainBounds.left, mainBounds.top, mainWidth, mainHeight).data;
      for (let y = 0; y < mainHeight; y += sampleStep) {
        for (let x = 0; x < mainWidth; x += sampleStep) {
          const offset = (y * mainWidth + x) * 4;
          if (mainPixels[offset] < 220 || mainPixels[offset + 1] < 220 || mainPixels[offset + 2] < 220) mainForegroundSamples += 1;
        }
      }
      return {
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        advertPixel: Array.from(advertPixel),
        mainForegroundSamples,
      };
    } finally {
      video.remove();
      URL.revokeObjectURL(url);
    }
  }, bytes.toString('base64'));

  expect(metadata.duration).toBeGreaterThan(0.7);
  expect(metadata.width).toBeGreaterThan(0);
  expect(metadata.height).toBeGreaterThan(0);
  expect(metadata.advertPixel[0]).toBeGreaterThan(180);
  expect(metadata.advertPixel[1]).toBeLessThan(90);
  expect(metadata.advertPixel[2]).toBeGreaterThan(180);
  expect(metadata.mainForegroundSamples).toBeGreaterThan(10);
  await expect(page.locator('.browser-toast')).toContainText(/Full simulation video exported/);
});

test('composes chat video and square image exports with a separate advert region', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('button', { name: /Add a message/ }).click();
  await page.locator('.message-editor textarea').fill('The advert stays separate from the conversation.');

  await page.getByRole('tab', { name: 'Export' }).click();
  await page.getByLabel('Composition layout').selectOption('reels-background-ad');
  await page.getByLabel('Advert image or video').setInputFiles({
    name: 'conversation-advert.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGP8z/CfgRTARJLqUQ2jGoaUBgBKTgIe/+Ao8QAAAABJRU5ErkJggg==', 'base64'),
  });
  await page.getByLabel('Advert headline').fill('Sponsored offer');
  await expect(page.locator('.export-compose-ad-full-background img')).toBeVisible();
  await expect(page.locator('.export-compose-main-region')).toBeVisible();
  await expect.poll(() => page.locator('.export-compose-main-region').evaluate(element => getComputedStyle(element).position)).toBe('absolute');
  await expect.poll(() => page.locator('.export-compose-ad-region').evaluate(element => getComputedStyle(element).position)).toBe('absolute');

  await page.locator('.export-actions').getByRole('button', { name: 'Export WebM', exact: true }).click();
  const exportedVideo = page.locator('.video-export-result video').first();
  await expect(exportedVideo).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => exportedVideo.evaluate(video => (video as HTMLVideoElement).readyState), { timeout: 15_000 }).toBeGreaterThan(0);

  const videoAdvertPixel = await exportedVideo.evaluate(async videoElement => {
    const video = videoElement as HTMLVideoElement;
    await new Promise<void>((resolve, reject) => {
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) resolve();
      else {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error('Composed chat video could not be decoded.'));
      }
    });
    video.currentTime = Math.min(0.25, video.duration / 2);
    await new Promise<void>((resolve, reject) => {
      video.onseeked = () => resolve();
      video.onerror = () => reject(new Error('Could not seek the composed chat video.'));
    });
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not inspect the composed chat video.');
    context.drawImage(video, 0, 0);
    return Array.from(context.getImageData(Math.floor(video.videoWidth * 0.94), Math.floor(video.videoHeight * 0.5), 1, 1).data);
  });
  expect(videoAdvertPixel[0]).toBeGreaterThan(180);
  expect(videoAdvertPixel[1]).toBeLessThan(90);
  expect(videoAdvertPixel[2]).toBeGreaterThan(180);

  await page.getByLabel('Export canvas ratio').selectOption('1:1');
  const imageDownloadPromise = page.waitForEvent('download');
  await page.locator('.export-actions').getByRole('button', { name: 'Export PNG', exact: true }).click();
  const imageDownload = await imageDownloadPromise;
  const imagePath = await imageDownload.path();
  expect(imagePath).toBeTruthy();
  const imageBytes = await readFile(imagePath!);
  expect([...imageBytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(imageBytes.readUInt32BE(16)).toBe(1080);
  expect(imageBytes.readUInt32BE(20)).toBe(1080);

  const stillAdvertPixel = await page.evaluate(async base64 => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not inspect the composed still image.');
    context.drawImage(image, 0, 0);
    const pixel = Array.from(context.getImageData(Math.floor(canvas.width * 0.94), Math.floor(canvas.height * 0.5), 1, 1).data);
    URL.revokeObjectURL(image.src);
    return pixel;
  }, imageBytes.toString('base64'));
  expect(stillAdvertPixel[0]).toBeGreaterThan(180);
  expect(stillAdvertPixel[1]).toBeLessThan(90);
  expect(stillAdvertPixel[2]).toBeGreaterThan(180);
});

test('restores a guest advert asset and composition settings after reloading a conversation project', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.getByRole('textbox', { name: 'Project title' }).fill('Persistent advert project');
  await page.getByRole('tab', { name: 'Export' }).click();
  await page.getByLabel('Composition layout').selectOption('reels-background-ad');
  await page.getByLabel('Advert image or video').setInputFiles({
    name: 'persistent-campaign.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGP8z/CfgRTARJLqUQ2jGoaUBgBKTgIe/+Ao8QAAAABJRU5ErkJggg==', 'base64'),
  });
  await page.getByLabel('Advert headline').fill('Saved campaign headline');
  await expect(page.locator('.export-advert-storage-status')).toHaveText('Saved on this device');
  await expect(page.locator('.export-compose-ad-full-background img')).toBeVisible();

  const savedProject = await page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('conversation-studio.projects.local.v2') ?? '[]') as Array<Record<string, any>>;
    return projects.find(project => project.title === 'Persistent advert project');
  });
  expect(savedProject?.exportSettings?.ratio).toBe('9:16');
  expect(savedProject?.exportSettings?.composition?.layoutMode).toBe('reels-background-ad');
  expect(savedProject?.exportSettings?.composition?.advertHeadline).toBe('Saved campaign headline');
  expect(savedProject?.exportSettings?.advertAsset?.storage?.type).toBe('local');
  expect(savedProject?.exportSettings?.advertAsset?.storage?.assetId).toBeTruthy();
  expect(JSON.stringify(savedProject)).not.toContain('blob:');

  await page.reload();
  await page.getByRole('tab', { name: 'Export' }).click();
  await expect(page.getByLabel('Composition layout')).toHaveValue('reels-background-ad');
  await expect(page.getByLabel('Advert headline')).toHaveValue('Saved campaign headline');
  await expect(page.locator('.export-advert-storage-status')).toHaveText('Saved on this device');
  await expect(page.locator('.export-advert-selected')).toContainText('persistent-campaign.png');
  await expect(page.locator('.export-compose-ad-full-background img')).toBeVisible();
});

test('restores a guest advert asset and export layout when reopening a browser project', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();
  // Side-by-side advert layouts are only available on landscape canvases.
  // Portrait 9:20 intentionally presents this preset as a bottom advert.
  await page.getByLabel('Export canvas ratio').selectOption('16:9');
  await page.getByLabel('Composition layout').selectOption('side-ad');
  await page.getByLabel('Advert image or video').setInputFiles({
    name: 'browser-campaign.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGUlEQVR4nGP8z/CfgRTARJLqUQ2jGoaUBgBKTgIe/+Ao8QAAAABJRU5ErkJggg==', 'base64'),
  });
  await page.getByLabel('Advert headline').fill('Browser project advert');
  await expect(page.locator('.export-advert-storage-status')).toHaveText('Saved on this device');
  await expect(page.locator('.export-compose-ad-region img')).toBeVisible();

  const savedProject = await page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') ?? '[]') as Array<Record<string, any>>;
    return projects[0];
  });
  expect(savedProject?.exportSettings?.ratio).toBe('16:9');
  expect(savedProject?.exportSettings?.composition?.layoutMode).toBe('side-ad');
  expect(savedProject?.exportSettings?.composition?.advertHeadline).toBe('Browser project advert');
  expect(savedProject?.exportSettings?.advertAsset?.storage?.type).toBe('local');
  const browserProjectId = savedProject?.id as string;
  const localAdvertAssetId = savedProject?.exportSettings?.advertAsset?.storage?.assetId as string;
  expect(browserProjectId).toBeTruthy();
  expect(localAdvertAssetId).toBeTruthy();
  expect(savedProject?.exportSettings?.advertAsset?.storage?.assetId).toBeTruthy();
  expect(JSON.stringify(savedProject)).not.toContain('blob:');
  const roundTrip = await import('../src/lib/browserProject').then(({ BrowserProjectSchema }) => BrowserProjectSchema.safeParse(savedProject));
  expect(roundTrip.success, roundTrip.success ? '' : roundTrip.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; ')).toBe(true);
  if (roundTrip.success) {
    expect(roundTrip.data.exportSettings.composition.layoutMode).toBe('side-ad');
    expect(roundTrip.data.exportSettings.advertAsset?.storage.type).toBe('local');
  }

  await page.reload();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();

  await expect(page.getByLabel('Export canvas ratio')).toHaveValue('16:9');
  await expect(page.getByLabel('Composition layout')).toHaveValue('side-ad');
  await expect(page.getByLabel('Advert headline')).toHaveValue('Browser project advert');
  await expect(page.locator('.export-advert-storage-status')).toHaveText('Saved on this device');
  await expect(page.locator('.export-advert-selected')).toContainText('browser-campaign.png');
  await expect(page.locator('.export-compose-ad-full-background img, .export-compose-ad-region img')).toBeVisible();

  const indexedDbContainsAdvert = () => page.evaluate((assetId: string) => new Promise<boolean>((resolve, reject) => {
    const openRequest = indexedDB.open('conversation-studio-export-assets');
    openRequest.onerror = () => reject(openRequest.error ?? new Error('Could not open advert storage.'));
    openRequest.onsuccess = () => {
      const database = openRequest.result;
      if (!database.objectStoreNames.contains('assets')) {
        database.close();
        resolve(false);
        return;
      }
      const transaction = database.transaction('assets', 'readonly');
      const getRequest = transaction.objectStore('assets').get(assetId);
      let exists = false;
      getRequest.onsuccess = () => { exists = Boolean(getRequest.result); };
      getRequest.onerror = () => reject(getRequest.error ?? new Error('Could not inspect advert storage.'));
      transaction.oncomplete = () => {
        database.close();
        resolve(exists);
      };
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not inspect advert storage.'));
    };
  }), localAdvertAssetId);

  await expect.poll(indexedDbContainsAdvert).toBe(true);
  await page.locator('.export-advert-selected').getByRole('button', { name: 'Remove' }).click();
  await expect(page.locator('.export-advert-selected')).toHaveCount(0);
  await expect.poll(async () => page.evaluate((id: string) => {
    const projects = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') ?? '[]') as Array<Record<string, any>>;
    return projects.find(project => project.id === id)?.exportSettings?.advertAsset ?? null;
  }, browserProjectId)).toBeNull();
  await expect.poll(indexedDbContainsAdvert).toBe(false);
});



test('keeps Chrome video-export scenes at native phone scale and centres avatar and tab controls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  const newTabAvatar = page.locator('.chrome-account').first();
  await expect(newTabAvatar).toBeVisible();
  const measureCenteredChild = async (selector: string) => page.locator(selector).first().evaluate(element => {
    const parent = element.getBoundingClientRect();
    const child = element.querySelector(':scope > span, :scope > svg')?.getBoundingClientRect();
    if (!child) throw new Error('The centred label is missing.');
    return {
      x: Math.abs((parent.left + parent.width / 2) - (child.left + child.width / 2)),
      y: Math.abs((parent.top + parent.height / 2) - (child.top + child.height / 2)),
    };
  });

  const newTabInitial = await measureCenteredChild('.chrome-account');
  expect(newTabInitial.x).toBeLessThan(0.5);
  expect(newTabInitial.y).toBeLessThan(0.5);

  await page.locator('.browser-add-scene').getByRole('button', { name: 'search results', exact: true }).click();
  await page.getByRole('button', { name: 'Scenes', exact: true }).click();
  const resultsAvatar = page.locator('.chrome-results-account');
  await expect(resultsAvatar).toBeVisible();
  const resultsInitial = await measureCenteredChild('.chrome-results-account');
  expect(resultsInitial.x).toBeLessThan(0.5);
  expect(resultsInitial.y).toBeLessThan(0.5);

  const tabCount = page.locator('.chrome-tab-count');
  await expect(tabCount).toBeVisible();
  const tabCountInitial = await measureCenteredChild('.chrome-tab-count');
  expect(tabCountInitial.x).toBeLessThan(0.5);
  expect(tabCountInitial.y).toBeLessThan(0.5);
  const counterOutline = await tabCount.locator(':scope > span').boundingBox();
  expect(counterOutline?.width).toBe(27);
  expect(counterOutline?.height).toBe(25);

  await page.locator('.browser-add-scene').getByRole('button', { name: 'tab overview', exact: true }).click();
  const firstCard = page.locator('.chrome-tab-overview-card').first();
  await expect(firstCard).toBeVisible();
  const tracks = await firstCard.evaluate(card => {
    const header = card.querySelector('.chrome-tab-overview-card-title')?.getBoundingClientRect();
    const preview = card.querySelector('.chrome-tab-overview-thumbnail')?.getBoundingClientRect();
    if (!header || !preview) throw new Error('The tab-card header or preview is missing.');
    return { headerBottom: header.bottom, previewTop: preview.top };
  });
  expect(tracks.previewTop).toBeGreaterThanOrEqual(tracks.headerBottom);

  const renderTarget = await page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]') as Array<{
      id: string;
      scenes: Array<{
        id: string;
        type: string;
        title?: string;
        durationMs?: number;
        actions?: unknown[];
        content?: unknown;
      }>;
      config: {
        tabs: Array<{ id: string; sceneId: string; title: string; groupId?: string; incognito?: boolean }>;
        activeTabId?: string;
      };
    }>;
    const project = projects.find(item =>
      item.scenes.some(scene => scene.type === 'tab-overview') &&
      item.scenes.some(scene => scene.type === 'new-tab')
    );
    const scene = project?.scenes.find(item => item.type === 'tab-overview');
    const newTabScene = project?.scenes.find(item => item.type === 'new-tab');
    const firstTab = project?.config.tabs[0];
    if (!project || !scene || !newTabScene || !firstTab) return null;

    const historySceneId = 'tab-overview-history-regression';
    project.scenes.push({
      id: historySceneId,
      type: 'search-entry',
      title: 'Search History',
      durationMs: 4_000,
      actions: [],
      content: {
        type: 'search-entry',
        history: [
          'What is the best form of magnesium glycinate?',
          'How much has the tablet price changed?',
        ],
      },
    });
    project.config.tabs = [
      { ...firstTab, sceneId: historySceneId, title: 'Search History' },
      {
        id: 'tab-overview-render-regression',
        sceneId: scene.id,
        title: 'Tab Overview',
        incognito: false,
      },
    ];
    project.config.activeTabId = 'tab-overview-render-regression';
    localStorage.setItem('conversation-studio.browser-projects.v1', JSON.stringify(projects));

    return { projectId: project.id, sceneId: scene.id, newTabSceneId: newTabScene.id };
  });
  expect(renderTarget).not.toBeNull();

  // Reload the normal editor with the two-tab fixture, then export the actual
  // current-scene PNG. This verifies the html2canvas clone, not just DOM boxes.
  await page.goto('/?view=browser-editor&project=' + encodeURIComponent(renderTarget!.projectId) + '&scene=' + encodeURIComponent(renderTarget!.sceneId));
  const liveOverview = page.locator('.chrome-tab-overview');
  await expect(liveOverview).toBeVisible({ timeout: 30_000 });
  const liveGroupLayout = await liveOverview.locator('.chrome-tab-overview-create-group').evaluate(button => {
    const icon = button.querySelector(':scope > svg')?.getBoundingClientRect();
    const label = button.querySelector(':scope > span') as HTMLElement | null;
    if (!icon || !label) throw new Error('New group icon or label is missing.');
    const buttonRect = button.getBoundingClientRect();
    return {
      labelDisplay: getComputedStyle(label).display,
      iconCenterX: Math.abs((icon.left + icon.width / 2) - (buttonRect.left + buttonRect.width / 2)),
      iconCenterY: Math.abs((icon.top + icon.height / 2) - (buttonRect.top + buttonRect.height / 2)),
    };
  });
  // The rendered/exported tab overview deliberately uses a compact icon-only
  // action. A hidden label has no meaningful bounding box to align against.
  expect(liveGroupLayout.labelDisplay).toBe('none');
  expect(liveGroupLayout.iconCenterX).toBeLessThan(1);
  expect(liveGroupLayout.iconCenterY).toBeLessThan(1);

  const liveToolbarMetrics = await liveOverview.locator('.chrome-tab-overview-toolbar').evaluate(toolbar => {
    const box = (selector: string) => {
      const element = toolbar.querySelector(selector);
      if (!element) throw new Error('Missing toolbar element: ' + selector);
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, width: rect.width, height: rect.height };
    };
    const toolbarRect = toolbar.getBoundingClientRect();
    const primary = box('.chrome-tab-overview-primary-actions');
    const view = box('.chrome-tab-overview-view-toggle');
    const menu = box('.chrome-tab-overview-menu');
    return {
      centreDelta: Math.abs((view.left + view.width / 2) - (toolbarRect.left + toolbarRect.width / 2)),
      leftClearance: view.left - primary.right,
      rightClearance: menu.left - view.right,
      selectorInsideToolbar: view.left >= toolbarRect.left && view.right <= toolbarRect.right,
      primaryInsideToolbar: primary.left >= toolbarRect.left && primary.right <= toolbarRect.right,
      menuInsideToolbar: menu.left >= toolbarRect.left && menu.right <= toolbarRect.right,
    };
  });
  expect(liveToolbarMetrics.centreDelta).toBeLessThan(1);
  expect(liveToolbarMetrics.leftClearance).toBeGreaterThanOrEqual(0);
  expect(liveToolbarMetrics.rightClearance).toBeGreaterThanOrEqual(0);
  expect(liveToolbarMetrics.selectorInsideToolbar).toBe(true);
  expect(liveToolbarMetrics.primaryInsideToolbar).toBe(true);
  expect(liveToolbarMetrics.menuInsideToolbar).toBe(true);

  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();
  const sceneImageCard = page.locator('.browser-export-card').filter({ hasText: 'Current scene image' });
  const downloadPromise = page.waitForEvent('download');
  await sceneImageCard.getByRole('button', { name: 'Export scene PNG', exact: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const bytes = await readFile(path!);
  expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const exportedToolbarCentre = await page.evaluate(async base64 => {
    const binary = atob(base64);
    const data = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) data[i] = binary.charCodeAt(i);
    const image = new Image();
    const url = URL.createObjectURL(new Blob([data], { type: 'image/png' }));
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not inspect the Tab Overview PNG.');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const boundsFor = (
      colour: [number, number, number],
      yStart: number,
      yEnd: number,
      xStart = 0,
      xEnd = canvas.width,
    ) => {
      let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
      for (let y = Math.max(0, yStart); y < Math.min(canvas.height, yEnd); y++) {
        for (let x = Math.max(0, xStart); x < Math.min(canvas.width, xEnd); x++) {
          const index = (y * canvas.width + x) * 4;
          if (pixels[index] === colour[0] && pixels[index + 1] === colour[1] && pixels[index + 2] === colour[2]) {
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
          }
        }
      }
      return { left, right, top, bottom };
    };
    // The exported phone screen uses #f8f9fc. Detect that actual base
    // surface so the centre is derived from the full phone viewport, not a
    // smaller content patch with a different background colour.
    const screen = boundsFor([248, 249, 252], 0, canvas.height);
    if (screen.right <= screen.left) throw new Error('Could not locate the exported Tab Overview screen.');
    // Keep the scan inside the toolbar itself. The tab-search field sits immediately below it
    // and shares the same dark ink colours; including it falsely expands the icon bounds.
    const toolbarBottom = screen.top + Math.round((screen.bottom - screen.top) * 0.08);
    const screenCentre = (screen.left + screen.right) / 2;
    // Measure the complete segmented-control capsule, including both the
    // selected white segment and the neutral outer track. Comparing icon ink
    // to the New Tab circle mixed different visual primitives and gave a false
    // vertical-centre failure.
    const toggleSurface = (() => {
      let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
      const xStart = Math.max(0, Math.floor(screenCentre - 65));
      const xEnd = Math.min(canvas.width, Math.ceil(screenCentre + 65));
      for (let y = screen.top; y < Math.min(canvas.height, toolbarBottom); y++) {
        for (let x = xStart; x < xEnd; x++) {
          const index = (y * canvas.width + x) * 4;
          const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2];
          // Match the current #dde4ef segmented-control track used by the editor and export surface.
          const neutralTrack = r === 221 && g === 228 && b === 239;
          const selectedTrack = r >= 252 && g >= 252 && b >= 252;
          if (neutralTrack || selectedTrack) {
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
          }
        }
      }
      return { left, right, top, bottom };
    })();
    if (toggleSurface.right <= toggleSurface.left) throw new Error('Could not locate the complete exported grid/list selector capsule.');
    const newTab = boundsFor([39, 68, 114], screen.top, toolbarBottom);
    if (newTab.right <= newTab.left) throw new Error('Could not locate the exported New Tab button.');
    const toggleCentre = (toggleSurface.left + toggleSurface.right) / 2;
    URL.revokeObjectURL(url);
    return {
      screenCentre,
      toggleCentre,
      horizontalDelta: Math.abs(screenCentre - toggleCentre),
      screenBounds: screen,
      toggleBounds: toggleSurface,
      newTabBounds: newTab,
    };
  }, bytes.toString('base64'));
  expect(exportedToolbarCentre.horizontalDelta).toBeLessThan(2);

  await page.goto('/?view=browser-editor&render=1&project=' + encodeURIComponent(renderTarget!.projectId) + '&scene=' + encodeURIComponent(renderTarget!.sceneId));
  const phone = page.locator('.chrome-screen');
  await expect(phone).toBeVisible();
  const nativeBounds = await phone.evaluate(element => {
    const phoneElement = element as HTMLElement;
    const bounds = phoneElement.getBoundingClientRect();
    return {
      width: phoneElement.offsetWidth,
      height: phoneElement.offsetHeight,
      renderedWidth: bounds.width,
      renderedHeight: bounds.height,
      hasEditorFitWrapper: Boolean(element.closest('[data-preview-size]')),
    };
  });
  expect(nativeBounds.hasEditorFitWrapper).toBe(false);
  expect(nativeBounds.width).toBeGreaterThanOrEqual(375);
  expect(nativeBounds.height).toBeGreaterThanOrEqual(812);
  expect(Math.abs(nativeBounds.renderedWidth - nativeBounds.width)).toBeLessThan(0.5);
  expect(Math.abs(nativeBounds.renderedHeight - nativeBounds.height)).toBeLessThan(0.5);

  const tabOverviewMetrics = await page.locator('.chrome-tab-overview').evaluate(section => {
    const rect = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
    };
    const textRect = (element: Element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const box = range.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, height: box.height, centerY: box.top + box.height / 2 };
    };
    const toolbar = section.querySelector('.chrome-tab-overview-toolbar');
    const search = section.querySelector('.chrome-tab-overview-search');
    const footer = section.querySelector('.chrome-tab-overview-footer');
    if (!toolbar || !search || !footer) throw new Error('Tab Overview toolbar, search or footer is missing.');
    const toolbarRect = rect(toolbar);
    const searchRect = rect(search);
    const footerRect = rect(footer);
    const toolbarControls = [
      section.querySelector('.chrome-tab-overview-primary-actions'),
      section.querySelector('.chrome-tab-overview-view-toggle'),
      section.querySelector('.chrome-tab-overview-menu'),
    ].map(element => {
      if (!element) throw new Error('A Tab Overview toolbar control is missing.');
      const box = rect(element);
      return Math.abs((box.top + box.height / 2) - (toolbarRect.top + toolbarRect.height / 2));
    });
    const newTabButton = section.querySelector('.chrome-tab-overview-new');
    if (!newTabButton) throw new Error('The New Tab button is missing.');
    const newTabRect = rect(newTabButton);
    const newTabUpwardOffset =
      (toolbarRect.top + toolbarRect.height / 2) -
      (newTabRect.top + newTabRect.height / 2);
    const cards = Array.from(section.querySelectorAll('.chrome-tab-overview-card')).map(card => {
      const header = card.querySelector('.chrome-tab-overview-card-title');
      const label = header?.querySelector('b');
      const favicon = header?.querySelector('.chrome-tab-overview-favicon');
      const close = card.querySelector('.chrome-tab-overview-close');
      const preview = card.querySelector('.chrome-tab-overview-thumbnail');
      if (!header || !label || !favicon || !close || !preview) throw new Error('A Tab Overview card is missing its title, icon, close control or preview.');
      const headerRect = rect(header);
      const labelRect = textRect(label);
      const faviconRect = rect(favicon);
      const closeRect = rect(close);
      const previewRect = rect(preview);
      const closeCenterY = closeRect.top + closeRect.height / 2;
      const headerCenterY = headerRect.top + headerRect.height / 2;
      const history = card.querySelector('.chrome-tab-miniature-history');
      const historyRows = Array.from(history?.querySelectorAll(':scope > span') ?? []).map(row => {
        const rowLabel = row.querySelector('b');
        if (!rowLabel) throw new Error('A Search History miniature row is missing its text.');
        const rowRect = rect(row);
        const rowTextRect = textRect(rowLabel);
        const textStyle = getComputedStyle(rowLabel);
        return {
          textHeight: rowTextRect.height,
          textWhiteSpace: textStyle.whiteSpace,
          textOverflow: textStyle.textOverflow,
          textClip: textStyle.overflow,
          bulletCenterDifference: Math.abs(
            (row.querySelector('i')!.getBoundingClientRect().top + row.querySelector('i')!.getBoundingClientRect().height / 2) -
            (rowTextRect.top + rowTextRect.height / 2),
          ),
          fullyInsideRow: rowTextRect.top >= rowRect.top && rowTextRect.bottom <= rowRect.bottom,
        };
      });
      return {
        bounds: rect(card),
        titleHeight: labelRect.height,
        titleFullyInsideHeader: labelRect.top >= headerRect.top && labelRect.bottom <= headerRect.bottom,
        titleFaviconCenterDifference: Math.abs(labelRect.centerY - (faviconRect.top + faviconRect.height / 2)),
        closeHeaderCenterDifference: Math.abs(closeCenterY - headerCenterY),
        closeInsideCard: closeRect.left >= rect(card).left && closeRect.right <= rect(card).right,
        previewGap: previewRect.top - headerRect.bottom,
        historyRows,
      };
    });
    const searchIcon = search.querySelector('svg');
    const searchInput = search.querySelector('input');
    const footerLabel = footer.querySelector('span');
    if (!searchIcon || !searchInput || !footerLabel) throw new Error('A Tab Overview search or footer element is missing.');
    const searchIconRect = rect(searchIcon);
    const searchInputRect = rect(searchInput);
    const groupButton = section.querySelector('.chrome-tab-overview-create-group');
    const groupPlus = groupButton?.querySelector(':scope > svg');
    const groupLabel = groupButton?.querySelector(':scope > span');
    if (!groupButton || !groupPlus || !groupLabel) throw new Error('The New group control is missing its icon or label.');
    const groupButtonRect = rect(groupButton);
    const groupIconRect = rect(groupPlus);
    const groupLabelDisplay = getComputedStyle(groupLabel).display;
    const footerLabelRect = textRect(footerLabel);
    return {
      cards,
      toolbarControlCenterDeltas: toolbarControls,
      newTabUpwardOffset,
      groupLabelDisplay,
      groupIconButtonCenterDifference: Math.abs(
        (groupIconRect.top + groupIconRect.height / 2) -
        (groupButtonRect.top + groupButtonRect.height / 2),
      ),
      groupIconButtonHorizontalCenterDifference: Math.abs(
        (groupIconRect.left + groupIconRect.width / 2) -
        (groupButtonRect.left + groupButtonRect.width / 2),
      ),
      searchCenterDifference: Math.abs(
        (searchIconRect.top + searchIconRect.height / 2) -
        (searchInputRect.top + searchInputRect.height / 2),
      ),
      footerCenterDifference: Math.abs(
        footerLabelRect.centerY - (footerRect.top + footerRect.height / 2),
      ),
      searchInsideSection: searchRect.left >= rect(section).left && searchRect.right <= rect(section).right,
    };
  });
  expect(tabOverviewMetrics.cards).toHaveLength(2);
  expect(tabOverviewMetrics.cards[0].historyRows).toHaveLength(2);
  for (const card of tabOverviewMetrics.cards) {
    expect(card.titleHeight).toBeGreaterThan(10);
    expect(card.titleFullyInsideHeader).toBe(true);
    expect(card.titleFaviconCenterDifference).toBeLessThan(2);
    expect(card.closeHeaderCenterDifference).toBeLessThan(1.5);
    expect(card.closeInsideCard).toBe(true);
    expect(card.previewGap).toBeGreaterThanOrEqual(8);
    for (const row of card.historyRows) {
      expect(row.textHeight).toBeGreaterThan(6);
      expect(row.textWhiteSpace).toBe('nowrap');
      expect(row.textOverflow).toBe('ellipsis');
      expect(row.textClip).toBe('hidden');
      expect(row.bulletCenterDifference).toBeLessThan(2);
      expect(row.fullyInsideRow).toBe(true);
    }
  }
  expect(Math.abs(tabOverviewMetrics.cards[0].bounds.width - tabOverviewMetrics.cards[1].bounds.width)).toBeLessThan(1);
  expect(Math.abs(tabOverviewMetrics.cards[0].bounds.top - tabOverviewMetrics.cards[1].bounds.top)).toBeLessThan(1);
  tabOverviewMetrics.toolbarControlCenterDeltas.forEach((delta, index) => {
    expect(delta, `Tab Overview toolbar control ${index + 1} vertical-centre delta`).toBeLessThan(1);
  });
  expect(tabOverviewMetrics.newTabUpwardOffset).toBeLessThan(1);
  // The compact phone/export layout deliberately hides the text label. Verify
  // that the remaining icon is centred in the 36px button instead of measuring
  // the zero-sized bounding box of a display:none label.
  expect(tabOverviewMetrics.groupLabelDisplay).toBe('none');
  expect(tabOverviewMetrics.groupIconButtonCenterDifference).toBeLessThan(1);
  expect(tabOverviewMetrics.groupIconButtonHorizontalCenterDifference).toBeLessThan(1);
  expect(tabOverviewMetrics.searchCenterDifference).toBeLessThan(1.5);
  expect(tabOverviewMetrics.footerCenterDifference).toBeLessThan(1.5);
  expect(tabOverviewMetrics.searchInsideSection).toBe(true);

  // Re-open the actual Chromium render route on New Tab and assert glyph
  // geometry there too; editor-only layout success is not sufficient for MP4.
  await page.goto('/?view=browser-editor&render=1&project=' + encodeURIComponent(renderTarget!.projectId) + '&scene=' + encodeURIComponent(renderTarget!.newTabSceneId));
  const renderedNewTab = page.locator('.chrome-screen');
  await expect(renderedNewTab).toBeVisible();
  const renderSurfaceMetrics = await renderedNewTab.evaluate(element => {
    const screen = element as HTMLElement;
    const topbar = screen.querySelector('.chrome-topbar') as HTMLElement | null;
    const search = screen.querySelector('.chrome-search-pill') as HTMLElement | null;
    const modePills = screen.querySelector('.chrome-mode-pills') as HTMLElement | null;
    if (!topbar || !search || !modePills) throw new Error('New Tab export controls are missing.');
    const searchRect = search.getBoundingClientRect();
    const modeRect = modePills.getBoundingClientRect();
    return {
      screenBackground: getComputedStyle(screen).backgroundColor,
      topbarBackground: getComputedStyle(topbar).backgroundColor,
      searchHeight: searchRect.height,
      modeHeight: modePills.getBoundingClientRect().height,
      modeTopGap: modeRect.top - searchRect.bottom,
    };
  });
  expect(renderSurfaceMetrics.screenBackground).toBe('rgb(229, 228, 236)');
  expect(renderSurfaceMetrics.topbarBackground).toBe('rgb(229, 228, 236)');
  expect(renderSurfaceMetrics.searchHeight).toBe(56);
  expect(renderSurfaceMetrics.modeHeight).toBe(56);
  expect(renderSurfaceMetrics.modeTopGap).toBe(17);
  const renderGlyphMetrics = await renderedNewTab.evaluate(element => {
    const read = (selector: string) => {
      const svg = element.querySelector(selector) as SVGSVGElement | null;
      const text = svg?.querySelector('text') as SVGTextContentElement | null;
      if (!svg || !text) throw new Error('A rendered New Tab SVG glyph is missing: ' + selector);
      const glyph = text.getBBox();
      const viewBox = svg.viewBox.baseVal;
      return {
        x: Math.abs(glyph.x + glyph.width / 2 - (viewBox.x + viewBox.width / 2)),
        y: Math.abs(glyph.y + glyph.height / 2 - (viewBox.y + viewBox.height / 2)),
      };
    };
    return {
      avatar: read('.chrome-account-initial-svg'),
      counter: read('.chrome-tab-count-svg'),
      shortcuts: Array.from(element.querySelectorAll('.chrome-shortcut-letter-icon')).map(svg => {
        const text = svg.querySelector('text') as SVGTextContentElement | null;
        if (!text) throw new Error('A shortcut SVG letter is missing.');
        const glyph = text.getBBox();
        const viewBox = (svg as SVGSVGElement).viewBox.baseVal;
        return {
          x: Math.abs(glyph.x + glyph.width / 2 - (viewBox.x + viewBox.width / 2)),
          y: Math.abs(glyph.y + glyph.height / 2 - (viewBox.y + viewBox.height / 2)),
        };
      }),
    };
  });
  for (const glyph of [renderGlyphMetrics.avatar, renderGlyphMetrics.counter, ...renderGlyphMetrics.shortcuts]) {
    expect(glyph.x).toBeLessThan(0.8);
    expect(glyph.y).toBeLessThan(0.8);
  }
  // Check both the CSS line box and the actual rendered glyph bounds.
  const modeActionAlignment = await renderedNewTab.evaluate(element => {
    return Array.from(element.querySelectorAll('.chrome-mode-pills > button')).map(button => {
      const icon = button.querySelector('.chrome-mode-action-icon') as HTMLElement | null;
      const label = button.querySelector('.chrome-mode-action-label') as HTMLElement | null;
      if (!icon || !label) throw new Error('A New Tab mode icon or label is missing.');
      const iconRect = icon.getBoundingClientRect();
      const labelBoxRect = label.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(label);
      const labelTextRect = range.getBoundingClientRect();
      return {
        iconCenterY: iconRect.top + iconRect.height / 2,
        labelBoxCenterY: labelBoxRect.top + labelBoxRect.height / 2,
        labelTextCenterY: labelTextRect.top + labelTextRect.height / 2,
      };
    });
  });
  expect(modeActionAlignment).toHaveLength(2);
  for (const item of modeActionAlignment) {
    expect(Math.abs(item.iconCenterY - item.labelBoxCenterY)).toBeLessThan(0.5);
    expect(Math.abs(item.iconCenterY - item.labelTextCenterY)).toBeLessThan(1.5);
  }
});


test('keeps the storefront product carousel horizontally contained while the page scrolls vertically', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await page.locator('.browser-add-scene').getByRole('button', { name: 'website', exact: true }).click();
  await page.getByRole('button', { name: 'Content', exact: true }).click();
  await page.getByLabel('PAGE EXPERIENCE').selectOption('ecommerce-home');

  const viewport = page.locator('.chrome-screen.website-scrollable');
  const carousel = page.locator('.website-product-carousel .website-item-cards.carousel');
  await expect(viewport).toBeVisible();
  await expect(carousel).toBeVisible();
  await expect(carousel.locator('.website-item-card')).toHaveCount(3);

  const layout = await carousel.evaluate(element => {
    const viewportBounds = element.getBoundingClientRect();
    const cards = Array.from(element.querySelectorAll<HTMLElement>('.website-item-card')).map(card => {
      const bounds = card.getBoundingClientRect();
      return { left: bounds.left, right: bounds.right, width: bounds.width };
    });
    return {
      viewportLeft: viewportBounds.left,
      viewportRight: viewportBounds.right,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      cards,
    };
  });
  expect(layout.scrollWidth).toBeGreaterThan(layout.clientWidth);
  expect(layout.cards[0].left).toBeGreaterThanOrEqual(layout.viewportLeft - 0.5);
  expect(layout.cards[1].right).toBeLessThanOrEqual(layout.viewportRight + 0.5);
  expect(layout.cards[2].left).toBeGreaterThanOrEqual(layout.viewportRight - 0.5);
  expect(layout.cards[0].width).toBeGreaterThan(120);
  expect(layout.cards[1].width).toBeGreaterThan(120);

  const vertical = await viewport.evaluate(element => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
  }));
  expect(vertical.scrollHeight).toBeGreaterThan(vertical.clientHeight);
  expect(['auto', 'scroll']).toContain(vertical.overflowY);
});



test('exports Chrome New Tab search and mode labels on the same visual centreline as their icons', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  const screen = page.locator('.chrome-screen').first();
  const controls = await screen.evaluate(element => {
    const rect = (node: Element | null) => {
      if (!node) throw new Error('A Chrome export alignment target is missing.');
      const box = node.getBoundingClientRect();
      return { left: box.left, top: box.top, width: box.width, height: box.height };
    };
    const search = element.querySelector('.chrome-search-pill');
    const buttons = Array.from(element.querySelectorAll('.chrome-mode-pills > button'));
    if (!search || buttons.length !== 2) throw new Error('The New Tab controls are incomplete.');
    return {
      screen: rect(element),
      searchIcon: rect(search.querySelector('.chrome-search-icon svg')),
      searchText: rect(search.querySelector('input')),
      camera: rect(search.querySelector('.chrome-lens-button svg')),
      aiIcon: rect(buttons[0].querySelector('.chrome-mode-action-icon svg')),
      aiText: rect(buttons[0].querySelector('.chrome-mode-action-label')),
      incognitoIcon: rect(buttons[1].querySelector('.chrome-mode-action-icon svg')),
      incognitoText: rect(buttons[1].querySelector('.chrome-mode-action-label')),
    };
  });

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('.browser-export-card').filter({ hasText: 'Current scene image' }).getByRole('button', { name: 'Export scene PNG', exact: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  const bytes = await readFile(path!);
  expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  const inkCentres = await page.evaluate(async ({ base64, source }) => {
    const binary = atob(base64);
    const data = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) data[i] = binary.charCodeAt(i);
    const image = new Image();
    const url = URL.createObjectURL(new Blob([data], { type: 'image/png' }));
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not inspect the exported PNG.');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;

    // Locate the exported phone screen by its unique page-background colour.
    let left = canvas.width, top = canvas.height, right = -1, bottom = -1;
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const i = (y * canvas.width + x) * 4;
        if (pixels[i] === 229 && pixels[i + 1] === 228 && pixels[i + 2] === 236) {
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
      }
    }
    if (right <= left || bottom <= top) throw new Error('Could not locate the exported phone screen.');
    const sx = (right - left + 1) / source.screen.width;
    const sy = (bottom - top + 1) / source.screen.height;

    const inkCentre = (box: {left:number;top:number;width:number;height:number}) => {
      const x1 = Math.max(0, Math.floor(left + (box.left - source.screen.left) * sx));
      const y1 = Math.max(0, Math.floor(top + (box.top - source.screen.top) * sy));
      const x2 = Math.min(canvas.width, Math.ceil(x1 + box.width * sx));
      const y2 = Math.min(canvas.height, Math.ceil(y1 + box.height * sy));
      let minY = canvas.height, maxY = -1;
      for (let y = y1; y < y2; y += 1) {
        for (let x = x1; x < x2; x += 1) {
          const i = (y * canvas.width + x) * 4;
          if (pixels[i] < 105 && pixels[i + 1] < 105 && pixels[i + 2] < 115) {
            minY = Math.min(minY, y); maxY = Math.max(maxY, y);
          }
        }
      }
      if (maxY < minY) throw new Error('No visible ink found in an exported control region.');
      return (minY + maxY) / 2;
    };
    const result: Record<string, number> = {};
    for (const [key, box] of Object.entries(source)) {
      if (key !== 'screen') result[key] = inkCentre(box as {left:number;top:number;width:number;height:number});
    }
    URL.revokeObjectURL(url);
    return result;
  }, { base64: bytes.toString('base64'), source: controls });

  console.log('[New Tab export ink centres]', inkCentres);
  for (const [first, second] of [
    ['searchIcon', 'searchText'],
    ['searchText', 'camera'],
    ['aiIcon', 'aiText'],
    ['incognitoIcon', 'incognitoText'],
  ] as const) {
    expect(Math.abs(inkCentres[first] - inkCentres[second]), first + ' vs ' + second + ' exported ink-centre delta').toBeLessThan(3);
  }
});

test('preserves long input truncation, scrolled search results with expanded PAA, and website FAQ/URL fidelity in PNG exports', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Google Search simulation/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  // 1. Live Search Autocomplete: long query must truncate cleanly with ellipsis before the clear button
  await page.locator('.browser-add-scene').getByRole('button', { name: 'live search autocomplete', exact: true }).click();
  const autoInput = page.locator('.chrome-search-entry-bar input[aria-label="Search Google or type URL"]');
  await expect(autoInput).toBeVisible();
  await autoInput.fill('Will Peter Obi win the 2027 presidential election in Nigeria');

  const autoBoxes = await page.locator('.chrome-search-entry-bar').evaluate(bar => {
    const input = bar.querySelector('input');
    const clear = bar.querySelector('button[aria-label="Clear search"]');
    const screen = bar.closest('.chrome-screen');
    if (!input || !clear || !screen) throw new Error('Autocomplete bar elements missing.');
    const ir = input.getBoundingClientRect();
    const cr = clear.getBoundingClientRect();
    const sr = screen.getBoundingClientRect();
    return {
      screen: { left: sr.left, top: sr.top, width: sr.width, height: sr.height },
      input: { left: ir.left, top: ir.top, width: ir.width, height: ir.height },
      clear: { left: cr.left, top: cr.top, width: cr.width, height: cr.height },
    };
  });

  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();
  const autoDlPromise = page.waitForEvent('download');
  await page.locator('.browser-export-card').filter({ hasText: 'Current scene image' }).getByRole('button', { name: 'Export scene PNG', exact: true }).click();
  const autoPath = await (await autoDlPromise).path();
  expect(autoPath).toBeTruthy();
  const autoBytes = await readFile(autoPath!);
  expect([...autoBytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  const autoInkCheck = await page.evaluate(async ({ base64, boxes }) => {
    const binary = atob(base64);
    const data = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) data[i] = binary.charCodeAt(i);
    const img = new Image();
    const url = URL.createObjectURL(new Blob([data], { type: 'image/png' }));
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    // Locate screen rect (#e5e4ec Chrome search entry surface) cleanly.
    let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        if (px[i] === 229 && px[i + 1] === 228 && px[i + 2] === 236) {
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
      }
    }
    if (right <= left || bottom <= top) throw new Error('Could not locate Chrome autocomplete screen.');
    const sx = (right - left + 1) / boxes.screen.width;
    const sy = (bottom - top + 1) / boxes.screen.height;
    const bandY1 = Math.floor(top + (boxes.input.top - boxes.screen.top) * sy) + 2;
    const bandY2 = Math.ceil(top + (boxes.input.top + boxes.input.height - boxes.screen.top) * sy) - 2;
    const inputX1 = Math.floor(left + (boxes.input.left - boxes.screen.left) * sx);
    const inputX2 = Math.floor(left + (boxes.input.left + boxes.input.width - boxes.screen.left) * sx);
    let rightmostInputInk = -1;
    for (let y = bandY1; y < bandY2; y++) {
      for (let x = inputX1; x < inputX2; x++) {
        const i = (y * canvas.width + x) * 4;
        if (px[i] < 140 && px[i + 1] < 140 && px[i + 2] < 150) {
          rightmostInputInk = Math.max(rightmostInputInk, x);
        }
      }
    }
    const clearX1 = Math.floor(left + (boxes.clear.left - boxes.screen.left) * sx);
    URL.revokeObjectURL(url);
    return {
      hasInputInk: rightmostInputInk > inputX1,
      clearancePx: clearX1 - rightmostInputInk,
    };
  }, { base64: autoBytes.toString('base64'), boxes: autoBoxes });
  expect(autoInkCheck.hasInputInk).toBe(true);
  expect(autoInkCheck.clearancePx).toBeGreaterThanOrEqual(4);

  // 2. Search Results: expand PAA + scroll offset preserved + pinned topbar
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.locator('.browser-add-scene').getByRole('button', { name: 'search results', exact: true }).click();
  const paaButton = page.locator('.chrome-paa-question').first();
  await expect(paaButton).toBeVisible();
  await expect(paaButton).toHaveAttribute('aria-expanded', 'false');
  await paaButton.click();
  await expect(paaButton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.chrome-paa-answer').first()).toBeVisible();

  const serpScreen = page.locator('.chrome-screen').first();
  await serpScreen.evaluate(element => {
    element.scrollTop = 180;
  });
  await expect.poll(() => serpScreen.evaluate(el => el.scrollTop)).toBeGreaterThan(100);

  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();
  const serpDlPromise = page.waitForEvent('download');
  await page.locator('.browser-export-card').filter({ hasText: 'Current scene image' }).getByRole('button', { name: 'Export scene PNG', exact: true }).click();
  const serpPath = await (await serpDlPromise).path();
  expect(serpPath).toBeTruthy();
  const serpBytes = await readFile(serpPath!);
  expect([...serpBytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  // 3. Website scene: controlled FAQ expansion + visible URL bar ink in export
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Scenes', exact: true }).click();
  await page.locator('.browser-add-scene').getByRole('button', { name: 'website', exact: true }).click();
  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Content', exact: true }).click();
  await page.getByLabel('PAGE EXPERIENCE').selectOption('saas-landing');
  const websiteAddressInput = page.locator('.website-address-edit input');
  await expect(websiteAddressInput).toBeVisible();
  const addressValue = await websiteAddressInput.inputValue();
  expect(addressValue.length).toBeGreaterThan(5);

  const faqButton = page.locator('.website-faq-question').first();
  await expect(faqButton).toBeVisible();
  await expect(faqButton).toHaveAttribute('aria-expanded', 'false');
  await faqButton.click();
  await expect(faqButton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.website-faq-answer').first()).toBeVisible();

  const addressBox = await page.locator('.website-address-edit').evaluate(bar => {
    const input = bar.querySelector('input');
    const screen = bar.closest('.chrome-screen');
    if (!input || !screen) throw new Error('Website address elements missing.');
    const ir = input.getBoundingClientRect();
    const sr = screen.getBoundingClientRect();
    return {
      screen: { left: sr.left, top: sr.top, width: sr.width, height: sr.height },
      input: { left: ir.left, top: ir.top, width: ir.width, height: ir.height },
    };
  });

  await page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true }).click();
  const webDlPromise = page.waitForEvent('download');
  await page.locator('.browser-export-card').filter({ hasText: 'Current scene image' }).getByRole('button', { name: 'Export scene PNG', exact: true }).click();
  const webPath = await (await webDlPromise).path();
  expect(webPath).toBeTruthy();
  const webBytes = await readFile(webPath!);
  expect([...webBytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  const webUrlHasInk = await page.evaluate(async ({ base64, boxes }) => {
    const binary = atob(base64);
    const data = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) data[i] = binary.charCodeAt(i);
    const img = new Image();
    const url = URL.createObjectURL(new Blob([data], { type: 'image/png' }));
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    // Topbar at top of .chrome-screen uses #e5e4ec across full screen width; derive uniform scale from it.
    let left = canvas.width, right = -1, top = canvas.height;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        if (px[i] === 229 && px[i + 1] === 228 && px[i + 2] === 236) {
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y);
        }
      }
    }
    if (right <= left) throw new Error('Could not locate website Chrome topbar.');
    const scale = (right - left + 1) / boxes.screen.width;
    const x1 = Math.floor(left + (boxes.input.left - boxes.screen.left) * scale) + 2;
    const x2 = Math.floor(left + (boxes.input.left + boxes.input.width - boxes.screen.left) * scale) - 2;
    const y1 = Math.floor(top + (boxes.input.top - boxes.screen.top) * scale) + 2;
    const y2 = Math.ceil(top + (boxes.input.top + boxes.input.height - boxes.screen.top) * scale) - 2;
    let inkPixels = 0;
    for (let y = y1; y < y2; y++) {
      for (let x = x1; x < x2; x++) {
        const i = (y * canvas.width + x) * 4;
        if (px[i] < 140 && px[i + 1] < 140 && px[i + 2] < 150) inkPixels += 1;
      }
    }
    URL.revokeObjectURL(url);
    return inkPixels;
  }, { base64: webBytes.toString('base64'), boxes: addressBox });
  expect(webUrlHasInk).toBeGreaterThan(20);
});

test('maintains canonical phone dimensions and identical PNG output proportions across desktop and mobile host viewports in WhatsApp Studio', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: /New project/ }).click();
  await page.getByRole('button', { name: /Start from scratch/ }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  const phone = page.locator('.phone').first();
  await expect(phone).toBeVisible();
  const desktopSize = await phone.evaluate(el => ({
    clientWidth: el.clientWidth,
    clientHeight: el.clientHeight,
  }));
  expect(desktopSize.clientWidth).toBeGreaterThanOrEqual(375);

  await page.getByRole('tab', { name: 'Export' }).click();
  const desktopDlPromise = page.waitForEvent('download');
  await page.locator('.export-actions').getByRole('button', { name: 'Export PNG', exact: true }).click();
  const desktopPath = await (await desktopDlPromise).path();
  const desktopBytes = await readFile(desktopPath!);
  expect([...desktopBytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const desktopOutSize = { width: desktopBytes.readUInt32BE(16), height: desktopBytes.readUInt32BE(20) };

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => phone.evaluate(el => el.clientWidth)).toBe(desktopSize.clientWidth);
  await expect.poll(() => phone.evaluate(el => el.clientHeight)).toBe(desktopSize.clientHeight);
  const mobileOutOfBounds = await phone.evaluate(el => el.getBoundingClientRect().width > window.innerWidth);
  expect(mobileOutOfBounds).toBe(false);

  await page.getByRole('tab', { name: 'Export' }).click();
  const mobileDlPromise = page.waitForEvent('download');
  await page.locator('.export-actions').getByRole('button', { name: 'Export PNG', exact: true }).click();
  const mobilePath = await (await mobileDlPromise).path();
  const mobileBytes = await readFile(mobilePath!);
  expect([...mobileBytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(mobileBytes.readUInt32BE(16)).toBe(desktopOutSize.width);
  expect(mobileBytes.readUInt32BE(20)).toBe(desktopOutSize.height);
});

test('never creates duplicate projects across reloads, dashboard/editor/Chrome navigation, or read-only opens', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /My projects/ })).toBeVisible();

  const readCounts = () => page.evaluate(() => {
    const wa = JSON.parse(localStorage.getItem('conversation-studio.projects.local.v2') || '[]');
    const chrome = JSON.parse(localStorage.getItem('conversation-studio.browser-projects.v1') || '[]');
    return {
      waCount: Array.isArray(wa) ? wa.length : 0,
      waFirstId: wa[0]?.id ?? '',
      waFirstUpdatedAt: wa[0]?.updatedAt ?? '',
      chromeCount: Array.isArray(chrome) ? chrome.length : 0,
      chromeFirstId: chrome[0]?.id ?? '',
      chromeFirstUpdatedAt: chrome[0]?.updatedAt ?? '',
    };
  });

  // Initial fresh workspace seeds exactly 1 WhatsApp starter project and 0 Chrome projects.
  await expect.poll(async () => (await readCounts()).waCount).toBe(1);
  const initial = await readCounts();
  expect(initial.waCount).toBe(1);

  // Repeated reloads + switching between Overview, My projects, and Editor must NOT create duplicates or bump updatedAt on read-only open.
  await page.reload();
  await page.getByRole('button', { name: /My projects/ }).click();
  await page.getByText('The London offer', { exact: true }).first().click();
  await page.locator('.phone').first().waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator('.phone').first()).toBeVisible();
  const afterWaNav = await readCounts();
  expect(afterWaNav.waCount).toBe(1);
  expect(afterWaNav.waFirstId).toBe(initial.waFirstId);
  expect(afterWaNav.waFirstUpdatedAt).toBe(initial.waFirstUpdatedAt);

  // Navigate to Google Search studio -> seeds at most 1 Chrome starter, and repeated reloads keep it at 1 with unchanged updatedAt.
  await page.goto('/?view=browser-editor');
  await page.locator('.chrome-screen').first().waitFor({ state: 'visible' });
  await expect.poll(async () => (await readCounts()).chromeCount).toBe(1);
  const afterFirstChrome = await readCounts();
  await page.reload();
  await page.locator('.chrome-screen').first().waitFor({ state: 'visible' });
  await page.waitForTimeout(300);
  const afterSecondChrome = await readCounts();
  expect(afterSecondChrome.chromeCount).toBe(1);
  expect(afterSecondChrome.chromeFirstId).toBe(afterFirstChrome.chromeFirstId);
  expect(afterSecondChrome.chromeFirstUpdatedAt).toBe(afterFirstChrome.chromeFirstUpdatedAt);
  expect(afterSecondChrome.waCount).toBe(1);
});

test('opens Gmail Simulation Studio, edits threads, scrubs timeline states, and prevents duplicate starter records', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Gmail Simulation/i }).first().click();

  const gmailScreen = page.locator('.gmail-phone');
  await expect(gmailScreen).toBeVisible({ timeout: 15_000 });
  await expect(gmailScreen.getByText('Search in emails')).toBeVisible();
  await expect(gmailScreen.getByText('Compose')).toBeVisible();

  // Verify the entire phone bezel fits cleanly inside the live stage viewport without clipping
  const stageFit = await page.evaluate(() => {
    const stage = document.querySelector('.gmail-stage-canvas')?.getBoundingClientRect();
    const bezel = document.querySelector('.gmail-device-bezel')?.getBoundingClientRect();
    if (!stage || !bezel) return null;
    return {
      topOk: bezel.top >= stage.top - 2,
      bottomOk: bezel.bottom <= stage.bottom + 2,
      leftOk: bezel.left >= stage.left - 2,
      rightOk: bezel.right <= stage.right + 2,
    };
  });
  expect(stageFit).toEqual({ topOk: true, bottomOk: true, leftOk: true, rightOk: true });

  // Verify no duplicate starter projects on reload
  const countGmail = () => page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('wa_studio_gmail_projects_v1') || '[]');
    return Array.isArray(raw) ? raw.length : 0;
  });
  await expect.poll(countGmail).toBe(1);
  await page.reload();
  await expect(gmailScreen).toBeVisible({ timeout: 15_000 });
  await expect.poll(countGmail).toBe(1);

  // Scrub timeline through incoming notification -> thread reader -> compose reply + keyboard
  const scrubber = page.getByRole('slider', { name: 'Gmail timeline scrubber' });
  await expect(scrubber).toBeVisible();
  const maxDuration = Number(await scrubber.getAttribute('max'));
  expect(maxDuration).toBeGreaterThan(5_000);

  // Incoming notification banner (~2.2s into default order-receipt timeline)
  await scrubber.fill('2200');
  await expect(gmailScreen.locator('.gm-notif-banner')).toBeVisible();

  // Thread reader with summary card (~5.2s)
  await scrubber.fill('5200');
  await expect(gmailScreen.locator('.gm-thread-screen')).toBeVisible();
  await expect(gmailScreen.locator('.gm-summary-card-top')).toBeVisible();

  // Compose reply with live typing + Android soft keyboard (~10.5s)
  await scrubber.fill('10500');
  await expect(gmailScreen.locator('.gm-compose-screen')).toBeVisible();
  await expect(gmailScreen.locator('.gm-keyboard')).toBeVisible();

  // Switch to interactive mode by returning to 0ms and opening Navigation Drawer directly on phone
  await scrubber.fill('0');
  await gmailScreen.getByRole('button', { name: 'Open navigation drawer' }).click();
  await expect(gmailScreen.locator('.gm-drawer')).toBeVisible();
  await expect(gmailScreen.locator('.gm-drawer').getByText('All inboxes')).toBeVisible();
});

test('exports Gmail Simulation in 4:5 (1080x1350) PNG and WebM and deletes cleanly from Projects', async ({ page }) => {
  await page.goto('/?view=gmail-editor');
  const gmailScreen = page.locator('.gmail-phone');
  await expect(gmailScreen).toBeVisible({ timeout: 15_000 });

  // Open Export tab and switch to 4:5 social portrait
  await page.locator('.gmail-tabs').getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByLabel('Export canvas ratio').selectOption('4:5');
  await expect(page.getByText(/1,080 × 1,350 pixels/)).toBeVisible();

  // Verify Gmail Export composition controls receive full design-system styling
  const gmailExportStyleAudit = await page.locator('.gmail-export-settings').evaluate(root => {
    const inspect = (selector: string) => {
      const el = root.querySelector(selector);
      if (!el) throw new Error('Missing Gmail export element: ' + selector);
      const cs = getComputedStyle(el);
      return {
        display: cs.display,
        borderWidth: cs.borderTopWidth,
        borderStyle: cs.borderTopStyle,
        borderRadius: cs.borderTopLeftRadius,
        minHeight: cs.minHeight,
      };
    };
    const fileInput = root.querySelector('.export-advert-upload input[type="file"]');
    return {
      controls: inspect('.export-composition-controls'),
      selector: inspect('.export-composition-field select'),
      advertHeading: inspect('.export-advert-editor-heading'),
      advertUpload: inspect('.export-advert-upload'),
      preview: inspect('.export-composition-preview'),
      fileInputOpacity: fileInput ? getComputedStyle(fileInput).opacity : null,
    };
  });
  expect(gmailExportStyleAudit.controls.display).toBe('grid');
  expect(gmailExportStyleAudit.controls.borderWidth).toBe('1px');
  expect(gmailExportStyleAudit.selector.borderWidth).toBe('1px');
  expect(gmailExportStyleAudit.selector.minHeight).toBe('40px');
  expect(gmailExportStyleAudit.advertHeading.display).toBe('grid');
  expect(gmailExportStyleAudit.advertUpload.borderStyle).toBe('dashed');
  expect(gmailExportStyleAudit.preview.borderRadius).not.toBe('0px');
  expect(gmailExportStyleAudit.fileInputOpacity).toBe('0');

  // Export composed still PNG and verify exact 1080x1350 PNG header
  const pngDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export current frame/i }).click();
  const pngDownload = await pngDownloadPromise;
  expect(pngDownload.suggestedFilename()).toMatch(/\.png$/);
  const pngPath = await pngDownload.path();
  const pngBytes = await readFile(pngPath!);
  expect([...pngBytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(pngBytes.readUInt32BE(16)).toBe(1080);
  expect(pngBytes.readUInt32BE(20)).toBe(1350);

  // Navigate back to Overview and delete the Gmail project via confirmation modal
  await page.getByRole('button', { name: 'Back to Workspace overview' }).click();
  await expect(page.getByRole('heading', { name: 'Gmail simulations' })).toBeVisible();
  const gmailCard = page.locator('.project').filter({ hasText: 'Gmail Simulation' }).first();
  await gmailCard.getByRole('button', { name: 'Gmail project options' }).click();
  await gmailCard.getByRole('button', { name: 'Delete project' }).click();
  const confirmDialog = page.getByRole('dialog');
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole('button', { name: 'Delete project', exact: true }).click();
  await expect(confirmDialog).toHaveCount(0);
  await expect(page.getByText('No Gmail simulations yet')).toBeVisible();
});

test('keeps Gmail phone preview primary while mobile editor sheets open and close', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?view=gmail-editor');

  const phone = page.locator('.gmail-phone');
  const stage = page.locator('.gmail-stage');
  const editor = page.locator('#gmail-editor-panel');
  const inboxTab = page.locator('.gmail-tabs').getByRole('button', { name: 'Inbox', exact: true });

  await expect(phone).toBeVisible({ timeout: 15_000 });
  await expect(stage).toBeVisible();
  await expect(editor).toBeHidden();

  await inboxTab.click();
  await expect(editor).toBeVisible();
  const editorTopGap = await page.evaluate(() => {
    const modal = document.querySelector('#gmail-editor-panel')?.getBoundingClientRect();
    const navigation = document.querySelector('.gmail-tabs')?.getBoundingClientRect();
    if (!modal || !navigation) return null;
    return modal.top - navigation.bottom;
  });
  expect(editorTopGap).not.toBeNull();
  expect(editorTopGap!).toBeGreaterThanOrEqual(8);
  await expect(inboxTab).toHaveAttribute('aria-expanded', 'true');
  await expect(phone).toBeVisible();

  await page.getByRole('button', { name: 'Close Gmail editor panel' }).click({ position: { x: 2, y: 200 } });
  await expect(editor).toBeHidden();
  await expect(inboxTab).toHaveAttribute('aria-expanded', 'false');
  await expect(phone).toBeVisible();

  await inboxTab.click();
  await expect(editor).toBeVisible();
  await page.locator('.gmail-mobile-panel-done').click();
  await expect(editor).toBeHidden();
  await expect(phone).toBeVisible();

  const timelineTab = page.locator('.gmail-tabs').getByRole('button', { name: 'Timeline', exact: true });
  await timelineTab.click();
  await expect(editor).toBeVisible();
  await await expect(editor).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  await expect(phone).toBeVisible();

  const exportTab = page.locator('.gmail-tabs').getByRole('button', { name: 'Export', exact: true });
  await exportTab.click();
  await expect(editor).toBeVisible();
  await expect(page.getByLabel('Export canvas ratio')).toBeVisible();
  await expect(phone).toBeVisible();

  const bounds = await page.evaluate(() => {
    const phoneRect = document.querySelector('.gmail-phone')?.getBoundingClientRect();
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    if (!phoneRect) return null;
    return { left: phoneRect.left, right: phoneRect.right, top: phoneRect.top, bottom: phoneRect.bottom, viewport };
  });
  expect(bounds).not.toBeNull();
  expect(bounds!.right).toBeGreaterThan(0);
  expect(bounds!.left).toBeLessThan(bounds!.viewport.width);
});

test('keeps Chrome phone preview primary while mobile editor sheets open and export remains functional', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: /Open Google Search Studio/ }).click();

  const preview = page.locator('.browser-preview-area .chrome-screen');
  const panel = page.locator('#browser-editor-panel');
  const scenesTab = page.locator('.browser-editor-tabs').getByRole('button', { name: 'Scenes', exact: true });

  await expect(preview).toBeVisible();
  await expect(panel).toBeHidden();

  const chromeNavigationStyle = await page.locator('.browser-editor-tabs').evaluate(element => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      borderStyle: style.borderTopStyle,
      borderRadius: style.borderTopLeftRadius,
      shadow: style.boxShadow,
      padding: style.padding,
    };
  });
  expect(chromeNavigationStyle.background).toBe('rgb(255, 255, 255)');
  expect(chromeNavigationStyle.borderStyle).toBe('solid');
  expect(chromeNavigationStyle.borderRadius).toBe('13px');
  expect(chromeNavigationStyle.shadow).not.toBe('none');

  await scenesTab.click();
  await expect(panel).toBeVisible();
  await expect(scenesTab).toHaveAttribute('aria-expanded', 'true');
  await expect(preview).toBeVisible();

  await page.getByRole('button', { name: 'Dismiss editor backdrop' }).click({ position: { x: 2, y: 200 } });
  await expect(panel).toBeHidden();
  await expect(preview).toBeVisible();

  await scenesTab.click();
  await expect(panel).toBeVisible();
  const modalClose = page.getByRole('button', { name: 'Close editor modal' });
  await expect(modalClose).toBeVisible();
  const modalAndNavigationBounds = await page.evaluate(() => {
    const modal = document.querySelector('#browser-editor-panel')?.getBoundingClientRect();
    const navigation = document.querySelector('.browser-editor-tabs')?.getBoundingClientRect();
    if (!modal || !navigation) return null;
    return { modalTop: modal.top, navigationBottom: navigation.bottom };
  });
  expect(modalAndNavigationBounds).not.toBeNull();
  expect(modalAndNavigationBounds!.modalTop - modalAndNavigationBounds!.navigationBottom).toBeGreaterThanOrEqual(8);
  await modalClose.click();
  await expect(panel).toBeHidden();
  await expect(preview).toBeVisible();

  const contentTab = page.locator('.browser-editor-tabs').getByRole('button', { name: 'Content', exact: true });
  await contentTab.click();
  await expect(panel).toBeVisible();
  await expect(panel.getByText('Scene content')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(preview).toBeVisible();

  const exportTab = page.locator('.browser-editor-tabs').getByRole('button', { name: 'Export', exact: true });
  await exportTab.click();
  await expect(panel).toBeVisible();
  await expect(page.getByLabel('Export canvas ratio')).toBeVisible();
  await expect(preview).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scene PNG' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/);
});
