import sys,os,time,json,math
from bl_lib import *
import models
names=sys.argv[1].split(','); outdir=sys.argv[2]; samples=int(sys.argv[3]) if len(sys.argv)>3 else 20
os.makedirs(outdir,exist_ok=True)
for name in names:
    t0=time.time()
    fn,frame,dirs=models.REG[name]
    reset(); std_mats(); scene_setup(frame); fn(); root=group_root()
    scn=bpy.context.scene
    only=os.environ.get('DIRS'); ks=[int(a) for a in only.split(',')] if only else range(dirs)
    for k in ks:
        root.rotation_euler=(0,0,-math.radians(k*45))
        bpy.data.objects['ground'].hide_render=False; mask_mode(False)
        render_to(f'{outdir}/{name}_{k}.png',samples)
        # mask pass
        mask_mode(True); bpy.data.objects['ground'].hide_render=True
        scn.cycles.use_denoising=False
        render_to(f'{outdir}/{name}_{k}_m.png',4); scn.cycles.use_denoising=True
    json.dump({'frame':frame,'dirs':dirs,'ax':frame/2,'ay':frame/2+TZ*math.cos(math.radians(ELEV))*PX},open(f'{outdir}/{name}.json','w'))
    print(name,'done',round(time.time()-t0,1),'s',flush=True)
