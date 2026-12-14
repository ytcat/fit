"""Game file check without a viewer: g3_check.py hazel_game.glb
Reads the glTF JSON and buffer: bones, clips (keys and seconds), mesh names, size, triangles, NaN in any float accessor.
Exit code 1 on any failure."""
import sys, os, json, struct, numpy as np
path = sys.argv[1]; raw = open(path, 'rb').read()
n0 = struct.unpack_from('<I', raw, 12)[0]; G = json.loads(raw[20:20 + n0]); BIN = raw[20 + n0 + 8:]
SIDE = ['Shoulder', 'UpperArm', 'Forearm', 'Hand', 'Fingers1', 'Fingers2', 'Fingers3', 'Thumb1', 'Thumb2', 'UpLeg', 'LowLeg', 'Foot', 'Lid', 'Ear']
NEED = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Jaw', 'Tail1', 'Tail2', 'Bag', 'Fruit'] + [f'{b}.{s}' for b in SIDE for s in 'LR']
PARENT = {'Bag': 'Hand.R', 'Fruit': 'Hand.L', 'Tail1': 'Hips', 'Tail2': 'Tail1'}
CLIPS = ['Idle', 'Walk_Cycle', 'Hands_Grip', 'Hands_Cup', 'Blink', 'Talk', 'Ear_Flick'] + ['Move_Lady_' + k for k in (
    'Talk_A', 'Talk_B', 'Call', 'Handover', 'Startle', 'Guarded', 'Tug', 'Offer', 'Reach_After')]
CT = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = np.dtype(CT[a['componentType']])
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or n * dt.itemsize
    rows = np.frombuffer(BIN, np.uint8, (a['count'] - 1) * st + n * dt.itemsize, off)
    return np.lib.stride_tricks.as_strided(rows.view(dt), (a['count'], n), (st, dt.itemsize)).copy()
bad = []; nodes = G['nodes']; names = [n.get('name', '') for n in nodes]
par = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
for b in NEED:
    if b not in names: bad.append(f'bone {b} missing')
for b, p in PARENT.items():
    if b in names and names[par.get(names.index(b), -1)] != p: bad.append(f'{b} parent is not {p}')
joints = set(i for s in G.get('skins', []) for i in s['joints'])
print('bones', len(joints)); [print(f'  {names[i]:12s} <- {names[par[i]] if i in par else "-"}') for i in sorted(joints)]
an = {a['name']: a for a in G.get('animations', [])}
for c in CLIPS:
    if c not in an: bad.append(f'clip {c} missing')
print('clips', len(an))
for n, a in an.items():
    k = max(G['accessors'][s['input']]['count'] for s in a['samplers']); t = max(float(acc(s['input']).max()) for s in a['samplers'])
    print(f'  {n:24s} {k:4d} keys  {t:6.3f} s')
tris = 0; nan = 0
MN = [(names[i], G['meshes'][n['mesh']]) for i, n in enumerate(nodes) if 'mesh' in n]
for nn, m in MN:
    if not (nn.startswith('Hazel_') and m['name'].startswith('Hazel_')): bad.append(f'mesh {nn} / {m["name"]} lacks the Hazel_ prefix')
    for p in m['primitives']:
        tris += (G['accessors'][p['indices']]['count'] if 'indices' in p else G['accessors'][p['attributes']['POSITION']]['count']) // 3
for i, a in enumerate(G['accessors']):
    if a['componentType'] == 5126 and 'bufferView' in a: nan += int((~np.isfinite(acc(i))).sum())
for n in ('Hazel_Bag', 'Hazel_Fruit'):
    if n not in [nn for nn, m in MN]: bad.append(f'{n} is not a separate mesh')
size = os.path.getsize(path) / 1e6
print('meshes', ', '.join(f'{nn} ({m["name"]})' for nn, m in MN)); print(f'triangles {tris}  size {size:.2f} MB  non-finite floats {nan}')
print('images', ', '.join(f"{im.get('name', '?')} {G['bufferViews'][im['bufferView']]['byteLength'] / 1e6:.2f} MB" for im in G.get('images', [])))
if size > 10: bad.append('over 10 MB')
if tris > 90000: bad.append('over 90k triangles')
if nan: bad.append('non-finite values')
print('FAIL\n  ' + '\n  '.join(bad) if bad else 'OK'); sys.exit(1 if bad else 0)
