import json,urllib.request
d=json.load(urllib.request.urlopen("https://data.gov.sg/api/action/datastore_search?resource_id=d_da00b36ca8c831322fa0bb2a3378a476&limit=10",timeout=60))
row=[r for r in d['result']['records'] if r['DataSeries'].strip()=='Non-Landed'][0]
out={}
for k,v in row.items():
    if k.endswith('Q') and v not in ('na',''):
        y,q=int(k[:4]),int(k[4]); out[(y*12+(q-1)*3+1)]=float(v)   # mid-quarter month index
json.dump(out,open('ppi.json','w'));print('PPI quarters',len(out),'latest',max(out))
