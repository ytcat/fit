"""Seat the recovered original TRELLIS.2 surface on Brick's existing body.
blender -b brick-head.blend -t 2 --python tools/blender/brick_head_game.py -- output.glb
No face geometry or diffuse map is generated or replaced.
"""
import bpy
import math
import sys
from mathutils import Vector

output = sys.argv[sys.argv.index('--') + 1]
head = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
head.name = 'brickOriginalHead'
assert len(head.data.polygons) == 39480 and head.data.uv_layers.active
assert not head.data.shape_keys

def smooth(x):
    x = min(1., max(0., x))
    return x*x*(3.-2.*x)

def bell(x, centre, spread):
    return 1.-smooth(abs(x-centre)/spread)

base = [v.co.copy() for v in head.data.vertices]
for vert, (x, by, h) in zip(head.data.vertices, base):
    # The source has a flared, diagonally cropped bust (the rear edge ends higher
    # than the throat). Roll only that lower skirt inward/down into the torso.
    # The roped muzzle, brows, closed slate eye rims and ears stay untouched.
    skirt = (1.-smooth((h-.134)/.105)) * smooth((by+.267)/.11)
    nape = (1.-smooth((h-.190)/.176)) * smooth((by+.027)/.189)
    bottom = 1.-smooth((h-.029)/.101)
    bz = by*.91 - .007
    factor = 1. - .28*skirt - .25*nape
    vert.co = (x*factor, bz*(1.-.53*bottom-.40*nape) - .034*nape,
               h-.183 - .118*nape - .040*skirt - .020*bottom)
head.data.update()
head.shape_key_add(name='Basis')
targets = {name: head.shape_key_add(name=name) for name in ('jaw', 'blink', 'jowls', 'ears', 'gazeLeft', 'gazeRight')}
for n, (x, by, h) in enumerate(base):
    # The archived mouth is a connected textured mesh, not an open cavity.
    # Move its existing lower lip/chin subtly. Do not split it or expose a hole.
    mouth = (1.-smooth((abs(x)-.069)/.082)) * smooth((-by-.166)/.09) * bell(h, .24, .095)
    targets['jaw'].data[n].co += Vector((0., .0045*mouth, -.014*mouth))
    # Close the two textured eye apertures by moving the existing upper rim
    # down. Dark iris detail remains in the original baked coat.
    eye = bell(abs(x), .131, .071)*smooth((-by-.114)/.094)*bell(h, .405, .032)
    targets['blink'].data[n].co += Vector((0., -.002*eye, -.011*eye))
    # The iris stays painted on the original geometry. Shift the recessed
    # aperture a few millimetres, preserving both eyelids and the brow bone.
    glance = bell(abs(x), .134, .059)*smooth((-by-.116)/.095)*bell(h, .402, .026)
    targets['gazeLeft'].data[n].co += Vector((-.006*glance, -.001*glance, 0.))
    targets['gazeRight'].data[n].co += Vector((.006*glance, -.001*glance, 0.))
    ear = smooth((abs(x)-.191)/.097)*smooth((h-.416)/.093)*(1.-smooth((abs(by)-.138)/.07))
    targets['ears'].data[n].co += Vector((-.009*math.copysign(ear,x), .007*ear, -.016*ear))
    jowl = bell(abs(x), .164, .10)*smooth((-by-.115)/.12)*bell(h, .238, .105)
    targets['jowls'].data[n].co += Vector((-.009*math.copysign(jowl,x), .012*jowl, -.008*jowl))
# The archive carries a generated near-specular metal channel. A coat is dielectric.
for mat in head.data.materials:
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    metallic = bsdf.inputs['Metallic']
    for link in list(metallic.links):
        mat.node_tree.links.remove(link)
    metallic.default_value = 0.
    mat.name = 'Brick original fawn coat'
bpy.ops.object.select_all(action='DESELECT')
head.select_set(True)
bpy.context.view_layer.objects.active = head
bpy.ops.export_scene.gltf(filepath=output, export_format='GLB', use_selection=True,
                         export_materials='EXPORT', export_image_format='JPEG', export_jpeg_quality=88,
                         export_morph_normal=False, export_morph_tangent=False)
