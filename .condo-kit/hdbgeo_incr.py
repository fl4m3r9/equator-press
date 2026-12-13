import json,os,urllib.request,urllib.error,urllib.parse,time
rows=json.load(open('hdb.json')); mx=max(r['month'] for r in rows); cut=f"{int(mx[:4])-1}-{mx[5:]}"
cache=json.load(open('hdbgeo.json')) if os.path.exists('hdbgeo.json') else {}
need=sorted({r['block']+'|'+r['street_name'] for r in rows if r['month']>cut and r['flat_type'] in ('4 ROOM','5 ROOM','EXECUTIVE')}-set(cache))
print('new HDB addresses',len(need))
try: urllib.request.urlopen("https://www.onemap.gov.sg/api/common/elastic/search?searchVal=Clementi&returnGeom=Y&getAddrDetails=N&pageNum=1",timeout=20).read()
except urllib.error.HTTPError as e:
    if e.code in (401,403): print('OneMap search needs sign-in (HTTP',e.code,') - skipping HDB geocoding, cached blocks kept'); need=[]
except Exception as e: print('OneMap probe failed',e)
for a in need:
    blk,st=a.split('|')
    for t in range(4):
        try:
            res=json.load(urllib.request.urlopen("https://www.onemap.gov.sg/api/common/elastic/search?"+urllib.parse.urlencode(dict(searchVal=f"{blk} {st}",returnGeom="Y",getAddrDetails="Y",pageNum=1)),timeout=30))['results'];break
        except Exception: time.sleep(3); res=[]
    hit=[x for x in res if x.get('BLK_NO','')==blk] or res
    if hit: cache[a]=(float(hit[0]['X']),float(hit[0]['Y']))
    time.sleep(0.25)
json.dump(cache,open('hdbgeo.json','w'))
