/** Pure zero-dependency Web Audio API 8-bit chiptune & mystery-pack chime engine (100% CSP safe). */
import type { RarityCode, SpecialRoleCode } from './types';

let audioCtx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(next: boolean): void {
  enabled = next;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

function getCtx(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(
  freq: number,
  duration: number,
  options: { type?: OscillatorType; delay?: number; gain?: number; endFreq?: number } = {}
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + (options.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = options.type ?? 'square';
    osc.frequency.setValueAtTime(freq, now);
    if (options.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, options.endFreq), now + duration);
    }
    const peak = options.gain ?? 0.055;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore audio block
  }
}

export function playPixelClick(): void {
  playTone(620, 0.055, { type: 'square', gain: 0.032, endFreq: 860 });
}

export function playPackCharge(): void {
  playTone(220, 0.14, { type: 'triangle', delay: 0.0, gain: 0.05, endFreq: 340 });
  playTone(340, 0.16, { type: 'triangle', delay: 0.13, gain: 0.055, endFreq: 520 });
  playTone(520, 0.22, { type: 'sawtooth', delay: 0.28, gain: 0.045, endFreq: 880 });
}

export function playPackReveal(tier: RarityCode): void {
  if (tier === 'UR') {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.42 : 0.11, {
        type: idx % 2 === 0 ? 'square' : 'triangle',
        delay: idx * 0.075,
        gain: 0.055,
      });
    });
  } else if (tier === 'SSR') {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.36 : 0.1, {
        type: 'triangle',
        delay: idx * 0.08,
        gain: 0.06,
      });
    });
  } else if (tier === 'SR') {
    [440, 587.33, 880].forEach((n, idx) => {
      playTone(n, 0.16, { type: 'triangle', delay: idx * 0.085, gain: 0.05 });
    });
  } else {
    playTone(523.25, 0.12, { type: 'triangle', gain: 0.045 });
    playTone(659.25, 0.18, { type: 'triangle', delay: 0.09, gain: 0.045 });
  }
}

export function playPokeballSequence(): void {
  // Throw whoosh
  playTone(680, 0.16, { type: 'triangle', delay: 0.0, gain: 0.05, endFreq: 260 });
  // 3 iconic wobble boops
  playTone(280, 0.09, { type: 'square', delay: 0.32, gain: 0.038, endFreq: 350 });
  playTone(280, 0.09, { type: 'square', delay: 0.64, gain: 0.038, endFreq: 370 });
  playTone(300, 0.09, { type: 'square', delay: 0.96, gain: 0.04, endFreq: 390 });
  // Catch victory click & 4-note fanfare!
  const victory = [523.25, 659.25, 783.99, 1046.5];
  victory.forEach((n, i) => {
    playTone(n, i === 3 ? 0.34 : 0.1, {
      type: 'square',
      delay: 1.24 + i * 0.085,
      gain: 0.048,
    });
  });
}

export function playReleaseChime(): void {
  [659.25, 587.33, 493.88, 392.0].forEach((n, idx) => {
    playTone(n, 0.15, { type: 'triangle', delay: idx * 0.09, gain: 0.045 });
  });
}

export function playMaintenanceChime(): void {
  // Pokémon Center inspired 5-note heal/polish chime
  const notes = [587.33, 587.33, 587.33, 493.88, 783.99];
  const delays = [0.0, 0.14, 0.28, 0.42, 0.56];
  notes.forEach((n, i) => {
    playTone(n, i === 4 ? 0.36 : 0.11, { type: 'triangle', delay: delays[i], gain: 0.055 });
  });
}

export function playShutterSnap(): void {
  playTone(1180, 0.05, { type: 'square', gain: 0.04, endFreq: 1680 });
  playTone(880, 0.09, { type: 'triangle', delay: 0.06, gain: 0.045, endFreq: 1320 });
}

/** Exclusive Sovereign Role Fanfares for Founder / BigBro / Official Staff / Moderator cards! */
export function playSovereignFanfare(role: SpecialRoleCode): void {
  if (role === 'founder') {
    // Royal Genesis Trumpet Fanfare (C5 - E5 - G5 - C6 - G5 - E6!)
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.52 : 0.12, {
        type: idx % 2 === 0 ? 'sawtooth' : 'square',
        delay: idx * 0.075,
        gain: 0.055,
      });
    });
  } else if (role === 'bigbro') {
    // Sovereign BigBro Cosmic Chord Cascade
    const notes = [392.0, 523.25, 659.25, 783.99, 1174.66, 1567.98];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.48 : 0.11, {
        type: 'square',
        delay: idx * 0.08,
        gain: 0.052,
      });
    });
  } else if (role === 'official') {
    // Rainbow Prism Shimmer Arpeggio
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.42 : 0.1, {
        type: 'triangle',
        delay: idx * 0.065,
        gain: 0.06,
      });
    });
  } else {
    // Moderator Guardian Aegis Charge
    const notes = [440.0, 554.37, 659.25, 880.0, 1318.5];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.4 : 0.11, {
        type: idx === 4 ? 'square' : 'triangle',
        delay: idx * 0.075,
        gain: 0.052,
      });
    });
  }
}
