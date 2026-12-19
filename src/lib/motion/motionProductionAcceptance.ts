import { MOTION_GOLDEN_VIDEO_FIXTURES, type MotionGoldenVideoFixture } from './motionGoldenVideoFixtures';

export type MotionGoldenScenarioId = 'character-handoff' | 'team-collaboration' | 'product-turntable';
export interface MotionGoldenScenario {
  id: MotionGoldenScenarioId;
  title: string;
  requiredFixtures: readonly string[];
  requiredRenderers: readonly ('preview' | 'browser-webm' | 'server-mp4')[];
  visualSamples: number;
}
export const MOTION_GOLDEN_SCENARIOS: readonly MotionGoldenScenario[] = [
  { id: 'character-handoff', title: 'Two-character handoff and identity continuity', requiredFixtures: ['character-interactions-landscape', 'character-interactions-portrait'], requiredRenderers: ['preview', 'browser-webm', 'server-mp4'], visualSamples: 8 },
  { id: 'team-collaboration', title: 'Three-person staging and interaction', requiredFixtures: ['three-person-collaboration-landscape', 'three-person-collaboration-portrait'], requiredRenderers: ['preview', 'browser-webm', 'server-mp4'], visualSamples: 8 },
  { id: 'product-turntable', title: 'Photoreal product turntable, framing and lighting', requiredFixtures: ['headphones-product-landscape', 'headphones-product-portrait'], requiredRenderers: ['preview', 'browser-webm', 'server-mp4'], visualSamples: 8 },
] as const;

export interface MotionAcceptanceEvidence {
  scenarioId: MotionGoldenScenarioId;
  fixtureId: string;
  renderer: 'preview' | 'browser-webm' | 'server-mp4';
  passed: boolean;
  durationMs: number;
  frameCount: number;
  visualScore: number;
  meanFrameMs: number;
  p95FrameMs: number;
  browserServerSsim: number;
  previewSsim: number;
  changedPixelRatio: number;
  durationDriftRatio: number;
  artifactUri?: string;
  notes?: string;
}
export interface MotionHumanApproval {
  reviewerId: string;
  reviewedAt: string;
  decision: 'approved' | 'rejected' | 'changes-requested';
  evidenceIds: string[];
  notes: string;
}
export interface MotionProductionAcceptanceReport {
  version: 1;
  commit: string;
  generatedAt: string;
  evidence: MotionAcceptanceEvidence[];
  humanApprovals: MotionHumanApproval[];
}

export const MOTION_ACCEPTANCE_BUDGETS = {
  maxPreviewFrameMs: 50,
  maxBrowserExportFrameMs: 100,
  maxServerExportFrameMs: 150,
  maxFrameMeanAbsoluteError: 1.5,
  maxChangedPixelRatio: 0.002,
  maxExportDurationDriftRatio: 0.01,
} as const;

export function validateMotionAcceptanceReport(report: MotionProductionAcceptanceReport): string[] {
  const issues: string[] = [];
  const fixtureIds = new Set(MOTION_GOLDEN_VIDEO_FIXTURES.map(fixture => fixture.id));
  for (const scenario of MOTION_GOLDEN_SCENARIOS) {
    for (const fixtureId of scenario.requiredFixtures) {
      if (!fixtureIds.has(fixtureId)) { issues.push(`${scenario.id}: missing fixture ${fixtureId}`); continue; }
      for (const renderer of scenario.requiredRenderers) {
        const match = report.evidence.find(item => item.fixtureId === fixtureId && item.renderer === renderer);
        if (!match) issues.push(`${fixtureId}: missing ${renderer} evidence`);
        else {
          if (!match.passed) issues.push(`${fixtureId}: ${renderer} evidence failed`);
          const frameBudget = renderer === 'preview' ? MOTION_ACCEPTANCE_BUDGETS.maxPreviewFrameMs : renderer === 'browser-webm' ? MOTION_ACCEPTANCE_BUDGETS.maxBrowserExportFrameMs : MOTION_ACCEPTANCE_BUDGETS.maxServerExportFrameMs;
          if (!Number.isFinite(match.meanFrameMs) || match.meanFrameMs > frameBudget) issues.push(`${fixtureId}: ${renderer} mean frame time exceeds ${frameBudget}ms`);
          if (!Number.isFinite(match.p95FrameMs) || match.p95FrameMs > frameBudget * 1.5) issues.push(`${fixtureId}: ${renderer} p95 frame time exceeds ${frameBudget * 1.5}ms`);
          if (!Number.isFinite(match.visualScore) || match.visualScore < 0.9) issues.push(`${fixtureId}: ${renderer} visual score is below 0.90`);
          if (!Number.isFinite(match.browserServerSsim) || match.browserServerSsim < 0.9) issues.push(`${fixtureId}: ${renderer} browser/server SSIM is below 0.90`);
          if (!Number.isFinite(match.previewSsim) || match.previewSsim < 0.9) issues.push(`${fixtureId}: ${renderer} preview parity SSIM is below 0.90`);
          if (!Number.isFinite(match.changedPixelRatio) || match.changedPixelRatio > MOTION_ACCEPTANCE_BUDGETS.maxChangedPixelRatio) issues.push(`${fixtureId}: ${renderer} changed-pixel ratio exceeds budget`);
          if (!Number.isFinite(match.durationDriftRatio) || match.durationDriftRatio > MOTION_ACCEPTANCE_BUDGETS.maxExportDurationDriftRatio) issues.push(`${fixtureId}: ${renderer} duration drift exceeds budget`);
        }
      }
    }
  }
  const validEvidenceIds = new Set(report.evidence.filter(item => item.passed).map(item => `${item.fixtureId}:${item.renderer}`));
  const requiredEvidenceIds = MOTION_GOLDEN_SCENARIOS.flatMap(scenario => scenario.requiredFixtures.flatMap(fixtureId => scenario.requiredRenderers.map(renderer => `${fixtureId}:${renderer}`)));
  const approved = report.humanApprovals.some(approval => approval.decision === 'approved' && approval.reviewerId.trim() &&
    approval.notes.trim() && requiredEvidenceIds.every(id => approval.evidenceIds.includes(id) && validEvidenceIds.has(id)));
  if (!approved) issues.push('A named human reviewer must approve the complete passing evidence set before production release.');
  return issues;
}

export function getMotionGoldenFixture(fixtureId: string): MotionGoldenVideoFixture | null {
  return MOTION_GOLDEN_VIDEO_FIXTURES.find(fixture => fixture.id === fixtureId) ?? null;
}
