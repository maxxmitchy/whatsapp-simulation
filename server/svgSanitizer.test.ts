import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeSvg } from './svgSanitizer';

const encode = (value: string) => new TextEncoder().encode(value);
const decode = (value: Uint8Array) => new TextDecoder().decode(value);

test('accepts and preserves a valid SVG vector image', () => {
  const sanitized = decode(sanitizeSvg(encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20H2z" fill="#123456"/></svg>')));
  assert.match(sanitized, /<path/);
  assert.match(sanitized, /viewBox="0 0 24 24"/);
  assert.match(sanitized, /fill="#123456"/);
});

test('strips event handlers and unsafe external references', () => {
  const sanitized = decode(sanitizeSvg(encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><path d="M0 0" onclick="alert(1)" fill="url(https://evil.test/x)" href="https://evil.test/x"/><path d="M1 1" fill="url(#paint)"/></svg>')));
  assert.doesNotMatch(sanitized, /onload|onclick|evil\.test|url\(https:/i);
  assert.match(sanitized, /url\(#paint\)/);
});

test('rejects SVG containing executable or embedded foreign content', () => {
  assert.throws(() => sanitizeSvg(encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), /UNSAFE_SVG/);
  assert.throws(() => sanitizeSvg(encode('<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>bad</div></foreignObject></svg>')), /UNSAFE_SVG/);
});

test('rejects malformed XML, non-SVG roots and entity declarations', () => {
  assert.throws(() => sanitizeSvg(encode('<svg><path></svg>')), /INVALID_SVG/);
  assert.throws(() => sanitizeSvg(encode('<html xmlns="http://www.w3.org/1999/xhtml"/>')), /INVALID_SVG/);
  assert.throws(() => sanitizeSvg(encode('<!DOCTYPE svg [<!ENTITY x "bad">]><svg xmlns="http://www.w3.org/2000/svg">&x;</svg>')), /UNSAFE_SVG/);
  assert.throws(() => sanitizeSvg(new Uint8Array()), /INVALID_SVG/);
});
