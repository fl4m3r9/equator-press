"""Merge looked-up project facts (developer, blocks, units, site area) into data2.json and
derive developer grouping keys for the developer track-record rating."""
import json, glob, re, os
D = json.load(open('data2.json'))
facts = {}
for f in sorted(glob.glob('verify2/out_*.json')):
    try: facts.update(json.load(open(f)))
    except Exception: pass
if os.path.exists('facts_cache.json'):          # facts carried from earlier refreshes
    old = json.load(open('facts_cache.json')); old.update(facts); facts = old
json.dump(facts, open('facts_cache.json', 'w'))

ALIAS = [  # brand groups: (pattern, display key)
    (r'city developments|\bcdl\b|millennium', 'CDL'), (r'capitaland|capita ?land|ascott', 'CapitaLand'),
    (r'far east', 'Far East Organization'), (r'frasers', 'Frasers Property'), (r'\buol\b|united overseas land', 'UOL'),
    (r'singapore land|singland', 'Singapore Land'), (r'guocoland|guoco', 'GuocoLand'), (r'keppel', 'Keppel'),
    (r'wing tai', 'Wing Tai'), (r'ho bee', 'Ho Bee'), (r'allgreen', 'Allgreen'), (r'hoi hup', 'Hoi Hup'),
    (r'sim lian', 'Sim Lian'), (r'qingjian', 'Qingjian'), (r'mcl land', 'MCL Land'), (r'hong leong', 'Hong Leong'),
    (r'bukit sembawang', 'Bukit Sembawang'), (r'oxley', 'Oxley'), (r'fragrance', 'Fragrance'), (r'roxy', 'Roxy-Pacific'),
    (r'chip eng seng', 'Chip Eng Seng'), (r'sing holdings', 'Sing Holdings'), (r'bukit timah', None),
    (r'tiong seng', 'Tiong Seng'), (r'hao yuan', 'Hao Yuan'), (r'kingsford', 'Kingsford'), (r'perennial', 'Perennial'),
    (r'lendlease', 'Lendlease'), (r'mcc land', 'MCC Land'), (r'china construction|cscec', 'China Construction'),
    (r'sunway', 'Sunway'), (r'gamuda', 'Gamuda'), (r'tuan sing', 'Tuan Sing'), (r'heeton', 'Heeton'),
    (r'koh brothers', 'Koh Brothers'), (r'kheng leong', 'Kheng Leong'), (r'pidemco', 'CapitaLand'),
    (r'el development|evan lim', 'EL Development'), (r'macly', 'Macly'), (r'sustained land', 'Sustained Land'),
    (r'wee hur', 'Wee Hur'), (r'ying yuan', 'Ying Yuan'), (r'qualitas', 'Qualitas'), (r'bollinger', 'Bollinger'),
    (r'nanshan', 'Nanshan'), (r'kingdom|tsky', 'TSKY'), (r'stc|sustained', 'Sustained Land'),
]
def keys(dev):
    if not dev: return []
    out = []
    for part in re.split(r'\s*(?:&|/|,|\+|\band\b|\bwith\b|;)\s*', dev, flags=re.I):
        t = part.strip().lower()
        if len(t) < 3: continue
        hit = None
        for pat, k in ALIAS:
            if re.search(pat, t): hit = k; break
        if hit is None:
            t2 = re.sub(r'\b(pte|ltd|limited|private|holdings?|group|singapore|corporation|corp|company|co|inc|\(s\)|development|developments|properties|property|land|realty|estates?|investments?)\b\.?', '', t)
            t2 = re.sub(r'[^a-z0-9 ]', ' ', t2).strip()
            if len(t2) < 3: continue
            hit = ' '.join(w.capitalize() for w in t2.split()[:3])
        if hit and hit not in out: out.append(hit)
    return out

n = dict(dev=0, blocks=0, units=0)
for p in D['projects']:
    f = facts.get(p['name'])
    if f:
        if f.get('developer'): p['developer'] = f['developer']; n['dev'] += 1
        if f.get('blocks'):
            try: p['blocks'] = int(f['blocks']); n['blocks'] += 1
            except Exception: pass
        if f.get('units') and not p.get('units'):
            try: p['units'] = int(f['units']); n['units'] += 1
            except Exception: pass
        if f.get('siteSqft'):
            try: p['siteSqft'] = float(f['siteSqft'])
            except Exception: pass
    p['devKeys'] = keys(p.get('developer'))
json.dump(D, open('data2.json', 'w'), separators=(',', ':'))
from collections import Counter
c = Counter(k for p in D['projects'] for k in p['devKeys'])
print('facts merged:', n, '| projects with developer', sum(1 for p in D['projects'] if p.get('developer')),
      '| top developers', c.most_common(12))
