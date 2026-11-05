// Personal practice data contains note numbers only; microphone audio is never stored.
export const MIN_NOTE = 36, MAX_NOTE = 84, MAX_LINE_NOTES = 128;
export const REGISTERS = ['normal', 'falsetto'];
export const validNote = note => Number.isInteger(note) && note >= MIN_NOTE && note <= MAX_NOTE;
export function readPersonal(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const ranges = {};
  for (const register of REGISTERS) {
    const range = data.ranges?.[register];
    ranges[register] = {low: validNote(range?.low) ? range.low : null, high: validNote(range?.high) ? range.high : null};
    if (ranges[register].low !== null && ranges[register].high !== null && ranges[register].low > ranges[register].high) ranges[register] = {low:null, high:null};
  }
  const ids = new Set();
  const lines = (Array.isArray(data.lines) ? data.lines : []).filter(line => {
    if (!line || typeof line.id !== 'string' || !line.id || ids.has(line.id) || typeof line.name !== 'string' || !line.name.trim() || line.name.length > 80 || !Array.isArray(line.notes) || !line.notes.length || line.notes.length > MAX_LINE_NOTES || !line.notes.every(validNote)) return false;
    ids.add(line.id); return true;
  }).slice(0,100).map(line => ({id:line.id, name:line.name.trim(), notes:[...line.notes]}));
  return {ranges, lines};
}

// A pitch must stay near one semitone for 350 ms (and at least 8 frames).
// Gaps, glides and isolated octave errors cannot become an endpoint.
export class RangeCapture {
  constructor() { this.resetRun(); this.notes = new Set(); }
  resetRun() { this.note = null; this.since = null; this.last = null; this.frames = 0; }
  add(midi, time) {
    const note = Math.round(midi);
    if (!Number.isFinite(midi) || !validNote(note) || Math.abs(midi-note) > .35) { this.resetRun(); return; }
    if (note !== this.note || this.last === null || time-this.last > 150 || time < this.last) {
      this.note=note; this.since=time; this.frames=0;
    }
    this.last=time; this.frames++;
    if (time-this.since >= 350 && this.frames >= 8) this.notes.add(note);
  }
  endpoint(side) { return this.notes.size ? Math[side === 'low' ? 'min' : 'max'](...this.notes) : null; }
}
