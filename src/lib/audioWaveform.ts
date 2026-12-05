export async function extractAudioWaveform(blob: Blob, samples = 40): Promise<number[]> {
  const count = Math.max(8, Math.min(80, Math.floor(samples)));
  const fallback = Array.from({ length: count }, (_, index) =>
    3 + Math.round(Math.abs(Math.sin((index + 2) * 8.17) * Math.cos(index * 3.1)) * 27),
  );
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return fallback;

  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
    if (!channels.length || decoded.length < 1) return fallback;
    return Array.from({ length: count }, (_, index) => {
      const start = Math.floor(index * decoded.length / count);
      const end = Math.max(start + 1, Math.floor((index + 1) * decoded.length / count));
      let peak = 0;
      for (const channel of channels) {
        for (let sample = start; sample < Math.min(end, channel.length); sample += 1) {
          peak = Math.max(peak, Math.abs(channel[sample]));
        }
      }
      return Math.max(1, Math.min(32, Math.round(1 + peak * 31)));
    });
  } catch {
    return fallback;
  } finally {
    await context.close().catch(() => undefined);
  }
}
