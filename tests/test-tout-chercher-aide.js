'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher, partie 2 : « ? Comment chercher » et les nouvelles façons de voir (app-tout-chercher-aide.js, app-tout-chercher-vues.js).
 *   node tests/test-tout-chercher-aide.js
 *  - l'aide en trois niveaux (familles → sous-familles → lignes), CHAQUE clé de la barre (ext.tcBar.KEYS) et chaque avec:/sans: y figure ;
 *  - sa case de recherche (C1) : filtre tout de suite, sans accents, « N lignes sur M contiennent … », mots surlignés ; « aucune ligne » ;
 *  - ⭐ L'essentiel / 🔎 Plus précis / 🧪 Tout, retenu (genealogie-tout-chercher : prefs.helpLv) ; un exemple → la barre (+ la case qu'il coche) ;
 *  - Voir : 📊 Compter (un clic → métier:… dans la barre), 📅 Frise, Grouper par année ; ⚖ Comparer avec la recherche d'avant ;
 *  - rien trouvé : « Avec les sons proches », « Vouliez-vous dire MAZAUD ? » ; 🔔 alerte : nouveaux résultats, ✕ + ↶ Annuler ;
 *  - moins d'une seconde ; 390 px sans défilement de côté ; thème sombre ; aucune erreur JS.
 *  Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };

function seedMore(tmp) {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
$p = new PDO('sqlite:' . getenv('DB')); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$t = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(900001,'Parisot','Tarn','France',43.8,1.85)");
$per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,?,?)");
foreach ([[901,'Jean','MAZAUD','male','deceased','meunier'],[902,'Pierre','LACOMBE','male','deceased','meunier'],[903,'Jacques','DURAND','male','deceased','cordonnier'],
    [904,'Marie','VALOMBRE','female','deceased','meunière']] as $r) { $per->execute($r); }
$ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)");
$ev->execute([901, $t('BIRT'), '1784', 1784, 900001]); $ev->execute([902, $t('BIRT'), '1812', 1812, 900001]); $ev->execute([903, $t('DEAT'), '1916', 1916, 900001]); $ev->execute([904, $t('BIRT'), '1791', 1791, 900001]);
echo 'ok';`], {encoding: 'utf8', env: {...process.env, DB: path.join(tmp, 'genealogy.sqlite')}});
    if (r.status !== 0 || !/ok/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}

async function run(viewport) {
    const B = await start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Q = '.tc-page [data-tc-form] [name=q]', HQ = '.tc-page [data-tc-helpbox] [data-tc-hq]';
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const done = () => p.waitForFunction(() => { const s = document.querySelector('.tc-page .tc-speed'); return s && !s.classList.contains('is-busy'); }, null, {timeout: 20000});
    // la recherche lancée (run() part tout de suite au clic) est finie : plus rien en cours, et le résultat est dessiné
    const settled = () => p.waitForFunction(() => { const st = window.LCNDA_EXT.toutChercher.state(), r = document.querySelector('.tc-page [data-tc-res]'); return !st.loading && !st.ctl && r && !r.hidden && (r.querySelector('.tc-speed') || r.querySelector('.tc-empty')); }, null, {timeout: 20000});
    const search = async q => { await p.fill(Q, q); await p.click('.tc-page [data-tc-form] button[type=submit]'); await settled(); await sleep(150); };
    const helpText = () => ev(() => document.querySelector('.tc-page [data-tc-helpbox]').innerText);
    const typeHelp = async v => { await p.fill(HQ, v); await sleep(250); };
    try {
        seedMore(B.tmp);
        await ev(() => { ['genealogie-tout-chercher'].forEach(k => localStorage.removeItem(k)); });
        await openTout();

        // ─── ? Comment chercher : trois niveaux ───
        await p.click('.tc-page [data-tc-help]');
        await p.waitForSelector(HQ, {timeout: 5000});
        out.shape = await ev(() => { const h = document.querySelector('.tc-page [data-tc-helpbox]');
            return {fams: h.querySelectorAll('[data-tc-hfam]').length, subs: h.querySelectorAll('[data-tc-hsub]').length, rows: h.querySelectorAll('[data-tc-hrow]').length,
                open: [...h.querySelectorAll('[data-tc-hfam][open]')].map(d => d.dataset.tcHfam), lv: [...h.querySelectorAll('[data-tc-hlv]')].map(b => b.textContent.trim()),
                signes: h.querySelectorAll('[data-tc-hsub="signes"] tbody tr').length, isC1: !!h.querySelector('[data-tc-hq]').closest('.ui-search, .is-block'), focused: document.activeElement?.matches('[data-tc-hq]')}; });
        // chaque clé de la barre et chaque avec:/sans: est dans l'aide
        out.cover = await ev(() => { const h = document.querySelector('.tc-page [data-tc-helpbox]'), codes = [...h.querySelectorAll('code')].map(c => c.textContent), all = codes.join(' \n ');
            const bar = window.LCNDA_EXT.tcBar, miss = bar.KEYS.map(k => k[0]).filter(w => !codes.some(c => c.startsWith(`${w}:`)));
            const flags = ['avec', 'sans'].flatMap(k => bar.FIXED[k].map(([v]) => `${k}:${v}`)).filter(x => !all.includes(x));
            return {miss, flags, n: bar.KEYS.length}; });
        // la recherche dans l'aide : sans accents
        await typeHelp('date');
        out.date = await ev(() => { const h = document.querySelector('.tc-page [data-tc-helpbox]'), rows = [...h.querySelectorAll('[data-tc-hrow]')], f = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
            return {say: h.querySelector('[data-tc-hsay]').textContent, n: rows.length, every: rows.every(r => f(r.closest('[data-tc-hfam]').querySelector('summary').textContent + r.closest('[data-tc-hsub]').querySelector('h4').textContent + r.textContent).includes('date')),
                marks: h.querySelectorAll('[data-tc-hbody] mark').length, allOpen: [...h.querySelectorAll('[data-tc-hfam]')].every(d => d.open), lvOff: !h.querySelector('[data-tc-hlv].on')}; });
        await typeHelp('decennie');
        out.dec = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-helpbox] [data-tc-hrow] code')].map(c => c.textContent));
        await typeHelp('DÉCÈS');
        out.deces = await ev(() => document.querySelectorAll('.tc-page [data-tc-helpbox] [data-tc-hrow]').length);
        await typeHelp('zzqqxx');
        out.none = await ev(() => document.querySelector('.tc-page [data-tc-helpbox] [data-tc-hsay]').textContent);
        await typeHelp('');
        out.back = await ev(() => document.querySelectorAll('.tc-page [data-tc-helpbox] [data-tc-hrow]').length);
        // les niveaux : retenus
        await p.click('.tc-page [data-tc-hlv="1"]'); await sleep(150);
        out.lv1 = await ev(() => ({rows: document.querySelectorAll('.tc-page [data-tc-helpbox] [data-tc-hrow]').length, saved: JSON.parse(localStorage.getItem('genealogie-tout-chercher') || '{}').prefs?.helpLv, n: window.LCNDA_EXT.tcAide.count(1)}));
        await p.click('.tc-page [data-tc-hlv="3"]'); await sleep(150);
        // un exemple → la barre (et la recherche)
        await ev(() => { const d = document.querySelector('.tc-page [data-tc-hfam="dates"]'); d.open = true; });
        await p.click('.tc-page [data-tc-helpbox] [data-tc-ex="année:1780..1830"]');
        await settled();
        out.ex = {bar: await p.inputValue(Q), hits: await ev(() => [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].map(b => b.textContent))};
        // l'exemple d'une case : il la coche
        await ev(() => { const d = document.querySelector('.tc-page [data-tc-hfam="lire"]'); d.open = true; });
        out.phonBefore = await ev(() => document.querySelector('.tc-page [data-tc-o="phon"]').checked);
        await p.click('.tc-page [data-tc-helpbox] [data-tc-ex="Mazaut"]');
        await settled();
        out.phon = {checked: await ev(() => document.querySelector('.tc-page [data-tc-o="phon"]').checked), bar: await p.inputValue(Q), hits: await ev(() => [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].map(b => b.textContent))};
        await ev(() => { const c = document.querySelector('.tc-page [data-tc-o="phon"]'); c.checked = false; c.dispatchEvent(new Event('change', {bubbles: true})); });
        if (narrow) {
            await ev(() => document.querySelector('.tc-page [data-tc-helpbox] [data-tc-hfam="dates"]').scrollIntoView());
            out.narrowHelp = await overflow();
        }
        await p.click('.tc-page [data-tc-help]'); // refermer l'aide

        // ─── les façons de voir ───
        await search('meunier');
        out.t0 = await ev(() => document.querySelector('.tc-page .tc-speed')?.textContent || '');
        out.viewBar = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-view]')].map(b => b.dataset.tcView));
        await p.click('.tc-page [data-tc-view="count"]'); await sleep(150);
        out.count = await ev(() => ({rows: [...document.querySelectorAll('.tc-page .tc-ctable tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), by: document.querySelector('.tc-page [data-tc-countby]')?.value}));
        await p.click('.tc-page [data-tc-countv="metier"][data-tc-v="meunier"]');
        await settled();
        out.countClick = await p.inputValue(Q);
        await search('meunier');
        await p.click('.tc-page [data-tc-view="frise"]'); await sleep(150);
        out.frise = await ev(() => [...document.querySelectorAll('.tc-page .tc-fr-y')].map(x => x.textContent));
        await p.click('.tc-page [data-tc-view="list"]'); await sleep(100);
        await p.selectOption('.tc-page [data-tc-groupby]', 'year'); await sleep(150);
        out.grp = await ev(() => [...document.querySelectorAll('.tc-page .tc-grp')].map(g => g.dataset.tcG));
        await p.selectOption('.tc-page [data-tc-groupby]', 'part'); await sleep(150);
        out.grpBack = await ev(() => !!document.querySelector('.tc-page .tc-group[data-tc-group="persons"]'));
        out.prefs = await ev(() => JSON.parse(localStorage.getItem('genealogie-tout-chercher') || '{}').prefs);
        // ⚖ comparer avec la recherche d'avant (A = meunier, B = Parisot)
        await search('Parisot');
        await search('meunier');
        await p.click('.tc-page [data-tc-do="compare"]');
        await p.waitForSelector('.ui-actmenu-i', {timeout: 5000});
        await ev(() => [...document.querySelectorAll('.ui-actmenu-i')].find(b => /Parisot/.test(b.textContent))?.click());
        await p.waitForSelector('.tc-page [data-tc-cmp] [data-tc-cmpshow]', {timeout: 10000});
        out.cmp = await ev(() => ({tabs: [...document.querySelectorAll('.tc-page [data-tc-cmpshow]')].map(b => b.textContent.replace(/\s+/g, ' ').trim())}));
        await p.click('.tc-page [data-tc-cmpshow="b"]'); await sleep(100);
        out.cmpB = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-cmp] .tc-open')].map(b => b.textContent));
        await p.click('.tc-page [data-tc-cmpshow="both"]'); await sleep(100);
        out.cmpBoth = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-cmp] .tc-open')].map(b => b.textContent));
        await p.click('.tc-page [data-tc-cmpclose]'); await sleep(100);
        out.cmpClosed = await ev(() => !document.querySelector('.tc-page [data-tc-cmp]'));

        // ─── rien trouvé : des essais ───
        await search('Mazuad');
        await p.waitForSelector('.tc-page [data-tc-dym-w]', {timeout: 10000}).catch(() => {});
        out.empty = await ev(() => ({tries: [...document.querySelectorAll('.tc-page [data-tc-try]')].map(b => b.dataset.tcTry), dym: [...document.querySelectorAll('.tc-page [data-tc-dym-w]')].map(b => b.textContent)}));
        await p.click('.tc-page [data-tc-dym-w]').catch(() => {});
        await settled();
        out.dymBar = await p.inputValue(Q);
        out.dymHits = await ev(() => [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].map(b => b.textContent));

        // ─── 🔔 une alerte ───
        await search('meunier');
        await p.click('.tc-page [data-tc-do="alert"]');
        await p.waitForSelector('dialog[open].ask-text-dialog input', {timeout: 5000});
        await p.fill('dialog[open].ask-text-dialog input', 'Les meuniers');
        await p.click('dialog[open].ask-text-dialog [data-ask-ok]');
        await sleep(200);
        out.alert = await ev(() => { const a = JSON.parse(localStorage.getItem('genealogie-tout-chercher') || '{}').alerts || []; return {n: a.length, seen: a[0]?.seen?.length || 0, box: document.querySelector('.tc-page [data-tc-alerts]')?.textContent || ''}; });
        // on oublie ce qui a été vu : à la réouverture, l'alerte dit ses nouveaux résultats
        await ev(() => { const v = JSON.parse(localStorage.getItem('genealogie-tout-chercher')); v.alerts[0].seen = v.alerts[0].seen.filter(k => !/^person:90[12]$/.test(k)); localStorage.setItem('genealogie-tout-chercher', JSON.stringify(v)); window.LCNDA_EXT.toutChercher.state().alertsChecked = false; });
        await openTout();
        await p.waitForSelector('.tc-page .tc-alert-n.is-new', {timeout: 15000}).catch(() => {});
        out.alertNew = await ev(() => document.querySelector('.tc-page .tc-alert-n')?.textContent || '');
        await p.click('.tc-page [data-tc-alert-see]');
        await settled();
        out.alertSeen = await ev(() => ({bar: document.querySelector('.tc-page [name=q]').value, label: document.querySelector('.tc-page .tc-alert-n')?.textContent || ''}));
        await p.click('.tc-page [data-tc-alert-del]'); await sleep(150);
        out.alertDel = await ev(() => (JSON.parse(localStorage.getItem('genealogie-tout-chercher')).alerts || []).length);
        out.undo = await ev(() => { const b = [...document.querySelectorAll('.ui-toast button, .toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
        await sleep(150);
        out.alertBack = await ev(() => (JSON.parse(localStorage.getItem('genealogie-tout-chercher')).alerts || []).length);

        // ─── 390 px, thème sombre ───
        out.overflow = await overflow();
        await ev(() => document.documentElement.setAttribute('data-theme', 'dark'));
        if (!(await p.$('.tc-page [data-tc-helpbox]:not([hidden])'))) await p.click('.tc-page [data-tc-help]');
        await p.waitForSelector('.tc-page [data-tc-hfam="mots"][open] summary');
        out.dark = await ev(() => { const s = getComputedStyle(document.querySelector('.tc-page [data-tc-hfam="mots"] summary')), box = getComputedStyle(document.querySelector('.tc-page .tc-help')); return {sumBg: s.backgroundColor, sumFg: s.color, boxBg: box.backgroundColor, radius: box.borderRadius, shadow: box.boxShadow}; });
        await ev(() => document.documentElement.removeAttribute('data-theme'));
    } finally {
        await B.stop();
    }

    t(`[${tag}] l'aide : familles → sous-familles → lignes, 3 niveaux, case C1 (focus)`, () => { assert.ok(out.shape.fams >= 12, JSON.stringify(out.shape)); assert.ok(out.shape.subs >= 25); assert.ok(out.shape.rows >= 100, String(out.shape.rows)); assert.equal(out.shape.lv.length, 3); assert.deepEqual(out.shape.open, ['mots']); assert.equal(out.shape.signes, 7); assert.ok(out.shape.isC1); assert.ok(out.shape.focused); });
    t(`[${tag}] chaque clé de la barre (${out.cover?.n}) et chaque avec:/sans: est dans l'aide`, () => { assert.deepEqual(out.cover.miss, []); assert.deepEqual(out.cover.flags, []); });
    t(`[${tag}] chercher « date » : seulement les lignes qui en parlent, surlignées, compte dit`, () => { assert.ok(out.date.n >= 6 && out.date.n < out.shape.rows, String(out.date.n)); assert.ok(out.date.every); assert.ok(out.date.marks > 0); assert.ok(out.date.allOpen); assert.ok(out.date.lvOff); assert.match(out.date.say, new RegExp(`${out.date.n} lignes sur ${out.shape.rows} contiennent « date »`)); });
    t(`[${tag}] sans accents : « decennie » → décennie:, « DÉCÈS » trouve ; rien → dit ; vide → tout revient`, () => { assert.ok(out.dec.includes('décennie:'), out.dec.join()); assert.ok(out.deces > 0); assert.match(out.none, /Aucune ligne ne contient « zzqqxx »/); assert.equal(out.back, out.shape.rows); });
    t(`[${tag}] ⭐ L'essentiel : moins de lignes, retenu`, () => { assert.equal(out.lv1.rows, out.lv1.n); assert.ok(out.lv1.n < out.shape.rows && out.lv1.n >= 20); assert.equal(out.lv1.saved, 1); });
    t(`[${tag}] un exemple se met dans la barre et cherche`, () => { assert.equal(out.ex.bar, 'année:1780..1830'); assert.ok(out.ex.hits.length > 0, out.ex.hits.join()); });
    t(`[${tag}] l'exemple « Sons proches » coche la case`, () => { assert.equal(out.phonBefore, false); assert.equal(out.phon.checked, true); assert.equal(out.phon.bar, 'Mazaut'); assert.ok(out.phon.hits.some(x => /MAZAUD/.test(x)), out.phon.hits.join()); });
    t(`[${tag}] moins d'une seconde`, () => { const m = out.t0.match(/([\d,]+)\s*s/); assert.ok(m, out.t0); assert.ok(parseFloat(m[1].replace(',', '.')) < 1, out.t0); });
    t(`[${tag}] Voir : Liste, Frise, Compter, Carte, Arbre`, () => { assert.deepEqual(out.viewBar, ['list', 'frise', 'count', 'map', 'tree']); }); // 🗺 Carte : ajoutée par le lot « work » (r-map) ; 🌳 Arbre (r-tree, app-tout-chercher-vues.js)
    t(`[${tag}] 📊 Compter par métier, un clic → métier:meunier dans la barre`, () => { assert.equal(out.count.by, 'metier'); assert.ok(out.count.rows.some(r => /^meunier 2\b/.test(r)), out.count.rows.join(' | ')); assert.match(out.countClick, /métier:meunier/); });
    t(`[${tag}] 📅 Frise par décennies ; Grouper par année, puis par partie`, () => { assert.ok(out.frise.includes('1780–1789') && out.frise.includes('1810–1819'), out.frise.join()); assert.ok(out.grp.includes('1780–1789'), out.grp.join()); assert.ok(out.grpBack); assert.equal(out.prefs.group, 'part'); assert.equal(out.prefs.view, 'list'); });
    t(`[${tag}] ⚖ Comparer avec la recherche d'avant`, () => { assert.equal(out.cmp.tabs.length, 3); assert.match(out.cmp.tabs[0], /^0 dans A et pas dans B/); assert.match(out.cmp.tabs[1], /^3 dans les deux/); assert.ok(out.cmpB.some(x => /Jacques DURAND/.test(x)), out.cmpB.join()); assert.ok(!out.cmpB.some(x => /Jean MAZAUD/.test(x))); assert.ok(out.cmpBoth.some(x => /Jean MAZAUD/.test(x)) && out.cmpBoth.some(x => /Pierre LACOMBE/.test(x)), out.cmpBoth.join()); assert.ok(out.cmpClosed); });
    t(`[${tag}] rien trouvé : essais d'un clic, « Vouliez-vous dire MAZAUD ? »`, () => { assert.ok(out.empty.tries.includes('phon'), out.empty.tries.join()); assert.ok(out.empty.dym.some(x => /MAZAUD/.test(x)), out.empty.dym.join()); assert.equal(out.dymBar, 'MAZAUD'); assert.ok(out.dymHits.some(x => /MAZAUD/.test(x))); });
    t(`[${tag}] 🔔 alerte : créée, nouveaux résultats dits, « Voir » les marque vus, ✕ + ↶ Annuler`, () => { assert.equal(out.alert.n, 1); assert.ok(out.alert.seen >= 2); assert.match(out.alert.box, /Les meuniers/); assert.match(out.alertNew, /2 nouveaux/); assert.equal(out.alertSeen.bar, 'meunier'); assert.match(out.alertSeen.label, /rien de nouveau/); assert.equal(out.alertDel, 0); assert.ok(out.undo); assert.equal(out.alertBack, 1); });
    t(`[${tag}] pas de défilement de côté`, () => { assert.ok(out.overflow <= 1, String(out.overflow)); if (narrow) assert.ok(out.narrowHelp <= 1, String(out.narrowHelp)); });
    t(`[${tag}] thème sombre ; coins carrés, ombre bleue`, () => { assert.notEqual(out.dark.sumBg, out.dark.sumFg); assert.equal(out.dark.radius, '0px'); assert.match(out.dark.shadow, /rgb/); });
    t(`[${tag}] aucune erreur JS`, () => assert.deepEqual(out.jsErrs, []));
}

(async () => {
    await run({width: 1280, height: 900});
    await run({width: 390, height: 844});
    let bad = 0;
    for (const [s, n, m] of results) { console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? ' — ' + m : ''}`); if (s !== 'ok') bad++; }
    console.log(bad ? `${bad} échec(s)` : `Tout est bon (${results.length}).`);
    process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
