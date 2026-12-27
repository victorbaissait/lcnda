#!/usr/bin/env node
/* 📚 « Regarde là » et 🧭 « Chercher dans les archives en ligne, pas à pas »
 *  (assets/js/app-inventaires-core.js, app-cotes-core.js, heritage-regarde-la*.js ; lib/regarde_la.php ; assets/data/ri-*.json.gz).
 *  1. Les listes officielles et le calcul : 59 449 inventaires, 87 départements ; le bon registre d'abord, et pourquoi ; ce que la liste n'a pas.
 *  2. Lire une cote et le tuto : chaque explication a sa source ; la date cherchée se trouve toujours en 8 sauts ; les réponses de l'exercice.
 *  3. Le serveur : rien n'est créé en lisant ; ajouter, changer, noter dans une enquête, retirer, remettre ; vivants et consultation : rien ou lecture seule.
 *  4. L'écran (1440 clair, 390 sombre) : Que manque-t-il ?, la fiche, la fenêtre de recherche, Listes, Réglages, le tuto ; aucun débordement, aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *     node tests/test-regarde-la.js        (NO_BROWSER=1 : sans la partie 4) */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), vm = require('node:vm');
const root = path.join(__dirname, '..'), R = require('./robot-maladroit.js');
const M = require('../assets/js/app-inventaires-core.js'), C = require('../assets/js/app-cotes-core.js');
let fails = 0, n = 0;
const t = async (name, fn) => { n++; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const data = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root, 'assets/data', f + '.json.gz'))));

(async () => {
    /* ═════════ 1. les listes et le calcul ═════════ */
    const communes = data('ri-communes'), list = data('ri-inventaires'), X = M.make(list, communes);
    await t('les listes : 55 407 inventaires de départements et 4 042 de communes, 87 départements, la licence écrite', () => {
        const all = X.search({limit: 1, w: undefined}).total; assert.equal(all, 59449); assert.equal(X.deps.length, 87);
        const src = X.coverage().reduce((s, x) => s + x.n, 0); assert.equal(src, 59449, 'le tableau compte tout');
        for (const d of ['09', '12', '2A', '2B', '41', '46', '50', '60', '61', '64', '72', '82', '972', '973']) assert.ok(!X.deps.includes(d), d + ' est absent de la liste');
        for (const f of [communes, list]) { assert.match(f.licence, /Licence Ouverte/); assert.match(f.url, /^https:\/\/www\.(data\.gouv|insee)\.fr\//); }
        const txt = fs.readFileSync(path.join(root, 'assets/data/ri-LICENCES.txt'), 'utf8'); assert.match(txt, /Licence Ouverte/); assert.match(txt, /FranceArchives/); assert.match(txt, /87/);
    });
    const at = (ins, kind, from, to, o = {}) => X.look({kind, ins, dep: X.at(ins).dep, from, to, name: o.name || ''}, {km: 20, max: 6, each: 2, w: false, strict: false, name: true, communes: true, off: [], order: null, ...o});
    const why = x => x.why.map(w => w[0]);
    await t('le bon registre d’abord : naissance, contrat de mariage, succession au chef-lieu du canton', () => {
        let r = at('52017', 'birth', 1792, 1794); assert.match(r.items[0].title, /paroissiaux et d.état civil/); assert.match(r.items[0].cote, /^1 E 1\/1-9/); assert.ok(why(r.items[0]).includes('covers'));
        r = at('52017', 'contract', 1817, 1818); assert.equal(r.items[0].cote, '4 E 4 1-91'); assert.ok(why(r.items[0]).includes('commune') && why(r.items[0]).includes('covers'));
        r = at('52220', 'succession', 1862, 1863); assert.equal(r.items[0].cote, '3 Q 2 1-293'); assert.ok(why(r.items[0]).includes('seat'), 'le bureau est au chef-lieu du canton'); assert.equal(r.items[0].why.find(w => w[0] === 'seat')[1].km, 6);
    });
    await t('réglages du calcul : distance, sortes retirées, toutes les années seulement, au plus', () => {
        const all = at('52017', 'birth', 1792, 1794); assert.ok(all.items.length <= 6);
        assert.ok(at('52017', 'birth', 1792, 1794, {max: 1}).items.length === 1);
        assert.ok(!at('52017', 'contract', 1817, 1818, {off: ['not']}).items.some(x => x.k === 'not'), 'une sorte retirée ne revient pas');
        assert.ok(at('52017', 'birth', 1792, 1794, {strict: true}).items.every(x => why(x).includes('covers')));
        const near = km => at('52220', 'contract', 1862, 1863, {km, max: 12, each: 6}).items.filter(x => why(x).includes('near')); assert.ok(near(20).length && near(20).every(x => x.km <= 20)); assert.equal(near(0).length, 0);
    });
    await t('un département absent de la liste : dit, sans rien inventer', () => { const r = X.look({kind: 'birth', ins: '09122', dep: '09', from: 1800, to: 1801, name: ''}, {km: 20, max: 6, each: 2}); assert.equal(r.known, 0); assert.equal(r.items.length, 0); });
    await t('« L’ajouter pour » : chaque sorte de papier a au moins un sujet ; les mêmes sujets à l’écran, dans le calcul et sur le serveur', () => {
        const js = fs.readFileSync(path.join(root, 'assets/js/heritage-regarde-la.js'), 'utf8'), ui = fs.readFileSync(path.join(root, 'assets/js/heritage-regarde-la-ui.js'), 'utf8'), php = fs.readFileSync(path.join(root, 'lib/regarde_la.php'), 'utf8');
        const more = [...js.slice(js.indexOf('const MORE = ['), js.indexOf('MORE.forEach')).matchAll(/\b([a-z]+): \['/g)].map(m => m[1]), acts = [...php.match(/const RLA_ACTS = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]), srv = [...php.match(/const RLA_MORE = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
        assert.ok(more.length >= 18); assert.deepEqual([...srv].sort(), [...more, 'other'].sort(), 'le serveur accepte les mêmes');
        const usual = ui.slice(ui.indexOf('const USUAL = {'), ui.indexOf('const btn = (k')); for (const a of [...acts, ...more]) { assert.ok(M.NEEDS[a]?.length, a + ' : des papiers à regarder'); assert.match(usual, new RegExp('\\b' + a + ': \\['), a + ' : sa série habituelle'); }
        const said = new Set([...acts, ...more].flatMap(a => M.NEEDS[a].map(x => x[0]))); assert.deepEqual(Object.keys(M.KINDS).filter(k => k !== 'aut' && !said.has(k)), [], 'une sorte de papier sans sujet');
        const land = X.look({kind: 'land', ins: '52017', from: 1825, to: 1899, name: ''}, {}); assert.ok(land.items.length > 0); assert.ok(land.items.every(x => ['cad', 'hyp', 'not', 'enr', 'com'].includes(x.k)));
        const town = X.look({kind: 'town', ins: '52017', from: 0, to: 0, name: ''}, {max: 12, each: 12}); assert.ok(town.items.every(x => x.k === 'com'));
    });
    await t('chercher : un mot et une commune, une cote, un département, des années', () => {
        assert.equal(X.search({q: 'notaire Langres', limit: 20, w: false}).total, 4);
        assert.ok(X.search({q: '4 E 4', dep: '52', limit: 20}).rows.some(x => x.cote === '4 E 4 1-91'));
        const r = X.search({dep: '52', k: ['not'], from: 1800, to: 1810, limit: 50}); assert.ok(r.total > 0 && r.rows.every(x => x.dep === '52' && x.k === 'not'));
        assert.equal(X.search({q: 'zzzzqqq', limit: 5}).total, 0);
    });

    /* ═════════ 2. les cotes et le tuto ═════════ */
    const nums = Object.keys(C.SOURCES).map(Number);
    await t('lire une cote : chaque morceau a sa source et dit s’il est sûr', () => {
        const compte = C.compte(X, M.fold), SURE = ['regle', 'liste', 'mot', 'souvent', 'varie', 'piege', 'doute'];
        for (const c of ['3 E 12', '4 E 3 12', '2 C 145', '3 Q 2 57', '6 M 214', '1 R 1188', 'E dépôt 562', '5 Mi 33', '1412 W 8', 'GG 12', 'MC/ET/XII/340', 'BB/15/214', '1 J 57', 'H-dépôt 4', '12 J 3']) {
            const r = C.decode(c, {ou: '', dep: '52', compte}); assert.ok(r.parts.length, c);
            for (const p of [...r.parts, ...r.fin]) { assert.ok(p.t, c); if (p.s) assert.ok(SURE.includes(p.sur), `${c} : ${p.sur}`); (p.src || []).forEach(s => assert.ok(nums.includes(s), `${c} : source ${s}`)); }
        }
        const one = (c, k) => C.decode(c, {ou: '', dep: '52', compte}).parts.map(p => p.t.replace(/\{(\w+)\}/g, (m, v) => p.v?.[v] ?? m)).join(' ').includes(k);
        assert.ok(one('GG 12', 'commune') || C.decode('GG 12', {}).ou === 'com', 'deux lettres pareilles : une commune'); assert.equal(C.decode('MC/ET/XII/340', {}).ou, 'an'); assert.equal(C.decode('', {}).parts.length, 0);
    });
    await t('toutes les lettres : un texte et une source connue pour chacune', () => { for (const L of [C.DEP, C.COM, C.HOP, C.AN]) for (const [k, v] of Object.entries(L)) { assert.ok(v[0].length > 3, k); assert.ok(v[2].length && v[2].every(s => nums.includes(s)), k); } for (const s of Object.values(C.SOURCES)) { assert.ok(s[0] && s[1] && s[2]); assert.match(s[3], /^https:\/\//); } });
    const ext = {regardeLa: {settings: () => ({tuto: {}}), save() {}, RO: () => false}, regardeUi: {}}, box = {window: {LCNDA_EXT: ext, LCNDA_INVENTAIRES: M, LCNDA_COTES: C}, console, Date, URL}; vm.createContext(box); vm.runInContext(fs.readFileSync(path.join(root, 'assets/js/heritage-regarde-la-b.js'), 'utf8'), box);
    const U = ext.regardeTuto;
    await t('le tuto : huit étapes ; le registre d’essai se trouve toujours en 8 sauts au plus ; un mauvais côté ne perd pas', () => {
        assert.equal(U.STEPS.length, 8);
        let F = {a: 1, b: U.VIEWS, v: 1, n: 0, wrong: 0}, k = 0; for (; F.v !== U.GOALV && k < 20; k++) F = U.jump(F, U.GOALV > F.v ? 1 : -1); assert.equal(F.v, U.GOALV); assert.ok(F.n <= 8, F.n + ' sauts');
        const bad = U.jump({a: 1, b: U.VIEWS, v: 1, n: 0, wrong: 0}, -1); assert.equal(bad.v, 1); assert.equal(bad.n, 0); assert.equal(bad.wrong, 1);
        let worst = 0; for (let g = 1; g <= U.VIEWS; g++) { let a = 1, b = U.VIEWS, v = 1, c = 0; while (v !== g) { if (g > v) a = v + 1; else b = v - 1; v = Math.floor((a + b) / 2); c++; } worst = Math.max(worst, c); } assert.ok(worst <= 8, 'au pire ' + worst);
    });
    await t('le tuto : l’exercice, les délais et les sources citées existent', () => {
        assert.equal(U.QUIZ.length, 5); for (const [q, r, good, say, s] of U.QUIZ) { assert.ok(q && say && r[good]); assert.ok(s.every(x => nums.includes(x))); }
        for (const [k, v] of Object.entries(U.FIND)) for (const y of [1650, 1790, 1792, 1793, 1835, 1836, 1900, 1969, 1970, 2000]) { const [what, serie, src] = v[2](y); assert.ok(what && serie && src.every(x => nums.includes(x)), k); }
        assert.equal(U.OPEN_AT.naissance[0], 75); assert.equal(U.OPEN_AT.deces[0], 0); assert.equal(U.OPEN_AT.medical[0], 25, 'dossier médical : 25 ans après le décès (L213-2)'); assert.equal(U.FIND.enfant[1], 25); assert.equal(U.OPEN_AT.mineur[0], 100); assert.ok(U.CITED.every(x => nums.includes(x)));
        const used = new Set([...U.QUIZ.flatMap(x => x[4]), ...U.WORDS.flatMap(x => x[2]), ...U.SERVICES.flatMap(x => x[2]), ...Object.values(U.FIND).flatMap(v => [1650, 1800, 1900, 1980].flatMap(y => v[2](y)[2]))]); for (const s of used) assert.ok(U.CITED.includes(s), 'source ' + s + ' citée mais pas listée');
    });

    /* ═════════ 3. le serveur ═════════ */
    const S = await R.start({browser: false}), I = S.ids, get = async q => { const r = await fetch(S.url + 'api.php?action=rla_list&' + q), j = await r.json(); return {s: r.status, ...(j.result || j)}; };
    const run = (code, more = '') => JSON.parse(S.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/regarde_la.php'; $pdo = db(); ${more} $W = function (array $d) use ($pdo) { try { return rla_write($pdo, $d); } catch (LcndaBadInput $e) { return ['refus' => $e->getMessage()]; } }; echo json_encode((function () use ($pdo, $W) { ${code} })(), JSON_UNESCAPED_UNICODE);`));
    try {
        await t('lire ne crée rien ; une personne vivante, ou peut-être, n’a rien', async () => {
            const r = await get(`ids=${[I.marguerite, I.marc, I.lea, I.tom, I.odette].join(',')}`); assert.equal(r.s, 200); assert.deepEqual(r.rows, []); assert.deepEqual([...r.quiet].sort((a, b) => a - b), [I.marc, I.lea, I.tom].sort((a, b) => a - b)); assert.deepEqual(r.people.map(p => p.id).sort((a, b) => a - b), [I.marguerite, I.odette].sort((a, b) => a - b));
            assert.equal(S.sql("SELECT count(*) FROM sqlite_master WHERE name='regarde_la'")[0][0], 0, 'pas de table en lisant');
        });
        const A1 = `['op' => 'add', 'person_id' => ${I.marguerite}, 'act' => 'birth', 'ref' => 'D19-abc', 'title' => "Registres  paroissiaux\\n de Tulle", 'cote' => '2 E 146', 'dates' => '1790-1800', 'service' => 'Archives départementales, Corrèze', 'dep' => '19', 'ins' => '19272', 'want_from' => 1796, 'want_to' => 1794]`;
        await t('ajouter : une seule fois, texte nettoyé, années dans l’ordre ; les refus sont des phrases', () => {
            const r = run(`rla_ensure($pdo); return ['a' => $W(${A1}), 'b' => $W(${A1}), 'v' => $W(['op' => 'add', 'person_id' => ${I.marc}, 'act' => 'birth', 'title' => 'x']), 'n' => $W(['op' => 'add', 'person_id' => 999999, 'act' => 'birth', 'title' => 'x']), 'z' => $W(['op' => 'add', 'person_id' => ${I.marguerite}, 'act' => 'zzz', 'title' => 'x']), 'u' => $W(['op' => 'add', 'person_id' => ${I.marguerite}, 'act' => 'birth', 'title' => 'x', 'url' => 'javascript:alert(1)']), 't' => $W(['op' => 'add', 'person_id' => ${I.marguerite}, 'act' => 'birth', 'title' => '  ']), 'o' => $W(['op' => 'zz'])];`);
            assert.equal(r.a.already, false); assert.equal(r.a.row.title, 'Registres paroissiaux de Tulle'); assert.deepEqual([r.a.row.want_from, r.a.row.want_to], [1794, 1796]); assert.equal(r.b.already, true); assert.equal(r.b.row.id, r.a.row.id);
            for (const k of ['v', 'n', 'z', 'u', 't', 'o']) assert.match(r[k].refus || '', /\S+.*[.\/]$/, k);
        });
        await t('« vu, rien » noté dans l’enquête, sa note suit, revenir en arrière l’efface ; complétée là-bas : elle reste', () => {
            const r = run(`$id = (int) $pdo->query('SELECT id FROM regarde_la')->fetchColumn(); $q = fn() => $pdo->query('SELECT investigation_id, repository, cote, year_from, year_to, searched_on, note FROM investigation_negatives')->fetchAll(PDO::FETCH_NUM); $o = [];
                $o['s'] = $W(['op' => 'state', 'id' => $id, 'state' => 'none'])['row']; $W(['op' => 'negative', 'id' => $id, 'investigation_id' => 1]); $o['n'] = $q(); $o['twice'] = $W(['op' => 'negative', 'id' => $id, 'investigation_id' => 1])['already']; $W(['op' => 'edit', 'id' => $id, 'note' => 'page 12']); $o['note'] = $q()[0][6];
                $o['undo'] = $W(['op' => 'negative_undo', 'id' => $id]); $o['left'] = count($q()); $W(['op' => 'negative', 'id' => $id, 'investigation_id' => 1]); $pdo->exec("UPDATE investigation_negatives SET why='x'"); $o['undo2'] = $W(['op' => 'negative_undo', 'id' => $id]); $o['left2'] = count($q()); return $o;`);
            assert.equal(r.s.state, 'none'); assert.match(r.s.seen_at, /^\d{4}-\d{2}-\d{2}$/); assert.deepEqual(r.n[0].slice(0, 5), [1, 'Archives départementales, Corrèze', '2 E 146', 1794, 1796]); assert.equal(r.twice, true); assert.equal(r.note, 'Registres paroissiaux de Tulle\npage 12');
            assert.equal(r.undo.kept, false); assert.equal(r.undo.investigation_id, 1); assert.equal(r.left, 0); assert.equal(r.undo2.kept, true); assert.equal(r.left2, 1);
        });
        await t('un autre sujet, ou un sujet écrit à la main : gardé ; un invité ne lit pas ce qui est écrit à la main', () => {
            const r = run(`$add = fn($act) => $W(['op' => 'add', 'person_id' => ${I.marguerite}, 'act' => $act, 'title' => 'Papier ' . $act]); $o = ['land' => $add('land'), 'own' => $add("~ Un   moulin\n"), 'long' => $add('~' . str_repeat('é', 90)), 'vide' => $add('~  '), 'faux' => $add('terre')];
                $r = $pdo->query("SELECT * FROM regarde_la WHERE act LIKE '~Un%'")->fetch(PDO::FETCH_ASSOC); $o['moi'] = rla_row($r)['act']; $o['invite'] = rla_row($r, true)['act']; $e = $W(['op' => 'edit', 'id' => $r['id'], 'act' => 'trial']); $o['edit'] = $e['row']['act'] ?? $e;
                $ids = array_column($pdo->query("SELECT id FROM regarde_la WHERE title LIKE 'Papier %'")->fetchAll(PDO::FETCH_ASSOC), 'id'); $gone = $W(['op' => 'remove', 'ids' => $ids]); $o['back'] = $W(['op' => 'restore', 'rows' => $gone['rows']])['restored']; $W(['op' => 'remove', 'ids' => $ids]); return $o;`);
            assert.equal(r.land.row.act, 'land'); assert.equal(r.own.row.act, '~Un moulin'); assert.equal([...r.long.row.act].length, 61); assert.ok(r.vide.refus); assert.ok(r.faux.refus); assert.equal(r.moi, '~Un moulin'); assert.equal(r.invite, 'other'); assert.equal(r.edit, 'trial'); assert.equal(r.back, 3);
        });
        await t('retirer puis remettre : la même ligne revient ; une fiche supprimée emporte ses pistes', () => {
            const r = run(`$a = $pdo->query('SELECT * FROM regarde_la')->fetchAll(PDO::FETCH_ASSOC); $x = $W(['op' => 'remove', 'ids' => [$a[0]['id']]]); $n = (int) $pdo->query('SELECT count(*) FROM regarde_la')->fetchColumn(); $e = $W(['op' => 'remove', 'ids' => [$a[0]['id']]]); $W(['op' => 'restore', 'rows' => $x['rows']]); $b = $pdo->query('SELECT * FROM regarde_la')->fetchAll(PDO::FETCH_ASSOC); unset($a[0]['updated_at'], $b[0]['updated_at'], $a[0]['neg_id'], $b[0]['neg_id']); return ['n' => $n, 'e' => $e, 'same' => $a == $b];`);
            assert.equal(r.n, 0); assert.match(r.e.refus, /n’existe plus/); assert.equal(r.same, true);
            const d = run(`$p = (int) $pdo->query("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jeanne','LACOMBE','female','deceased') RETURNING id")->fetchColumn(); $W(['op' => 'add', 'person_id' => $p, 'act' => 'death', 'title' => 'x']); $n = (int) $pdo->query("SELECT count(*) FROM regarde_la WHERE person_id=$p")->fetchColumn(); $pdo->exec("DELETE FROM persons WHERE id=$p"); return [$n, (int) $pdo->query("SELECT count(*) FROM regarde_la WHERE person_id=$p")->fetchColumn()];`); assert.deepEqual(d, [1, 0]);
        });
        await t('en consultation : on lit sans les notes, on n’écrit pas', async () => {
            const before = await get('all=1'); assert.equal(before.rows[0].note, 'page 12'); assert.equal(before.counts.none, 1);
            const f = S.php("require 'lib/paths.php'; require 'lib/bootstrap.php'; echo kiosk_path();"); fs.writeFileSync(f, JSON.stringify({hash: 'essai', since: '2026-12-05'}));
            const r = await get('all=1'); assert.equal(r.rows.length, 1); assert.equal(r.rows[0].note, ''); assert.equal(r.rows[0].neg_id, 0);
            const w = await fetch(S.url + 'api.php?action=rla_write', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({op: 'remove', ids: [r.rows[0].id]})}); assert.ok(w.status >= 400, 'refusé'); assert.equal(S.sql('SELECT count(*) FROM regarde_la')[0][0], 1); fs.rmSync(f, {force: true});
        });
    } finally { await S.stop(); }

    /* ═════════ 4. l'écran ═════════ */
    if (process.env.NO_BROWSER) console.log('— navigateur : sauté');
    else for (const [w, dark] of [[1440, false], [390, true]]) await screen(w, dark);
    console.log(`${n - fails} ✓ · ${fails} ✗`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

/** la base de l'essai : la famille du robot, plus deux ancêtres à Arc-en-Barrois (Haute-Marne) */
const SEED = String.raw`
$T = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name,county,country,latitude,longitude,admin4_code) VALUES('Arc-en-Barrois','Haute-Marne','France',47.9508,5.0053,'52017')"); $arc = (int) $pdo->lastInsertId();
$P = function ($fn, $ln, $g) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$fn, $ln, $g]); return (int) $pdo->lastInsertId(); };
$E = function ($pid, $tag, $text, $year, $pl) use ($pdo, $T) { $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?)')->execute(['person', $pid, $T($tag), $text, $year, sprintf('%04d', $year), $pl]); };
$n = $P('Nicolas', 'DURAND', 'male'); $E($n, 'BIRT', 'vers 1793', 1793, $arc); $E($n, 'DEAT', 'vers 1862', 1862, $arc); $a = $P('Anne', 'VALOMBRE', 'female'); $E($a, 'BIRT', 'vers 1797', 1797, $arc);
$pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$n, $a]); $f = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,(SELECT id FROM persons WHERE first_name=? AND last_name=?),0)')->execute([$f, 'Marie', 'DURAND']);
$pdo->prepare("INSERT INTO investigations(person_id,title,question,status) VALUES(?,'La naissance de Nicolas','','open')")->execute([$n]);`;

async function screen(w, dark) {
    const B = await R.start({base: 'famille', w, h: 900, dark, seed: SEED}), p = B.page, N = B.sql("SELECT id FROM persons WHERE first_name='Nicolas'")[0][0], long = {timeout: 30000}, tag = `${w} ${dark ? 'sombre' : 'clair'} : `;
    const fit = async m => { const o = await p.evaluate(() => { const l = [[document.documentElement.scrollWidth, innerWidth, 'page']]; document.querySelectorAll('dialog[open]').forEach(d => l.push([d.scrollWidth, d.clientWidth, 'fenêtre'])); return l.filter(x => x[0] > x[1] + 1); }); assert.deepEqual(o, [], 'déborde : ' + m); const e = B.take().filter(x => !/adn_livres|connexion/.test(x)); assert.deepEqual(e, [], m); }; // (adn_livres : la BnF, sans Internet)
    const undo = () => p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().map(x => [...x.querySelectorAll('button')].find(b => /Annuler/.test(b.textContent))).find(Boolean).click());
    // la table naît au premier enregistrement : avant, il n'y a rien à lire
    const rows = () => { try { return B.sql('SELECT act, state, neg_id>0, note FROM regarde_la ORDER BY id').map(r => r.join('|')); } catch (e) { if (/no such table: regarde_la/.test(e.message)) return []; throw e; } }, until = async (f, m) => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail(m); };
    const text = s => p.evaluate(x => (document.querySelector(x)?.innerText || '').replace(/\s+/g, ' '), s);
    try {
        await t(tag + 'Que manque-t-il ? — « Regarde là », puis « ou là » ; ajouter, vu rien (noté dans son enquête), ↶ Annuler', async () => {
            await p.evaluate(id => window.LCNDA_EXT.researchGapsFor(id, 'Nicolas DURAND'), N); await p.waitForSelector('.rla-slot', {...long, state: 'attached'}); await B.quiet(400);
            await p.evaluate(() => document.querySelector('.rla-slot').scrollIntoView({block: 'center'})); await p.waitForSelector('.rla-slot .rla-lieu [data-rla-b="add"]', long); // (une place ne se remplit que quand on la voit)
            const first = p.locator('.rla-slot').first(); assert.deepEqual(await first.locator('.rla-mot').allInnerTexts(), ['Regarde là', 'ou là']); assert.match(await first.innerText(), /1 E 1\/1-9/);
            await first.locator('[data-rla-b="add"]').first().click(); await until(() => rows().length === 1, 'pas ajouté'); await first.locator('.rla-st').first().waitFor(long);
            await first.locator('.rla-st [data-rla-v="none"]').click(); await until(() => /\|none\|1\|/.test(rows()[0]), 'pas noté dans l’enquête ouverte : ' + rows());
            await B.quiet(300); await undo(); await until(() => /\|todo\|0\|/.test(rows()[0]), '↶ : ' + rows());
            await B.quiet(300); await first.locator('[data-rla-b="read"]').first().click(); await first.locator('.rla-deco').waitFor(long); assert.match(await first.locator('.rla-deco').innerText(), /règle commune/);
            await first.locator('[data-rla-b="step"]').first().click(); assert.ok(await first.locator('.rla-lieu').count() > 2, 'le reste se déplie'); await fit('manques');
        });
        await t(tag + 'la fiche d’une personne décédée montre ses registres ; une personne vivante, rien', async () => {
            await p.evaluate(id => window.LCNDA_APP.openPersonById(id), N);
            for (let i = 0; i < 40 && !await p.locator('[data-rla-person]').count(); i++) { await B.quiet(500); await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); } // (la fiche peut se redessiner une fois : ses blocs attendent de nouveau)
            await p.evaluate(() => document.querySelector('[data-rla-person]')?.closest('.fsec.is-folded')?.querySelector('[data-fsec-fold]').click()); // (au téléphone, les sections sont repliées : le bloc se remplit une fois la sienne ouverte)
            await p.waitForSelector('[data-rla-person] .rla-gap', long); await p.locator('[data-rla-person]').scrollIntoViewIfNeeded(); await p.waitForSelector('[data-rla-person] .rla-lieu', long);
            assert.match(await text('[data-rla-person]'), /Ses parents.*Regarde là/); await fit('fiche');
            await p.evaluate(id => window.LCNDA_APP.openPersonById(id), B.ids.marc); await B.quiet(700); await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); assert.equal(await p.locator('[data-rla-person]').count(), 0); B.take();
        });
        await t(tag + '📚 la fenêtre : « notaire Langres » donne 4 inventaires, « Entrée » ne la ferme pas ; « ＋ Ajouter le mien »', async () => {
            await p.evaluate(id => { window.LCNDA_EXT.regardeLa.open({person: id}); }, N); await p.waitForSelector('dialog[open] [data-rla-res] .rla-lieu', long);
            await p.fill('[data-rla-g="q"]', 'notaire Langres'); await p.waitForFunction(() => /^4 /.test(document.querySelector('[data-rla-tot]').textContent), null, long); await p.press('[data-rla-g="q"]', 'Enter'); assert.equal(await p.locator('dialog[open]').count(), 1);
            await p.locator('[data-rla-mine] summary').click(); await p.fill('[data-rla-mine] [name="title"]', 'Registre des baptêmes, exemplaire de la paroisse'); await p.press('[data-rla-mine] [name="title"]', 'Enter'); await until(() => rows().length === 2, 'pas ajouté'); await fit('fenêtre'); await B.closeAll();
        });
        await t(tag + '« L’ajouter pour » : ses terres → où regarder et ces papiers seulement ; « ＋ Un sujet à toi… » reste dans la liste', async () => {
            await p.evaluate(id => { window.LCNDA_EXT.regardeLa.open({person: id}); }, N); await p.waitForSelector('dialog[open] [data-rla-act]', long); assert.equal(await p.locator('[data-rla-act] optgroup').count(), 5);
            await p.selectOption('[data-rla-act]', 'land'); await p.waitForSelector('.rla-there[open] .rla-lieu', long); assert.equal(await p.locator('[data-rla-there] [data-rla-b="add"]').count() > 0, true); await fit('sujet');
            await p.click('[data-rla-only]'); assert.equal(await p.locator('[data-rla-only]').getAttribute('aria-pressed'), 'true'); assert.equal(await p.locator('[data-rla-k="cad"]').isChecked(), true); await p.click('[data-rla-only]'); assert.equal(await p.locator('[data-rla-k]:checked').count(), 0);
            await p.selectOption('[data-rla-act]', '+'); await p.waitForSelector('dialog[open] [name="sujet"]', long); await p.fill('dialog[open] [name="sujet"]', 'Un  moulin'); await p.press('dialog[open] [name="sujet"]', 'Enter');
            await p.waitForFunction(() => document.querySelector('[data-rla-act]').value === '~Un moulin', null, long); assert.equal(await p.locator('[data-rla-there]').isVisible(), false); await B.closeAll();
            await p.evaluate(() => window.LCNDA_EXT.regardeLa.openSettings()); await p.waitForSelector('[data-rla-moins="~Un moulin"]', long); await p.click('[data-rla-moins="~Un moulin"]'); assert.equal(await p.locator('[data-rla-moins]').count(), 0);
        });
        await t(tag + '📋 Listes → 📚 Registres à consulter : les pistes par service, le filtre', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.regardeLa.openList('pistes'); }); await p.waitForSelector('.rla-group .rla-lieu', long); assert.equal(await p.locator('.rla-group .rla-lieu').count(), 2); await p.fill('[data-rla-lq]', 'baptemes'); await p.waitForFunction(() => document.querySelectorAll('.rla-group .rla-lieu').length === 1, null, long); await fit('listes');
        });
        await t(tag + '⚙️ Réglages : l’aperçu suit, ↺ remet comme au départ', async () => {
            await p.evaluate(() => window.LCNDA_EXT.regardeLa.openSettings()); await p.waitForSelector('[data-rla-demo] .rla-lieu', long); const count = () => p.locator('[data-rla-d]').first().locator('.rla-lieu').count(); assert.equal(await count(), 2);
            await p.locator('[name="rla-show"][value="1"]').check(); assert.equal(await count(), 1); await p.locator('[name="rla-show"][value="0"]').check(); assert.equal(await count(), 0); await fit('réglages');
            await p.click('[data-rla-raz]'); await p.waitForSelector('[data-rla-demo] .rla-lieu', long); assert.equal(await count(), 2); assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-regarde-la')), null);
        });
        await t(tag + '🧭 le tuto : les étapes, une cote, la source écrite, une note, les sources ; « Entrée » ne ferme rien', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.regardeLa.tuto(); }); await p.waitForSelector('.rla-tuto [data-tu-out="numero"] .rla-bigr', long); assert.equal(await p.locator('.rla-sec').count(), 13); await fit('tuto');
            await p.click('[data-tu-ex="GG 12"]'); assert.match(await text('[data-tu-out="cote"]'), /commune/); await p.fill('[data-tu="dec"]', '4 E 3 12'); await p.locator('[data-tu-sec="cote"] [data-tu="dep"]').selectOption('52');
            await p.fill('[data-tu-note]', 'Ici, les notaires'); await p.press('[data-tu-note]', 'Enter'); assert.match(await text('[data-tu-out="cote"]'), /Ici, les notaires/);
            for (const [k, v] of Object.entries({sq: 'Haute-Marne', sc: '1 E 12', sn: 'registre des naissances', sl: 'Arc-en-Barrois', sa: '1806', sx: '84', so: 'acte n° 17'})) await p.fill(`[data-tu="${k}"]`, v);
            assert.equal(await text('[data-tu-out="sept"]'), 'Archives départementales, Haute-Marne, 1 E 12, registre des naissances, Arc-en-Barrois, 1806, vue 84, acte n° 17.'); await p.press('[data-tu="so"]', 'Enter');
            await p.check('[data-tu-fait="quoi"]'); assert.match(await text('[data-tu-out="faits"]'), /1 étape faite sur 8/); await p.locator('.rla-sup button').first().click(); assert.equal(await p.locator('dialog[open]').count(), 1); assert.equal(await p.locator('[data-tu-sec="sources"] li').count(), U_SOURCES); await fit('tuto, plus bas');
            // ranger ses étapes : la ligne bouge sur place (le même bouton sert deux fois, et la poignée ⠿ de l'app va aussi loin qu'on la tire) ; une partie s'ouvre juste sous l'en-tête
            assert.equal(await p.evaluate(() => { document.querySelector('[data-tu-gout]').open = true; const b = document.querySelector('[data-tu-down="quoi"]'); b.click(); b.click(); return [...document.querySelectorAll('[data-tu-show]')].slice(0, 3).map(x => x.dataset.tuShow).join(); }), 'ou,site,quoi'); assert.equal(await p.locator('[data-tu-to]').first().innerText(), '1. Où'); await B.closeAll();
            await p.evaluate(() => { window.LCNDA_EXT.regardeLa.tuto({at: 'lettres'}); }); await p.waitForSelector('.rla-tuto [data-tu-out="numero"] .rla-bigr', long); await B.quiet(300);
            assert.ok(Math.abs(await p.evaluate(() => document.querySelector('[data-tu-sec="lettres"]').getBoundingClientRect().top - document.querySelector('dialog[open] .modal-head').getBoundingClientRect().bottom) - 12) <= 2, 'le titre de la partie, sous l’en-tête');
        });
    } finally { await B.stop(); }
}
const U_SOURCES = 12;
