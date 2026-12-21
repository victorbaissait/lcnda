#!/usr/bin/env python3
"""🌊 Fleuves et bassins, packs OpenStreetMap par pays (scripts/fleuves-bassins/osm.py), SANS Internet ni osmium :
un petit texte OPL inventé (le format de « osmium cat -f opl,locations_on_ways=true ») → le pack, relu.

    python3 tests/test_fleuves_osm.py

Vérifie : les chemins river/canal/stream, le nom (name:fr d'abord), les relations type=waterway, l'affluent posé sur un nœud du
milieu de la rivière (même bassin), le « destination » qui réunit deux réseaux, le canal qui ne réunit PAS deux bassins, le petit
réseau rattaché au grand fleuve Natural Earth le plus proche, sinon « autre » ; la licence ODbL et l'attribution dans le pack ;
sans les ruisseaux quand le fichier est trop gros ; le choix des extraits Geofabrik (index inventé) ; le chemin d'extrait refusé.
"""
import gzip
import importlib.util
import json
import os
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('fb_osm', os.path.join(ROOT, 'scripts', 'fleuves-bassins', 'osm.py'))
O = importlib.util.module_from_spec(spec)
spec.loader.exec_module(O)


def way(wid, tags, nodes):
    t = ','.join('%s=%s' % (k, v.replace(' ', '%20%').replace(',', '%2c%')) for k, v in tags.items())
    return 'w%d v1 dV c0 t i0 u T%s N%s' % (wid, t, ','.join('n%dx%.7fy%.7f' % (n, x, y) for n, x, y in nodes))


def line(n0, x0, y0, x1, y1, steps=10):
    return [(n0 + i, x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps) for i in range(steps + 1)]


def fixture(d):
    meuse1 = line(100, 5.0, 50.0, 5.0, 50.3)             # ≈ 33 km vers le nord
    meuse2 = [meuse1[-1]] + line(111, 5.0, 50.3, 5.0, 50.6)[1:]
    ourthe = line(200, 5.4, 50.1, 5.0, 50.15, 8)          # se jette sur un nœud du milieu de meuse1
    ourthe[-1] = meuse1[5]
    ruis = line(300, 5.3, 50.2, 5.2, 50.12, 4)            # un ruisseau sans nom qui finit sur l'Ourthe
    ruis[-1] = ourthe[2]
    escaut = line(400, 3.5, 50.0, 3.5, 50.5)              # un autre bassin
    lys = line(500, 3.0, 50.8, 3.2, 50.75, 4)             # pas touchée par l'Escaut : réunie par « destination »
    canal = line(600, 3.5, 50.4, 5.0, 50.45, 6)           # relie l'Escaut à la Meuse : ne doit PAS réunir les bassins
    canal[0] = escaut[8]
    canal[-1] = meuse2[5]
    seul = line(700, 4.2, 49.4, 4.21, 49.41, 2)           # un petit ruisseau isolé, près d'un fleuve Natural Earth
    perdu = line(800, 10.0, 40.0, 10.01, 40.01, 2)        # loin de tout : « autre »
    lines = [
        way(1, {'waterway': 'river', 'name': 'Maas', 'name:fr': 'Meuse'}, meuse1),
        way(2, {'waterway': 'river', 'name': 'Maas', 'name:fr': 'Meuse'}, meuse2),
        way(3, {'waterway': 'river', 'name': 'Ourthe'}, ourthe),
        way(4, {'waterway': 'stream'}, ruis),
        way(5, {'waterway': 'river', 'name': 'Schelde', 'name:fr': 'Escaut'}, escaut),
        way(6, {'waterway': 'river', 'name': 'Leie', 'name:fr': 'Lys'}, lys),
        way(7, {'waterway': 'canal', 'name': 'Canal Albert'}, canal),
        way(8, {'waterway': 'stream', 'name': 'Ru du Moulin'}, seul),
        way(9, {'waterway': 'stream'}, perdu),
        'r10 v1 dV c0 t i0 u Ttype=waterway,waterway=river,name=Maas,name:fr=Meuse Mw1@main_stream,w2@main_stream',
        'r11 v1 dV c0 t i0 u Ttype=waterway,waterway=river,name=Leie,name:fr=Lys,destination=Schelde Mw6@main_stream',
        'r12 v1 dV c0 t i0 u Ttype=waterway,waterway=river,name=Schelde,name:fr=Escaut Mw5@main_stream',
    ]
    p = os.path.join(d, 'be.opl')
    with open(p, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    monde = os.path.join(d, 'monde.json.gz')
    with gzip.open(monde, 'wt', encoding='utf-8') as f:
        json.dump({'v': 1, 'kind': 'fleuves', 'basins': {'w0': {'name': 'Oise'}}, 'rows': [['w0', 4, 'Oise', [[4.1, 49.3, 4.2, 49.4, 4.3, 49.5]]]]}, f)
    return p, monde


class Osm(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.opl, self.monde = fixture(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def build(self, **kw):
        out = os.path.join(self.tmp.name, 'tl-fleuves_osm_be.json.gz')
        O.build_osm('be', [self.opl], out, monde=self.monde, osm_date='2026-12-20T00:00:00Z', extracts=['europe/belgium'], **kw)
        with gzip.open(out, 'rt', encoding='utf-8') as f:
            return json.load(f)

    def test_pack(self):
        j = self.build()
        self.assertEqual(j['kind'], 'fleuves')
        self.assertEqual(j['scope'], 'osm_be')
        self.assertIn('ODbL', j['licence'])
        self.assertEqual(j['licence_url'], 'https://opendatacommons.org/licenses/odbl/1-0/')
        self.assertEqual(j['url'], 'https://www.openstreetmap.org/copyright')
        self.assertIn('OpenStreetMap', j['attribution'])
        self.assertTrue(j['streams'])
        by = {}
        for r in j['rows']:
            self.assertEqual(len(r), 5)
            self.assertRegex(r[0], r'^[a-z0-9]{1,8}$')
            self.assertIn(r[0], j['basins'])
            self.assertIn(r[4], 'rcs')
            self.assertTrue(1 <= r[1] <= 5)
            for a in r[3]:
                self.assertTrue(len(a) >= 4 and len(a) % 2 == 0)
                self.assertTrue(all(round(v, 4) == v for v in a))
            by.setdefault(r[2] or ('~' + r[4]), []).append(r)
        # la Meuse : une seule ligne recousue (relation, deux chemins), nom français
        self.assertEqual(len(by['Meuse']), 1)
        self.assertEqual(len(by['Meuse'][0][3]), 1)
        meuse = by['Meuse'][0][0]
        self.assertEqual(j['basins'][meuse]['name'], 'Meuse')
        self.assertEqual(by['Ourthe'][0][0], meuse, 'affluent posé sur un nœud du milieu : même bassin')
        self.assertEqual(by['~s'][0][0], meuse, 'le ruisseau sans nom suit l’Ourthe')
        self.assertEqual(by['~s'][0][1], 1, 'ruisseau : classe 1')
        escaut = by['Escaut'][0][0]
        self.assertNotEqual(escaut, meuse, 'le canal ne réunit pas deux bassins')
        self.assertEqual(by['Lys'][0][0], escaut, '« destination » réunit la Lys à l’Escaut')
        self.assertIn(by['Canal Albert'][0][0], (escaut, meuse))
        self.assertEqual(by['Canal Albert'][0][4], 'c')
        self.assertEqual(j['basins'][by['Ru du Moulin'][0][0]]['name'], 'Oise', 'Natural Earth le plus proche')
        perdu = [r for r in j['rows'] if r[3][0][0] == 10.0]
        self.assertEqual(perdu[0][0], 'x')
        self.assertEqual(j['basins']['x']['name'], 'Autres cours d’eau')
        self.assertEqual(j['rows'][0][1], max(r[1] for r in j['rows']), 'les grands d’abord')

    def test_sans_ruisseaux(self):
        j = self.build(max_mo=0.0001)
        self.assertFalse(j['streams'])
        self.assertTrue(j['streams_dropped'])
        self.assertFalse(any(r[4] == 's' for r in j['rows']))
        j = self.build(streams='non')
        self.assertFalse(any(r[4] == 's' for r in j['rows']))

    def test_extraits(self):
        idx = {'features': [
            {'properties': {'id': 'europe', 'urls': {'pbf': 'https://download.geofabrik.de/europe-latest.osm.pbf'}}},
            {'properties': {'id': 'belgium', 'parent': 'europe', 'iso3166-1:alpha2': ['BE'], 'urls': {'pbf': 'https://download.geofabrik.de/europe/belgium-latest.osm.pbf'}}},
            {'properties': {'id': 'great-britain', 'parent': 'europe', 'iso3166-1:alpha2': ['GB'], 'urls': {'pbf': 'https://download.geofabrik.de/europe/great-britain-latest.osm.pbf'}}},
            {'properties': {'id': 'austria', 'parent': 'europe', 'iso3166-1:alpha2': ['AT'], 'urls': {'pbf': 'https://download.geofabrik.de/europe/austria-latest.osm.pbf'}}},
            {'properties': {'id': 'us', 'parent': 'north-america', 'iso3166-1:alpha2': ['US']}},
            {'properties': {'id': 'us/texas', 'parent': 'us', 'urls': {'pbf': 'https://download.geofabrik.de/north-america/us/texas-latest.osm.pbf'}}},
            {'properties': {'id': 'us/utah', 'parent': 'us', 'urls': {'pbf': 'https://download.geofabrik.de/north-america/us/utah-latest.osm.pbf'}}},
        ]}
        self.assertEqual(O.extracts_for('be', idx), ['europe/belgium'])
        self.assertEqual(O.extracts_for('gb', idx), ['europe/great-britain'], 'united-kingdom absent : great-britain')
        self.assertEqual(O.extracts_for('at', idx), ['europe/austria'], 'un pays ajouté : trouvé par son code')
        self.assertEqual(O.extracts_for('us', idx), ['north-america/us/texas', 'north-america/us/utah'])
        self.assertEqual(len(O.extracts_for('us')), 52)
        self.assertEqual(len(O.extracts_for('ca')), 13)
        self.assertEqual(len(O.extracts_for('ru')), 7, 'Russie d’Europe seulement')
        self.assertNotIn('russia/siberian-fed-district', O.extracts_for('ru'))
        self.assertEqual(O.extracts_for('ru', {'features': [{'properties': {'id': 'russia'}}, {'properties': {'id': 'central-fed-district', 'parent': 'russia',
            'urls': {'pbf': 'https://download.geofabrik.de/russia/central-fed-district-latest.osm.pbf'}}}, {'properties': {'id': 'siberian-fed-district', 'parent': 'russia',
            'urls': {'pbf': 'https://download.geofabrik.de/russia/siberian-fed-district-latest.osm.pbf'}}}]}), ['russia/central-fed-district'])
        with self.assertRaises(ValueError):
            O.extracts_for('sm', idx)
        with self.assertRaises(ValueError):
            O.extracts_for('b;rm')
        with self.assertRaises(ValueError):
            O.download('../etc/passwd', os.path.join(self.tmp.name, 'x'))


if __name__ == '__main__':
    unittest.main(verbosity=2)
