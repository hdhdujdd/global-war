// Global War — simulation core (no DOM). Tile units; x right, y down.
(function(root){
'use strict';
const N=80;
const DM={bullet:[1,.55,.2,.25],shell:[.55,1,1,.8],rocket:[.5,1.2,1.3,1],arty:[1,.8,.7,1.2]};
const U={
 rifleman:{n:'Rifleman',cost:60,time:5,hp:70,ac:0,sp:2.6,rg:5,dmg:7,cd:.45,wt:'bullet',pj:'bullet',r:.3,sc:1.4,from:'barracks',inf:1},
 rocketeer:{n:'Rocketeer',cost:110,time:7,hp:80,ac:0,sp:2.3,rg:6.5,dmg:42,cd:1.9,wt:'rocket',pj:'rocket',r:.3,sc:1.4,from:'barracks',inf:1},
 jeep:{n:'Recon Jeep',cost:150,time:8,hp:170,ac:1,sp:5,rg:5.5,dmg:9,cd:.35,wt:'bullet',pj:'bullet',r:.45,sc:1.1,from:'lfac'},
 ltank:{n:'Light Tank',cost:300,time:12,hp:400,ac:1,sp:3.4,rg:6.5,dmg:34,cd:1.3,wt:'shell',pj:'shell',r:.6,sc:1.05,from:'lfac'},
 mbt:{n:'Zeus MBT',cost:650,time:20,hp:950,ac:2,sp:2.6,rg:7.5,dmg:72,cd:1.7,wt:'shell',pj:'shell',r:.75,sc:1,from:'hfac'},
 arty:{n:'Artillery',cost:500,time:18,hp:280,ac:1,sp:2.2,rg:13,min:4,dmg:88,cd:3.8,wt:'arty',pj:'arty',spl:2.2,r:.7,sc:1,from:'afac'},
 mlrs:{n:'Rocket Launcher',cost:600,time:20,hp:320,ac:1,sp:2.6,rg:11,min:3.5,dmg:58,cd:2.6,wt:'arty',pj:'arty',spl:1.8,r:.7,sc:1,from:'afac'},
 colossus:{n:'Colossus',cost:2200,time:50,hp:4600,ac:2,sp:1.6,rg:8.5,dmg:95,cd:1.15,wt:'shell',pj:'shell',spl:2.0,r:1.3,sc:1,from:'hfac',big:1,enemyOnly:1}
};
const B={
 hq:{n:'Headquarters',w:4,h:4,cost:0,hp:3200,pw:50,inc:8,sp:'hq'},
 cpost:{n:'Command Post',w:3,h:3,cost:1000,hp:1300,pw:-10,inc:9,sp:'cpost',req:[],max:3,rad:14},
 gen:{n:'Generator',w:2,h:2,cost:250,hp:700,pw:60,sp:'gen',req:[]},
 barracks:{n:'Infantry Centre',w:3,h:3,cost:300,hp:950,pw:-10,sp:'barracks',prod:['rifleman','rocketeer'],req:[],max:2},
 lfac:{n:'Light Factory',w:3,h:3,cost:500,hp:1100,pw:-25,sp:'lfac',prod:['jeep','ltank'],req:['barracks'],max:2},
 hfac:{n:'Heavy Factory',w:3,h:3,cost:900,hp:1500,pw:-35,sp:'hfac',prod:['mbt','colossus'],req:['lfac','gen'],max:2},
 afac:{n:'Artillery Works',w:3,h:3,cost:800,hp:1100,pw:-30,sp:'afac',prod:['arty','mlrs'],req:['lfac'],max:2},
 tech:{n:'Tech Centre',w:3,h:3,cost:700,hp:950,pw:-40,sp:'tech',req:['barracks','gen'],max:1},
 mgb:{n:'MG Bunker',w:2,h:2,cost:250,hp:850,pw:0,sp:'bunker',tur:'mg_turret',rg:7,dmg:6,cd:.14,wt:'bullet',pj:'bullet',req:['barracks'],rad:18},
 atb:{n:'AT Bunker',w:2,h:2,cost:420,hp:1050,pw:0,sp:'bunker',tur:'at_turret',rg:8.5,dmg:62,cd:1.5,wt:'shell',pj:'shell',req:['barracks'],rad:18}
};
const BUILD_ORDER=['cpost','gen','barracks','lfac','hfac','afac','tech','mgb','atb'];
const RES={
 armor:{n:'Armour Plating',cost:[500,900,1400],time:[25,35,45],d:'+12% toughness'},
 fire:{n:'Weapon Upgrades',cost:[500,900,1400],time:[25,35,45],d:'+15% damage'},
 optics:{n:'Targeting Optics',cost:[400,700,1100],time:[20,30,40],d:'+8% range'},
 logi:{n:'Logistics',cost:[400,700,1100],time:[20,30,40],d:'+15% build speed'}
};
const DIFF={
 easy:{cr:1500,im:.75,w0:210,wint:80,wsize:5,em:140,col:640},
 normal:{cr:2200,im:1,w0:150,wint:58,wsize:6,em:110,col:430},
 hard:{cr:3000,im:1.35,w0:110,wint:44,wsize:8,em:85,col:300}
};
const PM=90, UCAP=[50,60];
const dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
// ---------- grid / pathfinding ----------
function newGame(map,diffKey,opts){
  opts=opts||{}; const df=DIFF[diffKey||'normal'];
  const g={map,df,t:0,id:1,units:[],blds:[],byId:new Map(),projs:[],miss:[],decals:[],fx:[],msgs:[],over:null,fxOn:opts.fxOn!==false,
    cr:[1800,df.cr],inc:[0,0],pw:[[0,0],[0,0]],pr:[1,1],pop:[0,0],res:[{armor:0,fire:0,optics:0,logi:0},{armor:0,fire:0,optics:0,logi:0}],rq:[null,null],
    mcd:[PM,df.em],kills:[0,0],lost:[0,0],alarm:null,ai:[null,null],
    st:new Uint8Array(N*N),occ:new Uint8Array(N*N),nav:new Uint8Array(N*N),navB:new Uint8Array(N*N),
    vis:new Int32Array(N*N),gs:new Float32Array(N*N),par:new Int32Array(N*N),sid:0,uid:0};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)g.st[j*N+i]=map.blocked[j][i]==='1'?1:0;
  rebuildNav(g);
  // start layouts (top-left cells), enemy mirrored
  const L=[['hq',11,62],['gen',7,62],['gen',7,65],['barracks',16,66],['lfac',11,67]];
  for(const[k,x,y]of L){ place(g,0,k,x,y,true); const d=B[k]; place(g,1,k,N-x-d.w,N-y-d.h,true); }
  place(g,1,'cpost',N-12-3,N-58-3,true); place(g,1,'mgb',N-19-2,N-60-2,true); place(g,1,'atb',N-17-2,N-57-2,true);
  const sp0=[['rifleman',16,60],['rifleman',17,61],['rifleman',18,60],['rifleman',15,61],['rocketeer',16,62],['rocketeer',17,63],['jeep',19,63],['jeep',20,64],['ltank',20,61]];
  for(const[k,x,y]of sp0){const a=nearestFree(g.nav,x|0,y|0)||[x|0,y|0],b2=nearestFree(g.nav,(N-x)|0,(N-y)|0)||[(N-x)|0,(N-y)|0]; spawn(g,0,k,a[0]+.5,a[1]+.5); spawn(g,1,k,b2[0]+.5,b2[1]+.5);}
  g.ai[1]=mkAI(g,1,true);
  return g;
}
function rebuildNav(g){
  const {st,occ,nav,navB}=g;
  for(let i=0;i<N*N;i++)nav[i]=st[i]|occ[i];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    let v=0; for(let dj=-1;dj<=1&&!v;dj++)for(let di=-1;di<=1;di++){const x=i+di,y=j+dj; if(x<0||y<0||x>=N||y>=N||nav[y*N+x]){v=1;break;}}
    navB[j*N+i]=v;
  }
}
function nearestFree(grid,cx,cy){
  for(let r=0;r<12;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){
    if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue; const x=cx+di,y=cy+dj;
    if(x>=0&&y>=0&&x<N&&y<N&&!grid[y*N+x])return[x,y];
  } return null;
}
function los(grid,x0,y0,x1,y1){
  const d=Math.hypot(x1-x0,y1-y0), n=Math.ceil(d/.35);
  for(let k=1;k<n;k++){const x=x0+(x1-x0)*k/n,y=y0+(y1-y0)*k/n; if(grid[(y|0)*N+(x|0)])return false;}
  return true;
}
function findPath(g,sx,sy,ex,ey,big){
  const grid=big?g.navB:g.nav; let gx=Math.max(0,Math.min(N-1,ex|0)),gy=Math.max(0,Math.min(N-1,ey|0));
  if(grid[gy*N+gx]){const f=nearestFree(grid,gx,gy); if(!f)return null; gx=f[0];gy=f[1];}
  const six=Math.max(0,Math.min(N-1,sx|0)),siy=Math.max(0,Math.min(N-1,sy|0)), s=siy*N+six, goal=gy*N+gx;
  if(s===goal)return[[gx+.5,gy+.5]];
  const id=++g.sid, vis=g.vis,gs=g.gs,par=g.par;
  const hx=[],hi=[]; // heap f / idx
  const push=(f,i)=>{let k=hx.length;hx.push(f);hi.push(i);while(k>0){const p=(k-1)>>1;if(hx[p]<=hx[k])break;[hx[p],hx[k]]=[hx[k],hx[p]];[hi[p],hi[k]]=[hi[k],hi[p]];k=p;}};
  const pop=()=>{const r=hi[0],lf=hx.pop(),li=hi.pop();if(hx.length){hx[0]=lf;hi[0]=li;let k=0;for(;;){let l=2*k+1,rr=l+1,m=k;if(l<hx.length&&hx[l]<hx[m])m=l;if(rr<hx.length&&hx[rr]<hx[m])m=rr;if(m===k)break;[hx[m],hx[k]]=[hx[k],hx[m]];[hi[m],hi[k]]=[hi[k],hi[m]];k=m;}}return r;};
  const h=(i)=>{const dx=Math.abs((i%N)-gx),dy=Math.abs(((i/N)|0)-gy);return Math.max(dx,dy)+.414*Math.min(dx,dy);};
  vis[s]=id*2;gs[s]=0;par[s]=-1;push(h(s),s); let ex_=0,found=false;
  const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1];
  while(hx.length&&ex_<7000){
    const c=pop(); if(vis[c]===id*2+1)continue; vis[c]=id*2+1; ex_++;
    if(c===goal){found=true;break;}
    const cx=c%N,cy=(c/N)|0;
    for(let k=0;k<8;k++){
      const nx=cx+DX[k],ny=cy+DY[k]; if(nx<0||ny<0||nx>=N||ny>=N)continue; const ni=ny*N+nx; if(grid[ni]||vis[ni]===id*2+1)continue;
      if(k>3&&(grid[cy*N+nx]||grid[ny*N+cx]))continue;
      const ng=gs[c]+(k>3?1.414:1); if(vis[ni]===id*2&&ng>=gs[ni])continue;
      vis[ni]=id*2;gs[ni]=ng;par[ni]=c;push(ng+h(ni),ni);
    }
  }
  if(!found)return null;
  const raw=[];for(let c=goal;c!==-1;c=par[c])raw.push([(c%N)+.5,((c/N)|0)+.5]); raw.reverse();
  const out=[];let i=0,cx=sx,cy=sy;
  while(i<raw.length-1){let j=raw.length-1;while(j>i+1&&!los(grid,cx,cy,raw[j][0],raw[j][1]))j--; out.push(raw[j]);cx=raw[j][0];cy=raw[j][1];i=j;}
  if(!out.length)out.push(raw[raw.length-1]);
  if(!grid[(ey|0)*N+(ex|0)]&&ex>0&&ey>0&&ex<N&&ey<N)out[out.length-1]=[ex,ey];
  return out;
}
// ---------- entities ----------
function spawn(g,team,key,x,y){
  const d=U[key],u={id:g.id++,team,key,d,x,y,a:team?2.3:-.8,hp:d.hp,mhp:d.hp,cd:0,ta:Math.random()*.3,tg:0,ord:null,path:null,pi:0,stance:'guard',ax:x,ay:y,rp:0,stk:0,ar:0,sel:0,hit:-9,flash:0};
  g.units.push(u);g.byId.set(u.id,u);return u;
}
function canPlace(g,team,key,tx,ty,ignoreRad){
  const d=B[key]; if(tx<0||ty<0||tx+d.w>N||ty+d.h>N)return false;
  for(let j=ty;j<ty+d.h;j++)for(let i=tx;i<tx+d.w;i++)if(g.nav[j*N+i])return false;
  const cx=tx+d.w/2,cy=ty+d.h/2, rad=d.rad||12; let ok=!!ignoreRad;
  for(const b of g.blds){ if(b.team!==team&&dist(b.x,b.y,cx,cy)<9)return false; if(b.team===team&&b.done&&dist(b.x,b.y,cx,cy)<rad)ok=true; }
  if(!ok)return false;
  for(const u of g.units)if(u.x>tx-.3&&u.x<tx+d.w+.3&&u.y>ty-.3&&u.y<ty+d.h+.3&&!u.d.inf)return false;
  return true;
}
function place(g,team,key,tx,ty,instant){
  const d=B[key]; const b={id:g.id++,team,key,d,tx,ty,x:tx+d.w/2,y:ty+d.h/2,hp:d.hp,mhp:d.hp,done:!!instant,bp:instant?d.bt||1:0,bt:Math.max(6,d.cost/45),q:[],rally:null,cd:0,ta:0,tg:0,ta2:0,a:team?2.3:-.8,hit:-9,sel:0,mc:0};
  b.bt=d.cost?Math.max(6,d.cost/45):1; if(instant)b.bp=b.bt;
  if(!instant)g.cr[team]-=d.cost;
  for(let j=ty;j<ty+d.h;j++)for(let i=tx;i<tx+d.w;i++)g.occ[j*N+i]=1;
  g.blds.push(b);g.byId.set(b.id,b);rebuildNav(g);
  // nudge infantry out of the footprint
  for(const u of g.units)if(u.x>tx-.2&&u.x<tx+d.w+.2&&u.y>ty-.2&&u.y<ty+d.h+.2){u.y=ty+d.h+.6;}
  return b;
}
function has(g,team,key){for(const b of g.blds)if(b.team===team&&b.key===key&&b.done)return true;return false;}
function countB(g,team,key){let n=0;for(const b of g.blds)if(b.team===team&&b.key===key)n++;return n;}
function reqOk(g,team,key){const d=B[key];for(const r of(d.req||[]))if(!has(g,team,r))return false;
  if(d.max&&countB(g,team,key)>=d.max)return false;return true;}
function canQueue(g,team,b,key){
  const d=U[key]; if(!b.done||b.team!==team||!b.d.prod||b.d.prod.indexOf(key)<0||b.q.length>=5)return false;
  if(d.enemyOnly&&team===0)return false; if(g.cr[team]<d.cost)return false;
  if(key==='colossus'&&team===1&&!g.colOk)return false;
  return true;
}
function queueUnit(g,team,b,key){ if(!canQueue(g,team,b,key))return false; g.cr[team]-=U[key].cost; b.q.push({key,p:0}); return true; }
function cancelQueue(g,team,b,idx){ const it=b.q[idx]; if(!it)return; g.cr[team]+=U[it.key].cost; b.q.splice(idx,1); }
function startResearch(g,team,key){
  const lv=g.res[team][key]; if(lv>=3||g.rq[team]||!has(g,team,'tech'))return false; const c=RES[key].cost[lv]; if(g.cr[team]<c)return false;
  g.cr[team]-=c; g.rq[team]={key,p:0,t:RES[key].time[lv]}; return true;
}
// ---------- orders ----------
function orderMove(g,u,x,y,amove){
  u.ord={t:amove?'amove':'move',x,y}; u.tg=0; u.path=findPath(g,u.x,u.y,x,y,u.d.big); u.pi=0; u.rp=0;
  if(!u.path&&!amove)u.ord=null;
}
function orderAttack(u,e){u.ord={t:'atk',id:e.id};u.path=null;u.tg=0;}
function orderStop(u){u.ord=null;u.path=null;u.tg=0;u.ax=u.x;u.ay=u.y;}
function groupMove(g,list,x,y,amove){
  const taken=new Set(); let k=0;
  const sorted=list.slice();
  for(const u of sorted){
    let px=x,py=y;
    if(list.length>1){ // spiral slots
      for(;k<200;k++){const r=Math.ceil((Math.sqrt(k+1)-1)/2)*.95, ang=k*2.4; px=x+Math.cos(ang)*r;py=y+Math.sin(ang)*r*.9; const key=(px|0)+','+(py|0)+','+(((px*2)|0)&1)+(((py*2)|0)&1);
        if(!taken.has(key)&&px>1&&py>1&&px<N-1&&py<N-1&&!g.nav[(py|0)*N+(px|0)]){taken.add(key);k++;break;}}
    }
    orderMove(g,u,px,py,amove);
  }
}
// ---------- combat ----------
function edgeDist(a,e){ return e.d.w? Math.max(0,dist(a.x,a.y,e.x,e.y)-Math.max(e.d.w,e.d.h)/2) : Math.max(0,dist(a.x,a.y,e.x,e.y)-e.d.r); }
function rangeOf(g,a){const o=a.d.rg; return o*(1+.08*g.res[a.team].optics);}
function armed(e){return e.d.dmg>0;}
function acquire(g,a,R){
  let best=null,bs=1e9;
  const list=[g.units,g.blds];
  for(const arr of list)for(const e of arr){
    if(e.team===a.team||e.hp<=0)continue; if(e.d.w&&!e.d.dmg&&!e.d.prod&&R<20&&false)continue;
    const d=edgeDist(a,e); if(d>R)continue; if(a.d.min&&d<a.d.min)continue;
    let s=d-(e.d.dmg?2.5:0)+(e.d.w&&!e.d.dmg?1.5:0); if(s<bs){bs=s;best=e;}
  }
  return best;
}
function shoot(g,a,e){
  const d=a.d, cdv=d.cd; a.cd=cdv*(.92+Math.random()*.16);
  const dmg=d.dmg*(1+.15*g.res[a.team].fire);
  const ang=Math.atan2(e.y-a.y,e.x-a.x); const ox=a.x+Math.cos(ang)*(d.w?.8:(d.r+.35)), oy=a.y+Math.sin(ang)*(d.w?.8:(d.r+.35));
  let tx=e.x,ty=e.y; const sp=d.pj==='arty'?.9:(d.pj==='rocket'?.25:.18); tx+=(Math.random()-.5)*sp*2;ty+=(Math.random()-.5)*sp*2;
  const spd={bullet:30,shell:19,rocket:12,arty:9}[d.pj]; const D=dist(ox,oy,tx,ty);
  const p={pj:d.pj,x:ox,y:oy,sx:ox,sy:oy,tx,ty,id:e.id,team:a.team,dmg,wt:d.wt,spl:d.spl||0,spd,t:0,T:d.pj==='arty'?Math.max(.8,D/spd):D/spd,big:d.key==='colossus'||a.key==='colossus'};
  g.projs.push(p); if(g.fxOn)g.fx.push({t:'muz',x:ox,y:oy,a:ang,k:d.pj});
  if(a.d.inf===undefined&&!d.w)a.flash=.08;
}
function hurt(g,e,amount,wt,from){
  if(e.hp<=0)return; const m=DM[wt][e.d.ac===undefined?3:e.d.ac]; amount*=m/(1+.12*g.res[e.team].armor);
  e.hp-=amount; e.hit=g.t; if(e.team===1&&from!==undefined&&from!==1){g.alarm={x:e.x,y:e.y,t:g.t};} if(e.team===0&&from===1&&e.d.w){}
  if(e.hp<=0)kill(g,e);
}
function kill(g,e){
  e.hp=0; g.byId.delete(e.id);
  if(e.d.w){
    const i=g.blds.indexOf(e); if(i>=0)g.blds.splice(i,1);
    for(let j=e.ty;j<e.ty+e.d.h;j++)for(let k=e.tx;k<e.tx+e.d.w;k++)g.occ[j*N+k]=0; rebuildNav(g);
    g.decals.push({x:e.x,y:e.y,k:e.d.w>=3?'rubble3':'rubble2',t:g.t}); g.lost[e.team]++;
    if(g.fxOn)g.fx.push({t:'boom',x:e.x,y:e.y,r:e.d.w*.9,big:1});
    g.msgs.push({m:(e.team===0?'Lost: ':'Destroyed: ')+e.d.n,team:e.team,x:e.x,y:e.y});
    if(e.key==='tech')g.rq[e.team]=null;
    for(const u of g.units)if(u.tg===e.id)u.tg=0;
  } else {
    const i=g.units.indexOf(e); if(i>=0)g.units.splice(i,1); g.lost[e.team]++; g.kills[1-e.team]++;
    if(g.fxOn){g.fx.push({t:'boom',x:e.x,y:e.y,r:e.d.inf?.5:(e.d.r*1.6+.3)});
      if(!e.d.inf&&Math.random()<.7)g.decals.push({x:e.x,y:e.y,k:'wreck',t:g.t});}
  }
  checkOver(g);
}
function checkOver(g){
  if(g.over)return; let a=0,b=0; for(const x of g.blds){if(x.team===0)a++;else b++;}
  if(!a)g.over='lose'; else if(!b)g.over='win';
}
function impact(g,p){
  if(g.fxOn)g.fx.push({t:'boom',x:p.tx,y:p.ty,r:p.spl?p.spl*.8:(p.pj==='bullet'?.12:.35),k:p.pj});
  if(p.spl){
    const R=p.spl; for(const arr of[g.units,g.blds.slice()])for(const e of arr.slice()){
      if(e.team===p.team||e.hp<=0)continue; const d=Math.max(0,dist(e.x,e.y,p.tx,p.ty)-(e.d.w?Math.max(e.d.w,e.d.h)/2.5:e.d.r)); if(d>R)continue;
      hurt(g,e,p.dmg*(1-d/R*.65),p.wt,p.team);
    }
  } else { const e=g.byId.get(p.id); if(e&&e.hp>0&&dist(e.x,e.y,p.tx,p.ty)<(e.d.w?Math.max(e.d.w,e.d.h):e.d.r+1.4))hurt(g,e,p.dmg,p.wt,p.team); else{ // miss: nearest enemy at spot
      for(const u of g.units){ if(u.team!==p.team&&dist(u.x,u.y,p.tx,p.ty)<u.d.r+.5){hurt(g,u,p.dmg,p.wt,p.team);break;} } } }
}
function turn(a,want,dt,rate){let d=want-a; while(d>Math.PI)d-=2*Math.PI; while(d<-Math.PI)d+=2*Math.PI; const s=rate*dt; return Math.abs(d)<=s?want:a+Math.sign(d)*s;}
function follow(g,u,dt){
  const wp=u.path&&u.path[u.pi]; if(!wp){u.path=null;return false;}
  const dx=wp[0]-u.x,dy=wp[1]-u.y,d=Math.hypot(dx,dy),step=u.d.sp*dt;
  u.a=turn(u.a,Math.atan2(dy,dx),dt,9);
  const ox=u.x,oy=u.y;
  if(d<=step+.02){u.x=wp[0];u.y=wp[1];u.pi++; if(u.pi>=u.path.length){u.path=null;return false;}}
  else{u.x+=dx/d*step;u.y+=dy/d*step;}
  const grid=u.d.big?g.navB:g.nav; if(grid[(u.y|0)*N+(u.x|0)]&&!grid[(oy|0)*N+(ox|0)]){u.x=ox;u.y=oy;}
  if(Math.hypot(u.x-ox,u.y-oy)<step*.25)u.stk+=dt; else u.stk=0;
  if(u.stk>1.1&&u.ord){u.stk=0;const o=u.ord; const tx=o.t==='atk'?(g.byId.get(o.id)||u).x:o.x,ty=o.t==='atk'?(g.byId.get(o.id)||u).y:o.y; u.path=findPath(g,u.x,u.y,tx,ty,u.d.big);u.pi=0;}
  return true;
}
function engage(g,u,e,dt,chase){
  const R=rangeOf(g,u), d=edgeDist(u,e);
  if(d<=R&&(!u.d.min||d>=u.d.min)){
    u.path=null; u.a=turn(u.a,Math.atan2(e.y-u.y,e.x-u.x),dt,7);
    if(u.cd<=0){ const want=Math.atan2(e.y-u.y,e.x-u.x); let df=Math.abs(want-u.a);df=Math.min(df,2*Math.PI-df); if(df<.35)shoot(g,u,e);} return true;
  }
  if(!chase)return false;
  u.rp-=dt; if(!u.path||u.rp<=0){u.path=findPath(g,u.x,u.y,e.x,e.y,u.d.big);u.pi=0;u.rp=1.2;}
  if(u.path)follow(g,u,dt); return true;
}
function updUnit(g,u,dt){
  u.cd=Math.max(0,u.cd-dt);u.ta-=dt;u.flash=Math.max(0,u.flash-dt);
  const o=u.ord;
  if(o&&o.t==='move'){ if(!follow(g,u,dt)){u.ord=null;u.ax=u.x;u.ay=u.y;} return; }
  if(o&&o.t==='atk'){const e=g.byId.get(o.id); if(!e||e.hp<=0){u.ord=null;return;} engage(g,u,e,dt,true); return;}
  let tg=u.tg?g.byId.get(u.tg):null; if(tg&&tg.hp<=0){tg=null;u.tg=0;}
  if(tg&&edgeDist(u,tg)>rangeOf(g,u)+6){tg=null;u.tg=0;}
  if(!tg&&u.ta<=0){u.ta=.22+Math.random()*.12; const R=o?rangeOf(g,u)+1.5:(u.stance==='hold'?rangeOf(g,u):rangeOf(g,u)+3.5); const e=acquire(g,u,R); if(e){tg=e;u.tg=e.id;}}
  if(tg){
    const chase=u.stance!=='hold'&&(!o||o.t==='amove'||true)&&u.d.sp>0&&!(u.stance==='hold');
    const leash=!o&&dist(u.x,u.y,u.ax,u.ay)>9;
    if(leash){u.tg=0;orderMove(g,u,u.ax,u.ay,false);return;}
    if(!engage(g,u,tg,dt,chase&&!(u.d.min&&true&&false))){u.tg=0;} return;
  }
  if(o&&o.t==='amove'){ if(!u.path){u.path=findPath(g,u.x,u.y,o.x,o.y,u.d.big);u.pi=0; if(!u.path){u.ord=null;return;}} if(!follow(g,u,dt)){u.ord=null;u.ax=u.x;u.ay=u.y;} }
}
function updBld(g,b,dt){
  if(!b.done){ b.bp+=dt*(g.pr[b.team]*.5+.5)*(1+.15*g.res[b.team].logi); if(b.bp>=b.bt){b.done=true; g.msgs.push({m:b.d.n+' ready',team:b.team,x:b.x,y:b.y,good:1});} return; }
  const d=b.d;
  if(d.prod&&b.q.length){
    const it=b.q[0],ud=U[it.key]; if(it.p<ud.time)it.p+=dt*g.pr[b.team]*(1+.15*g.res[b.team].logi);
    if(it.p>=ud.time&&g.pop[b.team]<UCAP[b.team]){
      b.q.shift(); const ex=b.x+(Math.random()-.5)*2, ey=b.ty+d.h+.5; const u=spawn(g,b.team,it.key,ex,Math.min(N-2,ey)); g.pop[b.team]++;
      const r=b.rally; if(r)orderMove(g,u,r.x+(Math.random()-.5)*2,r.y+(Math.random()-.5)*2,false); else orderMove(g,u,ex+(Math.random()-.5)*3,ey+1.5+Math.random()*1.5,false);
      if(b.team===1)u.ai=1;
    }
  }
  if(d.tur){ // bunker gun
    b.cd=Math.max(0,b.cd-dt); b.ta-=dt;
    let tg=b.tg?g.byId.get(b.tg):null; if(tg&&(tg.hp<=0||edgeDist(b,tg)>d.rg*(1+.08*g.res[b.team].optics)))tg=null;
    if(!tg&&b.ta<=0){b.ta=.25; const e=acquire(g,{x:b.x,y:b.y,team:b.team,d:{r:1,rg:d.rg}},d.rg*(1+.08*g.res[b.team].optics)); tg=e; b.tg=e?e.id:0;}
    if(tg){ b.a=turn(b.a,Math.atan2(tg.y-b.y,tg.x-b.x),dt,6); if(b.cd<=0){ shoot(g,{x:b.x,y:b.y,team:b.team,d:{dmg:d.dmg,cd:d.cd,pj:d.pj,wt:d.wt,r:.9,w:1,rg:d.rg},cd:0,res:0},tg); b.cd=d.cd; } }
  }
}
// ---------- HQ ballistic missiles ----------
function pickMissileTarget(g,team){
  let best=null,bv=-1;
  for(const e of g.blds){ if(e.team===team)continue; let v=0; for(const f of g.blds)if(f.team===e.team&&dist(e.x,e.y,f.x,f.y)<4)v+=f.d.cost||800; if(e.key==='hq')v+=300; if(v>bv){bv=v;best=e;} }
  return best;
}
function updMissiles(g,dt){
  for(let t=0;t<2;t++){
    const hq=g.blds.find(b=>b.team===t&&b.key==='hq'&&b.done); if(!hq){continue;}
    g.mcd[t]-=dt;
    if(g.mcd[t]<=0){
      const tg=pickMissileTarget(g,t); g.mcd[t]=(t?g.df.em:PM); if(!tg)continue;
      const lead=3; g.miss.push({team:t,x0:hq.x+.9,y0:hq.y+.2,tx:tg.x+(Math.random()-.5)*1.5,ty:tg.y+(Math.random()-.5)*1.5,t:0,T:6.2});
      g.msgs.push({m:t?'WARNING: Enemy ballistic missile launched!':'Ballistic missile launched',team:t,x:tg.x,y:tg.y,warn:t===1});
    }
  }
  for(let i=g.miss.length-1;i>=0;i--){
    const m=g.miss[i]; m.t+=dt;
    if(m.t>=m.T){
      g.miss.splice(i,1); const R=4.2;
      if(g.fxOn)g.fx.push({t:'boom',x:m.tx,y:m.ty,r:R*.85,big:2});
      for(const arr of[g.units.slice(),g.blds.slice()])for(const e of arr){
        if(e.team===m.team||e.hp<=0)continue; const d=Math.max(0,dist(e.x,e.y,m.tx,m.ty)-(e.d.w?Math.max(e.d.w,e.d.h)/3:e.d.r)); if(d>R)continue;
        let dm=e.d.w?420:520; dm*=(1-d/R*.55); if(e.key==='hq')dm=Math.min(dm,e.mhp*.1);
        hurt(g,e,dm,'arty',m.team);
      }
    }
  }
}
// ---------- AI ----------
function mkAI(g,team,full){return{team,t:0,bi:0,nb:3,np:2,wave:g.df.wsize,nw:g.df.w0,wn:0,nr:0,full};}
function baseCenter(g,team){const h=g.blds.find(b=>b.team===team&&b.key==='hq')||g.blds.find(b=>b.team===team); return h?{x:h.x,y:h.y}:{x:g.map.eb[0],y:g.map.eb[1]};}
function aiTick(g,ai,dt){
  const team=ai.team,en=1-team; ai.t+=dt; ai.nb-=dt; ai.np-=dt; ai.nr-=dt;
  const bc=baseCenter(g,team), ec=baseCenter(g,en), dirx=ec.x-bc.x,diry=ec.y-bc.y,dl=Math.hypot(dirx,diry)||1;
  if(!g.colOk&&team===1&&ai.t>g.df.col)g.colOk=true;
  // construction
  if(ai.nb<=0){ai.nb=2.5;
    const order=['gen','barracks','lfac','gen','cpost','tech','hfac','mgb','afac','atb','gen','cpost','atb','mgb','hfac','atb','afac','mgb','atb'];
    const key=order[Math.min(ai.bi,order.length-1)]; const d=B[key];
    const building=g.blds.some(b=>b.team===team&&!b.done);
    if(!building&&g.cr[team]>=d.cost+((ai.bi<5)?0:200)){
      if(!reqOk(g,team,key)){ai.bi++; }
      else{ let ok=false; for(let k=0;k<90&&!ok;k++){
        let x,y; if(d.tur){const ang=Math.atan2(diry,dirx)+(Math.random()-.5)*1.6,r=8+Math.random()*5; x=bc.x+Math.cos(ang)*r; y=bc.y+Math.sin(ang)*r;}
        else{const ang=Math.random()*6.28,r=4+Math.random()*12; x=bc.x+Math.cos(ang)*r; y=bc.y+Math.sin(ang)*r;}
        const tx=Math.round(x-d.w/2),ty=Math.round(y-d.h/2);
        // keep a gap so units can path between buildings
        if(canPlace(g,team,key,tx,ty)&&gapOk(g,tx,ty,d)){place(g,team,key,tx,ty,false);ok=true;ai.bi++;}
      } if(!ok&&ai.bi<30)ai.nb=1; }
    }
  }
  // production + research
  if(ai.np<=0){ai.np=1.2;
    const nCol=g.units.filter(u=>u.team===team&&u.key==='colossus').length+g.blds.filter(b=>b.team===team&&b.q.some(q=>q.key==='colossus')).length;
    const wantCol=g.colOk&&team===1&&has(g,team,'hfac')&&nCol<(1+((ai.t-g.df.col)/240|0));
    for(const b of g.blds){ if(b.team!==team||!b.done||!b.d.prod||b.q.length>=2)continue;
      let key; const r=Math.random();
      if(wantCol&&b.key!=='hfac'&&g.cr[team]<U.colossus.cost+200&&g.pop[team]>10)continue;
      switch(b.key){
        case'barracks':key=r<.55?'rifleman':'rocketeer';break;
        case'lfac':key=r<.35?'jeep':'ltank';break;
        case'hfac':key=wantCol?(g.cr[team]>=U.colossus.cost?'colossus':null):'mbt';break;
        case'afac':key=r<.5?'arty':'mlrs';break;
      }
      if(key&&g.cr[team]>=U[key].cost+(ai.bi<4?150:0)&&g.pop[team]<Math.min(UCAP[team]+5,12+ai.t/(g.df.wint/4)))queueUnit(g,team,b,key);
    }
    if(has(g,team,'tech')&&!g.rq[team]){ const ks=['armor','fire','optics','logi']; const k=ks[ai.wn%4]; if(g.res[team][k]<3&&g.cr[team]>RES[k].cost[g.res[team][k]]+500){startResearch(g,team,k);ai.wn++;} }
  }
  // rally + waves
  const rx=bc.x+dirx/dl*10, ry=bc.y+diry/dl*10;
  const mine=g.units.filter(u=>u.team===team&&u.d.dmg>0);
  for(const u of mine){ if(!u.ord&&!u.wave&&!u.tg&&dist(u.x,u.y,rx,ry)>7&&ai.t>1){ orderMove(g,u,rx+(Math.random()-.5)*6,ry+(Math.random()-.5)*6,false); } }
  if(ai.t>=ai.nw){ const army=mine.filter(u=>!u.wave);
    if(army.length>=ai.wave){ for(const u of army.slice(0,ai.wave+3))u.wave=1; ai.wave=Math.min(26,ai.wave+2); ai.nw=ai.t+g.df.wint+Math.min(40,ai.wave*1.5); g.msgs.push({m:'Enemy attack wave incoming',team,warn:1}); }
  }
  if(ai.nr<=0){ai.nr=2;
    const tg=nearestTarget(g,team,bc);
    if(tg)for(const u of mine)if(u.wave&&(!u.ord||u.ord.t!=='amove')&&!u.tg&&!u.path){ orderMove(g,u,tg.x,tg.y,true); }
    if(g.alarm&&g.t-g.alarm.t<6&&team===1)for(const u of mine)if(!u.wave&&!u.ord&&!u.tg)orderMove(g,u,g.alarm.x,g.alarm.y,true);
  }
}
function gapOk(g,tx,ty,d){ // leave a 1-tile ring free of other buildings
  for(const b of g.blds){ if(tx-1<b.tx+b.d.w&&tx+d.w+1>b.tx&&ty-1<b.ty+b.d.h&&ty+d.h+1>b.ty)return false; } return true;
}
function nearestTarget(g,team,from){let best=null,bd=1e9; for(const b of g.blds){if(b.team===team)continue;const d=dist(b.x,b.y,from.x,from.y)-(b.d.dmg?-4:0); if(d<bd){bd=d;best=b;}} return best;}
// ---------- main step ----------
function step(g,dt){
  if(g.over)return; g.t+=dt;
  g.pop[0]=g.pop[1]=0; for(const u of g.units)g.pop[u.team]++;
  for(let t=0;t<2;t++){ let s=0,dm=0,inc=0; for(const b of g.blds)if(b.team===t&&b.done){ if(b.d.pw>0)s+=b.d.pw; else dm-=b.d.pw; inc+=b.d.inc||0; } g.pw[t]=[s,dm]; g.pr[t]=dm>s?Math.max(.3,s/dm):1; g.inc[t]=inc*(t?g.df.im:1); g.cr[t]+=g.inc[t]*dt;
    const rq=g.rq[t]; if(rq){rq.p+=dt*g.pr[t]; if(rq.p>=rq.t){g.res[t][rq.key]++;g.msgs.push({m:'Research complete: '+RES[rq.key].n,team:t,good:1});g.rq[t]=null;}} }
  for(const b of g.blds.slice())updBld(g,b,dt);
  // separation
  const cell=new Map(); for(const u of g.units){const k=((u.x|0)>>1)*64+((u.y|0)>>1); let l=cell.get(k); if(!l)cell.set(k,l=[]); l.push(u);}
  for(const u of g.units.slice()){
    updUnit(g,u,dt);
    const cx=(u.x|0)>>1,cy=(u.y|0)>>1;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const l=cell.get((cx+dx)*64+(cy+dy)); if(!l)continue;
      for(const v of l){ if(v===u||v.hp<=0)continue; const ddx=u.x-v.x,ddy=u.y-v.y,d2=ddx*ddx+ddy*ddy,mr=(u.d.r+v.d.r)*.9; if(d2<mr*mr&&d2>1e-4){const d=Math.sqrt(d2),push=(mr-d)*.25,wu=(v.ord||v.path)?1.1:.8,wv=(u.ord||u.path)?.2:.8;
        const nx=u.x+ddx/d*push*wu,ny=u.y+ddy/d*push*wu; if(!g.nav[(ny|0)*N+(nx|0)]){u.x=nx;u.y=ny;} } }
    }
  }
  for(let i=g.projs.length-1;i>=0;i--){
    const p=g.projs[i]; p.t+=dt;
    if(p.pj!=='arty'){const e=g.byId.get(p.id); if(e&&e.hp>0&&(p.pj==='rocket')){p.tx=e.x;p.ty=e.y;}}
    const f=Math.min(1,p.t/Math.max(.001,p.T)); p.x=p.sx+(p.tx-p.sx)*f; p.y=p.sy+(p.ty-p.sy)*f;
    if(f>=1){g.projs.splice(i,1);impact(g,p);}
  }
  updMissiles(g,dt);
  for(const ai of g.ai)if(ai)aiTick(g,ai,dt);
  if(g.decals.length>60)g.decals.splice(0,g.decals.length-60);
  checkOver(g);
}
root.GW={N,U,B,RES,DIFF,BUILD_ORDER,UCAP,PM,newGame,step,spawn,place,canPlace,reqOk,has,countB,canQueue,queueUnit,cancelQueue,startResearch,orderMove,orderAttack,orderStop,groupMove,findPath,mkAI,aiTick,edgeDist};
if(typeof module!=='undefined')module.exports=root.GW;
})(typeof window!=='undefined'?window:globalThis);
