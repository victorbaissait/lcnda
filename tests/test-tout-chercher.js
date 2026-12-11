'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Recherche › « Tout chercher » (maquette-tout-chercher.html ; assets/js/app-tout-chercher.js, lib/tout_chercher.php) :
 *   node tests/test-tout-chercher.js
 *  Le premier onglet de Recherche ; chaque signe du langage (mots, "…", ET, OU, -mot, SAUF, *, ( )), les fautes (message, pas d'erreur),
 *  la phrase en français, les options (accents, sons proches, mot entier), quelques critères (années, branche, lieu, état) en étiquettes
 *  avec ✕ et « ↶ Annuler », l'aide et ses exemples, le surlignage sans faille (<mark>, texte échappé), 💾 recherche enregistrée et relancée,
 *  📋 liste, 🧺 présent ; « Poser une question » sur toute la largeur ; consultation : ni vivants ni confidentiels, ni 🧺 📋 💾.
 *  1440 px et 390 px (pas de défilement de côté) ; aucune erreur JS. Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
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
$p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(70,'Paris','Paris','France',48.8566,2.3522)");
$per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation,is_private) VALUES(?,?,?,?,?,?,?)");
foreach ([[901,'Jean','MAZAUD','male','deceased','meunier',0],[902,'Pierre','LACOMBE','male','deceased','cultivateur',0],[903,'Jacques','DURAND','male','deceased','cordonnier',0],
    [904,'Marie','DURAND','female','deceased','tailleuse',0],[905,'Aurore','VALOMBRE','female','living','meunière',0],[906,'Louis','VALOMBRE','male','deceased','tisserand',0],
    [907,'Hélène','MAZAUT','female','deceased','',0],[908,'Paul','DURAND','male','deceased','',0],[909,'Bérénice','VALOMBRE','female','deceased','meunière',1]] as $r) { $per->execute($r); }
$ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)");
$ev->execute([901, $t('BIRT'), '1784', 1784, 1]); $ev->execute([903, $t('BIRT'), '1789', 1789, 70]); $ev->execute([904, $t('BIRT'), '1791', 1791, 1]); $ev->execute([906, $t('BIRT'), '1790', 1790, 2]);
$nt = $p->prepare("INSERT INTO notes(entity_type,entity_id,title,body,created_at) VALUES('person',?,'',?,datetime('now'))");
$nt->execute([901, 'demeurant au moulin de la Rive']); $nt->execute([902, 'gendre du farinier du moulin de la Rive']); $nt->execute([905, 'vit au moulin de la Rive']);
$nt->execute([906, 'baptisé en 1789 à Chamberet']); $nt->execute([909, 'tient le moulin de la Rive']);
$nt->execute([908, '<img src=x onerror="window.__xss=1"> farinier <script>window.__xss=2</script>']);
echo 'ok';`], {encoding: 'utf8', env: {...process.env, DB: path.join(tmp, 'genealogy.sqlite')}});
    if (r.status !== 0 || !/ok/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {};
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const api = (q, o = {}) => ev(([q, o]) => window.LCNDA_APP.api('tout_chercher', {q, o: JSON.stringify(o)}), [q, o]);
    const names = r => (r.groups || []).filter(g => g.key === 'persons').flatMap(g => g.items.map(i => i.t));
    const ids = r => (r.groups || []).filter(g => g.key === 'persons').flatMap(g => g.items.map(i => Number(i.id)));
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const search = async q => { await p.fill('.tc-page [data-tc-form] [name=q]', q); await p.click('.tc-page [data-tc-form] button[type=submit]'); await p.waitForFunction(() => { const b = document.querySelector('.tc-page [data-tc-res]'); return b && !b.hidden && !b.querySelector('.loading-screen, .ui-spinner, [class*=spinner]'); }, null, {timeout: 20000}); await sleep(200); };
    const undoLast = () => ev(() => { const b = [...document.querySelectorAll('.ui-toast button, .toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
    const askOk = async value => { await p.waitForSelector('dialog[open].ask-text-dialog input', {timeout: 5000}); if (value != null) await p.fill('dialog[open].ask-text-dialog input', value); await p.click('dialog[open].ask-text-dialog [data-ask-ok]'); };
    try {
        seedMore(B.tmp);
        await ev(() => { localStorage.removeItem('genealogie-tout-chercher'); localStorage.removeItem('genealogie-research-kind-order'); localStorage.removeItem('genealogie-research-kind-hidden'); });
        await openTout();
        out.kinds = await ev(() => [...document.querySelectorAll('#research-form [name=search_kind] option')].map(o => o.value));
        out.menuFirst = await ev(() => document.querySelector('[data-rk-menu] [data-rk-pick]')?.dataset.rkPick || '');

        /* ═════ chaque signe du langage (le serveur) ═════ */
        if (!narrow) {
            const Q = {};
            for (const q of ['meunier', 'meunier moulin', '"moulin de la Rive"', '"la Rive du moulin"', 'MAZAUD ET meunier', 'meunier OU farinier', 'Durand (tailleuse OU cordonnier) -Paris', 'Durand ET (tailleuse OU cordonnier) SAUF Paris', 'cordonn*', 'Valombre ET (1789 OU 1790)', 'helene', 'hélène mazaud', 'DURAND'])
                Q[q] = await api(q);
            out.Q = Q;
            out.word = await api('meunier', {word: 1});
            out.strict = await api('helene', {accents: 0});
            out.phon = await api('hélène mazaud', {phon: 1});
            out.errs = {};
            for (const q of ['(farinier', 'farinier)', '"moulin', 'OU meunier', 'meunier ET', '-Paris', 'meunier SAUF', 'a*', '()']) out.errs[q] = await api(q);
            // critères
            out.years = await api('Durand', {when: {from: 1790, to: 1795}});
            out.branch = await api('', {who: {mode: 'branch', ref: 's:VALOMBRE'}, parts: ['persons']});
            out.place = await api('Durand', {where: {place_id: 70, km: 0}});
            out.placeR = await api('', {where: {place_id: 1, km: 15}, parts: ['persons']});
            out.stateSrc = await api('Durand', {state: {src: 'with'}});
            out.stateNo = await api('Durand', {state: {src: 'without'}, parts: ['persons'], who: {mode: 'branch', ref: 's:DURAND'}});
            out.desc = await api('', {who: {mode: 'asc', id: 903}, parts: ['persons']});
        }

        /* ═════ l'écran ═════ */
        await p.fill('.tc-page [data-tc-form] [name=q]', '"moulin de la Rive" ET (meunier OU farinier) -Paris');
        await p.waitForFunction(() => /Cherche/.test(document.querySelector('.tc-page [data-tc-say]')?.textContent || ''), null, {timeout: 8000});
        out.say = await ev(() => document.querySelector('.tc-page [data-tc-say]').textContent);
        await p.fill('.tc-page [data-tc-form] [name=q]', '"moulin de la');
        await p.waitForFunction(() => document.querySelector('.tc-page [data-tc-say]')?.classList.contains('is-error'), null, {timeout: 8000});
        out.sayErr = await ev(() => document.querySelector('.tc-page [data-tc-say]').textContent);
        await search('farinier OU meunier');
        out.ui = await ev(() => {
            const page = document.querySelector('.tc-page');
            return {groups: [...page.querySelectorAll('.tc-group')].map(g => g.dataset.tcGroup), marks: page.querySelectorAll('.tc-res mark').length, markTxt: [...page.querySelectorAll('.tc-res mark')].map(m => m.textContent.toLowerCase()),
                img: page.querySelectorAll('.tc-res img').length, script: page.querySelectorAll('.tc-res script').length, xss: window.__xss || 0,
                rawImg: /&lt;img src=x/.test(page.querySelector('.tc-res').innerHTML) || /<img src=x/.test(page.querySelector('.tc-res').textContent),
                acts: [...page.querySelectorAll('[data-tc-act]')].map(b => b.dataset.tcAct), text: page.textContent};
        });
        // tri, repli d'une partie
        await p.selectOption('.tc-page [data-tc-sort]', 'name'); await sleep(200);
        out.sorted = await ev(() => [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].map(b => b.textContent));
        await p.click('.tc-group[data-tc-group="persons"] [data-tc-toggle]'); await sleep(150);
        out.folded = await ev(() => document.querySelector('.tc-group[data-tc-group="persons"] .tc-body').hidden);
        await p.click('.tc-group[data-tc-group="persons"] [data-tc-toggle]'); await sleep(150);
        // ouvrir un résultat : une personne
        if (!narrow) {
            await p.evaluate(() => [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].find(b => /MAZAUD/.test(b.textContent))?.click());
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'personnes', null, {timeout: 10000}).catch(() => {});
            out.opened = await ev(() => ({module: window.LCNDA_APP.state.module, id: window.LCNDA_APP.state.currentPersonId}));
            await openTout();
            out.kept = await ev(() => document.querySelectorAll('.tc-page .tc-group').length);
        }
        // ? Comment chercher : un exemple se met dans la barre
        await p.click('.tc-page [data-tc-help]');
        await p.waitForSelector('.tc-page [data-tc-helpbox]:not([hidden]) [data-tc-ex]');
        out.helpRows = await ev(() => document.querySelectorAll('.tc-page [data-tc-hsub="signes"] tbody tr').length); // les 7 signes de base (la 1re sous-famille de l'aide)
        await p.click('.tc-page [data-tc-ex="cordonn*"]');
        await p.waitForFunction(() => [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].some(b => /Jacques DURAND/.test(b.textContent)), null, {timeout: 15000}).catch(() => {});
        out.example = await ev(() => ({q: document.querySelector('.tc-page [name=q]').value, hit: [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].map(b => b.textContent)}));
        // ＋ Ajouter un critère : les années → une étiquette ; ✕ ; ↶ Annuler
        await search('Durand');
        await p.click('.tc-page [data-tc-addcrit]');
        await p.waitForSelector('.tc-page [data-tc-crit]:not([hidden]) [data-tc-f="when.from"]');
        await p.fill('.tc-page [data-tc-f="when.from"]', '1790'); await p.fill('.tc-page [data-tc-f="when.to"]', '1795');
        await p.dispatchEvent('.tc-page [data-tc-f="when.to"]', 'change');
        await p.waitForFunction(() => document.querySelector('.tc-page [data-tc-chip="when"]'), null, {timeout: 8000});
        await p.waitForFunction(() => !document.querySelector('.tc-group[data-tc-group="persons"]') || ![...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].some(b => /Jacques/.test(b.textContent)), null, {timeout: 8000}).catch(() => {});
        out.crit = await ev(() => ({chip: document.querySelector('.tc-page [data-tc-chip="when"]')?.textContent || '', persons: [...document.querySelectorAll('.tc-group[data-tc-group="persons"] .tc-open')].map(b => b.textContent),
            say: document.querySelector('.tc-page [data-tc-say]').textContent}));
        out.critOverflow = await overflow();
        await p.click('.tc-page [data-tc-unchip="when"]');
        await p.waitForFunction(() => !document.querySelector('.tc-page [data-tc-chip="when"]'), null, {timeout: 8000}).catch(() => {});
        out.unchip = await ev(() => !document.querySelector('.tc-page [data-tc-chip="when"]'));
        out.undid = await undoLast();
        await p.waitForFunction(() => document.querySelector('.tc-page [data-tc-chip="when"]'), null, {timeout: 8000}).catch(() => {});
        out.undo = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="when"]'));
        await p.click('.tc-page [data-tc-unchip="when"]'); await sleep(500);
        // 💾 enregistrer, puis relancer
        await search('cordonn*');
        await p.click('.tc-page [data-tc-act="save"]'); await askOk('Les cordonniers');
        await p.waitForSelector('.tc-page [data-tc-run]', {timeout: 5000});
        out.saved = await ev(() => JSON.parse(localStorage.getItem('genealogie-tout-chercher') || '{}').saved || []);
        await p.fill('.tc-page [name=q]', 'zzz'); await search('zzz');
        await p.click('.tc-page [data-tc-run]');
        await p.waitForFunction(() => document.querySelector('.tc-page [name=q]').value === 'cordonn*' && [...document.querySelectorAll('.tc-open')].some(b => /Jacques DURAND/.test(b.textContent)), null, {timeout: 15000}).catch(() => {});
        out.rerun = await ev(() => ({q: document.querySelector('.tc-page [name=q]').value, hit: [...document.querySelectorAll('.tc-group .tc-open')].some(b => /Jacques DURAND/.test(b.textContent))}));
        // 📋 faire une liste
        if (!narrow) {
            await p.click('.tc-page [data-tc-act="list"]'); await askOk('Cordonniers trouvés');
            await sleep(1200);
            out.lists = await ev(() => window.LCNDA_APP.api('my_lists').then(r => (r.lists || []).map(l => l.name)).catch(e => [e.message]));
        }
        out.overflow = await overflow();
        // 🌙 sombre
        await ev(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(150);
        out.dark = await ev(() => { const s = getComputedStyle(document.querySelector('.tc-page .tc-box')); return {radius: s.borderTopLeftRadius, shadow: s.boxShadow}; });
        out.overflowDark = await overflow();
        await ev(() => { delete document.documentElement.dataset.theme; });
        // ❓ « Poser une question en français » : toute la largeur
        await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'question'; A.renderSidebar?.(); A.setModule('recherche'); });
        await p.waitForSelector('#workspace .h-question', {timeout: 15000});
        out.question = await ev(() => { const q = document.querySelector('#workspace .h-question').getBoundingClientRect(), el = document.querySelector('#workspace .page'), cs = getComputedStyle(el); return {q: q.width, page: el.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)}; });

        /* ═════ 🔒 consultation ═════ */
        if (!narrow) {
            await ev(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}));
            try {
                await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_EXT?.toutChercher && document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
                out.k = await api('"moulin de la Rive"');
                out.kName = await api('VALOMBRE');
                out.kAsc = await api('', {who: {mode: 'asc', id: 905}, parts: ['persons']});
                await openTout();
                await search('"moulin de la Rive"');
                out.kUi = await ev(() => ({acts: [...document.querySelectorAll('.tc-page [data-tc-act]')].map(b => b.dataset.tcAct), text: document.querySelector('.tc-page').textContent}));
            } finally {
                await ev(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
            }
        }
        out.jsErrs = B.errs.slice();
    } finally { await B.stop(); }

    /* ═════ vérifications ═════ */
    t(`[${tag}] « Tout chercher » est le premier onglet de Recherche`, () => { assert.equal(out.kinds[0], 'tout', out.kinds.join(',')); assert.equal(out.menuFirst, 'tout'); });
    if (!narrow) {
        const Q = out.Q, has = (q, n) => names(Q[q]).some(x => x.includes(n));
        t('mots séparés = tous (ET)', () => { assert.ok(has('meunier', 'Jean MAZAUD')); assert.ok(has('meunier moulin', 'Jean MAZAUD')); assert.ok(!has('meunier moulin', 'Pierre LACOMBE')); });
        t('"…" = l’expression exacte, dans cet ordre', () => { for (const n of ['Jean MAZAUD', 'Pierre LACOMBE']) assert.ok(has('"moulin de la Rive"', n), n); assert.ok(!has('"la Rive du moulin"', 'Jean MAZAUD')); });
        t('ET', () => { assert.ok(has('MAZAUD ET meunier', 'Jean MAZAUD')); assert.ok(!has('MAZAUD ET meunier', 'MAZAUT')); });
        t('OU', () => { for (const n of ['Jean MAZAUD', 'Pierre LACOMBE', 'Paul DURAND']) assert.ok(has('meunier OU farinier', n), n); });
        t('-mot et SAUF', () => { for (const q of ['Durand (tailleuse OU cordonnier) -Paris', 'Durand ET (tailleuse OU cordonnier) SAUF Paris']) { assert.ok(ids(Q[q]).includes(904), q); assert.ok(!ids(Q[q]).includes(903), q); } });
        t('* = n’importe quelle fin de mot', () => assert.ok(has('cordonn*', 'Jacques DURAND')));
        t('( ) regroupe', () => { assert.ok(has('Valombre ET (1789 OU 1790)', 'Louis VALOMBRE')); });
        t('accents ignorés au départ, respectés sur demande', () => { assert.ok(has('helene', 'MAZAUT')); assert.ok(!names(out.strict).some(n => n.includes('MAZAUT'))); });
        t('sons proches : MAZAUD ≈ MAZAUT', () => { assert.ok(!ids(Q['hélène mazaud']).includes(907)); assert.ok(ids(out.phon).includes(907), names(out.phon).join()); });
        t('mot entier seulement', () => { assert.ok(names(out.word).some(n => n.includes('Jean MAZAUD'))); });
        t('la phrase dit ce que fera la recherche', () => assert.match(Q['Durand (tailleuse OU cordonnier) -Paris'].sentence, /Cherche « Durand », avec « tailleuse » ou « cordonnier », mais sans « Paris »/));
        t('fautes de frappe : un message aimable, jamais une erreur', () => { for (const [q, r] of Object.entries(out.errs)) { assert.equal(r.ok, false, q); assert.ok(String(r.problem).length > 10, q); } assert.match(out.errs['(farinier'].problem, /parenthèse/); assert.match(out.errs['"moulin'].problem, /guillemet/); });
        t('critère : années', () => { const n = ids(out.years); assert.ok(n.includes(904)); assert.ok(!n.includes(903)); assert.ok(out.years.chips.some(c => c.k === 'when')); assert.ok(out.years.skipped.length > 0); });
        t('critère : branche (nom)', () => { const n = names(out.branch); assert.ok(n.length >= 2 && n.every(x => x.includes('VALOMBRE')), n.join()); });
        t('critère : lieu, et lieu + rayon', () => { assert.ok(ids(out.place).includes(903)); assert.ok(!ids(out.place).includes(904)); assert.ok(names(out.placeR).length > 0); assert.match(out.placeR.chips.find(c => c.k === 'where').t, /15 km de Treignac/); });
        t('critère : avec / sans source', () => { assert.ok(!ids(out.stateSrc).includes(903)); assert.ok(ids(out.stateSrc).length > 0); assert.ok(ids(out.stateNo).includes(903)); });
        t('jamais « Personne # » ni « fiche n° »', () => { for (const r of Object.values(out.Q)) assert.doesNotMatch(JSON.stringify(r.groups), /Personne #|fiche n°/); });
        t('un résultat ouvre son écran (la fiche)', () => { assert.equal(out.opened.module, 'personnes'); assert.equal(Number(out.opened.id), 901); assert.ok(out.kept > 0, 'les résultats restent au retour'); });
        t('📋 liste faite avec les résultats', () => assert.ok(out.lists.includes('Cordonniers trouvés'), out.lists.join()));
        t('🔒 consultation : ni vivant ni confidentiel', () => {
            const all = JSON.stringify(out.k.groups) + JSON.stringify(out.kName.groups);
            assert.doesNotMatch(all, /Aurore|Bérénice/); assert.ok(names(out.k).some(n => n.includes('Jean MAZAUD'))); assert.ok(names(out.kName).some(n => n.includes('Louis VALOMBRE')));
            assert.equal(out.k.kiosk, true); assert.equal(names(out.kAsc).length, 0);
        });
        t('🔒 consultation : ni 🧺 ni 📋 ni 💾, ⤓ reste', () => { assert.deepEqual(out.kUi.acts, ['export']); assert.doesNotMatch(out.kUi.text, /Aurore|Bérénice/); });
    }
    t(`[${tag}] la phrase sous la barre (et la faute dite en français)`, () => { assert.match(out.say, /Cherche l’expression exacte « moulin de la Rive », avec « meunier » ou « farinier », mais sans « Paris »/); assert.match(out.sayErr, /guillemet/); });
    t(`[${tag}] résultats par partie, surlignés, sans faille`, () => {
        assert.ok(out.ui.groups.includes('persons'), out.ui.groups.join()); assert.ok(out.ui.marks > 0); assert.ok(out.ui.markTxt.every(m => /farini|meuni/.test(m)), out.ui.markTxt.join());
        assert.equal(out.ui.img, 0); assert.equal(out.ui.script, 0); assert.equal(out.ui.xss, 0); assert.ok(out.ui.rawImg, 'le texte est montré tel quel, échappé');
        assert.deepEqual(out.ui.acts, ['basket', 'list', 'save', 'export']); assert.doesNotMatch(out.ui.text, /Personne #|fiche n°/);
    });
    t(`[${tag}] tri par nom, partie repliable`, () => { const s = out.sorted; assert.deepEqual(s, [...s].sort((a, b) => a.localeCompare(b, 'fr', {sensitivity: 'base'}))); assert.equal(out.folded, true); });
    t(`[${tag}] ? Comment chercher : 7 signes, un exemple se met dans la barre`, () => { assert.equal(out.helpRows, 7); assert.equal(out.example.q, 'cordonn*'); assert.ok(out.example.hit.some(x => /Jacques DURAND/.test(x)), out.example.hit.join()); });
    t(`[${tag}] critère en étiquette, ✕ et ↶ Annuler`, () => { assert.match(out.crit.chip, /1790/); assert.ok(!out.crit.persons.some(x => /Jacques/.test(x)), out.crit.persons.join()); assert.ok(out.unchip); assert.ok(out.undid); assert.ok(out.undo); });
    t(`[${tag}] 💾 recherche enregistrée et relancée`, () => { assert.equal(out.saved.length, 1); assert.equal(out.saved[0].name, 'Les cordonniers'); assert.equal(out.saved[0].q, 'cordonn*'); assert.equal(out.rerun.q, 'cordonn*'); assert.ok(out.rerun.hit); });
    t(`[${tag}] pas de défilement de côté (clair, sombre, volet ouvert)`, () => { assert.ok(out.overflow <= 1, `${out.overflow}`); assert.ok(out.overflowDark <= 1); assert.ok(out.critOverflow <= 1, `${out.critOverflow}`); });
    t(`[${tag}] coins carrés, ombre décalée`, () => { assert.equal(out.dark.radius, '0px'); assert.notEqual(out.dark.shadow, 'none'); });
    t(`[${tag}] « Poser une question en français » prend toute la largeur`, () => assert.ok(out.question.q >= out.question.page * 0.95, JSON.stringify(out.question)));
    t(`[${tag}] aucune erreur JS`, () => assert.deepEqual(out.jsErrs, []));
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
