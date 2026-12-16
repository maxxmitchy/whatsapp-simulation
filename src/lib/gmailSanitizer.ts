export type SafeInlineNode =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'underline'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; label: string; href: string };

export type SafeEmailBlock =
  | { type: 'heading'; level: 1 | 2 | 3; inlines: SafeInlineNode[] }
  | { type: 'paragraph'; inlines: SafeInlineNode[] }
  | { type: 'quote'; inlines: SafeInlineNode[] }
  | { type: 'list'; ordered: boolean; items: SafeInlineNode[][] }
  | { type: 'divider' };

const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'audio/mpeg',
  'audio/mp4',
  'video/mp4',
]);

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const MAX_EMAIL_BODY_LENGTH = 24_000;

/**
 * Validate external link targets for simulated email content.
 * Blocks javascript:, vbscript:, data:, file:, and malformed URLs.
 */
export function sanitizeEmailUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  // Strip control characters and whitespace tricks such as "java\nscript:"
  const normalized = trimmed.replace(/[\u0000-\u001F\u007F]/g, '');
  if (/^mailto:[^\s<>"]+$/i.test(normalized)) {
    return normalized;
  }
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Validate image sources used for avatars, banners, and inline email photos.
 * Allows https/http URLs, strictly raster data:image/* URIs, and local /assets/ paths.
 */
export function sanitizeEmailImageSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 4_000_000) return null;
  if (/^\/assets\/[a-zA-Z0-9._/-]+$/.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^users\/[^/\s]+\/[^\s]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Strip executable or unsafe HTML blocks completely before converting allowed
 * markup tags to plain structured formatting.
 */
export function stripDangerousHtml(raw: string): string {
  let text = raw.slice(0, MAX_EMAIL_BODY_LENGTH);
  // Remove comments and dangerous paired tags along with their inner payloads.
  text = text.replace(/<!--[\s\S]*?-->/g, '');
  text = text.replace(
    /<\s*(script|style|iframe|object|embed|svg|math|form|textarea|select|option|button|template|noscript)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    '',
  );
  // Remove unclosed or self-closing dangerous tags.
  text = text.replace(
    /<\s*\/?\s*(script|style|iframe|object|embed|svg|math|form|input|button|meta|link|base|applet|frame|frameset)\b[^>]*>/gi,
    '',
  );
  return text;
}

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

/**
 * Convert safe HTML tags into a canonical lightweight markdown-like syntax so
 * the renderer NEVER uses dangerouslySetInnerHTML.
 */
function normalizeSafeHtmlToStructuredText(input: string): string {
  let text = stripDangerousHtml(input);

  // Convert safe anchor tags <a href="...">label</a> to [label](href)
  text = text.replace(
    /<\s*a\b([^>]*)>([\s\S]*?)<\s*\/\s*a\s*>/gi,
    (_match, attrs: string, inner: string) => {
      const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const rawHref = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '') : '';
      const cleanInner = decodeBasicEntities(inner.replace(/<[^>]+>/g, '')).trim();
      const safeHref = sanitizeEmailUrl(rawHref);
      if (safeHref && cleanInner) return `[${cleanInner}](${safeHref})`;
      return cleanInner;
    },
  );

  // Headings
  text = text.replace(/<\s*h1\b[^>]*>([\s\S]*?)<\s*\/\s*h1\s*>/gi, '\n# $1\n');
  text = text.replace(/<\s*h2\b[^>]*>([\s\S]*?)<\s*\/\s*h2\s*>/gi, '\n## $1\n');
  text = text.replace(/<\s*h3\b[^>]*>([\s\S]*?)<\s*\/\s*h3\s*>/gi, '\n### $1\n');

  // Inline formatting
  text = text.replace(/<\s*(strong|b)\b[^>]*>([\s\S]*?)<\s*\/\s*\1\s*>/gi, '**$2**');
  text = text.replace(/<\s*(em|i)\b[^>]*>([\s\S]*?)<\s*\/\s*\1\s*>/gi, '*$2*');
  text = text.replace(/<\s*u\b[^>]*>([\s\S]*?)<\s*\/\s*u\s*>/gi, '__$2__');
  text = text.replace(/<\s*code\b[^>]*>([\s\S]*?)<\s*\/\s*code\s*>/gi, '`$1`');

  // Lists, blockquotes, dividers, breaks, paragraphs
  text = text.replace(/<\s*blockquote\b[^>]*>([\s\S]*?)<\s*\/\s*blockquote\s*>/gi, '\n> $1\n');
  text = text.replace(/<\s*li\b[^>]*>([\s\S]*?)<\s*\/\s*li\s*>/gi, '\n- $1');
  text = text.replace(/<\s*hr\b[^>]*\/?>/gi, '\n---\n');
  text = text.replace(/<\s*br\b[^>]*\/?>/gi, '\n');
  text = text.replace(/<\s*\/\s*(p|div|ul|ol|tr)\s*>/gi, '\n\n');

  // Strip any remaining HTML tags (including any lingering attributes or event handlers)
  text = text.replace(/<[^>]+>/g, '');

  return decodeBasicEntities(text).replace(/\r\n?/g, '\n');
}

function parseInlineRuns(line: string): SafeInlineNode[] {
  const nodes: SafeInlineNode[] = [];
  const tokenRegex = /\[([^\]\n]{1,120})\]\(([^)\s]{1,2048})\)|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|`([^`\n]+)`|(https?:\/\/[^\s<>()]+[^\s<>().,!?;:])/g;

  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > cursor) {
      nodes.push({ type: 'text', text: line.slice(cursor, match.index) });
    }
    if (match[1] !== undefined && match[2] !== undefined) {
      const safeHref = sanitizeEmailUrl(match[2]);
      if (safeHref) {
        nodes.push({ type: 'link', label: match[1], href: safeHref });
      } else {
        nodes.push({ type: 'text', text: match[1] });
      }
    } else if (match[3] !== undefined) {
      nodes.push({ type: 'bold', text: match[3] });
    } else if (match[4] !== undefined) {
      nodes.push({ type: 'underline', text: match[4] });
    } else if (match[5] !== undefined) {
      nodes.push({ type: 'italic', text: match[5] });
    } else if (match[6] !== undefined) {
      nodes.push({ type: 'code', text: match[6] });
    } else if (match[7] !== undefined) {
      const safeHref = sanitizeEmailUrl(match[7]);
      if (safeHref) {
        nodes.push({ type: 'link', label: match[7], href: safeHref });
      } else {
        nodes.push({ type: 'text', text: match[7] });
      }
    }
    cursor = tokenRegex.lastIndex;
  }

  if (cursor < line.length) {
    nodes.push({ type: 'text', text: line.slice(cursor) });
  }
  return nodes.length > 0 ? nodes : [{ type: 'text', text: '' }];
}

/**
 * Parse arbitrary user-authored email body text or HTML into a strictly
 * allowlisted AST suitable for safe React rendering.
 */
export function parseSafeEmailBody(raw: string): SafeEmailBlock[] {
  if (!raw || !raw.trim()) return [];
  const normalized = normalizeSafeHtmlToStructuredText(raw);
  const lines = normalized.split('\n');
  const blocks: SafeEmailBlock[] = [];

  let paragraphBuffer: string[] = [];
  let listBuffer: { ordered: boolean; items: SafeInlineNode[][] } | null = null;

  const flushParagraph = () => {
    if (paragraphBuffer.length === 0) return;
    const joined = paragraphBuffer.join('\n').trim();
    if (joined) {
      blocks.push({ type: 'paragraph', inlines: parseInlineRuns(joined) });
    }
    paragraphBuffer = [];
  };

  const flushList = () => {
    if (!listBuffer) return;
    if (listBuffer.items.length > 0) {
      blocks.push({ type: 'list', ordered: listBuffer.ordered, items: listBuffer.items });
    }
    listBuffer = null;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'divider' });
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      const level = headingMatch[1].length as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, inlines: parseInlineRuns(headingMatch[2]) });
      continue;
    }

    const quoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'quote', inlines: parseInlineRuns(quoteMatch[1]) });
      continue;
    }

    const unorderedMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (unorderedMatch) {
      flushParagraph();
      if (!listBuffer || listBuffer.ordered) {
        flushList();
        listBuffer = { ordered: false, items: [] };
      }
      listBuffer.items.push(parseInlineRuns(unorderedMatch[1]));
      continue;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph();
      if (!listBuffer || !listBuffer.ordered) {
        flushList();
        listBuffer = { ordered: true, items: [] };
      }
      listBuffer.items.push(parseInlineRuns(orderedMatch[1]));
      continue;
    }

    flushList();
    paragraphBuffer.push(rawLine);
  }

  flushParagraph();
  flushList();

  return blocks;
}

/**
 * Extract clean single-line snippet text from rich/HTML email body content.
 */
export function extractEmailSnippet(raw: string, maxLength = 120): string {
  const blocks = parseSafeEmailBody(raw);
  const parts: string[] = [];
  for (const block of blocks) {
    if (block.type === 'divider') continue;
    if (block.type === 'list') {
      for (const item of block.items) {
        parts.push(item.map(node => ('text' in node ? node.text : node.label)).join(''));
      }
    } else {
      parts.push(block.inlines.map(node => ('text' in node ? node.text : node.label)).join(''));
    }
  }
  const singleLine = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLength) return singleLine;
  return `${singleLine.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

export function sanitizeAttachmentFilename(name: string): string {
  const cleaned = name
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
  return cleaned.slice(0, 120) || 'attachment.pdf';
}

export function validateGmailAttachmentMeta(input: {
  name: string;
  mimeType: string;
  sizeBytes: number;
}): { ok: true; name: string; mimeType: string; sizeBytes: number } | { ok: false; error: string } {
  const mime = input.mimeType.trim().toLowerCase();
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(mime)) {
    return { ok: false, error: 'Unsupported attachment file type. Use PDF, image, Office document, TXT, CSV, ZIP, MP3, or MP4.' };
  }
  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0 || input.sizeBytes > MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: 'Attachment size must be between 1 byte and 25 MB.' };
  }
  return {
    ok: true,
    name: sanitizeAttachmentFilename(input.name),
    mimeType: mime,
    sizeBytes: Math.round(input.sizeBytes),
  };
}

export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
