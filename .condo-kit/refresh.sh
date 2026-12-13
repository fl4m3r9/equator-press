#!/usr/bin/env bash
# Monthly refresh for the Winning Condo Screener.
# Usage: URA_KEY=... bash refresh.sh   (run inside the folder holding these scripts and cached inputs)
set -euo pipefail
: "${URA_KEY:?set URA_KEY}"
UA="User-Agent: curl"
T=$(python3 - <<'PY'
import json,os,time,urllib.request
for a in range(6):
    try:
        r=json.loads(urllib.request.urlopen(urllib.request.Request("https://eservice.ura.gov.sg/uraDataService/insertNewToken/v1",headers={"AccessKey":os.environ['URA_KEY'],"User-Agent":"curl"}),timeout=30).read())
        if r.get('Result'): print(r['Result']); break
    except Exception: pass
    time.sleep(10)
PY
)
[ -n "$T" ] || { echo "Could not get URA token"; exit 1; }
echo "$T" > .token
# 1) caveats (last 5 years)
for b in 1 2 3 4; do
  curl -sS -m 180 -H "AccessKey: $URA_KEY" -H "Token: $T" -H "$UA" "https://eservice.ura.gov.sg/uraDataService/invokeUraDS/v1?service=PMI_Resi_Transaction&batch=$b" -o tx$b.json
done
# 2) rental contracts: latest 4 published quarters
python3 - <<'EOF'
import json,urllib.request,datetime,os
K=os.environ['URA_KEY'];T=open('.token').read().strip()
d=datetime.date.today();qs=[];y,q=d.year%100,(d.month-1)//3+1
while len(qs)<6:
    q-=1
    if q==0:q=4;y-=1
    qs.append(f"{y:02d}q{q}")
for f in [f for f in os.listdir('.') if f.startswith('rent_')]: os.remove(f)
got=[]
for p in ["%02dq%d"%(int(x[:2]),int(x[3])) for x in qs]+[]:
    try:
        r=urllib.request.urlopen(urllib.request.Request(f"https://eservice.ura.gov.sg/uraDataService/invokeUraDS/v1?service=PMI_Resi_Rental&refPeriod={p}",headers={"AccessKey":K,"Token":T,"User-Agent":"curl"}),timeout=180).read()
        if r.startswith(b'{"Status":"Success"') and len(got)<4: open(f"rent_{p}.json","wb").write(r); got.append(p)
    except Exception as e: print('rent',p,e)
print('rent quarters',got)
EOF
# 3) supply pipeline
curl -sS -m 120 -H "AccessKey: $URA_KEY" -H "Token: $T" -H "$UA" "https://eservice.ura.gov.sg/uraDataService/invokeUraDS/v1?service=PMI_Resi_Pipeline" -o pipe.json
# 4) HDB resale (last ~13 months) and geocode new blocks
python3 - <<'EOF'
import json,urllib.request,urllib.parse,time,datetime
rid="d_8b84c4ee58e3cfc0ece0d773c8ca6abc";rows=[]
cut=(datetime.date.today().replace(day=1)-datetime.timedelta(days=400)).strftime('%Y-%m')
for off in range(0,60000,10000):
    u=f"https://data.gov.sg/api/action/datastore_search?resource_id={rid}&limit=10000&offset={off}&sort="+urllib.parse.quote("month desc")
    for a in range(5):
        try: r=json.load(urllib.request.urlopen(u,timeout=60))['result']['records'];break
        except Exception: time.sleep(5)
    rows+=r
    if not r or r[-1]['month']<cut: break
    time.sleep(2)
json.dump(rows,open('hdb.json','w'));print('hdb rows',len(rows))
EOF
python3 hdbgeo_incr.py
python3 ppi.py || echo 'PPI fetch failed, using cached'
# 5) rebuild
python3 hist.py
python3 build.py
python3 pipe_geo.py
python3 walk_incr.py
python3 devsales.py
python3 build2.py
python3 build_uc.py
python3 walk_uc.py
python3 build2.py
python3 build_uc.py
python3 amen.py
python3 match.py
python3 build_facts.py
python3 backtest.py || echo 'backtest skipped'
python3 assemble.py
echo "Built condo-screener.html"
