#!/usr/bin/env python3
"""🚂 Les lignes du réseau ferré national et leur statut (exploitée, fermée, neutralisée, déposée…) — assets/data/dop-sncf-lignes.json.gz.

Source : le jeu « Lignes par statut » de SNCF Réseau, trouvé par l'API officielle de data.gouv.fr
(https://www.data.gouv.fr/api/1/datasets/lignes-par-statut/) : la licence y est lue à chaque fabrication et DOIT être « odc-odbl »
(Open Database License, ODbL 1.0 — vu le 2026-12-22), sinon rien n'est écrit. Le fichier GeoJSON est celui que le jeu de données
annonce (l'export du portail open data de SNCF), téléchargé tel quel ; les tracés sont simplifiés (≈ 150 m, 4 décimales).
Dans ce fichier, le « nom » d'une ligne n'est que son numéro : le vrai nom (« Ligne de … à … ») vient de l'autre jeu officiel, « Fichier de
formes des lignes du Réseau Ferré National » (même producteur, même licence, relue elle aussi) ; une ligne qui n'y est pas reste sans nom.
Base de données produite : ODbL 1.0 — « SNCF Réseau, Lignes par statut » ; elle reste sous ODbL (le paquet dit sa licence et sa source).
  python3 -I scripts/donnees-ouvertes-plus/build_sncf.py [dossier de sortie]
"""
import json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
DATASET = 'https://www.data.gouv.fr/api/1/datasets/lignes-par-statut/'
NAMES = 'https://www.data.gouv.fr/api/1/datasets/fichier-de-formes-des-lignes-du-reseau-ferre-national/'


def simplify(pts, tol=0.0015):
    """Douglas-Peucker sur [lat, lon] (tol en degrés ≈ 150 m)"""
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    best, idx = 0.0, 0
    for i in range(1, len(pts) - 1):
        p = pts[i]
        dx, dy = b[1] - a[1], b[0] - a[0]
        L = math.hypot(dx, dy)
        d = abs(dy * (p[1] - a[1]) - dx * (p[0] - a[0])) / L if L else math.hypot(p[1] - a[1], p[0] - a[0])
        if d > best:
            best, idx = d, i
    if best <= tol:
        return [a, b]
    return simplify(pts[:idx + 1], tol)[:-1] + simplify(pts[idx:], tol)


def lines_of(geom):
    if not geom:
        return []
    t, c = geom.get('type'), geom.get('coordinates') or []
    parts = [c] if t == 'LineString' else c if t == 'MultiLineString' else []
    return [[[float(q[1]), float(q[0])] for q in part] for part in parts if len(part) >= 2]   # GeoJSON [lon, lat] → [lat, lon]


def pick(props, *rx):
    for r in rx:
        for k, v in props.items():
            if re.search(r, k, re.I) and v not in (None, ''):
                return v
    return ''


def parse(fc):
    rows = []
    for f in fc.get('features', []):
        p = f.get('properties') or {}
        code = str(pick(p, r'^code_?ligne$', r'code.*ligne', r'^code$'))
        name = str(pick(p, r'^lib_?ligne$', r'lib.*ligne', r'^libelle', r'^nom'))
        statut = str(pick(p, r'^statut', r'status'))
        if not name and not code:
            continue
        if not re.search(r'[^\W\d_]', name):   # un numéro n'est pas un nom
            name = ''
        g = []
        for part in lines_of(f.get('geometry')):
            g.append([[round(a, 4), round(b, 4)] for a, b in simplify(part)])
        rows.append([code, name, statut, g])
    return rows


def names():
    """numéro de ligne → son nom (le premier tronçon qui en donne un), ou {} si le jeu n'est plus ouvert ou plus lisible"""
    try:
        ds = dop.get_json(NAMES, cache=False)
        if ds.get('license') != 'odc-odbl':
            dop.log(f"⚠️ licence du fichier de formes : {ds.get('license')!r} (attendue : odc-odbl) — les lignes restent sans nom"); return {}
        res = next(r for r in ds.get('resources', []) if str(r.get('url', '')).split('?')[0].endswith('/exports/json'))
        rows = json.loads(dop.get(res['url'], 'application/json', check=json.loads, cache=False, max_bytes=200_000_000))
    except (RuntimeError, StopIteration, ValueError) as e:
        dop.log(f'⚠️ noms des lignes illisibles ({e}) — les lignes restent sans nom'); return {}
    out = {}
    for r in rows:
        code, name = str(r.get('code_ligne') or '').strip(), re.sub(r'\s+', ' ', str(r.get('lib_ligne') or '')).strip()
        if code and code not in out and re.search(r'[^\W\d_]', name):
            out[code] = name
    dop.log(f'  noms : {len(out)} lignes')
    return out


def main():
    ds = dop.get_json(DATASET, cache=False)
    lic = ds.get('license')
    if lic != 'odc-odbl':
        dop.log(f'⛔ licence du jeu « Lignes par statut » : {lic!r} (attendue : odc-odbl) — rien n’est écrit'); sys.exit(3)
    res = next((r for r in ds.get('resources', []) if str(r.get('format', '')).lower() in ('geojson', 'json') and 'geojson' in str(r.get('url', '')).lower()), None)
    if not res:
        dop.log('⛔ pas de fichier GeoJSON dans le jeu de données'); sys.exit(3)
    fc = json.loads(dop.get(res['url'], 'application/geo+json,application/json', check=json.loads, cache=False, max_bytes=300_000_000))
    one = ((fc.get('features') or [{}])[0].get('properties') or {})
    dop.log('  colonnes du fichier : ' + ' ; '.join(f'{k} = {str(v)[:60]}' for k, v in one.items()))
    rows, known = parse(fc), names()
    for r in rows:
        r[1] = r[1] or known.get(r[0], '')
    dop.log(f'  {sum(1 for r in rows if r[1])} tronçons nommés sur {len(rows)}')
    rows.sort(key=lambda r: (r[0], r[1]))
    meta = {'v': 1, 'built': dop.TODAY, 'what': 'Lignes du réseau ferré national et leur statut (exploitée, fermée, neutralisée, déposée…)',
            'source': 'SNCF Réseau — Lignes par statut', 'url': 'https://www.data.gouv.fr/datasets/lignes-par-statut', 'licence': 'ODbL 1.0',
            'licence_url': 'https://opendatacommons.org/licenses/odbl/1-0/', 'licence_read': {'name': 'odc-odbl (data.gouv.fr)', 'url': DATASET, 'read': dop.TODAY, 'quote': f'license: {lic}'},
            'file': res['url'], 'dataset_updated': ds.get('last_update', ''), 'fields': ['code', 'n', 'statut', 'g'], 'rows': rows,
            'credit': 'Contient des informations de SNCF Réseau (Lignes par statut), sous licence ODbL 1.0 ; tracés simplifiés.'}
    dop.write_gz('dop-sncf-lignes.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
