#!/usr/bin/env python3
"""🗺 Lot H — Les mêmes sujets depuis OpenStreetMap (ODbL 1.0, « © les contributeurs d'OpenStreetMap ») : fabriqué SUR GITHUB
(.github/workflows/osm-france.yml : extrait
Geofabrik de la France filtré par osmium, lu par scripts/osm-france/osm_local.py quand OSM_OPL donne le fichier OPL ; à défaut,
.github/workflows/telech-h.yml, quoi = osm, questionne Overpass — injoignable depuis l'atelier de développement, souvent en panne). France seulement.
 - th-osm-kiosques    : leisure=bandstand, amenity=bandstand, et les kiosques dont le nom dit « musique » ;
 - th-osm-halles      : amenity=marketplace bâti ou couvert (building=*, covered=yes), bâtiments nommés « Halle(s)… », « Marché couvert… » ;
 - th-osm-eclusieres  : bâtiments nommés « Maison éclusière », « Maison de l'éclusier », et les « Gare d'eau » ;
 - th-osm-gares       : gares et haltes fermées — disused:railway=station|halt, abandoned:railway=station|halt, railway=station + disused=yes,
                        historic=railway_station (🧭 Données ouvertes en plus) ;
 - th-osm-traces      : voies ferrées et de tramway disparues — railway=abandoned|disused|razed et abandoned:railway=*,
                        razed:railway=*, disused:railway=* — tracés SIMPLIFIÉS (Douglas-Peucker, ~150 m ; 4 décimales) pour rester petits.
Rien n'est gardé au-delà de 15 Mo par fichier. Lancer : python3 -I scripts/telech-h/build_osm.py [dossier de sortie] [sujet…]
        OSM_OPL=…/h.opl python3 -I scripts/telech-h/build_osm.py …   (sans Overpass)
"""
import json
import math, os, re, sys, time, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wm

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'assets', 'data')
ONLY = set(sys.argv[2:])
OVERPASS = os.environ.get('TH_OVERPASS') or 'https://overpass-api.de/api/interpreter'
Q = {
    'kiosques': [('kiosque', 'nwr["leisure"="bandstand"]'), ('kiosque', 'nwr["amenity"="bandstand"]'), ('kiosque', 'nwr["name"~"[Kk]iosque [àa] musique"]')],
    'halles': [('halle', 'nwr["amenity"="marketplace"]["building"]'), ('halle', 'nwr["amenity"="marketplace"]["covered"="yes"]'),
               ('halle', 'nwr["building"]["name"~"^(Halles?|Ancienne halle|Vieille halle|Marché couvert)( |$)"]'), ('halle', 'nwr["historic"]["name"~"^(Halles?|Marché couvert)( |$)"]')],
    'eclusieres': [('maison', 'nwr["building"]["name"~"[Mm]aison ([ée]clusi[èe]re|de l.[ée]clusier|d.[ée]clusier)"]'), ('maison', 'nwr["historic"]["name"~"[Mm]aison ([ée]clusi|de l.[ée]clusier)"]'),
                   ('gare', 'nwr["name"~"^[Gg]are d.[Ee]au"]')],
    'traces': [('ligne', 'way["railway"~"^(abandoned|disused|razed)$"]'), ('ligne', 'way["abandoned:railway"]'), ('ligne', 'way["razed:railway"]'), ('ligne', 'way["disused:railway"]')],
    # 🚂 gares et haltes fermées (🧭 Données ouvertes en plus, heritage-donnees-ouvertes-plus.js « Chemins de fer d'autrefois »)
    'gares': [('gare', 'nwr["disused:railway"="station"]'), ('gare', 'nwr["abandoned:railway"="station"]'), ('gare', 'nwr["railway"="station"]["disused"="yes"]'),
              ('gare', 'nwr["historic"="railway_station"]'), ('halte', 'nwr["disused:railway"="halt"]'), ('halte', 'nwr["abandoned:railway"="halt"]')],
}
WHAT = {'kiosques': 'Kiosques à musique (OpenStreetMap)', 'halles': 'Halles et marchés couverts (OpenStreetMap)', 'eclusieres': 'Maisons éclusières et gares d’eau (OpenStreetMap)',
        'traces': 'Voies ferrées et de tramway disparues, tracés simplifiés (OpenStreetMap)', 'gares': 'Gares et haltes de chemin de fer fermées (OpenStreetMap)'}


OPL = os.environ.get('OSM_OPL')  # extrait Geofabrik filtré par osmium (.github/workflows/osm-france.yml) : plus d'Overpass
if OPL:
    sys.path.insert(0, os.path.join(ROOT, 'scripts', 'osm-france'))
    import osm_local


def run(sel, geom=False):
    if OPL:  # même forme que « out center tags » / « out geom tags » d'Overpass
        return osm_local.select(OPL, sel, geom=geom)
    if geom:  # les tracés de toute la France d'un coup font tomber Overpass (502/504) : par carreaux de 2,5° × 2,5°
        out = []
        for la in (41.0, 43.5, 46.0, 48.5):
            for lo in (-5.5, -3.0, -0.5, 2.0, 4.5, 7.0):
                q = f'[out:json][timeout:900][maxsize:1000000000];({sel}({la},{lo},{la + 2.5},{lo + 2.5}););out geom tags;'
                out += json.loads(wm.get(OVERPASS, 'application/json', urllib.parse.urlencode({'data': q})))['elements']
                time.sleep(5)
        return out
    q = f'[out:json][timeout:1200][maxsize:2000000000];area["ISO3166-1"="FR"][admin_level=2]->.fr;({sel}(area.fr););out center tags;'
    return json.loads(wm.get(OVERPASS, 'application/json', urllib.parse.urlencode({'data': q})))['elements']


def dp(pts, eps):
    """Douglas-Peucker (degrés)"""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    n = math.hypot(dx, dy) or 1e-12
    i, dmax = 0, -1
    for k in range(1, len(pts) - 1):
        x, y = pts[k]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / n if (dx or dy) else math.hypot(x - x1, y - y1)
        if d > dmax:
            i, dmax = k, d
    if dmax <= eps:
        return [pts[0], pts[-1]]
    return dp(pts[:i + 1], eps)[:-1] + dp(pts[i:], eps)


def year(t, *keys):
    for k in keys:
        m = re.search(r'(1[6-9]\d\d|20\d\d)', t.get(k, '') or '')
        if m:
            return int(m.group(1))
    return None


def main():
    failed, done = [], 0
    for name, qs in Q.items():
        if ONLY and name not in ONLY:
            continue
        if os.environ.get('TH_SKIP_DONE') and os.path.exists(os.path.join(OUT, f'th-osm-{name}.json.gz')):
            continue  # déjà fabriqué lors d'un essai précédent
        try:
            build_one(name, qs)
            done += 1
        except Exception as e:  # un sujet raté n'empêche pas les autres
            print(f'th-osm-{name} : raté ({e})')
            failed.append(name)
    if failed and not done:
        sys.exit(f'aucun fichier fabriqué : {failed}')
    if failed:
        print(f'à refaire plus tard : {failed}')


def build_one(name, qs):
    if True:
        seen, rows = set(), []
        for kind, sel in qs:
            els = run(sel, geom=(name == 'traces'))
            print(f'  {name} · {sel} → {len(els)}')
            for e in els:
                key = e['type'][0] + str(e['id'])
                if key in seen:
                    continue
                t = e.get('tags', {})
                if name == 'traces':
                    g = [(round(p['lon'], 5), round(p['lat'], 5)) for p in e.get('geometry') or [] if p]
                    if len(g) < 2:
                        continue
                    length = sum(math.hypot((g[i + 1][0] - g[i][0]) * math.cos(math.radians(g[i][1])), g[i + 1][1] - g[i][1]) for i in range(len(g) - 1)) * 111
                    nm = (t.get('name') or t.get('old_name') or t.get('abandoned:name') or '')[:100]
                    if length < 0.3 and not nm:
                        continue
                    s = dp(g, 0.0014)
                    seen.add(key)
                    flat = [round(v, 4) for p in s for v in p]
                    st = t.get('railway') or ('abandoned' if 'abandoned:railway' in t else 'razed' if 'razed:railway' in t else 'disused')
                    rows.append([key, nm, st, year(t, 'start_date', 'opening_date'), year(t, 'end_date', 'abandoned:date', 'closing_date', 'razed:date'), round(length, 2), flat])
                    continue
                lat = e.get('lat', e.get('center', {}).get('lat')); lon = e.get('lon', e.get('center', {}).get('lon'))
                if lat is None:
                    continue
                seen.add(key)
                k2 = 'gare' if re.match(r'(?i)gare d.eau', t.get('name', '')) else kind
                rows.append([key, (t.get('name') or '')[:120], k2, round(lat, 5), round(lon, 5), year(t, 'start_date', 'construction_date'), None])
            if not OPL:
                time.sleep(10)  # politesse envers Overpass
        fields = ['osm', 'n', 'k', 'from', 'to', 'km', 'line'] if name == 'traces' else ['osm', 'n', 'k', 'lat', 'lon', 'from', 'to']
        meta = {'source': 'OpenStreetMap', 'licence': 'ODbL 1.0 — © les contributeurs d’OpenStreetMap', 'licence_url': 'https://www.openstreetmap.org/copyright', 'url': 'https://www.openstreetmap.org',
                'built': wm.today(), 'what': WHAT[name], 'queries': [s for _, s in qs], 'fields': fields, 'rows': rows}
        size = wm.write_gz(OUT, f'th-osm-{name}.json.gz', meta)
        if size > 15e6:
            os.remove(os.path.join(OUT, f'th-osm-{name}.json.gz'))
            print(f'th-osm-{name} : trop gros ({size} octets), pas gardé')
        else:
            print(f'th-osm-{name} : {len(rows)} objets, {size} octets')


if __name__ == '__main__':
    main()
