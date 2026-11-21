import {spell, spellInKey, noteName, staffStep} from './music.js';
export function named(midi, key) { return noteName(spellInKey(midi, key) || spell(midi, ['F','Bb','Eb','Ab','Db','Gb','Cb'].includes(key))); }

export function renderStaff(container, phrase, index, key) {
  const notes = phrase.slice(index, index + 7);
  const written = notes.map(midi => spellInKey(midi, key) || spell(midi, ['F','Bb','Eb','Ab','Db','Gb','Cb'].includes(key)));
  const bass = (notes[0] ?? 60) < 60;
  const bottom = bass ? 18 : 30;
  const y = note => 90 - (staffStep(note) - bottom) * 5;
  const top = Math.min(12, ...written.map(n => y(n) - 35));
  const end = Math.max(125, ...written.map(n => y(n) + 18));
  const line = (x1,y1,x2,y2,extra='') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" ${extra}/>`;
  let svg = `<svg viewBox="0 ${top} 850 ${end-top}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`;
  for(let i=0;i<5;i++) svg += line(20,90-i*10,830,90-i*10,'opacity=".42"');
  if(written.length) {
    const ny0 = y(written[0]), beamTop = Math.min(40, ny0 - 16), beamBottom = Math.max(98, ny0 + 16);
    svg += `<rect class="target-beam" x="112" y="${beamTop}" width="36" height="${beamBottom - beamTop}" rx="8"/>`;
  }
  svg += `<text x="26" y="${bass ? 82 : 88}" fill="currentColor" font-size="56" font-family="serif">${bass ? '𝄢' : '𝄞'}</text>`;
  written.forEach((note,i) => {
    const x = 130+i*100, ny = y(note), step = staffStep(note)-bottom;
    const color = i ? 'currentColor' : 'var(--accent)';
    svg += `<g opacity="${i ? '.52' : '1'}" color="${color}">`;
    for(let s=-2;s>=step;s-=2) svg+=line(x-16,90-s*5,x+16,90-s*5);
    for(let s=10;s<=step;s+=2) svg+=line(x-16,90-s*5,x+16,90-s*5);
    // Explicit accidentals keep each note readable without an implied signature.
    if(note.accidental) svg+=`<text x="${x-29}" y="${ny+7}" fill="currentColor" font-size="23">${note.accidental>0?'♯':'♭'}</text>`;
    svg+=`<ellipse cx="${x}" cy="${ny}" rx="8" ry="5.5" transform="rotate(-18 ${x} ${ny})" fill="${color}"/>`;
    svg+=line(x+7,ny,x+7,ny-30);
    if(!i) svg+=`<path d="M ${x-5} ${top+8} l 10 0 l -5 7 z" fill="${color}"/>`;
    svg+='</g>';
  });
  container.innerHTML = svg+'</svg>';
  container.setAttribute('aria-label', 'Sing '+notes.map(n=>named(n,key)).join(', '));
}

export class PitchGraph {
  constructor(canvas) {
    this.canvas=canvas; this.points=[]; this.duration=12000; this.start=null; this.frozen=false;
    this.low=46; this.high=74; this.key='C'; this.target=null;
    this.observer=new ResizeObserver(()=>this.draw()); this.observer.observe(canvas);
  }
  clear() { this.points=[]; this.start=null; this.draw(); }
  add(time,midi) {
    if(this.frozen) return;
    if(this.start===null || time-this.start>=this.duration) { this.points=[]; this.start=time; }
    this.points.push({time:time-this.start,midi});
    // Bounded by the longest sweep at 30 updates per second.
    if(this.points.length>1600) this.points.shift();
    this.draw();
  }
  draw() {
    const canvas=this.canvas, bounds=canvas.getBoundingClientRect();
    if(!bounds.width || !bounds.height) return;
    const ratio=window.devicePixelRatio||1;
    if(canvas.width!==Math.round(bounds.width*ratio) || canvas.height!==Math.round(bounds.height*ratio)) {
      canvas.width=Math.round(bounds.width*ratio); canvas.height=Math.round(bounds.height*ratio);
    }
    const ctx=canvas.getContext('2d'); ctx.setTransform(ratio,0,0,ratio,0,0);
    const w=bounds.width,h=bounds.height,left=55,right=w-18,top=18,bottom=h-24;
    const styles=getComputedStyle(document.documentElement), color=name=>styles.getPropertyValue(name).trim();
    const y=n=>bottom-(n-this.low)/(this.high-this.low)*(bottom-top);
    const x=t=>left+t/this.duration*(right-left);
    ctx.fillStyle=color('--paper');ctx.fillRect(0,0,w,h);
    ctx.font='11px system-ui';ctx.textAlign='right';ctx.textBaseline='middle';
    let lastLabelY=Infinity;
    for(let n=this.low;n<=this.high;n++) {
      const chromatic=!spellInKey(n,this.key);
      if(chromatic) {
        ctx.fillStyle=color('--chromatic-band');
        ctx.fillRect(left,Math.max(top,y(n+.5)),right-left,Math.min(bottom,y(n-.5))-Math.max(top,y(n+.5)));
      }
      ctx.strokeStyle=color(chromatic?'--chromatic-line':'--line');ctx.lineWidth=chromatic?1.2:n%12===0?1.4:.6;
      ctx.beginPath();ctx.moveTo(left,y(n));ctx.lineTo(right,y(n));ctx.stroke();
      // Every semitone has a line; crowded ranges keep octave/diatonic labels.
      if(lastLabelY-y(n)>=12) {
        lastLabelY=y(n);
        ctx.fillStyle=color('--muted');ctx.fillText(`${named(n,this.key)}${chromatic?' ×':''}`,left-9,y(n));
      }
    }
    if(this.target!==null) {
      ctx.strokeStyle=color('--accent');ctx.lineWidth=2;ctx.setLineDash([7,5]);
      ctx.beginPath();ctx.moveTo(left,y(this.target));ctx.lineTo(right,y(this.target));ctx.stroke();ctx.setLineDash([]);
    }
    ctx.fillStyle=color('--muted');ctx.textAlign='center';ctx.textBaseline='bottom';
    for(let i=0;i<=4;i++)ctx.fillText(`${this.duration*i/4000}s`,x(this.duration*i/4),h-3);
    ctx.save();ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
    ctx.strokeStyle=color('--trace');ctx.lineWidth=2.2;ctx.lineJoin='round';ctx.lineCap='round';
    let previous=null;ctx.beginPath();
    for(const point of this.points) {
      if(point.midi===null) {previous=null;continue;}
      if(previous && point.time-previous.time<150 && Math.abs(point.midi-previous.midi)<3)ctx.lineTo(x(point.time),y(point.midi));
      else ctx.moveTo(x(point.time),y(point.midi));
      previous=point;
    }
    ctx.stroke();
    const last=this.points.at(-1);
    if(last?.midi!=null) {
      ctx.fillStyle=color('--trace');ctx.beginPath();ctx.arc(x(last.time),y(last.midi),5,0,2*Math.PI);ctx.fill();
      ctx.strokeStyle=color('--paper');ctx.lineWidth=1.5;ctx.stroke();
    }
    ctx.restore();
  }
}
