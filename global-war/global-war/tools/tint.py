from PIL import Image
import numpy as np
FACT={'b':{'team':(.12,.42,1.0),'body':(.36,.42,.46)},'r':{'team':(1.0,.14,.08),'body':(.46,.42,.26)}}
def tint(beauty,mask,f):
    b=np.asarray(Image.open(beauty).convert('RGBA')).astype(np.float32)/255
    m=np.asarray(Image.open(mask).convert('RGBA')).astype(np.float32)/255
    rgb=b[...,:3]; tm=m[...,0:1]; bm=m[...,1:2]
    team=np.array(FACT[f]['team'])/0.5; body=np.array(FACT[f]['body'])/0.5
    out=rgb*(1-tm-bm)+rgb*tm*team*1.0+rgb*bm*body
    out=np.clip(out,0,1)
    res=np.dstack([out,b[...,3:4]])
    return Image.fromarray((res*255).astype(np.uint8),'RGBA')
