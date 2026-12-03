import { expect, test } from '@playwright/test';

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

  await page.locator('.field').filter({ hasText: 'CANVAS RATIO' }).locator('select').selectOption('1:1');
  await page.getByRole('button', { name: 'Export WebM', exact: true }).click();
  const exportedVideo = page.locator('.video-export-result video');
  await expect(exportedVideo).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => exportedVideo.evaluate(video => (video as HTMLVideoElement).videoWidth), { timeout: 15_000 }).toBe(1080);
  await expect.poll(() => exportedVideo.evaluate(video => (video as HTMLVideoElement).videoHeight), { timeout: 15_000 }).toBe(1080);
});

test('opens the asset library from the mobile navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('button', { name: /Asset library/ }).click();

  await expect(page.getByRole('heading', { name: 'Your media library' })).toBeVisible();
  await expect(page.getByText('Your asset library is empty')).toBeVisible();
});
