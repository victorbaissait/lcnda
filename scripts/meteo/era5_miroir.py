#!/usr/bin/env python3
"""ERA5 sans file d'attente : la copie libre du NCAR (centre national de recherche atmosphérique des États-Unis).

Ce sont les mêmes heures d'ERA5 qu'au « Climate Data Store » de Copernicus (0,25°, toutes les heures, depuis 1940), rangées en fichiers
NetCDF (un par variable et par mois ou demi-mois) sur un serveur ouvert, sans compte. Un fichier entier pèse environ 1 Go : on ne le
télécharge pas. HDF5 range chaque champ en petits carreaux comprimés, et seuls ceux qui couvrent la zone sont demandés (requêtes « Range »).

Éteint au départ : build-meteo.py … --era5-miroir. Conditions relues le 25 décembre 2026 (https://www.ucar.edu/terms-of-use/data) : licence
Creative Commons Attribution 4.0, avec la citation demandée par le NCAR (CITATION), en plus de la mention de Copernicus. La première fois,
deux mois d'une année de Copernicus sont relus ici et comparés (build-meteo.py, era5_temoin).

Dans la copie du NCAR :
- e5.oper.an.sfc (analyses) : VAR_2T, TCC (time, latitude, longitude), un fichier par mois ;
- e5.oper.fc.sfc.accumu et .minmax (prévisions) : LSP, CP, SF, VAR_10FG (forecast_initial_time, forecast_hour, latitude, longitude), deux fichiers par
  mois ; l'heure d'une valeur = heure de départ + forecast_hour (1 à 12), et la valeur couvre l'heure qui FINIT là, comme au CDS ;
- pluie totale (tp) = LSP (pluie des grandes masses d'air) + CP (averses), c'est la définition d'ERA5."""
import calendar
import collections
import datetime
import http.client
import io
import itertools
import multiprocessing
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from html import unescape

BASE = 'https://nsf-ncar-era5.s3.amazonaws.com'
CITATION = ('NSF NCAR Curated ECMWF Reanalysis 5 (ERA5) was accessed on {date} from https://registry.opendata.aws/nsf-ncar-era5. European Centre for Medium-Range '
            'Weather Forecasts. 2019, updated monthly. ERA5 Reanalysis (0.25 Degree Latitude-Longitude Grid). Research Data Archive at the National Center for '
            'Atmospheric Research, Computational and Information Systems Laboratory. https://doi.org/10.5065/BH6N-5N20')
UA = 'LCNDA-meteo/1.0 (open-source genealogy app; meteo data builder)'
AN, CUMUL, RAFALES, FIXE = 'e5.oper.an.sfc', 'e5.oper.fc.sfc.accumu', 'e5.oper.fc.sfc.minmax', 'e5.oper.invariant'
CHAMPS = {'t2m': [(AN, '128_167_2t')], 'fg': [(RAFALES, '128_049_10fg')], 'tp': [(CUMUL, '128_142_lsp'), (CUMUL, '128_143_cp')],
          'tcc': [(AN, '128_164_tcc')], 'sf': [(CUMUL, '128_144_sf')]}
PAS = 0.25
PETIT = 1 << 16  # les petites lectures (l'en-tête et les index du fichier) vont par blocs de 64 Ko gardés en mémoire


def mention():
    """la citation demandée par le NCAR, avec la date du jour, et la licence"""
    return CITATION.replace('{date}', datetime.date.today().isoformat()) + ' (CC BY 4.0)'


class Manque(Exception):
    """un mois qui n'est pas (encore) dans la copie du NCAR"""


def ouvre(url, entetes=None, methode=None, essais=7, dors=time.sleep):
    """la réponse entière d'une adresse ; une coupure ou un serveur occupé : on réessaie, en attendant de plus en plus"""
    for n in range(essais):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, **(entetes or {})}, method=methode)
            with urllib.request.urlopen(req, timeout=90) as r:
                corps = b'' if methode == 'HEAD' else r.read()
                return r.headers, corps
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 416) or n == essais - 1:
                raise
        except (OSError, http.client.HTTPException, EOFError, ValueError) as e:  # coupure, délai dépassé, réponse incomplète
            if n == essais - 1:
                raise ConnectionError(f'{type(e).__name__} : {url.rsplit("/", 1)[-1]}') from e
        dors(min(60, 2 ** n))


class ADistance(io.RawIOBase):
    """un fichier à distance que h5py lit comme un fichier ordinaire : chaque lecture devient une demande d'un morceau"""

    def __init__(self, url):
        super().__init__()
        self.url, self.pos, self.blocs, self.lus, self.fois = url, 0, collections.OrderedDict(), 0, 0
        self.taille = int(ouvre(url, methode='HEAD')[0]['Content-Length'])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, n, d=0):
        self.pos = n + (0 if d == 0 else self.pos if d == 1 else self.taille)
        return self.pos

    def _morceau(self, a, b):
        b = min(b, self.taille)
        if b <= a:
            return b''
        for _ in range(4):
            corps = ouvre(self.url, {'Range': f'bytes={a}-{b - 1}'})[1]
            self.lus, self.fois = self.lus + len(corps), self.fois + 1
            if len(corps) == b - a:
                return corps
        raise ConnectionError(f'morceau incomplet : {self.url.rsplit("/", 1)[-1]}')

    def _bloc(self, k):
        if k in self.blocs:
            self.blocs.move_to_end(k)
        else:
            self.blocs[k] = self._morceau(k * PETIT, (k + 1) * PETIT)
            if len(self.blocs) > 256:
                self.blocs.popitem(last=False)
        return self.blocs[k]

    def readinto(self, tampon):
        a, n = self.pos, min(len(tampon), max(0, self.taille - self.pos))
        if n > PETIT:
            corps = self._morceau(a, a + n)
        else:
            k0 = a // PETIT
            corps = b''.join(self._bloc(k) for k in range(k0, (a + max(n, 1) - 1) // PETIT + 1))[a - k0 * PETIT:][:n]
        tampon[:n] = corps
        self.pos += n
        return n


def liste(base, prefixe):
    """les noms des fichiers qui commencent par <prefixe> (la liste publique du serveur)"""
    noms, suite = [], ''
    while True:
        q = {'list-type': '2', 'prefix': prefixe, **({'continuation-token': suite} if suite else {})}
        xml = ouvre(f'{base}/?{urllib.parse.urlencode(q)}')[1].decode('utf-8', 'replace')
        noms += [unescape(x) for x in re.findall(r'<Key>([^<]+)</Key>', xml)]
        m = re.search(r'<NextContinuationToken>([^<]+)</NextContinuationToken>', xml)
        if not m:
            return sorted(noms)
        suite = unescape(m.group(1))


def indices(lats, lons):
    """la ligne et la colonne de chaque point dans la grille du NCAR (90° nord → sud, 0° → 359,75° vers l'est)"""
    return [int(round((90 - x) / PAS)) for x in lats], [int(round((x % 360) / PAS)) % 1440 for x in lons]


def _heures(ds):
    """les heures d'un axe du temps, en heures depuis le 1er janvier 1900"""
    import numpy as np
    u = ds.attrs.get('units', b'hours since 1900-01-01 00:00:00')
    u = u.decode() if isinstance(u, bytes) else str(u)
    m = re.match(r'hours since (\d{4})-(\d{1,2})-(\d{1,2})', u)
    if not m:
        raise ValueError(f'axe du temps inconnu : {u}')
    return np.asarray(ds[...], dtype='i8') + int((datetime.date(*map(int, m.groups())) - datetime.date(1900, 1, 1)).days) * 24


def _champ(f):
    """le champ d'un fichier : la seule variable qui a une latitude et une longitude (721 × 1440)"""
    import h5py
    for k, v in f.items():
        if isinstance(v, h5py.Dataset) and v.ndim >= 2 and v.shape[-2:] == (721, 1440):
            return v
    raise ValueError('champ introuvable : le rangement du NCAR a peut-être changé')


def _lit(v, temps, I, J):
    """un bout de champ (tranches du temps) aux points demandés : une seule lecture par groupe de colonnes voisines (l'ouest et l'est de Greenwich)"""
    import numpy as np
    I, J = np.asarray(I), np.asarray(J)
    a = None
    cols = np.unique(J)
    for grp in np.split(cols, np.nonzero(np.diff(cols) > 100)[0] + 1):
        j0, j1, i0, i1 = int(grp[0]), int(grp[-1]) + 1, int(I.min()), int(I.max()) + 1
        part = v[temps + (slice(i0, i1), slice(j0, j1))].astype('f4')
        part = part.reshape((-1,) + part.shape[-2:])
        if a is None:
            a = np.full((part.shape[0], len(I)), np.nan, dtype='f4')
        ici = (J >= j0) & (J < j1)
        a[:, ici] = part[:, I[ici] - i0, J[ici] - j0]
    a[(a > 1e19) | (a < -1e19)] = np.nan  # « pas de valeur » des fichiers du NCAR
    return a


def un_champ(base, dossier, code, y, m, I, J, dit=False):
    """toutes les heures d'un mois pour un champ : (heures du mois) × (points) ; NaN quand l'heure n'existe pas.
    <dit> : écrit ce que la lecture a coûté (le rangement des morceaux, les Mo, les demandes, les secondes)"""
    import h5py
    import numpy as np
    debut, cout, rang = time.time(), [0, 0], None
    nh = calendar.monthrange(y, m)[1] * 24
    t0 = (datetime.date(y, m, 1) - datetime.date(1900, 1, 1)).days * 24
    out = np.full((nh, len(I)), np.nan, dtype='f4')
    avant = (y - 1, 12) if m == 1 else (y, m - 1)
    # les 7 premières heures d'un mois sont dans la dernière prévision du mois d'avant
    noms = [n for yy, mm in ([(y, m)] if dossier == AN else [avant, (y, m)]) for n in liste(base, f'{dossier}/{yy}{mm:02d}/{dossier}.{code}.') if n.endswith('.nc')]
    if dossier != AN:
        fins = [n for n in noms if re.search(r'\.(\d{8})\d\d_(\d{8})\d\d\.nc$', n) and re.search(r'_(\d{8})\d\d\.nc$', n).group(1) >= f'{y}{m:02d}01']
        noms = fins or noms
    if not [n for n in noms if f'/{y}{m:02d}/' in n]:
        raise Manque(f'{code} {y}-{m:02d}')
    for n in noms:
        loin = ADistance(f'{base}/{urllib.parse.quote(n)}')
        with h5py.File(loin, 'r') as f:
            v = _champ(f)
            rang = (v.shape, v.chunks)
            if 'forecast_hour' in f:
                h = (_heures(f['forecast_initial_time'])[:, None] + np.asarray(f['forecast_hour'][...], dtype='i8')[None, :]) - t0
                utiles = np.nonzero(((h >= 0) & (h < nh)).any(axis=1))[0]
                if not len(utiles):
                    continue
                s = slice(int(utiles[0]), int(utiles[-1]) + 1)
                a, h = _lit(v, (s, slice(None)), I, J), h[s].reshape(-1)
            else:
                a, h = _lit(v, (slice(None),), I, J), (_heures(f['time']) - t0).reshape(-1)
            ok = (h >= 0) & (h < nh)
            out[h[ok]] = a[ok]
        cout = [cout[0] + loin.lus, cout[1] + loin.fois]
    if dit:
        print(f'       {code} {y}-{m:02d} : {len(noms)} fichier(s) {rang[0]}, morceaux {rang[1]}, {cout[0] / 1e6:.0f} Mo en {cout[1]} demandes, {time.time() - debut:.0f} s', flush=True)
    return out


def mois_par_mois(base, voulus, lats, lons, ouvriers=16, avance=4, dit=False, champs=None):
    """les mois voulus, dans l'ordre : (année, mois, {variable: heures × points}, None) ou (année, mois, None, pourquoi) quand un mois manque.
    Chaque champ est lu par un autre ouvrier ; les mois suivants sont déjà en route pendant qu'on range celui-ci.
    <champs> : seulement ceux-là (« sf » : la neige), sinon tous"""
    I, J = indices(lats, lons)
    with multiprocessing.get_context('spawn').Pool(ouvriers) as eq:
        reste, file = iter(voulus), collections.deque()

        def lance(n):
            for y, m in itertools.islice(reste, n):
                file.append((y, m, {k: [eq.apply_async(un_champ, (base, d, c, y, m, I, J, dit)) for d, c in L] for k, L in CHAMPS.items() if not champs or k in champs}))
        lance(avance)
        while file:
            y, m, R = file.popleft()
            lance(1)
            got, raison = {}, None
            for k, rs in R.items():
                for r in rs:
                    try:
                        a = r.get()
                        got[k] = a if k not in got else got[k] + a
                    except (Manque, ConnectionError, urllib.error.HTTPError) as e:
                        raison = raison or str(e)
            yield (y, m, None, raison) if raison else (y, m, got, None)


def terre_mer(nc, base, area, chemin):
    """la carte terre/mer et l'altitude de la grille, découpées à la zone [N, O, S, E], écrites comme celles de Copernicus (lsm, z)"""
    import h5py
    import numpy as np
    n, o, s, e = (float(x) for x in area)
    lats = [90 - PAS * i for i in range(721) if s - 1e-6 <= 90 - PAS * i <= n + 1e-6]
    lons = [-180 + PAS * j for j in range(1440) if o - 1e-6 <= -180 + PAS * j <= e + 1e-6]
    I, J = indices(lats, lons)
    ds = nc.Dataset(chemin + '.part', 'w')
    try:
        for d, L in (('latitude', lats), ('longitude', lons)):
            ds.createDimension(d, len(L))
            ds.createVariable(d, 'f8', (d,))[:] = L
        ds.createDimension('valid_time', 1)
        for nom, code in (('lsm', '128_172_lsm'), ('z', '128_129_z')):
            noms = [x for x in liste(base, f'{FIXE}/197901/{FIXE}.{code}.') if x.endswith('.nc')]
            if not noms:
                raise Manque(code)
            with h5py.File(ADistance(f'{base}/{urllib.parse.quote(noms[0])}'), 'r') as f:
                v = _champ(f)
                a = _lit(v, (slice(0, 1),) * (v.ndim - 2), np.repeat(I, len(J)), np.tile(J, len(I)))
            ds.createVariable(nom, 'f4', ('valid_time', 'latitude', 'longitude'))[:] = a.reshape(1, len(I), len(J))
    finally:
        ds.close()
    os.replace(chemin + '.part', chemin)
