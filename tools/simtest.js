var ML=0;
const GW=require('../pub/js/sim.js'); const map=require('../pub/assets/map.json');
const diff=process.argv[2]||'normal', secs=+process.argv[3]||900, both=process.argv[4]!=='solo';
const g=GW.newGame(map,diff,{fxOn:false});
// start-cell sanity
for(const b of g.blds){for(let j=b.ty;j<b.ty+b.d.h;j++)for(let i=b.tx;i<b.tx+b.d.w;i++)if(g.st[j*80+i])console.log('BLOCKED start cell',b.key,b.team,i,j);}
for(const u of g.units)if(g.nav[(u.y|0)*80+(u.x|0)])console.log('unit in blocked',u.key,u.team,u.x,u.y);
if(both)g.ai[0]=GW.mkAI(g,0,true);
let t0=Date.now(),mx=0;
for(let i=0;i<secs*30&&!g.over;i++){const a=Date.now();GW.step(g,1/30);mx=Math.max(mx,Date.now()-a); if(g.msgs.some(m=>m.m.includes("issile")))ML=(typeof ML==="undefined"?0:ML)+g.msgs.filter(m=>m.m.includes("issile")).length; g.msgs.length=0;
 if(i%(30*60)===0){const c=t=>g.blds.filter(b=>b.team===t).length;const u=t=>g.units.filter(x=>x.team===t).length;
  console.log(`t=${(i/30)|0}s bld ${c(0)}/${c(1)} units ${u(0)}/${u(1)} cr ${g.cr.map(x=>x|0)} miss ${g.miss.length} lost ${g.lost} res ${JSON.stringify(g.res[1])}`);}}
console.log('missile msgs',ML);console.log('over',g.over,'t',g.t|0,'wallclock',Date.now()-t0,'ms','max step',mx,'ms','kills',g.kills,'colossi',g.units.filter(u=>u.key==='colossus').length);
// path test
const p=GW.findPath(g,13,66,66,17,true); console.log('heavy path base->base',p?p.length+' waypoints':'NONE');
