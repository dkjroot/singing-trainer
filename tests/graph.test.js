import test from 'node:test';
import assert from 'node:assert/strict';
import {PitchGraph} from '../static/views.js';
function graph() {
  const calls=[];
  const ctx=new Proxy({}, {get:(_,method)=>(...args)=>calls.push([method,...args]),set:()=>true});
  globalThis.ResizeObserver=class{observe(){}};
  globalThis.window={devicePixelRatio:1};
  globalThis.document={documentElement:{}};
  globalThis.getComputedStyle=()=>({getPropertyValue:()=> '#000'});
  const canvas={width:600,height:330,getBoundingClientRect:()=>({width:600,height:330}),getContext:()=>ctx};
  return {view:new PitchGraph(canvas),calls};
}
test('trace draws one current dot, and silence removes it without joining the gap',()=>{
  const {view,calls}=graph();
  view.add(0,60);view.add(40,60.1);view.add(80,null);
  calls.length=0;view.draw();assert.equal(calls.filter(c=>c[0]==='arc').length,0);
  view.add(120,60);calls.length=0;view.draw();
  assert.equal(calls.filter(c=>c[0]==='arc').length,1);
  const start=calls.findIndex(c=>c[0]==='save');
  const trail=calls.slice(start);
  assert.equal(trail.filter(c=>c[0]==='moveTo').length,2);
  assert.equal(trail.filter(c=>c[0]==='lineTo').length,1);
});
test('trace freezes, starts another sweep at the edge and remains bounded',()=>{
  const {view}=graph();view.duration=1000;
  view.add(50,60);view.frozen=true;view.add(90,62);
  assert.equal(view.points.length,1);
  view.frozen=false;view.add(1050,64);
  assert.deepEqual(view.points,[{time:0,midi:64}]);
  view.duration=100000;
  for(let i=0;i<1700;i++)view.add(1100+i,60);
  assert.equal(view.points.length,1600);
  view.clear();assert.equal(view.start,null);assert.deepEqual(view.points,[]);
});
test('chromatic bands and textual markers follow the chosen key',()=>{
  const {view,calls}=graph();view.low=60;view.high=71;view.key='C';view.draw();
  assert.equal(calls.filter(c=>c[0]==='fillRect').length,6); // background + five chromatic bands
  assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]==='F♯4 ×'));
  calls.length=0;view.key='G';view.draw();
  assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]==='F4 ×'));
  assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]==='F♯4'));
  calls.length=0;view.key='Bb';view.draw();
  assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]==='B♭4'));
});
