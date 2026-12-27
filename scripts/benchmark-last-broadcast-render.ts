import 'dotenv/config';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  formatBenchmarkComparisonMarkdown,
  runIsolatedBlenderRenderBenchmark,
  type BenchmarkSamplingMode,
} from '../server/autonomous/blenderRenderBenchmark';
import type { RenderProfileId } from '../server/autonomous/renderProfiles';

function readArg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) return undefined;
  return process.argv[index + 1];
}

async function main() {
  const shotId = readArg('--shot') ?? '01_CITY_DAWN';
  const localBlendPath = readArg('--blend');
  const outPath = readArg('--out');
  const profilesArg = readArg('--profiles');
  const modeArg = (readArg('--mode') ?? 'representative') as BenchmarkSamplingMode;
  const uploadToR2 = process.argv.includes('--upload-r2');
  const profiles = profilesArg
    ? profilesArg.split(',').map(s => s.trim()).filter(Boolean) as RenderProfileId[]
    : (['production', 'balanced', 'accelerated'] as RenderProfileId[]);

  console.log(`[benchmark] Starting strictly isolated render benchmark for ${shotId} (mode: ${modeArg}, profiles: ${profiles.join(', ')})`);
  console.log('[benchmark] Active production jobs, tasks, leases, and final R2 prefixes will NOT be touched.');

  const report = await runIsolatedBlenderRenderBenchmark({
    shotId,
    profiles,
    samplingMode: modeArg,
    localBlendPath,
    uploadReportToR2: uploadToR2,
  });

  if (outPath) {
    const abs = resolve(outPath);
    await writeFile(abs, JSON.stringify(report, null, 2), 'utf8');
    console.log(`[benchmark] Saved JSON report to ${abs}`);
  }

  console.log('\n' + formatBenchmarkComparisonMarkdown(report) + '\n');
}

main().catch(error => {
  console.error('[benchmark] Failed:', error instanceof Error ? error.message : String(error));
  process.exit(1);
});
