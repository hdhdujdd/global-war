// Global War — 2D canvas renderer. Reads simulation state and UI state; never changes game state.
const TEAM=['#2f7bff','#ff3b2a','#ffc21a','#22c55e','#b15cff'];
const TEAM_DARK=['#12305f','#6e1a12','#6b5200','#0f5a2c','#452070'];
const ABBR={hq:'HQ',cpost:'CP',gen:'GEN',barracks:'INF',lfac:'LF',hfac:'HF',afac:'AW',tech:'TC',lab:'LAB',mgb:'MG',atb:'AT',rkt:'RK'};
const N=160, P=8;

export class Renderer2D{
  constructor(canvas){
    this.c=canvas; this.x=canvas.getContext('2d');
    this.cam={cx:60,cy:60,ts:8}; this.dpr=1; this.w=0; this.h=0;
    this.mapCanvas=null;
    this.fogC=document.createElement('canvas'); this.fogC.width=this.fogC.height=N;
    this.fogX=this.fogC.getContext('2d'); this.fogImg=this.fogX.createImageData(N,N);
    this.prevMiss=new Set(); this.booms=[];
  }
  resize(w,h,dpr){ this.w=w; this.h=h; this.dpr=dpr; this.c.width=Math.round(w*dpr); this.c.height=Math.round(h*dpr); }
  fit(){ this.cam.ts=Math.max(4,Math.min(this.w,this.h)/44); this.clamp(); }
  toScreen(x,y){ return [this.w/2+(x-this.cam.cx)*this.cam.ts, this.h/2+(y-this.cam.cy)*this.cam.ts]; }
  toWorld(sx,sy){ return [this.cam.cx+(sx-this.w/2)/this.cam.ts, this.cam.cy+(sy-this.h/2)/this.cam.ts]; }
  clamp(){ this.cam.ts=Math.max(4,Math.min(40,this.cam.ts)); this.cam.cx=Math.max(0,Math.min(N,this.cam.cx)); this.cam.cy=Math.max(0,Math.min(N,this.cam.cy)); }

  buildMap(map){
    const P=10, S=N*P;
    const c=document.createElement('canvas'); c.width=c.height=S; const x=c.getContext('2d');
    // 1. ground: layered value noise blending grass and dirt, with fine grain
    const img=x.createImageData(S,S), d=img.data;
    const hash=(i,j)=>{ const v=Math.sin(i*127.1+j*311.7)*43758.5453; return v-Math.floor(v); };
    const vnoise=(u,v)=>{ const i=Math.floor(u), j=Math.floor(v), fx=u-i, fy=v-j;
      const a=hash(i,j), b=hash(i+1,j), c2=hash(i,j+1), d2=hash(i+1,j+1);
      const sx=fx*fx*(3-2*fx), sy=fy*fy*(3-2*fy);
      return a+(b-a)*sx+(c2-a)*sy+(a-b-c2+d2)*sx*sy; };
    for(let py=0;py<S;py++)for(let px=0;px<S;px++){
      const u=px/P, v=py/P;
      const n=vnoise(u*.18,v*.18)*.55+vnoise(u*.55+7,v*.55+3)*.3+vnoise(u*1.6,v*1.6)*.15;
      const dirt=Math.max(0,Math.min(1,(n-.6)*3.4));
      const grain=(hash(px*.7,py*.7)-.5)*14;
      const k=(py*S+px)*4;
      const teal=Math.max(0,(vnoise(u*.4+20,v*.4+4)-.55)*3);
      d[k]  =234-(234-186)*dirt+(n-.5)*40+grain;
      d[k+1]=204-(204-150)*dirt+(n-.5)*34+grain;
      d[k+2]=146-(146-102)*dirt+(n-.5)*22+grain*.6+teal*6;
      d[k+3]=255;
    }
    x.putImageData(img,0,0);

    // 2. base plazas and dirt roads linking every base to its neighbours and the centre
    const B=map.bases.map(([bx,by])=>[(bx+.5)*P,(by+.5)*P]);
    const centre=[N*P/2,N*P/2];
    const roads=[];
    for(let i=0;i<B.length;i++){ roads.push([B[i],centre]); roads.push([B[i],B[(i+1)%B.length]]); }
    for(const [p1,p2] of roads){
      const mx=(p1[0]+p2[0])/2+(p2[1]-p1[1])*.12, my=(p1[1]+p2[1])/2-(p2[0]-p1[0])*.12;
      x.lineCap='round'; x.lineJoin='round';
      x.strokeStyle='rgba(110,90,62,.5)'; x.lineWidth=P*3.6; x.beginPath(); x.moveTo(p1[0],p1[1]); x.quadraticCurveTo(mx,my,p2[0],p2[1]); x.stroke();
      x.strokeStyle='rgba(206,190,160,.95)'; x.lineWidth=P*2.6; x.beginPath(); x.moveTo(p1[0],p1[1]); x.quadraticCurveTo(mx,my,p2[0],p2[1]); x.stroke();
      x.strokeStyle='rgba(230,200,150,.35)'; x.lineWidth=P*.7; x.beginPath(); x.moveTo(p1[0],p1[1]); x.quadraticCurveTo(mx,my,p2[0],p2[1]); x.stroke();
    }
    for(const [bx,by] of B){
      const gr=x.createRadialGradient(bx,by,P*2,bx,by,P*15);
      gr.addColorStop(0,'rgba(214,186,134,.95)'); gr.addColorStop(.7,'rgba(200,170,120,.8)'); gr.addColorStop(1,'rgba(200,170,120,0)');
      x.fillStyle=gr; x.beginPath(); x.arc(bx,by,P*15,0,6.283); x.fill();
      for(let j=-11;j<=11;j++)for(let i=-11;i<=11;i++){
        if(i*i+j*j>121)continue; const px=bx+i*P*1.15, py=by+j*P*1.15, t=hash(i*5.3+bx,j*4.1+by);
        x.fillStyle=`rgb(${200+t*30|0},${184+t*26|0},${158+t*20|0})`; x.fillRect(px-P*.5,py-P*.5,P*.98,P*.98);
        x.fillStyle='rgba(120,100,70,.35)'; x.fillRect(px+P*.46,py-P*.5,P*.06,P*.98);
      }
    }

    // 3. obstacles: shaded trees in clusters, with a few boulders among them
    const trees=[], rocks=[], flowers=[];
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      if(map.blocked[j][i]!=='1')continue;
      const cx=i*P+P/2, cy=j*P+P/2, r=hash(i*3.1,j*7.3);
      (r<.22?rocks:trees).push([cx,cy,r]);
      if(r>.93)flowers.push([cx+(hash(i,j+9)-.5)*P,cy+(hash(j,i+4)-.5)*P,hash(i+3,j)]);
    }
    for(const [cx,cy,r] of rocks){
      x.fillStyle='rgba(30,30,22,.35)'; x.beginPath(); x.ellipse(cx+P*.35,cy+P*.4,P*.7,P*.4,0,0,6.283); x.fill();
      x.fillStyle='#a88a60'; x.beginPath(); x.arc(cx,cy,P*.62,0,6.283); x.fill();
      x.fillStyle='#e0c9a0'; x.beginPath(); x.arc(cx-P*.18,cy-P*.2,P*.3,0,6.283); x.fill();
    }
    const PAL=[['#3e5a24','#5f7f34','#94ad5a'],['#4f6a2a','#78904a','#b5c47a'],['#5c4a24','#8a7340','#c4aa6a'],['#2f5e2a','#4f8240','#8bb466']];
    for(const [cx,cy,r] of trees){
      const pal=PAL[Math.floor(hash(cx,cy)*PAL.length)];
      x.fillStyle='rgba(20,34,12,.42)'; x.beginPath(); x.ellipse(cx+P*.42,cy+P*.5,P*.85,P*.5,0,0,6.283); x.fill();
      x.fillStyle=pal[0]; x.beginPath(); x.arc(cx,cy,P*.8,0,6.283); x.fill();
      x.fillStyle=pal[1]; x.beginPath(); x.arc(cx-P*.12,cy-P*.1,P*.6,0,6.283); x.fill();
      x.fillStyle=pal[2]; x.beginPath(); x.arc(cx-P*.22,cy-P*.24,P*.32,0,6.283); x.fill();
      x.fillStyle='rgba(255,255,220,.45)'; x.beginPath(); x.arc(cx-P*.3,cy-P*.32,P*.1,0,6.283); x.fill();
    }
    const FL=['#ffd54a','#ff7aa2','#ffffff','#ff9a3c'];
    for(const [fx,fy,r] of flowers){ x.fillStyle=FL[Math.floor(r*FL.length)]; x.beginPath(); x.arc(fx,fy,P*.16,0,6.283); x.fill(); }

    // 4. light falloff toward the edges, for depth
    const vg=x.createRadialGradient(S/2,S/2,S*.35,S/2,S/2,S*.72);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(10,14,12,.45)');
    x.fillStyle=vg; x.fillRect(0,0,S,S);
    this.mapCanvas=c;
  }

  updFog(g){
    const d=this.fogImg.data;
    for(let i=0;i<N*N;i++){
      const k=i*4, a=g.vis0[i]?0:(g.expl0[i]?150:255);
      d[k]=6; d[k+1]=10; d[k+2]=16; d[k+3]=a;
    }
    this.fogX.putImageData(this.fogImg,0,0);
  }

  rr(x,y,w,h,r){ const c=this.x; c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }

  // explosions: a missile that leaves the list has landed
  trackImpacts(g,now){
    const cur=new Set(g.miss);
    for(const m of this.prevMiss) if(!cur.has(m)) this.booms.push({x:m.tx,y:m.ty,t0:now,R:4.4});
    this.prevMiss=cur;
  }
  drawBooms(now){
    const x=this.x, ts=this.cam.ts;
    this.booms=this.booms.filter(b=>now-b.t0<1400);
    for(const b of this.booms){
      const a=(now-b.t0)/1000, [sx,sy]=this.toScreen(b.x,b.y), R=b.R*ts;
      // shockwave ring
      x.globalAlpha=Math.max(0,1-a/1.0); x.strokeStyle='#ffe2a0'; x.lineWidth=Math.max(2,ts*.4);
      x.beginPath(); x.arc(sx,sy,R*Math.min(1,a/.6),0,6.283); x.stroke();
      // fireball with a bright core
      const fr=R*.55*Math.min(1,a/.25);
      const grd=x.createRadialGradient(sx,sy,0,sx,sy,fr||1);
      grd.addColorStop(0,'rgba(255,250,220,1)'); grd.addColorStop(.35,'rgba(255,170,60,.95)'); grd.addColorStop(1,'rgba(200,60,20,0)');
      x.globalAlpha=Math.max(0,1-a/1.1); x.fillStyle=grd; x.beginPath(); x.arc(sx,sy,fr,0,6.283); x.fill();
      // debris and smoke
      for(let i=0;i<14;i++){
        const ang=i*2.4, dist=R*(.35+.8*Math.min(1,a/.7)), px=sx+Math.cos(ang)*dist, py=sy+Math.sin(ang)*dist-a*ts*2;
        x.globalAlpha=Math.max(0,1-a/1.1);
        x.fillStyle=i%3?'#3a2a20':'#ffb347'; x.beginPath(); x.arc(px,py,Math.max(1.2,ts*.22),0,6.283); x.fill();
      }
      x.globalAlpha=Math.max(0,.45*(1-a/1.3))*(a>.2?1:a/.2);
      x.fillStyle='#4a4238'; x.beginPath(); x.arc(sx,sy-a*ts*2.5,R*.45*Math.min(1,a+.2),0,6.283); x.fill();
      x.globalAlpha=1;
    }
  }

  // unit art: infantry figures, medics and repair trucks, and vehicles with hull and turret
  drawUnit(u,sx,sy,r){
    const x=this.x, a=u.a||0, col=TEAM[u.team], dark=TEAM_DARK[u.team];
    x.fillStyle='rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(sx,sy+r*.45,r*1.0,r*.42,0,0,6.283); x.fill();
    if(u.d.inf&&u.d.dmg){
      const gr=x.createRadialGradient(sx-r*.3,sy-r*.3,r*.1,sx,sy,r);
      gr.addColorStop(0,'#ffffffaa'); gr.addColorStop(.3,col); gr.addColorStop(1,dark);
      x.fillStyle=gr; x.beginPath(); x.arc(sx,sy,r,0,6.283); x.fill();
      x.strokeStyle=dark; x.lineWidth=Math.max(1,r*.15); x.stroke();
      x.fillStyle='#e8d6b0'; x.beginPath(); x.arc(sx+Math.cos(a)*r*.25,sy+Math.sin(a)*r*.25,r*.34,0,6.283); x.fill();
      x.strokeStyle='#1c1c1c'; x.lineWidth=Math.max(1,r*.2); x.beginPath(); x.moveTo(sx,sy); x.lineTo(sx+Math.cos(a)*r*1.2,sy+Math.sin(a)*r*1.2); x.stroke();
    } else if(u.d.heal||u.key==='repair'){
      x.fillStyle=col; x.beginPath(); x.arc(sx,sy,r,0,6.283); x.fill(); x.strokeStyle=dark; x.lineWidth=Math.max(1,r*.15); x.stroke();
      x.fillStyle='#fff'; const q=r*.5; x.fillRect(sx-q,sy-q*.3,q*2,q*.6); x.fillRect(sx-q*.3,sy-q,q*.6,q*2);
    } else {
      const L=r*1.5, W=r*1.05, big=u.d.r>=.9;
      x.save(); x.translate(sx,sy); x.rotate(a);
      x.fillStyle=dark; this.rr(-L/2,-W/2,L,W,W*.25); x.fill();
      x.fillStyle=col; this.rr(-L/2+r*.12,-W/2+r*.12,L-r*.24,W-r*.24,W*.2); x.fill();
      x.fillStyle='#ffffff40'; this.rr(-L/2+r*.2,-W/2+r*.2,L-r*.5,W*.25,W*.1); x.fill();
      x.fillStyle=dark; x.beginPath(); x.arc(-r*.05,0,r*(big?.45:.36),0,6.283); x.fill();
      x.strokeStyle='#1d1d1d'; x.lineWidth=Math.max(1.5,r*(big?.22:.16)); x.beginPath(); x.moveTo(-r*.05,0); x.lineTo(L*.58,0); x.stroke();
      x.restore();
    }
  }

  // ui: { sel:[units], selB:building|null, place:{key}|null, hover:{x,y}|null, placeOk:bool, marks:[{x,y,t0,c}] }
  draw(g,now=performance.now(),ui={}){
    const x=this.x, ts=this.cam.ts; this.clamp();
    x.setTransform(this.dpr,0,0,this.dpr,0,0);
    x.fillStyle='#05080b'; x.fillRect(0,0,this.w,this.h);
    const [ox,oy]=this.toScreen(0,0), size=N*ts;
    if(this.mapCanvas){ x.imageSmoothingEnabled=true; x.drawImage(this.mapCanvas,ox,oy,size,size); }
    this.updFog(g);
    x.imageSmoothingQuality='high'; x.drawImage(this.fogC,ox,oy,size,size);

    // move/attack markers
    for(const m of ui.marks||[]){
      const age=(now-m.t0)/1000; if(age>.9)continue;
      const [sx,sy]=this.toScreen(m.x,m.y);
      x.globalAlpha=1-age/.9; x.strokeStyle=m.c; x.lineWidth=2;
      x.beginPath(); x.arc(sx,sy,ts*(.4+age*.9),0,6.283); x.stroke(); x.globalAlpha=1;
    }

    // buildings are always visible
    for(const b of g.blds){
      const [sx,sy]=this.toScreen(b.tx,b.ty), w=b.d.w*ts, h=b.d.h*ts;
      x.globalAlpha=b.done?1:.55;
      x.fillStyle='rgba(15,22,10,.4)'; this.rr(sx+ts*.35,sy+ts*.4,w-2,h-2,4); x.fill();
      x.fillStyle=TEAM_DARK[b.team]; this.rr(sx+1,sy+1,w-2,h-2,4); x.fill();
      const rg=x.createLinearGradient(sx,sy,sx+w,sy+h); rg.addColorStop(0,TEAM[b.team]); rg.addColorStop(1,TEAM_DARK[b.team]); x.fillStyle=rg; this.rr(sx+4,sy+4,w-8,h-8,3); x.fill();
      x.fillStyle='rgba(255,255,255,.18)'; this.rr(sx+5,sy+5,w-10,(h-10)*.35,3); x.fill();
      x.strokeStyle='rgba(60,30,10,.28)'; x.lineWidth=1; for(let ty=sy+7;ty<sy+h-6;ty+=4){ x.beginPath(); x.moveTo(sx+6,ty); x.lineTo(sx+w-6,ty); x.stroke(); }
      x.fillStyle='rgba(255,255,255,.92)'; x.font=`bold ${Math.max(8,Math.min(13,ts*1.1))|0}px system-ui`;
      x.textAlign='center'; x.textBaseline='middle'; x.fillText(ABBR[b.key]||'?',sx+w/2,sy+h/2);
      x.globalAlpha=1;
      if(!b.done){ x.fillStyle='#000a'; x.fillRect(sx,sy+h-4,w,3); x.fillStyle='#52e07a'; x.fillRect(sx,sy+h-4,w*Math.min(1,b.bp/b.bt),3); }
      else if(b.hp<b.mhp){ x.fillStyle='#000a'; x.fillRect(sx,sy-5,w,3); x.fillStyle=b.hp/b.mhp>.5?'#52e07a':'#ff4d3a'; x.fillRect(sx,sy-5,w*Math.max(0,b.hp/b.mhp),3); }
      if(ui.selB===b){ x.strokeStyle='#fff'; x.lineWidth=2; x.strokeRect(sx-2,sy-2,w+4,h+4); }
    }

    // rally points of the selected production building
    if(ui.selB&&ui.selB.rally&&ui.selB.team===0){
      const [bx,by]=this.toScreen(ui.selB.x,ui.selB.y), [rx,ry]=this.toScreen(ui.selB.rally.x,ui.selB.rally.y);
      x.setLineDash([6,5]); x.strokeStyle='#ffd24a'; x.lineWidth=2; x.beginPath(); x.moveTo(bx,by); x.lineTo(rx,ry); x.stroke(); x.setLineDash([]);
      x.fillStyle='#ffd24a'; x.beginPath(); x.moveTo(rx,ry); x.lineTo(rx,ry-ts*2.2); x.lineTo(rx+ts*1.2,ry-ts*1.6); x.lineTo(rx,ry-ts*1.0); x.closePath(); x.fill();
    }

    // units, only where visible (own units always)
    const us=g.units.slice().sort((a,b)=>a.y-b.y);
    for(const u of us){
      if(u.team!==0 && !g.vis0[((u.y)|0)*N+((u.x)|0)])continue;
      const [sx,sy]=this.toScreen(u.x,u.y);
      const r=Math.max(4,(0.7+u.d.r*0.9)*ts);
      this.drawUnit(u,sx,sy,r);
      if(ui.sel&&ui.sel.includes(u)){ x.strokeStyle='#fff'; x.lineWidth=2; x.beginPath(); x.arc(sx,sy,r+4,0,6.283); x.stroke(); }
      if(u.hp<u.mhp){ const w=Math.max(12,r*2.2); x.fillStyle='#000a'; x.fillRect(sx-w/2,sy-r-6,w,3); x.fillStyle=u.hp/u.mhp>.5?'#52e07a':'#ff4d3a'; x.fillRect(sx-w/2,sy-r-6,w*Math.max(0,u.hp/u.mhp),3); }
    }

    // shots in flight
    x.lineCap='round';
    for(const p of g.projs){
      const [ax,ay]=this.toScreen(p.sx,p.sy), [bx,by]=this.toScreen(p.x,p.y);
      x.strokeStyle=TEAM[p.team]; x.lineWidth=Math.max(1.5,ts*.22); x.beginPath(); x.moveTo(ax,ay); x.lineTo(bx,by); x.stroke();
    }

    // ballistic missiles: warning ring, arcing missile with trail
    for(const m of g.miss){
      const f=Math.min(1,m.t/m.T);
      const [tx,ty]=this.toScreen(m.tx,m.ty), [x0,y0]=this.toScreen(m.x0,m.y0);
      x.globalAlpha=.45+.35*Math.sin(now/120); x.strokeStyle=m.vic===0?'#ff3b2a':'#ffb020'; x.lineWidth=2;
      x.beginPath(); x.arc(tx,ty,4.4*ts*(1-f*.25),0,6.283); x.stroke(); x.globalAlpha=1;
      const px=x0+(tx-x0)*f, py=y0+(ty-y0)*f, hgt=Math.sin(Math.PI*f)*ts*10;
      const pf=Math.max(0,f-.07), trx=x0+(tx-x0)*pf, tyy=y0+(ty-y0)*pf-Math.sin(Math.PI*pf)*ts*10;
      x.strokeStyle='rgba(255,180,90,.8)'; x.lineWidth=Math.max(2,ts*.35); x.beginPath(); x.moveTo(trx,tyy); x.lineTo(px,py-hgt); x.stroke();
      x.fillStyle='rgba(0,0,0,.35)'; x.beginPath(); x.arc(px,py,Math.max(2,ts*.35),0,6.283); x.fill();
      x.fillStyle='#fff3c4'; x.beginPath(); x.arc(px,py-hgt,Math.max(2.5,ts*.45),0,6.283); x.fill();
    }

    this.trackImpacts(g,now);
    this.drawBooms(now);

    // placement ghost
    if(ui.place&&ui.hover){
      const w=ui.place.w, h=ui.place.h;
      const tx=Math.round(ui.hover.x-w/2), ty=Math.round(ui.hover.y-h/2);
      const [sx,sy]=this.toScreen(tx,ty);
      x.globalAlpha=.55; x.fillStyle=ui.placeOk?'#52e07a':'#ff4d3a';
      x.fillRect(sx,sy,w*ts,h*ts); x.globalAlpha=1;
      x.strokeStyle=ui.placeOk?'#52e07a':'#ff4d3a'; x.lineWidth=2; x.strokeRect(sx,sy,w*ts,h*ts);
    }
  }
}
