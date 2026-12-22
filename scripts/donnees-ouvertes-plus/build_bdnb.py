#!/usr/bin/env python3
"""🏠 L'âge de la maison — la Base de données nationale des bâtiments (BDNB, CSTB), un paquet par département :
ty-bdnb_d<code>.json.gz (code du département écrit en lettres : 0→a … 9→j, 2A→cx, 2B→cy ; app-donnees-ouvertes-plus-core.js bdnbPackId),
déposés dans la version GitHub « donnees-ouvertes-plus-bdnb » et installés à la demande (lib/grands_packs.php, lot « y »).

Source : le jeu « Base de données nationale des bâtiments » sur data.gouv.fr, trouvé par l'API officielle
(https://www.data.gouv.fr/api/1/datasets/base-de-donnees-nationale-des-batiments/) ; la licence y est lue à chaque fabrication et
DOIT être « lov2 » (Licence Ouverte / Open Licence 2.0 — vu le 2026-12-22), sinon rien n'est écrit. L'API de la BDNB n'est PAS utilisée.
Fichiers : ceux que le jeu de données annonce — un fichier par département s'il y en a (titre ou adresse avec « dep »), sinon
l'export France en CSV (≈ 40 Go, lu en flux : rien n'est gardé que les colonnes utiles, dans une base SQLite de travail).
Ce qu'on garde, par adresse (Base Adresse Nationale, clé d'interopérabilité) : année de construction, surface au sol, matériaux des
murs et du toit, nombre de niveaux, position (centre du bâtiment, Lambert-93 → degrés).
Chaque commune est écrite sur UNE ligne du fichier (lib/donnees_ouvertes_plus.php lit seulement la ligne de la commune demandée).
  python3 -I scripts/donnees-ouvertes-plus/build_bdnb.py <dossier de sortie> [<dossier de travail>] [départements…]
  python3 -I scripts/donnees-ouvertes-plus/build_bdnb.py --essai <dossier de csv> <dossier de sortie>   (sans réseau : des CSV déjà là)
"""
import csv, gzip, io, json, math, os, re, sqlite3, sys, tarfile, unicodedata, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

DATASET = 'https://www.data.gouv.fr/api/1/datasets/base-de-donnees-nationale-des-batiments/'
csv.field_size_limit(1 << 30)
# les colonnes utiles de chaque table (noms du dictionnaire de données de la BDNB ; une colonne absente reste vide)
TABLES = {
    'batiment_groupe': ['batiment_groupe_id', 'code_departement_insee', 'code_commune_insee', 's_geom_groupe', 'geom_groupe'],
    'batiment_groupe_ffo_bat': ['batiment_groupe_id', 'annee_construction', 'mat_mur_txt', 'mat_toit_txt', 'nb_niveau', 'nb_log', 'usage_niveau_1_txt'],
    'rel_batiment_groupe_adresse': ['batiment_groupe_id', 'cle_interop_adr'],
    'adresse': ['cle_interop_adr', 'code_commune_insee', 'numero', 'rep', 'nom_voie', 'type_voie', 'libelle_adresse'],
}
ABBR = {'r': 'rue', 'av': 'avenue', 'ave': 'avenue', 'bd': 'boulevard', 'bld': 'boulevard', 'boul': 'boulevard', 'pl': 'place', 'ch': 'chemin', 'chem': 'chemin', 'imp': 'impasse',
        'rte': 'route', 'fbg': 'faubourg', 'faub': 'faubourg', 'gde': 'grande', 'gd': 'grand', 'st': 'saint', 'ste': 'sainte', 'sq': 'square', 'all': 'allee', 'pas': 'passage',
        'crs': 'cours', 'sent': 'sentier', 'ham': 'hameau', 'lt': 'lieutenant', 'mal': 'marechal', 'gal': 'general', 'pdt': 'president'}
ANYWHERE = {'st', 'ste', 'gde', 'gd', 'lt', 'mal', 'gal', 'pdt'}
STOP = {'de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'a', 'au', 'aux', 'en', 'et'}


def street_key(s):
    """la même clé que lib/addr_map.php addr_street_key : « R. de la Seine » = « rue seine »"""
    s = unicodedata.normalize('NFD', (s or '').strip().lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').replace('œ', 'oe').replace('æ', 'ae')
    s = re.sub(r'[^a-z0-9]+', ' ', s).strip()
    out = []
    for i, w in enumerate(s.split()):
        if w in ABBR and (i == 0 or w in ANYWHERE):
            w = ABBR[w]
        if w in STOP:
            continue
        out.append(w)
    return ' '.join(out)


def house_key(num, rep):
    """« 3 », « bis » → « 3b » (lib/addr_map.php addr_house_key)"""
    n = re.sub(r'\D', '', str(num or ''))
    if not n:
        return ''
    r = str(rep or '').strip().lower()
    return n + {'bis': 'b', 'b': 'b', 'ter': 't', 't': 't', 'quater': 'q', 'q': 'q'}.get(r, r[:1])


def lambert93_to_wgs84(x, y):
    """Lambert-93 (EPSG:2154) → latitude, longitude (formules de l'IGN, ellipsoïde GRS80 ; précision ≈ 1 m)"""
    n, c, xs, ys, e = 0.7256077650532670, 11754255.426096, 700000.0, 12655612.049876, 0.0818191910428158
    lon0 = math.radians(3.0)
    dx, dy = x - xs, y - ys
    R = math.hypot(dx, dy)
    gamma = math.atan2(dx, -dy)
    lon = lon0 + gamma / n
    L = -math.log(abs(R / c)) / n
    phi = 2 * math.atan(math.exp(L)) - math.pi / 2
    for _ in range(12):
        phi2 = 2 * math.atan(((1 + e * math.sin(phi)) / (1 - e * math.sin(phi))) ** (e / 2) * math.exp(L)) - math.pi / 2
        if abs(phi2 - phi) < 1e-11:
            phi = phi2
            break
        phi = phi2
    return round(math.degrees(phi), 5), round(math.degrees(lon), 5)


def centre(wkt):
    """centre du rectangle englobant d'une géométrie WKT (Lambert-93) → (lat, lon) ; (None, None) si illisible ou hors métropole"""
    nums = re.findall(r'(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)', wkt or '')
    if not nums:
        return None, None
    xs = [float(a) for a, _ in nums]; ys = [float(b) for _, b in nums]
    x, y = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    if not (0 < x < 1_300_000 and 6_000_000 < y < 7_200_000):
        return None, None   # outre-mer : autre projection, pas de position (l'adresse suffit)
    return lambert93_to_wgs84(x, y)


def year(v):
    m = re.match(r'^\s*(\d{4})', str(v or ''))
    y = int(m.group(1)) if m else 0
    return y if 1000 <= y <= int(dop.TODAY[:4]) else None


def table_of(name):
    b = os.path.basename(name).lower()
    b = re.sub(r'\.csv(\.gz)?$', '', b)
    return b if b in TABLES else None


def load_csv(db, table, fh):
    """un CSV (flux texte) → la table de travail (colonnes utiles seulement)"""
    rd = csv.reader(fh)
    head = [h.strip().lower() for h in next(rd, [])]
    want = TABLES[table]
    idx = [head.index(c) if c in head else -1 for c in want]
    if idx[0] < 0:
        dop.log(f'  {table} : colonne {want[0]} absente — table sautée'); return 0
    db.execute(f'CREATE TABLE IF NOT EXISTS {table} ({", ".join(c + " TEXT" for c in want)})')
    n, batch = 0, []
    q = f'INSERT INTO {table} VALUES ({",".join("?" * len(want))})'
    for r in rd:
        batch.append([r[i] if 0 <= i < len(r) else '' for i in idx])
        if len(batch) >= 50000:
            db.executemany(q, batch); n += len(batch); batch = []
    if batch:
        db.executemany(q, batch); n += len(batch)
    db.commit()
    dop.log(f'  {table} : {n:,} lignes')
    return n


def load_tar(db, url):
    """l'export en .tar.gz, lu en flux (rien n'est écrit sur le disque que les colonnes utiles)"""
    req = urllib.request.Request(url, headers={'User-Agent': dop.UA})
    with urllib.request.urlopen(req, timeout=600) as r:
        with tarfile.open(fileobj=r, mode='r|gz') as tf:
            for m in tf:
                t = table_of(m.name) if m.isfile() else None
                if not t:
                    continue
                f = tf.extractfile(m)
                if f is None:
                    continue
                raw = gzip.GzipFile(fileobj=f) if m.name.endswith('.gz') else f
                load_csv(db, t, io.TextIOWrapper(raw, encoding='utf-8', errors='replace', newline=''))


def index(db):
    for t, c in (('batiment_groupe', 'batiment_groupe_id'), ('batiment_groupe_ffo_bat', 'batiment_groupe_id'), ('rel_batiment_groupe_adresse', 'batiment_groupe_id'),
                 ('adresse', 'cle_interop_adr'), ('batiment_groupe', 'code_departement_insee')):
        try:
            db.execute(f'CREATE INDEX IF NOT EXISTS i_{t}_{c} ON {t}({c})')
        except sqlite3.OperationalError:
            pass
    db.commit()


def dep_code(insee, dep):
    d = (dep or '').upper()
    if d:
        return d
    s = (insee or '').upper()
    return s[:3] if s.startswith('97') else s[:2]


def pack_id(dep):
    d = dep.upper()
    return 'ty-bdnb_d' + ''.join('x' if c == 'A' else 'y' if c == 'B' else chr(97 + int(c)) for c in d)


def write_deps(db, out, only=None):
    deps = [r[0] for r in db.execute("SELECT DISTINCT code_departement_insee FROM batiment_groupe WHERE code_departement_insee != '' ORDER BY 1")]
    lic = LIC
    os.makedirs(out, exist_ok=True)
    for dep in deps:
        dep = dep.upper()
        if only and dep not in only or not re.fullmatch(r'\d\d|2A|2B|97\d', dep):
            continue
        rows = db.execute('''SELECT a.code_commune_insee, a.numero, a.rep, a.nom_voie, a.type_voie, a.libelle_adresse, f.annee_construction, g.s_geom_groupe,
                                    f.mat_mur_txt, f.mat_toit_txt, f.nb_niveau, g.geom_groupe
                             FROM batiment_groupe g JOIN rel_batiment_groupe_adresse r ON r.batiment_groupe_id = g.batiment_groupe_id
                             JOIN adresse a ON a.cle_interop_adr = r.cle_interop_adr
                             LEFT JOIN batiment_groupe_ffo_bat f ON f.batiment_groupe_id = g.batiment_groupe_id
                             WHERE g.code_departement_insee = ?''', (dep,))
        by, n = {}, 0
        for ins, num, rep, voie, tv, lib, an, surf, mur, toit, niv, geom in rows:
            street = street_key(' '.join(x for x in (tv, voie) if x) or re.sub(r'^\s*\d+\s*\w{0,6}\s+', '', lib or ''))
            if not street:
                continue
            lat, lon = centre(geom)
            y = year(an)
            if y is None and not mur and not surf:
                continue
            s = round(float(surf)) if re.fullmatch(r'\d+(\.\d+)?', str(surf or '')) else None
            nv = int(float(niv)) if re.fullmatch(r'\d+(\.\d+)?', str(niv or '')) else None
            by.setdefault(ins.upper(), []).append([house_key(num, rep), street, y, s, (mur or '')[:60], (toit or '')[:60], nv, lat, lon])
            n += 1
        if not n:
            continue
        name = pack_id(dep) + '.json.gz'
        meta = {'v': 1, 'built': dop.TODAY, 'what': f'Bâtiments du département {dep} : année de construction, surface, matériaux (BDNB)', 'dep': dep,
                'source': 'CSTB — Base de données nationale des bâtiments (BDNB)', 'url': 'https://www.data.gouv.fr/datasets/base-de-donnees-nationale-des-batiments/',
                'licence': 'Licence Ouverte 2.0', 'licence_url': 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/', 'licence_read': lic, 'millesime': MILLESIME,
                'fields': ['insee', 'b'], 'bfields': ['h', 'street', 'year', 'surface', 'mur', 'toit', 'niveaux', 'lat', 'lon'], 'addresses': n,
                'credit': 'Source : CSTB, Base de données nationale des bâtiments (BDNB), Licence Ouverte 2.0 ; année de construction souvent estimée (fichiers fonciers).'}
        p = os.path.join(out, name)
        # « rows » en dernier, une commune par ligne : ["29232",[[…],[…]]] — l'app lit seulement la ligne de la commune demandée
        with gzip.GzipFile(p, 'wb', mtime=0, compresslevel=9) as f:
            head = json.dumps(meta, ensure_ascii=False, separators=(',', ':'))[:-1]
            f.write((head + ',"rows":[\n').encode())
            keys = sorted(by)
            for i, k in enumerate(keys):
                f.write(('[' + json.dumps(k) + ',' + json.dumps(by[k], ensure_ascii=False, separators=(',', ':')) + ']' + (',' if i < len(keys) - 1 else '') + '\n').encode())
            f.write(b']}\n')
        dop.log(f'→ {name} : {n:,} adresses, {len(by)} communes ({os.path.getsize(p):,} octets)')


LIC = {}
MILLESIME = ''


def main():
    global LIC, MILLESIME
    if len(sys.argv) > 3 and sys.argv[1] == '--essai':
        src, out = sys.argv[2], sys.argv[3]
        LIC = {'name': 'Licence Ouverte 2.0 (essai)', 'url': DATASET, 'read': dop.TODAY, 'quote': 'license: lov2'}
        db = sqlite3.connect(':memory:')
        for fn in sorted(os.listdir(src)):
            t = table_of(fn)
            if t:
                with open(os.path.join(src, fn), encoding='utf-8', newline='') as fh:
                    load_csv(db, t, fh)
        index(db); write_deps(db, out); return
    out = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
    work = sys.argv[2] if len(sys.argv) > 2 else os.path.join(dop.CACHE, 'bdnb')
    only = {d.upper() for d in sys.argv[3:]} or None
    ds = dop.get_json(DATASET, cache=False)
    if ds.get('license') != 'lov2':
        dop.log(f"⛔ licence de la BDNB sur data.gouv.fr : {ds.get('license')!r} (attendue : lov2) — rien n’est écrit"); sys.exit(3)
    LIC = {'name': 'Licence Ouverte 2.0 (lov2, data.gouv.fr)', 'url': DATASET, 'read': dop.TODAY, 'quote': 'license: lov2'}
    res = ds.get('resources', [])
    deps = [r for r in res if re.search(r'(^|[_\-/ ])d[ée]p(artement)?[_\- ]?\d', f"{r.get('title', '')} {r.get('url', '')}", re.I) and 'csv' in str(r.get('format', '')).lower()]
    france = next((r for r in res if 'csv' in str(r.get('format', '')).lower() and 'france' in f"{r.get('title', '')} {r.get('url', '')}".lower()), None)
    m = re.search(r'millesime_([0-9]{4}-[0-9]{2}[.-][a-z])', json.dumps(res))
    MILLESIME = m.group(1) if m else ''
    os.makedirs(work, exist_ok=True)
    dbp = os.path.join(work, 'bdnb.sqlite')
    if os.path.exists(dbp):
        os.remove(dbp)
    db = sqlite3.connect(dbp)
    db.execute('PRAGMA journal_mode=OFF'); db.execute('PRAGMA synchronous=OFF')
    if deps:
        dop.log(f'{len(deps)} fichiers par département annoncés par le jeu de données')
        for r in deps:
            if only and not any(re.search(rf'(?<![0-9]){re.escape(d)}(?![0-9])', r['url']) for d in only):
                continue
            load_tar(db, r['url'])
    elif france:
        dop.log(f"pas de fichier par département : l'export France ({france.get('filesize') or '?'} octets), lu en flux — {france['url']}")
        load_tar(db, france['url'])
    else:
        dop.log('⛔ aucun fichier CSV dans le jeu de données'); sys.exit(3)
    index(db)
    write_deps(db, out, only)


if __name__ == '__main__':
    main()
