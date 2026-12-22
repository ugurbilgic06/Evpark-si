#!/usr/bin/env python3
"""Fills the App Store draft of a version from store-kit/store: the texts and the pictures of every language.

It only changes a draft. It never submits, and it does not touch App Privacy, prices or TestFlight; the age rating only with --age.

  python3 store-kit/scripts/asc-draft.py 1.0.2              shows what would change
  python3 store-kit/scripts/asc-draft.py 1.0.2 --write      changes the draft and reads it back
  python3 store-kit/scripts/asc-draft.py 1.0.2 --undo FILE  puts back what the backup file holds (written before every change)

  --langs de-DE,fr-FR   only these languages          --texts      only the texts, not the pictures
  --pictures DIR        another folder than framed    --build 10   attaches this build (it must be processed)
  --without WORD        leaves out the release-note lines that begin with this (may be given more than once)
  --age                 also gives the age rating answers in AGE (store-kit/MAGAZA-FORMLARI.md); they go live with the version

Environment: ASC_KEY (path of the .p8 file), ASC_KEY_ID, ASC_ISSUER (none for an individual key). The key needs the role App Manager
or Admin. Python 3 and openssl are enough; nothing to install.
Apple's description: https://developer.apple.com/documentation/appstoreconnectapi/placing-assets-on-your-app-store-surfaces
"""
import argparse, base64, hashlib, json, os, subprocess, sys, threading, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

STORE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'store')
BASE, APP = os.environ.get('ASC_BASE', 'https://api.appstoreconnect.apple.com'), os.environ.get('ASC_APP', '6849529700')
LANGS = {'en-US': 'en', 'tr': 'tr', 'de-DE': 'de', 'fr-FR': 'fr', 'nl-NL': 'nl', 'es-ES': 'es', 'pt-PT': 'pt'}  # language of the store page -> folder of its pictures
DEVICES = ['iphone-6.9', 'iphone-6.3', 'ipad-13']
EDITABLE = {'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'}
INFO = {'name': ('name', 30), 'subtitle': ('subtitle', 30), 'privacyPolicyUrl': ('privacy_url', 255)}
AGE = {'userGeneratedContent': True, 'messagingAndChat': True}  # what the Community adds; every other answer stays as it is
PAGE = {'description': ('description', 4000), 'keywords': ('keywords', 100), 'promotionalText': ('promotional_text', 170), 'whatsNew': ('release_notes', 4000),
        'supportUrl': ('support_url', 255), 'marketingUrl': ('marketing_url', 255)}


class Refused(Exception):
    pass


def token(keep={}, lock=threading.Lock()):
    with lock:
        if keep.get('until', 0) > time.time() + 120: return keep['jwt']
        b, now = lambda x: base64.urlsafe_b64encode(x).rstrip(b'=').decode(), int(time.time())
        head = {'alg': 'ES256', 'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'}
        body = {'iat': now - 10, 'exp': now + 900, 'aud': 'appstoreconnect-v1', **({'iss': os.environ['ASC_ISSUER']} if os.environ.get('ASC_ISSUER') else {'sub': 'user'})}
        text = b(json.dumps(head).encode()) + '.' + b(json.dumps(body).encode())
        der = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', os.environ['ASC_KEY']], input=text.encode(), stdout=subprocess.PIPE, check=True).stdout
        i, two = 2, []  # openssl writes a sequence of two integers, a JWT wants them as 2 x 32 bytes
        while len(two) < 2: two.append(int.from_bytes(der[i + 2:i + 2 + der[i + 1]], 'big').to_bytes(32, 'big')); i += 2 + der[i + 1]
        keep.update(jwt=text + '.' + b(b''.join(two)), until=now + 900)
        return keep['jwt']


def call(method, path, body=None, **query):
    url = path if path.startswith('http') else BASE + path
    if query: url += '?' + urllib.parse.urlencode({k.replace('__', '[') + (']' if '__' in k else ''): v for k, v in query.items()})
    for n in range(5):
        req = urllib.request.Request(url, method=method, data=None if body is None else json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + token(), 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=90) as r: t = r.read(); return json.loads(t) if t else {}
        except urllib.error.HTTPError as e:
            t = e.read().decode('utf-8', 'replace')
            if n < 4 and (e.code == 429 or (e.code >= 500 and method in ('GET', 'DELETE'))): time.sleep(4 * (n + 1)); continue
            try: t = ' | '.join(' '.join(str(x.get(k, '')) for k in ('code', 'title', 'detail')) for x in json.loads(t)['errors'])
            except Exception: t = t[:300]
            raise Refused(f'{method} {url.split("?")[0].replace(BASE, "")}: {e.code} {t}')
        except OSError as e:  # no connection, or no answer in time
            if n < 4 and method == 'GET': time.sleep(4 * (n + 1)); continue
            raise Refused(f'{method} {url.split("?")[0].replace(BASE, "")}: {e}')


def every(path, **query):
    out, more = [], []
    page = call('GET', path, **query)
    while True:
        out += page['data']; more += page.get('included', []); nxt = (page.get('links') or {}).get('next')
        if not nxt: return out, {(x['type'], x['id']): x for x in more}
        page = call('GET', nxt)


def new(kind, attributes, **rel):
    return call('POST', '/v1/' + kind, {'data': {'type': kind, 'attributes': attributes, 'relationships': {k: {'data': {'type': t, 'id': i} if isinstance(i, str) else [{'type': t, 'id': x} for x in i]} for k, (t, i) in rel.items()}}})['data']


def change(kind, i, attributes):
    return call('PATCH', f'/v1/{kind}/{i}', {'data': {'type': kind, 'id': i, 'attributes': attributes}})['data']


def size(data):  # width and height of a JPEG or a PNG
    if data[:4] == b'\x89PNG': return int.from_bytes(data[16:20], 'big'), int.from_bytes(data[20:24], 'big')
    i = 2
    while i < len(data):
        m, n = data[i + 1], int.from_bytes(data[i + 2:i + 4], 'big')
        if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC): return int.from_bytes(data[i + 7:i + 9], 'big'), int.from_bytes(data[i + 5:i + 7], 'big')
        i += 2 + n


def texts(lang, table, without=()):
    out = {}
    for k, (f, most) in table.items():
        t = open(os.path.join(STORE, 'ios', lang, f + '.txt'), encoding='utf-8').read().strip()
        if k == 'whatsNew': t = '\n'.join(x for x in t.split('\n') if not any(x.lstrip('• ').startswith(w) for w in without))
        if not t or len(t) > most: sys.exit(f'{lang}/{f}.txt has {len(t)} characters, {most} are allowed')
        out[k] = t
    return out


def pictures(folder, lang, device):
    d = os.path.join(folder, device, LANGS[lang]); out = []
    for f in sorted(os.listdir(d), key=lambda x: int(x.split('-')[0])) if os.path.isdir(d) else []:
        b = open(os.path.join(d, f), 'rb').read(); out.append({'file': f, 'data': b, 'size': size(b), 'name': f'{lang} {device} {f.rsplit(".", 1)[0]} {hashlib.md5(b).hexdigest()[:8]}'})
    if len(out) > 10 or len({x['size'] for x in out}) > 1: sys.exit(f'{d}: at most 10 pictures of one size')
    return out


class Draft:
    def __init__(self, version):
        v = [x for x in every(f'/v1/apps/{APP}/appStoreVersions', filter__platform='IOS', filter__versionString=version)[0] if x['attributes']['versionString'] == version]
        if not v: sys.exit(f'There is no iOS version {version}')
        self.version, state = v[0]['id'], v[0]['attributes'].get('appVersionState') or v[0]['attributes'].get('appStoreState')
        if state not in EDITABLE: sys.exit(f'Version {version} is {state}: not a draft, nothing changed')
        info = [x for x in every(f'/v1/apps/{APP}/appInfos')[0] if (x['attributes'].get('state') or x['attributes'].get('appStoreState')) in EDITABLE]
        if not info: sys.exit('The app information has no editable version')
        self.info, self.state = info[0]['id'], state
        self.read()

    def read(self):
        self.pages = {x['attributes']['locale']: x for x in every(f'/v1/appStoreVersions/{self.version}/appStoreVersionLocalizations', limit=50)[0]}
        self.infos = {x['attributes']['locale']: x for x in every(f'/v1/appInfos/{self.info}/appInfoLocalizations', limit=50)[0]}

    def shown(self, lang):  # {group: [(placement, image, name of the image, width x height)]} in the order of the page
        out = {}
        if lang not in self.pages: return out
        data, more = every(f'/v1/appStoreVersionLocalizations/{self.pages[lang]["id"]}/placements', filter__placementType='APP_SCREENSHOT', sort='placementGroupPosition', include='image', limit=200)
        for p in data:
            i = p['relationships']['image']['data']['id']; a = more.get(('appAssetLibraryImages', i), {}).get('attributes', {}); s = a.get('imageAsset') or {}
            out.setdefault(p['attributes']['placementGroup'], []).append((p['id'], i, a.get('referenceName') or a.get('fileName'), (s.get('width'), s.get('height'))))
        return out

    def build(self, i=None):  # the attached build; with a number of Apple's: attach that one
        path = f'/v1/appStoreVersions/{self.version}/relationships/build'
        if i: call('PATCH', path, {'data': {'type': 'builds', 'id': i}})
        return (call('GET', path).get('data') or {}).get('id')

    def age(self, want=None):  # the age rating answers; with answers: give those
        x = call('GET', f'/v1/appInfos/{self.info}/ageRatingDeclaration')['data']
        gone = [k for k in AGE if k not in x['attributes']]
        if gone: sys.exit(f'Apple names the answers {", ".join(gone)} differently now, nothing was changed. It has: {", ".join(sorted(x["attributes"]))}')
        if want: change('ageRatingDeclarations', x['id'], want); return self.age()
        return x['attributes']

    def backup(self, version, age=False):
        keep = {'version': version, 'build': self.build(), **({'age': {k: v for k, v in self.age().items() if k in AGE}} if age else {}), 'pages': {}, 'infos': {l: {k: x['attributes'].get(k) for k in INFO} for l, x in self.infos.items()}}
        for l, x in self.pages.items(): keep['pages'][l] = {**{k: x['attributes'].get(k) for k in PAGE}, 'pictures': {g: [p[1] for p in ps] for g, ps in self.shown(l).items()}}
        f = os.path.abspath(f'asc-draft-{version}-{time.strftime("%Y%m%d-%H%M%S")}.json')
        with open(f, 'w', encoding='utf-8') as o: json.dump(keep, o, ensure_ascii=False, indent=1)
        print('Backup:', f)

    def write(self, lang, info, page):
        for _ in range(2):  # a new language of the one can make the other by itself
            if lang not in self.infos:
                try: new('appInfoLocalizations', {'locale': lang, **info}, appInfo=('appInfos', self.info))
                except Refused as e: print('  ', e)
                self.read()
            if lang not in self.pages:
                try: new('appStoreVersionLocalizations', {'locale': lang, **page}, appStoreVersion=('appStoreVersions', self.version))
                except Refused as e: print('  ', e)
                self.read()
        if lang not in self.infos or lang not in self.pages: sys.exit(f'{lang} could not be added')
        for kind, have, want in (('appInfoLocalizations', self.infos[lang], info), ('appStoreVersionLocalizations', self.pages[lang], page)):
            diff = {k: v for k, v in want.items() if (have['attributes'].get(k) or '') != (v or '')}
            if diff: change(kind, have['id'], diff)

    def place(self, lang, group, images):  # the pictures of one device family, in this order
        have = self.shown(lang).get(group, [])
        if [p[1] for p in have] == images: return False
        for p in have:
            if p[1] not in images: call('DELETE', f'/v1/appAssetLibraryPlacements/{p[0]}')
        ids = {p[1]: p[0] for p in have if p[1] in images}
        for i in images:
            if i not in ids: ids[i] = new('appAssetLibraryPlacements', {'placementType': 'APP_SCREENSHOT', 'placementGroup': group}, image=('appAssetLibraryImages', i), appStoreVersionLocalization=('appStoreVersionLocalizations', self.pages[lang]['id']))['id']
        if len(images) > 1: new('appAssetLibraryPlacementOrderingRequests', {'placementGroup': group}, orderedPlacements=('appAssetLibraryPlacements', [ids[i] for i in images]), appStoreVersionLocalization=('appStoreVersionLocalizations', self.pages[lang]['id']))
        return True


def upload(library, p):
    i = new('appAssetLibraryImages', {'fileName': p['name'].replace(' ', '_') + os.path.splitext(p['file'])[1], 'fileSize': len(p['data']), 'category': 'APP_SCREENSHOTS_AND_PREVIEWS', 'referenceName': p['name']}, assetLibrary=('appAssetLibraries', library))
    for o in i['attributes']['uploadOperations']:
        for n in range(4):
            try: urllib.request.urlopen(urllib.request.Request(o['url'], method=o['method'], data=p['data'][o['offset']:o['offset'] + o['length']], headers={h['name']: h['value'] for h in o['requestHeaders']}), timeout=120).read(); break
            except OSError:
                if n == 3: raise Refused('upload of ' + p['name'])
                time.sleep(4 * (n + 1))
    change('appAssetLibraryImages', i['id'], {'uploaded': True})
    for _ in range(90):
        a = call('GET', f'/v1/appAssetLibraryImages/{i["id"]}')['data']['attributes']
        if a['state'] == 'FAILED': raise Refused(f'{p["name"]}: {a.get("stateDetails")}')
        if a['state'] not in ('AWAITING_UPLOAD', 'UPLOAD_COMPLETE'): return i['id']
        time.sleep(float(os.environ.get('ASC_WAIT', 2)))
    raise Refused(p['name'] + ': still being processed')


def groups(draft):  # (width, height) -> device family, as Apple's own list gives it
    ref = call('GET', '/v1/appAssetLibraryRefData', filter__features='APP_STORE_VERSIONS')['data'][0]['attributes']
    dims = {s['specId']: (s['dimensions']['maxWidth'], s['dimensions']['maxHeight']) for s in ref['imageSpecs']}; out = {}
    for t in ref['placementTypes']:
        if t['placementTypeId'] == 'APP_SCREENSHOT':
            for m in t['specMappings']:
                for s in m['specs']:
                    if s in dims: out.setdefault(dims[s], set()).add(m['placementGroupId'])
    used = {}  # what the page already uses decides where one size fits two families
    for l in draft.pages:
        for g, ps in draft.shown(l).items():
            for p in ps: used.setdefault(p[3], set()).add(g)
    return {d: sorted(used.get(d, set()) & g or g) for d, g in out.items()}


def main():
    a = argparse.ArgumentParser(); a.add_argument('version'); a.add_argument('--write', action='store_true'); a.add_argument('--undo'); a.add_argument('--langs', default=','.join(LANGS)); a.add_argument('--texts', action='store_true')
    a.add_argument('--pictures', default=os.path.join(STORE, 'screenshots', 'framed')); a.add_argument('--without', action='append', default=[]); a.add_argument('--build'); a.add_argument('--age', action='store_true'); a = a.parse_args()
    d = Draft(a.version); print(f'Version {a.version}: {d.state}, languages {", ".join(sorted(d.pages))}')
    if a.undo:
        keep = json.load(open(a.undo, encoding='utf-8'))
        if keep['version'] != a.version: sys.exit('The backup is of another version')
        for l in [x for x in d.pages if x not in keep['pages']]: call('DELETE', f'/v1/appStoreVersionLocalizations/{d.pages[l]["id"]}'); print('  removed', l)
        d.read()
        for l in [x for x in d.infos if x not in keep['infos']]: call('DELETE', f'/v1/appInfoLocalizations/{d.infos[l]["id"]}')
        for l, x in keep['pages'].items():
            d.write(l, keep['infos'].get(l, {}), {k: x[k] for k in PAGE})
            for g in set(d.shown(l)) | set(x['pictures']): d.place(l, g, x['pictures'].get(g, []))
            print('  as before:', l)
        if keep.get('build') and keep['build'] != d.build(): d.build(keep['build']); print('  as before: the attached build')
        if keep.get('age'): d.age(keep['age']); print('  as before: the age rating answers')
        return
    langs = a.langs.split(','); want = {l: (texts(l, INFO), texts(l, PAGE, a.without), {} if a.texts else {v: pictures(a.pictures, l, v) for v in DEVICES}) for l in langs}
    fits = {} if a.texts else groups(d); bad = [(l, v, ps[0]['size']) for l in langs for v, ps in want[l][2].items() if ps and len(fits.get(ps[0]['size'], [])) != 1]
    if bad: sys.exit('No single device family for ' + str([(x, fits.get(x[2])) for x in bad]))
    build = None
    if a.build:
        b = [x for x in every('/v1/builds', filter__app=APP, filter__version=a.build, **{'filter__preReleaseVersion.version': a.version})[0] if x['attributes']['processingState'] == 'VALID']
        if len(b) != 1: sys.exit(f'Build {a.build} is not ready, nothing was changed')
        if b[0]['id'] != d.build(): build = b[0]['id']; print(f'  build {a.build} will be attached')
    old = d.age() if a.age else {}; age = {k: v for k, v in AGE.items() if old.get(k) != v} if a.age else {}
    if a.age:
        print('  age rating:', ', '.join(f'{k} {old[k]} -> {v}' for k, v in age.items()) or 'nothing to change')
        print('    other answers that are not "none":', ', '.join(f'{k} {v}' for k, v in sorted(old.items()) if k not in AGE and v not in (None, False, 'NONE')) or 'none', '| without an answer:', ', '.join(sorted(k for k, v in old.items() if v is None)) or 'none')
    todo = []
    for l in langs:
        now = d.shown(l); line = [k for k, v in want[l][0].items() if (d.infos.get(l, {'attributes': {}})['attributes'].get(k) or '') != v] + [k for k, v in want[l][1].items() if (d.pages.get(l, {'attributes': {}})['attributes'].get(k) or '') != v]
        for v, ps in want[l][2].items():
            if ps and [p[2] for p in now.get(fits[ps[0]['size']][0], [])] != [p['name'] for p in ps]: line.append(f'{v} {len(now.get(fits[ps[0]["size"]][0], []))} -> {len(ps)} pictures')
        print(f'  {l}{"" if l in d.pages else " (new)"}:', ', '.join(line) or 'nothing to change')
        if line: todo.append(l)
    if not a.write: print('Nothing was changed. Add --write to change the draft.'); return
    if todo or build or age: d.backup(a.version, a.age)
    if todo and not a.texts:
        library = call('GET', f'/v1/apps/{APP}/assetLibrary')['data']['id']
        have = {x['attributes'].get('referenceName'): x['id'] for x in every(f'/v1/appAssetLibraries/{library}/images', limit=200)[0] if x['attributes']['state'] not in ('FAILED', 'AWAITING_UPLOAD', 'UPLOAD_COMPLETE', 'ARCHIVED', 'REJECTED')}
        send = [p for l in todo for ps in want[l][2].values() for p in ps if p['name'] not in have]
        with ThreadPoolExecutor(4) as pool: have.update(zip([p['name'] for p in send], pool.map(lambda p: upload(library, p), send)))
        print(f'  {len(send)} pictures uploaded')
    for l in todo:
        d.write(l, want[l][0], want[l][1])
        for ps in want[l][2].values():
            if ps: d.place(l, fits[ps[0]['size']][0], [have[p['name']] for p in ps])
        print('  written:', l)
    if build and d.build(build) == build: print('  build', a.build, 'attached')
    if age: now = d.age(age); print('  age rating answers given:', ', '.join(f'{k} {now[k]}' for k in AGE), '| everything else', 'as before' if all(now.get(k) == v for k, v in old.items() if k not in AGE) else 'CHANGED')
    d.read(); bad = 0  # and read back
    for l in langs:
        wrong = [k for k, v in want[l][0].items() if d.infos[l]['attributes'].get(k) != v] + [k for k, v in want[l][1].items() if d.pages[l]['attributes'].get(k) != v]
        now = d.shown(l); wrong += [v for v, ps in want[l][2].items() if ps and [p[2] for p in now.get(fits[ps[0]['size']][0], [])] != [p['name'] for p in ps]]
        bad += len(wrong); print(f'  {l}:', 'wrong: ' + ', '.join(wrong) if wrong else 'as in the folder' + ('' if a.texts else ', ' + ' + '.join(str(len(ps)) for ps in want[l][2].values()) + ' pictures'))
    print('The draft is ready. Nothing was submitted.' if not bad else f'{bad} fields differ'); sys.exit(1 if bad else 0)


if __name__ == '__main__':
    try: main()
    except Refused as e: sys.exit('Refused: ' + str(e))
