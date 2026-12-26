"""bring_in.py <street-people folder of the workshop> <id> [<id> ...] : copies a street person into assets/characters/street-people/<id>/ (rig.json, hi/street.glb,
lo/street.glb) and writes the colour pictures a little smaller (WebP), so that all of them stay light. Relief pictures and the net stay as they are."""
import io, json, os, struct, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '../../assets/characters/street-people'); Q = {'hair': (45, 35), 'colour': (64, 100)}
def smaller(b, far=False): # far: the light body is seen from 6 m on, half the picture is enough

    n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); data = b[28 + n:]; new = {}
    for im in J.get('images', []):
        v = J['bufferViews'][im['bufferView']]; raw = data[v.get('byteOffset', 0):][:v['byteLength']]; name = im.get('name', ''); k = 'hair' if name == 'hair' else 'colour' if name.endswith('colour') else None
        if not k and not far: continue
        o = io.BytesIO(); pic = Image.open(io.BytesIO(raw)); q = Q.get(k, (88, 100))
        if far: pic = pic.resize((pic.width // 2, pic.height // 2), Image.LANCZOS); q = (max(q[0], 82), 100)
        pic.save(o, 'WEBP', quality=q[0], alpha_quality=q[1], method=6, exact=False)
        if far or o.tell() < len(raw): new[im['bufferView']] = o.getvalue()
    out = bytearray()
    for i, v in enumerate(J['bufferViews']):
        ext = next((e for e in (v.get('extensions') or {}).values() if 'byteOffset' in e or 'byteLength' in e), None); w = ext or v; d = new.get(i) or data[w.get('byteOffset', 0):][:w['byteLength']]
        if ext is None and v.get('buffer', 0) != 0: continue
        while len(out) % 8: out.append(0)
        w['byteOffset'] = len(out); w['byteLength'] = len(d); out += d
    while len(out) % 4: out.append(0)
    J['buffers'][0]['byteLength'] = len(out); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    return struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
total = 0
for who in sys.argv[2:]:
    a, z = os.path.join(sys.argv[1], who, 'game'), os.path.join(OUT, who)
    for f in ('hi/street.glb', 'lo/street.glb'):
        b = open(os.path.join(a, f), 'rb').read(); c = smaller(b, f.startswith('lo')); os.makedirs(os.path.dirname(os.path.join(z, f)), exist_ok=True); open(os.path.join(z, f), 'wb').write(c); total += len(c); print(who, f, len(b), '->', len(c))
    f = 'far/street.glb'
    if os.path.exists(os.path.join(a, f)): b = open(os.path.join(a, f), 'rb').read(); os.makedirs(os.path.join(z, 'far'), exist_ok=True); open(os.path.join(z, f), 'wb').write(b); total += len(b); print(who, f, len(b))
    J = json.load(open(os.path.join(a, 'rig.json')))
    for m in ('stand', 'sit'): J[m] = json.load(open(os.path.join(sys.argv[1], who, 'moves', m + '.json')))
    J['moods'] = {k: v for k, v in (J.get('moods') or {}).items() if k in ('calm', 'smile', 'warm', 'laugh', 'smirk', 'dry')}
    cut = lambda x: round(x, 5) if isinstance(x, float) else [cut(y) for y in x] if isinstance(x, list) else {k: cut(y) for k, y in x.items()} if isinstance(x, dict) else x
    s = json.dumps(cut(J), separators=(',', ':')); open(os.path.join(z, 'rig.json'), 'w').write(s); total += len(s)
print('all together', total)
