#!/usr/bin/env python3
"""🌊 Fleuves et bassins, un pack par pays depuis OpenStreetMap (ODbL 1.0) : tl-fleuves_osm_<pays>.json.gz.

Appelé par build.py (et par .github/workflows/fleuves-bassins.yml, « quoi : osm », jamais depuis l'app) :

  python3 scripts/fleuves-bassins/build.py osm-extraits be [--index index-v1-nogeom.json]   → les chemins Geofabrik, un par ligne
  python3 scripts/fleuves-bassins/build.py osm-telecharger europe/belgium x.osm.pbf          → l'extrait, empreinte .md5 vérifiée
  python3 scripts/fleuves-bassins/build.py osm be --opl a.opl [--opl b.opl…] --sortie gp-sortie/tl-fleuves_osm_be.json.gz
          [--ruisseaux auto|oui|non] [--max-mo 50] [--monde tl-fleuves_monde.json.gz] [--osm-date 2026-12-20T…] [--extraits europe/belgium]

Les étapes du travail GitHub (une seule fois par pays, l'extrait effacé tout de suite) :
  1. l'extrait officiel de Geofabrik (https://download.geofabrik.de/<chemin>-latest.osm.pbf, User-Agent qui dit qui on est,
     empreinte <chemin>-latest.osm.pbf.md5 vérifiée) ; les très grands pays (États-Unis, Canada) : un extrait par État ou province ;
     la Russie : seulement les districts fédéraux d'Europe (et l'Oural) et Kaliningrad ; Saint-Marin et le Vatican : dans l'Italie ;
     les cours d'eau à cheval sur deux extraits ne comptent qu'une fois (même numéro de chemin OSM) ;
  2. osmium tags-filter w/waterway=river,canal[,stream] r/type=waterway, add-locations-to-ways, cat -f opl → un texte lu ici.
     Ni Overpass, ni tuiles, ni pages lues.
Ce que fait ce fichier :
  · chaque chemin waterway=river|canal|stream garde son nom (name:fr, sinon name), sa sorte (r, c, s) et son tracé ;
  · un cours d'eau = la relation type=waterway dont le chemin est membre (son nom), sinon les chemins de même nom qui se touchent ;
    ses chemins sont recousus bout à bout, puis simplifiés (Douglas-Peucker : ≈ 60 m pour les grands fleuves, ≈ 100 m pour les
    rivières, ≈ 150 m pour les ruisseaux), coordonnées à 4 décimales (≈ 10 m) ;
  · sa taille (classe 1 à 5, celle des autres packs) : sa longueur (rivières : 2 à 5) ; canaux : 2 ou 3 ; ruisseaux : 1 ;
  · son bassin (le « réseau » de son grand fleuve) :
      1. les rivières et ruisseaux qui se touchent dans OSM (le bout d'un affluent est un nœud de la rivière où il se jette)
         forment un réseau ; les relations type=waterway réunissent leurs membres ; le « destination » d'une relation (le nom du
         cours d'eau où elle se jette) réunit les deux réseaux (trous de la carte, passages souterrains, coupure au bord de l'extrait) ;
         les canaux ne réunissent jamais deux bassins (ils relient le Rhin au Danube…) : ils vont dans le bassin qu'ils touchent ;
      2. un réseau d'au moins 25 km est un bassin, nommé d'après son plus long cours d'eau nommé (les 400 plus grands) ;
      3. un petit réseau dont le bout aval touche presque un bassin (même case de 0,02° ou une voisine, ≈ 2 km) le rejoint ;
      4. sinon : le bassin du grand fleuve Natural Earth (tl-fleuves_monde) le plus proche, à moins de 25 km ;
      5. sinon : « autre » (clé x).
  · trop gros (plus de --max-mo, 50 Mo par défaut) : sans les ruisseaux (« streams »: false, dit dans le pack et le sommaire).
Le pack (même format que tl-fleuves_fr et tl-fleuves_monde, lu par heritage-diagram-fleuves.js) :
  {v, kind: 'fleuves', scope: 'osm_<pays>', country, built, osm, licence: 'ODbL 1.0', licence_url, attribution, source, url,
   streams, bbox, extracts, basins: {clé: {name, km}}, rows: [[bassin, classe, nom, [[lon, lat…]…], sorte r|c|s]]}
C'est une base dérivée d'OpenStreetMap : elle reste sous ODbL 1.0 (partage à l'identique), publiée telle quelle avec ce script.
Rien sur les personnes : seulement des cours d'eau.
"""
import datetime
import gzip
import hashlib
import json
import math
import os
import re
import sys
import time
import socket
import urllib.error
import urllib.request
from array import array

# 🌐 les machines de GitHub n'ont pas toujours de route IPv6 (« Network is unreachable », errno 101) :
# on essaie d'abord les adresses IPv4 du serveur, puis les autres
_getaddrinfo = socket.getaddrinfo


def _ipv4_first(*args, **kw):
    res = _getaddrinfo(*args, **kw)
    return sorted(res, key=lambda r: 0 if r[0] == socket.AF_INET else 1)


socket.getaddrinfo = _ipv4_first

UA = 'LCNDA-fleuves-bassins/1.0 (open-source genealogy app)'
GEOFABRIK = 'https://download.geofabrik.de/'
GWDG = 'https://ftp5.gwdg.de/pub/misc/openstreetmap/download.geofabrik.de/'  # copie complète de Geofabrik (mêmes fichiers, même .md5)
INDEX = GEOFABRIK + 'index-v1-nogeom.json'
LICENCE = 'ODbL 1.0 (Open Database License)'
LICENCE_URL = 'https://opendatacommons.org/licenses/odbl/1-0/'
COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright'
ATTRIBUTION = '© les contributeurs d’OpenStreetMap'
# l'extrait voulu quand plusieurs portent le même code (Royaume-Uni : Irlande du Nord comprise ; Irlande : l'île entière)
PREFERRED = {'gb': ['europe/united-kingdom', 'europe/great-britain'], 'ie': ['europe/ireland-and-northern-ireland'],
             'be': ['europe/belgium'], 'ch': ['europe/switzerland'], 'lu': ['europe/luxembourg'], 'it': ['europe/italy'], 'es': ['europe/spain'],
             'de': ['europe/germany'], 'pt': ['europe/portugal'], 'nl': ['europe/netherlands'], 'dz': ['africa/algeria'], 'ma': ['africa/morocco'],
             'tn': ['africa/tunisia'], 'ar': ['south-america/argentina'],
             'pl': ['europe/poland'], 'at': ['europe/austria'], 'cz': ['europe/czech-republic'], 'hu': ['europe/hungary'], 'ro': ['europe/romania'],
             'ua': ['europe/ukraine'], 'gr': ['europe/greece'], 'tr': ['europe/turkey'], 'am': ['asia/armenia'], 'lb': ['asia/lebanon'],
             'vn': ['asia/vietnam'], 'sn': ['africa/senegal-and-gambia'], 'mg': ['africa/madagascar'], 'br': ['south-america/brazil'],
             'cl': ['south-america/chile'], 'mx': ['north-america/mexico'], 'au': ['australia-oceania/australia'],
             # toute l'Europe (chemins des pages europe.html / index-v1.json de Geofabrik ; l'index du jour décide : un chemin absent de
             # l'index est remplacé par l'extrait qui porte le code ISO du pays)
             'al': ['europe/albania'], 'ad': ['europe/andorra'], 'by': ['europe/belarus'], 'ba': ['europe/bosnia-herzegovina'], 'bg': ['europe/bulgaria'],
             'hr': ['europe/croatia'], 'cy': ['europe/cyprus'], 'dk': ['europe/denmark'], 'ee': ['europe/estonia'], 'fo': ['europe/faroe-islands'],
             'fi': ['europe/finland'], 'is': ['europe/iceland'], 'im': ['europe/isle-of-man'], 'xk': ['europe/kosovo'], 'lv': ['europe/latvia'],
             'li': ['europe/liechtenstein'], 'lt': ['europe/lithuania'], 'mt': ['europe/malta'], 'md': ['europe/moldova'], 'mc': ['europe/monaco'],
             'me': ['europe/montenegro'], 'mk': ['europe/macedonia'], 'no': ['europe/norway'], 'rs': ['europe/serbia'], 'sk': ['europe/slovakia'],
             'si': ['europe/slovenia'], 'se': ['europe/sweden'], 'ge': ['europe/georgia'], 'az': ['asia/azerbaijan']}
# 🌍 Le reste du monde (lots 11 et suivants, lots.txt). Chemins écrits d’après les pages de Geofabrik, pas vérifiés sur son
# index (injoignable depuis la machine où ce fut écrit) : l’index du jour décide, par le code ISO si un chemin n’y est pas ;
# « build.py osm-verifie --index … » liste les codes sans extrait et les extraits dont aucun pays ne veut.
MONDE = {'eg': ['africa/egypt'], 'ly': ['africa/libya'], 'mr': ['africa/mauritania'], 'ml': ['africa/mali'], 'bf': ['africa/burkina-faso'], 'ne': ['africa/niger'],
    'td': ['africa/chad'], 'ci': ['africa/ivory-coast'], 'gn': ['africa/guinea'], 'bj': ['africa/benin'], 'tg': ['africa/togo'], 'gw': ['africa/guinea-bissau'],
    'sl': ['africa/sierra-leone'], 'lr': ['africa/liberia'], 'cv': ['africa/cape-verde'], 'gh': ['africa/ghana'], 'ng': ['africa/nigeria'], 'cm': ['africa/cameroon'],
    'cf': ['africa/central-african-republic'], 'ga': ['africa/gabon'], 'cg': ['africa/congo-brazzaville'], 'cd': ['africa/congo-democratic-republic'],
    'gq': ['africa/equatorial-guinea'], 'st': ['africa/sao-tome-and-principe'], 'rw': ['africa/rwanda'], 'bi': ['africa/burundi'], 'dj': ['africa/djibouti'],
    'km': ['africa/comores'], 'mu': ['africa/mauritius'], 'sc': ['africa/seychelles'], 're': ['europe/france/reunion'], 'yt': ['europe/france/mayotte'],
    'et': ['africa/ethiopia'], 'er': ['africa/eritrea'], 'so': ['africa/somalia'], 'sd': ['africa/sudan'], 'ss': ['africa/south-sudan'], 'ke': ['africa/kenya'],
    'ug': ['africa/uganda'], 'tz': ['africa/tanzania'], 'mz': ['africa/mozambique'], 'mw': ['africa/malawi'], 'zm': ['africa/zambia'], 'zw': ['africa/zimbabwe'],
    'bw': ['africa/botswana'], 'na': ['africa/namibia'], 'sz': ['africa/swaziland'], 'ao': ['africa/angola'], 'sh': ['africa/saint-helena-ascension-and-tristan-da-cunha'],
    'ic': ['africa/canary-islands'], 'sy': ['asia/syria'], 'jo': ['asia/jordan'], 'il': ['asia/israel-and-palestine'], 'iq': ['asia/iraq'], 'sa': ['asia/gcc-states'],
    'ye': ['asia/yemen'], 'ir': ['asia/iran'], 'kh': ['asia/cambodia'], 'la': ['asia/laos'], 'th': ['asia/thailand'], 'mm': ['asia/myanmar'],
    'my': ['asia/malaysia-singapore-brunei'], 'id': ['asia/indonesia'], 'ph': ['asia/philippines'], 'tl': ['asia/east-timor'], 'in': ['asia/india'], 'pk': ['asia/pakistan'],
    'af': ['asia/afghanistan'], 'bd': ['asia/bangladesh'], 'np': ['asia/nepal'], 'bt': ['asia/bhutan'], 'lk': ['asia/sri-lanka'], 'mv': ['asia/maldives'],
    'kz': ['asia/kazakhstan'], 'kg': ['asia/kyrgyzstan'], 'uz': ['asia/uzbekistan'], 'tj': ['asia/tajikistan'], 'tm': ['asia/turkmenistan'], 'mn': ['asia/mongolia'],
    'cn': ['asia/china'], 'jp': ['asia/japan'], 'kr': ['asia/south-korea'], 'kp': ['asia/north-korea'], 'tw': ['asia/taiwan'], 'gg': ['europe/guernsey-jersey'],
    'gp': ['europe/france/guadeloupe'], 'mq': ['europe/france/martinique'], 'ht': ['central-america/haiti-and-domrep'], 'cu': ['central-america/cuba'],
    'jm': ['central-america/jamaica'], 'bs': ['central-america/bahamas'], 'bz': ['central-america/belize'], 'gt': ['central-america/guatemala'],
    'hn': ['central-america/honduras'], 'sv': ['central-america/el-salvador'], 'ni': ['central-america/nicaragua'], 'cr': ['central-america/costa-rica'],
    'pa': ['central-america/panama'], 'gl': ['north-america/greenland'], 'gf': ['europe/france/guyane'], 'co': ['south-america/colombia'], 've': ['south-america/venezuela'],
    'pe': ['south-america/peru'], 'ec': ['south-america/ecuador'], 'bo': ['south-america/bolivia'], 'py': ['south-america/paraguay'], 'uy': ['south-america/uruguay'],
    'gy': ['south-america/guyana'], 'sr': ['south-america/suriname'], 'fk': ['south-america/falklands'], 'nz': ['australia-oceania/new-zealand'],
    'pg': ['australia-oceania/papua-new-guinea'], 'nc': ['australia-oceania/new-caledonia'], 'pf': ['australia-oceania/polynesie-francaise'],
    'wf': ['australia-oceania/wallis-et-futuna'], 'fj': ['australia-oceania/fiji'], 'sb': ['australia-oceania/solomon-islands'], 'vu': ['australia-oceania/vanuatu'],
    'ws': ['australia-oceania/samoa'], 'as': ['australia-oceania/american-oceania'], 'to': ['australia-oceania/tonga'], 'ki': ['australia-oceania/kiribati'],
    'ck': ['australia-oceania/cook-islands'], 'nu': ['australia-oceania/niue'], 'tk': ['australia-oceania/tokelau'], 'tv': ['australia-oceania/tuvalu'],
    'nr': ['australia-oceania/nauru'], 'pw': ['australia-oceania/palau'], 'fm': ['australia-oceania/micronesia'], 'mh': ['australia-oceania/marshall-islands'],
    'pn': ['australia-oceania/pitcairn-islands']}
PREFERRED.update(MONDE)
# un pack fait de plusieurs extraits (les cours d’eau communs ne comptent qu’une fois)
GROUPES = {'za': ['africa/south-africa', 'africa/lesotho']}
# des codes sans pack à eux : leurs rivières sont dans le pack d’un voisin ou d’un groupe
INCLUDED = {'sm': 'it', 'va': 'it', 'gm': 'sn', 'do': 'ht', 'sg': 'my', 'bn': 'my', 'ps': 'il', 'ae': 'sa', 'bh': 'sa', 'kw': 'sa', 'om': 'sa', 'qa': 'sa', 'ls': 'za',
    'je': 'gg', 'eh': 'ma', 'hk': 'cn', 'mo': 'cn', 'gu': 'as', 'mp': 'as'}
# taille estimée des extraits (Mo), pour faire les lots (estimations, pas lues chez Geofabrik)
EXTRAIT_MO = {'eg': 150, 'ly': 40, 'mr': 25, 'ml': 90, 'bf': 90, 'ne': 80, 'td': 90, 'ci': 100, 'gn': 90, 'bj': 70, 'tg': 60, 'gw': 15, 'sl': 60, 'lr': 50, 'cv': 10, 'gh': 100,
    'ng': 600, 'cm': 200, 'cf': 70, 'ga': 25, 'cg': 40, 'cd': 400, 'gq': 8, 'st': 3, 'rw': 80, 'bi': 60, 'dj': 8, 'km': 8, 'mu': 15, 'sc': 3, 're': 35, 'yt': 10, 'et': 150,
    'er': 12, 'so': 120, 'sd': 150, 'ss': 100, 'ke': 300, 'ug': 350, 'tz': 650, 'mz': 250, 'mw': 170, 'zm': 280, 'zw': 100, 'bw': 70, 'na': 50, 'za': 450, 'sz': 15, 'ao': 100,
    'sh': 1, 'ic': 50, 'sy': 90, 'jo': 40, 'il': 130, 'iq': 120, 'sa': 260, 'ye': 50, 'ir': 250, 'kh': 50, 'la': 50, 'th': 350, 'mm': 150, 'my': 300, 'id': 1600, 'ph': 500,
    'tl': 15, 'in': 1500, 'pk': 150, 'af': 150, 'bd': 350, 'np': 150, 'bt': 20, 'lk': 100, 'mv': 3, 'kz': 200, 'kg': 50, 'uz': 150, 'tj': 40, 'tm': 25, 'mn': 50, 'cn': 1400,
    'jp': 2300, 'kr': 250, 'kp': 50, 'tw': 300, 'gg': 6, 'gp': 25, 'mq': 20, 'ht': 90, 'cu': 50, 'jm': 10, 'bs': 10, 'bz': 10, 'gt': 40, 'hn': 40, 'sv': 20, 'ni': 40, 'cr': 40,
    'pa': 30, 'gl': 40, 'gf': 10, 'co': 300, 've': 100, 'pe': 200, 'ec': 120, 'bo': 150, 'py': 50, 'uy': 40, 'gy': 10, 'sr': 12, 'fk': 3, 'nz': 350, 'pg': 40, 'nc': 20,
    'pf': 10, 'wf': 2, 'fj': 15, 'sb': 8, 'vu': 6, 'ws': 3, 'as': 3, 'to': 2, 'ki': 3, 'ck': 2, 'nu': 1, 'tk': 1, 'tv': 1, 'nr': 1, 'pw': 2, 'fm': 3, 'mh': 2, 'pn': 1,
    'ca': 7200}
# la Russie d'Europe : les districts fédéraux à l'ouest de l'Oural (et l'Oural, à cheval), plus Kaliningrad ; pas la Sibérie ni l'Extrême-Orient
RU_EUROPE = ['central-fed-district', 'northwestern-fed-district', 'volga-fed-district', 'south-fed-district', 'north-caucasus-fed-district',
             'ural-fed-district', 'kaliningrad']
# les très grands pays : un extrait par État ou province (puis réunis)
SPLIT = {'us': 'us', 'ca': 'canada'}
US_STATES = ('alabama alaska arizona arkansas california colorado connecticut delaware district-of-columbia florida georgia hawaii idaho illinois '
             'indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada '
             'new-hampshire new-jersey new-mexico new-york north-carolina north-dakota ohio oklahoma oregon pennsylvania rhode-island south-carolina '
             'south-dakota tennessee texas utah vermont virginia washington west-virginia wisconsin wyoming puerto-rico').split()
CA_PROVINCES = ('alberta british-columbia manitoba new-brunswick newfoundland-and-labrador northwest-territories nova-scotia nunavut ontario '
                'prince-edward-island quebec saskatchewan yukon').split()
FALLBACK_SPLIT = {'us': ['north-america/us/' + s for s in US_STATES], 'ca': ['north-america/canada/' + p for p in CA_PROVINCES],
                  'ru': ['russia/' + d for d in RU_EUROPE]}
# les pays où les ruisseaux sont laissés de côté d'emblée (trop gros : des millions de petits chemins)
NO_STREAMS = {'us', 'ca', 'br', 'au', 'ru'}  # (aussi dans .github/workflows/fleuves-bassins.yml : le filtre osmium)
MIN_BASIN_KM = 25.0
MAX_BASINS = 400
NE_KM = 25.0
Q = 10000  # coordonnées entières : degrés × 10 000 (≈ 10 m)


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ───────── Geofabrik : l'index officiel, l'extrait et son empreinte ─────────
def _get(url, dest=None, timeout=600):
    code, muet = None, True
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if dest is None:
                    return r.read()
                h = hashlib.md5()
                with open(dest, 'wb') as f:
                    while True:
                        b = r.read(1 << 20)
                        if not b:
                            break
                        f.write(b)
                        h.update(b)
                return h.hexdigest()
        except Exception as e:  # noqa: BLE001
            log('  erreur', url[:160], e)
            code = getattr(e, 'code', None)
            if code == 404:
                break  # absent : inutile d’insister, on passe à l’adresse suivante
            muet = muet and code is None and isinstance(e, urllib.error.URLError)
            time.sleep(20 * (attempt + 1))
    raise (Absent if code == 404 else Injoignable if muet else RuntimeError)('téléchargement impossible : ' + url[:160])


class Absent(RuntimeError):
    """l'adresse répond 404 : l'extrait n'existe pas (pas une panne passagère)"""


class Injoignable(RuntimeError):
    """aucune réponse, même pas une erreur : cette machine n'arrive pas jusqu'au serveur"""


def index_paths(index):
    """index-v1(-nogeom).json → {id: (chemin, [codes iso])} ; le chemin : la chaîne des parents, ou l'adresse .pbf elle-même"""
    feats = index.get('features', []) if isinstance(index, dict) else []
    props = {f.get('properties', {}).get('id'): f.get('properties', {}) for f in feats}
    out = {}
    for i, p in props.items():
        url = str((p.get('urls') or {}).get('pbf') or '')
        m = re.match(r'^https://download\.geofabrik\.de/(.+)-latest\.osm\.pbf$', url)
        if m:
            path = m.group(1)
        else:
            chain, cur, seen = [], i, set()
            while cur and cur not in seen:
                seen.add(cur)
                chain.append(cur)
                cur = (props.get(cur) or {}).get('parent')
            path = '/'.join(reversed(chain))
        out[i] = (path, [str(c).lower() for c in (p.get('iso3166-1:alpha2') or [])], p.get('parent'))
    return out


def extracts_for(cc, index=None):
    """les chemins Geofabrik d'un pays (code ISO à deux lettres) ; sans index : la liste écrite ici"""
    cc = cc.lower()
    if not re.match(r'^[a-z]{2}$', cc):
        raise ValueError('code de pays refusé : ' + cc)
    if index is None:
        if cc in INCLUDED:
            raise ValueError('%s : dans le pack %s (pas d’extrait à part chez Geofabrik)' % (cc, INCLUDED[cc]))
        if cc in GROUPES:
            return GROUPES[cc]
        if cc in FALLBACK_SPLIT:
            return FALLBACK_SPLIT[cc]
        if cc in PREFERRED:
            return PREFERRED[cc][:1]
        raise ValueError('pays inconnu sans l’index de Geofabrik : ' + cc)
    ix = index_paths(index)
    paths = {v[0] for v in ix.values()}
    if cc in INCLUDED:
        raise ValueError('%s : dans le pack %s (pas d’extrait à part chez Geofabrik)' % (cc, INCLUDED[cc]))
    if cc in GROUPES:
        ici = [p for p in GROUPES[cc] if p in paths]
        if ici:
            return ici
    if cc == 'ru':  # seulement la Russie d'Europe (et l'Oural)
        kids = sorted(v[0] for i, v in ix.items() if str(i).split('/')[-1] in RU_EUROPE)
        return kids or FALLBACK_SPLIT['ru']
    if cc in SPLIT:
        kids = sorted(v[0] for v in ix.values() if v[2] == SPLIT[cc])
        if kids:
            return kids
        return [p for p in FALLBACK_SPLIT[cc] if p in paths] or FALLBACK_SPLIT[cc]
    for p in PREFERRED.get(cc, []):
        # Geofabrik range peu à peu ses extraits en « …/nom/nom » ; sans cette forme, la Polynésie française était prise pour l'île de Clipperton (même code PF)
        for q in (p, p + '/' + p.split('/')[-1]):
            if q in paths:
                return [q]
    cands = [v[0] for v in ix.values() if cc in v[1]]
    exact = [v[0] for v in ix.values() if v[1] == [cc]]
    pick = sorted(exact or cands, key=lambda s: (s.count('/'), len(s)))
    if not pick:  # pas de code ISO dans l'index (île de Man, Kosovo…) : par le nom de l'extrait
        names = [p.split('/')[-1] for p in PREFERRED.get(cc, [])]
        pick = sorted((v[0] for i, v in ix.items() if str(i).split('/')[-1] in names or v[0].split('/')[-1] in names),
                      key=lambda s: (s.count('/'), len(s)))
    if not pick:
        near = sorted(v[0] for v in ix.values() if any(n[:4] in v[0] for n in [p.split('/')[-1] for p in PREFERRED.get(cc, [])]))
        raise ValueError('aucun extrait Geofabrik pour %s (proches : %s)' % (cc, ', '.join(near[:8]) or 'aucun'))
    return pick[:1]


def verify(index, codes):
    """(codes sans extrait dans l'index, extraits « pays » de l'index qu'aucun code ne prend)"""
    pris, sans = set(), []
    for cc in codes:
        try:
            got = extracts_for(cc, index)
        except ValueError:
            sans.append(cc)
            continue
        pris.update(got)
    ix = index_paths(index)
    autres = sorted({p for p, isos, _ in ix.values() if isos and p not in pris and not p.startswith(('north-america/us/', 'russia/'))
                     and not any(q.startswith(p + '/') or p.startswith(q + '/') for q in pris)})
    return sans, autres


def download(path, dest):
    """l'extrait <chemin>-latest.osm.pbf, vérifié par son .md5 (Geofabrik, sinon sa copie au GWDG)"""
    if not re.match(r'^[a-z0-9-]+(/[a-z0-9-]+)*$', path):
        raise ValueError('chemin d’extrait refusé : ' + path)
    # Geofabrik ne répond pas du tout depuis cette machine : on ne le redemande ni pour ce pays ni pour les suivants (lot à relancer ailleurs)
    marque = os.path.join(os.path.dirname(os.path.abspath(dest)), '.geofabrik-injoignable')
    if os.path.exists(marque):
        raise Injoignable('Geofabrik ne répond pas depuis cette machine (déjà constaté) : lot à relancer')
    muets = set()
    last = None
    absent = True  # toutes les adresses ont répondu 404 → Absent ; sinon (empreinte différente, panne) : RuntimeError
    seg = path.split('/')
    # Geofabrik range certains extraits en « …/yukon/yukon », d’autres en « …/yukon » : on essaie les deux formes
    alts = [path] + (['/'.join(seg[:-1])] if len(seg) > 2 and seg[-1] == seg[-2] else ['/'.join(seg + [seg[-1]])] if len(seg) > 1 else [])
    # une empreinte différente : Geofabrik publiait les nouveaux extraits pendant le téléchargement → on recommence plus tard (3 fois)
    for base, path in [(b, p) for _ in range(3) for p in alts for b in (GEOFABRIK, GWDG)]:
        if base in muets:
            continue
        try:
            want = _get(base + path + '-latest.osm.pbf.md5', timeout=60).decode('ascii', 'replace').split()[0].lower()
            if not re.match(r'^[0-9a-f]{32}$', want):
                raise RuntimeError('empreinte illisible')
            got = _get(base + path + '-latest.osm.pbf', dest)
            if got != want:
                raise RuntimeError('empreinte différente (%s ≠ %s)' % (got, want))
            log('extrait', path, os.path.getsize(dest), 'octets, md5 vérifié', '' if base == GEOFABRIK else '(copie du GWDG)')
            return dest
        except Exception as e:  # noqa: BLE001
            last = e
            log('  ', base, path, ':', e)
            if isinstance(e, Injoignable):
                muets.add(base)
            if not isinstance(e, Absent):
                absent = False
                if 'empreinte différente' in str(e):
                    time.sleep(600)  # laisser Geofabrik finir sa mise à jour du jour
    if GEOFABRIK in muets:
        open(marque, 'w').close()
    raise (Absent if absent else RuntimeError)('extrait %s : %s' % (path, last))


# ───────── OPL (osmium cat -f opl,locations_on_ways=true) ─────────
_ESC = re.compile(r'%([0-9a-fA-F]+)%')


def unesc(s):
    return _ESC.sub(lambda m: chr(int(m.group(1), 16)), s)


def parse_tags(s):
    t = {}
    if not s:
        return t
    for kv in s.split(','):
        i = kv.find('=')
        if i > 0:
            t[unesc(kv[:i])] = unesc(kv[i + 1:])
    return t


def opl_lines(paths):
    for p in paths:
        op = gzip.open if p.endswith('.gz') else open
        with op(p, 'rt', encoding='utf-8', errors='replace') as f:
            for line in f:
                line = line.rstrip('\n')
                if line and line[0] in 'wr':
                    yield line


def fields(line):
    head, _, rest = line.partition(' ')
    f = {}
    for part in rest.split(' '):
        if part:
            f[part[0]] = part[1:]
    return head[0], int(head[1:]), f


# ───────── géométrie ─────────
def km(ax, ay, bx, by):
    la1, la2 = math.radians(ay), math.radians(by)
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin(math.radians(bx - ax) / 2) ** 2
    return 2 * 6371.0088 * math.asin(min(1, math.sqrt(h)))


def simplify_q(xs, ys, tol):
    """Douglas-Peucker sur des coordonnées entières (degrés × Q) ; tol en degrés ; garde les deux bouts"""
    n = len(xs)
    if n < 3:
        return list(range(n))
    t2 = (tol * Q) ** 2
    keep = bytearray(n)
    keep[0] = keep[-1] = 1
    stack = [(0, n - 1)]
    while stack:
        i, j = stack.pop()
        if j - i < 2:
            continue
        ax, ay, bx, by = xs[i], ys[i], xs[j], ys[j]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        best, bk = -1.0, -1
        for k in range(i + 1, j):
            px, py = xs[k] - ax, ys[k] - ay
            if L == 0:
                d = px * px + py * py
            else:
                t = (px * dx + py * dy) / L
                t = 0.0 if t < 0 else 1.0 if t > 1 else t
                ex, ey = px - t * dx, py - t * dy
                d = ex * ex + ey * ey
            if d > best:
                best, bk = d, k
        if best > t2:
            keep[bk] = 1
            stack.append((i, bk))
            stack.append((bk, j))
    return [k for k in range(n) if keep[k]]


def line_km(xs, ys):
    return sum(km(xs[i] / Q, ys[i] / Q, xs[i + 1] / Q, ys[i + 1] / Q) for i in range(len(xs) - 1))


def size_class_km(L):
    return 5 if L >= 250 else 4 if L >= 100 else 3 if L >= 40 else 2 if L >= 12 else 1


class UF:
    def __init__(self):
        self.p = {}

    def find(self, a):
        p = self.p
        p.setdefault(a, a)
        root = a
        while p[root] != root:
            root = p[root]
        while p[a] != root:
            p[a], a = root, p[a]
        return root

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.p[ra] = rb


def fold(s):
    import unicodedata
    s = unicodedata.normalize('NFD', str(s or '').lower())
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in s if unicodedata.category(c) != 'Mn')).strip()


# ───────── la lecture : chemins et relations ─────────
KINDS = {'river': 'r', 'canal': 'c', 'stream': 's'}


def read_osm(paths, streams=True):
    """→ ways {id: dict(k, name, a, b, xs, ys)}, rels {id: dict(name, dest, ways)} ; deux lectures (les nœuds des affluents ensuite)"""
    ways, rels = {}, {}
    for line in opl_lines(paths):
        typ, oid, f = fields(line)
        tags = parse_tags(f.get('T', ''))
        if typ == 'w':
            k = KINDS.get(tags.get('waterway', ''))
            if not k or (k == 's' and not streams) or oid in ways:
                continue
            if tags.get('tunnel') == 'culvert' and k == 's':
                continue
            xs, ys, first, last = array('i'), array('i'), None, None
            for n in f.get('N', '').split(','):
                m = re.match(r'^n(-?\d+)x(-?[\d.]+)y(-?[\d.]+)$', n)
                if not m:
                    continue
                nid = int(m.group(1))
                if first is None:
                    first = nid
                last = nid
                x, y = round(float(m.group(2)) * Q), round(float(m.group(3)) * Q)
                if xs and xs[-1] == x and ys[-1] == y:
                    continue
                xs.append(x)
                ys.append(y)
            if len(xs) < 2:
                continue
            keep = simplify_q(xs, ys, 0.0002)  # un premier tri, très fin, pour la mémoire
            ways[oid] = {'k': k, 'name': ' '.join((tags.get('name:fr') or tags.get('name') or '').split())[:80], 'a': first, 'b': last,
                         'xs': array('i', (xs[i] for i in keep)), 'ys': array('i', (ys[i] for i in keep))}
        elif typ == 'r':
            if tags.get('type') != 'waterway' or oid in rels:
                continue
            members = []
            for m in f.get('M', '').split(','):
                mm = re.match(r'^w(-?\d+)@', m)
                if mm:
                    members.append(int(mm.group(1)))
            rels[oid] = {'name': ' '.join((tags.get('name:fr') or tags.get('name') or '').split())[:80], 'dest': tags.get('destination', ''), 'ways': members,
                         'alt': [tags[k] for k in ('name', 'name:fr', 'name:en', 'official_name') if tags.get(k)],
                         'river': tags.get('waterway', '') in ('river', '')}
    # 2e lecture : le bout d'un affluent posé sur un nœud quelconque d'une rivière (pas seulement ses bouts)
    ends = {}
    for wid, w in ways.items():  # les canaux aussi : ils iront dans le bassin qu'ils touchent (sans réunir deux bassins)
        ends.setdefault(w['a'], []).append(wid)
        ends.setdefault(w['b'], []).append(wid)
    touch = []
    for line in opl_lines(paths):
        if line[0] != 'w':
            continue
        _, oid, f = fields(line)
        w = ways.get(oid)
        if not w:
            continue
        for n in f.get('N', '').split(','):
            if len(n) < 2:
                continue
            j = n.find('x')
            nid = int(n[1:j] if j > 0 else n[1:])
            if nid in ends:
                for other in ends[nid]:
                    if other != oid:
                        touch.append((oid, other, nid))
    return ways, rels, touch


# ───────── les cours d'eau (recousus), leurs bassins ─────────
def chain(ws, ways):
    """des chemins → des tracés recousus bout à bout (même sens d'abord, puis à l'envers) : [(xs, ys)]"""
    left = set(ws)
    by_a = {}
    for wid in ws:
        by_a.setdefault(ways[wid]['a'], []).append(wid)
    nb = {}
    for wid in ws:
        nb[ways[wid]['b']] = nb.get(ways[wid]['b'], 0) + 1
    heads = [wid for wid in ws if nb.get(ways[wid]['a'], 0) - (1 if ways[wid]['a'] == ways[wid]['b'] else 0) == 0]
    out = []
    for start in heads + list(ws):
        if start not in left:
            continue
        left.discard(start)
        xs, ys = array('i', ways[start]['xs']), array('i', ways[start]['ys'])
        end = ways[start]['b']
        while True:
            nxt = next((o for o in by_a.get(end, []) if o in left), None)
            if nxt is None:
                break
            left.discard(nxt)
            xs.extend(ways[nxt]['xs'][1:])
            ys.extend(ways[nxt]['ys'][1:])
            end = ways[nxt]['b']
        out.append((xs, ys))
    return out


def ne_index(path):
    """Natural Earth (le pack tl-fleuves_monde) : un index en cases de 0,25° → [(lon, lat, nom du bassin)]"""
    if not path or not os.path.exists(path):
        return None
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        j = json.load(f)
    basins = j.get('basins') or {}
    cells = {}
    for row in j.get('rows', []):
        nm = (basins.get(row[0]) or {}).get('name') or ''
        if not nm:
            continue
        for a in row[3]:
            for k in range(0, len(a) - 1, 2):
                cells.setdefault((math.floor(a[k] * 4), math.floor(a[k + 1] * 4)), []).append((a[k], a[k + 1], nm))
    return cells


def ne_basin(cells, x, y, maxkm=NE_KM):
    if not cells:
        return ''
    cx, cy, best = math.floor(x * 4), math.floor(y * 4), None
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for (px, py, nm) in cells.get((cx + dx, cy + dy), ()):
                d = km(x, y, px, py)
                if d <= maxkm and (best is None or d < best[0]):
                    best = (d, nm)
    return best[1] if best else ''


TOL = {'s': 0.0015, 'c': 0.0008}


def tol_of(k, cls):
    return TOL.get(k) or (0.0006 if cls >= 4 else 0.0009 if cls == 3 else 0.0011)


def build(cc, ways, rels, touch, ne=None):
    """→ (basins, rows) au format des packs ; les rangs triés : les grands d'abord"""
    uf = UF()
    for wid, w in ways.items():
        if w['k'] != 'c':
            uf.find(wid)
    for a, b, _ in touch:
        if ways[a]['k'] != 'c' and ways[b]['k'] != 'c':
            uf.union(a, b)
    # les relations : leurs membres ensemble ; « destination » → le réseau du cours d'eau nommé
    rel_of, by_name = {}, {}
    for rid, r in rels.items():
        mem = [w for w in r['ways'] if w in ways]
        for w in mem:
            rel_of.setdefault(w, rid)
        net = [w for w in mem if ways[w]['k'] != 'c']
        for w in net[1:]:
            uf.union(net[0], w)
        for nm in r.get('alt') or [r['name']]:
            if nm and net:
                by_name.setdefault(fold(nm), net[0])
    for rid, r in rels.items():
        mem = [w for w in r['ways'] if w in ways and ways[w]['k'] != 'c']
        tgt = by_name.get(fold(r['dest'])) if r['dest'] else None
        if mem and tgt is not None:
            uf.union(mem[0], tgt)
    # les cours d'eau : une relation, sinon un nom dans un réseau, sinon (sans nom) une case de 1° du réseau
    groups = {}
    for wid, w in ways.items():
        comp = uf.find(wid) if w['k'] != 'c' else None
        if wid in rel_of:
            key = ('r', rel_of[wid], w['k'])
        elif w['name']:
            key = ('n', comp if comp is not None else 'c', fold(w['name']), w['k'])
        else:
            key = ('u', comp, w['k'], w['xs'][0] // Q, w['ys'][0] // Q)
        groups.setdefault(key, []).append(wid)
    gl = []
    for key, ws in groups.items():
        L = sum(line_km(ways[w]['xs'], ways[w]['ys']) for w in ws)
        k = ways[ws[0]]['k']
        name = rels[key[1]]['name'] if key[0] == 'r' and rels[key[1]]['name'] else next((ways[w]['name'] for w in ws if ways[w]['name']), '')
        gl.append({'ws': ws, 'km': L, 'k': k, 'name': name})
    # les réseaux : leur longueur et leur plus long cours d'eau nommé (les ruisseaux comptent pour peu)
    comp = {}
    for g in gl:
        if g['k'] == 'c':
            continue
        c = comp.setdefault(uf.find(g['ws'][0]), {'km': 0.0, 'names': {}, 'out': None, 'best': 0.0})
        c['km'] += g['km']
        if g['name']:
            c['names'][g['name']] = c['names'].get(g['name'], 0.0) + g['km'] * (0.3 if g['k'] == 's' else 1.0)
        if g['km'] > c['best']:  # le bout aval du plus long : là où le réseau se jette (OSM trace l'eau dans le sens du courant)
            w = ways[g['ws'][-1]]
            c['best'], c['out'] = g['km'], (w['xs'][-1] / Q, w['ys'][-1] / Q)
    order = sorted(comp.items(), key=lambda kv: -kv[1]['km'])
    key_of, basins = {}, {}
    for n, (root, c) in enumerate(order):
        if n >= MAX_BASINS or c['km'] < MIN_BASIN_KM:
            break
        k = 'o%d' % n
        key_of[root] = k
        basins[k] = {'name': max(c['names'].items(), key=lambda kv: kv[1])[0] if c['names'] else '', 'km': round(c['km'])}
    # l'index des grands bassins (cases de 0,02°) : les petits réseaux et les canaux s'y raccrochent
    grid = {}
    for g in gl:
        if g['k'] == 'c':
            continue
        k = key_of.get(uf.find(g['ws'][0]))
        if not k:
            continue
        for w in g['ws']:
            xs, ys = ways[w]['xs'], ways[w]['ys']
            for i in range(len(xs)):
                grid.setdefault((xs[i] // 200, ys[i] // 200), k)
                if i:  # le long du trait aussi (les points simplifiés sont parfois loin l'un de l'autre)
                    steps = max(abs(xs[i] - xs[i - 1]), abs(ys[i] - ys[i - 1])) // 150
                    for s_ in range(1, steps):
                        grid.setdefault(((xs[i - 1] + (xs[i] - xs[i - 1]) * s_ // steps) // 200, (ys[i - 1] + (ys[i] - ys[i - 1]) * s_ // steps) // 200), k)

    def snap(x, y):
        cx, cy = int(x * Q) // 200, int(y * Q) // 200
        for dx in (0, -1, 1):
            for dy in (0, -1, 1):
                k = grid.get((cx + dx, cy + dy))
                if k:
                    return k
        return ''
    ne_keys = {fold(b['name']): k for k, b in basins.items() if b['name']}

    def by_ne(x, y):
        nm = ne_basin(ne, x, y)
        if not nm:
            return ''
        f = fold(nm)
        if f not in ne_keys:
            k = 'n%d' % len([1 for kk in basins if kk.startswith('n')])
            basins[k] = {'name': nm, 'km': 0, 'ne': True}
            ne_keys[f] = k
        return ne_keys[f]
    canal_touch, gid = {}, {}
    for g in gl:
        if g['k'] == 'c':
            for w in g['ws']:
                gid[w] = id(g)
    for a, b, nid in touch:  # un canal posé sur une rivière (son bout sur un nœud de la rivière, ou l'inverse)
        if ways[a]['k'] == 'c' and ways[b]['k'] != 'c':
            canal_touch.setdefault(gid[a], []).append((b, nid))
        elif ways[b]['k'] == 'c' and ways[a]['k'] != 'c':
            canal_touch.setdefault(gid[b], []).append((a, nid))
    small = {}
    for root, c in order:
        if root in key_of or not c['out']:
            continue
        x, y = c['out']
        small[root] = snap(x, y) or by_ne(x, y) or 'x'
    rows, kms = [], {}
    for g in gl:
        w0 = ways[g['ws'][0]]
        if g['k'] == 'c':
            w = ways[g['ws'][-1]]
            bk = ''
            for o, nid in sorted(canal_touch.get(id(g), ()), key=lambda t: t[1] != w['b']):  # d'abord la rivière où il finit
                bk = key_of.get(uf.find(o)) or small.get(uf.find(o)) or ''
                if bk:
                    break
            bk = bk or snap(w['xs'][-1] / Q, w['ys'][-1] / Q) or snap(w0['xs'][0] / Q, w0['ys'][0] / Q) or by_ne(w['xs'][-1] / Q, w['ys'][-1] / Q) or 'x'
        else:
            root = uf.find(g['ws'][0])
            bk = key_of.get(root) or small.get(root) or 'x'
        cls = 1 if g['k'] == 's' else max(2, min(3, size_class_km(g['km']))) if g['k'] == 'c' else max(2, size_class_km(g['km']))
        tol = tol_of(g['k'], cls)
        lines = []
        for xs, ys in chain(g['ws'], ways):
            keep = simplify_q(xs, ys, tol)
            flat = []
            for i in keep:
                flat += [xs[i] / Q, ys[i] / Q]
            if len(flat) >= 4:
                lines.append(flat)
        if lines:
            rows.append([bk, cls, g['name'], lines, g['k']])
            kms[bk] = kms.get(bk, 0.0) + g['km']
    if any(r[0] == 'x' for r in rows):
        basins['x'] = {'name': 'Autres cours d’eau', 'km': 0}
    for k, b in basins.items():
        if not b['km']:
            b['km'] = round(kms.get(k, 0.0))
    rows.sort(key=lambda r: (-r[1], r[0]))
    return basins, rows


def pack_of(cc, basins, rows, streams, osm_date='', extracts=(), dropped=False):
    xs = [v for r in rows for a in r[3] for v in a[0::2]]
    ys = [v for r in rows for a in r[3] for v in a[1::2]]
    bbox = [min(xs), min(ys), max(xs), max(ys)] if xs else [0, 0, 0, 0]
    return {'v': 1, 'kind': 'fleuves', 'scope': 'osm_' + cc, 'country': cc, 'built': datetime.date.today().isoformat(), 'osm': osm_date[:20],
            'licence': LICENCE, 'licence_url': LICENCE_URL, 'attribution': ATTRIBUTION,
            'source': 'OpenStreetMap, extrait Geofabrik (%s) — waterway=river, canal%s' % (', '.join(extracts) or cc, ', stream' if streams else ''),
            'url': COPYRIGHT_URL, 'share_alike': 'Base de données dérivée d’OpenStreetMap, publiée sous ODbL 1.0 (partage à l’identique).',
            'streams': bool(streams), 'streams_dropped': bool(dropped), 'bbox': [round(v, 4) for v in bbox], 'extracts': list(extracts),
            'method': 'scripts/fleuves-bassins/osm.py', 'basins': basins, 'rows': rows}


def gz_bytes(obj):
    return gzip.compress(json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), compresslevel=9)


def build_osm(cc, opl, out, streams='auto', max_mo=50.0, monde='', osm_date='', extracts=()):
    cc = cc.lower()
    want_streams = streams == 'oui' or (streams == 'auto' and cc not in NO_STREAMS)
    ways, rels, touch = read_osm(opl, streams=want_streams)
    log(cc, ':', len(ways), 'chemins,', len(rels), 'relations,', len(touch), 'contacts')
    if not ways:
        raise RuntimeError('aucun cours d’eau lu pour ' + cc)
    basins, rows = build(cc, ways, rels, touch, ne_index(monde))
    has_s = any(r[4] == 's' for r in rows)
    data = gz_bytes(pack_of(cc, basins, rows, has_s, osm_date, extracts))
    if len(data) > max_mo * 1e6 and has_s and streams != 'oui':
        log(cc, ': %.1f Mo avec les ruisseaux, plus de %s Mo : sans les ruisseaux' % (len(data) / 1e6, max_mo))
        rows = [r for r in rows if r[4] != 's']
        used = {r[0] for r in rows}
        basins = {k: b for k, b in basins.items() if k in used}
        data = gz_bytes(pack_of(cc, basins, rows, False, osm_date, extracts, dropped=True))
    if len(data) > max_mo * 1e6:
        log('::warning::%s : %.1f Mo, encore plus de %s Mo' % (cc, len(data) / 1e6, max_mo))
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    with open(out, 'wb') as f:
        f.write(data)
    log('écrit', out, len(data), 'octets,', len(rows), 'cours d’eau,', len(basins), 'bassins')
    return out
