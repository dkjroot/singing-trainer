// Adapted from piano-sight-reader static/core.js (Dave and contributors), GPL-3.0-only.
// Written identity is independent of sounding pitch. Future scores can supply
// e.g. {midi: 62, letter: 'C', accidental: 2, octave: 4} for C double sharp.
export const WHITE = [0, 2, 4, 5, 7, 9, 11];
export const KEYS = [
  ['C','C major / A minor',0], ['G','G major / E minor',1], ['D','D major / B minor',2],
  ['A','A major / F♯ minor',3], ['E','E major / C♯ minor',4], ['B','B major / G♯ minor',5],
  ['F#','F♯ major / D♯ minor',6], ['C#','C♯ major / A♯ minor',7],
  ['F','F major / D minor',-1], ['Bb','B♭ major / G minor',-2], ['Eb','E♭ major / C minor',-3],
  ['Ab','A♭ major / F minor',-4], ['Db','D♭ major / B♭ minor',-5], ['Gb','G♭ major / E♭ minor',-6], ['Cb','C♭ major / A♭ minor',-7]
].map(([id,label,fifths]) => ({id,label,fifths}));
export function keyAlterations(key = 'C') {
  const fifths = KEYS.find(k => k.id === key)?.fifths || 0;
  const result = Object.fromEntries([...'CDEFGAB'].map(letter => [letter,0]));
  for (const letter of (fifths > 0 ? 'FCGDAEB' : 'BEADGCF').slice(0,Math.abs(fifths))) result[letter] = Math.sign(fifths);
  return result;
}
export function spellInKey(midi, key = 'C') {
  const alterations = keyAlterations(key);
  for (const [letter, pitch] of Object.entries({C:0,D:2,E:4,F:5,G:7,A:9,B:11})) {
    const octave = (midi-pitch-alterations[letter])/12-1;
    if (Number.isInteger(octave)) return {midi,letter,octave,accidental:alterations[letter]};
  }
  return null;
}
export function spell(midi, flats = false) {
  const names = flats ? ['C', 'D', 'D', 'E', 'E', 'F', 'G', 'G', 'A', 'A', 'B', 'B'] : ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'];
  return {midi, letter: names[midi % 12], accidental: WHITE.includes(midi % 12) ? 0 : flats ? -1 : 1, octave: Math.floor(midi / 12) - 1};
}
export function noteName(note) {
  return `${note.letter}${({'-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪'})[note.accidental]}${note.octave}`;
}
export function staffStep(note) { return note.octave * 7 + 'CDEFGAB'.indexOf(note.letter); }
