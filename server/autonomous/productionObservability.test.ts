import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeProductionFailureMessage } from './productionObservability';

test('production failure messages redact bearer tokens, provider keys and signed object URL credentials', () => {
  const safe = sanitizeProductionFailureMessage(
    'Upload failed Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret.signature GEMINI_API_KEY=AIzaSyD12345678901234567890123456789012 R2_SECRET_ACCESS_KEY=sk_test_12345678901234567890 https://cdn.example/file.mp4?X-Amz-Signature=abc123&download=1',
  );
  assert.doesNotMatch(safe, /eyJhbGciOiJIUzI1NiJ9|AIzaSyD12345678901234567890123456789012|sk_test_12345678901234567890|abc123/);
  assert.match(safe, /Bearer \[REDACTED\]/);
  assert.match(safe, /GEMINI_API_KEY=\[REDACTED\]/);
  assert.match(safe, /R2_SECRET_ACCESS_KEY=\[REDACTED\]/);
  assert.match(safe, /X-Amz-Signature=\[REDACTED\]/);
  assert.equal(sanitizeProductionFailureMessage('x'.repeat(800)).length, 500);
});
