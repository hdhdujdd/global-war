from bl_lib import *
import math
# ---------- INFANTRY (faces +X) ----------
def _soldier(rocket=False):
    for y in(-.1,.1): box((0,y,.2),(.14,.13,.4),'DARK',bev=.015)
    box((0,0,.6),(.24,.36,.42),'BODY',bev=.03)
    box((-.14,0,.62),(.12,.3,.34),'DARK',bev=.02)
    for y in(-.22,.22): box((.04,y,.62),(.1,.09,.3),'BODY',bev=.02)
    sph((.02,0,.93),.115,'SKIN')
    sph((.01,0,.99),.15,'TEAM',(1,1,.75))
    if rocket:
        cyl((-.1,.17,.86),.075,.95,'DARK','X'); cyl((.4,.17,.86),.1,.12,'STEEL','X')
        box((.15,-.2,.62),(.1,.06,.08),'DARK')
    else:
        box((.32,-.17,.63),(.7,.05,.07),'DARK'); box((.12,-.17,.58),(.14,.05,.1),'STEEL')
# ---------- VEHICLES ----------
def _tracks(L,W,H,y,wr=.2):
    for s in(-1,1):
        box((0,s*y,H/2),(L,W,H),'RUBBER',bev=.06)
        n=int(L/.38)
        for i in range(n):
            x=-L/2+.25+i*(L-.5)/(n-1); cyl((x,s*(y+W/2+.005),H/2),wr,.05,'STEEL','Y',12)
def jeep():
    for sx in(-.5,.5):
        for sy in(-.4,.4): cyl((sx,sy,.23),.23,.2,'RUBBER','Y',16); cyl((sx,sy*1.08,.23),.1,.05,'STEEL','Y',10)
    box((0,0,.42),(1.45,.68,.2),'BODY'); wedge((.62,0,.56),(.5,.64,.22),'BODY')
    box((-.2,0,.62),(.7,.62,.22),'BODY'); box((.12,0,.82),(.06,.58,.28),'GLASS',(0,-25,0))
    box((-.25,0,.78),(.12,.6,.04),'DARK'); box((0,0,.5),(1.3,.7,.05),'TEAM')
    box((-.55,0,.7),(.3,.5,.2),'DARK'); cyl((-.4,0,.9),.12,.14,'DARK'); box((-.12,0,.98),(.6,.06,.07),'STEEL')
def ltank():
    _tracks(1.9,.34,.42,.5); box((0,0,.5),(1.7,.82,.3),'BODY'); wedge((.9,0,.6),(.5,.8,.3),'BODY')
    box((-.9,0,.52),(.25,.7,.22),'DARK'); box((-.75,0,.67),(.3,.5,.04),'TEAM')
    cyl((-.1,0,.88),.38,.24,'BODY',seg=20,bev=.02); box((-.1,0,.98),(.7,.55,.1),'BODY',bev=.03)
    box((-.3,0,1.11),(.25,.2,.03),'TEAM'); cyl((.85,0,.95),.06,1.6,'STEEL','X'); cyl((1.65,0,.95),.085,.14,'DARK','X')
    cyl((-.25,.2,1.1),.08,.12,'DARK'); box((-.25,.2,1.18),(.38,.04,.04),'STEEL')
def mbt():
    _tracks(2.55,.42,.5,.62); box((0,0,.6),(2.3,1.05,.34),'BODY',bev=.035); wedge((1.3,0,.7),(.7,1.0,.34),'BODY')
    box((-1.2,0,.62),(.3,.95,.28),'DARK')
    for s in(-1,1): box((0,s*.58,.72),(2.0,.08,.3),'DARK')
    box((-.95,0,.82),(.35,.55,.04),'TEAM')
    sph((-.1,0,1.05),.58,'BODY',(1.15,1,.55),24); box((-.1,0,1.12),(.9,.8,.22),'BODY',bev=.05)
    box((.45,0,1.12),(.6,.5,.26),'BODY',bev=.04)
    cyl((1.1,0,1.12),.085,2.1,'STEEL','X'); cyl((2.1,0,1.12),.12,.32,'DARK','X'); cyl((.75,0,1.12),.13,.5,'DARK','X',r2=.11)
    cyl((-.55,.3,1.38),.11,.12,'DARK'); box((-.55,.3,1.46),(.55,.05,.05),'STEEL')
    box((-.45,0,1.3),(.25,.25,.04),'TEAM'); box((-.1,-.56,1.12),(.5,.04,.2),'TEAM'); box((-.1,.56,1.12),(.5,.04,.2),'TEAM')
def arty():
    _tracks(2.2,.36,.46,.58); box((0,0,.58),(2.0,1.0,.3),'BODY',bev=.03)
    box((-.35,0,1.0),(1.2,.95,.62),'BODY',bev=.05); box((-.8,0,1.36),(.3,.4,.03),'TEAM')
    box((.3,0,.82),(.6,.8,.3),'BODY'); cyl((.5,0,1.15),.14,1.9,'STEEL','X',r2=.14,bev=.01)
    o=bpy.context.scene.objects[-1]; o.rotation_euler=(0,math.radians(-28),0); o.location=(.55,0,1.45)
    cyl((1.35,0,1.95),.17,.3,'DARK','X'); bpy.context.scene.objects[-1].rotation_euler=(0,math.radians(-28),0)
    box((-1.1,0,.6),(.15,.9,.5),'DARK'); box((.2,.5,.9),(.5,.05,.3),'DARK')
def mlrs():
    for sx in(-.8,0,.8):
        for sy in(-.5,.5): cyl((sx,sy,.3),.3,.26,'RUBBER','Y',16); cyl((sx,sy*1.08,.3),.13,.05,'STEEL','Y',10)
    box((0,0,.5),(2.4,.9,.28),'BODY'); box((1.0,0,.85),(.7,.85,.5),'BODY',bev=.04); box((1.2,0,.95),(.08,.7,.28),'GLASS')
    box((-.4,0,.82),(1.3,.8,.12),'DARK')
    box((-.4,0,1.35),(1.5,.82,.7),'BODY',bev=.04,rot=(0,-12,0))
    for i in range(2):
        for j in range(3): cyl((.45,-.24+.24*j,1.5+.0),.1,.3,'DARK','X'); 
    for i in range(3):
        for j in range(2): cyl((.6,-.2+j*.4,1.2+i*.22),.085,1.5,'STEEL','X',r2=.085); cyl((-.2,-.2+j*.4,1.2+i*.22),.1,.1,'TEAM','X')
    for o in list(bpy.context.scene.objects)[-8:]: pass
def colossus():
    _tracks(3.6,.7,.75,1.05,.35); box((0,0,.8),(3.5,2.3,.6),'BODY',bev=.06); wedge((1.9,0,.95),(1.0,2.2,.6),'BODY')
    for s in(-1,1): box((0,s*1.2,1.0),(3.2,.14,.5),'DARK'); box((-1.0,s*1.0,1.5),(.5,.2,.1),'TEAM')
    box((-.3,0,1.4),(2.3,1.9,.6),'BODY',bev=.08); box((-1.0,0,1.74),(.4,.5,.04),'TEAM')
    sph((-.1,0,1.9),.95,'BODY',(1.1,1,.6),24)
    for s in(-1,1):
        cyl((1.2,s*.3,1.95),.11,2.1,'STEEL','X'); cyl((2.3,s*.3,1.95),.17,.34,'DARK','X')
    box((.4,0,2.1),(.9,.9,.32),'BODY',bev=.06)
    cyl((1.7,-.8,1.1),.1,1.2,'DARK','X'); cyl((2.3,-.8,1.1),.15,.2,'GLOW','X')
    for s in(-1,1):
        for x in(-1.3,-.6): 
            for k in range(3): cyl((x,s*.7,2.15+k*.02),.1,.4,'DARK'); 
    for k in range(6): box((-1.65,-1.0+k*.4,1.5),(.1,.12,.5),'DARK',rot=(0,-15,0))
    cyl((-.9,.6,2.35),.22,.25,'DARK'); box((-.9,.6,2.6),(.1,.1,.35),'FLAG')
# ---------- TURRETS (for bunkers) ----------
def mg_turret():
    cyl((0,0,.15),.28,.3,'BODY',seg=20); cyl((0,0,.33),.22,.1,'TEAM',seg=20); box((.0,0,.45),(.45,.35,.2),'BODY',bev=.04)
    for y in(-.07,.07): cyl((.5,y,.46),.035,.8,'STEEL','X'); cyl((.9,y,.46),.05,.1,'DARK','X')
def at_turret():
    cyl((0,0,.15),.34,.3,'BODY',seg=20); cyl((0,0,.33),.27,.1,'TEAM',seg=20); box((-.05,0,.52),(.8,.6,.3),'BODY',bev=.05)
    cyl((.6,0,.55),.08,1.1,'STEEL','X'); cyl((1.15,0,.55),.12,.22,'DARK','X')
# ---------- BUILDINGS (front toward -Y / camera) ----------
def _pad(w,d,h=.08,m='CONC'): box((0,0,h/2),(w,d,h),m,bev=.02)
def _sandbags(w,d,x=0,y=0):
    n=int(w/.45)
    for i in range(n):
        for z in (0,1): box((x-w/2+.25+i*.45+(.2 if z else 0),y,.1+z*.17),(.4,.28,.17),'SAND',bev=.07)
def hq():
    _pad(4,4,.12,'CONC'); box((0,.1,.5),(3.4,3.0,.8),'BODY',bev=.05); box((0,.1,.95),(3.5,3.1,.1),'DARK')
    box((-.7,.4,1.5),(1.7,1.7,1.0),'BODY',bev=.05); box((-.7,.4,2.05),(1.8,1.8,.1),'TEAM')
    cyl((1.0,.8,1.1),.55,.4,'STEEL',seg=28); cyl((1.0,.8,1.35),.45,.08,'DARK',seg=28)   # missile hatch
    cyl((1.0,.8,1.6),.1,.6,'WARN',seg=12,r2=.04); cyl((1.0,.8,1.9),.05,.4,'LAMP',seg=8)
    cyl((-.7,.4,2.6),.04,1.2,'STEEL',seg=8); box((-.7,.4,3.15),(.5,.05,.3),'TEAM')
    cyl((.0,-.3,1.35),.5,.1,'STEEL',seg=20); sph((.0,-.3,1.4),.45,'STEEL',(1,1,.5)); box((.0,-.3,1.2),(.1,.1,.3),'DARK')
    for x in (-1.4,-.7,0,.7,1.4): box((x,-1.52,.5),(.4,.05,.45),'GLASS')
    box((0,-1.56,.25),(.9,.1,.5),'DARK'); _sandbags(3.6,.3,0,-1.95)
    for s in(-1,1): cyl((s*1.9,-1.9,.5),.03,1.8,'STEEL',seg=8)
    box((-1.9,-1.9,1.25),(.04,.5,.32),'TEAM',(0,0,0)); 
def cpost():
    _pad(3,3,.1); box((0,.1,.55),(2.4,2.1,.9),'BODY',bev=.05); box((0,.1,1.05),(2.5,2.2,.1),'DARK')
    cyl((.5,.4,1.3),.5,.4,'STEEL',seg=24); sph((.5,.4,1.45),.45,'STEEL',(1,1,.6)); box((-.7,.5,1.35),(.7,.7,.5),'TEAM',bev=.04)
    for x in(-.8,0,.8): box((x,-1.0,.5),(.45,.05,.4),'GLASS')
    box((0,-1.04,.25),(.8,.08,.5),'DARK'); _sandbags(2.6,.3,0,-1.4)
    cyl((-1.2,-1.2,.8),.03,1.6,'STEEL',seg=8); box((-1.2,-1.0,1.4),(.04,.5,.3),'TEAM')
def barracks():
    _pad(3,3,.1); box((0,.3,.55),(2.7,1.9,.9),'BODY',bev=.04)
    box((0,.3,1.03),(2.8,2.0,.1),'DARK'); box((0,.3,1.11),(2.2,1.3,.04),'TEAM')
    for x in(-.9,-.3,.3,.9): box((x,-.69,.65),(.3,.04,.28),'GLASS')
    box((0,-.7,.35),(.8,.06,.65),'DARK'); box((-1.0,-1.3,.2),(.7,.4,.35),'RUBBER',bev=.04)
    _sandbags(2.4,.3,.3,-1.3); cyl((1.25,-1.2,1.0),.04,2.0,'STEEL',seg=8); box((1.25,-1.0,1.75),(.04,.55,.32),'TEAM')
    for x in(-.9,.0,.9): cyl((x,1.0,1.2),.12,.3,'STEEL',seg=10)
def _factory_base(h,col='BODY'):
    _pad(3,3,.1); box((0,.3,h/2+.05),(2.8,2.2,h),col,bev=.05); box((0,.3,h+.1),(2.9,2.3,.1),'DARK')
def lfac():
    _factory_base(1.0)
    for i in range(3): wedge((-.95+i*.95,.3,1.35),(.9,2.1,.5),'BODY',rot=(0,0,0))
    box((0,-.82,.5),(1.7,.08,.85),'DARK'); box((0,-.86,.2),(1.7,.04,.2),'WARN')
    for i in range(3): box((-.95+i*.95,-.82,1.0),(.9,.04,.12),'TEAM')
    cyl((1.1,1.1,1.8),.17,1.4,'STEEL',seg=12); cyl((1.1,1.1,2.5),.2,.1,'DARK',seg=12)
    _sandbags(1.6,.3,-.7,-1.35); box((1.1,-1.2,.2),(.6,.6,.35),'STEEL',bev=.03)
def hfac():
    _factory_base(1.35,'BODY'); box((0,.3,1.65),(2.5,2.0,.5),'BODY',bev=.05); box((0,.3,1.95),(2.6,2.1,.1),'TEAM')
    box((0,-.85,.65),(2.0,.1,1.15),'DARK'); box((0,-.9,.18),(2.0,.05,.2),'WARN')
    for s in(-1,1): box((s*1.3,-.9,.9),(.15,.15,1.7),'STEEL'); 
    box((0,-.92,1.6),(2.8,.15,.12),'STEEL')
    for x in(-.8,.8): cyl((x,1.2,2.4),.2,1.8,'STEEL',seg=14); cyl((x,1.2,3.35),.24,.15,'DARK',seg=14)
    box((1.25,.3,1.0),(.15,1.6,.7),'DARK'); _sandbags(1.4,.3,1.0,-1.45)
def afac():
    _factory_base(.9)
    box((.2,.4,1.4),(.15,.15,1.4),'STEEL'); box((.8,.4,2.1),(1.8,.15,.15),'STEEL',rot=(0,0,0)); box((1.7,.4,1.9),(.1,.1,.5),'DARK')
    box((-.8,.3,.98),(.8,1.6,.2),'TEAM'); 
    for i in range(3):
        cyl((-.9+i*.45,-.2,1.5),.14,1.1,'STEEL','X',r2=.14); 
    box((.4,-.82,.45),(1.8,.08,.7),'DARK'); cyl((-.7,1.4,.6),.3,.9,'STEEL',seg=16); cyl((.1,1.4,.6),.3,.9,'STEEL',seg=16)
    _sandbags(1.4,.3,.9,-1.45)
def tech():
    _pad(3,3,.1); box((0,.4,.6),(2.6,2.0,1.0),'BODY',bev=.05); box((0,.4,1.15),(2.7,2.1,.1),'DARK')
    sph((-.5,.5,1.35),.8,'GLASS',(1,1,.7),28); cyl((-.5,.5,1.2),.82,.12,'STEEL',seg=28)
    cyl((.8,.2,1.6),.1,1.0,'STEEL',seg=10); sph((.8,.2,2.2),.5,'STEEL',(1,.2,.9),20); bpy.context.scene.objects[-1].rotation_euler=(math.radians(55),0,0)
    box((.8,.2,1.3),(.4,.4,.35),'TEAM',bev=.03)
    for x in(-.8,0,.8): box((x,-.62,.6),(.4,.04,.4),'LAMP')
    box((0,-.64,.3),(.7,.06,.5),'DARK'); _sandbags(2.0,.3,0,-1.35)
def gen():
    _pad(2,2,.1); box((0,.1,.5),(1.7,1.5,.8),'BODY',bev=.04); box((0,.1,.95),(1.8,1.6,.1),'DARK')
    for x in(-.45,.45): cyl((x,.1,1.3),.38,.7,'STEEL',seg=20); cyl((x,.1,1.68),.3,.06,'DARK',seg=20); box((x,.1,1.1),(.2,.2,.5),'TEAM')
    cyl((.7,.7,1.7),.1,1.4,'DARK',seg=10); box((0,-.62,.4),(.8,.06,.55),'DARK'); box((-.5,-.65,.7),(.25,.04,.2),'LAMP')
    box((0,-.8,.12),(1.8,.2,.18),'WARN')
def bunker():
    _pad(2,2,.08,'SAND'); box((0,0,.4),(1.5,1.5,.65),'CONC',bev=.12); box((0,0,.77),(1.6,1.6,.12),'CONC',bev=.05)
    box((0,0,.85),(1.0,1.0,.1),'TEAM'); box((.76,0,.45),(.04,.7,.18),'DARK')
    for s in(-1,1): box((0,s*.76,.45),(.7,.04,.18),'DARK')
    _sandbags(1.9,.3,0,-.95); 
    for s in(-1,1): _sandbags(.9,.3,s*.0,0)
    for o in list(bpy.context.scene.objects)[-2:]: o.hide_render=True
    box((-.8,-.9,.1),(.4,.3,.2),'SAND',bev=.06)
# ---------- PROPS ----------
def tree_pine(h=2.6,w=1.0):
    cyl((0,0,.3),.1,.6,'BARK',seg=8)
    for i in range(5):
        r=w*(1-i*.17); cyl((0,0,.7+i*h*.17),r*.62,h*.3,'LEAF' if i%2 else 'LEAF2',seg=14,r2=.02)
def tree_oak(h=2.3,w=1.0):
    cyl((0,0,.5),.14,1.0,'BARK',seg=8,r2=.1)
    for (x,y,z,r) in((0,0,1.5,.75),(-.35,.2,1.25,.5),(.4,-.1,1.35,.55),(.1,.35,1.7,.5),(-.1,-.3,1.8,.48)):
        sph((x*w,y*w,z*h/2.3),r*w,'LEAF' if (x>0) else 'LEAF2',(1,1,.85),16)
def bush():
    for (x,y,r) in((0,0,.4),(.3,.1,.3),(-.25,.15,.28)): sph((x,y,r*.7),r,'LEAF2',(1,1,.75),12)
def rock(s=1.0,seed=1):
    import random; random.seed(seed)
    for (x,y,z,r,sz) in((0,0,.4,.7,(1.2,1,.7)),(.5,.3,.3,.45,(1,1,.8)),(-.4,.35,.35,.42,(1,1,.9)),(.1,-.4,.25,.35,(1.1,.9,.7))):
        o=sph((x*s,y*s,z*s),r*s,'ROCK' if random.random()<.5 else 'ROCK2',sz,10)
        for v in o.data.vertices: v.co+=Vector((random.uniform(-.06,.06),random.uniform(-.06,.06),random.uniform(-.05,.05)))*s
def rubble(n=3):
    import random; random.seed(n)
    for i in range(14*n//2):
        box((random.uniform(-n/2.2,n/2.2),random.uniform(-n/2.2,n/2.2),.1),(random.uniform(.3,.9),random.uniform(.3,.8),random.uniform(.15,.4)),'ROCK' if i%3 else 'DARK',rot=(random.uniform(-15,15),random.uniform(-15,15),random.uniform(0,180)),bev=.03)
    for i in range(3): box((random.uniform(-.7,.7),random.uniform(-.7,.7),.3),(.1,.1,1.0),'STEEL',rot=(random.uniform(-30,30),random.uniform(-30,30),0))
    box((0,0,.04),(n*.9,n*.9,.06),'DARK',bev=.0)
def wreck():
    box((0,0,.25),(1.9,.9,.4),'DARK',bev=.05,rot=(0,0,12)); box((-.1,0,.55),(.9,.7,.25),'DARK',bev=.05,rot=(0,0,12)); cyl((.8,.2,.5),.07,1.0,'DARK','X',bev=0)
    box((0,0,.04),(2.2,1.3,.05),'DARK',bev=0)
# registry: name -> (fn, frame_px, dirs)
U=lambda fn,f:(fn,f,8)
REG={
 'rifleman':(lambda:_soldier(),100,8),'rocketeer':(lambda:_soldier(True),100,8),
 'jeep':(jeep,150,8),'ltank':(ltank,170,8),'mbt':(mbt,220,8),'arty':(arty,230,8),'mlrs':(mlrs,230,8),'colossus':(colossus,360,8),
 'mg_turret':(mg_turret,100,8),'at_turret':(at_turret,120,8),
 'hq':(hq,300,1),'cpost':(cpost,250,1),'barracks':(barracks,250,1),'lfac':(lfac,260,1),'hfac':(hfac,290,1),'afac':(afac,270,1),'tech':(tech,270,1),'gen':(gen,200,1),'bunker':(bunker,150,1),
 'pine':(lambda:tree_pine(),190,1),'pine2':(lambda:tree_pine(3.4,1.2),230,1),'oak':(lambda:tree_oak(),190,1),'oak2':(lambda:tree_oak(2.8,1.25),240,1),'bush':(bush,100,1),
 'rock1':(lambda:rock(1.0,1),170,1),'rock2':(lambda:rock(1.8,2),300,1),'rock3':(lambda:rock(.6,3),110,1),
 'rubble3':(lambda:rubble(3),250,1),'rubble2':(lambda:rubble(2),170,1),'wreck':(wreck,160,1),
}
