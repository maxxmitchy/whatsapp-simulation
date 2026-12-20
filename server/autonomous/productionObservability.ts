/** Keep worker failures actionable without returning credentials or signed URLs to the owner UI. */
export function sanitizeProductionFailureMessage(input: unknown): string {
  const raw = input instanceof Error ? input.message : String(input ?? 'Production worker failed.');
  return raw
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED]')
    .replace(/\b(?:sk|rk|pk|ghp|github_pat|xox[baprs])_[A-Za-z0-9_-]{10,}\b/gi, '[REDACTED]')
    .replace(/([?&](?:X-Amz-Signature|X-Amz-Credential|Signature|sig|token|api[_-]?key|access[_-]?key)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/([A-Z0-9_-]*(?:api[_-]?key|access[_-]?key|secret|password|token)\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .slice(0, 500);
}
