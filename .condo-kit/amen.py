"""Add nearest mall, supermarkets and hawker centre to every project in data2.json."""
import json, math, os
from svy21 import to_latlon
D = json.load(open('data2.json'))
L = lambda b: json.loads(open(f'tx{b}.json', encoding='latin-1').read())['Result']
geoc = json.load(open('uc_geo.json')) if os.path.exists('uc_geo.json') else {}
xy = {}
for b in range(1, 5):
    for p in L(b):
        k = (p['project'].title(), p['street'].title())
        if p.get('x'): xy[k] = (float(p['x']), float(p['y']))
        elif geoc.get(p['project'] + '|' + p['street']): xy[k] = tuple(geoc[p['project'] + '|' + p['street']])
malls = json.load(open('malls_geo.json'))
sups = json.load(open('supermarkets_geo.json'))
stations = [s for s in json.load(open('stations.json')) if not s['future']]
hawk = [(f['geometry']['coordinates'][1], f['geometry']['coordinates'][0], f['properties'].get('NAME', '')) for f in json.load(open('hawkers.geojson'))['features']]
def hav(a, b, c, d):
    R = 6371000; p1, p2 = math.radians(a), math.radians(c)
    return 2 * R * math.asin(math.sqrt(math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(d - b) / 2) ** 2))
n = 0
for p in D['projects']:
    c = xy.get((p['name'], p['street']))
    if not c: p['mall'] = None; p['supN'] = 0; p['hawkM'] = None; continue
    x, y = c; lat, lon = to_latlon(y, x)
    mn = min(((math.hypot(v[0] - x, v[1] - y), k) for k, v in malls.items()))
    p['mall'] = [mn[1], round(mn[0])]
    p['supN'] = sum(1 for s in sups if math.hypot(s[0] - x, s[1] - y) <= 500)
    p['supM'] = round(min(math.hypot(s[0] - x, s[1] - y) for s in sups))
    near = {}
    for stn in stations:
        d = min(math.hypot(q[0] - x, q[1] - y) for q in stn['pts'])
        if d <= 1200: near[stn['name']] = round(d)
    p['nearSt'] = sorted(near.items(), key=lambda t: t[1])
    hb = min((hav(lat, lon, h[0], h[1]), h[2]) for h in hawk)
    p['hawkM'] = round(hb[0]); p['hawk'] = hb[1].title()
    n += 1
D['stations'] = sorted({s['name']: sorted(s['codes']) for s in stations}.items())
json.dump(D, open('data2.json', 'w'), separators=(',', ':'))
print('amenities for', n, 'of', len(D['projects']))
