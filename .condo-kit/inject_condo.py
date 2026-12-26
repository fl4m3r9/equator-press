#!/usr/bin/env python3
"""Wrap the assembled condo screener (.condo-kit/out.html) in the site's shell (head tags + sidebar)
and write condo-screener/index.html. Run from the repo root. Used by deploy.sh and the GitHub Action."""
import json, os, sys
root = sys.argv[1] if len(sys.argv) > 1 else '.'
kit = os.path.join(root, '.condo-kit')
out = os.path.join(kit, 'out.html')
if not os.path.exists(out):
    print('no screener build yet; keeping the link page'); sys.exit(0)
shell = json.load(open(os.path.join(kit, 'shell.json'), encoding='utf-8'))
body = open(out, encoding='utf-8').read()
# assemble.py now writes the full page (page_template.html); keep only what sits inside <body>
if body.lstrip().lower().startswith('<!doctype'):
    i = body.index('<body>') + len('<body>'); j = body.rindex('</body>')
    body = body[i:j].strip('\n')
html = ('<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        + shell['head'] + '</head><body>\n' + shell['sidebar'] + '\n' + body + '\n</body></html>\n')
os.makedirs(os.path.join(root, 'condo-screener'), exist_ok=True)
open(os.path.join(root, 'condo-screener', 'index.html'), 'w', encoding='utf-8').write(html)
print('condo-screener/index.html written,', len(html), 'bytes')
