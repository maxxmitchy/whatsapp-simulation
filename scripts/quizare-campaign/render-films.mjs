import fs from 'fs';
import path from 'path';
import { createHash } from 'node:crypto';
import { spawn, execFileSync } from 'child_process';
import { chromium } from 'playwright';
import { CAMPAIGN_FILMS } from './campaign-manifest.mjs';

const ROOT = process.cwd();
const STAGE_HTML = path.resolve('scripts/quizare-campaign/cinema-stage.html');
const STAGE_URL = `file://${STAGE_HTML}`;
const AUDIO_DIR = path.resolve('.tmp-quizare-audio');
const FILM_OUT_DIR = path.resolve('public/campaigns/quizare/films');
const ENDCARD_OUT_DIR = path.resolve('public/campaigns/quizare/endcards');
const QA_OUT_DIR = path.resolve('public/campaigns/quizare/qa');
const SEG_DIR = path.resolve('.tmp-quizare-segments');

fs.mkdirSync(FILM_OUT_DIR, { recursive: true });
fs.mkdirSync(ENDCARD_OUT_DIR, { recursive: true });
fs.mkdirSync(QA_OUT_DIR, { recursive: true });
fs.mkdirSync(SEG_DIR, { recursive: true });

function resolveChromiumPath() {
  const configured = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?.trim();
  if (configured && fs.existsSync(configured)) return configured;
  const playwrightPath = chromium.executablePath();
  if (fs.existsSync(playwrightPath)) return playwrightPath;
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, '/ms-playwright'].filter(Boolean);
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const dirs = fs.readdirSync(root).filter((name) => name.startsWith('chromium_headless_shell-') || name.startsWith('chromium-')).sort().reverse();
    for (const dir of dirs) {
      const candidates = [
        path.join(root, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
        path.join(root, dir, 'chrome-linux64', 'chrome'),
      ];
      const found = candidates.find((candidate) => fs.existsSync(candidate));
      if (found) return found;
    }
  }
  throw new Error('QUIZARE_CAMPAIGN_CHROMIUM_NOT_FOUND: install Chromium with npx playwright install chromium or set PLAYWRIGHT_CHROMIUM_EXECUTABLE.');
}
const CHROME_PATH = resolveChromiumPath();

function collectFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(fullPath) : [fullPath];
  }).sort();
}

function computeRenderFingerprint() {
  const hash = createHash('sha256');
  const inputs = [
    STAGE_HTML,
    path.resolve('scripts/quizare-campaign/render-films.mjs'),
    path.resolve('scripts/quizare-campaign/campaign-manifest.mjs'),
    ...collectFiles(path.resolve('scripts/quizare-campaign/fonts')),
    ...collectFiles(path.resolve('public/campaigns/quizare/assets')),
    ...collectFiles(path.resolve('public/campaigns/quizare/quizare-repo-assets')),
  ];
  for (const input of inputs) {
    if (!fs.existsSync(input)) continue;
    hash.update(path.relative(ROOT, input));
    hash.update(fs.readFileSync(input));
  }
  return hash.digest('hex').slice(0, 12);
}

const RENDER_FINGERPRINT = computeRenderFingerprint();

async function renderSegment(browser, film, segIdx, startFrame, endFrame, captureFps, pixelRatio = 1) {
  const segPath = path.join(SEG_DIR, `${film.slug}_${pixelRatio}x_${RENDER_FINGERPRINT}_seg_${segIdx}.mp4`);
  if (fs.existsSync(segPath) && fs.statSync(segPath).size > 200000) {
    console.log(`  [Cache hit] segment ${segIdx}: ${segPath}`);
    return segPath;
  }

  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: pixelRatio,
  });
  const page = await ctx.newPage();
  await page.goto(STAGE_URL, { waitUntil: 'load' });
  await page.evaluate(() => window.preloadAssets());
  const cdp = await ctx.newCDPSession(page);

  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(captureFps),
      '-i', 'pipe:0',
      '-vf', 'framerate=fps=24:interp_start=0:interp_end=255:scene=8.2',
      '-r', '24',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '16',
      '-pix_fmt', 'yuv420p',
      segPath,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let ffErr = '';
  ff.stderr.on('data', (chunk) => {
    ffErr += chunk.toString();
  });

  const ffClosed = new Promise((resolve, reject) => {
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg segment ${segIdx} exited ${code}: ${ffErr.slice(-400)}`));
    });
  });

  for (let f = startFrame; f < endFrame; f++) {
    const t = f / captureFps;
    await page.evaluate(({ id, time }) => window.renderFrame(id, time), { id: film.id, time: t });
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 90,
      clip: { x: 0, y: 0, width: 1920, height: 1080, scale: pixelRatio },
    });
    const buf = Buffer.from(data, 'base64');
    if (!ff.stdin.write(buf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
  }

  ff.stdin.end();
  await ffClosed;
  await ctx.close();
  console.log(`  [Segment ${segIdx}] Done (${endFrame - startFrame} keyframes -> 24fps CFR)`);
  return segPath;
}

async function renderEndCardsAndQa(browser) {
  console.log('\n[EndCards] Rendering 4 native 4K (3840x2160) PNG end cards...');
  const ctx4k = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  const page4k = await ctx4k.newPage();
  await page4k.goto(STAGE_URL, { waitUntil: 'load' });
  await page4k.evaluate(() => window.preloadAssets());

  for (const variant of ['film-01', 'film-02', 'film-03', 'master']) {
    await page4k.evaluate((v) => window.renderEndCard(v), variant);
    const outPath = path.join(ENDCARD_OUT_DIR, `quizare-endcard-${variant}-4k.png`);
    await page4k.screenshot({ path: outPath, type: 'png' });
  }
  await ctx4k.close();

  console.log('[QA] Updating 12-frame inspection contact sheets...');
  const ctxQa = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const pageQa = await ctxQa.newPage();
  await pageQa.goto(STAGE_URL, { waitUntil: 'load' });
  await pageQa.evaluate(() => window.preloadAssets());

  const sampleTimes = [5, 18, 28, 40, 50, 62, 72, 83, 94, 101, 109, 116];
  for (const film of CAMPAIGN_FILMS) {
    for (let i = 0; i < sampleTimes.length; i++) {
      const t = sampleTimes[i];
      await pageQa.evaluate(({ id, time }) => window.renderFrame(id, time), { id: film.id, time: t });
      const stillPath = path.join(SEG_DIR, `${film.slug}_qa_${String(i).padStart(2, '0')}.jpg`);
      await pageQa.screenshot({ path: stillPath, type: 'jpeg', quality: 92 });
    }
    const sheetPath = path.join(QA_OUT_DIR, `${film.slug}-contact-sheet.jpg`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-pattern_type', 'glob',
        '-i', path.join(SEG_DIR, `${film.slug}_qa_*.jpg`),
        '-filter_complex', 'scale=640:360,tile=3x4',
        '-frames:v', '1',
        '-q:v', '2',
        sheetPath,
      ],
      { stdio: 'pipe' }
    );
  }
  await ctxQa.close();
}

async function renderFilm(browser, film, phase = 'all') {
  const tStart = Date.now();
  const captureFps = 12;
  const totalKeyframes = film.durationSec * captureFps; // 1440
  const numSegments = 4; // 30s segments (360 keyframes each)
  const framesPerSeg = Math.ceil(totalKeyframes / numSegments);
  const pixelRatioArg = process.argv.find((arg) => arg.startsWith('--pixel-ratio='));
  const pixelRatio = Number(pixelRatioArg?.split('=')[1] ?? process.env.QUIZARE_RENDER_PIXEL_RATIO ?? 1);
  if (pixelRatio !== 1 && pixelRatio !== 2) throw new Error('QUIZARE_RENDER_PIXEL_RATIO must be 1 or 2.');
  const audioMix = path.join(AUDIO_DIR, film.slug, 'final_mix_stereo.wav');
  if ((phase === 'all' || phase === 'mux') && (!fs.existsSync(audioMix) || fs.statSync(audioMix).size < 20000)) {
    throw new Error(`QUIZARE_CAMPAIGN_AUDIO_MIX_MISSING: ${audioMix}. Generate/import voiceover and run compose-scores.mjs before rendering.`);
  }

  const requestedConcurrency = Number(process.env.QUIZARE_RENDER_SEGMENT_CONCURRENCY ?? (pixelRatio === 2 ? 1 : 2));
  const segmentConcurrency = Math.max(1, Math.min(2, Number.isFinite(requestedConcurrency) ? Math.floor(requestedConcurrency) : 1));
  console.log(`\n[Render] ${film.slug} [phase=${phase}, pixelRatio=${pixelRatio}x, segmentConcurrency=${segmentConcurrency}, fingerprint=${RENDER_FINGERPRINT}]...`);

  const runBatch = async (indices) => {
    for (let offset = 0; offset < indices.length; offset += segmentConcurrency) {
      const batch = indices.slice(offset, offset + segmentConcurrency);
      await Promise.all(batch.map((segIdx) => {
        const sf = segIdx * framesPerSeg;
        const ef = Math.min(totalKeyframes, sf + framesPerSeg);
        return renderSegment(browser, film, segIdx, sf, ef, captureFps, pixelRatio);
      }));
    }
  };

  if (phase === 'all' || phase === 'seg01') await runBatch([0, 1]);
  if (phase === 'all' || phase === 'seg23') await runBatch([2, 3]);

  const segPaths = [0, 1, 2, 3].map((i) => path.join(SEG_DIR, `${film.slug}_${pixelRatio}x_${RENDER_FINGERPRINT}_seg_${i}.mp4`));
  const concatList = path.join(SEG_DIR, `${film.slug}_concat.txt`);
  const out1080 = path.join(FILM_OUT_DIR, `${film.slug}-1080p.mp4`);
  const out4k = path.join(FILM_OUT_DIR, `${film.slug}-4k.mp4`);

  if (phase === 'all' || phase === 'mux') {
    for (const segment of segPaths) {
      if (!fs.existsSync(segment) || fs.statSync(segment).size < 200000) {
        throw new Error(`QUIZARE_CAMPAIGN_SEGMENT_MISSING_OR_INVALID: ${segment}`);
      }
    }
    if (!fs.existsSync(audioMix) || fs.statSync(audioMix).size < 20000) {
      throw new Error(`QUIZARE_CAMPAIGN_AUDIO_MIX_MISSING: ${audioMix}. Generate/import voiceover, then run compose-scores.mjs first.`);
    }
    fs.writeFileSync(concatList, segPaths.map((p) => `file '${p}'`).join('\n'));
    const outputPath = pixelRatio === 2 ? out4k : out1080;
    const dimensions = pixelRatio === 2 ? '3840x2160' : '1920x1080';
    console.log(`[Master] Encoding native ${dimensions} delivery master (H.264 High + AAC 256k stereo)...`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f', 'concat', '-safe', '0', '-i', concatList,
        '-i', audioMix,
        '-c:v', 'libx264', '-profile:v', 'high', '-level:v', pixelRatio === 2 ? '5.1' : '4.2',
        '-preset', pixelRatio === 2 ? 'slow' : 'fast', '-crf', '18',
        '-pix_fmt', 'yuv420p', '-r', '24',
        '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2',
        '-t', String(film.durationSec),
        '-movflags', '+faststart',
        outputPath,
      ],
      { stdio: 'pipe' }
    );
    console.log(`[Master] ${dimensions} ready: ${(fs.statSync(outputPath).size / 1e6).toFixed(1)} MB`);
  }

  if (pixelRatio === 2 && (phase === 'all' || phase === 'mux' || phase === 'downscale')) {
    if (!fs.existsSync(out4k) || fs.statSync(out4k).size < 200000) {
      throw new Error(`QUIZARE_CAMPAIGN_4K_MASTER_MISSING: ${out4k}. Render/mux the native 4K master before creating 1080p delivery.`);
    }
    console.log('[Delivery] Downscaling the native 4K master to a matching 1080p H.264 delivery file...');
    execFileSync(
      'ffmpeg',
      [
        '-y', '-i', out4k,
        '-vf', 'scale=1920:1080:flags=lanczos',
        '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'fast', '-crf', '18',
        '-pix_fmt', 'yuv420p', '-r', '24',
        '-c:a', 'copy', '-t', String(film.durationSec),
        '-movflags', '+faststart', out1080,
      ],
      { stdio: 'pipe' }
    );
    console.log(`[Delivery] 1920x1080 downscale ready: ${(fs.statSync(out1080).size / 1e6).toFixed(1)} MB`);
  }

  const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
  console.log(`[Render] Phase ${phase} for ${film.slug} completed in ${elapsed}s.`);
}

const targetFilter = process.argv[2] || 'all';
const phase = process.argv[3] || 'all';
const needsBrowser = targetFilter === 'qa-only' || phase === 'all' || phase === 'seg01' || phase === 'seg23';

const browser = needsBrowser
  ? await chromium.launch({
      headless: true,
      executablePath: CHROME_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--font-render-hinting=none'],
    })
  : null;

try {
  if (targetFilter === 'qa-only') {
    await renderEndCardsAndQa(browser);
  } else {
    const filmsToRender =
      targetFilter === 'all'
        ? CAMPAIGN_FILMS
        : CAMPAIGN_FILMS.filter((f) => f.slug.includes(targetFilter) || f.number === targetFilter);
    for (const film of filmsToRender) {
      await renderFilm(browser, film, phase);
    }
  }
} finally {
  if (browser) await browser.close();
}
console.log('\nRender run finished.');
