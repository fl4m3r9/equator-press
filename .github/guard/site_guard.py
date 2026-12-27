#!/usr/bin/env python3
"""Protection for the xyzack.co pages. Python standard library only.

  site_guard.py harden ROOT   add the browser security rules to every page (run last, after all pages are built)
  site_guard.py check ROOT    refuse to publish secrets, personal details or phishing-style content (exit 1)
  site_guard.py watch ROOT    compare the live site and domain with the repo, look for lookalike domains (exit 1)

harden can be run again at any time. It must run after ANY change to a page's inline scripts, because
the rules list a fingerprint of each script and the browser blocks scripts that are not on the list.
"""
import base64, hashlib, json, os, re, socket, ssl, sys, time, urllib.error, urllib.request
from html.parser import HTMLParser

SITE = 'xyzack.co'
# XY has been asked to turn on Enforce HTTPS. While that is pending it is a warning, so the daily watch
# only emails about something new. Set to False once it is on, so that losing it again is an alert.
HTTPS_PENDING = True
START, END = '<!--site-guard-->', '<!--/site-guard-->'
SCRIPT_HOSTS = ('https://www.googletagmanager.com', 'https://www.googleadservices.com', 'https://www.google.com')
CONNECT_HOSTS = SCRIPT_HOSTS + (
    'https://www.google.com.sg', 'https://*.google-analytics.com', 'https://*.analytics.google.com',
    'https://*.g.doubleclick.net', 'https://ad.doubleclick.net', 'https://pagead2.googlesyndication.com')

# Shown when somebody copies the site to another address or loads it inside their own page.
COPY_NOTICE = """(function(){var h=location.hostname,f=false;try{f=window.top!==window.self}catch(e){f=true}
var ok=!h||/^(www\\.)?xyzack\\.co$|^localhost$|^127\\.0\\.0\\.1$|^fl4m3r9\\.github\\.io$|\\.translate\\.goog$|^web\\.archive\\.org$/.test(h);
if(ok&&!f)return;
document.addEventListener('DOMContentLoaded',function(){var b=document.createElement('div'),a=document.createElement('a');
b.setAttribute('role','alert');b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:14px 18px;background:#8a1c1c;color:#fff;font:600 17px/1.4 sans-serif;text-align:center';
b.appendChild(document.createTextNode('This page is being shown from another site. The real one never asks for a login, payment or wallet. '));
a.href='https://xyzack.co/';a.target='_top';a.rel='noopener';a.textContent='Go to xyzack.co';a.style.cssText='color:#fff;text-decoration:underline';
b.appendChild(a);document.body.appendChild(b)})})();"""

NEWS = ('herald/', 'gazette/', 'tenth-move/', 'archive/')      # quoted news may hold phone numbers or emails
SECRETS = {
    'GitHub token': r'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})',
    'AWS key': r'\bAKIA[0-9A-Z]{16}\b',
    'Google key': r'\bAIza[0-9A-Za-z_\-]{35}\b',
    'Slack token': r'\bxox[abprs]-[A-Za-z0-9-]{10,}',
    'AI service key': r'\bsk-(?:ant-|proj-)?[A-Za-z0-9_\-]*[0-9][A-Za-z0-9_\-]{30,}',
    'private key': r'-----BEGIN [A-Z ]*PRIVATE KEY-----',
    'password or key in text': r'''(?i)["']?\b(?:password|passwd|pwd|api[_-]?key|access[_-]?key|secret|auth[_-]?token|product[_ -]?key)\b["']?\s*[:=]\s*["'][^"'\s]{6,}["']''',
    'login inside a web address': r'https?://[^/\s:@"\'<>]+:[^/\s:@"\'<>]+@',
}
PERSONAL = {
    'email address': r'\b[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b',
    'Singapore phone number': r'\+65[ -]?[3689]\d{3}[ -]?\d{4}\b',
    'home network address': r'\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b',
    'folder on a personal computer': r'(?i)\b[A-Z]:\\+Users\\+\w+',
    'inverter name or serial number': r'(?i)\bFIMER-[\w-]*\d{4,}|["\']?\bserial(?:[ _-]?(?:number|no))?\b["\']?\s*[:=]\s*["\']?\w*\d{4,}',
}
SOLAR_ONLY = {
    'postal code': r'(?i)\b(?:singapore|s)\s?\(?\d{6}\b|"postal[_a-z]*"\s*:',
    'map position': r'(?i)"?\b(?:lat|lon|lng|latitude|longitude)\b"?\s*[:=]\s*"?-?\d',
}
JS_TYPES = ('', 'module', 'text/javascript', 'application/javascript')


class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.scripts, self.handlers, self.srcs, self.bad, self._js = [], [], [], [], None

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        self.handlers += [v for k, v in a.items() if k.startswith('on')]
        if any(v.strip().lower().startswith('javascript:') for v in a.values()):
            self.bad.append('a javascript: link')
        if tag == 'script':
            if 'src' in a:
                self.srcs.append(a['src'])
            elif a.get('type', '').lower() in JS_TYPES:
                self._js = ''
        elif tag in ('form', 'iframe', 'object', 'embed', 'base'):
            self.bad.append(f'a <{tag}> element')
        elif tag == 'input' and a.get('type', '').lower() == 'password':
            self.bad.append('a password box')
        elif tag == 'meta' and a.get('http-equiv', '').lower() == 'refresh':
            self.bad.append('an automatic redirect')

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_data(self, data):
        if self._js is not None:
            self._js += data

    def handle_endtag(self, tag):
        if tag == 'script' and self._js is not None:
            self.scripts.append(self._js)
            self._js = None


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read()


def pages(root):
    """Every published page at any depth, leaving out hidden folders such as .condo-kit."""
    found = []
    for base, dirs, files in os.walk(os.path.abspath(root)):
        dirs[:] = [d for d in dirs if not d.startswith('.') and d != 'node_modules']
        found += [os.path.join(base, f) for f in files if f.endswith('.html')]
    return sorted(found)


def strip(html):
    return re.sub(re.escape(START) + r'.*?' + re.escape(END) + r'\n?', '', html, flags=re.S)


def parse(html):
    p = Page()
    p.feed(html)
    p.close()
    return p


def fingerprint(js):
    js = js.replace('\r\n', '\n').replace('\r', '\n')
    return "'sha256-" + base64.b64encode(hashlib.sha256(js.encode()).digest()).decode() + "'"


def block(html):
    p = parse(html)
    prints = list(dict.fromkeys(fingerprint(s) for s in [COPY_NOTICE] + p.scripts + p.handlers))
    if p.handlers:
        prints.insert(0, "'unsafe-hashes'")
    rules = '; '.join([
        "default-src 'none'",
        "script-src " + ' '.join(SCRIPT_HOSTS) + ' ' + ' '.join(prints),
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: https:",
        "connect-src 'self' " + ' '.join(CONNECT_HOSTS),
        "frame-src https://www.googletagmanager.com",
        "manifest-src 'self'",
        "form-action 'none'",
        "base-uri 'none'",
    ])
    return (f'{START}<meta http-equiv="Content-Security-Policy" content="{rules}">'
            '<meta name="referrer" content="strict-origin-when-cross-origin">'
            f'<script>{COPY_NOTICE}</script>{END}\n')


def hardened(html):
    html = strip(html)
    m = re.search(r'<meta charset=[^>]*>\n?', html, re.I)
    if not m:
        raise ValueError('no <meta charset> tag to place the rules after')
    return html[:m.end()] + block(html) + html[m.end():]


def harden(root):
    for path in pages(root):
        new = hardened(read(path))
        with open(path, 'w', encoding='utf-8', newline='') as f:
            f.write(new)
        print('protected', os.path.relpath(path, root))
    return 0


def check(root):
    problems, notes = [], []
    for base, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules', '__pycache__')]
        for name in files:
            path = os.path.join(base, name)
            rel = os.path.relpath(path, root).replace(os.sep, '/')
            if name == 'site_guard.py' or name == 'test_site_guard.py':
                continue
            if name in ('.env', 'config.json', 'solar.db', '.token') or name.endswith(('.pem', '.key', '.db')):
                problems.append(f'{rel}: this kind of file must never be published')
                continue
            try:
                text = read(path)
            except UnicodeDecodeError:
                continue
            news = rel.startswith(NEWS)
            rules = [(k, v, False) for k, v in SECRETS.items()] + [(k, v, news) for k, v in PERSONAL.items()]
            if rel.startswith('solar/'):
                rules += [(k, v, False) for k, v in SOLAR_ONLY.items()]
            for label, pattern, soft in rules:
                hits = len(re.findall(pattern, text))
                if hits:                                    # never print the match itself: logs are public
                    (notes if soft else problems).append(f'{rel}: {label} ({hits})')
    for path in pages(root):
        rel, html = os.path.relpath(path, os.path.abspath(root)).replace(os.sep, '/'), read(path)
        p = parse(strip(html))
        problems += [f'{rel}: contains {b}' for b in p.bad]
        problems += [f'{rel}: loads a script from {s[:80]}' for s in p.srcs if not s.startswith(tuple(h + '/' for h in SCRIPT_HOSTS))]
        if START not in html:
            notes.append(f'{rel}: does not have the browser security rules yet (run harden)')
        elif hardened(html) != html:
            problems.append(f'{rel}: scripts changed after harden, so browsers would block them (run harden again)')
    return report(problems, notes)


def report(problems, notes):
    gh = os.environ.get('GITHUB_ACTIONS') == 'true'
    for n in notes:
        print(('::warning::' if gh else 'note: ') + n)
    for p in problems:
        print(('::error::' if gh else 'PROBLEM: ') + p)
    print(f'{len(problems)} problem(s), {len(notes)} note(s)')
    return 1 if problems else 0


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def get(url, opener=None):
    req = urllib.request.Request(url, headers={'User-Agent': 'site-guard', 'Cache-Control': 'no-cache'})
    return (opener or urllib.request.build_opener()).open(req, timeout=40)


def compare(root):
    wrong = []
    files = [os.path.relpath(p, root).replace(os.sep, '/') for p in pages(root)] + ['robots.txt', 'sitemap.xml']
    for rel in files:
        url = f'https://{SITE}/' + re.sub(r'index\.html$', '', rel)
        try:
            live = get(url).read()
        except (urllib.error.URLError, OSError) as e:
            wrong.append(f'{url} could not be opened ({e})')
            continue
        with open(os.path.join(root, rel), 'rb') as f:
            if hashlib.sha256(live).digest() != hashlib.sha256(f.read()).digest():
                wrong.append(f'{url} is not the page that was published')
    return wrong


def lookalikes():
    n = SITE.split('.')[0]
    names = {n, n + 's', n + 'co', n + '-co', n + 'news', n + 'login', 'my' + n, 'the' + n, 'xyz-ack', 'xyzak', 'xyzac', 'xyzck', 'xzack', 'xyzach', 'xyzack1'}
    names |= {n[:i] + n[i + 1] + n[i] + n[i + 2:] for i in range(len(n) - 1)}
    names |= {n[:i] + n[i] + n[i:] for i in range(len(n))}
    return sorted(f'{x}.{t}' for x in names for t in ('com', 'net'))


def registered(domain):
    """True, False, or None when the registry could not say."""
    for wait in (0, 5, 15):
        time.sleep(wait)
        try:
            get(f'https://rdap.verisign.com/{domain.rsplit(".", 1)[1]}/v1/domain/{domain}').close()
            return True
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return False
        except (urllib.error.URLError, OSError):
            pass
    return None


def watch(root, here):
    problems, notes = [], []
    for tries_left in (4, 3, 2, 1, 0):           # a fresh publish takes a few minutes to reach every server
        wrong = compare(root)
        if not wrong or not tries_left:
            break
        time.sleep(180)
    problems += wrong
    try:
        ips = {i[4][0] for i in socket.getaddrinfo(SITE, 443, socket.AF_INET)}
        strangers = ips - {f'185.199.{n}.153' for n in (108, 109, 110, 111)}
        if strangers:
            problems.append(f'the domain points to an unexpected server: {", ".join(sorted(strangers))}')
        with socket.create_connection((SITE, 443), 30) as s, ssl.create_default_context().wrap_socket(s, server_hostname=SITE) as t:
            days = (ssl.cert_time_to_seconds(t.getpeercert()['notAfter']) - time.time()) / 86400
        if days < 10:
            problems.append(f'the HTTPS certificate runs out in {days:.0f} days and has not renewed')
    except OSError as e:
        problems.append(f'could not check the domain or certificate ({e})')
    try:
        r = get(f'http://{SITE}/', urllib.request.build_opener(NoRedirect))
        (notes if HTTPS_PENDING else problems).append(f'http://{SITE} opens without encryption ({r.status}): turn on Enforce HTTPS in the GitHub Pages settings')
    except urllib.error.HTTPError as e:
        if not (e.code in (301, 302, 307, 308) and e.headers.get('Location', '').startswith('https://')):
            problems.append(f'http://{SITE} does not forward to https (answer {e.code})')
    except OSError as e:
        notes.append(f'could not check http://{SITE} ({e})')
    with open(os.path.join(here, 'known_lookalikes.json'), encoding='utf-8') as f:
        known = set(json.load(f))
    for d in lookalikes():
        if d in known:
            continue
        state = registered(d)
        if state:
            problems.append(f'new lookalike domain registered: {d}. Check whether it copies the site, then add it to known_lookalikes.json')
        elif state is None:
            notes.append(f'could not check {d}')
    return report(problems, notes)


if __name__ == '__main__':
    if len(sys.argv) != 3 or sys.argv[1] not in ('harden', 'check', 'watch'):
        sys.exit(__doc__)
    cmd, root = sys.argv[1:]
    sys.exit(harden(root) if cmd == 'harden' else check(root) if cmd == 'check' else watch(root, os.path.dirname(os.path.abspath(__file__))))
