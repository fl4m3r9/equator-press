import json,re,math,statistics as st,collections
SQFT=10.7639
L=lambda b: json.loads(open(f'tx{b}.json',encoding='latin-1').read())['Result']
sch=json.load(open('schools_moe.json'))
import os
TOPS=json.load(open('tops.json')) if os.path.exists('tops.json') else {}
APPROX=json.load(open('tops_approx.json'))
# MRT exits/stations
mrt=[]
for x in json.load(open('mrt.json')):
    n=x['SEARCHVAL']; m=re.match(r"(.+?) MRT STATION",n)
    if not m or 'BURGER' in n or n.startswith('JLG'): continue
    code=re.search(r"\(([A-Z]{2}\d+.*?)\)",n)
    mrt.append((m.group(1).title(),float(x['X']),float(x['Y']),code.group(1) if code else ''))
codes=collections.defaultdict(set)
for nm,_,_,c in mrt:
    for cc in re.split(r"\s*/\s*",c):
        if cc: codes[nm].add(cc)
def nearest_mrt(x,y):
    best=min(mrt,key=lambda s:(s[1]-x)**2+(s[2]-y)**2); d=math.hypot(best[1]-x,best[2]-y)
    return best[0],round(d),sorted(codes[best[0]])
def schools_near(x,y,r=1000):
    out=sorted((math.hypot(sx-x,sy-y),n) for n,(sx,sy) in sch.items())
    return [(n.title().replace("'S","'s").replace("Chij","CHIJ"),round(d)) for d,n in out if d<=r]
def ym(cd): return 2000+int(cd[2:]), int(cd[:2])
def mi(y,m): return y*12+m-1
NOW=max(mi(*ym(t['contractDate'])) for b in range(1,5) for p in L(b) for t in p['transaction'])
print('latest month',divmod(NOW,12))
SKIP={'N.A.','RESIDENTIAL APARTMENTS','LANDED HOUSING DEVELOPMENT'}
projs={}
for b in range(1,5):
  for p in L(b):
    if p['project'] in SKIP or not p.get('x'): continue
    tx=[t for t in p['transaction'] if t['propertyType'] in ('Condominium','Apartment','Executive Condominium') and t['noOfUnits']=='1']
    if not tx: continue
    key=p['project']+'|'+p['street']
    d=projs.setdefault(key,dict(name=p['project'],street=p['street'],x=float(p['x']),y=float(p['y']),seg=p.get('marketSegment',''),tx=[]))
    d['tx']+=tx
def utype(sqm):
    return '3BR' if sqm<105 else '4BR' if sqm<135 else '5BR+'
out=[];allrows=[]
for d in projs.values():
    tx=d['tx']; t0=tx[0]
    ten=t0['tenure']; m=re.search(r"from (\d{4})",ten)
    fh=ten.startswith('Freehold') or (m is None and '999' in ten)
    lease_yr=int(m.group(1)) if m else None
    news=[mi(*ym(t['contractDate'])) for t in tx if t['typeOfSale']=='1']
    if lease_yr and not ten.startswith(('999','956')) and int(re.match(r"\d+",ten).group())<200:
        top=lease_yr+4; topsrc='lease'
    elif news: top=min(news)//12+4; topsrc='launch'
    else: top=None; topsrc='unknown'
    if topsrc=='unknown' and d['name'].title() in APPROX: top=APPROX[d['name'].title()]; topsrc='approx'
    if d['name'].title() in TOPS: top=TOPS[d['name'].title()]; topsrc='verified'
    if top and top>2026: continue     # still under construction, no track record
    fhx=ten.startswith('Freehold') or ten.startswith(('999','956'))
    old = bool(top and top<2012 and not fhx)      # older leasehold: kept, hidden by default in the page
    rows=[]
    for t in tx:
        sqm=float(t['area']); y,mo=ym(t['contractDate']); pr=float(t['price'])
        rows.append(dict(m=mi(y,mo),sqm=sqm,sqft=round(sqm*SQFT),fl=t['floorRange'],p=pr,psf=round(pr/(sqm*SQFT)),s=int(t['typeOfSale'])))
    big=[r for r in rows if r['sqm']>=80]
    if not big: continue
    resale=[r for r in rows if r['s']==3]
    if not resale: continue
    r12=[r for r in resale if r['m']>NOW-12]
    big_rec=[r for r in big if r['m']>NOW-12]; big_old=[r for r in big if r['m']<=min(r['m'] for r in big)+12]
    first_m=min(r['m'] for r in big)
    med=lambda a:round(st.median([r['psf'] for r in a])) if a else None
    psf_now=med(big_rec) or med(sorted(big,key=lambda r:r['m'])[-5:])
    psf_then=med(big_old)
    yrs=(NOW-first_m)/12
    cagr=((psf_now/psf_then)**(1/yrs)-1) if psf_then and yrs>=2 and big_rec else None
    newb=[r for r in big if r['s']==1]
    launch_psf=med(newb)
    sn=schools_near(d['x'],d['y']); mn,md,mc=nearest_mrt(d['x'],d['y'])
    ptype=t0['propertyType']
    o=dict(id=len(out),name=d['name'].title(),street=d['street'].title(),seg=d['seg'],district=int(t0['district']),tenure=('Freehold' if ten.startswith('Freehold') else ten.replace(' yrs lease commencing from',' yrs from')),
        fh=fhx,old=old,type='EC' if ptype=='Executive Condominium' else 'Condo',top=top,topsrc=topsrc,
        mrt=mn,mrtCodes=mc,mrtM=md,schools=sn[:4],nSchools=len(sn),
        resale12=len(r12),resale12big=len([r for r in r12 if r['sqm']>=80]),resaleAll=len(resale),txAll=len(rows),
        psfNow=psf_now,psfThen=psf_then,cagr=round(cagr,4) if cagr is not None else None,launchPsf=launch_psf,
        x=d['x'],y=d['y'])
    out.append(o)
    for r in big:
        allrows.append([o['id'],r['m']-NOW,r['sqft'],r['fl'],int(r['p']),r['psf'],r['s']])
# nearby new-launch benchmark: new sales 3BR+ in last 12 months within 2km (any project incl. under construction)
newpts=[]
for d in projs.values():
    for t in d['tx']:
        if t['typeOfSale']=='1' and float(t['area'])>=80 and mi(*ym(t['contractDate']))>NOW-12:
            newpts.append((d['x'],d['y'],float(t['price'])/(float(t['area'])*SQFT)))
for o in out:
    near=[p for x,y,p in newpts if math.hypot(x-o['x'],y-o['y'])<=2000]
    o['benchPsf']=round(st.median(near)) if len(near)>=5 else None
    o['benchN']=len(near)
    del o['x'],o['y']
json.dump(dict(asOf=NOW,projects=out,cols=['pid','mAgo','sqft','floor','price','psf','sale'],tx=allrows),open('data.json','w'),separators=(',',':'))
import os
print(len(out),'projects',len(allrows),'rows',os.path.getsize('data.json'))
print(collections.Counter(o['topsrc'] for o in out))
print(sum(1 for o in out if o['mrtM']<=800 and o['nSchools']>0))
