// Global War — renderer, input and HUD
(function(){
'use strict';
const {N,U,B,RES,DIFF,BUILD_ORDER,UCAP}=GW; const T=48,TH=48*.819;
const $=id=>document.getElementById(id);
const cv=$('cv'),ctx=cv.getContext('2d'),mini=$('mini'),mctx=mini.getContext('2d');
let A,atlasImg,mapImg,miniImg,map,g=null,diff='normal',running=false,paused=false;
let camX=0,camY=0,zoom=1,dpr=1,VW=0,VH=0,vx=0,vy=0,shake=0;
let sel=[],selB=null,groups=[[],[],[]],mode='build',stance='guard',amove=false,boxMode=false,place=null,marks=[],parts=[],craters=[];
const iconCache={};
// ---------- loading ----------
function loadImg(src){return new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error('Failed to load '+src));i.src=src;});}
async function boot(){
  try{
    const [aj,mj]=await Promise.all([fetch('assets/atlas.json').then(r=>r.json()),fetch('assets/map.json').then(r=>r.json())]);
    A=aj;map=mj; [atlasImg,mapImg,miniImg]=await Promise.all([loadImg('assets/atlas.webp'),loadImg('assets/map.webp'),loadImg('assets/minimap.png')]);
    showStart();
  }catch(e){$('ld').textContent='Could not load game assets: '+e.message;}
}
function showStart(){
  $('ovb').innerHTML=`<h1>GLOBAL WAR</h1><div class="sub">Confederation vs Resistance — destroy every enemy building</div>
  <h2>Difficulty</h2><div class="row" id="dif"><button data-d="easy">Easy</button><button data-d="normal" class="on">Normal</button><button data-d="hard">Hard</button></div>
  <div class="row"><button class="big on" id="go">Start mission</button></div>
  <p><b>Base:</b> pick a building in the Build tab, tap the map to position it, then ✓. Production buildings build their own units — tap one to open its menu.<br>
  <b>Army:</b> tap a unit to select (double-tap = all of that type on screen). Tap ground to move, tap an enemy to attack. Drag to scroll, pinch to zoom, ▭ Box for drag-select. Mouse: left-drag box, right-click orders, WASD/edge scroll.<br>
  <b>Missiles:</b> your HQ launches a ballistic missile on a timer at the densest enemy cluster — and the enemy does the same to you. Spread your base out!</p>`;
  $('dif').onpointerdown=e=>{const d=e.target.dataset.d;if(!d)return;diff=d;[...$('dif').children].forEach(b=>b.classList.toggle('on',b.dataset.d===d));};
  $('go').onpointerdown=()=>{$('ov').style.display='none';start();};
  $('ov').style.display='flex';
}
function start(){
  g=GW.newGame(map,diff); sel=[];selB=null;groups=[[],[],[]];place=null;marks=[];parts=[];craters=[];mode='build';amove=false;boxMode=false;stance='guard';paused=false;running=true;
  const hq=g.blds.find(b=>b.team===0&&b.key==='hq'); zoom=Math.min(1.15,Math.max(.7,Math.min(innerWidth/900,innerHeight/520)*1.05)); resize(); centerOn(hq.x+3,hq.y-2);
  toast('Build a Generator and Infantry Centre, then expand. Missiles launch from HQ on a timer.','g'); lastMissileWarn=0;
}
// ---------- camera ----------
function resize(){dpr=Math.min(2,window.devicePixelRatio||1);VW=innerWidth;VH=innerHeight;cv.width=VW*dpr;cv.height=VH*dpr;clampCam();}
function clampCam(){const mw=map.w,mh=map.h;const vw=VW/zoom,vh=VH/zoom;camX=vw>=mw?(mw-vw)/2:Math.max(0,Math.min(mw-vw,camX));camY=vh>=mh?(mh-vh)/2:Math.max(0,Math.min(mh-vh,camY));}
function centerOn(x,y){camX=x*T-VW/zoom/2;camY=y*TH-VH/zoom/2;clampCam();}
const toWorld=(sx,sy)=>[(sx/zoom+camX)/T,(sy/zoom+camY)/TH];
addEventListener('resize',()=>{if(map)resize();});
// ---------- sprites ----------
const tl=t=>t?'r':'b';
function frame(name,team,dir){return A.frames[name+'|'+team+'|'+dir];}
function spr(name,team,dir,px,py,sc,alpha){
  const f=frame(name,team,dir); if(!f)return null; const an=A.anchors[name];
  const dx=px+(f[4]-an.ax)*sc,dy=py+(f[5]-an.ay)*sc; if(alpha!==undefined)ctx.globalAlpha=alpha;
  ctx.drawImage(atlasImg,f[0],f[1],f[2],f[3],dx,dy,f[2]*sc,f[3]*sc); if(alpha!==undefined)ctx.globalAlpha=1; return [dx,dy,f[2]*sc,f[3]*sc];
}
function dirOf(a){return(((Math.round(a/(Math.PI/4)))%8)+8)%8;}
function icon(key,isB){
  if(iconCache[key])return iconCache[key];
  const nm=isB?B[key].sp:key, f=frame(nm,'b',isB?0:1); if(!f)return'';
  const c=document.createElement('canvas');c.width=112;c.height=88;const x=c.getContext('2d');
  const s=Math.min(104/f[2],80/f[3],isB?1:1.6);x.drawImage(atlasImg,f[0],f[1],f[2],f[3],(112-f[2]*s)/2,(88-f[3]*s)/2,f[2]*s,f[3]*s);
  if(isB&&B[key].tur){const t=frame(B[key].tur,'b',1),ss=s; if(t)x.drawImage(atlasImg,t[0],t[1],t[2],t[3],(112-t[2]*ss)/2+8,(88-t[3]*ss)/2-8,t[2]*ss,t[3]*ss);}
  return iconCache[key]=c.toDataURL();
}
// ---------- effects ----------
function emit(o){if(parts.length<700)parts.push(o);}
function consume(){
  for(const f of g.fx){
    const wx=f.x*T,wy=f.y*TH;
    if(f.t==='boom'){
      const n=Math.min(26,6+f.r*7|0);
      for(let i=0;i<n;i++){const a=Math.random()*6.28,s=(20+Math.random()*80)*(f.r*.55+.3);emit({k:'fire',x:wx,y:wy,vx:Math.cos(a)*s,vy:Math.sin(a)*s*.6-20,l:.5+Math.random()*.5,m:1,sz:(5+Math.random()*9)*(f.r*.5+.5)});}
      for(let i=0;i<n/2;i++){const a=Math.random()*6.28;emit({k:'smoke',x:wx+Math.cos(a)*f.r*12,y:wy+Math.sin(a)*f.r*8,vx:(Math.random()-.5)*14,vy:-14-Math.random()*20,l:1.4+Math.random()*1.4,m:1,sz:9+Math.random()*12*(f.r*.4+.6)});}
      if(f.big){shake=Math.max(shake,f.big===2?14:6);if(f.big===2)craters.push({x:wx,y:wy,r:f.r});}
      else if(f.r>.5)shake=Math.max(shake,1.5);
    }else if(f.t==='muz'){
      emit({k:'flash',x:wx+Math.cos(f.a)*8,y:wy+Math.sin(f.a)*6,vx:0,vy:0,l:.07,m:1,sz:f.k==='bullet'?4:9});
      if(f.k==='shell'||f.k==='arty')emit({k:'smoke',x:wx+Math.cos(f.a)*14,y:wy+Math.sin(f.a)*10,vx:Math.cos(f.a)*10,vy:-6,l:.7,m:1,sz:6});
    }
  }
  g.fx.length=0;
  for(const m of g.msgs){ if(m.team===0&&!m.good&&!m.warn&&m.m.startsWith('Lost'))toast(m.m,'w'); else if(m.warn)toast(m.m,'w'); else if(m.good&&m.team===0)toast(m.m,'g'); else if(m.m.startsWith('Destroyed'))toast(m.m,''); else if(m.m==='Ballistic missile launched')toast('Our ballistic missile is in flight','g'); }
  g.msgs.length=0;
}
function toast(t,c){const d=document.createElement('div');d.textContent=t;if(c)d.className=c;$('toast').appendChild(d);setTimeout(()=>{d.style.opacity=0;setTimeout(()=>d.remove(),700);},3200);while($('toast').children.length>4)$('toast').firstChild.remove();}
let lastMissileWarn=0;
// ---------- drawing ----------
function drawMissileBody(x,y,ang,s){
  ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.scale(s,s);
  ctx.fillStyle='#e9eef2';ctx.fillRect(-26,-5,40,10);ctx.fillStyle='#c33';ctx.beginPath();ctx.moveTo(14,-5);ctx.lineTo(30,0);ctx.lineTo(14,5);ctx.fill();
  ctx.fillStyle='#8a97a3';ctx.fillRect(-26,-9,8,18);ctx.fillRect(-12,-5,2,10);ctx.restore();
}
function draw(){
  const k=dpr*zoom; let sx=0,sy=0; if(shake>.1){sx=(Math.random()-.5)*shake;sy=(Math.random()-.5)*shake;shake*=.88;}
  ctx.setTransform(1,0,0,1,0,0); ctx.fillStyle='#1d2a1a'; ctx.fillRect(0,0,cv.width,cv.height);
  ctx.setTransform(k,0,0,k,(-camX+sx)*k,(-camY+sy)*k); ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  ctx.drawImage(mapImg,0,0,map.w,map.h);
  const x0=camX-120,y0=camY-120,x1=camX+VW/zoom+120,y1=camY+VH/zoom+160;
  for(const c of craters){ const gr=ctx.createRadialGradient(c.x,c.y,2,c.x,c.y,c.r*T*.8); gr.addColorStop(0,'rgba(10,8,6,.55)');gr.addColorStop(.6,'rgba(20,14,8,.3)');gr.addColorStop(1,'rgba(20,14,8,0)'); ctx.fillStyle=gr; ctx.beginPath(); ctx.ellipse(c.x,c.y,c.r*T*.8,c.r*TH*.8,0,0,6.3); ctx.fill(); }
  for(const d of g.decals){const px=d.x*T,py=d.y*TH; if(px<x0||px>x1||py<y0||py>y1)continue; spr(d.k,'x',0,px,py,1,d.k==='wreck'?.9:.95);}
  // rally + order marks
  if(selB&&selB.rally&&selB.team===0){const px=selB.rally.x*T,py=selB.rally.y*TH;ctx.strokeStyle='#52e07a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px,py-34);ctx.stroke();ctx.fillStyle='#52e07a';ctx.fillRect(px,py-34,18,11);}
  for(let i=marks.length-1;i>=0;i--){const m=marks[i];m.l-=1/60;if(m.l<=0){marks.splice(i,1);continue;}ctx.strokeStyle=m.c;ctx.lineWidth=2.5;ctx.globalAlpha=m.l*2;ctx.beginPath();ctx.ellipse(m.x*T,m.y*TH,(1-m.l)*22+6,((1-m.l)*22+6)*.8,0,0,6.3);ctx.stroke();ctx.globalAlpha=1;}
  // entities
  const list=[];
  for(const b of g.blds){const px=b.x*T,py=b.y*TH;if(px<x0-100||px>x1+100||py<y0-120||py>y1+100)continue;list.push([py+b.d.h*TH/2,b]);}
  for(const u of g.units){const px=u.x*T,py=u.y*TH;if(px<x0||px>x1||py<y0||py>y1)continue;list.push([py,u]);}
  list.sort((a,b)=>a[0]-b[0]);
  const selSet=new Set(sel.map(u=>u.id));
  for(const[,e]of list){
    const px=e.x*T,py=e.y*TH;
    if(e.d.w){
      const isSel=selB===e;
      if(isSel){ctx.strokeStyle='#6bd0ff';ctx.lineWidth=2.5;ctx.strokeRect(e.tx*T-2,e.ty*TH-2,e.d.w*T+4,e.d.h*TH+4);}
      const al=e.done?undefined:.35+.4*Math.min(1,e.bp/e.bt);
      const r=spr(e.d.sp,tl(e.team),0,px,py,1,al);
      if(e.d.tur){const sd=e.a!==undefined?dirOf(e.a):0;spr(e.d.tur,tl(e.team),sd,px,py-23,1,al);}
      if(r&&(isSel||e.hp<e.mhp||!e.done)){const w=e.d.w*T*.8,bx=px-w/2,by=py-e.d.h*TH/2-8;bar(bx,by,w,6,e.hp/e.mhp,e.team);
        if(!e.done){bar(bx,by-8,w,5,e.bp/e.bt,2);}}
      if(e.done&&e.d.prod&&e.q.length&&e.team===0){const it=e.q[0];bar(px-30,py+e.d.h*TH/2+4,60,5,it.p/U[it.key].time,2);}
    }else{
      const isSel=selSet.has(e.id),rr=e.d.r*T*1.15;
      if(isSel){ctx.strokeStyle='#6bff9a';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(px,py+2,rr+4,(rr+4)*.8,0,0,6.3);ctx.stroke();}
      const r=spr(e.key,tl(e.team),dirOf(e.a),px,py,e.d.sc);
      if(r&&(isSel||e.hp<e.mhp)&&e.hp>0){const w=Math.max(24,e.d.r*T*1.6);bar(px-w/2,r[1]+r[3]*.12-4,w,4,e.hp/e.mhp,e.team);}
      else if(!r){ctx.fillStyle=e.team?'#d33':'#39f';ctx.beginPath();ctx.arc(px,py,8,0,6.3);ctx.fill();}
    }
  }
  // projectiles
  for(const p of g.projs){
    const px=p.x*T,py=p.y*TH;
    if(p.pj==='arty'){const f=Math.min(1,p.t/p.T),h=Math.sin(f*Math.PI)*(30+Math.hypot(p.tx-p.sx,p.ty-p.sy)*7);
      ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.ellipse(px,py,5,3,0,0,6.3);ctx.fill();ctx.fillStyle='#2b2b2b';ctx.beginPath();ctx.arc(px,py-h,3.5,0,6.3);ctx.fill();ctx.fillStyle='#ffcf70';ctx.beginPath();ctx.arc(px,py-h,1.6,0,6.3);ctx.fill();
      if(Math.random()<.5)emit({k:'smoke',x:px,y:py-h,vx:0,vy:-4,l:.5,m:1,sz:4});}
    else if(p.pj==='rocket'){const a=Math.atan2(p.ty-p.sy,p.tx-p.sx);ctx.save();ctx.translate(px,py-8);ctx.rotate(a);ctx.fillStyle='#ddd';ctx.fillRect(-7,-2,12,4);ctx.fillStyle='#f84';ctx.fillRect(-10,-1.5,4,3);ctx.restore();emit({k:'smoke',x:px,y:py-8,vx:0,vy:-3,l:.55,m:1,sz:4});}
    else if(p.pj==='shell'){const a=Math.atan2(p.ty-p.sy,p.tx-p.sx);ctx.strokeStyle='#ffe9a8';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(px-Math.cos(a)*10,py-8-Math.sin(a)*8);ctx.lineTo(px,py-8);ctx.stroke();}
    else{const a=Math.atan2(p.ty-p.sy,p.tx-p.sx);ctx.strokeStyle='#fff3a0';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(px-Math.cos(a)*9,py-8-Math.sin(a)*7);ctx.lineTo(px,py-8);ctx.stroke();}
  }
  // ballistic missiles
  for(const m of g.miss){
    const mine=m.team===0, tx=m.tx*T,ty=m.ty*TH, R=4.2;
    // target reticle
    const pulse=.5+.5*Math.sin(g.t*8); ctx.strokeStyle=mine?'rgba(80,255,140,.9)':'rgba(255,70,50,'+(.55+.4*pulse)+')'; ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(tx,ty,R*T,R*TH,0,0,6.3);ctx.stroke(); ctx.beginPath();ctx.ellipse(tx,ty,R*T*.45,R*TH*.45,0,0,6.3);ctx.stroke();
    ctx.beginPath();ctx.moveTo(tx-20,ty);ctx.lineTo(tx+20,ty);ctx.moveTo(tx,ty-16);ctx.lineTo(tx,ty+16);ctx.stroke();
    ctx.fillStyle='#fff';ctx.font='bold 16px system-ui';ctx.textAlign='center';ctx.fillText(Math.max(0,Math.ceil(m.T-m.t))+'s',tx,ty-R*TH-6);
    if(m.t<1.7){const f=m.t/1.7,y=m.y0*TH-f*f*820,x=m.x0*T;drawMissileBody(x,y,-Math.PI/2,1);emit({k:'fire',x:x,y:y+16,vx:(Math.random()-.5)*20,vy:30+Math.random()*30,l:.4,m:1,sz:8});emit({k:'smoke',x:x,y:y+22,vx:(Math.random()-.5)*10,vy:10,l:1.6,m:1,sz:11});}
    else if(m.t>m.T-1.05){const f=(m.t-(m.T-1.05))/1.05,y=ty-(1-f)*(1-f)*900,x=tx-(1-f)*70;drawMissileBody(x,y,Math.atan2(ty-y,tx-x)+0,1.15);emit({k:'smoke',x:x-14,y:y-6,vx:0,vy:-6,l:.9,m:1,sz:9});emit({k:'fire',x:x-18,y:y-8,vx:0,vy:0,l:.3,m:1,sz:7});}
  }
  // particles
  for(let i=parts.length-1;i>=0;i--){
    const p=parts[i];p.m-=1/60/p.l;if(p.m<=0){parts.splice(i,1);continue;}p.x+=p.vx/60;p.y+=p.vy/60;
    const a=Math.max(0,p.m);
    if(p.k==='smoke'){ctx.globalAlpha=a*.5;ctx.fillStyle='#4d4d4d';ctx.beginPath();ctx.arc(p.x,p.y,p.sz*(1.6-a*.6),0,6.3);ctx.fill();}
    else{ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a;ctx.fillStyle=p.k==='flash'?'#ffe9a0':(a>.55?'#ffd46a':'#ff6a1a');ctx.beginPath();ctx.arc(p.x,p.y,p.sz*(.4+a*.6),0,6.3);ctx.fill();ctx.globalCompositeOperation='source-over';}
    ctx.globalAlpha=1;
  }
  // placement ghost
  if(place){const d=B[place.key];const ok=GW.canPlace(g,0,place.key,place.tx,place.ty);place.ok=ok;
    spr(d.sp,'b',0,(place.tx+d.w/2)*T,(place.ty+d.h/2)*TH,1,.6);if(d.tur)spr(d.tur,'b',1,(place.tx+d.w/2)*T,(place.ty+d.h/2)*TH-23,1,.6);
    ctx.fillStyle=ok?'rgba(80,255,120,.22)':'rgba(255,60,50,.3)';ctx.strokeStyle=ok?'#52e07a':'#ff4d3a';ctx.lineWidth=2;ctx.fillRect(place.tx*T,place.ty*TH,d.w*T,d.h*TH);ctx.strokeRect(place.tx*T,place.ty*TH,d.w*T,d.h*TH);
    // build radius hint
    ctx.setLineDash([6,6]);ctx.strokeStyle='rgba(120,200,255,.35)';ctx.lineWidth=2;for(const b of g.blds)if(b.team===0&&b.done){ctx.beginPath();ctx.ellipse(b.x*T,b.y*TH,(d.rad||12)*T,(d.rad||12)*TH,0,0,6.3);ctx.stroke();}ctx.setLineDash([]);}
  // selection box
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if(drag&&drag.box){ctx.fillStyle='rgba(80,200,255,.15)';ctx.strokeStyle='#6bd0ff';ctx.lineWidth=1.5;const r=boxRect();ctx.fillRect(r.x,r.y,r.w,r.h);ctx.strokeRect(r.x,r.y,r.w,r.h);}
  if(amove){ctx.fillStyle='#ffd24a';ctx.font='bold 13px system-ui';ctx.textAlign='center';ctx.fillText('A-MOVE: tap target location',VW/2,VH-150);}
  drawMini();
}
function bar(x,y,w,h,f,team){ctx.fillStyle='#000a';ctx.fillRect(x-1,y-1,w+2,h+2);ctx.fillStyle=team===2?'#52b0ff':(f>.5?'#52e07a':f>.25?'#ffc94a':'#ff4d3a');ctx.fillRect(x,y,w*Math.max(0,Math.min(1,f)),h);if(team===1){ctx.fillStyle='#ff4d3a';ctx.fillRect(x-1,y-3,w+2,1.5);}}
function drawMini(){
  const W=mini.width,H=mini.height; mctx.drawImage(miniImg,0,0,W,H); const sx=W/N,sy=H/N;
  for(const b of g.blds){mctx.fillStyle=b.team?'#ff4d3a':'#4aa3ff';mctx.fillRect((b.tx)*sx,(b.ty)*sy,b.d.w*sx,b.d.h*sy);}
  for(const u of g.units){mctx.fillStyle=u.team?'#ff8a70':'#9fd0ff';mctx.fillRect(u.x*sx-1,u.y*sy-1,2.4,2.4);}
  for(const m of g.miss){mctx.strokeStyle=m.team?'#ff4d3a':'#52e07a';mctx.beginPath();mctx.arc(m.tx*sx,m.ty*sy,4.2*sx,0,6.3);mctx.stroke();}
  mctx.strokeStyle='#fff';mctx.lineWidth=1.2;mctx.strokeRect(camX/map.w*W,camY/map.h*H,Math.min(W,VW/zoom/map.w*W),Math.min(H,VH/zoom/map.h*H));
}
// ---------- input ----------
const ptrs=new Map(); let drag=null,lastTap={t:0,key:'',x:0,y:0},pinch=null,keys={},mouse={x:0,y:0,in:false,moved:false};
const rectOf=()=>cv.getBoundingClientRect();
function boxRect(a){a=a||drag;return{x:Math.min(a.x0,a.x),y:Math.min(a.y0,a.y),w:Math.abs(a.x-a.x0),h:Math.abs(a.y-a.y0)};}
function hitTest(wx,wy,team){
  let best=null,bd=9;
  for(const u of g.units){if(team!==undefined&&u.team!==team)continue;const d=Math.hypot(u.x-wx,u.y-wy-.35*(u.d.sc>1?.7:.5)); if(d<u.d.r+.55&&d<bd){bd=d;best=u;}}
  if(best)return best;
  for(const b of g.blds){if(team!==undefined&&b.team!==team)continue;if(wx>=b.tx&&wx<=b.tx+b.d.w&&wy>=b.ty-.8&&wy<=b.ty+b.d.h)return b;}
  return null;
}
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{
  if(!running||paused)return; cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:zoom};drag=null;return;}
  const mouseLike=e.pointerType==='mouse';
  drag={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,t:performance.now(),btn:e.button,moved:false,pan:!mouseLike&&!boxMode||(mouseLike&&(e.button===1)),box:false,mouse:mouseLike,lx:e.clientX,ly:e.clientY};
  vx=vy=0;
});
cv.addEventListener('pointermove',e=>{
  mouse.x=e.clientX;mouse.y=e.clientY;mouse.in=true;mouse.moved=true;
  const p=ptrs.get(e.pointerId); if(p){p.x=e.clientX;p.y=e.clientY;}
  if(place&&e.pointerType==='mouse')setGhost(e.clientX,e.clientY);
  if(pinch&&ptrs.size===2){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;const wx=mx/zoom+camX,wy=my/zoom+camY;zoom=Math.max(.55,Math.min(1.6,pinch.z*d/pinch.d));camX=wx-mx/zoom;camY=wy-my/zoom;clampCam();return;}
  if(!drag||!p)return;
  drag.x=e.clientX;drag.y=e.clientY;
  if(!drag.moved&&Math.hypot(drag.x-drag.x0,drag.y-drag.y0)>9){drag.moved=true; if(!drag.pan&&(drag.btn===0)){drag.box=true;} else drag.pan=true; if(drag.mouse&&drag.btn===2)drag.pan=true,drag.box=false;}
  if(drag.pan&&drag.moved){const dx=e.clientX-drag.lx,dy=e.clientY-drag.ly;camX-=dx/zoom;camY-=dy/zoom;vx=-dx/zoom;vy=-dy/zoom;clampCam();}
  drag.lx=e.clientX;drag.ly=e.clientY;
});
function endPtr(e){
  const had=ptrs.delete(e.pointerId); if(!had)return; if(pinch){if(ptrs.size<2)pinch=null;drag=null;return;}
  const d=drag; drag=null; if(!d||!running||paused)return;
  if(d.box){boxSelect(d);return;}
  if(d.moved&&d.pan)return; // finished panning (inertia continues)
  if(!d.moved&&performance.now()-d.t<600)tap(d.x,d.y,d.mouse,d.btn);
}
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);
cv.addEventListener('pointerleave',()=>{mouse.in=false;});
cv.addEventListener('wheel',e=>{e.preventDefault();const wx=e.clientX/zoom+camX,wy=e.clientY/zoom+camY;zoom=Math.max(.55,Math.min(1.6,zoom*(e.deltaY<0?1.1:.91)));camX=wx-e.clientX/zoom;camY=wy-e.clientY/zoom;clampCam();},{passive:false});
function setGhost(sx,sy){const[wx,wy]=toWorld(sx,sy),d=B[place.key];place.tx=Math.round(wx-d.w/2);place.ty=Math.round(wy-d.h/2);}
function tap(sx,sy,isMouse,btn){
  const[wx,wy]=toWorld(sx,sy);
  if(place){ setGhost(sx,sy); if(isMouse&&btn===0){confirmPlace();} else if(isMouse&&btn===2){cancelPlace();} else {$('gb').style.display='flex';} return; }
  const right=isMouse&&btn===2;
  const own=hitTest(wx,wy,0), foe=hitTest(wx,wy,1);
  if(amove&&sel.length){amove=false;$('bAm').classList.remove('on');issue(wx,wy,true);return;}
  if(isMouse&&!right){ // desktop left click = select / attack-target
    if(sel.length&&foe&&!own){attackWith(foe);return;}
    if(own){selectEntity(own,performance.now());return;}
    if(selB&&selB.done&&selB.d.prod&&sel.length===0){} sel=[];selB=null;refreshDock(true);return;
  }
  if(right){ if(sel.length){if(foe)attackWith(foe);else issue(wx,wy,false);} else if(selB&&selB.d.prod&&selB.team===0){selB.rally={x:wx,y:wy};marks.push({x:wx,y:wy,l:.5,c:'#52e07a'});} return; }
  // touch tap
  if(own){selectEntity(own,performance.now());return;}
  if(foe&&sel.length){attackWith(foe);return;}
  if(sel.length){issue(wx,wy,false);return;}
  if(selB&&selB.d.prod&&selB.team===0&&selB.done){selB.rally={x:wx,y:wy};marks.push({x:wx,y:wy,l:.5,c:'#52e07a'});return;}
  selB=null;refreshDock(true);
}
function issue(wx,wy,am){
  const list=sel.filter(u=>u.hp>0&&u.team===0); if(!list.length)return;
  wx=Math.max(2,Math.min(N-2,wx));wy=Math.max(2,Math.min(N-2,wy));
  GW.groupMove(g,list,wx,wy,am); marks.push({x:wx,y:wy,l:.5,c:am?'#ffd24a':'#6bff9a'});
}
function attackWith(e){for(const u of sel)if(u.hp>0)GW.orderAttack(u,e); marks.push({x:e.x,y:e.y,l:.5,c:'#ff4d3a'});}
function selectEntity(e,now){
  if(e.d.w){selB=e;sel=[];mode=(e.d.prod||e.key==='tech')?'sel':mode;refreshDock(true);return;}
  selB=null;
  if(now-lastTap.t<380&&lastTap.key===e.key){ // double tap: same type on screen
    const vw=VW/zoom/T,vh=VH/zoom/TH,cx0=camX/T,cy0=camY/TH;
    sel=g.units.filter(u=>u.team===0&&u.key===e.key&&u.x>=cx0&&u.x<=cx0+vw&&u.y>=cy0&&u.y<=cy0+vh); lastTap.t=0;
  } else { sel=[e]; lastTap={t:now,key:e.key}; }
  refreshDock(true);
}
function boxSelect(d){
  const r=boxRect(d); if(r.w<6&&r.h<6)return; const a=toWorld(r.x,r.y),b=toWorld(r.x+r.w,r.y+r.h);
  const s=g.units.filter(u=>u.team===0&&u.x>=a[0]-.3&&u.x<=b[0]+.3&&u.y>=a[1]-.5&&u.y<=b[1]+.3); sel=s; selB=null; refreshDock(true);
}
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true; if(!running)return;
  const k=e.key; if(/^[1-3]$/.test(k)){const i=+k-1; if(e.ctrlKey||e.metaKey){groups[i]=sel.map(u=>u.id);e.preventDefault();}else recall(i);}
  if(k==='Escape'){cancelPlace();amove=false;$('bAm').classList.remove('on');sel=[];selB=null;refreshDock(true);}
  if(k==='s'&&!e.ctrlKey&&false){}
  if(k==='a'&&sel.length){amove=true;$('bAm').classList.add('on');}
  if(k==='h')toggleStance(); if(k===' '){e.preventDefault();const u=sel[0];if(u)centerOn(u.x,u.y);}
});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
// ---------- command buttons ----------
const press=(el,fn)=>el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();fn(e);});
press($('bStop'),()=>{for(const u of sel)GW.orderStop(u);});
function toggleStance(){stance=stance==='guard'?'hold':'guard';for(const u of sel)u.stance=stance;$('bStance').textContent=stance==='guard'?'🛡 Guard':'✋ Hold';}
press($('bStance'),toggleStance);
press($('bAm'),()=>{amove=!amove;$('bAm').classList.toggle('on',amove);});
press($('bBox'),()=>{boxMode=!boxMode;$('bBox').classList.toggle('on',boxMode);});
press($('bAll'),()=>{sel=g.units.filter(u=>u.team===0&&u.d.dmg>0);selB=null;refreshDock(true);});
let gHold=null;
document.querySelectorAll('.grp').forEach(b=>{
  b.addEventListener('pointerdown',e=>{e.preventDefault();const i=+b.dataset.g;gHold=setTimeout(()=>{groups[i]=sel.map(u=>u.id);gHold=null;b.classList.add('on');toast('Group '+(i+1)+' assigned ('+sel.length+')','g');setTimeout(()=>b.classList.remove('on'),400);},500);});
  const up=()=>{if(gHold){clearTimeout(gHold);gHold=null;recall(+b.dataset.g,true);}};
  b.addEventListener('pointerup',up);b.addEventListener('pointerleave',()=>{if(gHold){clearTimeout(gHold);gHold=null;}});
});
function recall(i,center){const s=groups[i].map(id=>g.byId.get(id)).filter(u=>u&&u.hp>0&&!u.d.w); if(!s.length){toast('Group '+(i+1)+' is empty — hold the button to assign the selection');return;} sel=s;selB=null; if(center)centerOn(s[0].x,s[0].y); refreshDock(true);}
press($('tBuild'),()=>{mode='build';refreshDock(true);});
press($('tSel'),()=>{if(selB&&(selB.d.prod||selB.key==='tech')){mode='sel';refreshDock(true);}});
press($('mnu'),()=>{paused=true;$('ovb').innerHTML='<h1>Paused</h1><div class="row"><button class="big on" id="rs">Resume</button><button class="big" id="rg">Restart</button></div>';$('ov').style.display='flex';$('rs').onpointerdown=()=>{$('ov').style.display='none';paused=false;};$('rg').onpointerdown=()=>{showStart();paused=false;running=false;};});
press($('gOk'),()=>confirmPlace()); press($('gNo'),()=>cancelPlace());
function confirmPlace(){ if(!place)return; if(!GW.canPlace(g,0,place.key,place.tx,place.ty)){toast('Cannot build there — stay near your buildings on clear ground','w');return;} 
  const d=B[place.key]; if(g.cr[0]<d.cost){toast('Not enough credits','w');return;} GW.place(g,0,place.key,place.tx,place.ty,false); cancelPlace(); }
function cancelPlace(){place=null;$('gb').style.display='none';}
// minimap
let mdrag=false; const mpos=e=>{const r=mini.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];};
mini.addEventListener('pointerdown',e=>{e.preventDefault();mini.setPointerCapture(e.pointerId);mdrag=true;const[a,b]=mpos(e);centerOn(a*N,b*N);});
mini.addEventListener('pointermove',e=>{if(!mdrag)return;const[a,b]=mpos(e);centerOn(a*N,b*N);});
mini.addEventListener('pointerup',()=>mdrag=false);
// ---------- dock ----------
let dockSig='';
function card(o){return `<div class="card${o.off?' off':''}${o.bad?' bad':''}" data-a="${o.a}" data-k="${o.k}">${o.n?`<span class="n">${o.n}</span>`:''}<img src="${o.img}"><b>${o.t}</b><i>${o.c}</i>${o.bar!==undefined?`<div class="bar"><u style="width:${o.bar*100|0}%"></u></div>`:''}</div>`;}
function refreshDock(force){
  const prodSel=selB&&selB.team===0&&selB.done&&(selB.d.prod||selB.key==='tech');
  if(mode==='sel'&&!prodSel)mode='build';
  $('tBuild').classList.toggle('on',mode==='build');$('tSel').classList.toggle('on',mode==='sel');$('tSel').style.display=prodSel||selB?'':'none';
  let sig=mode+'|'+(selB?selB.id+':'+selB.q.map(q=>q.key).join(','):'')+'|'+(g.cr[0]>>4)+'|'+BUILD_ORDER.map(k=>GW.reqOk(g,0,k)?1:0).join('')+'|'+g.blds.length+'|'+JSON.stringify(g.res[0])+(g.rq[0]?g.rq[0].key:'');
  if(!force&&sig===dockSig){updBars();return;} dockSig=sig;
  let h='';
  if(mode==='build'){
    for(const k of BUILD_ORDER){const d=B[k],ok=GW.reqOk(g,0,k),aff=g.cr[0]>=d.cost; h+=card({a:'b',k,img:icon(k,true),t:d.n,c:'$'+d.cost,off:!ok,bad:ok&&!aff});}
    $('hint').textContent='Tap to build, then tap the map';
  }else if(prodSel&&selB.key==='tech'){
    for(const k of Object.keys(RES)){const lv=g.res[0][k],r=RES[k]; const act=g.rq[0]&&g.rq[0].key===k; h+=card({a:'r',k,img:icon('tech',true),t:r.n+' '+(lv>=3?'MAX':'L'+lv),c:lv>=3?'—':'$'+r.cost[lv],off:lv>=3,bad:lv<3&&g.cr[0]<r.cost[lv],bar:act?g.rq[0].p/g.rq[0].t:undefined});}
    $('hint').textContent=RES.armor.d+' · '+RES.fire.d+' · '+RES.optics.d+' · '+RES.logi.d;
  }else if(prodSel){
    for(const k of selB.d.prod){const d=U[k]; if(d.enemyOnly)continue;const n=selB.q.filter(q=>q.key===k).length; h+=card({a:'u',k,img:icon(k,false),t:d.n,c:'$'+d.cost,bad:g.cr[0]<d.cost,n:n||''});}
    $('hint').textContent='Tap ground to set rally point';
  }
  $('dock').innerHTML=h;
  const q=$('q'); if(prodSel&&selB.d.prod&&selB.q.length){q.className='has';q.innerHTML=selB.q.map((it,i)=>`<div class="qi" data-i="${i}"><img src="${icon(it.key,false)}"><div class="bar"><u style="width:${(i?0:Math.min(1,it.p/U[it.key].time))*100|0}%"></u></div></div>`).join('');}else{q.className='';q.innerHTML='';}
}
function updBars(){
  if(selB&&selB.d.prod){const f=$('q').querySelector('.qi .bar u'); if(f&&selB.q[0])f.style.width=Math.min(100,selB.q[0].p/U[selB.q[0].key].time*100)+'%';}
  if(g.rq[0]&&mode==='sel'){const c=$('dock').querySelector(`[data-k="${g.rq[0].key}"] .bar u`);if(c)c.style.width=g.rq[0].p/g.rq[0].t*100+'%';}
}
$('dock').addEventListener('pointerdown',e=>{
  const c=e.target.closest('.card'); if(!c||!running)return; const a=c.dataset.a,k=c.dataset.k;
  if(a==='b'){const d=B[k]; if(!GW.reqOk(g,0,k)){const miss=(d.req||[]).filter(r=>!GW.has(g,0,r)).map(r=>B[r].n); toast(d.max&&GW.countB(g,0,k)>=d.max?'Limit reached for '+d.n:'Requires: '+miss.join(', '),'w');return;}
    if(g.cr[0]<d.cost){toast('Not enough credits','w');return;} const hq=g.blds.find(b=>b.team===0&&b.key==='hq'); place={key:k,tx:Math.round(camX/T+VW/zoom/T/2-d.w/2),ty:Math.round(camY/TH+VH/zoom/TH/2-d.h/2),ok:false}; $('gb').style.display=(matchMedia('(pointer:coarse)').matches)?'flex':'none'; toast('Tap the map to position the '+d.n,''); }
  else if(a==='u'){ if(!GW.queueUnit(g,0,selB,k)){ if(g.pop[0]+selB.q.length>=UCAP[0])toast('Unit limit reached','w'); else toast(g.cr[0]<U[k].cost?'Not enough credits':'Queue full','w');} refreshDock(true);}
  else if(a==='r'){ if(!GW.startResearch(g,0,k))toast(g.rq[0]?'Research already in progress':(g.res[0][k]>=3?'Fully researched':'Not enough credits'),'w'); refreshDock(true);}
});
$('q').addEventListener('pointerdown',e=>{const c=e.target.closest('.qi');if(!c||!selB)return;GW.cancelQueue(g,0,selB,+c.dataset.i);refreshDock(true);});
// ---------- HUD ----------
function hud(){
  $('cr').textContent='$'+(g.cr[0]|0)+'  +'+g.inc[0].toFixed(0)+'/s';
  const pw=g.pw[0];$('pw').textContent='⚡ '+pw[0]+'/'+pw[1]; $('pw').className='p'+(pw[1]>pw[0]?' w':'');
  $('pop').textContent='👥 '+g.pop[0]+'/'+UCAP[0];
  const fm=s=>Math.max(0,Math.ceil(s))+'s'; const hqE=g.blds.some(b=>b.team===1&&b.key==='hq'),hqP=g.blds.some(b=>b.team===0&&b.key==='hq');
  $('ms').textContent='🚀 '+(hqP?fm(g.mcd[0]):'—')+'  ⚠ '+(hqE?fm(g.mcd[1]):'—');
  const inc=g.miss.filter(m=>m.team===1); const w=$('warn'); if(inc.length){const m=inc[0];w.style.display='block';w.textContent='⚠ INCOMING BALLISTIC MISSILE — impact in '+Math.max(0,Math.ceil(m.T-m.t))+'s';}else w.style.display='none';
  sel=sel.filter(u=>u.hp>0&&g.byId.has(u.id)); if(selB&&(selB.hp<=0||!g.byId.has(selB.id))){selB=null;}
  for(let i=0;i<3;i++){const n=groups[i].filter(id=>g.byId.has(id)).length;document.querySelector(`.grp[data-g="${i}"]`).textContent=(i+1)+(n?'·'+n:'');}
  refreshDock(false);
  if(g.over&&running){running=false;endScreen();}
}
function endScreen(){
  const win=g.over==='win'; $('ovb').innerHTML=`<h1 style="color:${win?'#6bff9a':'#ff6a5a'}">${win?'VICTORY':'DEFEAT'}</h1><div class="sub">${win?'The Resistance base has fallen.':'Your base has been destroyed.'}</div>
  <p class="sub">Time ${(g.t/60|0)}:${String(g.t%60|0).padStart(2,'0')} · Enemy units destroyed ${g.kills[0]} · Units lost ${g.lost[0]}</p><div class="row"><button class="big on" id="again">Play again</button></div>`;
  $('ov').style.display='flex'; $('again').onpointerdown=()=>showStart();
}
// ---------- main loop ----------
let last=performance.now(),acc=0;
function loop(ts){
  const dt=Math.min(.1,(ts-last)/1000);last=ts;
  if(running&&!paused){
    acc+=dt;let n=0;while(acc>=1/30&&n<5){GW.step(g,1/30);acc-=1/30;n++;} if(n===5)acc=0; consume();
    // keyboard / edge scroll / inertia
    const sp=(900/zoom)*dt; if(keys['arrowleft']||keys['a']&&!sel.length)camX-=sp; if(keys['arrowright']||keys['d'])camX+=sp; if(keys['arrowup']||keys['w'])camY-=sp; if(keys['arrowdown']||keys['s'])camY+=sp;
    if(mouse.in&&mouse.moved&&!drag&&!matchMedia('(pointer:coarse)').matches){const E=14;if(mouse.x<E)camX-=sp;if(mouse.x>VW-E)camX+=sp;if(mouse.y<E)camY-=sp;if(mouse.y>VH-E&&mouse.y<VH)camY+=sp;}
    if(!drag||!drag.pan){camX+=vx;camY+=vy;vx*=.92;vy*=.92;if(Math.abs(vx)<.05)vx=0;if(Math.abs(vy)<.05)vy=0;}
    clampCam(); draw(); hud();
  }else if(g&&running===false&&g.over){draw();}
  requestAnimationFrame(loop);
}
window.__gw={get g(){return g;},start,boot,GW,cam:()=>({camX,camY,zoom,T,TH}),get sel(){return sel;},get selB(){return selB;}};
boot(); requestAnimationFrame(loop);
})();
