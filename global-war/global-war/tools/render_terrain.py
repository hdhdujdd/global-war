import sys,math,os
from bl_lib import *
# ground texture swatches: top-down ortho, procedural shaders -> 1024px (21.3 tiles)
SPEC={
 'grass':  dict(cols=[(.10,.20,.05),(.19,.33,.09),(.30,.42,.13)],ns=3.0,fs=70,bump=.9,vor=0),
 'jungle': dict(cols=[(.05,.12,.04),(.10,.21,.06),(.19,.27,.09)],ns=4.0,fs=90,bump=1.2,vor=0),
 'dirt':   dict(cols=[(.20,.14,.08),(.33,.24,.14),(.42,.32,.20)],ns=3.5,fs=60,bump=1.1,vor=45),
 'rock':   dict(cols=[(.17,.16,.15),(.31,.29,.27),(.44,.42,.38)],ns=2.5,fs=18,bump=2.4,vor=9),
 'sand':   dict(cols=[(.46,.38,.24),(.62,.53,.35),(.72,.64,.45)],ns=2.0,fs=40,bump=.5,vor=0),
}
def build(name):
    sp=SPEC[name]; reset(); s=bpy.context.scene; s.cycles.samples=18
    scene_setup(1024); 
    cam=s.camera; cam.rotation_euler=(0,0,0); cam.location=(0,0,30); cam.data.ortho_scale=1024/PX
    bpy.data.objects['ground'].is_shadow_catcher=False; s.render.film_transparent=False
    bpy.data.objects['ground'].scale=(1.0,1.0,1.0)
    m=bpy.data.materials.new('g'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.95
    tc=nt.nodes.new('ShaderNodeTexCoord')
    def noise(sc,det=10,rough=.62):
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=sc; n.inputs['Detail'].default_value=det; n.inputs['Roughness'].default_value=rough
        nt.links.new(tc.outputs['Object'],n.inputs['Vector']); return n
    big=noise(sp['ns']*.35,6); mid=noise(sp['ns'],8); fine=noise(sp['fs'],4)
    mix=nt.nodes.new('ShaderNodeMath'); mix.operation='ADD'; nt.links.new(big.outputs['Fac'],mix.inputs[0]); nt.links.new(mid.outputs['Fac'],mix.inputs[1])
    mix2=nt.nodes.new('ShaderNodeMath'); mix2.operation='MULTIPLY'; mix2.inputs[1].default_value=.5; nt.links.new(mix.outputs[0],mix2.inputs[0])
    cr=nt.nodes.new('ShaderNodeValToRGB'); e=cr.color_ramp
    e.elements[0].position=.3; e.elements[1].position=.7
    e.elements[0].color=(*sp['cols'][0],1); e.elements[1].color=(*sp['cols'][2],1); mid_e=e.elements.new(.5); mid_e.color=(*sp['cols'][1],1)
    nt.links.new(mix2.outputs[0],cr.inputs['Fac'])
    # fine speckle darkens/lightens
    fm=nt.nodes.new('ShaderNodeMix'); fm.data_type='RGBA'; fm.blend_type='MULTIPLY'; fm.inputs['Factor'].default_value=.55
    fr=nt.nodes.new('ShaderNodeValToRGB'); fr.color_ramp.elements[0].color=(.55,.55,.55,1); fr.color_ramp.elements[1].color=(1.25,1.25,1.25,1)
    nt.links.new(fine.outputs['Fac'],fr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'],fm.inputs[6]); nt.links.new(fr.outputs['Color'],fm.inputs[7])
    hsrc=fine.outputs['Fac']
    if sp['vor']:
        v=nt.nodes.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=sp['vor']; v.feature='DISTANCE_TO_EDGE' if name=='rock' else 'F1'
        nt.links.new(tc.outputs['Object'],v.inputs['Vector'])
        add=nt.nodes.new('ShaderNodeMath'); add.operation='ADD'; nt.links.new(fine.outputs['Fac'],add.inputs[0]); nt.links.new(v.outputs[0],add.inputs[1]); hsrc=add.outputs[0]
        if name=='rock':
            dk=nt.nodes.new('ShaderNodeMix'); dk.data_type='RGBA'; dk.blend_type='MULTIPLY'; dk.inputs['Factor'].default_value=1
            rr=nt.nodes.new('ShaderNodeValToRGB'); rr.color_ramp.elements[0].position=.0; rr.color_ramp.elements[0].color=(.25,.25,.25,1); rr.color_ramp.elements[1].position=.06; rr.color_ramp.elements[1].color=(1,1,1,1)
            nt.links.new(v.outputs[0],rr.inputs['Fac']); nt.links.new(fm.outputs[2],dk.inputs[6]); nt.links.new(rr.outputs['Color'],dk.inputs[7]); fm=dk
    bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=sp['bump']; bp.inputs['Distance'].default_value=.05
    nt.links.new(hsrc,bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    nt.links.new(fm.outputs[2],b.inputs['Base Color'])
    g=bpy.data.objects['ground']; g.data.materials.append(m)
    return s
for name in sys.argv[1].split(','):
    s=build(name); render_to(f'out/terrain_{name}.png',18); print(name,'done',flush=True)
