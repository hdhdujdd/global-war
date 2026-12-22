// Model library + GPU-instanced rendering of Blender-authored GLB models, with animatable parts.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const TEAMCOL=['#2f7bff','#ff3b2a','#ffc21a'].map(c=>new THREE.Color(c));
export const BODYCOL=['#8793a2','#9b8452','#5d7050'].map(c=>new THREE.Color(c));
const WHITE=new THREE.Color(1,1,1);
const PARTS=new Set(['turret','barrel','legL','legR','dish','fan']);
const MP={TEAM:{c:'#fff',m:.35,r:.42},BODY:{c:'#fff',m:.32,r:.55},DARK:{c:'#1c1f22',m:.35,r:.65},STEEL:{c:'#5f666e',m:.8,r:.42},RUBBER:{c:'#17171a',m:0,r:.95},CONC:{c:'#a29d92',m:0,r:.95},
 SAND:{c:'#a8905c',m:0,r:1},GLASS:{c:'#2b4a5e',m:.3,r:.06},SKIN:{c:'#c39a7e',m:0,r:.7},LEAF:{c:'#35661f',m:0,r:.9},LEAF2:{c:'#4f7d26',m:0,r:.9},BARK:{c:'#4a3624',m:0,r:1},
 ROCK:{c:'#585650',m:0,r:1,f:1},ROCK2:{c:'#6f6a60',m:0,r:1,f:1},WARN:{c:'#e0ae1e',m:0,r:.6},FLAG:{c:'#c01818',m:0,r:.8},WHITE:{c:'#e3e6ea',m:0,r:.55},RED:{c:'#c01414',m:0,r:.6},
 MED:{c:'#1fcf5a',m:0,r:.4,e:'#1fcf5a',ei:1.4},GLOW:{c:'#ff9a30',m:0,r:.5,e:'#ff7a10',ei:2.4},LAMP:{c:'#bfe0ff',m:0,r:.3,e:'#8fc8ff',ei:1.7},LAMPR:{c:'#ff5040',m:0,r:.3,e:'#ff3020',ei:2.0},BLUEGLOW:{c:'#7fb8ff',m:0,r:.3,e:'#4f98ff',ei:3.0}};
const NOSHADOW=new Set(['GLASS','LAMP','LAMPR','GLOW','BLUEGLOW','MED']);
const matCache={};
export function grungePatch(mat,strength=1){
  mat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLP=position;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vLP;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
{ float n=vn(vLP*7.)*.55+vn(vLP*23.)*.3+vn(vLP*61.)*.15; float g=${(.34*strength).toFixed(2)};
  diffuseColor.rgb*=(1.-g*.5)+g*n*1.0; diffuseColor.rgb*=mix(1.-.28*${strength.toFixed(2)},1.,smoothstep(-.1,.7,vLP.y)); }`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+(vn(vLP*17.)-.5)*.35,.04,1.);`);
  };
  mat.customProgramCacheKey=()=>'grunge'+strength;
}
export function getMat(mk,env){
  if(matCache[mk])return matCache[mk];
  const p=MP[mk]||MP.DARK; const m=new THREE.MeshStandardMaterial({color:new THREE.Color(p.c),metalness:p.m,roughness:p.r,envMapIntensity:1.0});
  if(p.e){m.emissive=new THREE.Color(p.e);m.emissiveIntensity=p.ei;}
  if(mk!=='GLASS'&&!p.e)grungePatch(m,(mk==='LEAF'||mk==='LEAF2')?.55:(mk==='ROCK'||mk==='ROCK2'||mk==='CONC')?1.2:1);
  m.flatShading=!!p.f; return matCache[mk]=m;
}
function extract(gltf){
  const root=gltf.scene; root.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(root.matrixWorld).invert();
  const piv={},par={};
  root.traverse(o=>{ if(PARTS.has(o.name)&&!o.isMesh){ piv[o.name]=new THREE.Vector3().setFromMatrixPosition(o.matrixWorld.clone().premultiply(inv));
    let p=o.parent; par[o.name]=null; while(p&&p!==root){ if(PARTS.has(p.name)){par[o.name]=p.name;break;} p=p.parent; } }});
  const layers=[];
  root.traverse(o=>{ if(!o.isMesh)return; let part='hull',p=o.parent; while(p&&p!==root){ if(PARTS.has(p.name)){part=p.name;break;} p=p.parent; }
    const mk=(o.material&&o.material.name||'DARK').replace(/\.\d+$/,''); const g=o.geometry.clone();
    for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k);
    g.applyMatrix4(o.matrixWorld.clone().premultiply(inv)); if(part!=='hull'){const v=piv[part];g.translate(-v.x,-v.y,-v.z);} layers.push({part,mk,geom:g}); });
  return {layers,piv,par};
}
export class ModelLib{
  constructor(base){this.base=base;this.defs={};}
  async load(names,onProg){
    const L=new GLTFLoader(); let n=0;
    await Promise.all(names.map(nm=>L.loadAsync(this.base+nm+'.glb').then(g=>{this.defs[nm]=extract(g);onProg&&onProg(++n,names.length);})));
  }
}
const _m=new THREE.Matrix4(),_t=new THREE.Matrix4(),_r=new THREE.Matrix4(),_e=new THREE.Euler(),_tm=new THREE.Matrix4(),_v=new THREE.Vector3();
export class Pool{
  constructor(def,max,scene,opts={}){
    this.def=def;this.max=max;this.n=0;this.parts=new Set(def.layers.map(l=>l.part)); this.shadow=opts.shadow!==false;
    this.meshes=def.layers.map(L=>{const m=new THREE.InstancedMesh(L.geom,getMat(L.mk),max);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(max*3),3);m.instanceColor.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;
      m.castShadow=this.shadow&&!NOSHADOW.has(L.mk);m.receiveShadow=true;m.count=0;scene.add(m);return m;});
    this.pm={};
  }
  begin(){this.n=0;}
  // hull: Matrix4, team, anim {turret:yawRel, pitch, recoil, swing, spin, tint}
  push(hull,team,a){
    if(this.n>=this.max)return; const i=this.n++, def=this.def, piv=def.piv;
    const pm=this.pm;
    if(a){
      const tp=piv.turret;
      if(tp&&this.parts.has('turret')){ _tm.makeTranslation(tp.x,tp.y,tp.z); _r.makeRotationY(a.turret||0); (pm.turret||(pm.turret=new THREE.Matrix4())).multiplyMatrices(_tm,_r); }
      if(piv.barrel&&this.parts.has('barrel')){ const base=tp&&def.par.barrel==='turret'?pm.turret:null; _tm.makeTranslation(piv.barrel.x-(base&&tp?tp.x:0),piv.barrel.y-(base&&tp?tp.y:0),piv.barrel.z-(base&&tp?tp.z:0));
        _r.makeRotationZ(a.pitch||0); _t.makeTranslation(-(a.recoil||0),0,0); const bm=(pm.barrel||(pm.barrel=new THREE.Matrix4()));
        if(base)bm.copy(base).multiply(_tm).multiply(_r).multiply(_t); else bm.copy(_tm).multiply(_r).multiply(_t); }
      for(const nm of['legL','legR']) if(piv[nm]&&this.parts.has(nm)){ _tm.makeTranslation(piv[nm].x,piv[nm].y,piv[nm].z); _r.makeRotationZ((nm==='legL'?1:-1)*(a.swing||0)); (pm[nm]||(pm[nm]=new THREE.Matrix4())).multiplyMatrices(_tm,_r); }
      for(const nm of['dish','fan']) if(piv[nm]&&this.parts.has(nm)){ _tm.makeTranslation(piv[nm].x,piv[nm].y,piv[nm].z); _r.makeRotationY(a.spin||0); (pm[nm]||(pm[nm]=new THREE.Matrix4())).multiplyMatrices(_tm,_r); }
    }
    const L=def.layers;
    for(let k=0;k<L.length;k++){
      const ly=L[k],mesh=this.meshes[k];
      if(ly.part==='hull'||!a||!pm[ly.part])_m.copy(hull); else _m.multiplyMatrices(hull,pm[ly.part]);
      _m.toArray(mesh.instanceMatrix.array,i*16);
      const c=ly.mk==='TEAM'?TEAMCOL[team]:ly.mk==='BODY'?BODYCOL[team]:WHITE, ca=mesh.instanceColor.array, t=a&&a.tint||1;
      ca[i*3]=c.r*t;ca[i*3+1]=c.g*t;ca[i*3+2]=c.b*t;
    }
  }
  end(){for(const m of this.meshes){m.count=this.n;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}}
}
