const GW=require('../public/js/sim3.js'); const map=require('../public/assets/map3d.json');
const diff=process.argv[2]||'normal', secs=+process.argv[3]||900, auto=process.argv[4]==='auto';
const g=GW.newGame(map,diff,{fxOn:false,autoplay:auto});
if(process.argv[4]==='god'){for(const b of g.blds)if(b.team===0){b.hp=b.mhp=1e9;}}
for(const b of g.blds)for(let j=b.ty;j<b.ty+b.d.h;j++)for(let i=b.tx;i<b.tx+b.d.w;i++)if(g.st[j*120+i])console.log('BLOCKED start cell',b.key,b.team,i,j);
for(const u of g.units)if(g.nav[(u.y|0)*120+(u.x|0)])console.log('unit in blocked',u.key,u.team);
console.log('start blds',[0,1,2].map(t=>g.blds.filter(b=>b.team===t).length),'units',[0,1,2].map(t=>g.units.filter(u=>u.team===t).length));
let mx=0,ML=0;const t0=Date.now();
for(let i=0;i<secs*30&&!g.over;i++){const a=Date.now();GW.step(g,1/30);mx=Math.max(mx,Date.now()-a);ML+=g.msgs.filter(m=>m.mi).length;g.msgs.length=0;
 if(i%(30*90)===0){const c=t=>g.blds.filter(b=>b.team===t).length,u=t=>g.units.filter(x=>x.team===t).length;
  console.log(`t=${(i/30)|0}s bld ${[0,1,2].map(c)} units ${[0,1,2].map(u)} cr ${g.cr.map(x=>x|0)} lost ${g.lost} dead ${g.dead.map(x=>+x)}`);}}
const kinds={};for(const u of g.units)kinds[u.key]=(kinds[u.key]||0)+1;
console.log('over',g.over,'t',g.t|0,'ms',Date.now()-t0,'max step',mx,'missiles',ML,'kills',g.kills,'units',JSON.stringify(kinds));
console.log('heal gens',g.gens, 'res1',JSON.stringify(g.res[1]),'labs',g.blds.filter(b=>b.key==='lab').length,'bst',JSON.stringify(g.bst[1].overdrive));
for(const t of[1,2]){const c={};for(const b of g.blds)if(b.team===t)c[b.key]=(c[b.key]||0)+1;console.log('team',t,JSON.stringify(c),'bi',g.ai[t].bi);}
