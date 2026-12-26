#!/usr/bin/env python3
"""🌦 Le fabricant des données météo (scripts/meteo/build-meteo.py), SANS Internet : petits fichiers au format des vraies
sources (tests/fixtures/meteo : CSV quotidiens de Météo-France, CSV NBCN de MétéoSuisse), lecture des blocs, choix des
stations, fabrication d'un socle, puis relecture par l'app (lib/meteo.php).

    python3 tests/test_meteo_builder.py
"""
import gzip
import importlib.util
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIX = os.path.join(ROOT, 'tests', 'fixtures', 'meteo')
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'meteo'))
import meteo_format as F  # noqa: E402

spec = importlib.util.spec_from_file_location('build_meteo', os.path.join(ROOT, 'scripts', 'meteo', 'build-meteo.py'))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)


class Format(unittest.TestCase):
    def test_roundtrip(self):
        vals = [12, 15, None, -40, 16000, -16000, 0]
        step, cols = F.decode(F.encode([('TN', vals), ('RR', [0] * 7)]))
        self.assertEqual(step, 0)
        self.assertEqual(cols['TN'], vals)
        self.assertEqual(cols['RR'], [0] * 7)

    def test_hours_and_limits(self):
        step, cols = F.decode(F.encode([('T', [99999, -99999])], step=6))
        self.assertEqual((step, cols['T']), (6, [16000, -16000]))

    def test_period(self):
        self.assertEqual(F.period_for(1926), (1901, 1930))
        self.assertEqual(F.period_for(1978), (1951, 1980))
        self.assertEqual(F.period_for(2024), (1991, 2020))


class Sources(unittest.TestCase):
    def test_meteofrance(self):
        text = gzip.open(os.path.join(FIX, 'Q_32_previous-1950-2023_RR-T-Vent.csv.gz'), 'rt').read()
        extra = gzip.open(os.path.join(FIX, 'Q_32_previous-1950-2023_autres-parametres.csv.gz'), 'rt').read()
        d = B.parse_meteofrance_daily(text, extra)
        self.assertEqual(sorted(d), ['32013005', '32208001'])
        auch = d['32013005']
        self.assertAlmostEqual(auch['meta']['lat'], 43.6878, places=3)
        day = auch['days'][20200203]
        self.assertEqual((day['TN'], day['TX'], day['RR']), (-20, 70, 0))
        self.assertTrue(day['WW'] & F.WW_FOG)
        self.assertIsNotNone(day['NN'])  # estimés d'après le soleil

    def test_departements(self):
        # Météo-France range toute la Corse au 20 et Mayotte au 985 : avec 2A, 2B et 976, ces îles n'avaient aucune station
        D = set(B.DEPARTEMENTS)
        self.assertEqual(len(D), len(B.DEPARTEMENTS)); self.assertEqual(len(D), 105)
        self.assertTrue({'20', '75', '971', '974', '985'} <= D); self.assertFalse({'2A', '2B', '976'} & D)

    def test_meteoswiss(self):
        metas = B.parse_meteoswiss_meta(open(os.path.join(FIX, 'ogd-nbcn_meta_stations.csv'), encoding='cp1252').read())
        self.assertAlmostEqual(metas['GVE']['lat'], 46.2475, places=3)
        self.assertEqual(metas['GVE']['alt'], 411)
        days = B.parse_meteoswiss_daily(open(os.path.join(FIX, 'ogd-nbcn_gve_d_historical.csv')).read())
        self.assertIn(20200701, days)
        self.assertEqual(len([k for k in days if k // 10000 == 2020]), 366)
        # l'ancien format NBCN (espaces, AAAAMMJJ) aussi
        old = B.parse_meteoswiss_daily('stn time tre200dn tre200dx rre150d0\nGVE 18640101 -3.1 2.0 0.0\n')
        self.assertEqual(old[18640101]['TN'], -31)

    def test_meteoswiss_series_homogeneisees(self):
        """les fichiers ont changé de série (« ths200dn » au lieu de « tre200dn ») : reconnue à son code et à l'unité de la liste officielle"""
        params = B.parse_meteoswiss_params('parameter_shortname;parameter_description_de;parameter_description_fr;parameter_granularity;parameter_unit\n'
                                           'ths200dn;Lufttemperatur;Température, minimum journalier;D;°C\nths200dx;Lufttemperatur;Température, maximum journalier;D;°C\n'
                                           'rhs150d0;Niederschlag;Précipitations, total journalier;D;mm\nshs000d0;Sonne;Ensoleillement;D;h\nhns000d0;Schnee;Neige;D;kg/m2\n')
        self.assertEqual(params['ths200dn'], ('°c', 'Température, minimum journalier'))
        vues = {}
        days = B.parse_meteoswiss_daily('station_abbr;reference_timestamp;ths200d0;ths200dn;ths200dx;rhs150d0;shs000d0;hns000d0\n'
                                        'GVE;01.01.1864 00:00;-1.2;-4.3;1.5;0.4;2.5;7\nGVE;02.01.1864 00:00;;;;;;\n', params, vues)
        self.assertEqual({k: v for k, v in days[18640101].items() if v is not None}, {'TN': -43, 'TX': 15, 'RR': 4, 'SS': 150}, 'l’unité « kg/m2 » n’est pas des cm : laissée de côté')
        self.assertEqual({k: c for k, c in vues.items() if k != 'fichier'}, {'TN': 'ths200dn', 'TX': 'ths200dx', 'RR': 'rhs150d0', 'SS': 'shs000d0'})
        self.assertEqual(B.meteoswiss_columns(['ths200dn', 'tre200dn'])['TN'][0], 'tre200dn', 'la valeur relevée d’abord')
        for bad in ({1: {'TN': 80, 'TX': 10}}, {1: {'TN': -900, 'TX': 10}}):  # deux colonnes inversées ; une autre unité
            self.assertRaises(B.Stop, B.check_days, 'X', bad)
        B.check_days('X', days)

    def test_meteolux(self):
        """le fichier de Findel, tel qu'il est écrit aujourd'hui (deux séparateurs possibles)"""
        for s in ',;':
            d = B.parse_generic_daily(s.join(['DATE', 'DXT (C)', 'DNT (C)', 'DRR06_06 (mm)', 'DINS (Hours)']) + '\n' + s.join(['01.01.1947', '-1.5', '-6.2', '0.3', '2.5']) + '\n')
            self.assertEqual({k: v for k, v in d[19470101].items() if v is not None}, {'TN': -62, 'TX': -15, 'RR': 3, 'SS': 150})
        self.assertRegex(B.LU_DATASET_API, r'^https://data\.public\.lu/api/1/datasets/daily-meteorological-parameters-')

    def test_valeurs_impossibles(self):
        """160 °C (capteur belge en panne) : retiré ; le reste du jour, et une vraie canicule, restent"""
        with tempfile.TemporaryDirectory() as d:
            w = B.Work(os.path.join(d, 'stations.sqlite'))
            meta = {'code': 'x1', 'nom': 'Essai', 'pays': 'BE', 'lat': 50.8, 'lon': 4.3, 'alt': 20}
            w.add_daily('irm', meta, {20030806: {'TN': 180, 'TX': 16000, 'RR': 0}, 20190725: {'TN': 201, 'TX': 397, 'RR': 0}})
            w.add_daily('meteofrance', {**meta, 'code': 'x2', 'pays': 'FR'}, {19850116: {'TN': -412, 'TX': -120}})
            r = w.ecarter_impossibles()
            self.assertEqual({s: sum(x[2] for x in l) for s, l in r.items()}, {'irm': 1})
            lu = {y: dict(B.F.decode(b)[1]) for y, b in w.db.execute('SELECT annee, blob FROM daily')}
            i, j, k = (date(2003, 8, 6) - date(2003, 1, 1)).days, (date(2019, 7, 25) - date(2019, 1, 1)).days, 15
            self.assertEqual((lu[2003]['TN'][i], lu[2003]['TX'][i], lu[2003]['RR'][i]), (180, None, 0))
            self.assertEqual((lu[2019]['TX'][j], lu[1985]['TN'][k]), (397, -412))
            self.assertEqual(w.ecarter_impossibles(), {})

    def test_dwd_and_generic(self):
        dwd = B.parse_dwd_kl('STATIONS_ID;MESS_DATUM;QN_3;  FX;  FM;QN_4; RSK;RSKF; SDK;SHK_TAG;  NM; VPM;  PM; TMK; UPM; TXK; TNK; TGK;eor\n'
                             '        44;19710301;    5;  14.0;   4.2;    3;   0.0;   0;   7.5;   0;   2.0;   6.1; 1008.0;   2.1;  77.00;   8.6;  -3.0;  -5.2;eor\n')
        self.assertEqual((dwd[19710301]['TN'], dwd[19710301]['SS'], dwd[19710301]['NN']), (-30, 450, 25))
        g = B.parse_generic_daily('Date;Tmin;Tmax;Precip\n1947-01-02;-4,2;1,0;0,3\n')
        self.assertEqual(g[19470102]['TN'], -42)

    def test_selection(self):
        rows = [(1, 'FR', 43.69, 0.60, 140, 1878), (2, 'FR', 43.70, 0.61, 50, 1950), (3, 'FR', 44.17, 0.59, 120, 1880), (4, 'CH', 46.25, 6.13, 150, 1864)]
        pick = B.select_stations(rows, 3, {'FR': .7, 'CH': .3})
        self.assertIn(1, pick)
        self.assertIn(4, pick)
        self.assertNotIn(2, pick)  # trop près de la n° 1, et moins bonne


def write_geotiff(path, lat0, lon0, size, fn, tile=64, predictor=3, compression=8):
    """un petit GeoTIFF au format du Copernicus DEM (flottants 32 bits, tuiles, deflate, prédicteur 3 ; ou LZW/sans) pour les essais"""
    import struct, zlib
    sx = 1.0 / size
    tiles = []
    across = -(-size // tile)
    for ty in range(across):
        for tx in range(across):
            rows = []
            for r in range(tile):
                y = ty * tile + r
                vals = []
                for c in range(tile):
                    x = tx * tile + c
                    lat = lat0 + 1 - (y + 0.5) * sx
                    lon = lon0 + (x + 0.5) * sx
                    vals.append(float(fn(lat, lon)) if x < size and y < size else -32767.0)
                be = struct.pack('>%df' % tile, *vals)
                if predictor == 3:
                    planes = bytes(be[k + 4 * j] for k in range(4) for j in range(tile))  # octets rangés par poids
                    diff = bytes([planes[0]] + [(planes[i] - planes[i - 1]) & 255 for i in range(1, len(planes))])
                    rows.append(diff)
                else:
                    rows.append(struct.pack('<%df' % tile, *vals))
            raw = b''.join(rows)
            tiles.append(zlib.compress(raw) if compression == 8 else raw)
    entries = []
    def tag(t, typ, vals):
        entries.append((t, typ, vals))
    tag(256, 3, [size]); tag(257, 3, [size]); tag(258, 3, [32]); tag(259, 3, [compression]); tag(277, 3, [1]); tag(317, 3, [predictor]); tag(339, 3, [3])
    tag(322, 3, [tile]); tag(323, 3, [tile])
    tag(33550, 12, [sx, sx, 0.0]); tag(33922, 12, [0.0, 0.0, 0.0, float(lon0), float(lat0 + 1), 0.0]); tag(42113, 2, b'-32767\0')
    data_off = 8
    body = b''.join(tiles)
    offsets, pos = [], data_off
    for t in tiles:
        offsets.append(pos); pos += len(t)
    tag(324, 4, offsets); tag(325, 4, [len(t) for t in tiles])
    entries.sort()
    ifd_off = data_off + len(body)
    extra_off = ifd_off + 2 + 12 * len(entries) + 4
    ifd, extra = b'', b''
    fmt = {3: ('H', 2), 4: ('I', 4), 12: ('d', 8), 2: ('s', 1)}
    for t, typ, vals in entries:
        f, sz = fmt[typ]
        raw = vals if typ == 2 else struct.pack('<' + f * len(vals), *vals)
        cnt = len(raw) // sz if typ != 2 else len(raw)
        if len(raw) <= 4:
            ifd += struct.pack('<HHI', t, typ, cnt) + raw.ljust(4, b'\0')
        else:
            ifd += struct.pack('<HHII', t, typ, cnt, extra_off + len(extra)); extra += raw
    with open(path, 'wb') as out:
        out.write(b'II' + struct.pack('<HI', 42, ifd_off) + body + struct.pack('<H', len(entries)) + ifd + struct.pack('<I', 0) + extra)


class Altitudes(unittest.TestCase):
    def test_geotiff_reader_and_grid(self):
        tmp = tempfile.mkdtemp(prefix='meteo-alt-')
        try:
            relief = lambda la, lo: 100 + 1000 * (la - 43) + 200 * (lo - 0)
            for pred, comp in ((3, 8), (1, 1)):
                p = os.path.join(tmp, f't{pred}.tif')
                write_geotiff(p, 43, 0, 240, relief, predictor=pred, compression=comp)
                t = B.Tiff(open(p, 'rb').read())
                self.assertEqual((t.w, t.h), (240, 240))
                v = t.row(0)
                self.assertAlmostEqual(v[0], relief(43 + 1 - 0.5 / 240, 0.5 / 240), places=2)
                g = t.sample_grid(43, 0, F.ELEVATION_N)
                self.assertEqual(len(g), F.ELEVATION_N ** 2)
                self.assertAlmostEqual(g[60 * F.ELEVATION_N + 60], relief(43.5, 0.5), delta=6)
            # le carré, tel que le fabricant le range, puis relu par l'app (bilinéaire)
            dl = os.path.join(tmp, 'dl'); os.makedirs(dl)
            shutil.copy(os.path.join(tmp, 't3.tif'), os.path.join(dl, B.copdem_name(43, 0) + '.tif'))
            db = F.open_db(os.path.join(tmp, 'meteo-socle.sqlite'), 'socle', 'Socle')
            n = B.do_altitudes(B.Net(os.path.join(tmp, 'cache'), dl), db, [(43.9, 0.1, 43.1, 0.9), (44.5, 0.1, 44.1, 0.9)], os.path.join(tmp, 'alt-travail.sqlite'))
            self.assertEqual(n, 1, 'le carré N44 (absent : en mer) est sauté')
            db.close()
            # n = 1 carré ; relu par meteo_altitude
            php = ("define('APP_ROOT', %r); define('SHARED_DATA_DIR', %r); define('DATA_DIR', %r); require %r; function safe_int($v){return (int)$v;} require %r;"
                   "echo json_encode([meteo_altitude(43.5, 0.5), meteo_altitude(43.25, 0.75), meteo_altitude(45.0, 6.0)]);") % (
                ROOT, tmp, tmp, os.path.join(ROOT, 'lib', 'calendars.php'), os.path.join(ROOT, 'lib', 'meteo.php'))
            out = json.loads(subprocess.run(['php', '-r', php], env={**os.environ, 'LCNDA_METEO_DIR': tmp}, capture_output=True, text=True, check=True).stdout)
            self.assertAlmostEqual(out[0], relief(43.5, 0.5), delta=6)
            self.assertAlmostEqual(out[1], relief(43.25, 0.75), delta=6)
            self.assertIsNone(out[2])
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_country_tiles(self):
        t = set(B.country_tiles(B.ALT_COUNTRIES))
        for tile, what in (((40, -4), 'Madrid'), ((46, 12), 'Cortina d’Ampezzo'), ((52, 4), 'Pays-Bas'), ((28, -16), 'Canaries'), ((32, -17), 'Madère'),
                           ((37, -26), 'Açores'), ((39, 3), 'Baléares'), ((54, -6), 'Irlande du Nord'), ((60, -2), 'Shetland'), ((55, 14), 'Bornholm'),
                           ((49, 21), 'Slovaquie'), ((41, 9), 'Corse'), ((37, 14), 'Sicile'), ((48, 2), 'Paris')):
            self.assertIn(tile, t, what)
        for tile, what in (((4, -53), 'Guyane'), ((-21, 55), 'La Réunion'), ((64, -19), 'Islande'), ((47, 25), 'Roumanie'), ((60, 10), 'Norvège'), ((45, -10), 'plein océan')):
            self.assertNotIn(tile, t, what)
        self.assertTrue(400 < len(t) < 600, len(t))
        # sans le fichier des contours : les boîtes par pays (îles comprises)
        fb = set(B.country_tiles(['ES', 'PT'], path='/nulle/part.json'))
        self.assertIn((28, -16), fb); self.assertIn((37, -26), fb); self.assertIn((40, -4), fb)

    def test_lzw(self):
        # « TOBEORNOTTOBEORTOBEORNOT » codé en LZW TIFF (codes de 9 bits)
        codes = [256, 84, 79, 66, 69, 79, 82, 78, 79, 84, 258, 260, 262, 267, 261, 263, 265, 257]
        bits = ''.join(format(c, '09b') for c in codes)
        bits += '0' * (-len(bits) % 8)
        data = bytes(int(bits[i:i + 8], 2) for i in range(0, len(bits), 8))
        self.assertEqual(B.lzw_decode(data), b'TOBEORNOTTOBEORTOBEORNOT')


EU = os.path.join(FIX, 'europe')


class EuropeSources(unittest.TestCase):
    """un petit fichier au format réel par source du pack Europe (tests/fixtures/meteo/europe), lu sans Internet"""
    def read(self, name):
        return B.open_text(os.path.join(EU, name))

    def test_knmi(self):
        meta, days = B.parse_knmi(self.read('knmi-etmgeg_260.zip'))
        self.assertEqual((meta['260']['nom'], meta['260']['lat'], meta['260']['pays']), ('De Bilt', 52.1, 'NL'))
        d = days['260'][20250115]
        self.assertEqual((d['TN'], d['TX']), (-52, 13))
        self.assertTrue(all(v['RR'] >= 0 for v in days['260'].values()), 'RH = −1 (traces) → 0')

    def test_dmi(self):
        st = B.parse_dmi_stations(json.load(open(os.path.join(EU, 'dmi-stations.json')))['features'])
        self.assertAlmostEqual(st['06180']['lat'], 55.6764, places=3)
        d = B.parse_dmi(json.load(open(os.path.join(EU, 'dmi-06180-0.json')))['features'])['06180']
        self.assertEqual(len(d), 60)
        self.assertEqual(set(d[20250101]), {'TN', 'TX', 'RR', 'SS', 'NN'})

    def test_midas(self):
        meta, days = B.parse_midas(self.read('midas-open_uk-daily-temperature-obs_dv-202407_shetland_00009_lerwick_qcv-1_2025.csv'), 'temp')
        self.assertEqual((meta['nom'], meta['lat'], meta['code']), ('Lerwick', 60.139, '00009'))
        self.assertIn(20250101, days, 'le relevé de 9 h du 2 janvier → le 1er janvier')
        _, rain = B.parse_midas(self.read('midas-open_uk-daily-rain-obs_dv-202407_shetland_00009_lerwick_qcv-1_2025.csv'), 'rain')
        self.assertEqual(len(rain), 60)

    def test_aemet(self):
        self.assertAlmostEqual(B.aemet_dms('402443N'), 40.4119, places=3)
        self.assertAlmostEqual(B.aemet_dms('034041W'), -3.678, places=3)
        d = B.parse_aemet(json.load(open(os.path.join(EU, 'aemet-3195-2025.json'))))['3195']
        self.assertEqual(len(d), 60)
        self.assertTrue(all(v['RR'] is not None for v in d.values()), '« Ip » (traces) → 0')

    def test_imgw(self):
        import zipfile
        with zipfile.ZipFile(os.path.join(EU, 'imgw-2025_375_s.zip')) as z:
            d = B.parse_imgw(z.read('s_d_375_2025.csv').decode('cp1250'))['375']
        self.assertEqual(len(d), 60)
        self.assertEqual(d[20250101]['SN'], 5)
        self.assertIsNotNone(d[20250101]['SS'])

    def test_chmi(self):
        m = B.parse_chmi_meta(self.read('chmi-meta1.csv'))['0-20000-0-11518']
        self.assertEqual((m['nom'], m['lat'], m['lon'], m['pays']), ('Praha Ruzyně', 50.1, 14.255, 'CZ'))
        d = B.parse_chmi(self.read('chmi-dly-0-20000-0-11518-TMA.csv'), 'TX')
        self.assertEqual(len(d), 60)

    def test_ghcn(self):
        st = B.parse_ghcn_stations(self.read('ghcnd-stations.txt'), {'IT': 'IT', 'PO': 'PT'})
        self.assertEqual((st['ITE00100554']['nom'], st['PO000008535']['pays']), ('Milan', 'PT'))
        self.assertEqual(B.parse_ghcn_inventory(self.read('ghcnd-inventory.txt'))['ITE00100554'], 263)
        d = B.parse_ghcn(self.read('ghcn-ITE00100554.csv.gz'))
        self.assertEqual(len(d), 60, 'la valeur marquée douteuse (QFLAG) est écartée')

    def test_europe_pack_offline(self):
        """le pack Europe fabriqué hors ligne (--test) : une station par source, les sources absentes sautées sans arrêter"""
        tmp = tempfile.mkdtemp(prefix='meteo-eu-')
        try:
            code = B.main(['europe', '--test', '--hors-ligne', EU, '--sans-era5', '--sans-20cr', '--dossier', os.path.join(tmp, 'out')])
            self.assertEqual(code, 0)
            db = sqlite3.connect(os.path.join(tmp, 'out', 'meteo-europe.sqlite'))
            pays = sorted(r[0] for r in db.execute('SELECT DISTINCT pays FROM stations'))
            self.assertEqual(pays, ['CZ', 'DK', 'ES', 'GB', 'IT', 'NL', 'PL'])
            srcs = sorted(r[0] for r in db.execute('SELECT id FROM sources'))
            self.assertEqual(srcs, ['aemet', 'chmi', 'dmi', 'ghcn', 'imgw', 'knmi', 'midas'])
            self.assertEqual(dict(db.execute('SELECT key, value FROM meta'))['station_countries'], 'CZ,DK,ES,GB,IT,NL,PL')
            self.assertEqual(db.execute('SELECT COUNT(*) FROM daily').fetchone()[0], 7)
            db.close()
            # --sans-ghcn : sans l'Italie
            code = B.main(['europe', '--test', '--hors-ligne', EU, '--sans-era5', '--sans-20cr', '--sans-ghcn', '--dossier', os.path.join(tmp, 'out2')])
            db = sqlite3.connect(os.path.join(tmp, 'out2', 'meteo-europe.sqlite'))
            self.assertNotIn('IT', [r[0] for r in db.execute('SELECT DISTINCT pays FROM stations')])
            db.close()
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class Build(unittest.TestCase):
    def test_offline_socle_read_by_php(self):
        tmp = tempfile.mkdtemp(prefix='meteo-build-')
        try:
            code = B.main(['socle', '--hors-ligne', FIX, '--sans-era5', '--sans-20cr', '--dossier', os.path.join(tmp, 'out'), '--stations', '3', '--depuis', '2019', '--jusqu-a', '2020'])
            self.assertEqual(code, 0)
            path = os.path.join(tmp, 'out', 'meteo-socle.sqlite')
            db = sqlite3.connect(path)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM stations').fetchone()[0], 3)
            self.assertEqual(dict(db.execute('SELECT key, value FROM meta'))['kind'], 'socle')
            self.assertGreater(db.execute('SELECT COUNT(*) FROM normals').fetchone()[0], -1)
            db.close()
            # l'en-tête du pack à importer
            with open(os.path.join(tmp, 'out', 'meteo-socle.lcmeteo'), 'rb') as f:
                head = f.read(4096)
            self.assertTrue(head.startswith(b'LCMETEO1\n'))
            info = json.loads(head[9:].decode().strip())
            self.assertEqual((info['kind'], info['stations'], info['size']), ('socle', 3, os.path.getsize(path)))
            # reprise : la deuxième fois, rien n'est refait (et le résultat est le même)
            self.assertEqual(B.main(['socle', '--hors-ligne', FIX, '--sans-era5', '--sans-20cr', '--dossier', os.path.join(tmp, 'out'), '--stations', '3', '--depuis', '2019', '--jusqu-a', '2020']), 0)
            # relu par l'app
            php = ("define('APP_ROOT', %r); define('SHARED_DATA_DIR', %r); define('DATA_DIR', %r); require %r; function safe_int($v){return (int)$v;} require %r;"
                   "$r = meteo_day(43.646, 0.586, null, '2020-02-03', null, []); echo json_encode([$r['reliability'], $r['day']['tn'], $r['day']['ww'] & 1, $r['station']['short']]);") % (
                ROOT, tmp, tmp, os.path.join(ROOT, 'lib', 'calendars.php'), os.path.join(ROOT, 'lib', 'meteo.php'))
            out = subprocess.run(['php', '-r', php], env={**os.environ, 'LCNDA_METEO_DIR': os.path.join(tmp, 'out')}, capture_output=True, text=True, check=True).stdout
            self.assertEqual(json.loads(out), ['measured', -2, 1, 'Auch'])
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


def read_json(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


class FakeRemote:
    """une demande chez un faux Copernicus : « accepted » pendant `wait` relectures, puis « successful » (ou « failed »)"""

    def __init__(self, cds, rid, dataset, req, wait):
        self.cds, self.request_id, self.dataset, self.req, self.wait = cds, rid, dataset, req, wait

    @property
    def status(self):
        self.cds.polls += 1
        if self.wait in ('failed', 'rejected', 'deleted'):
            return self.wait
        if self.wait is None:
            return 'accepted'  # coincée dans la file
        if self.wait > 0:
            self.wait -= 1
            return 'accepted' if self.wait > 1 else 'running'
        return 'successful'

    @property
    def results_ready(self):
        s = self.status
        if s in ('failed', 'rejected'):  # comme ecmwf.datastores : /results répond 400, le motif est dans le JSON
            raise FakeHTTPError(self.cds.fail_json if s == 'failed' else self.cds.reject_json)
        return s == 'successful'

    def peek(self):
        """le statut sans faire avancer la file (pour la liste des demandes)"""
        if self.wait in ('failed', 'rejected', 'deleted'):
            return self.wait
        return 'accepted' if self.wait is None or self.wait > 0 else 'successful'

    @property
    def request(self):
        return self.req

    def download(self, target):
        self.cds.downloads.append(self.request_id)
        self.cds.write(self.req, target)
        return target

    def delete(self):
        self.cds.deleted.append(self.request_id)
        self.wait = 'deleted'


class FakeResponse:
    def __init__(self, j):
        self._j = j

    def json(self):
        if self._j is None:
            raise ValueError('pas de JSON')
        return self._j


class FakeHTTPError(Exception):
    """requests.HTTPError tel que l'écrit ecmwf.datastores (cads_raise_for_status) : la 1re ligne ne dit rien, la suite dit pourquoi"""

    def __init__(self, j):
        lines = ['400 Client Error: Bad Request for url: https://cds.climate.copernicus.eu/api/retrieve/v1/jobs/x/results']
        lines += [str(j[k]) for k in ('title', 'traceback', 'detail') if j and k in j]
        super().__init__('\n'.join(lines))
        self.response = FakeResponse(j)


SHORT = {'2m_temperature': 't2m', '10m_wind_gust_since_previous_post_processing': 'fg10', 'total_cloud_cover': 'tcc',
         'total_precipitation': 'tp', 'snowfall': 'sf'}


class FakeCDS:
    """un faux client ecmwf.datastores : fabrique des NetCDF au format du nouveau CDS (valid_time, latitude, longitude) ;
    les variables instantanées et cumulées arrivent dans deux fichiers d'un zip, comme chez Copernicus"""
    LAT, LON = [51.0, 50.75, 50.5], [2.0, 2.25, 2.5]

    def __init__(self, stuck=(), too_large_over=None, wait=2, fail_mixed=False, queue_limit=None):
        self.remotes, self.submitted, self.downloads, self.deleted, self.polls, self.swept = {}, [], [], [], 0, []
        self.queue_limit = queue_limit  # au-delà : « Maximum number queued requests for this dataset » (statut « rejected »)
        self.reject_json = {'title': 'The job has been rejected', 'detail': 'Maximum number queued requests for this dataset has been reached. '
                                                                            'Please configure your scripts to request data sequentially'}
        self.stuck, self.too_large_over, self.wait = set(stuck), too_large_over, wait
        self.fail_mixed = fail_mixed  # refuse (statut « failed ») une demande qui mêle instantanés, cumuls et rafales
        self.fail_json = {'title': 'The job has failed', 'traceback': 'Traceback (most recent call last):\n  ...\nValueError: conversion to netCDF failed',
                          'detail': 'netCDF conversion: mixed stepType'}

    def submit(self, dataset, req):
        if self.too_large_over and len(req['month']) > self.too_large_over:
            raise RuntimeError('400 Client Error: cost limits exceeded — Your request is too large, please reduce your selection.')
        rid = f'id-{len(self.submitted)}'
        key = (req['year'][0], req['month'][0])
        self.submitted.append((dataset, tuple(req['variable']), req['year'][0], tuple(req['month'])))
        mixed = self.fail_mixed and len({next(g for g, ks in B.ERA5_GROUPS.items() if SHORT[v].replace('fg10', 'fg') in ks)
                                         for v in req['variable'] if v in SHORT}) > 1
        queued = sum(1 for r in self.remotes.values() if r.dataset == dataset and r.peek() == 'accepted')
        full = self.queue_limit is not None and queued >= self.queue_limit
        self.remotes[rid] = FakeRemote(self, rid, dataset, req, 'rejected' if full else 'failed' if mixed else None if key in self.stuck
                                       else 0 if 'land_sea_mask' in req['variable'] else self.wait)
        return self.remotes[rid]

    def get_remote(self, rid):
        return self.remotes[rid]

    def orphan(self, dataset, req, wait=None):
        """une demande déposée par une fabrication d'avant, que era5-demandes.json ne connaît pas"""
        rid = f'orphan-{len(self.remotes)}'
        self.remotes[rid] = FakeRemote(self, rid, dataset, req, wait)
        return rid

    def get_jobs(self, limit=None, sortby=None, status=None):
        jobs = [{'jobID': k, 'processID': r.dataset, 'status': r.peek()} for k, r in self.remotes.items() if not status or r.peek() in status]
        return type('Jobs', (), {'json': {'jobs': jobs}, 'next': None})()

    def delete(self, *ids):
        for i in ids:
            self.swept.append(i)
            self.remotes[i].wait = 'deleted'

    def write(self, req, target):
        import datetime as dt
        import zipfile
        import netCDF4
        import numpy as np
        y = int(req['year'][0])
        if 'land_sea_mask' in req['variable']:
            times = [dt.datetime(2000, 1, 1)]
        else:
            ms = [int(m) for m in req['month']]
            t0 = dt.datetime(y, ms[0], 1)
            t1 = dt.datetime(y + 1, 1, 1) if ms[-1] == 12 else dt.datetime(y, ms[-1] + 1, 1)
            times = [t0 + dt.timedelta(hours=h) for h in range(int((t1 - t0).total_seconds() // 3600))]
        hrs = np.array([t.hour for t in times], dtype='f4')[:, None, None] * np.ones((1, 3, 3), dtype='f4')

        def one(path, names):
            ds = netCDF4.Dataset(path, 'w')
            ds.createDimension('valid_time', len(times))
            ds.createDimension('latitude', 3)
            ds.createDimension('longitude', 3)
            tv = ds.createVariable('valid_time', 'i8', ('valid_time',))
            tv.units = 'seconds since 1970-01-01'
            tv[:] = netCDF4.date2num(times, tv.units)
            ds.createVariable('latitude', 'f8', ('latitude',))[:] = self.LAT
            ds.createVariable('longitude', 'f8', ('longitude',))[:] = self.LON
            vals = {'lsm': np.array([[[1, 1, 0], [1, 1, 1], [0, 1, 1]]], dtype='f4'), 'z': np.full((1, 3, 3), 980.665, dtype='f4'),
                    't2m': 273.15 + hrs, 'fg10': np.full(hrs.shape, 10.0, dtype='f4'), 'tcc': np.full(hrs.shape, 0.5, dtype='f4'),
                    'tp': np.full(hrs.shape, 0.001, dtype='f4'), 'sf': np.zeros(hrs.shape, dtype='f4')}
            for n in names:
                ds.createVariable(n, 'f4', ('valid_time', 'latitude', 'longitude'), zlib=True)[:] = vals[n]
            ds.close()
        if 'land_sea_mask' in req['variable']:
            one(target, ['lsm', 'z'])
            return
        d = target + '.tmp'
        os.makedirs(d, exist_ok=True)
        want = {SHORT[v] for v in req['variable']}
        for name, names in (('instant', ['t2m', 'tcc']), ('accum', ['tp', 'sf']), ('max', ['fg10'])):
            if want & set(names):
                one(os.path.join(d, f'data_stream-oper_stepType-{name}.nc'), [n for n in names if n in want])
        with zipfile.ZipFile(target, 'w') as z:
            for n in os.listdir(d):
                z.write(os.path.join(d, n), n)
        shutil.rmtree(d)


class Clock:
    def __init__(self, stop_after=None):
        self.t, self.sleeps, self.stop_after = 1e6, 0, stop_after

    def __call__(self):
        return self.t

    def sleep(self, s):
        self.t += s
        self.sleeps += 1
        if self.stop_after is not None and self.sleeps >= self.stop_after:
            raise KeyboardInterrupt  # la coupure des 5 h 20 de GitHub


@unittest.skipUnless(importlib.util.find_spec('netCDF4') and importlib.util.find_spec('numpy'), 'netCDF4 et numpy manquent')
class Era5(unittest.TestCase):
    BOX = (51.0, 2.0, 50.5, 2.5)

    def run_era5(self, tmp, cds, clock, years=(2001, 2001), **opts):
        db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
        db.executescript(F.SCHEMA)
        try:
            B.do_era5(db, years, self.BOX, [self.BOX], os.path.join(tmp, 'era5'), 6, False, client=cds,
                      queue_opts=dict({'sleep': clock.sleep, 'clock': clock, 'poll_s': 60, 'log_s': 600}, **opts))
        finally:
            db.close()

    def test_hours_to_days_resume_and_queue(self):
        tmp = tempfile.mkdtemp(prefix='meteo-era5-')
        try:
            cache = os.path.join(tmp, 'era5')
            # 1re fabrication, coupée : les demandes déposées sont gardées (numéro) dans le cache
            cds = FakeCDS(wait=50)
            with self.assertRaises(KeyboardInterrupt):
                self.run_era5(tmp, cds, Clock(stop_after=8), in_flight=6, in_flight_max=12)
            st = read_json(os.path.join(cache, 'era5-demandes.json'))
            self.assertEqual(sorted(st['demandes']), ['2001-01-03', '2001-04-06', '2001-07-09', '2001-10-12'], 'une année = 4 demandes de 3 mois')
            self.assertTrue(all(j['id'] for j in st['demandes'].values()))
            first = len(cds.submitted)
            # 2e fabrication : les mêmes numéros sont relus, rien n'est redéposé
            cds.wait = 2
            for r in cds.remotes.values():
                r.wait = 1
            self.run_era5(tmp, cds, Clock(), in_flight=6, in_flight_max=12)
            self.assertEqual(len(cds.submitted), first, 'aucune demande redéposée après la coupure')
            self.assertEqual(cds.submitted[1], ('reanalysis-era5-single-levels', ('2m_temperature', '10m_wind_gust_since_previous_post_processing', 'total_precipitation', 'total_cloud_cover', 'snowfall'), '2001', ('01', '02', '03')))
            self.assertEqual(sorted(set(cds.downloads)), sorted(set(cds.deleted)), 'chaque résultat reçu est effacé chez Copernicus')
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='era5-2001'").fetchone()[0], 'ok')
            self.assertEqual(db.execute("SELECT COUNT(*) FROM grid WHERE source='era5'").fetchone()[0], 7, 'les carreaux sur terre seulement')
            step, cols = F.decode(db.execute('SELECT blob FROM grid_daily LIMIT 1').fetchone()[0])
            self.assertEqual(len(cols['TN']), 365)
            self.assertEqual((cols['TN'][40], cols['TX'][40], cols['RR'][40], cols['SN'][40], cols['FX'][40], cols['NN'][40]), (0, 230, 240, 0, 100, 50))
            step, h = F.decode(db.execute('SELECT blob FROM grid_hourly LIMIT 1').fetchone()[0])
            self.assertEqual((step, len(h['T']), h['T'][:5], h['RR'][0]), (6, 365 * 4, [0, 60, 120, 180, 0], 60))
            db.close()
            self.assertEqual(sorted(os.listdir(cache)), ['era5-demandes.json', 'era5-lsm.nc'], 'les fichiers d’une année rangée sont effacés')
            # 3e fois : l'année est faite, rien n'est redemandé
            n = len(cds.submitted)
            self.run_era5(tmp, cds, Clock())
            self.assertEqual(len(cds.submitted), n)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_stuck_request_does_not_block(self):
        """une demande coincée dans la file n'empêche pas les autres : après stale_s, la suivante part quand même"""
        tmp = tempfile.mkdtemp(prefix='meteo-era5-')
        try:
            cds = FakeCDS(stuck={('2001', '01')}, wait=1)
            with self.assertRaises(KeyboardInterrupt):
                self.run_era5(tmp, cds, Clock(stop_after=300), years=(2001, 2003), in_flight=1, in_flight_max=3, stale_s=3600)
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            done = [r[0] for r in db.execute("SELECT key FROM meta WHERE key LIKE 'era5-%' ORDER BY key")]
            db.close()
            self.assertEqual(done, ['era5-2002', 'era5-2003'], 'les années suivantes avancent malgré 2001 coincée')
            st = read_json(os.path.join(tmp, 'era5', 'era5-demandes.json'))
            self.assertEqual(list(st['demandes']), ['2001-01-03'], 'la demande coincée garde son numéro pour la prochaine fois')
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_too_large_splits(self):
        tmp = tempfile.mkdtemp(prefix='meteo-era5-')
        try:
            cds = FakeCDS(too_large_over=1, wait=0)
            self.run_era5(tmp, cds, Clock())
            self.assertEqual(sorted(len(m) for *_, m in cds.submitted[1:]), [1] * 12, '« trop gros » → un mois par demande')
            self.assertEqual(read_json(os.path.join(tmp, 'era5', 'era5-demandes.json'))['mois'], 1)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_failed_mixed_request_switches_to_groups(self):
        """Copernicus refuse (statut « failed », 400 sur /results) la demande des 5 variables ensemble : le vrai motif est
        écrit, puis les variables sont demandées par groupe (instantanées / cumuls / rafales) et l'année se fait quand même"""
        tmp = tempfile.mkdtemp(prefix='meteo-era5-')
        try:
            cds = FakeCDS(wait=0, fail_mixed=True)
            said = []
            real_say = B.say
            B.say = lambda m: (said.append(m), real_say(m))
            try:
                self.run_era5(tmp, cds, Clock())
            finally:
                B.say = real_say
            log = '\n'.join(said)
            self.assertIn('conversion to netCDF failed', log, 'le motif de Copernicus est écrit, pas seulement « 400 Client Error »')
            self.assertIn('par groupe', log)
            st = read_json(os.path.join(tmp, 'era5', 'era5-demandes.json'))
            self.assertTrue(st['par_groupe'])
            groups = {vs for _, vs, *_ in cds.submitted[1:] if len(vs) < 5}
            self.assertEqual(groups, {('2m_temperature', 'total_cloud_cover'), ('total_precipitation', 'snowfall'),
                                      ('10m_wind_gust_since_previous_post_processing',)})
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='era5-2001'").fetchone()[0], 'ok')
            step, cols = F.decode(db.execute('SELECT blob FROM grid_daily LIMIT 1').fetchone()[0])
            self.assertEqual((cols['TN'][40], cols['TX'][40], cols['RR'][40], cols['SN'][40], cols['FX'][40], cols['NN'][40]), (0, 230, 240, 0, 100, 50))
            db.close()
            self.assertEqual(sorted(os.listdir(os.path.join(tmp, 'era5'))), ['era5-demandes.json', 'era5-lsm.nc'])
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_queue_full_waits_and_lowers(self):
        """« Maximum number queued requests for this dataset » : pas un échec — on attend, on en dépose moins, on finit"""
        tmp = tempfile.mkdtemp(prefix='meteo-era5-')
        try:
            cds = FakeCDS(wait=2, queue_limit=1)
            said = []
            real_say = B.say
            B.say = lambda m: (said.append(m), real_say(m))
            try:
                self.run_era5(tmp, cds, Clock(), in_flight=3, in_flight_max=4)
            finally:
                B.say = real_say
            self.assertIn('file de Copernicus est pleine', '\n'.join(said))
            st = read_json(os.path.join(tmp, 'era5', 'era5-demandes.json'))
            self.assertIn('1 demande à la fois', '\n'.join(said), 'une demande à la fois après les refus')
            self.assertLessEqual(st['a_la_fois'], 3, 'puis on remonte doucement après des réussites')
            self.assertFalse(st['par_groupe'], 'la file pleine ne fait pas passer aux demandes par groupe')
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='era5-2001'").fetchone()[0], 'ok')
            db.close()
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_sweep_adopts_and_cleans_old_requests(self):
        """au départ : la demande d'une fabrication coupée (même forme, même zone) est reprise au lieu d'être redéposée ;
        les anciennes formes (statistiques du jour, une variable) sont effacées ; une autre zone (un autre pack) n'est pas touchée ;
        l'état d'avant (« separees », essais comptés avec les refus « file pleine ») est oublié"""
        tmp = tempfile.mkdtemp(prefix='meteo-era5-')
        try:
            cache = os.path.join(tmp, 'era5')
            os.makedirs(cache)
            with open(os.path.join(cache, 'era5-demandes.json'), 'w') as f:
                json.dump({'mois': 3, 'separees': True, 'demandes': {}, 'essais': {'2001-01-03': 3}}, f)
            cds = FakeCDS(wait=0)
            ours = cds.orphan('reanalysis-era5-single-levels', B.era5_request(2001, [1, 2, 3], self.BOX), wait=1)
            old = cds.orphan('derived-era5-single-levels-daily-statistics', {'variable': ['2m_temperature'], 'year': ['2001'], 'area': [str(x) for x in self.BOX]})
            old1 = cds.orphan('reanalysis-era5-single-levels', dict(B.era5_request(2001, [1], self.BOX), variable=['2m_temperature'], time=['00:00', '06:00']))
            other = cds.orphan('reanalysis-era5-single-levels', B.era5_request(2001, [1, 2, 3], B.BOX_EUROPE))
            self.run_era5(tmp, cds, Clock())
            self.assertEqual(sorted(cds.swept), sorted([old, old1]))
            self.assertIn(ours, cds.downloads, 'la demande déjà en file est reprise')
            self.assertNotIn(('reanalysis-era5-single-levels', tuple(B.era5_request(2001, [1], self.BOX)['variable']), '2001', ('01', '02', '03')),
                             cds.submitted, 'pas redéposée')
            self.assertEqual(cds.remotes[other].wait, None, 'la demande d’un autre pack (autre zone) reste')
            st = read_json(os.path.join(cache, 'era5-demandes.json'))
            self.assertEqual((st['v'], st['par_groupe']), (2, False))
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='era5-2001'").fetchone()[0], 'ok')
            db.close()
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class Era5Request(unittest.TestCase):
    """la forme des demandes ERA5, sans appeler Copernicus : celle de la documentation actuelle de l'API du CDS
    (https://cds.climate.copernicus.eu/how-to-api, « Show API request » de reanalysis-era5-single-levels)"""

    def test_request_shape(self):
        r = B.era5_request(1940, [1, 2, 3], B.BOX_4)
        self.assertEqual(B.ERA5_HOURLY_DATASET, 'reanalysis-era5-single-levels')
        self.assertEqual(sorted(r), ['area', 'data_format', 'day', 'download_format', 'month', 'product_type', 'time', 'variable', 'year'])
        self.assertNotIn('format', r, 'l’ancien « format » est remplacé par data_format + download_format')
        self.assertEqual(r['product_type'], ['reanalysis'])
        self.assertEqual(r['year'], ['1940'])
        self.assertEqual(r['month'], ['01', '02', '03'])
        self.assertEqual(r['day'], [f'{d:02d}' for d in range(1, 32)])
        self.assertEqual(r['time'], [f'{h:02d}:00' for h in range(24)])
        self.assertEqual((r['data_format'], r['download_format']), ('netcdf', 'unarchived'))
        n, w, s, e = r['area']
        self.assertTrue(-90 <= s < n <= 90 and -180 <= w < e <= 180, 'zone [nord, ouest, sud, est]')
        self.assertEqual(r['variable'], ['2m_temperature', '10m_wind_gust_since_previous_post_processing', 'total_precipitation',
                                         'total_cloud_cover', 'snowfall'])
        for k, v in r.items():
            items = v if isinstance(v, list) else [v]
            self.assertTrue(all(isinstance(x, float) for x in items) if k == 'area' else all(isinstance(x, str) for x in items), k)
        json.dumps(r)
        # par groupe : les mêmes champs, les variables du groupe seulement ; les 3 groupes couvrent les 5 variables une fois
        allv = []
        for g in B.ERA5_GROUPS:
            rg = B.era5_request(1940, [1, 2, 3], B.BOX_4, g)
            self.assertEqual({k: v for k, v in rg.items() if k != 'variable'}, {k: v for k, v in r.items() if k != 'variable'})
            allv += rg['variable']
        self.assertEqual(sorted(allv), sorted(r['variable']))

    def test_error_text(self):
        e = FakeHTTPError({'title': 'The job has failed', 'traceback': 'Traceback…\n  File x\nValueError: bad day', 'detail': 'request invalid'})
        t = B.cds_error_text(e)
        self.assertNotIn('for url', t)
        for part in ('The job has failed', 'request invalid', 'ValueError: bad day'):
            self.assertIn(part, t)
        e2 = Exception('400 Client Error: Bad Request for url: https://x/results\nThe job has failed\nMARS returned no data')
        self.assertEqual(B.cds_error_text(e2), 'The job has failed — MARS returned no data')
        self.assertIn('400 Client Error', B.cds_error_text(Exception('400 Client Error: Bad Request for url: https://x')))


if __name__ == '__main__':
    unittest.main(verbosity=1)
