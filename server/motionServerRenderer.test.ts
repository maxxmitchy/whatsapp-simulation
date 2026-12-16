import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { MOTION_CREATIVE_BLOCKS } from '../src/lib/motion/motionCreativeBlocks';
import {
  createBlankMotionProject,
  createGeographicExplainerTemplate,
  createPaperCutoutDocumentaryTemplate,
} from '../src/lib/motion/motionTemplates';
import {
  createMotionRenderExportJob,
  getAuthorizedJob,
  listAuthorizedExports,
  resolveAuthorizedExportDownload,
  subscribeToExportJob,
  validateExportedMp4,
} from './exportJobs';
import { getExportDb } from './exportStore';

/**
 * Generates a valid uncompressed PCM 16-bit stereo 48 kHz WAV data URL in memory
 * so we can test real multi-track FFmpeg audio mixing without external assets.
 */
function generateTestWavDataUrl(durationSec = 1.5, frequencyHz = 440): string {
  const sampleRate = 48000;
  const numChannels = 2;
  const bitsPerSample = 16;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * numChannels * (bitsPerSample / 8);
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buf.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate) * 12000);
    const offset = 44 + i * 4;
    buf.writeInt16LE(sample, offset);
    buf.writeInt16LE(sample, offset + 2);
  }
  return `data:audio/wav;base64,${buf.toString('base64')}`;
}

async function waitForJobCompletion(userId: string, jobId: string) {
  return await new Promise<ReturnType<typeof getAuthorizedJob>>((resolve, reject) => {
    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error(`Timed out waiting for Motion render job ${jobId}`));
    }, 90_000);

    const unsubscribe = subscribeToExportJob(jobId, update => {
      if (update.status === 'completed' || update.status === 'failed' || update.status === 'cancelled') {
        clearTimeout(timeout);
        unsubscribe();
        resolve(update);
      }
    });

    const current = getAuthorizedJob(userId, jobId);
    if (current && ['completed', 'failed', 'cancelled'].includes(current.status)) {
      clearTimeout(timeout);
      unsubscribe();
      resolve(current);
    }
  });
}

test('server-side Motion Studio renderer produces validated H.264/AAC MP4 across universal genres without downgrading quality', async () => {
  const sandbox = await mkdtemp(join(tmpdir(), 'motion-server-render-test-'));
  const prevDb = process.env.EXPORT_STORE_DB_PATH;
  const prevR2Bucket = process.env.R2_BUCKET_NAME;
  process.env.EXPORT_STORE_DB_PATH = join(sandbox, 'exports.sqlite');
  delete process.env.R2_BUCKET_NAME;
  getExportDb(process.env.EXPORT_STORE_DB_PATH);

  try {
    // Genre 1: 9:16 Vertical Product Promo & Infographics with 3D model, Creative Blocks, and real WAV audio track
    const promo = createBlankMotionProject('motion-promo-vertical');
    promo.title = '9x16 Product Promo With Audio';
    promo.aspectRatio = '9:16';
    promo.width = 720;
    promo.height = 1280;
    promo.fps = 24;
    promo.scenes[0].durationMs = 1500;
    promo.scenes[0].background = { kind: 'mesh-gradient', color: '#0f172a', secondaryColor: '#1d4ed8', grain: 0.08 };
    promo.scenes[0].effects = { colorGrade: 'vibrant', vignette: 0.3, letterbox: false };

    const productBlock = MOTION_CREATIVE_BLOCKS.find(b => b.id === 'product-promo-card')!;
    const lowerThirdBlock = MOTION_CREATIVE_BLOCKS.find(b => b.id === 'lower-third')!;
    promo.scenes[0].layers.push(
      ...productBlock.buildLayers(promo, 1500, 10, 0),
      ...lowerThirdBlock.buildLayers(promo, 1500, 20, 100),
    );
    promo.audioTracks = [
      {
        id: 'aud-promo-1',
        name: 'Synth Bed',
        src: generateTestWavDataUrl(1.5, 440),
        startMs: 0,
        durationMs: 1500,
        volume: 0.8,
        fadeInMs: 250,
        fadeOutMs: 350,
        muted: false,
        role: 'music',
      },
    ];

    const promoJob = await createMotionRenderExportJob({
      userId: 'motion-user-1',
      project: promo,
      bitrateMbps: 12,
      idempotencyKey: 'idem-promo-vertical-1',
    });

    // Idempotency check returns identical jobId on duplicate submit
    const promoDup = await createMotionRenderExportJob({
      userId: 'motion-user-1',
      project: promo,
      bitrateMbps: 12,
      idempotencyKey: 'idem-promo-vertical-1',
    });
    assert.equal(promoDup.jobId, promoJob.jobId);

    const promoFinal = await waitForJobCompletion('motion-user-1', promoJob.jobId);
    assert.ok(promoFinal);
    assert.equal(promoFinal.status, 'completed', `Vertical promo render failed: ${promoFinal.errorMessage}`);
    assert.ok(promoFinal.exportId);

    const promoDownload = await resolveAuthorizedExportDownload('motion-user-1', promoFinal.exportId);
    assert.ok(promoDownload?.localFilePath);
    const promoStats = await stat(promoDownload.localFilePath);
    assert.ok(promoStats.size > 10_000);

    const promoValidation = await validateExportedMp4(promoDownload.localFilePath);
    assert.equal(promoValidation.valid, true);
    assert.equal(promoValidation.videoCodec, 'h264');
    assert.equal(promoValidation.audioCodec, 'aac');
    assert.equal(promoValidation.pixelFormat, 'yuv420p');
    assert.equal(promoValidation.width, 720, 'Exact user 720x1280 resolution must be preserved');
    assert.equal(promoValidation.height, 1280, 'Exact user 720x1280 resolution must be preserved');
    assert.equal(promoValidation.fullDecodeOk, true);
    assert.equal(promoValidation.motionDetected, true);

    // Genre 2: 16:9 1280x720 Geographic Explainer & Documentary Mixed-Media (multi-scene with transition + post-effects)
    const geo = createGeographicExplainerTemplate('motion-geo-short');
    const doc = createPaperCutoutDocumentaryTemplate('motion-doc-short');
    geo.fps = 24;
    geo.scenes = [
      { ...geo.scenes[0], durationMs: 1000, effects: { colorGrade: 'cinematic', vignette: 0.35, letterbox: true } },
      { ...doc.scenes[0], durationMs: 1000, transition: 'wipe-left', transitionDurationMs: 350 },
    ];

    const geoJob = await createMotionRenderExportJob({
      userId: 'motion-user-1',
      project: geo,
      bitrateMbps: 20,
      idempotencyKey: 'idem-geo-mixed-1',
    });
    const geoFinal = await waitForJobCompletion('motion-user-1', geoJob.jobId);
    assert.ok(geoFinal);
    assert.equal(geoFinal.status, 'completed', `Mixed-media render failed: ${geoFinal.errorMessage}`);
    assert.ok(geoFinal.exportId);

    const geoDownload = await resolveAuthorizedExportDownload('motion-user-1', geoFinal.exportId);
    assert.ok(geoDownload?.localFilePath);
    const geoValidation = await validateExportedMp4(geoDownload.localFilePath);
    assert.equal(geoValidation.valid, true);
    assert.equal(geoValidation.videoCodec, 'h264');
    assert.equal(geoValidation.audioCodec, 'aac');
    assert.equal(geoValidation.pixelFormat, 'yuv420p');
    assert.equal(geoValidation.width, 1280);
    assert.equal(geoValidation.height, 720);
    assert.equal(geoValidation.fullDecodeOk, true);
    assert.equal(geoValidation.motionDetected, true);

    const exportsList = listAuthorizedExports('motion-user-1');
    assert.equal(exportsList.length, 2);
  } finally {
    if (prevDb === undefined) delete process.env.EXPORT_STORE_DB_PATH;
    else process.env.EXPORT_STORE_DB_PATH = prevDb;
    if (prevR2Bucket !== undefined) process.env.R2_BUCKET_NAME = prevR2Bucket;
    await rm(sandbox, { recursive: true, force: true }).catch(() => undefined);
  }
});
