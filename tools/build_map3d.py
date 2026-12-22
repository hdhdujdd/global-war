import numpy as np, json, math, random, os
from PIL import Image, ImageFilter
from collections import deque
N=120; S=960; W=2048; R=S//N
rng=np.random.default_rng(23); rs=random.Random(9)
def up(a,size,mode=Image.BICUBIC): return Image.fromarray(np.clip(a*255,0,255).astype(np.uint8)).resize((size,size),mode)
def fbm(size,oct=5,base=5,seed=0):
    r=np.random.default_rng(seed); out=np.zeros((size,size),np.float32); amp=1; tot=0
    for o in range(oct):
        n=base*2**o; g=r.random((n+1,n+1)).astype(np.float32)
        out+=amp*np.asarray(Image.fromarray((g*255).astype(np.uint8)).resize((size,size),Image.BICUBIC),dtype=np.float32)/255; tot+=amp; amp*=.5
    out/=tot; return (out-out.min())/(out.max()-out.min())
def sstep(a,e0,e1): t=np.clip((a-e0)/(e1-e0),0,1); return t*t*(3-2*t)
gx,gy=np.meshgrid((np.arange(S)+.5)/S*N,(np.arange(S)+.5)/S*N)
def poly_field(pts):
    best=np.full((S,S),1e9,np.float32); acc=0
    for (x0,y0),(x1,y1) in zip(pts[:-1],pts[1:]):
        dx,dy=x1-x0,y1-y0; L2=dx*dx+dy*dy; t=np.clip(((gx-x0)*dx+(gy-y0)*dy)/L2,0,1)
        d=np.hypot(gx-(x0+t*dx),gy-(y0+t*dy)); best=np.minimum(best,d)
    return best
def smooth(pts,n=6):
    out=[]
    for i in range(len(pts)-1):
        p0=pts[max(0,i-1)];p1=pts[i];p2=pts[i+1];p3=pts[min(len(pts)-1,i+2)]
        for k in range(n):
            t=k/n; out.append(tuple(.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t**3) for j in(0,1)))
    out.append(pts[-1]); return out
BASES=[(22,94),(98,94),(60,22)]           # team 0 (you) SW, team 1 SE, team 2 N
ARMS=[smooth([(-4,38),(20,46),(40,56),(60,64)]),smooth([(124,38),(100,46),(80,56),(60,64)]),smooth([(60,64),(60,84),(61,104),(60,124)])]
FORDS=[(28,49),(50,60),(92,49),(70,60),(60,76),(60,100)]
RIDGES=[smooth(p) for p in([(38,28),(44,36),(48,44)],[(82,28),(76,36),(72,44)],[(28,70),(36,78),(46,84)],[(92,70),(84,78),(74,84)],[(6,64),(14,70),(20,72)],[(114,64),(106,70),(100,72)],[(40,104),(46,112),(52,116)],[(80,104),(74,112),(68,116)])]
ROADS=[smooth(p) for p in([(BASES[0][0]+8,BASES[0][1]-6),(28,49),(40,40),(50,60) if False else (45,34),(BASES[2][0]-8,BASES[2][1]+8)],
                         [(BASES[1][0]-8,BASES[1][1]-6),(92,49),(80,40),(75,34),(BASES[2][0]+8,BASES[2][1]+8)],
                         [(BASES[0][0]+9,BASES[0][1]+2),(40,96),(60,100),(80,96),(BASES[1][0]-9,BASES[1][1]+2)])]
n1=fbm(S,5,4,1); n2=fbm(S,5,5,2); n3=fbm(S,4,8,3)
dRiv=np.full((S,S),1e9,np.float32)
for a in ARMS: dRiv=np.minimum(dRiv,poly_field(a))
dRw=dRiv+(fbm(S,4,6,5)-.5)*2.4; width=3.8+(fbm(S,3,3,6)-.5)*2.0
ford=np.zeros((S,S),np.float32)
for fx,fy in FORDS: ford=np.maximum(ford,1-sstep(np.hypot(gx-fx,gy-fy),2.6,4.6))
deep=(1-sstep(dRw,width*.35,width*.62))*(1-ford); water=1-sstep(dRw,width*.55,width*.85); bank=1-sstep(dRw,width*.8,width+2.2)
dRoad=np.full((S,S),1e9,np.float32)
for r in ROADS: dRoad=np.minimum(dRoad,poly_field(r))
dRoad0=dRoad.copy(); dRoad=dRoad+(fbm(S,4,9,11)-.5)*.9
ridge=np.zeros((S,S),np.float32); rdist=np.full((S,S),99,np.float32)
for r in RIDGES:
    d=poly_field(r)+(fbm(S,4,7,9)-.5)*2.6; rdist=np.minimum(rdist,d); ridge=np.maximum(ridge,1-sstep(d,2.0,3.2))
for b in BASES: ridge*=sstep(np.hypot(gx-b[0],gy-b[1]),15,19)
ridge*=sstep(dRoad0,2.4,3.6)
road=(1-sstep(dRoad,.7,1.5))*(1-water*.95)*(1-ridge)
jungle=sstep(n1,.52,.62); dirtp=sstep(n2,.66,.74)*(1-jungle)
for b in BASES:
    d=np.hypot(gx-b[0],gy-b[1]); dirtp=np.maximum(dirtp,(1-sstep(d,9,14))*.85); jungle*=sstep(d,11,17)
# ---------- heights (world units, tile = 1) ----------
hn=fbm(S,6,3,77)*3.2+fbm(S,4,12,78)*.5
H=hn.copy()
for b in BASES: H=H*(sstep(np.hypot(gx-b[0],gy-b[1]),9,16))+2.0*(1-sstep(np.hypot(gx-b[0],gy-b[1]),9,16))
H=H*(1-water*.85)+(.15)*water*.85                    # carve river valleys
H=H-deep*1.1+ford*.0
H=H+ridge*(3.5+fbm(S,5,9,80)*3.0)
edge=np.minimum(np.minimum(gx,N-gx),np.minimum(gy,N-gy)); H=H+sstep(6-edge,0,6)*7.5      # mountain rim
H=np.asarray(Image.fromarray(H.astype(np.float32),mode='F').filter(ImageFilter.GaussianBlur(1.6)) if False else Image.fromarray(H.astype(np.float32),mode='F'))
Hres=np.asarray(Image.fromarray(H,mode='F').resize((2*N+1,2*N+1),Image.BICUBIC),dtype=np.float32)
os.makedirs('public/assets',exist_ok=True); Hres.astype('<f4').tofile('public/assets/heights.bin')
# ---------- colour map ----------
def tex(name):
    a=Image.open(f'out/terrain_{name}.png').convert('RGB').resize((512,512),Image.LANCZOS); a2=Image.new('RGB',(1024,1024))
    a2.paste(a,(0,0)); a2.paste(a.transpose(Image.FLIP_LEFT_RIGHT),(512,0)); a2.paste(a.transpose(Image.FLIP_TOP_BOTTOM),(0,512)); a2.paste(a.transpose(Image.ROTATE_180),(512,512))
    big=Image.new('RGB',(2048,2048)); [big.paste(a2,(i*1024,j*1024)) for i in range(2) for j in range(2)]; return big
def msk(a,blur=0,hf=0.0):
    im=up(a,W)
    if hf:
        h=np.asarray(up(fbm(S,3,64,seed=21),W),dtype=np.float32)/255; im=Image.fromarray(np.clip(np.asarray(im,dtype=np.float32)+(h-.5)*255*hf,0,255).astype(np.uint8))
    return im.filter(ImageFilter.GaussianBlur(blur)) if blur else im
def col(img,mul=(1,1,1),sat=1.0):
    a=np.asarray(img,dtype=np.float32)/255; g=a.mean(2,keepdims=True); a=g+(a-g)*sat; return Image.fromarray(np.clip(a*np.array(mul)*255,0,255).astype(np.uint8))
base=col(tex('grass'),(.8,.9,.72),1.35)
base=Image.composite(col(tex('jungle'),(.8,.95,.75),1.4),base,msk(jungle,5,.5))
base=Image.composite(col(tex('dirt'),(.95,.88,.8),1.15),base,msk(dirtp,4,.8))
base=Image.composite(col(tex('sand'),(.92,.86,.74),1.0),base,msk(np.clip(bank,0,1)*.95,4,.4))
base=Image.composite(col(tex('dirt'),(1.0,.92,.82),1.0),base,msk(road,3,.5))
base=Image.composite(col(tex('rock'),(.85,.85,.88),1.0),base,msk(ridge,2,.35))
# macro AO / slope darkening from height
hs=np.asarray(Image.fromarray(H,mode='F').resize((W//2,W//2),Image.BICUBIC),dtype=np.float32); gyy,gxx=np.gradient(hs); sh=np.clip(1+(-(gxx+gyy))*1.4,.6,1.35)
sh=np.asarray(Image.fromarray(sh.astype(np.float32),mode='F').resize((W,W),Image.BICUBIC),dtype=np.float32)
ba=np.asarray(base,dtype=np.float32)*sh[...,None]
ww=np.asarray(up(water,W),dtype=np.float32)/255; dd=np.asarray(up(deep,W),dtype=np.float32)/255
bed=np.array([62,58,44],np.float32); ba=ba*(1-ww[...,None]*.85)+bed*ww[...,None]*.85       # river bed (water drawn as 3D plane)
base=Image.fromarray(np.clip(ba,0,255).astype(np.uint8)); base.save('public/assets/color.webp',quality=86,method=4)
base.resize((256,256),Image.LANCZOS).save('public/assets/minimap.png')
# ---------- collision + props ----------
def cell(a):
    return np.asarray(Image.fromarray((a.astype(np.float32)*255).astype(np.uint8)).resize((N,N),Image.BOX),dtype=np.float32)/255
blocked=np.zeros((N,N),np.uint8); blocked|=(cell(deep)>.45).astype(np.uint8); blocked|=(cell(ridge)>.4).astype(np.uint8)
blocked[:3,:]=1;blocked[-3:,:]=1;blocked[:,:3]=1;blocked[:,-3:]=1
cw=cell(water); cr=cell(road); crd=cell(dRoad0<3.4); fo=cell(fbm(S,5,6,41)); jn=cell(jungle); cri=cell(ridge)
def clear(x,y,r): return all(math.hypot(x-b[0],y-b[1])>r for b in BASES)
props=[]
for j in range(N):
    for i in range(N):
        edge=min(i,j,N-1-i,N-1-j)
        if blocked[j,i] and edge>=3: continue
        if edge>=3 and not clear(i+.5,j+.5,11): continue
        if edge>=3 and (cr[j,i]>.25 or cw[j,i]>.2 or crd[j,i]>.1): continue
        dens=1.0 if edge<3 else .6 if edge<7 else max(0,(fo[j,i]-.55)*2.6)+jn[j,i]*.25
        if rs.random()<dens*.6:
            k=rs.choice(['pine','pine2','oak','oak2','pine','oak']) if edge>=3 else rs.choice(['pine2','oak2'])
            props.append([k,round(i+.5+rs.uniform(-.35,.35),2),round(j+.5+rs.uniform(-.35,.35),2),round(rs.uniform(.8,1.3),2),round(rs.uniform(0,6.28),2)])
            if edge<3 or rs.random()<.75: blocked[j,i]=1
        elif rs.random()<dens*.14: props.append(['bush',round(i+.5+rs.uniform(-.4,.4),2),round(j+.5+rs.uniform(-.4,.4),2),round(rs.uniform(.8,1.4),2),round(rs.uniform(0,6.28),2)])
for j in range(3,N-3):
    for i in range(3,N-3):
        if cri[j,i]>.5 and rs.random()<.6: props.append([rs.choice(['rock2','rock1','rock2']),round(i+.5+rs.uniform(-.4,.4),2),round(j+.5+rs.uniform(-.4,.4),2),round(rs.uniform(.9,1.6),2),round(rs.uniform(0,6.28),2)])
        elif 0<cri[j,i]<=.5 and rs.random()<.3: props.append(['rock1',round(i+.5,2),round(j+.5,2),round(rs.uniform(.7,1.2),2),round(rs.uniform(0,6.28),2)])
        elif cri[j,i]==0 and clear(i,j,13) and cw[j,i]<.05 and cr[j,i]<.2 and rs.random()<.01:
            props.append([rs.choice(['rock1','rock3']),round(i+.5,2),round(j+.5,2),round(rs.uniform(.8,1.4),2),round(rs.uniform(0,6.28),2)]); blocked[j,i]=1
def reach(grid,a,b):
    seen={a};q=deque([a])
    while q:
        x,y=q.popleft()
        if (x,y)==b:return True
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
            nx,ny=x+dx,y+dy
            if 0<=nx<N and 0<=ny<N and (nx,ny) not in seen and not grid[ny,nx]: seen.add((nx,ny));q.append((nx,ny))
    return False
dil=blocked.copy()
for dy in(-1,0,1):
    for dx in(-1,0,1): dil|=np.roll(np.roll(blocked,dy,0),dx,1)
ok=[(reach(blocked,BASES[a],BASES[b]),reach(dil,BASES[a],BASES[b])) for a,b in((0,1),(0,2),(1,2))]
print('reach (normal,heavy) 0-1,0-2,1-2:',ok)
json.dump({'n':N,'blocked':[''.join(map(str,r)) for r in blocked],'bases':BASES,'fords':FORDS,'props':props,'water':0.62,'hn':2*N+1},open('public/assets/map3d.json','w'),separators=(',',':'))
print('props',len(props),'blocked',int(blocked.sum()),'height range',float(Hres.min()),float(Hres.max()))
