"""Render lightweight HUD keycap art in Blender 4.3; no runtime Blender dependency.

blender -b -t 4 -P scripts/authoring/fight-controller-blender.py -- /tmp/gotr-controller
Output: eight transparent PNG renders and the editable .blend. Convert PNGs
to RGBA WebP (quality 89, exact alpha) for assets/controls/fight; text/icons remain native HTML.
"""
import bpy, math, os, sys
from mathutils import Vector

dest=sys.argv[sys.argv.index('--')+1]
os.makedirs(dest,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=80
s.cycles.use_denoising=False
s.render.resolution_x=s.render.resolution_y=168
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Soft graphite studio')
s.world.use_nodes=True
bg=s.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.20,.24,.30,1)
bg.inputs[1].default_value=.28

def orient(o,point):
    o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.camera_add(location=(0,-1.58,9))
s.camera=bpy.context.object
s.camera.name='Face camera • subtle edge depth'
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.25
orient(s.camera,(0,0,.09))

def light(name,where,watts,color,size):
    d=bpy.data.lights.new(name,'AREA')
    d.energy=watts; d.color=color; d.shape='DISK'; d.size=size
    o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=where
    orient(o,(0,0,.08))
light('Warm upper-left key',(-3,3,5),460,(1,.91,.80),3.2)
light('Tall cold rim',(3,1.1,4),280,(.67,.85,1),2.3)
light('Bottom bounce',(-1.1,-3,2.2),105,(.62,.75,1),3)

def mat(name,rgb,roughness,metal=0,coat=.22,texture=False):
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True
    n=m.node_tree.nodes; l=m.node_tree.links; p=n.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=roughness
    p.inputs['Coat Weight'].default_value=coat
    p.inputs['Coat Roughness'].default_value=.30
    if texture:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=142;t.inputs['Detail'].default_value=1.0
        b=n.new('ShaderNodeBump');b.inputs['Strength'].default_value=.10;b.inputs['Distance'].default_value=.014
        l.new(t.outputs['Fac'],b.inputs['Height']);l.new(b.outputs['Normal'],p.inputs['Normal'])
    return m

rubber=mat('Black elastomer base',(.025,.030,.038),.52,.04,.06,True)
dark=mat('Anodised titanium wall',(.15,.19,.23),.32,.75,.30,True)
steel=mat('Satin silver shoulder',(.39,.47,.55),.32,.83,.18,True)
directions=mat('Graphite resin face',(.092,.118,.150),.47,.21,.28,True)
controlblue=mat('Cobalt-tinted guard face',(.042,.118,.225),.40,.27,.30,True)

def cap(name,shape,rings,mats):
    # Cross-section rings build the undercut base, flank, polished lip,
    # internal bevel and closed shallow bowl as one continuous mesh.
    count=len(shape);v=[(k*x,k*y,z) for k,z,_ in rings for x,y in shape]
    faces=[tuple(reversed(range(count)))];slots=[0]
    for r in range(len(rings)-1):
        b=r*count
        for j in range(count):
            k=(j+1)%count;faces.append((b+j,b+k,b+count+k,b+count+j));slots.append(rings[r][2])
    faces.append(tuple(range(len(v)-count,len(v))));slots.append(rings[-1][2])
    mesh=bpy.data.meshes.new(name+' mesh');mesh.from_pydata(v,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);s.collection.objects.link(obj)
    for m in mats:mesh.materials.append(m)
    for i,f in enumerate(mesh.polygons):
        f.material_index=slots[i];f.use_smooth=(len(shape)>20 and i>0 and i<len(mesh.polygons)-1)
    if len(shape)<=20:
        bevel=obj.modifiers.new('Machined corner radius','BEVEL');bevel.width=.037;bevel.segments=3;bevel.limit_method='ANGLE'
        norm=obj.modifiers.new('Weighted face normals','WEIGHTED_NORMAL');norm.keep_sharp=True
    return obj

circle=[(math.cos(i*math.tau/96),math.sin(i*math.tau/96)) for i in range(96)]
punches={
 'jab':((.075,.53,.34),(.044,.245,.154)),
 'cross':((.30,.139,.64),(.123,.075,.306)),
 'hook':((.80,.224,.075),(.376,.082,.031)),
 'uppercut':((.80,.51,.107),(.377,.223,.033)),
}
keys={}
for name,(rim,face) in punches.items():
    ring=mat(name+' saturated anodised rim',rim,.30,.66,.35)
    pad=mat(name+' ceramic pigment',face,.42,.27,.32,True)
    keys[name]=cap(name,circle,[(.85,0,0),(.91,.036,0),(.94,.075,1),(.93,.153,2),(.89,.226,2),(.82,.268,2),(.77,.269,3),(.68,.226,3),(.58,.220,3)],[rubber,dark,ring,pad])

# Broad face, narrowed tip pointing inwards, like the physical separated
# direction keys in the supplied reference; original machined edges.
outline=[(-.82,-.31),(-.36,-.75),(.0,-.91),(.37,-.75),(.82,-.31),(.80,.68),(.63,.87),(-.63,.87),(-.80,.68)]
for name,deg in [('up',0),('left',90),('down',180),('right',270)]:
    a=math.radians(deg)
    shape=[(x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a)) for x,y in outline]
    face=controlblue if name in ('up','down') else directions
    keys[name]=cap(name,shape,[(.90,0,0),(.97,.036,0),(1,.076,1),(.99,.15,2),(.94,.205,2),(.85,.222,3),(.76,.212,3)],[rubber,dark,steel,face])

for o in keys.values():o.hide_render=True
for name,o in keys.items():
    o.hide_render=False;s.render.filepath=os.path.join(dest,name+'.png')
    bpy.ops.render.render(write_still=True)
    o.hide_render=True
# Lay the approved render meshes out visibly for further art direction.
for name,(x,y) in dict(jab=(1.5,0),cross=(4.2,0),uppercut=(2.85,1.35),hook=(2.85,-1.35),left=(-4.2,0),right=(-1.5,0),up=(-2.85,1.35),down=(-2.85,-1.35)).items():
    keys[name].location=(x,y,0); keys[name].hide_render=False
s.camera.location=(0,-2.1,12);s.camera.data.ortho_scale=11
orient(s.camera,(0,0,.08))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(dest,'fight-controller.blend'))
