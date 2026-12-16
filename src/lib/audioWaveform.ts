export function createFallbackWaveform(samples = 40, seed = 0): number[] {
  const count = Math.max(8, Math.min(80, Math.floor(samples)));
  const offset = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0;
  return Array.from({ length: count }, (_, index) =>
    3 + Math.round(Math.abs(Math.sin((index + 2 + offset * 0.37) * 8.17) * Math.cos((index + offset * 0.19) * 3.1)) * 27),
  );
}

export async function extractAudioWaveform(blob: Blob, samples = 40): Promise<number[]> {
  const count = Math.max(8, Math.min(80, Math.floor(samples)));
  const fallback = createFallbackWaveform(count);
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return fallback;

  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
    if (!channels.length || decoded.length < 1) return fallback;
    const rawPeaks = Array.from({ length: count }, (_, index) => {
      const start = Math.floor(index * decoded.length / count);
      const end = Math.max(start + 1, Math.floor((index + 1) * decoded.length / count));
      let peak = 0;
      for (const channel of channels) {
        for (let sample = start; sample < Math.min(end, channel.length); sample += 1) {
          peak = Math.max(peak, Math.abs(channel[sample]));
        }
      }
      return peak;
    });
    const maxPeak = Math.max(0.05, ...rawPeaks);
    return rawPeaks.map(peak => Math.max(2, Math.min(32, Math.round(2 + (peak / maxPeak) * 30))));
  } catch {
    return fallback;
  } finally {
    await context.close().catch(() => undefined);
  }
}
