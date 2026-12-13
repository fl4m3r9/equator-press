"""Maintain a growing archive of private non-landed caveats (since Jun 2017) for purchase matching.
hist.json: {"PROJECT|STREET": [[abs_month, sqm, floorRange, price, typeOfSale], ...]}"""
import json, os
TYPES = ('Condominium', 'Apartment', 'Executive Condominium')
ym = lambda cd: (2000 + int(cd[2:])) * 12 + int(cd[:2]) - 1
H = {}
if os.path.exists('hist.json'):
    H = {k: [tuple(r) for r in v] for k, v in json.load(open('hist.json')).items()}
def add(projects):
    n = 0
    for p in projects:
        if p['project'] in ('N.A.', 'RESIDENTIAL APARTMENTS', 'LANDED HOUSING DEVELOPMENT'): continue
        k = p['project'] + '|' + p['street']
        rows = H.setdefault(k, [])
        seen = set(rows)
        for t in p['transaction']:
            if t['propertyType'] not in TYPES or t['noOfUnits'] != '1': continue
            r = (ym(t['contractDate']), round(float(t['area']), 1), t['floorRange'], int(float(t['price'])), int(t['typeOfSale']))
            if r not in seen: rows.append(r); seen.add(r); n += 1
    return n
seed = 'hist/ura_dump_2022-06.json'
if os.path.exists(seed) and not H:
    d = json.loads(open(seed, encoding='latin-1').read())
    print('seed rows', add([p for k, v in d.items() if isinstance(v, list) for p in v]))
for b in range(1, 5):
    if os.path.exists(f'tx{b}.json'):
        print(f'tx{b} new rows', add(json.loads(open(f'tx{b}.json', encoding='latin-1').read())['Result']))
for k in H: H[k].sort()
json.dump(H, open('hist.json', 'w'), separators=(',', ':'))
allm = [r[0] for v in H.values() for r in v]
print('projects', len(H), 'rows', len(allm), 'from', divmod(min(allm), 12), 'to', divmod(max(allm), 12))
