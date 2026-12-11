"""Render exact exported arena geometry without the browser or combat."""
from pathlib import Path
import bpy,sys,json
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene
for i,o in enumerate(json.loads(Path(sys.argv[-2]).read_text())):
 m=bpy.data.meshes.new('Mesh '+str(i));m.from_pydata(o['p'],[],[o['ids'][a:a+3] for a in range(0,len(o['ids']),3)]);m.update()
 x=bpy.data.objects.new(m.name,m);s.collection.objects.link(x)
 t=bpy.data.materials.new('surface '+str(i));t.use_nodes=True;m.materials.append(t)
 bs=t.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*o['color'],1);bs.inputs['Roughness'].default_value=o['rough'];bs.inputs['Metallic'].default_value=o['metal']
 for p in m.polygons:p.use_smooth=i>1
 if 'colors' in o:
  att=m.color_attributes.new(name='Source RGB',type='FLOAT_COLOR',domain='POINT');c=o['colors']
  att.data.foreach_set('color',[w for j in range(len(o['p'])) for w in (*c[j*3:j*3+3],1.)])
  target=t.node_tree.nodes.new('ShaderNodeVertexColor');target.layer_name='Source RGB';t.node_tree.links.new(target.outputs['Color'],bs.inputs['Base Color'])
def aimed(o,pt):o.rotation_euler=(Vector(pt)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,position,power,size,col):
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=col
 o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=position;aimed(o,(1.59,1.58,.82))
light('softbox',(3.2,2.6,4.5),300,3,(.98,.93,.87));light('bounce',(-1,4,2.8),150,3,(.75,.85,1));light('edge',(1.8,-1.7,3),160,2,(.9,.95,1))
s.world.color=(.12,.12,.12); d=bpy.data.cameras.new('Match camera');c=bpy.data.objects.new(d.name,d);s.collection.objects.link(c)
c.location=(3.8,4.39,2.12);aimed(c,(1.46,1.43,.68));d.type='ORTHO';d.ortho_scale=1.69;s.camera=c
s.render.engine='CYCLES';s.cycles.samples=6;s.cycles.use_denoising=False;s.render.resolution_x=400;s.render.resolution_y=480;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.filepath=sys.argv[-1];bpy.ops.render.render(write_still=True)
