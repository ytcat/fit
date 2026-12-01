"""Render original leather boxing gloves for the town loading screen.
Run: blender -b -t 4 --python tools/blender/town-loader-gloves.py -- /tmp/gloves
Optional second argument limits frames for test renders. Output is RGBA;
tools/blender/pack-town-loader-gloves.py packs it as a lightweight strip.
"""
import bpy, math, os, random, sys
from mathutils import Vector

out=sys.argv[sys.argv.index('--')+1:]
folder=out[0]; count=int(out[1]) if len(out)>1 else 48
os.makedirs(folder,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
random.seed(8)

def sq(v): return abs(v)**2

def shader(name, base, roughness=.60, coat=0.0, grain=False):
    m=bpy.data.materials.new(name);m.diffuse_color=(*base,1);m.use_nodes=True
    n=m.node_tree.nodes; l=m.node_tree.links; core=n.get('Principled BSDF')
    core.inputs['Base Color'].default_value=(*base,1)
    core.inputs['Roughness'].default_value=roughness
    core.inputs['Coat Weight'].default_value=coat
    if grain:
        coords=n.new('ShaderNodeTexCoord'); grain=n.new('ShaderNodeTexNoise')
        grain.inputs['Scale'].default_value=114;grain.inputs['Detail'].default_value=3
        l.new(coords.outputs['Object'],grain.inputs['Vector'])
        bump=n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value=.28;bump.inputs['Distance'].default_value=.018
        l.new(grain.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],core.inputs['Normal'])
        ramp=n.new('ShaderNodeMapRange');ramp.inputs['To Min'].default_value=roughness-.09;ramp.inputs['To Max'].default_value=roughness+.1
        l.new(grain.outputs['Fac'],ramp.inputs['Value']);l.new(ramp.outputs[0],core.inputs['Roughness'])
    return m

red=shader('Oxblood glove • natural grain',(.37,.027,.037),.41,.22,True)
scarlet=shader('Crimson glove • natural grain',(.53,.038,.047),.39,.26,True)
edge=shader('Ox-blood reinforced leather welts',(.17,.019,.024),.49,.13)
dark=shader('Black wine cuff binding',(.058,.019,.019),.61,.06,True)
ivory=shader('Aged parchment calfskin',(.66,.40,.22),.51,.04,True)
warm=shader('Oat cotton thread',(.74,.52,.30),.84)
white=shader('Woven muted sand laces',(.71,.56,.38),.78)
black=shader('Recessed eyelets',(.022,.014,.010),.65)
metal=shader('Burnished brass eyelet',(.39,.23,.106),.38,.12)
m=metal.node_tree.nodes.get('Principled BSDF');m.inputs['Metallic'].default_value=.79

def mat(o,m):
    if m: o.data.materials.append(m)
    if o.type=='MESH':
        for p in o.data.polygons:p.use_smooth=True
    return o

def smooth_mod(o, factor, steps):
    f=o.modifiers.new('Hand-smooth transition','SMOOTH');f.factor=factor;f.iterations=steps
    bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=f.name)

def ell(name, loc, scale, angle=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36,ring_count=22,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;o.rotation_euler[1]=math.radians(angle)
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True);return o

def join_sculpt(parts, name, m):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    o=parts[0];bpy.context.view_layer.objects.active=o;bpy.ops.object.join();o.name=name
    o.data.remesh_voxel_size=.024;bpy.ops.object.voxel_remesh();smooth_mod(o,1.0,11)
    return mat(o,m)

def line(name, points, radius, material, smooth=True):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=8;cu.bevel_depth=radius;cu.bevel_resolution=2;cu.use_fill_caps=True
    if smooth:
        p=cu.splines.new('BEZIER');p.bezier_points.add(len(points)-1)
        for b, v in zip(p.bezier_points,points):b.co=v;b.handle_left_type='AUTO';b.handle_right_type='AUTO'
    else:
        p=cu.splines.new('POLY');p.points.add(len(points)-1)
        for b,v in zip(p.points,points):b.co=(*v,1)
    o=bpy.data.objects.new(name,cu);scene.collection.objects.link(o)
    return mat(o,material)

def box(name,loc,scale,r,material):
    bpy.ops.mesh.primitive_cube_add(size=2,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    be=o.modifiers.new('Soft folded corners','BEVEL');be.width=r;be.segments=4
    o.modifiers.new('Weighted leather normals','WEIGHTED_NORMAL')
    return mat(o,material)

def plain(name, parent=None):
    o=bpy.data.objects.new(name,None);scene.collection.objects.link(o);o.parent=parent;return o

rotor=plain('Full-turn pair about the cord')
def glove(label,x,y,z,lean,yaw,material,mirror=False):
    old=set(scene.objects)
    g=plain(label)
    join_sculpt([
        ell('Finger pad',(0,.02,-.18),(.50,.315,.62),7),
        ell('Knuckle mass',(.07,.024,-.35),(.47,.352,.45),10),
        ell('Shoulder at wrist',(.025,.00,.27),(.368,.270,.42),-3),
        ell('Thumb seam',(-.37,-.17,-.025),(.219,.205,.356),-23),
        ell('Palm heel',(-.02,-.186,.022),(.335,.22,.32),-3),
    ],label+' • sculpted fascia and attached thumb',material)
    box('Wide genuine leather wrist cuff',(0,.001,.532),(.348,.258,.243),.093,material)
    box('Cuff binding, lower lip',(0,0,.303),(.348,.255,.061),.05,dark)
    box('Cuff binding, rolled hanging opening',(0,0,.753),(.33,.254,.046),.042,dark)
    box('Deep leather cuff interior',(0,.002,.785),(.255,.173,.013),.012,black)
    # Front: heavy padded knuckles and long tonal stitched seams.
    for name, path in [
        ('Edge welt',[(.31,.247,.275),(.407,.266,.04),(.47,.243,-.23),(.458,.225,-.45),(.355,.23,-.625),(.17,.239,-.723),(-.075,.234,-.709),(-.245,.221,-.605)]),
        ('Thumb seat',[(-.376,-.317,.215),(-.445,-.341,.098),(-.435,-.38,-.057),(-.397,-.383,-.184),(-.305,-.361,-.306)]),
        ('Palm gusset',[(.29,-.25,.245),(.288,-.375,.01),(.248,-.421,-.15),(.182,-.423,-.306),(.083,-.375,-.477),(-.038,-.328,-.592)]),
    ]: line(name,path,.011,edge)
    # Contrast welt and small unbranded gym patch on outside wrist.
    box('Vintage calfskin wrist shield',(0,.258,.542),(.248,.014,.123),.012,ivory)
    for s in [-1,1]:
        for j in range(10):
            x0=-.208+j*.046
            line('Parchment thread',[(x0,.274,.542+s*.090),(x0+.026,.274,.542+s*.090)],.003,warm,False)
    line('Debossed ring mark',[(0,.275,.589),(.059,.275,.542),(0,.275,.491),(-.059,.275,.542),(0,.275,.589)],.008,edge,False)
    # Glove palm: stitched split panel, inset rings and crossover ties.
    box('Tongue between the laces',(0,-.253,.526),(.132,.020,.192),.015,dark)
    for k in range(4):
        zz=.383+k*.103
        for side in [-1,1]:
            xx=side*.090
            bpy.ops.mesh.primitive_torus_add(major_segments=20,minor_segments=7,location=(xx,-.278,zz),rotation=(math.pi/2,0,0),major_radius=.022,minor_radius=.006)
            mat(bpy.context.object,metal);bpy.context.object.name='Dull lace eyelet'
            o=ell('Eyelet well',(xx,-.279,zz),(.015,.006,.015));mat(o,black)
        if k<3:
            for side in [-1,1]:
                line('Woven cross lace',[(side*.09,-.284,zz),(0,-.301,zz+.052),(-side*.09,-.284,zz+.103)],.009,white)
    for o in set(scene.objects)-old-{g}: o.parent=g
    g.parent=rotor;g.location=(x,y,z);g.rotation_euler[1]=math.radians(lean);g.rotation_euler[2]=math.radians(yaw)
    if mirror:g.scale.x=-1
    return g

g1=glove('Left lace-up',-.46,.069,-.26,-13,-19,red)
g2=glove('Right lace-up',.47,-.028,-.36,12,18,scarlet,True)
bpy.context.view_layer.update()
for g in [g1,g2]:
    for i in [-1,1]:
        end=g.matrix_world @ Vector((i*.095,-.277,.693))
        branch=line('Tensioned cotton lace',[Vector((.016*(i),.005,1.16)), Vector((end.x*.46,end.y*.48+.04, .88)), end],.014,white)
        branch.parent=rotor
cord=line('Fixed vertical woven hook cord',[(0,0,1.52),(0,0,1.16)],.022,white)
pin=ell('Warm brass hanging pin',(0,0,1.52),(.067,.063,.069));mat(pin,metal)
knot=ell('Small lace knot',(0,0,1.16),(.045,.04,.044));mat(knot,white)

def aim(o, target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-8.5,.61))
c=bpy.context.object;c.name='Neutral 75 mm studio camera';aim(c,(0,0,.204));c.data.type='ORTHO';c.data.ortho_scale=3.10;scene.camera=c
def light(name,loc,color,power,softness,target=(0,0,.05)):
    dat=bpy.data.lights.new(name,'AREA');dat.energy=power;dat.color=color;dat.shape='DISK';dat.size=softness
    ob=bpy.data.objects.new(name,dat);scene.collection.objects.link(ob);ob.location=loc;aim(ob,target)
light('Warmbox key',(-3.4,-3.9,4.2),(1,.81,.67),435,4.4)
light('Cool soft fill',(2.1,-4.0,1.05),(.57,.71,1.0),215,3.8)
light('Copper rim',(2.8,2.3,3.3),(1,.68,.45),450,3.2)
light('Quiet underside bounce',(-.2,-1.6,-2.9),(1,.86,.74),29,2.5)
world=bpy.data.worlds.new('Quiet neutral studio');world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.28,.25,.23,1.0);world.node_tree.nodes.get('Background').inputs[1].default_value=.25;scene.world=world
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False
scene.cycles.adaptive_threshold=.16
scene.render.resolution_x=192;scene.render.resolution_y=192;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
scene.view_settings.view_transform='AgX'
for i in range(count):
    rotor.rotation_euler[2]=math.radians(-18+i*360/count)
    scene.render.filepath=os.path.join(folder,f'{i:02}.png')
    bpy.ops.render.render(write_still=True)
