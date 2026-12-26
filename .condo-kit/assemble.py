# Builds condo-screener.html from page_template.html (the live page, data removed) + data2.json.
# Edit page_template.html for any page change; assemble_legacy.py is the old source-file build.
import sys
t=open('page_template.html').read()
data=open('data2.json').read().replace('</','<\\/')
html=t.replace('__WCS_DATA__',data,1)
out=sys.argv[1] if len(sys.argv)>1 else 'condo-screener.html'
open(out,'w').write(html); print(len(html))
