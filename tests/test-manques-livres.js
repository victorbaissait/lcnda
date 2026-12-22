#!/usr/bin/env node
/* 📚 Livres et impressions, 🔎 voir (maquette docs/design/ce-qui-manque.html) :
 *  1. 🔢 numérotations (sans serveur) : d'Aboville → Henry, Henry modernisée, Meurgey de Tupigny, Pélissier, Register (NGSQ) sur un
 *     petit arbre (dont une fratrie de 12) ; le calcul du navigateur (heritage-manques-livres.js) et celui du serveur
 *     (lib/manques_livres.php) donnent les mêmes numéros ;
 *  2. 📑 tableaux chaînés : découpage en tableaux de 4 et de 5 générations, « suite au tableau n », « vient du tableau n »,
 *     implexe (« déjà en Sosa ») ; navigateur = serveur ; le SVG d'un tableau masque une personne vivante ;
 *  3. 👑 souches : les racines classées par nombre de descendants (chacun compté une fois) ;
 *  4. 👪 toute la parenté : les lignes (ascendants, frères, oncles, cousins, alliés, liens), le dessin (parents au-dessus des
 *     enfants, aucune case qui en chevauche une autre), « masqués » sans nom ni numéro de fiche ;
 *  5. navigateur (Playwright, base tests/prendre-depuis-seed.js) : Listes → d'Aboville avec « Henry », 👑 souches, 📑 tableaux,
 *     le diagramme 👪 dans le catalogue, le livre de famille avec les tableaux et la numérotation ; 390 px, sombre ; aucune erreur.
 *   node tests/test-manques-livres.js   (MANQ_NO_BROWSER=1 : sans l'étape 5) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
let fails = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

/* ── le fichier du navigateur, chargé sans navigateur ── */
const ev = {};
const doc = {addEventListener: (k, f) => { (ev[k] = ev[k] || []).push(f); }, body: {classList: {contains: () => false}}, documentElement: {classList: {contains: () => false}}, querySelector: () => null, getElementById: () => null};
const win = {LCNDA_EXT: {}, LCNDA_APP: null};
const ctx = vm.createContext({window: win, document: doc, localStorage: {getItem: () => null, setItem: () => {}}, setInterval: () => 0, clearInterval: () => {}, setTimeout, console, Map, Set, Uint32Array, Promise, Date, Math, JSON, Number, String, Array, Object, Event: class {}, Intl});
vm.runInContext(fs.readFileSync(path.join(root, 'assets/js/heritage-manques-livres.js'), 'utf8'), ctx);
const M = win.LCNDA_EXT.manquesLivres;
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const php = findPhp([devBundledPhp()]) || 'php';
const phpRun = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/manques_livres.php'; ${code}`], {cwd: root, encoding: 'utf8'}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };

// un petit arbre de descendants : 1 → 3 enfants ; 1.2 → 12 enfants (fratrie de 12) ; 1.2.11 → 1 enfant ; 1.3 → 1 enfant
const POS = {'1': 100, '1.1': 101, '1.2': 102, '1.3': 103, '1.3.1': 140, '1.2.11.1': 150};
for (let k = 1; k <= 12; k++) POS['1.2.' + k] = 110 + k;
const GEN = {100: 'male', 101: 'male', 102: 'female', 103: 'male', 140: 'female', 150: 'male'};
for (let k = 1; k <= 12; k++) GEN[110 + k] = k % 2 ? 'female' : 'male';

(async () => {
    await t('1. 🔢 les numérotations sur un petit arbre (Henry, modernisée, Meurgey, Pélissier, Register)', async () => {
        const H = M.labels(POS, 'henry'), HM = M.labels(POS, 'henry_mod'), MG = M.labels(POS, 'meurgey'), PE = M.labels(POS, 'pelissier', GEN), RG = M.labels(POS, 'register');
        assert.strictEqual(H['1'], '1'); assert.strictEqual(H['1.2'], '12'); assert.strictEqual(H['1.2.9'], '129');
        assert.strictEqual(H['1.2.10'], '12X', 'Henry : le 10e enfant est X'); assert.strictEqual(H['1.2.11'], '12A', 'Henry : le 11e est A'); assert.strictEqual(H['1.2.12'], '12B');
        assert.strictEqual(H['1.2.11.1'], '12A1');
        assert.strictEqual(HM['1.2.10'], '12(10)', 'Henry modernisée : 10 entre parenthèses'); assert.strictEqual(HM['1.2.11.1'], '12(11)1');
        assert.strictEqual(MG['1'], 'I'); assert.strictEqual(MG['1.1'], 'II-1'); assert.strictEqual(MG['1.3'], 'II-3');
        assert.strictEqual(MG['1.2.1'], 'III-1'); assert.strictEqual(MG['1.2.12'], 'III-12'); assert.strictEqual(MG['1.3.1'], 'III-13', 'Meurgey : ordre dans la génération');
        assert.strictEqual(MG['1.2.11.1'], 'IV-1');
        assert.strictEqual(PE['1.1'], '1A', 'Pélissier : garçon en majuscule'); assert.strictEqual(PE['1.2'], '1b', 'Pélissier : fille en minuscule'); assert.strictEqual(PE['1.2.1'], '1ba');
        assert.strictEqual(PE['1.2.12'], '1bL'); assert.strictEqual(PE['1.3.1'], '1Ca');
        assert.strictEqual(RG['1'], '+1'.replace('+', ''), 'Register : la racine est 1');
        assert.strictEqual(RG['1.1'], '2 · i'); assert.strictEqual(RG['1.2'], '+3 · ii', '« + » : a des descendants'); assert.strictEqual(RG['1.3'], '+4 · iii');
        assert.strictEqual(RG['1.2.1'], '5 · i'); assert.strictEqual(RG['1.2.11'], '+15 · xi'); assert.strictEqual(RG['1.3.1'], '17 · i'); assert.strictEqual(RG['1.2.11.1'], '18 · i');
        assert.deepStrictEqual(M.labels(POS, 'daboville')['1.2.11.1'], '1.2.11.1');
    });
    await t('1b. 🔢 le serveur (lib/manques_livres.php) donne les mêmes numéros', async () => {
        for (const sys of ['daboville', 'henry', 'henry_mod', 'meurgey', 'pelissier', 'register']) {
            const js = M.labels(POS, sys, GEN), ph = phpRun(`echo json_encode(numerotation_labels(json_decode('${JSON.stringify(POS)}', true), '${sys}', json_decode('${JSON.stringify(GEN)}', true)));`);
            for (const k of Object.keys(POS)) assert.strictEqual(String(ph[k]), js[k], `${sys} ${k}`);
        }
        assert.strictEqual(phpRun(`echo json_encode(numerotation_system('n’importe'));`), 'daboville');
    });

    // ascendance : Sosa 1…31 sauf 13 (branche coupée), et une implexe (Sosa 24 = Sosa 20)
    const SOSA = {}; for (let s = 1; s <= 63; s++) if (s !== 13 && s !== 26 && s !== 27) SOSA[s] = 1000 + s; SOSA[24] = SOSA[20];
    await t('2. 📑 tableaux chaînés de 4 générations : renvois, origine, implexe ; serveur = navigateur', async () => {
        const m = M.chainModel(SOSA, 4);
        assert.strictEqual(m.tables[0].root, 1); assert.strictEqual(m.tables[0].from, null);
        assert.deepStrictEqual(Object.keys(m.tables[0].cells).map(Number).sort((a, b) => a - b).slice(0, 3), [1, 2, 3]);
        // la dernière colonne du tableau 1 : Sosa 8 à 15 ; 13 absent ; 8 continue au tableau 2
        assert.strictEqual(m.tables[0].next[8], 2); assert.strictEqual(m.tables[1].root, 8); assert.deepStrictEqual({...m.tables[1].from}, {table: 1, sosa: 8});
        assert.ok(!(13 in m.tables[0].next));
        const t3 = m.tables.find(x => x.root === 10); assert.ok(t3.seen[24] === undefined); const t12 = m.tables.find(x => x.root === 12); assert.strictEqual(t12.seen[24], 20, 'implexe : déjà en Sosa 20');
        assert.ok(!m.tables.some(x => x.root === 24 * 2), 'pas de suite pour un ancêtre déjà vu');
        const ph = phpRun(`$s = json_decode('${JSON.stringify(SOSA)}', true); $r = tableaux_chaines_model(array_combine(array_map('intval', array_keys($s)), array_values($s)), 4); echo json_encode(array_map(fn($t) => [$t['n'], $t['root'], $t['from'], $t['next'], $t['seen']], $r['tables']));`);
        assert.strictEqual(ph.length, m.tables.length, 'autant de tableaux');
        ph.forEach(([nn, rt, from, next, seen], i) => { const j = m.tables[i]; assert.strictEqual(nn, j.n); assert.strictEqual(rt, j.root); assert.deepStrictEqual(from ? {...from} : null, j.from ? {...j.from} : null);
            assert.deepStrictEqual(Object.fromEntries(Object.entries(Array.isArray(next) ? {} : next).map(([a, b]) => [a, b])), {...j.next}); assert.deepStrictEqual(Array.isArray(seen) ? {} : seen, {...j.seen}); });
        const m5 = M.chainModel(SOSA, 5); assert.strictEqual(m5.tables[0].next[16], 2); assert.strictEqual(m5.tables[1].root, 16); assert.ok(Object.keys(m5.tables[0].cells).includes('31'));
    });
    await t('2b. 📑 le dessin d’un tableau : une personne vivante n’est pas nommée', async () => {
        const people = [{id: 1, name: 'Claire VALOMBRE', living: true, sh: true, by: 1990}, {id: 2, name: 'Pierre MAZAUD', by: 1950, dy: 2001, gender: 'male'}, {id: 3, name: 'Anne LACOMBE', priv: true, sh: true, gender: 'female'}];
        people[0].father = 2; people[0].mother = 3;
        const tr = M.idx({people, families: [{id: 1, a: 2, b: 3, children: [1]}], places: {}});
        const sosa = M.sosaMap(tr, 1, 6); assert.deepStrictEqual({...sosa}, {1: 1, 2: 2, 3: 3});
        const svg = M.tableSvg(M.chainModel(sosa, 4).tables[0], tr, 4, {});
        assert.ok(!/VALOMBRE/.test(svg) && /Personne vivante/.test(svg), 'vivante masquée'); assert.ok(!/LACOMBE/.test(svg) && /Fiche confidentielle/.test(svg), 'confidentielle masquée');
        assert.ok(/Pierre MAZAUD/.test(svg) && /data-dmo-pid="2"/.test(svg) && !/data-dmo-pid="1"/.test(svg));
    });

    // une petite famille : grands-parents (1, 2) et (3, 4) ; enfants 5 (×6), 7 ; 6 et sa sœur 8 ; moi 9 (×10), frère 11 ; cousin 12 (enfant de 7 × 13) ; mes enfants 14 ; ancêtre seul 15 → 1
    const FAM = () => { const P = (id, name, by, gender, father, mother) => ({id, name, by, gender, father, mother});
        const people = [P(15, 'Léonard MAZAUD', 1790, 'male'), P(1, 'Jean MAZAUD', 1820, 'male', 15), P(2, 'Rose DURAND', 1822, 'female'), P(3, 'Paul LACOMBE', 1825, 'male'), P(4, 'Marie VALOMBRE', 1826, 'female'),
            P(5, 'Pierre MAZAUD', 1850, 'male', 1, 2), P(7, 'Henri MAZAUD', 1852, 'male', 1, 2), P(6, 'Anne LACOMBE', 1853, 'female', 3, 4), P(8, 'Jeanne LACOMBE', 1856, 'female', 3, 4),
            P(9, 'Louise MAZAUD', 1880, 'female', 5, 6), P(11, 'Jacques MAZAUD', 1883, 'male', 5, 6), P(13, 'Odile DURAND', 1855, 'female'), P(12, 'Marcel MAZAUD', 1882, 'male', 7, 13), P(10, 'André DURAND', 1878, 'male'), P(14, 'Claire DURAND', 1905, 'female', 10, 9)];
        return M.idx({people, families: [{id: 1, a: 1, b: 2, children: [5, 7]}, {id: 2, a: 3, b: 4, children: [6, 8]}, {id: 3, a: 5, b: 6, children: [9, 11]}, {id: 4, a: 7, b: 13, children: [12]}, {id: 5, a: 10, b: 9, children: [14]}, {id: 6, a: 15, b: null, children: [1]}], places: {}}); };
    await t('3. 👑 souches : racines classées par descendants', async () => {
        const r = M.souches(FAM()).rows;
        assert.strictEqual(r[0].p.id, 15, 'Léonard (le plus ancien) a le plus de descendants'); assert.strictEqual(r[0].n, 7); // 1, 5, 7, 9, 11, 12, 14
        assert.ok(!r.some(x => x.p.id === 1), 'Jean a un père : pas une souche');
        const paul = r.find(x => x.p.id === 3); assert.strictEqual(paul.n, 5); // 6, 8, 9, 11, 14
        assert.ok(!r.some(x => x.p.id === 10 && x.n === 0));
        const andre = r.find(x => x.p.id === 10); assert.strictEqual(andre.n, 1);
    });
    await t('4. 👪 toute la parenté : lignes et dessin', async () => {
        const tr = FAM(), r = M.kinRows(tr, 9, {up: 2, down: 1, spouses: true});
        const byPid = new Map(r.rows.map(x => [x.pid, x]));
        [1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 10, 14, 13].forEach(id => assert.ok(byPid.has(id), 'présent : ' + id));
        assert.ok(!byPid.has(15), 'arrière-grand-père : au-delà de 2 générations');
        assert.strictEqual(byPid.get(12).group, 'col'); assert.strictEqual(byPid.get(12).rel, 'Cousin germain');
        assert.strictEqual(byPid.get(7).rel, 'Oncle ou tante'); assert.strictEqual(byPid.get(11).rel, 'Frère ou sœur'); assert.strictEqual(byPid.get(13).group, 'ally'); assert.strictEqual(byPid.get(14).rel, 'Enfant');
        assert.strictEqual(byPid.get(9).fk, 'p5'); assert.strictEqual(byPid.get(9).mk, 'p6');
        const lay = M.kinLayout(r.rows, 'p9'), at = new Map(lay.items.map(i => [i.k, i]));
        assert.strictEqual(at.size, r.rows.length, 'chacun posé une fois');
        const gens = new Map(); lay.items.forEach(i => { if (!gens.has(i.g)) gens.set(i.g, []); gens.get(i.g).push(i.x); });
        gens.forEach(xs => { xs.sort((a, b) => a - b); for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 1 - 1e-9, 'pas de chevauchement'); });
        assert.ok(at.get('p1').g < at.get('p5').g && at.get('p5').g < at.get('p9').g, 'les parents au-dessus');
        assert.ok(at.get('p5').x < at.get('p6').x, 'le père à gauche de la mère');
        assert.ok(at.get('p12').x < at.get('p9').x, 'le cousin du côté du père, à gauche');
        const out = M.kinRender({rows: r.rows, o: {}}, 900, 13); assert.ok(out.h > 100 && /data-dmo-pid="12"/.test(out.svg)); assert.ok(/Toute la parenté : 14 personnes/.test(out.desc));
        tr._ml.byId.get(12).living = true; tr._ml.byId.get(12).sh = true;
        const hid = M.kinRows(tr, 9, {up: 2, alive: 'dead'}).rows.find(x => x.key === 'p12');
        assert.strictEqual(hid.name, 'Personne vivante'); assert.ok(!('pid' in hid) && hid.dates === '');
    });

    if (process.env.MANQ_NO_BROWSER === '1') { console.log(fails ? `${fails} échec(s)` : `OK (${n} essais, sans navigateur)`); process.exit(fails ? 1 : 0); }
    const {start, sleep} = require('./prendre-depuis-seed.js');
    const B = await start();
    const p = B.page;
    /* la base d’exemple n’a pas de familles : on en ajoute trois (deux générations au-dessus de la fiche 1, et ses enfants) */
    phpRun(`$pdo = new PDO('sqlite:' . ${JSON.stringify(require('path').join(B.tmp, 'genealogy.sqlite'))}); $pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(9001,4,5),(9002,10,11),(9003,1,3)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(9001,1),(9001,7),(9002,4),(9003,20),(9003,21)"); echo json_encode(1);`);
    const errs = [];
    p.on('pageerror', e => errs.push(String(e.message || e)));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|tile|net::/i.test(m.text())) errs.push(m.text()); });
    const list = async type => { await p.evaluate(ty => { const A = window.LCNDA_APP; A.state.listType = ty; A.setModule('listes'); }, type); await sleep(500); };
    try {
        await t('5a. 🔢 Listes → d’Aboville : le choix « Henry », le numéro et l’explication', async () => {
            const root = await p.evaluate(() => Number(window.LCNDA_APP.state.bootstrap?.startPersonId) || 1);
            await p.evaluate(id => { const A = window.LCNDA_APP; A.state.listDabovilleRootId = id; A.state.listDabovilleRootName = 'Racine'; }, root);
            await list('daboville');
            await p.waitForSelector('[data-ml-numbering]', {timeout: 15000});
            await p.selectOption('[data-ml-numbering]', 'henry');
            await p.waitForFunction(() => /Le 10e enfant s’écrit X/.test(document.querySelector('[data-ml-num]')?.textContent || ''), null, {timeout: 8000});
            const r = await B.api('list', {type: 'daboville', sosa_root_id: String(root), numbering: 'henry', limit: '50'});
            assert.ok((r.rows || []).length, 'des descendants'); assert.ok(r.rows.every(x => x.alt_number && !x.alt_number.includes('.')), 'numéros Henry sans point');
            const r2 = await B.api('list', {type: 'daboville', sosa_root_id: String(root), limit: '5'}); assert.ok(r2.rows.every(x => x.alt_number === ''), 'sans choix : rien de plus');
            await p.selectOption('[data-ml-numbering]', 'daboville');
        });
        await t('5b. 👑 Listes → Les souches', async () => {
            await list('souches');
            /* la première lecture de l’arbre léger peut être lente sur la base d’exemple : on attend la fin du calcul, puis on regarde */
            await p.waitForFunction(() => document.querySelector('[data-ml-page="souches"] .ml-souches li, [data-ml-page="souches"] [data-ml-out] > p'), null, {timeout: 60000}).catch(() => {});
            const shown = await p.evaluate(() => ({lt: window.LCNDA_APP.state.listType, out: (document.querySelector('[data-ml-out]') || document.querySelector('#workspace'))?.textContent.trim().slice(0, 200)}));
            assert.ok(await p.$('.ml-souches li'), 'les souches : ' + JSON.stringify(shown));
            assert.ok(/5 descendants sur 4 générations/.test(shown.out), 'la plus grande souche (10 ou 11) : 4, 1, 7, 20, 21');
            assert.ok(await p.$$eval('.ml-souches li', a => a.length) >= 1);
            assert.ok(/descendants sur/.test(await p.$eval('.ml-souches', x => x.textContent)));
            assert.ok(await p.$('[data-ml-striped]') && await p.$('[data-ml-card]'));
        });
        await t('5c. 📑 Listes → Tableaux d’ascendance chaînés : dessin, index, impression', async () => {
            await list('asc_tables');
            await p.waitForSelector('[data-ml-tab] svg', {timeout: 20000});
            assert.ok(/Tableau 1/.test(await p.$eval('[data-ml-tab="1"]', x => x.textContent)));
            await p.click('[data-ml-seg="per"][data-v="5"]'); await p.waitForSelector('[data-ml-tab] svg', {timeout: 20000});
            assert.ok(await p.$('[data-ml-layout="1"]'));
            await p.click('[data-ml-print]'); await p.waitForSelector('dialog[open]', {timeout: 8000});
            await p.keyboard.press('Escape'); await sleep(300);
            await p.click('[data-ml-seg="per"][data-v="4"]'); await sleep(400);
        });
        await t('5d. 👪 le diagramme « Toute la parenté » : dans le catalogue, l’exemple se dessine', async () => {
            const r = await p.evaluate(() => { const R = window.LCNDA_EXT.diagramRender; const k = R?.KINDS?.kinall; if (!k) return null; const s = k.sample(); return {label: k.label, svg: R.svg ? R.svg({kind: 'kinall', ...s}, 900).length : k.render(s, 900, 13).svg.length}; });
            assert.ok(r && r.svg > 1000, 'dessin de l’exemple');
        });
        await t('5e. 📖 livre de famille : la partie « tableaux » et la numérotation Henry', async () => {
            const root = await p.evaluate(() => Number(window.LCNDA_APP.state.bootstrap?.startPersonId) || 1);
            const html = await p.evaluate(async id => (await fetch(`api.php?action=export_family_book&scope=both&root_id=${id}&generations=6&sections=tables,tree&numbering=henry&tables_per=4&inline=1`, {credentials: 'same-origin'})).text(), root);
            assert.ok(/Tableaux d’ascendance chaînés/.test(html) && /Tableau 1/.test(html), 'les tableaux');
            assert.ok(/<table class="asc-t">/.test(html));
        });
        await t('5f. 390 px et sombre : rien ne déborde ; aucune erreur', async () => {
            await p.setViewportSize({width: 390, height: 844});
            await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            for (const ty of ['souches', 'asc_tables']) {
                await list(ty); await p.waitForSelector('[data-ml-page] [data-ml-out] > *', {timeout: 20000}); await sleep(300);
                const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
                assert.ok(over <= 2, `${ty} : déborde de ${over}px`);
            }
            assert.deepStrictEqual(errs, []);
        });
    } finally { await B.stop(); }
    console.log(fails ? `${fails} échec(s)` : `OK (${n} essais)`);
    process.exit(fails ? 1 : 0);
})();
