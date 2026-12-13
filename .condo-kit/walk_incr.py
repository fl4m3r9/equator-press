import json,math,urllib.request,concurrent.futures as cf,time
from svy21 import to_latlon
st=[s for s in json.load(open('stations.json')) if not s['future']]
pts=[]
for s in st:
    ex=[p for p in s['pts'] if p[4]] or s['pts']
    for p in ex: pts.append((s['name'],p))
L=lambda b: json.loads(open(f'tx{b}.json',encoding='latin-1').read())['Result']
projs={}
for b in range(1,5):
    for p in L(b):
        if p.get('x'): projs[p['project']+'|'+p['street']]=(float(p['x']),float(p['y']))
d=json.load(open('data.json'))
want={(p['name'],p['street']) for p in d['projects'] if p['mrtM']<=1500 and p['nSchools']>0 and (p['resaleAll']>=25)}
import os
cache=json.load(open('walk.json')) if os.path.exists('walk.json') else {}
keep={k for k in projs if tuple(x.title() for x in k.split('|')) in want and k not in cache}
projs={k:v for k,v in projs.items() if k in keep}
print(len(projs),flush=True)
def one(item):
    k,(x,y)=item
    near=sorted(pts,key=lambda q:(q[1][0]-x)**2+(q[1][1]-y)**2)
    seen=[];cand=[]
    for nm,p in near:
        cand.append((nm,p))
        if nm not in seen: seen.append(nm)
        if len(cand)>=6: break
    lat,lon=to_latlon(y,x)
    coords=";".join([f"{lon},{lat}"]+[f"{p[3]},{p[2]}" for _,p in cand])
    u=f"https://routing.openstreetmap.de/routed-foot/table/v1/foot/{coords}?sources=0&annotations=distance"
    for a in range(4):
        try:
            d=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"condo-screener/1.0"}),timeout=30))
            ds=d['distances'][0][1:]
            i=min(range(len(ds)),key=lambda j:ds[j] if ds[j] is not None else 1e9)
            return k,(cand[i][0],round(ds[i]))
        except Exception: time.sleep(2*(a+1))
    return k,None
out=dict(cache)
with cf.ThreadPoolExecutor(4) as ex:
    for n,(k,v) in enumerate(ex.map(one,projs.items())):
        if v: out[k]=v
        if n%50==0:
            json.dump(out,open('walk.json','w')); print(n,flush=True)
json.dump(out,open('walk.json','w'));print('done',len(out))
