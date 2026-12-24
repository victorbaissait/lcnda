'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 4 jeux du groupe « famille (3) » : 🧬 Quel lien de parenté ?, ✍️ Memory des signatures, 👶 Le prénom de quelle époque ?, 🛠 Le bon métier.
 *     node tests/test-jeux-famille3.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 pour la logique seule)
 * 1. La logique sans écran (require) : les liens de parenté (même calcul que le trésor « Devine le lien de parenté » : ancêtre commun,
 *    générations, demi-frère), les questions (4 mots différents dont le bon), l'époque d'un prénom (points selon l'écart), le bon métier
 *    (4 métiers de l'arbre), le memory des signatures (paquet, paires, l'ordinateur qui se souvient, signatures dessinées de la démonstration).
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » (avec des signatures repérées sur un document) : une partie de
 *    chaque, ↶, 💡, reprise après rechargement, l'ordinateur joue, jamais un vivant ni une fiche confidentielle (ni leurs signatures),
 *    la démonstration (et son message) quand il n'y a pas assez de données, aucun POST, 390 px clair et sombre sans débordement,
 *    anglais, mode consultation (kiosque), aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const F = require('../assets/js/app-jeu-famille3-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['quellien', 'memsignatures', 'prenomepoque', 'bonmetier'];
const FICTIFS = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];

(async () => {
    console.log('Logique');
    const D = F.demo(), K = F.kin;
    await t('liens : ancêtre commun, générations de chaque côté, les mots du trésor (frère, oncle, cousin germain, demi-frère…)', () => {
        // une petite famille : 1 & 2 → 3, 4 ; 3 & 5 → 6 ; 4 & 7 → 8 ; 6 & 9 → 10 ; 1 & 11 → 12 (demi-frère de 3)
        const fams = [{a: 1, b: 2, c: [3, 4]}, {a: 3, b: 5, c: [6]}, {a: 4, b: 7, c: [8]}, {a: 6, b: 9, c: [10]}, {a: 1, b: 11, c: [12]}];
        const {par} = K.links(fams), term = (a, b, f = false) => K.term(K.of(par, a, b), f);
        assert.equal(term(3, 1), 'père'); assert.equal(term(1, 3), 'fils'); assert.equal(term(6, 1), 'grand-père'); assert.equal(term(10, 1), 'arrière-grand-père');
        assert.equal(term(3, 4), 'frère'); assert.equal(term(3, 4, true), 'sœur'); assert.equal(term(3, 12), 'demi-frère');
        assert.equal(term(6, 4), 'oncle'); assert.equal(term(4, 6), 'neveu'); assert.equal(term(6, 8), 'cousin germain'); assert.equal(term(10, 8), 'oncle à la mode de Bretagne');
        assert.equal(term(10, 4, true), 'grand-tante');
        const k = K.of(par, 6, 8); assert.deepEqual([k.anc === 1 || k.anc === 2, k.da, k.db], [true, 2, 2]); assert.equal(K.why(k), 'cousin');
        assert.equal(K.of(par, 3, 3), null); assert.equal(K.of(par, 3, 99), null, 'sans ancêtre commun : rien');
    });
    await t('liens : les questions (deux personnes jouables, l’ancêtre commun jouable, 4 mots différents dont le bon, des liens variés)', () => {
        const qs = K.questions(D.persons, D.families, 20, 's'), ok = new Set(D.persons.map(p => p.id)), {par} = K.links(D.families), by = new Map(D.persons.map(p => [p.id, p]));
        assert.equal(qs.length, 20);
        qs.forEach(q => {
            assert.ok(ok.has(q.a) && ok.has(q.b) && ok.has(q.anc)); assert.equal(q.choices.length, 4); assert.equal(new Set(q.choices).size, 4); assert.ok(q.choices.includes(q.term));
            assert.equal(K.term(K.of(par, q.a, q.b), by.get(q.b).g === 'f'), q.term);
            assert.equal(q.path[0], q.a); assert.equal(q.path[q.path.length - 1], q.b); assert.equal(q.path[q.da], q.anc);
        });
        assert.ok(new Set(qs.map(q => q.term)).size >= 5, 'des liens variés');
        // une personne absente (vivante, confidentielle) n'est jamais posée ni prise comme ancêtre commun
        const hidden = D.persons.find(p => p.sosa === 2).id, q2 = K.questions(D.persons.filter(p => p.id !== hidden), D.families, 20, 's');
        assert.ok(q2.every(q => q.a !== hidden && q.b !== hidden && q.anc !== hidden));
        assert.equal(K.questions(D.persons.slice(0, 1), D.families, 5, 's').length, 0);
        const R = L.rng('ai'), score = lv => qs.concat(qs, qs).filter(q => K.aiPick(q, lv, R) === q.term).length; assert.ok(score('difficile') > score('facile'));
    });
    const E = F.epoque;
    await t('époque d’un prénom : prénoms de l’arbre, décennies, 10 / 7 / 4 / 2 / 1 / 0 points selon l’écart, la naissance la plus proche compte', () => {
        const ppl = [{id: 1, first: 'Jean Baptiste', by: 1742, g: 'm'}, {id: 2, first: 'Jean', by: 1901, g: 'm'}, {id: 3, first: 'Rose', by: 1888, g: 'f'}, {id: 4, first: 'Kévin', by: 0, g: 'm'}];
        const names = E.names(ppl), jean = names.find(x => x.k === 'jean');
        assert.deepEqual(jean.years, [1742, 1901]); assert.ok(!names.some(x => x.k === 'kevin'), 'sans année : pas de question');
        assert.equal(E.points(jean, 1740), 10); assert.equal(E.points(jean, 1900), 10); assert.equal(E.points(jean, 1750), 7); assert.equal(E.points(jean, 1880), 4);
        assert.equal(E.points(jean, 1820), 0); assert.equal(E.gap(jean, 1760), 2);
        const qs = E.questions(D.persons, 10, 'e'); assert.equal(qs.length, 10); assert.equal(new Set(qs.map(q => q.k)).size, 10);
        const [lo, hi] = E.range(D.persons); assert.ok(lo % 10 === 0 && hi % 10 === 0 && lo < Math.min(...D.persons.map(p => p.by)) && hi > Math.max(...D.persons.map(p => p.by)));
        const R = L.rng('x'), far = lv => qs.reduce((s, q) => s + Math.abs(E.aiGuess(q, lv, R) - E.middle(q)), 0); assert.ok(far('difficile') < far('facile'));
    });
    const M = F.metier;
    await t('le bon métier : 4 métiers différents de l’arbre dont le bon, une personne une fois, 💡 enlève deux mauvais', () => {
        const qs = M.questions(D.persons, 10, 'm'), by = new Map(D.persons.map(p => [p.id, p])), jobs = new Set(D.persons.map(p => p.job).filter(Boolean));
        assert.equal(qs.length, 10); assert.equal(new Set(qs.map(q => q.id)).size, 10);
        qs.forEach(q => { assert.equal(by.get(q.id).job, q.job); assert.equal(new Set(q.choices).size, 4); assert.ok(q.choices.includes(q.job)); q.choices.forEach(c => assert.ok(jobs.has(c))); });
        const h = M.half(qs[0], L.rng('h')); assert.equal(h.length, 2); assert.ok(!h.includes(qs[0].job));
        assert.equal(M.questions(D.persons.map((p, i) => ({...p, job: ['a', 'b', 'c'][i % 3]})), 5, 'm').length, 0, 'moins de 4 métiers : rien');
    });
    const S = F.sig;
    await t('memory des signatures : paquet (signature ↔ nom, deux signatures), paires, l’ordinateur qui se souvient, signatures dessinées', () => {
        const dm = S.demo(12, 'z');
        assert.equal(dm.persons.length, 12); assert.ok(dm.persons.every(p => FICTIFS.includes(p.last)));
        assert.ok(dm.sigs.every(s => /^<svg [^>]*viewBox="0 0 240 80"/.test(s.svg) && /<path d="M/.test(s.svg)));
        assert.notEqual(dm.sigs[0].svg, dm.sigs[1].svg, 'deux signatures un peu différentes');
        for (const kind of ['nom', 'deux']) {
            const d = S.deck(dm.sigs, kind, 8, 'k'); assert.equal(d.pairs, 8); assert.equal(d.cards.length, 16);
            for (let p = 0; p < 8; p++) { const two = d.cards.filter(c => c.pair === p); assert.equal(two.length, 2); assert.ok(S.match(two[0], two[1])); assert.equal(two[0].pid, two[1].pid); if (kind === 'deux') assert.ok(two.every(c => c.sid) && two[0].sid !== two[1].sid); else assert.equal(two.filter(c => c.sid).length, 1); }
        }
        const one = dm.sigs.filter((s, i) => i % 2 === 0); assert.equal(S.usable(one, 'deux'), 0); assert.equal(S.usable(one, 'nom'), 12);
        assert.equal(S.deck(one, 'deux', 8, 'k').pairs, 0);
        // l'ordinateur difficile finit en moins de coups que le facile
        const play = lv => { let moves = 0; for (let g = 0; g < 30; g++) { const d = S.deck(dm.sigs, 'nom', 8, 'p' + g), mem = {}, R = L.rng('r' + g + lv);
            while (d.cards.some(c => c.found < 0)) { const open = []; for (let k = 0; k < 2; k++) { const i = S.aiNext(d.cards, open, mem, R); open.push(i); S.remember(mem, d.cards[i], lv, R); }
                moves++; const [a, b] = open.map(i => d.cards[i]); if (S.match(a, b)) { a.found = b.found = 0; delete mem[a.i]; delete mem[b.i]; } } } return moves; };
        assert.ok(play('difficile') < play('facile'), `${play('difficile')} < ${play('facile')}`);
        assert.ok(!/<b /.test(S.svg('<b onload=x>', 0)), 'le nom est échappé');
    });

    await browserPart();
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();

/* ═════ 2. Navigateur ═════ */
async function browserPart() {
    console.log('Navigateur');
    if (process.env.NO_BROWSER) { console.log('  (NO_BROWSER : partie navigateur sautée)'); return; }
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-famille3-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    // un « acte » (PNG 2 × 2) où sont repérées des signatures
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(dir, 'media', 'acte1.png'), png);
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$tag = function ($t) use ($p) { $s = $p->prepare('SELECT id FROM event_types WHERE gedcom_tag=? LIMIT 1'); $s->execute([$t]); $id = (int) $s->fetchColumn();
    if (!$id) { $p->prepare('INSERT INTO event_types(scope, slug, label, gedcom_tag) VALUES(?, ?, ?, ?)')->execute(['person', strtolower($t), $t, $t]); $id = (int) $p->lastInsertId(); } return $id; };
$p->prepare('INSERT INTO places(name, country) VALUES(?, ?)')->execute(['Tulle', 'France']); $pl = (int) $p->lastInsertId();
$first = ['m' => ['Jean', 'Pierre', 'Louis', 'Antoine', 'François', 'Joseph', 'Léonard', 'Martial', 'Étienne', 'Henri', 'Paul', 'Michel'], 'f' => ['Marie', 'Jeanne', 'Anne', 'Catherine', 'Louise', 'Rose', 'Julie', 'Berthe', 'Hélène', 'Léonie', 'Élise', 'Thérèse']];
$jobs = ['laboureur', 'tisserand', 'meunier', 'forgeron', 'sabotier', ''];
$last = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$k = 0;
$add = function ($g, $ln, $by, $living = 'deceased', $priv = 0, $fn = '') use ($p, $tag, $pl, $first, $jobs, &$k) {
    $fn = $fn ?: $first[$g][$k % 12]; $k++;
    $p->prepare("INSERT INTO persons(first_name,last_name,gender,occupation,living_status,is_private) VALUES(?,?,?,?,?,?)")->execute([$fn, $ln, $g === 'm' ? 'male' : 'female', $jobs[$k % 6], $living, $priv]);
    $id = (int) $p->lastInsertId();
    $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('BIRT'), (string) $by, $by, $pl]);
    if ($living === 'deceased') $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('DEAT'), (string) ($by + 40 + $k % 37), $by + 40 + $k % 37, $pl]);
    return $id;
};
// 4 générations au-dessus de Martial (Sosa 1 à 15), avec des frères et sœurs
$s = [];
for ($n = 15; $n >= 1; $n--) { $gen = (int) floor(log($n, 2)); $s[$n] = $add($n === 1 || $n % 2 === 0 ? 'm' : 'f', $last[intdiv($n - 1, 2) % 4], 1890 - $gen * 30, 'deceased', 0, $n === 1 ? 'Martial' : ''); }
for ($n = 2; $n <= 15; $n += 2) { $ln = $p->query('SELECT last_name FROM persons WHERE id=' . $s[intdiv($n, 2)])->fetchColumn(); $p->prepare('UPDATE persons SET last_name=? WHERE id=?')->execute([$ln, $s[$n]]); }
for ($n = 1; $n <= 7; $n++) {
    $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$s[2 * $n], $s[2 * $n + 1]]); $f = (int) $p->lastInsertId();
    $ln = $p->query('SELECT last_name FROM persons WHERE id=' . $s[2 * $n])->fetchColumn();
    $kids = [$s[$n], $add('f', $ln, 1895 - (int) floor(log($n, 2)) * 30), $add('m', $ln, 1897 - (int) floor(log($n, 2)) * 30)];
    foreach ($kids as $i => $c) $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)')->execute([$f, $c, $i]);
}
// une personne vivante et une fiche confidentielle, dans une famille : jamais dans les jeux
$a = $add('m', 'QWYXEL', 1950, 'living', 0, 'Zorbak'); $b = $add('f', 'KRAZUF', 1860, 'deceased', 1, 'Plimbo'); $c = $add('m', 'QWYXEL', 1880, 'deceased', 0, 'Bertrand');
$p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$c, $b]); $f = (int) $p->lastInsertId();
$p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,0)')->execute([$f, $a]);
// des signatures repérées sur un acte (visionneuse → « Identifier une signature »), aussi celles du vivant et de la fiche confidentielle
$p->prepare("INSERT INTO media(title,filename,media_type,date_text) VALUES(?,?,'image',?)")->execute(['Acte de mariage', 'acte1.png', '1862']); $m = (int) $p->lastInsertId();
$p->exec("SELECT 1 FROM media_tags LIMIT 1");
foreach ([$s[2], $s[3], $s[4], $s[5], $s[2], $s[3], $a, $b] as $i => $pid) $p->prepare("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(?,?,?,?,?,?,'signature')")->execute([$m, $pid, 0, 0, 50 + $i, 50]);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const browser = await pw.chromium.launch();
    const errors = [], posts = []; let watch = false;
    const hook = (page, tag) => {
        page.on('pageerror', e => errors.push(`${tag} : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(`${tag} console : ${m.text()}`); });
        page.on('request', q => {
            if (!watch || /^(GET|HEAD)$/.test(q.method())) return;
            let keys = []; try { const b = JSON.parse(q.postData() || '{}'); keys = [...Object.keys(b.set || {}), ...(b.remove || [])]; } catch (_) {}
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux/.test(k))) return;
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
    };
    const openPage = async ({w = 1440, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width: w, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('f3-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('f3-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
        const page = await ctx.newPage(); hook(page, `${lang || 'fr'} ${w}px`);
        await page.goto(base);
        await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');
        return page;
    };
    const setupOn = async (page, key) => {
        if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
        await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
    };
    const game = page => page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
    const startGame = async (page, key) => { await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .jp-bar'); const g = await game(page); assert.equal(g.kind, key); return g; };
    // une condition écrite en texte devient une fonction : la règle de sécurité de l’app (CSP, sans « unsafe-eval ») refuse d’évaluer du texte à chaque essai
    const until = (page, fn, arg, timeout = 15000) => page.waitForFunction(typeof fn === 'string' ? new Function(`return (${fn});`) : fn, arg, {timeout});
    const G = 'window.LCNDA_JEUX_FAMILLE._games()[0]';
    const clean = g => { const s = JSON.stringify(g); assert.ok(!/Zorbak|Plimbo|KRAZUF/.test(s), 'jamais un vivant ni une fiche confidentielle (Bertrand QWYXEL, disparu, est permis)'); };
    const css = s => s.replace(/["\\]/g, '\\$&');
    try {
        const page = await openPage();
        await t('les 4 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'quiz', 'plusvieux'].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('🧬 quel lien : deux ancêtres de l’arbre, la bonne réponse et l’explication, 💡 enlève deux réponses, ↶ ; reprise après rechargement', async () => {
            await setupOn(page, 'quellien'); const g0 = await startGame(page, 'quellien'); watch = true;
            assert.equal(g0.demo, false); clean(g0); assert.equal(g0.qs.length, 10);
            await page.click('[data-jp-hint]'); await until(page, `${G}.removed.length === 2`);
            assert.equal(await page.$$eval('[data-jf3-opt]:disabled', l => l.length), 2);
            const q = g0.qs[0]; await page.click(`[data-jf3-opt="${css(q.term)}"]`);
            await until(page, `${G}.pick && ${G}.pick.ok`); assert.equal((await game(page)).scores[0], 1);
            assert.match(await page.textContent('[data-jf3-why]'), /ancêtre commun/);
            await page.click('[data-jp-undo]'); await until(page, `${G}.pick === null && ${G}.removed.length === 2`);
            await page.click('[data-jp-undo]'); await until(page, `${G}.removed.length === 0 && ${G}.hintsLeft === 3`);
            const bad = q.choices.find(c => c !== q.term); await page.click(`[data-jf3-opt="${css(bad)}"]`); await until(page, `${G}.pick && !${G}.pick.ok`);
            await page.click('[data-jf3-next]'); await until(page, `${G}.i === 1`);
            const id = (await game(page)).id;
            await page.reload(); await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('quellien'));
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jf3-opts');
            assert.equal((await game(page)).i, 1, 'la même partie');
            await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), /ancêtre commun/);
            await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
            if (shots) await page.screenshot({path: path.join(shots, 'quellien.png'), fullPage: true});
            watch = false;
        });
        await t('🧬 arbre trop petit (une génération vide) : la démonstration, avec les noms inventés', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'quellien'); await page.click('[data-jf-seg="scope"][data-v="gen"]');
            const g = await startGame(page, 'quellien');
            assert.equal(g.demo, true); assert.ok(Object.values(g.ppl).every(p => FICTIFS.includes(p.last)));
            assert.match(await page.textContent('.jf2-demo'), /démonstration/);
            await page.click('[data-jf-new]'); await setupOn(page, 'quellien'); await page.click('[data-jf-seg="scope"][data-v="all"]');
        });
        await t('🛠 le bon métier contre l’ordinateur : les métiers de l’arbre, répondre, l’ordinateur répond à son tour', async () => {
            await page.click('[data-jf-new]').catch(() => {}); await setupOn(page, 'bonmetier');
            await page.click('[data-jf-padd]'); await page.waitForSelector('.jf-player[data-i="1"] select[name="pai"]');
            await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', 'moyen');
            const g0 = await startGame(page, 'bonmetier'); watch = true;
            assert.equal(g0.cfg.players.length, 2); assert.equal(g0.cfg.players[1].ai, 'moyen');
            assert.equal(g0.demo, false); clean(g0);
            assert.ok(g0.qs.every(q => ['laboureur', 'tisserand', 'meunier', 'forgeron', 'sabotier'].includes(q.job) && q.choices.length === 4));
            const q = g0.qs[0]; await page.click(`[data-jf3-opt="${css(q.job)}"]`); await until(page, `${G}.pick && ${G}.pick.ok`);
            assert.match(await page.textContent('.jf3-one'), /\S/);
            await page.click('[data-jf3-next]'); await until(page, `${G}.i >= 2`, null, 20000);
            const g2 = await game(page); assert.equal(g2.pick, null); assert.ok(g2.scores[1] >= 0 && g2.qs.length === 20, 'l’ordinateur a répondu, puis c’est à nouveau à moi');
            if (shots) await page.screenshot({path: path.join(shots, 'bonmetier.png'), fullPage: true});
            watch = false;
        });
        await t('✍️ memory des signatures : les signatures repérées sur l’acte (jamais celles d’un vivant ni d’une fiche confidentielle), découpées, trouver toutes les paires', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'memsignatures'); const g0 = await startGame(page, 'memsignatures'); watch = true;
            assert.equal(g0.demo, false); clean(g0); assert.equal(g0.pairs, 4, 'quatre ancêtres ont signé');
            assert.ok(g0.sigs.every(s => s.filename === 'acte1.png'));
            for (let p = 0; p < g0.pairs; p++) {
                const [a, b] = g0.cards.filter(c => c.pair === p).map(c => c.i);
                await page.click(`[data-jsg="${a}"]`); if (p === 0) await page.waitForSelector('canvas[data-jsg-sid], .jsg-name');
                await page.click(`[data-jsg="${b}"]`); await until(page, `${G}.cards.filter(c => c.found >= 0).length === ${2 * (p + 1)}`);
            }
            const g = await game(page); assert.ok(g.finished); assert.equal(g.moves, 4); assert.match(await page.textContent('.goose-status'), /paires/);
            if (shots) await page.screenshot({path: path.join(shots, 'memsignatures.png'), fullPage: true});
            watch = false;
        });
        await t('✍️ « deux signatures » avec trop peu de signatures : un message clair et la démonstration aux signatures dessinées', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'memsignatures'); await page.click('[data-jf-seg="kind"][data-v="deux"]');
            const g = await startGame(page, 'memsignatures');
            assert.equal(g.demo, true); assert.ok(Object.values(g.ppl).every(p => FICTIFS.includes(p.last))); assert.ok(g.sigs.every(s => s.svg));
            assert.match(await page.textContent('[data-jsg-few]'), /Identifier une signature/);
            await page.click('[data-jsg="0"]'); await page.waitForSelector('.jsg-card.is-up svg');
            await page.click('[data-jf-new]'); await setupOn(page, 'memsignatures'); await page.click('[data-jf-seg="kind"][data-v="nom"]');
        });
        await t('👶 le prénom de quelle époque : un prénom de l’arbre, le curseur, les points selon l’écart, 💡 le siècle, ↶', async () => {
            await page.click('[data-jf-new]').catch(() => {}); await setupOn(page, 'prenomepoque'); const g0 = await startGame(page, 'prenomepoque'); watch = true;
            assert.equal(g0.demo, false); clean(g0);
            await page.click('[data-jp-hint]'); await page.waitForSelector('[data-jep-hint]');
            const q = g0.qs[0], target = F.epoque.middle(q);
            await page.$eval('[data-jep-range]', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }, String(target));
            await page.click('[data-jep-step="10"]'); await page.click('[data-jep-step="-10"]');
            await page.click('[data-jep-ok]'); await until(page, `${G}.pick !== null`);
            const g1 = await game(page); assert.equal(g1.pick.v, target); assert.equal(g1.pick.pts, 10); assert.equal(g1.scores[0], 10);
            assert.match(await page.textContent('[data-jf3-why]'), new RegExp(q.label));
            await page.click('[data-jp-undo]'); await until(page, `${G}.pick === null && ${G}.scores[0] === 0`);
            await page.click('[data-jep-step="-10"]'); await page.click('[data-jep-step="-10"]'); await page.click('[data-jep-ok]'); await until(page, `${G}.pick !== null`);
            const g2 = await game(page); assert.equal(g2.pick.pts, F.epoque.points(q, g2.pick.v));
            if (shots) await page.screenshot({path: path.join(shots, 'prenomepoque.png'), fullPage: true});
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('390 px, clair puis sombre : préparation et parties sans débordement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const k of KEYS) {
                    await page.click('[data-jf-new]').catch(() => {}); await page.waitForTimeout(150);
                    await page.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                    await setupOn(page, k);
                    const o1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o1 <= 1, `${theme} ${k} préparation : ${o1}px de trop`);
                    await startGame(page, k); await page.waitForTimeout(300);
                    if (k === 'memsignatures') { await page.click('[data-jsg="0"]'); await page.click('[data-jsg="1"]'); await page.waitForTimeout(200); }
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${theme} ${k} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
        });
        await page.context().close();
        await t('en anglais : les 4 préparations et parties n’ont presque plus de français', async () => {
            const R = require('../scripts/i18n-remaining.js'), isFr = R.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jf2-p, .jf2-done, .jf3-one, .jf3-ask, .jf3-path, .jep-name, .jsg-card, [data-jf3-opt]';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                el.querySelectorAll('select option').forEach(o => out.add(o.textContent.trim()));
                return [...out];
            });
            for (const k of KEYS) {
                await en.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                await setupOn(en, k); let left = (await texts()).filter(isFr).filter(s => !/Joueur|Player/.test(s)); if (left.length > 4) bad[`préparation ${k}`] = left;
                await startGame(en, k); await en.waitForTimeout(400); left = (await texts()).filter(isFr).filter(s => !/Joueur \d/.test(s)); if (left.length > 2) bad[`partie ${k}`] = left;
                await en.click('[data-jp-rules]'); await en.waitForSelector('dialog[open] .jp-rules'); const rl = (await en.$$eval('dialog[open] .jp-rules li, dialog[open] .jp-rules p', l => l.map(x => x.textContent.trim()))).filter(isFr); if (rl.length) bad[`règles ${k}`] = rl;
                await en.click('dialog[open] [data-h-close]'); await en.waitForFunction(() => !document.querySelector('dialog[open]'));
            }
            // 🧬 les mots de parenté sont traduits (ceux du trésor)
            await setupOn(en, 'quellien'); const g = await startGame(en, 'quellien');
            const words = await en.$$eval('[data-jf3-opt]', l => l.map(b => b.textContent.trim())); assert.ok(words.every(w => !isFr(w)), words.join(' | ')); assert.ok(g.qs.length > 0);
            assert.deepEqual(bad, {}, JSON.stringify(bad, null, 1));
            await en.context().close();
        });
        await t('mode consultation (kiosque) : les jeux se lancent et se jouent, rien n’est écrit sur le serveur', async () => {
            const kp = await openPage();
            const kin = await kp.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
            try {
                await kp.goto(base); await kp.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('bonmetier'), null, {timeout: 30000});
                await kp.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); }); await kp.waitForSelector('select[name="variant"]');
                watch = true; posts.length = 0;
                await kp.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                for (const k of KEYS) { const g = await (async () => { await setupOn(kp, k); return startGame(kp, k); })(); clean(g); }
                await kp.click('[data-jf3-opt]:not([disabled])').catch(() => {});
                await kp.click('[data-jf-open]'); await kp.waitForTimeout(300);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
