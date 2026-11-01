import {KEYS, noteName, spell} from './music.js';
import {makeExercise, HoldGate, midiFrequency, frequencyMidi} from './exercises.js';
import {PitchDetector} from './pitch.js';
import {Microphone, microphoneError} from './microphone.js';
import {PitchGraph, renderStaff, named} from './views.js';
const $ = id => document.getElementById(id);
const controls=['key','low','high','tolerance','duration','threshold','seconds'];
let mode='scale', phrase=[],index=0,cycle=1,listening=false,pending=false,referenceUntil=0,referenceContext=null,request=0;
const gate=new HoldGate(), detector=new PitchDetector(4096), graph=new PitchGraph($('graph'));
const mic=new Microphone(()=>stop('Microphone disconnected or interrupted. Start it again when ready.'));
for(const key of KEYS) $('key').add(new Option(key.label,key.id));
for(let n=36;n<=84;n++) for(const id of ['low','high']) $(id).add(new Option(noteName(spell(n)),n));
$('low').value='48';$('high').value='72';
try {
  const saved=JSON.parse(localStorage.getItem('singing-trainer')||'{}');
  for(const id of controls) if([...$(id).options].some(o=>o.value===String(saved[id]))) $(id).value=saved[id];
  if(['scale','random','free'].includes(saved.mode))mode=saved.mode;
  document.documentElement.dataset.theme=saved.theme==='dark'?'dark':'light';
} catch { /* Storage may be unavailable; practice still works. */ }
function save() {
  try {localStorage.setItem('singing-trainer',JSON.stringify({...Object.fromEntries(controls.map(id=>[id,$(id).value])),mode,theme:document.documentElement.dataset.theme}));}catch{}
}
function settings(){return {mode,low:+$('low').value,high:+$('high').value,key:$('key').value};}
function target(){return phrase[index]??null;}
function updateExercise() {
  $('exercise').hidden=mode==='free';
  $('exercise-title').textContent=mode==='random'?'A fresh set of notes':'Up and down';
  $('position').textContent=phrase.length?`${index+1} of ${phrase.length} · round ${cycle}`:'';
  $('target').textContent=target()===null?'—':named(target(),$('key').value);
  $('skip').disabled=$('reference').disabled=target()===null;
  renderStaff($('staff'),phrase,index,$('key').value);
  graph.target=target(); graph.draw();
  $('hold').value=0;
}
function rebuild() {
  gate.reset();index=0;cycle=1;
  try {phrase=makeExercise(settings());$('range-error').textContent='';}
  catch(error){phrase=[];$('range-error').textContent=error.message;}
  // Keep an invalid pair from producing an inverted/zero graph range.
  graph.low=Math.min(+$('low').value,+$('high').value)-2;
  graph.high=Math.max(+$('low').value,+$('high').value)+2;
  graph.key=$('key').value;
  graph.clear();updateExercise();
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
}
function advance(){gate.reset();index++;if(index>=phrase.length){index=0;cycle++;if(mode==='random')phrase=makeExercise(settings());}updateExercise();}
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>{mode=button.dataset.mode;rebuild();save();};
for(const id of controls) $(id).onchange=()=>{
  if(['key','low','high'].includes(id))rebuild();
  else if(id==='seconds'){graph.duration=+$(id).value*1000;graph.clear();$('seconds-label').textContent=`${$(id).value} seconds per sweep`;}
  else gate.reset();
  save();
};
function theme(){const dark=document.documentElement.dataset.theme==='dark';$('theme').setAttribute('aria-pressed',String(dark));graph.draw();}
$('theme').onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';theme();save();};
$('skip').onclick=()=>{if(phrase.length)advance();};
$('clear').onclick=()=>graph.clear();
$('freeze').onclick=()=>{graph.frozen=!graph.frozen;$('freeze').textContent=graph.frozen?'Resume trace':'Freeze trace';$('freeze').setAttribute('aria-pressed',String(graph.frozen));if(!graph.frozen)graph.clear();};
function stopReference(){referenceUntil=0;if(referenceContext){referenceContext.close().catch(()=>{});referenceContext=null;}}
$('reference').onclick=async()=>{
  if(target()===null)return;
  stopReference();gate.reset();
  const ctx=new AudioContext();referenceContext=ctx;
  // Ignore reference playback and a short tail in both trace and matching.
  referenceUntil=performance.now()+1200;
  try {
    await ctx.resume();if(referenceContext!==ctx)return;
    referenceUntil=performance.now()+1200;
    const oscillator=ctx.createOscillator(),gain=ctx.createGain();
    oscillator.type='sine';oscillator.frequency.value=midiFrequency(target());
    oscillator.connect(gain);gain.connect(ctx.destination);
    const now=ctx.currentTime;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.15,now+.025);gain.gain.setValueAtTime(.15,now+.5);gain.gain.exponentialRampToValueAtTime(.001,now+.8);
    oscillator.start(now);oscillator.stop(now+.85);
    oscillator.onended=()=>{if(referenceContext===ctx){ctx.close().catch(()=>{});referenceContext=null;}};
  }catch{$('feedback').textContent='The reference sound could not play.';stopReference();}
};
function stop(message='Microphone off') {
  request++;pending=false;listening=false;mic.stop();stopReference();gate.reset();
  $('listen').textContent='Start microphone';$('device').disabled=false;
  $('mic-status').textContent=message;$('sung').textContent='—';$('level').value=0;$('hold').value=0;
  $('feedback').textContent='Start the microphone when you’re ready.';
  if(!graph.frozen)graph.add(performance.now(),null);
}
async function devices(){
  try {
    const entries=await navigator.mediaDevices.enumerateDevices(),selected=$('device').value;
    $('device').replaceChildren(new Option('Default microphone',''));
    for(const d of entries.filter(d=>d.kind==='audioinput'&&d.deviceId!=='default'))$('device').add(new Option(d.label||'Microphone',d.deviceId));
    if([...$('device').options].some(o=>o.value===selected))$('device').value=selected;
  }catch{ /* Default input still works if enumeration is restricted. */ }
}
$('listen').onclick=async()=>{
  if(listening||pending){stop();return;}
  const revision=++request;pending=true;$('device').disabled=true;
  $('listen').textContent='Cancel microphone';$('mic-status').textContent='Waiting for microphone permission…';
  try {
    const ready=await mic.start($('device').value);
    if(revision!==request||!ready)return;
    pending=false;listening=true;$('listen').textContent='Stop microphone';$('mic-status').textContent='Listening · audio stays in this browser';
    gate.reset();graph.clear();await devices();
  }catch(error){if(revision===request){stop();$('mic-status').textContent=microphoneError(error);}}
};
$('device').onchange=()=>{gate.reset();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('Microphone off · tab left');});
window.addEventListener('pagehide',()=>stop());
navigator.mediaDevices?.addEventListener?.('devicechange',devices);
let last=0;
function frame(time){
  requestAnimationFrame(frame);
  if(!listening||time-last<33)return;
  last=time;
  const input=mic.read();if(!input)return;
  const result=detector.detect(input.samples,input.sampleRate,+$('threshold').value);
  const midi=result.frequency&&time>=referenceUntil?frequencyMidi(result.frequency):null;
  $('level').value=result.rms;
  graph.add(time,midi);
  $('sung').textContent=midi===null?'—':named(Math.round(midi),$('key').value);
  if(time<referenceUntil)$('feedback').textContent='Reference note · listening resumes in a moment';
  else if(midi===null)$('feedback').textContent=result.rms<+$('threshold').value?'Listening for your voice…':'No clear pitch · sing one sustained note';
  else {
    const cents=Math.round((midi-(target()??Math.round(midi)))*100);
    $('feedback').textContent=target()===null?`${Math.round(result.frequency)} Hz · ${cents>0?'+':''}${cents} cents from nearest note`:Math.abs(cents)<=+$('tolerance').value?'✓ In tune · hold steady':`${cents<0?'↑ Sing higher':'↓ Sing lower'} · ${Math.abs(cents)} cents ${cents<0?'flat':'sharp'}`;
  }
  if(gate.update(midi,target(),time,+$('tolerance').value,+$('duration').value))advance();
  $('hold').value=gate.progress;
}
graph.duration=+$('seconds').value*1000;$('seconds-label').textContent=`${$('seconds').value} seconds per sweep`;
rebuild();theme();requestAnimationFrame(frame);
