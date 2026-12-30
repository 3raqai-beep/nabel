let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext})
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType,
  gainPeak: number,
  delaySec = 0,
  endFreq?: number,
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, endFreq),
      start + durationSec,
    );
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(gainPeak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export type ChessSoundKind = 'move' | 'capture' | 'castle' | 'check' | 'end';

export function playChessSound(kind: ChessSoundKind, enabled: boolean) {
  if (!enabled) return;

  try {
    switch (kind) {
      case 'move':
        playTone(230, 0.07, 'triangle', 0.14, 0, 115);
        break;
      case 'capture':
        playTone(320, 0.09, 'sawtooth', 0.14, 0, 95);
        playTone(140, 0.06, 'sine', 0.1, 0.015, 70);
        break;
      case 'castle':
        playTone(240, 0.065, 'triangle', 0.13, 0, 130);
        playTone(290, 0.07, 'triangle', 0.13, 0.08, 150);
        break;
      case 'check':
        playTone(540, 0.11, 'sine', 0.13, 0, 480);
        playTone(680, 0.12, 'triangle', 0.1, 0.06, 620);
        break;
      case 'end':
        playTone(440, 0.14, 'triangle', 0.12, 0);
        playTone(554.37, 0.16, 'triangle', 0.12, 0.1);
        playTone(659.25, 0.28, 'sine', 0.13, 0.2);
        break;
    }
  } catch {
    // Audio playback is optional; ignore browser restriction errors
  }
}
