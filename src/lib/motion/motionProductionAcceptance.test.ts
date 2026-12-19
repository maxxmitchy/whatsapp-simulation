import assert from 'node:assert/strict';
import test from 'node:test';
import { MOTION_GOLDEN_SCENARIOS, validateMotionAcceptanceReport, type MotionProductionAcceptanceReport } from './motionProductionAcceptance';

test('production acceptance defines three golden scenarios with paired landscape and portrait fixtures', () => {
  assert.equal(MOTION_GOLDEN_SCENARIOS.length, 3);
  for (const scenario of MOTION_GOLDEN_SCENARIOS) {
    assert.equal(scenario.requiredFixtures.length, 2);
    assert.deepEqual(scenario.requiredRenderers, ['preview', 'browser-webm', 'server-mp4']);
  }
});

test('production release is blocked until all renderer evidence and human approval are present', () => {
  const report: MotionProductionAcceptanceReport = { version: 1, commit: 'test', generatedAt: new Date(0).toISOString(), evidence: [], humanApprovals: [] };
  assert.ok(validateMotionAcceptanceReport(report).length > 0);
});

test('complete passing renderer evidence still requires explicit human sign-off', () => {
  const evidence = MOTION_GOLDEN_SCENARIOS.flatMap(scenario => scenario.requiredFixtures.flatMap(fixtureId => scenario.requiredRenderers.map(renderer => ({ scenarioId: scenario.id, fixtureId, renderer, passed: true, durationMs: 100, frameCount: 216, visualScore: 0.97, meanFrameMs: 30, p95FrameMs: 45, browserServerSsim: 0.96, previewSsim: 0.96, changedPixelRatio: 0.001, durationDriftRatio: 0.002 }))));
  const report: MotionProductionAcceptanceReport = { version: 1, commit: 'test', generatedAt: new Date(0).toISOString(), evidence, humanApprovals: [] };
  assert.match(validateMotionAcceptanceReport(report).join('\n'), /human reviewer/);
  report.humanApprovals.push({ reviewerId: 'reviewer-1', reviewedAt: new Date(0).toISOString(), decision: 'approved', evidenceIds: evidence.map(item => `${item.fixtureId}:${item.renderer}`), notes: 'Reviewed all paired golden exports.' });
  assert.deepEqual(validateMotionAcceptanceReport(report), []);
});

test('failed parity evidence blocks approval even if a reviewer signs', () => {
  const evidence = MOTION_GOLDEN_SCENARIOS.flatMap(scenario => scenario.requiredFixtures.flatMap(fixtureId => scenario.requiredRenderers.map(renderer => ({ scenarioId: scenario.id, fixtureId, renderer, passed: true, durationMs: 100, frameCount: 216, visualScore: 0.97, meanFrameMs: 30, p95FrameMs: 45, browserServerSsim: 0.96, previewSsim: 0.96, changedPixelRatio: 0.001, durationDriftRatio: 0.002 }))));
  evidence[0].passed = false;
  const report: MotionProductionAcceptanceReport = { version: 1, commit: 'test', generatedAt: new Date(0).toISOString(), evidence, humanApprovals: [{ reviewerId: 'reviewer-1', reviewedAt: new Date(0).toISOString(), decision: 'approved', evidenceIds: evidence.map(item => `${item.fixtureId}:${item.renderer}`), notes: 'Reviewed.' }] };
  assert.ok(validateMotionAcceptanceReport(report).some(issue => issue.includes('evidence failed')));
});
