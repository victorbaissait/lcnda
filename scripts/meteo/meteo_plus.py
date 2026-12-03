"""LCNDA — 🌦 Météo d'autrefois : les COMPLÉMENTS Copernicus, des packs à part, facultatifs (« plus-… »).

Ils ne touchent ni au socle, ni à son cache : chacun a son dossier de travail (meteo-sortie/travail/plus-….sqlite), ses
téléchargements (meteo-sortie/telechargements/plus-…/) et son fichier fini (meteo-sortie/meteo-pack-plus-….lcmeteo).

    python3 scripts/meteo/build-meteo.py plus-neige      # ERA5-Land : neige au sol, neige tombée, min. et max. (≈ 9 km), 1950 →
    python3 scripts/meteo/build-meteo.py plus-ressenti   # ERA5-HEAT (UTCI) : ressenti le plus chaud et le plus froid du jour, 1940 →
    python3 scripts/meteo/build-meteo.py plus-rivieres   # GloFAS (CEMS, serveur EWDS) : débit des grandes rivières, 1979 →
    python3 scripts/meteo/build-meteo.py plus-cerra      # CERRA : réanalyse régionale de l'Europe (≈ 5,5 km), min. et max., 1985 →
    python3 scripts/meteo/build-meteo.py plus-anciennes  # relevés in situ d'avant 1836 (seulement les données « open »)

Pas fabriqué : E-OBS (insitu-gridded-observations-europe). Sa licence (« E-OBS product licence ») le réserve à la recherche et
à l'enseignement non commerciaux : il ne peut pas être redistribué dans un pack public.

Tout se demande au Climate Data Store (clé dans ~/.cdsapirc, la même pour le serveur EWDS de GloFAS ; les conditions de chaque
jeu doivent être acceptées une fois sur le site, onglet « Download »). Les demandes sont découpées en MORCEAUX :
  - une année par demande (ERA5-Land, UTCI, GloFAS, relevés in situ), un mois (CERRA : toute l'Europe, sans découpe par zone) ;
  - si Copernicus répond « Request too large » / « cost limits exceeded », le morceau est recoupé en deux (mois 1–6 et 7–12,
    puis 1–3…, puis les jours d'un mois), et ainsi de suite ;
  - chaque morceau fini est réduit tout de suite (quelques valeurs par carreau et par jour) et rangé dans la base de travail :
    le fichier téléchargé est effacé (le cache de GitHub reste petit) ; une coupure (6 h de GitHub) reprend au morceau suivant.
Les noms des champs de chaque demande sont relus dans le formulaire officiel du CDS (…/api/retrieve/v1/processes/<jeu>) quand
il répond : une valeur qui a changé de nom (ex. « hyear » → « year ») est corrigée et écrite dans le journal.
"""
import csv
import datetime
import glob
import io
import json
import math
import os
import re
import shutil
import sqlite3
import tarfile
import time
import urllib.request
import zipfile

import meteo_format as F

CDS_URL = 'https://cds.climate.copernicus.eu/api'
EWDS_URL = 'https://ewds.climate.copernicus.eu/api'  # GloFAS (CEMS) est sur l'« Early Warning Data Store » (même compte, même clé)
BOX_4 = (51.6, -5.5, 41.2, 10.6)  # nord, ouest, sud, est : France, Belgique, Suisse, Luxembourg (comme le socle)
COUNTRY_BOXES = {'FR': (51.1, -5.2, 41.3, 9.6), 'BE': (51.55, 2.5, 49.45, 6.45), 'CH': (47.85, 5.9, 45.8, 10.5), 'LU': (50.2, 5.7, 49.4, 6.55)}
BOX_EUROPE = (71.5, -25.0, 34.0, 45.0)
TOO_LARGE = re.compile(r'too large|cost limit|limits? exceeded|exceeds? .*limit|request is too big', re.I)
NO_DATA = re.compile(r'no data|empty|not available|no matching|nothing to|constraint', re.I)
GLOFAS_QMIN = 10.0      # m³/s : les carreaux dont le débit moyen dépasse ce seuil (les « grandes rivières ») sont gardés
GLOFAS_QFIRST = 2.0     # pendant la première année (avant de connaître la moyenne), on garde dès 2 m³/s
DAYS = [f'{d:02d}' for d in range(1, 32)]
K10 = ('K10', None)      # kelvins → dixièmes de °C


class Stop(Exception):
    pass


# « The job has been rejected — Maximum number queued requests for this dataset has been reached. Please configure your scripts
# to request data sequentially » : la file de Copernicus pour ce jeu et ce compte est pleine → attendre, pas s'arrêter
QUEUE_FULL = re.compile(r'maximum number (of )?queued requests|request data sequentially|too many (queued |active )?(requests|jobs)', re.I)
REQ_KEYS = ('variable', 'year', 'month', 'day', 'hyear', 'hmonth', 'hday', 'system_version', 'product_type', 'hydrological_model', 'timespan')
INVALID_COMBO = re.compile(r'valid combination|invalid request|not produced a valid', re.I)
DATE_KEYS = ('year', 'month', 'day', 'hyear', 'hmonth', 'hday')
FREE_KEYS = ('area', 'data_format', 'download_format', 'format')  # hors des contraintes (la forme du fichier, la zone)
MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
USER_AGENT = 'LCNDA-meteo-builder/1.0 (genealogy app; scripts/meteo, official CDS/EWDS API)'


def error_text(e):
    """le vrai motif d'un refus de Copernicus (titre, détail, fin de la trace), pas seulement « 400 Client Error … for url »"""
    parts = []
    resp = getattr(e, 'response', None)
    try:
        j = resp.json() if resp is not None else None
    except Exception:  # noqa: BLE001
        j = None
    if isinstance(j, dict):
        parts = [str(j[k]).strip() for k in ('title', 'detail') if j.get(k)]
        parts += [ln.strip() for ln in str(j.get('traceback') or '').splitlines()
                  if ln.strip() and not re.match(r'^(Traceback \(most recent|File "|\^+$|\.\.\.$|~+)', ln.strip())][-2:]
    if not parts:
        lines = [ln.strip() for ln in str(e).splitlines() if ln.strip()]
        rest = [ln for ln in lines if not re.match(r'^\d{3} (Client|Server) Error\b', ln)]
        parts = (rest[:2] + [ln for ln in rest[2:][-3:] if ln not in rest[:2]]) if rest else lines[:1]
    out, seen = [], set()
    for p in parts:
        p = re.sub(r'\s+', ' ', p)
        if p and p not in seen:
            seen.add(p)
            out.append(p)
    return (' — '.join(out) or type(e).__name__)[:900]


def fit_values(key, vals, allowed, hint=None):
    """nos valeurs d'un champ → celles que Copernicus permet encore (l'API des contraintes) : les mêmes si elles y sont ;
    un mois « 01 » écrit « january » si c'est la forme permise ; les jours qui n'existent pas (30 février) retirés ;
    sinon, pour un champ de choix, la valeur permise la plus proche (hint, ou le même premier mot). None : rien ne va."""
    allowed = [str(a) for a in allowed]
    vals = [str(v) for v in (vals if isinstance(vals, list) else [vals])]
    ok = [v for v in vals if v in allowed]
    if ok:
        return ok
    if key in ('month', 'hmonth'):
        named = [MONTH_NAMES[int(v) - 1] for v in vals if v.isdigit() and 1 <= int(v) <= 12]
        ok = [v for v in named if v in allowed] or [v for v in (f'{int(x):02d}' for x in vals if x.isdigit()) if v in allowed]
        return ok or None
    if key in ('day', 'hday'):
        ok = [v for v in (f'{int(x):02d}' for x in vals if x.isdigit()) if v in allowed] or [v for v in (str(int(x)) for x in vals if x.isdigit()) if v in allowed]
        return ok or None
    if key in DATE_KEYS:
        return None
    if key in ('data_format', 'format'):  # NetCDF si possible, sinon GRIB (converti ici en NetCDF)
        pref = [a for a in allowed if 'netcdf' in a.lower()] + [a for a in allowed if 'grib' in a.lower()]
        return pref[:1] or None
    if key == 'download_format':
        return ([a for a in allowed if a == 'unarchived'] + allowed)[:1] or None
    want = (hint or {}).get(key)
    pick = [a for a in allowed if want and want in a] or [a for a in allowed if any(b.split('_')[0] in a for b in vals)]
    return [sorted(pick)[-1]] if pick else None


class AllRefused(Stop):
    """Copernicus refuse toutes les formes de la demande (réparation et essais de secours)"""


def choose_extra(key, allowed, years):
    """un champ que l'API des contraintes connaît et que notre demande n'envoie pas (« timespan », « leadtime_hour »…) :
    la valeur qui va avec nos années (« 1979_2000 » pour 1979), sinon la seule, sinon la plus simple → (choix, les autres)"""
    allowed = [str(a) for a in allowed]
    if not allowed:
        return None, []
    pick = None
    if len(allowed) == 1:
        pick = allowed[0]
    for a in allowed:
        if pick:
            break
        ys = [int(x) for x in re.findall(r'(?<!\d)(1[89]\d\d|20\d\d)(?!\d)', a)]
        if ys and years and (any(str(y) in a for y in years) or (len(ys) >= 2 and min(ys) <= min(years) and max(years) <= max(ys))):
            pick = a
    if not pick and key in ('leadtime_hour', 'step'):
        pick = '24' if '24' in allowed else sorted(allowed, key=lambda x: float(x) if x.replace('.', '').isdigit() else 1e9)[0]
    if not pick and key == 'time':
        pick = '00:00' if '00:00' in allowed else allowed[0]
    pick = pick or allowed[0]
    return pick, [a for a in allowed if a != pick]


def snap_areas(area, step=0.05):
    """la zone alignée sur la grille de GloFAS (centres des mailles à ±0,025°), puis en degrés entiers (en l'élargissant)"""
    n, w, s_, e = (float(x) for x in area)
    h = step / 2
    up = lambda x: round(math.ceil((x - h) / step - 1e-9) * step + h, 3)
    down = lambda x: round(math.floor((x - h) / step + 1e-9) * step + h, 3)
    return [[up(n), down(w), down(s_), up(e)], [float(math.ceil(n)), float(math.floor(w)), float(math.floor(s_)), float(math.ceil(e))]]


def canon_request(req):
    """une demande, pour reconnaître la même chez Copernicus (qui renvoie des listes de chaînes) : champs utiles, valeurs triées"""
    out = {}
    for k in REQ_KEYS:
        if k in req and req[k] is not None:
            v = req[k] if isinstance(req[k], (list, tuple)) else [req[k]]
            out[k] = sorted(str(x) for x in v)
    return out


def same_request(a, b):
    """deux demandes canoniques pareilles sur les champs qu'elles ont toutes les deux (la nôtre n'a pas encore « timespan »
    avant la réparation) ; l'année, les mois et les jours doivent y être"""
    common = set(a) & set(b)
    dates = {'year', 'hyear'} & common and {'month', 'hmonth'} & common and {'day', 'hday'} & common
    return bool(dates) and all(a[k] == b[k] for k in common)


def close_area(a, b, tol=0.01):
    try:
        return len(a) == 4 and all(abs(float(x) - float(y)) <= tol for x, y in zip(a, b))
    except (TypeError, ValueError):
        return False


def read_json_file(p):
    try:
        with open(p, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def write_json_file(p, data):
    with open(p + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(data, f)
    os.replace(p + '.tmp', p)


def remove_file(p):
    try:
        os.remove(p)
    except OSError:
        pass


def short_list(vals, n=8):
    vals = [str(v) for v in vals]
    return (', '.join(vals[:n]) + (f' … ({len(vals)} en tout)' if len(vals) > n else '')) or 'aucune'


def apply_variant(req, v):
    """une autre forme de la demande : (champ, valeur) — None retire le champ —, ('dates', 'h') : year/month/day → hyear/hmonth/hday ;
    ou une paire de ces changements"""
    if v and isinstance(v[0], tuple):
        for one in v:
            req = apply_variant(req, one)
        return req
    out = dict(req)
    k, val = v
    if k == 'dates':
        for a in ('year', 'month', 'day'):
            if a in out:
                out[val + a] = out.pop(a)
    elif val is None:
        out.pop(k, None)
    elif k in out:
        out[k] = val
    return out


def variant_name(v):
    if v and isinstance(v[0], tuple):
        return ' + '.join(variant_name(x) for x in v)
    k, val = v
    return 'dates en hyear/hmonth/hday' if k == 'dates' else f'sans « {k} »' if val is None else f'« {k} » = {val}'


class TooLarge(Exception):
    """Copernicus refuse la demande : trop grosse (on la recoupe)"""


def say(*a):
    print(*a, flush=True)


def conv(kind, v):
    if v is None or (isinstance(v, float) and math.isnan(v)):
        return None
    if kind == 'K10':
        return int(round((v - 273.15) * 10))
    if kind == 'cm':          # m → cm
        return int(round(v * 100))
    if kind == 'cm_snow':     # m d'eau → cm de neige (≈ 1 cm par mm d'eau)
        return int(round(v * 1000))
    if kind == 'logq':        # m³/s → 1000 × log10
        return int(round(1000 * math.log10(max(float(v), 0.001))))
    return int(round(v))


# ═══════════════════════ Les packs (ce qu'on demande, et comment on le réduit) ═══════════════════════
# cols : (noms possibles de la variable dans le NetCDF, colonne du pack, réduction sur la journée, décalage en heures, conversion)
# décalage 1 : la valeur datée 0 h du jour J est celle de la veille (cumuls d'ERA5-Land, débits de GloFAS) → rangée au jour J-1.
SPECS = {
    'plus-neige': dict(
        title='Neige et températures fines (ERA5-Land)', source='era5land', first=1950, server='cds', area=BOX_4, next_day=True, chunk='year',
        requests=[
            dict(name='neige', dataset='reanalysis-era5-land',
                 req={'variable': ['snow_depth', 'snowfall'], 'time': ['00:00'], 'data_format': 'netcdf', 'download_format': 'unarchived'},
                 cols=[(('sde', 'snow_depth'), 'SH', 'first', 0, 'cm'), (('sf', 'snowfall'), 'SF', 'first', 1, 'cm_snow')]),
            dict(name='tmin', dataset='derived-era5-land-daily-statistics',
                 req={'variable': ['2m_temperature'], 'daily_statistic': 'daily_minimum', 'time_zone': 'utc+00:00', 'frequency': '1_hourly'},
                 cols=[(('t2m', '2m_temperature'), 'TN', 'min', 0, 'K10')]),
            dict(name='tmax', dataset='derived-era5-land-daily-statistics',
                 req={'variable': ['2m_temperature'], 'daily_statistic': 'daily_maximum', 'time_zone': 'utc+00:00', 'frequency': '1_hourly'},
                 cols=[(('t2m', '2m_temperature'), 'TX', 'max', 0, 'K10')]),
        ], order=['TN', 'TX', 'SH', 'SF']),
    'plus-ressenti': dict(
        title='Ressenti thermique (UTCI, ERA5-HEAT)', source='utci', first=1940, server='cds', area=BOX_4, chunk='year',
        requests=[dict(name='utci', dataset='derived-utci-historical',
                       req={'variable': ['universal_thermal_climate_index'], 'version': '1_1', 'product_type': 'consolidated_dataset'},
                       cols=[(('utci',), 'UX', 'max', 0, 'K10'), (('utci',), 'UN', 'min', 0, 'K10')])],
        order=['UX', 'UN']),
    'plus-rivieres': dict(
        title='Débit des rivières (GloFAS)', source='glofas', first=1979, server='ewds', area=BOX_4, next_day=True, rivers=True, chunk='year',
        requests=[dict(name='debit', dataset='cems-glofas-historical',  # le formulaire EWDS nomme les dates year / month / day
                       req={'system_version': ['version_4_0'], 'hydrological_model': ['lisflood'], 'product_type': ['consolidated'],
                            'variable': ['river_discharge_in_the_last_24_hours'], 'data_format': 'netcdf', 'download_format': 'unarchived'},
                       # si Copernicus refuse la combinaison et que l'API des contraintes ne dit pas pourquoi : ces essais, un par un
                       variants=[('variable', ['river_discharge_in_the_last_24_hours']), ('variable', ['average_river_discharge_in_the_last_24_hours']),
                                 ('data_format', 'grib2'), ('data_format', 'netcdf4'), ('download_format', None), ('download_format', 'zip'),
                                 ('dates', 'h')],
                       hint={'variable': 'discharge', 'system_version': 'version_4', 'product_type': 'consolidated', 'hydrological_model': 'lisflood'},
                       cols=[(('dis24', 'avg_dis24', 'avg_dis', 'dis', 'river_discharge_in_the_last_24_hours'), 'QL', 'mean', 1, 'logq')])],
        order=['QL']),
    'plus-cerra': dict(
        title='Températures très fines (CERRA)', source='cerra', first=1985, server='cds', area=None, chunk='month',  # grille de Lambert : pas de découpe par zone
        requests=[dict(name='t2m', dataset='reanalysis-cerra-single-levels',
                       req={'variable': ['2m_temperature'], 'level_type': 'surface_or_atmosphere', 'data_type': ['reanalysis'], 'product_type': 'analysis',
                            'time': [f'{h:02d}:00' for h in range(0, 24, 3)], 'data_format': 'netcdf'},
                       cols=[(('t2m', '2m_temperature'), 'TN', 'min', 0, 'K10'), (('t2m', '2m_temperature'), 'TX', 'max', 0, 'K10')])],
        static=dict(dataset='reanalysis-cerra-single-levels', req={'variable': ['land_sea_mask', 'orography'], 'level_type': 'surface_or_atmosphere',
                                                                    'data_type': ['reanalysis'], 'product_type': 'analysis', 'year': ['2000'], 'month': ['01'],
                                                                    'day': ['01'], 'time': ['00:00'], 'data_format': 'netcdf'}),
        order=['TN', 'TX']),
}
INSITU = dict(title='Relevés anciens (avant 1836)', source='c3s-insitu', dataset='insitu-observations-surface-land', first=1700, last=1835, area=BOX_EUROPE,
              req={'time_aggregation': 'sub_daily', 'variable': ['air_temperature', 'accumulated_precipitation'], 'data_format': 'csv'},
              prefer={'usage_restrictions': ['open', 'unrestricted'], 'data_quality': ['passed']})
KINDS = list(SPECS) + ['plus-anciennes']


# ═══════════════════════ Le Climate Data Store : demandes, formulaire officiel, morceaux ═══════════════════════
def read_rc():
    url, key = os.environ.get('CDSAPI_URL'), os.environ.get('CDSAPI_KEY')
    p = os.environ.get('CDSAPI_RC', os.path.expanduser('~/.cdsapirc'))
    if os.path.exists(p):
        for line in open(p, encoding='utf-8'):
            k, _, v = line.partition(':')
            if k.strip() == 'url' and not url:
                url = v.strip()
            if k.strip() == 'key' and not key:
                key = v.strip()
    return url or CDS_URL, key


def enum_of(schema):
    """les valeurs permises d'un champ du formulaire (schéma OGC « processes »), ou None"""
    if not isinstance(schema, dict):
        return None
    s = schema.get('schema', schema)
    for node in (s, s.get('items') if isinstance(s.get('items'), dict) else None):
        if isinstance(node, dict) and isinstance(node.get('enum'), list):
            return [str(x) for x in node['enum']]
    for alt in s.get('anyOf', []) + s.get('oneOf', []):
        e = enum_of(alt)
        if e:
            return e
    return None


ALIASES = {'year': ['hyear'], 'month': ['hmonth'], 'day': ['hday'], 'hyear': ['year'], 'hmonth': ['month'], 'hday': ['day'],
           'data_format': ['format'], 'format': ['data_format']}


def adapt(form, req, hint=None, log=say):
    """met la demande d'accord avec le formulaire officiel (s'il a répondu) : champs renommés, valeurs changées, champs inconnus retirés"""
    if not form:
        return dict(req)
    hint = hint or {}
    out = {}
    for k, v in req.items():
        key = k
        if key not in form:
            key = next((a for a in ALIASES.get(k, []) if a in form), None)
            if key is None:
                log(f'     (formulaire Copernicus : le champ « {k} » n’existe pas pour ce jeu, il est retiré)')
                continue
            log(f'     (formulaire Copernicus : « {k} » s’appelle maintenant « {key} »)')
        allowed = enum_of(form[key])
        if allowed and k not in ('year', 'month', 'day', 'hyear', 'hmonth', 'hday', 'time', 'area'):
            vals = v if isinstance(v, list) else [v]
            bad = [x for x in vals if str(x) not in allowed]
            if bad:
                want = hint.get(k) or hint.get(key)
                pick = [a for a in allowed if want and want in a] or ([a for a in allowed if any(b.split('_')[0] in a for b in bad)])
                if not pick:
                    raise Stop(f'Copernicus : la valeur « {", ".join(bad)} » du champ « {key} » n’existe plus (permis : {", ".join(allowed[:12])}). Corrige scripts/meteo/meteo_plus.py.')
                choice = sorted(pick)[-1]  # la plus récente (« version_4_0 » plutôt que « version_3_1 »)
                log(f'     (formulaire Copernicus : « {key} » = « {", ".join(bad)} » remplacé par « {choice} »)')
                v = [choice] if isinstance(v, list) else choice
        out[key] = v
    return out


class CDS:
    """les demandes au CDS (ou à l'EWDS pour GloFAS), avec le formulaire officiel relu une fois par jeu"""

    def __init__(self, server='cds'):
        try:
            import cdsapi
        except ImportError:
            raise Stop('Les compléments Copernicus ont besoin de la bibliothèque cdsapi : tape « pip3 install cdsapi netCDF4 ».')
        url, key = read_rc()
        if not key:
            raise Stop('La clé Copernicus manque (fichier ~/.cdsapirc, ou le secret CDSAPI_KEY sur GitHub) : les compléments ne se fabriquent pas sans elle.')
        self.url = EWDS_URL if server == 'ewds' else url
        self.key = key
        self.client = cdsapi.Client(url=self.url, key=key, quiet=True, progress=False)
        self.forms, self.fixed, self.variant = {}, {}, {}
        self.known, self.alts, self.limit, self.first_answer = {}, {}, {}, {}
        self.runtime()

    def runtime(self, sleep=None, clock=None, poll_s=60):
        """la file d'attente : une demande à la fois, pause qui s'allonge si la file de Copernicus est pleine"""
        self.sleep, self.clock, self.poll_s = sleep or time.sleep, clock or time.time, poll_s
        self.pause_until, self.backoff, self.swept = 0.0, 0, set()

    def queue_full(self, msg, log=None):
        self.backoff = min(1800, max(120, self.backoff * 2))
        self.pause_until = self.clock() + self.backoff
        (log or say)(f'     Copernicus : la file est pleine pour ce jeu ({msg[:160]}) → nouvel essai dans {self.backoff // 60} min')

    def run(self, dataset, req, target, log=None):
        """une demande, déposée puis attendue ici (ecmwf.datastores) : son numéro est écrit à côté du fichier (<cible>.demande.json),
        une fabrication coupée la retrouve à la suivante sans la redéposer ; « file pleine » → pause (2, 4, 8… 30 min) et nouvel
        essai ; tout autre refus remonte tel quel (réparation, essais de secours). Sans ce client : cdsapi, qui attend tout seul."""
        log = log or say
        c = self.datastores()
        if not hasattr(c, 'get_remote') or not hasattr(c, 'submit'):
            return self.client.retrieve(dataset, req, target)
        state = target + '.demande.json'
        want = canon_request(req)
        self.sweep(c, dataset, req, state, log)
        while True:
            job = read_json_file(state)
            r = None
            if job and same_request(job.get('req') or {}, want):
                try:
                    r = c.get_remote(job['id'])
                except Exception as e:  # noqa: BLE001
                    if getattr(getattr(e, 'response', None), 'status_code', None) not in (404, 410):
                        raise
            elif job:  # une autre forme de demande pour ce morceau : l'ancienne ne sert plus, elle occuperait la file
                try:
                    c.delete(job['id'])
                except Exception:  # noqa: BLE001
                    pass
                remove_file(state)
            if r is None:
                if self.clock() < self.pause_until:
                    self.sleep(max(1.0, self.pause_until - self.clock()))
                    continue
                try:
                    r = c.submit(dataset, req)
                except Exception as e:  # noqa: BLE001
                    if QUEUE_FULL.search(f'{e} {error_text(e)}'):
                        self.queue_full(error_text(e), log)
                        continue
                    raise
                write_json_file(state, {'id': r.request_id, 'req': want, 'depuis': self.clock()})
                job = read_json_file(state)
            since, last_log = (job or {}).get('depuis', self.clock()), self.clock()
            while True:
                try:
                    st = r.status
                except Exception as e:  # noqa: BLE001
                    if getattr(getattr(e, 'response', None), 'status_code', None) in (404, 410):
                        st = 'deleted'
                    else:
                        log(f'     Copernicus ne répond pas ({type(e).__name__}) — on réessaiera')
                        self.sleep(self.poll_s)
                        continue
                if st == 'successful':
                    r.download(target)
                    try:  # le résultat est chez nous : Copernicus peut l'effacer
                        r.delete()
                    except Exception:  # noqa: BLE001
                        pass
                    remove_file(state)
                    self.backoff = 0
                    return target
                if st in ('failed', 'rejected'):
                    remove_file(state)
                    try:
                        r.results_ready
                        raise RuntimeError(f'Copernicus : demande {st}')
                    except Exception as e:  # noqa: BLE001
                        if QUEUE_FULL.search(f'{e} {error_text(e)}'):
                            self.queue_full(error_text(e), log)
                            break
                        raise
                if st in ('dismissed', 'deleted'):
                    remove_file(state)
                    break
                if self.clock() - last_log >= 600:
                    last_log = self.clock()
                    log(f'     Copernicus : demande {"en cours" if st == "running" else "en file"} ({int((self.clock() - since) // 60)} min)')
                self.sleep(self.poll_s)

    def sweep(self, c, dataset, req, state, log=say):
        """une fois par jeu, au départ : nos demandes encore en file ou en cours chez Copernicus pour ce jeu (fabrication coupée,
        essais déposés puis mal effacés). Même zone (ou sans zone : nos essais) seulement. Celle qui est notre demande
        d'aujourd'hui est reprise, les autres sont effacées : elles occupent la file (une demande à la fois)"""
        if dataset in self.swept or not hasattr(c, 'get_jobs'):
            return
        self.swept.add(dataset)
        mine = (read_json_file(state) or {}).get('id')
        want = canon_request(req)
        areas = [req['area']] + snap_areas(req['area']) if req.get('area') else []
        drop, kept, seen = [], None, 0
        try:
            page, n = c.get_jobs(limit=100, sortby='-created', status=['accepted', 'running']), 0
            while page is not None and n < 5:
                for job in (page.json or {}).get('jobs', []):
                    jid = job.get('jobID')
                    if not jid or job.get('processID') != dataset or jid == mine:
                        continue
                    seen += 1
                    try:
                        rq = c.get_remote(jid).request
                    except Exception:  # noqa: BLE001
                        continue
                    a = rq.get('area')
                    if a and areas and not any(close_area(a, b) for b in areas):
                        continue  # une autre zone : pas à nous
                    if kept is None and not mine and same_request(canon_request(rq), want):
                        kept = jid
                        write_json_file(state, {'id': jid, 'req': want, 'depuis': self.clock()})
                    else:
                        drop.append(jid)
                page, n = page.next, n + 1
            for i in range(0, len(drop), 20):
                c.delete(*drop[i:i + 20])
        except Exception as e:  # noqa: BLE001 — un ménage raté n'empêche rien
            log(f'     (demandes chez Copernicus illisibles : {type(e).__name__} : {error_text(e)[:200]} — on continue)')
            return
        log(f'     (chez Copernicus pour {dataset} : {seen} demande(s) en file ou en cours ; '
            f'{"1 reprise" if kept else "aucune reprise"}, {len(drop)} effacée(s))')

    def form(self, dataset):
        if dataset not in self.forms:
            try:
                rq = urllib.request.Request(f'{self.url}/retrieve/v1/processes/{dataset}', headers={'PRIVATE-TOKEN': self.key, 'User-Agent': USER_AGENT})
                with urllib.request.urlopen(rq, timeout=60) as r:
                    self.forms[dataset] = json.load(r).get('inputs') or None
            except Exception as e:  # noqa: BLE001 — le formulaire aide, il n'est pas indispensable
                say(f'     (formulaire Copernicus de {dataset} illisible : {e} — demande telle quelle)')
                self.forms[dataset] = None
        return self.forms[dataset]

    def datastores(self):
        """le client ecmwf.datastores (celui que cdsapi utilise) : il sait interroger l'API des contraintes"""
        c = getattr(self.client, 'client', None)
        if c is None or not hasattr(c, 'apply_constraints'):
            from ecmwf.datastores import Client
            c = Client(url=self.url, key=self.key, progress=False)
        return c

    def repair(self, dataset, req, hint=None, log=None):
        """« Request has not produced a valid combination of values » : l'API officielle des contraintes
        (POST …/retrieve/v1/processes/<jeu>/constraints) dit, champ après champ, les valeurs encore possibles avec celles déjà
        choisies : on garde les nôtres quand elles y sont, sinon la plus proche ; chaque changement est écrit. Les champs de
        choix réparés sont retenus pour les demandes suivantes du même jeu."""
        log = log or say
        c = self.datastores()
        out, sel = dict(req), {}
        keys = [k for k in req if k != 'area' and k not in DATE_KEYS] + [k for k in req if k in DATE_KEYS]
        first = True
        self.first_answer = {}
        for k in keys:
            ans = c.apply_constraints(dataset, sel) or {}
            if first:
                log(f'     (contraintes Copernicus : champs connus = {", ".join(sorted(ans)) or "aucun"})')
                first = False
                self.first_answer = ans
            allowed = ans.get(k)
            if allowed is None:  # champ sans contrainte
                log(f'     (contraintes Copernicus : « {k} » sans contrainte)')
                if k not in FREE_KEYS:
                    sel[k] = req[k]
                continue
            allowed = list(allowed) if isinstance(allowed, (list, tuple, set)) else [allowed]
            log(f'     (contraintes Copernicus : « {k} » permis = {short_list(allowed)})')
            got = fit_values(k, req[k], allowed, hint)
            if got is None:
                shown = ', '.join(str(a) for a in list(allowed)[:15]) or 'aucune'
                if k in DATE_KEYS:  # une période sans données : « no data » (les relevés anciens passent alors au morceau suivant)
                    raise Stop(f'Copernicus ({dataset}) : no data — « {k} » = {", ".join(map(str, req[k]))[:60]} hors de ce qui existe '
                               f'avec {sel} (permis : {shown})')
                raise Stop(f'Copernicus ({dataset}) : « {k} » = {req[k]} n’est possible avec {sel or "rien"} (permis : {shown}). '
                           'Corrige scripts/meteo/meteo_plus.py.')
            was = req[k] if isinstance(req[k], list) else [req[k]]
            if [str(v) for v in was] != got:
                log(f'     (contraintes Copernicus : « {k} » = {", ".join(map(str, was))[:80]} → {", ".join(got)[:80]})')
            out[k] = got if isinstance(req[k], list) else got[0]
            if k not in FREE_KEYS:
                sel[k] = got
            if k not in DATE_KEYS:
                self.fixed.setdefault(dataset, {})[k] = out[k]
            elif k in ('month', 'hmonth') and got and got[0] in MONTH_NAMES:
                self.fixed.setdefault(dataset, {})['__mois_en_lettres__'] = True
        self.known[dataset] = set(self.first_answer)
        out = self.fill_missing(dataset, out, log)
        return out

    def missing_fields(self, dataset, req):
        dates = {'year', 'hyear'} if ({'year', 'hyear'} & set(req)) else set()
        dates |= {'month', 'hmonth'} if ({'month', 'hmonth'} & set(req)) else set()
        dates |= {'day', 'hday'} if ({'day', 'hday'} & set(req)) else set()
        return sorted(k for k in self.known.get(dataset, ()) if k not in req and k != 'area' and k not in dates)

    def fill_missing(self, dataset, req, log=None):
        """les champs que l'API des contraintes connaît et que notre demande n'envoie pas (« timespan », « leadtime_hour »,
        « time »…) : Copernicus ne trouve alors aucune ligne de sa table qui corresponde → la valeur permise qui va avec nos
        années ; les autres restent pour les essais de secours"""
        log = log or say
        miss = self.missing_fields(dataset, req)
        if not miss:
            return req
        c = self.datastores()
        out = dict(req)
        years = [int(y) for y in (req.get('year') or req.get('hyear') or []) if str(y).isdigit()]
        sel = {k: (v if isinstance(v, list) else [v]) for k, v in req.items() if k not in FREE_KEYS and k != 'area'}
        for k in miss:
            allowed = (c.apply_constraints(dataset, sel) or {}).get(k)
            if allowed is None:
                continue
            allowed = list(allowed) if isinstance(allowed, (list, tuple, set)) else [allowed]
            pick, rest = choose_extra(k, allowed, years)
            if pick is None:
                continue
            log(f'     (contraintes Copernicus : « {k} » manquait à notre demande ; permis = {short_list(allowed)} → {pick})')
            out[k] = [pick]
            sel[k] = [pick]
            self.alts.setdefault(dataset, {})[k] = rest
        return out

    def retrieve(self, dataset, req, target, hint=None, variants=None):
        req = adapt(self.form(dataset), req, hint)
        fx = self.fixed.get(dataset, {})
        req.update({k: v for k, v in fx.items() if k in req})
        if fx.get('__mois_en_lettres__'):
            for k in ('month', 'hmonth'):
                if k in req:
                    req[k] = [MONTH_NAMES[int(m) - 1] if str(m).isdigit() else m for m in req[k]]
        if dataset in self.known:  # les champs manquants trouvés la dernière fois (« timespan »…), recalculés pour ces années
            req = self.fill_missing(dataset, req, lambda *a: None)
        if dataset in self.variant:  # la forme acceptée la dernière fois (essais de secours)
            req = apply_variant(req, self.variant[dataset])
        lim = self.limit.get(dataset)
        if lim and len(req.get('month') or req.get('hmonth') or []) > 1:
            raise TooLarge('Copernicus n’accepte qu’un mois par demande pour ce jeu')
        if lim == 'jour' and len(req.get('day') or req.get('hday') or []) > 1:
            raise TooLarge('Copernicus n’accepte qu’un jour par demande pour ce jeu')
        for attempt in (1, 2):
            try:
                self.run(dataset, req, target)
                return
            except Exception as e:  # noqa: BLE001
                msg = f'{e} {error_text(e)}'
                if TOO_LARGE.search(msg):
                    raise TooLarge(error_text(e))
                if attempt == 1 and INVALID_COMBO.search(msg):
                    say(f'     Copernicus refuse la demande ({error_text(e)[:300]}) → vérification avec l’API des contraintes')
                    try:
                        fixed = self.repair(dataset, req, hint)
                    except Stop as s_:
                        raise Stop(f'{s_} [motif de départ : {error_text(e)[:300]}]')
                    except Exception as e2:  # noqa: BLE001
                        raise Stop(f'Copernicus refuse la demande {dataset} : {error_text(e)} (contraintes illisibles : {error_text(e2)})')
                    if fixed != req:
                        req = fixed
                        continue
                if INVALID_COMBO.search(msg) and variants is not None and dataset not in self.variant:
                    if self.try_variants(dataset, req, target, variants):
                        return
                    raise AllRefused(f'Copernicus refuse toutes les formes de demande ({dataset}) : {error_text(e)[:400]}')
                raise Stop(f'Copernicus refuse la demande {dataset} : {error_text(e)}')

    def probe(self, dataset, req):
        """déposer une demande pour voir si Copernicus l'accepte, puis l'effacer aussitôt (rien n'est téléchargé) → (oui/non, motif)"""
        c = self.datastores()
        try:
            r = c.submit(dataset, req)
        except Exception as e:  # noqa: BLE001
            return False, error_text(e)
        try:
            c.delete(r.request_id)
        except Exception:  # noqa: BLE001
            pass
        return True, ''

    def dynamic_variants(self, dataset, req):
        """les essais tirés de l'API des contraintes : les autres valeurs des champs manquants, « intermediate », la version la plus récente"""
        out = []
        for k, rest in sorted(self.alts.get(dataset, {}).items()):
            out += [(k, [v]) for v in rest]
        ans = self.first_answer if getattr(self, 'first_answer', None) else {}
        for k, pref in (('product_type', 'intermediate'), ('system_version', None)):
            allowed = [str(a) for a in (ans.get(k) or [])]
            cur = [str(v) for v in (req.get(k) if isinstance(req.get(k), list) else [req.get(k)])]
            want = pref if pref in allowed else (sorted(allowed)[-1] if allowed and pref is None else None)
            if want and want not in cur:
                out.append((k, [want]))
        return out

    def try_variants(self, dataset, req, target, variants, log=None):
        """les autres formes possibles, une à une (puis la variable avec chaque autre changement) : le refus de chacune est écrit ;
        la première acceptée est retenue pour les demandes suivantes du même jeu"""
        log = log or say
        dyn = self.dynamic_variants(dataset, req)
        # 1. la zone : un essai SANS zone (déposé puis effacé : la planète entière ferait des dizaines de Go), puis la zone alignée
        if 'area' in req:
            ok, why = self.probe(dataset, {k: v for k, v in req.items() if k != 'area'})
            log(f'     essai : sans « area » (déposé puis effacé) ↳ {"accepté" if ok else "refusé : " + why[:160]}')
            if ok:
                for a in snap_areas(req['area']):
                    v = ('area', a)
                    log(f'     essai : « area » = {a}')
                    try:
                        self.run(dataset, apply_variant(req, v), target)
                    except Exception as e:  # noqa: BLE001
                        log(f'       ↳ refusé : {error_text(e)[:200]}')
                        continue
                    log(f'       ↳ accepté : « area » = {a} (gardé pour la suite)')
                    self.variant[dataset] = v
                    return True
                raise AllRefused('Copernicus accepte la demande sans zone mais refuse notre zone, même alignée sur sa grille '
                                 '(sans zone : la planète entière, trop gros pour un pack)')
        # 2. la taille : un seul mois, puis un seul jour (déposés puis effacés) ; accepté → la demande est recoupée
        mk = 'month' if 'month' in req else 'hmonth' if 'hmonth' in req else None
        dk = 'day' if 'day' in req else 'hday' if 'hday' in req else None
        if mk and len(req[mk]) > 1:
            ok, why = self.probe(dataset, dict(req, **{mk: req[mk][:1]}))
            log(f'     essai : un seul mois ({req[mk][0]}, déposé puis effacé) ↳ {"accepté" if ok else "refusé : " + why[:160]}')
            if ok:
                self.limit[dataset] = 'mois'
                raise TooLarge('Copernicus n’accepte qu’un mois par demande pour ce jeu')
        if mk and dk and len(req[dk]) > 1:
            ok, why = self.probe(dataset, dict(req, **{mk: req[mk][:1], dk: req[dk][:1]}))
            log(f'     essai : un seul jour ({req[mk][0]}-{req[dk][0]}, déposé puis effacé) ↳ {"accepté" if ok else "refusé : " + why[:160]}')
            if ok:
                self.limit[dataset] = 'jour'
                raise TooLarge('Copernicus n’accepte qu’un jour par demande pour ce jeu')
        # 3. les autres valeurs que permettent les contraintes, puis les formes connues (variable, format…)
        singles = [v for v in dyn + list(variants) if apply_variant(req, v) != req]
        var = [v for v in singles if v[0] == 'variable']
        tries = singles + [(a, b) for a in var for b in singles if b[0] != 'variable']
        for v in tries:
            alt = apply_variant(req, v)
            name = variant_name(v)
            log(f'     essai : {name}')
            try:
                self.run(dataset, alt, target)
            except Exception as e:  # noqa: BLE001
                log(f'       ↳ refusé : {error_text(e)[:200]}')
                if TOO_LARGE.search(f'{e} {error_text(e)}'):
                    raise TooLarge(error_text(e))
                continue
            log(f'       ↳ accepté : {name} (gardé pour la suite)')
            self.variant[dataset] = v
            return True
        return False


class Offline:
    """essais sans Internet : les fichiers sont pris dans un dossier (même nom que le fichier demandé) ;
    « <nom>.trop-gros » fait répondre « Request too large » (pour essayer le recoupage)"""

    def __init__(self, folder):
        self.folder = folder
        self.asked = []

    def retrieve(self, dataset, req, target, hint=None, variants=None):
        name = os.path.basename(target).replace('.part', '')
        self.asked.append((dataset, req, name))
        if os.path.exists(os.path.join(self.folder, name + '.trop-gros')):
            raise TooLarge('Request too large. Please reduce your selection.')
        src = os.path.join(self.folder, name)
        if not os.path.exists(src):
            raise RuntimeError(f'no data available for this request ({name})')
        shutil.copy(src, target)


# ═══════════════════════ Lire ce qui est arrivé (NetCDF, zip, tgz) ═══════════════════════
def unpack(path, into):
    """→ la liste des fichiers NetCDF/CSV d'un téléchargement (zip et tgz ouverts, GRIB converti en NetCDF)"""
    return [grib_to_nc(f, into) for f in unpack_raw(path, into)]


def grib_to_nc(path, into):
    """un fichier GRIB (GloFAS en « grib2 » quand le NetCDF n'est pas permis) → un NetCDF lisible par netCDF4 (cfgrib + xarray)"""
    with open(path, 'rb') as f:
        if f.read(4) != b'GRIB':
            return path
    try:
        import xarray as xr
    except ImportError:
        raise Stop('Copernicus a envoyé du GRIB : il faut « pip3 install xarray cfgrib eccodes » pour le lire.')
    os.makedirs(into, exist_ok=True)
    out = os.path.join(into, os.path.basename(path) + '.converti.nc')
    try:
        ds = xr.open_dataset(path, engine='cfgrib', backend_kwargs={'indexpath': ''})
    except Exception as e:  # noqa: BLE001
        raise Stop(f'Copernicus a envoyé du GRIB illisible ({type(e).__name__} : {e}) — il faut « pip3 install xarray cfgrib eccodes ».')
    try:
        if 'valid_time' in ds.coords and ds['valid_time'].ndim == 1 and 'time' in ds.dims and ds['valid_time'].dims == ('time',):
            ds = ds.swap_dims({'time': 'valid_time'}).drop_vars('time')  # la date de la valeur (fin des 24 h), comme le NetCDF du CDS
        ds.to_netcdf(out)
    finally:
        ds.close()
    return out


def unpack_raw(path, into):
    with open(path, 'rb') as f:
        head = f.read(4)
    if head[:2] == b'PK':
        os.makedirs(into, exist_ok=True)
        with zipfile.ZipFile(path) as z:
            names = [n for n in z.namelist() if not n.endswith('/') and '..' not in n and not n.startswith('/')]
            for n in names:
                z.extract(n, into)
        return sorted(os.path.join(into, n) for n in names)
    if head[:2] == b'\x1f\x8b':
        os.makedirs(into, exist_ok=True)
        with tarfile.open(path) as t:
            mem = [m for m in t.getmembers() if m.isfile() and '..' not in m.name and not m.name.startswith('/')]
            t.extractall(into, members=mem)
        return sorted(os.path.join(into, m.name) for m in mem)
    return [path]


def nc_find(ds, names):
    for n in names:
        if n in ds.variables:
            return ds.variables[n]
    # sinon : la seule variable de données (3 dimensions ou plus)
    cands = [v for k, v in ds.variables.items() if len(v.dimensions) >= 3]
    if len(cands) == 1:
        return cands[0]
    raise Stop('Copernicus : variable introuvable (' + ', '.join(names) + ') — le format a peut-être changé.')


def nc_times(ds, nc):
    for n in ('valid_time', 'time', 'date'):
        if n in ds.variables:
            v = ds.variables[n]
            if n == 'date' and not hasattr(v, 'units'):  # AAAAMMJJ
                return [datetime.datetime.strptime(str(int(x)), '%Y%m%d') for x in v[:]]
            out = nc.num2date(v[:], v.units, getattr(v, 'calendar', 'standard'), only_use_cftime_datetimes=False, only_use_python_datetimes=True)
            return [datetime.datetime(t.year, t.month, t.day, t.hour, t.minute) for t in out]
    raise Stop('Copernicus : pas d’axe du temps dans le fichier reçu.')


def nc_latlon(ds):
    la = next((ds.variables[n] for n in ('latitude', 'lat') if n in ds.variables), None)
    lo = next((ds.variables[n] for n in ('longitude', 'lon') if n in ds.variables), None)
    if la is None or lo is None:
        raise Stop('Copernicus : pas de latitudes/longitudes dans le fichier reçu.')
    import numpy as np
    la, lo = np.asarray(la[:], dtype=float), np.asarray(lo[:], dtype=float)
    lo = np.where(lo > 180, lo - 360, lo)
    if la.ndim == 1 and lo.ndim == 1:
        la, lo = np.meshgrid(la, lo, indexing='ij')
    return la, lo


def in_boxes(lat, lon, boxes):
    return any(s <= lat <= n and w <= lon <= e for n, w, s, e in boxes)


# ═══════════════════════ La base de travail (reprise) ═══════════════════════
class Work:
    def __init__(self, path, kind, title):
        self.db = F.open_db(path, kind, title)
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS done(step TEXT PRIMARY KEY, at TEXT);
            CREATE TABLE IF NOT EXISTS morceaux(annee INTEGER NOT NULL, grid_id INTEGER NOT NULL, cle TEXT NOT NULL, j0 INTEGER NOT NULL, blob BLOB NOT NULL,
                PRIMARY KEY(annee, grid_id, cle)) WITHOUT ROWID;
            CREATE TABLE IF NOT EXISTS riviere(grid_id INTEGER PRIMARY KEY, moyenne REAL, p10 REAL, p90 REAL, p99 REAL);
        """)
        self.db.commit()
        self.ids = {(round(la, 4), round(lo, 4)): i for i, la, lo in self.db.execute('SELECT id, lat, lon FROM grid')}

    def done(self, step):
        return self.db.execute('SELECT 1 FROM done WHERE step=?', (step,)).fetchone() is not None

    def mark(self, step):
        self.db.execute('INSERT OR REPLACE INTO done(step, at) VALUES(?, ?)', (step, datetime.datetime.now().isoformat(timespec='seconds')))
        self.db.commit()

    def cell(self, source, lat, lon, step, alt=None, create=True):
        k = (round(lat, 4), round(lon, 4))
        if k not in self.ids:
            if not create:
                return None
            cur = self.db.execute('INSERT INTO grid(source, lat, lon, alt, pas) VALUES(?,?,?,?,?)', (source, round(lat, 4), round(lon, 4), alt, step))
            self.ids[k] = cur.lastrowid
        return self.ids[k]


def month_days(y, m):
    return (datetime.date(y + (m == 12), m % 12 + 1, 1) - datetime.timedelta(days=1)).day


def chunks_of(y, size='month', months=None):
    """les morceaux d'une année → (étiquette, [mois], [jours]) : l'année entière d'un coup (recoupée si Copernicus la refuse),
    ou un mois par demande"""
    if size == 'year' and not months:
        yield f'{y}', list(range(1, 13)), DAYS
        return
    for m in (months or range(1, 13)):
        yield f'{y}-{m:02d}', [m], [f'{d:02d}' for d in range(1, month_days(y, m) + 1)]


# ═══════════════════════ Fabriquer un pack en grille ═══════════════════════
class GridBuilder:
    def __init__(self, kind, out, years, fetcher, test=False, log=say):
        self.kind, self.spec, self.out, self.years, self.cds, self.test, self.say = kind, SPECS[kind], out, years, fetcher, test, log
        self.dl = os.path.join(out, 'telechargements', kind)
        os.makedirs(self.dl, exist_ok=True)
        os.makedirs(os.path.join(out, 'travail'), exist_ok=True)
        self.w = Work(os.path.join(out, 'travail', f'{kind}.sqlite'), kind, self.spec['title'])
        self.boxes = list(COUNTRY_BOXES.values())
        self.static = None
        import netCDF4
        self.nc = netCDF4

    # — un morceau : télécharger (en recoupant s'il est trop gros), réduire, effacer le fichier —
    def fetch(self, r, y, months, days, label):
        """un morceau (une année, ou des mois, ou des jours d'un mois) : télécharger — trop gros → recoupé en deux —, réduire,
        effacer le fichier"""
        step = f"{r['name']}:{label}"
        if self.w.done(step):
            return
        req = dict(r['req'])
        req.update({'year': [str(y)], 'month': [f'{m:02d}' for m in months], 'day': days})
        if self.spec.get('area'):
            req['area'] = list(self.spec['area'])
        target = os.path.join(self.dl, f"{self.kind}-{r['name']}-{label}.nc")
        if not os.path.exists(target):
            self.say(f'     {self.kind} {label} : {r["name"]}… (la file d’attente de Copernicus peut prendre du temps)')
            try:
                self.cds.retrieve(r['dataset'], req, target + '.part', r.get('hint'), r.get('variants'))
            except AllRefused as e:
                raise Stop(f'{self.spec["title"].split(" (")[0]} : Copernicus refuse toutes les formes de demande ; pack non fabriqué. ({e})')
            except TooLarge:
                if len(months) > 1:  # d'abord par mois : 1–6 et 7–12, puis 1–3…
                    h = len(months) // 2
                    parts = [(months[:h], days, f'{y}-m{months[0]:02d}-{months[h - 1]:02d}'), (months[h:], days, f'{y}-m{months[h]:02d}-{months[-1]:02d}')]
                elif len(days) > 1:  # puis par jours
                    h = len(days) // 2
                    parts = [(months, days[:h], f'{y}-{months[0]:02d}-{days[0]}-{days[h - 1]}'), (months, days[h:], f'{y}-{months[0]:02d}-{days[h]}-{days[-1]}')]
                else:
                    raise Stop(f'Copernicus refuse même un seul jour ({r["dataset"]} {label}) : « Request too large ». Réduis la zone (area) dans scripts/meteo/meteo_plus.py.')
                self.say(f'     ↳ « trop gros » pour Copernicus : {label} est recoupé en deux')
                for ms, ds_, lab in parts:
                    self.fetch(r, y, ms, ds_, lab)
                self.w.mark(step)
                return
            os.replace(target + '.part', target)
        self.reduce(r, target, label)
        self.w.mark(step)
        shutil.rmtree(target + '.d', ignore_errors=True)
        os.remove(target)

    def keep_points(self, la, lo):
        import numpy as np
        mask = np.zeros(la.shape, dtype=bool)
        for n, w, s, e in self.boxes:
            mask |= (la >= s) & (la <= n) & (lo >= w) & (lo <= e)
        if self.static is not None:  # CERRA : seulement sur terre
            mask &= self.static['land']
        return np.argwhere(mask)

    def reduce(self, r, path, label):
        """le fichier reçu → pour chaque carreau gardé et chaque jour, la valeur réduite (min., max., première, moyenne) ;
        tableaux numpy (un par colonne et par jour) : une année de GloFAS (≈ 40 000 points) tient en ≈ 100 Mo"""
        import numpy as np
        files = [f for f in unpack(path, path + '.d') if not f.lower().endswith(('.json', '.txt', '.pdf'))]
        acc = {}  # colonne → {date: [valeurs (np), nombre (np)]}
        pts = coords = la = lo = None
        for fp in files:
            ds = self.nc.Dataset(fp)
            try:
                times = nc_times(ds, self.nc)
                la, lo = nc_latlon(ds)
                if pts is None:
                    pts = self.keep_points(la, lo)
                    coords = [(float(la[a, b]), float(lo[a, b])) for a, b in pts]
                for names, col, agg, shift, cv in r['cols']:
                    v = nc_find(ds, names)
                    for t, when in enumerate(times):
                        day = (when - datetime.timedelta(hours=shift)).date()
                        arr = np.ma.filled(np.ma.asarray(v[t]).astype(float), np.nan).squeeze()
                        if arr.ndim != 2:
                            arr = arr.reshape(la.shape)
                        vals = arr[pts[:, 0], pts[:, 1]] if len(pts) else np.zeros(0)
                        ok = ~np.isnan(vals)
                        slot = acc.setdefault(col, {}).get(day)
                        if slot is None:
                            acc[col][day] = [np.where(ok, vals, np.nan), ok.astype(np.int32)]
                            continue
                        cur, n = slot
                        if agg == 'min':
                            slot[0] = np.fmin(cur, vals)
                        elif agg == 'max':
                            slot[0] = np.fmax(cur, vals)
                        elif agg == 'mean':
                            slot[0] = np.where(ok, np.nan_to_num(cur) + vals, cur)
                        else:  # 'first' : la première valeur connue
                            slot[0] = np.where(np.isnan(cur), vals, cur)
                        slot[1] = n + ok
            finally:
                ds.close()
        if not acc or coords is None:
            return
        aggs = {col: (agg, cv) for _, col, agg, _, cv in r['cols']}
        for col, (agg, _) in aggs.items():
            if agg == 'mean':
                for day, slot in acc.get(col, {}).items():
                    slot[0] = np.where(slot[1] > 0, slot[0] / np.maximum(slot[1], 1), np.nan)
        # les points : un carreau par point qui a au moins une valeur
        rivers = self.spec.get('rivers')
        first_year_rivers = rivers and not self.w.done('cellules-fixees')
        total = np.zeros(len(coords))
        count = np.zeros(len(coords))
        for col in acc:
            for day, (vals, n) in acc[col].items():
                total += np.nan_to_num(vals)
                count += ~np.isnan(vals)
        ids = {}
        for i, (lat, lon) in enumerate(coords):
            if not count[i]:
                continue
            if first_year_rivers and total[i] / count[i] < GLOFAS_QFIRST:
                continue
            alt = None
            if self.static is not None:
                alt = self.static['alt'][tuple(pts[i])]
            gid = self.w.cell(self.spec['source'], lat, lon, self.step_of(la, lo), alt, create=not (rivers and not first_year_rivers))
            if gid:
                ids[i] = gid
        # rangé par année (un morceau peut toucher la fin de l'année d'avant : décalage d'un jour)
        by_year = {}
        for col, days in acc.items():
            for d in days:
                by_year.setdefault(d.year, set()).add(d)
        order = [c for c in self.spec['order'] if c in aggs]
        for yy, dset in by_year.items():
            d0, d1 = min(dset), max(dset)
            j0 = (d0 - datetime.date(yy, 1, 1)).days
            n = (d1 - d0).days + 1
            mats = {}  # colonne → matrice (jours × points), déjà convertie
            for col in order:
                agg, cv = aggs[col]
                m = np.full((n, len(coords)), np.nan)
                for k in range(n):
                    slot = acc.get(col, {}).get(d0 + datetime.timedelta(days=k))
                    if slot is not None:
                        m[k] = slot[0]
                mats[col] = (m, cv)
            for i, gid in ids.items():
                cols = [(col, [conv(cv, float(x)) if not math.isnan(x) else None for x in m[:, i]]) for col, (m, cv) in mats.items()]
                self.w.db.execute('INSERT OR REPLACE INTO morceaux(annee, grid_id, cle, j0, blob) VALUES(?,?,?,?,?)', (yy, gid, f"{r['name']}:{label}", j0, F.encode(cols)))
        self.w.db.commit()

    def step_of(self, la, lo):
        if la.shape[0] > 1:
            return round(abs(float(la[1, 0] - la[0, 0])) or 0.05, 4)
        return 0.1

    # — l'année : les morceaux sont rassemblés en un bloc par carreau —
    def assemble(self, y):
        if self.w.done(f'annee-{y}'):
            return
        nd = F.days_in_year(y)
        rows = self.w.db.execute('SELECT grid_id, j0, blob FROM morceaux WHERE annee=? ORDER BY grid_id', (y,)).fetchall()
        cur, cols = None, {}

        def flush(gid):
            if gid is None or not cols:
                return
            blob = F.encode([(c, cols[c]) for c in self.spec['order'] if c in cols])
            self.w.db.execute('INSERT OR REPLACE INTO grid_daily(grid_id, annee, blob) VALUES(?,?,?)', (gid, y, blob))
        for gid, j0, blob in rows:
            if gid != cur:
                flush(cur)
                cur, cols = gid, {}
            _, vals = F.decode(blob)
            for c, xs in vals.items():
                base = cols.setdefault(c, [None] * nd)
                for k, x in enumerate(xs):
                    if x is not None and 0 <= j0 + k < nd:
                        base[j0 + k] = x
        flush(cur)
        self.w.db.execute('DELETE FROM morceaux WHERE annee=?', (y,))
        self.w.db.execute('UPDATE grid SET debut=MIN(COALESCE(debut, ?), ?), fin=MAX(COALESCE(fin, ?), ?) WHERE id IN (SELECT grid_id FROM grid_daily WHERE annee=?)', (y, y, y, y, y))
        if self.spec.get('rivers') and not self.w.done('cellules-fixees'):
            self.fix_rivers(y)
        self.w.mark(f'annee-{y}')
        self.say(f'   • {self.kind} {y}')

    def fix_rivers(self, y):
        """la première année : seuls les carreaux des grandes rivières (débit moyen ≥ GLOFAS_QMIN) restent"""
        drop = []
        for gid, blob in self.w.db.execute('SELECT grid_id, blob FROM grid_daily WHERE annee=?', (y,)).fetchall():
            q = [10 ** (x / 1000) for x in F.decode(blob)[1].get('QL', []) if x is not None]
            if not q or sum(q) / len(q) < GLOFAS_QMIN:
                drop.append(gid)
        for gid in drop:
            self.w.db.execute('DELETE FROM grid_daily WHERE grid_id=?', (gid,))
            self.w.db.execute('DELETE FROM morceaux WHERE grid_id=?', (gid,))
            self.w.db.execute('DELETE FROM grid WHERE id=?', (gid,))
        self.w.ids = {(round(la, 4), round(lo, 4)): i for i, la, lo in self.w.db.execute('SELECT id, lat, lon FROM grid')}
        self.w.mark('cellules-fixees')
        self.say(f'   • {len(self.w.ids)} carreaux de grandes rivières gardés (débit moyen ≥ {GLOFAS_QMIN:g} m³/s)')

    def load_static(self):
        st = self.spec.get('static')
        if not st:
            return
        import numpy as np
        p = os.path.join(self.out, 'travail', f'{self.kind}-fixe.nc')
        if not os.path.exists(p):
            self.say(f'     {self.kind} : la carte terre/mer et le relief…')
            try:
                self.cds.retrieve(st['dataset'], dict(st['req']), p + '.part')
                os.replace(p + '.part', p)
            except Exception as e:  # noqa: BLE001 — sans elle : tous les points des pays, mer comprise
                self.say(f'     (carte terre/mer indisponible : {str(e).splitlines()[0]} — tous les points des pays sont gardés)')
                return
        ds = self.nc.Dataset(unpack(p, p + '.d')[0])
        lsm = np.ma.filled(np.ma.asarray(nc_find(ds, ('lsm', 'land_sea_mask'))[:]).astype(float), 0).squeeze()
        try:
            oro = np.ma.filled(np.ma.asarray(nc_find(ds, ('orog', 'orography', 'z'))[:]).astype(float), np.nan).squeeze()
        except Stop:
            oro = np.full(lsm.shape, np.nan)
        ds.close()
        alt = np.where(np.isnan(oro), None, np.round(oro / (9.80665 if np.nanmax(oro) > 20000 else 1)))
        self.static = {'land': lsm > 0.5, 'alt': alt}

    def run(self):
        self.load_static()
        y0, y1 = max(self.spec['first'], self.years[0]), min(self.years[1], datetime.date.today().year - 1)
        if self.test:
            y1 = y0
        for y in range(y0, y1 + 1):
            if self.w.done(f'annee-{y}'):
                continue
            months = [1] if self.test else None
            size = self.spec.get('chunk', 'month')
            for label, ms, days in chunks_of(y, size, months):
                for r in self.spec['requests']:
                    self.fetch(r, y, ms, days, label)
            if self.spec.get('next_day') and y < datetime.date.today().year - 1 and not self.test:  # la valeur du 31 décembre arrive avec le 1er janvier suivant
                for label, ms, days in list(chunks_of(y + 1, size))[:1]:
                    for r in self.spec['requests']:
                        self.fetch(r, y + 1, ms, days, label)
            self.assemble(y)
        # le 31 décembre de l'année d'avant la première (arrivé avec le 1er janvier) : rien à en faire
        self.w.db.execute('DELETE FROM morceaux WHERE annee<?', (y0,))
        self.w.db.commit()
        return self.finish()

    def finish(self):
        kind, spec = self.kind, self.spec
        path = os.path.join(self.out, f'meteo-{kind}.sqlite')
        if os.path.exists(path):
            os.remove(path)
        db = F.open_db(path, kind, spec['title'])
        F.set_meta(db, countries='FR,BE,CH,LU', plus='1')
        F.add_sources(db, [spec['source']], datetime.date.today().year)
        src = self.w.db
        for gid, lat, lon, alt, debut, fin, pas in src.execute('SELECT id, lat, lon, alt, debut, fin, pas FROM grid WHERE debut IS NOT NULL').fetchall():
            db.execute('INSERT INTO grid(id, source, lat, lon, alt, debut, fin, pas) VALUES(?,?,?,?,?,?,?,?)', (gid, spec['source'], lat, lon, alt, debut, fin, pas))
            qs = []
            for y, blob in src.execute('SELECT annee, blob FROM grid_daily WHERE grid_id=?', (gid,)):
                db.execute('INSERT INTO grid_daily(grid_id, annee, blob) VALUES(?,?,?)', (gid, y, blob))
                if spec.get('rivers'):
                    qs += [10 ** (x / 1000) for x in F.decode(blob)[1].get('QL', []) if x is not None]
            if qs:
                qs.sort()
                pc = lambda p: round(qs[min(len(qs) - 1, int(p * len(qs)))], 3)
                db.execute('CREATE TABLE IF NOT EXISTS riviere(grid_id INTEGER PRIMARY KEY, moyenne REAL, p10 REAL, p90 REAL, p99 REAL)')
                db.execute('INSERT OR REPLACE INTO riviere(grid_id, moyenne, p10, p90, p99) VALUES(?,?,?,?,?)', (gid, round(sum(qs) / len(qs), 3), pc(.1), pc(.9), pc(.99)))
        db.commit()
        db.close()
        self.w.db.close()
        return finish_pack(path, self.out, kind, self.say)


def finish_pack(path, out, kind, log=say):
    db = sqlite3.connect(path)
    F.set_meta(db, built=datetime.date.today().isoformat())
    db.commit()
    db.execute('VACUUM')
    db.close()
    lc = os.path.join(out, f'meteo-pack-{kind}.lcmeteo')
    F.wrap_pack(path, lc)
    log(f'   ✓ {os.path.basename(lc)} : {os.path.getsize(lc) / 1e6:.1f} Mo')
    return lc


# ═══════════════════════ Les relevés anciens (in situ, avant 1836) ═══════════════════════
def _col(row, *names):
    for n in names:
        if n in row and row[n] not in (None, ''):
            return row[n]
    return None


def insitu_records(files):
    """les lignes des fichiers reçus (CSV « CDM-lite » ou NetCDF) → dictionnaires aux noms de colonnes simplifiés (sans « |… »)"""
    for fp in files:
        low = fp.lower()
        if low.endswith('.csv') or low.endswith('.csv.gz') or not low.endswith('.nc'):
            with open(fp, 'rb') as fh:
                raw = fh.read()
            if raw[:2] == b'\x1f\x8b':
                import gzip
                raw = gzip.decompress(raw)
            text = raw.decode('utf-8', 'replace')
            lines = [ln for ln in text.splitlines() if ln.strip() and not ln.startswith('#')]
            if not lines:
                continue
            for row in csv.DictReader(lines):
                yield {k.split('|')[0].strip(): (v or '').strip() for k, v in row.items() if k}
        else:
            import netCDF4
            ds = netCDF4.Dataset(fp)
            try:
                names = {k.split('|')[0]: k for k in ds.variables}
                n = max(len(ds.variables[k]) for k in ds.variables if ds.variables[k].ndim >= 1)
                cols = {}
                for short, k in names.items():
                    v = ds.variables[k]
                    if v.ndim == 1 and len(v) == n:
                        vals = v[:]
                        if hasattr(v, 'units') and 'since' in str(v.units):
                            vals = [str(x) for x in netCDF4.num2date(vals, v.units, only_use_python_datetimes=True, only_use_cftime_datetimes=False)]
                        cols[short] = vals
                    elif v.ndim == 2 and v.dtype.kind in 'SU' and v.shape[0] == n:
                        cols[short] = [b''.join(x.compressed() if hasattr(x, 'compressed') else x).decode('utf-8', 'replace') for x in v[:]]
                for i in range(n):
                    yield {k: (c[i].decode() if isinstance(c[i], bytes) else str(c[i])) for k, c in cols.items()}
            finally:
                ds.close()


def parse_insitu(files, years):
    """→ {code: {'meta': {...}, 'days': {AAAAMMJJ: {'TN','TX','RR'}}}} ; TN/TX = le plus bas et le plus haut des relevés du jour (au moins 2)"""
    st, temps, rains = {}, {}, {}
    for r in insitu_records(files):
        q = _col(r, 'quality_flag')
        if q not in (None, '') and q.strip() in ('1', 'failed'):
            continue
        code = _col(r, 'primary_station_id', 'station_id', 'station_name')
        when = _col(r, 'report_timestamp', 'date_time', 'observation_time', 'time')
        var = (_col(r, 'observed_variable', 'variable') or '').lower()
        val = _col(r, 'observation_value', 'value')
        if not code or not when or val is None:
            continue
        try:
            x = float(val)
            d = datetime.date.fromisoformat(when.strip()[:10])
        except ValueError:
            continue
        if not (years[0] <= d.year <= years[1]):
            continue
        unit = (_col(r, 'units', 'unit') or '').lower()
        if code not in st:
            try:
                lat, lon = float(_col(r, 'latitude')), float(_col(r, 'longitude'))
            except (TypeError, ValueError):
                continue
            alt = _col(r, 'height_of_station_above_sea_level', 'station_elevation', 'altitude', 'elevation')
            st[code] = {'code': code, 'nom': _col(r, 'station_name') or code, 'lat': lat, 'lon': lon, 'alt': float(alt) if alt not in (None, '') and re.match(r'^-?[\d.]+$', alt) else None, 'pays': ''}
        key = d.year * 10000 + d.month * 100 + d.day
        if 'temperature' in var:
            c = x - 273.15 if (unit.startswith('k') or x > 150) else x
            if -60 < c < 60:
                temps.setdefault(code, {}).setdefault(key, []).append(c)
        elif 'precipitation' in var:
            mm = x * 1000 if unit in ('m', 'metre', 'meter') else x
            if 0 <= mm < 1000:
                rains.setdefault(code, {}).setdefault(key, []).append(mm)
    out = {}
    for code, meta in st.items():
        days = {}
        for key, xs in temps.get(code, {}).items():
            if len(xs) >= 2:
                days.setdefault(key, {}).update({'TN': int(round(min(xs) * 10)), 'TX': int(round(max(xs) * 10))})
        for key, xs in rains.get(code, {}).items():
            days.setdefault(key, {})['RR'] = int(round(sum(xs) * 10))
        if days:
            out[code] = {'meta': meta, 'days': days}
    return out


def build_insitu(out, years, fetcher, test=False, log=say):
    kind = 'plus-anciennes'
    dl = os.path.join(out, 'telechargements', kind)
    os.makedirs(dl, exist_ok=True)
    os.makedirs(os.path.join(out, 'travail'), exist_ok=True)
    w = Work(os.path.join(out, 'travail', f'{kind}.sqlite'), kind, INSITU['title'])
    y0, y1 = max(INSITU['first'], years[0]), min(INSITU['last'], years[1])
    if test:
        y0 = y1
    form = fetcher.form(INSITU['dataset']) if hasattr(fetcher, 'form') else None
    for y in range(y0, y1 + 1):
        step = f'annee-{y}'
        if w.done(step):
            continue
        req = dict(INSITU['req'])
        req.update({'year': str(y), 'month': [f'{m:02d}' for m in range(1, 13)], 'day': DAYS, 'area': list(INSITU['area'])})
        if form:  # la version la plus récente, et seulement les données libres (« open »)
            if 'version' in form and enum_of(form['version']):
                req['version'] = sorted(enum_of(form['version']))[-1]
            for k, prefs in INSITU['prefer'].items():
                allowed = enum_of(form.get(k)) if k in form else None
                if allowed:
                    pick = [p for p in prefs if p in allowed]
                    if not pick:
                        raise Stop(f'Copernicus : pas de choix « {"/".join(prefs)} » pour « {k} » ({", ".join(allowed)}) — vérifie la licence avant de fabriquer.')
                    req[k] = pick[:1]
        else:
            req['usage_restrictions'] = ['open']
        months = [list(range(1, 13))]
        got = []
        while months:
            ms = months.pop(0)
            label = f'{y}' if len(ms) == 12 else f'{y}-{ms[0]:02d}-{ms[-1]:02d}'
            if w.done(f'morceau-{label}'):
                got.append(os.path.join(dl, f'{kind}-{label}.zip'))
                continue
            target = os.path.join(dl, f'{kind}-{label}.zip')
            r = dict(req, month=[f'{m:02d}' for m in ms])
            if not os.path.exists(target):
                log(f'     {kind} {label}…')
                try:
                    fetcher.retrieve(INSITU['dataset'], r, target + '.part')
                    os.replace(target + '.part', target)
                except TooLarge:
                    if len(ms) == 1:
                        raise Stop(f'Copernicus refuse même un mois ({label}) : « Request too large ».')
                    log(f'     ↳ « trop gros » pour Copernicus : {label} est recoupé en deux')
                    months[:0] = [ms[:len(ms) // 2], ms[len(ms) // 2:]]
                    continue
                except Exception as e:  # noqa: BLE001
                    if NO_DATA.search(str(e)):
                        log(f'     {label} : rien chez Copernicus')
                        w.mark(f'morceau-{label}')
                        continue
                    raise
            got.append(target)
        files = []
        for t in got:
            if os.path.exists(t):
                files += unpack(t, t + '.d')
        n = 0
        for code, s in parse_insitu(files, (y, y)).items():
            sid = w.db.execute('SELECT id FROM stations WHERE source=? AND code=?', ('c3s-insitu', code)).fetchone()
            if sid:
                sid = sid[0]
            else:
                m = s['meta']
                sid = w.db.execute('INSERT INTO stations(source, code, nom, pays, lat, lon, alt) VALUES(?,?,?,?,?,?,?)', ('c3s-insitu', code, m['nom'], m['pays'], m['lat'], m['lon'], m['alt'])).lastrowid
            nd = F.days_in_year(y)
            d0 = datetime.date(y, 1, 1)
            cols = {c: [None] * nd for c in ('TN', 'TX', 'RR')}
            for key, v in s['days'].items():
                j = (datetime.date(key // 10000, key // 100 % 100, key % 100) - d0).days
                for c, x in v.items():
                    cols[c][j] = x
            w.db.execute('INSERT OR REPLACE INTO daily(station_id, annee, blob) VALUES(?,?,?)', (sid, y, F.encode([(c, cols[c]) for c in ('TN', 'TX', 'RR') if any(x is not None for x in cols[c])])))
            w.db.execute('UPDATE stations SET debut=MIN(COALESCE(debut, ?), ?), fin=MAX(COALESCE(fin, ?), ?) WHERE id=?', (y, y, y, y, sid))
            n += 1
        w.db.commit()
        w.mark(step)
        for t in got:
            shutil.rmtree(t + '.d', ignore_errors=True)
            if os.path.exists(t):
                os.remove(t)
        if n:
            log(f'   • {kind} {y} : {n} station{"s" if n > 1 else ""}')
    path = os.path.join(out, f'meteo-{kind}.sqlite')
    if os.path.exists(path):
        os.remove(path)
    db = F.open_db(path, kind, INSITU['title'])
    F.set_meta(db, countries='EUROPE', plus='1')
    F.add_sources(db, ['c3s-insitu'], datetime.date.today().year)
    for row in w.db.execute('SELECT id, source, code, nom, pays, lat, lon, alt, debut, fin FROM stations WHERE debut IS NOT NULL').fetchall():
        db.execute('INSERT INTO stations(id, source, code, nom, pays, lat, lon, alt, debut, fin) VALUES(?,?,?,?,?,?,?,?,?,?)', row)
        for y, blob in w.db.execute('SELECT annee, blob FROM daily WHERE station_id=?', (row[0],)):
            db.execute('INSERT INTO daily(station_id, annee, blob) VALUES(?,?,?)', (row[0], y, blob))
    db.commit()
    db.close()
    w.db.close()
    return finish_pack(path, out, kind, log)


# ═══════════════════════ Entrée (appelée par build-meteo.py) ═══════════════════════
def build(kind, out, years, offline=None, test=False, log=say):
    if kind == 'plus-eobs':
        raise Stop('E-OBS n’est pas fabriqué : sa licence le réserve à la recherche et à l’enseignement non commerciaux (pas de redistribution dans un pack public).')
    if kind not in KINDS:
        raise Stop(f'Complément inconnu : {kind}')
    try:
        import netCDF4  # noqa: F401
    except ImportError:
        raise Stop('Les compléments Copernicus ont besoin de la bibliothèque netCDF4 : tape « pip3 install netCDF4 cdsapi ».')
    server = 'cds' if kind == 'plus-anciennes' else SPECS[kind]['server']
    fetcher = Offline(offline) if offline else CDS(server)
    log(f'Complément Copernicus : {kind} ({(INSITU if kind == "plus-anciennes" else SPECS[kind])["title"]})')
    if kind == 'plus-anciennes':
        return build_insitu(out, years, fetcher, test, log)
    return GridBuilder(kind, out, years, fetcher, test, log).run()
