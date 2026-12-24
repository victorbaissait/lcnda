'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 « Tout chercher ++ » (assets/js/app-tout-chercher*.js, lib/tout_chercher*.php) :   node tests/test-tout-chercher-plus.js
 *  - la barre en couleurs : clés, valeurs, opérateurs ; parenthèse ou guillemet oublié : soulignée + message en français ;
 *  - les propositions de la barre : le menu de choix standard (.pk-list, groupes, lettres marquées), ↑ ↓ Entrée ;
 *  - « ＋ Ajouter un critère » : 15 onglets, cartes, lignes « bientôt » désactivées, volet ↔ barre dans les deux sens,
 *    ↶ Tout effacer + ↶ Annuler, 💾 critères enregistrés (genealogie-tout-chercher) ;
 *  - ⋯ Réorganiser (UI.menus, genealogie-menus) : masquer un onglet, ↶ Réinitialiser + ↶ Annuler ;
 *  - ■ Arrêter, le temps (« … s · N résultats »), la mémoire (« en mémoire ») ;
 *  - 🧰 Données installées : cochées → leur groupe, avec ↗ source ; décochées (par défaut) → rien ;
 *  - 🌍 pendant une guerre ; consultation : pas de 💾 ni de ⋯ ; 390 px sans défilement de côté, thème sombre.
 *  Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };

function seedMore(tmp) {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
$p = new PDO('sqlite:' . getenv('DB')); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$t = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(900001,'Parisot','Tarn','France',43.8,1.85)");
$per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,?,?)");
foreach ([[901,'Jean','MAZAUD','male','deceased','meunier'],[902,'Pierre','LACOMBE','male','deceased','tisserand'],[903,'Jacques','DURAND','male','deceased','cordonnier'],
    [904,'Marie','VALOMBRE','female','deceased','meunière']] as $r) { $per->execute($r); }
$ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)");
$ev->execute([901, $t('BIRT'), '1784', 1784, 900001]); $ev->execute([903, $t('DEAT'), '1916', 1916, 900001]); $ev->execute([904, $t('BIRT'), '1791', 1791, 900001]);
echo 'ok';`], {encoding: 'utf8', env: {...process.env, DB: path.join(tmp, 'genealogy.sqlite')}});
    if (r.status !== 0 || !/ok/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Q = '.tc-page [data-tc-form] [name=q]';
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const done = (need = true) => p.waitForFunction(n => { const s = document.querySelector('.tc-page .tc-speed'); return s ? !s.classList.contains('is-busy') : !n; }, need, {timeout: 20000});
    const search = async q => { await p.fill(Q, q); await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(150); };
    const persons = () => ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] [data-tc-group="persons"] .tc-open, .tc-page [data-tc-res] .tc-grp[data-tc-g="persons"] .tc-open')].map(b => b.textContent));
    const groups = () => ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] [data-tc-group]')].map(g => g.dataset.tcGroup));
    const undoLast = () => ev(() => { const b = [...document.querySelectorAll('.ui-toast button, .toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
    const askOk = async value => { await p.waitForSelector('dialog[open].ask-text-dialog input', {timeout: 5000}); if (value != null) await p.fill('dialog[open].ask-text-dialog input', value); await p.click('dialog[open].ask-text-dialog [data-ask-ok]'); };
    const bar = () => p.inputValue(Q);
    const panel = async () => { if (!(await p.$('.tc-page [data-tc-crit]:not([hidden]) [data-tc-tab]'))) await p.click('.tc-page [data-tc-chips] [data-tc-addcrit]'); await p.waitForSelector('.tc-page [data-tc-crit] [data-tc-tab]', {timeout: 5000}); };
    const tab = async k => { await p.click(`.tc-page [data-tc-crit] [data-tc-tab="${k}"]`); await sleep(100); };
    try {
        seedMore(B.tmp);
        await ev(() => { ['genealogie-tout-chercher', 'genealogie-menus'].forEach(k => localStorage.removeItem(k)); });
        // 🧰 un jeu de Données « de la page » (load()) : installé, petit, avec un lien vers sa source
        await ev(() => { const E = window.LCNDA_EXT; E.dataLists = [...(E.dataLists || []), {id: 'tc-test-moulins', icon: '🏭', label: 'Moulins de test', group: 'Le lieu', sourceUrl: 'https://example.org/moulins', installed: () => true,
            fields: [{key: 'nom', label: 'Nom', type: 'text'}, {key: 'lieu', label: 'Lieu', type: 'place'}, {key: 'url', label: 'Lien', type: 'url'}], period: r => [r.a, r.b],
            load: () => [{nom: 'Moulin VALOMBRE', lieu: 'Parisot · Tarn', a: 1650, b: 1880, url: 'https://example.org/moulins/valombre'}, {nom: 'Moulin LACOMBE', lieu: 'Limoges', a: 1700, b: 1700, url: ''}]}]; });
        await openTout();

        // ─── la barre en couleurs ───
        await p.fill(Q, 'métier:meunier ET (mazaud OU "moulin")');
        await sleep(120);
        out.paint = await ev(() => { const h = document.querySelector('.tc-page .tc-hl'); return {k: [...h.querySelectorAll('.tc-hl-k')].map(x => x.textContent), v: [...h.querySelectorAll('.tc-hl-v')].map(x => x.textContent), op: [...h.querySelectorAll('.tc-hl-op')].map(x => x.textContent), q: h.querySelectorAll('.tc-hl-q').length, err: h.querySelectorAll('.tc-hl-err').length, text: h.textContent.replace(/\u200b/g, '')}; });
        await p.fill(Q, 'mazaud (meunier OU durand');
        await sleep(120);
        out.paren = await ev(() => ({msg: document.querySelector('.tc-page [data-tc-barerr]').hidden ? '' : document.querySelector('.tc-page [data-tc-barerr]').textContent, err: document.querySelectorAll('.tc-page .tc-hl .tc-hl-err').length, deco: getComputedStyle(document.querySelector('.tc-page .tc-hl .tc-hl-err')).textDecorationStyle}));
        await p.fill(Q, 'mazaud "moulin de');
        await sleep(120);
        out.quote = await ev(() => document.querySelector('.tc-page [data-tc-barerr]').textContent);
        await p.fill(Q, 'mazaud');
        await sleep(120);
        out.noErr = await ev(() => document.querySelector('.tc-page [data-tc-barerr]').hidden);

        // ─── les propositions : le menu de choix standard ───
        await p.fill(Q, '');
        await p.click(Q); await p.keyboard.type('méti', {delay: 20});
        await p.waitForSelector('.pk-list.pk-suggest .pk-item', {timeout: 5000});
        out.keys = await ev(() => { const l = document.querySelector('.pk-list.pk-suggest'); return {items: [...l.querySelectorAll('.pk-item')].map(x => x.textContent.trim()), mark: l.querySelectorAll('.pk-item mark').length, head: l.querySelector('.pk-head, .pk-grp')?.textContent || ''}; });
        await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
        await sleep(100);
        out.keyPicked = await bar();
        await p.keyboard.type('meu', {delay: 20});
        await p.waitForFunction(() => [...document.querySelectorAll('.pk-list.pk-suggest .pk-item')].some(x => /meuni/i.test(x.textContent)), null, {timeout: 5000});
        out.vals = await ev(() => [...document.querySelectorAll('.pk-list.pk-suggest .pk-item')].map(x => x.textContent.trim()));
        await p.keyboard.press('Escape');
        out.escClosed = await ev(() => !document.querySelector('.pk-list.pk-suggest') || document.querySelector('.pk-list.pk-suggest').hidden || !document.querySelector('.pk-list.pk-suggest').offsetParent);
        await p.fill(Q, ''); await p.click(Q); await p.keyboard.type('lieu:Parisot', {delay: 15});
        await p.waitForFunction(() => [...document.querySelectorAll('.pk-list.pk-suggest .pk-item')].some(x => /Parisot/.test(x.textContent)), null, {timeout: 8000});
        out.place = await ev(() => { const l = document.querySelector('.pk-list.pk-suggest'); return {grp: [...l.querySelectorAll('.pk-grp')].map(x => x.textContent.trim()), mark: [...l.querySelectorAll('.pk-item mark')].map(x => x.textContent), meta: [...l.querySelectorAll('.pk-item')].map(x => x.textContent)}; });
        await p.keyboard.press('Escape');

        // ─── une recherche : le temps, la mémoire ───
        await search('meunier');
        out.speed = await ev(() => document.querySelector('.tc-page .tc-speed')?.textContent || '');
        out.persons1 = await persons();
        await search('meunier');
        out.speed2 = await ev(() => document.querySelector('.tc-page .tc-speed')?.textContent || '');
        out.stopHidden = await ev(() => document.querySelector('.tc-page [data-tc-stop]').hidden);
        out.noData = (await groups()).includes('data');
        // ■ Arrêter : une recherche en cours, arrêtée
        out.stopped = await ev(async () => { const f = document.querySelector('.tc-page [data-tc-form]'), i = f.querySelector('[name=q]'); i.value = 'pendant:épidémie sans:source'; i.dispatchEvent(new Event('input', {bubbles: true}));
            f.querySelector('button[type=submit]').click(); await new Promise(r => setTimeout(r, 0)); const s = f.querySelector('[data-tc-stop]'), shown = !s.hidden; s.click(); await new Promise(r => setTimeout(r, 150));
            return {shown, after: document.querySelector('.tc-page .tc-speed')?.textContent || '', hidden: s.hidden}; });

        // ─── 🌍 pendant une guerre (serveur) ───
        out.war = await ev(() => window.LCNDA_APP.api('tout_chercher', {q: 'pendant:guerre', o: '{}'}));

        // ─── « ＋ Ajouter un critère » ───
        await p.fill(Q, 'meun*');
        await panel();
        out.tabs = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-tab]')].map(b => b.dataset.tcTab));
        out.cards = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-card]')].map(c => c.dataset.tcCard));
        out.cardLook = await ev(() => { const c = document.querySelector('.tc-page [data-tc-crit] .tc-cc'), s = getComputedStyle(c), h = getComputedStyle(c.querySelector('h3')); return {radius: s.borderRadius, border: s.borderTopWidth, shadow: s.boxShadow, head: h.backgroundColor}; });
        out.dataOff = await ev(() => document.querySelector('.tc-page [data-tc-crit] [data-tc-part="data"]')?.checked);
        // plus aucun « bientôt » (24be553 : tous devenus de vrais critères) : on les compte dans chaque onglet
        out.soonAll = 0;
        for (const k of ['jobs', 'mil', 'goods', 'dna', 'ctx', 'work', 'quality', 'expert']) { await tab(k); out.soonAll += await ev(() => document.querySelectorAll('.tc-page [data-tc-crit] .is-soon').length); }
        out.soon = await ev(() => { const s = [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')]; return {n: s.length, aria: s.every(x => x.getAttribute('aria-disabled') === 'true'), inputs: s.flatMap(x => [...x.querySelectorAll('input, select')]).every(i => i.disabled), why: s.every(x => (x.title || '').length > 10), txt: s.map(x => x.textContent).join(' ')}; });
        await tab('jobs');
        await p.fill('.tc-page [data-tc-crit] [data-tc-text="metier"]', 'meunier');
        await p.press('.tc-page [data-tc-crit] [data-tc-text="metier"]', 'Tab');
        await p.waitForSelector('.tc-page [data-tc-chip="f:metier"]', {timeout: 8000}).catch(() => {}); // (l'étiquette vient de l'explication, un peu après)
        out.mirror = {bar: await bar(), chip: await ev(() => [...document.querySelectorAll('.tc-page [data-tc-chip]')].map(c => c.dataset.tcChip + '=' + c.textContent.trim()))};
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done();
        out.mirrorHits = await persons();
        // la barre → le volet
        await p.fill(Q, 'métier:tisserand');
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(150);
        await panel(); await tab('jobs');
        out.back = await ev(() => document.querySelector('.tc-page [data-tc-crit] [data-tc-text="metier"]')?.value || '');
        // l'étiquette ✕ ôte le critère de la barre
        await p.click('.tc-page [data-tc-unchip="f:metier"]'); await sleep(300); await done(false);
        out.unchip = await bar();
        out.undo1 = await undoLast(); await sleep(400);
        out.undoBar = await bar();
        // ↶ Tout effacer, puis ↶ Annuler
        await p.fill(Q, 'meun* année:1780..1800 métier:meunier'); await p.click('.tc-page [data-tc-form] button[type=submit]'); await done();
        await panel();
        await p.click('.tc-page [data-tc-crit] [data-tc-clear]'); await sleep(300);
        out.cleared = await bar();
        out.undo2 = await undoLast(); await sleep(400);
        out.restored = await bar();
        // 💾 ces critères
        await p.click('.tc-page [data-tc-crit] [data-tc-savecrit]');
        await askOk('Mes meuniers'); await sleep(300);
        out.savedCrit = await ev(() => { try { return JSON.parse(localStorage.getItem('genealogie-tout-chercher') || '{}').crit || []; } catch (_) { return 'bad'; } });
        out.savedList = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-usecrit]')].map(b => b.textContent.trim()));
        // 🔎 chercher un critère
        await p.fill('.tc-page [data-tc-crit] [data-tc-find]', 'parrain'); await sleep(200);
        out.find = await ev(() => document.querySelector('.tc-page [data-tc-crit]').textContent.includes('parrain'));
        await p.fill('.tc-page [data-tc-crit] [data-tc-find]', ''); await sleep(150);
        out.critOverflow = await overflow();

        // ─── ⋯ Réorganiser : un onglet masqué, puis ↶ Réinitialiser + ↶ Annuler ───
        await p.click('.tc-page [data-tc-crit] [data-tc-reorg="tabs"]');
        await p.waitForSelector('dialog[open][data-menu-for="tc:tabs"] .menu-cfg-row', {timeout: 5000});
        out.reorgRows = await ev(() => document.querySelectorAll('dialog[open][data-menu-for="tc:tabs"] .menu-cfg-row').length);
        await p.click('dialog[open][data-menu-for="tc:tabs"] .menu-cfg-row[data-menu-key="dna"] [data-mc-st="hidden"]');
        await p.click('dialog[open][data-menu-for="tc:tabs"] .menu-cfg-row[data-menu-key="expert"] [data-mc-move="-1"]');
        await sleep(200);
        await ev(() => { const d = document.querySelector('dialog[open][data-menu-for="tc:tabs"]'); d.querySelector('[data-close], .modal-close, button[value=cancel], [data-modal-close]')?.click(); if (d.open) d.close(); });
        await sleep(300);
        out.prefs = await ev(() => { try { return JSON.parse(localStorage.getItem('genealogie-menus') || '{}'); } catch (_) { return {}; } });
        out.tabsAfter = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-tab]')].map(b => b.dataset.tcTab));
        await p.click('.tc-page [data-tc-crit] [data-tc-reorg^="cards:"]').catch(() => {});
        out.cardsDlg = await p.waitForSelector('dialog[open][data-menu-for^="tc:cards:"] .menu-cfg-row', {timeout: 3000}).then(() => true, () => false);
        await ev(() => { const d = document.querySelector('dialog[open][data-menu-for^="tc:cards:"]'); if (d) d.close(); });
        await sleep(150);
        await p.click('.tc-page [data-tc-crit] [data-tc-reorg-reset]'); await sleep(300);
        out.tabsReset = await ev(() => document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-tab]').length);
        out.undo3 = await undoLast(); await sleep(400);
        out.tabsUndo = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-tab]')].map(b => b.dataset.tcTab));

        // ─── 🧰 Données installées : cochées → le groupe « 🧰 Données », ↗ source ───
        await tab('main');
        await ev(() => { const c = document.querySelector('.tc-page [data-tc-crit] [data-tc-part="data"]'); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('change', {bubbles: true})); } });
        await sleep(200);
        await search('valombre');
        await p.waitForFunction(() => document.querySelector('.tc-page [data-tc-res] [data-tc-group="data"] .tc-open'), null, {timeout: 90000}).catch(() => {});
        out.data = await ev(() => { const g = document.querySelector('.tc-page [data-tc-res] [data-tc-group="data"]'); return g ? {head: g.querySelector('h3, h2, .tc-gh, summary')?.textContent || g.textContent.slice(0, 40), items: [...g.querySelectorAll('.tc-open')].map(x => x.textContent), src: [...g.querySelectorAll('a[data-tc-src]')].map(a => [a.getAttribute('href'), a.target, a.rel]), lbl: [...g.querySelectorAll('.tc-lbl')].map(x => x.textContent)} : null; });
        if (!out.data) out.dataWhy = await ev(() => ({speed: document.querySelector('.tc-page .tc-speed')?.textContent, say: document.querySelector('.tc-page [data-tc-say]')?.textContent, groups: [...document.querySelectorAll('.tc-page [data-tc-res] [data-tc-group]')].map(g => g.dataset.tcGroup), q: document.querySelector('.tc-page [name=q]').value, ls: localStorage.getItem('genealogie-tout-chercher')}));
        out.dataLieu = await ev(() => window.LCNDA_APP.api('tout_chercher', {q: 'lieu:Limoges moulin', o: JSON.stringify({parts: ['data']}), part: 'data'}));
        out.dataYear = await ev(() => window.LCNDA_APP.api('tout_chercher', {q: 'année:1690..1710 moulin', o: JSON.stringify({parts: ['data']}), part: 'data'}));
        // ouvrir : la liste du jeu
        let clickErr = ''; await p.click('.tc-page [data-tc-res] [data-tc-group="data"] .tc-open').catch(e => { clickErr = String(e.message).slice(0, 600); });
        await p.waitForFunction(() => document.querySelector('dialog[open], .ld-page, [data-ld-key], .ld-dlg') && /Moulin/.test(document.body.textContent), null, {timeout: 20000}).catch(() => {});
        out.opened = await ev(() => !!document.querySelector('dialog[open], .ld-page, [data-ld-key], .ld-dlg') && /Moulin/.test(document.body.textContent));
        if (!out.opened) out.openedWhy = {clickErr, ...await ev(() => ({groupes: [...document.querySelectorAll('.tc-page [data-tc-res] [data-tc-group]')].map(g => g.dataset.tcGroup), fenetres: [...document.querySelectorAll('dialog[open]')].map(d => d.className + ' ' + d.textContent.slice(0, 120)), messages: [...document.querySelectorAll('.toast')].map(x => x.textContent.slice(0, 160)), adresse: location.hash}))};
        await ev(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        await openTout();

        out.overflow = await overflow();
        await ev(() => { document.documentElement.dataset.theme = 'dark'; document.body.classList.add('theme-dark', 'dark'); });
        await sleep(150);
        out.overflowDark = await overflow();
        out.dark = await ev(() => { const i = document.querySelector('.tc-page [name=q]'), s = getComputedStyle(document.body); return {bg: s.backgroundColor, hl: getComputedStyle(document.querySelector('.tc-page .tc-hl')).color, input: getComputedStyle(i).color}; });

        // ─── 🔒 consultation : pas de 💾, pas de ⋯ ───
        if (!narrow) {
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = true; document.body.classList.add('is-kiosk', 'kiosk-mode'); });
            out.kiosk = await ev(() => window.LCNDA_APP.api('tout_chercher', {q: 'meunier', o: '{}'}).then(r => ({ok: !!r.groups}), e => ({err: e.message})));
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = false; document.body.classList.remove('is-kiosk', 'kiosk-mode'); });
        }
    } finally { await B.stop(); }

    t(`[${tag}] barre en couleurs : clés, valeurs, opérateurs`, () => { assert.deepEqual(out.paint.k, ['métier:']); assert.ok(out.paint.v.includes('meunier'), JSON.stringify(out.paint)); assert.ok(out.paint.op.includes('ET') && out.paint.op.includes('OU'), JSON.stringify(out.paint)); assert.ok(out.paint.q >= 1); assert.equal(out.paint.err, 0); assert.equal(out.paint.text, 'métier:meunier ET (mazaud OU "moulin")'); });
    t(`[${tag}] parenthèse ou guillemet oublié : souligné, message en français`, () => { assert.match(out.paren.msg, /parenthèse/); assert.ok(out.paren.err >= 1); assert.equal(out.paren.deco, 'wavy'); assert.match(out.quote, /guillemet/); assert.equal(out.noErr, true); });
    t(`[${tag}] propositions de clés : le menu de choix standard, ↓ Entrée`, () => { assert.ok(out.keys.items.some(x => /métier/.test(x)), out.keys.items.join()); assert.ok(out.keys.mark > 0); assert.match(out.keyPicked, /^métier/); });
    t(`[${tag}] propositions de valeurs (la base), Échap ferme`, () => { assert.ok(out.vals.some(x => /meunier/.test(x)), out.vals.join()); assert.ok(out.escClosed); });
    t(`[${tag}] lieu : « Dans ta généalogie », lettres marquées`, () => { assert.ok(out.place.grp.some(g => /Dans ta généalogie/.test(g)), out.place.grp.join()); assert.ok(out.place.mark.some(m => /Parisot/i.test(m)), out.place.mark.join()); assert.ok(out.place.meta.some(m => /Tarn/.test(m)), out.place.meta.join()); });
    t(`[${tag}] le temps est dit, la 2e fois « en mémoire »`, () => { assert.match(out.speed, /\d+,\d+ s · \d+ résultat/); assert.match(out.speed2, /en mémoire/); assert.ok(out.persons1.some(x => /Jean MAZAUD/.test(x)), out.persons1.join()); assert.equal(out.stopHidden, true); assert.equal(out.noData, false, 'Données : décochées par défaut'); });
    t(`[${tag}] ■ Arrêter`, () => { assert.ok(out.stopped.shown, JSON.stringify(out.stopped)); assert.ok(out.stopped.hidden); assert.match(out.stopped.after, /Arrêtée|résultat/); });
    t(`[${tag}] 🌍 pendant une guerre`, () => { const n = (out.war.groups || []).filter(g => g.key === 'persons').flatMap(g => g.items.map(i => i.t)); assert.ok(n.some(x => /Jacques DURAND/.test(x)), JSON.stringify(n)); assert.ok(!n.some(x => /Pierre LACOMBE/.test(x)), 'sans date : pas « pendant » ' + n.join()); });
    t(`[${tag}] 15 onglets, cartes au nouveau dessin`, () => { assert.equal(out.tabs.length, 15, out.tabs.join()); assert.ok(out.cards.length >= 4); assert.equal(out.cardLook.radius, '0px'); assert.equal(out.cardLook.border, '2px'); assert.notEqual(out.cardLook.shadow, 'none'); assert.equal(out.dataOff, false); });
    t(`[${tag}] « bientôt » : il n’en reste plus aucun (24be553), dans aucun onglet`, () => { assert.equal(out.soonAll, 0); assert.equal(out.soon.n, 0); });
    t(`[${tag}] volet → barre : métier:meunier + étiquette`, () => { assert.match(out.mirror.bar, /^meun\* métier:meunier$/); assert.ok(out.mirror.chip.some(c => /^f:metier=.*meunier/.test(c)), 'étiquettes : ' + out.mirror.chip.join()); assert.ok(out.mirrorHits.some(x => /Jean MAZAUD/.test(x)), out.mirrorHits.join()); });
    t(`[${tag}] barre → volet, ✕ et ↶ Annuler`, () => { assert.equal(out.back, 'tisserand'); assert.equal(out.unchip.trim(), ''); assert.ok(out.undo1); assert.equal(out.undoBar, 'métier:tisserand'); });
    t(`[${tag}] ↶ Tout effacer + ↶ Annuler`, () => { assert.equal(out.cleared.trim(), 'meun*'); assert.ok(out.undo2); assert.equal(out.restored, 'meun* année:1780..1800 métier:meunier'); });
    t(`[${tag}] 💾 critères enregistrés`, () => { assert.ok(Array.isArray(out.savedCrit) && out.savedCrit.some(c => c.name === 'Mes meuniers' && /métier:meunier/.test(c.bar)), JSON.stringify(out.savedCrit)); assert.ok(out.savedList.some(x => /Mes meuniers/.test(x)), out.savedList.join()); });
    t(`[${tag}] 🔎 chercher un critère`, () => assert.ok(out.find));
    t(`[${tag}] ⋯ Réorganiser : onglet masqué, ordre, cartes`, () => { assert.equal(out.reorgRows, 15); assert.ok((out.prefs['tc:tabs']?.hidden || []).includes('dna'), JSON.stringify(out.prefs)); assert.ok(!out.tabsAfter.includes('dna')); assert.ok(out.tabsAfter.indexOf('expert') < out.tabsAfter.indexOf('quality'), out.tabsAfter.join()); assert.ok(out.cardsDlg); });
    t(`[${tag}] ↶ Réinitialiser + ↶ Annuler`, () => { assert.equal(out.tabsReset, 15); assert.ok(out.undo3); assert.ok(!out.tabsUndo.includes('dna'), out.tabsUndo.join()); });
    t(`[${tag}] 🧰 Données : leur groupe, ↗ source`, () => {
        assert.ok(out.data, 'le groupe 🧰 Données ' + JSON.stringify(out.dataWhy)); assert.match(out.data.head, /Données/); assert.ok(out.data.items.some(x => /Moulin VALOMBRE/.test(x)), out.data.items.join());
        assert.ok(out.data.src.some(([h, tg, rel]) => h === 'https://example.org/moulins/valombre' && tg === '_blank' && /noopener/.test(rel)), JSON.stringify(out.data.src)); assert.ok(out.data.lbl.some(x => /Moulins de test/.test(x)), out.data.lbl.join());
    });
    t(`[${tag}] 🧰 Données : par lieu et par années`, () => {
        const it = r => (r.groups || []).filter(g => g.key === 'data').flatMap(g => g.items.map(i => i.t));
        assert.ok(it(out.dataLieu).includes('Moulin LACOMBE') && !it(out.dataLieu).includes('Moulin VALOMBRE'), it(out.dataLieu).join()); assert.ok(['Moulin LACOMBE', 'Moulin VALOMBRE'].every(x => it(out.dataYear).includes(x)), it(out.dataYear).join());
    });
    t(`[${tag}] 🧰 Données : un clic ouvre le jeu`, () => assert.ok(out.opened, JSON.stringify(out.openedWhy)));
    t(`[${tag}] pas de défilement de côté (volet, clair, sombre)`, () => { assert.ok(out.critOverflow <= 1, `${out.critOverflow}`); assert.ok(out.overflow <= 1, `${out.overflow}`); assert.ok(out.overflowDark <= 1); });
    if (!narrow) t('🔒 consultation : la recherche répond', () => assert.ok(out.kiosk.ok, JSON.stringify(out.kiosk)));
    t(`[${tag}] aucune erreur JS`, () => assert.deepEqual(out.jsErrs, []));
}

(async () => {
    for (const vp of [{width: 1440, height: 900}, {width: 390, height: 844}].filter(v => !process.env.TC_VP || String(v.width) === process.env.TC_VP)) {
        try { await run(vp); } catch (e) { results.push(['ÉCHEC', `${vp.width} px : arrêt`, e.stack || e.message]); }
    }
    for (const [s, n, m] of results) console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? `\n    ${m}` : ''}`);
    const bad = results.filter(r => r[0] !== 'ok').length;
    console.log(bad ? `\n${bad} échec(s) sur ${results.length}` : `\nTout est bon (${results.length} vérifications)`);
    process.exit(bad ? 1 : 0);
})();
