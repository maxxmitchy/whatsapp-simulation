import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import * as THREE from 'three';

import {
  ElevenLabsTtsAdapter,
  GeminiTtsAdapter,
  GoogleCloudTtsAdapter,
  OpenAiTtsAdapter,
} from './ttsAdapters';
import {
  normalizeTtsAudioBuffer,
  probeAudioBufferWithFfprobe,
  TtsOrchestrator,
} from './ttsOrchestrator';
import { TtsProviderError } from './ttsTypes';
import {
  buildMotionFfmpegAudioArgs,
  buildStereoPanFilter,
  buildVoiceoverDuckingFilter,
} from '../motionAudioGraph';
import {
  decodeFirestoreSafeRecord,
  encodeFirestoreSafeRecord,
} from '../exportFirestoreStore';
import { resolveChromiumGpuLaunchConfig } from '../motionChromiumRenderer';
import { resolveMotionThreeActiveCamera } from '../../src/lib/motion/motionThreeRenderer';
import {
  computeAudioTrackGainWithDucking,
  evaluateCameraAtTime,
} from '../../src/lib/motion/motionTimeline';
import type { MotionAudioTrack, MotionCameraState } from '../../src/lib/motion/motionTypes';

function createSineWavBuffer(durationSec = 0.6, sampleRate = 24000, freqHz = 440): Buffer {
  const numSamples = Math.floor(durationSec * sampleRate);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * freqHz * i) / sampleRate) * 16000);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  return buf;
}

test('TTS adapters return explicit TTS_PROVIDER_UNAVAILABLE when credentials are missing', async () => {
  const openai = new OpenAiTtsAdapter({ apiKey: '' });
  const google = new GoogleCloudTtsAdapter({ apiKey: '' });
  const eleven = new ElevenLabsTtsAdapter({ apiKey: '' });
  const gemini = new GeminiTtsAdapter({ apiKey: '' });

  assert.equal(openai.isConfigured(), false);
  assert.equal(google.isConfigured(), false);
  assert.equal(eleven.isConfigured(), false);
  assert.equal(gemini.isConfigured(), false);

  for (const adapter of [openai, google, eleven, gemini]) {
    await assert.rejects(
      () => adapter.synthesize({ text: 'Hello production world.' }),
      (err: unknown) => err instanceof TtsProviderError && err.code === 'TTS_PROVIDER_UNAVAILABLE',
    );
  }
});

test('OpenAI, Google Cloud, and ElevenLabs adapters honor voice/rate/language and 429 retry-after', async () => {
  const sampleWav = createSineWavBuffer(0.5, 24000, 330);

  let openAiAttempts = 0;
  let openAiBody: Record<string, unknown> = {};
  const openAiAdapter = new OpenAiTtsAdapter({
    apiKey: 'test-openai-key',
    fetchImpl: async (_url, init) => {
      openAiAttempts += 1;
      openAiBody = JSON.parse(String(init?.body ?? '{}'));
      if (openAiAttempts === 1) {
        return new Response('rate limited', { status: 429, headers: { 'retry-after': '0' } });
      }
      return new Response(new Uint8Array(sampleWav), {
        status: 200,
        headers: { 'content-type': 'audio/wav', 'x-request-id': 'oa-req-1' },
      });
    },
  });

  const openAiOut = await openAiAdapter.synthesize({
    text: 'Welcome to Motion Studio.',
    voice: 'nova',
    speakingRate: 1.15,
    outputFormat: 'wav',
  });
  assert.equal(openAiAttempts, 2);
  assert.equal(openAiBody.voice, 'nova');
  assert.equal(openAiBody.speed, 1.15);
  assert.equal(openAiOut.audioBuffer.length, sampleWav.length);

  let googleBody: Record<string, unknown> = {};
  const googleAdapter = new GoogleCloudTtsAdapter({
    apiKey: 'test-google-key',
    fetchImpl: async (_url, init) => {
      googleBody = JSON.parse(String(init?.body ?? '{}'));
      return new Response(JSON.stringify({ audioContent: sampleWav.toString('base64') }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  const googleOut = await googleAdapter.synthesize({
    text: 'Scientific clarity matters.',
    voice: 'en-US-Studio-O',
    languageCode: 'en-US',
    speakingRate: 0.9,
  });
  assert.equal((googleBody.voice as { name: string }).name, 'en-US-Studio-O');
  assert.equal((googleBody.audioConfig as { speakingRate: number }).speakingRate, 0.9);
  assert.equal(googleOut.provider, 'google-cloud');

  let elevenUrl = '';
  const elevenAdapter = new ElevenLabsTtsAdapter({
    apiKey: 'test-eleven-key',
    fetchImpl: async url => {
      elevenUrl = String(url);
      return new Response(new Uint8Array(sampleWav), {
        status: 200,
        headers: { 'content-type': 'audio/mpeg' },
      });
    },
  });
  const elevenOut = await elevenAdapter.synthesize({
    text: 'Cinematic narration voice.',
    voice: 'EXAVITQu4vr4xnSDxMaL',
    speakingRate: 1.05,
  });
  assert.ok(elevenUrl.includes('EXAVITQu4vr4xnSDxMaL'));
  assert.equal(elevenOut.provider, 'elevenlabs');
});

test('TTS adapters respect AbortSignal cancellation immediately', async () => {
  const controller = new AbortController();
  controller.abort();
  const adapter = new OpenAiTtsAdapter({
    apiKey: 'test-key',
    fetchImpl: async () => new Response('should not run'),
  });
  await assert.rejects(
    () => adapter.synthesize({ text: 'Cancelled line', signal: controller.signal }),
    (err: unknown) => err instanceof TtsProviderError && err.code === 'TTS_CANCELLED',
  );
});

test('Real FFmpeg TTS normalization produces 48 kHz stereo PCM WAV verified via ffprobe and multi-speaker continuity', async () => {
  const sampleWav = createSineWavBuffer(0.65, 24000, 440);
  const { wavBuffer, metadata } = await normalizeTtsAudioBuffer(sampleWav, 'audio/wav');
  assert.equal(metadata.sampleRateHz, 48000);
  assert.equal(metadata.channels, 2);
  assert.equal(metadata.codecName, 'pcm_s16le');
  assert.ok(metadata.durationMs >= 600 && metadata.durationMs <= 720);
  assert.ok(wavBuffer.length > sampleWav.length);

  const mockAdapter = new OpenAiTtsAdapter({
    apiKey: 'test-openai-key',
    fetchImpl: async () => new Response(new Uint8Array(sampleWav), { status: 200, headers: { 'content-type': 'audio/wav' } }),
  });
  const orchestrator = new TtsOrchestrator([mockAdapter]);
  const dialogue = await orchestrator.synthesizeDialogueSequence([
    { id: 't1', speakerId: 'narrator', text: 'First line introduces the scene.', voice: 'onyx', pauseAfterMs: 200 },
    { id: 't2', speakerId: 'doctor', text: 'Second line explains filtration.', voice: 'shimmer', pauseAfterMs: 250 },
    { id: 't3', speakerId: 'narrator', text: 'Third line keeps narrator voice locked.', voice: 'alloy' },
  ]);

  assert.equal(dialogue.turns.length, 3);
  assert.equal(dialogue.speakerVoiceMap.narrator.voice, 'onyx');
  assert.equal(dialogue.speakerVoiceMap.doctor.voice, 'shimmer');
  // Speaker continuity: turn 3 inherits narrator's locked voice 'onyx'
  assert.equal(dialogue.turns[2].output.voice, 'onyx');
  assert.equal(dialogue.audioTracks.length, 3);
  assert.ok(dialogue.turns[1].startMs >= dialogue.turns[0].endMs + 200);
  assert.ok(dialogue.allVisemeCues.length >= 10);
});

test('Audio graph parity: pan, playbackRate, and voiceover ducking execute cleanly in real FFmpeg and match timeline ducking math', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'audio-parity-'));
  try {
    const musicPath = join(dir, 'music.wav');
    const voPath = join(dir, 'vo.wav');
    const outPath = join(dir, 'mix.wav');
    await writeFile(musicPath, createSineWavBuffer(1.5, 48000, 220));
    await writeFile(voPath, createSineWavBuffer(0.5, 48000, 660));

    const tracks: MotionAudioTrack[] = [
      {
        id: 'bg-music',
        name: 'Music Bed',
        src: musicPath,
        startMs: 0,
        durationMs: 1500,
        volume: 0.8,
        pan: -0.45,
        playbackRate: 1.25,
        fadeInMs: 80,
        fadeOutMs: 120,
        muted: false,
        role: 'music',
        bus: 'music',
        ducking: { enabled: true, targetGain: 0.25, attackMs: 100, releaseMs: 180 },
      },
      {
        id: 'vo-1',
        name: 'Narrator',
        src: voPath,
        startMs: 400,
        durationMs: 500,
        volume: 1.0,
        pan: 0.2,
        playbackRate: 1.0,
        fadeInMs: 20,
        fadeOutMs: 30,
        muted: false,
        role: 'voiceover',
        bus: 'voiceover',
      },
    ];

    // Timeline math check: at 650ms (inside voiceover window 400..900ms), music gain is ducked to 0.8 * 0.25 = 0.2
    const gainDuringVo = computeAudioTrackGainWithDucking(tracks[0], tracks, 650);
    const gainOutsideVo = computeAudioTrackGainWithDucking(tracks[0], tracks, 1250);
    assert.ok(Math.abs(gainDuringVo - 0.2) < 0.02, `Expected ~0.2 during VO, got ${gainDuringVo}`);
    assert.ok(Math.abs(gainOutsideVo - 0.8) < 0.02, `Expected ~0.8 outside VO, got ${gainOutsideVo}`);

    const audioTrackInputs = [
      { track: tracks[0], filePath: musicPath },
      { track: tracks[1], filePath: voPath },
    ];
    assert.ok(buildStereoPanFilter(-0.45)?.startsWith('pan=stereo|'));
    assert.ok(buildVoiceoverDuckingFilter(tracks[0], audioTrackInputs)?.includes(':eval=frame'));

    const built = buildMotionFfmpegAudioArgs({
      totalDurationSec: 1.5,
      audioTrackInputs,
      videoAudioInputs: [],
    });
    assert.ok(built.filterAndMapArgs.includes('-filter_complex'));

    // Run real FFmpeg with a tiny synthetic video stream [0:v] matching the production muxing layout
    const outMp4 = join(dir, 'mix.mp4');
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        process.env.FFMPEG_PATH ?? 'ffmpeg',
        [
          '-hide_banner', '-loglevel', 'error', '-y',
          '-f', 'lavfi', '-t', '1.500', '-i', 'color=c=black:s=64x64:r=10',
          ...built.inputArgs,
          ...built.filterAndMapArgs,
          '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
          '-c:a', 'aac', '-b:a', '128k',
          outMp4,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
      let stderr = '';
      child.stderr?.on('data', d => { stderr += String(d); });
      child.once('close', code => code === 0 ? resolve() : reject(new Error(stderr)));
    });

    const probed = await probeAudioBufferWithFfprobe(await readFile(outMp4), 'mp4');
    assert.equal(probed.sampleRateHz, 48000);
    assert.equal(probed.channels, 2);
    assert.equal(probed.codecName, 'aac');
    assert.ok(probed.durationMs >= 1300);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
});

test('Firestore safe record encoding transparently gzips payloads > 96KB, rejects > 950KB, and reads legacy JSON', async () => {
  const smallPayload = { id: 'job-1', note: 'small' };
  const smallEncoded = encodeFirestoreSafeRecord(smallPayload);
  assert.equal(smallEncoded.encoding, 'json');
  assert.deepEqual(
    decodeFirestoreSafeRecord({ name: 'doc/1', fields: smallEncoded.fields as never }),
    smallPayload,
  );

  // Large repetitive MotionProject-like payload (> 150KB raw JSON, compresses cleanly < 20KB)
  const bigPayload = {
    id: 'job-big',
    scenes: Array.from({ length: 220 }, (_, i) => ({
      id: `scene-${i}`,
      title: `Scene number ${i} with descriptive production metadata and camera notes`,
      layers: Array.from({ length: 10 }, (_, j) => ({
        id: `layer-${i}-${j}`,
        type: 'shape',
        x: j * 100,
        y: i * 10,
        fill: '#38bdf8',
      })),
    })),
  };
  const rawBigBytes = Buffer.byteLength(JSON.stringify(bigPayload), 'utf8');
  assert.ok(rawBigBytes > 96 * 1024);
  const bigEncoded = encodeFirestoreSafeRecord(bigPayload);
  assert.equal(bigEncoded.encoding, 'gzip+base64');
  assert.ok(bigEncoded.encodedBytes < rawBigBytes / 5);
  assert.deepEqual(
    decodeFirestoreSafeRecord({ name: 'doc/big', fields: bigEncoded.fields as never }),
    bigPayload,
  );

  // Legacy doc with only payloadJson
  const legacyDecoded = decodeFirestoreSafeRecord({
    name: 'doc/legacy',
    fields: { payloadJson: { stringValue: JSON.stringify(smallPayload) } },
  });
  assert.deepEqual(legacyDecoded, smallPayload);

  // Uncompressible random payload exceeding 950KB encoded triggers explicit FIRESTORE_DOCUMENT_TOO_LARGE
  const { randomBytes } = await import('node:crypto');
  const hugeRandom = randomBytes(850 * 1024);
  assert.throws(
    () => encodeFirestoreSafeRecord({ blob: hugeRandom.toString('base64') }),
    /FIRESTORE_DOCUMENT_TOO_LARGE/,
  );
});

test('True orthographic camera projection and Chromium GPU launch backend resolution', () => {
  const perspectiveCam = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100);
  const orthoState: MotionCameraState = {
    x: 0,
    y: 0,
    zoom: 1.5,
    rotation: 0,
    posX: 8,
    posY: 8,
    posZ: 8,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 45,
    projection: 'orthographic',
    orthoScale: 9,
    tracks: [],
  };
  const evaluated = evaluateCameraAtTime(orthoState, 0);
  assert.equal(evaluated.projection, 'orthographic');
  assert.equal(evaluated.orthoScale, 9);

  const reusableOrtho = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 120);
  const activeOrtho = resolveMotionThreeActiveCamera(perspectiveCam, evaluated, 1920, 1080, reusableOrtho);
  assert.ok(activeOrtho instanceof THREE.OrthographicCamera);
  // halfHeight = orthoScale / zoom = 9 / 1.5 = 6
  assert.ok(Math.abs(activeOrtho.top - 6) < 0.001);
  assert.ok(Math.abs(activeOrtho.right - 6 * (16 / 9)) < 0.001);

  const perspState = evaluateCameraAtTime({
    x: 0,
    y: 0,
    zoom: 1,
    rotation: 0,
    posX: 0,
    posY: 2,
    posZ: 8,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 45,
    tracks: [],
  }, 0);
  const activePersp = resolveMotionThreeActiveCamera(perspectiveCam, perspState, 1920, 1080, reusableOrtho);
  assert.ok(activePersp instanceof THREE.PerspectiveCamera);

  const gpuConfig = resolveChromiumGpuLaunchConfig();
  assert.ok(gpuConfig.gpuBackend === 'hardware-gpu' || gpuConfig.gpuBackend === 'swiftshader-software');
  assert.ok(Array.isArray(gpuConfig.args) && gpuConfig.args.length > 0);
  assert.ok(gpuConfig.reason.length > 0);
});


test('TTS defaults to Gemini only; secondary provider adapters are registered only after explicit selection', () => {
  const orchestrator = new TtsOrchestrator();
  assert.deepEqual(orchestrator.listProviders().map(provider => provider.provider), ['gemini']);
  orchestrator.enableProvider('elevenlabs');
  assert.deepEqual(orchestrator.listProviders().map(provider => provider.provider).sort(), ['elevenlabs', 'gemini']);
});
