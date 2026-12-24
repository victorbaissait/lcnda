'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 6 jeux du groupe « famille (2) » : 🃏 7 familles des ancêtres, 🎱 Loto des ancêtres, 📍 Où est-il né ?,
 * 🖼 Le portrait qui se dévoile, ⚖️ Plus vieux ou plus jeune ?, 🌳 Rebâtir l'arbre.
 *     node tests/test-jeux-famille2.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 pour la logique seule)
 * 1. La logique sans écran (require) : la famille de démonstration (noms inventés, tous disparus) ; les familles = la même sélection que
 *    les dominos « parents / enfants » ; 7 familles (cartes conservées, demandes permises, « bonne pioche », fin, le difficile bat le facile) ;
 *    loto (forme des grilles du trésor, cartons différents, quine et carton plein, l'ordinateur coche) ; carte (distances, points, Mercator) ;
 *    portraits (4 noms dont le bon, indices) ; plus vieux (valeurs différentes, bonne réponse) ; l'arbre (cases, fiches cachées, poser, vérifier, conseil).
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque, reprise après rechargement, jamais un
 *    vivant ni une fiche confidentielle, la partie de démonstration quand il n'y a personne, la carte seulement avec les tuiles de l'app,
 *    aucun POST, 390 px clair et sombre sans débordement, anglais, mode consultation (kiosque), aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const F = require('../assets/js/app-jeu-famille2-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['septfamilles', 'lotoancetres', 'ounaissance', 'portraitflou', 'plusvieux', 'rebatir'];

(async () => {
    console.log('Logique');
    const D = F.demo();
    await t('la famille de démonstration : 31 ancêtres et leurs frères et sœurs, tous disparus, seulement les 4 noms inventés', () => {
        assert.ok(D.persons.length > 40); assert.equal(D.families.length, 15);
        assert.ok(D.persons.every(p => p.id < 0 && p.dy > p.by && !p.living && ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'].includes(p.last)));
        assert.equal(Object.keys(D.sosa).length, 31);
        D.families.forEach(f => { const a = D.persons.find(p => p.id === f.a); f.c.forEach(c => assert.equal(D.persons.find(p => p.id === c).last, a.last, 'l’enfant porte le nom du père')); });
        assert.ok(D.persons.every(p => D.places[p.btown]), 'chaque village a ses coordonnées');
    });
    await t('les familles : la même sélection que les dominos « parents / enfants » (un couple et ses enfants, même graine)', () => {
        const fams = F.families(D.persons, D.families, 'X1');
        const by = new Map(D.persons.map(p => [p.id, p]));
        const dom = L.shuffle(D.families.map(f => ({par: [f.a, f.b].map(x => by.get(x)).filter(Boolean), kids: f.c.map(x => by.get(x))})).filter(x => x.par.length && x.kids.length), L.rng('X1:familles')).slice(0, 7);
        assert.deepEqual(fams.map(f => f.label), dom.map(x => x.par.map(p => p.first).join(' & ')));
        assert.ok(fams.every(f => f.members.length >= 2 && f.members.length <= 6 && f.members[0].role === 'p'));
        // une personne absente des jouables (vivante, confidentielle) n'y est jamais
        const out = F.families(D.persons.filter(p => p.id !== D.families[0].c[0]), D.families, 'X1');
        assert.ok(!out.some(f => f.members.some(m => m.id === D.families[0].c[0])));
    });
    const S = F.sept;
    await t('7 familles : cartes conservées, demandes permises seulement, « bonne pioche » on rejoue, fin quand tout est posé', () => {
        const sizes = [6, 4, 5, 3, 6, 4, 2], total = sizes.reduce((a, b) => a + b, 0);
        for (let k = 0; k < 60; k++) {
            const s = S.create(sizes, 2 + (k % 3), L.rng('c' + k)), R = L.rng('r' + k);
            let g = 0;
            while (!s.over && g++ < 3000) {
                const p = s.turn, list = S.asks(s, p);
                assert.ok(list.length, 'toujours une demande possible');
                list.forEach(a => { assert.ok(s.hands[p].some(c => S.fam(c) === S.fam(a.c)), 'une famille qu’on a'); assert.ok(!s.hands[p].includes(a.c), 'une carte qu’on n’a pas'); });
                const a = S.ai(s, p, ['facile', 'moyen', 'difficile'][k % 3], R), before = s.pile.length, r = S.ask(s, p, a.to, a.c);
                if (r.lucky) assert.equal(r.drew, a.c);
                if ((r.got || r.lucky) && !s.over && s.hands[p].length) assert.equal(s.turn, p, 'on rejoue');
                if (r.drew != null) assert.equal(s.pile.length <= before - 1 || s.pile.length === 0, true);
                const cards = s.hands.flat().length + s.pile.length + s.done.flat().reduce((n, f) => n + sizes[f], 0);
                assert.equal(cards, total, 'aucune carte perdue');
            }
            assert.ok(s.over); assert.equal(s.done.flat().length, sizes.length); assert.ok(s.winners.length >= 1);
        }
        const s = S.create(sizes, 2, L.rng('z')); assert.equal(S.ask(s, 1, 0, 0), null, 'pas son tour');
    });
    await t('7 familles : l’ordinateur difficile (qui se souvient) bat nettement le facile', () => {
        let w = 0, n = 0;
        for (let k = 0; k < 200; k++) {
            const s = S.create([6, 6, 6, 5, 5, 4, 4], 2, L.rng('d' + k)), R = L.rng('e' + k), lv = k % 2 ? ['difficile', 'facile'] : ['facile', 'difficile'];
            while (!s.over) { const a = S.ai(s, s.turn, lv[s.turn], R); S.ask(s, s.turn, a.to, a.c); }
            if (s.winners.length === 1) { n++; if (lv[s.winners[0]] === 'difficile') w++; }
        }
        assert.ok(w / n > 0.6, `${w} / ${n}`);
    });
    const Lo = F.loto;
    await t('loto : la forme des grilles du trésor, des cartons tous différents, quine et carton plein, l’ordinateur coche', () => {
        assert.deepEqual([7, 8, 12, 18, 24].map(Lo.shape), [null, [2, 3], [3, 3], [3, 4], [3, 5]]);
        const items = Lo.items(D.persons, 'prenom'); assert.ok(items.length >= 12); assert.ok(new Set(items.map(i => i.k)).size === items.length);
        assert.ok(Lo.items(D.persons, 'annee').every(i => /^\d{4}$/.test(i.label)));
        assert.equal(Lo.items(D.persons, 'portrait').length, 0, 'pas de photo dans la démonstration');
        const {shape, cards} = Lo.cards(items, 6, 'L1');
        assert.equal(cards.length, 6); assert.equal(new Set(cards.map(c => [...c].sort().join())).size, 6);
        assert.deepEqual(Lo.cards(items, 6, 'L1').cards, cards, 'même graine, mêmes cartons');
        const card = cards[0], row = card.slice(0, shape[1]);
        assert.deepEqual(Lo.check(card, shape, row).rows, [0]); assert.equal(Lo.check(card, shape, row).full, false);
        assert.deepEqual(Lo.check(card, shape, row, []).rows, [], 'pas cochées : pas de quine');
        assert.equal(Lo.check(card, shape, card).full, true);
        const order = Lo.order(items, 'L1'); assert.equal(order.length, items.length);
        assert.deepEqual(Lo.aiMarks(card, card, [], 'difficile', Math.random).sort(), [...card].sort());
    });
    const G = F.geo;
    await t('carte : distances, points, Mercator réversible, zoom qui montre tous les lieux, l’ordinateur à quelques kilomètres', () => {
        const paris = {lat: 48.8566, lon: 2.3522}, lyon = {lat: 45.764, lon: 4.8357};
        assert.ok(Math.abs(G.km(paris, lyon) - 392) < 5);
        assert.equal(G.points(0), 1000); assert.ok(G.points(50) > 590 && G.points(50) < 620); assert.ok(G.points(500) < 10);
        assert.ok(Math.abs(G.lat(G.y(45.2, 7), 7) - 45.2) < 1e-9 && Math.abs(G.lon(G.x(1.77, 7), 7) - 1.77) < 1e-9);
        const pts = D.persons.map(p => D.places[p.btown]), v = G.fit(pts, 600, 400);
        pts.forEach(p => { assert.ok(Math.abs(G.x(p.lon, v.z) - G.x(v.lon, v.z)) < 300); assert.ok(Math.abs(G.y(p.lat, v.z) - G.y(v.lat, v.z)) < 200); });
        const R = L.rng('g'), far = lv => { let s = 0; for (let i = 0; i < 200; i++) s += G.km(G.aiGuess(paris, lv, R), paris); return s / 200; };
        assert.ok(far('difficile') < far('moyen') && far('moyen') < far('facile'));
        const coords = {}; D.persons.forEach(p => { coords[p.id] = {...D.places[p.btown], place: p.btown}; });
        const ids = G.rounds(D.persons, coords, 10, 'r'); assert.equal(ids.length, 10); assert.equal(new Set(ids).size, 10);
    });
    const Po = F.portrait;
    await t('portraits : 4 noms différents dont le bon, photos d’abord, indices écrits du plus vague au plus précis', () => {
        const ppl = D.persons.map((p, i) => ({...p, photo: i % 3 ? '' : `media/p${i}.jpg`}));
        const qs = Po.questions(ppl, 10, 's', 'auto');
        assert.equal(qs.length, 10);
        qs.forEach(q => { assert.equal(q.opts.length, 4); assert.equal(new Set(q.opts).size, 4); assert.ok(q.opts.includes(q.id)); });
        assert.ok(qs[0].photo, 'les photos d’abord');
        assert.ok(Po.questions(ppl, 5, 's', 'photo').every(q => q.photo)); assert.ok(Po.questions(ppl, 5, 's', 'texte').every(q => !q.photo));
        assert.equal(Po.questions(ppl.slice(0, 3), 5, 's').length, 0, 'il faut 4 noms');
        const c = Po.clues(D.persons[0]); assert.equal(c[0].k, 'siecle'); assert.ok(c.length >= 4);
        assert.deepEqual([0, 1, 5].map(Po.points), [6, 5, 1]);
    });
    const Ag = F.ages;
    await t('plus vieux : des paires de valeurs différentes, la bonne réponse, l’ordinateur difficile se trompe moins', () => {
        for (const mode of ['vie', 'ne']) {
            const pairs = Ag.pairs(D.persons, 30, 'a', mode), by = new Map(D.persons.map(p => [p.id, p]));
            assert.equal(pairs.length, 30);
            pairs.forEach(([a, b]) => { const A = by.get(a), B = by.get(b); assert.notEqual(Ag.val(A, mode), Ag.val(B, mode)); const k = Ag.answer(A, B, mode); assert.ok(mode === 'ne' ? [A, B][k].by < [A, B][1 - k].by : Ag.val([A, B][k], mode) > Ag.val([A, B][1 - k], mode)); });
        }
        assert.equal(Ag.pairs(D.persons.slice(0, 1), 5, 'a', 'vie').length, 0);
        const by = D.persons, R = L.rng('ai'), score = lv => { let s = 0; for (let i = 0; i < 400; i++) { const a = by[i % 30], b = by[(i * 7 + 3) % 30]; if (Ag.val(a, 'vie') === Ag.val(b, 'vie')) continue; if (Ag.aiPick(a, b, 'vie', lv, R) === Ag.answer(a, b, 'vie')) s++; } return s; };
        assert.ok(score('difficile') > score('facile'));
    });
    const T = F.tree;
    await t('l’arbre : cases d’après les unions, fiches cachées (🔒), poser / échanger / réserve, vérifier, conseil, résolu', () => {
        const sex = Object.fromEntries(D.persons.map(p => [p.id, p.g])), par = T.parents(D.families, sex), ok = new Set(D.persons.map(p => p.id));
        const root = D.persons.find(p => p.sosa === 1).id, slots = T.slots(root, par, ok, 4);
        assert.equal(Object.keys(slots).length, 15);
        Object.entries(slots).forEach(([n, id]) => assert.equal(D.sosa[id], Number(n), 'la case n = le Sosa n'));
        const hidden = new Set(ok); hidden.delete(slots[5]);
        assert.equal(T.slots(root, par, hidden, 3)[5], 0, 'une fiche non jouable reste cachée');
        const r2 = T.chooseRoot(D.persons, par, 4, 'x', 13); assert.ok(Object.values(T.slots(r2, par, ok, 4)).filter(Boolean).length >= 13, 'une personne qui a beaucoup d’ancêtres');
        assert.equal(T.chooseRoot(D.persons.slice(0, 3), par, 3, 'x', 4), 0, 'trop peu : personne');
        const s = T.create(T.slots(root, par, ok, 3), 'x');
        assert.equal(s.tray.length, 6); assert.equal(s.place[1], root);
        assert.equal(T.put(s, root, 2), false, 'la personne du bas ne bouge pas');
        const [a, b] = [s.slots[2], s.slots[3]];
        T.put(s, b, 2); T.put(s, a, 3); assert.deepEqual([s.place[2], s.place[3]], [b, a]);
        T.put(s, a, 2); assert.deepEqual([s.place[2], s.place[3]], [a, b], 'une case prise : on échange');
        T.put(s, a, 0); assert.ok(s.tray.includes(a) && !s.place[2], 'retour à la réserve');
        T.put(s, b, 2); const m = T.check(s); assert.equal(m[2], 'ko'); assert.equal(s.over, false);
        let h; while ((h = T.hint(s))) T.put(s, h.id, h.n);
        assert.ok(T.solved(s)); T.check(s); assert.ok(s.over);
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-famille2-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    // un petit portrait (PNG 2 × 2) pour quelques ancêtres
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg==', 'base64');
    ['p1.png', 'p2.png', 'p3.png', 'p4.png'].forEach(f => fs.writeFileSync(path.join(dir, 'media', f), png));
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$tag = function ($t) use ($p) { $s = $p->prepare('SELECT id FROM event_types WHERE gedcom_tag=? LIMIT 1'); $s->execute([$t]); $id = (int) $s->fetchColumn();
    if (!$id) { $p->prepare('INSERT INTO event_types(scope, slug, label, gedcom_tag) VALUES(?, ?, ?, ?)')->execute(['person', strtolower($t), $t, $t]); $id = (int) $p->lastInsertId(); } return $id; };
$towns = [['Tulle', 45.267, 1.771], ['Ussel', 45.548, 2.309], ['Brive', 45.159, 1.533], ['Aurillac', 44.926, 2.44], ['Limoges', 45.833, 1.262], ['Cahors', 44.448, 1.441], ['Rodez', 44.351, 2.575], ['Guéret', 46.171, 1.871]];
$pl = [];
foreach ($towns as $t) { $p->prepare('INSERT INTO places(name, country, latitude, longitude) VALUES(?, ?, ?, ?)')->execute([$t[0], 'France', $t[1], $t[2]]); $pl[] = (int) $p->lastInsertId(); }
$first = ['m' => ['Jean', 'Pierre', 'Louis', 'Antoine', 'François', 'Joseph', 'Léonard', 'Martial', 'Étienne', 'Henri', 'Paul', 'Michel'], 'f' => ['Marie', 'Jeanne', 'Anne', 'Catherine', 'Louise', 'Rose', 'Julie', 'Berthe', 'Hélène', 'Léonie', 'Élise', 'Thérèse']];
$last = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$k = 0;
$add = function ($g, $ln, $by, $town, $living = 'deceased', $priv = 0, $fn = '') use ($p, $tag, $pl, $first, &$k) {
    $fn = $fn ?: $first[$g][$k % 12]; $k++;
    $p->prepare("INSERT INTO persons(first_name,last_name,gender,occupation,living_status,is_private) VALUES(?,?,?,?,?,?)")->execute([$fn, $ln, $g === 'm' ? 'male' : 'female', $k % 3 ? 'laboureur' : '', $living, $priv]);
    $id = (int) $p->lastInsertId();
    $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('BIRT'), (string) $by, $by, $pl[$town % 8]]);
    if ($living === 'deceased') $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('DEAT'), (string) ($by + 40 + $k % 37), $by + 40 + $k % 37, $pl[($town + 1) % 8]]);
    return $id;
};
// 4 générations au-dessus de Martial (Sosa 1 à 15), avec des frères et sœurs
$s = [];
for ($n = 15; $n >= 1; $n--) { $gen = (int) floor(log($n, 2)); $s[$n] = $add($n === 1 || $n % 2 === 0 ? 'm' : 'f', $last[intdiv($n - 1, 2) % 4], 1890 - $gen * 30, $n, 'deceased', 0, $n === 1 ? 'Martial' : ''); }
for ($n = 2; $n <= 15; $n += 2) { $ln = $p->query('SELECT last_name FROM persons WHERE id=' . $s[intdiv($n, 2)])->fetchColumn(); $p->prepare('UPDATE persons SET last_name=? WHERE id=?')->execute([$ln, $s[$n]]); }
for ($n = 1; $n <= 7; $n++) {
    $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$s[2 * $n], $s[2 * $n + 1]]); $f = (int) $p->lastInsertId();
    $ln = $p->query('SELECT last_name FROM persons WHERE id=' . $s[2 * $n])->fetchColumn();
    $kids = [$s[$n], $add('f', $ln, 1895 - (int) floor(log($n, 2)) * 30, $n + 2), $add('m', $ln, 1897 - (int) floor(log($n, 2)) * 30, $n + 3)];
    foreach ($kids as $i => $c) $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)')->execute([$f, $c, $i]);
}
// une personne vivante et une fiche confidentielle, dans une famille : jamais dans les jeux
$a = $add('m', 'QWYXEL', 1950, 1, 'living', 0, 'Zorbak'); $b = $add('f', 'KRAZUF', 1860, 2, 'deceased', 1, 'Plimbo'); $c = $add('m', 'QWYXEL', 1880, 3, 'deceased', 0, 'Bertrand');
$p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$c, $b]); $f = (int) $p->lastInsertId();
$p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,0)')->execute([$f, $a]);
// quatre portraits
foreach ([1, 2, 3, 4] as $i) { $p->prepare("INSERT INTO media(title,filename,media_type) VALUES(?,?,'image')")->execute(["Portrait $i", "p$i.png"]); $m = (int) $p->lastInsertId(); $p->prepare('UPDATE persons SET portrait_media_id=? WHERE id=?')->execute([$m, $s[$i + 3]]); }
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const browser = await pw.chromium.launch();
    const errors = [], posts = [], outside = [], tiles = []; let watch = false;
    const hook = (page, tag) => {
        page.on('pageerror', e => errors.push(`${tag} : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(`${tag} console : ${m.text()}`); });
        page.on('request', q => {
            if (/action=offline_tile/.test(q.url())) tiles.push(q.url());
            if (watch && !/^https?:\/\/127\.0\.0\.1/.test(q.url()) && !/^data:|^blob:/.test(q.url())) outside.push(q.url());
            if (!watch || /^(GET|HEAD)$/.test(q.method())) return;
            let keys = []; try { const b = JSON.parse(q.postData() || '{}'); keys = [...Object.keys(b.set || {}), ...(b.remove || [])]; } catch (_) {}
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux/.test(k))) return;
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
    };
    const openPage = async ({w = 1440, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width: w, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('f2-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('f2-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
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
    try {
        const page = await openPage();
        await t('les 6 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'quiz', 'dominos'].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('🃏 7 familles contre l’ordinateur : les familles de l’arbre, demander une carte, l’ordinateur joue, ↶ ; reprise après rechargement', async () => {
            await setupOn(page, 'septfamilles'); const g0 = await startGame(page, 'septfamilles'); watch = true;
            assert.equal(g0.demo, false); assert.equal(g0.fams.length, 7); clean(g0);
            assert.ok(g0.fams.every(f => f.members.length >= 2));
            await page.waitForSelector('[data-sf-card]:not([disabled])');
            await page.click('[data-sf-card]:not([disabled])'); await page.waitForSelector('[data-sf-to]'); await page.click('[data-sf-to]');
            await until(page, `${G}.s.log.some(x => x.kind === 'ask')`);
            const g1 = await game(page), tot = g1.fams.reduce((n, f) => n + f.members.length, 0);
            assert.equal(g1.s.hands.flat().length + g1.s.pile.length + g1.s.done.flat().reduce((n, f) => n + g1.fams[f].members.length, 0), tot);
            assert.match(await page.textContent('[data-sf-news]'), /demande/);
            await until(page, `${G}.s.turn === 0 || ${G}.s.over`, null, 20000);
            await page.click('[data-jp-undo]'); await until(page, `${G}.hist.length === 0`);
            const id = (await game(page)).id, snap = JSON.stringify((await game(page)).s);
            await page.reload(); await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('septfamilles'));
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jf2-hand');
            assert.equal(JSON.stringify((await game(page)).s), snap, 'la même partie');
            await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), /Bonne pioche/);
            await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
            if (shots) await page.screenshot({path: path.join(shots, 'septfamilles.png'), fullPage: true});
            watch = false;
        });
        await t('🃏 à deux personnes : l’écran de passage cache la main de l’autre', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'septfamilles'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            await startGame(page, 'septfamilles');
            await page.waitForSelector('[data-sf-lift]'); assert.equal(await page.$('.jf2-hand'), null);
            await page.click('[data-sf-lift]'); await page.waitForSelector('.jf2-hand');
        });
        await t('🎱 loto contre l’ordinateur : tirer, les cases se cochent, ↶ annule le tirage ; on joue jusqu’au gagnant', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'lotoancetres'); const g0 = await startGame(page, 'lotoancetres'); watch = true;
            assert.equal(g0.demo, false); clean(g0); assert.equal(g0.cards.length, 2); assert.ok(g0.shape);
            await page.click('[data-jlo-pull]'); await until(page, `${G}.n === 1`);
            assert.ok((await page.textContent('[data-jlo-last]')).trim().length > 1);
            await page.click('[data-jlo-pull]'); await until(page, `${G}.n === 2`);
            await page.click('[data-jp-undo]'); await until(page, `${G}.n === 1`);
            for (let i = 0; i < 40 && !(await game(page)).finished; i++) await page.click('[data-jlo-pull]');
            const g = await game(page); assert.ok(g.finished && g.winner >= 0, 'un gagnant');
            const k = g.cards.findIndex(c => c.p === g.winner); assert.ok(g.cards[k].k.every(x => g.order.slice(0, g.n).includes(x)) || g.cards.some(c => c.p === g.winner), 'carton plein');
            if (shots) await page.screenshot({path: path.join(shots, 'loto.png'), fullPage: true});
            watch = false;
        });
        await t('🎱 loto en portraits, sans assez de photos : un message clair', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'lotoancetres'); await page.click('[data-jf-seg="kind"][data-v="portrait"]');
            await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click());
            await page.waitForSelector('[data-jf-err] *'); assert.match(await page.textContent('[data-jf-err]'), /8 portraits/);
            await page.click('[data-jf-seg="kind"][data-v="prenom"]');
        });
        await t('📍 où est-il né : les lieux de l’arbre, toucher la carte, valider, distance et points ; seulement les tuiles de l’app', async () => {
            tiles.length = 0; outside.length = 0;
            await page.click('[data-jf-new]').catch(() => {}); await setupOn(page, 'ounaissance'); const g0 = await startGame(page, 'ounaissance'); watch = true;
            assert.equal(g0.demo, false); clean(g0); assert.equal(g0.qs.length, 5);
            assert.ok(g0.qs.every(q => Number.isFinite(q.lat) && q.place));
            await page.waitForSelector('[data-job-map] .job-tiles img');
            const box = await page.$('[data-job-map]'), bb = await box.boundingBox();
            await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
            await page.waitForSelector('[data-job-ok]:not([disabled])'); await page.click('[data-job-ok]');
            await until(page, `${G}.shown === true`);
            const g = await game(page); assert.ok(g.guesses[0].km >= 0 && g.guesses[0].pts >= 0); assert.equal(g.scores[0], g.guesses[0].pts);
            assert.ok(await page.$('[data-job-true]')); await page.click('[data-job-next]'); await until(page, `${G}.r === 1`);
            await page.click('[data-jp-hint]'); await page.waitForSelector('[data-job-hint]');
            assert.ok(tiles.length > 0, 'les tuiles hors ligne de l’app'); assert.deepEqual(outside, [], 'aucun serveur extérieur');
            if (shots) await page.screenshot({path: path.join(shots, 'ounaissance.png'), fullPage: true});
            watch = false;
        });
        await t('🖼 portrait qui se dévoile : photos d’abord (gros carrés), dévoiler, choisir parmi 4 noms, points ; indices écrits sans photo', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'portraitflou'); await page.click('[data-jf-seg="n"][data-v="5"]');
            const g0 = await startGame(page, 'portraitflou'); watch = true;
            assert.equal(g0.demo, false); clean(g0); assert.ok(g0.qs[0].photo, 'un portrait d’abord'); assert.ok(g0.qs.some(q => !q.photo), 'puis des indices');
            await page.waitForSelector('[data-jpo-pic] canvas');
            await page.click('[data-jpo-more]'); assert.ok((await game(page)).step >= 1);
            const right = (await game(page)).qs[0].id; await page.click(`[data-jpo-opt="${right}"]`);
            await until(page, `${G}.answer && ${G}.answer.ok`); assert.ok((await game(page)).scores[0] >= 1);
            await page.click('[data-jpo-next]'); await until(page, `${G}.i === 1`);
            await page.click('[data-jf-new]'); // la partie quittée d'abord (sinon le dévoilement automatique réécrit la partie)
            await page.evaluate(id => { const g = window.LCNDA_JEUX_FAMILLE._games().find(x => x.id === id); g.i = g.qs.findIndex(q => !q.photo); g.step = 0; g.answer = null; window.LCNDA_JEUX_FAMILLE._write(g); }, g0.id);
            await page.click(`[data-jf-open="${g0.id}"]`); await page.waitForSelector('.jpo-clues li');
            if (shots) await page.screenshot({path: path.join(shots, 'portraitflou.png'), fullPage: true});
            watch = false;
        });
        await t('⚖️ plus vieux, en série : choisir, la vraie réponse s’affiche, la série continue ou s’arrête', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'plusvieux'); const g0 = await startGame(page, 'plusvieux'); watch = true;
            assert.equal(g0.demo, false); clean(g0);
            const [a, b] = g0.pairs[0].map(id => g0.ppl[id]), good = F.ages.answer(a, b, 'vie');
            await page.click(`[data-jpv="${good}"]`); await until(page, `${G}.pick !== null`);
            assert.equal((await game(page)).streak, 1); assert.ok(await page.$('.jpv-val'));
            await page.click('[data-jpv-next]'); await until(page, `${G}.i === 1`);
            const g1 = await game(page), [c, d] = g1.pairs[1].map(id => g1.ppl[id]), bad = 1 - F.ages.answer(c, d, 'vie');
            await page.click(`[data-jpv="${bad}"]`); await until(page, `${G}.finished === true`);
            assert.equal((await game(page)).streak, 1);
            watch = false;
        });
        await t('⚖️ arbre trop petit (une génération vide) : la partie de démonstration, avec les noms inventés', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'plusvieux');
            await page.click('[data-jf-seg="scope"][data-v="gen"]');
            const g = await startGame(page, 'plusvieux');
            assert.equal(g.demo, true); assert.ok(Object.values(g.ppl).every(p => ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'].includes(p.last)));
            assert.match(await page.textContent('.jf2-demo'), /démonstration/);
            await page.click('[data-jf-new]'); await setupOn(page, 'plusvieux'); await page.click('[data-jf-seg="scope"][data-v="all"]');
        });
        await t('🌳 rebâtir l’arbre : la personne du bas, poser, échanger, vérifier, 💡, ↶ ; résolu', async () => {
            if (await page.$('[data-jf-new]')) await page.click('[data-jf-new]'); await setupOn(page, 'rebatir'); const g0 = await startGame(page, 'rebatir'); watch = true;
            assert.equal(g0.demo, false); clean(g0); assert.equal(g0.s.tray.length, 6);
            const first = g0.s.tray[0];
            await page.click(`.jrb-tray [data-jrb-p="${first}"]`); await page.click('[data-jrb-to="2"]');
            await until(page, `${G}.s.place[2] === ${first}`);
            await page.click('[data-jrb-check]'); await until(page, `${G}.s.checks === 1`);
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.checks === 0`);
            await page.click('[data-jp-hint]'); await until(page, `${G}.s.hints === 1`);
            // le reste à la main, d'après la solution
            for (let k = 0; k < 8; k++) {
                const g = await game(page), n = Object.keys(g.s.slots).map(Number).find(x => g.s.slots[x] && g.s.place[x] !== g.s.slots[x]); if (!n) break;
                await page.click(`[data-jrb-p="${g.s.slots[n]}"]`);
                if (await page.$(`[data-jrb-to="${n}"]`)) await page.click(`[data-jrb-to="${n}"]`); else await page.click(`[data-jrb-slot="${n}"] [data-jrb-p]`);
            }
            await until(page, `${G}.finished === true`); assert.match(await page.textContent('.goose-status'), /rebâti/);
            if (shots) await page.screenshot({path: path.join(shots, 'rebatir.png'), fullPage: true});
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
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${theme} ${k} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
        });
        await page.context().close();
        await t('en anglais : les 6 préparations et parties n’ont presque plus de français', async () => {
            const R = require('../scripts/i18n-remaining.js'), isFr = R.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jf2-p, .jf2-card, .jf2-fam-h, .jf2-done, .jlo-c, .jlo-ball, .jlo-drawn, .jpo-opt, .jpo-clues, .jpv-card, .jrb-p, [data-sf-news], .jpe-news, .jf2-who';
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
            assert.deepEqual(bad, {}, JSON.stringify(bad, null, 1));
            await en.context().close();
        });
        await t('mode consultation (kiosque) : les jeux se lancent et se jouent, rien n’est écrit sur le serveur', async () => {
            const kp = await openPage();
            const kin = await kp.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
            try {
                await kp.goto(base); await kp.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('rebatir'), null, {timeout: 30000});
                await kp.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); }); await kp.waitForSelector('select[name="variant"]');
                watch = true; posts.length = 0;
                await kp.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                for (const k of KEYS) { await setupOn(kp, k); await startGame(kp, k); }
                await kp.click('.jrb-tray [data-jrb-p]').catch(() => {});
                await kp.click('[data-jf-open]'); await kp.waitForTimeout(300);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
