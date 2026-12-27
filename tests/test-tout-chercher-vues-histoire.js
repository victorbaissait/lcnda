'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — l'historique des fiches ouvertes et la vue « 🌳 Arbre » :   node tests/test-tout-chercher-vues-histoire.js
 *  · ouvrir une fiche la note (lib/fiches_ouvertes.php) : avec:jamais-ouvert, avec:déjà-ouvert, ouvert:7j|mois|année|AAAA, avec:jamais-regardé (jamais ouverte et
 *    dans aucune recherche enregistrée) ; les fiches « vues récemment » de ce navigateur sont reprises avec leur date ; chaque recherche en moins d'une seconde ;
 *  · le volet : les lignes sont de vrais critères (plus « bientôt »), la date du début de l'historique est dite ; l'aide la dit aussi ;
 *  · Réglages → 👁 Fiches ouvertes : arrêter l'historique (genealogie-fiches-ouvertes, dans 💾 Réglages enregistrés), 🧹 Effacer puis ↶ Annuler ;
 *  · consultation (kiosque) : rien n'est noté, les critères ne servent pas et leurs lignes sont cachées, l'arbre ne montre pas les vivants ;
 *  · 🌳 Arbre : les liens de famille entre les personnes trouvées (api tout_chercher_arbre), dessinés par le diagramme « 🕸 Réseau » ;
 *  · 390 px sans défilement de côté, clair et sombre ; pas d'erreur JS.
 *  Noms inventés (DURAND, LACOMBE, MAZAUD, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const root = path.join(__dirname, '..');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };

function seedMore(tmp) {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tout-chercher-vues-histoire-seed.php')],
        {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    if (r.status !== 0 || !/"ok":1/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}
const MINE = [9601, 9602, 9603, 9604, 9605, 9606, 9607, 9608];
const HIST_ROWS = ['k-hist', 'k-never', 'k-opened', 'k-openedwhen', 'k-neverseen'];
const TABS = ['main', 'people', 'family', 'dates', 'places', 'docs', 'jobs', 'ctx', 'work', 'quality', 'expert'];

async function run(viewport, scheme) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px ${scheme}`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    await p.emulateMedia({colorScheme: scheme});
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Q = '.tc-page [data-tc-form] [name=q]';
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const done = () => p.waitForFunction(() => { const s = document.querySelector('.tc-page .tc-speed'); return s && !s.classList.contains('is-busy'); }, null, {timeout: 30000});
    const panel = async () => { if (!(await p.$('.tc-page [data-tc-crit]:not([hidden]) [data-tc-tab]'))) await p.click('.tc-page [data-tc-chips] [data-tc-addcrit]'); await p.waitForSelector('.tc-page [data-tc-crit] [data-tc-tab]', {timeout: 5000}); };
    const tab = async k => { await p.click(`.tc-page [data-tc-crit] [data-tc-tab="${k}"]`); await sleep(100); };
    const uiNames = () => ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] .tc-open')].map(b => b.textContent).join(' | '));
    const search = async q => { await p.fill(Q, q); await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300); };
    /** la recherche par l'API de la page : les personnes de la petite famille, les étiquettes, le temps du serveur */
    const ask = (q, f = null) => ev(([q, f]) => window.LCNDA_APP.api('tout_chercher', {q: q + ' max:500', o: JSON.stringify({parts: ['persons'], ...(f ? {f} : {})})}).then(r => {
        const ids = []; (r.groups || []).forEach(g => (g.items || []).forEach(it => { if (it.k === 'person') ids.push(it.id); }));
        return {ok: !!r.groups, ids: ids.sort((a, b) => a - b), chips: (r.chips || []).map(c => c.k + '=' + c.t), ms: r.ms};
    }, e => ({err: e.message, ids: [], chips: []})), [q, f]);
    const info = () => ev(() => window.LCNDA_APP.api('fiches_ouvertes_info'));
    const openPerson = async id => { await ev(id => window.LCNDA_APP.openPersonById(id), id); await p.waitForFunction(id => Number(window.LCNDA_APP.state.currentPersonId) === id, id, {timeout: 15000}); await sleep(900); };
    const undoLast = () => ev(() => { const b = [...document.querySelectorAll('.ui-toast button, .toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
    const settings = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'fiches_ouvertes'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-fo-page]', {timeout: 15000}); await sleep(200); };
    try {
        seedMore(B.tmp);
        // un navigateur « neuf » : une fiche vue récemment (Émile, le 5 janvier 2026) et une recherche enregistrée (Jean DURAND)
        await ev(() => {
            localStorage.setItem('genealogie-dashboard-recent-people', JSON.stringify([{id: 9607, name: 'Émile DURAND', years: '', seen_at: '2026-01-05T10:00:00.000Z'}]));
            localStorage.setItem('genealogie-tout-chercher', JSON.stringify({saved: [{id: 'tcv1', name: 'Jean', q: 'Jean DURAND', o: {}}]}));
            ['genealogie-fiches-ouvertes', 'genealogie-menus'].forEach(k => localStorage.removeItem(k));
        });
        await p.reload();
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.fichesOuvertes && window.LCNDA_EXT?.tcVues, null, {timeout: 60000});
        await sleep(800);
        // 👁 ouvrir la fiche de Pierre
        await openPerson(9601);
        for (let i = 0; i < 40 && !(await info())?.since; i++) await sleep(250); // la fiche est montrée d'abord, notée juste après
        out.info1 = await info();
        out.since = await ev(() => window.LCNDA_EXT.fichesOuvertes.sinceText());
        if (!narrow) {
            out.r = {never: await ask('DURAND avec:jamais-ouvert'), ever: await ask('avec:déjà-ouvert'), d7: await ask('ouvert:7j'), mois: await ask('ouvert:mois'), an: await ask('ouvert:année'),
                y2026: await ask('ouvert:2026'), y2025: await ask('ouvert:2025'), regard: await ask('DURAND avec:jamais-regardé', {rsids: [9603]}), regard0: await ask('DURAND avec:jamais-regardé')};
            out.arbre = await ev(ids => window.LCNDA_APP.api('tout_chercher_arbre', {ids}), MINE.join(','));
        }
        // 🔎 l'écran : avec:jamais-regardé (la recherche enregistrée « Jean DURAND » compte), son étiquette et son ✕
        await openTout();
        // (la base d'essai a d'autres DURAND : une recherche par prénom ; « Jean DURAND » est la recherche enregistrée, toutes ses personnes sont « regardées »)
        out.uiRegard = {};
        for (const n of ['Jean', 'Anne', 'Paul']) { await search(`${n} DURAND avec:jamais-regardé`); out.uiRegard[n] = await uiNames(); }
        out.chipRegard = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:jamaisregarde"]'));
        out.took = await ev(() => document.querySelector('.tc-page .tc-speed')?.textContent || '');
        await p.click('.tc-page [data-tc-unchip="f:jamaisregarde"]'); await sleep(250);
        out.barUnchip = await p.inputValue(Q);
        // le volet : de vrais critères, la date du début de l'historique ; une case écrit la barre
        await panel();
        out.rows = []; out.soonLeft = [];
        for (const k of TABS) {
            await tab(k);
            out.rows.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow)));
            out.soonLeft.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')].map(x => x.dataset.tcRow)));
            out.critOverflow = Math.max(out.critOverflow ?? -1, await overflow());
            if (k === 'work') out.histNote = await ev(() => document.querySelector('.tc-page [data-tc-crit] [data-tc-row="k-hist"]')?.textContent || '');
        }
        await tab('work');
        await p.fill(Q, 'DURAND');
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="avec:jamais-ouvert"]'); await sleep(250);
        out.barFlag = await p.inputValue(Q);
        // 🌳 Arbre : les personnes trouvées et leurs liens
        // (la base d'essai a d'autres DURAND : l'arbre des fiches déjà ouvertes, la famille de Pierre)
        for (const id of [9602, 9603]) await openPerson(id);
        await openTout();
        await search('avec:déjà-ouvert');
        await p.click('.tc-page [data-tc-view="tree"]');
        await p.waitForFunction(() => { const b = document.querySelector('.tc-page .tc-tree'); return b && !/⏳/.test(b.textContent); }, null, {timeout: 15000});
        out.tree = await ev(() => { const b = document.querySelector('.tc-page .tc-tree'); return {text: b.innerText, svg: !!b.querySelector('svg'), w: b.scrollWidth - b.clientWidth, open: !!b.querySelector('[data-tc-tree-open]')}; });
        out.treeOverflow = await overflow();
        await panel(); await tab('expert');
        out.treeRow = await ev(() => { const all = [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row="r-tree"]')]; return all.length ? {soon: all[0].classList.contains('is-soon'), box: !!all[0].querySelector('[data-tc-treev]:checked')} : null; });
        // l'aide dit le début de l'historique
        await p.click('.tc-page [data-tc-help]'); await p.waitForSelector('.tc-page [data-tc-helpbox] [data-tc-hrow]', {timeout: 10000});
        out.help = await ev(() => document.querySelector('.tc-page [data-tc-helpbox]').innerText);
        out.helpCodes = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-helpbox] code')].map(c => c.textContent).join(' '));
        out.helpOverflow = await overflow();
        // Réglages → 👁 Fiches ouvertes : arrêter l'historique
        await settings();
        out.setText = await ev(() => document.querySelector('#workspace [data-fo-page]').innerText);
        out.setOverflow = await overflow();
        await p.click('#workspace [data-fo-on]'); await sleep(200);
        out.offKey = await ev(() => localStorage.getItem('genealogie-fiches-ouvertes'));
        await openPerson(9606);
        out.offEver = await ask('avec:déjà-ouvert');
        await settings();
        await p.click('#workspace [data-fo-on]'); await sleep(200);
        out.onKey = await ev(() => localStorage.getItem('genealogie-fiches-ouvertes'));
        // 🧹 Effacer, puis ↶ Annuler
        await settings();
        await p.click('#workspace [data-fo-clear]'); await sleep(900);
        out.afterClear = {info: await info(), ever: await ask('avec:déjà-ouvert'), text: await ev(() => document.querySelector('#workspace [data-fo-page]')?.innerText || '')};
        out.undone = await undoLast(); await sleep(1200);
        out.afterUndo = {info: await info(), ever: await ask('avec:déjà-ouvert')};
        // 🔒 consultation (kiosque) : rien n'est noté, les critères ne servent pas, l'arbre sans les vivants, les lignes cachées
        if (!narrow) {
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kPost = await ev(() => fetch('api.php?action=fiches_ouvertes_vue', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({id: 9604, csrf: window.LCNDA_APP.state.csrf})}).then(r => r.status));
            await openPerson(9604);
            out.kEver = await ask('avec:déjà-ouvert');
            out.kNever = await ask('DURAND avec:jamais-ouvert');
            out.kArbre = await ev(ids => window.LCNDA_APP.api('tout_chercher_arbre', {ids}), MINE.join(','));
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = true; document.body.classList.add('is-kiosk', 'kiosk-mode'); });
            await openTout(); await panel(); out.kRows = [];
            for (const k of TABS) { await tab(k); out.kRows.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow))); }
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = false; document.body.classList.remove('is-kiosk', 'kiosk-mode'); });
            fs.unlinkSync(path.join(B.tmp, 'consultation.json'));
            out.kAfter = await ask('avec:déjà-ouvert');
        }
        out.overflow = await overflow();
    } finally { await B.stop(); }
    return {out, tag, narrow};
}

(async () => {
    const wide = await run({width: 1440, height: 900}, 'light');
    const small = await run({width: 390, height: 844}, 'dark');
    const {out: o} = wide;
    const mine = r => (r?.ids || []).filter(i => MINE.includes(i));
    if (process.env.TCV_DEBUG) console.log(JSON.stringify(o, null, 1).slice(0, 20000));
    t('👁 ouvrir une fiche la note ; l’historique a commencé, et le dit', () => { assert.ok(o.info1?.since, JSON.stringify(o.info1)); assert.ok(o.info1.n >= 2, JSON.stringify(o.info1)); assert.match(o.since, /commence le .*2026/); });
    t('👁 avec:déjà-ouvert → Pierre (ouvert) et Émile (repris de « vu récemment »)', () => { const m = mine(o.r.ever); assert.ok(m.includes(9601) && m.includes(9607), JSON.stringify(m)); assert.ok(!m.includes(9603), JSON.stringify(m)); });
    t('👁 avec:jamais-ouvert → les autres DURAND, pas Pierre ni Émile', () => { const m = mine(o.r.never); assert.ok(m.includes(9603) && m.includes(9604) && m.includes(9606), JSON.stringify(m)); assert.ok(!m.includes(9601) && !m.includes(9607), JSON.stringify(m)); });
    t('👁 ouvert:7j et ouvert:mois → Pierre seulement (Émile : le 5 janvier)', () => { for (const k of ['d7', 'mois']) { const m = mine(o.r[k]); assert.ok(m.includes(9601) && !m.includes(9607), k + JSON.stringify(m)); } });
    t('👁 ouvert:année → Pierre et Émile (12 derniers mois) ; ouvert:2026 aussi ; ouvert:2025 → personne', () => {
        assert.ok(mine(o.r.an).includes(9607) && mine(o.r.an).includes(9601), JSON.stringify(o.r.an));
        assert.ok(mine(o.r.y2026).includes(9601) && mine(o.r.y2026).includes(9607), JSON.stringify(o.r.y2026)); assert.deepEqual(mine(o.r.y2025), []);
    });
    t('👁 avec:jamais-regardé : jamais ouverte et pas dans une recherche enregistrée (Jean exclu)', () => { const m = mine(o.r.regard); assert.ok(m.includes(9604) && m.includes(9606), JSON.stringify(m)); assert.ok(!m.includes(9603) && !m.includes(9601), JSON.stringify(m)); assert.ok(mine(o.r.regard0).includes(9603)); });
    t('🏷 les étiquettes ✕ en français', () => { const all = Object.values(o.r).flatMap(r => r.chips).join(' ; ');
        for (const s of ['fiche jamais ouverte', 'fiche déjà ouverte', 'fiche ouverte ces 7 derniers jours', 'fiche ouverte ces 30 derniers jours', 'fiche ouverte ces 12 derniers mois', 'fiche ouverte en 2026', 'jamais regardée']) assert.ok(all.includes(s), s + ' ∉ ' + all); });
    t('⚡ chaque recherche en moins d’une seconde', () => { const slow = Object.entries(o.r).filter(([, r]) => !(r.ms < 1000)).map(([k, r]) => `${k}=${r.ms}`); assert.deepEqual(slow, []); });
    t('🔎 l’écran : avec:jamais-regardé montre Anne et Paul, pas Jean (dans la recherche enregistrée) ; ✕ l’enlève', () => {
        assert.match(o.uiRegard.Anne, /Anne DURAND/); assert.match(o.uiRegard.Paul, /Paul DURAND/);
        assert.doesNotMatch(o.uiRegard.Jean, /Jean DURAND/, o.uiRegard.Jean);
        assert.ok(o.chipRegard); assert.doesNotMatch(o.barUnchip, /jamais-regard/);
    });
    t('🧩 le volet : les lignes de l’historique sont de vrais critères (plus « bientôt »), avec la date du début', () => {
        assert.deepEqual(HIST_ROWS.filter(k => !o.rows.includes(k)), []); assert.deepEqual(HIST_ROWS.filter(k => o.soonLeft.includes(k)), []);
        assert.match(o.histNote, /commence le .*2026/); assert.match(o.barFlag, /avec:jamais-ouvert/);
    });
    t('🌳 « Voir dans un arbre, un diagramme » : une vraie case, plus « bientôt »', () => { assert.ok(o.rows.includes('r-tree') && !o.soonLeft.includes('r-tree')); assert.ok(o.treeRow && !o.treeRow.soon && o.treeRow.box, JSON.stringify(o.treeRow)); });
    t('🌳 l’api : les liens entre les personnes trouvées seulement (parents, enfants, conjoints), Émile sans lien', () => {
        const L = new Set(o.arbre.links.map(l => `${l.a}-${l.b}-${l.kind}`));
        for (const k of ['9601-9603-child', '9602-9603-child', '9601-9604-child', '9603-9606-child', '9605-9606-child', '9601-9602-spouse', '9603-9605-spouse', '9604-9608-spouse']) assert.ok(L.has(k), k + ' ∉ ' + [...L].join(' '));
        assert.ok(!o.arbre.links.some(l => l.a === 9607 || l.b === 9607));
    });
    t('🌳 la vue Arbre : le diagramme « Réseau » dessiné, « Ouvrir dans Mes diagrammes », les sans-lien dits', () => { assert.ok(o.tree.svg); assert.ok(o.tree.open); assert.match(o.tree.text, /liens de famille/); assert.match(o.tree.text, /Sans lien de famille/); });
    t('❓ l’aide dit le début de l’historique et les nouveaux mots', () => { assert.match(o.help, /L’historique des fiches ouvertes commence le .*2026.*plus anciennes ne sont pas connues/s); for (const c of ['avec:jamais-ouvert', 'avec:déjà-ouvert', 'ouvert:', 'avec:jamais-regardé']) assert.ok(o.helpCodes.includes(c), c); });
    t('⚙ Réglages → 👁 Fiches ouvertes : le début, le nombre, la case et 🧹', () => { assert.match(o.setText, /commence le/); assert.match(o.setText, /Fiches ouvertes au moins une fois/); assert.match(o.setText, /Effacer l’historique des fiches ouvertes/); });
    t('⏸ historique arrêté : la clé genealogie-fiches-ouvertes, et Paul ouvert n’est pas noté ; remis en marche', () => {
        assert.match(o.offKey || '', /"off":1/); assert.ok(!mine(o.offEver).includes(9606), JSON.stringify(o.offEver)); assert.doesNotMatch(o.onKey || '{}', /off/);
    });
    t('💾 la clé est dans « Réglages enregistrés » (app.js et api.php)', () => {
        assert.match(fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), /'genealogie-fiches-ouvertes'/); assert.match(fs.readFileSync(path.join(root, 'api.php'), 'utf8'), /'genealogie-fiches-ouvertes'/);
    });
    t('🧹 Effacer : plus rien, l’historique recommence ; ↶ Annuler remet tout', () => {
        assert.equal(o.afterClear.info.n, 0); assert.deepEqual(mine(o.afterClear.ever), []); assert.ok(o.afterClear.info.since >= o.info1.since);
        assert.ok(o.undone); assert.ok(mine(o.afterUndo.ever).includes(9601) && mine(o.afterUndo.ever).includes(9607), JSON.stringify(o.afterUndo)); assert.equal(o.afterUndo.info.since, o.info1.since);
    });
    t('🔒 consultation : rien n’est noté (refusé), les critères ne servent pas, l’arbre sans le vivant', () => {
        assert.equal(o.kPost, 423); assert.ok(!mine(o.kAfter).includes(9604), JSON.stringify(o.kAfter));
        assert.ok(!o.kEver.chips.some(c => c.startsWith('f:dejaouvert')), JSON.stringify(o.kEver.chips)); assert.ok(!o.kNever.chips.some(c => c.startsWith('f:jamaisouvert')));
        assert.ok(!o.kArbre.nodes.some(n => n.id === 9608) && !o.kArbre.links.some(l => l.b === 9608 || l.a === 9608), JSON.stringify(o.kArbre));
    });
    t('🔒 consultation : les lignes de l’historique cachées', () => { assert.deepEqual(HIST_ROWS.filter(k => o.kRows.includes(k)), []); assert.ok(o.kRows.includes('r-tree')); });
    for (const r of [wide, small]) {
        const x = r.out;
        t(`[${r.tag}] pas de défilement de côté (volet, arbre, aide, réglages, page)`, () => { for (const k of ['critOverflow', 'treeOverflow', 'helpOverflow', 'setOverflow', 'overflow']) assert.ok(x[k] <= 0, `${k}=${x[k]}`); assert.ok(x.tree.w <= 2, 'arbre ' + x.tree.w); });
        t(`[${r.tag}] pas d'erreur JS`, () => assert.deepEqual(x.jsErrs, []));
    }
    let bad = 0;
    for (const [s, n, m] of results) { if (s !== 'ok') bad++; console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? '\n    ' + m : ''}`); }
    console.log(`${results.length - bad}/${results.length} essais réussis`);
    process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
