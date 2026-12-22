// Cinematic effects: soft particles (fire / smoke / dust / sparks), debris, shockwaves, tracers, flash lights, procedural audio
import * as THREE from 'three';
const V3=THREE.Vector3,rnd=(a,b)=>a+Math.random()*(b-a),lerp=(a,b,t)=>a+(b-a)*t;
function puffTex(){const s=128,c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d');
  for(let i=0;i<46;i++){const px=s/2+(Math.random()-.5)*s*.5,py=s/2+(Math.random()-.5)*s*.5,r=rnd(10,30),g=x.createRadialGradient(px,py,0,px,py,r),v=(120+Math.random()*135)|0;g.addColorStop(0,`rgba(${v},${v},${v},${rnd(.18,.4)})`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,7);x.fill();}
  const im=x.getImageData(0,0,s,s);for(let j=0;j<s;j++)for(let i=0;i<s;i++){const d=Math.hypot(i-s/2,j-s/2)/(s/2),f=Math.max(0,1-d*d*1.05),k=(j*s+i)*4;const a=Math.min(255,im.data[k+3]*2.2)*f*f;im.data[k+3]=a;im.data[k]=im.data[k+1]=im.data[k+2]=Math.min(255,im.data[k]*1.2+60);}
  x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;return t;}
class PSys{
  constructor(scene,N,additive,tex,scale){
    this.N=N;this.i=0;this.hi=0;const g=this.g=new THREE.BufferGeometry();
    this.pos=new Float32Array(N*3);this.size=new Float32Array(N);this.alpha=new Float32Array(N);this.col=new Float32Array(N*3);this.rot=new Float32Array(N);
    g.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aSize',new THREE.BufferAttribute(this.size,1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha',new THREE.BufferAttribute(this.alpha,1).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aColor',new THREE.BufferAttribute(this.col,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aRot',new THREE.BufferAttribute(this.rot,1).setUsage(THREE.DynamicDrawUsage));
    this.u={uTex:{value:tex},uScale:{value:scale||600}};
    const m=this.mat=new THREE.ShaderMaterial({uniforms:this.u,transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
      vertexShader:`attribute float aSize;attribute float aAlpha;attribute vec3 aColor;attribute float aRot;uniform float uScale;varying float vA;varying vec3 vC;varying float vR;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(240.,aSize*uScale/max(.5,-mv.z));vA=aAlpha;vC=aColor;vR=aRot;}`,
      fragmentShader:`uniform sampler2D uTex;varying float vA;varying vec3 vC;varying float vR;
void main(){vec2 c=gl_PointCoord-.5;float s=sin(vR),co=cos(vR);vec2 uv=vec2(co*c.x-s*c.y,s*c.x+co*c.y)+.5;vec4 t=texture2D(uTex,uv);float a=t.a*vA;if(a<.004)discard;
gl_FragColor=vec4(vC*${additive?'(.7+t.r*.8)':'(.5+.5*t.r)'},a);}`});
    this.pts=new THREE.Points(g,m);this.pts.frustumCulled=false;this.pts.renderOrder=additive?5:4;scene.add(this.pts);
    this.P=Array.from({length:N},()=>({l:0,a:0,vx:0,vy:0,vz:0}));
  }
  spawn(o){const i=this.i;this.i=(i+1)%this.N;if(i+1>this.hi)this.hi=i+1;const p=this.P[i];p.l=o.life;p.a=0;p.vx=o.vx||0;p.vy=o.vy||0;p.vz=o.vz||0;p.s0=o.s0;p.s1=o.s1;p.a0=o.a0??1;p.c0=o.c0;p.c1=o.c1||o.c0;p.rv=o.rv||0;p.drag=o.drag||0;p.g=o.g||0;p.pw=o.pw||1;
    this.pos[i*3]=o.x;this.pos[i*3+1]=o.y;this.pos[i*3+2]=o.z;this.rot[i]=o.rot??Math.random()*6.28;}
  update(dt){
    const P=this.P,pos=this.pos;for(let i=0;i<this.hi;i++){const p=P[i];if(p.l<=0){this.size[i]=0;continue;}
      p.a+=dt;if(p.a>=p.l){p.l=0;this.size[i]=0;this.alpha[i]=0;continue;}const t=p.a/p.l;
      pos[i*3]+=p.vx*dt;pos[i*3+1]+=p.vy*dt;pos[i*3+2]+=p.vz*dt;const d=Math.max(0,1-p.drag*dt);p.vx*=d;p.vy=p.vy*d-p.g*dt;p.vz*=d;
      this.size[i]=lerp(p.s0,p.s1,Math.sqrt(t));this.alpha[i]=p.a0*Math.min(1,t/.1)*Math.pow(1-t,p.pw);this.rot[i]+=p.rv*dt;
      this.col[i*3]=lerp(p.c0[0],p.c1[0],t);this.col[i*3+1]=lerp(p.c0[1],p.c1[1],t);this.col[i*3+2]=lerp(p.c0[2],p.c1[2],t);}
    const a=this.g.attributes;a.position.needsUpdate=a.aSize.needsUpdate=a.aAlpha.needsUpdate=a.aColor.needsUpdate=a.aRot.needsUpdate=true;
  }
}
const FIRE0=[1,.93,.6],FIRE1=[.95,.32,.04],FIRE2=[.25,.07,.02],SM0=[.34,.32,.3],SM1=[.14,.14,.14],SMW=[.62,.6,.57],DUST=[.55,.45,.32];
export class FX{
  constructor(world,q,snd){
    this.w=world;this.q=q;this.snd=snd;const sc=world.scene,tex=puffTex();this.k=q.part;
    this.smoke=new PSys(sc,q.part>.6?3200:1800,false,tex);this.fire=new PSys(sc,q.part>.6?2600:1400,true,tex);
    this.lights=[];if(q.shadow)for(let i=0;i<3;i++){const l=new THREE.PointLight('#ff9a40',0,34,2);sc.add(l);this.lights.push({l,t:0,i0:0});}
    // debris
    this.dN=220;const dg=new THREE.BoxGeometry(1,1,1),dm=new THREE.MeshStandardMaterial({color:'#fff',roughness:.8,metalness:.2});this.dm=new THREE.InstancedMesh(dg,dm,this.dN);this.dm.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(this.dN*3),3);this.dm.frustumCulled=false;this.dm.castShadow=!!q.shadow;this.dm.count=0;sc.add(this.dm);
    this.deb=[];
    // shock rings
    const rg=new THREE.RingGeometry(.8,1,48);rg.rotateX(-Math.PI/2);this.rings=[];for(let i=0;i<6;i++){const m=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));m.visible=false;m.renderOrder=6;sc.add(m);this.rings.push({m,t:0,d:1,R:1});}
    // tracers
    this.tN=200;const tg=new THREE.BoxGeometry(1,1,1);this.tm=new THREE.InstancedMesh(tg,new THREE.MeshBasicMaterial({color:'#fff',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),this.tN);
    this.tm.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(this.tN*3),3);this.tm.frustumCulled=false;this.tm.count=0;sc.add(this.tm);this.tn=0;
    this.t=0;this._m=new THREE.Matrix4();this._q=new THREE.Quaternion();this._v=new V3();this._s=new V3();this._c=new THREE.Color();
  }
  S(n){return Math.max(1,Math.round(n*this.k));}
  light(x,y,z,I,col){ if(!this.lights.length)return; let b=this.lights[0];for(const L of this.lights)if(L.t<b.t)b=L; b.l.position.set(x,y,z);b.l.color.set(col||'#ff9a40');b.i0=I;b.t=.32;b.l.intensity=I; }
  ringFx(x,z,R,dur,col,y0){const r=this.rings.find(r=>r.t<=0)||this.rings[0];r.t=r.d=dur;r.R=R;r.m.position.set(x,(y0??this.w.hAt(x,z))+.25,z);r.m.material.color.set(col||'#fff');r.m.visible=true;}
  explosion(x,z,R,big){
    const w=this.w,y=w.hAt(x,z),s=Math.max(.4,R),sp=Math.pow(s,.7);
    this.fire.spawn({x,y:y+.5,z,life:.16,s0:7*s,s1:10*s,a0:1,c0:[1,.95,.75],rv:0,vy:0});
    for(let i=0;i<this.S(5+s*6);i++){const a=Math.random()*6.28,e=rnd(.1,1.2),v=rnd(1,5)*sp;this.fire.spawn({x:x+Math.cos(a)*.3*s,y:y+.4,z:z+Math.sin(a)*.3*s,vx:Math.cos(a)*v*.5,vy:Math.sin(e)*v*1.1+1.5,vz:Math.sin(a)*v*.5,life:rnd(.55,1.15),s0:rnd(1.2,2.2)*s,s1:rnd(3,5.4)*s,c0:FIRE0,c1:FIRE1,drag:1.4,g:-1.2,pw:.9,rv:rnd(-1.5,1.5)});}
    for(let i=0;i<this.S(4+s*5);i++){const a=Math.random()*6.28,v=rnd(.4,2)*sp;this.fire.spawn({x:x+Math.cos(a)*s*.4,y:y+.8,z:z+Math.sin(a)*s*.4,vx:Math.cos(a)*v,vy:rnd(1.5,4)*sp,vz:Math.sin(a)*v,life:rnd(.5,.9),s0:rnd(1,2)*s,s1:rnd(1.4,2.6)*s,c0:FIRE1,c1:FIRE2,drag:1,g:-.5,a0:.85});}
    for(let i=0;i<this.S(5+s*5);i++){const a=Math.random()*6.28,v=rnd(.2,1.4)*sp;this.smoke.spawn({x:x+Math.cos(a)*s*.5,y:y+1,z:z+Math.sin(a)*s*.5,vx:Math.cos(a)*v,vy:rnd(1.8,4)*sp,vz:Math.sin(a)*v,life:rnd(2.6,5.2)*(big?1.4:1),s0:rnd(1.3,2.4)*s,s1:rnd(4,7)*s,a0:.62,c0:SM0,c1:SM1,drag:.55,g:-.12,pw:1.2,rv:rnd(-.5,.5)});}
    const nd=this.S(8+s*8);for(let i=0;i<nd;i++){const a=Math.random()*6.28,v=rnd(3,7)*sp;this.smoke.spawn({x:x+Math.cos(a)*.5,y:y+.3,z:z+Math.sin(a)*.5,vx:Math.cos(a)*v,vy:rnd(.2,.8),vz:Math.sin(a)*v,life:rnd(.8,1.5),s0:rnd(.8,1.5)*s,s1:rnd(2.6,4.2)*s,a0:.5,c0:DUST,c1:DUST,drag:2.6,pw:1.4});}
    for(let i=0;i<this.S(10+s*10);i++){const a=Math.random()*6.28,v=rnd(5,13)*sp,e=rnd(.3,1.2);this.fire.spawn({x,y:y+.6,z,vx:Math.cos(a)*v*Math.cos(e),vy:Math.sin(e)*v,vz:Math.sin(a)*v*Math.cos(e),life:rnd(.4,1.1),s0:.22,s1:.05,c0:[1,.85,.4],c1:[1,.35,.05],g:11,drag:.3,pw:.6});}
    this.debris(x,y+.5,z,Math.round((3+s*4)*this.k),sp*1.1,big?'rock':'metal');
    this.ringFx(x,z,s*(big?3.4:2.4),.5,big?'#ffd9a0':'#ffc890');
    this.light(x,y+3,z,big?900:260*Math.min(2,s),'#ff9c48');
    const dx=x-w.cam3.tx,dz=z-w.cam3.tz,dist=Math.hypot(dx,dz);w.shake(Math.min(1.1,(big?1.1:.2*s)*Math.max(0,1-dist/60)));
    this.snd&&this.snd.boom(s,dist,big);
  }
  debris(x,y,z,n,sp,kind){
    const cols=kind==='rock'?['#4a4036','#6b5d4c','#33302c']:['#2a2c2f','#53575c','#6a4a2a','#1c1d1f'];
    for(let i=0;i<n&&this.deb.length<this.dN;i++){const a=Math.random()*6.28,e=rnd(.5,1.4),v=rnd(3,8)*sp;this.deb.push({x,y,z,vx:Math.cos(a)*v*Math.cos(e)*.6,vy:Math.sin(e)*v*1.1+2,vz:Math.sin(a)*v*Math.cos(e)*.6,rx:Math.random()*6,ry:Math.random()*6,rz:Math.random()*6,wx:rnd(-9,9),wy:rnd(-9,9),wz:rnd(-9,9),s:rnd(.12,.42)*(kind==='rock'?1.3:1),sy:rnd(.5,1),l:rnd(2.5,5),a:0,col:new THREE.Color(cols[(Math.random()*cols.length)|0]),b:0});}
  }
  muzzle(x,z,a,kind,h,power){
    const w=this.w,y=w.hAt(x,z)+h,dx=Math.cos(a),dz=Math.sin(a);
    const big=kind==='arty'||kind==='ballistic'||kind==='shell'&&power>1;
    if(kind==='rail'){this.fire.spawn({x:x+dx*.4,y,z:z+dz*.4,life:.2,s0:2.2,s1:4,a0:1,c0:[.5,.8,1],c1:[.2,.4,1]});this.light(x,y,z,160,'#6aa8ff');this.snd&&this.snd.shot('rail',Math.hypot(x-w.cam3.tx,z-w.cam3.tz));return;}
    const s=kind==='bullet'?.55:kind==='rocket'?1.2:kind==='shell'?1.5:2.6;
    this.fire.spawn({x:x+dx*.5,y,z:z+dz*.5,life:.07,s0:s*1.3,s1:s*.6,a0:1,c0:[1,.9,.55],c1:[1,.6,.2]});
    if(kind!=='bullet'){for(let i=0;i<this.S(kind==='arty'||kind==='ballistic'?7:3);i++)this.smoke.spawn({x:x+dx*.8,y,z:z+dz*.8,vx:dx*rnd(1,3)+rnd(-.6,.6),vy:rnd(.2,1),vz:dz*rnd(1,3)+rnd(-.6,.6),life:rnd(.8,1.8),s0:s*.5,s1:s*1.6,a0:.5,c0:SMW,c1:SM0,drag:1.2});
      if(kind==='rocket'){this.smoke.spawn({x:x-dx*.8,y,z:z-dz*.8,vx:-dx*3,vy:.3,vz:-dz*3,life:1,s0:.8,s1:2.2,a0:.5,c0:SMW,c1:SM0,drag:1.5});}}
    if(big||kind==='rocket')this.light(x+dx,y+.5,z+dz,kind==='shell'?90:170,'#ffb060');
    this.snd&&this.snd.shot(kind,Math.hypot(x-w.cam3.tx,z-w.cam3.tz));
  }
  trailSmoke(x,y,z,s,life,a){this.smoke.spawn({x,y,z,vx:rnd(-.2,.2),vy:rnd(.1,.5),vz:rnd(-.2,.2),life:life||1,s0:s*.6,s1:s*2.2,a0:a||.4,c0:SMW,c1:SM0,drag:.6});}
  trailFire(x,y,z,s){this.fire.spawn({x,y,z,life:.18,s0:s,s1:s*.3,a0:.95,c0:FIRE0,c1:FIRE1});}
  wreckSmoke(x,y,z,s){this.smoke.spawn({x:x+rnd(-.3,.3),y,z:z+rnd(-.3,.3),vy:rnd(.8,1.8),vx:rnd(-.2,.5),vz:rnd(-.2,.2),life:rnd(2.5,4),s0:s*.7,s1:s*2.4,a0:.5,c0:SM1,c1:[.08,.08,.08],drag:.3,pw:1.3});}
  wreckFire(x,y,z,s){this.fire.spawn({x:x+rnd(-.3,.3),y,z:z+rnd(-.3,.3),vy:rnd(.6,1.4),life:rnd(.4,.8),s0:s*.7,s1:s*.2,a0:.9,c0:FIRE0,c1:FIRE2,drag:.5});}
  dustTrail(x,z,s,dirx,dirz){const y=this.w.hAt(x,z)+.15;this.smoke.spawn({x,y,z,vx:-dirx*.6+rnd(-.3,.3),vy:rnd(.3,.8),vz:-dirz*.6+rnd(-.3,.3),life:rnd(.9,1.6),s0:s*.5,s1:s*1.8,a0:.32,c0:DUST,c1:DUST,drag:1.2,pw:1.4});}
  heal(x,z,h){const y=this.w.hAt(x,z)+(h||1);this.fire.spawn({x:x+rnd(-.35,.35),y,z:z+rnd(-.35,.35),vy:rnd(.8,1.6),life:rnd(.8,1.3),s0:.5,s1:.2,a0:.95,c0:[.3,1,.45],c1:[.1,.8,.3],pw:.8});}
  repair(x,z,w,h){const y=this.w.hAt(x,z)+rnd(.4,1.8);for(let i=0;i<this.S(2);i++)this.fire.spawn({x:x+rnd(-w/2,w/2),y,z:z+rnd(-h/2,h/2),vy:rnd(.6,1.4),life:rnd(.6,1),s0:.5,s1:.15,a0:.9,c0:[.5,1,.7],c1:[.2,.9,.5],pw:.7});}
  boost(x,z,col){this.ringFx(x,z,9,.9,col,undefined);this.ringFx(x,z,5,.6,col);}
  tracerBegin(){this.tn=0;}
  tracer(x,y,z,dx,dy,dz,len,wd,col){ if(this.tn>=this.tN)return;const d=this._v.set(dx,dy,dz).normalize();this._q.setFromUnitVectors(this._s.set(1,0,0),d);this._m.compose(this._c.set(0,0,0)&&new V3(x-d.x*len/2,y-d.y*len/2,z-d.z*len/2),this._q,this._s.set(len,wd,wd));this.tm.setMatrixAt(this.tn,this._m);this.tm.setColorAt(this.tn,this._c.set(col));this.tn++;}
  tracerEnd(){this.tm.count=this.tn;this.tm.instanceMatrix.needsUpdate=true;if(this.tm.instanceColor)this.tm.instanceColor.needsUpdate=true;}
  update(dt,cam){
    this.t+=dt;const sc=this.w.h/(2*Math.tan(THREE.MathUtils.degToRad(this.w.cam.fov/2)))*this.w.r.getPixelRatio();this.smoke.u.uScale.value=this.fire.u.uScale.value=sc;
    this.smoke.update(dt);this.fire.update(dt);
    for(const L of this.lights){if(L.t>0){L.t-=dt;L.l.intensity=Math.max(0,L.i0*(L.t/.32)**2);}else L.l.intensity=0;}
    for(const r of this.rings){if(r.t>0){r.t-=dt;const f=1-r.t/r.d,s=Math.max(.2,r.R*(1-Math.pow(1-f,2.4)));r.m.scale.set(s,1,s);r.m.material.opacity=Math.max(0,.7*(1-f));if(r.t<=0)r.m.visible=false;}}
    // debris
    const w=this.w,m=this._m,q=this._q,v=this._v,sv=this._s;let n=0;
    for(let i=this.deb.length-1;i>=0;i--){const d=this.deb[i];d.a+=dt;if(d.a>d.l){this.deb.splice(i,1);continue;}
      d.vy-=14*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=d.vz*dt;const gy=w.hAt(d.x,d.z)+d.s*.4;
      if(d.y<gy){d.y=gy;if(Math.abs(d.vy)>1.2){d.vy*=-.35;d.vx*=.6;d.vz*=.6;d.wx*=.5;d.wy*=.5;d.wz*=.5;d.b++;if(Math.random()<.5)this.smoke.spawn({x:d.x,y:gy,z:d.z,life:.7,vy:.4,s0:.3,s1:1,a0:.3,c0:DUST,drag:2});}else{d.vy=0;d.vx*=.8;d.vz*=.8;d.wx=d.wy=d.wz=0;}}
      d.rx+=d.wx*dt;d.ry+=d.wy*dt;d.rz+=d.wz*dt;const sh=d.a>d.l-.5?(d.l-d.a)*2:1;
      q.setFromEuler(new THREE.Euler(d.rx,d.ry,d.rz));m.compose(v.set(d.x,d.y,d.z),q,sv.set(d.s*sh,d.s*d.sy*sh,d.s*sh));this.dm.setMatrixAt(n,m);this.dm.setColorAt(n,d.col);n++;
      if(d.a<1.1&&Math.random()<dt*14)this.trailSmoke(d.x,d.y,d.z,.35,.9,.28);}
    this.dm.count=n;this.dm.instanceMatrix.needsUpdate=true;if(this.dm.instanceColor)this.dm.instanceColor.needsUpdate=true;
  }
}
// ---------------- procedural audio ----------------
export class Sound{
  constructor(){this.ctx=null;this.on=true;this.cnt=0;this.last=0;this.siren=0;}
  unlock(){ if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume();return;} try{const C=window.AudioContext||window.webkitAudioContext;this.ctx=new C();this.master=this.ctx.createGain();this.master.gain.value=.55;this.master.connect(this.ctx.destination);
    const n=this.ctx.sampleRate*2,b=this.ctx.createBuffer(1,n,this.ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;this.noise=b;}catch(e){this.ctx=null;} }
  vol(dist,r=70){return Math.max(0,1-dist/r);}
  gate(){const t=performance.now();if(t-this.last>100){this.last=t;this.cnt=0;}return ++this.cnt<7;}
  nz(dur,f0,f1,type,g,q){const c=this.ctx,s=c.createBufferSource();s.buffer=this.noise;const f=c.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(f0,c.currentTime);f.frequency.exponentialRampToValueAtTime(Math.max(20,f1),c.currentTime+dur);if(q)f.Q.value=q;
    const gn=c.createGain();gn.gain.setValueAtTime(g,c.currentTime);gn.gain.exponentialRampToValueAtTime(.001,c.currentTime+dur);s.connect(f);f.connect(gn);gn.connect(this.master);s.start(c.currentTime,Math.random());s.stop(c.currentTime+dur+.05);}
  tone(f0,f1,dur,g,type='sine'){const c=this.ctx,o=c.createOscillator(),gn=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,c.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(10,f1),c.currentTime+dur);gn.gain.setValueAtTime(g,c.currentTime);gn.gain.exponentialRampToValueAtTime(.001,c.currentTime+dur);o.connect(gn);gn.connect(this.master);o.start();o.stop(c.currentTime+dur+.05);}
  boom(s,dist,big){ if(!this.ctx||!this.on||!this.gate())return;const v=this.vol(dist,big?160:80);if(v<.03)return;const d=Math.min(2.6,.5+s*.5);this.nz(d,big?900:1400,60,'lowpass',v*(big?1.5:.9),.8);this.tone(big?70:95,28,d*.8,v*1.1);if(big)this.nz(d*1.3,300,40,'lowpass',v*.9);else this.nz(.12,6000,800,'highpass',v*.35); }
  shot(k,dist){ if(!this.ctx||!this.on||!this.gate())return;const v=this.vol(dist,45)*(k==='bullet'?.22:.5);if(v<.02)return;
    if(k==='bullet')this.nz(.07,5200,1500,'bandpass',v,1.2);else if(k==='shell'){this.nz(.22,2400,200,'lowpass',v*1.3);this.tone(120,50,.18,v);}else if(k==='rocket'){this.nz(.5,900,3500,'bandpass',v*.9,.8);}else if(k==='rail'){this.tone(1800,200,.3,v*.7,'sawtooth');this.nz(.15,6000,500,'highpass',v*.6);}else{this.nz(.5,1200,90,'lowpass',v*1.5);this.tone(80,35,.45,v*1.2);} }
  ui(k){ if(!this.ctx||!this.on)return;if(k==='ok')this.tone(660,880,.1,.18,'triangle');else if(k==='no')this.tone(200,140,.18,.2,'square');else if(k==='ready'){this.tone(520,520,.09,.2,'triangle');setTimeout(()=>this.tone(780,780,.14,.2,'triangle'),90);}else if(k==='boost'){this.tone(300,1200,.5,.25,'sawtooth');} }
  warn(){ if(!this.ctx||!this.on)return; for(let i=0;i<4;i++)setTimeout(()=>this.tone(i%2?640:880,i%2?640:880,.22,.22,'square'),i*260); }
}
