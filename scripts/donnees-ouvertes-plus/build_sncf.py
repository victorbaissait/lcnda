#!/usr/bin/env python3
"""🚂 Les lignes du réseau ferré national et leur statut (exploitée, fermée, neutralisée, déposée…) — assets/data/dop-sncf-lignes.json.gz.

Source : le jeu « Lignes par statut » de SNCF Réseau, trouvé par l'API officielle de data.gouv.fr
(https://www.data.gouv.fr/api/1/datasets/lignes-par-statut/) : la licence y est lue à chaque fabrication et DOIT être « odc-odbl »
(Open Database License, ODbL 1.0 — vu le 2026-12-22), sinon rien n'est écrit. Le fichier GeoJSON est celui que le jeu de données
annonce (l'export du portail open data de SNCF), téléchargé tel quel ; les tracés sont simplifiés (≈ 150 m, 4 décimales).
Dans ce fichier (et dans le « Fichier de formes » du même producteur), le « nom » d'une ligne n'est que son numéro. Le vrai nom (« Ligne de …
à … »), l'année d'ouverture et l'article de Wikipédia viennent de Wikidata (CC0), par ce même numéro officiel ; une ligne que Wikidata ne connaît
pas (surtout des raccordements et des voies de service) reste sans nom.
Base de données produite : ODbL 1.0 — « SNCF Réseau, Lignes par statut » ; elle reste sous ODbL (le paquet dit sa licence et sa source).
  python3 -I scripts/donnees-ouvertes-plus/build_sncf.py [dossier de sortie]
"""
import json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dop  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else dop.OUT
DATASET = 'https://www.data.gouv.fr/api/1/datasets/lignes-par-statut/'
NAMES = '''SELECT ?l ?name ?c ?title (MIN(YEAR(?o)) AS ?y) WHERE {
  ?l wdt:P1671 ?c ; wdt:P17 wd:Q142 ; wdt:P31/wdt:P279* wd:Q728937 ; rdfs:label ?name . FILTER(LANG(?name) = "fr")
  OPTIONAL { ?l wdt:P1619 ?o }
  OPTIONAL { ?art schema:about ?l ; schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?title }
} GROUP BY ?l ?name ?c ?title'''   # P1671 : numéro de la ligne ; P1619 : ouverture (la plus ancienne = le premier tronçon) ; Q728937 : ligne de chemin de fer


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
    """numéro officiel (6 chiffres) → [nom, année d'ouverture ou None, titre de l'article de Wikipédia ou '']"""
    by = {}
    for b in dop.sparql(NAMES):
        code, name = re.sub(r'\D', '', dop.val(b, 'c')), re.sub(r'\s+', ' ', dop.val(b, 'name')).strip()
        if len(code) != 6 or not re.search(r'[^\W\d_]', name):
            continue
        y = dop.val(b, 'y')
        by.setdefault(code, []).append((name[:1].upper() + name[1:], int(y) if re.fullmatch(r'1[89]\d\d|20\d\d', y) else None, dop.val(b, 'title')))
    out = {}
    for code, L in by.items():
        # plusieurs noms pour un même numéro : le nom officiel (« Ligne de … ») s'il est seul, sinon tous (« LGV Méditerranée · LGV Rhône-Alpes … »)
        off = [x for x in L if re.match(r"Ligne d(e |u |es |')", x[0])]
        L = sorted(off if len(off) == 1 else L)
        ys = [x[1] for x in L if x[1]]
        out[code] = [' · '.join(dict.fromkeys(x[0] for x in L))[:160], min(ys) if ys else None, next((x[2] for x in L if x[2]), '')]
    dop.log(f'  noms (Wikidata) : {len(out)} lignes')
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
        k = known.get(re.sub(r'\D', '', r[0]).zfill(6)) or ['', None, '']
        r[1] = r[1] or k[0]
        r += k[1:]
    n = sum(1 for r in rows if r[1])
    dop.log(f'  {n} tronçons nommés sur {len(rows)}')
    if n < len(rows) / 4:
        dop.log('⛔ presque aucun nom : rien n’est écrit (le fichier précédent reste)'); sys.exit(4)
    rows.sort(key=lambda r: (r[0], r[1]))
    meta = {'v': 1, 'built': dop.TODAY, 'what': 'Lignes du réseau ferré national et leur statut (exploitée, fermée, neutralisée, déposée…)',
            'source': 'SNCF Réseau — Lignes par statut', 'url': 'https://www.data.gouv.fr/datasets/lignes-par-statut', 'licence': 'ODbL 1.0',
            'licence_url': 'https://opendatacommons.org/licenses/odbl/1-0/', 'licence_read': {'name': 'odc-odbl (data.gouv.fr)', 'url': DATASET, 'read': dop.TODAY, 'quote': f'license: {lic}'},
            'file': res['url'], 'dataset_updated': ds.get('last_update', ''), 'fields': ['code', 'n', 'statut', 'g', 'y', 'w'], 'rows': rows,
            'credit': 'Contient des informations de SNCF Réseau (Lignes par statut), sous licence ODbL 1.0 ; tracés simplifiés. Noms, années d’ouverture et articles : Wikidata (CC0).'}
    dop.write_gz('dop-sncf-lignes.json.gz', meta, OUT)


if __name__ == '__main__':
    main()
