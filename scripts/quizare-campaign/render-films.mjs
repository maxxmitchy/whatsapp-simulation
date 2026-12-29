import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { chromium } from 'playwright';
import { CAMPAIGN_FILMS } from './campaign-manifest.mjs';

const STAGE_URL = `file://${path.resolve('scripts/quizare-campaign/cinema-stage.html')}`;
const AUDIO_DIR = path.resolve('.tmp-quizare-audio');
const FILM_OUT_DIR = path.resolve('public/campaigns/quizare/films');
const ENDCARD_OUT_DIR = path.resolve('public/campaigns/quizare/endcards');
const QA_OUT_DIR = path.resolve('public/campaigns/quizare/qa');
const SEG_DIR = path.resolve('.tmp-quizare-segments');

fs.mkdirSync(FILM_OUT_DIR, { recursive: true });
fs.mkdirSync(ENDCARD_OUT_DIR, { recursive: true });
fs.mkdirSync(QA_OUT_DIR, { recursive: true });
fs.mkdirSync(SEG_DIR, { recursive: true });

const CHROME_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';

async function renderSegment(browser, film, segIdx, startFrame, endFrame, captureFps) {
  const segPath = path.join(SEG_DIR, `${film.slug}_seg_${segIdx}.mp4`);
  if (fs.existsSync(segPath) && fs.statSync(segPath).size > 200000) {
    console.log(`  [Cache hit] segment ${segIdx}: ${segPath}`);
    return segPath;
  }

  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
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
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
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

  console.log(`\n[Render] ${film.slug} [phase=${phase}]...`);

  const runBatch = async (indices) => {
    await Promise.all(
      indices.map((segIdx) => {
        const sf = segIdx * framesPerSeg;
        const ef = Math.min(totalKeyframes, sf + framesPerSeg);
        return renderSegment(browser, film, segIdx, sf, ef, captureFps);
      })
    );
  };

  if (phase === 'all' || phase === 'seg01') await runBatch([0, 1]);
  if (phase === 'all' || phase === 'seg23') await runBatch([2, 3]);

  const segPaths = [0, 1, 2, 3].map((i) => path.join(SEG_DIR, `${film.slug}_seg_${i}.mp4`));
  const concatList = path.join(SEG_DIR, `${film.slug}_concat.txt`);
  const audioMix = path.join(AUDIO_DIR, film.slug, 'final_mix_stereo.wav');
  const out1080 = path.join(FILM_OUT_DIR, `${film.slug}-1080p.mp4`);
  const out4k = path.join(FILM_OUT_DIR, `${film.slug}-4k.mp4`);

  if (phase === 'all' || phase === 'mux1080') {
    fs.writeFileSync(concatList, segPaths.map((p) => `file '${p}'`).join('\n'));
    console.log(`  [Master] Muxing 1080p delivery master (H.264 High + AAC 256k stereo)...`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f', 'concat', '-safe', '0', '-i', concatList,
        '-i', audioMix,
        '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '4.2', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '24',
        '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2',
        '-t', String(film.durationSec),
        '-movflags', '+faststart',
        out1080,
      ],
      { stdio: 'pipe' }
    );
    console.log(`  [Master] 1080p ready: ${(fs.statSync(out1080).size / 1e6).toFixed(1)} MB`);
  }

  if (phase === 'all' || phase === 'mux4k') {
    console.log(`  [Master] Encoding 4K UHD master (3840x2160 @ 24fps H.264 High)...`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i', out1080,
        '-vf', 'scale=3840:2160:flags=lanczos,unsharp=5:5:0.30:3:3:0.12',
        '-c:v', 'libx264', '-profile:v', 'high', '-level:v', '5.1', '-preset', 'ultrafast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '24',
        '-c:a', 'copy',
        '-movflags', '+faststart',
        out4k,
      ],
      { stdio: 'pipe' }
    );
    console.log(`  [Master] 4K ready: ${(fs.statSync(out4k).size / 1e6).toFixed(1)} MB`);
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
