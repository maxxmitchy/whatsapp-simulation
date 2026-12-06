import assert from 'node:assert/strict';
import test from 'node:test';
import { apiUrl } from './apiUrl';

test('keeps API requests same-origin when no API base URL is configured', () => {
  assert.equal(apiUrl('/api/healthz', ''), '/api/healthz');
});

test('prefixes API paths with a separately hosted backend origin', () => {
  assert.equal(apiUrl('/api/assets/upload-url', 'https://api.example.run.app'), 'https://api.example.run.app/api/assets/upload-url');
});

test('normalizes trailing slashes and paths without a leading slash', () => {
  assert.equal(apiUrl('api/billing/orders', 'https://api.example.run.app/'), 'https://api.example.run.app/api/billing/orders');
});

test('preserves query strings on API paths', () => {
  assert.equal(apiUrl('/api/assets/download-url?key=abc', 'https://api.example.run.app'), 'https://api.example.run.app/api/assets/download-url?key=abc');
});
