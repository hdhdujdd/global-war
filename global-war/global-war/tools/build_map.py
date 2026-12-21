import numpy as np, json, math, random
from PIL import Image, ImageFilter
N=80; T=48; VS=0.819; W=N*T; HF=int(round(N*T*VS)); S=960  # field grid
rng=np.random.default_rng(11); random.seed(11)
def up(a,size,mode=Image.BICUBIC):
    im=Image.fromarray(np.clip(a*255,0,255).astype(np.uint8)); return im.resize((size,size),mode)
def fbm(size,oct=5,base=5,seed=0):
    r=np.random.default_rng(seed); out=np.zeros((size,size),np.float32); amp=1; tot=0
    for o in range(oct):
        n=base*2**o; g=r.random((n+1,n+1)).astype(np.float32)
        out+=amp*np.asarray(Image.fromarray((g*255).astype(np.uint8)).resize((size,size),Image.BICUBIC),dtype=np.float32)/255; tot+=amp; amp*=.5
    out/=tot; out=(out-out.min())/(out.max()-out.min()); return out
def sstep(a,e0,e1): t=np.clip((a-e0)/(e1-e0),0,1); return t*t*(3-2*t)
gx,gy=np.meshgrid((np.arange(S)+.5)/S*N,(np.arange(S)+.5)/S*N)
def poly_field(pts):
    best=np.full((S,S),1e9,np.float32); arc=np.zeros((S,S),np.float32); acc=0
    for (x0,y0),(x1,y1) in zip(pts[:-1],pts[1:]):
        dx,dy=x1-x0,y1-y0; L2=dx*dx+dy*dy; t=np.clip(((gx-x0)*dx+(gy-y0)*dy)/L2,0,1)
        px,py=x0+t*dx,y0+t*dy; d=np.hypot(gx-px,gy-py); m=d<best
        best=np.where(m,d,best); arc=np.where(m,acc+t*math.sqrt(L2),arc); acc+=math.sqrt(L2)
    return best,arc
def smooth(pts,n=6):
    out=[]
    for i in range(len(pts)-1):
        p0=pts[max(0,i-1)];p1=pts[i];p2=pts[i+1];p3=pts[min(len(pts)-1,i+2)]
        for k in range(n):
            t=k/n; out.append(tuple(.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t**3) for j in(0,1)))
    out.append(pts[-1]); return out
PB=(13,64); EB=(67,15)
RIVER=smooth([(-2,21),(16,27),(30,36),(42,43),(54,52),(68,60),(82,67)])
FORDS=[(22,31),(42,43),(62,56)]
RIDGES=[smooth([(25,50),(33,56),(40,63),(47,73),(49,82)]),smooth([(55,30),(47,24),(40,17),(33,8),(31,-2)]),smooth([(2,46),(9,49),(16,48)]),smooth([(78,34),(70,40),(64,42)])]
ROAD=smooth([(PB[0]+6,PB[1]-6),(20,48),(24,38),(22,31),(30,25),(42,43),(52,30),(62,56),(60,40),(60,24),(EB[0]-6,EB[1]+6)])
# ---- fields (S x S) ----
n1=fbm(S,5,4,1); n2=fbm(S,5,5,2); n3=fbm(S,4,8,3)
dR,sR=poly_field(RIVER); wob=(fbm(S,4,6,5)-.5)*2.2; dRw=dR+wob
width=4.2+ (fbm(S,3,3,6)-.5)*2.2
ford=np.zeros((S,S),np.float32)
for (fx,fy) in FORDS: ford=np.maximum(ford,1-sstep(np.hypot(gx-fx,gy-fy),2.8,4.8))
deep=(1-sstep(dRw,width*.35,width*.62))*(1-ford)
water=(1-sstep(dRw,width*.55,width*.85))
shallow=np.clip(water-deep,0,1)
bank=1-sstep(dRw,width*.8,width+2.2)
dRoad0,_=poly_field(ROAD)
ridge=np.zeros((S,S),np.float32); rdist=np.full((S,S),99,np.float32)
for r in RIDGES:
    d,_=poly_field(r); d=d+(fbm(S,4,7,9)-.5)*2.6; rdist=np.minimum(rdist,d); ridge=np.maximum(ridge,1-sstep(d,2.1,3.2))
for b in(PB,EB): ridge*=sstep(np.hypot(gx-b[0],gy-b[1]),14,18)
ridge*=sstep(dRoad0,2.4,3.6)
dRoad,_=poly_field(ROAD); dRoad=dRoad+(fbm(S,4,9,11)-.5)*.9
road=(1-sstep(dRoad,.7,1.5))*(1-water*.95)*(1-ridge)
jungle=sstep(n1,.52,.62); dirtp=sstep(n2,.66,.74)*(1-jungle)
for b in(PB,EB):
    d=np.hypot(gx-b[0],gy-b[1]); dirtp=np.maximum(dirtp,(1-sstep(d,8,13))*.85); jungle*=sstep(d,10,16)
# ---- texture composition ----
def tex(name):
    a=Image.open(f'out/terrain_{name}.png').convert('RGB'); a2=Image.new('RGB',(2048,2048))
    a2.paste(a,(0,0)); a2.paste(a.transpose(Image.FLIP_LEFT_RIGHT),(1024,0)); a2.paste(a.transpose(Image.FLIP_TOP_BOTTOM),(0,1024)); a2.paste(a.transpose(Image.ROTATE_180),(1024,1024))
    big=Image.new('RGB',(4096,4096)); [big.paste(a2,(i*2048,j*2048)) for i in range(2) for j in range(2)]
    return big.crop((0,0,W,W))
def msk(a,blur=0,hf=0.0):
    im=up(a,W)
    if hf: 
        h=np.asarray(up(fbm(S,3,64,seed=21),W),dtype=np.float32)/255; im=Image.fromarray(np.clip(np.asarray(im,dtype=np.float32)+ (h-.5)*255*hf,0,255).astype(np.uint8))
    return im.filter(ImageFilter.GaussianBlur(blur)) if blur else im
def colorize(img,mul=(1,1,1),sat=1.0):
    a=np.asarray(img,dtype=np.float32)/255; g=a.mean(2,keepdims=True); a=g+(a-g)*sat; a=a*np.array(mul); return Image.fromarray(np.clip(a*255,0,255).astype(np.uint8))
base=colorize(tex('grass'),(.92,.97,.88),1.25)
base=Image.composite(colorize(tex('jungle'),(.95,1,.9),1.3),base,msk(jungle,6,.5))
base=Image.composite(colorize(tex('dirt'),(1,.96,.9),1.1),base,msk(dirtp,5,.8))
sand=colorize(tex('sand'),(.95,.9,.8),1.0)
base=Image.composite(sand,base,msk(np.clip(bank,0,1)*.95,5,.4))
base=Image.composite(colorize(tex('dirt'),(1.05,.98,.9),1.0),base,msk(road,3,.5))
# ridge rock + cliff shading
rock=colorize(tex('rock'),(.9,.9,.92),1.0)
rm=msk(ridge,2,.35); base=Image.composite(rock,base,rm)
rf=np.asarray(up(ridge,W//4).filter(ImageFilter.GaussianBlur(6)),dtype=np.float32)/255
gyy,gxx=np.gradient(rf); sh=(-(gxx*-1+gyy*-1))*5.0
shim=Image.fromarray(np.clip(128+sh*128,0,255).astype(np.uint8)).resize((W,W),Image.BICUBIC)
sa=(np.asarray(shim,dtype=np.float32)/128.0); sa=1+(sa-1)*.9
ba=np.asarray(base,dtype=np.float32)*sa[...,None]
# darker interior of ridges
inner=np.asarray(up(sstep(rdist*-1,-1.6,-.4),W),dtype=np.float32)/255
ba*= (1-0.25*inner[...,None]); base=Image.fromarray(np.clip(ba,0,255).astype(np.uint8))
# water
dd=np.asarray(up(deep,W),dtype=np.float32)/255; ww=np.asarray(up(water,W),dtype=np.float32)/255
hf1=np.asarray(up(fbm(S,5,40,seed=31),W),dtype=np.float32)/255; hf2=np.asarray(up(fbm(S,4,90,seed=32),W),dtype=np.float32)/255
cdeep=np.array([14,52,78],np.float32); csh=np.array([54,128,140],np.float32)
col=csh+(cdeep-csh)*dd[...,None]; col=col*(.82+.36*hf1[...,None]); col+= (np.clip(hf2-.72,0,1)*3.0*60)[...,None]*(ww[...,None]>.3)
foam=np.clip(1-np.abs(ww-.5)*5,0,1)*np.clip(hf2*1.6-.5,0,1); col=col+(foam[...,None]*150)
ba=np.asarray(base,dtype=np.float32); a=np.clip(ww*1.05,0,1)[...,None]; ba=ba*(1-a)+col*a
# fords: tint shallow + pebbles
base=Image.fromarray(np.clip(ba,0,255).astype(np.uint8))
# global soft vignette + slight grade
v=np.asarray(base,dtype=np.float32)
yy,xx=np.mgrid[0:W,0:W]; 
base=base.resize((W,HF),Image.LANCZOS)
# ---- collision grid ----
blocked=np.zeros((N,N),np.uint8)
def cell(a):
    a=a.astype(np.float32)
    return np.asarray(Image.fromarray((a*255).astype(np.uint8)).resize((N,N),Image.BOX),dtype=np.float32)/255
blocked|=(cell(deep)>.45).astype(np.uint8); blocked|=(cell(ridge)>.4).astype(np.uint8)
blocked[:3,:]=1;blocked[-3:,:]=1;blocked[:,:3]=1;blocked[:,-3:]=1
# ---- props ----
meta={n:json.load(open(f'out/raw/{n}.json')) for n in('pine','pine2','oak','oak2','bush','rock1','rock2','rock3')}
props=[]  # (kind,x,y)
fo=cell(n3*0+fbm(S,5,6,41)); jn=cell(jungle)
def clear(x,y,r=11): return all(math.hypot(x-b[0],y-b[1])>r for b in(PB,EB))
rs=random.Random(5); treecells=set()
for j in range(N):
    for i in range(N):
        edge=min(i,j,N-1-i,N-1-j)
        if blocked[j,i] and edge>=3: continue
        dens=0
        if edge<3: dens=1.0
        elif edge<6: dens=.55
        else: dens=max(0,(fo[j,i]-.55)*2.6)+jn[j,i]*.25
        if not clear(i+.5,j+.5,10) and edge>=3: continue
        if cell(road)[j,i]>.25 or cell(water)[j,i]>.2 or cell(dRoad0<3.4)[j,i]>.1: continue
        if rs.random()<dens*.6:
            k=rs.choice(['pine','pine2','oak','oak2','pine','oak']) if edge>=3 else rs.choice(['pine2','oak2'])
            props.append((k,i+.5+rs.uniform(-.3,.3),j+.5+rs.uniform(-.25,.25)))
            if edge>=3 and k in('pine2','oak2') or edge<3: blocked[j,i]=1
            elif rs.random()<.75: blocked[j,i]=1
        elif rs.random()<dens*.12: props.append(('bush',i+.5+rs.uniform(-.3,.3),j+.5+rs.uniform(-.3,.3)))
# boulders along ridges & scatter
rc=cell(ridge)
for j in range(3,N-3):
    for i in range(3,N-3):
        if rc[j,i]>.5 and rs.random()<.45: props.append((rs.choice(['rock2','rock1','rock2']),i+.5+rs.uniform(-.4,.4),j+.5+rs.uniform(-.4,.4)))
        elif 0<rc[j,i]<=.5 and rs.random()<.25: props.append(('rock1',i+.5,j+.5))
        elif rc[j,i]==0 and clear(i,j,12) and cell(water)[j,i]<.05 and cell(road)[j,i]<.2 and rs.random()<.012:
            props.append(('rock1' if rs.random()<.5 else 'rock3',i+.5,j+.5)); blocked[j,i]=1
# connectivity check between bases (BFS on dilated grid so heavy units fit)
from collections import deque
def reach(grid,a,b):
    seen={a};q=deque([a])
    while q:
        x,y=q.popleft()
        if (x,y)==b: return True
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
            nx,ny=x+dx,y+dy
            if 0<=nx<N and 0<=ny<N and (nx,ny) not in seen and not grid[ny,nx]: seen.add((nx,ny)); q.append((nx,ny))
    return False
dil=blocked.copy()
for dy in(-1,0,1):
    for dx in(-1,0,1): dil|=np.roll(np.roll(blocked,dy,0),dx,1)
print('reach normal',reach(blocked,(PB[0],PB[1]),(EB[0],EB[1])),'reach dilated',reach(dil,(PB[0],PB[1]),(EB[0],EB[1])))
# bake props
props.sort(key=lambda p:p[2]); bg=base.convert('RGBA')
for k,x,y in props:
    m=meta[k]; im=Image.open(f'out/raw/{k}_0.png').convert('RGBA'); 
    bg.alpha_composite(im,(int(x*T-m['ax']),int(y*T*VS-m['ay'])))
bg=bg.convert('RGB')
bg.save('out/map.webp',quality=82,method=4)
mini=bg.resize((200,int(200*HF/W)),Image.LANCZOS); mini.save('out/minimap.png')
json.dump({'n':N,'tile':T,'vs':VS,'w':W,'h':HF,'blocked':[''.join(map(str,r)) for r in blocked],'pb':PB,'eb':EB,'fords':FORDS},open('out/map.json','w'))
print('props',len(props),'blocked cells',int(blocked.sum()))
