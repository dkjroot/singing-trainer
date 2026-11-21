import {RangeCapture, readPersonal, MAX_LINE_NOTES} from './personal.js';
import {KEYS, noteName, spell} from './music.js';
import {makeExercise, HoldGate, midiFrequency, frequencyMidi} from './exercises.js';
import {PitchDetector} from './pitch.js';
import {Microphone, microphoneError} from './microphone.js';
import {PitchGraph, renderStaff, named} from './views.js';
const $ = id => document.getElementById(id);
const controls=['key','low','high','tolerance','duration','threshold','seconds'];
let personal=readPersonal(null), draft=[], selectedLine='', recording=false, dirty=false, capture=null;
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
try { personal=readPersonal(JSON.parse(localStorage.getItem('singing-trainer-personal')||'{}')); } catch {}
function save() {
  try {localStorage.setItem('singing-trainer',JSON.stringify({...Object.fromEntries(controls.map(id=>[id,$(id).value])),mode,theme:document.documentElement.dataset.theme}));}catch{}
}
function settings(){return {mode,low:+$('low').value,high:+$('high').value,key:$('key').value};}
function target(){return capture?null:phrase[index]??null;}
function updateExercise() {
  $('exercise').hidden=mode==='free'||!!capture;
  $('exercise-title').textContent=mode==='line'?($('line-name').value.trim()||'Your vocal line'):mode==='random'?'A fresh set of notes':'Up and down';
  $('position').textContent=phrase.length?`${index+1} of ${phrase.length} · round ${cycle}`:'';
  $('target').textContent=target()===null?'—':named(target(),$('key').value);
  $('skip').disabled=$('reference').disabled=target()===null;
  renderStaff($('staff'),phrase,index,$('key').value);
  graph.target=capture?null:target(); graph.draw();
  $('hold').value=0;
}
function rebuild() {
  gate.reset();index=0;cycle=1;
  try {phrase=mode==='line'?[...draft]:makeExercise(settings());$('range-error').textContent='';}
  catch(error){phrase=[];$('range-error').textContent=error.message;}
  // Keep an invalid pair from producing an inverted/zero graph range.
  graph.low=Math.min(+$('low').value,+$('high').value,...(mode==='line'?phrase:[]))-2;
  graph.high=Math.max(+$('low').value,+$('high').value,...(mode==='line'?phrase:[]))+2;
  if(mode==='line'&&!phrase.length)$('range-error').textContent='Enter or recall a vocal line to practise.';
  if(mode==='line'&&phrase.some(n=>n<+$('low').value||n>+$('high').value))$('range-error').textContent='This line includes notes outside your practice range. Its original notes are kept; choose a comfortable line.';
  if(capture){graph.low=34;graph.high=86;}
  $('graph-key').textContent=`${KEYS.find(k=>k.id===$('key').value).label} · shaded bands and × labels mark chromatic notes outside this key.`;
  graph.key=$('key').value;
  graph.clear();updateExercise();
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  positionModePill();
}
function positionPill(container, pill, activeButton) {
  if (!container || !pill || !activeButton || activeButton.hidden) return;
  const width = activeButton.offsetWidth, height = activeButton.offsetHeight;
  if (!width || !height) return;
  container.dataset.pillReady = 'true';
  pill.style.width = `${width}px`;
  pill.style.height = `${height}px`;
  pill.style.transform = `translate3d(${activeButton.offsetLeft}px, ${activeButton.offsetTop}px, 0)`;
}
function positionModePill() {
  positionPill(document.querySelector('.modes'), $('mode-pill'), document.querySelector(`[data-mode="${mode}"]`));
}
let activeStudioTab = 'practice';
const studioTabs = [...document.querySelectorAll('#studio-tabs [role="tab"]')];
const studioPanels = [...document.querySelectorAll('.studio-panel[role="tabpanel"]')];
function positionStudioPill() {
  positionPill($('studio-tabs'), $('studio-tab-pill'), studioTabs.find(tab => tab.dataset.tab === activeStudioTab));
}
function switchStudioTab(tabId, focusTab = false) {
  const targetTab = studioTabs.find(tab => tab.dataset.tab === tabId && !tab.hidden);
  if (!targetTab) return;
  activeStudioTab = tabId;
  for (const tab of studioTabs) {
    const active = tab === targetTab;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  for (const panel of studioPanels) panel.hidden = panel.dataset.panel !== tabId;
  positionStudioPill();
  if (focusTab) targetTab.focus();
}
for (const tab of studioTabs) {
  tab.addEventListener('click', () => switchStudioTab(tab.dataset.tab));
  tab.addEventListener('keydown', event => {
    const visible = studioTabs.filter(item => !item.hidden);
    const idx = visible.indexOf(tab);
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % visible.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + visible.length) % visible.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = visible.length - 1;
    if (nextIdx < 0) return;
    event.preventDefault();
    switchStudioTab(visible[nextIdx].dataset.tab, true);
  });
}
window.addEventListener('resize', () => { positionModePill(); positionStudioPill(); });
document.querySelector('.header-help')?.addEventListener('click', () => { $('help').open = true; });
function advance(){gate.reset();index++;if(index>=phrase.length){index=0;cycle++;if(mode==='random')phrase=makeExercise(settings());}updateExercise();}
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>{mode=button.dataset.mode;if(mode==='line')switchStudioTab('lines');rebuild();save();};
for(const id of controls) $(id).onchange=()=>{
  if(['key','low','high'].includes(id)){rebuild();if(id==='key'){renderPiano();renderDraft();renderRanges();}}
  else if(id==='seconds'){graph.duration=+$(id).value*1000;graph.clear();$('seconds-label').textContent=`${$(id).value} seconds per sweep`;}
  else gate.reset();
  save();
};
function theme(){
  const dark=document.documentElement.dataset.theme==='dark';
  $('theme').setAttribute('aria-pressed',String(dark));
  $('theme').textContent=dark?'Light mode':'Dark mode';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#141310':'#ece3d1');
  graph.draw();
}
$('theme').onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';theme();save();};
$('skip').onclick=()=>{if(phrase.length)advance();};
$('clear').onclick=()=>graph.clear();
$('freeze').onclick=()=>{graph.frozen=!graph.frozen;$('freeze').textContent=graph.frozen?'Resume trace':'Freeze trace';$('freeze').setAttribute('aria-pressed',String(graph.frozen));if(!graph.frozen)graph.clear();};
function stopReference(){referenceUntil=0;if(referenceContext){referenceContext.close().catch(()=>{});referenceContext=null;}}
async function playNote(note){
  if(note===null||capture)return;
  stopReference();gate.reset();
  // Ignore reference playback and a short tail in both trace and matching.
  referenceUntil=performance.now()+1200;
  try {
    const ctx=new AudioContext();referenceContext=ctx;
    await ctx.resume();if(referenceContext!==ctx)return;
    referenceUntil=performance.now()+1200;
    const oscillator=ctx.createOscillator(),gain=ctx.createGain();
    oscillator.type='sine';oscillator.frequency.value=midiFrequency(note);
    oscillator.connect(gain);gain.connect(ctx.destination);
    const now=ctx.currentTime;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.15,now+.025);gain.gain.setValueAtTime(.15,now+.5);gain.gain.exponentialRampToValueAtTime(.001,now+.8);
    oscillator.start(now);oscillator.stop(now+.85);
    oscillator.onended=()=>{if(referenceContext===ctx){ctx.close().catch(()=>{});referenceContext=null;}};
  }catch{$('feedback').textContent='The reference sound could not play.';stopReference();}
}
$('reference').onclick=()=>playNote(target());
const connectionEl = document.querySelector('.connection');
const readoutEl = $('pitch-readout');
let lastVoiceState = false, lastReadoutState = 'idle';
function syncConnection({isPending = false, isListening = false, hasVoice = false}) {
  if (connectionEl) {
    connectionEl.classList.toggle('is-pending', isPending);
    connectionEl.classList.toggle('is-listening', isListening);
    connectionEl.classList.toggle('is-voice', hasVoice);
  }
  lastVoiceState = hasVoice;
}
function setReadoutState(state) {
  if (readoutEl && lastReadoutState !== state) {
    lastReadoutState = state;
    readoutEl.dataset.state = state;
  }
}
function stop(message='Microphone off') {
  if(capture)finishCapture('Measurement cancelled. Your saved range has not changed.',false,false);
  request++;pending=false;listening=false;mic.stop();stopReference();gate.reset();
  syncConnection({isPending:false,isListening:false,hasVoice:false});
  setReadoutState('idle');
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
async function startListening(){
  if(listening)return true;
  const revision=++request;pending=true;$('device').disabled=true;
  syncConnection({isPending:true,isListening:false,hasVoice:false});
  $('listen').textContent='Cancel microphone';$('mic-status').textContent='Waiting for microphone permission…';
  try {
    const ready=await mic.start($('device').value);
    if(revision!==request||!ready)return false;
    pending=false;listening=true;$('listen').textContent='Stop microphone';$('mic-status').textContent='Listening · audio stays in this browser';
    syncConnection({isPending:false,isListening:true,hasVoice:false});
    gate.reset();graph.clear();await devices();return revision===request&&listening;
  }catch(error){if(revision===request){stop();$('mic-status').textContent=microphoneError(error);}}
}
$('listen').onclick=()=>{if(listening||pending)stop();else startListening();};
$('device').onchange=()=>{gate.reset();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('Microphone off · tab left');});
window.addEventListener('pagehide',()=>stop());
navigator.mediaDevices?.addEventListener?.('devicechange',devices);
function persistPersonal(next, status) {
  try {localStorage.setItem('singing-trainer-personal',JSON.stringify(next));personal=next;return true;}
  catch {$(status).textContent='Could not save in this browser. Your previous saved data is unchanged. Check browser storage settings.';return false;}
}
function renderRanges() {
  const range=personal.ranges[$('register').value];
  $('profile-range').textContent=`Low: ${range.low===null?'not set':named(range.low,$('key').value)} · High: ${range.high===null?'not set':named(range.high,$('key').value)}`;
  $('apply-range').disabled=!!capture||range.low===null||range.high===null;
  const a=personal.ranges.normal,b=personal.ranges.falsetto;
  let comparison='Measure both ends of each range to compare them.';
  if([a.low,a.high,b.low,b.high].every(n=>n!==null)) {
    const lo=Math.max(a.low,b.low),hi=Math.min(a.high,b.high);
    if(lo<=hi)comparison=`Measured overlap: ${named(lo,$('key').value)} to ${named(hi,$('key').value)} (${hi-lo+1} shared notes).`;
    else {
      const lower=a.high<b.low?a:b,upper=lower===a?b:a,gap=upper.low-lower.high-1;
      comparison=gap?`Measured gap: ${gap} ${gap===1?'note':'notes'} between ${named(lower.high,$('key').value)} and ${named(upper.low,$('key').value)}. Practise each range separately.`:'The measured ranges are adjacent, with no shared notes. Practise each range separately.';
    }
    comparison+=' These endpoints do not assess how easily you can move between registers.';
  }
  $('range-comparison').textContent=comparison;
}
$('register').onchange=()=>{renderRanges();$('capture-status').textContent='Set the low and high notes for this voice separately.';};
$('apply-range').onclick=()=>{
  const range=personal.ranges[$('register').value];
  if(capture||range.low===null||range.high===null)return;
  $('low').value=range.low;$('high').value=range.high;rebuild();save();
  $('capture-status').textContent='Range applied to practice. Scales and random notes stay within these limits; vocal lines keep their original notes.';
};
async function beginCapture(side) {
  if(capture||pending)return;
  const session={side,register:$('register').value,started:null,collector:new RangeCapture(),ownsMic:!listening,wasFrozen:graph.frozen};
  capture=session;graph.frozen=false;$('freeze').disabled=true;recording=false;
  document.querySelectorAll('.piano-key').forEach(button=>button.disabled=true);renderDraft();stopReference();gate.reset();
  for(const id of ['capture-low','capture-high','register','reference','record-notes'])$(id).disabled=true;
  $('capture-cancel').hidden=false;$('capture-progress').hidden=false;$('capture-progress').value=0;
  $('capture-status').textContent='Preparing microphone…';renderRanges();rebuild();
  const ready=listening||await startListening();
  if(capture!==session)return;
  if(!ready){finishCapture('Could not start measurement. Check microphone access and try again.',false);return;}
  session.started=performance.now();
  $('capture-status').textContent=`Sing comfortable ${side==='low'?'low':'high'} notes · 8 seconds remaining. Hold each note steadily.`;
}
function finishCapture(message, commit=true, release=true) {
  const session=capture;if(!session)return;capture=null;graph.frozen=session.wasFrozen;$('freeze').disabled=false;
  document.querySelectorAll('.piano-key').forEach(button=>button.disabled=false);
  if(commit) {
    const note=session.collector.endpoint(session.side),range=personal.ranges[session.register];
    const nextRange={...range,[session.side]:note};
    if(note===null)message='No steady notes found between C2 and C6. Your saved range has not changed. Try holding each note for half a second.';
    else if(nextRange.low!==null&&nextRange.high!==null&&nextRange.low>nextRange.high)message='That would put the low note above the high note. Your saved range has not changed. Measure the other end first.';
    else {
      const next={...personal,ranges:{...personal.ranges,[session.register]:nextRange}};
      if(persistPersonal(next,'capture-status'))message=`Saved ${session.side} note: ${named(note,$('key').value)}. ${nextRange.low===null||nextRange.high===null?'Measure the other end next.':'Use this range for practice when ready.'}`;
      else message=$('capture-status').textContent;
    }
  }
  for(const id of ['capture-low','capture-high','register','record-notes'])$(id).disabled=false;
  $('capture-cancel').hidden=true;$('capture-progress').hidden=true;
  if(release&&session.ownsMic)stop();
  gate.reset();rebuild();renderRanges();$('capture-status').textContent=message;
}
function tickCapture(time) {
  if(!capture||capture.started===null)return;
  const elapsed=(time-capture.started)/1000;
  $('capture-progress').value=Math.min(8,elapsed);
  if(elapsed>=8){finishCapture();return;}
  $('capture-status').textContent=`Sing comfortable ${capture.side==='low'?'low':'high'} notes · ${Math.ceil(8-elapsed)} seconds remaining. ${capture.collector.notes.size} steady notes found.`;
}
$('capture-low').onclick=()=>beginCapture('low');$('capture-high').onclick=()=>beginCapture('high');
$('capture-cancel').onclick=()=>finishCapture('Measurement cancelled. Your saved range has not changed.',false);

function renderPiano() {
  const base=(+$('piano-octave').value+1)*12;
  $('piano').replaceChildren();let white=0;
  for(let n=base;n<=base+24;n++) {
    const black=[1,3,6,8,10].includes(n%12),button=document.createElement('button');
    button.type='button';button.disabled=!!capture;button.className=black?'piano-key black':'piano-key white';
    button.style.left=`${(black?white-.31:white)*100/15}%`;button.style.width=`${(black ? .62 : 1)*100/15}%`;
    if(!black)white++;
    button.textContent=named(n,$('key').value);button.setAttribute('aria-label',`Play ${named(n,$('key').value)}`);
    button.onclick=()=>{
      if(capture)return;
      playNote(n);
      if(recording) {
        if(draft.length>=MAX_LINE_NOTES){$('line-status').textContent=`A line can contain up to ${MAX_LINE_NOTES} notes. Save this one and start another.`;return;}
        draft.push(n);dirty=true;renderDraft();if(mode==='line')rebuild();
        $('line-status').textContent=`Added ${named(n,$('key').value)} · ${draft.length} notes. Changes are not saved yet.`;
      }
    };
    $('piano').append(button);
  }
}
function renderLines() {
  $('saved-line').replaceChildren(new Option('New line',''));
  for(const line of personal.lines)$('saved-line').add(new Option(line.name,line.id));
  $('saved-line').value=selectedLine;$('delete-line').disabled=!selectedLine;
}
function renderDraft() {
  $('line-notes').textContent=draft.length?draft.map(n=>named(n,$('key').value)).join(' · '):'No notes yet.';
  $('record-notes').setAttribute('aria-pressed',String(recording));$('record-notes').textContent=recording?'Finish entering notes':'Record notes';
  $('undo-note').disabled=$('clear-line').disabled=!draft.length;
  $('save-line').disabled=$('practice-line').disabled=!draft.length;
}
function discardDraft() {return !dirty||confirm('Discard the unsaved changes to this vocal line?');}
$('piano-octave').onchange=renderPiano;
$('record-notes').onclick=()=>{recording=!recording;renderDraft();$('line-status').textContent=recording?'Recording notes from piano taps. Each tap adds a note.':'Note entry stopped. Save your line to keep it.';};
$('undo-note').onclick=()=>{draft.pop();dirty=true;renderDraft();if(mode==='line')rebuild();$('line-status').textContent='Last note removed. Changes are not saved yet.';};
$('clear-line').onclick=()=>{if(draft.length&&!confirm('Clear all notes from this draft? The saved line stays until you save again.'))return;draft=[];dirty=true;renderDraft();if(mode==='line')rebuild();$('line-status').textContent='Notes cleared. Changes are not saved yet.';};
$('line-name').oninput=()=>{dirty=true;if(mode==='line')updateExercise();$('line-status').textContent='Name changed. Save your line to keep it.';};
$('new-line').onclick=()=>{
  if(!discardDraft())return;
  selectedLine='';draft=[];dirty=false;recording=false;$('line-name').value='';renderLines();renderDraft();if(mode==='line')rebuild();
  $('line-status').textContent='New line. Turn on Record notes and tap the piano.';
};
$('saved-line').onchange=()=>{
  const id=$('saved-line').value;
  if(!discardDraft()){$('saved-line').value=selectedLine;return;}
  const line=personal.lines.find(line=>line.id===id);
  selectedLine=id;draft=line?[...line.notes]:[];$('line-name').value=line?.name||'';dirty=false;recording=false;
  renderLines();renderDraft();if(mode==='line')rebuild();
  $('line-status').textContent=line?`Loaded “${line.name}”. Practise it or edit its notes and save.`:'New line.';
};
$('save-line').onclick=()=>{
  const name=$('line-name').value.trim();
  if(!name){$('line-status').textContent='Give your line a name before saving.';$('line-name').focus();return;}
  if(!draft.length)return;
  if(!selectedLine&&personal.lines.length>=100){$('line-status').textContent='You have 100 saved lines. Delete a line before adding another.';return;}
  const id=selectedLine||crypto.randomUUID(),line={id,name,notes:[...draft]};
  const lines=selectedLine?personal.lines.map(old=>old.id===id?line:old):[...personal.lines,line];
  if(!persistPersonal({...personal,lines},'line-status'))return;
  selectedLine=id;dirty=false;renderLines();$('line-status').textContent=`Saved “${name}” in this browser.`;
};
$('delete-line').onclick=()=>{
  const line=personal.lines.find(line=>line.id===selectedLine);
  if(!line||!confirm(`Delete “${line.name}” from this browser?`))return;
  if(!persistPersonal({...personal,lines:personal.lines.filter(old=>old.id!==line.id)},'line-status'))return;
  selectedLine='';dirty=!!draft.length;renderLines();$('line-status').textContent='Saved line deleted. Its notes are still in the editor if you want to save a new copy.';
};
$('practice-line').onclick=()=>{
  if(!draft.length)return;
  recording=false;mode='line';renderDraft();rebuild();save();
  $('line-status').textContent=dirty?'Practising your draft. Save it to keep it for next time.':'Practising this line. Hold each note to move on; it repeats at the end.';
  $('exercise').scrollIntoView({behavior:'smooth',block:'nearest'});
};

let last=0;
function frame(time){
  requestAnimationFrame(frame);
  tickCapture(time);
  if(!listening||time-last<33)return;
  last=time;
  const input=mic.read();if(!input)return;
  const result=detector.detect(input.samples,input.sampleRate,+$('threshold').value);
  const midi=result.frequency&&time>=referenceUntil?frequencyMidi(result.frequency):null;
  $('level').value=result.rms;
  graph.add(time,midi);
  $('sung').textContent=midi===null?'—':named(Math.round(midi),$('key').value);
  const hasVoice=midi!==null;
  if(connectionEl && hasVoice!==lastVoiceState){lastVoiceState=hasVoice;connectionEl.classList.toggle('is-voice',hasVoice);}
  if(time<referenceUntil){$('feedback').textContent='Reference note · listening resumes in a moment';setReadoutState('idle');}
  else if(midi===null){$('feedback').textContent=result.rms<+$('threshold').value?'Listening for your voice…':'No clear pitch · sing one sustained note';setReadoutState('idle');}
  else {
    const cents=Math.round((midi-(target()??Math.round(midi)))*100);
    const inTune=target()!==null&&Math.abs(cents)<=+$('tolerance').value;
    setReadoutState(target()===null?'active':inTune?'in-tune':'adjust');
    $('feedback').textContent=target()===null?`${Math.round(result.frequency)} Hz · ${cents>0?'+':''}${cents} cents from nearest note`:inTune?'✓ In tune · hold steady':`${cents<0?'↑ Sing higher':'↓ Sing lower'} · ${Math.abs(cents)} cents ${cents<0?'flat':'sharp'}`;
  }
  if(capture&&capture.started!==null)capture.collector.add(midi,time);
  if(!capture&&gate.update(midi,target(),time,+$('tolerance').value,+$('duration').value))advance();
  $('hold').value=gate.progress;
}
graph.duration=+$('seconds').value*1000;$('seconds-label').textContent=`${$('seconds').value} seconds per sweep`;
renderLines();renderPiano();renderDraft();renderRanges();
rebuild();theme();requestAnimationFrame(()=>{positionModePill();positionStudioPill();});requestAnimationFrame(frame);
