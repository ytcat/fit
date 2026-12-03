"""Blender 4.3 CLI: bake Midnight Bell's two transparent UI hardware sprites.

  blender -b --factory-startup -t 2 -P tools/fair-art/bake-boxing-controls.py -- /tmp/boxing-controls
  magick /tmp/boxing-controls/boxing-power.png -strip -quality 85 assets/adventure/fair-controls/boxing-power.webp
  magick /tmp/boxing-controls/boxing-back.png -strip -quality 84 assets/adventure/fair-controls/boxing-back.webp

The SVG meter is a separate live interface element, not burned into the render.
"""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

def lin(c):
    return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4

def material(name, rgb, metallic=0, roughness=.45):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=tuple(lin(int(rgb[i:i+2],16)/255) for i in (0,2,4))+(1,)
    p.inputs['Metallic'].default_value=metallic
    p.inputs['Roughness'].default_value=roughness
    return m

def bevel(obj,width,segments=3):
    b=obj.modifiers.new('Machined radius','BEVEL');b.width=width;b.segments=segments
    bpy.context.view_layer.objects.active=obj
    obj.modifiers.new('Weighted material normals','WEIGHTED_NORMAL')

def put(obj, name, mat, smooth=False):
    obj.name=name;obj.data.materials.append(mat)
    if smooth:
        for p in obj.data.polygons:p.use_smooth=True
    return obj

def cyl(name, loc, r, depth, mat, edges=.012):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=r,depth=depth,location=loc)
    o=put(bpy.context.object,name,mat,True)
    bevel(o,edges);return o

def torus(name,z,major,minor,mat):
    bpy.ops.mesh.primitive_torus_add(major_segments=96,minor_segments=12,location=(0,0,z),major_radius=major,minor_radius=minor)
    return put(bpy.context.object,name,mat,True)

def block(name,loc,dims,mat,r=.009,angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=put(bpy.context.object,name,mat)
    o.dimensions=dims;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.z=angle;bevel(o,r);return o

def curve(name, points,z, mat, extrude=.024,r=.025):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='2D';cu.resolution_u=18
    cu.bevel_depth=r;cu.bevel_resolution=5;cu.extrude=extrude;cu.fill_mode='BOTH';cu.use_fill_caps=True
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1);sp.use_cyclic_u=True
    for p,(x,y) in zip(sp.bezier_points,points):
        p.co=(x,y,0);p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);o.location.z=z
    cu.materials.append(mat);return o

def seam(name, points, mat,r=.013):
    cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.resolution_u=24
    cu.bevel_depth=r;cu.bevel_resolution=4
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
    for p,pt in zip(sp.bezier_points,points):
        p.co=pt;p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu);bpy.context.collection.objects.link(o);cu.materials.append(mat);return o

def area(name, loc, watts, color, size):
    l=bpy.data.lights.new(name,'AREA');l.energy=watts;l.color=color;l.shape='DISK';l.size=size
    o=bpy.data.objects.new(name,l);bpy.context.collection.objects.link(o)
    o.location=loc;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=56;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=2
    sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGBA';sc.render.resolution_percentage=100
    sc.world=bpy.data.worlds.new('Dark fair pavilion')
    sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.20
    sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
    ca=bpy.data.cameras.new('Ortho UI camera');ca.type='ORTHO';ca.ortho_scale=2.14
    o=bpy.data.objects.new('Ortho UI camera',ca);bpy.context.collection.objects.link(o)
    o.location=(0,0,7);o.rotation_euler=(0,0,0);sc.camera=o
    area('Main ivory softbox',(-3,4,5),440,(1,.82,.64),4.1)
    area('Cool pavilion fill',(3.8,-2.4,4),198,(.55,.81,1),3.4)
    area('Rim brass accent',(0,4,2.5),109,(1,.71,.43),2.4)
    return sc

def face(power):
    dark=material('Oxidised iron barrel','25282b',.51,.38)
    bronze=material('Satin old brass','a97546',.66,.37)
    gild=material('Burnished rim','e5b36c',.56,.32)
    inner=material('Ink teal enamel','203137',.29,.40)
    accent=material('Copper red gasket','623c37',.39,.43)
    recess=material('Engraved recess','342822',.29,.46)
    ivory=material('Warm bone-metal mould','ffe1a1',.38,.34)
    cream=material('Inset thumb and cuff','f1bd76',.36,.41)
    seam_mat=material('Recessed binding','8d5c38',.37,.43)
    nearblack=material('Machined shadow','5a3826',.44,.48)
    cyl('Layer 1 • oxidised iron plinth',(0,0,-.067),.985,.145,dark,.039)
    cyl('Layer 2 • turned bronze collar',(0,0,.004),.956,.077,bronze,.025)
    torus('Outer burnished lip',.047,.930,.023,gild)
    torus('Red enamel gasket',.064,.869,.016,accent)
    cyl('Recessed control enamel',(0,0,.036),.858,.066,inner,.025)
    torus('Inner engraved lip',.071,.814,.012,gild)
    torus('Engraved split rebound channel',.070,.765,.006,recess)
    for i in range(4):
        a=math.radians(45+90*i);x,y=math.cos(a)*.878,math.sin(a)*.878
        cyl('Visible radial brass screw',(x,y,.079),.042,.015,bronze,.004)
        block('Slotted screw cut',(x,y,.087),(.061,.012,.007),recess,.003,a)
    if not power:
        # The glyph is an actual raised chevron, with rounded ends.
        seam('Polished return chevron',[(.217,.247,.178),(.035,.111,.178),(-.105,0,.178),(.035,-.111,.178),(.217,-.247,.178)],ivory,.052)
        return
    for i in range(13):
        a=math.radians(135+i*22.5);x,y=.715*math.cos(a),.715*math.sin(a)
        block('Etched radial detent',(x,y,.072),(.043,.010,.007),bronze,.002,a)
    # A shallow relief cast from three padded volumes. The larger closed
    # knuckle mass, wrapped thumb and square stitched cuff read as a glove.
    cuff=[(-.147,-.491),(.071,-.509),(.286,-.451),(.317,-.278),(.202,-.198),(-.024,-.223),(-.204,-.285)]
    outline=[(-.326,-.266),(-.432,-.152),(-.435,.056),(-.369,.278),(-.163,.426),(.141,.450),(.343,.370),(.465,.210),(.443,.026),(.296,-.158),(.147,-.247),(-.046,-.285)]
    thumb=[(.294,-.235),(.447,-.180),(.529,-.049),(.492,.089),(.405,.129),(.301,.086),(.238,-.026),(.215,-.177)]
    curve('Wrist cuff rolled base',cuff,.131,nearblack,.024,.048)
    leather=material('Deep oxblood glove leather','852b2f',.13,.40)
    thumbLeather=material('Oxblood thumb leather','a44135',.12,.45)
    curve('Rounded leather cuff',cuff,.172,leather,.023,.034)
    curve('Bronze-rimmed glove seat',outline,.123,nearblack,.023,.056)
    curve('Closed padded knuckles',outline,.186,leather,.042,.053)
    curve('Wrapped thumb with separate seam',thumb,.218,thumbLeather,.021,.039)
    # The face is continuous leather. Keep the rounded bevel as the
    # padded highlight rather than putting a contrasting sphere on the face.
    block('Solid stamped wrist cuff',(.062,-.365,.200),(.39,.175,.066),leather,.033,.102)
    seam('Inset leather palm binding',[(.347,.092,.263),(.285,.014,.265),(.258,-.077,.258),(.229,-.185,.246)],seam_mat,.011)
    seam('Rolled cuff seam',[(-.163,-.319,.224),(-.051,-.354,.227),(.074,-.366,.231),(.211,-.348,.219),(.287,-.321,.216)],seam_mat,.012)
    for i in range(4):
        x=-.059+i*.061;y=-.411+.008*i
        block('Cuff stitch',(x,y,.224),(.023,.009,.008),ivory,.003,.205)
    seam('Knuckle leather joint',[(-.362,.130,.23),(-.261,.209,.274),(-.08,.249,.285),(.094,.255,.283),(.271,.241,.279)],cream,.011)

def render(out,name,size,power):
    sc=setup();face(power)
    sc.render.resolution_x=sc.render.resolution_y=size
    sc.render.filepath=str(out/name)
    bpy.ops.render.render(write_still=True)
    print('Baked',name,size,'x',size,'with Blender',bpy.app.version_string)

out=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path('/tmp/boxing-controls')
out.mkdir(parents=True,exist_ok=True)
render(out,'boxing-power.png',256,True)
render(out,'boxing-back.png',160,False)
