import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractEmailSnippet,
  formatAttachmentSize,
  parseSafeEmailBody,
  sanitizeAttachmentFilename,
  sanitizeEmailImageSrc,
  sanitizeEmailUrl,
  validateGmailAttachmentMeta,
} from './gmailSanitizer';

test('blocks dangerous URL schemes and allows safe https/http/mailto URLs', () => {
  assert.equal(sanitizeEmailUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeEmailUrl('java\nscript:alert(1)'), null);
  assert.equal(sanitizeEmailUrl('vbscript:msgbox(1)'), null);
  assert.equal(sanitizeEmailUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeEmailUrl('file:///etc/passwd'), null);
  assert.equal(sanitizeEmailUrl('https://example.com/order?id=123'), 'https://example.com/order?id=123');
  assert.equal(sanitizeEmailUrl('mailto:support@example.com'), 'mailto:support@example.com');
});

test('validates safe raster image sources and rejects executable/svg data URIs', () => {
  assert.equal(sanitizeEmailImageSrc('data:image/svg+xml;base64,PHN2Zz4='), null);
  assert.equal(sanitizeEmailImageSrc('javascript:alert(1)'), null);
  assert.equal(sanitizeEmailImageSrc('/assets/../secret.png'), null);
  assert.equal(sanitizeEmailImageSrc('/assets/aistudio/sample.png'), '/assets/aistudio/sample.png');
  assert.equal(
    sanitizeEmailImageSrc('data:image/png;base64,iVBORw0KGgo='),
    'data:image/png;base64,iVBORw0KGgo=',
  );
  assert.equal(sanitizeEmailImageSrc('https://cdn.example.com/hero.jpg'), 'https://cdn.example.com/hero.jpg');
});

test('strips script, iframe, svg, style, and event handlers while keeping safe formatting', () => {
  const malicious = [
    '<script>window.pwned = true;</script>',
    '<iframe src="https://evil.example"></iframe>',
    '<svg onload="alert(1)"><circle /></svg>',
    '<p>Hello <strong onclick="alert(2)">Maya</strong>, check <a href="javascript:alert(3)">bad link</a> and <a href="https://example.com/receipt">your receipt</a>.</p>',
    '<ul><li>Item 1</li><li>Item 2</li></ul>',
  ].join('\n');

  const blocks = parseSafeEmailBody(malicious);
  const serialized = JSON.stringify(blocks);

  assert.equal(serialized.includes('pwned'), false);
  assert.equal(serialized.includes('javascript:'), false);
  assert.equal(serialized.includes('onclick'), false);
  assert.equal(serialized.includes('onload'), false);
  assert.equal(serialized.includes('evil.example'), false);
  assert.equal(serialized.includes('https://example.com/receipt'), true);
  assert.equal(blocks.some(b => b.type === 'list'), true);

  const snippet = extractEmailSnippet(malicious);
  assert.equal(snippet.includes('Hello Maya'), true);
  assert.equal(snippet.includes('Item 1'), true);
  assert.equal(snippet.includes('pwned'), false);
});

test('validates attachment metadata and sanitizes dangerous filenames', () => {
  assert.equal(sanitizeAttachmentFilename('../../etc/passwd'), '..-..-etc-passwd');
  const validPdf = validateGmailAttachmentMeta({
    name: 'Invoice #42.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 245_000,
  });
  assert.equal(validPdf.ok, true);

  const blockedExe = validateGmailAttachmentMeta({
    name: 'payload.exe',
    mimeType: 'application/x-msdownload',
    sizeBytes: 4096,
  });
  assert.equal(blockedExe.ok, false);

  const blockedHtml = validateGmailAttachmentMeta({
    name: 'xss.html',
    mimeType: 'text/html',
    sizeBytes: 512,
  });
  assert.equal(blockedHtml.ok, false);

  const oversized = validateGmailAttachmentMeta({
    name: 'huge.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 30 * 1024 * 1024,
  });
  assert.equal(oversized.ok, false);

  assert.equal(formatAttachmentSize(512), '512 B');
  assert.equal(formatAttachmentSize(15_360), '15 KB');
  assert.equal(formatAttachmentSize(2.5 * 1024 * 1024), '2.5 MB');
});
