"""Add under-construction projects (new sales only, no resale yet) to data2.json."""
import json, math, re, statistics as st, glob, collections
from svy21 import to_latlon

SQFT = 10.7639
D = json.load(open('data2.json'))
NOW = D['asOf']
L = lambda b: json.loads(open(f'tx{b}.json', encoding='latin-1').read())['Result']
ym = lambda cd: (2000 + int(cd[2:])) * 12 + int(cd[:2]) - 1
med = lambda a: round(st.median(a)) if a else None

# --- reference data shared with build.py / build2.py ---
sch = json.load(open('schools_moe.json'))
tier = json.load(open('school_tier.json'))
stations = [s for s in json.load(open('stations.json')) if not s['future']]
fut = json.load(open('future_stations.json'))
pipe = json.load(open('pipe_geo.json'))
pipe_raw = {x['project'].upper(): x for x in json.load(open('pipe.json'))['Result']}
dev = json.load(open('devsales.json'))
walk = {tuple(x.title() for x in k.split('|')): v for k, v in json.load(open('walk.json')).items()}

def nearest_mrt(x, y):
    best = None
    for s in stations:
        for p in s['pts']:
            d = math.hypot(p[0] - x, p[1] - y)
            if best is None or d < best[1]: best = (s['name'], d, s['codes'])
    return best[0], round(best[1]), best[2]

def schools_near(x, y):
    out = sorted((math.hypot(sx - x, sy - y), n) for n, (sx, sy) in sch.items())
    return [[n.title().replace("'S", "'s").replace("Chij", "CHIJ"), round(d), tier.get(n, 0)] for d, n in out if d <= 1000]

def hav(a, b, c, d):
    R = 6371000; p1, p2 = math.radians(a), math.radians(c)
    return 2 * R * math.asin(math.sqrt(math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(d - b) / 2) ** 2))

# --- gather all caveat projects ---
import os, urllib.request, urllib.parse, time
geoc = json.load(open('uc_geo.json')) if os.path.exists('uc_geo.json') else {}
def geocode(name, street):
    k = name + '|' + street
    if k in geoc: return geoc[k]
    for q in (name, street):
        for a in range(3):
            try:
                r = json.load(urllib.request.urlopen("https://www.onemap.gov.sg/api/common/elastic/search?" + urllib.parse.urlencode(dict(searchVal=q, returnGeom="Y", getAddrDetails="N", pageNum=1)), timeout=30))['results']; break
            except Exception: time.sleep(3); r = []
        time.sleep(0.25)
        if r: geoc[k] = [float(r[0]['X']), float(r[0]['Y'])]; return geoc[k]
    geoc[k] = None; return None
projs = {}
for b in range(1, 5):
    for p in L(b):
        if not p.get('x') and p['project'] not in ('N.A.', 'RESIDENTIAL APARTMENTS', 'LANDED HOUSING DEVELOPMENT') and any(t['typeOfSale'] == '1' for t in p['transaction']) and not any(t['typeOfSale'] == '3' for t in p['transaction']):
            g = geocode(p['project'], p['street'])
            if g: p['x'], p['y'] = str(g[0]), str(g[1])
        if not p.get('x') or p['project'] in ('N.A.', 'RESIDENTIAL APARTMENTS', 'LANDED HOUSING DEVELOPMENT'): continue
        tx = [t for t in p['transaction'] if t['propertyType'] in ('Condominium', 'Apartment', 'Executive Condominium') and t['noOfUnits'] == '1']
        if not tx: continue
        k = p['project'] + '|' + p['street']
        d = projs.setdefault(k, dict(name=p['project'], street=p['street'], x=float(p['x']), y=float(p['y']), seg=p.get('marketSegment', ''), tx=[]))
        d['tx'] += tx

# completed-project resale psf points (3BR+, last 12 months) for premium benchmark
resale_pts = []
for d in projs.values():
    for t in d['tx']:
        if t['typeOfSale'] == '3' and float(t['area']) >= 80 and ym(t['contractDate']) > NOW - 12:
            resale_pts.append((d['x'], d['y'], float(t['price']) / (float(t['area']) * SQFT)))
newsale_pts = []
for d in projs.values():
    for t in d['tx']:
        if t['typeOfSale'] == '1' and float(t['area']) >= 80 and ym(t['contractDate']) > NOW - 12:
            newsale_pts.append((d['name'], d['x'], d['y'], float(t['price']) / (float(t['area']) * SQFT)))

# rents from completed projects, located by caveat coordinates
coords = {(d['name'], d['street']): (d['x'], d['y']) for d in projs.values()}
rent_pts = []
for f in sorted(glob.glob('rent_*.json')):
    for p in json.loads(open(f, encoding='latin-1').read())['Result']:
        if not p.get('x'): continue
        for r in p['rental']:
            if r.get('noOfBedRoom') == '3': rent_pts.append((float(p['x']), float(p['y']), r['rent']))

hdbgeo = json.load(open('hdbgeo.json'))
rows = json.load(open('hdb.json')); mx = max(r['month'] for r in rows); cut = f"{int(mx[:4]) - 1}-{mx[5:]}"
hdb = [(hdbgeo[r['block'] + '|' + r['street_name']][0], hdbgeo[r['block'] + '|' + r['street_name']][1], float(r['resale_price']))
       for r in rows if r['month'] > cut and r['flat_type'] in ('5 ROOM', 'EXECUTIVE') and (r['block'] + '|' + r['street_name']) in hdbgeo]

nid = max(p['id'] for p in D['projects']) + 1
added = []
for k, d in projs.items():
    tx = d['tx']
    if any(t['typeOfSale'] == '3' for t in tx): continue          # already has resales: completed
    news = [t for t in tx if t['typeOfSale'] == '1']
    if not news: continue
    first = min(ym(t['contractDate']) for t in news)
    if first < (2021 * 12): continue
    t0 = tx[0]; ten = t0['tenure']; fh = ten.startswith('Freehold') or ten.startswith(('999', '956'))
    big = [t for t in tx if float(t['area']) >= 80]
    if not big: continue
    dv = dev.get(k, {})
    hist = sorted(dv.get('hist', []))
    last = hist[-1] if hist else None
    units = max((h[5] or 0) for h in hist) if hist else None
    sold = last[3] if last else len(news)
    sales12 = sum((h[2] or 0) for h in hist if h[0] + 2000 * 12 > NOW - 12) if hist else len([t for t in news if ym(t['contractDate']) > NOW - 12])
    launch = min(first, (hist[0][0] + 2000 * 12)) if hist else first
    pr = pipe_raw.get(d['name'].title().upper()) or pipe_raw.get(d['name'])
    m = re.search(r"from (\d{4})", ten)
    if pr and str(pr.get('expectedTOPYear', 'na')).isdigit(): top, topsrc = int(pr['expectedTOPYear']), 'ura'
    elif m and not fh: top, topsrc = int(m.group(1)) + 4, 'lease'
    else: top, topsrc = launch // 12 + 4, 'launch'
    rows3 = []
    for t in big:
        sqm = float(t['area']); pz = float(t['price'])
        rows3.append((ym(t['contractDate']) - NOW, round(sqm * SQFT), t['floorRange'], int(pz), round(pz / (sqm * SQFT)), int(t['typeOfSale'])))
    rec = [r[4] for r in rows3 if r[0] > -12] or [r[4] for r in rows3 if r[0] > -24]
    early = sorted(rows3, key=lambda r: r[0])[:max(5, len(rows3) // 10)]
    x, y = d['x'], d['y']; lat, lon = to_latlon(y, x)
    mn, md, mc = nearest_mrt(x, y)
    sc = schools_near(x, y)
    near_res = [p for px, py, p in resale_pts if math.hypot(px - x, py - y) <= 1500]
    rp = med(near_res) if len(near_res) >= 10 else None
    near_new = [p for nm, px, py, p in newsale_pts if nm != d['name'] and math.hypot(px - x, py - y) <= 2000]
    q3 = [r[3] for r in rows3 if r[1] < 1130 and r[0] > -12] or [r[3] for r in rows3 if r[1] < 1130 and r[0] > -24]
    r3 = [rt for px, py, rt in rent_pts if math.hypot(px - x, py - y) <= 1000]
    h5 = [h[2] for h in hdb if math.hypot(h[0] - x, h[1] - y) <= 1500]
    fb = min(((hav(lat, lon, f['lat'], f['lon']), f) for f in fut), key=lambda t: t[0])
    w = walk.get((d['name'].title(), d['street'].title()))
    pid = nid; nid += 1
    p = dict(id=pid, uc=True, name=d['name'].title(), street=d['street'].title(), seg=d['seg'], district=int(t0['district']),
             tenure='Freehold' if ten.startswith('Freehold') else ten.replace(' yrs lease commencing from', ' yrs from'), fh=fh,
             type='EC' if t0['propertyType'] == 'Executive Condominium' else 'Condo', top=top, topsrc=topsrc,
             developer=dv.get('developer'), launch=launch - NOW, units=units, sold=sold,
             soldPct=round(sold / units, 3) if units else None, sales12=sales12,
             psfNow=med(rec), launchPsf=med([r[4] for r in early]), nearResalePsf=rp,
             premium=round(med(rec) / rp - 1, 3) if rp and rec and len(rec) >= 3 else None,
             benchPsf=med(near_new) if len(near_new) >= 5 else None,
             mrt=mn, mrtCodes=mc, mrtM=md, walkMrt=w[0] if w else None, walkM=w[1] if w else None,
             schools=sc[:4], nSchools=len(sc), hotSchools=sum(1 for s in sc if s[2]),
             fut=[fb[1]['name'], fb[1]['line'], round(fb[0])] if fb[0] <= 1000 else None,
             pipeUnits=sum(q['units'] for q in pipe if q['name'].upper() != d['name'].upper() and math.hypot(q['x'] - x, q['y'] - y) <= 2000),
             pipeN=sum(1 for q in pipe if q['name'].upper() != d['name'].upper() and math.hypot(q['x'] - x, q['y'] - y) <= 2000),
             q3=med(q3), hdb5=med(h5), hdbN=len(h5), upRatio=round(med(q3) / med(h5), 2) if q3 and len(h5) >= 20 else None,
             rent={'3': [med(r3), len(r3)]} if len(r3) >= 5 else {},
             yield_=None, resale12=0, resale12big=0, resaleAll=0, cagr=None, psfThen=None)
    p['yield'] = round(med(r3) * 12 / med(q3), 4) if len(r3) >= 5 and q3 else None
    del p['yield_']
    D['projects'].append(p)
    for r in rows3: D['tx'].append([pid, *r])
    added.append(p)

# supply within 2 km for every project: other under-construction projects + URA pipeline (deduped by name)
sup = {}
for p in added:
    xy = coords.get((p['name'].upper(), p['street'].upper())) or geoc.get(p['name'].upper() + '|' + p['street'].upper())
    if xy and p['units']: sup[p['name'].upper()] = (xy[0], xy[1], p['units'], p['top'])
for q in pipe:
    sup.setdefault(q['name'].upper(), (q['x'], q['y'], q['units'], q['top']))
allxy = {(d['name'].title(), d['street'].title()): (d['x'], d['y']) for d in projs.values()}
for p in D['projects']:
    xy = allxy.get((p['name'], p['street']))
    if not xy: continue
    near = [(n, u) for n, (sx, sy, u, t) in sup.items() if n != p['name'].upper() and math.hypot(sx - xy[0], sy - xy[1]) <= 2000]
    p['pipeUnits'] = sum(u for n, u in near); p['pipeN'] = len(near)
json.dump([[k.title(), *v] for k, v in sup.items()], open('supply.json', 'w'))
json.dump(D, open('data2.json', 'w'), separators=(',', ':'))
json.dump([[p['name'].upper(), p['street'].upper()] + list(allxy.get((p['name'], p['street']), (None, None))) for p in added if not p['walkM']], open('uc_walk_todo.json', 'w'))
json.dump(geoc, open('uc_geo.json', 'w'))
print(len(added), 'under-construction projects;', sum(1 for p in added if p['units']), 'with developer units')
for p in added:
    if p['name'] in ('Chuan Park', 'The Orie'): print({k: p[k] for k in ('name', 'top', 'units', 'soldPct', 'psfNow', 'nearResalePsf', 'premium', 'mrt', 'mrtM', 'yield', 'upRatio', 'pipeUnits')})
