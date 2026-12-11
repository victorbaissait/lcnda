'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — « ＋ Créer mon critère » (lot « mon », maquette-mon-critere.html) :   node tests/test-tout-chercher-mon.js
 *  La fenêtre (nom, icône, carte, forme, couleur, groupes ET / OU avec la même barre, 👁 aperçu du nombre), la case dans sa carte (et son compteur),
 *  mon:<nom> / pas-mon:<nom> combinables avec le reste (résultats exacts), le critère « à trous » (mon:"nom=valeur"), un critère dans un critère,
 *  un nom inconnu, ⋯ Dupliquer · Déplacer · Ne plus afficher · Supprimer (↶ Annuler), 📚 tout faits, ⤓ partage → ⤒ import,
 *  l'aide et les recherches enregistrées, la clé « genealogie-tout-chercher-criteres » (Réglages enregistrés, réglages du site),
 *  A6 : le critère commun « 🔎 Tout chercher » (Listes, Carte, Graphiques, Paniers : lib/my_lists.php), la consultation (kiosque : utilisables,
 *  pas modifiables), 390 px clair et sombre sans défilement de côté, pas d'erreur JS.
 *  Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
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

/** des fermiers remariés : 801 et 802 (deux mariages), 803 cultivateur d'un seul mariage, 807 meunier */
function seedMore(tmp) {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/bootstrap.php'; $p = db();
$per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,'deceased',?)");
foreach ([[801,'Jean','MAZAUD','male','grangier'],[802,'Pierre','LACOMBE','male','bouvier'],[803,'Louis','DURAND','male','grangier'],[804,'Marie','VALOMBRE','female',''],
    [805,'Anne','MAZAUD','female',''],[806,'Rose','LACOMBE','female',''],[807,'Paul','DURAND','male','tonnelier']] as $x) { $per->execute($x); }
$f = $p->prepare("INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)");
foreach ([[801,804],[801,805],[802,806],[802,804],[803,805]] as $x) { $f->execute($x); }
$n = static fn($occ) => array_map('intval', $p->query("SELECT id FROM persons WHERE lower(occupation) LIKE '%$occ%' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN));
echo json_encode(['ok' => 1, 'grangier' => $n('grangier'), 'bouvier' => $n('bouvier'), 'tonnelier' => $n('tonnelier')]);`], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    const m = (r.stdout || '').match(/\{"ok".*\}/);
    if (r.status !== 0 || !m) throw new Error(r.stderr || r.stdout);
    return JSON.parse(m[0]);
}

async function run(viewport, theme) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px ${theme}`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Q = '.tc-page [data-tc-form] [name=q]';
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const done = () => p.waitForFunction(() => { const s = document.querySelector('.tc-page .tc-speed'); return s && !s.classList.contains('is-busy'); }, null, {timeout: 30000});
    const panel = async () => { if (!(await p.$('.tc-page [data-tc-crit]:not([hidden]) [data-tc-tab]'))) await p.click('.tc-page [data-tc-chips] [data-tc-addcrit]'); await p.waitForSelector('.tc-page [data-tc-crit] [data-tc-tab]', {timeout: 5000}); };
    const tab = async k => { await p.click(`.tc-page [data-tc-crit] [data-tc-tab="${k}"]`); await sleep(150); };
    const store = () => ev(() => { try { return JSON.parse(localStorage.getItem('genealogie-tout-chercher-criteres') || 'null'); } catch (_) { return null; } });
    const slugs = async () => ((await store())?.items || []).map(x => x.slug + (x.hidden ? '(masqué)' : '') + '@' + x.card);
    /** la recherche par l'API de la page, avec mes critères (comme la page) : {kind: [ids]} */
    const ask = (q, extra = {}) => ev(([q, extra]) => { const M = window.LCNDA_EXT.tcMon; return window.LCNDA_APP.api('tout_chercher', M.wrap('tout_chercher', {q: q + ' max:500', o: JSON.stringify({parts: ['persons', 'sources', 'documents'], ...extra})})).then(r => {
        const by = {}; (r.groups || []).forEach(g => (g.items || []).forEach(it => { (by[it.k] = by[it.k] || []).push(it.id); }));
        Object.values(by).forEach(a => a.sort((x, y) => x - y));
        return {ok: r.ok !== false, by, chips: (r.chips || []).map(c => c.k + '=' + c.t), skipped: r.skipped || [], problem: r.problem || ''};
    }, e => ({err: e.message})); }, [q, extra]);
    const menuClick = async (slug, text) => {
        await ev(() => document.querySelectorAll('.toast').forEach(x => x.remove())); // (les anciens messages : un seul « ↶ Annuler » ensuite)
        await p.click(`.tc-page [data-tc-crit] [data-tc-mon-menu="${slug}"]`);
        await p.waitForSelector('.ui-actmenu', {timeout: 5000});
        await p.click(`.ui-actmenu button.ui-actmenu-i:has-text("${text}")`);
        await sleep(250);
    };
    const undo = async what => { await p.locator('.toast', {hasText: what}).last().locator('button:has-text("↶ Annuler")').click(); await sleep(300); }; // le « ↶ Annuler » de ce message
    try {
        out.want = seedMore(B.tmp);
        await ev(theme => { ['genealogie-tout-chercher', 'genealogie-menus', 'genealogie-tout-chercher-criteres'].forEach(k => localStorage.removeItem(k)); document.documentElement.dataset.theme = theme; }, theme);
        await openTout();
        await panel();
        // la carte « 🧩 Mes critères » dans l'onglet Principal ; « ＋ Créer mon critère » en bas de chaque carte
        out.mineCard = await ev(() => !!document.querySelector('.tc-page [data-tc-card="mine"]'));
        out.newBtns = await ev(() => document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-mon-new]').length);
        out.cards = await ev(() => document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-card]').length);
        // ＋ Créer mon critère : deux groupes « OU », l'aperçu
        await p.click('.tc-page [data-tc-card="mine"] [data-tc-mon-new]');
        await p.waitForSelector('dialog.tc-mon-dlg[open]', {timeout: 5000});
        await p.fill('dialog.tc-mon-dlg [name=name]', 'Mes fermiers remariés');
        await p.fill('dialog.tc-mon-dlg [data-mon-q="0"]', 'métier:grangier mariages:2+');
        await p.click('dialog.tc-mon-dlg [data-mon-addg]');
        await p.fill('dialog.tc-mon-dlg [data-mon-q="1"]', 'métier:bouvier mariages:2+');
        await p.click('dialog.tc-mon-dlg .modal-head h2'); // (ferme les propositions)
        await p.waitForFunction(() => document.querySelector('dialog.tc-mon-dlg [data-mon-prevt]')?.dataset.n === '2', null, {timeout: 15000}).catch(() => {}); // (le dernier aperçu : les deux groupes)
        out.preview = await ev(() => { const el = document.querySelector('dialog.tc-mon-dlg [data-mon-prevt]'); return {n: el?.dataset.n, txt: el?.textContent}; });
        out.dlgChips = await ev(() => document.querySelectorAll('dialog.tc-mon-dlg .tc-mon-chips .tc-chip').length);
        out.dlgIcon = await ev(() => !!document.querySelector('dialog.tc-mon-dlg [name=icon]'));
        out.dlgColor = await ev(() => !!document.querySelector('dialog.tc-mon-dlg [name=color]'));
        if (narrow) out.dlgOverflow = await ev(() => { const d = document.querySelector('dialog.tc-mon-dlg'); return d ? d.scrollWidth - d.clientWidth : -1; });
        await p.click('dialog.tc-mon-dlg [data-mon-ok]');
        await sleep(500);
        out.created = await slugs();
        out.dlgClosed = await ev(() => !document.querySelector('dialog.tc-mon-dlg'));
        // la case dans sa carte, avec son compteur
        await p.waitForFunction(() => /\(2\)/.test(document.querySelector('.tc-page [data-tc-mon-n="mes-fermiers-remaries"]')?.textContent || ''), null, {timeout: 15000}).catch(() => {});
        out.count = await ev(() => document.querySelector('.tc-page [data-tc-mon-n="mes-fermiers-remaries"]')?.textContent || '');
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="mon:mes-fermiers-remaries"]');
        await sleep(300);
        out.bar = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.chip = await ev(() => document.querySelector('.tc-page [data-tc-chip="f:mon"]')?.textContent || '');
        out.names = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] .tc-open')].map(b => b.textContent).join(' | '));
        if (narrow) { out.overflowPanel = await overflow(); }
        if (!narrow) {
            // les résultats exacts (le serveur, avec mes définitions et d'autres posées à la main)
            await ev(() => {
                const v = JSON.parse(localStorage.getItem('genealogie-tout-chercher-criteres'));
                v.items.push({id: 'x1', slug: 'metier-au-choix', name: 'Métier au choix', icon: '⚒', card: 'jobs', form: 'check', groups: ['métier:?'], holes: ['Métier']},
                    {id: 'x2', slug: 'hommes-fermiers', name: 'Hommes fermiers', icon: '👨', card: 'mine', form: 'tri', groups: ['mon:mes-fermiers-remaries sexe:homme']},
                    {id: 'x3', slug: 'boucle', name: 'Boucle', icon: '➰', card: 'mine', form: 'check', groups: ['mon:boucle']});
                localStorage.setItem('genealogie-tout-chercher-criteres', JSON.stringify(v));
            });
            const Qs = {mon: 'mon:mes-fermiers-remaries', pas: 'pas-mon:mes-fermiers-remaries métier:grangier', trou: 'mon:"metier-au-choix=tonnelier"', trouVide: 'mon:metier-au-choix',
                dans: 'mon:hommes-fermiers', boucle: 'mon:boucle', inconnu: 'mon:inconnu', mot: 'mon:mes-fermiers-remaries LACOMBE', deux: 'mon:mes-fermiers-remaries mon:"metier-au-choix=bouvier"'};
            out.r = {};
            for (const [k, q] of Object.entries(Qs)) out.r[k] = await ask(q);
            // ⋯ le menu : Dupliquer (↶ Annuler), Déplacer, Ne plus afficher, Supprimer (↶ Annuler)
            await ev(() => window.LCNDA_EXT.toutChercher.state().crs && null);
            await openTout(); await panel();
            out.rowsMine = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-card="mine"] [data-tc-row]')].map(x => x.dataset.tcRow));
            out.triSel = await ev(() => !!document.querySelector('.tc-page [data-tc-mon-tri="hommes-fermiers"]'));
            await menuClick('mes-fermiers-remaries', 'Dupliquer');
            out.afterDup = await slugs();
            await undo('Copie');
            out.afterDupUndo = await slugs();
            await menuClick('boucle', 'Supprimer');
            out.afterDel = await slugs();
            await undo('supprimé');
            out.afterDelUndo = await slugs();
            await menuClick('boucle', 'Ne plus afficher');
            out.afterHide = await slugs();
            out.hiddenRow = await ev(() => !!document.querySelector('.tc-page [data-tc-row="mon-boucle"]'));
            await menuClick('boucle', 'Déplacer').catch(() => {}); // (masqué : plus de case, donc pas de ⋯)
            await menuClick('hommes-fermiers', 'Déplacer');
            await p.click('.ui-actmenu button.ui-actmenu-i:has-text("Métiers")').catch(() => {});
            await sleep(300);
            out.afterMove = await slugs();
            // la case « à trous » dans la carte Métiers : remplir → mon:"metier-au-choix=tonnelier"
            await tab('jobs');
            await p.fill('.tc-page [data-tc-mon-fill="metier-au-choix"]', 'tonnelier');
            await p.press('.tc-page [data-tc-mon-fill="metier-au-choix"]', 'Tab');
            await sleep(300);
            out.barHole = await p.inputValue(Q);
            // 📚 tout faits
            await tab('main');
            await p.click('.tc-page [data-tc-mon-tpl]');
            await p.waitForSelector('.ui-actmenu', {timeout: 5000});
            out.templates = await ev(() => [...document.querySelectorAll('.ui-actmenu button.ui-actmenu-i')].map(b => b.textContent.trim()));
            await p.keyboard.press('Escape'); await sleep(150);
            // ? l'aide : la famille « Mes critères à moi »
            out.help = await ev(() => window.LCNDA_EXT.tcAide.rows().filter(r => r.fk === 'mon').map(r => r.s));
            // 💾 les recherches enregistrées : mes critères en boutons
            out.saved = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-saved] [data-tc-ex^="mon:"]')].map(b => b.dataset.tcEx));
            // la clé dans les Réglages enregistrés / réglages du site
            out.siteKey = await ev(() => (window.LCNDA_APP.SITE_DEFAULT_KEYS || []).includes?.('genealogie-tout-chercher-criteres'));
            out.siteKeySrc = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8').includes("'genealogie-tout-chercher-criteres'") && fs.readFileSync(path.join(root, 'api.php'), 'utf8').includes("'genealogie-tout-chercher-criteres'");
            // A6 : le critère commun « 🔎 Tout chercher » (Listes) ; la base a reçu mes critères (app_settings)
            await sleep(1600);
            out.list = await ev(() => window.LCNDA_APP.api('list', {type: 'persons', limit: 200, crit: JSON.stringify({match: 'all', rules: [{field: 'tout_chercher', value: 'mon:mes-fermiers-remaries'}]})}).then(r => (r.rows || []).map(x => Number(x.id)).sort((a, b) => a - b), e => ({err: e.message})));
            out.listNot = await ev(() => window.LCNDA_APP.api('list', {type: 'persons', limit: 500, crit: JSON.stringify({match: 'all', rules: [{field: 'tout_chercher', value: 'mon:mes-fermiers-remaries', not: 1}, {field: 'occupation', op: 'contains', value: 'grangier'}]})}).then(r => (r.rows || []).map(x => Number(x.id)).sort((a, b) => a - b), e => ({err: e.message})));
            out.rule = await ev(() => { const R = window.LCNDA_EXT.tcMon.ruleInput({value: 'mon:x'}); return R.includes('data-lr="value"') && R.includes('mon:mes-fermiers-remaries'); });
            // 🔒 consultation : utilisables, pas modifiables
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kAsk = await ask('mon:mes-fermiers-remaries');
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = true; document.body.classList.add('is-kiosk', 'kiosk-mode'); });
            await openTout(); await panel();
            out.kRows = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-card="mine"] [data-tc-row]')].map(x => x.dataset.tcRow));
            out.kEdit = await ev(() => document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-mon-new], .tc-page [data-tc-crit] [data-tc-mon-menu], .tc-page [data-tc-crit] [data-tc-mon-import]').length);
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = false; document.body.classList.remove('is-kiosk', 'kiosk-mode'); });
            fs.unlinkSync(path.join(B.tmp, 'consultation.json'));
            // ⤓ partager → ⤒ importer (le même paquet)
            out.imported = await ev(() => { const M = window.LCNDA_EXT.tcMon; const n = M.addAll([{name: 'Reçu', icon: '📨', groups: ['métier:tonnelier']}, {name: 'Vide', groups: []}]); return n; });
            out.afterImport = await slugs();
        }
        out.overflow = await overflow();
    } catch (e) { if (process.env.TCM_DEBUG) console.log(JSON.stringify(out, null, 1).slice(0, 8000)); throw e; } finally { await B.stop(); }
    return {out, tag, narrow};
}

(async () => {
    const wide = await run({width: 1440, height: 900}, 'light');
    const small = await run({width: 390, height: 844}, 'dark');
    const {out: o} = wide;
    const w = o.want;
    const ids = (r, k = 'person') => (r?.by?.[k] || []);
    if (process.env.TCM_DEBUG) console.log(JSON.stringify({o, s: small.out}, null, 1).slice(0, 20000));
    t('les fiches inventées sont là (grangier 801 803, bouvier 802, tonnelier 807)', () => { assert.deepEqual(w.grangier, [801, 803]); assert.deepEqual(w.bouvier, [802]); assert.deepEqual(w.tonnelier, [807]); });
    t('🧩 la carte « Mes critères » ; « ＋ Créer mon critère » au bas de chaque carte', () => { assert.ok(o.mineCard); assert.equal(o.newBtns, o.cards, `${o.newBtns} / ${o.cards}`); });
    t('✏ la fenêtre : icône et couleur (champs communs), une étiquette par condition', () => { assert.ok(o.dlgIcon); assert.ok(o.dlgColor); assert.equal(o.dlgChips, 4); });
    t('👁 l’aperçu : 2 résultats aujourd’hui (MAZAUD Jean…)', () => { assert.equal(o.preview.n, '2', JSON.stringify(o.preview)); assert.match(o.preview.txt, /MAZAUD|LACOMBE/); });
    t('✔ Créer : gardé dans genealogie-tout-chercher-criteres, la fenêtre se ferme', () => { assert.deepEqual(o.created, ['mes-fermiers-remaries@mine']); assert.ok(o.dlgClosed); });
    t('A5 : le compteur sur la case', () => assert.equal(o.count, '(2)'));
    t('☑ cocher la case écrit mon:… dans la barre ; une étiquette 🧩 ; les bons noms', () => {
        assert.match(o.bar, /(^|\s)mon:mes-fermiers-remaries(\s|$)/);
        assert.match(o.chip, /mon critère : .*Mes fermiers remariés/u);
        assert.match(o.names, /MAZAUD/); assert.match(o.names, /LACOMBE/); assert.doesNotMatch(o.names, /DURAND/);
    });
    t('mon: → exactement 801, 802 ; sources et documents laissés de côté', () => { assert.deepEqual(ids(o.r.mon), [801, 802]); assert.ok(o.r.mon.skipped.length > 0, JSON.stringify(o.r.mon.skipped)); });
    t('pas-mon: combiné → 803', () => assert.deepEqual(ids(o.r.pas), [803]));
    t('A1 : « à trous » → mon:"metier-au-choix=tonnelier" = 807 ; sans valeur : rien', () => { assert.deepEqual(ids(o.r.trou), [807]); assert.deepEqual(ids(o.r.trouVide), []); });
    t('A4 : un critère dans un critère ; une boucle ne trouve rien', () => { assert.deepEqual(ids(o.r.dans), [801, 802]); assert.deepEqual(ids(o.r.boucle), []); });
    t('un nom inconnu : rien, et l’étiquette le dit', () => { assert.deepEqual(ids(o.r.inconnu), []); assert.ok(o.r.inconnu.chips.some(c => /introuvable/.test(c)), JSON.stringify(o.r.inconnu.chips)); });
    t('combinable avec un mot et avec un autre de mes critères', () => { assert.deepEqual(ids(o.r.mot), [802]); assert.deepEqual(ids(o.r.deux), [802]); });
    t('les cases : à cocher, « oui / non / sans importance »', () => { assert.ok(o.rowsMine.includes('mon-mes-fermiers-remaries') && o.rowsMine.includes('mon-hommes-fermiers'), JSON.stringify(o.rowsMine)); assert.ok(o.triSel); });
    t('⋯ Dupliquer puis ↶ Annuler', () => { assert.equal(o.afterDup.length, 5, JSON.stringify(o.afterDup)); assert.ok(o.afterDup.includes('mes-fermiers-remaries-2@mine')); assert.equal(o.afterDupUndo.length, 4, JSON.stringify(o.afterDupUndo)); });
    t('⋯ Supprimer puis ↶ Annuler', () => { assert.ok(!o.afterDel.some(s => s.startsWith('boucle')), JSON.stringify(o.afterDel)); assert.ok(o.afterDelUndo.some(s => s.startsWith('boucle')), JSON.stringify(o.afterDelUndo)); });
    t('⋯ Ne plus afficher : plus de case, toujours gardé', () => { assert.ok(o.afterHide.includes('boucle(masqué)@mine'), JSON.stringify(o.afterHide)); assert.equal(o.hiddenRow, false); });
    t('⋯ Déplacer : dans la carte Métiers', () => assert.ok(o.afterMove.includes('hommes-fermiers@jobs'), JSON.stringify(o.afterMove)));
    t('A1 : la case à remplir écrit mon:"metier-au-choix=tonnelier"', () => assert.match(o.barHole, /mon:"metier-au-choix=tonnelier"/));
    t('A3 : une dizaine de critères tout faits', () => assert.ok(o.templates.length >= 10, JSON.stringify(o.templates)));
    t('? l’aide : mon:, pas-mon:, et chacun de mes critères', () => { assert.ok(o.help.includes('mon:') && o.help.includes('pas-mon:'), JSON.stringify(o.help)); assert.ok(o.help.includes('mon:mes-fermiers-remaries')); });
    t('💾 recherches enregistrées : mes critères d’un clic', () => assert.ok(o.saved.includes('mon:mes-fermiers-remaries'), JSON.stringify(o.saved)));
    t('la clé est dans les Réglages enregistrés et les réglages du site', () => assert.ok(o.siteKeySrc));
    t('A6 : Listes (critère commun « 🔎 Tout chercher ») → 801, 802 ; « sauf » + métier grangier → 803', () => { assert.deepEqual(o.list, [801, 802], JSON.stringify(o.list)); assert.deepEqual(o.listNot, [803], JSON.stringify(o.listNot)); });
    t('A6 : la case du critère commun propose mes critères', () => assert.ok(o.rule));
    t('🔒 consultation : utilisables (mêmes résultats), pas modifiables', () => { assert.deepEqual(ids(o.kAsk), [801, 802]); assert.ok(o.kRows.includes('mon-mes-fermiers-remaries'), JSON.stringify(o.kRows)); assert.equal(o.kEdit, 0); });
    t('A2 : importer (un critère sans condition est laissé de côté)', () => { assert.equal(o.imported, 1); assert.ok(o.afterImport.includes('recu@mine'), JSON.stringify(o.afterImport)); });
    for (const {out, tag, narrow} of [wide, small]) {
        t(`${tag} : pas de défilement de côté`, () => { assert.ok(out.overflow <= 0, String(out.overflow)); if (narrow) { assert.ok(out.overflowPanel <= 0, String(out.overflowPanel)); assert.ok(out.dlgOverflow <= 0, String(out.dlgOverflow)); } });
        t(`${tag} : créer → la case (2) et les bons noms`, () => { assert.equal(out.count, '(2)'); assert.match(out.names, /MAZAUD/); });
        t(`${tag} : pas d'erreur JS`, () => assert.deepEqual(out.jsErrs, []));
    }
    const bad = results.filter(r => r[0] !== 'ok');
    results.forEach(r => console.log(`${r[0] === 'ok' ? '✔' : '✘'} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`));
    console.log(`\n${results.length - bad.length}/${results.length} vérifications`);
    process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
