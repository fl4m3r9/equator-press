import json,os,urllib.request,urllib.parse,time
cache={x['name']:x for x in json.load(open('pipe_geo.json'))} if os.path.exists('pipe_geo.json') else {}
p=[x for x in json.load(open('pipe.json'))['Result'] if x['noOfCondo']+x['noOfApartment']>0]
out=[]
for x in p:
    c=cache.get(x['project'])
    if not c:
        s=x['street'].split('/')[0]
        for a in range(4):
            try: r=json.load(urllib.request.urlopen("https://www.onemap.gov.sg/api/common/elastic/search?"+urllib.parse.urlencode(dict(searchVal=s,returnGeom="Y",getAddrDetails="N",pageNum=1)),timeout=30))['results'];break
            except Exception: time.sleep(3); r=[]
        if not r: continue
        c=dict(x=float(r[0]['X']),y=float(r[0]['Y'])); time.sleep(0.25)
    out.append(dict(name=x['project'],units=x['noOfCondo']+x['noOfApartment'],top=x['expectedTOPYear'],x=c['x'],y=c['y']))
json.dump(out,open('pipe_geo.json','w'));print('pipeline projects',len(out))
