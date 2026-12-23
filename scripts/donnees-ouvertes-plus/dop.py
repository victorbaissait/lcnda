# LCNDA — 🧭 Données ouvertes en plus (docs/design/donnees-ouvertes-plus.html) : outils communs des scripts de fabrication
# (Python 3, sans dépendance ; lancés par .github/workflows/donnees-ouvertes-plus.yml, jamais par l'app).
#  - get()      : une requête à la fois, une pause entre deux appels au même site, Retry-After respecté, réponses gardées (cache),
#                 un nom d'outil descriptif (User-Agent, avec l'adresse du dépôt quand DOP_UA_CONTACT la donne) ;
#                 seulement des API et fichiers OFFICIELS (service de requêtes de Wikidata, API MediaWiki, API de data.gouv.fr,
#                 API Dataverse, API REST de GitHub, fichiers déposés par les producteurs) — jamais Overpass, jamais une page « grattée ».
#  - licence()  : relit la page de licence d'une source à CHAQUE fabrication et s'arrête si elle n'est plus ouverte ;
#  - write_gz() : le paquet assets/data/<nom>.json.gz (gzip sans date : même contenu = même fichier).
import gzip, hashlib, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'assets', 'data')
CACHE = os.environ.get('DOP_RAW') or os.path.join(os.path.expanduser('~'), '.cache', 'lcnda-dop')
CONTACT = os.environ.get('DOP_UA_CONTACT', '').strip()
UA = 'LCNDA-genealogie-build/1.0 (open-source genealogy app; open-data build script' + (f'; {CONTACT}' if CONTACT else '') + ')'
GAP = {'query.wikidata.org': float(os.environ.get('DOP_WDQS_GAP') or 20.0), 'www.wikidata.org': 1.5, 'commons.wikimedia.org': 2.0, 'api.github.com': 1.0,
       'raw.githubusercontent.com': 0.5, 'www.data.gouv.fr': 1.0, 'datasets.iisg.amsterdam': 2.0}
TODAY = time.strftime('%Y-%m-%d')
_last = {}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get(url, accept='application/json', data=None, tries=6, check=None, cache=True, headers=None, max_bytes=None):
    """GET (ou POST si data) poli ; la réponse est gardée dans le cache (sauf cache=False)"""
    os.makedirs(CACHE, exist_ok=True)
    key = hashlib.sha1((url + '\n' + (data or '')).encode()).hexdigest()
    f = os.path.join(CACHE, key)
    if cache and os.path.exists(f) and os.path.getsize(f) > 0:
        return open(f, 'rb').read()
    host = urllib.parse.urlparse(url).hostname or ''
    last = None
    for i in range(tries):
        wait = GAP.get(host, 1.0) - (time.time() - _last.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        _last[host] = time.time()
        try:
            h = {'User-Agent': UA, 'Accept': accept, **(headers or {})}
            if data:
                h['Content-Type'] = 'application/x-www-form-urlencoded'
            req = urllib.request.Request(url, data=data.encode() if data else None, headers=h)
            with urllib.request.urlopen(req, timeout=300) as r:
                body = r.read(max_bytes + 1) if max_bytes else r.read()
            if max_bytes and len(body) > max_bytes:
                raise RuntimeError(f'réponse trop grosse (> {max_bytes} octets)')
            if body.lstrip()[:9] == b'{"error":' or b'making too many requests' in body[:400].lower():
                raise RuntimeError('réponse d’erreur : ' + body[:160].decode('utf-8', 'replace'))
            if check:
                try:
                    check(body)  # une réponse coupée n'est jamais gardée
                except ValueError as e:   # le début de la réponse dit ce que le serveur a envoyé à la place (page d'accueil, panne, refus…)
                    raise RuntimeError(f"{e} — reçu : {re.sub(r'[ \t\r\n]+', ' ', body[:260].decode('utf-8', 'replace'))}") from e
            if cache:
                open(f, 'wb').write(body)
            return body
        except Exception as e:  # noqa
            last = e
            code = getattr(e, 'code', 0)
            if code in (400, 401, 403, 404):
                break
            ra = 0
            try:
                ra = int(e.headers.get('Retry-After') or 0)
            except Exception:  # noqa
                pass
            time.sleep(max(ra, 60 * (i + 1)) if code == 429 else 5 * (i + 1))
    raise RuntimeError(f'{url[:160]} : {last}')


def get_json(url, **kw):
    return json.loads(get(url, check=json.loads, **kw))


def sparql(q):
    body = get('https://query.wikidata.org/sparql', 'application/sparql-results+json', urllib.parse.urlencode({'query': q}), check=json.loads, tries=4)
    return json.loads(body)['results']['bindings']


def val(b, k):
    v = b.get(k)
    return v['value'] if v else ''


def qid(u):
    return u.rsplit('/', 1)[-1] if u else ''


def day(s):
    """'1830-08-09T00:00:00Z' → '1830-08-09' ; '' si absent ; « -00 » (précision de l'année ou du mois) → '-01'"""
    m = re.match(r'^(-?\d{1,4})-(\d\d)-(\d\d)', s or '')
    if not m:
        return ''
    y = int(m.group(1))
    if y < 0:
        return ''
    return f'{y:04d}-{m.group(2) if m.group(2) != "00" else "01"}-{m.group(3) if m.group(3) != "00" else "01"}'


# ─────────── les licences, relues à chaque fabrication ───────────
WIKIDATA_LICENCE = {'name': 'CC0 1.0', 'url': 'https://www.wikidata.org/wiki/Wikidata:Copyright',
                    'raw': 'https://www.wikidata.org/w/index.php?title=Wikidata:Copyright&action=raw',
                    'must': r'main, Property, Lexeme, and EntitySchema namespaces is available under the .{0,120}Creative Commons CC0 License'}


def licence(spec):
    """relit la page de licence (spec : name, url, raw, must) ; s'arrête si le texte attendu n'y est plus ; renvoie ce qui a été lu"""
    body = get(spec['raw'], 'text/plain', cache=False).decode('utf-8', 'replace')
    m = re.search(spec['must'], body, re.S)
    if not m:
        log(f"⛔ la licence de {spec['url']} ne dit plus « {spec['must']} » : on s'arrête (rien n'est écrit)")
        sys.exit(3)
    excerpt = re.sub(r'\s+', ' ', re.sub(r'\[\[[^|\]]*\|([^\]]*)\]\]', r'\1', m.group(0)))[:300]
    log(f"✓ licence relue : {spec['name']} — {spec['url']}")
    return {'name': spec['name'], 'url': spec['url'], 'read': TODAY, 'quote': excerpt}


def write_gz(name, meta, out=OUT):
    os.makedirs(out, exist_ok=True)
    p = os.path.join(out, name)
    with gzip.GzipFile(p, 'wb', mtime=0, compresslevel=9) as f:
        f.write(json.dumps(meta, ensure_ascii=False, separators=(',', ':')).encode())
    log(f'→ {p} ({os.path.getsize(p):,} octets)')
    return os.path.getsize(p)


def base_meta(what, source, url, lic, **more):
    return {'v': 1, 'built': TODAY, 'what': what, 'source': source, 'url': url, 'licence': lic['name'], 'licence_url': lic['url'], 'licence_read': lic, **more}
