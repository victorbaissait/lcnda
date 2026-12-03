#!/usr/bin/env python3
"""🌦 Les compléments Copernicus (scripts/meteo/meteo_plus.py), SANS Internet ni clé : de petits fichiers NetCDF / CSV
fabriqués ici au format des vrais jeux du CDS (ERA5-Land, UTCI, GloFAS, CERRA, relevés in situ), puis :
  - la réduction (un bloc par carreau et par an, colonnes SH/SF/TN/TX, UX/UN, QL), le décalage des cumuls (valeur de 0 h = la veille) ;
  - « Request too large » → le mois est recoupé en deux ; coupure → la reprise ne redemande pas ce qui est fini ;
  - le formulaire officiel relu (champ renommé « hyear » → « year », valeur changée) ;
  - le pack fini (.lcmeteo) relu par l'app (lib/meteo.php → $res['plus']), et le socle inchangé.

    python3 tests/test_meteo_plus.py
"""
import datetime
import importlib.util
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'meteo'))
import meteo_format as F  # noqa: E402
import meteo_plus as P  # noqa: E402

spec = importlib.util.spec_from_file_location('build_meteo', os.path.join(ROOT, 'scripts', 'meteo', 'build-meteo.py'))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
import netCDF4  # noqa: E402
import numpy as np  # noqa: E402

LATS = [43.7, 43.6]          # le Gers (Auch ≈ 43,65 N ; 0,59 E)
LONS = [0.5, 0.6, -2.0]      # -2,0 : en mer (valeurs vides) et hors des pays


def nc_grid(path, times, fields, lats=LATS, lons=LONS, tname='valid_time'):
    """fields : {nom: fonction(t, i_lat, i_lon) → valeur ou None}"""
    ds = netCDF4.Dataset(path, 'w')
    ds.createDimension(tname, len(times))
    ds.createDimension('latitude', len(lats))
    ds.createDimension('longitude', len(lons))
    tv = ds.createVariable(tname, 'i8', (tname,))
    tv.units = 'seconds since 1970-01-01'
    tv[:] = [int((t - datetime.datetime(1970, 1, 1)).total_seconds()) for t in times]
    ds.createVariable('latitude', 'f8', ('latitude',))[:] = lats
    ds.createVariable('longitude', 'f8', ('longitude',))[:] = lons
    for name, fn in fields.items():
        v = ds.createVariable(name, 'f4', (tname, 'latitude', 'longitude'), fill_value=np.float32(-9999))
        arr = np.full((len(times), len(lats), len(lons)), -9999, dtype='f4')
        for t in range(len(times)):
            for a in range(len(lats)):
                for b in range(len(lons)):
                    x = fn(times[t], a, b)
                    if x is not None:
                        arr[t, a, b] = x
        v[:] = arr
    ds.close()


def days_of(y, m):
    return [datetime.datetime(y, m, d) for d in range(1, P.month_days(y, m) + 1)]


def php_day(app_dir, lat, lon, date, detail=True):
    tmp = tempfile.mkdtemp(prefix='meteo-php-')
    php = ("define('APP_ROOT', %r); define('SHARED_DATA_DIR', %r); define('DATA_DIR', %r); require %r; function safe_int($v){return (int)$v;} require %r;"
           "echo json_encode(meteo_day(%r, %r, null, %r, null, ['detail' => %s]));") % (
        ROOT, tmp, tmp, os.path.join(ROOT, 'lib', 'calendars.php'), os.path.join(ROOT, 'lib', 'meteo.php'), lat, lon, date, 'true' if detail else 'false')
    try:
        out = subprocess.run(['php', '-r', php], env={**os.environ, 'LCNDA_METEO_DIR': app_dir}, capture_output=True, text=True, check=True).stdout
        return json.loads(out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


class Snow(unittest.TestCase):
    """plus-neige (ERA5-Land) : 1990 en entier, le 31 décembre arrivé avec janvier 1991, un mois trop gros recoupé, une coupure reprise"""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix='meteo-plus-neige-')
        cls.fx = os.path.join(cls.tmp, 'fx')
        os.makedirs(cls.fx)
        sea = lambda b: b == 2
        for y in (1990, 1991):
            ts = [datetime.datetime(y, 1, 1) + datetime.timedelta(days=k) for k in range(F.days_in_year(y))]
            # une année par demande. Neige au sol à 0 h : 10 cm + n° du jour en janvier ; neige tombée (valeur de 0 h = la veille) :
            # 1 mm d'eau le 15 janvier (→ rangé le 14), 2 mm le 1er janvier (→ le 31 décembre d'avant)
            nc_grid(os.path.join(cls.fx, f'plus-neige-neige-{y}.nc'), ts, {
                'sde': lambda t, a, b: None if sea(b) else (0.10 + t.day / 100 if t.month == 1 else 0.0),
                'sf': lambda t, a, b: None if sea(b) else (0.001 if (t.month, t.day) == (1, 15) else (0.002 if (t.month, t.day) == (1, 1) else 0.0))})
            for name, base in (('tmin', 270.15), ('tmax', 280.15)):
                if (y, name) == (1990, 'tmin'):  # « trop gros » : recoupé en deux (janvier–juin, juillet–décembre)
                    open(os.path.join(cls.fx, f'plus-neige-tmin-{y}.nc.trop-gros'), 'w').close()
                    for m0, m1 in ((1, 6), (7, 12)):
                        nc_grid(os.path.join(cls.fx, f'plus-neige-tmin-{y}-m{m0:02d}-{m1:02d}.nc'), [t for t in ts if m0 <= t.month <= m1],
                                {'t2m': lambda t, a, b, base=base: None if sea(b) else (base - 5 if t.month == 3 else base + a)})
                    continue
                nc_grid(os.path.join(cls.fx, f'plus-neige-{name}-{y}.nc'), ts, {'t2m': lambda t, a, b, base=base: None if sea(b) else base + a})
        cls.out = os.path.join(cls.tmp, 'out')

        class Cut(Exception):
            pass
        # 1re fois : coupure au 5e fichier ; 2e fois : la suite
        off = P.Offline(cls.fx)
        real = off.retrieve
        n = {'k': 0}

        def flaky(*a, **k):
            n['k'] += 1
            if n['k'] == 5:
                raise Cut('coupure')
            return real(*a, **k)
        off.retrieve = flaky
        try:
            P.GridBuilder('plus-neige', cls.out, (1990, 1990), off, log=lambda *a: None).run()
        except Cut:
            pass
        cls.asked_before = len(off.asked)
        off2 = P.Offline(cls.fx)
        cls.lc = P.GridBuilder('plus-neige', cls.out, (1990, 1990), off2, log=lambda *a: None).run()
        cls.asked_after = [x[2] for x in off2.asked]

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def test_pack(self):
        db = sqlite3.connect(os.path.join(self.out, 'meteo-plus-neige.sqlite'))
        meta = dict(db.execute('SELECT key, value FROM meta'))
        self.assertEqual((meta['kind'], meta['plus']), ('plus-neige', '1'))
        self.assertEqual([r[0] for r in db.execute('SELECT id FROM sources')], ['era5land'])
        self.assertEqual(db.execute('SELECT COUNT(*) FROM grid').fetchone()[0], 4, 'la mer et le hors-pays sont laissés')
        gid = db.execute('SELECT id FROM grid WHERE lat=43.6 AND lon=0.6').fetchone()[0]
        step, cols = F.decode(db.execute('SELECT blob FROM grid_daily WHERE grid_id=? AND annee=1990', (gid,)).fetchone()[0])
        self.assertEqual(sorted(cols), ['SF', 'SH', 'TN', 'TX'])
        self.assertEqual(len(cols['TN']), 365)
        self.assertEqual(cols['SH'][0:3], [11, 12, 13])          # 0,11 m → 11 cm
        self.assertEqual(cols['SF'][13], 1, 'tombé le 14 janvier (valeur de 0 h le 15)')
        self.assertEqual(cols['SF'][364], 2, 'le 31 décembre 1990 vient du 1er janvier 1991')
        self.assertEqual((cols['TN'][0], cols['TX'][0]), (-20, 80))   # 270,15 K + 1 → −2 °C ; 280,15 + 1 → 8 °C
        self.assertEqual(cols['TN'][59 + 20], -80, 'mars recoupé en deux : 265,15 K → −8 °C')
        self.assertEqual(db.execute('SELECT MIN(debut), MAX(fin) FROM grid').fetchone(), (1990, 1990))
        db.close()
        self.assertTrue(os.path.exists(self.lc))
        with open(self.lc, 'rb') as f:
            info = json.loads(f.read(4096)[9:].decode().strip())
        self.assertEqual((info['kind'], info['cells']), ('plus-neige', 4))
        self.assertEqual(os.listdir(os.path.join(self.out, 'telechargements', 'plus-neige')), [], 'les fichiers reçus sont effacés après réduction')

    def test_resume(self):
        self.assertEqual(self.asked_before, 4, 'coupé à la 5e demande')
        self.assertEqual(self.asked_after[0], 'plus-neige-tmax-1990.nc', 'ce qui était fini avant la coupure n’est pas redemandé')
        self.assertEqual(self.asked_after, ['plus-neige-tmax-1990.nc', 'plus-neige-neige-1991.nc', 'plus-neige-tmin-1991.nc', 'plus-neige-tmax-1991.nc'])

    def test_read_by_php(self):
        app = os.path.join(self.tmp, 'app')
        os.makedirs(app, exist_ok=True)
        # un tout petit socle : un carreau ERA5 (pour que la journée existe) + le complément
        sp = os.path.join(app, 'meteo-socle.sqlite')
        db = F.open_db(sp, 'socle', 'Socle')
        F.add_sources(db, ['era5'], 2025)
        db.execute("INSERT INTO grid(id, source, lat, lon, debut, fin, pas) VALUES(1, 'era5', 43.75, 0.5, 1990, 1990, 0.25)")
        db.execute('INSERT INTO grid_daily(grid_id, annee, blob) VALUES(1, 1990, ?)', (F.encode([('TN', [-10] * 365), ('TX', [50] * 365)]),))
        db.commit()
        db.close()
        shutil.copy(os.path.join(self.out, 'meteo-plus-neige.sqlite'), app)
        r = php_day(app, 43.62, 0.58, '1990-01-02')
        self.assertEqual(r['reliability'], 'estimated')
        self.assertEqual(r['day']['tn'], -1.0, 'la journée vient toujours du socle')
        p = r['plus']
        self.assertEqual(p['snow']['sh'], 12)
        self.assertEqual((p['fine']['source'], p['fine']['tn'], p['fine']['tx']), ('era5land', -2.0, 8.0))
        self.assertEqual(p['sources'][0]['id'], 'era5land')
        self.assertIn('cds.climate.copernicus.eu', p['sources'][0]['url'])
        self.assertNotIn('plus', php_day(app, 43.62, 0.58, '1990-01-02', detail=False), 'pas dans les pastilles')
        os.remove(os.path.join(app, 'meteo-plus-neige.sqlite'))
        self.assertNotIn('plus', php_day(app, 43.62, 0.58, '1990-01-02'), 'sans le pack : rien de plus')


class Others(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='meteo-plus-')
        self.fx = os.path.join(self.tmp, 'fx')
        os.makedirs(self.fx)
        self.out = os.path.join(self.tmp, 'out')

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_utci_zip_of_daily_files(self):
        """UTCI : un zip d'un fichier par jour (24 heures) → le plus chaud et le plus froid de la journée"""
        zp = os.path.join(self.fx, 'plus-ressenti-utci-2003-01.nc')
        with zipfile.ZipFile(zp, 'w') as z:
            for d in range(1, 32):
                f = os.path.join(self.tmp, f'ECMWF_utci_200301{d:02d}_v1.1_con.nc')
                nc_grid(f, [datetime.datetime(2003, 1, d, h) for h in range(24)], {'utci': lambda t, a, b: 273.15 + t.hour - 5 + (30 if t.day == 2 else 0)}, tname='time')
                z.write(f, os.path.basename(f))
        lc = P.GridBuilder('plus-ressenti', self.out, (2003, 2003), P.Offline(self.fx), test=True, log=lambda *a: None).run()
        db = sqlite3.connect(os.path.join(self.out, 'meteo-plus-ressenti.sqlite'))
        cols = F.decode(db.execute('SELECT blob FROM grid_daily LIMIT 1').fetchone()[0])[1]
        self.assertEqual((cols['UX'][0], cols['UN'][0]), (180, -50))
        self.assertEqual(cols['UX'][1], 480)
        self.assertEqual(db.execute('SELECT COUNT(*) FROM grid').fetchone()[0], 6, 'UTCI a des valeurs en mer : tous les points des pays')
        db.close()
        self.assertTrue(lc.endswith('meteo-pack-plus-ressenti.lcmeteo'))

    def test_glofas_big_rivers_only(self):
        """GloFAS : seuls les carreaux des grandes rivières restent (débit moyen ≥ 10 m³/s), seuils de crue calculés"""
        for y in (1980, 1981):
            ts = [datetime.datetime(y, 1, 1) + datetime.timedelta(days=k) for k in range(F.days_in_year(y))]
            nc_grid(os.path.join(self.fx, f'plus-rivieres-debit-{y}.nc'), ts,
                    {'dis24': lambda t, a, b: None if b == 2 else (300.0 * (5 if (t.year, t.month, t.day) == (1980, 2, 10) else 1) if (a, b) == (0, 0) else 4.0)})
        P.GridBuilder('plus-rivieres', self.out, (1980, 1980), P.Offline(self.fx), log=lambda *a: None).run()
        db = sqlite3.connect(os.path.join(self.out, 'meteo-plus-rivieres.sqlite'))
        self.assertEqual(db.execute('SELECT COUNT(*) FROM grid').fetchone()[0], 1)
        mean, p99 = db.execute('SELECT moyenne, p99 FROM riviere').fetchone()
        self.assertAlmostEqual(mean, 300 + 1200 / 366, delta=1)
        q = [round(10 ** (x / 1000)) for x in F.decode(db.execute('SELECT blob FROM grid_daily').fetchone()[0])[1]['QL']]
        self.assertEqual(q[39], 1500, 'valeur du 10 février à 0 h → le 9 février')
        db.close()
        app = os.path.join(self.tmp, 'app')
        os.makedirs(app)
        shutil.copy(os.path.join(self.out, 'meteo-plus-rivieres.sqlite'), app)
        sp = os.path.join(app, 'meteo-socle.sqlite')
        db = F.open_db(sp, 'socle', 'Socle')
        db.execute("INSERT INTO grid(id, source, lat, lon, debut, fin, pas) VALUES(1, 'era5', 43.75, 0.5, 1980, 1980, 0.25)")
        db.execute('INSERT INTO grid_daily(grid_id, annee, blob) VALUES(1, 1980, ?)', (F.encode([('TN', [0] * 366), ('TX', [50] * 366)]),))
        db.commit()
        db.close()
        r = php_day(app, 43.68, 0.52, '1980-02-09')['plus']
        self.assertEqual(round(r['river']['q']), 1500)
        self.assertGreaterEqual(r['river']['q'], r['river']['p99'])
        self.assertEqual(r['sources'][0]['id'], 'glofas')

    def test_form_adapts_request(self):
        """le formulaire officiel : « year » devenu « hyear », « version_4_0 » devenu « version_4_1 », un champ disparu"""
        form = {'hyear': {'schema': {'type': 'array', 'items': {'type': 'string'}}}, 'month': {}, 'day': {},
                'system_version': {'schema': {'type': 'array', 'items': {'type': 'string', 'enum': ['version_3_1', 'version_4_1']}}},
                'variable': {'schema': {'type': 'array', 'items': {'enum': ['river_discharge_in_the_last_24_hours', 'runoff_water_equivalent']}}}}
        logs = []
        r = P.adapt(form, {'year': ['1990'], 'month': ['01'], 'day': ['01'], 'system_version': ['version_4_0'], 'variable': ['river_discharge_in_the_last_24_hours'], 'area': [1, 2, 3, 4]},
                    {'system_version': 'version_4'}, log=logs.append)
        self.assertEqual(r, {'hyear': ['1990'], 'month': ['01'], 'day': ['01'], 'system_version': ['version_4_1'], 'variable': ['river_discharge_in_the_last_24_hours']})
        self.assertEqual(len(logs), 3)
        with self.assertRaises(P.Stop):
            P.adapt(form, {'variable': ['snow_depth']})

    def test_cerra_lambert_grid_land_only(self):
        """CERRA : grille de Lambert (latitudes/longitudes en 2 dimensions, 0–360), 3 heures, carte terre/mer"""
        def lam(path, times, fields, tname='time'):
            ds = netCDF4.Dataset(path, 'w')
            ds.createDimension(tname, len(times)); ds.createDimension('y', 2); ds.createDimension('x', 2)
            tv = ds.createVariable(tname, 'f8', (tname,)); tv.units = 'hours since 1985-01-01 00:00'
            tv[:] = [(t - datetime.datetime(1985, 1, 1)).total_seconds() / 3600 for t in times]
            ds.createVariable('latitude', 'f8', ('y', 'x'))[:] = [[43.60, 43.61], [43.65, 43.66]]
            ds.createVariable('longitude', 'f8', ('y', 'x'))[:] = [[0.50, 0.56], [0.51, 350.0]]  # 350 = −10 : hors des pays
            for name, fn in fields.items():
                v = ds.createVariable(name, 'f4', (tname, 'y', 'x'))
                v[:] = np.array([[[fn(t, a, b) for b in range(2)] for a in range(2)] for t in times], dtype='f4')
            ds.close()
        lam(os.path.join(self.out + '-fixe.nc'), [datetime.datetime(2000, 1, 1)], {'lsm': lambda t, a, b: 0.0 if (a, b) == (0, 1) else 1.0, 'orog': lambda t, a, b: 150.0})
        os.makedirs(os.path.join(self.out, 'travail'))
        shutil.move(self.out + '-fixe.nc', os.path.join(self.out, 'travail', 'plus-cerra-fixe.nc'))
        ts = [datetime.datetime(1985, 1, d, h) for d in range(1, 32) for h in range(0, 24, 3)]
        lam(os.path.join(self.fx, 'plus-cerra-t2m-1985-01.nc'), ts, {'t2m': lambda t, a, b: 273.15 + (t.hour - 9) / 3})
        P.GridBuilder('plus-cerra', self.out, (1985, 1985), P.Offline(self.fx), test=True, log=lambda *a: None).run()
        db = sqlite3.connect(os.path.join(self.out, 'meteo-plus-cerra.sqlite'))
        self.assertEqual(db.execute('SELECT COUNT(*) FROM grid').fetchone()[0], 2, 'la mer et le point hors pays sont laissés')
        self.assertEqual(db.execute('SELECT DISTINCT alt FROM grid').fetchall(), [(150.0,)])
        cols = F.decode(db.execute('SELECT blob FROM grid_daily LIMIT 1').fetchone()[0])[1]
        self.assertEqual((cols['TN'][0], cols['TX'][0]), (-30, 40))
        db.close()

    def test_insitu_before_1836(self):
        """relevés in situ (CSV « CDM-lite » dans un zip) : 3 relevés par jour → min./max. ; une station lue par l'app en 1780"""
        rows = ['station_name,primary_station_id,report_timestamp,latitude|station_configuration,longitude|station_configuration,height_of_station_above_sea_level,observed_variable,observation_value,units,quality_flag']
        for d in range(1, 32):
            for h, k in ((7, 270.15), (14, 278.15), (21, 273.15)):
                rows.append(f'PARIS (OBSERVATOIRE),FR-PARIS-1,1780-01-{d:02d} {h:02d}:00:00+00,48.836,2.336,75,air_temperature,{k},K,0')
            rows.append(f'PARIS (OBSERVATOIRE),FR-PARIS-1,1780-01-{d:02d} 07:00:00+00,48.836,2.336,75,accumulated_precipitation,2.5,mm,0')
        rows.append('GENEVE,CH-GE-1,1780-01-01 07:00:00+00,46.2,6.15,405,air_temperature,999,K,1')  # refusé (contrôle qualité)
        with zipfile.ZipFile(os.path.join(self.fx, 'plus-anciennes-1780.zip'), 'w') as z:
            z.writestr('data_1780.csv', '\n'.join(['# commentaire'] + rows))
        lc = P.build_insitu(self.out, (1780, 1780), P.Offline(self.fx), log=lambda *a: None)
        db = sqlite3.connect(os.path.join(self.out, 'meteo-plus-anciennes.sqlite'))
        self.assertEqual(db.execute('SELECT nom, debut, fin FROM stations').fetchall(), [('PARIS (OBSERVATOIRE)', 1780, 1780)])
        cols = F.decode(db.execute('SELECT blob FROM daily').fetchone()[0])[1]
        self.assertEqual((cols['TN'][0], cols['TX'][0], cols['RR'][0]), (-30, 50, 25))
        db.close()
        app = os.path.join(self.tmp, 'app')
        os.makedirs(app)
        shutil.copy(os.path.join(self.out, 'meteo-plus-anciennes.sqlite'), app)
        r = php_day(app, 48.85, 2.35, '1780-01-05')
        self.assertEqual((r['reliability'], r['day']['tn'], r['station']['short'], r['sources'][0]['id']), ('measured', -3.0, 'PARIS (OBSERVATOIRE)', 'c3s-insitu'))
        self.assertTrue(lc.endswith('meteo-pack-plus-anciennes.lcmeteo'))

    def test_eobs_refused_and_cli(self):
        with self.assertRaises(P.Stop):
            P.build('plus-eobs', self.out, (1990, 1990))
        # la ligne de commande : un complément sans clé Copernicus → arrêt propre (code 2), rien d'autre de fabriqué
        old = {k: os.environ.get(k) for k in ('CDSAPI_RC', 'CDSAPI_KEY', 'CDSAPI_URL')}
        os.environ.update({'CDSAPI_RC': os.path.join(self.tmp, 'pas-de-cle'), 'CDSAPI_KEY': ''})
        try:
            code = B.main(['plus-ressenti', '--test', '--dossier', self.out])
        finally:
            for k, v in old.items():
                os.environ.pop(k, None) if v is None else os.environ.__setitem__(k, v)
        self.assertEqual(code, 2)
        self.assertFalse(os.path.exists(os.path.join(self.out, 'travail', 'stations.sqlite')), 'le travail du socle n’est pas touché')


class FakeConstraints:
    """l'API des contraintes d'un faux EWDS (cems-glofas-historical) : les combinaisons valables, comme la table du serveur"""
    VALID = [dict(system_version='version_4_0', hydrological_model='lisflood', product_type='consolidated',
                  variable='average_river_discharge_in_the_last_24_hours'),
             dict(system_version='version_3_1', hydrological_model='htessel_lisflood', product_type='consolidated',
                  variable='river_discharge_in_the_last_24_hours')]
    YEARS = [str(y) for y in range(1979, 2026)]
    MONTHS = P.MONTH_NAMES
    DAYS = [f'{d:02d}' for d in range(1, 32)]

    def __init__(self):
        self.calls = []

    def apply_constraints(self, dataset, sel):
        self.calls.append(dict(sel))
        rows = [r for r in self.VALID if all(k not in sel or r[k] in [str(x) for x in (sel[k] if isinstance(sel[k], list) else [sel[k]])] for k in r)]
        out = {k: sorted({r[k] for r in rows}) for k in self.VALID[0]}
        if rows:
            out.update(year=self.YEARS, month=self.MONTHS, day=self.DAYS)
        return out


class FakeLegacy:
    """cdsapi : refuse une demande hors des combinaisons (400 « invalid request »), sinon écrit un fichier"""

    def __init__(self, cons):
        self.client, self.asked = cons, []

    def retrieve(self, dataset, req, target):
        self.asked.append(dict(req))
        row = {k: req[k][0] if isinstance(req[k], list) else req[k] for k in FakeConstraints.VALID[0]}
        if row not in FakeConstraints.VALID or not set(req['month']) <= set(FakeConstraints.MONTHS):
            raise Exception('400 Client Error: Bad Request for url: https://ewds.climate.copernicus.eu/api/retrieve/v1/processes/cems-glofas-historical/execution\n'
                            'invalid request\nRequest has not produced a valid combination of values, please check your selection.\n' + repr(req))
        with open(target, 'w') as f:
            f.write('ok')


class Constraints(unittest.TestCase):
    """« Request has not produced a valid combination of values » (le run plus-rivieres) : le vrai motif est écrit, puis la
    demande est réparée avec l'API officielle des contraintes, sans appeler Copernicus ici"""

    def cds(self):
        c = P.CDS.__new__(P.CDS)
        cons = FakeConstraints()
        c.client, c.url, c.key, c.forms, c.fixed, c.variant = FakeLegacy(cons), P.EWDS_URL, 'x', {'cems-glofas-historical': None}, {}, {}
        c.known, c.alts, c.limit, c.first_answer = {}, {}, {}, {}
        return c, cons

    def test_fit_values(self):
        self.assertEqual(P.fit_values('hmonth', ['01', '02'], P.MONTH_NAMES), ['january', 'february'])
        self.assertEqual(P.fit_values('hday', ['29', '30', '31'], ['28', '29']), ['29'])
        self.assertIsNone(P.fit_values('hyear', ['1975'], ['1979', '1980']))
        self.assertEqual(P.fit_values('variable', ['river_discharge_in_the_last_24_hours'], ['average_river_discharge_in_the_last_24_hours', 'snow_melt'],
                                      {'variable': 'discharge'}), ['average_river_discharge_in_the_last_24_hours'])

    def test_glofas_request_repaired(self):
        c, cons = self.cds()
        req = dict(P.SPECS['plus-rivieres']['requests'][0]['req'])
        req.update(year=['1979'], month=[f'{m:02d}' for m in range(1, 13)], day=[f'{d:02d}' for d in range(1, 32)], area=list(P.SPECS['plus-rivieres']['area']))
        said = []
        real = P.say
        P.say = lambda *a: said.append(' '.join(map(str, a)))
        try:
            c.retrieve('cems-glofas-historical', req, os.devnull, P.SPECS['plus-rivieres']['requests'][0].get('hint'))
        finally:
            P.say = real
        good = c.client.asked[-1]
        self.assertEqual(good['variable'], ['average_river_discharge_in_the_last_24_hours'])
        self.assertEqual(good['month'][:2], ['january', 'february'])
        self.assertEqual((good['area'], good['data_format'], good['download_format']), (req['area'], 'netcdf', 'unarchived'), 'forme et zone gardées')
        self.assertIn('valid combination', '\n'.join(said), 'le motif de Copernicus est écrit')
        self.assertNotIn('area', set().union(*cons.calls), 'la zone et le format ne passent pas par les contraintes')
        # la demande suivante part tout de suite avec les champs réparés
        n = len(c.client.asked)
        c.retrieve('cems-glofas-historical', dict(req, month=['03']), os.devnull, None)
        self.assertEqual(c.client.asked[-1]['month'], ['march'])
        self.assertEqual(len(c.client.asked), n + 1)

    def glofas_req(self):
        spec = P.SPECS['plus-rivieres']['requests'][0]
        req = dict(spec['req'])
        req.update(year=['1979'], month=[f'{m:02d}' for m in range(1, 13)], day=[f'{d:02d}' for d in range(1, 32)], area=list(P.SPECS['plus-rivieres']['area']))
        return spec, req

    def capture(self, fn):
        said, real = [], P.say
        P.say = lambda *a: said.append(' '.join(map(str, a)))
        try:
            fn()
        finally:
            P.say = real
        return '\n'.join(said)

    def test_hdate_gone(self):
        spec, _ = self.glofas_req()
        self.assertNotIn('hdate', spec, 'le formulaire EWDS dit year/month/day')
        self.assertIn(('dates', 'h'), spec['variants'], 'hyear/hmonth/hday reste un essai de secours')

    def test_constraints_allowing_everything_then_variants(self):
        """le run 46980161969 : l'API des contraintes ne trouve rien à redire, Copernicus refuse quand même → ce qu'elle a
        répondu est écrit, puis les autres formes sont essayées une à une ; la bonne (ici GRIB2) est gardée"""
        c, cons = self.cds()

        class OnlyGrib(FakeLegacy):
            def retrieve(self, dataset, req, target):
                if req.get('data_format') != 'grib2':
                    self.asked.append(dict(req))
                    raise Exception('400 Client Error: Bad Request for url: https://ewds/execution\ninvalid request\n'
                                    'Request has not produced a valid combination of values, please check your selection.')
                super().retrieve(dataset, req, target)
        c.client = OnlyGrib(cons)
        spec, req = self.glofas_req()
        log = self.capture(lambda: c.retrieve('cems-glofas-historical', req, os.devnull, spec['hint'], spec['variants']))
        self.assertIn('permis = version_3_1, version_4_0', log, 'les valeurs permises par l’API des contraintes sont écrites')
        self.assertIn('« data_format » sans contrainte', log)
        self.assertIn('essai : « data_format » = grib2', log)
        self.assertIn('accepté', log)
        self.assertEqual(c.client.asked[-1]['data_format'], 'grib2')
        self.assertEqual(c.variant['cems-glofas-historical'], ('data_format', 'grib2'))
        n = len(c.client.asked)
        c.retrieve('cems-glofas-historical', dict(req, year=['1980']), os.devnull, spec['hint'], spec['variants'])
        self.assertEqual(len(c.client.asked), n + 1, 'l’année suivante part directement en GRIB2')

    def test_constraints_restrict_format(self):
        """l'API des contraintes dit « grib2 » seulement pour version_4_0 : la réparation passe au GRIB2 (le formulaire,
        lui, liste aussi « netcdf » pour d'autres versions)"""
        c, cons = self.cds()
        real = cons.apply_constraints
        cons.apply_constraints = lambda ds, sel: dict(real(ds, sel), data_format=['grib2'])

        class OnlyGrib(FakeLegacy):
            def retrieve(self, dataset, req, target):
                if req.get('data_format') != 'grib2':
                    self.asked.append(dict(req))
                    raise Exception('400 Client Error: Bad Request\ninvalid request\nRequest has not produced a valid combination of values')
                super().retrieve(dataset, req, target)
        c.client = OnlyGrib(cons)
        spec, req = self.glofas_req()
        log = self.capture(lambda: c.retrieve('cems-glofas-historical', req, os.devnull, spec['hint'], spec['variants']))
        self.assertIn('« data_format » = netcdf → grib2', log)
        self.assertEqual(c.client.asked[-1]['data_format'], 'grib2')
        self.assertNotIn('essai :', log, 'réparé sans les essais de secours')

    @unittest.skipUnless(importlib.util.find_spec('cfgrib') and importlib.util.find_spec('eccodes'), 'cfgrib et eccodes manquent')
    def test_grib_converted(self):
        """GloFAS reçu en GRIB2 → NetCDF (valid_time, latitude, longitude) lu par la même réduction"""
        import eccodes
        tmp = tempfile.mkdtemp(prefix='meteo-grib-')
        try:
            path = os.path.join(tmp, 'g.grib')
            with open(path, 'wb') as f:
                for d in (1, 2):
                    h = eccodes.codes_grib_new_from_samples('regular_ll_sfc_grib2')
                    for k, v in (('Ni', 3), ('Nj', 2), ('latitudeOfFirstGridPointInDegrees', 43.7), ('latitudeOfLastGridPointInDegrees', 43.6),
                                 ('longitudeOfFirstGridPointInDegrees', 0.5), ('longitudeOfLastGridPointInDegrees', 0.6),
                                 ('iDirectionIncrementInDegrees', 0.05), ('jDirectionIncrementInDegrees', 0.1), ('dataDate', 19790100 + d), ('dataTime', 0)):
                        eccodes.codes_set(h, k, v)
                    eccodes.codes_set_values(h, [float(d)] * 6)
                    eccodes.codes_write(h, f)
                    eccodes.codes_release(h)
            files = P.unpack(path, path + '.d')
            self.assertTrue(files[0].endswith('.nc'))
            ds = netCDF4.Dataset(files[0])
            try:
                times = P.nc_times(ds, netCDF4)
                self.assertEqual([t.day for t in times], [1, 2])
                v = P.nc_find(ds, ('dis24', 'avg_dis24'))
                self.assertEqual(float(v[1].max()), 2.0)
            finally:
                ds.close()
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_error_text(self):
        e = Exception('400 Client Error: Bad Request for url: https://x/execution\ninvalid request\nRequest has not produced a valid combination of values')
        self.assertEqual(P.error_text(e), 'invalid request — Request has not produced a valid combination of values')



class FakeEWDS:
    """un faux EWDS réglable : l'API des contraintes (rows : la table du serveur, comme dans le run 46984173562 — tout est
    « permis ») et le dépôt, qui accepte ou refuse selon accept(req) ; submit/delete pour les essais déposés puis effacés"""
    ROW = dict(system_version='version_4_0', hydrological_model='lisflood', product_type='consolidated',
               variable='average_river_discharge_in_the_last_24_hours')

    def __init__(self, accept, rows=None):
        self.accept, self.rows = accept, rows or [dict(self.ROW), dict(self.ROW, system_version='version_5_0'), dict(self.ROW, product_type='intermediate')]
        self.client = self
        self.asked, self.probes, self.deleted = [], [], []

    def apply_constraints(self, dataset, sel):
        def ok(r):
            return all(k not in sel or str(r[k]) in [str(x) for x in (sel[k] if isinstance(sel[k], list) else [sel[k]])] for k in r)
        rows = [r for r in self.rows if ok(r)]
        keys = sorted({k for r in self.rows for k in r})
        out = {k: sorted({str(r[k]) for r in rows if k in r}) for k in keys}
        out.update(year=[str(y) for y in range(1979, 2027)], month=[f'{m:02d}' for m in range(1, 13)], day=[f'{d:02d}' for d in range(1, 32)],
                   data_format=['grib2', 'netcdf'], download_format=['unarchived', 'zip'], area=[])
        return out

    def refuse(self, req):
        raise Exception('400 Client Error: Bad Request for url: https://ewds/execution\ninvalid request\n'
                        'Request has not produced a valid combination of values, please check your selection.\n' + repr(req))

    def retrieve(self, dataset, req, target):
        self.asked.append(dict(req))
        if not self.accept(req):
            self.refuse(req)
        with open(target, 'w') as f:
            f.write('ok')

    def submit(self, dataset, req):
        self.probes.append(dict(req))
        if not self.accept(req):
            self.refuse(req)
        return type('R', (), {'request_id': f'p{len(self.probes)}'})()

    def delete(self, *ids):
        self.deleted += ids


class Fallbacks(unittest.TestCase):
    """run 46984173562 : les contraintes disent tout « permis », les 12 formes connues sont refusées. Les essais suivants"""

    def cds(self, server):
        c = P.CDS.__new__(P.CDS)
        c.client, c.url, c.key, c.forms, c.fixed, c.variant = server, P.EWDS_URL, 'x', {'cems-glofas-historical': None}, {}, {}
        c.known, c.alts, c.limit, c.first_answer = {}, {}, {}, {}
        return c

    def req(self, year=1979, months=range(1, 13)):
        spec = P.SPECS['plus-rivieres']['requests'][0]
        r = dict(spec['req'], variable=['average_river_discharge_in_the_last_24_hours'])
        r.update(year=[str(year)], month=[f'{m:02d}' for m in months], day=[f'{d:02d}' for d in range(1, 32)], area=list(P.SPECS['plus-rivieres']['area']))
        return spec, r

    def go(self, c, req, spec):
        said, real = [], P.say
        P.say = lambda *a: said.append(' '.join(map(str, a)))
        try:
            c.retrieve('cems-glofas-historical', req, os.devnull, spec['hint'], spec['variants'])
        finally:
            P.say = real
        return '\n'.join(said)

    def test_missing_timespan(self):
        """« timespan » : connu de l'API des contraintes, absent de notre demande → ajouté (la valeur qui va avec l'année)"""
        rows = [dict(FakeEWDS.ROW, timespan='1979_2000'), dict(FakeEWDS.ROW, timespan='2001_2025')]
        srv = FakeEWDS(lambda r: r.get('timespan') == (['1979_2000'] if r['year'] == ['1979'] else ['2001_2025']), rows)
        c = self.cds(srv)
        spec, req = self.req()
        log = self.go(c, req, spec)
        self.assertIn('« timespan » manquait à notre demande ; permis = 1979_2000, 2001_2025 → 1979_2000', log)
        self.assertEqual(srv.asked[-1]['timespan'], ['1979_2000'])
        n = len(srv.asked)
        self.go(c, self.req(2005)[1], spec)
        self.assertEqual((len(srv.asked), srv.asked[-1]['timespan']), (n + 1, ['2001_2025']), 'l’année suivante part tout de suite avec la bonne période')

    def test_one_month_only(self):
        """un seul mois accepté (essai déposé puis effacé) → « trop gros » : la demande est recoupée, et la limite retenue"""
        srv = FakeEWDS(lambda r: len(r['month']) == 1)
        c = self.cds(srv)
        spec, req = self.req()
        with self.assertRaises(P.TooLarge):
            self.go(c, req, spec)
        self.assertEqual(c.limit['cems-glofas-historical'], 'mois')
        self.assertTrue(srv.deleted, 'l’essai est effacé chez Copernicus')
        n = len(srv.asked)
        with self.assertRaises(P.TooLarge):
            self.go(c, self.req(months=range(1, 7))[1], spec)
        self.assertEqual(len(srv.asked), n, 'six mois : recoupé sans redemander')
        self.go(c, self.req(months=[3])[1], spec)
        self.assertEqual(srv.asked[-1]['month'], ['03'])

    def test_area_aligned(self):
        """Copernicus accepte sans zone mais pas notre zone → la zone alignée sur les centres des mailles (±0,025°)"""
        good = [51.625, -5.525, 41.175, 10.625]
        srv = FakeEWDS(lambda r: 'area' not in r or [float(x) for x in r['area']] == good)
        c = self.cds(srv)
        spec, req = self.req()
        log = self.go(c, req, spec)
        self.assertIn('sans « area » (déposé puis effacé) ↳ accepté', log)
        self.assertEqual(srv.asked[-1]['area'], good)
        self.assertTrue(all('area' in r for r in srv.asked), 'jamais de téléchargement sans zone (la planète entière)')

    def test_latest_version(self):
        """la version la plus récente listée par les contraintes (version_5_0)"""
        srv = FakeEWDS(lambda r: r['system_version'] == ['version_5_0'])
        c = self.cds(srv)
        spec, req = self.req()
        log = self.go(c, req, spec)
        self.assertIn("essai : « system_version » = ['version_5_0']", log)
        self.assertEqual(c.variant['cems-glofas-historical'], ('system_version', ['version_5_0']))

    def test_all_refused_clean_stop(self):
        srv = FakeEWDS(lambda r: False)
        c = self.cds(srv)
        spec, req = self.req()
        with self.assertRaises(P.AllRefused):
            self.go(c, req, spec)
        self.assertTrue(any(r['product_type'] == ['intermediate'] for r in srv.asked), '« intermediate » essayé')

        class Refuses:
            def retrieve(self, *a, **k):
                raise P.AllRefused('Copernicus refuse toutes les formes de demande (cems-glofas-historical) : invalid request')
        tmp = tempfile.mkdtemp(prefix='meteo-glofas-')
        try:
            with self.assertRaises(P.Stop) as cm:
                P.GridBuilder('plus-rivieres', tmp, (1980, 1980), Refuses(), log=lambda *a: None).run()
            self.assertTrue(str(cm.exception).startswith('Débit des rivières : Copernicus refuse toutes les formes de demande ; pack non fabriqué'))
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_choose_extra_and_snap(self):
        self.assertEqual(P.choose_extra('timespan', ['1979_2000', '2001_2025'], [1985])[0], '1979_2000')
        self.assertEqual(P.choose_extra('leadtime_hour', ['6', '24', '48'], [1985])[0], '24')
        self.assertEqual(P.choose_extra('foo', ['only'], [1985]), ('only', []))
        self.assertEqual(P.snap_areas([51.6, -5.5, 41.2, 10.6]), [[51.625, -5.525, 41.175, 10.625], [52.0, -6.0, 41.0, 11.0]])


class QRemote:
    def __init__(self, srv, rid, dataset, req, states):
        self.srv, self.request_id, self.dataset, self.request, self.states = srv, rid, dataset, dict(req), list(states)

    @property
    def status(self):
        return self.states.pop(0) if len(self.states) > 1 else self.states[0]

    @property
    def results_ready(self):
        s = self.states[0]
        if s == 'rejected':
            raise Exception('400 Client Error: Bad Request for url: https://ewds/jobs/x/results\nThe job has been rejected\n'
                            'Maximum number queued requests for this dataset has been reached. Please configure your scripts to request data sequentially')
        return s == 'successful'

    def download(self, target):
        self.srv.downloads.append(self.request_id)
        with open(target, 'w') as f:
            f.write('ok')

    def delete(self):
        self.srv.deleted.append(self.request_id)


class QueueEWDS:
    """un faux client ecmwf.datastores avec une file : les `full` premiers dépôts sont rejetés (« file pleine »), puis la
    demande passe « accepted » → « running » → « successful » ; get_jobs liste les demandes en file"""

    def __init__(self, full=0, full_at_submit=0):
        self.client = self
        self.remotes, self.submitted, self.downloads, self.deleted = {}, [], [], []
        self.full, self.full_at_submit = full, full_at_submit

    def submit(self, dataset, req):
        if self.full_at_submit:
            self.full_at_submit -= 1
            raise Exception('403 Client Error\nMaximum number queued requests for this dataset has been reached.')
        self.submitted.append(dict(req))
        rid = f'j{len(self.remotes)}'
        states = ['rejected'] if self.full > 0 else ['accepted', 'accepted', 'running', 'successful']
        self.full -= 1
        self.remotes[rid] = QRemote(self, rid, dataset, req, states)
        return self.remotes[rid]

    def orphan(self, dataset, req, states=('accepted', 'running', 'successful')):
        rid = f'o{len(self.remotes)}'
        self.remotes[rid] = QRemote(self, rid, dataset, req, states)
        return rid

    def get_remote(self, rid):
        return self.remotes[rid]

    def get_jobs(self, limit=None, sortby=None, status=None):
        jobs = [{'jobID': k, 'processID': r.dataset, 'status': r.states[0]} for k, r in self.remotes.items()
                if k not in self.deleted and r.states[0] in (status or [r.states[0]])]
        return type('Jobs', (), {'json': {'jobs': jobs}, 'next': None})()

    def delete(self, *ids):
        self.deleted += ids

    def apply_constraints(self, dataset, sel):
        return {}


class Queue(unittest.TestCase):
    """run 47002845213 : « Maximum number queued requests for this dataset » sur l'EWDS → attendre et redéposer, une demande à la
    fois, reprise par numéro d'une fabrication à l'autre, ménage des demandes laissées en file"""

    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='meteo-file-')
        self.t, self.slept, self.said = 1e6, [], []

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def cds(self, srv):
        c = P.CDS.__new__(P.CDS)
        c.client, c.url, c.key, c.forms, c.fixed, c.variant = srv, P.EWDS_URL, 'x', {}, {}, {}
        c.known, c.alts, c.limit, c.first_answer = {}, {}, {}, {}

        def sleep(x):
            self.slept.append(x)
            self.t += x
            if len(self.slept) > 500:
                raise RuntimeError('boucle sans fin')
        c.runtime(sleep=sleep, clock=lambda: self.t, poll_s=60)
        return c

    def req(self, **k):
        r = {'system_version': ['version_4_0'], 'hydrological_model': ['lisflood'], 'product_type': ['consolidated'],
             'variable': ['average_river_discharge_in_the_last_24_hours'], 'timespan': ['time_mean'], 'year': ['1979'],
             'month': ['01'], 'day': ['01'], 'area': [51.6, -5.5, 41.2, 10.6], 'data_format': 'netcdf', 'download_format': 'unarchived'}
        r.update(k)
        return r

    def run_one(self, c, req, name='a.nc'):
        target = os.path.join(self.tmp, name)
        real = P.say
        P.say = lambda *a: self.said.append(' '.join(map(str, a)))
        try:
            c.retrieve('cems-glofas-historical', req, target)
        finally:
            P.say = real
        return target

    def test_queue_full_waits_and_retries(self):
        srv = QueueEWDS(full=2, full_at_submit=1)
        c = self.cds(srv)
        target = self.run_one(c, self.req())
        self.assertTrue(os.path.exists(target))
        self.assertEqual(len(srv.submitted), 3, 'redéposée après chaque refus « file pleine », sans s’arrêter')
        log = '\n'.join(self.said)
        self.assertIn('la file est pleine', log)
        pauses = [x for x in self.slept if x > 60]
        self.assertEqual(pauses[:3], [120, 240, 480], 'pause qui s’allonge : 2, 4, 8 min')
        self.assertFalse(os.path.exists(target + '.demande.json'))
        self.assertIn(srv.downloads[-1], srv.deleted, 'le résultat reçu est effacé chez Copernicus')

    def test_resume_by_number(self):
        """une fabrication coupée : la demande déjà en file est retrouvée par son numéro, pas redéposée"""
        srv = QueueEWDS()
        req = self.req()
        rid = srv.orphan('cems-glofas-historical', req)
        target = os.path.join(self.tmp, 'a.nc')
        P.write_json_file(target + '.demande.json', {'id': rid, 'req': P.canon_request(req), 'depuis': self.t})
        self.run_one(self.cds(srv), req)
        self.assertEqual((srv.submitted, srv.downloads), ([], [rid]))

    def test_sweep(self):
        """au départ : la demande en file qui est la nôtre est reprise — même si la nôtre n'a pas encore « timespan » —,
        les essais laissés en file (sans zone) sont effacés ; une autre zone ou un autre jeu ne sont pas touchés"""
        srv = QueueEWDS()
        ours = srv.orphan('cems-glofas-historical', dict(self.req(), area=['51.6', '-5.5', '41.2', '10.6']))
        probe = srv.orphan('cems-glofas-historical', {k: v for k, v in self.req(month=['01'], day=['01', '02']).items() if k != 'area'})
        other_area = srv.orphan('cems-glofas-historical', self.req(area=[60, 0, 50, 10]))
        other_ds = srv.orphan('reanalysis-era5-land', self.req())
        req = self.req()
        del req['timespan']
        self.run_one(self.cds(srv), req)
        self.assertEqual(srv.submitted, [], 'reprise, pas redéposée')
        self.assertEqual(srv.downloads, [ours])
        self.assertIn(probe, srv.deleted)
        self.assertNotIn(other_area, srv.deleted)
        self.assertNotIn(other_ds, srv.deleted)
        self.assertIn('1 reprise', '\n'.join(self.said))

    def test_same_request(self):
        a = P.canon_request(self.req())
        b = P.canon_request({k: v for k, v in self.req().items() if k != 'timespan'})
        self.assertTrue(P.same_request(a, b))
        self.assertFalse(P.same_request(a, P.canon_request(self.req(year=['1980']))))
        self.assertFalse(P.same_request({'variable': ['x']}, {'variable': ['x']}), 'sans dates : pas reconnue')

if __name__ == '__main__':
    unittest.main(verbosity=1)
