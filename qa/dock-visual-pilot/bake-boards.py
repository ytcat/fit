"""Bake a 512px weathered pine tile in Blender. Run with blender -b -t 4 -P."""
import bpy
import os
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 8
sc.cycles.use_denoising = False
sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x = sc.render.resolution_y = 512
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
bpy.ops.mesh.primitive_plane_add(size=2)
board = bpy.context.object
mat = bpy.data.materials.new('Salt-weathered pine, baked')
board.data.materials.append(mat)
mat.use_nodes = True
t = mat.node_tree
t.nodes.clear()
def node(typ): return t.nodes.new(typ)
def link(a,b): t.links.new(a,b)
def math(op,a,b):
    n=node('ShaderNodeMath'); n.operation=op
    for i,x in enumerate((a,b)):
        if isinstance(x,(int,float)): n.inputs[i].default_value=x
        else: link(x,n.inputs[i])
    return n.outputs[0]
def scaled(uv, xyz):
    n=node('ShaderNodeVectorMath'); n.operation='MULTIPLY'
    link(uv,n.inputs[0]); n.inputs[1].default_value=xyz
    return n.outputs[0]
def noise(uv, stretch, detail):
    n=node('ShaderNodeTexNoise'); link(scaled(uv,stretch),n.inputs['Vector'])
    n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=detail
    return n.outputs['Fac']
def ramp(src, stops):
    n=node('ShaderNodeValToRGB'); link(src,n.inputs[0])
    for idx,(x,c) in enumerate(stops):
        e=n.color_ramp.elements[idx] if idx<2 else n.color_ramp.elements.new(x)
        e.position=x; e.color=(*c,1)
    return n.outputs[0]
uv=node('ShaderNodeTexCoord').outputs['UV']
parts=node('ShaderNodeSeparateXYZ'); link(uv,parts.inputs[0])
y=math('MULTIPLY',parts.outputs['Y'],8)
row=math('FLOOR',y,0)
f=math('FRACT',y,0)
shade=math('MULTIPLY',math('FRACT',math('MULTIPLY',math('SINE',math('ADD',row,6),0),127.3),0),.20)
grain=noise(uv,(4.5,115,1),2.4)
large=noise(uv,(4,19,1),2)
wood=math('ADD',shade,math('ADD',math('MULTIPLY',grain,.58),math('MULTIPLY',large,.22)))
color=ramp(wood,[(0,(.071,.053,.040)),(.48,(.23,.164,.104)),(.70,(.36,.272,.184)),(1,(.43,.354,.267))])
edge=math('MINIMUM',f,math('SUBTRACT',1,f))
seam=ramp(edge,[(0,(.19,.19,.19)),(.015,(.38,.38,.38)),(.041,(1,1,1)),(1,(1,1,1))])
m=node('ShaderNodeMixRGB'); m.blend_type='MULTIPLY'; m.inputs[0].default_value=1
link(color,m.inputs[1]);link(seam,m.inputs[2])
e=node('ShaderNodeEmission');link(m.outputs[0],e.inputs[0])
out=node('ShaderNodeOutputMaterial');link(e.outputs[0],out.inputs[0])
bpy.ops.object.camera_add(location=(0,0,3))
sc.camera=bpy.context.object;sc.camera.data.type='ORTHO';sc.camera.data.ortho_scale=2
sc.render.filepath=os.path.abspath('qa/dock-visual-pilot/pine-bake.png')
bpy.ops.render.render(write_still=True)
