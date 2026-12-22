// Global War — simulation core (no DOM). Tile units; x right, y down.
(function(root){
'use strict';
const N=160, NT=5;
const FNAME=['Confederation','Resistance','Dominion','Northern Clans','Eastern Dynasty'];
const A0=()=>new Array(NT).fill(0), A1=()=>new Array(NT).fill(1), AF=(f)=>Array.from({length:NT},(_,t)=>f(t));
const DM={bullet:[1,.55,.2,.25],shell:[.55,1,1,.8],rocket:[.5,1.2,1.3,1],arty:[1,.8,.7,1.2]};
const U={
 rifleman:{n:'Rifleman',cost:60,time:5,hp:70,ac:0,sp:2.6,rg:5,dmg:7,cd:.45,wt:'bullet',pj:'bullet',r:.3,sc:1.35,from:'barracks',inf:1,h:.85,sight:14},
 medic:{n:'Field Medic',cost:90,time:6,hp:60,ac:0,sp:2.8,rg:0,dmg:0,cd:1,r:.3,sc:1.35,from:'lab',inf:1,heal:'inf',hps:16,hr:3.6,h:.8},
 rocketeer:{n:'Rocketeer',cost:110,time:7,hp:80,ac:0,sp:2.3,rg:6.5,dmg:42,cd:1.9,wt:'rocket',pj:'rocket',r:.3,sc:1.35,from:'barracks',inf:1,h:.9},
 jeep:{n:'Recon Jeep',cost:150,time:8,hp:170,ac:1,sp:5,rg:5.5,dmg:9,cd:.35,wt:'bullet',pj:'bullet',r:.45,sc:1.1,from:'lfac',h:1.0},
 ltank:{n:'Light Tank',cost:300,time:12,hp:400,ac:1,sp:3.4,rg:6.5,dmg:34,cd:1.3,wt:'shell',pj:'shell',r:.6,sc:1.05,from:'lfac',h:1.1},
 mbt:{n:'Zeus MBT',cost:650,time:20,hp:950,ac:2,sp:2.6,rg:7.5,dmg:72,cd:1.7,wt:'shell',pj:'shell',r:.75,sc:1,from:'hfac',h:1.3},
 tempest:{n:'Tempest Railgun',cost:1100,time:28,hp:1300,ac:2,sp:3.0,rg:10.5,dmg:135,cd:2.3,wt:'shell',pj:'rail',r:.85,sc:1,from:'hfac',h:1.2,req:'lab'},
 titan:{n:'Titan Assault',cost:1500,time:34,hp:2500,ac:2,sp:1.9,rg:8,dmg:66,cd:1.05,wt:'shell',pj:'shell',spl:1.3,r:1.05,sc:1,from:'hfac',h:1.5,req:'lab',twin:1},
 arty:{n:'Artillery',cost:500,time:18,hp:280,ac:1,sp:2.2,rg:13,min:4,dmg:88,cd:3.8,wt:'arty',pj:'arty',spl:2.2,r:.7,sc:1,from:'afac',h:1.6},
 mlrs:{n:'Rocket Launcher',cost:600,time:20,hp:320,ac:1,sp:2.6,rg:11,min:3.5,dmg:58,cd:2.6,wt:'arty',pj:'arty',spl:1.8,r:.7,sc:1,from:'afac',h:1.5},
 atgm:{n:'Hornet ATGM',cost:550,time:18,hp:300,ac:1,sp:3.2,rg:11.5,dmg:150,cd:4.2,wt:'rocket',pj:'rocket',r:.65,sc:1,from:'afac',h:1.4},
 bml:{n:'Ballistic Launcher',cost:1600,time:40,hp:450,ac:1,sp:1.8,rg:24,min:8,dmg:400,cd:14,wt:'arty',pj:'ballistic',spl:4.2,r:.9,sc:1,from:'afac',h:2.0,req:'tech'},
 repair:{n:'Repair Truck',cost:400,time:12,hp:340,ac:1,sp:3.2,rg:0,dmg:0,cd:1,r:.65,sc:1,from:'lab',heal:'veh',hps:24,bps:30,hr:4.6,h:1.2},
 colossus:{n:'Colossus',cost:2200,time:50,hp:4600,ac:2,sp:1.6,rg:8.5,dmg:95,cd:1.15,wt:'shell',pj:'shell',spl:2.0,r:1.3,sc:1,from:'hfac',big:1,enemyOnly:1,h:2.2}
};
for(const k in U)U[k].cost=Math.min(1000,Math.round(U[k].cost/2));
const B={
 hq:{n:'Headquarters',w:4,h:4,cost:1000,hp:3200,pw:50,inc:8,sp:'hq',req:['hq'],max:3},
 cpost:{n:'Command Post',w:3,h:3,cost:1000,hp:1300,pw:-10,inc:9,sp:'cpost',req:[],max:3,rad:14},
 gen:{n:'Generator',w:2,h:2,cost:250,hp:700,pw:60,sp:'gen',req:[]},
 barracks:{n:'Infantry Centre',w:3,h:3,cost:300,hp:950,pw:-10,sp:'barracks',prod:['rifleman','rocketeer'],req:[],max:2},
 lfac:{n:'Light Factory',w:3,h:3,cost:500,hp:1100,pw:-25,sp:'lfac',prod:['jeep','ltank'],req:['barracks'],max:2},
 hfac:{n:'Heavy Factory',w:3,h:3,cost:900,hp:1500,pw:-35,sp:'hfac',prod:['mbt','tempest','titan','colossus'],req:['lfac','gen'],max:2},
 afac:{n:'Artillery Works',w:3,h:3,cost:800,hp:1100,pw:-30,sp:'afac',prod:['arty','mlrs','atgm','bml'],req:['lfac'],max:2},
 tech:{n:'Tech Centre',w:3,h:3,cost:700,hp:950,pw:-40,sp:'tech',req:['barracks','gen'],max:1},
 lab:{n:'Laboratory',w:3,h:3,cost:900,hp:1000,pw:-45,sp:'lab',prod:['medic','repair'],req:['tech'],max:1,boost:1},
 rkt:{n:'Rocket Battery',w:2,h:2,cost:620,hp:1150,pw:-10,sp:'rkt',gun:1,rg:13,dmg:48,cd:.9,wt:'rocket',pj:'rocket',spl:1.3,req:['lfac'],rad:18,h:1.6},
 mgb:{n:'MG Bunker',w:2,h:2,cost:250,hp:850,pw:0,sp:'bunker',tur:'mg_turret',rg:7,dmg:6,cd:.14,wt:'bullet',pj:'bullet',req:['barracks'],rad:18,gun:1,h:.7},
 atb:{n:'AT Bunker',w:2,h:2,cost:420,hp:1050,pw:0,sp:'bunker',tur:'at_turret',rg:8.5,dmg:62,cd:1.5,wt:'shell',pj:'shell',req:['barracks'],rad:18,gun:1,h:.7}
};
const BUILD_ORDER=['hq','cpost','gen','barracks','lfac','hfac','afac','tech','lab','mgb','atb','rkt'];
const BOOST={overdrive:{n:'Overdrive',cost:400,cd:110,dur:25,d:'+40% fire rate'},nano:{n:'Nano-Repair',cost:500,cd:140,dur:0,d:'Heal 40% of all units & buildings'},adren:{n:'Adrenaline',cost:300,cd:100,dur:20,d:'+35% speed'}};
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
const PM=90, UCAP=[60,65,65];
const dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
// ---------- grid / pathfinding ----------
function newGame(map,diffKey,opts){
  opts=opts||{}; const df=DIFF[diffKey||'normal'];
  const g={map,df,t:0,id:1,units:[],blds:[],byId:new Map(),projs:[],miss:[],decals:[],fx:[],msgs:[],over:null,fxOn:opts.fxOn!==false,
    cr:AF(t=>t?df.cr:1800),inc:A0(),pw:AF(()=>[0,0]),pr:A1(),pop:A0(),
    res:AF(()=>({armor:0,fire:0,optics:0,logi:0})),rq:AF(()=>null),mcd:AF(t=>t?df.em+(t===2?18:0):PM),kills:A0(),lost:A0(),alarm:AF(()=>null),ai:AF(()=>null),
    colOk:AF(()=>false),bst:AF(()=>({overdrive:{until:0,ready:0},nano:{until:0,ready:0},adren:{until:0,ready:0}})),dead:AF(()=>false),healAcc:0,vis0:new Uint8Array(N*N),expl0:new Uint8Array(N*N),visT:0,
    st:new Uint8Array(N*N),occ:new Uint8Array(N*N),nav:new Uint8Array(N*N),navB:new Uint8Array(N*N),
    vis:new Int32Array(N*N),gs:new Float32Array(N*N),par:new Int32Array(N*N),sid:0};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)g.st[j*N+i]=map.blocked[j][i]==='1'?1:0;
  rebuildNav(g);
  const L=[['hq',0,0],['gen',-5,-1],['gen',-5,2],['barracks',5,3],['lfac',-1,5]];
  const AIX=[['cpost',-8,6],['mgb',6,-3],['atb',-2,-6]];
  const BASES=map.bases.slice();
  for(let t=BASES.length;t<NT;t++){ const a=2*Math.PI*t/NT+.7; const f=nearestFree(g.nav,(60+Math.cos(a)*40)|0,(60+Math.sin(a)*40)|0)||[60,60]; BASES.push(f); }
  for(let t=0;t<NT;t++){
    const [bx,by]=BASES[t],ox=bx-2,oy=by-2;
    if(t===0){ // player: 2 HQ + 2 Command Posts only
      place(g,0,'hq',ox,oy,true); placeNear(g,0,'hq',bx,by,8); placeNear(g,0,'cpost',bx,by,12); placeNear(g,0,'cpost',bx,by,12);
      continue;
    }
    place(g,t,'hq',ox,oy,true); placeNear(g,t,'hq',bx,by,8);                     // 2 HQ
    for(const k of ['cpost','cpost','gen','gen','gen','gen','gen','gen','barracks','lfac','tech']) placeNear(g,t,k,bx,by,12); // 2 CP, 6 Gen, 3 others
    for(let i=0;i<15;i++)spawnNear(g,t,'ltank',bx,by);                          // 15 tanks
    for(let i=0;i<20;i++)spawnNear(g,t,i%3?'rifleman':'rocketeer',bx,by);       // 20 infantry
  }
  g.pickBias=Array.from({length:NT*NT},()=>Math.random()*14-7);
  for(let t=1;t<NT;t++)g.ai[t]=mkAI(g,t,true); if(opts.autoplay)g.ai[0]=mkAI(g,0,true);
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
  while(hx.length&&ex_<3000){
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
function placeNear(g,t,key,cx,cy,rad){
  const d=B[key];
  for(let r=0;r<=rad;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){
    if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;
    const tx=Math.round(cx-d.w/2)+di, ty=Math.round(cy-d.h/2)+dj;
    if(canPlace(g,t,key,tx,ty,true)){place(g,t,key,tx,ty,true);return true;}
  }
  return false;
}
function spawnNear(g,t,key,cx,cy){
  const a=nearestFree(g.nav,(cx+(Math.random()-.5)*12)|0,(cy+(Math.random()-.5)*12)|0)||[cx|0,cy|0];
  return spawn(g,t,key,a[0]+.5,a[1]+.5);
}
function spawn(g,team,key,x,y){
  const d=U[key],hpm=Math.round(d.hp*(team?1.1:1)),u={id:g.id++,team,key,d,x,y,a:Math.atan2(N/2-y,N/2-x),hp:hpm,mhp:hpm,cd:0,ta:Math.random()*.3,tg:0,ord:null,path:null,pi:0,stance:'guard',ax:x,ay:y,rp:0,stk:0,ar:0,sel:0,hit:-9,flash:0};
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
  const d=B[key]; const b={id:g.id++,team,key,d,tx,ty,x:tx+d.w/2,y:ty+d.h/2,hp:d.hp,mhp:d.hp,done:!!instant,bp:instant?d.bt||1:0,bt:Math.max(6,d.cost/45),q:[],rally:null,cd:0,ta:0,tg:0,ta2:0,a:0,hit:-9,sel:0,mc:0};
  b.a=Math.atan2(N/2-b.y,N/2-b.x);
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
  if(d.enemyOnly&&!g.ai[team])return false; if(g.cr[team]<d.cost)return false;
  if(key==='colossus'&&!g.colOk[team])return false; if(d.req&&!has(g,team,d.req))return false;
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
function buildGrid(g){
  const m=new Map();
  for(const u of g.units){ if(u.hp<=0)continue; const k=((u.x/4)|0)*1000+((u.y/4)|0); let l=m.get(k); if(!l)m.set(k,l=[]); l.push(u); }
  return m;
}
function acquire(g,a,R){
  let best=null,bs=1e9;
  const grid=g.ugrid||new Map(), r=R+3;
  const x0=Math.max(0,((a.x-r)/4)|0), x1=Math.min(40,((a.x+r)/4)|0), y0=Math.max(0,((a.y-r)/4)|0), y1=Math.min(40,((a.y+r)/4)|0);
  for(let cx=x0;cx<=x1;cx++)for(let cy=y0;cy<=y1;cy++){
    const l=grid.get(cx*1000+cy); if(!l)continue;
    for(const e of l){
      if(e.team===a.team||e.hp<=0)continue;
      const d=edgeDist(a,e); if(d>R)continue; if(a.d.min&&d<a.d.min)continue;
      let s=d-(e.d.dmg?2.5:0); if(s<bs){bs=s;best=e;}
    }
  }
  for(const e of g.blds){
    if(e.team===a.team||e.hp<=0)continue;
    const d=edgeDist(a,e); if(d>R)continue; if(a.d.min&&d<a.d.min)continue;
    let s=d-(e.d.dmg?2.5:0)+(e.d.w&&!e.d.dmg?1.5:0); if(s<bs){bs=s;best=e;}
  }
  return best;
}
function shoot(g,a,e){
  const d=a.d; const ov=g.bst[a.team]&&g.bst[a.team].overdrive.until>g.t?1.4:1; a.cd=d.cd*(.92+Math.random()*.16)/ov;
  const dmg=d.dmg*(1+.15*g.res[a.team].fire);
  const ang=Math.atan2(e.y-a.y,e.x-a.x); const off=(d.w?.8:(d.r+.35)), ox=a.x+Math.cos(ang)*off, oy=a.y+Math.sin(ang)*off;
  let tx=e.x,ty=e.y; const sp=(d.pj==='arty'||d.pj==='ballistic')?.9:(d.pj==='rocket'?.25:.18); tx+=(Math.random()-.5)*sp*2;ty+=(Math.random()-.5)*sp*2;
  const spd={bullet:32,shell:21,rocket:13,arty:9,ballistic:7,rail:70}[d.pj]; const D=dist(ox,oy,tx,ty);
  const arc=d.pj==='arty'||d.pj==='ballistic';
  const p={pj:d.pj,x:ox,y:oy,sx:ox,sy:oy,tx,ty,id:e.id,team:a.team,dmg,wt:d.wt,spl:d.spl||0,spd,t:0,T:arc?Math.max(d.pj==='ballistic'?2.6:.8,D/spd):Math.max(.03,D/spd),h0:d.h||1,src:a.id};
  g.projs.push(p); if(g.fxOn)g.fx.push({t:'muz',x:ox,y:oy,a:ang,k:d.pj,h:d.h||1,team:a.team,src:a.id});
  if(d.twin&&a.id)a.alt=!a.alt;
}
function hurt(g,e,amount,wt,from){
  if(e.hp<=0)return; const m=DM[wt][e.d.ac===undefined?3:e.d.ac]; amount*=m/(1+.12*g.res[e.team].armor);
  e.hp-=amount; e.hit=g.t; if(from!==undefined&&from!==e.team)g.alarm[e.team]={x:e.x,y:e.y,t:g.t,by:from};
  if(e.hp<=0){e.killer=from;kill(g,e);}
}
function kill(g,e){
  e.hp=0; g.byId.delete(e.id);
  if(e.d.w){
    const i=g.blds.indexOf(e); if(i>=0)g.blds.splice(i,1);
    for(let j=e.ty;j<e.ty+e.d.h;j++)for(let k=e.tx;k<e.tx+e.d.w;k++)g.occ[j*N+k]=0; rebuildNav(g);
    g.decals.push({x:e.x,y:e.y,k:e.d.w>=3?'rubble3':'rubble2',t:g.t,a:0}); g.lost[e.team]++;
    if(g.fxOn)g.fx.push({t:'collapse',key:e.key,team:e.team,x:e.x,y:e.y,w:e.d.w,h:e.d.h,a:e.a||0});
    g.msgs.push({m:(e.team===0?'Lost: ':'Destroyed: ')+e.d.n,team:e.team,x:e.x,y:e.y,by:e.killer});
    if(e.key==='tech'||e.key==='lab')for(const b2 of g.blds)if(b2.team===e.team&&b2.key===e.key)return checkOver(g);
    if(e.key==='tech')g.rq[e.team]=null;
    for(const u of g.units)if(u.tg===e.id)u.tg=0;
  } else {
    const i=g.units.indexOf(e); if(i>=0)g.units.splice(i,1); g.lost[e.team]++; if(e.killer!==undefined&&e.killer!==e.team)g.kills[e.killer]++;
    if(g.fxOn){g.fx.push({t:'die',key:e.key,team:e.team,x:e.x,y:e.y,a:e.a,inf:!!e.d.inf,r:e.d.r});
      if(!e.d.inf&&Math.random()<.8)g.decals.push({x:e.x,y:e.y,k:'wreck',t:g.t,a:e.a});}
  }
  checkOver(g);
}
function checkOver(g){
  if(g.over)return; const n=A0(); for(const x of g.blds)n[x.team]++;
  for(let t=0;t<NT;t++)if(!n[t]&&!g.dead[t]){g.dead[t]=true; g.msgs.push({m:(t===0?'Your base has fallen':'Faction '+FNAME[t]+' eliminated'),team:t,warn:t===0}); for(const u of g.units.slice())if(u.team===t)kill(g,u); }
  if(g.dead[0])g.over='lose'; else if(g.dead.slice(1).every(Boolean))g.over='win';
}
function impact(g,p){
  if(g.fxOn)g.fx.push({t:'boom',x:p.tx,y:p.ty,r:p.spl?p.spl*.8:(p.pj==='bullet'?.12:.35),k:p.pj});
  if(p.spl){
    const R=p.spl; for(const arr of[g.units,g.blds.slice()])for(const e of arr.slice()){
      if(e.team===p.team||e.hp<=0)continue; const d=Math.max(0,dist(e.x,e.y,p.tx,p.ty)-(e.d.w?Math.max(e.d.w,e.d.h)/2.5:e.d.r)); if(d>R)continue;
      hurt(g,e,p.dmg*(1-d/R*.65),p.wt,p.team);
    }
  } else { const e=g.byId.get(p.id); if(e&&e.hp>0&&dist(e.x,e.y,p.tx,p.ty)<(e.d.w?Math.max(e.d.w,e.d.h):e.d.r+1.4)){hurt(g,e,p.dmg,p.wt,p.team);e.atkBy=p.src;} else{ // miss: nearest enemy at spot
      for(const u of g.units){ if(u.team!==p.team&&dist(u.x,u.y,p.tx,p.ty)<u.d.r+.5){hurt(g,u,p.dmg,p.wt,p.team);break;} } } }
}
function turn(a,want,dt,rate){let d=want-a; while(d>Math.PI)d-=2*Math.PI; while(d<-Math.PI)d+=2*Math.PI; const s=rate*dt; return Math.abs(d)<=s?want:a+Math.sign(d)*s;}
function follow(g,u,dt){
  const wp=u.path&&u.path[u.pi]; if(!wp){u.path=null;return false;}
  const dx=wp[0]-u.x,dy=wp[1]-u.y,d=Math.hypot(dx,dy),step=u.d.sp*dt*(g.bst[u.team].adren.until>g.t?1.35:1);
  u.a=turn(u.a,Math.atan2(dy,dx),dt,9); u.mv=1;
  const ox=u.x,oy=u.y;
  if(d<=step+.02){u.x=wp[0];u.y=wp[1];u.pi++; if(u.pi>=u.path.length){u.path=null;return false;}}
  else{u.x+=dx/d*step;u.y+=dy/d*step;}
  const grid=u.d.big?g.navB:g.nav; if(grid[(u.y|0)*N+(u.x|0)]&&!grid[(oy|0)*N+(ox|0)]){u.x=ox;u.y=oy;}
  if(Math.hypot(u.x-ox,u.y-oy)<step*.25)u.stk+=dt; else u.stk=0;
  if(u.stk>1.1&&u.ord){u.stk=0;const o=u.ord; const tt=o.t==='atk'?(g.byId.get(o.id)||u):o; u.path=findPath(g,u.x,u.y,tt.x,tt.y,u.d.big);u.pi=0;}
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
function seekHeal(g,u){
  let best=null,bd=1e9; const h=u.d.heal;
  for(const e of g.units){ if(e.team!==u.team||e===u||e.hp>=e.mhp-1)continue; if(h==='inf'&&!e.d.inf)continue; if(h==='veh'&&e.d.inf)continue; const d=dist(u.x,u.y,e.x,e.y); if(d<14&&d<bd){bd=d;best=e;} }
  if(h==='veh')for(const e of g.blds){ if(e.team!==u.team||!e.done||e.hp>=e.mhp-1)continue; const d=dist(u.x,u.y,e.x,e.y); if(d<14&&d<bd){bd=d;best=e;} }
  return best;
}
function healTick(g,u,dt){
  u.ta-=dt; let tg=u.tg?g.byId.get(u.tg):null; if(tg&&(tg.hp<=0||tg.hp>=tg.mhp-1)){tg=null;u.tg=0;}
  if(!tg&&u.ta<=0){u.ta=.5;tg=seekHeal(g,u); u.tg=tg?tg.id:0;}
  if(!tg)return;
  const d=edgeDist(u,tg), R=u.d.hr+(tg.d.w?0:0);
  if(d<=R){ u.path=null; u.a=turn(u.a,Math.atan2(tg.y-u.y,tg.x-u.x),dt,6); const hp=(tg.d.w?u.d.bps:u.d.hps)*dt*(1+.15*g.res[u.team].armor*0); tg.hp=Math.min(tg.mhp,tg.hp+hp); u.healing=g.t;
    if(g.fxOn&&Math.random()<dt*3)g.fx.push({t:'heal',x:tg.x,y:tg.y,h:tg.d.w?1.5:1,src:u.id,tx:tg.id}); }
  else { u.rp-=dt; if(!u.path||u.rp<=0){u.path=findPath(g,u.x,u.y,tg.x,tg.y,false);u.pi=0;u.rp=1;} if(u.path)follow(g,u,dt); }
}
function updUnit(g,u,dt){
  u.cd=Math.max(0,u.cd-dt);u.ta-=dt;u.flash=Math.max(0,u.flash-dt);u.mv=0;
  const o=u.ord;
  if(o&&o.t==='move'&&u.d.dmg>0&&u.atkBy&&g.t-u.hit<2.5){ const e=g.byId.get(u.atkBy); if(e&&e.hp>0&&edgeDist(u,e)<=rangeOf(g,u)){ engage(g,u,e,dt,false); return; } }
  if(o&&o.t==='move'){ if(!follow(g,u,dt)){u.ord=null;u.ax=u.x;u.ay=u.y;} return; }
  if(u.d.heal){ if(o&&o.t==='amove'){ if(!u.path){u.path=findPath(g,u.x,u.y,o.x,o.y,false);u.pi=0;} if(!follow(g,u,dt)){u.ord=null;} } else healTick(g,u,dt); return; }
  if(o&&o.t==='atk'){const e=g.byId.get(o.id); if(!e||e.hp<=0){u.ord=null;return;} engage(g,u,e,dt,true); return;}
  let tg=u.tg?g.byId.get(u.tg):null; if(tg&&tg.hp<=0){tg=null;u.tg=0;}
  if(tg&&edgeDist(u,tg)>rangeOf(g,u)+6){tg=null;u.tg=0;}
  if(!tg&&u.ta<=0){u.ta=.22+Math.random()*.12; const R=o?rangeOf(g,u)+1.5:(u.stance==='hold'?rangeOf(g,u):rangeOf(g,u)+3.5); const e=acquire(g,u,R); if(e){tg=e;u.tg=e.id;}}
  if(!tg&&!o){u.ax=u.x;u.ay=u.y;}
  if(tg){
    const chase=u.stance!=='hold'&&u.d.sp>0;
    const leash=false;
    if(leash){u.tg=0;orderMove(g,u,u.ax,u.ay,false);return;}
    if(!engage(g,u,tg,dt,chase)){u.tg=0;} return;
  }
  if(o&&o.t==='amove'){ if(!u.path){u.path=findPath(g,u.x,u.y,o.x,o.y,u.d.big);u.pi=0; if(!u.path){u.ord=null;return;}} if(!follow(g,u,dt)){u.ord=null;u.ax=u.x;u.ay=u.y;} }
}
function updBld(g,b,dt){
  if(!b.done){ b.bp+=dt*(g.pr[b.team]*.5+.5)*(1+.15*g.res[b.team].logi); if(b.bp>=b.bt){b.done=true; g.msgs.push({m:b.d.n+' ready',team:b.team,x:b.x,y:b.y,good:1});} return; }
  const d=b.d;
  if(d.prod&&b.q.length){
    const it=b.q[0],ud=U[it.key]; if(it.p<ud.time)it.p+=dt*g.pr[b.team]*(1+.15*g.res[b.team].logi);
    if(it.p>=ud.time&&g.pop[b.team]<UCAP[b.team]){
      b.q.shift(); const ex=b.x+(Math.random()-.5)*2, ey=b.ty+d.h+.5; const u=spawn(g,b.team,it.key,ex,Math.min(N-2,ey)); g.pop[b.team]++; if(b.rally&&b.team===0)orderMove(g,u,b.rally.x,b.rally.y,true);
      const r=b.rally; if(r)orderMove(g,u,r.x+(Math.random()-.5)*2,r.y+(Math.random()-.5)*2,false); else orderMove(g,u,ex+(Math.random()-.5)*3,ey+1.5+Math.random()*1.5,false);
      if(g.ai[b.team])u.ai=1;
    }
  }
  if(d.gun){ // bunker / rocket battery gun
    b.cd=Math.max(0,b.cd-dt); b.ta-=dt;
    let tg=b.tg?g.byId.get(b.tg):null; if(tg&&(tg.hp<=0||edgeDist(b,tg)>d.rg*(1+.08*g.res[b.team].optics)))tg=null;
    if(!tg&&b.ta<=0){b.ta=.25; const e=acquire(g,{x:b.x,y:b.y,team:b.team,d:{r:1,rg:d.rg}},d.rg*(1+.08*g.res[b.team].optics)); tg=e; b.tg=e?e.id:0;}
    if(tg){ b.a=turn(b.a,Math.atan2(tg.y-b.y,tg.x-b.x),dt,6); if(b.cd<=0){ shoot(g,{x:b.x,y:b.y,team:b.team,d:{dmg:d.dmg,cd:d.cd,pj:d.pj,wt:d.wt,r:.9,w:1,rg:d.rg,spl:d.spl,h:d.h},cd:0,res:0,id:b.id},tg); b.cd=d.cd; } }
  }
}
// ---------- HQ ballistic missiles ----------
function pickMissileTarget(g,team){
  let best=null,bv=-1;
  for(const e of g.blds){ if(e.team===team)continue; let v=0; for(const f of g.blds)if(f.team===e.team&&dist(e.x,e.y,f.x,f.y)<4.5)v+=f.d.cost||800; if(e.key==='hq')v+=300; if(e.team===0)v*=1.12; v*=.9+Math.random()*.2; if(v>bv){bv=v;best=e;} }
  return best;
}
function updMissiles(g,dt){
  for(const hq of g.blds.filter(b=>b.key==='hq'&&b.done)){
    const t=hq.team; if(hq.mcd===undefined)hq.mcd=(t?g.df.em:PM)*(.5+Math.random()*.5);
    hq.mcd-=dt;
    if(hq.mcd<=0){
      const tg=pickMissileTarget(g,t); hq.mcd=(t?g.df.em:PM); if(!tg)continue;
      g.miss.push({team:t,x0:hq.x+.9,y0:hq.y+.2,tx:tg.x+(Math.random()-.5)*1.5,ty:tg.y+(Math.random()-.5)*1.5,t:0,T:6.4,vic:tg.team});
      g.msgs.push({m:tg.team===0?'WARNING: Enemy ballistic missile launched at you!':'Ballistic missile launched',team:t,x:tg.x,y:tg.y,warn:tg.team===0,mi:1});
    }
  }
  for(let i=g.miss.length-1;i>=0;i--){
    const m=g.miss[i]; m.t+=dt;
    if(m.t>=m.T){
      g.miss.splice(i,1); const R=4.4;
      if(g.fxOn)g.fx.push({t:'boom',x:m.tx,y:m.ty,r:R*.85,big:2});
      for(const arr of[g.units.slice(),g.blds.slice()])for(const e of arr){
        if(e.team===m.team||e.hp<=0)continue; const d=Math.max(0,dist(e.x,e.y,m.tx,m.ty)-(e.d.w?Math.max(e.d.w,e.d.h)/3:e.d.r)); if(d>R)continue;
        let dm=e.d.w?430:540; dm*=(1-d/R*.55); if(e.key==='hq')dm=Math.min(dm,e.mhp*.1);
        hurt(g,e,dm,'arty',m.team);
      }
    }
  }
}
function mkAI(g,team,full){return{team,t:0,bi:0,nb:3,np:2,wave:g.df.wsize,nw:g.df.w0+(team>=2?25:0),wn:0,nr:0,full,nbst:20,nth:0,nhq:0};}
function baseCenter(g,team){const h=g.blds.find(b=>b.team===team&&b.key==='hq')||g.blds.find(b=>b.team===team); return h?{x:h.x,y:h.y}:{x:g.map.bases[team][0],y:g.map.bases[team][1]};}
function pickEnemy(g,team,bc){
  let bt=-1,bs=1e9; for(let t=0;t<NT;t++){ if(t===team||g.dead[t])continue; const c=baseCenter(g,t); const sc=dist(bc.x,bc.y,c.x,c.y)+g.pop[t]*.5+(g.pickBias?g.pickBias[team*NT+t]:0); if(sc<bs){bs=sc;bt=t;} } return bt;
}
function armyPower(g,t){ let s=0; for(const u of g.units)if(u.team===t&&u.hp>0)s+=u.hp*(u.d.dmg||0.5); return s+1; }
function aiTick(g,ai,dt){
  const team=ai.team; if(g.dead[team])return; ai.t+=dt; ai.nb-=dt; ai.np-=dt; ai.nr-=dt; ai.nbst-=dt;
  const bc=baseCenter(g,team), et=pickEnemy(g,team,bc); if(et<0)return; const ec=baseCenter(g,et), dirx=ec.x-bc.x,diry=ec.y-bc.y,dl=Math.hypot(dirx,diry)||1;
  if(!g.colOk[team]&&ai.t>g.df.col+(team>=2?70:0))g.colOk[team]=true;
  const lab=has(g,team,'lab'),tech=has(g,team,'tech');
  if(ai.nb<=0){ai.nb=2.5;
    const order=['gen','barracks','lfac','gen','cpost','tech','hfac','mgb','afac','lab','atb','gen','rkt','cpost','atb','rkt','hfac','gen','mgb','afac','rkt','atb','gen'];
    const ex=['rkt','atb','mgb','gen','cpost','hfac','afac']; const key=ai.bi<order.length?order[ai.bi]:ex[(ai.bi-order.length)%ex.length]; const d=B[key];
    const CAP={gen:7,mgb:5,atb:5,rkt:5,cpost:3}; const capped=(CAP[key]&&countB(g,team,key)>=CAP[key])||(d.max&&countB(g,team,key)>=d.max&&ai.bi>=order.length);
    const building=g.blds.some(b=>b.team===team&&!b.done);
    ai.saveFor=ai.bi<16?d.cost:0;
    if(capped){ai.bi++;}
    else if(!building&&g.cr[team]>=d.cost+((ai.bi<5)?0:200)){
      if(!reqOk(g,team,key)){ai.bi++; }
      else{ let ok=false; for(let k=0;k<110&&!ok;k++){
        let x,y; if(d.gun){const ang=Math.atan2(diry,dirx)+(Math.random()-.5)*1.7,r=8+Math.random()*6; x=bc.x+Math.cos(ang)*r; y=bc.y+Math.sin(ang)*r;}
        else{const ang=Math.random()*6.28,r=4+Math.random()*13; x=bc.x+Math.cos(ang)*r; y=bc.y+Math.sin(ang)*r;}
        const tx=Math.round(x-d.w/2),ty=Math.round(y-d.h/2);
        if(canPlace(g,team,key,tx,ty)&&gapOk(g,tx,ty,d)){place(g,team,key,tx,ty,false);ok=true;ai.bi++;}
      } if(!ok&&ai.bi<40)ai.nb=1; }
    }
  }
  if(ai.np<=0){ai.np=1.2;
    const nCol=g.units.filter(u=>u.team===team&&u.key==='colossus').length+g.blds.filter(b=>b.team===team&&b.q.some(q=>q.key==='colossus')).length;
    const wantCol=g.colOk[team]&&has(g,team,'hfac')&&nCol<Math.min(3,1+((ai.t-g.df.col)/260|0));
    let infN=0,lightN=0; for(const u of g.units)if(u.team===team){ if(u.d.inf&&u.d.dmg)infN++; else if(u.key==='jeep'||u.key==='ltank')lightN++; }
    for(const b of g.blds){ if(b.team!==team||!b.done||!b.d.prod||b.q.length>=2)continue;
      let key; const r=Math.random();
      if(ai.saveFor&&g.cr[team]<ai.saveFor+80&&g.pop[team]>16&&b.key!=='lab')continue;
      if(wantCol&&b.key!=='hfac'&&g.cr[team]<U.colossus.cost+200&&g.pop[team]>10)continue;
      switch(b.key){
        case'barracks':key=r<.5?'rifleman':'rocketeer'; if(infN>=24)key=null;break;
        case'lfac':key=r<.35?'jeep':'ltank'; if(lightN>=14)key=null;break;
        case'hfac':key=wantCol?(g.cr[team]>=U.colossus.cost?'colossus':null):(lab&&r<.3?'tempest':(lab&&r<.5?'titan':'mbt'));break;
        case'afac':key=r<.28?'arty':r<.52?'mlrs':(r<.8||!tech||ai.t<420)?'atgm':'bml';break;
        case'lab':key=(r<.6?'medic':'repair'); if(g.units.filter(u=>u.team===team&&u.d.heal).length>=4)key=null;break;
      }
      if(key&&g.cr[team]>=U[key].cost+(ai.bi<4?150:0)&&g.pop[team]<Math.min(UCAP[team]+5,12+ai.t/(g.df.wint/4)))queueUnit(g,team,b,key);
    }
    if(tech&&!g.rq[team]){ const ks=['armor','fire','optics','logi']; const k=ks[ai.wn%4]; if(g.res[team][k]<3&&g.cr[team]>RES[k].cost[g.res[team][k]]+500){startResearch(g,team,k);ai.wn++;} }
  }
  if(lab&&ai.nbst<=0){ai.nbst=6; const army=g.units.filter(u=>u.team===team&&u.d.dmg>0); const fighting=army.filter(u=>u.tg).length;
    if(fighting>=6&&g.cr[team]>700)useBoost(g,team,'overdrive'); else if(army.length>6){const hurtN=army.filter(u=>u.hp<u.mhp*.55).length; if(hurtN>=army.length*.4&&g.cr[team]>800)useBoost(g,team,'nano');} if(fighting>=8&&g.cr[team]>900)useBoost(g,team,'adren'); }
  // threat response: enemies near the base pull the army home; badly hurt attackers retreat
  ai.nth-=dt; if(ai.nth<=0){ ai.nth=1.5;
    const threat=g.units.some(u=>u.team!==team&&u.hp>0&&u.team>=0&&!g.dead[u.team]&&dist(u.x,u.y,bc.x,bc.y)<16);
    if(threat){ for(const u of g.units){ if(u.team!==team||u.d.dmg<=0||u.hp<=0)continue; if(u.wave&&u.hp>u.mhp*.5)continue;
      const o=u.ord; if(!o||o.t!=='amove'||dist(o.x,o.y,bc.x,bc.y)>8) orderMove(g,u,bc.x+(Math.random()-.5)*6,bc.y+(Math.random()-.5)*6,true); } }
    for(const u of g.units){ if(u.team===team&&u.wave&&u.d.dmg>0&&u.hp>0&&u.hp<u.mhp*.3){ const o=u.ord; if(!o||dist(o.x,o.y,bc.x,bc.y)>8) orderMove(g,u,bc.x,bc.y,false); u.wave=0; } }
  }
  // expansion: a third or further HQ when rich
  ai.nhq-=dt; if(ai.nhq<=0){ ai.nhq=20;
    if(has(g,team,'hq')&&countB(g,team,'hq')<3&&g.cr[team]>1800){
      for(let k=0;k<60;k++){ const ang=Math.random()*6.28, r=14+Math.random()*10, x=bc.x+Math.cos(ang)*r, y=bc.y+Math.sin(ang)*r;
        const tx=Math.round(x-2), ty=Math.round(y-2); if(canPlace(g,team,'hq',tx,ty)&&gapOk(g,tx,ty,B.hq)){ place(g,team,'hq',tx,ty,false); break; } }
    }
  }
  const rx=bc.x+dirx/dl*11, ry=bc.y+diry/dl*11;
  const mine=g.units.filter(u=>u.team===team&&u.d.dmg>0);
  for(const u of mine){ if(!u.ord&&!u.wave&&!u.tg&&dist(u.x,u.y,rx,ry)>8&&ai.t>1){ orderMove(g,u,rx+(Math.random()-.5)*6,ry+(Math.random()-.5)*6,false); } }
  if(ai.t>=ai.nw){ const army=mine.filter(u=>!u.wave);
    if(army.length>=ai.wave&&armyPower(g,team)>=.8*armyPower(g,et)){ for(const u of army.slice(0,ai.wave+3))u.wave=1; ai.wave=Math.min(28,ai.wave+2); ai.nw=ai.t+g.df.wint+Math.min(40,ai.wave*1.5); const en=pickEnemy(g,team,bc); g.msgs.push({m:'Attack wave incoming',team,warn:en===0}); }
  }
  if(ai.nr<=0){ai.nr=2;
    const tg=nearestTarget(g,team,bc,pickEnemy(g,team,bc));
    if(tg)for(const u of mine)if(u.wave&&(!u.ord||u.ord.t!=='amove')&&!u.tg&&!u.path){ orderMove(g,u,tg.x,tg.y,true); }
    const al=g.alarm[team]; if(al&&g.t-al.t<6)for(const u of mine)if(!u.wave&&!u.ord&&!u.tg)orderMove(g,u,al.x,al.y,true);
  }
}
function gapOk(g,tx,ty,d){ // leave a 1-tile ring free of other buildings
  for(const b of g.blds){ if(tx-1<b.tx+b.d.w&&tx+d.w+1>b.tx&&ty-1<b.ty+b.d.h&&ty+d.h+1>b.ty)return false; } return true;
}
function nearestTarget(g,team,from,et){let best=null,bd=1e9; for(const b of g.blds){if(b.team===team||(et>=0&&b.team!==et))continue;const d=dist(b.x,b.y,from.x,from.y)-(b.d.dmg?-4:0); if(d<bd){bd=d;best=b;}} return best;}
function useBoost(g,team,key){
  const bs=BOOST[key],st=g.bst[team][key]; if(!has(g,team,'lab')||g.t<st.ready||g.cr[team]<bs.cost)return false;
  g.cr[team]-=bs.cost; st.ready=g.t+bs.cd; st.until=g.t+bs.dur;
  if(key==='nano'){ for(const u of g.units)if(u.team===team)u.hp=Math.min(u.mhp,u.hp+u.mhp*.4); for(const b of g.blds)if(b.team===team)b.hp=Math.min(b.mhp,b.hp+b.mhp*.4); }
  if(g.fxOn)g.fx.push({t:'boost',k:key,team}); g.msgs.push({m:bs.n+' activated',team,good:1}); return true;
}
function updVision(g){
  const v=g.vis0; v.fill(0);
  const mark=(x,y,r)=>{ const x0=Math.max(0,(x-r)|0),x1=Math.min(N-1,(x+r)|0),y0=Math.max(0,(y-r)|0),y1=Math.min(N-1,(y+r)|0);
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){ const dx=i+.5-x,dy=j+.5-y; if(dx*dx+dy*dy<=r*r){ v[j*N+i]=1; g.expl0[j*N+i]=1; } } };
  for(const u of g.units)if(u.team===0&&u.hp>0)mark(u.x,u.y,u.d.sight||14);
  for(const b of g.blds)if(b.team===0&&b.done)mark(b.x,b.y,b.d.w?Math.max(b.d.w,b.d.h)+3:6);
}
function canSee(g,e){
  if(e.team===0)return true;
  if(e.d&&e.d.w)return true; // buildings are always visible once they exist
  return !!g.vis0[((e.y)|0)*N+((e.x)|0)]; // units only inside current vision
}
function explored(g,x,y){ return !!g.expl0[((y)|0)*N+((x)|0)]; } // explored ground stays revealed
function step(g,dt){
  if(g.over)return; g.t+=dt;
  g.visT-=dt; if(g.visT<=0){ g.visT=.2; updVision(g); }
  g.pop[0]=g.pop[1]=g.pop[2]=0; for(const u of g.units)g.pop[u.team]++;
  for(let t=0;t<NT;t++){ let s=0,dm=0,inc=0,gens=0; for(const b of g.blds)if(b.team===t&&b.done){ if(b.d.pw>0)s+=b.d.pw; else dm-=b.d.pw; inc+=b.d.inc||0; if(b.key==='gen')gens++; }
    g.pw[t]=[s,dm]; g.pr[t]=dm>s?Math.max(.3,s/dm):1; g.inc[t]=inc*(t?g.df.im:1); g.cr[t]+=g.inc[t]*dt;
    if(gens){ const rate=.0022*Math.pow(gens,.85)*g.pr[t]*dt; g.gens=g.gens||A0(); g.gens[t]=gens; for(const b of g.blds)if(b.team===t&&b.done&&b.hp<b.mhp&&b.hp>0){ b.hp=Math.min(b.mhp,b.hp+b.mhp*rate); if(g.fxOn&&Math.random()<dt*1.2)g.fx.push({t:'repair',x:b.x,y:b.y,w:b.d.w,h:b.d.h}); } }
    const rq=g.rq[t]; if(rq){rq.p+=dt*g.pr[t]; if(rq.p>=rq.t){g.res[t][rq.key]++;g.msgs.push({m:'Research complete: '+RES[rq.key].n,team:t,good:1});g.rq[t]=null;}} }
  for(const b of g.blds.slice())updBld(g,b,dt);
  g.ugrid=buildGrid(g);
  const cell=new Map(); for(const u of g.units){const k=((u.x|0)>>1)*64+((u.y|0)>>1); let l=cell.get(k); if(!l)cell.set(k,l=[]); l.push(u);}
  for(const u of g.units.slice()){
    if(u.hp<=0)continue; updUnit(g,u,dt);
    const cx=(u.x|0)>>1,cy=(u.y|0)>>1;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const l=cell.get((cx+dx)*64+(cy+dy)); if(!l)continue;
      for(const v of l){ if(v===u||v.hp<=0)continue; const ddx=u.x-v.x,ddy=u.y-v.y,d2=ddx*ddx+ddy*ddy,mr=(u.d.r+v.d.r)*.9; if(d2<mr*mr&&d2>1e-4){const d=Math.sqrt(d2),push=(mr-d)*.25,wu=(v.ord||v.path)?1.1:.8;
        const nx=u.x+ddx/d*push*wu,ny=u.y+ddy/d*push*wu; if(!g.nav[(ny|0)*N+(nx|0)]){u.x=nx;u.y=ny;} } }
    }
  }
  for(let i=g.projs.length-1;i>=0;i--){
    const p=g.projs[i]; p.t+=dt;
    if(p.pj==='rocket'){const e=g.byId.get(p.id); if(e&&e.hp>0){p.tx=e.x;p.ty=e.y;}}
    const f=Math.min(1,p.t/Math.max(.001,p.T)); p.x=p.sx+(p.tx-p.sx)*f; p.y=p.sy+(p.ty-p.sy)*f;
    if(f>=1){g.projs.splice(i,1);impact(g,p);}
  }
  updMissiles(g,dt);
  for(const ai of g.ai)if(ai)aiTick(g,ai,dt);
  if(g.decals.length>80)g.decals.splice(0,g.decals.length-80);
  checkOver(g);
}
root.GW={canSee,explored,updVision,rebuildNav,N,NT,U,B,RES,BOOST,DIFF,BUILD_ORDER,UCAP,PM,useBoost,newGame,step,spawn,place,canPlace,reqOk,has,countB,canQueue,queueUnit,cancelQueue,startResearch,orderMove,orderAttack,orderStop,groupMove,findPath,mkAI,aiTick,edgeDist};
if(typeof module!=='undefined')module.exports=root.GW;
})(typeof window!=='undefined'?window:globalThis);
