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

test('collision QA catches a transient overlap between authored position keyframes', () => {
  const project = makePair(0.5, 0.5, 200, 500);
  project.scenes[0].layers[1].tracks = [{
    id: 'move-through',
    property: 'x',
    keyframes: [
      { id: 'start', timeMs: 0, value: 500, easing: 'linear' },
      { id: 'end', timeMs: 3000, value: 200, easing: 'linear' },
    ],
  }];
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), true);
});

test('safe-area QA respects a text layer anchored from its top edge', () => {
  const project = createBlankMotionProject('safe-area-anchor-fixture');
  const title = project.scenes[0].layers[0];
  title.anchorY = 0;
  title.y = 24;
  title.height = 100;
  title.textConfig = {
    content: 'Anchored headline',
    fontFamily: 'Arial',
    fontSize: 32,
    fontWeight: 700,
    align: 'center',
    letterSpacing: 0,
    lineHeight: 1.1,
    revealMode: 'none',
  };
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'SAFE_AREA_VIOLATION'), false);
});

test('collision QA distinguishes text-to-text and text-to-focal collisions', () => {
  const textPair = makePair(0.5, 0.5, 300, 330);
  for (const layer of textPair.scenes[0].layers) {
    layer.kind = 'text';
    layer.textConfig = {
      content: layer.name,
      fontFamily: 'Arial',
      fontSize: 28,
      fontWeight: 700,
      align: 'center',
      letterSpacing: 0,
      lineHeight: 1.2,
      revealMode: 'none',
    };
  }
  const textReport = analyzeMotionProjectVisualQa(textPair);
  assert.equal(textReport.issues.some(issue => issue.code === 'TEXT_COLLISION'), true);

  const mixedPair = makePair(0.5, 0.5, 300, 330);
  mixedPair.scenes[0].layers[0].kind = 'text';
  mixedPair.scenes[0].layers[0].textConfig = {
    content: 'Headline',
    fontFamily: 'Arial',
    fontSize: 28,
    fontWeight: 700,
    align: 'center',
    letterSpacing: 0,
    lineHeight: 1.2,
    revealMode: 'none',
  };
  const mixedReport = analyzeMotionProjectVisualQa(mixedPair);
  assert.equal(mixedReport.issues.some(issue => issue.code === 'TEXT_FOCAL_COLLISION'), true);
});

test('collision QA treats overlapping pose variants of the same character as one subject', () => {
  const project = makePair(0.5, 0.5, 300, 330);
  for (const [index, layer] of project.scenes[0].layers.entries()) {
    layer.kind = 'character';
    layer.characterConfig = {
      characterId: 'same-person',
      name: 'Same Person',
      style: 'minimal-editorial',
      pose: index === 0 ? 'inspect' : 'present',
      expression: 'neutral',
      primaryColor: '#0284c7',
      secondaryColor: '#0f172a',
      prop: 'none',
      cutoutBorder: false,
      facing: 'right',
    };
  }
  const report = analyzeMotionProjectVisualQa(project);
  assert.equal(report.issues.some(issue => issue.code === 'FOCAL_COLLISION'), false);
});
