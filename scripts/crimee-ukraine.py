#!/usr/bin/env python3
"""Fonds de carte livrés : la Crimée (Sébastopol compris) est dessinée avec l'Ukraine
(frontières reconnues par l'ONU). Le détroit de Kertch reste la limite.

    python3 scripts/crimee-ukraine.py [--racine DOSSIER]

À relancer après scripts/build-geo-maps.js, build-geo-pays.js, build-ne-monde.js ou
build-world-map.js (ils repartent des fichiers d'origine). Rien à faire = « déjà fait ».
Seuls le contour qui change de pays et la limite devenue intérieure sont touchés : tous
les autres tracés restent les mêmes. Le fond historique par année (monde-frontieres) n'est
pas modifié. Le sommaire assets/data/manifest.json est remis à jour pour les fichiers écrits.
"""
import datetime
import gzip
import hashlib
import json
import math
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
if '--racine' in sys.argv:
    RACINE = Path(sys.argv[sys.argv.index('--racine') + 1])
DATA = RACINE / 'assets' / 'data'

# des points de la presqu'île (longitude, latitude) : Simferopol, Sébastopol
TEMOINS = [(34.10, 44.95), (33.55, 44.58)]


def lire(p):
    b = p.read_bytes()
    return json.loads(gzip.decompress(b) if p.suffix == '.gz' else b)


ECRITS = []


def ecrire(p, d):
    b = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode()
    if p.suffix == '.gz':
        b = gzip.compress(b, 9, mtime=0)
    p.write_bytes(b)
    ECRITS.append(p)


def dedans(x, y, anneau):
    c = False
    for i in range(len(anneau)):
        x1, y1 = anneau[i]
        x2, y2 = anneau[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def en_crimee(anneau, temoins=TEMOINS):
    # un anneau de la presqu'île seule : il contient un témoin et ne déborde pas du cadre
    xs = [q[0] for q in anneau]
    ys = [q[1] for q in anneau]
    return (max(xs) - min(xs) < 6 and max(ys) - min(ys) < 4
            and any(dedans(x, y, anneau) for x, y in temoins))


# ───────────────────────── TopoJSON ─────────────────────────

def decoder(topo):
    t = topo.get('transform')
    out = []
    for a in topo['arcs']:
        x = y = 0
        pts = []
        for d in a:
            if t:
                x += d[0]
                y += d[1]
                pts.append((x * t['scale'][0] + t['translate'][0], y * t['scale'][1] + t['translate'][1]))
            else:
                pts.append((d[0], d[1]))
        out.append(pts)
    return out


def anneau(arcs, idx):
    pts = []
    for i in idx:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        pts += a if not pts else a[1:]
    return pts


def polygones(g):
    if g['type'] == 'Polygon':
        return [g['arcs']]
    return g['arcs'] if g['type'] == 'MultiPolygon' else []


def poser(g, polys):
    g['type'] = 'Polygon' if len(polys) == 1 else 'MultiPolygon'
    g['arcs'] = polys[0] if len(polys) == 1 else polys


def zones(topo):
    return [g for o in topo['objects'].values() for g in o['geometries']]


def trouver(topo, filtre=None):
    """[(zone, numéro du polygone)] des polygones qui sont la presqu'île (ou un de ses morceaux)."""
    arcs = decoder(topo)
    out = []
    for g in zones(topo):
        if filtre and not filtre(g):
            continue
        for k, pl in enumerate(polygones(g)):
            if en_crimee(anneau(arcs, pl[0])):
                out.append((g, k))
    return out


def coudre(cible, morceau):
    """l'anneau « cible » agrandi du « morceau » voisin : la suite d'arcs communs disparaît."""
    communs = [a for a in morceau if ~a in cible]
    if not communs:
        return None

    def tourner(r, garde):
        # fait commencer l'anneau juste après la suite d'arcs à retirer
        n = len(r)
        for i in range(n):
            if garde(r[i]) and not garde(r[i - 1]):
                return r[i:] + r[:i]
        raise SystemExit('anneau inattendu : rien n’est écrit')

    reste_c = tourner(cible, lambda a: ~a not in communs)
    reste_m = tourner(morceau, lambda a: a not in communs)
    reste_c = reste_c[:len(cible) - len(communs)]
    reste_m = reste_m[:len(morceau) - len(communs)]
    if any(~a in communs for a in reste_c) or any(a in communs for a in reste_m):
        raise SystemExit('limite en plusieurs morceaux : rien n’est écrit')
    return reste_c + reste_m


def purger(topo, candidats):
    """retire les arcs « candidats » qui ne servent plus, et renumérote les autres."""
    utilises = set()

    def voir(x):
        if isinstance(x, list):
            for y in x:
                voir(y)
        else:
            utilises.add(x if x >= 0 else ~x)

    for g in zones(topo):
        voir(g.get('arcs', []))
    morts = sorted(i for i in candidats if i not in utilises)
    if not morts:
        return
    nouveau = {}
    n = 0
    for i in range(len(topo['arcs'])):
        if i not in morts:
            nouveau[i] = n
            n += 1

    def renum(x):
        if isinstance(x, list):
            return [renum(y) for y in x]
        return nouveau[x] if x >= 0 else ~nouveau[~x]

    for g in zones(topo):
        if 'arcs' in g:
            g['arcs'] = renum(g['arcs'])
    topo['arcs'] = [a for i, a in enumerate(topo['arcs']) if i not in morts]


def deplacer(p, de, vers):
    """fonds du monde : la presqu'île passe de la zone « de » à la zone « vers » (limite effacée)."""
    if not p.is_file():
        return
    d = lire(p)
    topo = d['topo']
    ids = {g['properties']['i']: g for g in zones(topo)}
    trouves = trouver(topo, lambda g: g['properties']['i'] == de)
    if not trouves:
        print(f'{p.name} : déjà fait')
        return
    src, k = trouves[0]
    dst = ids[vers]
    polys_src = [list(x) for x in polygones(src)]
    morceau = polys_src.pop(k)
    polys_dst = [list(x) for x in polygones(dst)]
    for i, pl in enumerate(polys_dst):
        r = coudre(pl[0], morceau[0])
        if r is not None:
            polys_dst[i] = [r] + pl[1:] + morceau[1:]
            break
    else:
        raise SystemExit(f'{p.name} : pas de limite commune, rien n’est écrit')
    poser(src, polys_src)
    poser(dst, polys_dst)
    purger(topo, {a if a >= 0 else ~a for a in morceau[0]})
    ecrire(p, d)
    print(f'{p.name} : Crimée passée de {de} à {vers}')


def regions_de_russie():
    """grandes régions de Russie : la presqu'île (rangée dans « Volga » à la source) en est retirée."""
    p = DATA / 'geo' / 'pays' / 'reg-RU.json.gz'
    if not p.is_file():
        return
    d = lire(p)
    topo = d['topo']
    trouves = trouver(topo)
    if not trouves:
        print('reg-RU : déjà fait')
        return
    g, k = trouves[0]
    polys = [list(x) for x in polygones(g)]
    morceau = polys.pop(k)
    poser(g, polys)
    purger(topo, {a if a >= 0 else ~a for r in morceau for a in r})
    ecrire(p, d)
    print('reg-RU : Crimée retirée')


def regions_d_ukraine():
    """régions (ISO 3166-2) : les zones UA-43 et UA-40 passent du fichier de la Russie à celui de l'Ukraine."""
    pru = DATA / 'geo' / 'pays' / 'adm1-RU.json.gz'
    pua = DATA / 'geo' / 'pays' / 'adm1-UA.json.gz'
    if not pru.is_file() or not pua.is_file():
        return
    ru, ua = lire(pru), lire(pua)
    codes = ('UA-43', 'UA-40')
    liste = ru['topo']['objects']['z']['geometries']
    partent = [g for g in liste if g['properties']['i'] in codes]
    if not partent:
        print('adm1-RU / adm1-UA : déjà fait')
        return
    arcs_ru = decoder(ru['topo'])
    tu = ua['topo']['transform']
    memo = {}

    def copier(i):
        j = i if i >= 0 else ~i
        if j not in memo:
            prec = (0, 0)
            a = []
            for x, y in arcs_ru[j]:
                q = (round((x - tu['translate'][0]) / tu['scale'][0]), round((y - tu['translate'][1]) / tu['scale'][1]))
                a.append([q[0] - prec[0], q[1] - prec[1]])
                prec = q
            memo[j] = len(ua['topo']['arcs'])
            ua['topo']['arcs'].append(a)
        return memo[j] if i >= 0 else ~memo[j]

    pts = []
    for g in partent:
        polys = [[[copier(i) for i in r] for r in pl] for pl in polygones(g)]
        for pl in polygones(g):
            pts += anneau(arcs_ru, pl[0])
        n = {'type': 'Polygon', 'properties': g['properties']}
        poser(n, polys)
        ua['topo']['objects']['z']['geometries'].append(n)
    liste[:] = [g for g in liste if g not in partent]
    purger(ru['topo'], {a if a >= 0 else ~a for g in partent for pl in polygones(g) for r in pl for a in r})

    def elargir(v):
        if not v:
            return v
        xs = [q[0] for q in pts]
        ys = [q[1] for q in pts]
        return [min(v[0], math.floor(min(xs) * 100) / 100), min(v[1], math.floor(min(ys) * 100) / 100),
                max(v[2], math.ceil(max(xs) * 100) / 100), max(v[3], math.ceil(max(ys) * 100) / 100)]

    for cle in ('bbox', 'view'):
        if ua.get(cle):
            ua[cle] = elargir(ua[cle])
    ecrire(pru, ru)
    ecrire(pua, ua)
    pi = DATA / 'geo' / 'pays' / 'index.json'
    if pi.is_file():
        idx = lire(pi)
        for c in idx['countries']:
            if c['c'] == 'RU':
                c['k'] = len(liste)
            if c['c'] == 'UA':
                c['k'] = len(ua['topo']['objects']['z']['geometries'])
                c['v'] = elargir(c['v'])
        ecrire(pi, idx)
    print('adm1 : Crimée et Sébastopol passés de la Russie à l’Ukraine')


# ───────────────────────── anneaux de points ─────────────────────────

def coudre_points(cible, morceau):
    """deux anneaux de points qui partagent une limite → un seul (None s'ils ne se touchent pas)."""
    def aretes(r):
        return [frozenset((r[i], r[(i + 1) % len(r)])) for i in range(len(r))]

    communes = set(aretes(cible)) & set(aretes(morceau))
    if not communes:
        return None

    def chemin(r):
        # l'anneau ouvert à la limite commune : de la fin de la limite à son début
        e = aretes(r)
        n = len(r)
        for i in range(n):
            if e[i] not in communes and e[i - 1] in communes:
                pts = [r[i]]
                j = i
                while e[j % n] not in communes:
                    pts.append(r[(j + 1) % n])
                    j += 1
                return pts
        raise SystemExit('anneau inattendu : rien n’est écrit')

    c, m = chemin(cible), chemin(morceau)
    if m[0] != c[-1]:
        m = m[::-1]
    if m[0] != c[-1] or m[-1] != c[0]:
        raise SystemExit('limite en plusieurs morceaux : rien n’est écrit')
    return c + m[1:-1]


def ouvrir(pts):
    out = []
    for q in pts:
        if not out or out[-1] != q:
            out.append(q)
    if len(out) > 1 and out[0] == out[-1]:
        out.pop()
    return out


def monde_hors_ligne():
    """ne-monde-50m (cartes hors ligne) : anneaux en centièmes de degré."""
    p = DATA / 'ne-monde-50m.json.gz'
    if not p.is_file():
        return
    d = lire(p)
    pays = {c['n']: c for c in d['countries']}
    ru, ua = pays['Russia'], pays['Ukraine']
    lr = [ouvrir(list(zip(r[::2], r[1::2]))) for r in ru['r']]
    lu = [ouvrir(list(zip(r[::2], r[1::2]))) for r in ua['r']]
    x, y = TEMOINS[0][0] * 100, TEMOINS[0][1] * 100
    k = next((i for i, r in enumerate(lr) if max(q[0] for q in r) - min(q[0] for q in r) < 600 and dedans(x, y, r)), None)
    if k is None:
        print('ne-monde-50m : déjà fait')
        return
    i, neuf = next((i, n) for i, n in ((i, coudre_points(r, lr[k])) for i, r in enumerate(lu)) if n)
    plat = [v for q in neuf + neuf[:1] for v in q]
    ua['r'][i] = plat
    del ru['r'][k]
    b = ua['b']
    ua['b'] = [min(b[0], min(plat[::2])), min(b[1], min(plat[1::2])), max(b[2], max(plat[::2])), max(b[3], max(plat[1::2]))]
    ecrire(p, d)
    print('ne-monde-50m : Crimée passée à l’Ukraine')


def projeter(lon, lat):
    """la projection de scripts/build-world-map.js (Natural Earth I, 1000 de large, de 84° N à 58° S)."""
    def ne(lon, lat):
        l, p = math.radians(lon), math.radians(lat)
        p2 = p * p
        p4 = p2 * p2
        return (l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
                p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))))
    mx = ne(180, 0)[0]
    my = ne(0, 84)[1]
    k = 1000 / (2 * mx)
    x, y = ne(lon, lat)
    return ((x + mx) * k, (my - y) * k)


def carte_du_droit_de_vote():
    """world-110m.json : un tracé SVG par pays."""
    p = DATA / 'world-110m.json'
    if not p.is_file():
        return
    d = lire(p)
    pays = {c['id']: c for c in d['countries']}
    ru, ua = pays['643'], pays['804']
    temoin = projeter(*TEMOINS[0])

    def anneau_de(s):
        return ouvrir([(float(x), float(y)) for x, y in re.findall(r'(-?[\d.]+),(-?[\d.]+)', s)])

    # chaque sous-tracé reste tel quel, sauf celui de la presqu'île et celui de l'Ukraine qui la reçoit
    bruts = re.findall(r'M[^M]+', ru['d'])
    morceaux_ua = re.findall(r'M[^M]+', ua['d'])
    lr = [anneau_de(s) for s in bruts]
    lu = [anneau_de(s) for s in morceaux_ua]
    k = next((i for i, r in enumerate(lr) if len(r) > 2 and dedans(*temoin, r)
              and max(q[0] for q in r) - min(q[0] for q in r) < 30), None)
    if k is None:
        print('world-110m : déjà fait')
        return
    i, neuf = next((i, n) for i, n in ((i, coudre_points(r, lr[k])) for i, r in enumerate(lu)) if n)
    morceaux_ua[i] = 'M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in neuf + neuf[:1]) + 'Z'
    ru['d'] = ''.join(s for j, s in enumerate(bruts) if j != k)
    ua['d'] = ''.join(morceaux_ua)
    ecrire(p, d)
    print('world-110m : Crimée passée à l’Ukraine')


def sommaire():
    """assets/data/manifest.json : taille, empreinte et date des seuls fichiers réécrits."""
    pm = DATA / 'manifest.json'
    if not pm.is_file() or not ECRITS:
        return
    texte = pm.read_text(encoding='utf-8')
    rels = {p.relative_to(DATA).as_posix(): p for p in ECRITS}
    jour = datetime.date.today().isoformat()
    for m in reversed(list(re.finditer(r'"[a-z0-9][^"]*":(?=\{"version")', texte))):
        e, fin = json.JSONDecoder().raw_decode(texte, m.end())
        touches = [r for r in rels if r in e.get('files', {})]
        if not touches:
            continue
        for r in touches:
            b = rels[r].read_bytes()
            e['files'][r] = {'sha256': hashlib.sha256(b).hexdigest(), 'size': len(b)}
        e['size'] = sum(f['size'] for f in e['files'].values())
        e['version'] = e['built'] = max(jour, e.get('built') or '')
        texte = texte[:m.end()] + json.dumps(e, ensure_ascii=False, separators=(',', ':')) + texte[fin:]
    pm.write_text(texte, encoding='utf-8')


if __name__ == '__main__':
    deplacer(DATA / 'geo' / 'monde-110m.json', 'RU', 'UA')
    deplacer(DATA / 'geo' / 'monde-50m.json', 'RU', 'UA')
    deplacer(DATA / 'geo' / 'continents.json', 'AS', 'EU')
    regions_d_ukraine()
    regions_de_russie()
    monde_hors_ligne()
    carte_du_droit_de_vote()
    sommaire()
