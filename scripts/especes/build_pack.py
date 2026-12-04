# LCNDA — 🐾🌱 Le pack « photos et aires de répartition » des espèces (facultatif, installé à la demande : 📦 grands packs, lot V).
#
#   python3 -I scripts/especes/build_pack.py <dossier de sortie> animaux|plantes [--limit N]
#
# Pour chaque espèce du catalogue livré (lib/especes-catalogue.json, scripts/especes/catalogue.py) :
#  - Wikidata (CC0 1.0 — Wikidata:Copyright relue à chaque fabrication), service de requêtes : l'image (P18), la carte de répartition
#    (P181), les numéros GBIF (P846), iNaturalist (P3151) et Liste rouge UICN (P627) — ces deux derniers : SEULEMENT pour un lien ↗ ;
#  - Wikimedia Commons, API officielle (imageinfo + extmetadata) : la licence de CHAQUE fichier est lue ; seuls restent CC0, domaine
#    public, CC BY et CC BY-SA (jamais NC, ND, GFDL seule, « fair use », licence vide) ; l'auteur, la licence, son adresse et la page
#    du fichier sont gardés pour l'attribution ↗. La vignette standard de Commons (330 px, une taille déjà fabriquée chez Commons) est
#    réduite à 320 px et ré-encodée en WebP (Pillow, sinon cwebp ; sinon gardée telle quelle si elle est petite) ;
#  - GBIF, API officielle occurrence/search : jusqu'à 300 observations par espèce, SEULEMENT des jeux de données CC0 1.0 et CC BY 4.0
#    (demandé : license=CC0_1_0&license=CC_BY_4_0, ET relu sur chaque observation), regroupées par degré (latitude, longitude
#    arrondies : aucune position précise), et les pays où l'espèce a été vue (facette « country », mêmes licences). Les cartes de
#    densité de GBIF (api.gbif.org/v2/map) mélangent toutes les licences (dont CC BY-NC) : pas prises, seulement un lien ↗ ;
#  - UICN (cartes de répartition de la Liste rouge) : conditions d'utilisation non ouvertes (pas de redistribution) → jamais
#    téléchargées, seulement un lien ↗ vers la fiche de l'espèce.
# Sortie : <dossier>/tv-especes_<animaux|plantes>.json.gz =
#   {"built", "licence", "source", "url", "family", "kind", "title", "thumb", "rows": [ligne…], "imgs": {fichier: [data:…, licence,
#    auteur, adresse de la licence, page Commons]}, "skipped", "sources"}
#   ligne = {"q", "fr", "la", "cat", "photo": {"f", "title", "lic", "licurl", "author", "page"} | null, "range": idem | null,
#            "occ": {"points": [[lat, lon, n]…], "countries": [[code, n]…], "total", "shown", "licences", "datasets", "url", "date"} | null,
#            "gbif", "inat", "iucn"}
# Requêtes polies (scripts/telech-l/wm.py) : une à la fois, une pause entre deux appels au même site, Retry-After respecté,
# User-Agent descriptif (avec l'adresse du dépôt : TL_UA_CONTACT), cache (TL_RAW). Seulement des API officielles : rien n'est « aspiré ».
# TV_IMAGES=mock : essai local (une image grise à la place de chaque vignette — un pack « mock » n'est jamais publié : scripts/grands-packs.js).
import base64, io, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'telech-l'))
import wm  # noqa: E402

try:
    sys.stdout.reconfigure(line_buffering=True)
except Exception:  # noqa
    pass
wm.LOG = True
wm.QUIET.update({'upload.wikimedia.org'})
wm.GAP.setdefault('commons.wikimedia.org', 1.5)
wm.GAP.setdefault('upload.wikimedia.org', 1.0)
wm.GAP.setdefault('api.gbif.org', 1.0)
wm.GAP['query.wikidata.org'] = float(os.environ.get('TL_WDQS_GAP') or 10)

ROOT = os.path.dirname(os.path.dirname(HERE))
CATALOGUE = os.path.join(ROOT, 'lib', 'especes-catalogue.json')
COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
GBIF = 'https://api.gbif.org/v1'
KINDS = {'animaux': 'animal', 'plantes': 'plante'}
THUMB = 330          # une taille standard des vignettes de Commons
WIDTH = 320          # réduite ici, en WebP
IMG_MAX = 160 * 1024
IMAGES = (os.environ.get('TV_IMAGES') or '').strip().lower()
MOCK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg=='
T0 = time.time()
BUDGET = float(os.environ.get('TV_BUDGET_MIN') or 0) * 60

# licences gardées : le code « License » de Commons (cc0, pd, cc-by-4.0, cc-by-sa-3.0-de…) ET le nom court sans NC / ND
LIC_CODE = re.compile(r'^(cc0|pd|cc-pd|public domain|cc-by(-sa)?(-\d(\.\d)?)?(-[a-z]{2,3})?)$', re.I)
LIC_NO = re.compile(r'\b(nc|nd|non-?commercial|no ?derivs?|fair ?use|non-free)\b', re.I)


def log(msg):
    wm.log(f'{(time.time() - T0) / 60:6.1f} min  {msg}')


def text(html, n=160):
    t = re.sub(r'<[^>]+>', ' ', html or '')
    t = re.sub(r'&nbsp;|&#160;', ' ', t).replace('&amp;', '&').replace('&quot;', '"').replace('&#039;', "'")
    return re.sub(r'\s+', ' ', t).strip()[:n]


def file_of(url):
    return urllib.parse.unquote((url or '').rsplit('/', 1)[-1]).replace('_', ' ').strip()


def lic_ok(code, short):
    code, short = (code or '').strip(), (short or '').strip()
    return bool(code) and bool(LIC_CODE.match(code)) and not re.search(r'-(nc|nd)\b', code, re.I) and not LIC_NO.search(short)


def wikidata(qids):
    """{Q: {img, map, gbif, inat, iucn}} par paquets de 150 (service de requêtes)"""
    out = {}
    for i in range(0, len(qids), 150):
        vals = ' '.join('wd:' + q for q in qids[i:i + 150])
        q = (f'SELECT ?x ?img ?map ?gbif ?inat ?iucn WHERE {{ VALUES ?x {{ {vals} }} OPTIONAL {{ ?x wdt:P18 ?img }} OPTIONAL {{ ?x wdt:P181 ?map }} '
             f'OPTIONAL {{ ?x wdt:P846 ?gbif }} OPTIONAL {{ ?x wdt:P3151 ?inat }} OPTIONAL {{ ?x wdt:P627 ?iucn }} }}')
        for b in wm.sparql(q):
            x = wm.qid(b['x']['value'])
            o = out.setdefault(x, {})
            for k in ('img', 'map'):
                if k in b and k not in o:
                    o[k] = file_of(b[k]['value'])   # la première (wdt: : le meilleur rang seulement)
            for k in ('gbif', 'inat', 'iucn'):
                v = (b.get(k) or {}).get('value', '')
                if re.match(r'^\d{1,10}$', v) and k not in o:
                    o[k] = v
    return out


def commons_info(files):
    """{fichier: {code, lic, licurl, author, page, mime, thumb}} par paquets de 50 (API officielle de Commons)"""
    out = {}
    files = sorted(set(f for f in files if f))
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        try:
            r = json.loads(wm.get(COMMONS_API + '?' + urllib.parse.urlencode({
                'action': 'query', 'titles': '|'.join('File:' + f for f in chunk), 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|mime',
                'iiurlwidth': str(THUMB), 'iiextmetadatafilter': 'License|LicenseShortName|LicenseUrl|Artist|Credit', 'format': 'json', 'formatversion': '2', 'maxlag': '5'})))
        except wm.Budget:
            raise
        except Exception as e:  # noqa
            log(f'  Commons : paquet {i // 50 + 1} laissé de côté : {e}')
            continue
        norm = {n['to']: n['from'] for n in r.get('query', {}).get('normalized', [])}
        for p in r.get('query', {}).get('pages', []):
            ii = (p.get('imageinfo') or [None])[0]
            if not ii:
                continue
            em = ii.get('extmetadata') or {}
            g = lambda k: (em.get(k) or {}).get('value') or ''  # noqa: E731
            name = p['title'].split(':', 1)[1]
            key = norm.get(p['title'], p['title']).split(':', 1)[1].replace('_', ' ')
            out[key] = out[name] = {'code': text(g('License'), 40).lower(), 'lic': text(g('LicenseShortName'), 60), 'licurl': text(g('LicenseUrl'), 200),
                                    'author': text(g('Artist') or g('Credit')), 'page': ii.get('descriptionurl', ''), 'mime': ii.get('mime', ''),
                                    'thumb': ii.get('thumburl', ''), 'title': name}
    return out


def to_webp(b):
    """la vignette réduite à WIDTH px en WebP : Pillow, sinon cwebp ; None si ni l'un ni l'autre"""
    try:
        from PIL import Image  # noqa
        im = Image.open(io.BytesIO(b))
        im.load()
        if im.mode not in ('RGB', 'RGBA'):
            im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
        if im.width > WIDTH:
            im = im.resize((WIDTH, max(1, round(im.height * WIDTH / im.width))), Image.LANCZOS)
        o = io.BytesIO()
        im.save(o, 'WEBP', quality=72, method=6)
        return o.getvalue()
    except ImportError:
        pass
    except Exception:  # noqa — image illisible pour Pillow : cwebp essaie
        pass
    if not shutil.which('cwebp'):
        return None
    with tempfile.TemporaryDirectory() as d:
        src, dst = os.path.join(d, 'in'), os.path.join(d, 'out.webp')
        open(src, 'wb').write(b)
        r = subprocess.run(['cwebp', '-quiet', '-q', '72', '-m', '6', '-resize', str(WIDTH), '0', src, '-o', dst], capture_output=True, timeout=60)
        if r.returncode == 0 and os.path.exists(dst):
            return open(dst, 'rb').read()
    return None


def image(info):
    """data:image/webp (ou png/jpeg si rien pour convertir) ; None si l'image n'a pas pu venir"""
    if IMAGES == 'mock':
        return MOCK
    u = re.sub(r'\?utm_[^#]*$', '', info.get('thumb') or '')
    if not u.startswith('https://upload.wikimedia.org/'):
        u = u.replace('https://thumb.wikimedia.org/wikipedia/commons/thumb/', 'https://upload.wikimedia.org/wikipedia/commons/thumb/')
    if not u.startswith('https://upload.wikimedia.org/'):
        return None
    try:
        b = wm.get(u, 'image/*', tries=2, timeout=40)
    except wm.Budget:
        raise
    except Exception as e:  # noqa
        log(f'  image ratée : {info.get("title")} ({str(e)[-120:]})')
        return None
    w = to_webp(b)
    if w and len(w) < IMG_MAX:
        return 'data:image/webp;base64,' + base64.b64encode(w).decode()
    mime = 'image/png' if b[:4] == b'\x89PNG' else 'image/jpeg' if b[:2] == b'\xff\xd8' else ''
    if mime and len(b) < IMG_MAX:
        return f'data:{mime};base64,' + base64.b64encode(b).decode()
    return None


def gbif_key(la, wd_key):
    if wd_key:
        return int(wd_key)
    if not la:
        return 0
    try:
        m = json.loads(wm.get(GBIF + '/species/match?' + urllib.parse.urlencode({'name': la, 'strict': 'true'})))
    except wm.Budget:
        raise
    except Exception:  # noqa
        return 0
    if m.get('matchType') in ('EXACT', 'FUZZY') and int(m.get('confidence') or 0) >= 90:
        return int(m.get('usageKey') or 0)
    return 0


def occurrences(key):
    """les observations CC0 / CC BY 4.0 (demandé ET relu) regroupées par degré, et les pays"""
    qs = urllib.parse.urlencode({'taxonKey': key, 'hasCoordinate': 'true', 'hasGeospatialIssue': 'false', 'occurrenceStatus': 'PRESENT', 'limit': 300,
                                 'facet': 'country', 'facetLimit': 250}) + '&license=CC0_1_0&license=CC_BY_4_0'
    j = json.loads(wm.get(GBIF + '/occurrence/search?' + qs))
    cells, lic, datasets = {}, {}, set()
    for o in j.get('results') or []:
        l = (o.get('license') or '').lower()
        code = 'CC0 1.0' if 'publicdomain/zero' in l else 'CC BY 4.0' if re.search(r'licenses/by/4\.0', l) else ''
        if not code:
            continue
        la, lo = o.get('decimalLatitude'), o.get('decimalLongitude')
        if not isinstance(la, (int, float)) or not isinstance(lo, (int, float)):
            continue
        k = (round(la), round(lo))
        cells[k] = cells.get(k, 0) + 1
        lic[code] = lic.get(code, 0) + 1
        if o.get('datasetKey'):
            datasets.add(o['datasetKey'])
    countries = [[c['name'], int(c['count'])] for f in (j.get('facets') or [])[:1] for c in f.get('counts') or [] if re.match(r'^[A-Z]{2}$', c.get('name') or '')]
    return {'points': [[a, b, n] for (a, b), n in sorted(cells.items())], 'countries': countries[:250], 'total': int(j.get('count') or 0), 'shown': sum(cells.values()),
            'licences': lic, 'datasets': len(datasets), 'date': wm.today(),
            'url': 'https://www.gbif.org/occurrence/search?' + urllib.parse.urlencode({'taxon_key': key, 'has_coordinate': 'true', 'occurrence_status': 'present'}) + '&license=CC0_1_0&license=CC_BY_4_0'}


def build(which, out_dir, limit=0):
    kind = KINDS[which]
    cat = json.load(open(CATALOGUE, encoding='utf-8'))
    rows = cat[kind][:limit] if limit else cat[kind]
    skipped = {'licence': 0, 'image': 0, 'gbif': 0}
    log(f'{which} : {len(rows)} espèces du catalogue — Wikidata (image, carte de répartition, numéros)')
    wd = wikidata([r['q'] for r in rows])
    files = [f for r in rows for f in (wd.get(r['q'], {}).get('img'), wd.get(r['q'], {}).get('map')) if f]
    log(f'{which} : Commons — licence de {len(files)} fichiers')
    info = commons_info(files)
    imgs, out = {}, []
    for j, r in enumerate(rows, 1):
        if BUDGET and time.time() - T0 > BUDGET:
            log(f'{which} : temps écoulé — {len(rows) - j + 1} espèces sans photo ni carte')
            out += [{'q': x['q'], 'fr': x['fr'], 'la': x.get('la', ''), 'cat': x['cat'], 'photo': None, 'range': None, 'occ': None} for x in rows[j - 1:]]
            break
        w = wd.get(r['q'], {})
        line = {'q': r['q'], 'fr': r['fr'], 'la': r.get('la', ''), 'cat': r['cat'], 'photo': None, 'range': None, 'occ': None}
        for k in ('inat', 'iucn'):
            if w.get(k):
                line[k] = w[k]
        for role, src in (('photo', w.get('img')), ('range', w.get('map'))):
            i = info.get(src or '')
            if not i:
                continue
            if not lic_ok(i['code'], i['lic']):
                skipped['licence'] += 1
                log(f'  {r["fr"]} : {role} écartée (licence « {i["lic"] or i["code"] or "?"} »)')
                continue
            d = image(i)
            if not d:
                skipped['image'] += 1
                continue
            f = f'{r["q"].lower()}-{role}.' + {'webp': 'webp', 'png': 'png', 'jpeg': 'jpg'}[re.match(r'^data:image/(\w+)', d).group(1)]
            imgs[f] = [d, i['lic'] or i['code'].upper(), i['author'] or 'auteur non indiqué', i['licurl'] if i['licurl'].startswith('http') else '', i['page']]
            line[role] = {'f': f, 'title': i['title'], 'lic': imgs[f][1], 'licurl': imgs[f][3], 'author': imgs[f][2], 'page': i['page']}
        if not r.get('sorte'):   # une race, une variété : pas d'observations à part
            try:
                key = gbif_key(r.get('la', ''), w.get('gbif'))
                if key:
                    line['gbif'] = key
                    line['occ'] = occurrences(key)
            except wm.Budget:
                raise
            except Exception as e:  # noqa
                skipped['gbif'] += 1
                log(f'  {r["fr"]} : GBIF raté ({str(e)[-120:]})')
        out.append(line)
        if j % 25 == 0 or j == len(rows):
            log(f'{which} : {j}/{len(rows)} espèces, {len(imgs)} images')
    meta = {'built': wm.today(), 'family': 'especes_' + which, 'kind': kind, 'title': 'Espèces animales : photos et aires de répartition' if kind == 'animal' else 'Plantes : photos et aires de répartition',
            'source': 'Wikidata (données, CC0) ; Wikimedia Commons (images, licence et auteur pour chacune) ; GBIF.org (observations CC0 et CC BY 4.0)',
            'licence': 'Données CC0 1.0 (Wikidata) ; images domaine public, CC0, CC BY ou CC BY-SA (Wikimedia Commons, voir chaque image) ; observations CC0 1.0 et CC BY 4.0 (GBIF.org)',
            'url': 'https://www.wikidata.org/wiki/Wikidata:Copyright', 'thumb': WIDTH, 'rows': out, 'imgs': imgs, 'skipped': skipped,
            'sources': [['Wikidata', 'CC0 1.0', 'https://www.wikidata.org/wiki/Wikidata:Licensing'],
                        ['Wikimedia Commons', 'CC0, domaine public, CC BY, CC BY-SA (licence de chaque image)', 'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia'],
                        ['GBIF.org — observations', 'CC0 1.0 et CC BY 4.0 seulement', 'https://www.gbif.org/']]}
    if IMAGES == 'mock':
        meta['mock'] = True
    size = wm.write_gz(out_dir, f'tv-especes_{which}.json.gz', meta)
    log(f'tv-especes_{which} : {len(out)} espèces, {sum(1 for x in out if x["photo"])} photos, {sum(1 for x in out if x["range"])} cartes de répartition, '
        f'{sum(1 for x in out if x["occ"])} avec observations ; {size / 1e6:.1f} Mo ; laissés de côté : {skipped}')
    return size


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    limit = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 0
    if limit:
        args = [a for a in args if a != str(limit)]
    if len(args) < 2 or any(a not in KINDS for a in args[1:]):
        sys.exit('usage : build_pack.py <dossier de sortie> animaux|plantes [--limit N]')
    # la licence de Wikidata, relue au moment de fabriquer
    wm.licence_check('https://www.wikidata.org/w/index.php?title=Wikidata:Copyright&action=raw', 'Creative Commons CC0 License', '*/*')
    for which in args[1:]:
        build(which, args[0], limit)


if __name__ == '__main__':
    main()
