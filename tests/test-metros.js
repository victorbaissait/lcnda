#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🚇 Métros, trams et gares du monde (assets/js/heritage-metros.js, lib/grands_packs.php lot « u », scripts/metros-monde/,
 * assets/data/geo/metros-monde.json, .github/workflows/metros-monde.yml) :
 *     node tests/test-metros.js
 * Un réseau inventé, Valombre (tests/fixtures/metros/valombre-essai.osm : deux lignes de métro qui se croisent à « Gare de Valombre »,
 * un tram, une sortie de métro, une gare fermée, une ancienne voie de tram ; wikidata-essai.json : dates, une image libre et une non
 * libre, une gare disparue, deux réseaux de tram d'autrefois), passé par les VRAIS scripts (sources.sh avec osmium, build.js).
 * 1. Sans serveur : le pack de la ville et celui du pays (lignes dans l'ordre, couleurs, correspondance, quais fondus, sorties,
 *    image libre seulement, gare fermée de Wikidata, anciennes voies, réseaux de tram), le sommaire (taille, sha256), l'index ;
 *    l'index livré, le catalogue, les licences, l'atelier (déclenché seulement à la main ; l'envoi ne fait que l'enregistrer).
 * 2. Serveur (php -S, port 20930) et navigateur (Playwright, sinon sauté) : la version GitHub remplacée par un dossier local ;
 *    🧰 Données → liste pas installée → 📦 → « ⤓ Télécharger le métro et le tram de Valombre (≈ …) » → installé (vérifié, rangé) ;
 *    la liste et ses filtres (ville, ligne, année d'ouverture, fermée) ; la fiche d'une station (dates, lignes, image et son crédit,
 *    sources ↗) ; le plan de métro « 🚇 Un vrai réseau… » ; « près de chez l'ancêtre » (seulement ce qui était déjà ouvert) ;
 *    🗑 puis ↶ ; consultation : rien ne se télécharge, rien ne part ; 390 px clair et sombre ; aucune erreur JS ; rien hors de 127.0.0.1.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {spawn, spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const FIXD = path.join(__dirname, 'fixtures/metros');
const PORT = Number(process.env.METROS_PORT || 20930);
let failed = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split("\n").slice(0, +(process.env.MTR_LINES || 7)).join('\n  ')); } };
const src = f => fs.readFileSync(path.join(root, f), 'utf8');
const B = require('../scripts/metros-monde/build.js');
const WD = require('../scripts/metros-monde/wikidata.js');

/* ── 1. les scripts, sur le réseau inventé ── */
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-metros-')), srcDir = path.join(work, 'src'), out = path.join(work, 'sortie');
const envB = {...process.env, LCNDA_METROS_CATALOGUE: path.join(FIXD, 'catalogue-essai.json'), LCNDA_METROS_LOCAL: path.join(FIXD, 'valombre-essai.osm'), LCNDA_METROS_DATE: '2026-12-05'};
let ville = null, pays = null, osmiumOk = !spawnSync('osmium', ['--version']).error;

async function scripts() {
    await t('sources.sh (osmium) puis build.js : le pack de Valombre et celui de la France ; le sommaire et l’index', async () => {
        if (!osmiumOk) { console.log('  … osmium absent : OPL d’essai pris tel quel'); }
        for (const [k, id] of [['ville', 'valombre'], ['pays', 'FR']]) {
            const d = path.join(srcDir, `${k}-${id}`); fs.mkdirSync(d, {recursive: true});
            if (osmiumOk) { const r = spawnSync('bash', [path.join(root, 'scripts/metros-monde/sources.sh'), k, id, srcDir], {env: envB, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr + r.stdout); assert.match(r.stdout, /OpenStreetMap/); }
            else fs.copyFileSync(path.join(FIXD, `${k}-essai.opl`), path.join(d, 'osm.opl'));
            const j = JSON.parse(fs.readFileSync(path.join(FIXD, 'wikidata-essai.json'), 'utf8'));
            fs.writeFileSync(path.join(d, 'wd.json'), JSON.stringify(j.wd)); fs.writeFileSync(path.join(d, 'img.json'), JSON.stringify(j.img));
            const r = spawnSync(process.execPath, [path.join(root, 'scripts/metros-monde/build.js'), k, id, srcDir, out], {env: envB, encoding: 'utf8'});
            assert.equal(r.status, 0, r.stderr + r.stdout);
        }
        ville = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(out, 'tu-metro_fr_valombre.json.gz'))));
        pays = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(out, 'tu-gares_fr.json.gz'))));
        const m = JSON.parse(fs.readFileSync(path.join(out, 'telech-u-manifest.json'), 'utf8'));
        for (const id of ['tu-metro_fr_valombre', 'tu-gares_fr']) { const buf = fs.readFileSync(path.join(out, id + '.json.gz'));
            assert.deepEqual([m.packs[id].size, m.packs[id].sha256, m.packs[id].name], [buf.length, crypto.createHash('sha256').update(buf).digest('hex'), id + '.json.gz']);
            assert.match(m.packs[id].licence, /ODbL 1\.0.*CC0.*Commons/); assert.equal(m.packs[id].built, '2026-12-05'); }
        const ix = JSON.parse(fs.readFileSync(path.join(out, 'metros-monde.json'), 'utf8'));
        const e = ix.villes.find(x => x.p === 'valombre'); assert.ok(e.size > 0 && e.stations === ville.rows.length && e.lines === 3, JSON.stringify(e)); assert.deepEqual(e.modes, ['subway', 'tram']);
        assert.equal(ix.pays.find(x => x.c === 'FR').systems, 2);
    });
    await t('la ville : lignes dans l’ordre, couleurs, correspondance, quais de tram fondus, sortie comptée, arrêt sans station, dates', () => {
        const F = ville.fields, row = n => ville.rows.filter(r => r[F.indexOf('name')] === n).map(r => Object.fromEntries(F.map((k, i) => [k, r[i]])));
        const L = Object.fromEntries(ville.lines.map(l => [l.ref, l])), name = id => ville.rows.find(r => r[0] === id)[1];
        assert.deepEqual(L['1'].stops.map(name), ['Mazaud', 'Lacombe', 'Gare de Valombre', 'Durand'], 'route_master : la plus longue des deux directions');
        assert.deepEqual(L['2'].stops.map(name), ['Les Tilleuls', 'Place Lacombe', 'Gare de Valombre', 'Valombre-Sud']);
        assert.deepEqual(L['1'].geo, [[[45.1, 4.18], [45.102, 4.195], [45.1, 4.21]]], 'le tracé : deux voies mises bout à bout (la 2e à l’envers), le point presque aligné retiré');
        assert.equal(L['2'].geo, undefined, 'pas de voie dans la relation : pas de tracé');
        const mzId = ville.rows.find(r => r[1] === 'Mazaud' && r[2] === 'metro')[0];
        assert.deepEqual(ville.exits[mzId], [[45.1002, 4.1801, '1', '', '', '', 0, 'node/310'], [45.0998, 4.1799, '2', 'Place Mazaud', 'y', 'lift', 1, 'node/311']], 'les sorties : numéro, nom, fauteuil, ascenseur, sortie seulement');
        assert.deepEqual(L.T1.stops.map(name), ['Mazaud', 'Hôtel de Ville', 'Les Tilleuls']);
        assert.deepEqual([L['1'].colour, L['2'].colour, L.T1.colour], ['#ffcd00', '#0055a4', '#e3000f'], 'colour= (et « blue » → #0055a4)');
        assert.deepEqual([L['1'].opened, L['2'].opened, L.T1.opened, L['1'].wd], [1902, 1911, 2001, 'Q90000010']);
        const g = row('Gare de Valombre'); assert.equal(g.length, 2, 'la station de métro et la grande gare');
        assert.deepEqual(g.find(x => x.kind === 'metro').lines.sort(), ['r100', 'r110'], 'correspondance des lignes 1 et 2');
        assert.deepEqual([g.find(x => x.kind === 'gare').opened, g.find(x => x.kind === 'gare').wd], [1857, 'Q90000002']);
        const mz = row('Mazaud'); assert.equal(mz.length, 2, 'métro + tram (les deux quais du tram fondus)');
        const mm = mz.find(x => x.kind === 'metro'); assert.deepEqual([mm.opened, mm.entrances, mm.img, mm.wd], [1902, 2, 'Station Mazaud.jpg', 'Q90000001']);
        assert.equal(row('Hôtel de Ville')[0]?.kind, 'tram', 'un arrêt sans station dessinée devient la station');
        const sr = row('Valombre-Saint-Roch')[0]; assert.deepEqual([sr.state, sr.opened, sr.closed, sr.src], ['closed', 1870, 1938, ['wd']], 'gare disparue, seulement dans Wikidata');
        assert.equal(row('Lacombe-les-Bois').length, 0, 'hors du cercle de la ville');
        assert.deepEqual(Object.keys(ville.images), ['Station Mazaud.jpg'], 'seulement l’image à licence libre');
        assert.match(ville.images['Station Mazaud.jpg'].d, /^data:image\/png;base64,/); assert.equal(ville.images['Station Mazaud.jpg'].a, 'Jean DURAND'); assert.equal(ville.images['Station Mazaud.jpg'].l, 'CC BY-SA 4.0');
        assert.deepEqual(ville.old.map(o => [o.name, o.from, o.to, o.km > 2, o.osm.length]), [['Ancien tramway de Valombre', 1898, 1934, true, 2]], 'les deux chemins de l’ancienne voie réunis');
        assert.match(ville.attribution, /contributeurs d’OpenStreetMap/); assert.match(ville.licence, /ODbL/);
        assert.ok(!/logo/i.test(JSON.stringify(ville)), 'pas de logo');
    });
    await t('le pays : gares ouvertes et fermées (OSM et Wikidata), lignes de Wikidata, réseaux de tram d’autrefois', () => {
        const F = pays.fields, get = n => { const r = pays.rows.find(x => x[F.indexOf('name')] === n); return r && Object.fromEntries(F.map((k, i) => [k, r[i]])); };
        assert.deepEqual([get('Valombre-Faubourg').state, get('Valombre-Faubourg').opened, get('Valombre-Faubourg').closed], ['closed', 1870, 1939], 'disused:railway=station');
        assert.deepEqual([get('Lacombe-les-Bois').kind, get('Lacombe-les-Bois').lines], ['halte', ['Q90000011']]);
        assert.deepEqual(pays.lines.map(l => l.name).sort(), ['Ligne de Valombre à Lacombe-les-Bois', 'Métro 1 de Valombre']);
        assert.deepEqual(pays.systems.map(s => [s.name, s.opened, s.closed]), [['Tramway à chevaux de Lacombe', 1880, 1912], ['Tramway de Valombre', 1898, 1934]]);
        assert.equal(pays.systems[1].place, 'Valombre');
    });
    await t('petites fonctions : années, licences libres (NC/ND refusées), requêtes Wikidata (classes vérifiées), noms des packs', () => {
        assert.deepEqual(['1900-07-19', '~1900', '1900s', 'before 1910', 'x', ''].map(B.yearOf), [1900, 1900, 1900, 1910, null, null]);
        for (const ok of ['CC BY-SA 4.0', 'CC BY 2.0', 'CC0', 'Public domain', 'PD-old', 'CC BY-SA 3.0 de']) assert.equal(WD.openLicence(ok), true, ok);
        for (const no of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'CC BY-NC-SA 3.0', 'Fair use', '', 'All rights reserved']) assert.equal(WD.openLicence(no), false, no);
        const q = WD.queries('ville', {lat: 45.1, lon: 4.2, r: 5}); for (const c of ['Q55488', 'Q928830', 'Q2175765', 'Q4663385', 'P1619', 'P3999', 'P18', 'P81', 'wikibase:box']) assert.ok(q.stations.includes(c) || q.lines.includes(c), c);
        const qp = WD.queries('pays', {c: 'FR', wd: 'Q142'}); assert.ok(qp.systems.includes('wd:Q12162186') && !qp.systems.includes('Q5639'), 'réseau de tramway = Q12162186 (Q5639 est le trolleybus)');
        assert.equal(WD.fileOf('http://commons.wikimedia.org/wiki/Special:FilePath/Gare%20de%20X.jpg'), 'Gare de X.jpg');
        assert.equal(B.packOf('ville', 'paris', 'FR'), 'tu-metro_fr_paris'); assert.equal(B.packOf('pays', 'FR'), 'tu-gares_fr');
    });
    await t('l’index livré, le catalogue, les licences, la doc ; aucun pack tu-* livré ; l’atelier ne fabrique rien à l’envoi', () => {
        const cat = JSON.parse(src('scripts/metros-monde/villes.json')), ix = JSON.parse(src('assets/data/geo/metros-monde.json'));
        assert.ok(cat.villes.length >= 60 && cat.pays.length >= 15);
        for (const v of cat.villes) { assert.match(v.p, /^[a-z]{2,8}$/); assert.ok(ix.villes.some(e => e.pack === `tu-metro_${v.c.toLowerCase()}_${v.p}` && e.n === v.n), v.p); assert.match(`tu-metro_${v.c.toLowerCase()}_${v.p}`, /^t[kluvw]-[a-z]+(_[a-z]{2,8}){0,2}$/); }
        for (const p of cat.pays) assert.ok(ix.pays.some(e => e.pack === `tu-gares_${p.c.toLowerCase()}`), p.c);
        assert.ok(ix.villes.some(e => e.n === 'Paris') && ix.pays.some(e => e.n === 'France'));
        assert.deepEqual(fs.readdirSync(path.join(root, 'assets/data')).filter(f => /^tu-/.test(f)), [], 'aucun pack tu-* livré');
        const lic = src('assets/data/geo/LICENCES.txt'); for (const w of ['metros-monde.json', 'tu-metro_', 'ODbL 1.0', 'CC0', 'Commons:Licensing', 'Citylines', 'Mobility Database', 'lien seulement']) assert.ok(lic.includes(w), w);
        const doc = src('docs/telechargements-metros.md'); for (const w of ['telech-u-metros', 'Q12162186', 'lien seulement', 'Citylines', 'Mobility Database', 'trainline']) assert.ok(doc.includes(w), w);
        const wf = src('.github/workflows/metros-monde.yml');
        assert.match(wf, /workflow_dispatch:/); assert.match(wf, /if: github\.event_name != 'push'/, 'l’envoi ne fait que l’enregistrer'); assert.match(wf, /paths: \['\.github\/workflows\/metros-monde\.yml'\]/);
        assert.match(wf, /telech-u-metros/); assert.ok(!/schedule:/.test(wf), 'jamais lancé tout seul');
        assert.match(src('lib/grands_packs.php'), /'u' => 'telech-u-metros'/); assert.match(src('lib/grands_packs_route.php'), /t\[kluvwy\]/);
        assert.match(src('index.php'), /<script src="assets\/js\/heritage-metros\.js\?v=\d+" defer><\/script>/); assert.match(src('index.php'), /assets\/css\/metros\.css\?v=\d+/);
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); for (const k of ['Stations de métro, arrêts de tram et gares (téléchargés)', 'Télécharger {w} (≈ {s})', '🚇 Un vrai réseau (métro, tram) d’une ville téléchargée…', 'Pendant sa vie, près de {p} :']) assert.ok(d[k], `${l} : ${k}`); }
    });
    await t('decouvrir-villes.js : réseaux en service seulement, ville du réseau (pas la région), fusion des proches, noms courts stables, plus petit extrait', () => {
        const D = require('../scripts/metros-monde/decouvrir-villes.js');
        const E = 'http://www.wikidata.org/entity/', u = v => ({value: E + v}), lit = v => ({value: String(v)}), pt = (lon, lat) => lit(`Point(${lon} ${lat})`);
        const sys = [
            {s: u('Q1'), sLabel: lit('Valombre Metro'), t: u('Q5503'), loc: u('Q100'), state: u('Q55654238')},
            {s: u('Q2'), sLabel: lit('Trams in Valombre'), t: u('Q12162186'), loc: u('Q100')},
            {s: u('Q3'), sLabel: lit('Tramway de Lacombe'), t: u('Q12162186'), loc: u('Q101'), end: lit('1934-01-01T00:00:00Z')},           // fermé
            {s: u('Q4'), sLabel: lit('Ancien tram de Mazaud'), t: u('Q12162186'), loc: u('Q102'), state: u('Q11639308')},                  // désaffecté
            {s: u('Q5'), sLabel: lit('Mazaud light rail'), t: u('Q1268865'), loc: u('Q103'), open: lit('2031-01-01T00:00:00Z')},          // pas encore ouvert
            {s: u('Q6'), sLabel: lit('Sud-Valombre tram'), t: u('Q12162186'), loc: u('Q104')},                                            // à 3 km : ajouté à Valombre
            {s: u('Q7'), sLabel: lit('Durand Stadtbahn'), t: u('Q2140646'), loc: u('Q105'), coord: pt(5.0, 46.0)},                         // région → la ville proche
            {s: u('Q8'), sLabel: lit('Paris tram T9'), t: u('Q12162186'), loc: u('Q106')}];                                                // déjà au catalogue
        const pl = (id, lon, lat, pop, cc, fr, en, cls) => [{p: u(id), coord: pt(lon, lat), pop: lit(pop), cc: lit(cc), l_fr: lit(fr), l_en: lit(en)}, ...cls.map(c => ({p: u(id), tl: lit(c)}))];
        const places = [...pl('Q100', 4.2, 45.1, 250000, 'FR', 'Valombre', 'Valombre', ['commune of France']), ...pl('Q104', 4.2, 45.073, 30000, 'FR', 'Sud-Valombre', 'South Valombre', ['commune of France']),
            ...pl('Q105', 5.5, 46.5, 4000000, 'FR', 'Région Durand', 'Durand Region', ['region of France']), ...pl('Q107', 5.01, 46.01, 120000, 'FR', 'Durand-Ville', 'Durand City', ['city', 'commune of France']),
            ...pl('Q106', 2.35, 48.86, 2100000, 'FR', 'Paris', 'Paris', ['city', 'commune of France'])];
        const systems = D.systemsOf(sys), P = D.placesOf(places);
        assert.deepEqual(systems.map(s => s.id).sort(), ['Q1', 'Q2', 'Q6', 'Q7', 'Q8'], 'fermés, désaffectés et pas encore ouverts laissés');
        assert.equal(D.isCity(P.get('Q105').cls), false); assert.equal(D.isCity(P.get('Q100').cls), true);
        // l'index Geofabrik : un pays et une région dedans (la région plus petite)
        const sq = (x0, y0, x1, y1) => ({type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]});
        const gf = {features: [{properties: {id: 'europe', urls: {pbf: 'https://download.geofabrik.de/europe-latest.osm.pbf'}}, geometry: sq(-20, 30, 40, 70)},
            {properties: {id: 'france', parent: 'europe', urls: {pbf: 'https://download.geofabrik.de/europe/france-latest.osm.pbf'}}, geometry: sq(-5, 41, 9, 51)},
            {properties: {id: 'rhone-alpes', parent: 'france', urls: {pbf: 'https://download.geofabrik.de/europe/france/rhone-alpes-latest.osm.pbf'}}, geometry: sq(3.5, 44, 7.5, 46.5)},
            {properties: {id: 'bourgogne', parent: 'france', bytes: 9e7}, geometry: sq(2.5, 45.995, 5.5, 48.5)}]};
        const ext = D.extractsOf(gf);
        assert.deepEqual(ext.map(e => e.path), ['europe', 'europe/france', 'europe/france/rhone-alpes', 'europe/france/bourgogne'], 'le chemin par la chaîne des parents');
        assert.equal(D.pickExtract(ext, 45.1, 4.2, 8).path, 'europe/france/rhone-alpes', 'le plus petit qui contient tout le cercle');
        assert.equal(D.pickExtract(ext, 48.86, 2.35, 25).path, 'europe/france');
        const cat = {villes: [{p: 'paris', c: 'FR', n: 'Paris', lat: 48.8566, lon: 2.3522, r: 25, geofabrik: 'europe/france/ile-de-france'}], pays: [], extraits: {}};
        const r = D.merge(cat, systems, P, ext, {near: {Q7: 'Q107'}, retired: ['valombr']});
        const V = Object.fromEntries(r.villes.map(v => [v.n, v]));
        assert.equal(r.villes[0].p, 'paris', 'les villes du catalogue gardent leur place et leur nom court'); assert.equal(V.Paris.wd, 'Q106'); assert.equal(V.Paris.geofabrik, 'europe/france', 'extrait refait');
        assert.deepEqual(Object.keys(V).sort(), ['Durand-Ville', 'Paris', 'Valombre'], 'Sud-Valombre ajouté à Valombre ; la région Durand → la ville proche');
        assert.deepEqual([V.Valombre.m, V.Valombre.k, V.Valombre.r, V.Valombre.geofabrik], [['metro', 'tram'], 'eu', 10, 'europe/france/rhone-alpes']);
        assert.equal(V.Valombre.p, 'valombre'); assert.deepEqual(V['Durand-Ville'].ns, {en: 'Durand City'}, 'seulement les noms qui diffèrent');
        assert.equal(D.newId('Valombre', 'FR', new Set(['valombre'])), 'valombfr'); assert.equal(D.newId('Ürümqi', 'CN', new Set()), 'urumqi'); assert.match(D.newId('東京', 'JP', new Set()), /^[a-z]{2,8}$/);
        assert.deepEqual([D.continentOf('RU', 37.6), D.continentOf('RU', 82.9), D.continentOf('TR', 28.97), D.continentOf('TR', 32.8), D.continentOf('BR', -46), D.continentOf('AU', 144)], ['eu', 'as', 'eu', 'as', 'sa', 'oc']);
        assert.ok(D.qSystems().includes('wd:Q5503') && D.qSystems().includes('wd:Q12162186') && D.qSystems().includes('P5817'));
    });
    await t('decouvrir-villes.js : réseaux sans ville rattrapés (centre des stations, chaîne P131, nom), réseaux d’autrefois laissés, cercle qui couvre les stations', async () => {
        const D = require('../scripts/metros-monde/decouvrir-villes.js');
        const E = 'http://www.wikidata.org/entity/', u = v => ({value: E + v}), lit = v => ({value: String(v)}), pt = (lon, lat) => lit(`Point(${lon} ${lat})`);
        const sys = [
            {s: u('Q1'), sLabel: lit('Tenerife Tram'), t: u('Q1268865'), loc: u('Q900')},          // l'île : le centre des stations → Santa Cruz, cercle jusqu'à La Laguna
            {s: u('Q2'), sLabel: lit('Optics Valley Tram'), t: u('Q12162186'), loc: u('Q910')},    // un quartier sans position → sa ville (P131)
            {s: u('Q3'), sLabel: lit('Tramways de l’Ariège'), t: u('Q12162186')},                   // ouvert en 1911, pas d'état : d'autrefois
            {s: u('Q4'), sLabel: lit('Edmonton Light Rail Transit'), t: u('Q1268865'), loc: u('Q930')}, // la province → le nom
            {s: u('Q5'), sLabel: lit('Q5'), t: u('Q12162186')},                                     // rien
            {s: u('Q6'), sLabel: lit('Wuyi Tram'), t: u('Q12162186')},
            {s: u('Q7'), sLabel: lit('Aarhus Letbane'), t: u('Q12162186'), loc: u('Q960'), coord: pt(9.5, 56.166666666), state: u('Q55654238')}]; // le point de sa région, recopié                             // seulement une ville-préfecture plus haut : pas assez précis
        const pl = (id, lon, lat, pop, cc, fr, cls) => [{p: u(id), ...(lon === null ? {} : {coord: pt(lon, lat)}), pop: lit(pop), cc: lit(cc), l_fr: lit(fr), l_en: lit(fr)}, ...cls.map(c => ({p: u(id), tl: lit(c)}))];
        const places = [...pl('Q900', -16.6, 28.3, 900000, 'ES', 'Tenerife', ['island']), ...pl('Q910', null, 0, 0, 'CN', 'Donghu', ['development zone']), ...pl('Q930', -115, 55, 4e6, 'CA', 'Alberta', ['province of Canada']), ...pl('Q960', 9.5, 56.166666666, 1.3e6, 'DK', 'Jutland-Central', ['region of Denmark'])];
        const world = {Q901: pl('Q901', -16.2546, 28.4682, 209000, 'ES', 'Santa Cruz de Tenerife', ['municipality of Spain']), Q902: pl('Q902', -16.3159, 28.4853, 158000, 'ES', 'San Cristóbal de La Laguna', ['municipality of Spain']),
            Q911: pl('Q911', 114.3, 30.59, 1.2e7, 'CN', 'Wuhan', ['sub-provincial city', 'megacity']), Q912: pl('Q912', 112, 31, 5.8e7, 'CN', 'Hubei', ['province of China']),
            Q940: pl('Q940', 118.17, 26.64, 2.7e6, 'CN', 'Nanping', ['big city', 'prefecture-level city of China']),
            Q961: pl('Q961', 10.2039, 56.1567, 290000, 'DK', 'Aarhus', ['municipality of Denmark', 'city']),
            Q931: pl('Q931', -113.49, 53.54, 1e6, 'CA', 'Edmonton', ['city']), Q932: pl('Q932', 1.0, 51.0, 3000, 'GB', 'Edmonton', ['village'])};
        const asked = [];
        const ask = async q => {
            asked.push(q); const B = x => ({results: {bindings: x}});
            if (q.includes('wikibase:around') && q.includes('Point(10.')) return B([['Q961', 290000, 'municipality of Denmark'], ['Q961', 290000, 'city']].map(([p, pop, tl]) => ({p: u(p), pop: lit(pop), tl: lit(tl)})));
            if (q.includes('wikibase:around')) return B([['Q901', 209000, 'municipality of Spain'], ['Q902', 158000, 'municipality of Spain'], ['Q900', 900000, 'island']].map(([p, pop, tl]) => ({p: u(p), pop: lit(pop), tl: lit(tl)})));
            if (q.includes('COUNT(DISTINCT ?st)')) return B([{sys: u('Q1'), n: lit(25), la: lit(28.4767), lo: lit(-16.2853)}, {sys: u('Q4'), n: lit(1), la: lit(53), lo: lit(-113)}, {sys: u('Q7'), n: lit(50), la: lit(56.2), lo: lit(10.15)}]);
            if (q.includes('BIND("y"')) return B([{sys: u('Q3'), k: lit('y'), y: lit('1911-01-01T00:00:00Z')}, {sys: u('Q2'), k: lit('up'), p: u('Q910')}, {sys: u('Q2'), k: lit('up'), p: u('Q911')}, {sys: u('Q2'), k: lit('up'), p: u('Q912')},
                {sys: u('Q2'), k: lit('y'), y: lit('2017-07-28T00:00:00Z')}, {sys: u('Q4'), k: lit('cc'), cc: lit('ca')}, {sys: u('Q6'), k: lit('up'), p: u('Q940')}, {sys: u('Q6'), k: lit('state'), state: u('Q55654238')}, {sys: u('Q6'), k: lit('cc'), cc: lit('CN')}, {sys: u('Q4'), k: lit('y'), y: lit('1978')}, {sys: u('Q4'), k: lit('state'), state: u('Q55654238')}]);
            if (q.includes('rdfs:label ?name .')) return B([{p: u('Q931'), name: lit('Edmonton')}, {p: u('Q932'), name: lit('Edmonton')}]);
            const ids = [...q.matchAll(/wd:(Q\d+)/g)].map(m => m[1]).filter(x => world[x]), tl = q.includes('?p ?tl WHERE');
            return B(ids.flatMap(x => world[x].filter(b => !!b.tl === tl)));
        };
        const systems = D.systemsOf(sys), r = await D.rescue(systems, places, {}, ask);
        // le tram d'Aarhus : sa position est celle du Jutland-Central (pas la sienne) → pas « la ville la plus proche » (Silkeborg), mais ses stations
        assert.equal(D.regionCopy(systems.find(x => x.id === 'Q7'), D.placesOf(places)), true); assert.equal(D.regionCopy({coord: {lat: 53.53, lon: -113.49}, locs: ['Q930']}, D.placesOf(places)), false);
        assert.deepEqual(r.near, {Q1: 'Q901', Q2: 'Q911', Q4: 'Q931', Q7: 'Q961'}, JSON.stringify(r));
        assert.match(r.why.Q3, /1911/); assert.match(r.why.Q5, /ni position/); assert.match(r.why.Q6, /Wuyi/); assert.deepEqual(r.cover.Q1, [28.4767, -16.2853]);
        assert.ok(asked.length <= 12, `requêtes groupées (${asked.length})`); assert.ok(!asked.some(q => q.includes('wd:Q3 ') && q.includes('around')));
        const P = D.placesOf([...places, ...r.places]);
        const cat = {villes: [], pays: [], extraits: {}}, m = D.merge(cat, systems, P, [], {near: r.near, cover: r.cover});
        const V = Object.fromEntries(m.report.added.map(x => [x.split(' ').slice(2).join(' '), x.split(' ')[0]]));
        assert.deepEqual(Object.keys(V).sort(), ['Aarhus', 'Edmonton', 'Santa Cruz de Tenerife', 'Wuhan']);
        // (sans index Geofabrik les villes nouvelles attendent leur extrait : on lit le rayon dans le rapport de merge)
        const all = D.merge(cat, systems, P, D.extractsOf({features: [{properties: {id: 'world'}, geometry: {type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]]}}]}), {near: r.near, cover: r.cover}).villes;
        const tf = all.find(v => v.wd === 'Q901'), dLL = (a, b, c, d) => { const k = Math.PI / 180, x = Math.sin((c - a) * k / 2) ** 2 + Math.cos(a * k) * Math.cos(c * k) * Math.sin((d - b) * k / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
        assert.ok(tf.r >= dLL(tf.lat, tf.lon, 28.4853, -16.3159), `le cercle de Santa Cruz couvre La Laguna (${tf.r} km)`);
        assert.equal(all.length, 4);
        // un lieu Wikidata qui ne porte pas le nom de la ville (Brasília ↔ District fédéral) : ses noms ne sont pas pris pour ceux de la ville
        const bz = D.merge({villes: [{p: 'brasilia', c: 'BR', n: 'Brasília', lat: -15.79, lon: -47.88, r: 20, geofabrik: 'x', wd: 'Q119158', k: 'sa', m: ['metro']}], pays: [], extraits: {}},
            [{id: 'Q9', label: 'Metrô do Distrito Federal', modes: new Set(['metro']), locs: ['Q119158'], coord: null}],
            D.placesOf([{p: u('Q119158'), coord: pt(-47.8, -15.78), pop: lit(3e6), cc: lit('BR'), l_fr: lit('District fédéral'), l_en: lit('Federal District')}, {p: u('Q119158'), tl: lit('federative unit of Brazil')}, {p: u('Q119158'), tl: lit('city')}]), []).villes[0];
        assert.equal(bz.ns, undefined, JSON.stringify(bz));
    });
    await t('plan.js villes : la liste de la branche gardée, extraits suivis et villes nouvelles du lancement ajoutées', () => {
        const PL = require('../scripts/metros-monde/plan.js');
        const branch = {villes: [{p: 'paris', c: 'FR', wd: 'Q90', geofabrik: 'europe/france/ile-de-france'}, {p: 'faite', c: 'FR', wd: 'Q5', geofabrik: 'europe/france'}], pays: [{c: 'GB', geofabrik: 'europe/great-britain'}], extraits: {'europe/france': 4e9, 'europe/france/ile-de-france': 3e8, 'europe/great-britain': 2e9}, retires: ['vieille']};
        const run = {villes: [{p: 'paris', c: 'FR', wd: 'Q90', geofabrik: 'europe/france'}, {p: 'neuve', c: 'ES', wd: 'Q7', geofabrik: 'europe/spain'}, {p: 'doublon', c: 'FR', wd: 'Q5', geofabrik: 'europe/france'}, {p: 'vieille', c: 'FR', geofabrik: 'europe/france'}],
            pays: [{c: 'GB', geofabrik: 'europe/united-kingdom'}], extraits: {'europe/spain': 1e9, 'europe/united-kingdom': 2e9}};
        const r = PL.villes(run, branch);
        assert.deepEqual(r.villes.map(v => `${v.p}:${v.geofabrik}`), ['paris:europe/france', 'faite:europe/france', 'neuve:europe/spain'], 'la ville ajoutée à la main pendant le lancement reste');
        assert.equal(r.pays[0].geofabrik, 'europe/united-kingdom'); assert.deepEqual(Object.keys(r.extraits), ['europe/france', 'europe/spain', 'europe/united-kingdom']); assert.deepEqual(r.retires, ['vieille']);
        // Geofabrik refuse la connexion : la copie de l'index (pyrosm) répète le dernier nom et n'a pas de poids → la branche ne perd rien
        const r2 = PL.villes({villes: [{p: 'paris', c: 'FR', geofabrik: 'europe/france/ile-de-france/ile-de-france'}, {p: 'faite', c: 'FR', geofabrik: 'europe/vieux/chemin'}], pays: [{c: 'GB', geofabrik: 'europe/great-britain/great-britain'}], extraits: {}}, branch);
        assert.deepEqual(r2.villes.map(v => `${v.p}:${v.geofabrik}`), ['paris:europe/france/ile-de-france', 'faite:europe/france']); assert.equal(r2.pays[0].geofabrik, 'europe/great-britain');
        assert.deepEqual(Object.keys(r2.extraits), ['europe/france', 'europe/france/ile-de-france', 'europe/great-britain'], 'les poids gardés');
        assert.equal(require('../scripts/metros-monde/decouvrir-villes.js').onePath('europe/france/france'), 'europe/france');
    });
    await t('plan.js : lots par extrait (un téléchargement par extrait), moins de 4 h chacun, « nouvelles », pack à jour passé, réunion des sommaires', () => {
        const PL = require('../scripts/metros-monde/plan.js');
        const cat = {villes: [], pays: [{c: 'FR', n: 'France', geofabrik: 'europe/france'}], extraits: {'europe/france': 4.5e9, 'x/a': 3e8, 'x/b': 5e7}};
        for (let i = 0; i < 150; i++) cat.villes.push({p: 'v' + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26)), c: 'FR', n: 'V' + i, lat: 45, lon: 4, r: 8, geofabrik: i < 100 ? 'x/a' : 'x/b'});
        const man = {packs: {[`tu-metro_fr_${cat.villes[0].p}`]: {osm: '2026-12-01T20:21:00Z', pv: B.PACK_V, sha256: 'a'.repeat(64)}}};
        assert.equal(PL.items(cat, 'nouvelles', man).items.length, 149); assert.deepEqual(PL.items(cat, 'FR,zz', man).warn, ['zz']);
        // « nouvelles » : aussi les villes dont le pack déposé est d'une version de fabrication plus ancienne (pv < PACK_V, ou sans pv)
        const manOld = {packs: {...man.packs, [`tu-metro_fr_${cat.villes[1].p}`]: {osm: 'x', pv: B.PACK_V - 1, sha256: 'e'.repeat(64)}, [`tu-metro_fr_${cat.villes[2].p}`]: {osm: 'x', sha256: 'f'.repeat(64)}}};
        assert.equal(PL.items(cat, 'nouvelles', manOld).items.length, 149, 'deux packs d’avant : refaits ; celui de la même version : laissé');
        assert.ok(!PL.items(cat, 'nouvelles', manOld).items.some(i => i.id === cat.villes[0].p)); assert.ok(PL.items(cat, 'nouvelles', manOld).items.some(i => i.id === cat.villes[1].p));
        const its = PL.items(cat, 'tout', man).items, L = PL.lots(cat, its).lots;
        assert.equal(its.length, 151); assert.equal(L.reduce((s, l) => s + l.groups.reduce((a, g) => a + g.items.length, 0), 0), 151, 'rien de perdu');
        assert.ok(L.every(l => l.cost <= PL.BUDGET * 1.1), L.map(l => l.cost).join(',')); assert.ok(L.length >= 2 && L.length <= 6, String(L.length));
        for (const l of L) assert.equal(new Set(l.groups.map(g => g.g)).size, l.groups.length, 'un extrait une fois par lot');
        process.env.LCNDA_METROS_CATALOGUE = ''; delete process.env.LCNDA_METROS_CATALOGUE;
        assert.equal(PL.frais(man, 'ville', cat.villes[0].p, '2026-12-01T20:21:00Z', cat), true); assert.equal(PL.frais(man, 'ville', cat.villes[0].p, '2026-12-02T20:21:00Z', cat), false);
        assert.equal(PL.frais({packs: {[`tu-metro_fr_${cat.villes[0].p}`]: {osm: '2026-12-01T20:21:00Z', pv: B.PACK_V - 1}}}, 'ville', cat.villes[0].p, '2026-12-01T20:21:00Z', cat), false, 'autre version : refait');
        process.env.LCNDA_METROS_FORCER = 'true'; assert.equal(PL.frais(man, 'ville', cat.villes[0].p, '2026-12-01T20:21:00Z', cat), false, 'forcer'); delete process.env.LCNDA_METROS_FORCER;
        const parts = [{id: 'tu-metro_fr_vaa', kind: 'ville', key: 'vaa', manifest: {name: 'tu-metro_fr_vaa.json.gz', size: 10, sha256: 'b'.repeat(64), built: '2026-12-06', osm: 'x', pv: 1}, index: {size: 10, stations: 3, modes: ['tram'], built: '2026-12-06'}},
            {id: '../evil', kind: 'ville', key: 'x', manifest: {sha256: 'c'.repeat(64)}}];
        const f = PL.fusion({version: '2026-12-05', packs: {'tu-gares_fr': {size: 5, rows: 2, built: '2026-12-05', sha256: 'd'.repeat(64)}}}, parts, {}, cat);
        assert.deepEqual(Object.keys(f.manifest.packs).sort(), ['tu-gares_fr', 'tu-metro_fr_vaa'], 'les packs déjà en ligne gardés ; un nom refusé laissé'); assert.equal(f.manifest.version, '2026-12-06');
        assert.deepEqual([f.index.villes.find(e => e.p === 'vaa').stations, f.index.pays[0].size], [3, 5]);
        // le vrai catalogue : au plus 1000 fichiers dans la version, des lots de moins de 4 h
        const real = JSON.parse(src('scripts/metros-monde/villes.json')), all = PL.items(real, 'tout').items, RL = PL.lots(real, all).lots;
        assert.ok(all.length + 1 <= PL.ASSET_MAX, String(all.length)); assert.ok(RL.every(l => l.cost <= PL.BUDGET * 1.1));
    });
    await t('sources.sh decoupe : plusieurs villes d’un extrait en une lecture → le même OPL que ville par ville', () => {
        if (!osmiumOk) { console.log('  … osmium absent'); return; }
        const a = path.join(work, 'dec-a'), b = path.join(work, 'dec-b'), sh = path.join(root, 'scripts/metros-monde/sources.sh');
        let r = spawnSync('bash', [sh, 'ville', 'valombre', a], {env: envB, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr);
        r = spawnSync('bash', [sh, 'decoupe', 'europe/france/rhone-alpes', b, 'valombre'], {env: envB, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /découpé.*1 villes/);
        assert.ok(fs.existsSync(path.join(b, 'ville-valombre/zone.osm.pbf')));
        r = spawnSync('bash', [sh, 'ville', 'valombre', b], {env: envB, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr);
        assert.equal(fs.readFileSync(path.join(b, 'ville-valombre/osm.opl'), 'utf8'), fs.readFileSync(path.join(a, 'ville-valombre/osm.opl'), 'utf8'));
        assert.equal(spawnSync('bash', [sh, 'decoupe', '../etc', b, 'valombre'], {env: envB, encoding: 'utf8'}).status, 2, 'chemin d’extrait refusé');
        for (const f of ['sources.sh', 'lot.sh']) assert.equal(spawnSync('bash', ['-n', path.join(root, 'scripts/metros-monde', f)]).status, 0, f);
    });
    await t('lot.sh (un lot de l’atelier, de bout en bout, sans réseau) : un extrait, la ville et le pays, les morceaux du sommaire ; relancé : « déjà à jour »', () => {
        if (!osmiumOk) { console.log('  … osmium absent'); return; }
        const d = path.join(work, 'lot'), pbf = path.join(d, 'essai.osm.pbf'), stub = path.join(d, 'wd-essai.js'); fs.mkdirSync(d, {recursive: true});
        assert.equal(spawnSync('osmium', ['cat', path.join(FIXD, 'valombre-essai.osm'), '-o', pbf, '--output-header=osmosis_replication_timestamp=2026-12-01T20:21:00Z', '--overwrite']).status, 0);
        fs.writeFileSync(stub, `const fs=require('fs'),p=require('path');const [k,id,o]=process.argv.slice(2);const j=JSON.parse(fs.readFileSync(${JSON.stringify(path.join(FIXD, 'wikidata-essai.json'))},'utf8'));const x=p.join(o,k+'-'+id);fs.mkdirSync(x,{recursive:true});fs.writeFileSync(p.join(x,'wd.json'),JSON.stringify(j.wd));fs.writeFileSync(p.join(x,'img.json'),JSON.stringify(j.img));`);
        const env = {...envB, LCNDA_METROS_LOCAL: pbf, LCNDA_METROS_WIKIDATA: stub}, plan = path.join(root, 'scripts/metros-monde/plan.js'), lot = path.join(root, 'scripts/metros-monde/lot.sh');
        fs.writeFileSync(path.join(d, 'm0.json'), '{"version":"","packs":{}}');
        let r = spawnSync(process.execPath, [plan, 'lots', 'tout', path.join(d, 'm0.json'), path.join(d, 'lots.json')], {env, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr);
        assert.deepEqual(JSON.parse(r.stdout).include.map(x => [x.lot, x.n]), [[1, 2]], 'peu de travail : un seul lot');
        const L = JSON.parse(fs.readFileSync(path.join(d, 'lots.json'), 'utf8')); assert.deepEqual(L.lots.flatMap(l => l.groupes.map(g => g.g)).sort(), ['europe/france', 'europe/france/rhone-alpes']);
        r = spawnSync('bash', [lot, path.join(d, 'lots.json'), '1', path.join(d, 'm0.json'), path.join(d, 'src'), path.join(d, 'sortie')], {env, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr + r.stdout); assert.match(r.stdout, /2 faits, 0 déjà à jour, 0 ratés/, r.stdout);
        assert.deepEqual(fs.readdirSync(path.join(d, 'sortie/parts')).sort(), ['tu-gares_fr.json', 'tu-metro_fr_valombre.json']);
        const part = JSON.parse(fs.readFileSync(path.join(d, 'sortie/parts/tu-metro_fr_valombre.json'), 'utf8'));
        assert.deepEqual([part.manifest.osm, part.manifest.pv, part.key], ['2026-12-01T20:21:00Z', B.PACK_V, 'valombre']);
        assert.ok(!fs.existsSync(path.join(d, 'src/ville-valombre')), 'les sources de la ville effacées après');
        r = spawnSync(process.execPath, [plan, 'fusion', path.join(d, 'm0.json'), path.join(d, 'sortie/parts'), path.join(d, 'absent.json'), path.join(d, 'final')], {env, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr);
        const m = JSON.parse(fs.readFileSync(path.join(d, 'final/telech-u-manifest.json'), 'utf8')), buf = fs.readFileSync(path.join(d, 'sortie/tu-metro_fr_valombre.json.gz'));
        assert.equal(m.packs['tu-metro_fr_valombre'].sha256, crypto.createHash('sha256').update(buf).digest('hex'));
        const ix = JSON.parse(fs.readFileSync(path.join(d, 'final/metros-monde.json'), 'utf8')); assert.ok(ix.villes[0].size === buf.length && ix.villes[0].stations > 0);
        // relancé avec le sommaire réuni : rien n'est refait
        r = spawnSync('bash', [lot, path.join(d, 'lots.json'), '1', path.join(d, 'final/telech-u-manifest.json'), path.join(d, 'src2'), path.join(d, 'sortie2')], {env, encoding: 'utf8'});
        assert.equal(r.status, 0); assert.match(r.stdout, /0 faits, 2 déjà à jour/, r.stdout); assert.ok(!fs.existsSync(path.join(d, 'sortie2/parts')));
        r = spawnSync('bash', [lot, path.join(d, 'lots.json'), '1', path.join(d, 'final/telech-u-manifest.json'), path.join(d, 'src3'), path.join(d, 'sortie3')], {env: {...env, LCNDA_METROS_FORCER: 'true'}, encoding: 'utf8'});
        assert.match(r.stdout, /2 faits, 0 déjà à jour/, 'forcer');
        r = spawnSync('bash', [lot, path.join(d, 'lots.json'), '1', path.join(d, 'm0.json'), path.join(d, 'src4'), path.join(d, 'sortie4')], {env: {...env, LCNDA_METROS_MAX_S: '-1'}, encoding: 'utf8'});
        assert.match(r.stdout, /0 faits, 0 déjà à jour, 0 ratés, 2 pas commencés/, 'arrêt propre avant la limite de temps');
    });
    await t('le catalogue mondial : les 69 villes d’avant gardent leur nom court ; noms uniques ; continent, métro/tram, extrait ; l’index reste petit', () => {
        const cat = JSON.parse(src('scripts/metros-monde/villes.json')), ix = JSON.parse(src('assets/data/geo/metros-monde.json'));
        const OLD = 'paris lyon marseil lille toulouse rennes bordeaux nantes strasbg grenoble montpel nice rouen nancy reims brest angers caen lemans tours dijon orleans stetienn clermont mulhouse valencie besancon avignon lehavre limoges bruxelle lausanne geneve zurich london glasgow berlin hamburg munchen madrid barcelon lisboa porto roma milano torino napoli wien praha budapest amsterdm stockhol oslo kobenhvn helsinki warszawa bucurest athina istanbul moskva alger lecaire montreal newyork mexico buenosai saopaulo santiago tokyo'.split(' ');
        assert.equal(OLD.length, 69); for (const p of OLD) assert.ok(cat.villes.some(v => v.p === p), p);
        assert.ok(cat.villes.length >= 400, String(cat.villes.length));
        // des réseaux nommés par l'utilisateur ; le tram d'Aarhus (position recopiée de sa région) n'est pas « Silkeborg »
        for (const [p, m] of [['aarhus', 'tram'], ['odense', 'tram'], ['bergen', 'tram'], ['tampere', 'tram'], ['luxembou', 'tram'], ['besancon', 'tram'], ['avignon', 'tram'], ['edmonton', 'tram'], ['denver', 'tram'], ['phoenix', 'tram'], ['santacru', 'tram']]) assert.ok(cat.villes.some(v => v.p === p && v.m.includes(m)), p);
        assert.ok(!cat.villes.some(v => v.p === 'silkebor') && cat.retires.includes('silkebor'));
        for (const v of cat.villes) assert.ok(!cat.retires.includes(v.p), `nom court retiré réutilisé : ${v.p}`); assert.equal(new Set(cat.villes.map(v => v.p)).size, cat.villes.length, 'noms courts uniques');
        for (const v of cat.villes) {
            assert.match(v.p, /^[a-z]{2,8}$/); assert.match(v.c, /^[A-Z]{2}$/); assert.match(v.geofabrik, /^[a-z0-9-]+(\/[a-z0-9-]+)*$/, v.p); assert.ok(['eu', 'as', 'af', 'na', 'sa', 'oc'].includes(v.k), v.p + ' ' + v.k);
            assert.ok(Array.isArray(v.m) && v.m.length && v.m.every(x => ['metro', 'tram'].includes(x)), v.p); assert.ok(v.r >= 4 && v.r <= 30 && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180, v.p);
        }
        for (const k of ['eu', 'as', 'af', 'na', 'sa', 'oc']) assert.ok(cat.villes.some(v => v.k === k), k);
        assert.ok(cat.villes.filter(v => v.m.includes('metro')).length >= 150 && cat.villes.filter(v => v.m.includes('tram')).length >= 300);
        assert.equal(ix.villes.length, cat.villes.length); assert.ok(ix.villes.every(e => e.k && Array.isArray(e.m)));
        assert.ok(Buffer.byteLength(src('assets/data/geo/metros-monde.json')) < 220000, 'index petit');
        assert.ok(Object.keys(cat.extraits).length > 50 && Object.values(cat.extraits).every(n => n > 0));
        const wf = src('.github/workflows/metros-monde.yml');
        for (const w of [/group: metros-monde/, /cancel-in-progress: false/, /max-parallel: [1-6]\b/, /fromJSON\(needs\.plan\.outputs\.matrix\)/, /plan\.js lots/, /plan\.js fusion/, /lot\.sh/, /nouvelles/, /decouvrir-villes\.js/, /needs: \[plan, lots\]/]) assert.match(wf, w);
        assert.ok(!/plan\.js fusion[\s\S]*\n  lots:/.test(wf), 'le sommaire est réuni seulement dans « publier »');
        assert.match(src('scripts/metros-monde/decouvrir-villes.js'), /User-Agent': UA/); assert.match(src('scripts/metros-monde/decouvrir-villes.js'), /CC0/);
    });
}

/* ── 2. serveur et navigateur ── */
async function serverPart() {
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) {} }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    if (!chromium) { console.log('… navigateur absent : partie 2 sautée'); return; }
    if (!ville) { failed++; console.log('✗ pas de pack fabriqué : partie 2 impossible'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mtr-')), gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir);
    for (const f of ['tu-metro_fr_valombre.json.gz', 'tu-gares_fr.json.gz', 'telech-u-manifest.json']) fs.copyFileSync(path.join(out, f), path.join(gpDir, f));
    const testIndex = fs.readFileSync(path.join(out, 'metros-monde.json'), 'utf8');
    let indexBody = testIndex; // un essai le change : un plan plus récent en ligne
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1),(2,'Anne','LACOMBE','female','deceased',0)");
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Valombre','France',45.1,4.2)");
$t = static fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE scope='person' AND gedcom_tag='$g' LIMIT 1")->fetchColumn();
$e = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,place_id,date_text,year,sort_date) VALUES('person',?,?,1,?,?,?)");
foreach ([[1,'BIRT',1880],[1,'DEAT',1950],[2,'BIRT',1820],[2,'DEAT',1850]] as [$p,$g,$y]) { $e->execute([$p, $t($g), (string) $y, $y, "$y-01-01"]); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${PORT}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${PORT}/`;
    for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch(), errs = [], outside = [];
    const noOverflow = pg => pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && [...document.querySelectorAll('dialog[open]')].every(d => d.getBoundingClientRect().right <= window.innerWidth + 1));
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); } catch (_) {} });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); });
        // l'index d'essai (Valombre) à la place de l'index livré
        await ctx.route(/assets\/data\/geo\/metros-monde\.json/, r => r.fulfill({status: 200, contentType: 'application/json', body: indexBody}));
        const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.metros && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.dataListsEngine, null, {timeout: 60000});
        const txt = sel => p.$eval(sel, el => el.textContent.replace(/\s+/g, ' ').trim());
        const openList = id => p.evaluate(id => window.LCNDA_EXT.dataListsEngine.open(id), id);

        await t('🧰 Données : pas installé → 📦 Installer → « ⤓ Télécharger le métro et le tram de Valombre (≈ …) » → vérifié, rangé, servi par le routeur', async () => {
            assert.equal(await p.evaluate(async () => (await fetch('assets/data/tu-metro_fr_valombre.json.gz')).status), 404, 'pas servi avant');
            await openList('metros_stations');
            await p.waitForSelector('.ld-page[data-ld-missing] [data-ld-install]', {timeout: 20000});
            await p.click('.ld-page [data-ld-install]');
            await p.waitForSelector('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]', {timeout: 10000});
            assert.match(await txt('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]'), /Télécharger le métro et le tram de Valombre \(≈ [\d,]+ (Ko|Mo)\)/);
            assert.match(await txt('dialog[open]'), /Citylines/); assert.match(await txt('dialog[open]'), /Mobility Database/);
            if (process.env.MTR_DEBUG) console.log(await p.evaluate(() => { const b = document.querySelector('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [JSON.stringify(r), e?.outerHTML?.slice(0, 300), getComputedStyle(b).pointerEvents, getComputedStyle(b).display, b.parentElement.outerHTML.slice(0, 600)]; }));
            await p.click('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]');
            await p.waitForFunction(() => window.LCNDA_EXT.metros.isInstalled('tu-metro_fr_valombre'), null, {timeout: 30000});
            const st = await p.evaluate(async () => (await window.LCNDA_APP.api('gp_status')).packs['tu-metro_fr_valombre']);
            assert.equal(st.rows, ville.rows.length); assert.match(st.licence, /ODbL/);
            assert.ok(fs.existsSync(path.join(tmp, 'grands-packs/tu-metro_fr_valombre.json.gz')), 'rangé dans le dossier des données');
            assert.equal(await p.evaluate(async () => (await fetch('assets/data/tu-metro_fr_valombre.json.gz')).headers.get('x-lcnda-donnees')), 'grand-pack');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            // le pays aussi (par l'API : le même chemin)
            await p.evaluate(() => window.LCNDA_EXT.metros.install('tu-gares_fr'));
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.metros.isInstalled('tu-gares_fr')));
        });
        await t('la liste (moteur commun) : lignes des deux packs ; filtres ville, ligne, année d’ouverture, fermée ; barre « Installés »', async () => {
            await openList('metros_stations');
            await p.waitForSelector('.ld-page:not([data-ld-missing]) .ld-table tbody tr', {timeout: 20000});
            assert.match(await txt('.ld-page [data-mtr-bar]'), /Installés : Valombre 🚉 Gares · France/);
            assert.doesNotMatch(await txt('.ld-page [data-mtr-bar]'), /tu-(metro|gares)_/, 'des noms propres, jamais le nom du fichier');
            assert.doesNotMatch(await txt('.ld-page [data-mtr-bar]'), /Mettre à jour/, 'à jour : pas de bouton');
            // un plan refait en ligne (index plus récent que le pack installé) : « ↻ Mettre à jour 1 plan », et sur l'offre de la ville
            const ix2 = JSON.parse(testIndex); ix2.villes.find(e => e.pack === 'tu-metro_fr_valombre').built = '2026-12-31'; indexBody = JSON.stringify(ix2);
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.metros && window.LCNDA_EXT?.dataListsEngine, null, {timeout: 60000});
            await openList('metros_stations'); await p.waitForSelector('.ld-page [data-mtr-bar] [data-mtr-update-all]', {timeout: 20000});
            assert.match(await txt('.ld-page [data-mtr-update-all]'), /↻ Mettre à jour 1 plan/);
            assert.match(await p.evaluate(() => window.LCNDA_EXT.metros.offerHtml('tu-metro_fr_valombre')), /↻ Mettre à jour \(version du 31 déc\. 2026\)/);
            indexBody = testIndex; await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.metros && window.LCNDA_EXT?.dataListsEngine, null, {timeout: 60000});
            await openList('metros_stations'); await p.waitForSelector('.ld-page:not([data-ld-missing]) .ld-table tbody tr', {timeout: 20000});
            const r = await p.evaluate(async () => { const E = window.LCNDA_EXT.dataListsEngine, d = E.list().find(x => x.id === 'metros_stations'), S = c => ({...E.blank(), crit: c});
                const n = async c => (await E.fetchPage(d, S(c), 0, 500)).rows;
                return {all: (await n([])).length, val: (await n([{key: 'where', kind: 'enum', values: ['Valombre']}])).length, ligne2: (await n([{key: 'lines', kind: 'enum', values: ['Métro 2']}])).map(x => x.name).sort(),
                    old: (await n([{key: 'opened', kind: 'range', from: '', to: 1880}])).map(x => x.name).sort(), closed: (await n([{key: 'state', kind: 'enum', values: ['Fermée']}])).map(x => `${x.name}/${x.where}`).sort()}; });
            assert.equal(r.all, ville.rows.length + pays.rows.length); assert.equal(r.val, ville.rows.length);
            assert.deepEqual(r.ligne2, ['Gare de Valombre', 'Les Tilleuls', 'Place Lacombe', 'Valombre-Sud']);
            assert.deepEqual(r.old, ['Gare de Valombre', 'Gare de Valombre', 'Valombre-Faubourg', 'Valombre-Saint-Roch', 'Valombre-Saint-Roch']);
            assert.deepEqual(r.closed, ['Valombre-Faubourg/France', 'Valombre-Saint-Roch/France', 'Valombre-Saint-Roch/Valombre']);
            const lines = await p.evaluate(async () => (await window.LCNDA_EXT.metros.lineRows()).map(x => `${x.line}|${x.where}|${x.opened}`).sort());
            assert.ok(lines.includes('Métro 1|Valombre|1902') && lines.includes('Tram T1|Valombre|2001'), lines.join(' ; '));
            const old = await p.evaluate(async () => (await window.LCNDA_EXT.metros.oldRows()).map(x => `${x.name}|${x.from}|${x.to}`));
            assert.ok(old.includes('Tramway de Valombre|1898|1934') && old.includes('Ancien tramway de Valombre|1898|1934'), old.join(' ; '));
        });
        await t('la fiche d’une station : dates, lignes (couleur), sorties, image et son crédit (auteur, licence), sources ↗ ; 390 px sombre', async () => {
            await p.fill('.ld-page [data-ld-q]', 'Mazaud'); await sleep(700);
            await p.waitForFunction(() => [...document.querySelectorAll('.ld-table tbody tr')].length >= 1 && [...document.querySelectorAll('.ld-table tbody tr')].every(tr => /Mazaud/.test(tr.textContent)), null, {timeout: 10000});
            const i = await p.evaluate(() => [...document.querySelectorAll('.ld-table tbody tr')].findIndex(tr => /Métro/.test(tr.textContent)));
            await p.click(`.ld-table tbody tr:nth-child(${i + 1}) [data-ld-open]`);
            await p.waitForSelector('dialog[open] .mtr-card', {timeout: 10000});
            const c = await txt('dialog[open] .mtr-card');
            assert.match(c, /Ouverte en 1902/); assert.match(c, /Sorties\s*2/); assert.match(c, /Photo : Jean DURAND — ↗ CC BY-SA 4\.0/); assert.match(c, /Métro 1/);
            assert.match(await p.$eval('dialog[open] .mtr-card img', im => im.getAttribute('src')), /^data:image\/png;base64,/, 'image lue dans le pack (rien sur Internet)');
            const hrefs = await p.$$eval('dialog[open] .mtr-card a', as => as.map(a => [a.href, a.target]));
            for (const h of ['https://www.openstreetmap.org/node/1', 'https://www.wikidata.org/wiki/Q90000001', 'https://commons.wikimedia.org/wiki/File:Station_Mazaud.jpg', 'https://creativecommons.org/licenses/by-sa/4.0']) assert.ok(hrefs.some(([x, tg]) => x === h && tg === '_blank'), h + ' ' + JSON.stringify(hrefs));
            assert.equal(await p.$eval('dialog[open] .mtr-line i', el => getComputedStyle(el).backgroundColor), 'rgb(255, 205, 0)');
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(200);
            assert.ok(await noOverflow(p), 'la fiche tient dans 390 px (sombre)');
            if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, 'fiche-station-390-sombre.png')});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            assert.ok(await noOverflow(p), 'la liste tient dans 390 px (sombre)');
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await sleep(100);
            assert.ok(await noOverflow(p), 'la liste tient dans 390 px (clair)');
            await p.evaluate(() => window.LCNDA_EXT.metros.catalogDialog()); await p.waitForSelector('dialog[open] [data-mtr-cat-search]');
            assert.ok(await noOverflow(p), 'la liste des réseaux tient dans 390 px (clair)');
            if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, 'reseaux-390-clair.png')});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.setViewportSize({width: 1280, height: 900});
        });
        await t('la fiche d’une ligne : bandeau de couleur, terminus, chiffres, correspondances, arrêts dans l’ordre, « 📊 Créer le diagramme » clair ; 390 px clair et sombre', async () => {
            const lid = await p.evaluate(async () => (await window.LCNDA_EXT.metros.load('tu-metro_fr_valombre')).lines.find(l => l.stops.length === 4 && /1/.test(l.ref || l.name)).id);
            await p.evaluate(id => window.LCNDA_EXT.metros.lineCard('tu-metro_fr_valombre', id), lid);
            await p.waitForSelector('dialog[open] .mtr-linecard', {timeout: 10000});
            const c = await txt('dialog[open] .mtr-linecard');
            assert.match(c, /Mazaud\s*⇄/); assert.match(c, /Durand/); assert.match(c, /4\s*arrêts/); assert.match(c, /≈ [\d,]+ km/); assert.match(c, /Ouverte/);
            assert.deepEqual(await p.$$eval('dialog[open] .mtr-route .mtr-stop', b => b.map(x => x.textContent)), ['Mazaud', 'Lacombe', 'Gare de Valombre', 'Durand']);
            assert.match(c, /Correspondances/); assert.ok(await p.$('dialog[open] .mtr-route li .mtr-stop-conn'), 'une correspondance sur un arrêt');
            assert.match(await txt('dialog[open] .mtr-cta'), /En faire un diagramme.*nouveau diagramme « Plan de métro » dans l’onglet Diagrammes.*Créer le diagramme →/s);
            assert.equal(await p.$eval('dialog[open] .mtr-cta-btn', b => b.dataset.mtrLines), lid);
            await p.setViewportSize({width: 390, height: 844}); await sleep(150);
            assert.ok(await noOverflow(p), 'la fiche de ligne tient dans 390 px (clair)');
            if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, 'fiche-ligne-390-clair.png')});
            await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(150);
            assert.ok(await noOverflow(p), 'la fiche de ligne tient dans 390 px (sombre)');
            await p.evaluate(() => { document.documentElement.removeAttribute('data-theme'); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
            await p.setViewportSize({width: 1280, height: 900});
        });
        await t('🚇 plan de métro : « Partir des données » → « 🚇 Un vrai réseau… » → Valombre, lignes cochées → arrêts, correspondance, source', async () => {
            await p.evaluate(() => { window.__ed = window.LCNDA_EXT.openDiagramEditor(null, {kind: 'metro'}); });
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg', {timeout: 20000});
            await p.click('[data-dg-tab="app"]');
            await p.waitForSelector('[data-dg-kapp] option[value="net:real"]', {state: 'attached', timeout: 10000});
            await p.selectOption('[data-dg-kapp]', 'net:real'); await p.click('[data-dg-kappgo]');
            await p.waitForSelector('dialog[open] [data-mtr-pick-lines] input[name=ln]', {timeout: 10000});
            const boxes = await p.$$eval('dialog[open] [data-mtr-pick-lines] input[name=ln]', els => els.map(i => [i.value, i.checked]));
            assert.deepEqual(boxes, [['r100', true], ['r110', true], ['r120', false]], 'les lignes de métro cochées, le tram au choix');
            await p.check('dialog[open] input[name=ln][value="r120"]');
            await p.click('dialog[open] .modal-actions [type=submit]');
            await p.waitForFunction(() => /Plan de métro : 3 lignes/.test(document.querySelector('dialog.h-dg-dlg[open] [data-dg-preview] svg desc')?.textContent || ''), null, {timeout: 20000});
            const svg = await p.$eval('dialog.h-dg-dlg[open] [data-dg-preview] svg', s => s.outerHTML);
            for (const w of ['Mazaud', 'Gare de Valombre', 'Valombre-Sud', 'Hôtel de Ville', 'OpenStreetMap']) assert.ok(svg.includes(w), w);
            assert.match(svg, /stroke="#ffcd00"/i); assert.match(svg, /1902/);
            assert.match(svg, /correspondances?/, 'des correspondances');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        });
        await t('près de chez l’ancêtre : Pierre MAZAUD (1880–1950, Valombre) → la gare (1857) et le métro ; Anne LACOMBE (1820–1850) → rien d’ouvert', async () => {
            const near = await p.evaluate(async () => { const M = window.LCNDA_EXT.metros, list = await M.loadAll(); return [M.nearPlace(list, 45.1, 4.2, 1880, 1950, {max: 20}).map(h => `${h.name}:${h.y}`), M.nearPlace(list, 45.1, 4.2, 1820, 1850).length]; });
            assert.ok(near[0].includes('Gare de Valombre:1857') && near[0].includes('Tramway de Valombre:1898') && near[0].includes('Mazaud:1902'), near[0].join(' ; '));
            assert.ok(!near[0].some(x => /Tram T1|Hôtel de Ville|Les Tilleuls:2001/.test(x)), 'pas le tram de 2001'); assert.equal(near[1], 0, 'rien n’était ouvert avant 1850');
            await p.evaluate(async () => { window.LCNDA_SHEET_LAZY_OFF = true; const A = window.LCNDA_APP; A.state.currentPersonId = 1; await A.setModule('personnes'); });
            await p.waitForSelector('[data-world-host] [data-mtr-line]', {timeout: 30000});
            const line = await txt('[data-world-host] [data-mtr-line]');
            assert.match(line, /Pendant sa vie, près de Valombre : .*(Gare|Métro) .*\(ouverte en 18|19/); assert.match(line, /Tout voir \(\d+\)/);
            await p.click('[data-world-host] [data-mtr-near-all]'); await p.waitForSelector('dialog[open] .mtr-near');
            assert.match(await txt('dialog[open]'), /Tramway de Valombre/);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(async () => { const A = window.LCNDA_APP; A.state.currentPersonId = 2; await A.setModule('personnes'); }); await sleep(2500);
            assert.equal(await p.$('[data-world-host] [data-mtr-line]'), null, 'rien pour Anne LACOMBE');
        });
        await t('🗑 désinstaller (plus servi) puis ↶ remettre', async () => {
            await p.evaluate(() => window.LCNDA_EXT.metros.remove('tu-metro_fr_valombre'));
            assert.equal(await p.evaluate(async () => (await fetch('assets/data/tu-metro_fr_valombre.json.gz')).status), 404);
            assert.ok(!(await p.evaluate(() => window.LCNDA_EXT.metros.isInstalled('tu-metro_fr_valombre'))));
            await p.evaluate(async () => { await window.LCNDA_APP.api('gp_pack_restore', {}, {method: 'POST', body: {id: 'tu-metro_fr_valombre'}}); window.dispatchEvent(new Event('lcnda:installs-changed')); });
            await p.waitForFunction(() => window.LCNDA_EXT.metros.isInstalled('tu-metro_fr_valombre'), null, {timeout: 20000});
        });
        await t('consultation : sommaire en ligne pas lu, aucun téléchargement, pas de bouton ; les packs installés restent lisibles ; rien hors de 127.0.0.1 ; aucune erreur', async () => {
            const kOut = []; // les demandes de cette page-ci seulement (la fiche de l'autre page, restée ouverte, montre encore ses pièces de monnaie)
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-12-05'}));
            const k = await ctx.newPage(); k.on('pageerror', e => errs.push(e.message)); k.on('request', r => { if (/^https?:\/\/(?!127\.0\.0\.1)/.test(r.url())) kOut.push(r.url()); });
            await k.goto(base); await k.waitForFunction(() => window.LCNDA_EXT?.metros && window.LCNDA_EXT?.grandsPacks, null, {timeout: 60000});
            const r = await k.evaluate(async () => { const M = window.LCNDA_EXT.metros; const info = await window.LCNDA_APP.api('gp_dl_info'); let start = null;
                try { start = await window.LCNDA_APP.api('gp_dl_start', {}, {method: 'POST', body: {id: 'tu-metro_fr_valombre'}}); } catch (e) { start = {error: String(e.message || e)}; }
                await M.index(); await M.refresh(); const ok = await M.install('tu-metro_fr_valombre');
                return [info, start, M.offerHtml('tu-metro_fr_valombre'), M.offerHtml('tu-gares_fr'), (await M.load('tu-metro_fr_valombre')).stations.length, ok]; });
            assert.ok(r[0].kiosk && !Object.keys(r[0].packs || {}).length, JSON.stringify(r[0])); assert.ok(!r[1]?.id, 'pas de téléchargement : ' + JSON.stringify(r[1]));
            assert.doesNotMatch(r[2] + r[3], /data-mtr-install|data-mtr-remove/); assert.equal(r[4], ville.rows.length); assert.equal(r[5], false);
            await k.evaluate(() => window.LCNDA_EXT.metros.catalogDialog()); await k.waitForSelector('dialog[open] [data-mtr-cat-search]');
            assert.match(await k.$eval('dialog[open]', d => d.textContent), /Mode consultation : rien ne se télécharge/); assert.equal(await k.$('dialog[open] [data-mtr-install]'), null);
            await k.close(); fs.unlinkSync(path.join(tmp, 'consultation.json'));
            // en consultation : aucune requête hors de l'ordinateur (sauf les tuiles d'un fond de carte) ; ailleurs, rien de ce qui touche aux métros (les tuiles du fond de
            // carte et les vignettes des pièces de monnaie de la fiche viennent d'autres modules de l'app, et sont bloquées ici)
            assert.deepEqual(kOut.filter(u => !/^https:\/\/tile\.openstreetmap\.org\//.test(u)), [], 'rien sur Internet en consultation');
            assert.deepEqual(outside.filter(u => /valombre|mazaud|lacombe|durand|Q9000|tu-metro|tu-gares|telech-u|github|wikidata\.org|geofabrik|overpass|citylines|mobilitydatabase/i.test(u)), [], 'rien sur Internet pour les métros'); assert.deepEqual(errs, [], 'aucune erreur JS');
        });
        await t('la liste des réseaux avec des centaines de villes : continents, pays, badges métro / tram, recherche, filtres, tri ; 390 px clair et sombre', async () => {
            const big = JSON.parse(testIndex), real = JSON.parse(src('assets/data/geo/metros-monde.json'));
            big.villes.forEach(e => { e.k = 'eu'; }); // (Valombre est en France)
            big.villes = big.villes.concat(real.villes.filter(e => !big.villes.some(x => x.pack === e.pack)));
            const c2 = await browser.newContext({viewport: {width: 1280, height: 900}});
            await c2.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); } catch (_) {} });
            await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); });
            await c2.route(/assets\/data\/geo\/metros-monde\.json/, r => r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(big)}));
            const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
            await q.goto(base); await q.waitForFunction(() => window.LCNDA_EXT?.metros && window.LCNDA_EXT?.grandsPacks, null, {timeout: 60000});
            const t0 = Date.now(); await q.evaluate(() => window.LCNDA_EXT.metros.catalogDialog()); await q.waitForSelector('dialog[open] [data-mtr-cat-search]');
            assert.ok(Date.now() - t0 < 8000, 'ouverte vite : ' + (Date.now() - t0) + ' ms');
            const info = await q.evaluate(() => { const d = document.querySelector('dialog[open]');
                return {conts: [...d.querySelectorAll('[data-mtr-cont]')].map(g => [g.dataset.mtrCont, g.open, Number(g.querySelector('[data-mtr-cat-n]').textContent.replace(/\D/g, ''))]),
                    rows: d.querySelectorAll('[data-mtr-cont] [data-mtr-cat-row]').length, metro: d.querySelectorAll('.mtr-kb.is-metro').length, tram: d.querySelectorAll('.mtr-kb.is-tram').length,
                    fr: [...d.querySelectorAll('[data-mtr-cat-cc="FR"] [data-mtr-cat-row] .mtr-cat-name b')].map(b => b.textContent),
                    chips: [...d.querySelectorAll('[data-mtr-cat-kind]')].map(b => b.textContent.replace(/\s+/g, ' ').trim())}; });
            assert.equal(info.rows, big.villes.length, 'toutes les villes');
            assert.ok(info.conts.length >= 6, JSON.stringify(info.conts)); assert.equal(info.conts.reduce((s, c) => s + c[2], 0), big.villes.length, 'les nombres par continent');
            assert.deepEqual(info.conts.filter(c => c[1]).map(c => c[0]), ['eu'], 'seule l’Europe (où est le pack installé) ouverte d’abord');
            assert.ok(info.metro >= 150 && info.tram >= 300, `${info.metro} / ${info.tram}`);
            assert.deepEqual(info.fr, info.fr.slice().sort((a, b) => a.localeCompare(b, 'fr', {sensitivity: 'base'})), 'triées par nom'); assert.ok(info.fr.includes('Paris') && info.fr.includes('Valombre'));
            assert.match(info.chips.join(' | '), /^Tout \d+ \| Métro \d+ \| Tram \d+ \| Installés 1$/, 'Valombre installé');
            const vis = () => q.evaluate(() => [...document.querySelectorAll('dialog[open] [data-mtr-cont] [data-mtr-cat-row]')].filter(r => !r.hidden && !r.closest('[hidden]')).map(r => r.querySelector('b').textContent));
            await q.fill('dialog[open] [data-mtr-cat-search]', 'tokyo'); await sleep(100);
            assert.deepEqual(await vis(), ['Tokyo']); assert.ok(await q.evaluate(() => document.querySelector('dialog[open] [data-mtr-cont="as"]').open), 'le continent trouvé s’ouvre');
            await q.fill('dialog[open] [data-mtr-cat-search]', 'japon'); await sleep(100); assert.ok((await vis()).length >= 5, 'par le nom du pays');
            await q.fill('dialog[open] [data-mtr-cat-search]', 'beijing'); await sleep(100); assert.deepEqual(await vis(), ['Pékin'], 'par le nom dans une autre langue');
            await q.fill('dialog[open] [data-mtr-cat-search]', ''); await q.click('dialog[open] [data-mtr-cat-kind="m"]'); await sleep(100);
            const onlyM = await q.evaluate(() => [...document.querySelectorAll('dialog[open] [data-mtr-cont] [data-mtr-cat-row]')].filter(r => !r.hidden).every(r => r.dataset.mtrKind.includes('m')));
            assert.ok(onlyM, 'seulement les métros'); assert.equal((await vis()).length, Number(info.chips[1].replace(/\D/g, '')));
            await q.setViewportSize({width: 390, height: 844}); await q.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(200);
            assert.ok(await noOverflow(q), 'la liste des villes tient dans 390 px (sombre)');
            const bg = await q.$eval('dialog[open] .mtr-kb.is-metro', el => getComputedStyle(el).backgroundColor); assert.equal(bg, 'rgb(30, 58, 138)', 'badge en thème sombre');
            await q.evaluate(() => document.documentElement.removeAttribute('data-theme')); await sleep(100); assert.ok(await noOverflow(q), '390 px (clair)');
            if (process.env.MTR_SHOTS) await q.screenshot({path: path.join(process.env.MTR_SHOTS, 'villes-390.png')});
            // en anglais : noms et tri dans la langue de l'app
            const en = await q.evaluate(() => { const e = {n: 'Pékin', ns: {en: 'Beijing'}, pack: 'tu-metro_cn_beijing'}; const o = window.LCNDA_I18N; window.LCNDA_I18N = Object.defineProperty(Object.create(o), 'lang', {value: 'en'}); const r = window.LCNDA_EXT.metros.cityName(e); window.LCNDA_I18N = o; return [r, window.LCNDA_EXT.metros.cityName(e)]; });
            assert.deepEqual(en, ['Beijing', 'Pékin']);
            await c2.close();
        });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
}

(async () => {
    await scripts();
    try { await serverPart(); } catch (e) { failed++; console.log('✗ serveur : ' + (e.stack || e)); }
    try { fs.rmSync(work, {recursive: true, force: true}); } catch (_) {}
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
