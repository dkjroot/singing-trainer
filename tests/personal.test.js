import test from 'node:test';
import assert from 'node:assert/strict';
import {RangeCapture,readPersonal} from '../static/personal.js';
const sustain=(capture,note,start=0)=>{for(let t=start;t<=start+500;t+=40)capture.add(note,t);};
test('range capture selects held extremes and rejects isolated outliers, gaps and glides',()=>{
  const capture=new RangeCapture();
  sustain(capture,55.1);capture.add(36,540);capture.add(null,580);
  sustain(capture,67.2,620);capture.add(84,1160);
  assert.equal(capture.endpoint('low'),55);assert.equal(capture.endpoint('high'),67);
  const empty=new RangeCapture();
  for(let t=0;t<4000;t+=40)empty.add(50+t/200,t);
  empty.add(60,4500);empty.add(60,5000);empty.add(60,5500);
  assert.equal(empty.endpoint('low'),null);
});
test('range capture rejects unstable, unsupported and undersampled notes',()=>{
  const capture=new RangeCapture();
  sustain(capture,60.45);sustain(capture,35,600);sustain(capture,85,1200);
  capture.add(60,1800);capture.add(60,1930);capture.add(60,2060);capture.add(60,2190);
  assert.equal(capture.endpoint('high'),null);
  sustain(capture,36,2300);sustain(capture,84,2900);
  assert.equal(capture.endpoint('low'),36);assert.equal(capture.endpoint('high'),84);
});
test('personal storage validates endpoints and note-only lines without losing repeated notes',()=>{
  const data=readPersonal({ranges:{normal:{low:60,high:50},falsetto:{low:65,high:84}},lines:[
    {id:'a',name:' A tune ',notes:[60,60,61,72]},
    {id:'a',name:'duplicate',notes:[60]}, {id:'b',name:'bad pitch',notes:[100]},
    {id:'c',name:'fractional',notes:[60.1]}, {id:'d',name:'empty',notes:[]},
    {id:'e',name:'too long',notes:Array(129).fill(60)},null
  ]});
  assert.deepEqual(data.ranges.normal,{low:null,high:null});
  assert.deepEqual(data.ranges.falsetto,{low:65,high:84});
  assert.deepEqual(data.lines,[{id:'a',name:'A tune',notes:[60,60,61,72]}]);
  assert.deepEqual(readPersonal(null).lines,[]);
  assert.equal(readPersonal({ranges:{normal:{low:48}}}).ranges.normal.high,null);
});
