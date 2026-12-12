"""Wolf stage A1 (Blender): import the sculpt, find what each part of the surface is (fur, tank top, trousers, belt, gloves,
chain) from the sculpt's own front colours, and store it as smooth per-vertex masks. Saves out/a1.blend."""
import bpy, bmesh, os, sys, numpy as np
from scipy import ndimage
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
A = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = A[0], A[1]
E = lambda k, d: float(os.environ.get(k, d))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(SRC))
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'wolf'
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.context.scene.objects):
    if o is not ob: bpy.data.objects.remove(o)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
me = ob.data; nv = len(me.vertices); print('merged verts', nv)
P = np.zeros(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); x, y, z = P.T
Nn = np.zeros(nv * 3); me.vertices.foreach_get('normal', Nn); Nn = Nn.reshape(-1, 3)
# vertex colour from the sculpt's texture
img = [n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.image.colorspace_settings.name == 'sRGB'][0]
w, h = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[:, :, :3]
px = px * 255
nl = len(me.loops); lv = np.zeros(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
uv = np.zeros(nl * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
lc = px[(uv[:, 1] * (h - 1)).clip(0, h - 1).astype(int), (uv[:, 0] * (w - 1)).clip(0, w - 1).astype(int)]
C = np.zeros((nv, 3)); cnt = np.zeros(nv); np.add.at(C, lv, lc); np.add.at(cnt, lv, 1); C /= np.maximum(cnt, 1)[:, None]
# rebuild the surface (Blender voxel remesh): one clean skin, no hidden overlapping layers; colours follow by nearest point
from scipy.spatial import cKDTree
rm = ob.modifiers.new('remesh', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = E('VOX', .0045); rm.adaptivity = 0
bpy.ops.object.modifier_apply(modifier='remesh'); bpy.ops.object.shade_smooth()
P0 = P; me = ob.data; nv = len(me.vertices); print('remeshed verts', nv)
P = np.zeros(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); x, y, z = P.T
Nn = np.zeros(nv * 3); me.vertices.foreach_get('normal', Nn); Nn = Nn.reshape(-1, 3)
_, nn = cKDTree(P0).query(P); C = C[nn]
R, G, B = C.T; Lm = C.mean(1)
# edges, arms = parts that hang free of the trunk below the armpit
ne = len(me.edges); ed = np.zeros(ne * 2, np.int32); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
ZA = E('ZARM', 1.30)
low = z < ZA; m = low[ed[:, 0]] & low[ed[:, 1]]
ncomp, lab = connected_components(coo_matrix((np.ones(m.sum()), (ed[m, 0], ed[m, 1])), shape=(nv, nv)), directed=False)
arm = np.zeros(nv, bool)
for c in np.unique(lab[low]):
    q = low & (lab == c)
    if q.sum() > 200 and np.abs(x[q]).min() > .2 and z[q].min() > .6: arm |= q
for sg in (1, -1):
    a_ = np.array([sg * E('SHX', .335), E('SHY', .0), E('SHZ', 1.57)]); b_ = np.array([sg * E('ELX', .47), .02, 1.22]); d_ = b_ - a_
    t_ = np.clip(((P - a_) @ d_) / (d_ @ d_), 0, 1); r_ = np.linalg.norm(P - a_ - t_[:, None] * d_, axis=1)
    arm |= (r_ < E('ARMR', .125)) & (np.sign(x) == sg) & (z < 1.72)
pass
print('arm verts', int(arm.sum()), 'hand z range', z[arm].min().round(3))
# classes from colour on the front-facing surface
front = Nn[:, 1] < -.35
brown = (R > 1.16 * B) & (R > 26) & (R - B > 6)
gold = (R > G) & (G > B) & (R - B > 34) & (R > 95)
dark = (Lm < E('TANKL', 38)) & ~brown
ZB0, ZB1 = E('ZB0', 1.068), E('ZB1', 1.118); ZH = E('ZTOP', 1.60)
cls = np.zeros(nv, int)                                            # 0 fur
zs = np.arange(.25, .8, .01); fr_ = np.array([brown[front & ~arm & (np.abs(z - q) < .01)].mean() for q in zs])
ZHEM = float(os.environ.get('ZHEM', zs[np.argmax(fr_ > .5)])); print('hem z', ZHEM)
cls[~arm & (z < ZB1 + .03) & (z > ZHEM)] = 2                        # trousers
cls[dark & ~arm & (z > ZB1) & (z < ZH)] = 1                        # tank
cls[gold & ~arm & (z > 1.3) & (z < 1.75) & (y < -.05)] = 5         # chain
# front map (x, z) -> class, holes filled from the nearest classified cell
RES = .004; X0, Z0 = -.6, 0.; gw, gh = int(1.2 / RES), int(2.05 / RES)
gi = ((x - X0) / RES).astype(int).clip(0, gw - 1); gj = ((z - Z0) / RES).astype(int).clip(0, gh - 1)
grid = -np.ones((gh, gw), int); depth = np.full((gh, gw), 9.)
for i in np.where(front)[0][np.argsort(-y[front])]:                 # nearest-to-camera wins (written last)
    grid[gj[i], gi[i]] = cls[i]
holes = grid < 0; idx = ndimage.distance_transform_edt(holes, return_distances=False, return_indices=True); grid = grid[idx[0], idx[1]]
grid = ndimage.median_filter(grid, size=5)
tk = ndimage.binary_opening(ndimage.binary_closing(grid == 1, iterations=4), iterations=3); lb_, n_ = ndimage.label(tk)
if n_: tk = lb_ == (1 + np.argmax(ndimage.sum(tk, lb_, range(1, n_ + 1))))
tk = tk | tk[:, ::-1][:, np.clip(np.arange(gw) + int(round((2 * X0 + 1.2) / RES)) * 0, 0, gw - 1)]; tk = ndimage.binary_fill_holes(ndimage.binary_closing(tk, iterations=3)); grid[(grid == 1) & ~tk] = 0; grid[tk & (grid != 5)] = 1
gcls = grid[gj, gi]
# chain only where the front shows it; elsewhere the cloth or fur under it
nochain = grid.copy(); hm = nochain == 5
idx = ndimage.distance_transform_edt(hm, return_distances=False, return_indices=True); nochain = nochain[idx[0], idx[1]]
fin = np.where(front & (cls != 1) & (cls != 0), cls, nochain[gj, gi]); fin[front & gold & (cls == 5)] = 5
fin[arm] = 0
fin[~arm & (z > ZHEM) & (z < ZB0 + .01)] = 2            # legs: trousers all round (the hands hide the thigh sides from the front)
# the back of the tank reaches higher than the front neckline
back = Nn[:, 1] > .2
fin[back & ~arm & (np.abs(x) < E('BACKW', .17)) & (z > ZB1) & (z < E('BACKZ', 1.56))] = 1
# shoulder straps of the tank, over the shoulder from chest to back
strap = ~arm & (np.abs(x) > E('STRX0', .10)) & (np.abs(x) < E('STRX1', .185)) & (z > 1.40) & (z < E('STRZ', 1.70)) & (np.abs(y) < .22)
fin[strap & (fin == 0)] = 1
# belt band and gloves by position
fin[~arm & (z > ZB0) & (z < ZB1) & ((fin == 1) | (fin == 2) | (np.abs(x) < .36))] = 3
ZG = E('ZGLOVE', 1.04)
for sg in (1, -1):
    q = arm & (np.sign(x) == sg); fin[q & (z < z[q].min() + E('GLOVEH', .30))] = 4
fin[(fin == 2) & (z > ZB1)] = 1
print('classes', np.bincount(fin, minlength=6))
# smooth masks (Laplacian on the mesh), stored as float attributes
Wg = coo_matrix((np.ones(ne * 2), (np.r_[ed[:, 0], ed[:, 1]], np.r_[ed[:, 1], ed[:, 0]])), shape=(nv, nv)).tocsr()
deg = np.asarray(Wg.sum(1)).ravel()
for name, k in (('m_tank', 1), ('m_trs', 2), ('m_belt', 3), ('m_glove', 4), ('m_chain', 5)):
    f = (fin == k).astype(float)
    for _ in range(int(E('MSM', 6))): f = .5 * f + .5 * (Wg @ f) / np.maximum(deg, 1)
    a = me.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', f)
a = me.attributes.new('m_chreg', 'FLOAT', 'POINT'); a.data.foreach_set('value', (front & ~arm & (z > 1.3) & (z < 1.75) & (y < -.05)).astype(float))
a = me.attributes.new('m_arm', 'FLOAT', 'POINT'); a.data.foreach_set('value', arm.astype(float))
ca = me.color_attributes.new('cls', 'FLOAT_COLOR', 'POINT')
pal = np.array([(.3, .3, .3, 1), (.02, .02, .02, 1), (.4, .15, .08, 1), (.9, .1, .1, 1), (.1, .1, .8, 1), (.9, .8, .1, 1)])
ca.data.foreach_set('color', pal[fin].ravel())
np.save(os.path.splitext(OUT)[0] + '_cls.npy', fin)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT)); print('saved', OUT, nv)
