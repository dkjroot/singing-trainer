import {spellInKey} from './music.js';
export const midiFrequency = midi => 440 * 2 ** ((midi - 69) / 12);
export const frequencyMidi = hz => 69 + 12 * Math.log2(hz / 440);

export function makeExercise({mode, low, high, key}, random = Math.random) {
  if (mode === 'free') return [];
  if (!Number.isInteger(low) || !Number.isInteger(high) || low < 36 || high > 84 || low > high) {
    throw new Error('Choose a lowest note at or below the highest note.');
  }
  const pool = Array.from({length: high - low + 1}, (_, i) => low + i).filter(n => spellInKey(n, key));
  if (!pool.length) throw new Error('There are no notes in this key inside that range. Widen the range.');
  if (mode === 'scale') return [...pool, ...pool.slice(0, -1).reverse()];
  const phrase = [];
  for (let i = 0; i < 12; i++) {
    const available = pool.filter(n => n !== phrase.at(-1));
    const choices = available.length ? available : pool;
    phrase.push(choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))]);
  }
  return phrase;
}

// Time-based matching, independent of rendering rate. Gaps never earn hold time.
export class HoldGate {
  constructor() { this.reset(); }
  reset() { this.since = null; this.last = null; this.progress = 0; }
  update(midi, target, time, tolerance, duration) {
    if (!Number.isFinite(midi) || target == null || Math.abs(midi - target) * 100 > tolerance) {
      this.reset(); return false;
    }
    if (this.last === null || time - this.last > 150 || time < this.last) this.since = time;
    this.last = time;
    this.progress = Math.min(1, (time - this.since) / duration);
    if (this.progress >= 1) { this.reset(); return true; }
    return false;
  }
}
