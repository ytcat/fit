"""Inspect/rebuild the exact runtime Striker profiles in Blender.

blender -b -t 2 --python-exit-code 1 --python qa/fair-games/high-striker-blender.py
Set GOTR_STRIKER_BLEND to save the authored geometry for a visual side inspection.
The runtime remains procedural Three.js; this QA script exports no game assets.
"""
import ast
import math
import os
import re
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
JS = (ROOT / "adventure/free-walk/fair-striker-game.js").read_text()

def literal(name):
    value = re.search(r"\b" + name + r"=(\s*\[\[.*?\]\])", JS)
    if not value:
        raise ValueError(name)
    return ast.literal_eval(value.group(1))

def scalar(name):
    return float(re.search(r"\b" + name + r"=(-?\d*\.?\d+)", JS).group(1))

def props(name, rgba, metallic=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgba, 1)
    m.metallic = metallic
    m.roughness = .37 if metallic else .70
    return m

def surface(name, vertices, faces, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    assert all(edge.is_manifold for edge in bm.edges), name
    assert bm.calc_volume() > 0, name
    bm.free()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(material)
    return o

def extrude(name, poly, y0, y1, material):
    vertices = [(x, y, z) for y in (y0, y1) for x, z in poly]
    n = len(poly)
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    for k in range(n):
        j = (k+1) % n
        faces.append((k, j, j+n, k+n))
    o = surface(name, vertices, faces, material)
    bevel = o.modifiers.new('Rounded cabinet lip', 'BEVEL')
    bevel.width = .018
    bevel.segments = 2
    return o

def lathe(name, profile, n, material):
    vertices = [(r*math.cos(k*2*math.pi/n), r*math.sin(k*2*math.pi/n), z)
                for r, z in profile for k in range(n)]
    faces = []
    for ring in range(len(profile)):
        nring = (ring + 1) % len(profile)
        for k in range(n):
            j = (k+1) % n
            faces.append((ring*n+k, ring*n+j, nring*n+j, nring*n+k))
    return surface(name, vertices, faces, material)

def cyl(name, r, h, p, material, rotation=(0, 0, 0), n=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=p, rotation=rotation)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(material)
    return o

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
brass=props('Cast brass',(.82,.49,.13),.60)
red=props('Glossy red enamel',(.66,.014,.030),.30)
red.roughness=.24
rubber=props('Oxblood rubber',(.20,.045,.06))
ash=props('Turned ash',(.52,.29,.10))
cabinet,base=literal('cabinet'),literal('base')
tower=extrude('Glossy red strength tower',cabinet,1.31,1.66,red)
tower.location.x=.68
plinth=extrude('Grounded plinth',base,.86,1.60,red)
plinth.location.x=.49
bell=lathe('Large separate brass bell',literal('bellProfile'),40,brass)
bell.location=(.68,1.785,3.59)
bell.rotation_euler.x=-math.pi/2
pad_x,pad_y,pad_z=scalar('padX'),scalar('PAD_Y'),scalar('padZ')
r,shaft_lift,half_face=scalar('HEAD_R'),scalar('HEAD_Y'),scalar('HEAD_FACE')
floor = extrude('Level shared attraction deck',[(-3.,-.118),(3.,-.118),(3.,0.),(-3.,0.)],-.9,2.7,ash)
assert abs(max(v.co.z for v in floor.data.vertices))<1e-7
assert abs(min(v[1] for v in base)-.029)<.00001
cyl('Horizontal rubber strike pad',.172,.019,(pad_x,pad_z,pad_y-.0095),rubber)
pivot=bpy.data.objects.new('Two-hand strike pivot',None)
bpy.context.collection.objects.link(pivot)
def attach(o):
    o.parent=pivot
    return o
shaft=attach(cyl('Ash shaft',.033,.935,(0,0,.188),ash,n=20))
barrel=attach(cyl('Red lacquer mallet core',.111,.303,(0,0,shaft_lift),red,(math.pi/2,0,0),36))
strike=attach(cyl('Flat rubber striking face',r,.057,(0,half_face-.0285,shaft_lift),rubber,(math.pi/2,0,0),40))
back=attach(cyl('Round back cap',r,.057,(0,-half_face+.0285,shaft_lift),rubber,(math.pi/2,0,0),40))
keys=[
 (1,(-.08,.47,1.16),.56),
 (12,(.159,.154,1.862),-1.166),
 (16,(.121,.354,1.859),-.24),
 (23,(.071,.502,1.120),1.07),
 (27,(pad_x,pad_z-shaft_lift,pad_y+half_face),math.pi/2),
 (28,(pad_x,pad_z-shaft_lift,pad_y+half_face),math.pi/2),
 (33,(.08,pad_z-shaft_lift+.035,pad_y+half_face+.176),1.39),
 (50,(-.08,.47,1.16),.56),
]
for frame,pos,angle in keys:
    pivot.location=pos
    pivot.rotation_euler=(-angle,0,0)
    pivot.keyframe_insert('location', frame=frame)
    pivot.keyframe_insert('rotation_euler', frame=frame)
scene=bpy.context.scene
scene.frame_set(27)
bpy.context.view_layer.update()
floor_ring=[pivot.matrix_world@Vector((r*math.cos(i*math.pi/20),half_face,shaft_lift+r*math.sin(i*math.pi/20))) for i in range(40)]
face_center=pivot.matrix_world@Vector((0,half_face,shaft_lift))
barrel_low=min((barrel.matrix_world@v.co).z for v in barrel.data.vertices)
assert max(abs(v.z-pad_y) for v in floor_ring)<1e-6, 'striking face not flush'
assert math.hypot(face_center.x-pad_x,face_center.y-pad_z)<1e-6
assert barrel_low-pad_y>.07,'barrel should stay above floor'
assert max(v.y for v in floor_ring)-min(v.y for v in floor_ring)>.25
print(f'BLENDER_STRIKER_FACE PASS version={bpy.app.version_string} level_deck_Z0 forty_circle_points_flush={pad_y:.6f} barrel_clearance={barrel_low-pad_y:.6f} watertight_tower_base_bell=3')
save=os.environ.get('GOTR_STRIKER_BLEND')
if save:
    scene.frame_end=50
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_location=Vector((.35,.70,1.92))
            area.spaces.active.region_3d.view_distance=6.0
    bpy.ops.wm.save_as_mainfile(filepath=save)
