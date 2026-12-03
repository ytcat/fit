import bpy,sys,json,math,os,struct,gzip
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
from array import array
src,proof,out=sys.argv[sys.argv.index('--')+1:];os.makedirs(proof,exist_ok=True)
s=json.load(open(src))
def vec(a):return [Vector(a[i:i+3]) for i in range(0,len(a),3)]
vs,ns,colors=map(vec,(s['p'],s['n'],s['c']))
tri=[tuple(s['tri'][i:i+3]) for i in range(0,len(s['tri']),3)]
def clamp(x):return max(0,min(1,x))
def sm(x):
 x=clamp(x);return x*x*(3-2*x)
def bell(x,c,w):return math.exp(-((x-c)/w)**2)
def ramp(x,a,b):return sm((x-a)/(b-a))
def box(x,a,b,e):return ramp(x,a,a+e)*(1-ramp(x,b-e,b))
def usd(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def col(code):return Vector(tuple(usd(int(code[i:i+2],16)/255) for i in (0,2,4)))
def bl(v):return (v[0],-v[2],v[1])
base=col('495366');dark=col('343b4c');edge=col('66707c');faded=col('667382')
patch=col('3f4851');seam=col('282b34');stitch=col('927651');kneeseam=col('444c58')
verts=[];rgb=[];residual=[]
for i,p0 in enumerate(vs):
 r=s['rep'][i];x,y,z=vs[r];n=ns[r];c=colors[i].copy()
 ax=abs(x);side=-1 if x<0 else 1;off=Vector((0,0,0))
 trunk=box(y,1.14,1.74,.095)*(1-ramp(ax,.285,.41))
 back=1-ramp(z,-.096,.035);lat=bell(ax,.207,.102)*bell(y,1.475,.11)*trunk
 off.x+=side*.026*lat;off.z-=.036*lat*back
 off.z-=.022*bell(ax,0,.18)*bell(y,1.227,.075)*ramp(z,.07,.25)*trunk
 trap=bell(ax,.151,.086)*bell(y,1.658,.056)*box(y,1.52,1.746,.042)
 off.y+=.018*trap;off.z-=.018*trap*back
 shoulder=box(ax,.278,.65,.105)*box(y,1.401,1.762,.070)
 arm=shoulder*(.011+.007*bell(ax,.451,.09))
 off.y+=arm*max(-.95,min(.95,(y-1.619)*12));off.z+=arm*max(-.95,min(.95,z*13))
 cloth=box(y,.116,1.105,.056)
 if cloth>0:
  cx=.15+(1-y)*.07;th=math.atan2(z+.014,ax-cx)
  front=ramp(z,.006,.118);outer=ramp(ax-cx,.03,.10)
  broad=.012*bell(y,.72,.13)+.006*bell(y,.49,.11);taper=-.010*bell(y,.31,.14)
  folds=(.010*bell(y-.034*math.cos(th*1.6+.30),.266,.021)
   -.005*bell(y+.025*math.sin(th*2.3),.232,.020)
   +.007*bell(y-.027*math.cos(th*2.3),.310,.018)
   +.007*bell(y-.037*math.sin(th),.555,.017)
   -.004*bell(y+.022*math.sin(th),.527,.018))
  off+=Vector((n.x*.88,n.y*.35,n.z))*cloth*(outer*(broad+taper)+folds)
  knee=box(y,.442,.667,.026)*box(ax-cx,-.074,.071,.021)*front
  wear=.34*bell(y,.738,.096)*front+.19*bell(y,.31,.113)*outer
  visible=base.lerp(faded,wear).lerp(dark,.14*(1-front)).lerp(patch,knee*.92)
  bib=box(y,.842,1.056,.038)*(1-ramp(ax,.093,.155))*front
  visible=visible.lerp(dark,.58*bib).lerp(faded,.19*box(y,1.01,1.104,.025))
  grain=.97+.03*math.sin(y*217+th*8)*math.cos(y*141-th*7)
  c=c.lerp(visible*grain,cloth*.91)
 enc=tuple(round(q*10000) for q in off)
 p=p0+Vector(tuple(q/10000 for q in enc));verts.append(p);rgb.append(c)
 if enc!=(0,0,0) or (c-colors[i]).length>.010:
  residual.append((i,*enc,*[round(clamp(ch)*255) for ch in c],int(cloth>.03)))
# The stock bind cuffs are close together: cross-leg projection produces long edges in motion.
trees={}
for side in (-1,1):
 indices=[i for i,face in enumerate(tri) if min(side*verts[j].x for j in face)>=-.008]
 trees[side]=(BVHTree.FromPolygons(verts,[tri[i] for i in indices],all_triangles=True),indices)
def ray(x,y,start,direction):return Vector((x,y,start)),Vector((0,0,direction))
def locate(p,dr=None):
 D,inds=trees[side]
 q,n,k,d=D.find_nearest(p) if dr is None else D.ray_cast(p,dr,1.5)
 if q is None:raise ValueError(('surface not found',p,dr))
 return q,n,inds[k]
piece_v=[];piece_colors=[];piece_i=[];piece_w=[];piece_tri=[]
def seat(q,n,k,h,c):
 inds=tri[k]
 bs=barycentric_transform(q,*[verts[i] for i in inds],Vector((1,0,0)),Vector((0,1,0)),Vector((0,0,1)))
 weights={};linear=0
 for i,m in zip(inds,bs):
  w=clamp(m);linear+=w*s['blend'][i]
  for j in range(4):
   idx=s['si'][i*4+j];weights[idx]=weights.get(idx,0)+w*s['sw'][i*4+j]
 best=sorted(weights.items(),key=lambda q:-q[1])[:4];total=sum(q[1] for q in best);best += [(0,0)]*(4-len(best))
 piece_i.append(tuple(q[0] for q in best));piece_w.append((tuple(q[1]/total for q in best),clamp(linear)))
 piece_v.append(q+n*h);piece_colors.append(c)
def curve(path,width,height,color,closed=False):
 start=len(piece_v);hits=[locate(*p) for p in path];count=len(hits)
 for i,(p,n,k) in enumerate(hits):
  prev=hits[(i-1)%count if closed else max(0,i-1)][0]
  nextp=hits[(i+1)%count if closed else min(count-1,i+1)][0]
  lateral=n.cross((nextp-prev).normalized()).normalized()
  for u,h,c in [(-1,.0015,seam),(0,height,color),(1,.0015,seam)]:
   seat(*locate(p+lateral*width*u),h,c)
 for i in range(count if closed else count-1):
  a=start+i*3;b=start+((i+1)%count)*3
  for j in (0,1):piece_tri.extend(((a+j,b+j,a+j+1),(a+j+1,b+j,b+j+1)))
def back(x,y):return ray(x,y,-.65,1)
def front(x,y):return ray(x,y,.65,-1)
def sample(n):return [j/n for j in range(n+1)]
for side in (-1,1):
 for ofs in (-.011,.007):
  path=[(Vector((side*.57,.176+v*.802,ofs-.021*math.sin(v*2.7))),Vector((-side,0,0))) for v in sample(28)]
  curve(path,.0045,.006,edge if ofs<0 else stitch)
 for yy in (.154,.170):
  cx=side*(.15+(1-yy)*.07);cz=-.021;path=[]
  for t in sample(32)[:-1]:
   a=t*math.tau;dx=math.cos(a);dz=math.sin(a)
   path.append((Vector((cx+.27*dx,yy,cz+.27*dz)),Vector((-dx,0,-dz))))
  curve(path,.0055,.006,edge,True)
 curve([front(side*(.105+t*.132),.959+.041*math.sin(t*1.25)) for t in sample(17)],.0075,.009,edge)
 start=len(piece_v);nx=9;ny=10
 for v in sample(ny):
  for u0 in sample(nx):
   u=2*u0-1
   xx=side*(.165+u*(.067-.020*v**1.5));yy=.969-.144*v+.013*side*u-.025*abs(u)**2*v
   seat(*locate(*back(xx,yy)),.004+.008*(1-abs(u)**4)*(1-v**3),base.lerp(edge,.12*(1-v)))
 for j in range(ny):
  for i in range(nx):
   a=start+j*(nx+1)+i;b=a+nx+1
   piece_tri.extend(((a,b,a+1),(a+1,b,b+1)) if side<0 else ((a,a+1,b),(a+1,b+1,b)))
 curve([back(side*(.165+.067*(2*u-1)),.970+.013*side*(2*u-1)) for u in sample(15)],.006,.014,stitch)
 cx=.15+(1-.551)*.07
 def roundrect(t):
  a=t*math.tau;x=math.cos(a);y=math.sin(a)
  return front(side*(cx+.072*math.copysign(abs(x)**.57,x)),.551+.105*math.copysign(abs(y)**.57,y))
 curve([roundrect(t) for t in sample(32)[:-1]],.0044,.0055,kneeseam,True)
for f in piece_tri:
 for a,b in zip(f,(*f[1:],f[0])):
  assert (piece_v[a]-piece_v[b]).length<.052,('trim edge not seated',piece_v[a],piece_v[b])
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mesh(name,pos,fs,colors,indices,weights):
 g=bpy.data.meshes.new(name);g.from_pydata([bl(p) for p in pos],[],fs);g.update()
 o=bpy.data.objects.new(name,g);bpy.context.collection.objects.link(o)
 rgb0=g.color_attributes.new(name='COLOR_0',type='FLOAT_COLOR',domain='POINT')
 rgb0.data.foreach_set('color',array('f',[v for c in colors for v in (*c,1)]))
 for f in g.polygons:f.use_smooth=True
 m=bpy.data.materials.new(name);m.use_nodes=True
 sh=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');sh.inputs['Roughness'].default_value=.88
 vc=m.node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='COLOR_0';m.node_tree.links.new(vc.outputs['Color'],sh.inputs['Base Color'])
 g.materials.append(m);groups=[o.vertex_groups.new(name=k) for k in s['names']]
 for i,(bs,ws) in enumerate(zip(indices,weights)):
  for k,w in zip(bs,ws):
   if w>0:groups[k].add([i],w,'REPLACE')
 return o
o=mesh('Rourke tailored workwear and sculpted game skin',verts,tri,rgb,[s['si'][i:i+4] for i in range(0,len(s['si']),4)],[s['sw'][i:i+4] for i in range(0,len(s['sw']),4)])
trim=mesh('Rourke removable canvas panels, welt edges and stitching',piece_v,piece_tri,piece_colors,piece_i,[w for w,l in piece_w])
arm=bpy.data.armatures.new('Stock Rourke bindings');a=bpy.data.objects.new(arm.name,arm);bpy.context.collection.objects.link(a)
bpy.context.view_layer.objects.active=a;bpy.ops.object.mode_set(mode='EDIT')
for i,name in enumerate(s['names']):
 b=arm.edit_bones.new(name);b.head=bl(s['heads'][i]);b.tail=b.head+Vector((0,0,.10))
for i,parent in enumerate(s['parents']):
 if parent>=0:arm.edit_bones[s['names'][i]].parent=arm.edit_bones[s['names'][parent]]
bpy.ops.object.mode_set(mode='OBJECT')
for m in (o,trim):
 m.parent=a;mod=m.modifiers.new('Same fight bindings','ARMATURE');mod.object=a;mod.use_deform_preserve_volume=True
def scene_coords(m,i):
 c=m.data.vertices[i].co;return c.x,c.z,-c.y
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(proof,'rourke-dockwork.blend'),compress=True)
h=2166136261
for i in s['tri']:h=((h^i)*16777619)&0xffffffff
with open(out,'wb') as sink,gzip.GzipFile(fileobj=sink,mode='wb',filename='',mtime=0,compresslevel=9) as f:
 f.write(struct.pack('<4s5I',b'RKF1',len(vs),h,len(residual),len(piece_v),len(piece_tri)*3))
 for i,dx,dy,dz,r,g,b,c in residual:
  loc=scene_coords(o,i);d=[round((loc[k]-vs[i][k])*10000) for k in range(3)]
  assert [dx,dy,dz]==d
  f.write(struct.pack('<IhhhBBBB',i,*d,r,g,b,c))
 for i,(ws,l) in enumerate(piece_w):
  p=[round(q*10000) for q in scene_coords(trim,i)]
  f.write(struct.pack('<hhh11BH',*p,*[round(clamp(q)*255) for q in piece_colors[i]],*piece_i[i],*[round(w*255) for w in ws],round(l*65535)))
 for f0 in piece_tri:f.write(struct.pack('<HHH',*f0))
print('Baked',len(residual),'sculpt samples;',len(piece_v),'woven vertices;',len(piece_tri),'detail triangles;',os.path.getsize(out),'bytes')
