# Usage: python3 site_wrap.py <condo-screener.html> <current site page condo-screener/index.html> <out>
# Copies the site menu (between <!-- xyzack-site-nav --> and <!-- condo-screener-full -->) from the
# current site page into the freshly built screener page, for https://xyzack.co/condo-screener/.
import sys,re
src,cur,out=sys.argv[1:4]
t=open(src,encoding='utf-8').read(); c=open(cur,encoding='utf-8').read()
a=c.index('<!-- xyzack-site-nav -->'); b=c.index('<!-- condo-screener-full -->')
nav=c[a:b]
m=re.search(r'<meta name="description"[^>]*>',c); desc=m.group(0) if m else ''
t=t.replace('<title>Winning Condo Screener</title>','<title>SG Winning Condo Screener · xyzack fun space</title>\n'+desc,1)
i=t.index('<body>')+len('<body>')
t=t[:i]+'\n'+nav+'<!-- condo-screener-full -->\n'+t[i:]
import os
k=os.environ.get('URA_KEY','')
assert not k or k not in t, 'URA key found in page'
open(out,'w',encoding='utf-8').write(t); print('wrote',out,len(t))
