#!/usr/bin/env node
/* 💡 Idées par onglet, lot « c » (assets/js/heritage-idees36-c.js, heritage-idees36-c2.js, heritage-tresors-idees36.js, lib/idees36_c.php) :
 *   node tests/test-idees36-c.js
 * Base : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND ; une vivante, Léa MAZAUD ; une fiche confidentielle, Hortense VALOMBRE).
 *  1. 📝 feuille de garde d'un animal (menu 🖨 de la fiche animal, feuille imprimable) ; 2. 🐦 premières arrivées (bloc du Suivi) ;
 *  3. 🎯 visite commentée d'un document (zones gardées, lecture) ; 4. 📅 dater une œuvre sans date ; 5. 🔀 avant / après de deux diagrammes figés ;
 *  6. 🕰 le fond qui suit l'année (Cassini, état-major, fond habituel) ; 7. 🥾 mes sorties ; 8. 📚 les livres de sa jeunesse (liens seulement) ;
 *  9. 🏆 palmarès (ancienne clé des records versée sans perte, victoires au joueur, jamais envoyé) ; 10. 🎲 quel jeu ce soir ? ;
 * 11. 390 px, sombre ; 12. consultation : lecture seule, rien de privé ; aucune requête au-dehors ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const LEAK = /\bLéa\b|Hortense|VALOMBRE/;

(async () => {
    const B = await start({viewport: {width: 1440, height: 950}});
    const p = B.page, errors = B.errs, outside = [];
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap|data\.geopf|wxs\.ign/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    // les tuiles de carte (fonds déjà dans l'app) ne sont pas comptées : tout le reste doit rester ici
    p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u) && !/tile\.openstreetmap|geopf\.fr|ign\.fr|arcgisonline|opentopomap|cartocdn/.test(u)) outside.push(u); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    try {
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
            $p->exec('UPDATE persons SET is_start=0');
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',1,0],[1001,'Pierre','MAZAUD','male','deceased',0,0],[1002,'Marie','LACOMBE','female','deceased',0,0],
                [1003,'Léa','MAZAUD','female','living',0,0],[1004,'Hortense','VALOMBRE','female','deceased',0,1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
            $B = $t('BIRT'); $D = $t('DEAT');
            foreach ([[1000,'1890-03-12','1960-04-02'],[1001,'1860-02-01','1930-05-05'],[1002,'1865-08-14','1940-01-20'],[1003,'1993-06-15',null],[1004,'1950-01-01','2015-01-01']] as [$id, $b, $d]) {
                $ev->execute([$id, $B, $b, (int) substr($b, 0, 4), $b]); if ($d) { $ev->execute([$id, $D, $d, (int) substr($d, 0, 4), $d]); } }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            $fam->execute([501, 1001, 1002]); $ch->execute([501, 1000, 0]); $fam->execute([502, 1000, null]); $ch->execute([502, 1003, 0]);
            $p->prepare("INSERT INTO media(id,title,media_type,filename,thumbnail) VALUES(9001,'Acte de baptême de Jean','image','img001.png','img001.png')")->execute();
            $p->prepare("INSERT INTO media(id,title,media_type,filename,thumbnail) VALUES(9002,'Photo de Léa','image','img002.png','img002.png')")->execute();
            $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(9002,'person',1003)")->execute();
            try { $p->exec("ALTER TABLE archive_visit_plans ADD COLUMN done_at TEXT NOT NULL DEFAULT ''"); } catch (Throwable $e) {}
            try { $p->exec("ALTER TABLE archive_visit_items ADD COLUMN result TEXT NOT NULL DEFAULT ''"); } catch (Throwable $e) {}
            $p->prepare("INSERT INTO archive_visit_plans(id,title,archive_center,address,done_at) VALUES(70,'Registres de Naves','Archives départementales de la Corrèze','Tulle','2024-05-14')")->execute();
            $p->prepare("INSERT INTO archive_visit_plans(id,title,archive_center,address,done_at) VALUES(71,'Pas encore','Mairie de Naves','Naves','')")->execute();
            $it = $p->prepare("INSERT INTO archive_visit_items(visit_id,title,result) VALUES(70,?,?)");
            foreach ([['3 E 12','found'],['3 E 13','found'],['3 E 14','none']] as $r) { $it->execute($r); }
            $p->prepare("INSERT INTO field_trips(id,title,date_start) VALUES(80,'Voyage aux sources','2025-07-01')")->execute();
            $st = $p->prepare("INSERT INTO field_trip_stops(trip_id,day,position,kind,title,place_text,lat,lon,done,people_text) VALUES(80,?,?,?,?,?,?,?,?,?)");
            $st->execute([2, 0, 'cimetiere', 'Cimetière de Naves', 'Naves', 45.31, 1.77, 1, 'Léa MAZAUD']);
            $st->execute([1, 1, 'autre', 'Le moulin', 'Naves', 45.30, 1.76, 0, '']);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.idees36c?.openTour && window.LCNDA_EXT?.mapBgByYear && window.LCNDA_EXT?.livresJeunesse && window.LCNDA_EXT?.tresors, null, {timeout: 60000});
        const api = (a, q = {}) => p.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
        const post = (a, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}).then(r => r, e => ({error: e.message})), [a, body]);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const noOverflow = () => p.evaluate(() => { const bad = []; document.querySelectorAll('dialog[open] *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > window.innerWidth + 1 && !el.closest('.data-table-wrap, .i36-diff-svg, .i36-tour-stage, .person-map-stage, svg')) bad.push(el.tagName + '.' + el.className); }); return bad.slice(0, 5); });

        await t('📝 la feuille de garde : le menu 🖨 d’une fiche animal la propose, la feuille reprend la fiche', async () => {
            await p.evaluate(() => { window.__i36keep = [window.LCNDA_APP.state.currentPerson, window.LCNDA_APP.state.currentPersonKind]; window.LCNDA_APP.state.currentPersonKind = 'animal'; const b = document.createElement('button'); b.dataset.printPerson = '1'; b.id = 'i36-test-print'; b.textContent = '🖨'; document.body.appendChild(b);
                window.__i36det = {person: {id: 1, first_name: 'Pompon'}, heritage: {animal: {title: 'Pompon', data: {species: 'chat', food: 'Croquettes matin et soir', habits: 'Dort sur le fauteuil', vet: 'Dr LACOMBE, Tulle', insurance: 'n° 12'}}}}; window.LCNDA_APP.state.currentPerson = window.__i36det; });
            await p.click('#i36-test-print'); await sleep(300);
            const items = await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu-i')].map(x => x.textContent));
            assert.ok(items.some(x => /Feuille de garde/.test(x)), items.join(' | '));
            await p.keyboard.press('Escape'); await p.evaluate(() => { document.getElementById('i36-test-print').remove(); [window.LCNDA_APP.state.currentPerson, window.LCNDA_APP.state.currentPersonKind] = window.__i36keep; });
            const html = await p.evaluate(() => { const I = window.LCNDA_EXT.idees36c, c = I.careData(window.__i36det); return I.careHtml(c, {food: true, habits: true, vet: true, fears: true}); });
            assert.ok(/Croquettes matin et soir/.test(html) && /Dr LACOMBE/.test(html) && /Assurance : n° 12/.test(html) && /Pour me joindre/.test(html));
            await p.evaluate(() => window.LCNDA_EXT.idees36c.openCareSheet(window.__i36det)); await p.waitForSelector('dialog[open] [data-i36-care]');
            assert.equal(await p.evaluate(() => document.querySelector('dialog[open] textarea[name="food"]').value), 'Croquettes matin et soir');
            assert.equal(await p.evaluate(() => !!document.querySelector('dialog[open] [data-i36-care-layout]')), true);
            await closeDialogs();
        });

        await t('🐦 les premières arrivées : la première date de chaque année par espèce, la courbe et la tendance', async () => {
            const r = await p.evaluate(() => { const I = window.LCNDA_EXT.idees36c, D = {animals: [{id: 1, species: 'oiseau', taxon: 'Hirondelle rustique'}, {id: 2, species: 'oiseau', taxon: 'Martinet noir'}],
                observations: [{pet_id: 1, iso: '2023-04-02'}, {pet_id: 1, iso: '2023-03-30'}, {pet_id: 1, iso: '2024-03-20'}, {pet_id: 1, iso: '2025-03-16'}, {pet_id: 2, iso: '2025-05-01'}]};
                const rows = I.arrivals(D), tr = I.arrivalTrend(rows[0], ['2023', '2024', '2025']);
                const html = window.LCNDA_EXT.dashboard.sv_arrivals.render(0, {config: {}}, '6', D);
                const host = document.createElement('div'); host.innerHTML = html; return {first: rows[0].species, y23: rows[0].years['2023'], days: tr.days, n: host.querySelectorAll('[data-i36-arrivals] tbody tr').length, spark: !!host.querySelector('.i36-spark'), trend: host.querySelector('[data-i36-trend]')?.textContent || '', layout: !!host.querySelector('[data-i36-arr-layout]'), inList: window.LCNDA_APP.defaultDashboardBlocks.some(x => x[0] === 'sv_arrivals')}; });
            assert.equal(r.first, 'Hirondelle rustique'); assert.equal(r.y23, '2023-03-30'); assert.equal(r.days, -14);
            assert.equal(r.n, 2); assert.equal(r.spark, true); assert.match(r.trend, /14 jours plus tôt qu’en 2023/); assert.equal(r.layout, true); assert.equal(r.inList, true);
        });

        await t('🎯 la visite commentée : zones posées et gardées, lecture zone par zone, ↶ Annuler', async () => {
            assert.deepEqual((await api('i36c', {op: 'tour', id: 9001})).zones, []);
            const bad = await post('i36c_write', {op: 'tour_save', id: 9001, zones: [{x: 2, y: 0, w: 0.3, h: 0.2, text: 'x'}]});
            const saved = await post('i36c_write', {op: 'tour_save', id: 9001, zones: [{x: 0.1, y: 0.1, w: 0.3, h: 0.2, text: 'La signature du curé'}, {x: 0.5, y: 0.6, w: 0.2, h: 0.1, text: 'Le parrain : Pierre DURAND'}]});
            assert.ok(!saved.error, saved.error); assert.ok(bad && !bad.error);
            const got = await api('i36c', {op: 'tour', id: 9001}); assert.equal(got.zones.length, 2); assert.equal(got.zones[1].text, 'Le parrain : Pierre DURAND');
            await p.evaluate(() => window.LCNDA_APP.setModule('documents')); await p.waitForSelector('[data-ong-doc="9001"]', {timeout: 20000});
            await p.click('[data-ong-doc="9001"]'); await p.waitForSelector('[data-i36-tour-open]', {timeout: 20000});
            assert.match(await p.textContent('[data-i36-tour-open]'), /Visite commentée.*2/);
            await p.click('[data-i36-tour-open]'); await p.waitForSelector('dialog.i36-tour-dlg[open]');
            await sleep(400);
            assert.match(await p.textContent('[data-i36-cap]'), /La signature du curé/);
            await p.click('[data-i36-next]'); await sleep(200); assert.match(await p.textContent('[data-i36-cap]'), /Pierre DURAND/);
            assert.equal(await p.evaluate(() => document.querySelectorAll('.i36-zone').length), 2);
            await p.click('[data-i36-mode]'); await sleep(200);
            assert.equal(await p.evaluate(() => document.querySelectorAll('[data-i36-list] li').length), 2);
            await p.click('[data-i36-list] li:nth-child(1) [data-i36-del]'); await sleep(900);
            assert.equal((await api('i36c', {op: 'tour', id: 9001})).zones.length, 1);
            await p.click('.toast button:has-text("Annuler") >> nth=-1'); await sleep(900);
            assert.equal((await api('i36c', {op: 'tour', id: 9001})).zones.length, 2, '↶ Annuler remet la zone');
            await closeDialogs();
        });

        await t('📅 dater une œuvre sans date : « entre A et B » d’après les œuvres qui lui ressemblent', async () => {
            const r = await p.evaluate(() => { const I = window.LCNDA_EXT.idees36c, W = (id, date, d) => ({id, kind: 'work', title: 'Œuvre ' + id, year: date, data: d});
                const list = [W(1, 1890, {technique: 'Huile sur toile', h: 46, w: 55, signature: 'J. MAZAUD'}), W(2, 1894, {technique: 'Huile sur toile', h: 46, w: 55}), W(3, 1920, {technique: 'Aquarelle', h: 20, w: 30}), W(4, 0, {technique: 'Huile sur toile', h: 47, w: 54, signature: 'J. MAZAUD'})];
                const store = {of: k => (k === 'work' ? list : [])}, res = I.lookAlikes(store, list[3]), html = I.datingHtml(store, list[3]);
                return {from: res?.from, to: res?.to, n: res?.list.length, html: /Probablement entre 1890 et 1894/.test(html), none: I.lookAlikes(store, list[2])}; });
            assert.equal(r.from, 1890); assert.equal(r.to, 1894); assert.equal(r.n, 2); assert.equal(r.html, true); assert.equal(r.none, null);
        });

        await t('🔀 avant / après : deux versions figées, ce qui est apparu en vert, ce qui a disparu barré', async () => {
            const a = await post('save_diagram', {name: 'Villages 2023', kind: 'columns', spec: {title: 'Villages', rows: [{label: 'Naves', value: 3}, {label: 'Tulle', value: 2}, {label: 'Seilhac', value: 1}]}});
            const b = await post('save_diagram', {name: 'Villages 2025', kind: 'columns', spec: {title: 'Villages', rows: [{label: 'Naves', value: 5}, {label: 'Tulle', value: 2}, {label: 'Brive', value: 1}]}});
            assert.ok(!a.error && !b.error, a.error || b.error);
            const r = await p.evaluate(() => window.LCNDA_EXT.idees36c.diff({rows: [{label: 'Naves', value: 3}, {label: 'Seilhac', value: 1}]}, {rows: [{label: 'Naves', value: 5}, {label: 'Brive', value: 1}]}));
            assert.deepEqual(r, {added: ['Brive'], removed: ['Seilhac'], changed: ['Naves']});
            const id = Number(b.result?.id || b.id);
            await p.evaluate(async id => { const all = (await window.LCNDA_APP.api('diagrams')).diagrams; await window.LCNDA_EXT.diagDiff.open(all.find(x => x.id === id)); }, id);
            await p.waitForSelector('dialog.i36-diff-dlg[open] [data-i36-sum] b'); await sleep(300);
            const s = await p.textContent('[data-i36-sum]'); assert.match(s, /＋ 1/); assert.match(s, /− 1/);
            assert.match(await p.textContent('[data-i36-lists]'), /Brive[\s\S]*Seilhac/);
            assert.equal(await p.evaluate(() => !!document.querySelector('[data-i36-lists] s')), true);
            await closeDialogs();
            // le ⋯ d'une carte de la galerie propose la comparaison
            await p.evaluate(() => window.LCNDA_APP.setModule('diagrammes')); await p.waitForSelector('[data-dgo-more]', {timeout: 20000});
            await p.click('[data-dgo-more] >> nth=0'); await sleep(300);
            const items = await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu-i')].map(x => x.textContent));
            assert.ok(items.some(x => /Comparer avec une autre version/.test(x)), items.join(' | ')); await p.keyboard.press('Escape');
        });

        await t('🕰 le fond qui suit l’année : Cassini avant 1815, état-major jusqu’en 1900, puis le fond habituel', async () => {
            const r = await p.evaluate(() => { const E = window.LCNDA_EXT, st = window.LCNDA_APP.state, keep = [st.mapMode, st.mapTimelineYear], o = localStorage.getItem('genealogie-map-options'), out = {};
                st.mapMode = 'timeline'; localStorage.setItem('genealogie-map-options', JSON.stringify({...JSON.parse(o || '{}'), bgYear: false})); st.mapTimelineYear = '1750'; out.off = E.mapBgByYear('osm');
                localStorage.setItem('genealogie-map-options', JSON.stringify({...JSON.parse(o || '{}'), bgYear: true}));
                [1750, 1815, 1900, 1901].forEach(y => { st.mapTimelineYear = String(y); out[y] = E.mapBgByYear('osm'); });
                st.mapMode = 'standard'; out.std = E.mapBgByYear('osm'); [st.mapMode, st.mapTimelineYear] = keep; if (o == null) localStorage.removeItem('genealogie-map-options'); else localStorage.setItem('genealogie-map-options', o);
                out.ctl = /data-i36-bgyear/.test(E.mapBgByYear.control()); return out; });
            assert.deepEqual(r, {off: 'osm', 1750: 'cassini', 1815: 'etatmajor', 1900: 'etatmajor', 1901: 'osm', std: 'osm', ctl: true});
            const src = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'); assert.ok(/cassini/.test(src) && /etatmajor/.test(src), 'des fonds déjà dans l’app');
        });

        await t('🥾 mes sorties : visites faites et étapes faites, avec la date et ce qu’on a trouvé, sur la carte', async () => {
            const r = await api('i36c', {op: 'sorties'});
            assert.equal(r.rows.length, 2, JSON.stringify(r.rows));
            const v = r.rows.find(x => x.from === 'visit'), s = r.rows.find(x => x.from === 'trip');
            assert.equal(v.found, 2); assert.equal(v.nothing, 1); assert.equal(v.date, '2024-05-14'); assert.equal(v.kind, 'archives');
            assert.equal(s.date, '2025-07-02'); assert.equal(s.kind, 'cimetiere'); assert.ok(!JSON.stringify(r).includes('Léa'), 'les personnes d’une étape ne sont pas montrées');
            await p.evaluate(() => window.LCNDA_APP.setModule('carte')); await p.waitForSelector('[data-open-sorties]', {timeout: 20000});
            await p.click('[data-open-sorties]'); await p.waitForSelector('dialog.i36-sorties-dlg[open] [data-i36-sortie]');
            assert.equal(await p.evaluate(() => document.querySelectorAll('[data-i36-sortie]').length), 2);
            assert.match(await p.textContent('[data-i36-list]'), /2 cotes trouvées/);
            await p.click('[data-i36-kind="cimetiere"]'); await sleep(200);
            assert.equal(await p.evaluate(() => document.querySelectorAll('[data-i36-sortie]').length), 1);
            assert.equal(await p.evaluate(() => !!document.querySelector('[data-i36-slayout]')), true);
            await closeDialogs();
        });

        await t('📚 les livres de sa jeunesse : l’année des 15 ans des ancêtres sûrs, des liens seulement', async () => {
            await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_EXT.tresors.open('livres-jeunesse'); });
            await p.waitForSelector('[data-tr-page="livres-jeunesse"] [data-livres]', {timeout: 20000}); await sleep(300);
            const r = await p.evaluate(() => ({years: [...document.querySelectorAll('[data-livre-year]')].map(x => Number(x.dataset.livreYear)), text: document.querySelector('[data-tr-page]').innerText,
                hrefs: [...document.querySelectorAll('[data-livres] a')].map(a => a.href), print: !!document.querySelector('[data-tr-page] [data-tr-print], [data-tr-page] [data-livres-print]')}));
            assert.ok(r.years.includes(1905) && r.years.includes(1875), r.years.join(','));
            assert.ok(!LEAK.test(r.text), 'ni vivante ni confidentielle');
            assert.ok(r.hrefs.length && r.hrefs.every(h => /^https:\/\/(fr\.wikipedia\.org|gallica\.bnf\.fr)\//.test(h)), r.hrefs.join(' '));
            assert.ok(r.hrefs.every(h => !/MAZAUD|LACOMBE|Jean|Pierre/.test(decodeURIComponent(h))), 'seule l’année part');
            assert.equal(r.print, true);
        });

        await t('🏆 palmarès : l’ancienne clé des records versée sans perte, une victoire au joueur choisi, jamais envoyée', async () => {
            await p.evaluate(() => { localStorage.setItem('lcnda-jeux-plateau-records', JSON.stringify({hanoi: {'3': {w: 2, d: 0, l: 1, best: {v: 9, label: '9', low: true}}}, sudoku: {facile: {w: 1, d: 0, l: 0, best: null}}}));
                localStorage.setItem('genealogie-jeux-plateau-records', JSON.stringify({hanoi: {'3': {w: 1, d: 0, l: 0, best: {v: 7, label: '7', low: true}}}}));
                localStorage.setItem('genealogie-jeux-palmares', JSON.stringify({cur: 1000, players: {1000: 'Jean MAZAUD'}, wins: {}})); });
            await p.evaluate(() => window.LCNDA_APP.setModule('jeu')); await p.waitForFunction(() => window.LCNDA_JEUX_PLATEAU?.records, null, {timeout: 60000});
            const m = await p.evaluate(() => ({old: localStorage.getItem('lcnda-jeux-plateau-records'), rec: JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records'))}));
            assert.equal(m.old, null); assert.equal(m.rec.hanoi['3'].w, 3); assert.equal(m.rec.hanoi['3'].l, 1); assert.equal(m.rec.hanoi['3'].best.v, 7); assert.equal(m.rec.sudoku.facile.w, 1);
            const posted = []; const on = q => { if (q.method() === 'POST' && (q.postData() || '').includes('jeux-palmares')) posted.push(q.url()); }; p.on('request', on);
            const w = await p.evaluate(() => { const R = window.LCNDA_JEUX_PLATEAU.records, g = {}; R.add('hanoi', '3', 'w', null, {g, id: 'r'}); R.add('hanoi', '3', 'w', null, {g, id: 'r'}); R.add('sudoku', 'facile', 'l'); return JSON.parse(localStorage.getItem('genealogie-jeux-palmares')).wins; });
            assert.deepEqual(w, {1000: {hanoi: 1}}, 'une seule victoire comptée (pas deux fois la même partie, pas les défaites)');
            await p.waitForSelector('[data-i36-pal-open]', {timeout: 20000}); await p.click('[data-i36-pal-open]'); await p.waitForSelector('dialog.i36-pal-dlg[open] [data-i36-pal]');
            assert.match(await p.textContent('[data-i36-pal]'), /🥇[\s\S]*Jean MAZAUD[\s\S]*1/);
            await p.click('[data-i36-pdel]'); await sleep(200); assert.equal(await p.evaluate(() => !!document.querySelector('[data-i36-pal]')), false);
            await p.click('.toast button:has-text("Annuler") >> nth=-1'); await sleep(300);
            assert.ok(/Jean MAZAUD/.test(await p.evaluate(() => localStorage.getItem('genealogie-jeux-palmares'))), '↶ Annuler remet le joueur');
            await closeDialogs(); await sleep(1500); p.off('request', on); assert.deepEqual(posted, [], 'le palmarès ne part pas vers la base');
            const src = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), php = fs.readFileSync(path.join(root, 'lib/settings.php'), 'utf8');
            assert.ok(/LOCAL_ONLY=new Set\([^)]*'genealogie-jeux-palmares'/.test(src) && /APP_SETTINGS_LOCAL_ONLY = \[[^\]]*'genealogie-jeux-palmares'/.test(php));
        });

        await t('🎲 quel jeu ce soir ? : 3 jeux qui conviennent, ▶ Jouer ouvre la partie', async () => {
            const s = await p.evaluate(() => window.LCNDA_EXT.idees36c.suggest({n: 5, young: 6, old: 80, time: 30}).map(g => ({k: g.k, min: g.min, max: g.max, age: g.age, t: g.t})));
            assert.equal(s.length, 3); assert.ok(s.every(g => g.min <= 5 && g.max >= 5 && g.age <= 6 && g.t <= 30), JSON.stringify(s));
            assert.equal((await p.evaluate(() => window.LCNDA_EXT.idees36c.suggest({n: 10, young: 3, old: 90, time: 10}))).length, 0);
            await p.click('[data-i36-quel-open]'); await p.waitForSelector('dialog.i36-quel-dlg[open] [data-i36-game]');
            assert.equal(await p.evaluate(() => document.querySelectorAll('[data-i36-game]').length), 3);
            await p.fill('[data-i36-quel] [name="n"]', '2'); await sleep(200);
            const first = await p.evaluate(() => document.querySelector('[data-i36-play-game]').dataset.i36PlayGame);
            await p.click('[data-i36-play-game] >> nth=0'); await sleep(3500);
            const v = await p.evaluate(() => document.querySelector('select[name="variant"]')?.value || document.querySelector('[data-jeu-setup], #goose-setup-form') && 'form');
            assert.ok(v === first || v === 'form', `${v} / ${first}`);
        });

        await t('390 px et thème sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 844}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const [name, open] of [['sorties', () => p.evaluate(() => window.LCNDA_EXT.sorties.open())], ['quel', () => p.evaluate(() => window.LCNDA_EXT.idees36c.openQuelJeu())], ['palmarès', () => p.evaluate(() => window.LCNDA_EXT.idees36c.openPalmares())],
                    ['garde', () => p.evaluate(() => window.LCNDA_EXT.idees36c.openCareSheet(window.__i36det))], ['visite', () => p.evaluate(() => window.LCNDA_EXT.idees36c.openTour({id: 9001, title: 'Acte'}, 'media/img001.png', [{x: .1, y: .1, w: .2, h: .2, text: 'Zone'}], true))]]) {
                    await open(); await sleep(500); if (!(await p.$('dialog[open]'))) { bad.push(`${theme} ${name} : pas ouvert`); continue; } const o = await noOverflow(), sw = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.getBoundingClientRect().right <= window.innerWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1; }); if (!sw) o.push('la fenêtre dépasse'); if (o.length) bad.push(`${theme} ${name} : ${o.join(', ')}`);
                    if (theme === 'dark') { const bg = await p.evaluate(() => getComputedStyle(document.querySelector('dialog[open]')).backgroundColor); if (/rgb\(255, 255, 255\)/.test(bg)) bad.push(`${name} : fond blanc en sombre`); }
                    await closeDialogs();
                }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 950});
            assert.deepEqual(bad, []);
        });

        await t('consultation : rien ne s’écrit, ni sorties ni palmarès, aucune image d’une vivante', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.idees36c?.openTour && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const s = await api('i36c', {op: 'sorties'}); assert.equal(s.hidden, true); assert.equal(s.rows.length, 0);
                const w = await post('i36c_write', {op: 'tour_save', id: 9001, zones: []}); assert.ok(w.error, 'écriture refusée');
                assert.equal((await api('i36c', {op: 'tour', id: 9001})).zones.length, 2, 'la visite se regarde en consultation');
                const leaked = await api('i36c', {op: 'tour', id: 9002}).then(r => r.zones.length, e => -1); assert.ok(leaked <= 0);
                assert.equal(await p.evaluate(() => /data-i36-pal-open/.test(window.LCNDA_EXT.jeuxSide())), false, 'pas de palmarès en consultation');
                assert.equal(await p.evaluate(() => window.LCNDA_EXT.idees36c.credit('hanoi')), false);
                await p.evaluate(() => window.LCNDA_APP.setModule('carte')); await sleep(1500);
                assert.equal(await p.evaluate(() => !!document.querySelector('[data-open-sorties]')), false);
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.idees36c && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });

        await t('traduit en anglais ; aucune requête au-dehors ; aucune erreur', async () => {
            const en = JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n/en.json'), 'utf8'));
            ['Feuille de garde', '🐦 Premières arrivées de l’année', 'Visite commentée', 'Dater une œuvre sans date', 'Comparer avec une autre version', 'Le fond suit l’année', '🥾 Mes sorties', '🏆 Le palmarès de la famille', '🎲 Quel jeu ce soir ?', 'Les livres de sa jeunesse']
                .forEach(k => assert.ok(en[k], k));
            assert.deepEqual(outside, []);
            assert.deepEqual(errors, []);
        });
    } finally { await B.stop(); }
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
