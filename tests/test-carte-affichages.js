'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺 Carte → colonne « Affichage » : les 20 ajouts (assets/js/heritage-carte-affichages.js, app-carte.js, lib/carte_ajouts.php map_people) :
 *   node tests/test-carte-affichages.js
 *  La colonne : « Affichage » (F 📍, G 🔥, K–N, O–X, un à la fois) et « Options » (cumulables), sans lettre en double, rien de neuf dans la barre du haut.
 *  Affichages O–X : cercles proportionnels, alvéoles, un point par personne (naissance / décès), lignes de vie, couleur par nom,
 *   par branche (côté / 4 grands-parents), par génération, par siècle (siècle / 50 ans), contours des branches, anneaux de distance
 *   (lieu d'origine par le choix de lieu commun, ↶ Annuler, distances, couleur par UI.colorField) — chacun : dessin, légende, réglage gardé
 *   dans « genealogie-map-options ».
 *  Options : № Sosa, ⬆ ancêtres directs, 🏷 noms, ⏳ âge, ✅ fiabilité, 🏛 frontières (de l'année montrée), ⛪ provinces / diocèses 1789,
 *   📏 échelle et nord, 🔭 petite carte, 🖨 mode impression (légende complète dans la page imprimée).
 *  Rapidité : 5 000 événements de plus (seed « big ») ; un déplacement ne refait que le dessin.
 *  1440 px et 390 px (pas de défilement de côté), thème sombre ; jamais « Personne #… » ; aucune erreur JS.
 * Noms inventés (MAZAUD, LACOMBE, DURAND).
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const appRoot = path.resolve(__dirname, '..');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };
const MODES = ['prop', 'hex', 'person', 'lines', 'surname', 'branch', 'gen', 'century', 'hull', 'rings'];
const OPTS = ['sosa', 'ancestors', 'labels', 'age', 'reliab', 'borders', 'provinces', 'scale', 'minimap', 'print'];

/** une petite famille autour de la personne de départ (1) : parents 4 et 5, grands-parents 6, 7, 8, 9 ; un frère (10) ; un oncle (12),
 *  sa femme (11) et leur fils (13) ; les événements de 4 en « doute » (hypothèse) */
function family(db) {
    const php = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `$p = new PDO('sqlite:' . getenv('DB'));
        $f = $p->prepare('INSERT INTO families(id, partner1_id, partner2_id) VALUES(?,?,?)'); $c = $p->prepare('INSERT INTO family_children(family_id, child_id) VALUES(?,?)');
        foreach ([[901, 4, 5, [1, 10]], [902, 6, 7, [4, 12]], [903, 8, 9, [5]], [904, 12, 11, [13]]] as [$id, $a, $b, $kids]) { $f->execute([$id, $a, $b]); foreach ($kids as $k) $c->execute([$id, $k]); }
        $p->exec("UPDATE events SET fact_confidence='doubt' WHERE person_id=4");
        echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env: {...process.env, DB: db}});
    if (!/ok/.test(r.stdout || '')) throw new Error(r.stderr || r.stdout || 'famille');
}

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport, big: true});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {modes: {}, opts: {}};
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const OK = 'genealogie-map-options';
    const settle = () => p.waitForFunction(() => { const s = window.LCNDA_EXT.carteAffichages.state(); return !!s; }, null, {timeout: 5000}).catch(() => {});
    // la carte se recadre toute seule sur la famille à chaque affichage : ici on garde l'endroit choisi par center(), quelles que soient les données
    const keep = () => ev(() => { window.LCNDA_APP.state.mapKeepCenter = true; });
    const disp = async v => {
        await keep();
        if (narrow) await ev(v => { const A = window.LCNDA_APP; A.state.mapDisplay = v; A.renderSidebar(); A.setModule('carte'); }, v);
        else await p.click(`[data-side-value="${v}"]`);
        await p.waitForSelector('#map-stage'); await sleep(900); await settle();
    };
    const opt = async (k, wanted = true) => {
        const now = await ev(([k, OK]) => !!JSON.parse(localStorage.getItem(OK) || '{}')[k], [k, OK]);
        if (now === wanted) return;
        await keep();
        if (narrow) await ev(([k, v, OK]) => { const o = JSON.parse(localStorage.getItem(OK) || '{}'); o[k] = v; localStorage.setItem(OK, JSON.stringify(o)); window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.renderMap(); }, [k, wanted, OK]);
        else await p.click(`[data-map-opt="${k}"]`);
        await sleep(900);
    };
    const center = async (lat, lon, z) => { await ev(([lat, lon, z]) => { const A = window.LCNDA_APP; A.state.mapCenter = {lat, lon}; A.state.mapZoom = z; window.LCNDA_PARTS.drawMap(); }, [lat, lon, z]); await sleep(500); };
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const ink = () => ev(() => { const c = document.getElementById('cav-canvas'); if (!c || !c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 0) n++; return n; });
    const legend = () => ev(() => document.getElementById('map-legend')?.textContent || '');
    const markers = () => ev(() => document.querySelectorAll('#map-overlay .map-marker, #map-overlay .map-cluster').length);
    const undoLast = () => ev(() => { const b = [...document.querySelectorAll('.ui-toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
    try {
        family(path.join(B.tmp, 'genealogy.sqlite'));
        await ev(OK => { localStorage.removeItem(OK); localStorage.removeItem('lcnda-map-legend-folded'); const A = window.LCNDA_APP; Object.assign(A.state, {mapTab: 'types', mapMode: 'standard', mapTag: 'all', mapDisplay: 'markers', mapYearFrom: '', mapYearTo: ''}); A.renderSidebar(); A.setModule('carte'); }, OK);
        await p.waitForSelector('#map-stage'); await p.waitForFunction(() => window.LCNDA_EXT?.carteAffichages && window.LCNDA_APP.state.mapLastDraw, null, {timeout: 30000}); await sleep(800);

        /* ═════ la colonne ═════ */
        out.side = await ev(() => {
            const box = document.getElementById('sidebar-content');
            const labels = [...box.querySelectorAll('.section-label')].map(x => x.textContent.trim());
            const items = [...box.querySelectorAll('.side-menu .side-menu-item')].filter(b => !b.dataset.mapOpt);
            const letters = items.map(b => b.querySelector('.side-number')?.textContent.trim()).filter(x => /^[A-Z]$/.test(x || ''));
            const lab = v => box.querySelector(`[data-side-value="${v}"]`)?.textContent.trim() || '';
            const optMenu = box.querySelector('.map-opt-menu'), dispMenu = box.querySelector('.map-display-menu');
            return {labels, letters, F: lab('markers'), G: lab('heat'), modes: ['prop', 'hex', 'person', 'lines', 'surname', 'branch', 'gen', 'century', 'hull', 'rings'].map(v => lab(v)),
                opts: [...(optMenu?.querySelectorAll('[data-map-opt]') || [])].map(b => b.dataset.mapOpt), optInDisp: !!dispMenu?.querySelector('[data-map-opt]'), dispInOpt: !!optMenu?.querySelector('[data-side-value]'),
                soon: [...box.querySelectorAll('.map-opt.is-soon')].map(b => b.dataset.mapOpt), strip: document.querySelector('.map-layout .tool-strip')?.textContent || ''};
        });
        out.people = await ev(() => window.LCNDA_APP.api('cartes_perso', {op: 'map_people'}).then(r => ({p: Object.fromEntries([1, 4, 5, 6, 9, 10, 11, 12, 13].map(i => [i, r.people[i]])), src: r.src.length, hyp: r.hyp.length, origin: r.origin, root: r.root, n: Object.keys(r.people).length})));
        out.total = await ev(() => (window.LCNDA_APP.state.mapPoints || []).length);
        out.markersF = await markers();

        /* ═════ les affichages O–X ═════ */
        await center(45.6, 1.9, 7);
        for (const m of MODES) {
            await disp(m);
            if (['person', 'lines', 'branch', 'gen', 'hull'].includes(m)) await p.waitForFunction(() => window.LCNDA_EXT.carteAffichages.state().people, null, {timeout: 20000}).catch(() => {});
            await ev(() => window.LCNDA_PARTS.drawMap()); await sleep(300);
            const st = await ev(() => window.LCNDA_EXT.carteAffichages.state());
            out.modes[m] = {st, ink: await ink(), legend: await legend(), markers: await markers(), sub: await ev(() => document.querySelector('#sidebar-content .cav-sub')?.textContent || ''), active: await ev(v => document.querySelector(`[data-side-value="${v}"]`)?.classList.contains('is-active'), m)};
            // ⏱ un déplacement : seulement le dessin (les regroupements sont gardés)
            out.modes[m].ms = await ev(() => { const A = window.LCNDA_APP, c0 = {...A.state.mapCenter}, t0 = performance.now(); for (let i = 0; i < 10; i++) { A.state.mapCenter = {lat: c0.lat + i * .01, lon: c0.lon + i * .02}; window.LCNDA_PARTS.drawMap(); } A.state.mapCenter = c0; window.LCNDA_PARTS.drawMap(); return (performance.now() - t0) / 11; });
            if (m === 'person') { // 👤 décès au lieu de naissance (gardé)
                await ev(() => document.querySelector('[data-cav-set="personPlace"][data-cav-v="death"]').click()); await sleep(700);
                out.personDeath = {saved: await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}').personPlace, OK), legend: await legend()};
            }
            if (m === 'branch') {
                await ev(() => document.querySelector('[data-cav-set="branchMode"][data-cav-v="quarter"]').click()); await sleep(700);
                out.branchQ = {saved: await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}').branchMode, OK), legend: await legend()};
            }
            if (m === 'century') {
                await ev(() => document.querySelector('[data-cav-set="period"][data-cav-v="50"]').click()); await sleep(700);
                out.century50 = {saved: await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}').period, OK), legend: await legend()};
            }
            if (m === 'prop') { // un clic sur le plus gros cercle : la bulle du lieu, avec des noms
                if (narrow) { await ev(() => document.getElementById('map-stage').scrollIntoView({block: 'start'})); await sleep(400); } // au téléphone, la carte est sous la colonne : on descend jusqu'à elle, comme au doigt
                const hit = await ev(() => { const st = document.getElementById('map-stage'), r = st.getBoundingClientRect(); const c = document.getElementById('cav-canvas'); return {x: r.left, y: r.top, w: r.width, h: r.height, c: !!c}; });
                // le plus gros cercle vraiment visible (dans la fenêtre, pas sous la légende ni sous un bouton)
                const best = await ev(() => { const d = window.LCNDA_APP.state.mapLastDraw, st = document.getElementById('map-stage'), r = st.getBoundingClientRect();
                    const free = g => { const X = r.left + g._x, Y = r.top + g._y; if (X < 4 || Y < 4 || X > window.innerWidth - 4 || Y > window.innerHeight - 4) return false; const el = document.elementFromPoint(X, Y); return !!el && st.contains(el) && !el.closest('button,a,input,select,#cav-mini,.map-legend,.map-tooltip'); };
                    const g = [...d.groups].filter(g => g._x > 20 && g._y > 20 && g._x < d.width - 20 && g._y < d.height - 20 && free(g)).sort((a, b) => b.count - a.count)[0]; return g ? {x: g._x, y: g._y} : null; });
                out.propBest = best;
                if (best) { await p.mouse.click(hit.x + best.x, hit.y + best.y); await sleep(500); }
                out.propTip = await ev(() => document.getElementById('map-tooltip')?.textContent || '');
                await ev(() => window.LCNDA_PARTS.hideMapTooltip());
            }
            if (m === 'rings') { // ◎ le lieu d'origine choisi avec le choix de lieu commun, ↶ Annuler ; distances ; couleur
                out.ringsUi = await ev(() => ({picker: !!document.querySelector('[data-cav-origin] .pk-field, [data-cav-origin] input, [data-cav-origin] [data-picker]'), color: !!document.querySelector('[data-cav-color="ringColor"] input'), inputs: document.querySelectorAll('[data-cav-ring]').length}));
                await ev(() => { const h = document.querySelector('[data-cav-origin]'); h.dispatchEvent(new CustomEvent('picker-change', {bubbles: true, detail: {name: 'map_origin', kind: 'place', value: 5, item: {id: 5, title: 'Tulle, Corrèze, France', kind: 'place'}}})); });
                await p.waitForFunction(OK => JSON.parse(localStorage.getItem(OK) || '{}').origin?.id === 5, OK, {timeout: 8000}).catch(() => {});
                await sleep(500);
                out.ringsPick = {origin: await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}').origin, OK), legend: await legend(), top: await ev(() => document.getElementById('cav-top')?.textContent || '')};
                out.ringsUndo = await undoLast(); await sleep(600);
                out.ringsAfterUndo = await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}').origin || null, OK);
                await ev(() => { const i = document.querySelectorAll('[data-cav-ring]'); i[0].value = '5'; i[1].value = '15'; i[2].value = '40'; i[2].dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(500);
                out.ringsKm = {saved: await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}').rings, OK), legend: await legend()};
            }
        }
        out.overflowModes = await overflow();

        /* ═════ les options ═════ */
        await disp('markers'); await center(45.6, 1.9, 8);
        for (const k of ['sosa', 'labels', 'age', 'reliab', 'scale', 'minimap']) {
            await opt(k, true); await ev(() => window.LCNDA_PARTS.drawMap()); await sleep(400);
            out.opts[k] = await ev(() => ({legend: document.getElementById('map-legend')?.textContent || '', top: document.getElementById('cav-top')?.innerHTML || '', aged: document.querySelectorAll('#map-overlay .map-marker.cav-aged').length,
                hollow: document.querySelectorAll('#map-overlay .map-marker.cav-rel-none').length, hyp: document.querySelectorAll('#map-overlay .map-marker.cav-rel-hyp').length, mini: !!document.querySelector('#cav-mini canvas'), btn: document.querySelector(`[data-map-opt]`) ? true : false}));
        }
        // 🔭 un clic sur la petite carte : la vue y va
        const c0 = await ev(() => ({...window.LCNDA_APP.state.mapCenter}));
        await ev(() => { const c = document.querySelector('#cav-mini canvas'), r = c.getBoundingClientRect(); c.parentElement.dispatchEvent(new MouseEvent('click', {bubbles: true, clientX: r.left + 5, clientY: r.top + 5})); }); await sleep(400);
        out.miniMove = {before: c0, after: await ev(() => ({...window.LCNDA_APP.state.mapCenter}))};
        // ⬆ ancêtres directs seulement : la carte ne garde que 1, 4, 5, 6, 7, 8, 9 ; une pastille « Ancêtres directs seulement »
        await opt('ancestors', true); await p.waitForSelector('#map-stage'); await sleep(900);
        out.opts.ancestors = await ev(() => ({ids: [...new Set((window.LCNDA_APP.state.mapPoints || []).map(x => Number(x.person_id)))].sort((a, b) => a - b), chip: document.querySelector('.map-layout .tool-strip')?.textContent || ''}));
        await opt('ancestors', false); await sleep(600);
        // 🏛 frontières de l'année montrée (filtre 1880–1900 → 1890)
        await ev(() => { const A = window.LCNDA_APP; A.state.mapYearFrom = '1880'; A.state.mapYearTo = '1900'; A.persistUiState(); });
        await opt('borders', true); await p.waitForSelector('#map-stage');
        await center(46.5, 2.5, 5);
        await p.waitForFunction(() => (document.getElementById('cav-under')?.querySelectorAll('path').length || 0) > 0, null, {timeout: 40000}).catch(() => {});
        await ev(() => window.LCNDA_PARTS.drawMap()); await sleep(300);
        out.opts.borders = await ev(() => ({paths: document.querySelectorAll('#cav-under path').length, legend: document.getElementById('map-legend')?.textContent || '', st: window.LCNDA_EXT.carteAffichages.state().border, sub: document.querySelector('#sidebar-content .cav-sub')?.textContent || ''}));
        // un déplacement : le même dessin, seulement décalé
        out.bordersPan = await ev(() => { const A = window.LCNDA_APP, g0 = document.querySelector('#cav-under [data-cav-shift]'), t0 = g0?.getAttribute('transform'); A.state.mapCenter = {lat: A.state.mapCenter.lat + .05, lon: A.state.mapCenter.lon + .05}; window.LCNDA_PARTS.drawMap(); const g1 = document.querySelector('#cav-under [data-cav-shift]'); return {same: g0 === g1, moved: t0 !== g1?.getAttribute('transform')}; });
        await opt('borders', false);
        await ev(() => { const A = window.LCNDA_APP; A.state.mapYearFrom = ''; A.state.mapYearTo = ''; A.persistUiState(); window.LCNDA_PARTS.renderMap(); }); await sleep(900);
        // ⛪ provinces puis diocèses (1789)
        await opt('provinces', true); await center(46.5, 2.5, 6);
        await p.waitForFunction(() => (document.getElementById('cav-under')?.querySelectorAll('path').length || 0) > 0, null, {timeout: 40000}).catch(() => {});
        out.opts.provinces = await ev(() => ({paths: document.querySelectorAll('#cav-under path').length, legend: document.getElementById('map-legend')?.textContent || ''}));
        await ev(() => document.querySelector('[data-cav-set="provLevel"][data-cav-v="dioceses"]')?.click()); await sleep(400);
        await p.waitForFunction(() => /Diocèses de 1789|Dioceses/.test(document.getElementById('map-legend')?.textContent || '') && document.querySelectorAll('#cav-under path').length > 0, null, {timeout: 40000}).catch(() => {});
        out.opts.dioceses = await ev(OK => ({paths: document.querySelectorAll('#cav-under path').length, legend: document.getElementById('map-legend')?.textContent || '', saved: JSON.parse(localStorage.getItem(OK) || '{}').provLevel}), OK);
        await opt('provinces', false);
        // 🖨 mode impression : fond clair, grands textes, la légende complète dans la page imprimée
        await ev(() => localStorage.setItem('lcnda-map-legend-folded', '1'));
        await opt('print', true); await sleep(300);
        out.opts.print = await ev(() => { const lg = document.getElementById('map-legend'), body = lg?.querySelector('.map-legend-body'); return {cls: document.getElementById('map-stage').classList.contains('cav-print'), fs: parseFloat(getComputedStyle(lg).fontSize), bodyShown: body ? getComputedStyle(body).display !== 'none' : false, btn: !!document.querySelector('[data-cav-print]')}; });
        out.printDoc = await ev(async () => { const U = window.LCNDA_UI, keep = U.printDocument; let doc = ''; U.printDocument = d => { doc = d; }; try { document.querySelector('[data-cav-print]').click(); for (let i = 0; i < 60 && !doc; i++) await new Promise(r => setTimeout(r, 100)); } finally { U.printDocument = keep; } return doc.replace(/data:image\/png;base64,[^"]+/, 'IMG'); });
        await ev(() => localStorage.removeItem('lcnda-map-legend-folded'));
        // ⤓ l'image de la carte (canvas, SVG, petite carte) se fait sans erreur
        await disp('surname');
        out.exportOk = await ev(async () => { try { const c = await window.LCNDA_PARTS.mapCanvas(1); return c.width > 0; } catch (e) { return e.message; } });
        out.saved = await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}'), OK);
        out.overflow = await overflow();
        // 🌙 sombre
        await ev(() => { const r = document.documentElement; r.dataset.theme = 'dark'; r.style.setProperty('--card-bg', '#242424'); r.style.setProperty('--paper', '#1a1a1a'); window.LCNDA_APP.renderSidebar(); });
        await disp('rings'); await sleep(300);
        out.dark = await ev(() => { const c = document.querySelector('#sidebar-content .cav-sub'); if (!c) return null; const s = getComputedStyle(c); return {bg: s.backgroundColor, radius: s.borderTopLeftRadius, shadow: s.boxShadow, border: s.borderTopColor}; });
        out.overflowDark = await overflow();
        out.subRight = await ev(() => { const c = document.querySelector('#sidebar-content .cav-sub'); if (!c || !c.offsetParent) return 0; return c.getBoundingClientRect().right - window.innerWidth; });
        await ev(() => { const r = document.documentElement; delete r.dataset.theme; r.style.removeProperty('--card-bg'); r.style.removeProperty('--paper'); });
        out.body = await ev(() => document.body.innerText);
        out.errs = B.errs.slice();
    } finally { await B.stop(); }

    /* ═════ vérifications ═════ */
    const s = out.side;
    t(`[${tag}] colonne : « Affichage » puis « Options », chacun à sa place`, () => { const i = s.labels.indexOf('Affichage'), j = s.labels.indexOf('Options'); assert.ok(i >= 0 && j > i, s.labels.join(' | ')); assert.ok(!s.optInDisp && !s.dispInOpt); });
    t(`[${tag}] F 📍 Marqueurs, G 🔥 Carte thermique`, () => { assert.match(s.F, /^F\s*📍\s*Marqueurs/); assert.match(s.G, /^G\s*🔥\s*Carte thermique/); });
    t(`[${tag}] O à X : les 10 nouveaux affichages, lettres sans doublon`, () => { s.modes.forEach((l, i) => assert.ok(l.startsWith('OPQRSTUVWX'[i]), `${MODES[i]} : ${l}`)); assert.equal(new Set(s.letters).size, s.letters.length, s.letters.join('')); });
    t(`[${tag}] Options : les 6 d'avant et les 10 nouvelles (rien d'enlevé)`, () => { for (const k of ['cluster', 'pie', 'spider', 'zone', 'gravity', 'legend', ...OPTS]) assert.ok(s.opts.includes(k), `${k} ∉ ${s.opts.join(',')}`); });
    t(`[${tag}] rien de neuf dans la barre du haut`, () => { for (const w of ['Alvéoles', 'Sosa', 'Échelle', 'Anneaux', 'impression']) assert.ok(!s.strip.includes(w), w); });
    t(`[${tag}] ⛪ 1789 et 🏛 frontières : données livrées → pas « bientôt »`, () => assert.deepEqual(s.soon, []));
    const P = out.people.p;
    t(`[${tag}] map_people : Sosa, côtés, quartiers, génération, sources, hypothèses, lieu d'origine`, () => {
        assert.equal(out.people.root, 1); assert.equal(P[1][1], 1); assert.equal(P[1][2], 1);
        assert.deepEqual([P[4][1], P[4][3], P[5][1], P[5][3]], [2, 1, 3, 2]);
        assert.deepEqual([P[6][1], P[6][2], P[6][4], P[9][1], P[9][4]], [4, 3, 1, 7, 4]);
        assert.deepEqual([P[12][3], P[12][4], P[11][3], P[13][3], P[10][3]], [1, 1, 1, 1, 3]);
        assert.ok(out.people.src > 0 && out.people.hyp > 0, JSON.stringify(out.people)); assert.ok(out.people.origin?.lat, 'origine');
        assert.ok(Array.isArray(P[1][6]) && P[1][6].length === 4, 'naissance [année, lat, lon, id]');
    });
    t(`[${tag}] plus de 4 000 événements sur la carte`, () => assert.ok(out.total >= 4000, `${out.total}`));
    const M = out.modes;
    for (const m of MODES) {
        t(`[${tag}] ${m} : allumé, dessiné, légende`, () => {
            const x = M[m]; assert.ok(x.active, 'bouton allumé'); assert.ok(x.legend.length > 10, x.legend);
            if (m === 'rings') { assert.ok(x.st.rings === 3, JSON.stringify(x.st)); assert.ok(x.markers > 0, 'les marqueurs restent'); }
            else { assert.ok(x.ink > 20, `canvas vide (${x.ink})`); assert.equal(x.markers, 0, 'pas de marqueurs dessous'); }
        });
        t(`[${tag}] ${m} : un déplacement reste rapide (${Math.round(M[m].ms)} ms)`, () => assert.ok(M[m].ms < 120, `${M[m].ms} ms`));
    }
    t(`[${tag}] ⚪ cercles : légende des tailles ; un clic = la bulle du lieu avec des noms`, () => { assert.match(M.prop.legend, /Taille = nombre/); assert.ok(M.prop.st.groups > 0); assert.ok(out.propBest, 'un cercle visible'); assert.match(out.propTip, /MAZAUD|LACOMBE|DURAND/); assert.doesNotMatch(out.propTip, /Personne #/); });
    t(`[${tag}] ⬢ alvéoles : légende et alvéoles`, () => { assert.match(M.hex.legend, /alvéole/); assert.ok(M.hex.st.groups > 0); });
    t(`[${tag}] 👤 un point par personne : naissance puis décès (gardé)`, () => { assert.match(M.person.legend, /Lieu de naissance/); assert.match(M.person.sub, /Naissance/); assert.equal(out.personDeath.saved, 'death'); assert.match(out.personDeath.legend, /Lieu de décès/); });
    t(`[${tag}] 〰 lignes de vie : des traits, légende naissance → mariage → décès`, () => { assert.ok(M.lines.st.lines > 0, JSON.stringify(M.lines.st)); assert.match(M.lines.legend, /mariage/); });
    t(`[${tag}] 🔤 couleur par nom : légende des noms`, () => assert.match(M.surname.legend, /MAZAUD/));
    t(`[${tag}] 🌳 branches : côtés puis 4 grands-parents (gardé)`, () => { assert.match(M.branch.legend, /Côté du père|Côté de la mère/); assert.equal(out.branchQ.saved, 'quarter'); assert.match(out.branchQ.legend, /Grand-(père|mère)/); });
    t(`[${tag}] 🪜 générations : G1…`, () => assert.match(M.gen.legend, /Génération 1/));
    t(`[${tag}] 🕰 siècles puis 50 ans (gardé)`, () => { assert.match(M.century.legend, /siècle/); assert.equal(out.century50.saved, 50); assert.match(out.century50.legend, /\d{4}–\d{4}/); });
    t(`[${tag}] ◌ contours des branches`, () => { assert.ok(M.hull.st.hulls > 0, JSON.stringify(M.hull.st)); assert.match(M.hull.legend, /Contour/); });
    t(`[${tag}] ◎ anneaux : choix de lieu commun, couleur (UI.colorField), ↶ Annuler, distances gardées`, () => {
        assert.ok(out.ringsUi.picker && out.ringsUi.color && out.ringsUi.inputs === 3, JSON.stringify(out.ringsUi));
        assert.equal(out.ringsPick.origin?.id, 5, JSON.stringify(out.ringsPick)); assert.match(out.ringsPick.legend, /Tulle/); assert.match(out.ringsPick.top, /km/);
        assert.ok(out.ringsUndo); assert.equal(out.ringsAfterUndo, null);
        assert.deepEqual(out.ringsKm.saved, [5, 15, 40]); assert.match(out.ringsKm.legend, /5 · 15 · 40 km/);
    });
    const O = out.opts;
    t(`[${tag}] № Sosa : des numéros sur la carte, légende`, () => { assert.match(O.sosa.top, /<rect[^>]*fill="#fff8db"/); assert.match(O.sosa.legend, /Sosa/); });
    t(`[${tag}] 🏷 noms des lieux`, () => { assert.match(O.labels.top, /Treignac|Chamberet|Eymoutiers|Tulle/); assert.match(O.labels.legend, /Noms des lieux/); });
    t(`[${tag}] ⏳ âge au décès : marqueurs nuancés, légende`, () => { assert.ok(O.age.aged > 0); assert.match(O.age.legend, /Âge au décès/); });
    t(`[${tag}] ✅ fiabilité : creux (sans source) et pointillés (hypothèse), légende`, () => { assert.ok(O.reliab.hollow > 0, JSON.stringify(O.reliab)); assert.match(O.reliab.legend, /Plein : sourcé/); });
    t(`[${tag}] 📏 échelle et nord`, () => { assert.match(O.scale.top, /cav-scale/); assert.match(O.scale.top, /cav-north/); assert.match(O.scale.legend, /Échelle/); });
    t(`[${tag}] 🔭 petite carte : là, et un clic y emmène`, () => { assert.ok(O.minimap.mini); assert.match(O.minimap.legend, /Petite carte/); assert.notDeepEqual(out.miniMove.after, out.miniMove.before); });
    t(`[${tag}] ⬆ ancêtres directs seulement (+ pastille de filtre)`, () => { assert.ok(O.ancestors.ids.length > 0); assert.ok(O.ancestors.ids.every(i => [1, 4, 5, 6, 7, 8, 9].includes(i)), O.ancestors.ids.join(',')); assert.match(O.ancestors.chip, /Ancêtres directs seulement/); });
    t(`[${tag}] 🏛 frontières de 1890 sous les points ; un déplacement ne refait pas les tracés`, () => { assert.ok(O.borders.paths > 0, JSON.stringify(O.borders).slice(0, 300)); assert.match(O.borders.legend, /Frontières de 1890/); assert.match(O.borders.sub, /1890/); assert.ok(out.bordersPan.same && out.bordersPan.moved, JSON.stringify(out.bordersPan)); });
    t(`[${tag}] ⛪ provinces puis diocèses de 1789 (gardé)`, () => { assert.ok(O.provinces.paths > 0); assert.match(O.provinces.legend, /Provinces de 1789/); assert.ok(O.dioceses.paths > 0); assert.match(O.dioceses.legend, /Diocèses de 1789/); assert.equal(O.dioceses.saved, 'dioceses'); });
    t(`[${tag}] 🖨 mode impression : fond clair, grands textes, légende complète, A4`, () => { assert.ok(O.print.cls && O.print.fs >= 15 && O.print.bodyShown && O.print.btn, JSON.stringify(O.print)); assert.match(out.printDoc, /A4 landscape/); assert.match(out.printDoc, /<section class="lg"><h2>Légende/); });
    t(`[${tag}] tout est gardé dans « genealogie-map-options »`, () => { for (const k of ['sosa', 'labels', 'age', 'reliab', 'scale', 'minimap', 'print']) assert.equal(out.saved[k], true, k); for (const k of ['ancestors', 'borders', 'provinces']) assert.equal(out.saved[k], false, k); assert.equal(out.saved.personPlace, 'death'); assert.equal(out.saved.branchMode, 'quarter'); assert.equal(out.saved.period, 50); assert.deepEqual(out.saved.rings, [5, 15, 40]); });
    t(`[${tag}] ⤓ l'image de la carte se fait`, () => assert.equal(out.exportOk, true));
    t(`[${tag}] pas de défilement de côté (affichages, options, sombre)`, () => { assert.ok(out.overflowModes <= 1, `${out.overflowModes}`); assert.ok(out.overflow <= 1, `${out.overflow}`); assert.ok(out.overflowDark <= 1, `${out.overflowDark}`); assert.ok(out.subRight <= 1, `${out.subRight}`); });
    t(`[${tag}] 🌙 sombre : réglages lisibles, coins carrés, ombre`, () => { assert.ok(out.dark, 'réglages des anneaux'); assert.notEqual(out.dark.bg, 'rgb(255, 255, 255)'); assert.equal(out.dark.radius, '0px'); assert.notEqual(out.dark.shadow, 'none'); });
    t(`[${tag}] jamais « Personne #… »`, () => assert.doesNotMatch(out.body, /Personne #\d/));
    t(`[${tag}] aucune erreur JS`, () => assert.deepEqual(out.errs, []));
}

(async () => {
    const only = process.argv.includes('--narrow') ? [{width: 390, height: 844}] : process.argv.includes('--wide') ? [{width: 1440, height: 900}] : [{width: 1440, height: 900}, {width: 390, height: 844}];
    for (const vp of only) {
        try { await run(vp); } catch (e) { results.push(['ÉCHEC', `${vp.width} px : arrêt`, e.stack || e.message]); }
    }
    for (const [s, n, m] of results) console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? `\n    ${m}` : ''}`);
    const bad = results.filter(r => r[0] !== 'ok').length;
    console.log(bad ? `\n${bad} échec(s) sur ${results.length}` : `\nTout est bon (${results.length} vérifications)`);
    process.exit(bad ? 1 : 0);
})();
