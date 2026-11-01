// YIN-style cumulative mean normalized difference. Working arrays are reused.
// Choose the first strong periodic minimum instead of the strongest overtone.
export class PitchDetector {
  constructor(size = 2048) { this.difference = new Float32Array(size / 2); }
  detect(input, sampleRate, floor = 0.008) {
    const half = input.length >> 1;
    if (this.difference.length !== half) this.difference = new Float32Array(half);
    let mean = 0;
    for (const value of input) mean += value;
    mean /= input.length;
    let energy = 0;
    for (const value of input) energy += (value - mean) ** 2;
    const rms = Math.sqrt(energy / input.length);
    if (rms < floor) return {frequency: null, rms, confidence: 0};
    const min = Math.max(2, Math.floor(sampleRate / 2100));
    const max = Math.min(half - 2, Math.ceil(sampleRate / 60));
    const d = this.difference;
    let running = 0;
    d[0] = 1;
    for (let tau = 1; tau <= max + 1; tau++) {
      let sum = 0;
      for (let i = 0; i < half; i++) sum += (input[i] - input[i + tau]) ** 2;
      running += sum;
      d[tau] = running ? sum * tau / running : 1;
    }
    for (let tau = min; tau <= max; tau++) {
      if (d[tau] > 0.15) continue;
      while (tau < max && d[tau + 1] < d[tau]) tau++;
      const a = d[tau - 1], b = d[tau], c = d[tau + 1];
      const denominator = a - 2 * b + c;
      const offset = denominator ? Math.max(-1, Math.min(1, (a - c) / (2 * denominator))) : 0;
      const frequency = sampleRate / (tau + offset);
      if (frequency < 65 || frequency > 2100) break;
      return {frequency, rms, confidence: 1 - b};
    }
    return {frequency: null, rms, confidence: 0};
  }
}
