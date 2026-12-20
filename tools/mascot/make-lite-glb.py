"""Builds public/mascot/<outfit>/airi.lite.glb from airi.glb by dropping morph targets nothing uses.

The site only drives the 'vrc.Blink' / 'まばたき' shape key of base|Body (life.ts). The original carries 542 targets on the body
(+76 on 'Body all'), ~47 MB of decoded float data that three turns into a data texture on the main thread. Weights are all 0 by
default, so removing them does not change a single pixel. Only the bufferViews are re-laid out: meshopt streams are copied as-is
(no re-encode). The original airi.glb is untouched (the /lab studio still loads it).

usage: python tools/mascot/make-lite-glb.py [public/mascot/serene]
"""
import json, struct, sys, os

d = sys.argv[1] if len(sys.argv) > 1 else 'public/mascot/serene'
KEEP = {'vrc.Blink', 'まばたき'}
raw = open(os.path.join(d, 'airi.glb'), 'rb').read()
jl = struct.unpack('<I', raw[12:16])[0]
j = json.loads(raw[20:20 + jl])
bl = struct.unpack('<I', raw[20 + jl:24 + jl])[0]
binc = raw[28 + jl:28 + jl + bl]

# 1) drop targets
for m in j['meshes']:
    n = len(m['primitives'][0].get('targets', []))
    if n == 0:
        continue
    names = m.get('extras', {}).get('targetNames', [])
    keep = [i for i, nm in enumerate(names) if nm in KEEP]
    for p in m['primitives']:
        p['targets'] = [p['targets'][i] for i in keep]
        if not p['targets']:
            del p['targets']
    if names:
        m['extras']['targetNames'] = [names[i] for i in keep]
        if not keep:
            del m['extras']['targetNames']
    if 'weights' in m:
        m['weights'] = [m['weights'][i] for i in keep]
        if not keep:
            del m['weights']
    print(m.get('name'), n, '->', len(keep))

# 2) drop unreferenced accessors
used = set()
def acc(a):
    if a is not None:
        used.add(a)
for m in j['meshes']:
    for p in m['primitives']:
        acc(p.get('indices'))
        for a in p['attributes'].values(): acc(a)
        for t in p.get('targets', []):
            for a in t.values(): acc(a)
for s in j.get('skins', []): acc(s.get('inverseBindMatrices'))
for a in j.get('animations', []):
    for s in a['samplers']: acc(s['input']); acc(s['output'])
order = sorted(used)
amap = {o: n for n, o in enumerate(order)}
accs = [j['accessors'][i] for i in order]

def remap(x):
    if isinstance(x, dict):
        return {k: (amap[v] if k in ('indices', 'inverseBindMatrices', 'input', 'output') and isinstance(v, int) else remap(v)) for k, v in x.items()}
    if isinstance(x, list):
        return [remap(v) for v in x]
    return x
for m in j['meshes']:
    for p in m['primitives']:
        if 'indices' in p: p['indices'] = amap[p['indices']]
        p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
        if 'targets' in p: p['targets'] = [{k: amap[v] for k, v in t.items()} for t in p['targets']]
for s in j.get('skins', []):
    if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = amap[s['inverseBindMatrices']]
for a in j.get('animations', []):
    for s in a['samplers']:
        s['input'] = amap[s['input']]; s['output'] = amap[s['output']]
j['accessors'] = accs

# 3) drop unreferenced bufferViews and re-lay the binary chunk
bv_used = set()
for a in accs:
    if 'bufferView' in a: bv_used.add(a['bufferView'])
    if 'sparse' in a:
        bv_used.add(a['sparse']['indices']['bufferView']); bv_used.add(a['sparse']['values']['bufferView'])
for im in j.get('images', []):
    if 'bufferView' in im: bv_used.add(im['bufferView'])
bvs = sorted(bv_used)
bmap = {o: n for n, o in enumerate(bvs)}
out = bytearray()
fb = 0  # fallback buffer (virtual, never stored) offset
newbvs = []
for o in bvs:
    v = dict(j['bufferViews'][o])
    ext = v.get('extensions', {}).get('EXT_meshopt_compression')
    if ext:
        s = ext['byteOffset']
        chunk = binc[s:s + ext['byteLength']]
        while len(out) % 4: out.append(0)
        ext['byteOffset'] = len(out)
        out += chunk
        v['byteOffset'] = fb
        fb += v['byteLength']
        while fb % 4: fb += 1
    else:
        s = v.get('byteOffset', 0)
        chunk = binc[s:s + v['byteLength']]
        while len(out) % 4: out.append(0)
        v['byteOffset'] = len(out)
        out += chunk
    newbvs.append(v)
for a in accs:
    if 'bufferView' in a: a['bufferView'] = bmap[a['bufferView']]
    if 'sparse' in a:
        a['sparse']['indices']['bufferView'] = bmap[a['sparse']['indices']['bufferView']]
        a['sparse']['values']['bufferView'] = bmap[a['sparse']['values']['bufferView']]
for im in j.get('images', []):
    if 'bufferView' in im: im['bufferView'] = bmap[im['bufferView']]
j['bufferViews'] = newbvs
while len(out) % 4: out.append(0)
for b in j['buffers']:
    if b.get('extensions', {}).get('EXT_meshopt_compression', {}).get('fallback'): b['byteLength'] = fb
    else: b['byteLength'] = len(out)

js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
while len(js) % 4: js += b' '
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
open(os.path.join(d, 'airi.lite.glb'), 'wb').write(glb)
print('airi.glb', len(raw), '-> airi.lite.glb', len(glb))
