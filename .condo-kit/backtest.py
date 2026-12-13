"""Backtest: score completed projects as of Sep 2021 using only data known then (caveat archive Jun 2017-Sep 2021,
price index to 2021), then measure what happened Oct 2021 - Sep 2026. Writes backtest.json and adds it to data2.json.
Location, amenity and school inputs use today's values (small look-ahead: a few MRT stations/malls opened since 2021)."""
import json, math, re, statistics as st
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
T0 = 2021 * 12 + 8          # Sep 2021 (month index)
T1 = T0 + 60                # Sep 2026
START = min(r[0] for v in H.values() for r in v)
clamp = lambda v, a=0, b=1: max(a, min(b, v))

# ---- seller costs (same as page: first-property buyer, BSD by purchase date, 2.5% capital, $8k legal each side, 1%+1% agents, SSD) ----
def bsd(p, m):
    if m < 2018 * 12 + 1: tiers = [(180e3, .01), (180e3, .02), (1e18, .03)]
    elif m < 2023 * 12 + 1: tiers = [(180e3, .01), (180e3, .02), (640e3, .03), (1e18, .04)]
    else: tiers = [(180e3, .01), (180e3, .02), (640e3, .03), (500e3, .04), (1500e3, .05), (1e18, .06)]
    d, r = 0, p
    for w, x in tiers:
        a = min(r, w); d += a * x; r -= a
        if r <= 0: break
    return d
def ssd(buy_m, yrs):
    if buy_m >= 2025 * 12 + 6: return .16 if yrs < 1 else .12 if yrs < 2 else .08 if yrs < 3 else .04 if yrs < 4 else 0
    return .12 if yrs < 1 else .08 if yrs < 2 else .04 if yrs < 3 else 0
def roi(b, s, buy_m, yrs, rate=.025, legal=8000, ab=.01, asell=.01):
    duty = bsd(b, buy_m)
    costs = duty + legal + b * ab + (b + duty) * rate * yrs + s * asell + legal + s * ssd(buy_m, yrs)
    return (s - b - costs) / b

def score_at(p, rows, t):
    """rows: archive rows for project (abs month, sqm, floor, price, sale) known at time t."""
    known = [r for r in rows if r[0] <= t]
    # profit: resales in the 5 years to t, matched to purchases >=36 months earlier (oldest unclaimed)
    asc = sorted(known); used = set(); matched = []; unmatched = []
    for i, (m, sqm, fl, pr, sale) in enumerate(asc):
        if sale != 3: continue
        hit = None
        for j in range(i):
            c = asc[j]
            if c[0] > m - 36: break
            if j in used or c[2] != fl or abs(c[1] - sqm) > 0.6: continue
            hit = j; break
        if m <= t - 60 or sqm < 80:
            if hit is not None: used.add(hit)
            continue
        if hit is not None:
            used.add(hit); c = asc[hit]; matched.append(roi(c[3], pr, c[0], (m - c[0]) / 12))
        else: unmatched.append((m, sqm, pr))
    est = []
    ten = p.get('tenure', ''); ly = None
    mm = re.search(r'from (\d{4})', ten)
    if mm and not p.get('fh'): ly = int(mm.group(1)) + 1
    elif p.get('top'): ly = p['top'] - 4
    if ly and ly >= 2007 and ly * 12 + 5 < START - 6:
        launch = ly * 12 + 5
        early = [r for r in asc if r[0] < START + 24 and r[4] != 1]
        if len(early) >= 3:
            for m, sqm, pr in unmatched:
                same = [r[3] / (r[1] * SQFT) for r in early if abs(r[1] - sqm) <= 3] or [r[3] / (r[1] * SQFT) for r in early]
                bp = st.median(same) * ppi(launch) / ppi(st.median([r[0] for r in early])) * sqm * SQFT
                est.append(roi(bp, pr, launch, (m - launch) / 12))
    def sc(a):
        a = sorted(a); med = a[len(a) // 2]; win = sum(x > 0 for x in a) / len(a)
        return 20 * clamp(med / .30) + 10 * win
    big = [r for r in known if r[1] >= 80 and r[4] != 1]
    if len(matched) >= 5 or (len(matched) >= 3 and not est): pro = sc(matched)
    elif len(matched) + len(est) >= 3: pro = sc(matched * 2 + est)
    else:
        a = [r[3] / (r[1] * SQFT) for r in big if r[0] > t - 12]
        b0 = min((r[0] for r in big), default=None)
        z = [r[3] / (r[1] * SQFT) for r in big if b0 is not None and r[0] <= b0 + 12]
        yrs = (t - b0) / 12 if b0 is not None else 0
        if len(a) >= 2 and len(z) >= 2 and yrs >= 2:
            g = (st.median(a) / st.median(z)) ** (1 / yrs) - 1
            e5 = roi(1e6, 1e6 * (1 + g) ** 5, t, 5)
            pro = 20 * clamp(e5 / .30) + (5 if e5 > 0 else 0)
            if matched or est: pro = (pro + sc(matched + est)) / 2
        else: pro = 0
    res12 = sum(1 for r in known if r[4] == 3 and r[0] > t - 12)
    liq = 12.5 * clamp(res12 / 40) + 12.5 * (clamp(res12 / p['units'] / .05) if p.get('units') else clamp(res12 / 40))
    w = p.get('walkM') or round(p['mrtM'] * 1.3)
    mrt = 20 * clamp((1200 - w) / 800)
    am = 0 if not p.get('mall') else 9 * clamp((1500 - p['mall'][1]) / 1000) + 3 * clamp((800 - (p.get('supM') or 9999)) / 500) + 3 * clamp((1200 - (p.get('hawkM') or 9999)) / 800)
    sch = (6 if p['nSchools'] else 0) + (4 if p.get('hotSchools') else 0)
    return dict(pro=pro, liq=liq, mrt=mrt, am=am, sch=sch, res12=res12, nm=len(matched))
MAXP = dict(pro=30, liq=25, mrt=20, am=15, sch=10)
PRESETS = {'yours': dict(pro=30, liq=25, mrt=20, am=15, sch=10), 'tested': dict(pro=25, liq=30, mrt=10, am=10, sch=25)}
def total(s, w):
    raw = sum(w[k] * s[k] / MAXP[k] for k in MAXP)
    return round(min(raw, 54) if (s['pro'] / MAXP['pro'] < .2 and s['nm'] >= 5) else raw)

hk = {k.upper(): k for k in H}
import os
PRESET = os.environ.get('PRESET', 'yours')
rows_out = []
for p in D['projects']:
    if p.get('uc'): continue
    k = hk.get(p['name'].upper() + '|' + p['street'].upper())
    if not k: continue
    rows = [tuple(r) for r in H[k]]
    top = p.get('top')
    if not p.get('fh') and (not top or top < 2007 or top > 2020): continue      # leasehold under ~15 yrs in 2021, completed by 2020
    if p.get('fh') and top and top > 2020: continue
    if not ((p.get('units') or 0) >= 200 or sum(1 for r in rows if r[4] == 3 and r[0] <= T0) >= 15): continue
    def med_psf(a, b):
        x = [r[3] / (r[1] * SQFT) for r in rows if a < r[0] <= b and r[4] == 3 and r[1] >= 80]
        return (st.median(x), len(x)) if len(x) >= 3 else (None, len(x))
    p0, n0 = med_psf(T0 - 12, T0); p1, n1 = med_psf(T1 - 12, T1)
    if not p0 or not p1: continue
    s = score_at(p, rows, T0)
    g = p1 / p0 - 1
    q3 = [r[3] for r in rows if T0 - 12 < r[0] <= T0 and r[4] == 3 and 80 <= r[1] < 105]
    b = st.median(q3) if q3 else 1.5e6
    net = roi(b, b * (1 + g), T0, 5)
    rows_out.append(dict(name=p['name'], score=total(s, PRESETS[PRESET]), scores={k: total(s, w) for k, w in PRESETS.items()}, pro=s['pro'], liq=s['liq'], mrt=s['mrt'], am=s['am'], sch=s['sch'],
                         growth=g, cagr=(1 + g) ** (1 / 5) - 1, net=net, res26=sum(1 for r in rows if r[4] == 3 and r[0] > T1 - 12)))

def rank(a):
    o = sorted(range(len(a)), key=lambda i: a[i]); r = [0] * len(a)
    for i, j in enumerate(o): r[j] = i
    return r
def spearman(x, y):
    rx, ry = rank(x), rank(y); n = len(x)
    mx, my = sum(rx) / n, sum(ry) / n
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    return num / math.sqrt(sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry))
N = len(rows_out)
def summarise(key):
  for r in rows_out: r['score'] = r['scores'][key]
  rs = sorted(rows_out, key=lambda r: -r['score'])
  groups = []
  for lab, lo, hi in (('Winning (75+)', 75, 999), ('Watchlist (55–74)', 55, 74), ('Avoid (<55)', -1, 54)):
    g = [r for r in rows_out if lo <= r['score'] <= hi]
    if g:
        groups.append(dict(label=lab, n=len(g), cagr=st.median(r['cagr'] for r in g), net=st.median(r['net'] for r in g),
                           win=sum(r['net'] > 0 for r in g) / len(g), res=st.median(r['res26'] for r in g)))
  quint = []
  for i in range(5):
    g = rs[i * N // 5:(i + 1) * N // 5]
    quint.append(dict(label=['Top fifth','2nd fifth','3rd fifth','4th fifth','Bottom fifth'][i], lo=g[-1]['score'], hi=g[0]['score'], n=len(g),
                      cagr=st.median(r['cagr'] for r in g), net=st.median(r['net'] for r in g), win=sum(r['net'] > 0 for r in g) / len(g)))
  corr = {k: spearman([r[k] for r in rows_out], [r['growth'] for r in rows_out]) for k in ('score', 'pro', 'liq', 'mrt', 'am', 'sch')}
  liqc = spearman([r['score'] for r in rows_out], [r['res26'] for r in rows_out])
  return dict(groups=groups, quint=quint, corr=corr, liqCorr=liqc)
mkt = (ppi(T1 - 4) / ppi(T0 - 1)) ** (1 / 5) - 1
out = dict(n=N, t0=T0, t1=T1, market=mkt, presets={k: summarise(k) for k in PRESETS}, weights=PRESETS)
json.dump(out, open('backtest.json', 'w'), indent=1)
D['backtest'] = out
json.dump(D, open('data2.json', 'w'), separators=(',', ':'))
print('projects', N, '| market index cagr', round(mkt, 4))
for k, o in out['presets'].items():
    print('==', k, PRESETS[k], '| score vs growth', round(o['corr']['score'], 3), '| score vs 2026 liquidity', round(o['liqCorr'], 3))
    for g in o['groups']: print(f"  {g['label']:20} n={g['n']:3}  growth/yr {g['cagr']:.2%}  net 5y {g['net']:.1%}  in profit {g['win']:.0%}")
    for q in o['quint']: print(f"  {q['label']:13} score {q['lo']}-{q['hi']} n={q['n']}  growth/yr {q['cagr']:.2%}  net 5y {q['net']:.1%}  in profit {q['win']:.0%}")
print('pillar rank correlation with 5-yr growth:', {k: round(v, 3) for k, v in out['presets']['yours']['corr'].items() if k != 'score'})

