#!/usr/bin/env python3
"""🌦 ERA5 lu dans la copie libre du NCAR (scripts/meteo/era5_miroir.py), SANS Internet : un petit serveur local donne la liste des
fichiers et des morceaux de fichiers (« Range »), avec des NetCDF rangés comme ceux du NCAR (analyses par mois, prévisions par
demi-mois : heure de départ + 1 à 12 h). Vérifie les heures, les points de part et d'autre de Greenwich, les jours et les refus.

    python3 tests/test_meteo_miroir.py        (il faut h5py et netCDF4 ; sinon l'essai se passe)
"""
import datetime as dt
import http.server
import importlib.util
import os
import shutil
import socketserver
import sqlite3
import sys
import tempfile
import threading
import unittest
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'meteo'))
import era5_miroir as M  # noqa: E402
import meteo_format as F  # noqa: E402

spec = importlib.util.spec_from_file_location('build_meteo', os.path.join(ROOT, 'scripts', 'meteo', 'build-meteo.py'))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
PRET = all(importlib.util.find_spec(x) for x in ('h5py', 'netCDF4', 'numpy'))
H0 = dt.datetime(1900, 1, 1)
LATS, LONS = [51.0, 50.75, 50.5], [-0.5, -0.25, 0.0, 0.25, 0.5]


def heure(t):
    return int((t - H0).total_seconds() // 3600)


class Serveur(http.server.SimpleHTTPRequestHandler):
    racine, demandes, pannes = '', [], []

    def log_message(self, *a):
        pass

    def do_HEAD(self):
        p = os.path.join(self.racine, urllib.parse.unquote(self.path.split('?')[0]).lstrip('/'))
        self.send_response(200 if os.path.isfile(p) else 404)
        self.send_header('Content-Length', str(os.path.getsize(p)) if os.path.isfile(p) else '0')
        self.end_headers()

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        if u.path == '/':  # la liste publique, au format de S3, deux noms à la fois
            q = dict(urllib.parse.parse_qsl(u.query))
            noms = sorted(os.path.relpath(os.path.join(d, f), self.racine) for d, _, fs in os.walk(self.racine) for f in fs)
            noms = [n for n in noms if n.startswith(q['prefix'])]
            a = int(q.get('continuation-token', '0'))
            corps = '<ListBucketResult>' + ''.join(f'<Contents><Key>{n}</Key></Contents>' for n in noms[a:a + 2]) \
                + (f'<NextContinuationToken>{a + 2}</NextContinuationToken>' if a + 2 < len(noms) else '') + '</ListBucketResult>'
            return self.rends(200, corps.encode())
        p = os.path.join(self.racine, urllib.parse.unquote(u.path).lstrip('/'))
        a, b = (int(x) for x in self.headers['Range'].split('=')[1].split('-'))
        if self.pannes:  # un serveur occupé, puis une réponse coupée : la lecture recommence
            code = self.pannes.pop()
            if code:
                return self.rends(code, b'')
            self.send_response(206)
            self.send_header('Content-Length', str(b - a + 1))
            self.end_headers()
            self.wfile.write(b'x')
            return self.connection.close()
        with open(p, 'rb') as f:
            f.seek(a)
            corps = f.read(b - a + 1)
        self.demandes.append(len(corps))
        self.rends(206, corps)

    def rends(self, code, corps):
        self.send_response(code)
        self.send_header('Content-Length', str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)


class Threads(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True

    def handle_error(self, *a):
        pass


@unittest.skipUnless(PRET, 'h5py, netCDF4 ou numpy manquent')
class Miroir(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix='meteo-miroir-')
        Serveur.racine, Serveur.demandes, Serveur.pannes = cls.tmp, [], []
        cls.srv = Threads(('127.0.0.1', 0), Serveur)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.base = f'http://127.0.0.1:{cls.srv.server_port}'
        cls.fichiers()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        shutil.rmtree(cls.tmp, ignore_errors=True)

    @classmethod
    def ecrit(cls, dossier, code, nom, a, b, valeurs, prevision, mois):
        """un fichier du NCAR : la grille entière (721 × 1440), mais seuls les carreaux de la zone sont écrits"""
        import h5py
        import numpy as np
        d = os.path.join(cls.tmp, dossier, mois)
        os.makedirs(d, exist_ok=True)
        I, J = M.indices(LATS, LONS)
        with h5py.File(os.path.join(d, f'{dossier}.{code}.ll025sc.{a:%Y%m%d%H}_{b:%Y%m%d%H}.nc'), 'w') as f:
            f['latitude'], f['longitude'] = np.linspace(90, -90, 721), np.arange(1440) * 0.25
            if prevision:
                departs = [a + dt.timedelta(hours=12 * k) for k in range(int((b - a).total_seconds() // 43200))]
                f['forecast_initial_time'], f['forecast_hour'] = np.array([heure(t) for t in departs], dtype='i4'), np.arange(1, 13, dtype='i4')
                f['forecast_initial_time'].attrs['units'] = 'hours since 1900-01-01 00:00:00'
                temps, morceau = (len(departs), 12), (1, 12)
                quand = [[t + dt.timedelta(hours=h) for h in range(1, 13)] for t in departs]
            else:
                heures = [a + dt.timedelta(hours=h) for h in range(int((b - a).total_seconds() // 3600) + 1)]
                f['time'] = np.array([heure(t) for t in heures], dtype='i4')
                f['time'].attrs['units'] = np.bytes_('hours since 1900-01-01 00:00:00')
                temps, morceau, quand = (len(heures),), (min(27, len(heures)),), heures
            v = f.create_dataset(nom, temps + (721, 1440), 'f4', chunks=morceau + (24, 48), compression='gzip', compression_opts=1, shuffle=True, fillvalue=9.999e20)
            plat = [t for L in quand for t in L] if prevision else quand
            for cote in ([k for k, lo in enumerate(LONS) if lo < 0], [k for k, lo in enumerate(LONS) if lo >= 0]):  # l'ouest puis l'est de Greenwich
                bloc = np.array([[[valeurs(t, la, LONS[k]) for k in cote] for la in LATS] for t in plat], dtype='f4').reshape(temps + (len(LATS), len(cote)))
                v[..., min(I):max(I) + 1, J[cote[0]]:J[cote[-1]] + 1] = bloc

    @classmethod
    def fichiers(cls):
        j1, j16, f1 = dt.datetime(2001, 1, 1), dt.datetime(2001, 1, 16, 6), dt.datetime(2001, 2, 1, 6)
        an = lambda c, n, v: cls.ecrit(M.AN, c, n, j1, dt.datetime(2001, 1, 31, 23), v, False, '200101')
        an('128_167_2t', 'VAR_2T', lambda t, la, lo: 273.15 + t.hour + lo * 4)  # un degré de plus par carreau vers l'est
        an('128_164_tcc', 'TCC', lambda t, la, lo: 0.5)
        cls.ecrit(M.AN, '128_168_2d', 'VAR_2D', j1, j1, lambda t, la, lo: 0, False, '200101')  # un autre champ, à ne pas prendre
        for code, nom, v in (('128_142_lsp', 'LSP', lambda t, la, lo: 0.0004 if t.hour == 3 else 0), ('128_143_cp', 'CP', lambda t, la, lo: 0.0006 if t.hour == 3 else 0),
                             ('128_144_sf', 'SF', lambda t, la, lo: 0.002 if t.day == 1 and t.hour == 5 and t.year == 2001 else 0)):
            for a, b, m in ((dt.datetime(2000, 12, 16, 6), dt.datetime(2001, 1, 1, 6), '200012'), (dt.datetime(2001, 1, 1, 6), j16, '200101'), (j16, f1, '200101')):
                cls.ecrit(M.CUMUL, code, nom, a, b, v, True, m)
        for a, b, m in ((dt.datetime(2000, 12, 16, 6), dt.datetime(2001, 1, 1, 6), '200012'), (dt.datetime(2001, 1, 1, 6), j16, '200101'), (j16, f1, '200101')):
            cls.ecrit(M.RAFALES, '128_049_10fg', 'VAR_10FG', a, b, lambda t, la, lo: t.day, True, m)
        t = dt.datetime(1979, 1, 1)
        cls.ecrit(M.FIXE, '128_172_lsm', 'LSM', t, t, lambda t, la, lo: 0 if (la, lo) in ((51.0, 0.5), (50.5, -0.5)) else 1, False, '197901')
        cls.ecrit(M.FIXE, '128_129_z', 'Z', t, t, lambda t, la, lo: 980.665, False, '197901')

    def lance(self, tmp, years=(2001, 2001)):
        db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
        db.executescript(F.SCHEMA)
        try:
            B.do_era5(db, years, (51.0, -0.5, 50.5, 0.5), [(51.0, -0.5, 50.5, 0.5)], os.path.join(tmp, 'era5'), 6, True, miroir=self.base)
        finally:
            db.close()

    def test_un_mois(self):
        tmp = tempfile.mkdtemp(prefix='meteo-miroir-db-')
        Serveur.demandes.clear()
        Serveur.pannes[:] = [503, None]
        try:
            self.lance(tmp)
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='era5-2001'").fetchone()[0], 'ok')
            self.assertRegex(db.execute("SELECT value FROM meta WHERE key='era5-copie'").fetchone()[0],
                             r'^NSF NCAR Curated .* was accessed on 20\d\d-\d\d-\d\d from https://registry\.opendata\.aws/nsf-ncar-era5\. .*https://doi\.org/10\.5065/BH6N-5N20 \(CC BY 4\.0\)$')
            pack = sqlite3.connect(':memory:')
            pack.executescript(F.SCHEMA)
            F.add_sources(pack, ['era5'], 2025, db)
            court, entier = pack.execute("SELECT mention, licence FROM sources WHERE id='era5'").fetchone()
            self.assertRegex(court, r'Copernicus.*\[2025\] — copie du NCAR \(doi:10\.5065/BH6N-5N20\)$')
            self.assertRegex(entier, r'^CC BY 4\.0 \(licence Copernicus\) ; lu en partie dans la copie du NCAR : NSF NCAR Curated .*BH6N-5N20 \(CC BY 4\.0\)$')
            pack.close()
            G = {(la, lo): i for i, la, lo in db.execute("SELECT id, lat, lon FROM grid WHERE source='era5'")}
            self.assertEqual(len(G), 13, 'les 15 carreaux moins les 2 en mer')
            for (la, lo), i in G.items():
                step, c = F.decode(db.execute('SELECT blob FROM grid_daily WHERE grid_id=?', (i,)).fetchone()[0])
                d = round(lo * 4) * 10  # le décalage de ce carreau, en dixièmes de degré
                self.assertEqual((len(c['TN']), c['TN'][0], c['TX'][0], c['TN'][30], c['TX'][30]), (31, d, 230 + d, d, 230 + d), (la, lo))
                self.assertEqual((c['RR'][0], c['RR'][30], c['NN'][15]), (10, 10, 50), 'pluie = grandes masses d’air + averses')
                self.assertEqual((c['SN'][0], c['SN'][1]), (F_SN, 0), 'la neige de 5 h le 1er vient de la dernière prévision de décembre')
                self.assertEqual((c['FX'][0], c['FX'][14], c['FX'][30]), (10, 150, 310), 'les rafales du bon jour')
                step, h = F.decode(db.execute('SELECT blob FROM grid_hourly WHERE grid_id=?', (i,)).fetchone()[0])
                self.assertEqual((step, len(h['T']), h['T'][:5]), (6, 31 * 4, [d, 60 + d, 120 + d, 180 + d, d]))
            db.close()
            tout = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(self.tmp) for f in fs)
            self.assertLess(sum(Serveur.demandes), tout * 1.2, 'rien de téléchargé deux fois')
            self.assertEqual(sorted(os.listdir(os.path.join(tmp, 'era5'))), ['era5-lsm.nc'], 'les fichiers d’une année rangée sont effacés')
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_temoin(self):
        """la première fois, une année de Copernicus est relue dans la copie : pareille → on continue ; différente → on s'arrête, rien n'est écrit"""
        import numpy as np
        for ecart in (0, 1, 40):
            tmp = tempfile.mkdtemp(prefix='meteo-miroir-db-')
            try:
                self.lance(tmp)
                db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
                db.execute("DELETE FROM meta WHERE key='era5-copie'")  # comme si 2001 venait de Copernicus
                for g, blob in db.execute('SELECT grid_id, blob FROM grid_daily').fetchall():
                    c = F.decode(blob)[1]
                    c['TX'] = [None if v is None else v + ecart for v in c['TX']]
                    db.execute('UPDATE grid_daily SET blob=? WHERE grid_id=?', (F.encode(list(c.items())), g))
                db.commit()
                with self.assertRaises(B.Stop) as e:
                    self.lance(tmp, (2001, 2002))
                dit = (db.execute("SELECT value FROM meta WHERE key='era5-copie-verifiee'").fetchone() or [''])[0]
                if ecart < 2:  # (un arrondi) : la comparaison est gardée, et 2002, absente de la copie, reste à faire
                    self.assertIn('à refaire', str(e.exception))
                    self.assertRegex(dit, rf'^2001 : {31 * 13 * 6} valeurs comparées, .*TX {ecart}\b')
                else:
                    self.assertRegex(str(e.exception), r'pas les mêmes valeurs que Copernicus \(TX 2001-01 : 403 valeurs sur 403, jusqu’à 40\)')
                    self.assertEqual(dit, '')
                    self.assertIsNone(db.execute("SELECT 1 FROM meta WHERE key='era5-copie'").fetchone())
                self.assertEqual([x for x in os.listdir(os.path.join(tmp, 'era5')) if 'temoin' in x], [])
                db.close()
            finally:
                shutil.rmtree(tmp, ignore_errors=True)

    def test_neige_en_cm(self):
        """les années rangées avant avaient la neige en cm d'eau (2 mm d'eau → 0) : elle seule est relue, une fois ; si elle ne redonne pas l'ancienne valeur, rien n'est écrit"""
        tmp = tempfile.mkdtemp(prefix='meteo-miroir-db-')
        try:
            self.lance(tmp)
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            lit = lambda: {g: F.decode(b)[1] for g, b in db.execute('SELECT grid_id, blob FROM grid_daily').fetchall()}
            bon = lit()
            self.assertEqual({c['SN'][0] for c in bon.values()}, {2})

            def avant(jour2):
                for g, c in bon.items():
                    db.execute('UPDATE grid_daily SET blob=? WHERE grid_id=?', (F.encode(list(dict(c, SN=[0, jour2] + [0] * 29).items())), g))
                db.execute("DELETE FROM meta WHERE key='neige-2001'")
                db.commit()
            avant(0)
            self.lance(tmp)
            self.assertEqual(lit(), bon, 'la neige est revenue en cm, le reste n’a pas bougé')
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='neige-2001'").fetchone()[0], 'cm')
            Serveur.demandes.clear()
            self.lance(tmp)
            self.assertEqual(sum(Serveur.demandes), 0, 'déjà relue : rien n’est redemandé')
            avant(3)  # 3 cm d'eau le 2 janvier, alors que la copie n'en a pas : quelque chose ne va pas
            with self.assertRaises(B.Stop) as e:
                self.lance(tmp)
            self.assertIn('ne correspond pas', str(e.exception))
            self.assertEqual({c['SN'][1] for c in lit().values()}, {3}, 'rien n’a été écrit')
            # sans la copie : au moment de ranger le pack, la même unité que les autres années
            pack = sqlite3.connect(':memory:')
            pack.executescript(F.SCHEMA)
            B.merge_grid(db, pack, 'era5')
            self.assertEqual({F.decode(b)[1]['SN'][1] for (b,) in pack.execute('SELECT blob FROM grid_daily')}, {30})
            pack.close()
            db.close()
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_mois_absent(self):
        """une année que la copie n'a pas : rien n'est inventé, l'année reste à faire"""
        tmp = tempfile.mkdtemp(prefix='meteo-miroir-db-')
        try:
            with self.assertRaises(B.Stop) as e:
                self.lance(tmp, (2002, 2002))
            self.assertIn('à refaire', str(e.exception))
            db = sqlite3.connect(os.path.join(tmp, 'rea.sqlite'))
            self.assertIsNone(db.execute("SELECT 1 FROM meta WHERE key='era5-2002'").fetchone())
            db.close()
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


F_SN = 2  # 2 mm d'eau en un jour ≈ 2 cm de neige fraîche

if __name__ == '__main__':
    unittest.main(verbosity=1)
