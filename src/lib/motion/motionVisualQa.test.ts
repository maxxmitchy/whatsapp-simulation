import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { createBlankMotionProject } from './motionTemplates';

function makePair(anchorA: number, anchorB: number, xA = 300, xB = 300) {
  const project = createBlankMotionProject('collision-fixture');
  const base = project.scenes[0].layers[0];
  const layer = (id: string, anchorX: number, x: number) => ({
    ...base,
    id,
    name: id,
    kind: 'illustration' as const,
    x,
    y: 250,
    width: 120,
    height: 100,
    anchorX,
    anchorY: 0.5,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    opacity: 1,
    visible: true,
    startMs: 0,
    endMs: 6000,
    tracks: [],
    secondaryMotion: undefined,
  });
  project.scenes[0].layers = [
    layer('left', anchorA, xA),
    layer('right', anchorB, xB),
  ];
  return project;
}

test('collision QA uses anchor-adjusted bounds instead of treating layer positions as centres', () => {
  // The left layer ends at x=300 and the right layer begins at x=300.
  // Their anchors differ, but their rendered rectangles only touch.
  const project = makePair(1, 0);
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), false);
});

test('collision QA still detects genuine overlap with non-centre anchors', () => {
  const project = makePair(0, 0, 300, 330);
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), true);
});

test('collision QA excludes path layers whose geometry is not their layer rectangle', () => {
  const project = makePair(0.5, 0.5, 300, 330);
  project.scenes[0].layers[1].kind = 'path';
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), false);
});
