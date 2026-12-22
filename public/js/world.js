// 3D world: sky, terrain (deformable), water, instanced forests, camera rig, entity rendering
import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {Pool,TEAMCOL,BODYCOL,getMat,grungePatch} from './gfx.js';
const V3=THREE.Vector3,M4=THREE.Matrix4,Q=THREE.Quaternion,E=THREE.Euler;
export const QUAL={low:{pr:1,shadow:0,aa:false,part:.45,trees:.6,env:true},med:{pr:1.25,shadow:1024,aa:false,part:.75,trees:.85,env:true},high:{pr:1.75,shadow:2048,aa:true,part:1,trees:1,env:true}};
const _m=new M4(),_q=new Q(),_e=new E(),_p=new V3(),_s=new V3(1,1,1),_a=new M4(),_b=new M4();
function noiseTex(size,seed){ const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');const d=x.createImageData(size,size);let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
  const g=new Float32Array(size*size); for(let o=0;o<4;o++){const n=4<<o,a=[];for(let i=0;i<(n+1)*(n+1);i++)a.push(rnd());for(let j=0;j<size;j++)for(let i=0;i<size;i++){const fx=i/size*n,fy=j/size*n,ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy;const A=a[iy*(n+1)+ix],B=a[iy*(n+1)+(ix+1)%n],C=a[((iy+1)%n)*(n+1)+ix],D=a[((iy+1)%n)*(n+1)+(ix+1)%n];g[j*size+i]+=(A*(1-tx)*(1-ty)+B*tx*(1-ty)+C*(1-tx)*ty+D*tx*ty)/(1<<o);}}
  for(let i=0;i<size*size;i++){const v=Math.min(255,g[i]/1.9*255)|0;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=255;} x.putImageData(d,0,0);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;return t;}
function normalFromNoise(size,seed,strength){ const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');const src=noiseTex(size,seed).image.getContext('2d').getImageData(0,0,size,size).data;const d=x.createImageData(size,size);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){const h=(a,b)=>src[(((b+size)%size)*size+((a+size)%size))*4]/255;const dx=(h(i+1,j)-h(i-1,j))*strength,dy=(h(i,j+1)-h(i,j-1))*strength;const l=Math.hypot(dx,dy,1);const k=(j*size+i)*4;d.data[k]=(-dx/l*.5+.5)*255;d.data[k+1]=(-dy/l*.5+.5)*255;d.data[k+2]=(1/l*.5+.5)*255;d.data[k+3]=255;}
  x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
export class World{
  constructor(canvas,map,heights,colorImg,lib,q){
    this.map=map;this.N=map.n;this.hn=map.hn;this.H=heights;this.q=q;this.lib=lib;this.t=0;this.shakeV=0;
    const r=this.r=new THREE.WebGLRenderer({canvas,antialias:q.aa,powerPreference:'high-performance',alpha:false});
    r.setPixelRatio(Math.min(devicePixelRatio||1,q.pr));r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=.82;r.outputColorSpace=THREE.SRGBColorSpace;
    if(q.shadow){r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;}
    const sc=this.scene=new THREE.Scene(); sc.fog=new THREE.FogExp2('#aebdc9',.0085);
    this.cam=new THREE.PerspectiveCamera(36,1,.5,700);
    // sky + environment
    const sky=new Sky();sky.scale.setScalar(450);const u=sky.material.uniforms;u.turbidity.value=3.2;u.rayleigh.value=1.3;u.mieCoefficient.value=.003;u.mieDirectionalG.value=.82;
    this.sunDir=new V3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(56),THREE.MathUtils.degToRad(215)); u.sunPosition.value.copy(this.sunDir);
    sc.add(sky);this.sky=sky;
    const pm=new THREE.PMREMGenerator(r);const es=new THREE.Scene();const sk2=new Sky();sk2.scale.setScalar(450);for(const k in u)sk2.material.uniforms[k].value=u[k].value instanceof V3?u[k].value.clone():u[k].value;es.add(sk2);
    sc.environment=pm.fromScene(es,0,.1,1000).texture;sc.environmentIntensity=.42;pm.dispose();
    const sun=this.sun=new THREE.DirectionalLight('#fff0d8',2.5);sun.castShadow=!!q.shadow;
    if(q.shadow){sun.shadow.mapSize.set(q.shadow,q.shadow);const c=sun.shadow.camera;c.left=-46;c.right=46;c.top=46;c.bottom=-46;c.near=1;c.far=260;sun.shadow.bias=-.0005;sun.shadow.normalBias=.05;}
    sc.add(sun);sc.add(sun.target);sc.add(new THREE.HemisphereLight('#b8d4ff','#6b5a3a',.55));
    this.buildTerrain(colorImg);this.buildWater();this.buildProps();
    this.pools={};this.cam3={tx:60,tz:60,dist:42,yaw:0,pitch:.93,sx:0,sz:0};
    this.ringPool=this.makeRings();
  }
  // ------------- terrain -------------
  buildTerrain(img){
    const hn=this.hn,N=this.N,H=this.H,step=N/(hn-1); const pos=new Float32Array(hn*hn*3),uv=new Float32Array(hn*hn*2),col=new Float32Array(hn*hn*3).fill(1),idx=[];
    for(let j=0;j<hn;j++)for(let i=0;i<hn;i++){const k=j*hn+i;pos[k*3]=i*step;pos[k*3+1]=H[k];pos[k*3+2]=j*step;uv[k*2]=i/(hn-1);uv[k*2+1]=j/(hn-1);}
    for(let j=0;j<hn-1;j++)for(let i=0;i<hn-1;i++){const a=j*hn+i,b=a+1,c=a+hn,d=c+1;idx.push(a,c,b,b,c,d);}
    const g=this.tgeo=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
    const tex=new THREE.Texture(img);tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.needsUpdate=true;
    const detail=noiseTex(256,7);const mat=new THREE.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.96,metalness:0});
    mat.onBeforeCompile=sh=>{sh.uniforms.detailMap={value:detail};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D detailMap;').replace('#include <map_fragment>',`#include <map_fragment>
{ vec3 d1=texture2D(detailMap,vMapUv*95.).rgb; vec3 d2=texture2D(detailMap,vMapUv*23.).rgb; diffuseColor.rgb*=((.55+.95*d1.r)*(.8+.4*d2.g))*vec3(.9,.92,.84); }`);};
    const m=this.terrain=new THREE.Mesh(g,mat);m.receiveShadow=!!this.q.shadow;m.frustumCulled=false;this.scene.add(m);this.tdirty=0;this.nrmT=0;
  }
  hAt(x,z){const hn=this.hn,N=this.N;let gx=x/N*(hn-1),gz=z/N*(hn-1);gx=Math.max(0,Math.min(hn-1.001,gx));gz=Math.max(0,Math.min(hn-1.001,gz));const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,H=this.H,k=j*hn+i;
    return H[k]*(1-fx)*(1-fz)+H[k+1]*fx*(1-fz)+H[k+hn]*(1-fx)*fz+H[k+hn+1]*fx*fz;}
  crater(x,z,r,depth){
    const hn=this.hn,N=this.N,step=N/(hn-1),R=r*1.35,H=this.H,pos=this.tgeo.attributes.position.array,col=this.tgeo.attributes.color.array;
    const i0=Math.max(0,((x-R)/step)|0),i1=Math.min(hn-1,Math.ceil((x+R)/step)),j0=Math.max(0,((z-R)/step)|0),j1=Math.min(hn-1,Math.ceil((z+R)/step));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=Math.hypot(i*step-x,j*step-z)/R;if(d>=1)continue;const f=(1-d*d);const k=j*hn+i;
      const ring=d>.72?Math.sin((d-.72)/.28*Math.PI)*.18*depth:0; H[k]=Math.max(-.6,H[k]-depth*f*f+ring);pos[k*3+1]=H[k];const dk=1-.62*Math.min(1,f*1.4);col[k*3]=Math.min(col[k*3],dk);col[k*3+1]=Math.min(col[k*3+1],dk*.95);col[k*3+2]=Math.min(col[k*3+2],dk*.9);}
    this.tdirty=1;
  }
  // ------------- water -------------
  buildWater(){
    const n=this.N;const nm=normalFromNoise(128,11,2.2);nm.repeat.set(26,26);this.wnm=nm;
    const m=new THREE.MeshStandardMaterial({color:'#2a7f95',roughness:.1,metalness:.05,transparent:true,opacity:.8,normalMap:nm,normalScale:new THREE.Vector2(.55,.55),envMapIntensity:1.6,depthWrite:false});
    const w=this.water=new THREE.Mesh(new THREE.PlaneGeometry(n+40,n+40),m);w.rotation.x=-Math.PI/2;w.position.set(n/2,this.map.water,n/2);w.renderOrder=1;this.scene.add(w);
  }
  // ------------- forests / rocks -------------
  buildProps(){
    this.propGrid=new Map();const list=this.props=this.map.props.map((p,i)=>({k:p[0],x:p[1],z:p[2],s:p[3],rot:p[4],st:0,t:0,id:i}));
    const keep=this.q.trees;const byKey={};for(const p of list){ if((p.k.startsWith('pine')||p.k.startsWith('oak')||p.k==='bush')&&((p.id*2654435761>>>0)%1000)/1000>keep){p.st=2;continue;} (byKey[p.k]=byKey[p.k]||[]).push(p); const ck=(p.x|0)+','+(p.z|0);let a=this.propGrid.get(ck);if(!a)this.propGrid.set(ck,a=[]);a.push(p); }
    this.propPools={};for(const k in byKey)if(this.lib.defs[k])this.propPools[k]=new Pool(this.lib.defs[k],byKey[k].length+4,this.scene,{shadow:!k.startsWith('bush')});
    this.byKey=byKey;this.propDirty=true;this.propT=0;this.falling=0;
  }
  rebuildProps(dt){
    this.propT-=dt;if(!this.propDirty||this.propT>0)return;this.propT=this.falling?.07:0;this.propDirty=this.falling>0;
    let fall=0;
    for(const k in this.propPools){const pool=this.propPools[k];pool.begin();
      for(const p of this.byKey[k]){ if(p.st===2)continue; const y=this.hAt(p.x,p.z);
        if(p.st===1){p.t+=.07;fall=1;const f=Math.min(1,p.t/1.1),ang=f*f*1.45;if(p.t>9){p.st=2;continue;}
          _e.set(0,p.rot,0);_q.setFromEuler(_e);_a.makeRotationAxis(_p.set(Math.cos(p.dir),0,Math.sin(p.dir)),ang);_b.compose(_p.set(p.x,y-.05*f,p.z),_q,_s.set(p.s,p.s,p.s));_m.multiplyMatrices(_a.setPosition(p.x,y,p.z),_a.identity().compose(_p.set(0,0,0),_q,_s));
          // rotate about base: T * Rfall * Ry * S
          const T=new M4().makeTranslation(p.x,y,p.z),Rf=new M4().makeRotationAxis(new V3(Math.cos(p.dir),0,Math.sin(p.dir)).normalize().cross(new V3(0,1,0)).negate(),ang),RS=new M4().compose(new V3(0,0,0),_q,new V3(p.s,p.s,p.s));_m.copy(T).multiply(Rf).multiply(RS);
        } else { _e.set(0,p.rot,0);_q.setFromEuler(_e);_m.compose(_p.set(p.x,y-.02,p.z),_q,_s.set(p.s,p.s,p.s)); }
        pool.push(_m,0,{tint:p.tint||(p.tint=.82+((p.id*7919)%100)/250)});
      } pool.end(); }
    this.falling=fall; if(fall)this.propDirty=true;
  }
  hitProps(x,z,r,dirx=1,dirz=0){
    let n=0;const R=Math.ceil(r);for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const a=this.propGrid.get(((x|0)+i)+','+((z|0)+j));if(!a)continue;
      for(const p of a){ if(p.st||p.k.startsWith('rock'))continue; if(Math.hypot(p.x-x,p.z-z)<r){p.st=1;p.t=-Math.random()*.4;p.dir=Math.atan2(p.z-z,p.x-x)+(Math.random()-.5)*.5;n++;} } }
    if(n){this.propDirty=true;this.falling=1;} return n;
  }
  blockedCleared(x,z,r,g){ // free nav cells for fallen trees
    let ch=false;const R=Math.ceil(r);for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const cx=(x|0)+i,cz=(z|0)+j;if(Math.hypot(cx+.5-x,cz+.5-z)>r)continue;const a=this.propGrid.get(cx+','+cz);if(!a)continue;
      if(a.some(p=>p.st===1)&&!a.some(p=>p.st===0&&!p.k.startsWith('bush')&&!p.k.startsWith('rock'))&&g.st[cz*this.N+cx]&&!this.baseBlocked(cx,cz)){g.st[cz*this.N+cx]=0;ch=true;}}
    return ch;
  }
  baseBlocked(x,z){return this.map.blocked[z][x]==='1'&&this.map._hard&&this.map._hard.has(z*this.N+x);}
  // ------------- rings (selection / markers) -------------
  makeRings(){
    const g=new THREE.RingGeometry(.86,1,40);g.rotateX(-Math.PI/2);const m=new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.95,depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,toneMapped:false});
    const im=new THREE.InstancedMesh(g,m,260);im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(260*3),3);im.frustumCulled=false;im.count=0;im.renderOrder=3;this.scene.add(im);return {im,n:0};
  }
  ringBegin(){this.ringPool.n=0;}
  ring(x,z,rad,col){const rp=this.ringPool;if(rp.n>=260)return;_m.compose(_p.set(x,this.hAt(x,z)+.12,z),_q.identity(),_s.set(rad,1,rad));rp.im.setMatrixAt(rp.n,_m);rp.im.setColorAt(rp.n,col);rp.n++;}
  ringEnd(){const rp=this.ringPool;rp.im.count=rp.n;rp.im.instanceMatrix.needsUpdate=true;if(rp.im.instanceColor)rp.im.instanceColor.needsUpdate=true;}
  // ------------- camera -------------
  setView(w,h){this.r.setSize(w,h,false);this.cam.aspect=w/h;this.w=w;this.h=h;const off=h<470?Math.round(h*.15):Math.round(h*.08);this.cam.setViewOffset(w,h,0,off,w,h);this.cam.updateProjectionMatrix();}
  clampCam(){const c=this.cam3,N=this.N;c.tx=Math.max(6,Math.min(N-6,c.tx));c.tz=Math.max(6,Math.min(N-6,c.tz));c.dist=Math.max(16,Math.min(78,c.dist));}
  updateCam(dt){
    const c=this.cam3;this.clampCam();const p=c.pitch-(c.dist<30?(30-c.dist)*.012:0);const gy=this.hAt(c.tx,c.tz);
    this.shakeV*=Math.pow(.02,dt);const sk=this.shakeV;c.sx=(Math.random()-.5)*sk;c.sz=(Math.random()-.5)*sk;
    const ex=c.tx+Math.sin(c.yaw)*Math.cos(p)*c.dist+c.sx,ey=gy+Math.sin(p)*c.dist+(Math.random()-.5)*sk*.6,ez=c.tz+Math.cos(c.yaw)*Math.cos(p)*c.dist+c.sz;
    this.cam.position.set(ex,Math.max(ey,this.hAt(ex,ez)+2),ez);this.cam.lookAt(c.tx,gy+.5,c.tz);this.cam.updateMatrixWorld();
    const s=this.sun;s.position.set(c.tx+this.sunDir.x*90,gy+this.sunDir.y*90,c.tz+this.sunDir.z*90);s.target.position.set(c.tx,gy,c.tz);s.target.updateMatrixWorld();
  }
  shake(a){this.shakeV=Math.min(1.6,Math.max(this.shakeV,a));}
  ground(px,py){ // screen px -> ground point (iterative on height)
    const nx=px/this.w*2-1,ny=-(py/this.h)*2+1;const o=this.cam.position,d=new V3(nx,ny,.5).unproject(this.cam).sub(o).normalize();let y=this.hAt(this.cam3.tx,this.cam3.tz),px_,pz;
    for(let i=0;i<4;i++){const t=(y-o.y)/d.y;px_=o.x+d.x*t;pz=o.z+d.z*t;y=this.hAt(px_,pz);} return [px_,pz];
  }
  project(x,y,z){_p.set(x,y,z).project(this.cam);return[(_p.x*.5+.5)*this.w,(-_p.y*.5+.5)*this.h,_p.z];}
  // ------------- entity pools -------------
  pool(key,max){ if(this.pools[key])return this.pools[key]; const d=this.lib.defs[key]; if(!d)return null; return this.pools[key]=new Pool(d,max||80,this.scene); }
  update(dt){ this.t+=dt; if(this.wnm){this.wnm.offset.x+=dt*.012;this.wnm.offset.y+=dt*.007;} this.rebuildProps(dt);
    if(this.tdirty){this.nrmT-=dt;if(this.nrmT<=0){this.tgeo.attributes.position.needsUpdate=true;this.tgeo.attributes.color.needsUpdate=true;this.tgeo.computeVertexNormals();this.tdirty=0;this.nrmT=.18;}} }
  render(){this.r.render(this.scene,this.cam);}
}
