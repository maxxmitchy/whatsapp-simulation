import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const ALLOWED_ELEMENTS = new Set([
  'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern',
  'symbol', 'use', 'title', 'desc',
]);
const ALLOWED_ATTRIBUTES = new Set([
  'xmlns', 'id', 'class', 'viewBox', 'width', 'height', 'x', 'y', 'x1', 'x2', 'y1', 'y2',
  'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'transform', 'fill', 'fill-rule',
  'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
  'opacity', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform',
  'spreadMethod', 'clip-path', 'clip-rule', 'mask', 'patternUnits', 'patternContentUnits',
  'preserveAspectRatio', 'href',
]);
const SAFE_COLOR = /^(?:none|currentColor|transparent|#[0-9a-f]{3,8}|[a-z]{1,24}|rgba?\([0-9.,%\s]+\)|hsla?\([0-9.,%\s]+\)|url\(#[\w.-]+\))$/i;
const SAFE_VALUE = /^[\w\s.,%#()+\-/'"]{0,20000}$/;

export function sanitizeSvg(bytes: Uint8Array): Uint8Array {
  if (bytes.length === 0 || bytes.length > 25 * 1024 * 1024) {
    throw new Error('INVALID_SVG');
  }

  const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (/<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe|object|embed|audio|video|style)\b|<\?xml-stylesheet/i.test(source)) {
    throw new Error('UNSAFE_SVG');
  }

  let parseError = false;
  const parser = new DOMParser({
    onError: level => {
      if (level === 'error' || level === 'fatalError') parseError = true;
    },
  });
  let document;
  try {
    document = parser.parseFromString(source, 'image/svg+xml');
  } catch {
    throw new Error('INVALID_SVG');
  }
  const root = document.documentElement;
  if (parseError || !root || root.localName !== 'svg' || root.namespaceURI !== SVG_NAMESPACE || document.doctype) {
    throw new Error('INVALID_SVG');
  }

  const cleanElement = (element: NonNullable<typeof root>): void => {
    for (let index = element.childNodes.length - 1; index >= 0; index -= 1) {
      const child = element.childNodes.item(index) as unknown as { nodeType: number; namespaceURI: string | null; localName: string | null };
      if (child.nodeType === 1) {
        const childElement = child as NonNullable<typeof root>;
        if (childElement.namespaceURI !== SVG_NAMESPACE || !ALLOWED_ELEMENTS.has(childElement.localName)) {
          element.removeChild(child as never);
          continue;
        }
        cleanElement(childElement);
      } else if (child.nodeType !== 3) {
        element.removeChild(child);
      }
    }

    for (let index = element.attributes.length - 1; index >= 0; index -= 1) {
      const attribute = element.attributes.item(index) as unknown as { name: string; value: string };
      const name = attribute.name;
      const value = attribute.value.trim();
      if (!ALLOWED_ATTRIBUTES.has(name) || /^on/i.test(name)) {
        element.removeAttributeNode(attribute as never);
        continue;
      }
      if (name === 'xmlns') {
        if (value !== SVG_NAMESPACE) element.removeAttributeNode(attribute);
        continue;
      }
      if (name === 'href') {
        if (!value.startsWith('#') || value.length < 2) element.removeAttributeNode(attribute);
        continue;
      }
      if (name === 'fill' || name === 'stroke' || name === 'stop-color' || name === 'clip-path' || name === 'mask') {
        if (!SAFE_COLOR.test(value)) element.removeAttributeNode(attribute);
        continue;
      }
      if (!SAFE_VALUE.test(value) || /(?:javascript|data:|https?:|\/\/|url\s*\()/i.test(value)) {
        element.removeAttributeNode(attribute);
      }
    }
  };

  cleanElement(root);
  const sanitized = new XMLSerializer().serializeToString(root);
  if (!sanitized || sanitized.length > 25 * 1024 * 1024) throw new Error('INVALID_SVG');
  return new TextEncoder().encode(sanitized);
}
