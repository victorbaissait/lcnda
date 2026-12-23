#!/usr/bin/env node
/* 🧭 Données ouvertes en plus — assets/js/app-donnees-ouvertes-plus(-core).js, heritage-donnees-ouvertes-plus.js, lib/donnees_ouvertes_plus.php,
 * scripts/donnees-ouvertes-plus/*, .github/workflows/donnees-ouvertes-plus.yml, assets/data/dop-*.json.gz.
 *  1. Node : le calcul (dates, règnes, tempêtes, presse, Lingua Libre, livres, HISCO, BDNB), les paquets livrés (licence, source, date,
 *     manifeste), les licences (dop-LICENCES.txt), le travail GitHub (jamais Overpass, pas d'adresse du dépôt envoyée), les liens sûrs.
 *  2. Python, sans réseau : la BDNB (--essai : de petits CSV → le pack du département, une commune par ligne) et HISCO (--parse).
 *  3. Serveur et écran (php -S + Playwright, base temporaire, LCNDA_TEST_DOP_DIR à la place d'Internet ; toute requête hors 127.0.0.1
 *     est comptée et coupée) : fiche, village, Listes (5 pages), listes de données, cartes, à la demande, Réglages (↶ Annuler, rayon),
 *     clic « 🔍 Chercher sur Wikidata », 🔊, « ⤓ Ajouter à ma liseuse » (↶), 🏠 âge de la maison (pack d'essai) ; un invité et le mode
 *     consultation : rien ne part ; une personne vivante ou confidentielle : rien ; 390 px et thème sombre ; aucune erreur JavaScript.
 *  Fiches (noms inventés) : Jean MAZAUD (1850 Quimper – 1920 Quimper, cordonnier, 12 rue du Bourg), Marie LACOMBE (1880 Helsinki – 1950),
 *  Paul DURAND (vivant), Anne VALOMBRE (confidentielle).
 *   node tests/test-donnees-ouvertes-plus.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const zlib = require('zlib');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const C = require('../assets/js/app-donnees-ouvertes-plus-core.js');
let fails = 0, passes = 0;
const t = async (name, fn) => { try { await fn(); passes++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const has = n => fs.existsSync(path.join(root, 'assets/data', `${n}.json.gz`));
const raw = n => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root, 'assets/data', `${n}.json.gz`))).toString('utf8'));
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const PACKS = ['dop-regnes', 'dop-tempetes', 'dop-noms-regionaux', 'dop-livres', 'dop-sncf-lignes', 'dop-hisco'];
const HISCO_FIX = {fields: ['t', 'lang', 'cc', 'h', 'hc'], rows: [['cordonnier', 'fr', 'FR', '80110', 9], ['laboureur', 'fr', 'FR', '61110', 8], ['Bauer', 'de', 'DE', '61110', 8], ['boer', 'nl', 'NL', '61110', 8], ['instituteur', 'fr', 'FR', '13320', 3]]};

(async () => {
    /* ═════════ 1. le calcul ═════════ */
    await t('dates : « vers 1850 », « 14 juillet 1789 », « 1789-07-14 », « 3 févr. 1901 » ; an du règne ; pays', async () => {
        assert.strictEqual(C.isoOf('1789-07-14'), '1789-07-14'); assert.strictEqual(C.isoOf('14 juillet 1789'), '1789-07-14');
        assert.strictEqual(C.isoOf('vers 1850'), '1850-07-01'); assert.strictEqual(C.isoOf('3 févr. 1901'), '1901-02-03'); assert.strictEqual(C.isoOf(''), '');
        assert.strictEqual(C.regnalYear('1774-05-10', '1789-07-14'), 16); assert.strictEqual(C.regnalYear('1774-05-10', '1774-05-11'), 1);
        assert.strictEqual(C.countryCode('Finlande'), 'FI'); assert.strictEqual(C.countryCode('Deutschland'), 'DE'); assert.strictEqual(C.countryCode(''), 'FR'); assert.strictEqual(C.countryCode('', false), '');
    });
    await t('👑 qui gouvernait : Louis XVI le 14 juillet 1789 (an 16), la Deuxième République en 1850 ; faits seulement', async () => {
        if (!has('dop-regnes')) { console.log('  (dop-regnes pas encore fabriqué : sauté)'); return; }
        const dp = has('dp-pouvoir') ? raw('dp-pouvoir') : null, regnes = raw('dop-regnes');
        const r = C.rulersAt({dp, regnes}, 'FR', '14 juillet 1789'); assert.ok(r.rulers.some(x => /Louis XVI/.test(x.name) && x.regnal === 16), JSON.stringify(r.rulers));
        assert.match(C.rulersAt({dp, regnes}, 'FR', '1850-03-01').regime.n, /Deuxième République/);
        assert.ok(C.rulersAt({dp, regnes}, 'GB', '1900-01-01').rulers.some(x => /Victoria/.test(x.name)));
        assert.ok(C.frise({dp, regnes}, 'FR', 1500).length > 20);
        for (const h of regnes.holders) assert.ok(!/<|>|javascript:/i.test(JSON.stringify(h)), 'pas de balise');
    });
    await t('🌪️ tempêtes : Lothar et Martin (décembre 1999) près de Paris, de son vivant seulement ; rien en 1700', async () => {
        if (!has('dop-tempetes')) { console.log('  (dop-tempetes pas encore fabriqué : sauté)'); return; }
        const S = C.table(raw('dop-tempetes')); assert.ok(S.length >= 50, `${S.length} tempêtes`);
        const paris = [{lat: 48.8566, lon: 2.3522, name: 'Paris', cc: 'FR'}];
        const l = C.stormsFor(S, paris, 1950, 2005, 300); assert.ok(l.some(x => /Lothar|décembre 1999/.test(x.s.n)), JSON.stringify(l.map(x => x.s.n)));
        assert.deepStrictEqual(C.stormsFor(S, paris, 1700, 1701, 300).filter(x => x.near), []);
        assert.ok(S.every(s => /^Q\d+$/.test(s.q) && /^\d{4}-\d\d-\d\d$/.test(s.d)), 'chaque tempête : sa page Wikidata et sa date');
    });
    await t('📰 presse : Helsinki → Digi (Finlande) + Europeana ; « commune date » copié ; pas pour la France ; adresses https', async () => {
        const p = C.pressFor([{country: 'Finlande', place_name: 'Helsinki, Uusimaa', date_text: '3 févr. 1901'}]);
        assert.deepStrictEqual(p.map(x => x.key), ['digi_fi', 'europeana_np']); assert.strictEqual(p[0].copy, 'Helsinki 1901-02-03');
        assert.deepStrictEqual(C.pressFor([{country: 'France', place_name: 'Tulle'}]), []);
        for (const s of C.PRESS) assert.match(s.home, /^https:\/\/[a-z0-9.-]+\//);
        const S8 = read('assets/js/app-sources-ouvertes-8-core.js'); for (const k of ['digipress', 'digi_fi', 'nb_no', 'tidningar_se', 'mediestream_dk', 'kramerius_cz']) assert.ok(S8.includes(`'${k}'`), `registre de la presse : ${k}`);
    });
    await t('🔊 Lingua Libre : nom de fichier, choix du mot, licences (CC BY-SA oui ; NC, ND non)', async () => {
        assert.deepStrictEqual(C.llParse('File:LL-Q150 (fra)-Exemple-Quimper.wav'), {q: 'Q150', iso: 'fra', speaker: 'Exemple', word: 'Quimper', ext: 'wav'});
        assert.strictEqual(C.llParse('Quimper.jpg'), null);
        assert.strictEqual(C.llPick(['LL-Q150 (fra)-A-Brest.wav', 'LL-Q12107 (bre)-B-Kemper.wav', 'LL-Q150 (fra)-C-Quimper.wav'], 'quimper').speaker, 'C');
        assert.deepStrictEqual(['CC BY-SA 4.0', 'CC0', 'Public domain', 'CC BY 4.0', 'CC BY-NC 4.0', 'CC BY-ND 3.0', 'Copyrighted'].map(C.llLicenceOk), [true, true, true, true, false, false, false]);
    });
    await t('📚 livres : export EPUB officiel de Wikisource, page Standard Ebooks, domaine public en France (mort depuis plus de 70 ans)', async () => {
        assert.strictEqual(C.wsExportUrl('fr', 'Les Misérables'), 'https://ws-export.wmcloud.org/?lang=fr&page=Les_Mis%C3%A9rables&format=epub-3');
        assert.match(C.seUrl('victor-hugo_les-miserables_isabel-f-hapgood'), /^https:\/\/standardebooks\.org\/ebooks\/victor-hugo\/les-miserables/);
        assert.strictEqual(C.seUrl('javascript:alert(1)'), ''); assert.strictEqual(C.safeUrl('javascript:alert(1)'), '');
        assert.strictEqual(C.publicDomainFr(1950, 2026), true); assert.strictEqual(C.publicDomainFr(1960, 2026), false);
        const B = [{id: 'a', src: 'ws', title: 'Le Tour de la France par deux enfants', author: 'G. Bruno', theme: 'enfance'}, {id: 'b', src: 'se', title: 'Germinal', author: 'Émile Zola', theme: 'metiers'}];
        assert.deepStrictEqual(C.bookFilter(B, {q: 'zola'}).map(b => b.id), ['b']); assert.deepStrictEqual(C.bookFilter(B, {theme: 'enfance'}).map(b => b.id), ['a']);
        if (has('dop-livres')) { const L = C.table(raw('dop-livres')); assert.ok(L.length > 20); assert.ok(L.every(b => b.ad == null || b.ad <= C.NOW - 71), 'auteurs morts depuis plus de 70 ans'); }
    });
    await t('🧑‍🏭 HISCO : « Laboureur », « Bauer », « boer » → 61110 (agriculture) ; « maître cordonnier » → 80110', async () => {
        const I = C.hiscoIndex(HISCO_FIX);
        assert.strictEqual(C.hiscoLookup(I, 'Laboureur').code, '61110'); assert.strictEqual(C.hiscoLookup(I, 'Bauer', 'de').code, '61110'); assert.strictEqual(C.hiscoLookup(I, 'boer').code, '61110');
        const c = C.hiscoLookup(I, 'maître cordonnier'); assert.strictEqual(c.code, '80110'); assert.strictEqual(c.major, 8);
        assert.match(C.hiscoLookup(I, 'laboureur').group, /Agriculture/); assert.strictEqual(C.hiscoLookup(I, 'astronaute'), null);
    });
    await t('🏠 BDNB : nom du pack (29 → ty-bdnb_dcj, 2A → ty-bdnb_dcx, 971 → ty-bdnb_djhb), aller-retour ; la maison existait-elle ; adresse', async () => {
        assert.strictEqual(C.bdnbPackId('29'), 'ty-bdnb_dcj'); assert.strictEqual(C.bdnbPackId('2A'), 'ty-bdnb_dcx'); assert.strictEqual(C.bdnbPackId('971'), 'ty-bdnb_djhb'); assert.strictEqual(C.bdnbPackId('x'), '');
        for (const d of ['01', '29', '2A', '2B', '75', '971', '976']) assert.strictEqual(C.depOfPack(C.bdnbPackId(d)), d);
        assert.strictEqual(C.depOfInsee('29232'), '29'); assert.strictEqual(C.depOfInsee('2A004'), '2A'); assert.strictEqual(C.depOfInsee('97105'), '971');
        assert.deepStrictEqual([C.houseVerdict(1800, 1890), C.houseVerdict(1889, 1890), C.houseVerdict(1960, 1890), C.houseVerdict(null, 1890)], ['yes', 'maybe', 'no', 'unknown']);
        assert.deepStrictEqual(C.splitAddress('12 bis rue du Bourg, Quimper'), {num: '12', rep: 'bis', street: 'rue du bourg'});
        const GP = read('lib/grands_packs_route.php'); assert.match(GP, /t\[kluvwy\]/); assert.match(read('lib/grands_packs.php'), /'y' => 'donnees-ouvertes-plus-bdnb'/);
        assert.match(read('assets/js/app-grands-packs.js'), /t\[kluvwy\]/);
        assert.deepStrictEqual([C.materials('BRIQUES - PIERRE'), C.materials('INDETERMINE'), C.materials('')], [['briques', 'pierre'], [], []]);
        // Paris, Lyon, Marseille : la BDNB range les bâtiments par arrondissement ; une commune réunie à une autre : les deux codes
        const r = spawnSync('php', ['-r', `define('APP_ROOT', ${JSON.stringify(root)}); require APP_ROOT . '/lib/text.php'; require APP_ROOT . '/lib/donnees_ouvertes_plus.php'; echo json_encode(array_map('dop_bdnb_codes', ['75056', '69123', '13055', '19272', '10001']));`], {encoding: 'utf8'});
        const codes = JSON.parse(r.stdout || 'null'); assert.ok(codes, r.stderr + r.stdout);
        for (const [i, k] of ['75101', '69381', '13201'].entries()) assert.ok(codes[i].includes(k), JSON.stringify(codes[i]));
        assert.ok(codes[0].includes('75120') && codes[1].includes('69389') && codes[2].includes('13216')); assert.deepStrictEqual(codes[3], ['19272']); assert.ok(codes[4].length > 1, 'commune réunie');
    });

    /* ═════════ les paquets, les licences, le travail GitHub ═════════ */
    await t('paquets livrés : source, adresse, licence (lue à la fabrication) et date ; dans le manifeste (scripts/donnees-ouvertes-plus) ; liens https', async () => {
        const man = JSON.parse(read('assets/data/manifest.json'));
        const present = PACKS.filter(has); assert.ok(present.length >= 2, `paquets présents : ${present}`);
        for (const n of present) {
            assert.ok(fs.statSync(path.join(root, 'assets/data', `${n}.json.gz`)).size < 4e6, n);
            const m = raw(n); assert.ok(m.source && m.url && m.licence && m.licence_url && /^\d{4}-\d\d-\d\d$/.test(m.built), n);
            assert.ok(/^https:\/\//.test(m.url) && /^https:\/\//.test(m.licence_url), `${n} : adresses https`);
            assert.ok(m.licence_read && m.licence_read.read, `${n} : licence relue à la fabrication`);
            assert.ok(man.packs[n] && man.packs[n].script === 'scripts/donnees-ouvertes-plus', `${n} dans le manifeste`);
        }
        for (const n of ['dop-regnes', 'dop-tempetes', 'dop-noms-regionaux']) if (has(n)) assert.match(raw(n).licence, /CC0/, n);
        if (has('dop-sncf-lignes')) assert.match(raw('dop-sncf-lignes').licence, /ODbL/);
    });
    await t('licences : dop-LICENCES.txt cite chaque source et sa licence ; « en lien seulement » pour KerOfis, XWS, HISCO tant que pas vérifiée, presse', async () => {
        const L = read('assets/data/dop-LICENCES.txt');
        for (const s of ['Wikidata', 'CC0 1.0', 'Wikisource', 'CC BY-SA 4.0', 'Standard Ebooks', 'Lingua Libre', 'SNCF Réseau', 'ODbL', 'OpenStreetMap', 'HISCO', 'BDNB', 'Licence Ouverte', 'KerOfis', 'XWS', 'digiPress', 'Kramerius']) assert.ok(L.includes(s), s);
        assert.match(L, /lien seulement/i);
    });
    await t('travail GitHub : jamais Overpass ni lancé à l’envoi ; licence relue ; pas d’adresse du dépôt envoyée ; BDNB en version GitHub (lot Y)', async () => {
        const W = read('.github/workflows/donnees-ouvertes-plus.yml');
        assert.ok(!/overpass/i.test(W.replace(/sans Overpass|jamais Overpass|pas d'Overpass/gi, '')), 'pas d’Overpass');
        assert.match(W, /if: github\.event_name != 'push'/); assert.ok(!/DOP_UA_CONTACT/.test(W), 'pas d’adresse du dépôt dans le nom d’outil');
        assert.match(W, /node scripts\/grands-packs\.js y/); assert.match(W, /donnees-ouvertes-plus-bdnb/);
        for (const f of fs.readdirSync(path.join(root, 'scripts/donnees-ouvertes-plus')).filter(f => f.endsWith('.py'))) {
            const s = read(`scripts/donnees-ouvertes-plus/${f}`); assert.ok(!/overpass-api|overpass\.kumi/i.test(s), f);
        }
        assert.match(read('scripts/donnees-manifest.js'), /\^dop-\/, 'scripts\/donnees-ouvertes-plus'/);
        assert.ok(!/victorbaissait|github\.com\//.test(read('lib/donnees_ouvertes_plus.php').match(/const DOP_UA = '[^']*'/)[0]), 'nom d’outil générique');
    });
    await t('réglage « genealogie-donnees-ouvertes-plus » dans app.js ET api.php ; chargement à la demande ; feuille de style et petit fichier dans index.php', async () => {
        assert.match(read('assets/js/app.js'), /'genealogie-donnees-ouvertes-plus'/); assert.match(read('api.php'), /'genealogie-donnees-ouvertes-plus'/);
        assert.match(read('assets/js/app-a-la-demande.js'), /donneesOuvertesPlus: \['app-donnees-ouvertes-plus-core\.js\?v=\d+', 'heritage-donnees-ouvertes-plus\.js\?v=\d+'\]/);
        const I = read('index.php'); assert.match(I, /assets\/js\/app-donnees-ouvertes-plus\.js\?v=\d+" defer/); assert.match(I, /assets\/css\/donnees-ouvertes-plus\.css\?v=\d+/);
        assert.ok(!/heritage-donnees-ouvertes-plus\.js/.test(I), 'les écrans ne sont pas chargés au démarrage');
    });

    /* ═════════ 2. Python, sans réseau ═════════ */
    const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dop-py-'));
    await t('BDNB --essai : 3 bâtiments à Quimper → ty-bdnb_dcj.json.gz, une commune par ligne, rows[] ; 12 bis rue du Bourg = 1780', async () => {
        const csv = path.join(work, 'csv'), out = path.join(work, 'out'); fs.mkdirSync(csv); fs.mkdirSync(out);
        fs.writeFileSync(path.join(csv, 'batiment_groupe.csv'), 'batiment_groupe_id,code_departement_insee,code_commune_insee,s_geom_groupe,geom_groupe\n' +
            'B1,29,29232,120,"POLYGON((171000 6789000,171010 6789000,171010 6789010,171000 6789000))"\nB2,29,29232,90,"POLYGON((171100 6789100,171110 6789100,171110 6789110,171100 6789100))"\nB3,29,29019,200,""\n');
        fs.writeFileSync(path.join(csv, 'batiment_groupe_ffo_bat.csv'), 'batiment_groupe_id,annee_construction,mat_mur_txt,mat_toit_txt,nb_niveau,nb_log,usage_niveau_1_txt\nB1,1780,pierre,ardoise,3,1,Résidentiel\nB2,1962,béton,tuiles,2,1,Résidentiel\nB3,1900,brique,ardoise,1,1,Résidentiel\n');
        fs.writeFileSync(path.join(csv, 'rel_batiment_groupe_adresse.csv'), 'batiment_groupe_id,cle_interop_adr\nB1,29232_0001_00012_bis\nB2,29232_0001_00014\nB3,29019_0002_00001\n');
        fs.writeFileSync(path.join(csv, 'adresse.csv'), 'cle_interop_adr,code_commune_insee,numero,rep,nom_voie,type_voie,libelle_adresse\n29232_0001_00012_bis,29232,12,bis,du Bourg,RUE,12 bis rue du Bourg\n29232_0001_00014,29232,14,,du Bourg,RUE,14 rue du Bourg\n29019_0002_00001,29019,1,,de Siam,RUE,1 rue de Siam\n');
        const r = spawnSync('python3', ['-I', path.join(root, 'scripts/donnees-ouvertes-plus/build_bdnb.py'), '--essai', csv, out], {encoding: 'utf8'});
        assert.strictEqual(r.status, 0, r.stderr + r.stdout);
        const f = path.join(out, 'ty-bdnb_dcj.json.gz'); assert.ok(fs.existsSync(f), fs.readdirSync(out).join(','));
        const txt = zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'), j = JSON.parse(txt);
        assert.ok(Array.isArray(j.rows) && j.rows.length === 2, 'deux communes'); assert.match(j.licence, /Licence Ouverte/);
        assert.ok(txt.split('\n').some(l => l.startsWith('["29232",')), 'une commune par ligne (lue en flux par le serveur)');
        const q = j.rows.find(x => x[0] === '29232')[1]; const b = q.find(x => x[0] === '12b');
        assert.ok(b && b[1] === 'rue bourg' && b[2] === 1780 && b[4] === 'pierre', JSON.stringify(q));
        assert.ok(Math.abs(b[7] - 48.0) < 0.2 && Math.abs(b[8] + 4.1) < 0.3, `position ${b[7]}, ${b[8]}`);
        fs.copyFileSync(f, path.join(work, 'ty-bdnb_dcj.json.gz'));
    });
    await t('BDNB, le gros fichier lu en flux : deux coupures → repris au même octet ; une colonne attendue absente → arrêt tout de suite, avec les colonnes trouvées', async () => {
        const csv = path.join(work, 'csv'), dir = path.join(work, 'tar'); fs.mkdirSync(dir); fs.cpSync(csv, dir, {recursive: true});
        fs.writeFileSync(path.join(dir, 'autre_table.csv'), require('crypto').randomBytes(5e6)); // une grande table inutile, avant les nôtres
        const tar = path.join(work, 'x.tar.gz'); assert.strictEqual(spawnSync('tar', ['-czf', tar, '-C', dir, 'autre_table.csv', 'adresse.csv', 'batiment_groupe.csv', 'batiment_groupe_ffo_bat.csv', 'rel_batiment_groupe_adresse.csv']).status, 0);
        const body = fs.readFileSync(tar), asked = []; let cuts = 2;
        const srv = require('http').createServer((q, r) => {
            const m = /^bytes=(\d+)-$/.exec(q.headers.range || ''), from = m ? Number(m[1]) : 0; asked.push(from);
            r.writeHead(m ? 206 : 200, {'Content-Length': body.length - from, ETag: '"essai"'});
            if (cuts-- > 0) { r.write(body.subarray(from, from + 1.4e6), () => setTimeout(() => r.destroy(), 60)); return; }
            r.end(body.subarray(from));
        });
        await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
        const py = code => new Promise(ok => { const c = require('child_process').spawn('python3', ['-I', '-c', `import sys, sqlite3; sys.path.insert(0, ${JSON.stringify(path.join(root, 'scripts/donnees-ouvertes-plus'))}); import build_bdnb as b; u = 'http://127.0.0.1:${srv.address().port}/x.tar.gz'; db = sqlite3.connect(':memory:'); ${code}`]); let o = '', e = ''; c.stdout.on('data', d => { o += d; }); c.stderr.on('data', d => { e += d; }); c.on('close', status => ok({status, o, e})); });
        try {
            let r = await py("b.load_tar(db, u, b.Flux(u, pause=0.05)); print([db.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0] for t in b.TABLES], db.execute('SELECT geom_groupe FROM batiment_groupe').fetchone()[0])");
            assert.strictEqual(r.status, 0, r.e.slice(-600)); assert.match(r.o, /^\[3, 3, 3, 3\] 4\d\.\d+ -\d\.\d+/, r.o + r.e);
            assert.strictEqual(asked.length, 3, 'une lecture, deux reprises'); assert.ok(asked[0] === 0 && asked[1] > 0 && asked[2] > asked[1], `repris plus loin : ${asked}`); assert.match(r.e, /coupure à .* reprise/);
            r = await py("b.NEED['adresse'] = ['cle_interop_adr', 'colonne_renommee']; b.load_tar(db, u, b.Flux(u, pause=0.05))");
            assert.strictEqual(r.status, 4, r.o + r.e); assert.match(r.e, /⛔ adresse : colonnes attendues absentes \(colonne_renommee\) — le fichier contient : cle_interop_adr, code_commune_insee/);
        } finally { srv.close(); }
    });
    await t('BDNB, l’écriture des vrais fichiers : colonnes séparées par « ; », « , » ou une tabulation ; géométrie WKT, EWKT ou WKB (hexadécimal) → même position ; « 12.0 » = 12 ; position illisible partout → arrêt', async () => {
        const run = code => spawnSync('python3', ['-I', '-c', `import sys, io, struct, sqlite3, json; sys.path.insert(0, ${JSON.stringify(path.join(root, 'scripts/donnees-ouvertes-plus'))}); import build_bdnb as b\n${code}`], {encoding: 'utf8'});
        let r = run(`ring = [(171000.5, 6788000.25), (171020.5, 6788000.25), (171020.5, 6788030.25), (171000.5, 6788000.25)]
wkt = 'MULTIPOLYGON(((' + ','.join(f'{x} {y}' for x, y in ring) + ')))'
poly = struct.pack('<BIII', 1, 3, 1, 4) + b''.join(struct.pack('<2d', *p) for p in ring)
ewkb = (struct.pack('<BIII', 1, 6 | 0x20000000, 2154, 1) + poly).hex().upper()
pos = [b.position(x) for x in (wkt, 'SRID=2154;' + wkt, ewkb, ewkb[:60], 'illisible')]
rows = []
for sep in ';,\\t':
    db = sqlite3.connect(':memory:')
    b.load_csv(db, 'adresse', io.StringIO('\\ufeff' + sep.join(['geom_adresse', 'cle_interop_adr', 'numero', 'rep', 'type_voie', 'nom_voie', 'code_commune_insee']) + '\\r\\n' + sep.join(['x', 'K1', '12', 'bis', 'Rue', '"du Bourg' + sep + ' haut"', '29232']) + '\\r\\n', newline=''))
    rows.append(db.execute('SELECT numero, rep, code_commune_insee, nom_voie FROM adresse').fetchone())
print(json.dumps([pos, rows, [b.house_key('12.0', ''), b.house_key('12', 'bis')]]))`);
        assert.strictEqual(r.status, 0, r.stderr.slice(-600)); const [pos, rows, keys] = JSON.parse(r.stdout);
        assert.match(pos[0], /^4\d\.\d+ -\d\.\d+$/); assert.deepStrictEqual(pos, [pos[0], pos[0], pos[0], '', '']);
        assert.deepStrictEqual(rows.map(x => x.slice(0, 3).join(' ')), Array(3).fill('12 bis 29232')); assert.ok(rows[0][3] === 'du Bourg; haut' && rows[1][3] === 'du Bourg, haut', JSON.stringify(rows)); assert.deepStrictEqual(keys, ['12', '12b']);
        r = run(`b.load_csv(sqlite3.connect(':memory:'), 'batiment_groupe', io.StringIO('batiment_groupe_id;code_departement_insee;geom_groupe\\n' + 'x;01;illisible\\n' * 500001))`);
        assert.strictEqual(r.status, 4, r.stderr); assert.match(r.stderr, /⛔ batiment_groupe : « geom_groupe » illisible ou vide sur 500,000/);
    });
    await t('SNCF : un numéro n’est pas un nom de ligne ; nom, année d’ouverture et article viennent de Wikidata, par le numéro officiel', async () => {
        const r = spawnSync('python3', ['-I', '-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(root, 'scripts/donnees-ouvertes-plus'))}); import build_sncf as b
fc = {'features': [{'properties': {'code_ligne': '123000', 'lib_ligne': '123000', 'statut': 'Déclassée vendue'}, 'geometry': {'type': 'LineString', 'coordinates': [[1, 45], [1.5, 45.5]]}}, {'properties': {'code_ligne': '9', 'lib_ligne': 'Ligne de Brive à Tulle', 'statut': 'Fermée'}, 'geometry': None}]}
w = lambda c, n, y='', t='': {k: {'value': v} for k, v in {'c': c, 'name': n, 'y': y, 'title': t}.items() if v}
b.dop.sparql = lambda q: [w('123 000', ' ligne de  Lure à Loulans ', '1905', 'Ligne de Lure à Loulans-les-Forges'), w('123 000', 'Le Tacot', '1878'), w('752 000', 'LGV Méditerranée', '2001'), w('752 000', 'LGV Rhône-Alpes', '1992', 'LGV Rhône-Alpes'), w('2', 'Ligne trop courte'), w('765 000', '765000'), w('766 000', 'Ligne sans date', '14')]
print(json.dumps([[x[:3] for x in b.parse(fc)], b.names()]))`], {encoding: 'utf8'});
        assert.strictEqual(r.status, 0, r.stderr.slice(-600)); const [rows, names] = JSON.parse(r.stdout);
        assert.deepStrictEqual(rows, [['123000', '', 'Déclassée vendue'], ['9', 'Ligne de Brive à Tulle', 'Fermée']]);
        assert.deepStrictEqual(names, {123000: ['Ligne de Lure à Loulans', 1905, 'Ligne de Lure à Loulans-les-Forges'], 752000: ['LGV Méditerranée · LGV Rhône-Alpes', 1992, 'LGV Rhône-Alpes'], 766000: ['Ligne sans date', null, '']});
    });
    await t('🚂 statuts de la SNCF : chacun dit la vérité (« non déposée », « non vendue », « voie de service »), et une ligne en service ne compte pas comme disparue', async () => {
        const L = {'Exploitée': ['en service', false], 'S9A3 - Ligne en travaux': ['en travaux', false], 'Transférée en voie de service': ['devenue voie de service', true], 'Fermée': ['fermée', true], 'Neutralisée': ['fermée', true], 'Fermée non déposée (Plus utilisable)': ['fermée', true],
            'Fermée et déposée (Plus utilisable)': ['voie déposée', true], 'Fermée avec maintien en place de la voie': ['fermée', true], 'Déclassée non vendue': ['retirée du réseau', true], 'Retranchée (Plus utilisable)': ['retirée du réseau', true], 'Déclassée vendue': ['retirée du réseau, terrain vendu', true]};
        for (const [s, [label, gone]] of Object.entries(L)) assert.deepStrictEqual(C.statutOf(s), {label, gone}, s);
        assert.deepStrictEqual(C.statutOf('Autre chose'), {label: 'Autre chose', gone: false});
    });
    await t('🧑‍🏭 HISCO en français : intitulés ajoutés par leur équivalent néerlandais ; un mot vague cherché en dernier ; un faux ami ne donne rien', async () => {
        const r = spawnSync('python3', ['-I', '-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(path.join(root, 'scripts/donnees-ouvertes-plus'))}); import build_hisco as b, os, tempfile
f = os.path.join(tempfile.mkdtemp(), 'fr.tsv'); open(f, 'w', encoding='utf-8').write('# un commentaire\\n\\ntisserand|tisserande\\twever\\nouvrier\\tarbeider\\nmarchand de vin\\twijnhandelaar\\nfée\\ttoverfee\\n')
nl = [['Wever', 'nl', '', '75400', None], ['wever', 'nl', '', '75400', 7], ['arbeider', 'nl', '', '99900', 11], ['wijnhandelaar', 'nl', '', '41025', 4], ['chauffeur', 'nl', '', '98500', 9], ['wever', 'de', '', '11111', 1]]
rows, absent = b.french(nl, f); print(json.dumps([rows, absent, nl + rows, [b.SKIP.search(x) is not None for x in ('HSN_DOUBLE_release_2020_02.csv', 'HSN_HISCO_release_2020_02.csv')], len(b.french([[l.rstrip('\\n').split('\\t')[1], 'nl', '', '1', 1] for l in open(b.FR, encoding='utf-8') if l.strip() and l[0] != '#'])[0])]))`], {encoding: 'utf8'});
        assert.strictEqual(r.status, 0, r.stderr.slice(-600)); const [rows, absent, all, skip, nb] = JSON.parse(r.stdout);
        assert.deepStrictEqual(rows, [['tisserand', 'fr', '', '75400', 7], ['tisserande', 'fr', '', '75400', 7], ['ouvrier', 'fr', '', '99900', 11], ['marchand de vin', 'fr', '', '41025', 4]]); assert.deepStrictEqual(absent, ['toverfee']); assert.deepStrictEqual(skip, [true, false]); assert.ok(nb > 600, `${nb} intitulés français`);
        const I = C.hiscoIndex({rows: all, fields: ['t', 'lang', 'cc', 'h', 'hc']}), code = x => C.hiscoLookup(I, x, 'fr')?.code || null;
        assert.strictEqual(code('ouvrier tisserand'), '75400', 'le métier avant le mot vague'); assert.strictEqual(code('Ouvrier'), '99900'); assert.strictEqual(code('ouvrier à la verrerie'), '99900'); assert.strictEqual(code('marchand de vin en gros'), '41025');
        assert.strictEqual(code('wever'), '75400', 'un acte en néerlandais'); assert.strictEqual(code('chauffeur'), null, '« chauffeur » d’autrefois n’est pas un conducteur'); assert.strictEqual(C.hiscoLookup(I, 'chauffeur', 'nl').code, '98500'); assert.strictEqual(code('employé des postes'), null);
        const lines = fs.readFileSync(path.join(root, 'scripts/donnees-ouvertes-plus/hisco-fr.tsv'), 'utf8').split('\n').filter(l => l && l[0] !== '#'), seen = new Set();
        for (const l of lines) { const c = l.split('\t'); assert.strictEqual(c.length, 2, l); for (const f of c[0].split('|')) { assert.ok(f.trim() && f === f.trim(), l); assert.ok(!seen.has(f), 'deux fois : ' + f); seen.add(f); } }
    });
    await t('HISCO --parse : un fichier délimité (en-têtes par leur nom) → intitulé, langue, pays, code sur 5 chiffres', async () => {
        const f = path.join(work, 'hisco.tsv');
        fs.writeFileSync(f, 'Original\tLanguage\tCountry\tHisco\tHisclass\ncordonnier\tFrench\tFrance\t80110\t9\nBauer\tGerman\tGermany\t61110\t8\n\tFrench\tFrance\t1\t\nxx\tFrench\tFrance\tabc\t\n');
        const r = spawnSync('python3', ['-I', path.join(root, 'scripts/donnees-ouvertes-plus/build_hisco.py'), '--parse', f], {encoding: 'utf8'});
        assert.strictEqual(r.status, 0, r.stderr); const L = r.stdout.trim().split('\n').map(l => l.split('\t'));
        assert.strictEqual(L.length, 2, r.stdout); assert.deepStrictEqual(L[0].slice(0, 4), ['cordonnier', 'fr', 'FRA', '80110']); assert.strictEqual(L[1][3], '61110');
    });

    /* ═════════ 3. serveur et écran ═════════ */
    if (process.env.LCNDA_DOP_SANS_ECRAN === '1') { console.log(fails ? `${fails} essai(s) raté(s), ${passes} réussi(s) (sans l’écran).` : `Sans l’écran : tout va bien (${passes} essais).`); process.exit(fails ? 1 : 0); } // essai rapide (sans navigateur) pendant le travail
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dop-'));
    const fx = path.join(tmp, 'reseau'); fs.mkdirSync(fx);
    fs.writeFileSync(path.join(fx, 'wd_search'), JSON.stringify({query: {search: [{title: 'Q1234'}]}}));
    fs.writeFileSync(path.join(fx, 'wd_entity'), JSON.stringify({entities: {Q1234: {labels: {fr: {value: 'Quimper'}, br: {value: 'Kemper'}}, claims: {}}}}));
    fs.writeFileSync(path.join(fx, 'll_search'), JSON.stringify({query: {search: [{title: 'File:LL-Q150 (fra)-Exemple-Quimper.wav'}, {title: 'File:LL-Q150 (fra)-Autre-Brest.wav'}]}}));
    fs.writeFileSync(path.join(fx, 'll_info'), JSON.stringify({query: {pages: [{imageinfo: [{url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/LL-Q150_(fra)-Exemple-Quimper.wav', size: 64, extmetadata: {LicenseShortName: {value: 'CC BY-SA 4.0'}, Artist: {value: 'Exemple'}}}]}]}}));
    fs.writeFileSync(path.join(fx, 'll_file'), Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt '), Buffer.alloc(40)]));
    fs.writeFileSync(path.join(fx, 'ws_export'), Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('mimetypeapplication/epub+zip'), Buffer.alloc(64)]));
    const calls = () => { try { return fs.readFileSync(path.join(fx, 'calls.log'), 'utf8').trim().split('\n').filter(Boolean); } catch (_) { return []; } };
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_DOP_DIR: fx};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,occupation,is_private) VALUES(1,'Jean','MAZAUD','male','deceased',1,'cordonnier',0),(2,'Marie','LACOMBE','female','deceased',0,'',0),(3,'Paul','DURAND','male','living',0,'',0),(4,'Anne','VALOMBRE','female','deceased',0,'',1)");
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Quimper','Finistère','France',47.9960,-4.1024),(2,'Helsinki','Uusimaa','Finlande',60.1699,24.9384),(3,'Paris','Paris','France',48.8566,2.3522)");
$cols = array_column($pdo->query('PRAGMA table_info(places)')->fetchAll(PDO::FETCH_ASSOC), 'name');
if (!in_array('admin4_code', $cols, true)) { $pdo->exec("ALTER TABLE places ADD COLUMN admin4_code TEXT DEFAULT ''"); }
$pdo->exec("UPDATE places SET admin4_code='29232' WHERE id=1"); $pdo->exec("UPDATE places SET admin4_code='75056' WHERE id=3");
$t = function ($tag) use ($pdo) { $i = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn(); return $i ?: (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); };
$ins = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id,address,title,description) VALUES('person',?,?,?,?,?,?,?,?,?)");
foreach ([[1,'BIRT','14 juillet 1850',1850,'1850-07-14',1,'','',''],[1,'RESI','1890',1890,'1890',1,'12 bis rue du Bourg','',''],[1,'OCCU','1880',1880,'1880',1,'','cordonnier',''],[1,'DEAT','1920',1920,'1920',1,'','',''],
          [2,'BIRT','3 févr. 1901',1901,'1901-02-03',2,'','',''],[2,'DEAT','1980',1980,'1980',2,'','',''],[3,'BIRT','1990',1990,'1990',1,'','',''],[4,'BIRT','1850',1850,'1850',1,'3 rue du Bourg','',''],[4,'DEAT','1910',1910,'1910',1,'','','']] as $r) { $ins->execute([$r[0],$t($r[1]),$r[2],$r[3],$r[4],$r[5],$r[6],$r[7],$r[8]]); }
@mkdir(SHARED_DATA_DIR.'/grands-packs', 0775, true);
echo json_encode(['ok' => 1, 'gp' => SHARED_DATA_DIR.'/grands-packs']);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const gpDir = JSON.parse(seed.stdout.slice(seed.stdout.indexOf('{'))).gp;
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], outside = [], dopHtmlSeen = []; // dopHtmlSeen : le HTML de nos blocs (fiche, lieu) rendu pendant l'essai
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push((r.request().resourceType() === 'image' ? 'image ' : '') + r.request().url()); return r.abort(); });
        const p = await ctx.newPage();
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && /dop|donnees-ouvertes|Content Security Policy|Refused to/i.test(m.text())) errs.push(m.text()); });
        await p.goto(base, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP?.defaultPersonBlocks && window.LCNDA_EXT?.donneesOuvertesPlus, null, {timeout: 90000});
        const into = (fn, arg, opts = {}) => p.evaluate(async ([f, a, o]) => { await window.LCNDA_EXT.donneesOuvertesPlus.ensure(); const h = document.createElement('div'); document.body.appendChild(h);
            const n = await window.LCNDA_EXT.dop[f](h, a, {detached: true, ...o}); const r = [n, h.innerHTML, h.textContent]; h.remove(); return r; }, [fn, arg, opts]).then(r => { dopHtmlSeen.push(r[1]); return r; });
        const api = (a, q = {}, post = null) => p.evaluate(async ([a, q, b]) => { try { return await window.LCNDA_APP.api(a, q, b ? {method: 'POST', body: b} : undefined); } catch (e) { return {thrown: e.message}; } }, [a, q, post]);

        await t('chargé à la demande : rien au démarrage, tout au premier usage (ext.dop.ready)', async () => {
            assert.strictEqual(await p.evaluate(() => !!window.LCNDA_EXT.dop), false, 'pas chargé au démarrage');
            assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.donneesOuvertesPlus.ensure()), true);
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.dop.ready && !!window.LCNDA_DOP_CORE));
        });
        await t('fiche de Jean MAZAUD : 👑 Napoléon III / Louis-Philippe à sa naissance, 🧑‍🏭 cordonnier, 🏠 pack à installer ; ↗ sources ; liens sûrs ; bloc sur la fiche', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; A.setModule('personnes'); });
            await p.waitForSelector('[data-dop-person="1"]', {timeout: 30000, state: 'attached'});
            const [n, html, txt] = await into('personInto', 1, {force: true});
            assert.ok(n >= 2, txt);
            if (has('dop-regnes') || has('dp-pouvoir')) assert.match(txt, /Louis-Philippe|Napoléon|régime/, txt.slice(0, 400));
            assert.match(txt, /cordonnier/); assert.match(txt, /BDNB/); assert.match(txt, /↗/);
            assert.match(html, /data-dop-bdnb-install="ty-bdnb_dcj"/);
            assert.ok(!/href="(?!https?:)/.test(html.replace(/href="#"/g, '')), 'seulement des liens http(s)'); assert.ok(!/\son[a-z]+=/i.test(html), 'pas de on*=');
            assert.match(html, /target="_blank" rel="noopener( noreferrer)?"/);
        });
        await t('Marie LACOMBE (Helsinki) : 📰 Digi (Finlande) et « Helsinki 1901-02-03 » à copier ; Paul DURAND (vivant) et Anne VALOMBRE (confidentielle) : rien', async () => {
            const [, h, txt] = await into('personInto', 2, {force: true, parts: ['presse']}); assert.match(txt, /Finlande|kansalliskirjasto/); assert.match(h, /data-dop-copy="Helsinki 1901-02-03"/);
            const [n3] = await into('personInto', 3, {force: true}); assert.strictEqual(n3, 0, 'vivant : rien');
            const [n4] = await into('personInto', 4, {force: true}); assert.strictEqual(n4, 0, 'confidentielle : rien');
            const blk = await p.evaluate(() => window.LCNDA_EXT.personBlocks.dop_person(0, {person: {id: 3, living_status: 'living'}})); assert.strictEqual(blk, '');
        });
        await t('🏠 âge de la maison : sans pack → « Installer le département 29 » ; avec le pack d’essai → bâtie vers 1780, existait déjà ; numéro absent → la rue', async () => {
            let r = await api('dop_bdnb', {insee: '29232', address: '12 bis rue du Bourg'}); assert.strictEqual(r.installed, false); assert.strictEqual(r.pack, 'ty-bdnb_dcj');
            fs.copyFileSync(path.join(work, 'ty-bdnb_dcj.json.gz'), path.join(gpDir, 'ty-bdnb_dcj.json.gz'));
            r = await api('dop_bdnb', {insee: '29232', address: '12 bis rue du Bourg'}); assert.ok(r.installed && r.match.exact && r.match.year === 1780, JSON.stringify(r));
            r = await api('dop_bdnb', {insee: '29232', address: '40 rue du Bourg'}); assert.ok(r.match.street_only && r.match.oldest === 1780 && r.match.buildings === 2, JSON.stringify(r));
            const h = await api('dop_house', {person_id: 1}); assert.ok(h.rows.length === 1 && h.rows[0].match.year === 1780, JSON.stringify(h));
            const [, , txt] = await into('personInto', 1, {force: true, parts: ['maison']}); assert.match(txt, /1780/); assert.match(txt, /existait déjà/);
            const about = await api('dop_about'); assert.ok(Object.keys(about.bdnb).includes('ty-bdnb_dcj'));
            const e = await api('dop_bdnb', {insee: '', address: 'x'}); assert.ok(e.thrown || e.error, 'commune manquante : refusé');
        });
        await t('🗣️ « 🔍 Chercher sur Wikidata » (un clic) → Kemper ; gardé (2ᵉ fois : pas de réseau) ; 🔊 Lingua Libre (CC BY-SA 4.0, locuteur, page) → fichier servi', async () => {
            const c0 = calls().length;
            const r = await api('dop_wd_names', {}, {insee: '29232'}); const R = r.result || r; assert.strictEqual(R.names.br, 'Kemper'); assert.match(R.source.licence, /CC0/);
            assert.deepStrictEqual(calls().slice(c0).map(l => l.split(' ')[0]), ['wd_search', 'wd_entity']);
            const r2 = await api('dop_wd_names', {}, {insee: '29232'}); assert.strictEqual((r2.result || r2).cached, true); assert.strictEqual(calls().length, c0 + 2, 'gardé : pas de 2ᵉ appel');
            assert.ok(calls().every(l => /^\S+ https:\/\/(www\.wikidata\.org|commons\.wikimedia\.org|upload\.wikimedia\.org|ws-export\.wmcloud\.org)\//.test(l)), calls().join('\n'));
            const a = await api('dop_audio', {}, {word: 'Quimper', lang: 'fra'}); const A = a.result || a;
            assert.match(A.file, /^[0-9a-f]{40}\.wav$/); assert.match(A.licence, /CC BY-SA/); assert.strictEqual(A.speaker, 'Exemple'); assert.match(A.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File/);
            const f = await p.evaluate(async u => { const r = await fetch(u); return [r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength]; }, `api.php?action=dop_audio_file&f=${A.file}`);
            assert.deepStrictEqual(f.slice(0, 2), [200, 'audio/wav']);
            const bad = await p.evaluate(async () => (await fetch('api.php?action=dop_audio_file&f=../../etc/passwd')).status); assert.strictEqual(bad, 404);
            const v = await api('dop_wd_names', {}, {insee: 'zz'}); assert.ok(v.thrown || v.error, 'code faux : refusé avant tout appel'); assert.strictEqual(calls().length, c0 + 2 + 3);
        });
        await t('📚 « ⤓ Ajouter à ma liseuse » : export EPUB de Wikisource → Ma liseuse (i2a_books) ; ↶ Annuler le retire ; 2ᵉ fois : « déjà là »', async () => {
            const r = await api('dop_book_fetch', {}, {lang: 'fr', page: 'Le Tour de la France par deux enfants', title: 'Le Tour de la France par deux enfants', author: 'G. Bruno'}); const R = r.result || r;
            assert.ok(R.id > 0 && R.dup === false, JSON.stringify(r)); assert.match(calls().filter(l => l.startsWith('ws_export'))[0], /ws-export\.wmcloud\.org\/\?lang=fr&page=Le_Tour_de_la_France_par_deux_enfants&format=epub-3/);
            const again = await api('dop_book_fetch', {}, {lang: 'fr', page: 'Le Tour de la France par deux enfants'}); assert.strictEqual((again.result || again).dup, true);
            await api('dop_book_undo', {}, {id: R.id});
            const back = await api('dop_book_fetch', {}, {lang: 'fr', page: 'Le Tour de la France par deux enfants'}); assert.strictEqual((back.result || back).restored, true);
            const bad = await api('dop_book_fetch', {}, {lang: 'fr', page: '../x'}); assert.ok(bad.thrown || bad.error);
        });
        await t('listes : 📚 Livres libres, 👑 Qui gouvernait ? (frise SVG), 🗣️ Noms régionaux, 🧑‍🏭 HISCO, 🏠 Âge des maisons ; étagère de la liseuse ; groupes', async () => {
            const reg = await p.evaluate(() => { const A = window.LCNDA_APP, E = window.LCNDA_EXT; return {types: (A.defaultListTypes || []).filter(x => /^dop_/.test(x[0])).map(x => x[0]),
                groups: Object.fromEntries((E.listGroupDefaults || []).map(g => [g[0], (g[3] || []).filter(k => /^dop_/.test(k))])), shelf: (E.liseuseShelves || []).some(s => s.id === 'dop_livres'), ll: typeof E.livresLibres?.open}; });
            assert.deepStrictEqual(reg.types.sort(), ['dop_frise', 'dop_hisco', 'dop_livres', 'dop_maison', 'dop_noms']); assert.ok(reg.shelf && reg.ll === 'function');
            if (reg.groups.g_people) assert.ok(reg.groups.g_people.includes('dop_hisco'), JSON.stringify(reg.groups));
            for (const k of ['dop_livres', 'dop_frise', 'dop_noms', 'dop_hisco', 'dop_maison']) {
                await p.evaluate(() => { document.querySelector('#workspace .dop-page')?.remove(); window.LCNDA_APP.setModule('listes'); });
                const item = p.locator(`#sidebar-content [data-side-value="${k}"]`).first(); await item.waitFor({state: 'attached', timeout: 15000}); await item.evaluate(e => e.click()); // comme on l'ouvre pour de vrai : depuis la colonne de gauche
                await p.waitForSelector('#workspace .dop-page', {timeout: 15000}); await sleep(300);
                const txt = await p.textContent('#workspace'); assert.ok(!/undefined|NaN|\[object/.test(txt), `${k} : ${txt.slice(0, 200)}`);
            }
            await p.evaluate(() => window.LCNDA_EXT.lists.dop_frise(window.LCNDA_APP.state.workspaceToken)); await p.waitForSelector('[data-dop-fr]'); await sleep(400);
            if (has('dop-regnes')) { assert.match(await p.textContent('[data-dop-fr]'), /Louis XVI/); assert.ok(await p.$('svg.dop-frise')); }
            await p.evaluate(() => window.LCNDA_EXT.lists.dop_hisco(window.LCNDA_APP.state.workspaceToken)); await p.waitForSelector('[data-dop-hr] table, [data-dop-hr] .empty, [data-dop-hr] p', {timeout: 15000});
            assert.match(await p.textContent('[data-dop-hr]'), /cordonnier/);
        });
        await t('🏠 Âge des maisons : la commune par son nom ou son code ; plusieurs du même nom → le choix ; nom inconnu, case vide → le dit', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'dop_maison'; A.setModule('listes'); }); await p.locator('#workspace [data-dop-mi]').waitFor();
            const ask = async (town, address) => { await p.fill('#workspace [data-dop-mi]', town); await p.fill('#workspace [data-dop-ma]', address); await p.press('#workspace [data-dop-ma]', 'Enter'); };
            const said = async re => { let txt = ''; for (let i = 0; i < 150; i++) { txt = await p.evaluate(() => document.querySelector('#workspace [data-dop-mr]')?.textContent || ''); if (re.test(txt)) return txt; await sleep(100); } assert.match(txt, re); };
            await ask('Quimper', '12 bis rue du Bourg'); await said(/12 bis rue du Bourg, Quimper\s*: bâtie vers 1780/);
            await ask('29232', '40 rue du Bourg'); await said(/40 rue du Bourg, Quimper\s*: numéro pas trouvé.*1780/);
            await ask('Saint-Hilaire', '1 rue du Bourg'); await said(/Plusieurs communes portent ce nom/); assert.ok(await p.locator('#workspace [data-dop-town]').count() > 3);
            await ask('Xyzzy', '1 rue du Bourg'); await said(/Aucune commune ne porte ce nom/);
            await ask('', '1 rue du Bourg'); await said(/Écris la commune et l’adresse/);
            await ask('Tulle', '1 rue du Bourg'); await said(/19 n’est pas installé/); assert.strictEqual(await p.locator('#workspace [data-dop-bdnb-install="ty-bdnb_dbj"]').count(), 1);
        });
        await t('listes de données, cartes, à la demande, monographie, village : enregistrés ; thèmes ; rien en ligne', async () => {
            const reg = await p.evaluate(() => { const E = window.LCNDA_EXT; return {lists: E.dataLists.filter(s => /^dop_/.test(s.id)).map(s => [s.id, s.theme]), maps: E.mapLayerSources.filter(s => /^dop_/.test(s.id)).map(s => s.kind),
                ds: E.dataSources.filter(s => /^dop/.test(s.id)).map(s => s.online), mono: E.monographSections.filter(s => /^dop_/.test(s.id)).length, village: (E.villageSectionDefs || []).some(d => d.id === 'dop_place'),
                tab: (window.LCNDA_APP.defaultMaintenanceTabs || []).some(t => t[0] === 'donnees_ouvertes_plus'), block: (window.LCNDA_APP.defaultPersonBlocks || []).some(b => b[0] === 'dop_person')}; });
            assert.deepStrictEqual(reg.lists, [['dop_tempetes', 'ciel'], ['dop_sncf', 'routes'], ['dop_gares', 'routes'], ['dop_souverains', 'pouvoirs'], ['dop_noms_regionaux', 'lieux'], ['dop_livres_cat', 'livres']]);
            assert.deepStrictEqual(reg.maps, ['points', 'points', 'lines']); assert.ok(reg.ds.length >= 7 && reg.ds.every(o => o === false)); assert.strictEqual(reg.mono, 3); assert.ok(reg.village && reg.tab && reg.block, JSON.stringify(reg));
            const themes = await p.evaluate(() => (window.LCNDA_EXT.dataListThemes || []).map(t => t.id)); if (themes.length) for (const [, th] of reg.lists) assert.ok(themes.includes(th), th);
            if (has('dop-tempetes')) { const L = await p.evaluate(async () => { const d = window.LCNDA_EXT.dataLists.find(x => x.id === 'dop_tempetes'); return [await d.installed(), (await d.load()).length]; }); assert.ok(L[0] && L[1] >= 50, JSON.stringify(L)); }
            if (has('dop-regnes')) { const S = await p.evaluate(async () => (await window.LCNDA_EXT.dataLists.find(x => x.id === 'dop_souverains').load()).filter(r => /Louis XVI/.test(r.name)).length); assert.ok(S >= 1); }
            const M = await p.evaluate(async () => (await window.LCNDA_EXT.mapLayerSources.find(x => x.id === 'dop_tempetes').run({bbox: [-5, 42, 9, 51]})).features.length); if (has('dop-tempetes')) assert.ok(M >= 1);
            // Quimper : Wikidata y situe la tempête de septembre 1930 (à Paris, aucune tempête n'a de lieu précis à moins de 150 km dans Wikidata)
            const pl = await into('placeInto', {id: 1, name: 'Quimper', insee: '29232', lat: 47.996, lon: -4.102}, {force: true}); if (has('dop-tempetes')) assert.match(pl[2], /tempête[\s\S]*km de Quimper/, pl[2].slice(0, 400));
            const ds = await p.evaluate(async () => { const s = window.LCNDA_EXT.dataSources.find(d => d.id === 'dopp_hisco'); const h = document.createElement('div'); await s.run({person: {id: 1}}, h); return h.textContent; }); assert.match(ds, /cordonnier/);
        });
        await t('Réglages → 🧭 : chaque partie s’éteint (↶ Annuler) ; rayon des tempêtes 150 → 50 km (↶) ; À propos des données ; En lien seulement ; vider ce qui est gardé (↶)', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.maintenance.donnees_ouvertes_plus(window.LCNDA_APP.state.workspaceToken); });
            await p.waitForSelector('[data-dop-settings-page] [data-dop-tg="tempetes"]', {timeout: 20000});
            const st = await p.textContent('[data-dop-settings-page]');
            for (const s of ['En lien seulement', 'KerOfis', 'XWS', 'Lingua Libre', 'BDNB', 'Licence Ouverte', 'CC0']) assert.ok(st.includes(s), s);
            await p.click('[data-dop-tg="tempetes"] input');
            assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-donnees-ouvertes-plus')).tempetes), false);
            await p.locator('.toast button:has-text("Annuler"), .undo-toast button').last().click({timeout: 5000}); await sleep(300);
            assert.notStrictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-donnees-ouvertes-plus') || '{}').tempetes), false, '↶ Annuler la rallume');
            await p.waitForSelector('[data-dop-settings-page] .dop-adv'); await p.click('.dop-adv > summary'); await p.click('input[data-dop-km][value="50"]');
            assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.dop.settings().km), 50);
            await p.locator('.toast:has-text("50 km") button:has-text("Annuler")').last().click({timeout: 5000}); await sleep(300);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.dop.settings().km), 150, '↶ remet 150 km');
            await p.waitForSelector('[data-dop-cache-clear]'); await p.click('[data-dop-cache-clear]'); await sleep(500);
            const c0 = calls().length; const again = await api('dop_wd_names', {}, {insee: '29232'}); assert.ok(again.result || again, 'après le vidage'); assert.ok(calls().length > c0, 'vidé : on redemande');
        });
        await t('un invité (réseau local) / le mode consultation : aucun bouton qui part sur Internet, et le serveur refuse ; rien ne sort de l’ordinateur', async () => {
            const k = await ctx.newPage(); k.on('pageerror', e => errs.push(e.message));
            await k.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
            await k.goto(base, {waitUntil: 'domcontentloaded', timeout: 120000}); await k.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.donneesOuvertesPlus, null, {timeout: 90000});
            await k.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_GUEST = true; });
            const html = await k.evaluate(async () => { await window.LCNDA_EXT.donneesOuvertesPlus.ensure(); const h = document.createElement('div'); document.body.appendChild(h);
                await window.LCNDA_EXT.dop.placeInto(h, {id: 1, name: 'Quimper', insee: '29232', lat: 47.996, lon: -4.1024}, {force: true, detached: true}); const a = h.innerHTML;
                await window.LCNDA_EXT.dop.personInto(h, 1, {force: true, detached: true}); return a + h.innerHTML; });
            assert.ok(!/data-dop-wdnames|data-dop-audio=|data-dop-book=|data-dop-bdnb-install/.test(html), 'aucun bouton qui part sur Internet');
            const c0 = calls().length;
            const kp = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', "require 'lib/bootstrap.php'; echo kiosk_path();"], {cwd: root, encoding: 'utf8', env}).stdout.trim();
            assert.ok(kp && path.isAbsolute(kp), kp);
            fs.writeFileSync(kp, JSON.stringify({hash: 'essai', since: '2026-12-22'}));
            try {
                const w = await api('dop_wd_names', {}, {insee: '29019'}); assert.ok(w.thrown || w.error || w.ok === false, 'consultation : refusé ' + JSON.stringify(w));
                const a = await api('dop_audio', {}, {word: 'Brest', lang: 'fra'}); assert.ok(a.thrown || a.error || a.ok === false, JSON.stringify(a));
                const h = await api('dop_house', {person_id: 4}); assert.ok(h.hidden && !h.rows.length, 'confidentielle en consultation : rien ' + JSON.stringify(h));
                assert.strictEqual(calls().length, c0, 'rien n’est parti sur Internet');
            } finally { fs.rmSync(kp, {force: true}); }
            await k.close();
        });
        await t('390 px et thème sombre : fiche, village, livres, frise et réglages tiennent dans l’écran, rien collé aux bords, lisible', async () => {
            const m = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            await m.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push((r.request().resourceType() === 'image' ? 'image ' : '') + r.request().url()); return r.abort(); });
            const q = await m.newPage(); q.on('pageerror', e => errs.push(e.message));
            q.on('console', x => { if (x.type() === 'error' && /Content Security Policy|Refused to/i.test(x.text())) errs.push(x.text()); });
            await q.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
            await q.goto(base, {waitUntil: 'domcontentloaded', timeout: 120000}); await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.donneesOuvertesPlus, null, {timeout: 90000});
            await q.waitForLoadState('networkidle').catch(() => {}); await sleep(1000);
            for (const k of ['dop_livres', 'dop_frise', 'dop_maison', 'settings']) {
                await q.evaluate(async k => { document.documentElement.dataset.theme = 'dark'; await window.LCNDA_EXT.donneesOuvertesPlus.ensure(); const tok = window.LCNDA_APP.state.workspaceToken;
                    if (k === 'settings') await window.LCNDA_EXT.dop.drawSettings(tok); else await window.LCNDA_EXT.dop.pages[k](tok); }, k);
                await sleep(500);
                const r = await q.evaluate(() => { const w = document.getElementById('workspace'); w.querySelectorAll('details').forEach(d => { d.open = true; });
                    const over = [...w.querySelectorAll('.dop-page *, .dop-settings *')].filter(e => !e.closest('.dop-scroll, .dop-frise-box') && e.getBoundingClientRect().right > window.innerWidth + 1).map(e => e.tagName + '.' + e.className).slice(0, 5);
                    return {over, docW: document.documentElement.scrollWidth}; });
                assert.deepStrictEqual(r.over, [], k); assert.ok(r.docW <= 391, `${k} : largeur ${r.docW}`);
            }
            await q.evaluate(async () => { const ws = document.getElementById('workspace'); ws.innerHTML = ''; const h = document.createElement('div'); h.id = 'dop-essai'; ws.prepend(h); const a = document.createElement('div'), b = document.createElement('div'); h.append(a, b);
                await window.LCNDA_EXT.dop.placeInto(a, {id: 3, name: 'Paris', insee: '75056', lat: 48.8566, lon: 2.3522}, {force: true}); await window.LCNDA_EXT.dop.personInto(b, 1, {force: true});
                h.querySelectorAll('details').forEach(d => { d.open = true; }); });
            const r = await q.evaluate(() => { const h = document.getElementById('dop-essai'); const over = [...h.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).map(e => e.tagName + '.' + e.className).slice(0, 5);
                const row = h.querySelector('.dop-row'); const rr = row ? row.getBoundingClientRect() : null; const cs = row ? getComputedStyle(row.querySelector('.hist-t p')) : null;
                return {over, left: rr && rr.left, right: rr && window.innerWidth - rr.right, color: cs && cs.color, docW: document.documentElement.scrollWidth}; });
            assert.deepStrictEqual(r.over, []); assert.ok(r.left === null || (r.left >= 8 && r.right >= 8), JSON.stringify(r)); assert.ok(r.docW <= 391, `largeur ${r.docW}`);
            if (r.color) assert.ok(!/rgb\(0, 0, 0\)/.test(r.color), `texte lisible en sombre : ${r.color}`);
            await m.close();
        });
        await t('rien n’est sorti de l’ordinateur (navigateur) ; aucune erreur JavaScript, aucune violation de la CSP', async () => {
            // les vignettes Commons (<img>) et les tuiles de carte viennent d'autres parties de la fiche (🪙 monnaies…) ; les nôtres n'en chargent aucune (vérifié ci-dessous)
            assert.deepStrictEqual(outside.filter(u => !/^(image )?https:\/\/([a-z]\.)?tile\./.test(u) && !/^image https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//.test(u)), []);
            assert.ok(!/<img[^>]+src="https?:/.test(dopHtmlSeen.join('')), 'aucune image distante dans nos blocs');
            assert.deepStrictEqual(errs, []);
        });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); fs.rmSync(work, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(fails ? `${fails} essai(s) raté(s), ${passes} réussi(s).` : `Données ouvertes en plus : tout va bien (${passes} essais).`);
    process.exit(fails ? 1 : 0);
})();
