import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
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

test('every committed showcase art plate is available to the server renderer within the asset budget', async () => {
  const showcaseRoot = join(process.cwd(), 'public', 'assets', 'motion', 'showcases');
  const groups = await readdir(showcaseRoot, { withFileTypes: true });
  const sourcePaths: string[] = [];
  for (const group of groups.filter(entry => entry.isDirectory())) {
    const files = await readdir(join(showcaseRoot, group.name), { withFileTypes: true });
    for (const file of files.filter(entry => entry.isFile() && /\.jpe?g$/i.test(entry.name))) {
      sourcePaths.push(join(showcaseRoot, group.name, file.name));
    }
  }
  sourcePaths.sort();
  assert.equal(sourcePaths.length, 35, 'update the showcase media acceptance inventory when art plates are added or removed');

  const manifestPath = join(process.cwd(), 'docs', 'asset-provenance', 'showcase-art-manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
    assetCount: number;
    totalBytes: number;
    productionPromotionAllowed: boolean;
    productionPromotionScope: string;
    assets: Array<{
      path: string; bytes: number; sha256: string;
      provenanceStatus: string; reviewStatus: string; productionEligible: boolean;
      sourceUrl: string | null; licenseSpdx: string | null; creator: string | null;
      generationProvider: string | null; generationModel: string | null; promptRef: string | null;
      rightsStatus: string;
      ownerApprovalOverride?: { approvedBy?: string; scope?: string };
    }>;
  };
  assert.equal(manifest.assetCount, sourcePaths.length);
  assert.equal(manifest.assets.length, sourcePaths.length);
  assert.equal(manifest.productionPromotionAllowed, true, 'the owner-approved non-commercial promotion scope must be represented accurately');
  assert.match(manifest.productionPromotionScope, /Non-commercial use/);

  const urls = sourcePaths.map(path => `/${relative(join(process.cwd(), 'public'), path).replace(/\\/g, '/')}`);
  const assets = urls.map((localUrl, index) => ({
    id: `showcase-plate-${index}`,
    name: localUrl.split('/').pop() ?? `Showcase plate ${index}`,
    kind: 'image' as const,
    mimeType: 'image/jpeg',
    size: 1,
    localUrl,
    width: 1376,
    height: 768,
    createdAt: '2026-12-21T00:00:00.000Z',
  }));
  const layers = urls.map((src, index) => ({
    id: `showcase-layer-${index}`,
    name: src.split('/').pop() ?? `Showcase plate ${index}`,
    kind: 'image' as const,
    visible: true,
    startMs: 0,
    endMs: 1000,
    mediaConfig: { assetId: assets[index].id, src },
  }));
  const project = {
    id: 'all-showcase-static-media-test',
    name: 'All showcase static media test',
    width: 1280,
    height: 720,
    fps: 30,
    assets,
    scenes: [{ id: 'scene-1', name: 'All plates', durationMs: 1000, layers }],
    audioTracks: [],
    audioClips: [],
    audioBuses: [],
  } as unknown as MotionProject;

  const tempDir = await mkdtemp(join(tmpdir(), 'motion-showcase-media-all-'));
  try {
    const bundle = await resolveMotionMediaBundle({
      project,
      userId: 'showcase-smoke',
      tempDir,
      r2Configured: false,
    });
    assert.equal(bundle.mediaFilesById.size, sourcePaths.length);
    let totalBytes = 0;
    for (let index = 0; index < urls.length; index += 1) {
      const resolved = bundle.mediaFilesByKey.get(urls[index]);
      assert.ok(resolved, `Missing renderer media for ${urls[index]}`);
      assert.equal(resolved.mimeType, 'image/jpeg');
      const sourceStat = await stat(sourcePaths[index]);
      const resolvedStat = await stat(resolved.filePath);
      const sourceBytes = await readFile(sourcePaths[index]);
      const manifestEntry = manifest.assets[index];
      assert.equal(manifestEntry.path, urls[index], `Manifest order/path mismatch for ${urls[index]}`);
      assert.equal(manifestEntry.bytes, sourceStat.size, `Manifest size mismatch for ${urls[index]}`);
      assert.equal(manifestEntry.sha256, createHash('sha256').update(sourceBytes).digest('hex'), `Manifest hash mismatch for ${urls[index]}`);
      assert.equal(manifestEntry.provenanceStatus, 'repository-history-documented');
      assert.equal(manifestEntry.reviewStatus, 'approved');
      assert.equal(manifestEntry.productionEligible, true);
      assert.equal(manifestEntry.rightsStatus, 'owner-approved-noncommercial-scope-rights-verification-pending');
      assert.equal(manifestEntry.ownerApprovalOverride?.approvedBy, 'Project owner (explicit approval)');
      assert.match(manifestEntry.ownerApprovalOverride?.scope ?? '', /Non-commercial use/);
      assert.equal(manifestEntry.sourceUrl, null);
      assert.equal(manifestEntry.licenseSpdx, null);
      assert.equal(manifestEntry.creator, null);
      assert.equal(manifestEntry.generationProvider, null);
      assert.equal(manifestEntry.generationModel, null);
      assert.equal(manifestEntry.promptRef, null);
      assert.equal(resolvedStat.size, sourceStat.size, `Size mismatch for ${urls[index]}`);
      assert.ok(sourceStat.size < 2 * 1024 * 1024, `Unexpectedly large art plate: ${urls[index]}`);
      totalBytes += sourceStat.size;
    }
    assert.equal(manifest.totalBytes, totalBytes, 'The provenance manifest must track the exact committed art payload');
    assert.ok(totalBytes < 30 * 1024 * 1024, `Showcase image payload exceeds 30 MB: ${totalBytes}`);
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
