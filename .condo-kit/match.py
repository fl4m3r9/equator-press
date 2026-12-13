"""Match each resale / sub-sale to the seller's purchase using the caveat archive (hist.json, Jun 2017+).
Resales: oldest unused earlier sale, same floor band and size (±0.6 sqm), at least 36 months earlier.
Sub-sales: oldest unused developer sale, same floor band and size, at least 6 months earlier.
Unmatched resales in projects launched before the archive (and from 2007): purchase estimated at launch,
using the project's own early-archive psf backdated with URA's non-landed price index.
Appends [bm, bp, est] to each displayed tx row."""
import json, collections, statistics as st, re
SQFT = 10.7639
D = json.load(open('data2.json')); NOW = D['asOf']
H = json.load(open('hist.json'))
PPI = {int(k): v for k, v in json.load(open('ppi.json')).items()}
pq = sorted(PPI)
def ppi(m):
    if m <= pq[0]: return PPI[pq[0]]
    if m >= pq[-1]: return PPI[pq[-1]]
    for a, b in zip(pq, pq[1:]):
        if a <= m <= b: return PPI[a] + (PPI[b] - PPI[a]) * (m - a) / (b - a)
start = min(r[0] for v in H.values() for r in v)
proj = {p['id']: p for p in D['projects']}
hk = {k.upper(): k for k in H}
found, est = {}, {}
for pid, p in proj.items():
    k = hk.get(p['name'].upper() + '|' + p['street'].upper())
    asc = sorted(H.get(k, [])) if k else []
    if not asc: continue
    used = set()
    for i, (m, sqm, fl, price, sale) in enumerate(asc):
        if sale == 1: continue
        gap = 6 if sale == 2 else 36
        for j in range(i):
            c = asc[j]
            if c[0] > m - gap: break
            if j in used or c[2] != fl or abs(c[1] - sqm) > 0.6 or (sale == 2 and c[4] != 1): continue
            used.add(j); found[(pid, m, price, fl)] = (c[0], c[3]); break
    # launch estimate for projects launched before the archive
    if p.get('uc'): continue
    ten = p.get('tenure', ''); ly = None
    mm = re.search(r'from (\d{4})', ten)
    if mm and not p.get('fh'): ly = int(mm.group(1)) + 1
    elif p.get('top'): ly = p['top'] - 4
    if not ly or ly < 2007: continue
    launch = ly * 12 + 5
    if launch >= start - 6: continue
    early = [r for r in asc if r[0] < start + 24 and r[4] != 1]
    if len(early) < 3: continue
    for (m, sqm, fl, price, sale) in asc:
        if sale != 3 or (pid, m, price, fl) in found: continue
        same = [r[3] / (r[1] * SQFT) for r in early if abs(r[1] - sqm) <= 3] or [r[3] / (r[1] * SQFT) for r in early]
        anchor_m = st.median([r[0] for r in early])
        bpsf = st.median(same) * ppi(launch) / ppi(anchor_m)
        est[(pid, m, price, fl)] = (launch, round(bpsf * sqm * SQFT, -3))
stat = collections.Counter(); cov = collections.defaultdict(lambda: [0, 0, 0])
out = []
for row in D['tx']:
    pid, m, sqft, fl, price, psf, sale = row[:7]
    r = list(row[:7])
    if sale != 1:
        key = (pid, NOW + m, price, fl)
        c = cov[pid]; c[2] += 1; stat['sales'] += 1
        if key in found:
            f = found[key]; r += [f[0] - NOW, f[1], 0]; c[0] += 1; stat['matched'] += 1
        elif key in est:
            f = est[key]; r += [f[0] - NOW, f[1], 1]; c[1] += 1; stat['est'] += 1
    out.append(r)
D['tx'] = out; D['histStart'] = start
for p in D['projects']: p['matchCov'] = cov[p['id']] if p['id'] in cov else [0, 0, 0]
json.dump(D, open('data2.json', 'w'), separators=(',', ':'))
s = stat['sales']
print(f"archive from {divmod(start,12)} | resales+sub-sales {s}: matched {stat['matched']} ({stat['matched']/s:.0%}), estimated {stat['est']} ({stat['est']/s:.0%}), unknown {s-stat['matched']-stat['est']} ({(s-stat['matched']-stat['est'])/s:.0%})")
