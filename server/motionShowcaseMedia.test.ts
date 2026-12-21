import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { MotionProject } from '../src/lib/motion/motionTypes';
import { resolveMotionMediaBundle } from './motionAudioGraph';

const platePath = '/assets/motion/showcases/story-21/gallery-keyart.jpg';

function makeProject(src: string): MotionProject {
  return {
    id: 'showcase-static-media-test',
    name: 'Showcase static media test',
    width: 1280,
    height: 720,
    fps: 30,
    assets: [{
      id: 'showcase-plate',
      name: 'Showcase key art',
      kind: 'image',
      mimeType: 'image/jpeg',
      size: 1,
      localUrl: src,
      width: 1376,
      height: 768,
      createdAt: '2026-12-21T00:00:00.000Z',
    }],
    scenes: [{
      id: 'scene-1',
      name: 'Scene 1',
      durationMs: 1000,
      layers: [{
        id: 'plate-layer',
        name: 'Showcase key art',
        kind: 'image',
        visible: true,
        startMs: 0,
        endMs: 1000,
        mediaConfig: { assetId: 'showcase-plate', src },
      }],
    }],
    audioTracks: [],
    audioClips: [],
    audioBuses: [],
  } as unknown as MotionProject;
}

test('server media resolver copies bundled showcase plates into the renderer media bridge', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'motion-showcase-media-'));
  try {
    const project = makeProject(platePath);
    const sourcePath = join(process.cwd(), 'public', platePath.slice(1));
    const source = await readFile(sourcePath);
    const bundle = await resolveMotionMediaBundle({
      project,
      userId: 'showcase-smoke',
      tempDir,
      r2Configured: false,
    });

    assert.equal(bundle.mediaFilesById.size, 1);
    const resolved = bundle.mediaFilesByKey.get(platePath);
    assert.ok(resolved, 'the local URL should resolve through the media lookup map');
    assert.equal(resolved.mimeType, 'image/jpeg');
    const copied = await readFile(resolved.filePath);
    assert.deepEqual(copied, source, 'the renderer receives the exact committed showcase plate');
    assert.equal((await stat(resolved.filePath)).size, source.length);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('server media resolver rejects encoded traversal outside the showcase asset directory', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'motion-showcase-media-traversal-'));
  try {
    const project = makeProject('/assets/motion/showcases/%2e%2e/%2e%2e/%2e%2e/etc/passwd');
    await assert.rejects(
      resolveMotionMediaBundle({ project, userId: 'showcase-smoke', tempDir, r2Configured: false }),
      /not an approved bundled showcase asset/,
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});
