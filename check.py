"""Before you push: run  python3 check.py  from the Project-Workspace folder.
It answers the questions a computer can answer, then lists the few that need your eyes.
It only reads files. It changes nothing and needs nothing installed."""
import os
import re
import subprocess
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.abspath(__file__))
GALLERY, STORE, CRATES = 'portfolio/index.html', 'portfolio/more.html', 'portfolio/storeroom/crates.js'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8', errors='replace') as f:
        return f.read()


def git(*args):
    r = subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True)
    return [x for x in r.stdout.split('\0') if x] if r.returncode == 0 else None


def links(page, tags='a|link|script|img|source'):
    """Every address written in a page's HTML that points at a file in this folder: (as written, path, #part)."""
    html = re.sub(r'<!--.*?-->|(<script\b[^>]*>).*?</script>', r'\1', read(page), flags=re.S)
    for url in re.findall(r'<(?:%s)\b[^>]*?\s(?:href|src)="([^"]+)"' % tags, html):
        if re.match(r'[a-z][a-z0-9+.-]*:|//|#', url, re.I):
            continue
        path, _, part = url.partition('#')
        path = unquote(path.split('?')[0])
        full = os.path.normpath(os.path.join(os.path.dirname(page), path)) if path else page
        if path.endswith('/') or os.path.isdir(os.path.join(ROOT, full)):
            full = os.path.join(full, 'index.html')
        yield url, full.replace(os.sep, '/'), part


def exists(path):
    return os.path.isfile(os.path.join(ROOT, path))


def visible():
    """The gallery, the storeroom, and every page a visitor can click through to."""
    seen, queue = [], [GALLERY, STORE]
    while queue:
        page = queue.pop(0)
        if page in seen or not exists(page):
            continue
        seen.append(page)
        queue += [p for _, p, _ in links(page, 'a') if p.endswith('.html')]
    return seen


def crate_id(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower())


pages = visible()
listed = re.findall(r'<li><a href="[^"]+"><b>([^<]+)</b>', read(STORE))
names = re.search(r'NAMES = \[(.*?)\]', read(CRATES), re.S)
crates = re.findall(r"'([^']+)'", names.group(1)) if names else []
rooms = set(re.findall(r'<section class="room[^>]*? id="([^"]+)"', read(GALLERY)))


def way_home():
    projects = {p for start in (GALLERY, STORE) for _, p, _ in links(start, 'a') if p.endswith('.html')} - {GALLERY, STORE}
    bad = []
    for page in sorted(projects):
        if not exists(page):
            continue                                        # the next question reports missing pages
        text = read(page)
        for _, script, _ in links(page, 'script'):      # some pages build their menu in a small shared script
            if exists(script) and os.path.getsize(os.path.join(ROOT, script)) < 20000:
                text += read(script)
        if not re.search(r'href=\\?"\.\./portfolio/(index|more)\.html', text):
            bad.append(page + ' has no link back')
    return bad


def links_work():
    return [f'{page} points to {url}' for page in pages for url, path, _ in links(page) if not exists(path)]


def every_crate():
    return ([f'{n} is in the list but has no crate' for n in listed if n not in crates]
            + [f'{n} has a crate but is not in the list' for n in crates if n not in listed])


def right_spot():
    ids = {GALLERY: rooms, STORE: {crate_id(n) for n in listed}}
    return [f'{page} goes to {url}' for page in pages for url, path, part in links(page, 'a')
            if part and path in ids and part not in ids[path]]


def nothing_private():
    files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    if files is None:
        return ['could not ask Git which files would be published, so this was not checked']
    bad = [f + ' would be published' for f in files if '.private.' in os.path.basename(f).lower()]
    eircode = re.compile(r'\b(?:[AC-FHKNPRTV-Y]\d{2}|D6W) [0-9AC-FHKNPRTV-Y]{4}\b')
    for f in files:
        if f.endswith(('.html', '.js', '.md', '.json', '.py')) and exists(f) and os.path.getsize(os.path.join(ROOT, f)) < 2e6:
            # the last four need a letter and a number, which leaves out things like "T20 2026"
            if any(re.search(r'\d', m[-4:]) and re.search(r'[A-Z]', m[-4:]) for m in eircode.findall(read(f))):
                bad.append(f + ' may contain an Eircode')
    return bad


def right_address():
    return [f + ' still uses the old github.io address' for f in pages
            if re.search(r'philipburtenshaw\.github\.io', read(f), re.I)]


QUESTIONS = [
    ('Can you get home from every project?', way_home),
    ('Does every link and picture lead somewhere?', links_work),
    ('Does every storeroom project have a crate?', every_crate),
    ('Does every way back land on the right picture or crate?', right_spot),
    ('Is everything private staying private?', nothing_private),
    ('Does every page use philipburtenshaw.com?', right_address),
]

if __name__ == '__main__':
    failed = 0
    print(f'\nChecked {len(pages)} pages a visitor can reach.\n')
    for question, test in QUESTIONS:
        bad = test()
        failed += bool(bad)
        print(('YES  ' if not bad else 'NO   ') + question)
        for line in bad[:8]:
            print('       - ' + line)
        if len(bad) > 8:
            print(f'       - and {len(bad) - 8} more')
    print('\nNow you, on your phone, for each page you changed:\n')
    for q in ('Can you see what to do without scrolling?', 'Can you start, stop and get home with one thumb?',
              'Is it about three screens or fewer (unless it is meant for reading)?', 'Is every fact, photo and credit one you can stand over?',
              'Under Staged Changes, do you recognise every file?'):
        print('  [ ] ' + q)
    print('\n' + ('Good to push once those are all yes.' if not failed else f'Hold off: {failed} to fix first.') + '\n')
    raise SystemExit(bool(failed))
