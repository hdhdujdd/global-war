import * as THREE from 'three';
import {World,QUAL} from './world.js';
import {ModelLib,Pool,TEAMCOL,BODYCOL,getMat} from './gfx.js';
import {FX,Sound} from './fx.js';
import {Sky} from 'three/addons/objects/Sky.js';
const GW=window.GW; const {N,U,B,RES,BOOST,BUILD_ORDER,UCAP}=GW; const $=id=>document.getElementById(id);
const V3=THREE.Vector3,M4=THREE.Matrix4;
const UNITS=Object.keys(U), BLD=['hq','cpost','gen','barracks','lfac','hfac','afac','tech','lab','bunker','mg_turret','at_turret','rkt'];
const PROPS=['pine','pine2','oak','oak2','bush','rock1','rock2','rock3'], MISC=['missile','rubble3','rubble2','wreck'];
const FACTION=['Confederation','Resistance','Dominion'];
let lib,map,heights,colorImg,miniImg,world,fx,g=null,diffKey='normal',qKey='med',running=false,paused=false,snd=new Sound();
let sel=[],selB=null,groups=[[],[],[]],mode='build',stance='guard',amove=false,boxMode=false,place=null,marks=[],anim=new Map(),corpses=[],collapsers=[],seen=new WeakSet(),beams=[],timers=[],icons={},slow=1,intro=null,tNow=0;
const _m=new M4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_p=new V3(),_s=new V3();
const ov=$('ov'),octx=ov.getContext('2d'),mini=$('mini'),mctx=mini.getContext('2d');
// ---------------- quality ----------------
function autoQuality(){const mob=/Android|iPhone|iPad/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;const mem=navigator.deviceMemory||4,cores=navigator.hardwareConcurrency||4;
  if(mob)return(mem>=6&&cores>=8)?'med':'low'; return 'high';}
// ---------------- boot ----------------
async function boot(){
  try{
    const setP=(f,t)=>{$('bar').firstChild.style.width=(f*100|0)+'%';if(t)$('ld').textContent=t;};
    const [mj,hb,ci,mi]=await Promise.all([fetch('assets/map3d.json').then(r=>r.json()),fetch('assets/heights.bin').then(r=>r.arrayBuffer()),loadImg('assets/color.webp'),loadImg('assets/minimap.png')]);
    map=mj;heights=new Float32Array(hb);colorImg=ci;miniImg=mi;setP(.2,'Loading 3D models…');
    lib=new ModelLib('assets/models/');const names=[...UNITS,...BLD,...PROPS,...MISC];
    await lib.load(names,(n,t)=>setP(.2+.75*n/t));setP(1,'Ready');
    qKey=autoQuality();showStart();
    if(new URLSearchParams(location.search).get('auto')){window.__gw.quick();}
  }catch(e){$('ld').textContent='Could not load: '+e.message;console.error(e);}
}
const loadImg=src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error('image '+src));i.src=src;});
function showStart(){
  $('ovb').innerHTML=`<h1>GLOBAL WAR</h1><div class="sub">Three kingdoms. One survivor.</div>
  <p>You lead the <b style="color:#6aa8ff">Confederation</b> (south‑west). The <b style="color:#ff6a5a">Resistance</b> (south‑east) and the <b style="color:#ffd24a">Dominion</b> (north) fight you <i>and each other</i> across a river‑split battlefield. Last base standing wins.</p>
  <h2>Difficulty</h2><div class="row" id="dif"><button data-d="easy">Easy</button><button data-d="normal" class="on">Normal</button><button data-d="hard">Hard</button></div>
  <h2>Graphics</h2><div class="row" id="qlt"><button data-q="low">Low</button><button data-q="med">Medium</button><button data-q="high">High</button></div>
  <div class="row"><button class="big on" id="go">▶ Start battle</button></div>
  <p style="font-size:11.5px"><b>Touch:</b> tap a unit to select, tap ground to move, tap enemy to attack, long‑press ground = attack‑move, drag to scroll, pinch to zoom, twist to rotate. <b>Generators</b> heal all your buildings. The <b>Laboratory</b> unlocks medics, repair trucks, advanced tanks and battlefield boosters. Your HQ fires a ballistic missile on a timer — so do theirs.</p>`;
  const setOn=(id,k,v)=>[...$(id).children].forEach(b=>b.classList.toggle('on',b.dataset[k]===v));setOn('dif','d',diffKey);setOn('qlt','q',qKey);
  $('dif').onclick=e=>{const d=e.target.dataset.d;if(d){diffKey=d;setOn('dif','d',d);}};$('qlt').onclick=e=>{const d=e.target.dataset.q;if(d){qKey=d;setOn('qlt','q',d);}};
  $('go').onclick=()=>{snd.unlock();$('ovm').style.display='none';start();};$('ovm').style.display='flex';
}
// ---------------- game start ----------------
function start(){
  if(world){try{world.r.dispose();}catch(e){}}
  const q=QUAL[qKey];world=new World($('cv'),map,heights,colorImg,lib,q);fx=new FX(world,q,snd);
  g=GW.newGame(map,diffKey);sel=[];selB=null;groups=[[],[],[]];place=null;marks=[];anim.clear();corpses=[];collapsers=[];beams=[];timers=[];mode='build';amove=false;boxMode=false;paused=false;running=true;slow=1;
  map._hard=new Set();for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(map.blocked[j][i]==='1'&&(i<4||j<4||i>N-5||j>N-5))map._hard.add(j*N+i);
  resize();makeIcons();
  const hq=g.blds.find(b=>b.team===0&&b.key==='hq'),c=world.cam3;
  const to={tx:hq.x+4,tz:hq.y-3,dist:44,yaw:.1,pitch:.93};intro={t:0,dur:4.2,from:{tx:60,tz:62,dist:88,yaw:-.7,pitch:.62},to};Object.assign(c,intro.from);
  toast('Build a Generator and Infantry Centre. Generators heal your base.','g');
  refreshDock(true);
}
function resize(){if(!world)return;const w=innerWidth,h=innerHeight;world.setView(w,h);ov.width=w;ov.height=h;}
addEventListener('resize',resize);
// ---------------- static model groups (icons / ghost) ----------------
function buildStatic(key,real,team=0,col){
  const d=lib.defs[key],grp=new THREE.Group();
  for(const L of d.layers){let m;
    if(real){m=getMat(L.mk).clone();if(L.mk==='TEAM')m.color.copy(TEAMCOL[team]);else if(L.mk==='BODY')m.color.copy(BODYCOL[team]);}
    else m=new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.5,depthWrite:false,toneMapped:false});
    const mesh=new THREE.Mesh(L.geom,m);if(L.part!=='hull'){const v=d.piv[L.part];mesh.position.copy(v);} grp.add(mesh);}
  return grp;
}
function makeIcons(){
  if(Object.keys(icons).length)return;
  try{
    const W=132,H=100,cv=document.createElement('canvas');cv.width=W;cv.height=H;const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(W,H,false);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=.95;r.setClearColor(0,0);
    const sc=new THREE.Scene();const pm=new THREE.PMREMGenerator(r),es=new THREE.Scene(),sk=new Sky();sk.scale.setScalar(450);sk.material.uniforms.sunPosition.value.set(.5,.6,.4);es.add(sk);sc.environment=pm.fromScene(es,0,.1,1000).texture;sc.environmentIntensity=.8;
    const dl=new THREE.DirectionalLight('#fff3e0',2.6);dl.position.set(-3,5,4);sc.add(dl);sc.add(new THREE.HemisphereLight('#bcd2ff','#665540',.8));
    const cam=new THREE.PerspectiveCamera(30,W/H,.1,100);
    const keys=[...UNITS,...Object.keys(B)];
    for(const k of keys){const isB=!!B[k];const sp=isB?B[k].sp:k;let grp=buildStatic(sp,true,0);const gr=new THREE.Group();gr.add(grp);
      if(isB&&B[k].tur){const t=buildStatic(B[k].tur,true,0);t.position.y=.46;gr.add(t);}
      gr.rotation.y=-.55;sc.add(gr);const bb=new THREE.Box3().setFromObject(gr),sz=bb.getSize(new V3()),ctr=bb.getCenter(new V3());const rad=Math.max(sz.x,sz.z*1.1,sz.y*1.5)*.5+.3;
      cam.position.set(ctr.x+rad*1.7,ctr.y+rad*1.45,ctr.z+rad*2.5);cam.lookAt(ctr.x,ctr.y-sz.y*.05,ctr.z);r.render(sc,cam);icons[k]=cv.toDataURL('image/png');sc.remove(gr);
      gr.traverse(o=>{if(o.isMesh)o.material.dispose();});}
    pm.dispose();r.dispose();r.forceContextLoss();
  }catch(e){console.warn('icons failed',e);}
}
const icon=k=>icons[k]||'';
// ---------------- helpers ----------------
function wrap(a){while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;}
function turnTo(a,w,s){const d=wrap(w-a);return Math.abs(d)<=s?w:a+Math.sign(d)*s;}
function compose(x,y,z,yaw,pitch,roll,sx,sy,sz){_e.set(roll,yaw,pitch,'YZX');_q.setFromEuler(_e);return _m.compose(_p.set(x,y,z),_q,_s.set(sx,sy??sx,sz??sx));}
function getAnim(id,a0){let A=anim.get(id);if(!A){A={ty:a0,rec:0,ph:Math.random()*6,sw:0,mv:0,pit:0};anim.set(id,A);}return A;}
const aimsHigh=d=>d.pj==='arty'||d.pj==='ballistic';
// ---------------- per-frame entity drawing ----------------
function drawEntities(dt){
  const c=world.cam3,R=c.dist*1.75+16,t=world.t;
  for(const k in world.pools)world.pools[k].begin();
  const P=k=>world.pool(k,k==='rifleman'||k==='rocketeer'||k==='medic'?170:k==='colossus'?14:/^(hq|cpost|gen|barracks|lfac|hfac|afac|tech|lab|rkt|bunker|mg_turret|at_turret)$/.test(k)?48:k==='wreck'||k==='rubble3'||k==='rubble2'?90:100);
  world.ringBegin();const GREEN=new THREE.Color('#5dff8a'),CY=new THREE.Color('#6bd0ff'),MARK=new THREE.Color('#ffd24a');
  const selSet=new Set(sel.map(u=>u.id));
  for(const u of g.units){
    if(Math.abs(u.x-c.tx)>R||Math.abs(u.y-c.tz)>R)continue;
    const d=u.d,A=getAnim(u.id,u.a),y=world.hAt(u.x,u.y),inf=!!d.inf;let pitch=0,roll=0;
    if(!inf){const L=Math.max(.8,d.r*1.05),cs=Math.cos(u.a),sn=Math.sin(u.a);const hf=world.hAt(u.x+cs*L,u.y+sn*L),hb=world.hAt(u.x-cs*L,u.y-sn*L),hp=world.hAt(u.x-sn*L*.7,u.y+cs*L*.7),hm=world.hAt(u.x+sn*L*.7,u.y-cs*L*.7);pitch=Math.atan2(hf-hb,2*L);roll=-Math.atan2(hp-hm,2*L*.7);}
    let tgt=u.ord&&u.ord.t==='atk'?g.byId.get(u.ord.id):(u.tg?g.byId.get(u.tg):null);
    const want=tgt?Math.atan2(tgt.y-u.y,tgt.x-u.x):u.a;A.ty=turnTo(A.ty,want,dt*(d.pj==='arty'?1.6:3.6));
    const dist=tgt?Math.hypot(tgt.x-u.x,tgt.y-u.y):0; const wp=aimsHigh(d)||d.key==='mlrs'?(tgt?Math.min(1.0,.3+dist*.03):.12):(d.pj==='rocket'&&!inf?(tgt?.45:.08):0);A.pit+= (wp-A.pit)*Math.min(1,dt*3);
    A.rec=Math.max(0,A.rec-dt*5);
    if(u.mv){A.ph+=dt*(u.d.sp*(inf?4:2.2));A.sw+=((Math.sin(A.ph)*.85)-A.sw)*Math.min(1,dt*14);}else A.sw*=Math.max(0,1-dt*10);
    const bob=inf&&u.mv?Math.abs(Math.sin(A.ph))*.05:0;
    compose(u.x,y+bob,u.y,-u.a,pitch,roll,d.sc);
    const pool=P(u.key);if(pool)pool.push(_m,u.team,{turret:-wrap(A.ty-u.a),pitch:A.pit,recoil:A.rec*.32,swing:A.sw,tint:(g.t-u.hit<.12)?2.2:1});
    if(selSet.has(u.id))world.ring(u.x,u.y,d.r*1.4+.35,GREEN);
    if(!inf&&u.mv&&Math.random()<dt*u.d.sp*5*fx.k)fx.dustTrail(u.x-Math.cos(u.a)*d.r,u.y-Math.sin(u.a)*d.r,d.r*1.5,Math.cos(u.a),Math.sin(u.a));
    if(u.hp<u.mhp*.4&&!inf&&Math.random()<dt*3*fx.k)fx.wreckSmoke(u.x,y+.8,u.y,.9);
    if(u.hp<u.mhp*.22&&!inf&&Math.random()<dt*4*fx.k)fx.wreckFire(u.x,y+.7,u.y,.8);
  }
  for(const b of g.blds){
    if(Math.abs(b.x-c.tx)>R+6||Math.abs(b.y-c.tz)>R+6)continue;
    const d=b.d,y=world.hAt(b.x,b.y),prog=b.done?1:Math.max(.1,b.bp/b.bt),s=b.key==='rkt'?.9:1,pw=g.pr[b.team];
    const sh=(!b.done&&Math.random()<dt*10*fx.k)?1:0;
    let sy=s*(.18+.82*prog);const shk=(!b.done)?Math.sin(t*40)*.01:0;compose(b.x+shk,y-(1-prog)*.15,b.y,0,0,0,s,sy,s);
    const flash=(g.t-b.hit<.1)?1.7:1;
    const pool=P(d.sp);const a={spin:t*(b.done?3.2*pw:0),turret:-(b.a||0),pitch:b.tg?.35:.1,recoil:0,tint:flash};if(d.gun){let A=getAnim(b.id,b.a);A.rec=Math.max(0,A.rec-dt*5);a.recoil=A.rec*.3;}
    if(pool)pool.push(_m,b.team,a);
    if(d.tur){const tp=P(d.tur);if(tp){compose(b.x,y+.46,b.y,0,0,0,1,1,1);const A=getAnim(b.id,b.a);tp.push(_m,b.team,{turret:-(b.a||0),pitch:0,recoil:A.rec*.25,tint:flash});}}
    if(!b.done&&sh)fx.smoke.spawn({x:b.x+(Math.random()-.5)*d.w,y:y+.2,z:b.y+(Math.random()-.5)*d.h,vy:.6,life:1.2,s0:.5,s1:1.6,a0:.3,c0:[.6,.5,.4],c1:[.5,.45,.4],drag:1});
    const hf=b.hp/b.mhp;if(b.done&&hf<.5&&Math.random()<dt*2.4*fx.k)fx.wreckSmoke(b.x+(Math.random()-.5)*d.w*.6,y+1.4,b.y+(Math.random()-.5)*d.h*.6,1.3);
    if(b.done&&hf<.28&&Math.random()<dt*4*fx.k)fx.wreckFire(b.x+(Math.random()-.5)*d.w*.6,y+1.2,b.y+(Math.random()-.5)*d.h*.6,1.5);
    if(selB===b)world.ring(b.x,b.y,Math.max(d.w,d.h)*.68,CY);
    if(b.team===0&&b.rally&&selB===b)world.ring(b.rally.x,b.rally.y,.7+.2*Math.sin(t*5),GREEN);
  }
  for(const dc of g.decals){ if(Math.abs(dc.x-c.tx)>R||Math.abs(dc.y-c.tz)>R)continue;const y=world.hAt(dc.x,dc.y);const age=g.t-dc.t;
    if(dc.k==='wreck'){compose(dc.x,y,dc.y,-(dc.a||0),0,0,1.0);const p=P('wreck');if(p)p.push(_m,0,{tint:.55});if(age<16){if(Math.random()<dt*2.4*fx.k)fx.wreckSmoke(dc.x,y+.7,dc.y,.9);if(age<8&&Math.random()<dt*3*fx.k)fx.wreckFire(dc.x,y+.5,dc.y,.7);}}
    else{compose(dc.x,y-.02,dc.y,0,0,0,1);const p=P(dc.k);if(p)p.push(_m,0,{tint:.6});if(age<30&&Math.random()<dt*1.5*fx.k)fx.wreckSmoke(dc.x+(Math.random()-.5)*2,y+.8,dc.y+(Math.random()-.5)*2,1.2);if(age<12&&Math.random()<dt*2*fx.k)fx.wreckFire(dc.x+(Math.random()-.5)*2,y+.6,dc.y+(Math.random()-.5)*2,1);}
  }
  // corpses
  for(let i=corpses.length-1;i>=0;i--){const k=corpses[i];k.t+=dt;
    if(k.inf){const f=Math.min(1,k.t/.35);const pool=P(k.key);if(pool){compose(k.x,world.hAt(k.x,k.z)-(k.t>3?(k.t-3)*.4:0),k.z,-k.a,0,-f*1.5,1.35);pool.push(_m,k.team,{tint:.7});}if(k.t>4.2)corpses.splice(i,1);continue;}
    k.vy-=16*dt;k.x+=k.vx*dt;k.y+=k.vy*dt;k.z+=k.vz*dt;const gy=world.hAt(k.x,k.z);if(k.y<gy){k.y=gy;if(Math.abs(k.vy)>2){k.vy*=-.3;k.vx*=.5;k.vz*=.5;}else{k.vy=0;k.vx*=.85;k.vz*=.85;k.wx=k.wz=0;}}
    k.rx+=k.wx*dt;k.rz+=k.wz*dt;const pool=P(k.key);if(pool){compose(k.x,k.y,k.z,-k.a,k.rz,k.rx,k.sc);pool.push(_m,k.team,{tint:.55});}
    if(k.t<2.5&&Math.random()<dt*10*fx.k)fx.trailSmoke(k.x,k.y+.6,k.z,1.1,1.5,.5),fx.trailFire(k.x,k.y+.6,k.z,.9);
    if(k.t>1.3&&k.vy===0)corpses.splice(i,1);}
  // collapsing buildings
  for(let i=collapsers.length-1;i>=0;i--){const cb=collapsers[i];cb.t+=dt;const f=cb.t/cb.dur;if(f>=1){collapsers.splice(i,1);continue;}
    const y=world.hAt(cb.x,cb.z),sk=(1-f)*.07;const pool=P(B[cb.key].sp);
    if(pool){compose(cb.x+(Math.random()-.5)*sk,y-f*f*1.6,cb.z+(Math.random()-.5)*sk,0,f*.12*cb.dir,f*.1,1,1-f*f*.6,1);pool.push(_m,cb.team,{tint:.5+.5*(1-f)});}
    if(Math.random()<dt*22*fx.k)fx.smoke.spawn({x:cb.x+(Math.random()-.5)*cb.w,y:y+.5+Math.random()*(1-f)*2,z:cb.z+(Math.random()-.5)*cb.h,vx:(Math.random()-.5)*3,vy:1.5,vz:(Math.random()-.5)*3,life:1.8,s0:1.2,s1:4,a0:.5,c0:[.5,.45,.4],c1:[.35,.33,.3],drag:1});
    if(f<.6&&Math.random()<dt*7)fx.debris(cb.x+(Math.random()-.5)*cb.w,y+1.5,cb.z+(Math.random()-.5)*cb.h,2,.7,'rock');}
  for(const k in world.pools)world.pools[k].end();
  world.ringEnd?.();
}
// ---------------- projectiles & missiles ----------------
const beacons=[];
function ensureBeacon(i){if(beacons[i])return beacons[i];const grp=new THREE.Group();const rg=new THREE.RingGeometry(.88,1,64);rg.rotateX(-Math.PI/2);const ring=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:'#ff3322',transparent:true,opacity:.9,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide}));
  const ring2=new THREE.Mesh(rg,ring.material);const cyl=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,60,16,1,true),new THREE.MeshBasicMaterial({color:'#ff3322',transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide}));cyl.position.y=30;grp.add(ring,ring2,cyl);grp.userData={ring,ring2,cyl};world.scene.add(grp);return beacons[i]=grp;}
function drawProjectiles(dt){
  fx.tracerBegin();const mp=world.pool('missile',14);if(mp)mp.begin();
  for(const p of g.projs){
    const hx=world.hAt(p.x,p.y),f=Math.min(1,p.t/Math.max(.001,p.T)),dx=p.tx-p.sx,dz=p.ty-p.sy,D=Math.hypot(dx,dz)||1,ux=dx/D,uz=dz/D;
    const y0=hx+(p.h0||1)*.9,y1=world.hAt(p.tx,p.ty)+.8;
    if(p.pj==='bullet'){const y=y0+(y1-y0)*f;fx.tracer(p.x,y,p.y,ux,(y1-y0)/D*.5,uz,1.6,.05,'#ffd890');}
    else if(p.pj==='shell'){const y=y0+(y1-y0)*f;fx.tracer(p.x,y,p.y,ux,(y1-y0)/D*.6,uz,2.2,.09,'#ffb060');if(Math.random()<dt*30*fx.k)fx.trailSmoke(p.x,y,p.y,.35,.7,.25);}
    else if(p.pj==='rocket'){const y=y0+(y1-y0)*f+Math.sin(f*Math.PI)*.8;fx.tracer(p.x,y,p.y,ux,0,uz,1.1,.1,'#ffffff');fx.trailFire(p.x-ux*.4,y,p.y-uz*.4,.55);if(Math.random()<dt*60*fx.k)fx.trailSmoke(p.x-ux*.6,y,p.y-uz*.6,.5,1.6,.42);}
    else if(p.pj==='arty'){const ap=Math.sin(f*Math.PI)*(3+D*.4),y=y0+(y1-y0)*f+ap;const vy=Math.cos(f*Math.PI)*(3+D*.4)*Math.PI/p.T;fx.tracer(p.x,y,p.y,ux*D/p.T,vy,uz*D/p.T,1.3,.1,'#ff9a50');if(Math.random()<dt*28*fx.k)fx.trailSmoke(p.x,y,p.y,.4,1.2,.3);}
    else if(p.pj==='ballistic'){const ap=Math.sin(f*Math.PI)*(8+D*.55),y=y0+(y1-y0)*f+ap;const vy=Math.cos(f*Math.PI)*(8+D*.55)*Math.PI/p.T,sp=D/p.T;
      if(mp){const dir=new V3(ux*sp,vy,uz*sp).normalize();_q.setFromUnitVectors(new V3(1,0,0),dir);_m.compose(_p.set(p.x,y,p.y),_q,_s.set(.55,.55,.55));mp.push(_m,p.team,{});}
      fx.trailFire(p.x,y,p.y,1.1);if(Math.random()<dt*70*fx.k)fx.trailSmoke(p.x,y,p.y,.9,2.4,.55);}
    else if(p.pj==='rail'){ if(!seen.has(p)){seen.add(p);beams.push({x0:p.sx,z0:p.sy,y0:y0,x1:p.tx,z1:p.ty,y1:y1,t:0,team:p.team});fx.ringFx(p.tx,p.ty,1.6,.3,'#8fc2ff',y1);} }
  }
  for(let i=beams.length-1;i>=0;i--){const b=beams[i];b.t+=dt;if(b.t>.2){beams.splice(i,1);continue;}const dx=b.x1-b.x0,dy=b.y1-b.y0,dz=b.z1-b.z0,L=Math.hypot(dx,dy,dz)||1;fx.tracer((b.x0+b.x1)/2+dx/L*L/2,(b.y0+b.y1)/2+dy/2,(b.z0+b.z1)/2+dz/2,dx,dy,dz,L,.22*(1-b.t/.2)+.03,'#9fd0ff');}
  // ballistic HQ missiles
  let bi=0;
  for(const m of g.miss){
    const bc=ensureBeacon(bi++);bc.visible=true;const ty=world.hAt(m.tx,m.ty),col=m.vic===0?'#ff3322':(m.team===0?'#44ff88':'#ffb030');bc.userData.ring.material.color.set(col);bc.userData.cyl.material.color.set(col);
    bc.position.set(m.tx,ty+.3,m.ty);const pul=1+.06*Math.sin(world.t*9);bc.userData.ring.scale.set(4.4*pul,1,4.4*pul);const f2=((world.t*.9)%1);bc.userData.ring2.scale.set(4.4*(1-f2)+.3,1,4.4*(1-f2)+.3);bc.userData.ring2.material.opacity=.9;bc.userData.cyl.material.opacity=.14+.12*Math.sin(world.t*10);
    const tt=m.t,T=m.T,hq=g.blds.find(b=>b.team===m.team&&b.key==='hq'),hy=hq?world.hAt(m.x0,m.y0)+2.4:6;let pos=null,dir=null;
    if(tt<2.6){const h=Math.pow(tt/2.6,2.1)*85;pos=new V3(m.x0,hy+h,m.y0);dir=new V3((m.tx-m.x0)*.004,1,(m.ty-m.y0)*.004).normalize();
      if(tt<.25&&!m.sfx){m.sfx=1;snd.boom(2,Math.hypot(m.x0-world.cam3.tx,m.y0-world.cam3.tz),true);} }
    else if(tt>T-1.7){const f=(tt-(T-1.7))/1.7,ux=m.tx-m.x0,uz=m.ty-m.y0,L=Math.hypot(ux,uz)||1;pos=new V3(m.tx-ux/L*(1-f)*28,ty+Math.pow(1-f,1.7)*100+.5,m.ty-uz/L*(1-f)*28);dir=new V3(ux/L*28,-(Math.pow(1-f,.7)*100*1.7),uz/L*28).normalize();}
    if(pos&&mp){_q.setFromUnitVectors(new V3(1,0,0),dir);_m.compose(pos,_q,_s.set(.9,.9,.9));mp.push(_m,m.team,{});
      for(let k=0;k<2;k++){fx.trailFire(pos.x-dir.x*1.6,pos.y-dir.y*1.6,pos.z-dir.z*1.6,2.2);}
      for(let k=0;k<(fx.k>.6?4:2);k++)fx.trailSmoke(pos.x-dir.x*(2+k),pos.y-dir.y*(2+k),pos.z-dir.z*(2+k),1.8,3.2,.6);}
    if(tt>T-1.2&&!m.slowed){m.slowed=1;const d=Math.hypot(m.tx-world.cam3.tx,m.ty-world.cam3.tz);if(d<42)slow=.3;}
  }
  for(let i=bi;i<beacons.length;i++)if(beacons[i])beacons[i].visible=false;
  if(mp)mp.end();fx.tracerEnd();
}
// ---------------- sim events -> visuals ----------------
function consume(){
  for(const f of g.fx){
    if(f.t==='boom'){const r=Math.max(.3,f.r);
      if(f.k==='bullet'){fx.smoke.spawn({x:f.x,y:world.hAt(f.x,f.y)+.2,z:f.y,life:.5,vy:.5,s0:.2,s1:.7,a0:.35,c0:[.5,.45,.35],c1:[.5,.45,.35],drag:2});fx.fire.spawn({x:f.x,y:world.hAt(f.x,f.y)+.3,z:f.y,life:.1,s0:.45,s1:.2,c0:[1,.9,.5],c1:[1,.6,.2]});continue;}
      fx.explosion(f.x,f.y,r,f.big);
      if(f.big||r>.7){world.hitProps(f.x,f.y,r*(f.big?1.5:1.25));if(world.blockedCleared(f.x,f.y,r*1.5,g))GW.rebuildNav(g);}
      if(r>=.55)world.crater(f.x,f.y,r*(f.big?1.1:.7),f.big?1.1:.18+r*.1);
      if(f.big===2){flash('#ff9a40');vibrate(120);} }
    else if(f.t==='muz'){fx.muzzle(f.x,f.y,f.a,f.k,f.h||1,f.k==='shell'&&f.h>1.2?2:1);const A=anim.get(f.src);if(A)A.rec=1;}
    else if(f.t==='die'){const y=world.hAt(f.x,f.y);
      if(f.inf){corpses.push({key:f.key,team:f.team,x:f.x,z:f.y,a:f.a,t:0,inf:1});fx.smoke.spawn({x:f.x,y:y+.3,z:f.y,life:.7,vy:.4,s0:.3,s1:.9,a0:.3,c0:[.5,.45,.35],c1:[.5,.45,.35],drag:2});}
      else{fx.explosion(f.x,f.y,f.r*1.5+.4,0);corpses.push({key:f.key,team:f.team,x:f.x,y:y,z:f.y,a:f.a,t:0,vx:(Math.random()-.5)*3,vy:5+Math.random()*3,vz:(Math.random()-.5)*3,rx:0,rz:0,wx:(Math.random()-.5)*5,wz:(Math.random()-.5)*5,sc:U[f.key]?U[f.key].sc:1});
        world.hitProps(f.x,f.y,f.r*1.6);} }
    else if(f.t==='collapse'){const d=B[f.key];collapsers.push({key:f.key,team:f.team,x:f.x,z:f.y,w:f.w,h:f.h,t:0,dur:2.6,dir:Math.random()<.5?-1:1});
      fx.explosion(f.x,f.y,f.w*.85,2);for(let i=0;i<3;i++)timers.push({t:.35+i*.4,fn:()=>fx.explosion(f.x+(Math.random()-.5)*f.w,f.y+(Math.random()-.5)*f.h,f.w*.45,0)});
      world.hitProps(f.x,f.y,f.w*1.4);world.crater(f.x,f.y,f.w*.8,.5);fx.debris(f.x,world.hAt(f.x,f.y)+1,f.y,14,1.3,'rock');}
    else if(f.t==='heal'){const e=g.byId.get(f.tx);if(e)fx.heal(e.x,e.y,f.h);}
    else if(f.t==='repair')fx.repair(f.x,f.y,f.w,f.h);
    else if(f.t==='boost'){const hq=g.blds.find(b=>b.team===f.team&&b.key==='hq');if(hq&&f.team===0){fx.boost(hq.x,hq.y,f.k==='nano'?'#5dff9a':f.k==='adren'?'#6bd0ff':'#ffb030');flash(f.k==='nano'?'#40ff90':f.k==='adren'?'#40b8ff':'#ffa030');snd.ui('boost');}}
  }
  g.fx.length=0;
  for(const m of g.msgs){
    if(m.mi&&m.warn){toast(m.m,'w');snd.warn();vibrate([200,100,200,100,300]);}
    else if(m.warn)toast(m.m,'w'); else if(m.team===0&&m.good){toast(m.m,'g');snd.ui('ready');} else if(m.m.startsWith('Lost')&&m.team===0){toast(m.m,'w');vibrate(60);}
    else if(m.m.startsWith('Faction'))toast(m.m,'');
  }
  g.msgs.length=0;
}
function flash(c){const f=$('flash');f.style.setProperty('--fc',c);f.style.opacity=.9;setTimeout(()=>f.style.opacity=0,120);}
function vibrate(p){try{navigator.vibrate&&navigator.vibrate(p);}catch(e){}}
function toast(t,c){const d=document.createElement('div');d.textContent=t;if(c)d.className=c;$('toast').appendChild(d);setTimeout(()=>{d.style.opacity=0;setTimeout(()=>d.remove(),700);},3400);while($('toast').children.length>3)$('toast').firstChild.remove();}
// ---------------- overlay (hp bars, selection box, ghost label) ----------------
let drag=null;
function drawOverlay(){
  octx.clearRect(0,0,ov.width,ov.height);const c=world.cam3,sc=Math.max(.55,Math.min(1.3,44/c.dist));
  const bar=(x,y,w,f,col)=>{octx.fillStyle='#000b';octx.fillRect(x-w/2-1,y-1,w+2,7);octx.fillStyle=col||(f>.5?'#52e07a':f>.25?'#ffc94a':'#ff4d3a');octx.fillRect(x-w/2,y,w*Math.max(0,Math.min(1,f)),5);};
  const selSet=new Set(sel.map(u=>u.id)),R=c.dist*1.5+10;
  for(const u of g.units){if(Math.abs(u.x-c.tx)>R||Math.abs(u.y-c.tz)>R)continue;if(!(selSet.has(u.id)||u.hp<u.mhp*.995))continue;const p=world.project(u.x,world.hAt(u.x,u.y)+u.d.h*u.d.sc+.5,u.y);if(p[2]>1)continue;
    bar(p[0],p[1]-6,Math.max(22,u.d.r*70*sc),u.hp/u.mhp);octx.fillStyle=['#2f7bff','#ff3b2a','#ffc21a'][u.team];octx.fillRect(p[0]-3,p[1]-14,6,4);}
  for(const b of g.blds){if(Math.abs(b.x-c.tx)>R+8||Math.abs(b.y-c.tz)>R+8)continue;if(!(selB===b||b.hp<b.mhp*.995||!b.done))continue;const p=world.project(b.x,world.hAt(b.x,b.y)+2.6,b.y);if(p[2]>1)continue;const w=Math.max(34,b.d.w*24*sc);
    bar(p[0],p[1],w,b.hp/b.mhp);if(!b.done)bar(p[0],p[1]-9,w,b.bp/b.bt,'#52b0ff');
    if(b.done&&b.q&&b.q.length&&b.team===0)bar(p[0],p[1]+9,w,b.q[0].p/U[b.q[0].key].time,'#52e07a');}
  for(const b of g.blds){if(b.team!==0||b.key!=='hq')continue;}
  if(drag&&drag.box){octx.fillStyle='rgba(80,200,255,.16)';octx.strokeStyle='#6bd0ff';octx.lineWidth=1.5;const r=boxRect(drag);octx.fillRect(r.x,r.y,r.w,r.h);octx.strokeRect(r.x,r.y,r.w,r.h);}
  if(amove){octx.fillStyle='#ffd24a';octx.font='bold 14px system-ui';octx.textAlign='center';octx.fillText('ATTACK‑MOVE: tap destination',ov.width/2,ov.height-170);}
  if(place){const d=B[place.key],p=world.project(place.tx+d.w/2,world.hAt(place.tx+d.w/2,place.ty+d.h/2)+3,place.ty+d.h/2);octx.fillStyle=place.ok?'#9af0b4':'#ff9a8c';octx.font='bold 13px system-ui';octx.textAlign='center';octx.fillText(place.ok?'Tap ✓ to build':'Cannot build here',p[0],p[1]);}
}
// ---------------- minimap ----------------
function drawMini(){
  const W=mini.width,H=mini.height;mctx.drawImage(miniImg,0,0,W,H);const s=W/N;
  mctx.globalAlpha=.9;mctx.fillStyle='#2a6e86';
  for(const b of g.blds){mctx.fillStyle=['#4aa3ff','#ff4d3a','#ffc21a'][b.team];mctx.fillRect(b.tx*s,b.ty*s,Math.max(4,b.d.w*s),Math.max(4,b.d.h*s));}
  for(const u of g.units){mctx.fillStyle=['#9fd0ff','#ff9a80','#ffe27a'][u.team];mctx.fillRect(u.x*s-1.5,u.y*s-1.5,3.4,3.4);}
  for(const m of g.miss){mctx.strokeStyle=m.vic===0?'#ff3322':'#ffb030';mctx.lineWidth=2;mctx.beginPath();mctx.arc(m.tx*s,m.ty*s,4.4*s,0,6.3);mctx.stroke();}
  const c=world.cam3,r=c.dist*.95;mctx.strokeStyle='#fff';mctx.lineWidth=2;mctx.strokeRect((c.tx-r*1.3)*s,(c.tz-r*.8)*s,r*2.6*s,r*1.6*s);
}
// ---------------- input ----------------
const ptrs=new Map();let pinch=null,lastTap={t:0,key:''},keys={},mouse={x:0,y:0,in:false},vel={x:0,z:0},holdT=null;
const cvEl=$('cv');
const boxRect=d=>({x:Math.min(d.x0,d.x),y:Math.min(d.y0,d.y),w:Math.abs(d.x-d.x0),h:Math.abs(d.y-d.y0)});
function ppu(x,z){const c=world.cam.position;const d=Math.hypot(c.x-x,c.y-world.hAt(x,z),c.z-z);return world.h/(2*Math.tan(THREE.MathUtils.degToRad(world.cam.fov/2)))/d;}
function pick(px,py,pref){ // pick entity by projected distance
  let best=null,bs=1e9;
  for(const u of g.units){const p=world.project(u.x,world.hAt(u.x,u.y)+.6,u.y);if(p[2]>1)continue;const rad=Math.max(30,u.d.r*1.8*ppu(u.x,u.y));const d=Math.hypot(p[0]-px,p[1]-py);if(d<rad){const sc=d/rad-(u.team===0?.25:0);if(sc<bs){bs=sc;best=u;}}}
  if(best)return best;
  for(const b of g.blds){const p=world.project(b.x,world.hAt(b.x,b.y)+1,b.y);if(p[2]>1)continue;const rad=Math.max(b.d.w,b.d.h)*.62*ppu(b.x,b.y)+16;const d=Math.hypot(p[0]-px,p[1]-py);if(d<rad&&d<bs){bs=d;best=b;}}
  return best;
}
cvEl.addEventListener('contextmenu',e=>e.preventDefault());
cvEl.addEventListener('pointerdown',e=>{
  if(!running||paused)return;snd.unlock();intro=null;try{cvEl.setPointerCapture(e.pointerId);}catch(_){}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});vel.x=vel.z=0;
  if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),ang:Math.atan2(b.y-a.y,b.x-a.x),dist:world.cam3.dist,yaw:world.cam3.yaw,g0:world.ground((a.x+b.x)/2,(a.y+b.y)/2)};drag=null;clearTimeout(holdT);return;}
  const mouse_=e.pointerType==='mouse';drag={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,t:e.timeStamp,btn:e.button,moved:false,mouse:mouse_,pan:(!mouse_&&!boxMode)||e.button===1||e.button===2,box:false,g0:world.ground(e.clientX,e.clientY)};
});
cvEl.addEventListener('pointermove',e=>{
  mouse.x=e.clientX;mouse.y=e.clientY;mouse.in=true;const p=ptrs.get(e.pointerId);if(p){p.x=e.clientX;p.y=e.clientY;}
  if(place&&e.pointerType==='mouse'){setGhost(e.clientX,e.clientY);}
  if(pinch&&ptrs.size===2){const[a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y),ang=Math.atan2(b.y-a.y,b.x-a.x);const c=world.cam3;c.dist=pinch.dist*pinch.d/Math.max(20,d);c.yaw=pinch.yaw-wrap(ang-pinch.ang);world.updateCam(0);
    const gn=world.ground((a.x+b.x)/2,(a.y+b.y)/2);c.tx+=pinch.g0[0]-gn[0];c.tz+=pinch.g0[1]-gn[1];return;}
  if(!drag||!p)return;drag.x=e.clientX;drag.y=e.clientY;
  if(!drag.moved&&Math.hypot(drag.x-drag.x0,drag.y-drag.y0)>10){drag.moved=true;clearTimeout(holdT);if(!drag.pan&&drag.btn===0)drag.box=true;}
  if(drag.pan&&drag.moved){const gn=world.ground(e.clientX,e.clientY),c=world.cam3,dx=drag.g0[0]-gn[0],dz=drag.g0[1]-gn[1];c.tx+=dx;c.tz+=dz;vel.x=dx/Math.max(.008,1/60);vel.z=dz/Math.max(.008,1/60);world.updateCam(0);}
});
function endP(e){
  if(!ptrs.delete(e.pointerId))return;clearTimeout(holdT);if(pinch){if(ptrs.size<2)pinch=null;drag=null;return;}
  const d=drag;drag=null;if(!d||!running||paused||d.done)return;
  if(d.box){boxSelect(d);return;} if(d.moved&&d.pan){const s=Math.hypot(vel.x,vel.z);if(s>40){vel.x*=.5;vel.z*=.5;}else{vel.x=vel.z=0;}return;}
  if(!d.moved){ if(!d.mouse&&e.timeStamp-d.t>=560&&sel.length&&!place&&!amove){const[x,z]=world.ground(d.x,d.y);issue(x,z,true);vibrate(30);} else if(e.timeStamp-d.t<2500)tap(d.x,d.y,d.mouse,d.btn); }
}
cvEl.addEventListener('pointerup',endP);cvEl.addEventListener('pointercancel',endP);cvEl.addEventListener('pointerleave',()=>mouse.in=false);
cvEl.addEventListener('wheel',e=>{e.preventDefault();world.cam3.dist*=e.deltaY<0?.92:1.08;},{passive:false});
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(!running)return;const k=e.key;if(/^[1-3]$/.test(k)){const i=+k-1;if(e.ctrlKey){groups[i]=sel.map(u=>u.id);e.preventDefault();}else recall(i);}
  if(k==='Escape'){cancelPlace();amove=false;$('bAm').classList.remove('on');sel=[];selB=null;refreshDock(true);} if(k==='a'&&sel.length&&!e.ctrlKey){amove=true;$('bAm').classList.add('on');} if(k==='h')toggleStance();});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function setGhost(px,py){if(!place)return;const[x,z]=world.ground(px,py),d=B[place.key];place.tx=Math.round(x-d.w/2);place.ty=Math.round(z-d.h/2);}
function tap(px,py,isMouse,btn){
  const[wx,wz]=world.ground(px,py);const e=pick(px,py);
  if(place){setGhost(px,py);if(isMouse&&btn===0){confirmPlace();}else if(isMouse&&btn===2){cancelPlace();}else $('gb').style.display='flex';return;}
  const right=isMouse&&btn===2,own=e&&e.team===0,foe=e&&e.team!==0;
  if(amove&&sel.length){amove=false;$('bAm').classList.remove('on');issue(wx,wz,true);return;}
  if(isMouse&&!right){ if(sel.length&&foe){attack(e);return;} if(own){selectEnt(e);return;} sel=[];selB=null;refreshDock(true);return; }
  if(right){ if(sel.length){foe?attack(e):issue(wx,wz,false);} else if(selB&&selB.d.prod&&selB.team===0)setRally(wx,wz); return; }
  if(own){selectEnt(e);return;} if(foe&&sel.length){attack(e);return;} if(sel.length){issue(wx,wz,false);return;}
  if(selB&&selB.d.prod&&selB.team===0&&selB.done){setRally(wx,wz);return;} selB=null;refreshDock(true);
}
function setRally(x,z){selB.rally={x,y:z};marks.push({x,z,t:.6,c:'#5dff8a'});snd.ui('ok');}
function issue(x,z,am){const list=sel.filter(u=>u.hp>0&&u.team===0&&!u.d.w);if(!list.length)return;x=Math.max(4,Math.min(N-4,x));z=Math.max(4,Math.min(N-4,z));GW.groupMove(g,list,x,z,am);marks.push({x,z,t:.6,c:am?'#ffd24a':'#5dff8a'});snd.ui('ok');}
function attack(e){for(const u of sel)if(u.hp>0)GW.orderAttack(u,e);marks.push({x:e.x,z:e.y,t:.6,c:'#ff4d3a'});snd.ui('ok');}
function selectEnt(e){
  const now=performance.now();
  if(e.d.w){selB=e;sel=[];if(e.d.prod||e.key==='tech'||e.d.boost)mode='sel';refreshDock(true);return;}
  selB=null;
  if(now-lastTap.t<400&&lastTap.key===e.key){const R=world.cam3.dist*1.2;sel=g.units.filter(u=>u.team===0&&u.key===e.key&&Math.abs(u.x-world.cam3.tx)<R*1.6&&Math.abs(u.y-world.cam3.tz)<R);lastTap.t=0;}
  else{sel=[e];lastTap={t:now,key:e.key};}
  refreshDock(true);
}
function boxSelect(d){const r=boxRect(d);if(r.w<8&&r.h<8)return;sel=g.units.filter(u=>{if(u.team!==0)return false;const p=world.project(u.x,world.hAt(u.x,u.y)+.5,u.y);return p[2]<1&&p[0]>=r.x&&p[0]<=r.x+r.w&&p[1]>=r.y&&p[1]<=r.y+r.h;});selB=null;if(sel.length)snd.ui('ok');refreshDock(true);}
const press=(el,fn)=>el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();snd.unlock();fn(e);});
press($('bStop'),()=>{for(const u of sel)GW.orderStop(u);});
function toggleStance(){stance=stance==='guard'?'hold':'guard';for(const u of sel)u.stance=stance;$('bStance').innerHTML=stance==='guard'?'🛡<br>Guard':'✋<br>Hold';}
press($('bStance'),toggleStance);press($('bAm'),()=>{amove=!amove;$('bAm').classList.toggle('on',amove);});press($('bBox'),()=>{boxMode=!boxMode;$('bBox').classList.toggle('on',boxMode);});
press($('bAll'),()=>{sel=g.units.filter(u=>u.team===0&&u.d.dmg>0);selB=null;refreshDock(true);});
let gH=null;document.querySelectorAll('.grp1').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();const i=+b.dataset.g;gH=setTimeout(()=>{groups[i]=sel.map(u=>u.id);gH=null;b.classList.add('on');toast('Group '+(i+1)+' saved ('+sel.length+')','g');setTimeout(()=>b.classList.remove('on'),500);},520);});
  b.addEventListener('pointerup',()=>{if(gH){clearTimeout(gH);gH=null;recall(+b.dataset.g,true);}});b.addEventListener('pointerleave',()=>{clearTimeout(gH);gH=null;});});
function recall(i,center){const s=groups[i].map(id=>g.byId.get(id)).filter(u=>u&&u.hp>0&&!u.d.w);if(!s.length){toast('Group '+(i+1)+' empty — hold the button to save your selection');return;}sel=s;selB=null;if(center){world.cam3.tx=s[0].x;world.cam3.tz=s[0].y;}refreshDock(true);}
press($('tBuild'),()=>{mode='build';refreshDock(true);});press($('tSel'),()=>{if(selB){mode='sel';refreshDock(true);}});press($('tBoost'),()=>{mode='boost';refreshDock(true);});
press($('tMin'),()=>{const w=$('dockwrap');w.classList.toggle('min');$('tMin').textContent=w.classList.contains('min')?'▴':'▾';});
press($('gOk'),confirmPlace);press($('gNo'),cancelPlace);
press($('snd'),()=>{snd.on=!snd.on;$('snd').textContent=snd.on?'🔊':'🔇';});
press($('fs'),async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen({navigationUI:'hide'});try{await screen.orientation.lock('landscape');}catch(e){}}else document.exitFullscreen();}catch(e){}});
press($('mnu'),()=>{paused=true;$('ovb').innerHTML=`<h1>Paused</h1><h2>Graphics</h2><div class="row" id="qlt"><button data-q="low">Low</button><button data-q="med">Medium</button><button data-q="high">High</button></div><div class="row"><button class="big on" id="rs">Resume</button><button class="big" id="rg">New battle</button></div>`;
  [...$('qlt').children].forEach(b=>b.classList.toggle('on',b.dataset.q===qKey));$('qlt').onclick=e=>{const d=e.target.dataset.q;if(d){qKey=d;[...$('qlt').children].forEach(b=>b.classList.toggle('on',b.dataset.q===d));toast('Applies on next battle');}};
  $('ovm').style.display='flex';$('rs').onclick=()=>{$('ovm').style.display='none';paused=false;};$('rg').onclick=()=>{running=false;paused=false;showStart();};});
$('ov').addEventListener('contextmenu',e=>e.preventDefault());
// minimap
let md=false;const mpos=e=>{const r=mini.getBoundingClientRect();return[(e.clientX-r.left)/r.width*N,(e.clientY-r.top)/r.height*N];};
mini.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{mini.setPointerCapture(e.pointerId);}catch(_){}md=true;intro=null;const[x,z]=mpos(e);world.cam3.tx=x;world.cam3.tz=z;});
mini.addEventListener('pointermove',e=>{if(!md)return;const[x,z]=mpos(e);world.cam3.tx=x;world.cam3.tz=z;});mini.addEventListener('pointerup',()=>md=false);
// ---------------- placement ----------------
let ghost=null,ghostKey='';
function updateGhost(){
  if(!place){if(ghost)ghost.visible=false;return;}
  if(ghostKey!==place.key){if(ghost)world.scene.remove(ghost);const d=B[place.key];ghost=new THREE.Group();const base=buildStatic(d.sp,false,0,'#33ff77');ghost.add(base);if(d.tur){const t=buildStatic(d.tur,false,0,'#33ff77');t.position.y=.46;ghost.add(t);}
    const fp=new THREE.Mesh(new THREE.PlaneGeometry(d.w,d.h),new THREE.MeshBasicMaterial({color:'#33ff77',transparent:true,opacity:.28,depthWrite:false,toneMapped:false}));fp.rotation.x=-Math.PI/2;fp.position.y=.2;ghost.add(fp);ghost.userData.fp=fp;ghost.userData.base=base;ghostKey=place.key;world.scene.add(ghost);}
  const d=B[place.key],cx=place.tx+d.w/2,cz=place.ty+d.h/2;ghost.visible=true;ghost.position.set(cx,world.hAt(cx,cz),cz);const ok=GW.canPlace(g,0,place.key,place.tx,place.ty)&&g.cr[0]>=d.cost;place.ok=ok;
  const col=ok?'#33ff77':'#ff4433';ghost.traverse(o=>{if(o.isMesh)o.material.color.set(col);});
  const t=world.t;for(const b of g.blds)if(b.team===0&&b.done)world.ring(b.x,b.y,(d.rad||12)+Math.sin(t*3)*.0,new THREE.Color('#4aa3ff'));
}
function confirmPlace(){if(!place)return;const d=B[place.key];if(!GW.canPlace(g,0,place.key,place.tx,place.ty)){toast('Cannot build there — stay near your buildings, on open ground','w');snd.ui('no');return;}if(g.cr[0]<d.cost){toast('Not enough credits','w');snd.ui('no');return;}GW.place(g,0,place.key,place.tx,place.ty,false);snd.ui('ok');cancelPlace();}
function cancelPlace(){place=null;$('gb').style.display='none';if(ghost)ghost.visible=false;}
// ---------------- dock / HUD ----------------
let dockSig='';
const card=o=>`<div class="card${o.off?' off':''}${o.bad?' bad':''}${o.rdy?' rdy':''}" data-a="${o.a}" data-k="${o.k}">${o.n?`<span class="n">${o.n}</span>`:''}<img src="${o.img}"><b>${o.t}</b><i>${o.c}</i>${o.bar!==undefined?`<div class="bar"><u style="width:${o.bar*100|0}%"></u></div>`:''}</div>`;
function refreshDock(force){
  const prodSel=selB&&selB.team===0&&selB.done&&(selB.d.prod||selB.key==='tech');
  if(mode==='sel'&&!prodSel)mode='build';
  $('tBuild').classList.toggle('on',mode==='build');$('tSel').classList.toggle('on',mode==='sel');$('tSel').style.display=selB&&selB.team===0?'':'none';$('tBoost').classList.toggle('on',mode==='boost');$('tBoost').style.display=GW.has(g,0,'lab')?'':'none';
  if(mode==='boost'&&!GW.has(g,0,'lab'))mode='build';
  const bs=Object.keys(BOOST).map(k=>Math.max(0,Math.ceil(g.bst[0][k].ready-g.t))).join(',');
  const sig=mode+'|'+(selB?selB.id+':'+selB.q.map(q=>q.key).join(','):'')+'|'+(g.cr[0]>>4)+'|'+BUILD_ORDER.map(k=>GW.reqOk(g,0,k)?1:0).join('')+'|'+g.blds.length+'|'+JSON.stringify(g.res[0])+(g.rq[0]?g.rq[0].key:'')+(mode==='boost'?bs:'');
  if(!force&&sig===dockSig){updBars();return;}dockSig=sig;let h='';
  if(mode==='build'){for(const k of BUILD_ORDER){const d=B[k],ok=GW.reqOk(g,0,k),aff=g.cr[0]>=d.cost;h+=card({a:'b',k,img:icon(k),t:d.n,c:'$'+d.cost,off:!ok,bad:ok&&!aff});}$('hint').textContent='Tap, then tap the map to position';}
  else if(mode==='boost'){for(const k of Object.keys(BOOST)){const b=BOOST[k],st=g.bst[0][k],cd=Math.max(0,Math.ceil(st.ready-g.t)),act=st.until>g.t;h+=card({a:'x',k,img:icon('tech')||icon('lab'),t:b.n,c:act?'ACTIVE':cd?cd+'s':'$'+b.cost,off:cd>0&&!act,bad:!cd&&g.cr[0]<b.cost,rdy:!cd});}$('hint').textContent=Object.values(BOOST).map(b=>b.d).join(' · ');}
  else if(prodSel&&selB.key==='tech'){for(const k of Object.keys(RES)){const lv=g.res[0][k],r=RES[k],act=g.rq[0]&&g.rq[0].key===k;h+=card({a:'r',k,img:icon('tech'),t:r.n+' '+(lv>=3?'MAX':'L'+lv),c:lv>=3?'—':'$'+r.cost[lv],off:lv>=3,bad:lv<3&&g.cr[0]<r.cost[lv],bar:act?g.rq[0].p/g.rq[0].t:undefined});}$('hint').textContent=Object.values(RES).map(r=>r.d).join(' · ');}
  else if(prodSel){for(const k of selB.d.prod){const d=U[k];if(d.enemyOnly)continue;const n=selB.q.filter(q=>q.key===k).length,lock=d.req&&!GW.has(g,0,d.req);h+=card({a:'u',k,img:icon(k),t:d.n,c:lock?'needs '+B[d.req].n.split(' ')[0]:'$'+d.cost,bad:!lock&&g.cr[0]<d.cost,off:lock,n:n||''});}$('hint').textContent='Tap map = rally point';}
  else if(selB&&selB.team===0){h='<div style="padding:10px;color:#9fb3c2">'+selB.d.n+(selB.d.pw>0?' — powers & heals your base':'')+'</div>';}
  $('dock').innerHTML=h;
  const q=$('q');if(prodSel&&selB.d.prod&&selB.q.length){q.className='has';q.innerHTML=selB.q.map((it,i)=>`<div class="qi" data-i="${i}"><img src="${icon(it.key)}"><div class="bar"><u style="width:${(i?0:Math.min(1,it.p/U[it.key].time))*100|0}%"></u></div></div>`).join('');}else{q.className='';q.innerHTML='';}
}
function updBars(){if(selB&&selB.d.prod){const f=$('q').querySelector('.qi .bar u');if(f&&selB.q[0])f.style.width=Math.min(100,selB.q[0].p/U[selB.q[0].key].time*100)+'%';}
  if(g.rq[0]&&mode==='sel'){const c=$('dock').querySelector(`[data-k="${g.rq[0].key}"] .bar u`);if(c)c.style.width=g.rq[0].p/g.rq[0].t*100+'%';}}
$('dock').addEventListener('pointerdown',e=>{const c=e.target.closest('.card');if(!c||!running)return;snd.unlock();const a=c.dataset.a,k=c.dataset.k;
  if(a==='b'){const d=B[k];if(!GW.reqOk(g,0,k)){const miss=(d.req||[]).filter(r=>!GW.has(g,0,r)).map(r=>B[r].n);toast(d.max&&GW.countB(g,0,k)>=d.max?'Limit reached: '+d.n:'Requires: '+miss.join(', '),'w');snd.ui('no');return;}
    if(g.cr[0]<d.cost){toast('Not enough credits','w');snd.ui('no');return;}const c3=world.cam3;place={key:k,tx:Math.round(c3.tx-d.w/2),ty:Math.round(c3.tz-d.h/2),ok:false};$('gb').style.display='flex';toast('Tap the map to position the '+d.n);}
  else if(a==='u'){if(!GW.queueUnit(g,0,selB,k)){const d=U[k];toast(d.req&&!GW.has(g,0,d.req)?'Requires '+B[d.req].n:g.pop[0]+selB.q.length>=UCAP[0]?'Unit limit reached':g.cr[0]<d.cost?'Not enough credits':'Queue full','w');snd.ui('no');}else snd.ui('ok');refreshDock(true);}
  else if(a==='r'){if(!GW.startResearch(g,0,k)){toast(g.rq[0]?'Research in progress':g.res[0][k]>=3?'Fully researched':'Not enough credits','w');snd.ui('no');}else snd.ui('ok');refreshDock(true);}
  else if(a==='x'){if(!GW.useBoost(g,0,k)){const st=g.bst[0][k];toast(st.ready>g.t?'Cooling down':'Not enough credits','w');snd.ui('no');}refreshDock(true);}});
$('q').addEventListener('pointerdown',e=>{const c=e.target.closest('.qi');if(!c||!selB)return;GW.cancelQueue(g,0,selB,+c.dataset.i);refreshDock(true);});
let hudT=0;
function hud(dt){
  hudT-=dt;if(hudT>0)return;hudT=.12;
  const gens=(g.gens&&g.gens[0])||0;$('cr').textContent='$'+(g.cr[0]|0)+'  +'+g.inc[0].toFixed(0)+'/s';const pw=g.pw[0];$('pw').textContent='⚡ '+pw[0]+'/'+pw[1]+(gens?'  ✚'+gens:'');$('pw').className='p'+(pw[1]>pw[0]?' w':'');$('pop').textContent='👥 '+g.pop[0]+'/'+UCAP[0];
  const fm=s=>Math.max(0,Math.ceil(s))+'s',hqs=[0,1,2].map(t=>g.blds.some(b=>b.team===t&&b.key==='hq'));$('ms').textContent='🚀 '+(hqs[0]?fm(g.mcd[0]):'—')+'  ⚠ '+[1,2].map(t=>hqs[t]?fm(g.mcd[t]):'—').join('/');
  const inc=g.miss.filter(m=>m.vic===0),w=$('warn');if(inc.length){w.style.display='block';w.textContent='⚠ INCOMING BALLISTIC MISSILE — '+Math.max(0,Math.ceil(inc[0].T-inc[0].t))+'s';}else w.style.display='none';
  sel=sel.filter(u=>u.hp>0&&g.byId.has(u.id));if(selB&&(selB.hp<=0||!g.byId.has(selB.id)))selB=null;
  for(let i=0;i<3;i++){const n=groups[i].filter(id=>g.byId.has(id)).length;document.querySelector(`.grp1[data-g="${i}"]`).textContent=n?(i+1)+'·'+n:(i+1);}
  refreshDock(false);
  if(g.over&&running){running=false;end();}
}
function end(){const win=g.over==='win';$('ovb').innerHTML=`<h1 style="color:${win?'#6bff9a':'#ff6a5a'}">${win?'VICTORY':'DEFEAT'}</h1><div class="sub">${win?'Both rival kingdoms have fallen.':'Your base has been destroyed.'}</div><p class="sub">Time ${(g.t/60|0)}:${String(g.t%60|0).padStart(2,'0')} · Enemy units destroyed ${g.kills[0]} · Units lost ${g.lost[0]}</p><div class="row"><button class="big on" id="again">Play again</button></div>`;$('ovm').style.display='flex';$('again').onclick=()=>showStart();}
// ---------------- main loop ----------------
let last=performance.now(),acc=0,fpsA=0,fpsN=0,lowC=0;
function frame(ts){
  const raw=Math.min(.1,(ts-last)/1000);last=ts;requestAnimationFrame(frame);
  if(!world||!g){return;}
  if(running&&!paused){
    slow+=(1-slow)*Math.min(1,raw*1.4);const dt=raw*slow;acc+=dt;let n=0;while(acc>=1/30&&n<5){GW.step(g,1/30);acc-=1/30;n++;consume();} if(n===5)acc=0;
    tNow+=dt;
    // camera control
    const c=world.cam3,sp=(c.dist*.9)*raw;
    if(intro){intro.t+=raw;const f=Math.min(1,intro.t/intro.dur),e=f*f*(3-2*f);for(const k of['tx','tz','dist','yaw','pitch'])c[k]=intro.from[k]+(intro.to[k]-intro.from[k])*e;if(f>=1)intro=null;}
    else{ const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);let mx=0,mz=0;if(keys['arrowleft']||keys['a']&&!sel.length)mx-=1;if(keys['arrowright']||keys['d'])mx+=1;if(keys['arrowup']||keys['w'])mz-=1;if(keys['arrowdown']||keys['s'])mz+=1;
      if(mouse.in&&!drag&&!matchMedia('(pointer:coarse)').matches){const E=12;if(mouse.x<E)mx-=1;if(mouse.x>innerWidth-E)mx+=1;if(mouse.y<E)mz-=1;if(mouse.y>innerHeight-E)mz+=1;}
      c.tx+=(mx*cs+mz*sn)*sp;c.tz+=(-mx*sn+mz*cs)*sp;if(keys['q'])c.yaw+=raw*1.2;if(keys['e'])c.yaw-=raw*1.2;
      if(!(drag&&drag.pan&&drag.moved)&&!pinch){c.tx+=vel.x*raw;c.tz+=vel.z*raw;vel.x*=Math.pow(.02,raw);vel.z*=Math.pow(.02,raw);} }
    // timers
    for(let i=timers.length-1;i>=0;i--){timers[i].t-=dt;if(timers[i].t<=0){timers[i].fn();timers.splice(i,1);}}
    world.update(dt);world.updateCam(raw);updateGhost();
    drawEntities(dt);drawProjectiles(dt);
    for(let i=marks.length-1;i>=0;i--){const m=marks[i];m.t-=raw;if(m.t<=0){marks.splice(i,1);continue;}world.ring(m.x,m.z,.3+(.6-m.t)*1.6,new THREE.Color(m.c));}
    world.ringEnd();fx.update(dt);
    world.render();drawOverlay();hud(raw);if(((fpsN++)&3)===0)drawMini();
    // adaptive resolution
    fpsA+=raw;if(fpsN%90===0){const fps=90/fpsA;fpsA=0;const r=world.r;let pr=r.getPixelRatio();if(fps<26&&pr>.62){r.setPixelRatio(Math.max(.6,pr-.15));lowC++;if(lowC>3&&r.shadowMap.enabled){r.shadowMap.enabled=false;world.sun.castShadow=false;world.terrain.receiveShadow=false;world.scene.traverse(o=>{if(o.material)o.material.needsUpdate=true;});}}else if(fps>56&&pr<QUAL[qKey].pr)r.setPixelRatio(Math.min(QUAL[qKey].pr,devicePixelRatio,pr+.1));}
  } else if(world&&g){world.updateCam(0);world.render();}
}
requestAnimationFrame(frame);
// ---------------- debug / test hooks ----------------
window.__gw={pick:(x,y)=>{const e=pick(x,y);return e&&{k:e.key,t:e.team}},get g(){return g;},get world(){return world;},get fx(){return fx;},GW,
  quick(q,d){qKey=q||qKey;diffKey=d||diffKey;$('ovm').style.display='none';start();intro=null;},
  cam(tx,tz,dist,yaw,pitch){intro=null;Object.assign(world.cam3,{tx,tz,dist,yaw:yaw??0,pitch:pitch??.93});},
  ff(sec){const on=g.fxOn;g.fxOn=false;for(let i=0;i<sec*30&&!g.over;i++)GW.step(g,1/30);g.fxOn=on;g.fx.length=0;g.msgs.length=0;},
  sel(a){sel=a;},selb(b){selB=b;sel=[];mode='sel';refreshDock(true);},place(k,x,y){place={key:k,tx:x,ty:y};},state:()=>({sel:sel.length,selB:selB&&selB.key,mode,corpses:corpses.length}),done:false};
boot();
