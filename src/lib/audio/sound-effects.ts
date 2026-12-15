// Pure Web Audio API synthesized card-table sound effects (100% offline, zero external assets)

const MUTE_STORAGE_KEY = "bhabhi_thulla_muted";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage quota errors
  }
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainPeak = 0.14,
  delaySec = 0,
  endFreq?: number
) {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      now + durationSec
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

function playNoiseBurst(durationSec: number, filterFreq: number, gainPeak = 0.12, delaySec = 0) {
  if (isSoundMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.35));
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(filterFreq, now);
  filter.Q.setValueAtTime(1.4, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(now);
}

/** Crisp physical card flick + felt thud */
export function playCardSnap(): void {
  playNoiseBurst(0.065, 1800, 0.18);
  playTone(155, 0.075, "triangle", 0.14, 0, 75);
}

/** Soft shuffle / card sweep to waste pile */
export function playWasteSweep(): void {
  playNoiseBurst(0.14, 1200, 0.1, 0);
  playNoiseBurst(0.12, 1600, 0.08, 0.07);
  playTone(440, 0.12, "sine", 0.06, 0.04, 620);
}

/** Dramatic Thulla alert */
export function playThullaAlert(): void {
  playTone(220, 0.16, "sawtooth", 0.11, 0, 150);
  playTone(165, 0.28, "sawtooth", 0.13, 0.14, 110);
  playNoiseBurst(0.12, 600, 0.16, 0);
}

/** Bright ascending chime when a player goes Safe or transfer completes */
export function playSafeFanfare(): void {
  playTone(523.25, 0.13, "triangle", 0.12, 0);
  playTone(659.25, 0.13, "triangle", 0.12, 0.09);
  playTone(783.99, 0.24, "triangle", 0.14, 0.18);
}

/** Gentle turn / round start chime */
export function playTurnChime(): void {
  playTone(587.33, 0.11, "sine", 0.08, 0);
  playTone(880, 0.16, "sine", 0.07, 0.07);
}

/** Celebratory end-game fanfare */
export function playGameOverFanfare(): void {
  playTone(523.25, 0.14, "triangle", 0.13, 0);
  playTone(659.25, 0.14, "triangle", 0.13, 0.11);
  playTone(783.99, 0.14, "triangle", 0.13, 0.22);
  playTone(1046.5, 0.38, "triangle", 0.16, 0.33);
}

/** Subtle UI tap */
export function playButtonTap(): void {
  playTone(640, 0.035, "sine", 0.04, 0, 480);
}
