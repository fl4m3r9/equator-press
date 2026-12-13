import json,os,urllib.request,time,concurrent.futures as cf
from svy21 import to_latlon
st=[s for s in json.load(open('stations.json')) if not s['future']]
pts=[(s['name'],p) for s in st for p in ([q for q in s['pts'] if q[4]] or s['pts'])]
todo=[t for t in json.load(open('uc_walk_todo.json')) if t[2]]
cache=json.load(open('walk.json')) if os.path.exists('walk.json') else {}
todo=[t for t in todo if t[0]+'|'+t[1] not in cache]
def one(t):
    n,s,x,y=t
    cand=sorted(pts,key=lambda q:(q[1][0]-x)**2+(q[1][1]-y)**2)[:6]
    lat,lon=to_latlon(y,x)
    u="https://routing.openstreetmap.de/routed-foot/table/v1/foot/"+";".join([f"{lon},{lat}"]+[f"{p[3]},{p[2]}" for _,p in cand])+"?sources=0&annotations=distance"
    for a in range(4):
        try:
            ds=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"condo-screener/1.0"}),timeout=30))['distances'][0][1:]
            i=min(range(len(ds)),key=lambda j:ds[j] if ds[j] is not None else 1e9); return n+'|'+s,[cand[i][0],round(ds[i])]
        except Exception: time.sleep(2*(a+1))
    return n+'|'+s,None
with cf.ThreadPoolExecutor(4) as ex:
    for i,(k,v) in enumerate(ex.map(one,todo)):
        if v: cache[k]=v
        if i%25==0: json.dump(cache,open('walk.json','w'))
json.dump(cache,open('walk.json','w'));print('done',len(todo))
