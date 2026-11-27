{
const $ = s => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const svg = $('#scene');
const COLORS = ['#7dd3a8','#b9a4ff','#7cc4ff','#ffd36b','#ff9ec4','#8fe0e0'];
const CUBE = ['#6c8cff','#ff8fb1','#56c7a0','#ffcc4d','#a98bff','#4fc3e8','#ff7a8a','#9bd65a'];
const TEXT = ["spark keeps data in memory","the driver plans the work","workers run the tasks","spark splits data into parts",
  "a shuffle moves data between workers","the driver collects the result","spark rebuilds lost data","memory is faster than disk"];
const P = 8;

/* ---------- simulated clock ---------- */
const BASE = 0.75; // what “1×” really plays at
const st = {speed:BASE, mult:1, clock:0, gate:null, run:0, busy:false, quiet:false, jobStart:0, jobOn:false};
const timers = [], tweens = new Set();
let last = performance.now();
function frame(now){
  const dt = Math.min(60, now-last); last = now;
  if(!st.gate) st.clock += dt*st.speed;
  for(let i=timers.length-1;i>=0;i--){ const w=timers[i]; if(w.run!==st.run){timers.splice(i,1);w.rej('abort');} else if(st.clock>=w.t){timers.splice(i,1);w.res();} }
  for(const tw of tweens){ const p=Math.min(1,(st.clock-tw.t0)/tw.d); tw.f(p<.5?2*p*p:1-((-2*p+2)**2)/2); if(p>=1) tweens.delete(tw); }
  if(st.jobOn) $('#clk').textContent = ((st.clock-st.jobStart)/1000).toFixed(1)+' s';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
const wait = ms => { const run=st.run; return new Promise((res,rej)=>timers.push({t:st.clock+ms,res,rej,run})); };
const tween = (d,f) => { tweens.add({t0:st.clock,d,f}); return wait(d).then(()=>f(1)); };
const until = async c => { while(!c()) await wait(80); };
const never = () => new Promise(()=>{});

/* ---------- drawing helpers ---------- */
function el(tag,a,parent){ const e=document.createElementNS(NS,tag); for(const k in a) e.setAttribute(k,a[k]); (parent||svg).appendChild(e); return e; }
function label(x,y,s,size,parent,fill='#23314d',anchor='middle'){ const t=el('text',{x,y,'font-size':size,'text-anchor':anchor,fill},parent); t.textContent=s; return t; }
function tag(x,y,s,parent){ const g=el('g',{},parent); const w=s.length*13+34; el('rect',{x:x-w/2,y:y-22,width:w,height:40,rx:20,fill:'#fff',opacity:.95},g); label(x,y+7,s,22,g); return g; }
function face(parent,cx,cy,s){
  const g=el('g',{},parent), eyes=el('g',{class:'blink',style:`transform-origin:${cx}px ${cy-6*s}px`},g);
  const e1=el('circle',{cx:cx-14*s,cy:cy-6*s,r:6*s,fill:'#23314d'},eyes), e2=el('circle',{cx:cx+14*s,cy:cy-6*s,r:6*s,fill:'#23314d'},eyes);
  const extra=el('g',{},g);
  const mouth=el('path',{d:`M${cx-12*s} ${cy+8*s} Q${cx} ${cy+20*s} ${cx+12*s} ${cy+8*s}`,stroke:'#23314d','stroke-width':4*s,fill:'none','stroke-linecap':'round'},g);
  const f={g,set(m){
    extra.innerHTML=''; eyes.style.display='';
    if(m==='happy') mouth.setAttribute('d',`M${cx-12*s} ${cy+8*s} Q${cx} ${cy+20*s} ${cx+12*s} ${cy+8*s}`);
    if(m==='work') mouth.setAttribute('d',`M${cx-9*s} ${cy+12*s} L${cx+9*s} ${cy+12*s}`);
    if(m==='dead'||m==='sleep'||m==='confused'){
      eyes.style.display='none';
      for(const dx of [-14,14]){
        if(m==='dead'){ el('path',{d:`M${cx+dx*s-6*s} ${cy-12*s} l${12*s} ${12*s} M${cx+dx*s+6*s} ${cy-12*s} l${-12*s} ${12*s}`,stroke:'#23314d','stroke-width':4*s,'stroke-linecap':'round'},extra); }
        else if(m==='sleep'){ el('path',{d:`M${cx+dx*s-7*s} ${cy-6*s} q${7*s} ${6*s} ${14*s} 0`,stroke:'#23314d','stroke-width':4*s,fill:'none','stroke-linecap':'round'},extra); }
        else { el('circle',{cx:cx+dx*s,cy:cy-6*s,r:6*s,fill:'#23314d'},extra); }
      }
      if(m==='dead') mouth.setAttribute('d',`M${cx-10*s} ${cy+16*s} Q${cx} ${cy+6*s} ${cx+10*s} ${cy+16*s}`);
      if(m==='sleep') mouth.setAttribute('d',`M${cx-5*s} ${cy+12*s} L${cx+5*s} ${cy+12*s}`);
      if(m==='confused'){ mouth.setAttribute('d',`M${cx-10*s} ${cy+12*s} q${5*s} ${-5*s} ${10*s} 0 t${10*s} 0`); label(cx+40*s,cy-24*s,'?',40*s,extra,'#23314d'); }
    }
  }};
  return f;
}
function cube(parent,x,y,s,color,txt){
  const g=el('g',{},parent);
  el('path',{d:`M${x} ${y} l${18*s} ${-9*s} l${18*s} ${9*s} l${-18*s} ${9*s}z`,fill:color,opacity:.75},g);
  el('path',{d:`M${x} ${y} l${18*s} ${9*s} v${22*s} l${-18*s} ${-9*s}z`,fill:color},g);
  el('path',{d:`M${x+18*s} ${y+9*s} l${18*s} ${-9*s} v${22*s} l${-18*s} ${9*s}z`,fill:color,style:'filter:brightness(.82)'},g);
  if(txt) label(x+18*s,y+48*s,txt,15*s,g);
  return g;
}

/* ---------- the world ---------- */
let W = null;
const DRV = {x:250,y:250}, MGR = {x:800,y:170}, STO = {x:250,y:700};
function build(n){
  svg.innerHTML = '';
  const defs = el('defs',{});
  const gr = el('linearGradient',{id:'sky',x1:0,y1:0,x2:0,y2:1},defs);
  el('stop',{offset:0,'stop-color':'#cfe9ff'},gr); el('stop',{offset:1,'stop-color':'#eef8ff'},gr);
  el('rect',{x:-600,y:-300,width:2800,height:1500,fill:'url(#sky)'});
  for(const [cx,cy,r] of [[1380,120,60],[1300,150,44],[1460,150,46],[520,90,40],[580,110,32]]) el('circle',{cx,cy,r,fill:'#fff',opacity:.85});
  el('path',{d:'M-600 650 L0 640 Q400 600 800 630 T1600 610 L2200 610 V1300 H-600Z',fill:'#c8ecd9'});
  const paths=el('g',{}), world=el('g',{}), fly=el('g',{});
  W = {n, workers:[], driverAlive:true, paths, world, fly, onDetect:null, shelf:[]};

  // driver laptop
  const d = el('g',{},world); W.drvG = d;
  el('ellipse',{cx:DRV.x,cy:DRV.y+130,rx:150,ry:16,fill:'#23314d',opacity:.12},d);
  W.drvScreen = el('rect',{x:DRV.x-120,y:DRV.y-110,width:240,height:170,rx:22,fill:'#6c8cff'},d);
  el('rect',{x:DRV.x-100,y:DRV.y-92,width:200,height:134,rx:14,fill:'#fff'},d);
  el('path',{d:`M${DRV.x-150} ${DRV.y+66} h300 l-24 46 h-252z`,fill:'#9db3ff'},d);
  W.drvFace = face(d,DRV.x,DRV.y-20,1.6);
  el('path',{d:`M${DRV.x-46} ${DRV.y-108} l20 -38 l26 26 l26 -26 l20 38z`,fill:'#ffd36b'},d); // crown: the boss
  tag(DRV.x,DRV.y+160,'Driver (the boss)',world);

  // manager clipboard
  const m = el('g',{},world);
  el('ellipse',{cx:MGR.x,cy:MGR.y+118,rx:100,ry:12,fill:'#23314d',opacity:.12},m);
  el('rect',{x:MGR.x-80,y:MGR.y-90,width:160,height:200,rx:18,fill:'#b98b5e'},m);
  el('rect',{x:MGR.x-66,y:MGR.y-70,width:132,height:168,rx:10,fill:'#fff'},m);
  el('rect',{x:MGR.x-30,y:MGR.y-104,width:60,height:30,rx:10,fill:'#8a95a8'},m);
  W.mgrFace = face(m,MGR.x,MGR.y-18,1.3);
  for(let i=0;i<3;i++) el('rect',{x:MGR.x-44,y:MGR.y+34+i*18,width:88-i*20,height:8,rx:4,fill:'#d6deea'},m);
  tag(MGR.x,MGR.y+150,'Cluster manager',world);

  // storage barrel + shelf of data cubes
  const s = el('g',{},world);
  el('ellipse',{cx:STO.x,cy:STO.y+120,rx:170,ry:16,fill:'#23314d',opacity:.12},s);
  for(let i=2;i>=0;i--){ el('rect',{x:STO.x-150,y:STO.y-60+i*50,width:110,height:56,fill:'#a98bff'},s); el('ellipse',{cx:STO.x-95,cy:STO.y+(-60+i*50)+56,rx:55,ry:16,fill:'#8f6cff'},s); }
  el('ellipse',{cx:STO.x-95,cy:STO.y-60,rx:55,ry:16,fill:'#c9b8ff'},s);
  el('rect',{x:STO.x-20,y:STO.y+90,width:200,height:12,rx:6,fill:'#b98b5e'},s);
  for(let i=0;i<P;i++){ const x=STO.x-16+(i%4)*48, y=STO.y-30+Math.floor(i/4)*80; W.shelf.push({x,y,g:cube(s,x,y,1.1,CUBE[i],'P'+i)}); }
  tag(STO.x,STO.y+150,'Storage (the data)',world);

  // workers
  const cols = n<=3?n:3, rows = n<=3?1:2;
  const sc = rows===1?1:0.7;
  const X0=600, X1=1570, Y0=rows===1?380:340, Y1=840;
  const cw=(X1-X0)/cols, rh=(Y1-Y0)/rows;
  for(let i=0;i<n;i++){
    const cx = X0+cw*(i%cols+.5), by = Y0+rh*(Math.floor(i/cols)+1)-70*sc;
    const g = el('g',{},world), w = {id:i,g,cx,by,sc,alive:true,detected:false,exec:false,slots:[],mem:[],color:COLORS[i]};
    el('ellipse',{cx,cy:by+8*sc,rx:150*sc,ry:14*sc,fill:'#23314d',opacity:.12},g);
    // desk
    el('rect',{x:cx-150*sc,y:by-40*sc,width:300*sc,height:18*sc,rx:9*sc,fill:'#b98b5e'},g);
    el('rect',{x:cx-135*sc,y:by-22*sc,width:14*sc,height:30*sc,fill:'#a07850'},g); el('rect',{x:cx+121*sc,y:by-22*sc,width:14*sc,height:30*sc,fill:'#a07850'},g);
    // tower sitting on the desk
    const tx = cx, ty = by-40*sc;
    w.body = el('rect',{x:tx-62*sc,y:ty-180*sc,width:124*sc,height:180*sc,rx:22*sc,fill:w.color},g);
    el('rect',{x:tx-46*sc,y:ty-164*sc,width:92*sc,height:80*sc,rx:14*sc,fill:'#fff'},g);
    w.face = face(g,tx,ty-122*sc,1.05*sc);
    w.led = el('circle',{cx:tx+38*sc,cy:ty-22*sc,r:7*sc,fill:'#d6deea'},g);
    for(let k=0;k<3;k++) el('rect',{x:tx-40*sc,y:ty-64*sc+k*14*sc,width:60*sc,height:6*sc,rx:3*sc,fill:'#23314d',opacity:.15},g);
    // two plates on the desk = two cores
    for(let k=0;k<2;k++){
      const sx = cx+(k?108:-108)*sc, sy = ty-38*sc;
      el('ellipse',{cx:sx,cy:ty-4*sc,rx:36*sc,ry:8*sc,fill:'#23314d',opacity:.12},g);
      el('circle',{cx:sx,cy:sy,r:32*sc,fill:'#fff',opacity:.8},g);
      const ring = el('circle',{cx:sx,cy:sy,r:32*sc,fill:'none',stroke:'#23314d','stroke-width':7*sc,'stroke-dasharray':`0 ${2*Math.PI*32*sc}`,transform:`rotate(-90 ${sx} ${sy})`,'stroke-linecap':'round'},g);
      w.slots.push({busy:false,x:sx,y:sy,ring,len:2*Math.PI*32*sc,item:null});
    }
    w.top = {x:tx,y:ty-180*sc};
    w.memX = tx-48*sc; w.memY = ty-200*sc;
    w.tag = tag(cx,by+72*sc,'Worker '+(i+1),world);
    W.workers.push(w);
    el('path',{d:curve({x:DRV.x+120,y:DRV.y-20},w.top,-60),stroke:'#ffffff',opacity:.9,'stroke-width':5,fill:'none','stroke-dasharray':'2 12','stroke-linecap':'round'},paths);
  }
  el('path',{d:curve({x:DRV.x+120,y:DRV.y-60},{x:MGR.x-80,y:MGR.y},-40),stroke:'#ffffff','stroke-width':5,fill:'none','stroke-dasharray':'2 12','stroke-linecap':'round'},paths);
  W.fly.parentNode.appendChild(W.fly);
  setTasks(0,0); $('#clk').textContent='0.0 s';
}
function curve(a,b,bend){ const mx=(a.x+b.x)/2, my=(a.y+b.y)/2+bend; return `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`; }
function qpt(a,b,bend,t){ const mx=(a.x+b.x)/2, my=(a.y+b.y)/2+bend; return {x:(1-t)**2*a.x+2*(1-t)*t*mx+t*t*b.x, y:(1-t)**2*a.y+2*(1-t)*t*my+t*t*b.y}; }
const PTS = { drv:()=>({x:DRV.x,y:DRV.y-130}), mgr:()=>({x:MGR.x,y:MGR.y-100}), w:w=>({x:w.top.x,y:w.top.y-10}) };

/* ---------- flying things ---------- */
async function fly(a,b,kind,text){
  if(st.quiet && kind==='heart') return;
  const g = el('g',{},W.fly);
  if(kind==='letter'||kind==='bad'){
    const c = kind==='bad'?'#ff5d6c':'#ffffff';
    el('rect',{x:-24,y:-16,width:48,height:32,rx:6,fill:c,stroke:'#23314d','stroke-width':3},g);
    el('path',{d:'M-24 -14 L0 4 L24 -14',stroke:'#23314d','stroke-width':3,fill:'none'},g);
    if(text){ const w=text.length*12+30; el('rect',{x:-w/2,y:-62,width:w,height:36,rx:18,fill:'#23314d'},g); label(0,-37,text,20,g,'#fff'); }
  } else if(kind==='heart'){
    el('path',{d:'M0 10 C-22 -6 -12 -24 0 -12 C12 -24 22 -6 0 10Z',fill:'#ff7a9a'},g);
  } else if(kind==='cube'){
    cube(g,-14,-6,0.8,text,'');
  }
  const bend = kind==='heart'? 40 : -60;
  const d = Math.hypot(b.x-a.x,b.y-a.y);
  try{ await tween(350+d*0.55, t => { const p=qpt(a,b,bend,t); g.setAttribute('transform',`translate(${p.x},${p.y})`); }); }
  finally{ g.remove(); }
}
async function carry(i, slot){
  const s = W.shelf[i], g = el('g',{},W.fly); cube(g,0,0,1.1,CUBE[i],'P'+i);
  const a={x:s.x,y:s.y}, b={x:slot.x-20,y:slot.y-18};
  s.g.setAttribute('opacity',.35);
  try{ await tween(600+Math.hypot(b.x-a.x,b.y-a.y)*0.5, t => { const p=qpt(a,b,-160,t); g.setAttribute('transform',`translate(${p.x},${p.y})`); }); }
  finally{ g.remove(); }
}
function setItem(slot,i,bad){ if(slot.item) slot.item.remove(); slot.item = i==null?null:cube(W.fly.previousSibling,slot.x-20,slot.y-18,1.1,bad?'#ff5d6c':CUBE[i],''); }
function addMem(w,i,cached){
  const k=w.mem.length, x=w.memX+(k%3)*32*w.sc, y=w.memY-Math.floor(k/3)*26*w.sc;
  const g=cube(w.g,x,y,0.8*w.sc,CUBE[i],'');
  if(cached) g.setAttribute('opacity',.95);
  w.mem.push({i,g});
}
function clearMem(w){ w.mem.forEach(m=>m.g.remove()); w.mem=[]; }

/* ---------- captions ---------- */
async function beat(text, action, opt={}){
  $('#capt').textContent = text; $('#cap').classList.toggle('bad',!!opt.bad);
  if(action) await action();
  if(st.quiet) return;
  if($('#stepm').checked){ $('#next').hidden=false; await new Promise((res,rej)=>{ st.gate={res,rej}; }); $('#next').hidden=true; }
  else await wait(opt.hold ?? (action?900:2000));
}
const say = (text, opt={}) => beat(text, null, opt);
$('#next').onclick = () => { if(st.gate){ const g=st.gate; st.gate=null; g.res(); } };
function setTasks(d,t){ $('#tasks').textContent = d+' / '+t+' tasks'; }

/* ---------- job pieces ---------- */
async function getWorkers(){
  W.drvFace.set('happy');
  await say('You press Run. The driver (the boss) wakes up.');
  await beat('The driver asks the cluster manager for workers.', () => fly(PTS.drv(), PTS.mgr(), 'letter', 'I need '+W.n+' worker'+(W.n>1?'s':'')));
  await beat('The cluster manager finds free computers and starts a worker on each.', () => Promise.all(W.workers.map(w => fly(PTS.mgr(), PTS.w(w), 'letter', '').then(()=>{ w.exec=true; w.led.setAttribute('fill','#2fbf8f'); }))));
  await beat('Each worker tells the driver: “I’m ready!”', () => Promise.all(W.workers.map(w => fly(PTS.w(w), PTS.drv(), 'letter', 'Ready!'))));
  heartbeats();
}
function heartbeats(){
  const run = st.run;
  W.workers.forEach(w => (async()=>{ try{ await wait(500+w.id*400); while(st.jobOn && run===st.run){ if(w.alive&&w.exec&&W.driverAlive) fly(PTS.w(w),PTS.drv(),'heart').catch(()=>{}); await wait(2300); } }catch(e){} })());
}
async function runTask(t,w,slot){
  await fly(PTS.drv(), PTS.w(w), 'letter', (t.rebuild?'Redo ':'Do ')+t.label);
  if(!W.driverAlive) await never();
  if(!w.alive){ await until(()=>w.detected); return false; }
  w.face.set('work');
  if(t.fetch) await carry(t.p, slot);
  setItem(slot, t.p, t.rebuild);
  for(let k=1;k<=20;k++){
    await wait(t.dur/20);
    if(!W.driverAlive) await never();
    if(!w.alive){ await until(()=>w.detected); return false; }
    slot.ring.setAttribute('stroke-dasharray',`${slot.len*k/20} ${slot.len}`);
  }
  slot.ring.setAttribute('stroke-dasharray',`0 ${slot.len}`); setItem(slot,null);
  if(!w.slots.some(s=>s.busy&&s!==slot)) w.face.set('happy');
  if(t.out) addMem(w,t.p,t.cached);
  t.loc = w.id;
  await fly(PTS.w(w), PTS.drv(), 'letter', 'Done');
  return true;
}
async function runStage(tasks, hook){
  const q=[...tasks]; let done=0; const total=tasks.length; setTasks(0,total);
  W.onDetect = w => { for(const t of tasks) if(t.done&&t.loc===w.id&&t.keep){ t.done=false; t.rebuild=true; done--; q.push(t);} setTasks(done,total); };
  while(done<total){
    if(!W.driverAlive) await never();
    for(const w of W.workers){ if(!w.alive||!w.exec) continue;
      for(const s of w.slots){ if(s.busy||!q.length) continue;
        let k=q.findIndex(t=>t.prefer===w.id); if(k<0) k=q.findIndex(t=>t.prefer==null||!W.workers[t.prefer].alive); if(k<0) continue;
        const t=q.splice(k,1)[0]; s.busy=true;
        runTask(t,w,s).then(ok=>{ s.busy=false; if(ok){t.done=true;done++;setTasks(done,total); if(hook) hook(done,total);} else {t.rebuild=true;q.unshift(t);} }).catch(()=>{});
      } }
    await wait(100);
  }
  W.onDetect=null;
}
async function stage1(hook){
  await beat('Stage 1: the data is cut into 8 pieces. Each worker takes pieces and counts words.', () => runStage(Array.from({length:P},(_,i)=>({p:i,label:'P'+i,dur:2600,fetch:true,out:true,keep:true})), hook));
}
async function shuffle(){
  await say('All pieces are done. Nobody moves on until everyone has finished.');
  await beat('Now workers swap their counts so equal words meet: the shuffle.', () => {
    const alive=W.workers.filter(w=>w.alive), jobs=[];
    for(const a of alive) for(const b of alive) if(a!==b) jobs.push(fly(PTS.w(a),PTS.w(b),'cube',CUBE[(a.id*3+b.id)%8]));
    if(alive.length===1) jobs.push(wait(700));
    return Promise.all(jobs);
  });
}
async function stage2(){
  const alive=W.workers.filter(w=>w.alive);
  await beat('Stage 2: each worker adds up the counts it received.', () => runStage(alive.map((w,i)=>({p:i,label:'sum',dur:1800,fetch:false,prefer:w.id}))));
}
function startJob(){ st.jobStart=st.clock; st.jobOn=true; hideCard(); }
const secs = () => (st.clock-st.jobStart)/1000;
function counts(){ const m={}; TEXT.join(' ').split(' ').forEach(w=>m[w]=(m[w]||0)+1); return Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,4); }
function showCard(title, rows, foot){
  const max=Math.max(...rows.map(r=>r[1]));
  $('#card').innerHTML = `<h2>${title}</h2>` + rows.map(([n,v,c,txt])=>`<div class="row"><span>${n}</span><div class="b" style="width:${(v/max*100).toFixed(1)}%;background:${c}"></div><span>${txt??v.toFixed(1)+' s'}</span></div>`).join('') + (foot?`<p style="margin:12px 0 0;font-weight:800;color:var(--soft)">${foot}</p>`:'') + '<button class="x" id="closecard">Close</button>';
  $('#card').classList.add('show'); $('#closecard').onclick = hideCard;
}
function hideCard(){ $('#card').classList.remove('show'); }
const HIST = [];

/* ---------- cases ---------- */
const CASES = {
  async normal(){
    startJob(); await getWorkers(); await stage1(); await shuffle(); await stage2();
    st.jobOn=false; W.drvFace.set('happy'); HIST.push([W.n,secs()]);
    showCard('The answer: most common words', counts().map(([w,c],i)=>[w,c,CUBE[i],c+'×']), `${W.n} worker${W.n>1?'s':''} · ${secs().toFixed(1)} seconds`);
    await say('Done! The driver has the answer.');
  },
  async crash(){
    if(W.n<2){ await say('This needs at least 2 workers. Press + first.',{bad:true}); return; }
    startJob(); await getWorkers();
    let fired=false; const v=W.workers[1];
    await stage1((d,t)=>{ if(!fired&&d>=Math.ceil(t*.3)){ fired=true; crashWorker(v); } });
    await shuffle(); await stage2();
    st.jobOn=false;
    showCard('Still the right answer', counts().map(([w,c],i)=>[w,c,CUBE[i],c+'×']), 'Only the lost pieces were redone (red).');
    await say('Done, and the answer is still correct!');
  },
  async driver(){
    startJob(); await getWorkers();
    let fired=false;
    stage1((d,t)=>{ if(!fired&&d>=Math.ceil(t*.4)){ fired=true; W.driverAlive=false; } }).catch(()=>{});
    await until(()=>!W.driverAlive);
    W.drvScreen.setAttribute('fill','#9aa6ba'); W.drvFace.set('dead'); smoke(DRV.x,DRV.y-120);
    await say('Oh no! The driver crashed.',{bad:true});
    W.workers.forEach(w=>w.face.set('confused'));
    await say('The workers don’t know what to do. Only the driver knew the plan.',{bad:true});
    W.workers.forEach(w=>{ w.face.set('sleep'); w.led.setAttribute('fill','#d6deea'); clearMem(w); w.slots.forEach(s=>{setItem(s,null); s.ring.setAttribute('stroke-dasharray',`0 ${s.len}`);}); });
    st.jobOn=false;
    await say('All work is lost. The job fails and must start again from zero.',{bad:true});
  },
  async cache(){
    startJob(); await getWorkers();
    const a1=Array.from({length:P},(_,i)=>({p:i,label:'P'+i,dur:3200,fetch:true,out:true,cached:true}));
    let s1=0, s2=0;
    await beat('Run 1 with cache(): workers read the data and keep a copy on top of them.', async () => { const t0=st.clock; await runStage(a1); s1=(st.clock-t0)/1000; });
    await beat('Run 2: the data is already there. No trip to storage!', async () => { const t0=st.clock; await runStage(a1.map(t=>({p:t.p,label:'P'+t.p,dur:300,fetch:false,prefer:t.loc}))); s2=(st.clock-t0)/1000; });
    st.jobOn=false;
    showCard('Caching makes run 2 faster', [['Run 1',s1,'#9aa6ba'],['Run 2',s2,'#2fbf8f']], `${(s1/s2).toFixed(1)}× faster the second time`);
    await say(`Run 2 was ${(s1/s2).toFixed(1)}× faster.`);
  },
  async compare(){
    const keep=st.speed, res=[];
    for(const n of [1,2,4,6]){
      build(n); st.quiet=true; st.speed=14; startJob();
      $('#capt').textContent='Racing the same job with '+n+' worker'+(n>1?'s':'')+'…';
      await getWorkers(); await stage1(); await shuffle(); await stage2();
      st.jobOn=false; res.push([n,secs()]);
    }
    st.quiet=false; st.speed=keep; build(nWorkers);
    showCard('Same job, different number of workers', res.map(([n,s],i)=>[n+' worker'+(n>1?'s':''),s,COLORS[i]]), 'More workers help, but not forever: 8 pieces can keep at most 8 cores busy.');
    $('#capt').textContent='More workers = faster, until there are more workers than pieces of work.';
  }
};
function smoke(x,y){ for(let k=0;k<4;k++){ const c=el('circle',{cx:x+k*14-20,cy:y,r:14,fill:'#9aa6ba',opacity:.7},W.fly); tween(1800,t=>{ c.setAttribute('cy',y-t*90-k*10); c.setAttribute('opacity',.7*(1-t)); }).then(()=>c.remove()).catch(()=>c.remove()); } }
function crashWorker(w){
  w.alive=false; w.body.setAttribute('fill','#c3cad6'); w.face.set('dead'); w.led.setAttribute('fill','#ff5d6c');
  smoke(w.top.x,w.top.y);
  (async()=>{ try{
    await say('Worker '+(w.id+1)+' crashed! Its hearts stop arriving.',{bad:true});
    await wait(1400); w.detected=true;
    clearMem(w); w.slots.forEach(s=>{setItem(s,null); s.ring.setAttribute('stroke-dasharray',`0 ${s.len}`);});
    if(W.onDetect) W.onDetect(w);
    await say('The driver notices and gives only the lost pieces to the others.',{bad:true});
    $('#capt').textContent='The other workers finish everything, including the redone pieces.'; $('#cap').classList.remove('bad');
  }catch(e){} })();
}

/* ---------- controls ---------- */
let nWorkers = 3;
function showWk(){ $('#wk').textContent = nWorkers+' worker'+(nWorkers>1?'s':''); }
async function play(name){
  if(st.busy) return; reset(false); st.busy=true;
  document.querySelectorAll('#cases button').forEach(b=>{ b.disabled=b.dataset.case!==name; b.classList.toggle('on',b.dataset.case===name); });
  try{ await CASES[name](); }catch(e){ if(e!=='abort') console.error(e); }
  st.busy=false; st.jobOn=false; document.querySelectorAll('#cases button').forEach(b=>b.disabled=false);
}
function reset(full=true){
  st.run++; st.quiet=false; st.jobOn=false;
  if(st.gate){ const g=st.gate; st.gate=null; g.rej('abort'); }
  tweens.clear(); $('#next').hidden=true; build(nWorkers);
  if(full){ st.busy=false; hideCard(); document.querySelectorAll('#cases button').forEach(b=>{b.disabled=false;b.classList.remove('on');}); $('#capt').textContent='Pick a case at the top to start.'; $('#cap').classList.remove('bad'); }
}
document.querySelectorAll('#cases button').forEach(b=>b.onclick=()=>play(b.dataset.case));
$('#reset').onclick=()=>reset(true);
$('#minus').onclick=()=>{ if(nWorkers>1&&!st.busy){ nWorkers--; showWk(); reset(true);} };
$('#plus').onclick=()=>{ if(nWorkers<6&&!st.busy){ nWorkers++; showWk(); reset(true);} };
$('#speed').onclick=()=>{ st.mult = st.mult===1?2:st.mult===2?4:1; if(!st.quiet) st.speed = BASE*st.mult; $('#speed').textContent=st.mult+'×'; };
$('#stepm').onchange=()=>{ if(!$('#stepm').checked&&st.gate){ const g=st.gate; st.gate=null; g.res(); } };
document.addEventListener('keydown',e=>{ if(e.key==='ArrowRight'||e.key===' '){ $('#next').click(); e.preventDefault(); } });
showWk(); reset(true);
}
