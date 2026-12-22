/**
 * Plays a gentle boutique-hotel welcome chime using the Web Audio API.
 * Must be called from a direct user gesture (such as tapping "Open menu")
 * so iOS Safari and Android Chrome permit playback.
 */
export function playHotelChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      {freq: 523.25, start: 0, dur: 0.45}, // C5
      {freq: 659.25, start: 0.16, dur: 0.58}, // E5
      {freq: 783.99, start: 0.32, dur: 0.75}, // G5
    ];

    notes.forEach(({freq, start, dur}) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.06, now + start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1400);
  } catch {
    // Ignore if audio context is unavailable or blocked
  }
}
