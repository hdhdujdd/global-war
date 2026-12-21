import sys,json,glob,os
sys.path.insert(0,'tools')
from tint import *
from PIL import Image
TEAM=['b','r']; items=[]; anchors={}
for jf in sorted(glob.glob('out/raw/*.json')):
    n=os.path.basename(jf)[:-5]; j=json.load(open(jf)); anchors[n]={'ax':j['ax'],'ay':j['ay'],'dirs':j['dirs'],'frame':j['frame']}
    teamed=not (n in('pine','pine2','oak','oak2','bush','rock1','rock2','rock3','rubble3','rubble2','wreck'))
    for k in range(j['dirs']):
        if teamed:
            for t in TEAM: items.append((f'{n}|{t}|{k}',tint(f'out/raw/{n}_{k}.png',f'out/raw/{n}_{k}_m.png',t)))
        else: items.append((f'{n}|x|{k}',Image.open(f'out/raw/{n}_{k}.png').convert('RGBA')))
cells=[]
for key,im in items:
    bb=im.getchannel('A').point(lambda a:255 if a>6 else 0).getbbox() or (0,0,1,1)
    cells.append((key,im.crop(bb),bb[0],bb[1]))
cells.sort(key=lambda c:-c[1].height)
AW=3072; x=y=rowh=0; pos={}
for key,c,ox,oy in cells:
    w,h=c.size
    if x+w+2>AW: x=0; y+=rowh+2; rowh=0
    pos[key]=(x,y,w,h,ox,oy); x+=w+2; rowh=max(rowh,h)
AH=y+rowh+2
atlas=Image.new('RGBA',(AW,AH),(0,0,0,0))
for key,c,ox,oy in cells: atlas.paste(c,pos[key][:2])
os.makedirs('pub/assets',exist_ok=True)
atlas.save('pub/assets/atlas.webp',quality=92,method=4,exact=True)
json.dump({'size':[AW,AH],'frames':pos,'anchors':anchors},open('pub/assets/atlas.json','w'),separators=(',',':'))
print(len(cells),'frames',AW,AH,os.path.getsize('pub/assets/atlas.webp')//1024,'KB')
