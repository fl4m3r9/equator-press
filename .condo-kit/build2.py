"""Enrich data.json with rent, units, verified years, walking distance, future MRT,
supply pipeline, popular schools and HDB upgrader prices. Writes data2.json."""
import json, math, re, statistics as st, os
from svy21 import to_latlon

D = json.load(open('data.json'))
NOW = D['asOf']
SQFT = 10.7639
L = lambda b: json.loads(open(f'tx{b}.json', encoding='latin-1').read())['Result']

# project key -> coordinates
coord = {}
for b in range(1, 5):
    for p in L(b):
        if p.get('x'):
            coord[(p['project'].title(), p['street'].title())] = (float(p['x']), float(p['y']))

# ---- rents (last 4 quarters) ----
rent = {}
import glob
for f in sorted(glob.glob('rent_*.json')):
    for p in json.loads(open(f, encoding='latin-1').read())['Result']:
        k = (p['project'].title(), p['street'].title())
        for r in p['rental']:
            try: br = int(r['noOfBedRoom'])
            except: continue
            rent.setdefault(k, {}).setdefault(br, []).append(r['rent'])

verified = json.load(open('verified.json')) if os.path.exists('verified.json') else {}
walk = json.load(open('walk.json')) if os.path.exists('walk.json') else {}
walk = {tuple(x.title() for x in k.split('|')): v for k, v in walk.items()}
fut = json.load(open('future_stations.json')) if os.path.exists('future_stations.json') else []
pipe = json.load(open('pipe_geo.json')) if os.path.exists('pipe_geo.json') else []
tier = json.load(open('school_tier.json'))
tier = {k.title().replace("'S", "'s").replace("Chij", "CHIJ"): v for k, v in tier.items()}
hdbgeo = json.load(open('hdbgeo.json')) if os.path.exists('hdbgeo.json') else {}

# HDB 4R/5R/EA last 12 months with coordinates
hdb = []
_rows = json.load(open('hdb.json'))
_mx = max(r['month'] for r in _rows); _y, _m = int(_mx[:4]), int(_mx[5:])
_cut = f"{_y-1}-{_m:02d}" if True else None
for r in _rows:
    if r['month'] > _cut and r['flat_type'] in ('4 ROOM', '5 ROOM', 'EXECUTIVE'):
        xy = hdbgeo.get(r['block'] + '|' + r['street_name'])
        if xy: hdb.append((xy[0], xy[1], r['flat_type'], float(r['resale_price'])))

def haversine(lat1, lon1, lat2, lon2):
    R = 6371000; p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    return 2 * R * math.asin(math.sqrt(math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2))

med = lambda a: round(st.median(a)) if a else None
byp = {}
for pid, m, sqft, fl, price, psf, s in D['tx']:
    byp.setdefault(pid, []).append((m, sqft, price, psf, s))

for p in D['projects']:
    k = (p['name'], p['street'])
    x, y = coord.get(k, (None, None))
    lat, lon = to_latlon(y, x) if x else (None, None)
    # verified facts
    v = verified.get(p['name'])
    if v and v.get('top'):
        p['top'] = int(v['top']); p['topsrc'] = 'verified'
    p['units'] = int(v['units']) if v and v.get('units') else None
    # rent
    rr = rent.get(k, {})
    p['rent'] = {str(b): [med(rr[b]), len(rr[b])] for b in sorted(rr) if b >= 2 and len(rr[b]) >= 2}
    r3 = [x for b in rr if b == 3 for x in rr[b]]
    tx = byp.get(p['id'], [])
    p3 = [t[2] for t in tx if t[0] > -24 and t[1] < 1130]
    pall = [t[2] for t in tx if t[0] > -24]
    if len(r3) >= 2 and (p3 or pall):
        p['yield'] = round(st.median(r3) * 12 / st.median(p3 or pall), 4)
    else:
        allr = [x for b in rr if b >= 3 for x in rr[b]]
        p['yield'] = round(st.median(allr) * 12 / st.median(pall), 4) if len(allr) >= 2 and pall else None
    # walking distance
    w = walk.get(k)
    p['walkM'] = w[1] if w else None
    p['walkMrt'] = w[0] if w else None
    # future MRT
    p['fut'] = None
    if lat:
        best = min(((haversine(lat, lon, f['lat'], f['lon']), f) for f in fut), default=None, key=lambda t: t[0])
        if best and best[0] <= 1000:
            p['fut'] = [best[1]['name'], best[1]['line'], round(best[0])]
    # supply pipeline within 2 km
    p['pipeUnits'] = sum(q['units'] for q in pipe if x and math.hypot(q['x'] - x, q['y'] - y) <= 2000)
    p['pipeN'] = sum(1 for q in pipe if x and math.hypot(q['x'] - x, q['y'] - y) <= 2000)
    # schools with demand tier
    p['schools'] = [[n, d, tier.get(n, 0)] for n, d in p['schools']]
    p['hotSchools'] = sum(1 for s in p['schools'] if s[2] >= 1)
    # HDB upgrader pool within 1.5 km
    if x:
        near = [h for h in hdb if math.hypot(h[0] - x, h[1] - y) <= 1500]
        h4 = [h[3] for h in near if h[2] == '4 ROOM']
        h5 = [h[3] for h in near if h[2] in ('5 ROOM', 'EXECUTIVE')]
        p['hdb4'] = med(h4); p['hdb5'] = med(h5); p['hdbN'] = len(near)
    else:
        p['hdb4'] = p['hdb5'] = None; p['hdbN'] = 0
    rec = [t[2] for t in tx if t[0] > -12 and t[1] < 1130] or [t[2] for t in tx if t[0] > -24 and t[1] < 1130]
    p['q3'] = med(rec)  # median 3BR quantum
    if p['q3'] and p['hdb5'] and p['hdbN'] >= 20:
        p['upRatio'] = round(p['q3'] / p['hdb5'], 2)
    else:
        p['upRatio'] = None

# leasehold 15-year rule re-applied with verified years
for p in D['projects']: p['old'] = bool(not p['fh'] and p['top'] and p['top'] < 2012)
keep = D['projects']
drop = {p['id'] for p in D['projects']} - {p['id'] for p in keep}
D['projects'] = keep
D['tx'] = [t for t in D['tx'] if t[0] not in drop]
D['pipeline'] = [[q['name'], q['units'], q['top']] for q in pipe]
json.dump(D, open('data2.json', 'w'), separators=(',', ':'))
print(len(keep), 'projects;', sum(1 for p in keep if p.get('yield')), 'with yield;',
      sum(1 for p in keep if p['upRatio']), 'with upgrader ratio;', sum(1 for p in keep if p['fut']), 'near future MRT;',
      sum(1 for p in keep if p['walkM']), 'with walk;', sum(1 for p in keep if p['units']), 'with units')
