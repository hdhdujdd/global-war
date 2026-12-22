# Blender -> GLB export of every unit / building / prop, with animatable parts (turret, barrel, legL, legR, dish, fan)
import bpy, math, sys, os
from mathutils import Vector
from bl_lib import *
import models as M   # reuse static building/prop builders
class part:
    def __init__(s,name,pivot): s.name=name; s.pivot=pivot
    def __enter__(s): s.before=set(bpy.context.scene.objects); return s
    def __exit__(s,*a):
        e=bpy.data.objects.new(s.name,None); bpy.context.scene.collection.objects.link(e); e.location=s.pivot; bpy.context.view_layer.update()
        inv=e.matrix_world.inverted()
        for o in set(bpy.context.scene.objects)-s.before:
            if o is e or o.parent is not None: continue
            o.parent=e; o.matrix_parent_inverse=inv
def tracks3(L,W,H,y,wr=.2,n=None):
    for s in(-1,1):
        box((0,s*y,H/2),(L,W,H),'RUBBER',bev=.07)
        box((0,s*(y+W/2+.02),H*.9),(L*1.02,.05,.06),'DARK')                       # fender lip
        n=n or int(L/.4)
        for i in range(n):
            x=-L/2+wr+.1+i*(L-2*wr-.2)/(n-1); cyl((x,s*(y+W/2+.02),H/2),wr,.07,'STEEL','Y',14); cyl((x,s*(y+W/2+.06),H/2),wr*.45,.05,'DARK','Y',8)
        cyl((L/2-.1,s*(y+W/2+.02),H*.6),wr*1.05,.08,'STEEL','Y',14); cyl((-L/2+.1,s*(y+W/2+.02),H*.6),wr*1.05,.08,'STEEL','Y',14)
def hatch(x,y,z,r=.13): cyl((x,y,z),r,.05,'DARK',seg=14); cyl((x,y,z+.03),r*.8,.03,'STEEL',seg=14)
def antenna(x,y,z,h=1.0): cyl((x,y,z+h/2),.012,h,'DARK',seg=6)
# ---------------- infantry ----------------
def soldier(kind='rifle'):
    with part('legL',(0,.1,.42)):
        box((0,.1,.22),(.15,.13,.44),'DARK',bev=.02); box((.05,.1,.04),(.24,.15,.09),'RUBBER',bev=.02)
    with part('legR',(0,-.1,.42)):
        box((0,-.1,.22),(.15,.13,.44),'DARK',bev=.02); box((.05,-.1,.04),(.24,.15,.09),'RUBBER',bev=.02)
    body='WHITE' if kind=='medic' else 'BODY'
    box((0,0,.66),(.26,.4,.46),body,bev=.04); box((.0,0,.5),(.28,.36,.1),'DARK',bev=.02)
    box((.14,0,.7),(.04,.3,.3),'DARK',bev=.015)                                   # chest rig
    for y in(-.24,.24): box((.04,y,.7),(.11,.09,.32),body,bev=.02)
    sph((.02,0,.98),.115,'SKIN',seg=14); sph((.015,0,1.03),.145,'WHITE' if kind=='medic' else 'TEAM',(1,1,.72),14)
    if kind=='rifle':
        box((.38,-.18,.7),(.75,.05,.07),'DARK'); box((.1,-.18,.66),(.16,.05,.11),'STEEL'); box((.7,-.18,.7),(.08,.03,.03),'STEEL')
    elif kind=='rocket':
        cyl((-.05,.17,.92),.075,1.0,'DARK','X'); cyl((.48,.17,.92),.1,.14,'STEEL','X'); box((.15,-.2,.66),(.1,.06,.08),'DARK'); box((-.18,0,.72),(.12,.3,.36),'DARK')
    else:
        box((-.17,0,.72),(.16,.34,.4),'WHITE'); box((-.26,0,.72),(.02,.2,.06),'RED'); box((-.26,0,.72),(.02,.06,.2),'RED'); box((.3,-.15,.68),(.3,.05,.06),'DARK')
# ---------------- vehicles ----------------
def jeep():
    for sx in(-.5,.5):
        for sy in(-.4,.4): cyl((sx,sy,.24),.24,.2,'RUBBER','Y',16); cyl((sx,sy*1.1,.24),.1,.05,'STEEL','Y',10)
    box((0,0,.44),(1.5,.7,.18),'BODY',bev=.03); wedge((.65,0,.58),(.5,.66,.2),'BODY'); box((-.15,0,.64),(.85,.64,.2),'BODY',bev=.03)
    box((.14,0,.86),(.05,.6,.3),'GLASS',rot=(0,-22,0)); box((-.3,0,.8),(.1,.62,.05),'DARK'); box((-.62,0,.66),(.3,.58,.2),'DARK')
    for y in(-.26,.26): sph((.82,y,.55),.06,'LAMP')
    box((0,0,.52),(1.3,.72,.04),'DARK'); box((-.3,0,.56),(.3,.4,.02),'TEAM')
    cyl((-.75,.0,.52),.22,.08,'STEEL','Y',12); antenna(-.5,.32,.8,.9)
    with part('turret',(-.45,0,.95)):
        cyl((-.45,0,.78),.16,.14,'DARK',seg=12); box((-.45,0,.98),(.2,.16,.16),'BODY'); box((-.25,0,1.0),(.6,.07,.07),'STEEL'); box((-.55,0,1.04),(.14,.18,.12),'DARK')
def _turret_tank(tz,tl,tw,bar_len,bar_r,heavy=False):
    pass
def ltank():
    tracks3(2.0,.36,.46,.52,.2); box((0,0,.56),(1.8,.86,.32),'BODY',bev=.04); wedge((.95,0,.66),(.55,.84,.32),'BODY')
    box((-.95,0,.58),(.2,.78,.26),'DARK'); box((-.5,0,.74),(.7,.7,.04),'DARK')
    for i in range(4): box((-.6+i*.14,0,.76),(.05,.62,.02),'STEEL')
    for s in(-1,1): box((0,s*.46,.68),(1.9,.06,.1),'BODY',bev=.02)
    box((-.9,.25,.5),(.08,.1,.1),'STEEL'); cyl((-1.02,-.28,.55),.05,.2,'DARK','X',8)
    antenna(-.85,.3,.8,1.1); box((.35,0,.78),(.35,.1,.02),'TEAM')
    with part('turret',(-.1,0,.78)):
        cyl((-.1,0,.92),.4,.26,'BODY',seg=20,bev=.02); box((-.1,0,1.0),(.75,.58,.14),'BODY',bev=.05); box((.28,0,.98),(.2,.5,.26),'BODY',bev=.03)
        cyl((-.2,.2,1.14),.1,.1,'DARK',seg=12); box((-.2,.2,1.2),(.4,.05,.05),'STEEL'); hatch(-.25,-.15,1.1)
        box((-.4,0,1.05),(.06,.5,.2),'TEAM'); cyl((.1,.33,1.0),.05,.12,'DARK','X',8)
        with part('barrel',(.4,0,.98)):
            cyl((.9,0,.98),.06,1.1,'STEEL','X'); cyl((1.5,0,.98),.085,.2,'DARK','X'); cyl((.5,0,.98),.11,.2,'DARK','X')
def mbt():
    tracks3(2.7,.44,.52,.66,.22); box((0,0,.62),(2.45,1.1,.36),'BODY',bev=.05); wedge((1.4,0,.74),(.75,1.04,.36),'BODY')
    box((-1.3,0,.64),(.3,.98,.3),'DARK')
    for s in(-1,1):
        box((0,s*.6,.78),(2.5,.1,.3),'DARK'); 
        for i in range(8): box((-1.0+i*.3,s*.68,.78),(.24,.04,.26),'BODY',bev=.015)
    box((-.7,0,.82),(.9,.8,.04),'DARK')
    for i in range(5): box((-.95+i*.14,0,.85),(.05,.7,.02),'STEEL')
    box((.55,0,.85),(.4,.1,.02),'TEAM'); antenna(-1.05,.4,.84,1.4); cyl((-1.25,.5,.7),.07,.4,'DARK','X',8)
    with part('turret',(-.15,0,.9)):
        sph((-.15,0,1.12),.62,'BODY',(1.15,1,.5),24); box((-.15,0,1.14),(1.0,.9,.24),'BODY',bev=.06); box((.4,0,1.12),(.5,.6,.3),'BODY',bev=.05)
        for s in(-1,1): box((-.05,s*.55,1.13),(.8,.06,.34),'DARK',bev=.02); box((-.05,s*.58,1.13),(.6,.04,.2),'BODY')
        cyl((-.55,.32,1.42),.13,.12,'DARK',seg=14); box((-.55,.32,1.5),(.55,.05,.05),'STEEL'); hatch(-.45,-.28,1.3,.15)
        box((-.55,0,1.38),(.2,.2,.04),'TEAM'); box((-.2,-.57,1.15),(.5,.04,.2),'TEAM'); box((-.2,.57,1.15),(.5,.04,.2),'TEAM')
        for y in(-.2,.2): cyl((.9,y,1.0),.05,.14,'DARK','X',8)
        with part('barrel',(.6,0,1.12)):
            cyl((1.3,0,1.12),.085,1.4,'STEEL','X'); cyl((2.05,0,1.12),.125,.34,'DARK','X'); cyl((.75,0,1.12),.15,.5,'DARK','X',r2=.12); cyl((1.7,0,1.12),.1,.12,'STEEL','X')
def tempest():  # advanced railgun tank: low, angular, glowing coils
    tracks3(2.9,.4,.46,.7,.2); box((0,0,.55),(2.6,1.25,.3),'BODY',bev=.04)
    wedge((1.55,0,.62),(.9,1.2,.28),'BODY'); wedge((-1.5,0,.62),(.7,1.1,.26),'BODY',rot=(0,0,180))
    for s in(-1,1): box((0,s*.68,.62),(2.7,.14,.3),'DARK',bev=.03); box((0,s*.72,.62),(2.4,.05,.22),'BODY')
    for i in range(3): box((-.3+i*.45,.0,.74),(.3,.8,.03),'BLUEGLOW')
    box((.9,0,.78),(.5,.1,.02),'TEAM'); antenna(-1.2,.55,.7,1.3)
    with part('turret',(-.2,0,.72)):
        wedge((-.1,0,.95),(1.5,1.0,.4),'BODY',rot=(0,0,0)); box((-.3,0,.98),(1.0,.9,.3),'BODY',bev=.06); box((-.1,0,1.2),(.7,.6,.1),'DARK',bev=.03)
        for s in(-1,1): box((-.3,s*.55,1.0),(.8,.08,.3),'DARK',bev=.02); sph((.1,s*.3,1.28),.08,'LAMP')
        box((-.7,0,1.12),(.2,.8,.04),'TEAM'); hatch(-.6,.2,1.28)
        with part('barrel',(.55,0,1.0)):
            cyl((1.55,0,1.0),.06,2.0,'STEEL','X')
            for i in range(5): cyl((.95+i*.36,0,1.0),.11,.1,'BLUEGLOW','X',16); cyl((.95+i*.36,0,1.0),.13,.04,'DARK','X',16)
            box((.8,0,1.0),(.5,.34,.28),'BODY',bev=.04); cyl((2.58,0,1.0),.1,.16,'DARK','X')
def titan():  # super-heavy assault tank, twin cannons
    tracks3(3.1,.55,.6,.9,.27); box((0,0,.72),(2.9,1.5,.42),'BODY',bev=.06); wedge((1.7,0,.84),(.9,1.45,.42),'BODY')
    box((1.85,0,.55),(.25,1.9,.4),'DARK',bev=.04)                                  # dozer blade
    for s in(-1,1):
        box((0,s*.82,.9),(3.0,.14,.36),'DARK',bev=.03)
        for i in range(10): box((-1.2+i*.27,s*.9,.9),(.22,.05,.3),'BODY',bev=.015)
    box((-1.5,0,.74),(.3,1.3,.34),'DARK'); box((-.9,0,.96),(1.1,1.0,.05),'DARK')
    for i in range(6): box((-1.3+i*.15,0,.99),(.05,.85,.02),'STEEL')
    antenna(-1.2,.7,.95,1.6); antenna(-1.2,-.7,.95,1.3); box((.9,0,1.0),(.5,.12,.02),'TEAM')
    with part('turret',(-.2,0,1.0)):
        box((-.2,0,1.28),(1.7,1.4,.44),'BODY',bev=.08); wedge((.7,0,1.28),(.8,1.3,.44),'BODY'); box((-.4,0,1.55),(1.0,.9,.12),'DARK',bev=.04)
        for s in(-1,1): box((-.2,s*.78,1.3),(1.3,.1,.42),'DARK',bev=.03)
        cyl((-.7,.4,1.68),.14,.14,'DARK',seg=14); box((-.7,.4,1.76),(.6,.06,.06),'STEEL'); hatch(-.6,-.35,1.62,.17)
        box((-.9,0,1.62),(.3,.5,.05),'TEAM'); box((-.2,-.8,1.3),(.7,.04,.24),'TEAM'); box((-.2,.8,1.3),(.7,.04,.24),'TEAM')
        with part('barrel',(.9,0,1.3)):
            for y in(-.3,.3):
                cyl((1.8,y,1.3),.1,1.9,'STEEL','X'); cyl((2.8,y,1.3),.15,.4,'DARK','X'); cyl((1.1,y,1.3),.16,.5,'DARK','X',r2=.13)
def arty():
    tracks3(2.4,.4,.5,.62,.21); box((0,0,.6),(2.2,1.1,.32),'BODY',bev=.04); box((-1.15,0,.65),(.12,1.0,.45),'DARK'); box((.9,0,.78),(.6,.9,.3),'BODY',bev=.04)
    for s in(-1,1): box((-1.18,s*.5,.4),(.5,.1,.1),'STEEL',rot=(0,0,s*10))
    antenna(.4,.45,.9,1.2)
    with part('turret',(-.3,0,.8)):
        box((-.35,0,1.12),(1.3,1.0,.7),'BODY',bev=.07); box((-.35,0,1.5),(1.1,.8,.06),'DARK'); box((-.7,0,1.55),(.3,.3,.04),'TEAM'); hatch(-.75,.25,1.55)
        for s in(-1,1): box((-.3,s*.52,1.1),(.8,.05,.4),'DARK')
        with part('barrel',(.35,0,1.2)):
            cyl((1.5,0,1.2),.13,2.2,'STEEL','X'); cyl((2.7,0,1.2),.19,.3,'DARK','X'); cyl((.6,0,1.2),.22,.5,'DARK','X'); cyl((.9,0,1.2),.18,.4,'STEEL','X')
def mlrs():
    for sx in(-.9,-.3,.3,.9):
        for sy in(-.52,.52): cyl((sx,sy,.32),.32,.26,'RUBBER','Y',16); cyl((sx,sy*1.1,.32),.14,.05,'STEEL','Y',10)
    box((0,0,.55),(2.7,1.0,.3),'BODY',bev=.04); box((1.1,0,.95),(.8,.95,.6),'BODY',bev=.06); box((1.35,0,1.05),(.08,.8,.3),'GLASS',rot=(0,-15,0))
    box((1.52,0,.8),(.1,.9,.3),'DARK'); box((-.25,0,.78),(1.6,.9,.12),'DARK')
    for y in(-.3,.3): sph((1.52,y,.72),.06,'LAMP')
    with part('turret',(-.35,0,.95)):
        box((-.35,0,.95),(.8,.9,.2),'DARK',bev=.03)
        with part('barrel',(-.8,0,1.05)):
            box((-.1,0,1.35),(1.9,.95,.9),'BODY',bev=.05,rot=(0,0,0))
            for i in range(3):
                for j in range(2): cyl((.1,-.25+j*.5,1.05+i*.28),.1,1.9,'STEEL','X'); cyl((1.0,-.25+j*.5,1.05+i*.28),.12,.08,'DARK','X')
            box((-.5,0,1.82),(.4,.4,.05),'TEAM')
def atgm():
    for sx in(-.7,0,.7):
        for sy in(-.46,.46): cyl((sx,sy,.3),.3,.24,'RUBBER','Y',16); cyl((sx,sy*1.1,.3),.13,.05,'STEEL','Y',10)
    box((0,0,.52),(2.3,.92,.28),'BODY',bev=.04); box((.9,0,.9),(.7,.88,.55),'BODY',bev=.06); box((1.2,0,1.0),(.08,.76,.28),'GLASS',rot=(0,-15,0)); box((-.3,0,.7),(1.1,.84,.1),'DARK')
    with part('turret',(-.35,0,.8)):
        cyl((-.35,0,.85),.3,.15,'STEEL',seg=16); box((-.35,0,1.2),(.5,.5,.6),'DARK',bev=.04); box((-.35,0,1.55),(.3,.3,.06),'TEAM')
        with part('barrel',(-.35,0,1.2)):
            box((.35,0,1.35),(1.3,.9,.55),'BODY',bev=.05)
            for i in range(2):
                for j in range(2): cyl((.5,-.22+j*.44,1.2+i*.28),.1,1.5,'DARK','X'); cyl((1.25,-.22+j*.44,1.2+i*.28),.09,.14,'WHITE','X'); cyl((1.34,-.22+j*.44,1.2+i*.28),.07,.08,'RED','X')
def missile_model(L=5.0,r=.22,at=(0,0,0)):
    x,y,z=at
    cyl((x+L/2,y,z),r,L,'WHITE','X',20); cyl((x+L+.5,y,z),r,1.0,'WHITE','X',20,r2=.01); box((x+L*.55,y,z),(.1,.05,.05),'DARK'); 
    cyl((x+L*.72,y,z),r*1.03,.3,'RED','X',20); cyl((x+L*.08,y,z),r*1.02,.5,'DARK','X',20)
    for k in range(4):
        a=k*math.pi/2; box((x+.3,y+math.cos(a)*r*1.5,z+math.sin(a)*r*1.5),(.7,.04 if k%2==0 else .5,.5 if k%2==0 else .04),'DARK')
def bml():  # ballistic missile launcher
    for sx in(-1.4,-.7,.2,.9):
        for sy in(-.55,.55): cyl((sx,sy,.35),.35,.28,'RUBBER','Y',18); cyl((sx,sy*1.1,.35),.15,.05,'STEEL','Y',10)
    box((0,0,.62),(3.4,1.1,.3),'BODY',bev=.05); box((1.4,0,1.1),(1.0,1.05,.75),'BODY',bev=.07); box((1.75,0,1.25),(.08,.9,.36),'GLASS',rot=(0,-15,0))
    box((1.95,0,.85),(.12,1.0,.3),'DARK'); box((-.1,0,.82),(1.8,1.0,.12),'DARK')
    for y in(-.4,.4): sph((1.95,y,.85),.07,'LAMP')
    for s in(-1,1): box((-1.2,s*.62,.42),(.7,.12,.1),'STEEL')
    with part('turret',(-1.2,0,.9)):
        box((-.6,0,.9),(1.2,1.0,.16),'DARK',bev=.03); box((-.6,0,1.0),(.9,.9,.06),'TEAM')
        with part('barrel',(-1.2,0,1.05)):
            box((.8,0,1.2),(4.5,.62,.28),'STEEL',bev=.03)
            missile_model(4.0,.24,(-.9,0,1.5)); 
def repair():
    for sx in(-.7,0,.7):
        for sy in(-.46,.46): cyl((sx,sy,.3),.3,.24,'RUBBER','Y',16); cyl((sx,sy*1.1,.3),.13,.05,'STEEL','Y',10)
    box((0,0,.52),(2.3,.92,.28),'WHITE',bev=.04); box((.85,0,.95),(.75,.9,.62),'WHITE',bev=.06); box((1.2,0,1.05),(.08,.78,.3),'GLASS',rot=(0,-15,0))
    box((-.4,0,.86),(1.1,.84,.5),'WHITE',bev=.05); box((-.4,.43,.9),(.5,.02,.06),'RED'); box((-.4,.43,.9),(.06,.02,.3),'RED')
    box((.9,0,1.3),(.7,.7,.06),'TEAM'); sph((.9,0,1.36),.07,'LAMPR')
    with part('turret',(-.3,0,1.15)):
        cyl((-.3,0,1.15),.2,.14,'DARK',seg=14)
        with part('barrel',(-.3,0,1.25)):
            box((.25,0,1.6),(1.1,.1,.1),'STEEL'); box((.85,0,1.6),(.1,.4,.1),'DARK'); box((.1,0,1.4),(.1,.1,.5),'STEEL'); sph((.88,0,1.62),.1,'MED')
def colossus():
    tracks3(4.0,.8,.85,1.2,.4,n=7); box((0,0,.95),(3.9,2.6,.7),'BODY',bev=.08); wedge((2.1,0,1.1),(1.1,2.5,.7),'BODY')
    for s in(-1,1):
        box((0,s*1.4,1.15),(3.6,.16,.6),'DARK',bev=.03)
        for i in range(8): box((-1.4+i*.4,s*1.5,1.15),(.3,.06,.5),'BODY',bev=.02)
    for k in range(7): box((-1.9,-1.15+k*.38,1.7),(.1,.14,.6),'DARK',rot=(0,-15,0))
    box((-.9,0,1.4),(1.8,2.0,.5),'BODY',bev=.08)
    with part('turret',(-.2,0,1.5)):
        sph((-.2,0,2.0),1.05,'BODY',(1.15,1,.62),24); box((.3,0,2.15),(1.0,1.0,.4),'BODY',bev=.07); box((-.9,0,2.4),(.5,.9,.08),'TEAM')
        for s in(-1,1): box((-.3,s*.9,1.9),(.9,.1,.5),'DARK'); cyl((-.9,s*.6,2.55),.2,.3,'DARK',seg=12); box((-.9,s*.6,2.8),(.12,.12,.4),'FLAG')
        cyl((-.4,.0,2.45),.18,.1,'DARK',seg=14); hatch(-.3,.0,2.5,.2)
        with part('barrel',(.8,0,2.15)):
            for y in(-.34,.34):
                cyl((1.9,y,2.15),.12,2.2,'STEEL','X'); cyl((3.0,y,2.15),.18,.44,'DARK','X'); cyl((1.2,y,2.15),.2,.6,'DARK','X',r2=.15)
            cyl((1.5,-1.0,1.3),.1,1.4,'DARK','X'); cyl((2.2,-1.0,1.3),.15,.2,'GLOW','X')
# ---------------- bunkers / turrets / new buildings ----------------
def bunker_base():
    box((0,0,.04),(2.1,2.1,.08),'SAND',bev=.03); box((0,0,.42),(1.6,1.6,.68),'CONC',bev=.12); box((0,0,.8),(1.7,1.7,.12),'CONC',bev=.05)
    for s in(-1,1): box((0,s*.81,.5),(.8,.04,.2),'DARK'); box((.81,s*.3,.5),(.04,.4,.2),'DARK')
    M._sandbags(2.0,.3,0,-1.0); box((-.85,-.95,.1),(.4,.3,.2),'SAND',bev=.06); box((0,0,.88),(.9,.9,.04),'TEAM')
def mg_turret():
    with part('turret',(0,0,.5)):
        cyl((0,0,.42),.3,.2,'BODY',seg=18); box((0,0,.62),(.5,.42,.22),'BODY',bev=.05); box((-.28,0,.64),(.12,.3,.16),'DARK')
        with part('barrel',(.2,0,.62)):
            for y in(-.08,.08): cyl((.62,y,.64),.04,.9,'STEEL','X'); cyl((1.1,y,.64),.06,.12,'DARK','X')
def at_turret():
    with part('turret',(0,0,.5)):
        cyl((0,0,.42),.36,.2,'BODY',seg=18); box((-.05,0,.68),(.85,.62,.3),'BODY',bev=.06); box((-.45,0,.7),(.16,.5,.2),'DARK'); box((-.1,0,.86),(.5,.3,.04),'TEAM')
        with part('barrel',(.4,0,.7)):
            cyl((1.05,0,.7),.08,1.3,'STEEL','X'); cyl((1.7,0,.7),.12,.24,'DARK','X'); cyl((.5,0,.7),.14,.3,'DARK','X')
def rkt():  # rocket battery building
    box((0,0,.05),(2.3,2.3,.1),'CONC',bev=.03); box((0,0,.3),(1.9,1.9,.5),'CONC',bev=.1); box((0,0,.58),(1.5,1.5,.08),'DARK'); box((0,-1.0,.15),(1.6,.3,.3),'SAND',bev=.1)
    box((.7,-.7,.7),(.16,.16,.3),'WARN'); box((-.75,.75,.85),(.5,.5,.5),'BODY',bev=.05); sph((-.75,.75,1.2),.12,'LAMPR')
    with part('turret',(0,0,.7)):
        cyl((0,0,.7),.52,.18,'STEEL',seg=20); box((0,0,.95),(.9,1.0,.34),'BODY',bev=.05); box((-.3,0,1.18),(.3,.3,.04),'TEAM')
        with part('barrel',(0,0,1.05)):
            box((.5,0,1.15),(1.3,1.1,.8),'BODY',bev=.06)
            for i in range(2):
                for j in range(3): cyl((.65,-.34+j*.34,1.0+i*.34),.1,1.3,'DARK','X'); cyl((1.3,-.34+j*.34,1.0+i*.34),.12,.06,'STEEL','X'); cyl((1.34,-.34+j*.34,1.0+i*.34),.08,.06,'WHITE','X')
def lab():
    box((0,0,.06),(3,3,.12),'CONC',bev=.03); box((0,.25,.7),(2.6,2.1,1.2),'WHITE',bev=.05); box((0,.25,1.32),(2.7,2.2,.1),'DARK')
    box((0,-.82,.7),(2.3,.06,.9),'GLASS'); box((0,-.84,.2),(.8,.1,.4),'DARK')
    for x in(-.9,.9): box((x,-.84,.7),(.05,.06,.9),'STEEL')
    sph((-.55,.4,1.45),.7,'GLASS',(1,1,.72),26); cyl((-.55,.4,1.35),.72,.1,'STEEL',seg=26)
    box((.7,-.3,1.5),(.9,.9,.4),'TEAM',bev=.04)
    for x in(.65,1.0): cyl((x,.9,1.1),.28,1.6,'STEEL',seg=16); cyl((x,.9,1.92),.3,.06,'DARK',seg=16)
    box((-1.35,-.84,1.25),(.04,.5,.5),'WHITE'); box((-1.35,-.88,1.25),(.04,.1,.4),'MED'); box((-1.35,-.88,1.25),(.04,.4,.1),'MED')
    M._sandbags(1.8,.3,.4,-1.35)
    with part('dish',(.7,-.3,1.7)):
        cyl((.7,-.3,1.85),.03,.4,'STEEL',seg=8); box((.7,-.3,2.1),(.7,.06,.3),'STEEL'); sph((1.0,-.3,2.1),.07,'LAMPR')
def hq_extra():
    with part('dish',(-.7,.4,2.6)):
        cyl((-.7,.4,2.8),.04,.4,'STEEL',seg=8); box((-.7,.4,3.1),(1.0,.08,.4),'STEEL')
def tech_dish():
    pass
def gen_fans():
    for x in(-.45,.45):
        with part('fan',(x,.1,1.72)):
            for k in range(4):
                a=k*math.pi/2; box((x+math.cos(a)*.17,.1+math.sin(a)*.17,1.74),(.34 if k%2==0 else .09,.09 if k%2==0 else .34,.02),'DARK')
            cyl((x,.1,1.74),.05,.06,'STEEL',seg=10)
def hq_full(): M.hq(); hq_extra()
def gen_full(): M.gen(); gen_fans()
def cpost_full():
    M.cpost()
    with part('dish',(-.7,.5,1.6)):
        cyl((-.7,.5,1.8),.03,.4,'STEEL',seg=8); box((-.7,.5,2.05),(.7,.06,.25),'STEEL')
def tech_full():
    M.tech()
    with part('dish',(.8,.2,2.2)):
        sph((.8,.2,2.25),.35,'STEEL',(1,.2,.9),14)
def wreck_tank():
    box((0,0,.3),(2.0,1.0,.42),'DARK',bev=.05,rot=(0,0,14)); box((-.1,0,.62),(1.0,.8,.3),'DARK',bev=.05,rot=(5,0,14)); cyl((.9,.2,.65),.07,1.1,'DARK','X',8)
    box((0,0,.28),(2.1,1.1,.1),'ROCK',bev=.02)
REG={ # name: fn
 'rifleman':lambda:soldier('rifle'),'rocketeer':lambda:soldier('rocket'),'medic':lambda:soldier('medic'),
 'jeep':jeep,'ltank':ltank,'mbt':mbt,'tempest':tempest,'titan':titan,'arty':arty,'mlrs':mlrs,'atgm':atgm,'bml':bml,'repair':repair,'colossus':colossus,
 'missile':lambda:missile_model(4.0,.22,(0,0,0)),
 'hq':hq_full,'cpost':cpost_full,'gen':gen_full,'barracks':M.barracks,'lfac':M.lfac,'hfac':M.hfac,'afac':M.afac,'tech':tech_full,'lab':lab,
 'bunker':bunker_base,'mg_turret':mg_turret,'at_turret':at_turret,'rkt':rkt,
 'pine':lambda:M.tree_pine(),'pine2':lambda:M.tree_pine(3.4,1.2),'oak':lambda:M.tree_oak(),'oak2':lambda:M.tree_oak(2.8,1.25),'bush':M.bush,
 'rock1':lambda:M.rock(1.0,1),'rock2':lambda:M.rock(1.8,2),'rock3':lambda:M.rock(.6,3),'rubble3':lambda:M.rubble(3),'rubble2':lambda:M.rubble(2),'wreck':wreck_tank,
}
def finalize():
    s=bpy.context.scene; bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    meshes=[o for o in s.objects if o.type=='MESH' and not o.hide_render]
    for o in [o for o in s.objects if o.type=='MESH' and o.hide_render]: bpy.data.objects.remove(o)
    for o in meshes:
        if o.modifiers:
            me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
    info={}
    for o in meshes:
        mw=o.matrix_world.copy(); par=o.parent; o.parent=None; o.matrix_world=mw; info[o]=par
    groups={}
    for o,par in info.items():
        mn=o.data.materials[0].name if o.data.materials else 'DARK'; groups.setdefault((par.name if par else 'hull',mn),[]).append(o)
    for (pn,mn),objs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active=objs[0]
        if len(objs)>1: bpy.ops.object.join()
        j=bpy.context.view_layer.objects.active; j.name=f'{pn}__{mn}'
        par=bpy.data.objects.get(pn) if pn!='hull' else None
        if par: j.parent=par; j.matrix_parent_inverse=par.matrix_world.inverted()
def export(name,outdir):
    reset(); std_mats(tex=False); REG[name](); finalize()
    path=os.path.join(outdir,name+'.glb')
    bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=False,export_apply=False,export_yup=True,export_cameras=False,export_lights=False)
    return os.path.getsize(path)
if __name__=='__main__':
    out=sys.argv[2]; os.makedirs(out,exist_ok=True)
    for n in (sys.argv[1].split(',') if sys.argv[1]!='all' else list(REG)):
        try: print(n,export(n,out),'bytes',flush=True)
        except Exception as e:
            import traceback; traceback.print_exc(); print('FAILED',n,flush=True)
