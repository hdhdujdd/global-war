# Blender helper library: scene, materials, primitives, sprite rendering
import bpy, bmesh, math, os, sys
from mathutils import Vector
MATS={}
PX=48            # pixels per Blender unit (1 tile)
ELEV=55          # camera elevation in degrees
TZ=0.5           # camera target height
def reset():
    MATS.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.render.engine='CYCLES'; s.cycles.device='CPU'
    s.cycles.use_denoising=True
    try: s.cycles.denoiser='OPENIMAGEDENOISE'
    except: pass
    s.render.film_transparent=True
    s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Medium High Contrast'
    except: pass
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.render.threads=1
    return s
def mat(name,col,metal=0.0,rough=0.6,emit=None):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(col[0],col[1],col[2],1)
    b.inputs['Metallic'].default_value=metal; b.inputs['Roughness'].default_value=rough
    if emit:
        b.inputs['Emission Color'].default_value=(emit[0],emit[1],emit[2],1); b.inputs['Emission Strength'].default_value=emit[3]
    MATS[name]=m; return m
def _tex(m,lo,hi,scale,bump,kind='noise',rough_var=0.0):
    nt=m.node_tree; b=nt.nodes['Principled BSDF']
    tc=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=.6
    nt.links.new(tc.outputs['Object'],n.inputs['Vector'])
    cr=nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.25; cr.color_ramp.elements[1].position=.75
    base=b.inputs['Base Color'].default_value
    cr.color_ramp.elements[0].color=(base[0]*lo,base[1]*lo,base[2]*lo,1); cr.color_ramp.elements[1].color=(base[0]*hi,base[1]*hi,base[2]*hi,1)
    nt.links.new(n.outputs['Fac'],cr.inputs['Fac']); nt.links.new(cr.outputs['Color'],b.inputs['Base Color'])
    bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.02
    nt.links.new(n.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    if rough_var:
        rr=nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value=max(0,b.inputs['Roughness'].default_value-rough_var); rr.inputs['To Max'].default_value=min(1,b.inputs['Roughness'].default_value+rough_var)
        nt.links.new(n.outputs['Fac'],rr.inputs['Value']); nt.links.new(rr.outputs['Result'],b.inputs['Roughness'])
def _tracks_tex(m):
    nt=m.node_tree; b=nt.nodes['Principled BSDF']; tc=nt.nodes.new('ShaderNodeTexCoord'); w=nt.nodes.new('ShaderNodeTexWave')
    w.wave_type='BANDS'; w.bands_direction='X'; w.inputs['Scale'].default_value=22; w.inputs['Distortion'].default_value=.4
    nt.links.new(tc.outputs['Object'],w.inputs['Vector']); bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.9; bp.inputs['Distance'].default_value=.03
    nt.links.new(w.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
def std_mats(tex=True):
    mat('TEAM',(.5,.5,.5),0.1,.5)      # recoloured per team
    mat('BODY',(.5,.5,.5),0.2,.55)     # recoloured per faction
    mat('DARK',(.06,.065,.07),0.3,.7)
    mat('STEEL',(.3,.31,.33),0.8,.45)
    mat('RUBBER',(.025,.025,.028),0.0,.9)
    mat('CONC',(.52,.5,.46),0.0,.9)
    mat('SAND',(.55,.46,.3),0.0,1.0)
    mat('GLASS',(.12,.22,.3),0.0,.1)
    mat('SKIN',(.72,.52,.4),0.0,.7)
    mat('LEAF',(.1,.3,.08),0.0,.9)
    mat('LEAF2',(.18,.36,.1),0.0,.9)
    mat('BARK',(.16,.1,.06),0.0,.95)
    mat('ROCK',(.34,.32,.3),0.0,.95)
    mat('ROCK2',(.45,.42,.37),0.0,.95)
    mat('GLOW',(.9,.6,.2),0,.5,emit=(1,.5,.1,6))
    mat('LAMP',(.3,.6,1),0,.5,emit=(.3,.6,1,3))
    mat('WARN',(.8,.65,.1),0.0,.6)
    mat('FLAG',(.8,.1,.1),0,.8)
    if not tex:
        for n in('TEAM','BODY'): MATS[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(1,1,1,1)
        for n,c,m,r,e in(('WHITE',(.85,.86,.88),0,.5,None),('RED',(.7,.05,.04),0,.6,None),('MED',(.1,.8,.3),0,.4,(.1,.9,.3,2.5)),('LAMPR',(1,.2,.1),0,.4,(1,.2,.1,3)),('BLUEGLOW',(.3,.6,1),0,.3,(.3,.6,1,5))): mat(n,c,m,r,emit=e)
        return
    for n,lo,hi,sc,bp,rv in(('BODY',.7,1.15,14,.25,.25),('DARK',.7,1.3,20,.2,.2),('STEEL',.75,1.15,25,.1,.2),('CONC',.6,1.2,10,.5,.1),('SAND',.7,1.2,18,.6,0),('ROCK',.6,1.3,6,.9,0),('ROCK2',.65,1.25,7,.9,0),('LEAF',.6,1.4,22,.3,0),('LEAF2',.6,1.4,22,.3,0),('BARK',.6,1.3,30,.8,0),('TEAM',.8,1.1,16,.15,.15)):
        _tex(MATS[n],lo,hi,sc,bp,rough_var=rv)
    _tracks_tex(MATS['RUBBER'])
def _obj(bm,name,m,loc,rot=(0,0,0),bev=0.0,smooth=False):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    o.location=loc; o.rotation_euler=[math.radians(a) for a in rot]
    o.data.materials.append(MATS[m] if isinstance(m,str) else m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    if bev>0:
        md=o.modifiers.new('b','BEVEL'); md.width=bev; md.segments=2; md.limit_method='ANGLE'
    return o
def box(loc,dim,m,rot=(0,0,0),bev=.02):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1.0)
    for v in bm.verts: v.co.x*=dim[0]; v.co.y*=dim[1]; v.co.z*=dim[2]
    return _obj(bm,'box',m,loc,rot,bev)
def cyl(loc,r,h,m,axis='Z',seg=24,r2=None,bev=0.0):
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=(r if r2 is None else r2),depth=h)
    rot={'Z':(0,0,0),'X':(0,90,0),'Y':(90,0,0)}[axis]
    return _obj(bm,'cyl',m,loc,rot,bev,smooth=True)
def sph(loc,r,m,sc=(1,1,1),seg=20):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=max(8,seg//2),radius=r)
    for v in bm.verts: v.co.x*=sc[0]; v.co.y*=sc[1]; v.co.z*=sc[2]
    return _obj(bm,'sph',m,loc,smooth=True)
def wedge(loc,dim,m,rot=(0,0,0)):
    # box whose top slopes down toward +X (glacis / hood)
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1.0)
    for v in bm.verts:
        v.co.x*=dim[0]; v.co.y*=dim[1]; v.co.z*=dim[2]
        if v.co.x>0 and v.co.z>0: v.co.z-=dim[2]*.7
    return _obj(bm,'wedge',m,loc,rot,.015)
def scene_setup(frame_px):
    s=bpy.context.scene
    s.render.resolution_x=s.render.resolution_y=frame_px; s.render.resolution_percentage=100
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=frame_px/PX
    co=bpy.data.objects.new('c',cam); s.collection.objects.link(co); s.camera=co
    pitch=90-ELEV; co.rotation_euler=(math.radians(pitch),0,0)
    d=Vector((0,math.sin(math.radians(pitch)),-math.cos(math.radians(pitch))))
    co.location=Vector((0,0,TZ))-d*30; cam.clip_end=100
    sun=bpy.data.lights.new('s','SUN'); sun.energy=4.2; sun.angle=math.radians(6); sun.color=(1,.95,.86)
    so=bpy.data.objects.new('s',sun); s.collection.objects.link(so); so.rotation_euler=(math.radians(52),0,math.radians(-135))
    f=bpy.data.lights.new('f','SUN'); f.energy=.9; f.color=(.7,.8,1); f.angle=math.radians(40)
    fo=bpy.data.objects.new('f',f); s.collection.objects.link(fo); fo.rotation_euler=(math.radians(60),0,math.radians(40))
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    bg=w.node_tree.nodes['Background']; bg.inputs['Color'].default_value=(.55,.62,.72,1); bg.inputs['Strength'].default_value=.55
    g=bpy.data.meshes.new('g'); bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=1,y_segments=1,size=40); bm.to_mesh(g)
    go=bpy.data.objects.new('ground',g); s.collection.objects.link(go); go.is_shadow_catcher=True
def anchor(frame_px):
    return (frame_px/2, frame_px/2+TZ*math.sin(math.radians(90-ELEV))*PX*0+ TZ*math.cos(math.radians(ELEV))*PX)
def group_root():
    r=bpy.data.objects.new('root',None); bpy.context.scene.collection.objects.link(r)
    for o in list(bpy.context.scene.objects):
        if o.type=='MESH' and o.name!='ground' and o.parent is None: o.parent=r
    return r
def render_to(path,samples=20):
    s=bpy.context.scene; s.cycles.samples=samples; s.render.filepath=path
    bpy.ops.render.render(write_still=True)
def mask_mode(on):
    vs=bpy.context.scene.view_settings
    if on: vs.view_transform='Standard'; vs.look='None'
    else:
        vs.view_transform='AgX'
        try: vs.look='AgX - Medium High Contrast'
        except: pass
    # swap materials: TEAM->red emission, BODY->green emission, rest black emission
    for o in bpy.context.scene.objects:
        if o.type!='MESH' or o.name=='ground': continue
        if on:
            o['_orig']=[m.name for m in o.data.materials]
            for i,sl in enumerate(o.material_slots):
                n=sl.material.name
                col=(1,0,0) if n=='TEAM' else (0,1,0) if n=='BODY' else (0,0,0)
                key='MASK_'+('R' if n=='TEAM' else 'G' if n=='BODY' else 'K')
                if key not in MATS:
                    m=bpy.data.materials.new(key); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
                    e=nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value=(*col,1); e.inputs['Strength'].default_value=1
                    out=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0],out.inputs[0]); MATS[key]=m
                sl.material=MATS[key]
        elif '_orig' in o:
            for sl,n in zip(o.material_slots,o['_orig']): sl.material=bpy.data.materials[n]
