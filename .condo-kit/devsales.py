import json,urllib.request,time,os,datetime
K=os.environ['URA_KEY'];T=open('.token').read().strip()
dev={}
today=datetime.date.today()
for y in range(20,today.year%100+1):
  for m in range(1,13):
    if (2000+y,m)>(today.year,today.month): break
    r=None
    for a in range(3):
      try:
        r=json.loads(urllib.request.urlopen(urllib.request.Request(f"https://eservice.ura.gov.sg/uraDataService/invokeUraDS/v1?service=PMI_Resi_Developer_Sales&refPeriod={m:02d}{y}",headers={"AccessKey":K,"Token":T,"User-Agent":"curl"}),timeout=60).read().decode('latin-1'))['Result'];break
      except Exception: time.sleep(2)
    for p in r or []:
      e=dev.setdefault(p['project']+'|'+p['street'],dict(project=p['project'],street=p['street'],developer=p.get('developer'),seg=p.get('marketSegment'),hist=[]))
      for s in p['developerSales']: e['hist'].append([y*12+m-1,s.get('medianPrice'),s.get('soldInMonth'),s.get('soldToDate'),s.get('launchedToDate'),s.get('unitsAvail')])
json.dump(dev,open('devsales.json','w'));print('developer sales projects',len(dev))
