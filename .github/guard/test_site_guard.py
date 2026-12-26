import contextlib, io, os, tempfile, unittest
import site_guard as g

PAGE = '<!DOCTYPE html>\n<html><head><meta charset="utf-8">\n<title>t</title></head><body><button onclick="go(&quot;a&quot;)">x</button>%s<script>var a=1</script></body></html>'


class Guard(unittest.TestCase):
    def run_check(self, body='', path='index.html', raw=None, harden=True):
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()) as out:
            full = os.path.join(d, path)
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, 'w') as f:
                f.write(raw if raw is not None else g.hardened(PAGE % body) if harden else PAGE % body)
            return g.check(d), out.getvalue()

    def test_clean_page_passes(self):
        self.assertEqual(self.run_check()[0], 0)

    def test_harden_twice_is_same(self):
        once = g.hardened(PAGE % '')
        self.assertEqual(once, g.hardened(once))
        self.assertIn(g.fingerprint('go("a")'), once)

    def test_home_page_is_covered_from_inside_the_folder(self):
        with tempfile.TemporaryDirectory() as d:
            open(os.path.join(d, 'index.html'), 'w').close()
            old = os.getcwd()
            os.chdir(d)
            try:
                self.assertEqual([os.path.basename(p) for p in g.pages('.')], ['index.html'])
            finally:
                os.chdir(old)

    def test_deep_archive_pages_are_covered_and_hidden_folders_are_not(self):
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()):
            deep, kit = os.path.join(d, 'herald', '2026', '12', 'index.html'), os.path.join(d, '.condo-kit', 'page_body.html')
            for path in (deep, kit):
                os.makedirs(os.path.dirname(path))
                with open(path, 'w') as f:
                    f.write(PAGE % '')
            g.harden(d)
            self.assertIn(g.START, g.read(deep))
            self.assertNotIn(g.START, g.read(kit))
            with open(deep, 'w') as f:
                f.write(PAGE % '<input type="password">')
            self.assertEqual(g.check(d), 1)

    def test_changed_script_is_caught(self):
        self.assertEqual(self.run_check(raw=g.hardened(PAGE % '').replace('var a=1', 'var a=2'))[0], 1)

    def test_phishing_content_is_refused(self):
        for bad in ('<form action="https://x.example"></form>', '<input type="password">', '<iframe src="https://x.example"></iframe>',
                    '<script src="https://x.example/a.js"></script>', '<script src="https://www.google.com.x.example/a.js"></script>', '<a href="javascript:alert(1)">a</a>',
                    '<meta http-equiv="refresh" content="0;url=https://x.example">'):
            self.assertEqual(self.run_check(bad)[0], 1, bad)

    def test_secrets_and_personal_details_are_refused_and_not_printed(self):
        for bad in ('ghp_' + 'a1' * 18, 'password: "hunter2222"', 'https://me:pass1234@host.example/', 'someone@example.com',
                    '+65 9123 4567', '192.168.1.20', 'FIMER-123456-ABC', 'C:\\Users\\someone'):
            code, out = self.run_check(bad)
            self.assertEqual(code, 1, bad)
            self.assertNotIn(bad, out)

    def test_solar_location_is_refused(self):
        self.assertEqual(self.run_check(path='solar/data.json', raw='{"lat": 1.3}')[0], 1)
        self.assertEqual(self.run_check(path='solar/data.json', raw='{"generated": 45.5}')[0], 0)

    def test_news_may_quote_contacts_but_not_secrets(self):
        self.assertEqual(self.run_check('press@example.com', 'herald/index.html')[0], 0)
        self.assertEqual(self.run_check('ghp_' + 'a1' * 18, 'herald/index.html')[0], 1)

    def test_private_files_are_refused(self):
        self.assertEqual(self.run_check(path='solar/config.json', raw='{}')[0], 1)


if __name__ == '__main__':
    unittest.main()
