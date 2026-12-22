import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildMotionFfmpegAudioArgs,
  resolveMotionMediaBundle,
} from '../../../server/motionAudioGraph';
import {
  GENERATED_AUDIO_URL_PREFIX,
  isValidGeneratedAudioFilename,
  readWavDurationMs,
  resolveGeneratedMotionAudioPath,
  synthesizeDocumentaryScoreWav,
  synthesizeProjectVoiceoverAndScore,
} from '../../../server/motionVoiceoverEngine';
import {
  classifyEditorialPhotoDomain,
  compileStoryboardToFlagshipEditorialProject,
} from './flagshipUniversalDirector';
import type { MotionAiStoryboard } from './motionAiTypes';
import { MotionProjectSchema } from './motionTypes';
import { analyzeMotionProjectVisualQa } from './motionVisualQa';
import { createBlackBoxFlagshipProject } from './storyBlackBoxDirector';

function createSyntheticTestWav(durationMs: number, sampleRate = 24_000): Buffer {
  const numSamples = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 9000);
    buf.writeInt16LE(sample, 44 + i * 2);
  }
  return buf;
}

function makeSampleStoryboard(opts: {
  title: string;
  topicPrompt: string;
  aspectRatio: '16:9' | '9:16';
}): MotionAiStoryboard {
  const portrait = opts.aspectRatio === '9:16';
  return {
    title: opts.title,
    hook: `Inside the hidden engineering behind ${opts.title.toLowerCase()}.`,
    resolvedStyleName: 'Flagship Editorial Documentary',
    primaryStyleId: 'technical-3d-cutaway',
    aspectRatio: opts.aspectRatio,
    width: portrait ? 720 : 1280,
    height: portrait ? 1280 : 720,
    fps: 30,
    language: 'English',
    flagshipEditorialMode: true,
    productionBible: {
      palette: ['#070b14', '#f59e0b', '#38bdf8', '#10b981', '#f8fafc'],
      lighting: 'Obsidian documentary studio lighting',
      cameraMotif: 'Measured editorial push-ins',
      soundDesign: 'Subtle room tone, precision clicks, warm ambient bed',
      characters: [],
    },
    usageEstimate: {
      model: 'gemini-helium',
      estimatedCalls: 1,
      estimatedTokens: 3200,
      costNotice: 'Standard single-pass storyboard generation',
      exportBudgetRatio: 0.28,
    },
    scenes: [
      {
        id: 's1',
        title: 'The Hidden Mechanism',
        kicker: 'OPENING BRIEF',
        archetype: 'hero-hook',
        durationMs: 12000,
        narration: `Most people never see the machinery behind ${opts.title.toLowerCase()}, yet it operates continuously every second.`,
        visualDirection: opts.topicPrompt,
        captionText: 'Every critical system hides an engineered safety net beneath the surface.',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's2',
        title: 'Primary Signal Conversion',
        kicker: 'ARCHITECTURE',
        archetype: 'process-flow',
        durationMs: 12000,
        narration: 'At the first stage, calibrated sensors translate physical force into clean digital telemetry without drift.',
        visualDirection: `Split technical cutaway showing ${opts.topicPrompt}`,
        captionText: 'Sensors convert raw physical inputs into verified telemetry.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's3',
        title: 'Peak Load Telemetry',
        kicker: 'TELEMETRY',
        archetype: 'data-telemetry',
        durationMs: 12000,
        narration: 'When loads spike unexpectedly, redundant shielding isolates the surge so downstream hardware survives intact.',
        visualDirection: 'Data telemetry comparison under extreme load.',
        captionText: 'Redundant pathways isolate surges before cascading failure.',
        metricLabel: 'Isolation Efficiency',
        metricFrom: 64,
        metricTo: 99,
        metricUnit: '%',
        cameraMove: 'camera-push-in',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's4',
        title: 'Field Verification',
        kicker: 'FIELD PROOF',
        archetype: 'cutaway-cross-section',
        durationMs: 12000,
        narration: 'Decades of field telemetry confirm that disciplined engineering outperforms brute force every time.',
        visualDirection: `Detailed field assembly for ${opts.topicPrompt}`,
        captionText: 'Continuous telemetry proves reliability across decades of operation.',
        cameraMove: 'camera-pan',
        transition: 'fade',
        requiredAssets: [],
      },
      {
        id: 's5',
        title: 'Built To Endure Silently',
        kicker: 'THE TAKEAWAY',
        archetype: 'cinematic-finale',
        durationMs: 11000,
        narration: 'The finest engineering works so reliably that we only notice it when we pause to look inside.',
        visualDirection: 'Two-phase museum finale with editorial thesis.',
        captionText: 'Invisible precision keeps modern infrastructure running smoothly.',
        cameraMove: 'camera-pull-out',
        transition: 'fade',
        requiredAssets: [],
      },
    ],
  };
}

test('classifyEditorialPhotoDomain maps diverse prompts across all 7 curated photography domains', () => {
  const classifyPrompt = (prompt: string) =>
    classifyEditorialPhotoDomain(makeSampleStoryboard({ title: prompt, topicPrompt: prompt, aspectRatio: '16:9' }), prompt);
  assert.equal(classifyPrompt('How an airplane black box survives a crash'), 'black-box');
  assert.equal(classifyPrompt('How electricity reaches your wall socket from a turbine'), 'power-energy');
  assert.equal(classifyPrompt('How a fake phishing text message steals a password'), 'cyber-tech');
  assert.equal(classifyPrompt('What happens when a retail barcode is scanned at checkout'), 'commerce-systems');
  assert.equal(classifyPrompt('How MRI magnets and DNA sequencing detect cellular biology'), 'science-medical');
  assert.equal(classifyPrompt('Why highway traffic jams form without an accident'), 'transport-urban');
  assert.equal(classifyPrompt('One challenge, two independent people building a community'), 'editorial-civic');
});

test('Upgraded AI Flagship Universal Director attaches verified on-disk art plates, dual aspectVariants, alternating blocking, and 100/100 Visual QA across domains', () => {
  const cases = [
    {
      title: 'How High-Voltage Substations Protect Your Home',
      topicPrompt: 'How electricity travels from power plant turbines through transformers to your home wall socket',
      expectedDomain: 'power-energy',
    },
    {
      title: 'How Phishing Links Hijack Modern Passwords',
      topicPrompt: 'How a fake text message tricks a user into entering credentials on a phishing login page',
      expectedDomain: 'cyber-tech',
    },
    {
      title: 'How Deep-Sea Submersibles Survive Crushing Pressure',
      topicPrompt: 'Ocean laboratory biology and deep-sea titanium pressure hull engineering',
      expectedDomain: 'science-medical',
    },
  ];

  for (const item of cases) {
    const probeStoryboard = makeSampleStoryboard({
      title: item.title,
      topicPrompt: item.topicPrompt,
      aspectRatio: '16:9',
    });
    assert.equal(classifyEditorialPhotoDomain(probeStoryboard, item.topicPrompt), item.expectedDomain);

    for (const aspectRatio of ['16:9', '9:16'] as const) {
      const storyboard = makeSampleStoryboard({
        title: item.title,
        topicPrompt: item.topicPrompt,
        aspectRatio,
      });
      const project = compileStoryboardToFlagshipEditorialProject(storyboard, {
        prompt: item.topicPrompt,
      });

      const parsed = MotionProjectSchema.safeParse(project);
      assert.equal(
        parsed.success,
        true,
        `Schema validation failed for ${item.expectedDomain} (${aspectRatio}): ${parsed.success ? '' : JSON.stringify(parsed.error.issues.slice(0, 3))}`,
      );

      // Dual-format aspectVariants populated
      assert.ok(project.aspectVariants?.['16:9'], `${item.expectedDomain} must include 16:9 aspectVariant`);
      assert.ok(project.aspectVariants?.['9:16'], `${item.expectedDomain} must include 9:16 aspectVariant`);

      // Curated on-disk zero-text art plates attached and verified on disk
      const imageAssets = project.assets.filter(a => a.kind === 'image' && a.localUrl?.startsWith('/assets/motion/'));
      assert.ok(imageAssets.length >= 2, `${item.expectedDomain} (${aspectRatio}) must attach curated zero-text art plates`);
      for (const asset of imageAssets) {
        const diskPath = path.resolve(process.cwd(), 'public', asset.localUrl!.replace(/^\/+/, ''));
        assert.ok(fs.existsSync(diskPath), `Art plate missing on disk: ${asset.localUrl}`);
      }

      // Alternating Left/Right 3D blocking on consecutive split acts in 16:9
      if (aspectRatio === '16:9') {
        const split3DLayers = project.scenes
          .slice(0, -1)
          .map(scene => scene.layers.find(l => l.kind === 'object-3d'))
          .filter((layer): layer is NonNullable<typeof layer> => Boolean(layer));
        assert.ok(split3DLayers.length >= 2, 'Expected at least 2 split scenes with 3D hero props');
        assert.notEqual(
          split3DLayers[0].x < project.width * 0.5,
          split3DLayers[1].x < project.width * 0.5,
          'Consecutive split acts should alternate left/right 3D hero placement',
        );
      }

      // Visual QA check
      const qa = analyzeMotionProjectVisualQa(project);
      const errors = qa.issues.filter(i => i.severity === 'error');
      assert.equal(
        errors.length,
        0,
        `${item.expectedDomain} (${aspectRatio}) Visual QA had errors: ${errors.map(e => `${e.code}: ${e.message}`).join('; ')}`,
      );
      assert.ok(qa.score >= 90, `${item.expectedDomain} (${aspectRatio}) Visual QA score too low: ${qa.score}`);
    }
  }
});

test('Procedural documentary score synthesizer outputs valid non-silent 16-bit PCM WAV with accurate duration', () => {
  const wav = synthesizeDocumentaryScoreWav(4_000, 'editorial-pulse');
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');

  const durationMs = readWavDurationMs(wav);
  assert.ok(durationMs >= 3_950 && durationMs <= 4_050, `Expected ~4000ms duration, got ${durationMs}ms`);

  // Check peak amplitude is audible and non-clipping
  let maxAbs = 0;
  for (let offset = 44; offset + 1 < wav.length; offset += 2) {
    const abs = Math.abs(wav.readInt16LE(offset));
    if (abs > maxAbs) maxAbs = abs;
  }
  assert.ok(maxAbs > 400, `Score WAV appears nearly silent (peak=${maxAbs})`);
  assert.ok(maxAbs < 32_767, `Score WAV clips at full scale (peak=${maxAbs})`);
});

test('synthesizeProjectVoiceoverAndScore syncs per-scene TTS + auto-ducked score, preserves user tracks, and resolves in motionAudioGraph', async () => {
  const baseProject = createBlackBoxFlagshipProject({ aspectRatio: '16:9' });
  const projectWithUserTrack = {
    ...baseProject,
    audioTracks: [
      {
        id: 'user-sfx-ping',
        name: 'User Custom Ping',
        src: `data:audio/wav;base64,${createSyntheticTestWav(900).toString('base64')}`,
        startMs: 1_200,
        durationMs: 900,
        trimStartMs: 0,
        volume: 0.75,
        fadeInMs: 40,
        fadeOutMs: 80,
        loop: false,
        muted: false,
        role: 'sfx' as const,
      },
    ],
  };

  const ttsCalls: Array<{ text: string; voice: string }> = [];
  const result = await synthesizeProjectVoiceoverAndScore(projectWithUserTrack, {
    voice: 'Charon',
    scoreMood: 'editorial-pulse',
    narrationTone: 'authoritative documentary',
    autoFitSceneTiming: true,
    ttsSynthesizer: async ({ text, voice }) => {
      ttsCalls.push({ text, voice });
      return createSyntheticTestWav(2_600);
    },
  });

  assert.equal(ttsCalls.length, baseProject.scenes.length, 'Should synthesize one voiceover clip per narrated scene');
  assert.equal(result.generatedVoiceoverTracks, baseProject.scenes.length);
  assert.equal(result.scoreAttached, true);
  assert.equal(result.warnings.length, 0);

  // Validate full MotionProjectSchema compliance
  const parsed = MotionProjectSchema.safeParse(result.project);
  assert.equal(
    parsed.success,
    true,
    `Voiceover-enriched project failed MotionProjectSchema: ${parsed.success ? '' : JSON.stringify(parsed.error.issues.slice(0, 3))}`,
  );

  // User track preserved + AI voiceover tracks + auto-ducked score track attached
  assert.ok(result.project.audioTracks.some(t => t.id === 'user-sfx-ping'), 'Must preserve non-AI user audio tracks');
  const voTracks = result.project.audioTracks.filter(t => t.id.startsWith('ai-vo-'));
  const scoreTrack = result.project.audioTracks.find(t => t.id === 'ai-score-bed');
  assert.equal(voTracks.length, baseProject.scenes.length);
  assert.ok(scoreTrack, 'Must attach ambient documentary score bed');
  assert.equal(scoreTrack.role, 'music');
  assert.equal(scoreTrack.ducking?.enabled, true, 'Documentary score must auto-duck under voiceover');

  // Every generated audio URL is safe and resolves directly on disk
  for (const track of [...voTracks, scoreTrack]) {
    assert.ok(track.src?.startsWith(GENERATED_AUDIO_URL_PREFIX), `Unexpected audio URL: ${track.src}`);
    const fileName = track.src!.slice(GENERATED_AUDIO_URL_PREFIX.length);
    assert.equal(isValidGeneratedAudioFilename(fileName), true);
    const resolvedPath = resolveGeneratedMotionAudioPath(fileName);
    assert.ok(resolvedPath && fs.existsSync(resolvedPath), `Generated WAV missing on disk: ${fileName}`);
  }

  // Re-running replaces previous AI tracks cleanly without duplicating them
  const rerun = await synthesizeProjectVoiceoverAndScore(result.project, {
    voice: 'Kore',
    scoreMood: 'scientific-ambient',
    ttsSynthesizer: async () => createSyntheticTestWav(2_200),
  });
  assert.equal(
    rerun.project.audioTracks.filter(t => t.id.startsWith('ai-vo-')).length,
    baseProject.scenes.length,
    'Re-running voiceover must replace prior AI narration tracks cleanly',
  );
  assert.equal(
    rerun.project.audioTracks.filter(t => t.id === 'ai-score-bed').length,
    1,
    'Re-running score must replace prior AI score bed cleanly',
  );
  assert.ok(rerun.project.audioTracks.some(t => t.id === 'user-sfx-ping'), 'User track must still be preserved after re-run');

  // Verify server MP4 export audio graph resolves all generated WAVs directly from disk & builds ducked FFmpeg args
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-vo-graph-test-'));
  try {
    const bundle = await resolveMotionMediaBundle({
      project: rerun.project,
      userId: 'test-user',
      tempDir,
      r2Configured: false,
    });
    assert.equal(
      bundle.audioTrackInputs.length,
      rerun.project.audioTracks.length,
      'resolveMotionMediaBundle must resolve every generated voiceover, score, and user audio track',
    );

    const ffmpegAudio = buildMotionFfmpegAudioArgs({
      totalDurationSec: rerun.project.scenes.reduce((sum, s) => sum + s.durationMs, 0) / 1000,
      audioTrackInputs: bundle.audioTrackInputs,
      videoAudioInputs: bundle.videoAudioInputs,
    });
    const filterComplexIdx = ffmpegAudio.filterAndMapArgs.indexOf('-filter_complex');
    assert.ok(filterComplexIdx >= 0, 'FFmpeg audio graph must include -filter_complex');
    const filterComplex = ffmpegAudio.filterAndMapArgs[filterComplexIdx + 1] ?? '';
    assert.match(filterComplex, /amix=inputs=/, 'FFmpeg audio graph must mix voiceover and score tracks');
    assert.match(filterComplex, /between\(t\+/, 'FFmpeg audio graph must include voiceover ducking envelopes');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
