#!/usr/bin/env node
/* 🔍 Chercher dans les listes à ranger (assets/js/app-reorder-search.js, UI.reorderSearch ; docs/UI.md « Chercher dans une liste à ranger »).
 *  1. Sans navigateur : la logique (accents, plusieurs mots, surlignage, états, ligne gardée), jamais l'ordre ; chargement ; textes traduits.
 *  2. Navigateur : les pages de l'app et des Réglages, et chaque fenêtre ouverte par « Réorganiser / Réordonner / Organiser / Ranger / Colonnes… » :
 *     une liste de 8 éléments ou plus a sa case ; une recherche la réduit, ne déplace rien et n'enregistre rien ; effacer remet tout ;
 *     une seule barre de défilement, titre et bas en vue. Puis, en détail, « Réorganiser cette barre » (Carte) : noms clairs et clés gardées
 *     inchangées, nom près de l'icône, masquer une ligne trouvée (gardé après rechargement), ↑ pendant une recherche (ordre complet),
 *     glisser en pause, Échap en deux temps, états ; un réglage redessiné garde le texte ; aucune erreur JavaScript. Tout est revu en 390 px, sombre.
 *  Noms inventés : MAZAUD, LACOMBE.
 *   node tests/test-reorganiser-recherche.js        (LCNDA_SHOTS=dossier : des images de « Réorganiser cette barre », et de chaque fenêtre dans dossier/s/ ;
 *                                                    LCNDA_ONLY="^images|^390|^les pages des|^les Réglages" : seulement ces essais-là) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
let fails = 0;
const ONLY = process.env.LCNDA_ONLY ? new RegExp(process.env.LCNDA_ONLY, 'i') : null;
const t = async (name, fn) => { if (ONLY && !ONLY.test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/** les formes de listes que la visite doit rencontrer (≥ 8 éléments, base presque vide) */
const MUST = ['colonne', 'reordonner', 'ordre', 'panneau', 'tableau', 'reglages', 'palette', 'outils', 'disposition', 'especes', 'animal', 'types', 'adn', 'fonds', 'parties', 'fiche', 'champs', 'raccourcis'];

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const L = require('../assets/js/app-reorder-search.js');
    await t('la recherche : sans accents ni majuscules, plusieurs mots dans n’importe quel ordre', () => {
        assert.ok(L.match('evenement', 'Nombre d’Événements'));
        assert.ok(L.match('ICI parcelle', 'Parcelles du cadastre · Parcelle ici'));
        assert.ok(!L.match('parcelle rivière', 'Parcelle ici'));
        assert.ok(L.match('', 'tout')); assert.ok(L.match('   ', 'tout'));
        assert.ok(L.match('groupe nom', 'Nom', 'Groupe'), 'le groupe compte aussi');
    });
    await t('le surlignage : la place dans le texte d’origine, accents et signes composés compris', () => {
        const cut = (s, q) => L.spans(s, q).map(([a, b]) => s.slice(a, b));
        assert.deepStrictEqual(cut('Événements à l’église', 'eve egl'), ['Évé', 'égl']);
        assert.deepStrictEqual(cut('e\u0301te\u0301', 'ete'), ['e\u0301te\u0301']);
        assert.deepStrictEqual(cut('🗺️ Carte', 'carte'), ['Carte']);
        assert.deepStrictEqual(cut('banane', 'ana nan'), ['anan'], 'morceaux qui se touchent : un seul');
        assert.deepStrictEqual(L.spans('abc', ''), []);
    });
    await t('le tri des lignes : état et texte ; une ligne changée reste ; l’ordre n’est jamais touché', () => {
        const rows = [{text: 'Export', state: 'shown'}, {text: 'Exporter tout', state: 'hidden'}, {text: 'Aide', state: 'menu', kept: true}, {text: 'Autre', state: 'shown'}], copy = JSON.stringify(rows);
        assert.deepStrictEqual(L.filterRows(rows, {q: 'export', st: ''}), [true, true, true, false]);
        assert.deepStrictEqual(L.filterRows(rows, {q: 'export', st: 'hidden'}), [false, true, true, false]);
        assert.deepStrictEqual(L.filterRows(rows, {}), [true, true, true, true]);
        const tips = [{text: 'Fond de carte', more: 'Plan ou photo'}, {text: 'Calques', more: 'Ce que montre la carte'}, {text: 'Aide', more: ''}];
        assert.deepStrictEqual(L.filterRows(tips, {q: 'carte'}), [true, false, false], 'ce qui se lit passe avant les bulles d’aide'); assert.deepStrictEqual(L.filterRows(tips, {q: 'photo'}), [true, false, false]); assert.deepStrictEqual(L.filterRows(tips, {q: 'montre'}), [false, true, false], 'rien dans les noms : les bulles d’aide');
        assert.strictEqual(JSON.stringify(rows), copy);
        assert.strictEqual(L.MIN, 8);
    });
    await t('chargée, traduite (8 langues), jamais de dialogue du navigateur ni de réglage écrit', () => {
        const idx = read('index.php'), src = read('assets/js/app-reorder-search.js');
        assert.ok(idx.includes('assets/css/reorder-search.css?v=') && idx.indexOf('assets/js/app-reorder-search.js?v=') > idx.indexOf('assets/js/app-ui.js?v='));
        assert.ok(!/localStorage|\bconfirm\(|\balert\(|\bprompt\(|innerHTML = .*onclick/.test(src));
        const tsv = read('assets/i18n/src/reorganiser-recherche.tsv').split('\n').filter(Boolean);
        assert.ok(tsv.every(l => l.split(' ¦ ').length === 8));
        const en = JSON.parse(read('assets/i18n/en.json'));
        [...src.matchAll(/\bT\('([^']+)'/g)].forEach(m => assert.ok(en[m[1]] !== undefined, 'à traduire : ' + m[1]));
    });

    await t('nos noms (lc-rs-…, data-lrs-…) ne servent à personne d’autre, et notre style ne touche qu’à eux', () => {
        const dir = d => fs.readdirSync(path.join(root, d)).filter(f => /\.(js|css)$/.test(f)).map(f => `${d}/${f}`), others = [...dir('assets/js'), ...dir('assets/css')].filter(f => !/reorder-search|app-barres\.js$|app-reglages-recherche\.js$/.test(f)); // (app-barres.js écrit data-lrs-text ; app-reglages-recherche.js laisse .lc-rs-bar tranquille)
        assert.ok(others.length > 200); assert.deepStrictEqual(others.filter(f => /(?<![\w-])(lc-rs-|data-lrs-)/.test(read(f))), []);
        const css = read('assets/css/reorder-search.css').replace(/\/\*[\s\S]*?\*\//g, ''), sels = [...css.matchAll(/([^{}]+)\{/g)].map(m => m[1].trim()).filter(x => !x.startsWith('@'));
        assert.ok(sels.length > 15); assert.deepStrictEqual(sels.filter(x => !/lc-rs-|::highlight\(lc-reorder\)/.test(x)), [], 'une règle sans un de nos noms');
    });

    /* ═════════ 2. navigateur ═════════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null, phpRuntimeArgs = null;
    try { const ps = require('../electron/php-server.js'); phpPath = ps.findPhp([ps.devBundledPhp()]); phpRuntimeArgs = ps.phpRuntimeArgs; } catch (_) { phpPath = null; }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(fails ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rs-')); fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Marie','LACOMBE','female','deceased')");
$fiche = save_topic_sheet($pdo, ['title' => 'Les MAZAUD de Tulle', 'icon' => '📒', 'blocks' => [['type' => 'text', 'title' => 'En bref', 'text' => 'Les MAZAUD.']]])['id'];
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(1,?,'open')")->execute(['Le mariage de Pierre MAZAUD']); $inv = (int) $pdo->lastInsertId();
echo json_encode(['fiche' => $fiche, 'inv' => $inv]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/fiche/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch(), errs = [];
    const READY = () => window.LCNDA_APP?.state?.csrf && window.LCNDA_UI?.reorderSearch && window.LCNDA_UI?.bars && window.LCNDA_EXT?.fiches?.render;
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}}), p = await ctx.newPage(); p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(90000);
        p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        const load = async () => { await p.goto(base, {waitUntil: 'domcontentloaded'}); await p.waitForFunction(READY, null, {timeout: 90000}); await sleep(800); };
        await load();
        /** clair ou sombre comme le fait l’app : le thème et ses couleurs (data-theme tout seul laisse les cartes blanches) */
        const theme = async th => { const got = await p.evaluate(x => { const k = 'genealogie-design', d = JSON.parse(localStorage.getItem(k) || '{}'); d.preset = x === 'dark' ? 'dark' : 'portfolio'; d.themeMode = 'fixe'; localStorage.setItem(k, JSON.stringify(d)); window.LCNDA_APP.applyDesign(); return document.documentElement.dataset.theme || 'light'; }, th); assert.strictEqual(got, th); await sleep(150); };

        /** toutes les listes connues à l'écran : la case est là s'il le faut ; une recherche réduit, ne déplace rien, n'enregistre rien ; effacer remet tout */
        const check = () => p.evaluate(async () => {
            const UI = window.LCNDA_UI, S = UI.reorderSearch, wait = ms => new Promise(r => setTimeout(r, ms)), out = [], bad = [];
            S.scan(); await wait(30);
            const taken = [], dump = () => JSON.stringify(Object.entries({...localStorage}).filter(([k]) => /^(genealogie|lcnda)-/.test(k) && !/vus|recent|organiser|perf|last|seen|hash|chrono-act|baissait-ui|svk-daily|vault-reminded|cross-echo/.test(k)).sort()); // (où l'on est, les rappels du jour : l'app les note toute seule)
            const changed = was => { const a = new Map(JSON.parse(was)), b = new Map(JSON.parse(dump())); return [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k)).join(', '); };
            for (const rule of S.RULES) for (const list of document.querySelectorAll(rule.root)) {
                if (!list.isConnected || !list.getClientRects().length || list.closest('[data-lrs-off]') || taken.some(x => x.contains(list) || list.contains(x))) continue; taken.push(list);
                const rows = [...list.querySelectorAll(rule.row)].filter(r => !r.hidden), d = list.closest('dialog'), where = `${rule.id} · ${(d ? d.querySelector('h2')?.textContent : list.id || list.className) || '?'}`.slice(0, 70), c = S.of(list);
                if (rows.length < 8) { if (c && !c.bar.hidden) bad.push(where + ' : case pour ' + rows.length); continue; }
                if (!c || c.bar.hidden || !c.input.getClientRects().length) { out.push({id: rule.id, where, n: rows.length, st: ''}); bad.push(where + ' : pas de case (' + rows.length + ')'); continue; }
                const nb = [...c.bar.querySelectorAll('[data-lrs-st]')].map(x => Number(x.querySelector('small').textContent)); // Tous, Affichés (, Dans ⋯), Masqués
                out.push({id: rule.id, where, n: rows.length, st: nb.slice(1).join(' + ')});
                if (nb.length && (nb[0] !== rows.length || nb.slice(1).reduce((x, y) => x + y, 0) !== nb[0])) bad.push(`${where} : les états ne font pas le total (${nb.join(', ')})`);
                const nVis = () => rows.filter(r => r.getClientRects().length).length, order0 = rows.slice(), before = nVis(), saved = dump();
                const mid = rows[Math.floor(rows.length / 2)], said = e => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), t = []; while (w.nextNode()) if (e.matches('button') || !w.currentNode.parentElement.closest('button')) t.push(w.currentNode.data); return t.join(' ').trim(); } /* morceau par morceau : « 84 » et « Départs » côte à côte ne font pas un mot */, words = (said(mid.querySelector('b, strong, label, span:not([aria-hidden], .order-grip, .order-number)') || mid) || said(mid)).replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(w => w.length > 2).slice(0, 3).reverse().join(' ');
                const inputVal = [...mid.querySelectorAll('input[type="text"], input:not([type])')].map(i => i.value).find(Boolean), q = words || inputVal || '';
                if (q) { c.set({q: q.toLocaleUpperCase('fr')}); const n = nVis();
                    if (!mid.getClientRects().length && before === rows.length) bad.push(`${where} : « ${q} » ne trouve pas sa ligne`);
                    if (!n || n > before) bad.push(`${where} : ${n} lignes sur ${before} pour « ${q} »`); }
                c.set({q: 'zzqx introuvable'}); if (nVis()) bad.push(where + ' : des lignes restent'); if (c.empty.hidden) bad.push(where + ' : pas de phrase « Rien ne correspond »');
                c.clear(); await wait(20);
                if (nVis() !== before) bad.push(`${where} : effacer ne remet pas tout (${nVis()} / ${before})`);
                const now = [...list.querySelectorAll(rule.row)].filter(r => !r.hidden); if (now.length !== order0.length || now.some((r, i) => r !== order0[i])) bad.push(where + ' : ordre changé');
                if (dump() !== saved) bad.push(`${where} : un réglage a été enregistré (${changed(saved)})`);
                const br = c.bar.getBoundingClientRect(), lr = list.getBoundingClientRect(), fr = c.input.closest('.ui-search').getBoundingClientRect(), nr = c.count.getBoundingClientRect(), px = r => `${Math.round(r.width)} × ${Math.round(r.height)}`; // (une case écrasée marche encore, mais ne se lit pas)
                if (br.width < Math.min(lr.width, list.parentElement.clientWidth, innerWidth) * .9 - 2 || fr.width < 120 || fr.height < 30) bad.push(`${where} : case trop petite (${px(br)}, champ ${px(fr)}, liste ${px(lr)})`);
                if (nr.left < fr.right - 1 && nr.top < fr.bottom && nr.bottom > fr.top) bad.push(where + ' : le nombre est écrit sur la case');
                const ls = getComputedStyle(list), pad = k => (parseFloat(ls.borderLeftWidth) > 0 ? 0 : parseFloat(ls[k]) || 0), box = getComputedStyle(c.bar.parentElement), off = k => (parseFloat(box[`border${k}Width`]) > 0 && parseFloat(box[`padding${k}`]) < 8 ? 10 : 0) /* (dans un cadre sans marge, elle s'écarte du trait) */, left = Math.max(br.left + off('Left'), lr.left + pad('paddingLeft')), right = Math.min(br.right - off('Right'), lr.right - pad('paddingRight')), line = c.bar.querySelector('.lc-rs-line').getBoundingClientRect();
                if (Math.abs(fr.left - left) > 2 || Math.abs(line.right - right) > 2) bad.push(`${where} : la case n’est pas aux bords de la liste (${Math.round(fr.left)} → ${Math.round(line.right)} au lieu de ${Math.round(left)} → ${Math.round(right)})`);
                if (d && fr.left - d.getBoundingClientRect().left < 8) bad.push(`${where} : la case touche le bord de la fenêtre`);
                if (br.right > innerWidth + 1 || br.left < -1) bad.push(`${where} : la case sort de l’écran (${Math.round(br.left)} → ${Math.round(br.right)} / ${innerWidth})`);
                if (c.bar.scrollWidth > c.bar.clientWidth + 1) { const R = c.bar.getBoundingClientRect().right; bad.push(`${where} : la case dépasse (${c.bar.scrollWidth} / ${c.bar.clientWidth} : ${[...c.bar.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > R + 1).map(e => e.className || e.tagName).join(' ; ').slice(0, 120)})`); }
            }
            document.querySelectorAll('dialog.lc-rs-win[open]').forEach(d => {
                const inner = [d, ...d.querySelectorAll('*')].filter(e => { const o = getComputedStyle(e).overflowY; return (o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1 && e.clientHeight > 40 && !e.matches('textarea, select'); });
                const nested = inner.filter(e => inner.some(x => x !== e && x.contains(e))), h = d.querySelector('h2')?.textContent;
                if (nested.length) bad.push(`${h} : ${nested.length + 1} barres de défilement (${nested.map(e => e.className || e.tagName).join(' ; ').slice(0, 80)})`);
                const vh = innerHeight, head = d.querySelector('.modal-head'), foot = d.querySelector('.modal-actions'); d.scrollTop = 200;
                [head, foot].forEach(e => { if (!e || !e.getClientRects().length || getComputedStyle(e).position !== 'sticky') return; const r = e.getBoundingClientRect(); if (r.top < -1 || r.bottom > vh + 1) bad.push(`${h} : ${e.className} hors de vue`); }); d.scrollTop = 0;
            });
            return {out, bad};
        });
        const RE = /Réorganiser|Réordonner|Organiser|Ranger|Personnaliser|Colonnes|Boutons de l/.source;
        const found = new Map(), all = new Map(), bad = new Set(), shot = new Set(), tried = {1280: new Set(), 390: new Set()};
        const slug = x => x.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).toLowerCase(), SHOTS = process.env.LCNDA_SHOTS;
        const note = async (r, at) => { const w = p.viewportSize().width, neuf = r.out.filter(x => !shot.has(w + x.where));
            r.out.forEach(x => { if (!found.has(x.where)) found.set(x.where, {...x, at}); if (!all.has(x.where)) { all.set(x.where, x); console.log(`    ${x.n}${x.st ? ` (états ${x.st})` : ''} · ${x.where}  (${at})`); } });
            r.bad.forEach(x => { const m = `${at} (${w} px) → ${x}`; if (!bad.has(m)) console.log('  ! ' + m); bad.add(m); }); neuf.forEach(x => shot.add(w + x.where));
            if (SHOTS && neuf.length) { fs.mkdirSync(path.join(SHOTS, 's'), {recursive: true}); // une image de chaque fenêtre, une recherche tapée
                await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1), b = [...(d || document).querySelectorAll('.lc-rs-bar:not([hidden])')].find(x => x.getClientRects().length); if (!b) return; const i = b.querySelector('[data-lrs-q]'); i.value = 'a'; i.dispatchEvent(new Event('input', {bubbles: true})); b.scrollIntoView({block: 'center'}); });
                await sleep(200); await p.screenshot({path: path.join(SHOTS, 's', `${slug(neuf[0].id + ' ' + at)}-${p.viewportSize().width}.png`)}).catch(() => {}); await p.evaluate(() => document.querySelectorAll('.lc-rs-bar:not([hidden]) .ui-search-clear').forEach(b => b.click())); await sleep(100); } };
        const closeAll = () => p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.ui-actmenu').forEach(m => m.remove()); });
        const visit = async at => {
            await note(await check(), at);
            const list = await p.evaluate(re => { const RX = new RegExp(re); document.querySelectorAll('[data-t-op]').forEach(x => x.removeAttribute('data-t-op'));
                return [...document.querySelectorAll('#workspace button, #sidebar-content button, .sidebar button')].filter(b => !b.closest('.lc-rs-bar') && RX.test(`${b.textContent} ${b.title} ${b.getAttribute('aria-label') || ''}`)).map((b, i) => { b.dataset.tOp = i;
                    return [b.id, ...[...b.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-t-op').map(a => a.name), b.closest('[data-bar-key]')?.dataset.barKey || '', (b.textContent.trim() || b.title).slice(0, 40)].join('|'); }); }, RE);
            const seen = tried[p.viewportSize().width];
            for (let i = 0; i < list.length; i++) { if (seen.has(list[i])) continue; seen.add(list[i]);
                await p.evaluate(k => document.querySelector(`[data-t-op="${k}"]`)?.click(), i); await sleep(350);
                if (await p.evaluate(() => !!document.querySelector('dialog[open]'))) await note(await check(), `${at} › ${list[i].split('|').pop()}`);
                await closeAll(); await sleep(60); }
        };
        /* ── « Réorganiser cette barre » de la Carte, en détail ── */
        const DLG = 'dialog.bar-cfg-dlg[open]', Q = `${DLG} .bar-cfg-main [data-lrs-q]`;
        const openBar = async () => { await closeAll(); await p.evaluate(() => window.LCNDA_APP.setModule('carte')); await p.waitForSelector('.map-layout .tool-strip[data-bar-key] [data-bar-item]', {state: 'attached', timeout: 30000}); await sleep(1500);
            await p.evaluate(() => window.LCNDA_UI.bars.open(document.querySelector('.map-layout .tool-strip'))); await p.waitForSelector(Q); await sleep(500); };
        const rows = () => p.$$eval(`${DLG} [data-bar-list] > .order-row`, rs => rs.map(r => ({k: r.dataset.orderKey, n: r.querySelector('.order-number').textContent, st: r.querySelector('[data-hh-st].is-active').dataset.hhSt, name: r.querySelector('b').textContent.trim(), ico: r.querySelector('.lc-hh-ico').textContent.trim(), vis: r.getClientRects().length > 0})));
        const shown = async () => (await rows()).filter(r => r.vis);
        const type = async s => { await p.fill(Q, s); await sleep(250); };
        const saved = () => p.evaluate(() => { const o = JSON.parse(localStorage.getItem('genealogie-barres') || '{}'); return o[document.querySelector('.map-layout .tool-strip').dataset.barKey] || null; });
        await t('Carte : des noms clairs, jamais « • », le nom près de l’icône ; les clés gardées ne changent pas', async () => {
            await openBar(); const R = await rows();
            assert.ok(R.length >= 8, String(R.length));
            for (const r of R) { assert.ok(r.name && !/[•▾]/.test(r.name + r.ico) && !/^\d/.test(r.name), JSON.stringify(r)); }
            assert.ok(R.some(r => r.name === 'Parcelles du cadastre et « Parcelle ici »' && r.k === 'in:cad-layer'), JSON.stringify(R.map(r => r.k + '=' + r.name)));
            assert.ok(R.some(r => r.name === 'Outils de la carte et mes couches' && r.k === 'in:cpo-tools'));
            assert.ok(R.some(r => r.name === 'Nombre de points sur la carte' && r.k === 't:evt'));
            const keys = await p.evaluate(() => { const src = document.querySelector('.map-layout .tool-strip'), mk = strip => { const c = src.cloneNode(true); c.querySelectorAll('*').forEach(e => { ['barItem', 'barN', 'barDef', 'barLabel'].forEach(k => delete e.dataset[k]); if (strip) e.removeAttribute('data-bar-name'); }); c.querySelector(':scope > details.ui-ph-more')?.remove(); c.removeAttribute('data-bar-key'); document.body.appendChild(c); window.LCNDA_UI.bars.tool(c, 'essai:' + strip, {tool: true}); const ks = [...c.querySelectorAll('[data-bar-item]')].map(e => e.dataset.barItem); c.remove(); return ks; }; return [mk(false), mk(true)]; });
            assert.ok(keys[0].length > 5); assert.deepStrictEqual(keys[0], keys[1], 'avec ou sans data-bar-name : les mêmes clés');
            const gaps = await p.$$eval(`${DLG} [data-bar-list] > .order-row`, rs => rs.map(r => { const g = document.createRange(); g.selectNodeContents(r.querySelector('b')); return Math.round(g.getBoundingClientRect().left - r.querySelector('.order-number').getBoundingClientRect().right); }));
            assert.ok(gaps.every(g => g >= 0 && g <= 60), 'numéro, icône, nom côte à côte : ' + gaps.join(','));
        });
        let first = [];
        await t('chercher, puis masquer la ligne trouvée : elle reste là, c’est gardé, et toujours vrai après rechargement', async () => {
            first = await rows(); await type('ICI parcélle'); let v = await shown();
            assert.deepStrictEqual(v.map(r => r.k), ['in:cad-layer']);
            assert.strictEqual(await p.textContent(`${DLG} .bar-cfg-main .lc-rs-count`), `1 sur ${first.length}`);
            assert.strictEqual(v[0].n, first.find(r => r.k === 'in:cad-layer').n, 'le numéro : la vraie place');
            assert.strictEqual(await saved(), null, 'chercher n’enregistre rien');
            await p.click(`${DLG} [data-order-key="in:cad-layer"] [data-hh-st="hidden"]`); await sleep(500);
            assert.strictEqual((await saved()).st['in:cad-layer'], 'hidden');
            assert.deepStrictEqual((await shown()).map(r => r.k), ['in:cad-layer']); assert.strictEqual(await p.inputValue(Q), 'ICI parcélle');
            await type(''); assert.deepStrictEqual((await rows()).map(r => [r.k, r.vis]), first.map(r => [r.k, true]), 'tout est revenu, dans le même ordre');
            await load(); await openBar(); assert.strictEqual((await rows()).find(r => r.k === 'in:cad-layer').st, 'hidden');
            assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.map-layout .cad-ctl')).display), 'none', 'et vraiment caché dans la barre');
        });
        await t('Tous / Affichés / Dans ⋯ / Masqués : leurs nombres ; une ligne remise reste jusqu’au prochain choix', async () => {
            assert.match(await p.textContent(`${DLG} .bar-cfg-main [data-lrs-st="hidden"]`), /Masqués\s*1$/);
            await p.click(`${DLG} .bar-cfg-main [data-lrs-st="hidden"]`); await sleep(150);
            assert.deepStrictEqual((await shown()).map(r => r.k), ['in:cad-layer']);
            await p.click(`${DLG} [data-order-key="in:cad-layer"] [data-hh-st="button"]`); await sleep(400);
            assert.deepStrictEqual((await shown()).map(r => r.k), ['in:cad-layer'], 'toujours là');
            await p.click(`${DLG} .bar-cfg-main [data-lrs-st=""]`); await sleep(150); assert.strictEqual((await shown()).length, first.length);
        });
        await t('↑ pendant une recherche : un cran dans l’ordre complet, le numéro suit ; Alt + ↓ sur ⠿ le remet ; glisser est en pause', async () => {
            const b4 = (await rows()).map(r => r.k), i = b4.indexOf('in:cpo-tools'); assert.ok(i > 0);
            await type('mes couches'); assert.deepStrictEqual((await shown()).map(r => r.k), ['in:cpo-tools']);
            assert.ok(await p.isVisible(`${DLG} .bar-cfg-main .lc-rs-note`), 'la phrase « Glisser est en pause »');
            assert.strictEqual(await p.evaluate(d => { const g = document.querySelector(`${d} [data-order-key="in:cpo-tools"] .order-grip`); return getComputedStyle(g).cursor; }, DLG), 'not-allowed');
            await p.click(`${DLG} [data-order-key="in:cpo-tools"] [data-hh-move="-1"]`); await sleep(400);
            const want = b4.slice(); [want[i - 1], want[i]] = [want[i], want[i - 1]];
            const r1 = await rows(); assert.deepStrictEqual(r1.map(r => r.k), want); assert.deepStrictEqual((await saved()).order.slice(0, want.length), want);
            assert.strictEqual(r1[i - 1].n, String(i).padStart(2, '0')); assert.strictEqual((await shown()).length, 1);
            await p.focus(`${DLG} [data-order-key="in:cpo-tools"] .order-grip`); await p.keyboard.press('Alt+ArrowDown'); await sleep(600);
            assert.deepStrictEqual((await rows()).map(r => r.k), b4);
            const box = await p.locator(`${DLG} [data-order-key="in:cpo-tools"] .order-grip`).boundingBox(); await p.mouse.move(box.x + 5, box.y + 5); await p.mouse.down(); await p.mouse.move(box.x + 5, box.y + 90, {steps: 5}); await p.mouse.up(); await sleep(300);
            assert.deepStrictEqual((await rows()).map(r => r.k), b4, 'glisser ne range rien');
        });
        await t('Échap : d’abord la recherche, ensuite la fenêtre ; Entrée ne ferme rien ; × efface ; rien trouvé : « Vider la recherche »', async () => {
            await p.focus(Q); await p.keyboard.press('Enter'); await sleep(150); assert.ok(await p.isVisible(DLG));
            await p.keyboard.press('Escape'); await sleep(200); assert.ok(await p.isVisible(DLG)); assert.strictEqual(await p.inputValue(Q), ''); assert.strictEqual((await shown()).length, first.length);
            await type('zzz'); assert.ok(await p.isVisible(`${DLG} .bar-cfg-main .lc-rs-empty`)); await p.click(`${DLG} .bar-cfg-main .lc-rs-empty [data-lrs-clear]`); await sleep(200); assert.strictEqual((await shown()).length, first.length);
            await type('carte'); await p.click(`${DLG} .bar-cfg-main .ui-search-clear`); await sleep(250); assert.strictEqual((await shown()).length, first.length);
            await p.focus(Q); await p.keyboard.press('Escape'); await sleep(300); assert.ok(!(await p.isVisible(DLG)), 'vide : la fenêtre se ferme');
        });
        await t('une barre de défilement, titre, case et bas en vue quand on descend', async () => {
            await p.setViewportSize({width: 1280, height: 560}); await openBar();
            await p.evaluate(d => { document.querySelector(d).scrollTop = 260; }, DLG); await sleep(150);
            const g = await p.evaluate(d => { const D = document.querySelector(d), r = s => { const x = D.querySelector(s).getBoundingClientRect(); return [x.top, x.bottom]; }; return {dlg: [D.getBoundingClientRect().top, D.getBoundingClientRect().bottom], scr: D.scrollTop, body: getComputedStyle(D.querySelector('.h-dialog-body')).overflowY, head: r('.modal-head'), bar: r('.bar-cfg-main .lc-rs-bar'), foot: r('.modal-actions')}; }, DLG);
            assert.ok(g.scr > 100, JSON.stringify(g)); assert.strictEqual(g.body, 'visible');
            assert.ok(g.head[0] >= g.dlg[0] - 1 && g.foot[1] <= g.dlg[1] + 1 && Math.abs(g.bar[0] - g.head[1]) <= 2, JSON.stringify(g));
        });
        await t('une page de réglages redessinée garde le texte cherché et le curseur', async () => {
            await closeAll(); await p.setViewportSize({width: 1280, height: 900});
            const r = await p.evaluate(async () => { const box = document.createElement('div'); document.getElementById('workspace').appendChild(box); const wait = ms => new Promise(r => setTimeout(r, ms));
                const draw = () => { box.innerHTML = `<div class="order-list" id="essai-rs">${Array.from({length: 12}, (_, i) => `<div class="order-row" data-order-key="k${i}"><b>Ligne ${i} ${i % 5 ? '' : 'été'}</b><input type="checkbox" checked></div>`).join('')}</div>`; };
                const vis = () => [...box.querySelectorAll('.order-row')].filter(x => x.getClientRects().length).map(x => x.dataset.orderKey);
                draw(); await wait(120); const inp = box.querySelector('[data-lrs-q]'); inp.focus(); inp.value = 'ete'; inp.dispatchEvent(new Event('input', {bubbles: true})); await wait(150); const a = vis(); draw(); await wait(150);
                const n = box.querySelector('[data-lrs-q]'), out = {a, b: vis(), val: n?.value, focus: document.activeElement === n, neuf: n !== inp}; box.remove(); return out; });
            assert.deepStrictEqual(r, {a: ['k0', 'k5', 'k10'], b: ['k0', 'k5', 'k10'], val: 'ete', focus: true, neuf: true});
        });
        const shots = process.env.LCNDA_SHOTS;
        if (shots) await t('images : « Réorganiser cette barre », au clair et au sombre', async () => {
            await closeAll(); await p.setViewportSize({width: 1280, height: 900}); await p.evaluate(() => localStorage.removeItem('genealogie-barres'));
            for (const [th, name] of [['light', 'clair'], ['dark', 'sombre']]) { await theme(th); await openBar(); if (th === 'light') await p.screenshot({path: path.join(shots, 'barre-1280-tout.png')}); await type('car'); await p.screenshot({path: path.join(shots, `barre-1280-${name}.png`)}); }
            await theme('light');
        });
        await t('390 px, sombre : rien ne dépasse, la case ne prend pas le curseur toute seule', async () => {
            await closeAll(); await p.setViewportSize({width: 390, height: 844}); await theme('dark'); await openBar();
            const g = await p.evaluate(d => { const D = document.querySelector(d), b = D.querySelector('.lc-rs-bar'); return {doc: document.documentElement.scrollWidth - innerWidth, dlg: D.scrollWidth - D.clientWidth, right: b.getBoundingClientRect().right - innerWidth, field: Math.round(b.querySelector('.ui-search').getBoundingClientRect().width), over: [...b.querySelectorAll('button')].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.textContent), focus: !!document.activeElement.closest?.('.lc-rs-bar'), bg: getComputedStyle(b).backgroundColor}; }, DLG);
            await type('car'); const up = await p.evaluate(d => { const D = document.querySelector(d), b = D.querySelector('.lc-rs-bar').getBoundingClientRect(), r = [...D.querySelectorAll('[data-bar-list] > .order-row')].find(x => x.getClientRects().length).getBoundingClientRect(); return {under: Math.round(b.top - D.querySelector('.modal-head').getBoundingClientRect().bottom), row: Math.round(r.top), h: innerHeight}; }, DLG);
            if (shots) { await p.screenshot({path: path.join(shots, 'barre-390-sombre.png')}); await theme('light'); await p.screenshot({path: path.join(shots, 'barre-390-clair.png')}); await theme('dark'); }
            assert.ok(g.field >= 180, `la case : ${g.field} px`); assert.ok(g.doc <= 0 && g.dlg <= 0 && g.right <= 0, JSON.stringify(g)); assert.deepStrictEqual(g.over, []); assert.ok(!g.focus, 'pas de curseur tout seul');
            assert.ok(up.row < up.h * .6, 'téléphone : dès la première lettre, les résultats se voient dans le haut de l’écran ' + JSON.stringify(up));
            assert.ok(g.bg.match(/\d+/g).slice(0, 3).every(x => Number(x) < 70), g.bg);
        });
        await t('la petite barre d’avancement des recueils (.rs-bar), les notes (.rs-note, .rs-empty) : rien de notre style ne les touche', async () => {
            await closeAll(); await p.setViewportSize({width: 1280, height: 900}); await theme('light'); await p.evaluate(() => window.LCNDA_APP.setModule('recueils')); await sleep(800);
            const g = await p.evaluate(() => { const box = document.createElement('div'); box.id = 'essai-recueil'; box.style.cssText = 'padding:16px;width:420px'; // (le HTML de heritage-recueil-sommaire.js et de heritage-reseau.js)
                box.innerHTML = '<p><span class="rs-prog"><span class="rs-bar"><i class="is-doing" style="width:50%"></i></span><small>4/8</small></span></p><p><span class="rs-prog"><span class="rs-bar"><i class="is-full" style="width:100%"></i></span><small>8/8</small></span></p><p class="rs-note">Une note du sommaire.</p><p class="muted rs-empty">Personne pour l’instant.</p>';
                document.getElementById('workspace').prepend(box); const els = [...box.querySelectorAll('.rs-bar, .rs-bar i, .rs-note, .rs-empty')], all = () => JSON.stringify(els.map(e => { const c = getComputedStyle(e); return [...c].map(k => k + ':' + c.getPropertyValue(k)); }));
                const mine = [...document.styleSheets].find(x => /reorder-search\.css/.test(x.href || '')), avec = all(); mine.disabled = true; const sans = all(); mine.disabled = false;
                const b = box.querySelector('.rs-bar'), r = b.getBoundingClientRect(), i = b.querySelector('i').getBoundingClientRect(); return {same: avec === sans, w: Math.round(r.width), h: Math.round(r.height), half: Math.round(i.width / r.width * 100), pos: getComputedStyle(b).position}; });
            if (process.env.LCNDA_SHOTS) await p.locator('#essai-recueil').screenshot({path: path.join(process.env.LCNDA_SHOTS, 'recueil-avancement.png')});
            await p.evaluate(() => document.getElementById('essai-recueil').remove());
            assert.ok(g.same, 'avec ou sans notre style : la même allure'); assert.ok(g.w >= 68 && g.w <= 74 && g.h >= 7 && g.h <= 12 && g.half >= 44 && g.half <= 52 && g.pos === 'static', JSON.stringify(g));
        });

        const cfgPage = async tab => { await closeAll(); await p.evaluate(x => { const A = window.LCNDA_APP; A.state.maintenanceTab = x; return A.setModule('maintenance'); }, tab); await sleep(900); };
        const PAGES = ['nav_menus', 'designs', 'design_maps', 'montage_prefs', 'pet_prefs', 'dna_prefs'];
        await t('les pages des Réglages : en descendant, la case reste entière, sous « Chercher dans cette page » ; sa couleur est celle du fond, au clair et au sombre', async () => {
            await p.setViewportSize({width: 1280, height: 900}); const bad = []; let both = 0;
            for (const th of ['light', 'dark']) { await theme(th);
                for (const tab of th === 'light' ? PAGES : PAGES.slice(0, 2)) { await cfgPage(tab);
                    const g = await p.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), bar = [...document.querySelectorAll('#workspace .lc-rs-bar:not([hidden])')].find(b => b.getClientRects().length); if (!bar) return null;
                        const list = bar.nextElementSibling, c = window.LCNDA_UI.reorderSearch.of(list), rows = c.rows(), y0 = bar.getBoundingClientRect().top; rows[Math.floor(rows.length / 2)].scrollIntoView({block: 'center'}); await wait(350);
                        const f = c.input.closest('.ui-search').getBoundingClientRect(), b = bar.getBoundingClientRect(), l6 = document.querySelector('#workspace .ui-l6'), at = (x, y) => bar.contains(document.elementFromPoint(x, y));
                        let e = bar.parentElement; while (e && /^rgba|transparent/.test(getComputedStyle(e).backgroundColor)) e = e.parentElement;
                        return {n: rows.length, moved: Math.round(y0 - rows[0].getBoundingClientRect().top), l6: l6 ? Math.round(l6.getBoundingClientRect().bottom) : 0, top: Math.round(b.top), seen: at(f.left + 40, f.top + 4) && at(f.left + f.width / 2, f.top + f.height / 2) && at(f.left + 40, b.bottom - 6), who: [[f.left + 40, f.top + 4], [f.left + f.width / 2, f.top + f.height / 2], [f.left + 40, b.bottom - 6]].map(([x, y]) => document.elementFromPoint(x, y)).filter(e => !bar.contains(e)).map(e => e && `${e.tagName}.${String(e.className).slice(0, 50)}`).join(' ; '), bg: getComputedStyle(bar).backgroundColor, want: getComputedStyle(e).backgroundColor}; });
                    console.log(`    ${tab} (${th}) : ${g ? JSON.stringify(g) : 'pas de liste'}`); if (!g) continue; if (g.l6 && g.moved > 200) both++;
                    if (!g.seen) bad.push(`${tab} (${th}) : la case est recouverte (${g.who})`); if (g.l6 && g.moved > 200 && g.top < g.l6 - 1) bad.push(`${tab} (${th}) : la case passe sous « Chercher dans cette page »`); if (g.bg !== g.want) bad.push(`${tab} (${th}) : fond ${g.bg}, attendu ${g.want}`); } 
                if (shots) await p.screenshot({path: path.join(shots, `reglages-1280-${th === 'light' ? 'clair' : 'sombre'}.png`)}); }
            await theme('light'); assert.deepStrictEqual(bad, []); assert.ok(both >= 1, 'une page avec les deux recherches');
        });
        await t('les Réglages : une ligne changée pendant une recherche reste sous le doigt, même si la page se redessine', async () => {
            const bad = [];
            for (const tab of ['designs', 'nav_menus', 'dna_prefs']) { await cfgPage(tab);
                const g = await p.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), S = window.LCNDA_UI.reorderSearch, bar = [...document.querySelectorAll('#workspace .lc-rs-bar:not([hidden])')].find(b => b.getClientRects().length); if (!bar) return null;
                    const list = bar.nextElementSibling, c = S.of(list); c.set({q: 'e'}); await wait(150); const vis = c.rows().filter(r => r.getClientRects().length), row = vis[Math.floor(vis.length / 2)]; row.scrollIntoView({block: 'center'}); await wait(200);
                    const name = r => (r.querySelector('b')?.textContent || r.textContent).trim(), who = name(row), y = row.getBoundingClientRect().top, b = row.querySelector('[data-hh-st="hidden"], [data-mc-st="hidden"], input[type="checkbox"], [data-eye], [class*="-eye"]'); if (!b) return {who, none: true}; b.click(); await wait(1200);
                    const c2 = [...document.querySelectorAll('#workspace .lc-rs-bar:not([hidden])')].filter(x => x.getClientRects().length).map(x => S.of(x.nextElementSibling)).find(x => x?.q === 'e'), r2 = c2?.rows().find(r => name(r) === who); return {who, redrawn: c2 !== c, q: c2?.q, dy: r2?.getClientRects().length ? Math.round(r2.getBoundingClientRect().top - y) : null}; });
                console.log(`    ${tab} : ${JSON.stringify(g)}`); if (g && !g.none && (g.q !== 'e' || g.dy === null || Math.abs(g.dy) > 6)) bad.push(`${tab} : ${JSON.stringify(g)}`); }
            assert.deepStrictEqual(bad, []);
        });
        await t('les Réglages : « Réordonner les pages » (une liste avec sa marge) : la case est aux bords des lignes, pas à ceux de la fenêtre', async () => {
            await cfgPage('nav_menus'); await p.evaluate(() => document.getElementById('maintenance-reorder').click()); await sleep(900); const r = await check(); assert.deepStrictEqual(r.bad, []); assert.ok(r.out.length, 'une liste');
            if (shots) { await p.evaluate(() => { const i = document.querySelector('dialog[open] [data-lrs-q]'); i.value = 'cart'; i.dispatchEvent(new Event('input', {bubbles: true})); }); await sleep(500); await p.screenshot({path: path.join(shots, 'reglages-pages-1280-clair.png')}); }
            await closeAll();
        });

        /* ── toutes les pages, toutes les fenêtres : à 1280 px, puis en 390 px sombre celles où il y a une liste ── */
        const go = (name, ms, fn, arg) => ({name, ms, run: () => p.evaluate(fn, arg).catch(() => {})});
        const WINS = [
            ['Champs → Ranger', () => window.LCNDA_FIELDS.openRanger()],
            ['un menu ⋯', () => window.LCNDA_UI.menus.open('t:essai', Array.from({length: 12}, (_, i) => ({key: 'l:e' + i, g: i > 6 ? 1 : 0, label: 'Action numéro ' + 'abcdefghijkl'[i].repeat(3), icon: i ? '✎' : '', danger: false})), 'Essai')],
            ['Aller vers', () => window.LCNDA_UI.allerVers.openDialog({key: 'listes', kind: 'listes'})],
            ['Raccourcis', () => { const d = document.createElement('dialog'); d.className = 'modal'; d.innerHTML = '<div class="modal-head"><h2>Raccourcis</h2></div><div class="h-dialog-body"></div>'; /* (l'éditeur vit toujours dans le corps d'une fenêtre : openDialog) */ d.lastElementChild.innerHTML = window.LCNDA_EXT.shortcuts.editorHtml({links: Array.from({length: 10}, (_, i) => ({id: 'l_essai' + i, target: 'module:carte', label: 'Raccourci ' + 'abcdefghij'[i].repeat(3)}))}); document.body.appendChild(d); d.showModal(); }],
        ];
        const size = async (width, height, th) => { await closeAll(); await p.setViewportSize({width, height}); await theme(th); };
        const tour = async (pages, wins) => {
            for (const g of pages) { await g.run(); await sleep(g.ms); await p.waitForFunction(() => ![...document.querySelectorAll('#workspace .ui-spinner')].some(x => x.getClientRects().length), null, {timeout: 6000}).catch(() => {}); await visit(g.name).catch(e => bad.add(`${g.name} : ${e.message.split('\n')[0]}`)); }
            // ce qui ne s'ouvre pas par un bouton de ces pages : les sortes de champs, un menu ⋯, « Aller vers », les raccourcis
            for (const [name, fn] of wins) { await closeAll(); try { await p.evaluate(fn); await sleep(600); await note(await check(), name); } catch (e) { bad.add(`${name} : ${e.message.split('\n')[0]}`); } }
            await closeAll();
        };
        /** 1280 px au clair, puis 390 px au sombre là où il y a une liste */
        const both = async (pages, wins) => { bad.clear(); found.clear(); await size(1280, 900, 'light'); await tour(pages, wins); const n = found.size, hit = new Set([...found.values()].map(x => x.at.split(' › ')[0]));
            found.clear(); await size(390, 844, 'dark'); await tour(pages.filter(g => hit.has(g.name)), wins);
            console.log(`  ${n} listes de 8 éléments ou plus à 1280 px, ${found.size} revues à 390 px`); assert.deepStrictEqual([...bad], []); assert.ok(found.size >= n - 3, `${found.size} sur ${n}`); };
        const FIRST = new Set(['dashboard', 'successoral', 'suivi', 'graphiques', 'carte', 'listes', 'recherche', 'donnees', 'adn', ...['design_maps', 'nav_menus', 'montage_prefs', 'pet_prefs', 'diagram_kinds', 'atelier', 'dna_prefs', 'export', 'designs', 'connexions'].map(x => 'Réglages : ' + x), 'Réglages : éditeur des fiches']);
        let pages = [];
        await t('les grandes fenêtres à ranger, à 1280 px puis en 390 px sombre : case dès 8 éléments, bien dessinée ; recherche ; rien d’enregistré ; une seule barre de défilement', async () => {
            await size(1280, 900, 'light');
            const mods = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-module]')].map(b => b.dataset.module))]);
            const tabs = await p.evaluate(() => [...new Set([...(window.LCNDA_APP.orderedMaintenanceTabs?.() || []).map(x => x[0]), ...Object.keys(window.LCNDA_EXT.maintenance || {})])]);
            assert.ok(mods.length > 15 && tabs.length > 20, `${mods.length} pages, ${tabs.length} pages des Réglages`);
            const cfg = x => { const A = window.LCNDA_APP; A.state.maintenanceTab = x; return A.setModule('maintenance'); };
            pages = [...mods.map(m => go(m, 700, x => window.LCNDA_APP.setModule(x), m)),
                go('une fiche', 1000, id => { window.LCNDA_APP.state.ficheId = id; return window.LCNDA_APP.setModule('fiches'); }, ID.fiche),
                ...tabs.map(m => go('Réglages : ' + m, 400, cfg, m)), go('Réglages : éditeur des fiches', 2500, x => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'design_sheets'; A.state.fsecFocus = x; return A.setModule('maintenance'); }, 'fsec-blocks'), // (page rangée en onglets : on ouvre « Sections et blocs »)
                go('une personne', 1500, async () => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; await A.setModule('personnes'); await A.selectPerson(1, false); })];
            await both(pages.filter(g => FIRST.has(g.name)), WINS);
        });
        await t('toutes les autres pages et leurs fenêtres, pareil ; chaque forme de liste a été rencontrée', async () => {
            assert.ok(pages.length, 'la liste des pages'); await both(pages.filter(g => !FIRST.has(g.name)), []);
            const ids = new Set([...all.values()].map(x => x.id)); for (const id of MUST) assert.ok(ids.has(id), 'pas rencontrée : ' + id);
        });
        await t('aucune erreur JavaScript', () => assert.deepStrictEqual([...new Set(errs)], []));
    } finally { await browser.close().catch(() => {}); proc.kill(); await sleep(200); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'Tout est bon.'); process.exit(fails ? 1 : 0);
})();
