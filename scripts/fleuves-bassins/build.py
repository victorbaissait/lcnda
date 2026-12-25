#!/usr/bin/env python3
"""🌊 Fleuves et bassins : fabriquer les deux grands packs du lot L (installés à la demande, jamais livrés avec l'app).

  python3 scripts/fleuves-bassins/build.py fr    --sortie gp-sortie/tl-fleuves_fr.json.gz    [--bbox o,s,e,n] [--min-km 2]
  python3 scripts/fleuves-bassins/build.py monde --sortie gp-sortie/tl-fleuves_monde.json.gz [--cache dossier]

  python3 scripts/fleuves-bassins/build.py osm be --opl be.opl --sortie gp-sortie/tl-fleuves_osm_be.json.gz   (OpenStreetMap, un pays :
         osm.py, avec osm-extraits et osm-telecharger ; ODbL 1.0)

Lancé par .github/workflows/fleuves-bassins.yml (jamais depuis l'app) ; l'app les lit dans heritage-diagram-fleuves.js.

  · fr : BD TOPAGE® (IGN, OFB), diffusée par le Sandre (service WFS services.sandre.eaufrance.fr/geo/topage, couches
         CoursEau_FXX et BassinHydrographique_FXX), Licence Ouverte Etalab 2.0. Chaque cours d'eau garde son nom (TopoOH) ;
         son bassin : les deux premiers chiffres de son code (CdOH : 01 Artois-Picardie … 06 Rhône-Méditerranée, 12 Corse),
         sinon le bassin dont le contour contient son milieu. Sa taille : sa longueur (classe 1 à 5). Les contours des
         bassins sont simplifiés (≈ 1 km) : l'app y range les lieux de la famille.
  · monde : Natural Earth 1:10 m, « Rivers + lake centerlines » et « Rivers, Europe supplement » (domaine public,
         naciscdn.org, l'adresse officielle de téléchargement de naturalearthdata.com). Un bassin = un réseau de traits qui se
         touchent ; son nom : celui de son plus long fleuve. La taille : « scalerank » (classe 1 à 5).

Le pack : gzip d'un JSON {v, kind: 'fleuves', scope, built, licence, source, url, basins: {clé: {name, poly?}}, rows: [[bassin, classe,
nom, [[lon, lat, lon, lat…], …]]]} (coordonnées à 4 décimales, ≈ 10 m). Rien sur les personnes : seulement des rivières.
"""
import argparse
import datetime
import gzip
import io
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request
import zipfile

UA = 'LCNDA-build (genealogie ; donnees ouvertes)'
WFS = 'https://services.sandre.eaufrance.fr/geo/topage'
NE = 'https://naciscdn.org/naturalearth/10m/physical/'
NE_FILES = ['ne_10m_rivers_lake_centerlines', 'ne_10m_rivers_europe']
# les six grands bassins de France métropolitaine (la Corse : avec Rhône-Méditerranée, comme l'agence de l'eau)
FR_BASINS = {'01': 'ap', '02': 'rh', '03': 'sn', '04': 'lb', '05': 'ag', '06': 'rm', '12': 'rm'}
FR_NAMES = {'ap': 'Artois-Picardie', 'rh': 'Rhin-Meuse', 'sn': 'Seine-Normandie', 'lb': 'Loire-Bretagne', 'ag': 'Adour-Garonne', 'rm': 'Rhône-Méditerranée et Corse'}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get(url, timeout=300):
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            log('  erreur', url[:140], e)
            time.sleep(5 * (attempt + 1))
    raise RuntimeError('téléchargement impossible : ' + url[:160])


def wfs(typename, props, start, count, bbox=None):
    q = {'SERVICE': 'WFS', 'VERSION': '2.0.0', 'REQUEST': 'GetFeature', 'TYPENAMES': typename, 'OUTPUTFORMAT': 'application/json; subtype=geojson',
         'SRSNAME': 'EPSG:4326', 'PROPERTYNAME': props, 'COUNT': str(count), 'STARTINDEX': str(start), 'SORTBY': 'gid'}
    if bbox:
        q['BBOX'] = '%f,%f,%f,%f,urn:ogc:def:crs:EPSG::4326' % (bbox[1], bbox[0], bbox[3], bbox[2])
    return json.loads(get(WFS + '?' + urllib.parse.urlencode(q)))


# ───────── géométrie ─────────
def km(a, b):
    la1, la2 = math.radians(a[1]), math.radians(b[1])
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(math.radians(b[0] - a[0]) / 2) ** 2
    return 2 * 6371.0088 * math.asin(min(1, math.sqrt(h)))


def simplify(pts, tol):
    """Douglas-Peucker (degrés), itératif"""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        ax, ay = pts[i]
        bx, by = pts[j]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        best, bk = -1.0, -1
        for k in range(i + 1, j):
            px, py = pts[k]
            if L == 0:
                d = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > best:
                best, bk = d, k
        if best > tol * tol:
            keep[bk] = True
            stack.append((i, bk))
            stack.append((bk, j))
    return [p for p, k in zip(pts, keep) if k]


def flat(pts):
    out = []
    for x, y in pts:
        out += [round(x, 4), round(y, 4)]
    return out


def lines_of(g):
    if not g:
        return []
    if g['type'] == 'LineString':
        return [g['coordinates']]
    if g['type'] == 'MultiLineString':
        return g['coordinates']
    return []


def in_ring(x, y, r):
    ins = False
    n = len(r) // 2
    j = n - 1
    for i in range(n):
        xi, yi, xj, yj = r[2 * i], r[2 * i + 1], r[2 * j], r[2 * j + 1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi:
            ins = not ins
        j = i
    return ins


def in_poly(x, y, polys):
    for p in polys:
        if p and in_ring(x, y, p[0]) and not any(in_ring(x, y, h) for h in p[1:]):
            return True
    return False


def size_class_km(L):
    return 5 if L >= 250 else 4 if L >= 100 else 3 if L >= 40 else 2 if L >= 12 else 1


def write_gz(path, obj):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    with gzip.open(path, 'wt', encoding='utf-8', compresslevel=9) as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    log('écrit', path, os.path.getsize(path), 'octets')


# ───────── France : BD TOPAGE ─────────
def build_fr(out, bbox=None, min_km=2.0, page=5000):
    basins = {}
    d = wfs('sa:BassinHydrographique_FXX', 'CdBH,LbBH,msGeometry', 0, 50)
    for f in d.get('features', []):
        key = FR_BASINS.get(str(f['properties'].get('CdBH', '')))
        if not key:
            continue
        g = f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
        b = basins.setdefault(key, {'name': FR_NAMES[key], 'poly': []})
        for p in polys:
            rings = [flat(simplify([tuple(c[:2]) for c in r], 0.01)) for r in p]
            if rings and len(rings[0]) >= 8:
                b['poly'].append([r for r in rings if len(r) >= 8])
    log('bassins :', {k: len(v['poly']) for k, v in basins.items()})
    rows, start, seen = [], 0, set()
    while True:
        d = wfs('sa:CoursEau_FXX', 'CdOH,TopoOH,msGeometry', start, page, bbox)
        feats = d.get('features', [])
        for f in feats:
            p = f.get('properties') or {}
            code = str(p.get('CdOH') or '')
            if code in seen:
                continue
            seen.add(code)
            parts = [[tuple(c[:2]) for c in ln if len(c) >= 2] for ln in lines_of(f.get('geometry'))]
            parts = [q for q in parts if len(q) >= 2]
            if not parts:
                continue
            L = sum(km(q[i], q[i + 1]) for q in parts for i in range(len(q) - 1))
            if L < min_km:
                continue
            key = FR_BASINS.get(code[:2])
            if not key:
                mid = parts[0][len(parts[0]) // 2]
                key = next((k for k, b in basins.items() if in_poly(mid[0], mid[1], b['poly'])), '')
            if not key:
                continue
            cls = size_class_km(L)
            tol = 0.0008 if cls >= 4 else 0.0012
            name = ' '.join(str(p.get('TopoOH') or '').split())[:80]
            rows.append([key, cls, name, [flat(simplify(q, tol)) for q in parts]])
        log('  cours d’eau', start, '→', start + len(feats), ':', len(rows), 'gardés')
        if len(feats) < page:
            break
        start += page
        time.sleep(1)
    rows.sort(key=lambda r: -r[1])  # les grands d'abord : l'app peut s'arrêter tôt
    write_gz(out, {'v': 1, 'kind': 'fleuves', 'scope': 'fr', 'built': datetime.date.today().isoformat(),
                   'licence': 'Licence Ouverte Etalab 2.0', 'source': 'BD TOPAGE® (IGN, OFB), diffusée par le Sandre',
                   'url': 'https://www.sandre.eaufrance.fr/',
                   'service': WFS + ' (couches CoursEau_FXX, BassinHydrographique_FXX)', 'basins': basins, 'rows': rows})


# ───────── Monde : Natural Earth ─────────
def build_monde(out, cache=None):
    import shapefile  # pyshp (MIT), installé par le travail GitHub
    lines = []
    for name in NE_FILES:
        path = os.path.join(cache, name + '.zip') if cache else None
        if path and os.path.exists(path):
            raw = open(path, 'rb').read()
        else:
            raw = get(NE + name + '.zip')
            if path:
                os.makedirs(cache, exist_ok=True)
                open(path, 'wb').write(raw)
        z = zipfile.ZipFile(io.BytesIO(raw))
        stem = next(n[:-4] for n in z.namelist() if n.endswith('.shp'))
        r = shapefile.Reader(shp=io.BytesIO(z.read(stem + '.shp')), dbf=io.BytesIO(z.read(stem + '.dbf')), shx=io.BytesIO(z.read(stem + '.shx')), encoding='utf-8', encodingErrors='replace')
        fields = [f[0].lower() for f in r.fields[1:]]
        for sr in r.iterShapeRecords():
            rec = dict(zip(fields, sr.record))
            if str(rec.get('featurecla', '')).lower().startswith('lake'):
                pass  # les traits au milieu des lacs relient les fleuves : gardés
            pts = sr.shape.points
            idx = list(sr.shape.parts) + [len(pts)]
            parts = [[tuple(p) for p in pts[idx[i]:idx[i + 1]]] for i in range(len(idx) - 1)]
            parts = [q for q in parts if len(q) >= 2]
            if not parts:
                continue
            name_fr = str(rec.get('name_fr') or '').strip()
            name = name_fr or str(rec.get('name') or '').strip()
            sr_ = rec.get('scalerank')
            try:
                sr_ = int(sr_)
            except (TypeError, ValueError):
                sr_ = 9
            lines.append({'name': name[:80], 'rank': sr_, 'parts': parts})
        log(name, ':', len(lines), 'traits')
    # un bassin = un réseau de traits qui se touchent (union-find sur les extrémités, arrondies à ≈ 100 m)
    parent = list(range(len(lines)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    ends = {}
    for i, ln in enumerate(lines):
        for q in ln['parts']:
            for p in (q[0], q[-1]):
                k = (round(p[0], 3), round(p[1], 3))
                if k in ends:
                    a, b = find(i), find(ends[k])
                    if a != b:
                        parent[a] = b
                else:
                    ends[k] = i
    comp = {}
    for i, ln in enumerate(lines):
        L = sum(km(q[j], q[j + 1]) for q in ln['parts'] for j in range(len(q) - 1))
        ln['km'] = L
        c = comp.setdefault(find(i), {'km': 0.0, 'names': {}})
        c['km'] += L
        if ln['name']:
            c['names'][ln['name']] = c['names'].get(ln['name'], 0.0) + L
    order = sorted(comp.items(), key=lambda kv: -kv[1]['km'])
    keys, basins = {}, {}
    for n, (root, c) in enumerate(order):
        k = 'w%d' % n
        keys[root] = k
        basins[k] = {'name': max(c['names'].items(), key=lambda kv: kv[1])[0] if c['names'] else '', 'km': round(c['km'])}
    rows = []
    for i, ln in enumerate(lines):
        r = ln['rank']
        cls = 5 if r <= 2 else 4 if r <= 4 else 3 if r <= 6 else 2 if r <= 8 else 1
        rows.append([keys[find(i)], cls, ln['name'], [flat(simplify(q, 0.01)) for q in ln['parts']]])
    rows.sort(key=lambda r: -r[1])
    write_gz(out, {'v': 1, 'kind': 'fleuves', 'scope': 'monde', 'built': datetime.date.today().isoformat(), 'licence': 'Domaine public (Natural Earth)',
                   'source': 'Natural Earth 1:10m — Rivers + lake centerlines, Rivers Europe supplement', 'url': 'https://www.naturalearthdata.com/about/terms-of-use/',
                   'basins': basins, 'rows': rows})


def main():
    # 🗺 OpenStreetMap, un pack par pays (ODbL 1.0) : scripts/fleuves-bassins/osm.py (le détail y est écrit)
    if len(sys.argv) > 1 and sys.argv[1] in ('osm', 'osm-extraits', 'osm-telecharger', 'osm-inclus', 'osm-verifie'):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import osm as O
        ap = argparse.ArgumentParser()
        ap.add_argument('quoi')
        ap.add_argument('pays')
        ap.add_argument('dest', nargs='?', default='')
        ap.add_argument('--index', default='')
        ap.add_argument('--opl', action='append', default=[])
        ap.add_argument('--sortie', default='')
        ap.add_argument('--ruisseaux', choices=['auto', 'oui', 'non'], default='auto')
        ap.add_argument('--max-mo', type=float, default=50.0)
        ap.add_argument('--monde', default='')
        ap.add_argument('--osm-date', default='')
        ap.add_argument('--extraits', default='')
        a = ap.parse_args()
        if a.quoi == 'osm-extraits':
            idx = json.load(open(a.index, encoding='utf-8')) if a.index and os.path.exists(a.index) else None
            print('\n'.join(O.extracts_for(a.pays, idx)))
        elif a.quoi == 'osm-inclus':  # le pack d'un voisin contient ce code ? (sinon une ligne vide)
            print(O.INCLUDED.get(a.pays.lower(), ''))
        elif a.quoi == 'osm-verifie':  # « pays » : des codes séparés par des virgules ; à lire dans le résumé du travail
            sans, autres = O.verify(json.load(open(a.index, encoding='utf-8')), [c for c in a.pays.lower().split(',') if c and c not in O.INCLUDED])
            print('codes sans extrait :', ', '.join(sans) or 'aucun')
            print('extraits de l’index qu’aucun code demandé ne prend :', ', '.join(autres) or 'aucun')
        elif a.quoi == 'osm-telecharger':
            try:
                O.download(a.pays, a.dest)  # ici « pays » est le chemin de l'extrait (europe/belgium)
            except O.Absent as e:  # introuvable partout (404) : code 3, le workflow peut sauter cette région ; toute autre panne : code 1
                print(e, file=sys.stderr)
                sys.exit(3)
        else:
            if not a.opl or not a.sortie:
                ap.error('osm : --opl et --sortie sont demandés')
            O.build_osm(a.pays, a.opl, a.sortie, a.ruisseaux, a.max_mo, a.monde, a.osm_date, [x for x in a.extraits.split(',') if x])
        return
    ap = argparse.ArgumentParser()
    ap.add_argument('quoi', choices=['fr', 'monde'])
    ap.add_argument('--sortie', required=True)
    ap.add_argument('--bbox', default='')
    ap.add_argument('--min-km', type=float, default=2.0)
    ap.add_argument('--cache', default='')
    a = ap.parse_args()
    if a.quoi == 'fr':
        bb = [float(x) for x in a.bbox.split(',')] if a.bbox else None
        build_fr(a.sortie, bb, a.min_km)
    else:
        build_monde(a.sortie, a.cache or None)


if __name__ == '__main__':
    main()
