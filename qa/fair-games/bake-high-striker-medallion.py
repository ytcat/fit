"""Bake the sculpted, alpha-overlay High Striker control face.
Use headless Blender: GOTR_MEDALLION_OUT=/abs/path.png blender -b -t 2
--python-exit-code 1 --python qa/fair-games/bake-high-striker-medallion.py
Convert PNG to a 192px alpha WebP. The moving gauge is a separate game SVG.
"""
import math
import os
from pathlib import Path

import bpy
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def rgb(s):
    v=[int(s[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4 for x in v)
def mat(name,color,metal,rough):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb(color),1)
    p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    return m
steel=mat('Blued forged steel','202b2d',.68,.37)
ink=mat('Inset black-green vitreous enamel','172126',.37,.30)
mid=mat('Patinated bronze hardware','79502c',.68,.33)
brass=mat('Raised brass alloy','b8814d',.70,.24)
cream=mat('Warm engraved and raised gold','fce2a5',.56,.25)
oxblood=mat('Oxblood enamel hammer','793b35',.47,.25)
trim=mat('Quenched hammer end','353e41',.63,.32)

def finish(o,m,bevel):
    o.data.materials.append(m)
    if bevel:
        mod=o.modifiers.new('Cast edge','BEVEL');mod.width=bevel;mod.segments=3
        mod=o.modifiers.new('Flat plate normal','WEIGHTED_NORMAL');mod.keep_sharp=True
    for face in o.data.polygons: face.use_smooth=True
    return o
def cylinder(name,r,h,z,m,x=0,y=0,bevel=.025):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=h,location=(x,y,z))
    o=bpy.context.object;o.name=name
    return finish(o,m,bevel)
def torus(name,r,w,z,m):
    bpy.ops.mesh.primitive_torus_add(major_segments=112,minor_segments=12,major_radius=r,minor_radius=w,location=(0,0,z))
    o=bpy.context.object;o.name=name
    return finish(o,m,0)
def box(name,loc,size,m,bev=.018,angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=name;o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.z=angle
    return finish(o,m,bev)
cylinder('Heavy outer cut drum',1.015,.202,.02,steel)
cylinder('Stepped bronze bezel',.989,.103,.136,mid)
torus('Bright edge of bezel',.956,.031,.203,brass)
cylinder('Sunken machined gauge track',.899,.044,.184,steel)
torus('Inner brass collar',.770,.027,.220,brass)
cylinder('Black enamel centre',.747,.060,.207,ink)
torus('Engraved fine gold wire',.691,.009,.242,brass)
for n in range(24):
    a=n*math.tau/24
    R=.900
    box('Indexed scale', (math.cos(a)*R,math.sin(a)*R,.204),(.042 if n%3==0 else .022,.011,.009),brass if n%3==0 else mid,.002,a)
for n in range(4):
    a=math.pi/4+n*math.pi/2;x,y=math.cos(a)*.942,math.sin(a)*.942
    cylinder('Flush steel drive screw',.044,.029,.231,cream,x,y,.005)
    box('Screw slot',(x,y,.248),(.051,.012,.005),steel,.002,a+.34)

# Embossed die: unmistakable straight two-ended mallet, not the glove on
# the boxing booth. Side strike sparks and a ground pin attend the icon.
tilt=-.60
def icon(q):
    x,y,z=q;c=math.cos(tilt);s=math.sin(tilt)
    return (x*c-y*s,x*s+y*c,z)
def die(n,x,y,z,size,m,bev=.021):
    return box(n,icon((x,y,z)),size,m,bev,tilt)
die('Forged hammer handle',.004,-.065,.296,(.114,.748,.083),cream,.031)
die('Oxblood leather grip',.004,-.330,.347,(.153,.260,.072),oxblood,.029)
for y in [-.414,-.370,-.326,-.282]:
    die('Handle stitching ridge',.004,y,.385,(.101,.012,.011),brass,.003)
die('Red machined hammer barrel',.004,.236,.304,(.583,.22,.11),oxblood,.049)
for x in (-.288,.296):
    die('Engraved flash collar',x,.236,.358,(.069,.272,.100),cream,.02)
for x in (-.336,.344):
    die('Distinct dark striking face',x,.236,.352,(.047,.237,.088),trim,.02)
    die('Raised brass face edge',x,.235,.398,(.031,.164,.013),brass,.007)
def bar(a,b,width,m):
    x,y=a;u,v=b
    return box('Cast impact ray',((x+u)*.5,(y+v)*.5,.269),(math.hypot(u-x,v-y),width,.024),m,.008,math.atan2(v-y,u-x))
bar((.27,.43),(.38,.56),.026,cream)
bar((.45,.35),(.58,.401),.026,cream)
bar((.467,.226),(.590,.219),.026,cream)
bar((-.35,-.30),(-.44,-.38),.022,brass)
bar((-.26,-.39),(-.26,-.505),.022,brass)

def aim(o,target):
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def light(n,pos,energy,size,color):
    data=bpy.data.lights.new(n,'AREA');data.energy=energy;data.shape='DISK';data.size=size;data.color=color
    o=bpy.data.objects.new(n,data);bpy.context.collection.objects.link(o);o.location=pos;aim(o,(0,0,.17))
light('Warm large key',(-3,4,5),590,5.2,(1,.86,.66))
light('Blue steel far rim',(3,-.8,3.2),220,3.0,(.68,.83,1))
light('Soft silk on the emboss',(0,-2.6,5),230,3.25,(1,.93,.78))
camera=bpy.data.cameras.new('Orthographic face bake');cam=bpy.data.objects.new('Orthographic face bake',camera)
bpy.context.collection.objects.link(cam);cam.location=(0,0,6);aim(cam,(0,0,0));camera.type='ORTHO';camera.ortho_scale=2.30
sc=bpy.context.scene;sc.camera=cam
world=bpy.data.worlds.new('Muted booth ambience');world.use_nodes=True;world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.21;sc.world=world
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=96;sc.cycles.use_denoising=False
sc.view_settings.view_transform='AgX'
sc.render.resolution_x=sc.render.resolution_y=192;sc.render.resolution_percentage=100;sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.render.filepath=str(Path(os.environ['GOTR_MEDALLION_OUT']).resolve())
if os.getenv('GOTR_MEDALLION_BLEND'):bpy.ops.wm.save_as_mainfile(filepath=os.environ['GOTR_MEDALLION_BLEND'])
bpy.ops.render.render(write_still=True)
