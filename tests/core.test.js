import test from 'node:test';
import assert from 'node:assert/strict';
import {KEYS, spellInKey, noteName} from '../static/music.js';
import {makeExercise, HoldGate, midiFrequency, frequencyMidi} from '../static/exercises.js';
import {PitchDetector} from '../static/pitch.js';
const settings={mode:'scale',low:60,high:72,key:'C'};
test('scales ascend and descend inside endpoints without repeating the top',()=>{
  assert.deepEqual(makeExercise(settings),[60,62,64,65,67,69,71,72,71,69,67,65,64,62,60]);
});
test('all signatures preserve sounding pitch, written spelling and range',()=>{
  for(const {id} of KEYS){
    const phrase=makeExercise({...settings,low:48,high:76,key:id});
    assert.ok(phrase.length);
    for(const midi of phrase){assert.ok(midi>=48&&midi<=76);assert.ok(spellInKey(midi,id));}
  }
  assert.equal(noteName(spellInKey(60,'C#')),'B♯3');
  assert.equal(noteName(spellInKey(59,'Cb')),'C♭4');
});
test('random notes stay in key and do not repeat immediately',()=>{
  const phrase=makeExercise({...settings,mode:'random'},()=>0);
  assert.equal(phrase.length,12);
  phrase.forEach((n,i)=>{assert.ok(spellInKey(n,'C'));if(i)assert.notEqual(n,phrase[i-1]);});
});
test('single-note ranges work, invalid and empty ranges report errors',()=>{
  assert.deepEqual(makeExercise({...settings,low:60,high:60}),[60]);
  assert.equal(makeExercise({...settings,low:60,high:60,mode:'random'}).length,12);
  assert.throws(()=>makeExercise({...settings,low:72,high:60}));
  assert.throws(()=>makeExercise({...settings,low:61,high:61}));
  assert.deepEqual(makeExercise({...settings,mode:'free'}),[]);
});
test('hold gate needs continuous accurate pitch; gaps, silence and drift reset credit',()=>{
  const g=new HoldGate();
  assert.equal(g.update(60,60,0,25,300),false);
  assert.equal(g.update(60.2,60,100,25,300),false);
  assert.equal(g.update(60.2,60,200,25,300),false);
  assert.equal(g.update(60,60,300,25,300),true);
  g.update(60,60,400,25,300);g.update(null,60,500,25,300);
  assert.equal(g.update(60,60,600,25,300),false);
  assert.equal(g.update(60,60,900,25,300),false);
  assert.equal(g.progress,0);
  g.update(60.5,60,950,25,300);assert.equal(g.progress,0);
  assert.equal(g.update(60,null,1000,25,300),false);
});
function wave(hz,rate=48000,harmonics=[1]){
  return Float32Array.from({length:4096},(_,i)=>harmonics.reduce((v,a,j)=>v+a*Math.sin(2*Math.PI*hz*(j+1)*i/rate),0)*.15);
}
test('pitch detection across vocal range and common sample rates stays within 5 cents',()=>{
  const d=new PitchDetector(4096);
  for(const rate of [44100,48000])for(const midi of [36,43,48,60,69,72,84,96]){
    const result=d.detect(wave(midiFrequency(midi),rate),rate);
    assert.ok(result.frequency,`no pitch at ${midi}/${rate}`);
    assert.ok(Math.abs(frequencyMidi(result.frequency)-midi)*100<5,`${midi}: ${result.frequency}`);
  }
});
test('harmonic-rich voice retains fundamental even with louder second harmonic',()=>{
  const d=new PitchDetector(4096);
  for(const midi of [43,55,60,69,77]){
    const result=d.detect(wave(midiFrequency(midi),48000,[.5,1,.3,.15]),48000);
    assert.ok(Math.abs(frequencyMidi(result.frequency)-midi)*100<5,`${midi}: ${result.frequency}`);
  }
});
test('silence, DC, low volume and deterministic noise do not invent notes',()=>{
  const d=new PitchDetector(4096);
  assert.equal(d.detect(new Float32Array(4096),48000).frequency,null);
  assert.equal(d.detect(new Float32Array(4096).fill(.2),48000).frequency,null);
  assert.equal(d.detect(wave(440).map(v=>v*.001),48000).frequency,null);
  let seed=9;const noise=Float32Array.from({length:4096},()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32-.5;});
  assert.equal(d.detect(noise,48000).frequency,null);
});
