'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺 Carte : les ajouts de maquette-carte-plus.html (assets/js/heritage-carte-ajouts.js, lib/carte_ajouts.php) :
 *   node tests/test-carte-plus.js
 *  Affichage : K 🔀 Flux · L 🗾 Par commune / département · M 🧮 Petites cartes par période · N 🎯 Qualité des lieux ;
 *   🥧 camembert, 🕸 écarter ; « Carte de la vie » = J (aucune lettre en double).
 *  🧭 Outils ▾ : ⭕ rayon, ➰ lasso (→ personnes, 📋 liste avec des noms, 🧺, 🔎), 🔤 nom de famille (+ ↶ Annuler), 🧬 ADN,
 *   🚗 voyage (ordre, km, ↗ mairie/archives, ⤓ GPX), 📤 GPX / KML.  🌐 Calques : batailles, crues… (↗ sources).
 *  Consultation (kiosque) : ni 🧬, ni 🧺/🔎, et l'export GPX ne nomme pas les personnes vivantes.
 *  1440 px et 390 px (pas de défilement de côté), thème sombre ; aucune erreur JS.
 * Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const appRoot = path.resolve(__dirname, '..');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {};
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const disp = async v => { await ev(v => { const A = window.LCNDA_APP; A.state.mapDisplay = v; A.renderSidebar(); A.setModule('carte'); }, v); await p.waitForSelector('#map-stage'); await sleep(900); };
    const sideClick = async v => { if (narrow) { await disp(v); return; } await p.click(`[data-side-value="${v}"]`); await sleep(900); };
    const undoLast = () => ev(() => { const b = [...document.querySelectorAll('.ui-toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; }); // le « ↶ Annuler » du dernier message
    const center = async (lat, lon, z) => { await ev(([lat, lon, z]) => { const A = window.LCNDA_APP; A.state.mapCenter = {lat, lon}; A.state.mapZoom = z; window.LCNDA_PARTS.drawMap(); }, [lat, lon, z]); await sleep(700); }; // (setModule recadre sur les points)
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const download = async fn => { const [d] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), fn()]); return fs.readFileSync(await d.path(), 'utf8'); };
    try {
        await ev(() => { localStorage.removeItem('genealogie-carte-plus'); const A = window.LCNDA_APP; Object.assign(A.state, {mapTab: 'types', mapMode: 'standard', mapTag: 'all', mapDisplay: 'markers'}); A.renderSidebar(); A.setModule('carte'); });
        await p.waitForSelector('#map-stage'); await p.waitForFunction(() => window.LCNDA_EXT?.carteAjouts && window.LCNDA_APP.state.mapLastDraw, null, {timeout: 30000}); await sleep(800);

        /* ═════ la colonne : lettres, nouveaux affichages, options ═════ */
        out.side = await ev(() => {
            const items = [...document.querySelectorAll('.side-menu .side-menu-item')].filter(b => !b.dataset.mapOpt);
            const letters = items.map(b => b.querySelector('.side-number')?.textContent.trim()).filter(x => /^[A-Z]$/.test(x || ''));
            const life = document.querySelector('[data-open-life-map] .side-number')?.textContent.trim() || '';
            const lab = v => document.querySelector(`[data-side-value="${v}"]`)?.textContent.trim() || '';
            return {letters, life, flux: lab('flux'), choro: lab('choro'), mini: lab('mini'), qual: lab('qual'), pie: !!document.querySelector('[data-map-opt="pie"]'), spider: !!document.querySelector('[data-map-opt="spider"]'),
                calq: !!document.querySelector('.map-layout [data-cpl-calques]'), tools: !!document.querySelector('[data-cpo-tools]')};
        });
        out.markers = await ev(() => document.querySelectorAll('#map-overlay .map-marker, #map-overlay .map-cluster').length);

        // 🔀 Flux
        await sideClick('flux');
        out.flux = await ev(() => ({paths: document.querySelectorAll('#cpl-svg path.cpl-flow, #cpl-svg .cpl-flow').length, card: document.querySelector('[data-cpl-card="flux"]')?.textContent || '', markers: document.querySelectorAll('#map-overlay .map-marker, #map-overlay .map-cluster').length}));
        // 🗾 Par département puis par commune
        await sideClick('choro');
        await p.waitForFunction(() => document.querySelectorAll('#cpl-svg .cpl-zone').length > 0, null, {timeout: 30000}).catch(() => {});
        out.choro = await ev(() => ({zones: document.querySelectorAll('#cpl-svg .cpl-zone').length, markers: document.querySelectorAll('#map-overlay .map-marker').length, legend: !!document.querySelector('[data-cpl-card="choro"]')}));
        await p.click('[data-cpl-level="com"]'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-carte-plus') || '{}').level === 'com', null, {timeout: 5000}).catch(() => {});
        await p.waitForFunction(() => document.querySelectorAll('#cpl-svg .cpl-zone').length > 0, null, {timeout: 30000}).catch(() => {});
        out.choroCom = await ev(() => ({zones: document.querySelectorAll('#cpl-svg .cpl-zone').length, level: JSON.parse(localStorage.getItem('genealogie-carte-plus') || '{}').level}));
        await p.click('[data-cpl-level="dep"]'); await sleep(300);
        // 🧮 Petites cartes → un clic = la période sur la grande carte, ↶ Annuler
        await sideClick('mini');
        await p.waitForSelector('#cpl-mini .cpl-mini-p', {timeout: 20000}).catch(() => {});
        out.mini = await ev(() => ({panels: document.querySelectorAll('#cpl-mini .cpl-mini-p').length, first: document.querySelector('#cpl-mini .cpl-mini-p')?.dataset.cplPeriod || ''}));
        await p.click('[data-cpl-mini-n="6"]').catch(() => {}); await sleep(500);
        out.mini6 = await ev(() => document.querySelectorAll('#cpl-mini .cpl-mini-p').length);
        await p.click('#cpl-mini .cpl-mini-p'); await sleep(800);
        out.miniPick = await ev(() => { const s = window.LCNDA_APP.state; return {from: s.mapYearFrom, to: s.mapYearTo, disp: s.mapDisplay, toast: [...document.querySelectorAll('.toast, .ui-toast, [class*="toast"]')].map(x => x.textContent).join(' ')}; });
        out.miniUndid = await undoLast(); await sleep(700);
        out.miniUndo = await ev(() => ({disp: window.LCNDA_APP.state.mapDisplay, from: window.LCNDA_APP.state.mapYearFrom || ''}));
        // 🎯 Qualité des lieux
        await sideClick('qual');
        await p.waitForFunction(() => document.querySelector('#map-overlay .map-marker.cpl-q, #map-overlay .cpl-q'), null, {timeout: 20000}).catch(() => {});
        out.qual = await ev(() => ({colored: document.querySelectorAll('#map-overlay .cpl-q').length, card: document.querySelector('[data-cpl-card="qual"]')?.textContent || ''}));
        // 🥧 camembert
        await sideClick('markers');
        if (narrow) await ev(() => { const o = JSON.parse(localStorage.getItem('genealogie-map-options') || '{}'); o.pie = true; localStorage.setItem('genealogie-map-options', JSON.stringify(o)); window.LCNDA_APP.setModule('carte'); });
        else await p.click('[data-map-opt="pie"]');
        await sleep(900);
        out.pie = await ev(() => ({pies: document.querySelectorAll('#map-overlay .map-cluster.is-pie').length, clusters: document.querySelectorAll('#map-overlay .map-cluster').length}));

        /* ═════ 🌐 Calques ═════ */
        await p.click('.map-layout [data-cpl-calques]'); await p.waitForSelector('.cpl-calq-pop [data-cpl-calq]', {timeout: 15000});
        out.calqPop = await ev(() => { const pop = document.querySelector('.cpl-calq-pop'), r = pop.getBoundingClientRect(); return {rows: pop.querySelectorAll('[data-cpl-calq]').length, links: [...pop.querySelectorAll('a')].filter(a => /↗/.test(a.textContent)).length, right: r.right, vw: innerWidth, text: pop.textContent}; });
        for (const k of ['batailles', 'crues']) { const box = await p.$(`.cpl-calq-pop [data-cpl-calq="${k}"]`); if (box && await box.isEnabled()) { await box.check().catch(() => box.click()); await sleep(300); } }
        await ev(() => document.querySelectorAll('.cpl-calq-pop').forEach(x => x.remove()));
        await ev(() => { const A = window.LCNDA_APP; A.state.mapYearFrom = ''; A.state.mapYearTo = ''; A.setModule('carte'); });
        await p.waitForSelector('#map-stage', {timeout: 30000}); await sleep(900); // la carte redessinée d'abord (comme disp()), puis ses calques
        await p.waitForFunction(() => document.querySelectorAll('#cpl-html .cpl-ic').length > 0, null, {timeout: 30000}).catch(() => {});
        out.calq = await ev(() => ({icons: document.querySelectorAll('#cpl-html .cpl-ic').length, saved: JSON.parse(localStorage.getItem('genealogie-carte-plus') || '{}').calques || {}}));
        await ev(() => { const P = window.LCNDA_EXT.carteAjouts; P.setPrefs({calques: {}}); window.LCNDA_APP.setModule('carte'); }); await sleep(600);

        /* ═════ 🧭 Outils ▾ ═════ */
        await p.click('[data-cpo-tools]'); await sleep(300);
        out.menu = await ev(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"], .ui-actmenu button')].map(b => b.textContent.trim()));
        await ev(() => document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()));
        // ⭕ rayon : un clic au centre de la carte, sur Treignac
        await center(45.54, 1.8, 8);
        await ev(() => window.LCNDA_EXT.carteAjouts.startTool('rayon'));
        const cap = await p.$('#cpl-capture'); out.capture = !!cap;
        await ev(() => { const P = window.LCNDA_EXT.carteAjouts; P.stopTool(); P.select({kind: 'rayon', center: [45.5367, 1.7958], km: 30}); }); await sleep(600);
        out.sel = await ev(() => ({card: document.querySelector('[data-cpl-card="sel"]')?.textContent || '', n: window.LCNDA_EXT.carteAjouts.selPoints().length, basket: !!document.querySelector('[data-cpl-act="sel-basket"]'), inv: !!document.querySelector('[data-cpl-act="sel-inv"]')}));
        await p.click('[data-cpl-act="sel-list"]'); await p.waitForSelector('dialog.cpl-dlg[open]');
        out.list = await ev(() => { const d = document.querySelector('dialog.cpl-dlg[open]'); const r = d.getBoundingClientRect(); return {names: [...d.querySelectorAll('[data-cpl-open]')].map(b => b.textContent.trim()).slice(0, 20), text: d.textContent, right: r.right, vw: innerWidth}; });
        await ev(() => document.querySelector('dialog.cpl-dlg[open]')?.close());
        // ➰ lasso : un triangle tiré à la main autour du centre
        await center(45.54, 1.8, 8);
        await ev(() => { document.getElementById('map-stage').scrollIntoView({block: 'center'}); window.LCNDA_EXT.carteAjouts.startTool('lasso'); }); await sleep(200);
        const st = await p.$eval('#map-stage', e => { const r = e.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
        await p.mouse.move(st.x - 80, st.y - 60); await p.mouse.down(); await p.mouse.move(st.x + 80, st.y - 60, {steps: 6}); await p.mouse.move(st.x + 80, st.y + 70, {steps: 6}); await p.mouse.move(st.x - 80, st.y + 70, {steps: 6}); await p.mouse.move(st.x - 80, st.y - 50, {steps: 6}); await p.mouse.up(); await sleep(600);
        out.lasso = await ev(() => ({poly: JSON.stringify(window.LCNDA_EXT.carteAjouts.state().sel?.poly?.slice(0, 3)), c: JSON.stringify(window.LCNDA_APP.state.mapCenter) + window.LCNDA_APP.state.mapZoom, kind: window.LCNDA_EXT.carteAjouts.state().sel?.kind || '', n: window.LCNDA_EXT.carteAjouts.selPoints().length, capture: !!document.getElementById('cpl-capture')}));
        // 🚗 voyage depuis la sélection
        await ev(() => window.LCNDA_EXT.carteAjouts.select({kind: 'rayon', center: [45.5367, 1.7958], km: 400})); await sleep(400);
        await p.click('[data-cpl-act="sel-voyage"]'); await p.waitForSelector('[data-cpl-card="voyage"]', {timeout: 5000}); await sleep(800);
        out.voyage = await ev(() => { const c = document.querySelector('[data-cpl-card="voyage"]'); return {stops: c.querySelectorAll('.cpl-stops li').length, text: c.textContent, links: [...c.querySelectorAll('a')].map(a => a.textContent.trim()), lines: document.querySelectorAll('#cpl-svg polyline').length}; });
        out.voyageGpx = await download(() => p.click('[data-cpl-act="v-gpx"]'));
        const nStops = out.voyage.stops;
        await p.click('[data-cpl-act="stop-rm"]'); await sleep(400);
        out.voyageRm = await ev(() => document.querySelectorAll('[data-cpl-card="voyage"] .cpl-stops li').length);
        await undoLast(); await sleep(400);
        out.voyageUndo = await ev(() => document.querySelectorAll('[data-cpl-card="voyage"] .cpl-stops li').length);
        out.voyageN = nStops;
        // 🔤 nom de famille → zones + filtre, ↶ Annuler
        await ev(() => window.LCNDA_EXT.carteAjouts.openSurname()); await p.waitForSelector('dialog.cpl-dlg[open] [name="nom"]');
        await p.fill('dialog.cpl-dlg[open] [name="nom"]', 'LACOMBE'); await p.click('dialog.cpl-dlg[open] button[type="submit"]'); await sleep(900);
        out.surname = await ev(() => ({s: window.LCNDA_APP.state.mapSurname, d: window.LCNDA_APP.state.mapDisplay}));
        await undoLast(); await sleep(600);
        out.surnameUndo = await ev(() => ({s: window.LCNDA_APP.state.mapSurname || '', d: window.LCNDA_APP.state.mapDisplay}));
        // 🧬 ADN : un kit et une correspondance inventés
        await ev(async () => { const A = window.LCNDA_APP; const k0 = await A.api('save_dna_kit', {}, {method: 'POST', body: {person_id: 1, company: 'MyHeritage DNA', test_type: 'autosomal'}}), k = k0.result ?? k0; await A.api('save_dna_match', {}, {method: 'POST', body: {kit_id: k.id, name: 'Louise VALOMBRE', shared_cm: 85, segments: 5, longest_cm: 30, status: 'todo', groups: [], data: {places: 'Treignac; Tulle'}}}); });
        await ev(() => window.LCNDA_EXT.carteAjouts.openDna()); await sleep(1200);
        out.dna = await ev(() => ({pins: document.querySelectorAll('#cpl-html .cpl-dna').length, card: document.querySelector('[data-cpl-card="dna"]')?.textContent || ''}));
        await ev(() => document.querySelector('[data-cpl-act="dna-x"]')?.click());
        // 📤 GPX / KML (le cadre)
        await ev(() => { const A = window.LCNDA_APP; A.state.mapDisplay = 'markers'; A.setModule('carte'); }); await sleep(800); await center(45.8, 1.5, 7);
        out.gpx = await download(() => ev(() => window.LCNDA_EXT.carteAjouts.exportVisible('gpx')));
        out.kml = await download(() => ev(() => window.LCNDA_EXT.carteAjouts.exportVisible('kml')));
        out.overflow = await overflow();
        // 🌙 sombre
        await ev(() => { const r = document.documentElement; r.dataset.theme = 'dark'; r.style.setProperty('--card-bg', '#242424'); r.style.setProperty('--paper', '#1a1a1a'); window.LCNDA_EXT.carteAjouts.select({kind: 'rayon', center: [45.5367, 1.7958], km: 30}); }); await sleep(400);
        out.dark = await ev(() => { const c = document.querySelector('[data-cpl-card="sel"]'); if (!c) return null; const s = getComputedStyle(c); return {bg: s.backgroundColor, radius: s.borderTopLeftRadius, shadow: s.boxShadow}; });
        out.overflowDark = await overflow();
        await ev(() => { const r = document.documentElement; delete r.dataset.theme; r.style.removeProperty('--card-bg'); r.style.removeProperty('--paper'); window.LCNDA_EXT.carteAjouts.state().sel && document.querySelector('[data-cpl-act="sel-x"]')?.click(); });

        /* ═════ 🔒 consultation : 3 personnes vivantes, puis le kiosque ═════ */
        if (!narrow) {
            const ids = await ev(() => { const m = new Map(); (window.LCNDA_APP.state.mapPoints || []).forEach(pt => { const id = Number(pt.person_id); if (id) m.set(id, (m.get(id) || 0) + 1); }); return [...m.keys()]; });
            const phpPath = findPhp([devBundledPhp()]) || 'php';
            const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p = new PDO('sqlite:' . getenv('DB')); $ids = array_slice(array_map('intval', explode(',', '${ids.map(Number).join(',')}')), 0, 3); $u = $p->prepare("UPDATE persons SET living_status='living', first_name=?, last_name='VALOMBRE' WHERE id=?"); foreach ($ids as $i => $id) $u->execute([['Aurore', 'Bérénice', 'Capucine'][$i], $id]); $in = implode(',', $ids) ?: '0'; echo json_encode(['ids' => array_map('intval', $ids), 'names' => $p->query("SELECT first_name || ' ' || last_name FROM persons WHERE id IN ($in)")->fetchAll(PDO::FETCH_COLUMN)]);`], {cwd: appRoot, encoding: 'utf8', env: {...process.env, DB: path.join(B.tmp, 'genealogy.sqlite')}});
            const lv = JSON.parse(r.stdout || '{}'); out.living = lv.names || []; ids.splice(0, ids.length, ...(lv.ids || []));
            out.allowedAdmin = await ev(ids => window.LCNDA_APP.api('cartes_perso', {op: 'map_allowed', ids: ids.join(',')}), ids);
            await ev(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}));
            await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.carteAjouts && document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
            await ev(() => { const A = window.LCNDA_APP; Object.assign(A.state, {mapTab: 'types', mapMode: 'standard', mapTag: 'all', mapDisplay: 'markers'}); A.setModule('carte'); });
            await p.waitForSelector('#map-stage'); await sleep(1500); await center(45.8, 1.5, 7);
            out.kAllowed = await ev(ids => window.LCNDA_APP.api('cartes_perso', {op: 'map_allowed', ids: ids.join(',')}), ids);
            out.kDna = await ev(() => window.LCNDA_APP.api('cartes_perso', {op: 'map_dna'}).then(() => 'servi', e => e.message));
            await p.click('[data-cpo-tools]'); await sleep(300);
            out.kMenu = await ev(() => [...document.querySelectorAll('.ui-actmenu [role="menuitem"], .ui-actmenu button')].map(b => b.textContent.trim()));
            await ev(() => document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()));
            await ev(() => window.LCNDA_EXT.carteAjouts.select({kind: 'rayon', center: [45.5367, 1.7958], km: 60})); await sleep(500);
            out.kSel = await ev(() => ({basket: !!document.querySelector('[data-cpl-act="sel-basket"]'), inv: !!document.querySelector('[data-cpl-act="sel-inv"]'), list: !!document.querySelector('[data-cpl-act="sel-list"]')}));
            out.kGpx = await download(() => ev(() => window.LCNDA_EXT.carteAjouts.exportVisible('gpx')));
            await ev(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
        }
        out.errs = B.errs.slice();
    } finally { await B.stop(); }

    /* ═════ vérifications ═════ */
    const s = out.side;
    t(`[${tag}] lettres de la colonne sans doublon (${s.letters.join('')})`, () => assert.equal(new Set(s.letters).size, s.letters.length));
    t(`[${tag}] « Carte de la vie » = J`, () => assert.equal(s.life, 'J'));
    t(`[${tag}] K L M N dans Affichage`, () => { for (const [k, l] of [['flux', 'K'], ['choro', 'L'], ['mini', 'M'], ['qual', 'N']]) assert.ok(s[k].startsWith(l), `${k} : ${s[k]}`); });
    t(`[${tag}] options 🥧 et 🕸, boutons 🌐 Calques et 🧭 Outils`, () => assert.ok(s.pie && s.spider && s.calq && s.tools));
    t(`[${tag}] 🔀 flux : des flèches et une carte`, () => { assert.ok(out.flux.paths > 0, `${out.flux.paths}`); assert.match(out.flux.card, /changé de lieu/); });
    t(`[${tag}] 🗾 zones par département puis par commune (gardé)`, () => { assert.ok(out.choro.zones > 0); assert.equal(out.choro.markers, 0); assert.ok(out.choroCom.zones > 0); assert.equal(out.choroCom.level, 'com'); });
    t(`[${tag}] 🧮 petites cartes : 4 puis 6, un clic = la période, ↶ Annuler`, () => { assert.equal(out.mini.panels, 4); assert.equal(out.mini6, 6); assert.ok(out.miniPick.from && out.miniPick.to, JSON.stringify(out.miniPick)); assert.equal(out.miniUndo.disp, 'mini'); });
    t(`[${tag}] 🎯 qualité : marqueurs colorés + liste`, () => { assert.ok(out.qual.colored > 0); assert.match(out.qual.card, /Qualité des lieux/); });
    t(`[${tag}] 🥧 groupes en camembert`, () => assert.ok(out.pie.pies > 0 && out.pie.pies === out.pie.clusters, JSON.stringify(out.pie)));
    t(`[${tag}] 🌐 calques : 6 lignes, ↗ sources, dans l'écran`, () => { assert.equal(out.calqPop.rows, 6); assert.ok(out.calqPop.links >= 5); assert.ok(out.calqPop.right <= out.calqPop.vw + 1, JSON.stringify(out.calqPop)); });
    t(`[${tag}] 🌐 batailles + crues allumés : des repères, gardés`, () => { assert.ok(out.calq.saved.batailles && out.calq.saved.crues, JSON.stringify(out.calq.saved)); assert.ok(out.calq.icons > 0, `${out.calq.icons}`); });
    t(`[${tag}] 🧭 Outils : rayon, lasso, nom, ADN, voyage, GPX/KML (et l'existant)`, () => { const m = out.menu.join(' | '); for (const w of ['rayon', 'lasso', 'nom de famille', 'ADN', 'voyage', 'GPX', 'Distances', 'Relief']) assert.ok(m.includes(w), `${w} ∉ ${m}`); });
    t(`[${tag}] ⭕ rayon : capture + sélection avec des personnes`, () => { assert.ok(out.capture); assert.ok(out.sel.n > 0); assert.match(out.sel.card, /Personnes/); assert.ok(out.sel.basket && out.sel.inv); });
    t(`[${tag}] 📋 liste : des noms, jamais « Personne # »`, () => { assert.ok(out.list.names.length > 0); assert.ok(out.list.names.every(n => /MAZAUD|LACOMBE|DURAND/.test(n)), out.list.names.join(', ')); assert.doesNotMatch(out.list.text, /Personne #|fiche n°/); assert.ok(out.list.right <= out.list.vw + 1); });
    t(`[${tag}] ➰ lasso tiré à la main`, () => { assert.equal(out.lasso.kind, 'lasso'); assert.ok(out.lasso.n > 0, JSON.stringify(out.lasso)); assert.equal(out.lasso.capture, false); });
    t(`[${tag}] 🚗 voyage : étapes, km, ↗ mairie, tracé, GPX, ✕ + ↶`, () => { assert.ok(out.voyage.stops >= 2, `${out.voyage.stops}`); assert.match(out.voyage.text, /km/); assert.ok(out.voyage.links.some(l => /Mairie/.test(l) && /↗/.test(l))); assert.ok(out.voyage.lines > 0); assert.match(out.voyageGpx, /<rte>[\s\S]*<rtept/); assert.equal(out.voyageRm, out.voyageN - 1); assert.equal(out.voyageUndo, out.voyageN); });
    t(`[${tag}] 🔤 nom de famille → zones, ↶ Annuler`, () => { assert.deepEqual(out.surname, {s: 'LACOMBE', d: 'choro'}); assert.equal(out.surnameUndo.s, ''); assert.notEqual(out.surnameUndo.d, 'choro'); });
    t(`[${tag}] 🧬 ADN : des repères et la carte`, () => { assert.ok(out.dna.pins > 0, JSON.stringify(out.dna)); assert.match(out.dna.card, /ADN|correspondance/); });
    t(`[${tag}] 📤 GPX et KML des lieux visibles`, () => { assert.match(out.gpx, /<gpx[\s\S]*<wpt lat="[\d.-]+" lon="[\d.-]+"><name>/); assert.match(out.kml, /<kml[\s\S]*<Placemark>[\s\S]*<coordinates>/); assert.doesNotMatch(out.gpx + out.kml, /Personne #/); });
    t(`[${tag}] pas de défilement de côté (clair et sombre)`, () => { assert.ok(out.overflow <= 1, `${out.overflow}`); assert.ok(out.overflowDark <= 1, `${out.overflowDark}`); });
    t(`[${tag}] 🌙 sombre : la carte reste lisible, coins carrés, ombre`, () => { assert.ok(out.dark); assert.notEqual(out.dark.bg, 'rgb(255, 255, 255)'); assert.equal(out.dark.radius, '0px'); assert.notEqual(out.dark.shadow, 'none'); });
    if (!narrow) {
        t('🔒 hors consultation : map_allowed = tout', () => assert.equal(out.allowedAdmin.all, true));
        t('🔒 consultation : vivants refusés, ADN refusé, ni 🧬 ni 🧺 ni 🔎', () => {
            assert.ok(!out.kAllowed.all); assert.equal((out.kAllowed.ids || []).length, 0, JSON.stringify(out.kAllowed));
            assert.notEqual(out.kDna, 'servi'); assert.ok(!out.kMenu.join(' ').includes('ADN'), out.kMenu.join(' | ')); assert.ok(out.kMenu.join(' ').includes('rayon'));
            assert.ok(!out.kSel.basket && !out.kSel.inv && out.kSel.list, JSON.stringify(out.kSel));
        });
        t('🔒 consultation : l\'export GPX ne nomme pas les personnes vivantes', () => { assert.ok(out.living.length === 3); for (const n of out.living) assert.ok(!out.kGpx.includes(n), n); });
    }
    t(`[${tag}] aucune erreur JS`, () => assert.deepEqual(out.errs, []));
}

(async () => {
    for (const vp of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
        try { await run(vp); } catch (e) { results.push(['ÉCHEC', `${vp.width} px : arrêt`, e.stack || e.message]); }
    }
    for (const [s, n, m] of results) console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? `\n    ${m}` : ''}`);
    const bad = results.filter(r => r[0] !== 'ok').length;
    console.log(bad ? `\n${bad} échec(s) sur ${results.length}` : `\nTout est bon (${results.length} vérifications)`);
    process.exit(bad ? 1 : 0);
})();
