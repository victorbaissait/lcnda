#!/usr/bin/env node
/* 🧩 Champs des blocs, lot F (assets/js/heritage-champs-plus-f.js ; serveur : lib/champs_plus_f.php).
 *  Sortes nouvelles : 72 🌳 arbre de décision, 76 🧾 texte à trous (+ 75 résumé), 78 👗 photo datée par la mode, 81 🏠 plan de maison,
 *  95 ⚖️ partage d'héritage, 110 🛡 blason, 111 🧬 segments ADN, 112 haplogroupe, 116 🌍 sources à consulter, 118 📶 avancement, 120-124 📆 ce jour-là.
 *  Réglages : 79 photo de groupe (🏷 image annotée), 80 comparer deux écritures (◧ avant / après), 134-135 grille à cocher, ligne du bas,
 *  total par ligne (▦ tableau), 82 🌳 mini-arbre (🤖 calculé par l'app), 86-90 pour tout champ : 🤖 IA, 📷 OCR, 🕓 historique, 🖨 masqué, 💬 commentaire.
 *  1. Serveur : réglages et valeurs nettoyés (XSS, fractions, chromosomes…), texte d'export ; historique gardé et « ↶ Remettre » ;
 *     🔒 consultation : ADN jamais envoyé, vivants masqués (zones, héritiers), ni historique ni commentaires, rien ne s'écrit.
 *  2. Navigateur : palette, « Remplir » de bout en bout, ↶ Annuler, affichage, XSS jamais exécuté, kiosque, 390 px clair et sombre, aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-f.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const zlib = require('zlib');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function png(w, h, tint = 0) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (200 + x + tint) % 256; raw[o + 1] = (120 + tint) % 256; raw[o + 2] = (y * 2) % 256; } }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const XS = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
const TREE = 'L’acte est-il signé ?\n- oui : Il savait signer.\n- non : Dit-il « ne savoir signer » ?\n  - oui : Il ne savait pas écrire.\n  - non : Regarde l’original.';

const FIELDS = [
    {key: 'note', type: 'text', label: 'Métier noté', hist: true, comment: true, noPrint: true, ocrFill: true, aiFill: true},
    {key: 'dec', type: 'decision', label: 'Savait-il écrire ?', tree: TREE},
    {key: 'fill', type: 'filltext', label: 'Résumé', tpl: '{prénom} {nom}, {métier}. Parrain : {parrain}.', sum: true},
    {key: 'ph', type: 'photodate', label: 'Photo de mariage'},
    {key: 'plan', type: 'houseplan', label: 'La ferme'},
    {key: 'inh', type: 'inherit', label: 'Succession'},
    {key: 'coat', type: 'coat', label: 'Armes'},
    {key: 'seg', type: 'dnaseg', label: 'Segments'},
    {key: 'hg', type: 'haplo', label: 'Haplogroupe'},
    {key: 'see', type: 'tosee', label: 'À consulter'},
    {key: 'prog', type: 'progress', label: 'Avancement', only: ['note', 'plan', 'inh', 'vide', 'bad key!']},
    {key: 'vide', type: 'text', label: 'Surnom'},
    {key: 'day', type: 'dayctx', label: 'Le jour du mariage', cxMeteo: false},
    {key: 'anno', type: 'annoimg', label: 'Photo de groupe', people: true},
    {key: 'ba', type: 'beforeafter', label: 'Deux signatures', cmp: true},
    {key: 'tab', type: 'table', label: 'Inventaire', options: ['Objet', 'Pierre', 'Jean'], rows: 2, grid: true, foot: 'count', rowTot: true},
    {key: 'arbre', type: 'auto', label: 'Ses grands-parents', calc: 'tree3'},
];
const NEW_TYPES = ['decision', 'filltext', 'photodate', 'houseplan', 'inherit', 'coat', 'dnaseg', 'haplo', 'tosee', 'progress', 'dayctx'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsf-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'noce-mazaud.png'), png(300, 200, 0));
    fs.writeFileSync(path.join(tmp, 'media', 'signature-1.png'), png(200, 80, 60));
    fs.writeFileSync(path.join(tmp, 'media', 'signature-2.png'), png(200, 80, 120));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$P = $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,?)");
$P->execute(['Pierre','MAZAUD','male','deceased','laboureur']); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$P->execute(['Luc','VALOMBRE','male','living','']); $ids['luc'] = (int) $pdo->lastInsertId();
$P->execute(['Jean','MAZAUD','male','deceased','meunier']); $ids['jean'] = (int) $pdo->lastInsertId();
$P->execute(['Marie','LACOMBE','female','deceased','']); $ids['marie'] = (int) $pdo->lastInsertId();
$P->execute(['Anne','DURAND','female','deceased','']); $ids['anne'] = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$ids['jean'], $ids['marie']]); $fam = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO family_children(family_id, child_id) VALUES(?,?)')->execute([$fam, $ids['pierre']]);
$m = $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?,?,?,?)');
$m->execute(['Noce MAZAUD', 'image', 'noce-mazaud.png', 'noce-mazaud.png']); $ids['noce'] = (int) $pdo->lastInsertId();
$m->execute(['Signature de 1850', 'image', 'signature-1.png', 'signature-1.png']); $ids['sig1'] = (int) $pdo->lastInsertId();
$m->execute(['Signature de 1872', 'image', 'signature-2.png', 'signature-2.png']); $ids['sig2'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO coats_of_arms(title, blazon, motto) VALUES('Armes des MAZAUD', 'D’azur au moulin d’or', 'Toujours moudre')")->execute(); $ids['coat'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const blockOf = (pid, def) => `array_values(array_filter(custom_blocks_for_person($pdo, ${pid}), fn($x) => (int) $x['id'] === ${def}))[0]`;
    const J = o => `json_decode(<<<'J'\n${JSON.stringify(o)}\nJ, true)`;

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0, EID = 0;
    const RAW = {note: 'tisserand', _notes: {note: `Lu dans l’acte ${XS}`, dec: 'pas de commentaire pour ce champ'}, _chk: {note: 'ocr', dec: 'ai'}, _hist: {note: [{v: 'faux', at: '2000-01-01'}]},
        dec: {path: [1, 0, 7], note: XS}, fill: {fill: {parrain: 'Jean LACOMBE', '': 'x'}},
        ph: {id: ID.noce, from: 1905, to: 1895, clues: 'manches gigot'},
        plan: {rooms: [{n: 'la salle', fl: 'rez-de-chaussée', w: '5,5', h: 4, who: 'les parents', note: XS}, {n: '', who: '', note: ''}, 'x']},
        inh: {what: 'la succession', rows: [{who: 'Jean', p: ID.jean, share: '1/2'}, {who: 'Luc', p: ID.luc, share: '25 %'}, {who: 'Anne', share: '0,25'}, {who: 'Trop', share: '4/3'}, {p: 999999, share: ''}]},
        coat: {id: ID.coat, note: 'vu sur une pierre'}, seg: {who: 'un cousin DURAND', rows: [{chr: '7', s: 12.5, e: '48.2', cm: '33,5', snp: 4200}, {chr: '33', s: 1}, {chr: 'x', s: 1e6, e: 2e6, cm: 7}]},
        hg: {line: 'mt', hg: 'H1<script>', test: 'kit 23', who: 'Marie'}, see: {done: ['geneanet', 'bad key!', 'geneanet']},
        prog: 'ignoré', day: {date: '14 juillet 1890', place: {text: 'Valombre', lat: 200, lon: 3}},
        anno: {id: ID.noce, zones: [{x: 10, y: 10, w: 20, h: 30, n: 'le marié', p: ID.pierre}, {x: 50, y: 10, w: 20, h: 30, n: 'un témoin', p: ID.luc}, {x: 80, y: 5, w: 10, h: 10, n: 'inconnu', p: 999999}]},
        ba: {a: {id: ID.sig1}, b: {id: ID.sig2}, la: '1850', lb: '1872', same: 'la boucle du M\nle trait final\n', diff: ['la pente'], verdict: 'likely'},
        tab: {cols: ['Objet', 'Pierre', 'Jean'], rows: [['armoire', '✓', ''], ['charrue', '✓', '✓']]}};
    await t('serveur : sortes connues, réglages et valeurs nettoyés, texte d’export ; commentaires, « à vérifier », historique', async () => {
        const out = JSON.parse(php(String.raw`
$fields = ${J(FIELDS)};
$d = save_custom_block_def($pdo, ['name' => 'Carnet MAZAUD', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.pierre}, 'data' => ${J(RAW)}])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true);
$texts = []; foreach ($def['fields'] as $f) { $texts[$f['key']] = champs_plus_text($f, $v[$f['key']] ?? null); }
$loaded = ${blockOf(ID.pierre, '(int) $d[\'id\']')}['entries'][0];
echo json_encode(['id' => $d['id'], 'eid' => $id, 'fields' => $def['fields'], 'v' => $v, 'texts' => $texts, 'types' => custom_field_types(), 'loaded' => $loaded,
    'frac' => [cpf_frac('1/3'), cpf_frac('25 %'), cpf_frac('0,5'), cpf_frac('4/3'), cpf_frac('abc')]], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id; EID = out.eid;
        NEW_TYPES.forEach(k => assert.ok(out.types.includes(k), `${k} est une sorte connue du serveur`));
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.deepStrictEqual([by.note.hist, by.note.comment, by.note.noPrint, by.note.ocrFill, by.note.aiFill], [true, true, true, true, true], 'réglages communs gardés');
        assert.ok(!('hist' in by.dec) && !('comment' in by.dec), 'pas de réglage commun quand il n’est pas coché');
        assert.strictEqual(by.dec.tree, TREE); assert.strictEqual(by.fill.sum, true);
        assert.deepStrictEqual(by.prog.only, ['note', 'plan', 'inh', 'vide', 'badkey']);
        assert.deepStrictEqual([by.day.cxMeteo, by.day.cxJour, by.day.cxLune], [false, true, true]);
        assert.deepStrictEqual([by.anno.people, by.ba.cmp, by.tab.grid, by.tab.foot, by.tab.rowTot, by.arbre.calc], [true, true, true, 'count', true, 'tree3']);
        assert.deepStrictEqual(out.frac, [[1, 3], [1, 4], [1, 2], null, null]);
        const v = out.v;
        assert.deepStrictEqual(v._notes, {note: `Lu dans l’acte ${XS}`}, '💬 seulement pour un champ « commentaire »');
        assert.deepStrictEqual(v._chk, {note: 'ocr'}, '📷 seulement pour un champ OCR ou IA rempli');
        assert.ok(!v._hist, 'un historique envoyé par le navigateur n’est jamais repris');
        assert.deepStrictEqual(v.dec, {path: [1, 0], note: XS}, 'chemin coupé à la conclusion');
        assert.deepStrictEqual(v.fill, {fill: {parrain: 'Jean LACOMBE'}});
        assert.deepStrictEqual(v.ph, {id: ID.noce, f: 'noce-mazaud.png', t: 'Noce MAZAUD', mt: 'image', from: 1895, to: 1905, clues: 'manches gigot'}, 'années remises dans l’ordre');
        assert.deepStrictEqual(v.plan.rooms, [{n: 'la salle', fl: 'rez-de-chaussée', w: 5.5, h: 4, who: 'les parents', note: XS.slice(0, 300)}]);
        assert.deepStrictEqual(v.inh.rows, [{who: 'Jean', p: ID.jean, share: '1/2'}, {who: 'Luc', p: ID.luc, share: '1/4'}, {who: 'Anne', p: 0, share: '1/4'}, {who: 'Trop', p: 0, share: ''}], 'fractions réduites ; plus que 1 refusé ; personne inconnue retirée');
        assert.deepStrictEqual(v.coat, {id: ID.coat, blazon: '', note: 'vu sur une pierre'});
        assert.deepStrictEqual(v.seg, {who: 'un cousin DURAND', rows: [{chr: '7', s: 12.5, e: 48.2, cm: 33.5, snp: 4200}, {chr: 'X', s: 1000000, e: 2000000, cm: 7, snp: ''}]}, 'chromosome 33 refusé');
        assert.deepStrictEqual(v.hg, {line: 'mt', hg: 'H1script', test: 'kit 23', who: 'Marie'});
        assert.deepStrictEqual(v.see, {done: ['geneanet']});
        assert.ok(!('prog' in v), 'avancement : calculé, rien d’enregistré');
        assert.deepStrictEqual([v.day.date, v.day.place.text, v.day.place.lat], ['14 juillet 1890', 'Valombre', null], 'latitude impossible refusée');
        assert.deepStrictEqual(v.anno.zones.map(z => z.p || 0), [ID.pierre, ID.luc, 0], 'chaque zone garde sa personne de l’app');
        assert.deepStrictEqual([v.ba.same, v.ba.diff, v.ba.verdict], [['la boucle du M', 'le trait final'], ['la pente'], 'likely']);
        assert.deepStrictEqual(v.tab.rows, [['armoire', '✓', ''], ['charrue', '✓', '✓']]);
        assert.match(out.texts.dec, /^L’acte est-il signé \? non → Dit-il « ne savoir signer » \? oui ⇒ Il ne savait pas écrire\./);
        assert.strictEqual(out.texts.fill, '… …, …. Parrain : Jean LACOMBE.');
        assert.strictEqual(out.texts.ph, 'Noce MAZAUD — vers 1895–1905 — manches gigot');
        assert.strictEqual(out.texts.plan, 'rez-de-chaussée : la salle (5.5 × 4 m), les parents');
        assert.match(out.texts.ba, /avis : sans doute la même main — ressemblances : la boucle du M, le trait final — différences : la pente/);
        assert.strictEqual(out.texts.hg, 'ADN mitochondrial : H1script (Marie)');
        const L = out.loaded.data, PN = out.loaded.private_notes || {};
        assert.deepStrictEqual(L.coat.c, {title: 'Armes des MAZAUD', blazon: 'D’azur au moulin d’or', motto: 'Toujours moudre'}, 'le blason relu dans Listes → Blasons');
        assert.deepStrictEqual(L.inh.rows.map(r => r.pn || ''), ['Jean MAZAUD', 'Luc VALOMBRE', '', ''], 'héritiers nommés (pas en consultation : tout est montré)');
        assert.deepStrictEqual(L.anno.zones.map(z => z.pn || ''), ['Pierre MAZAUD', 'Luc VALOMBRE', '']);
        assert.ok(!L.seg && PN.seg?.rows?.length === 2 && PN.hg?.hg === 'H1script', 'ADN : à part (private_notes), montré au propriétaire seulement');
    });

    await t('serveur : 🕓 historique (gardé à chaque changement, ↶ Remettre, verrou respecté) ; 🔒 consultation', async () => {
        const out = JSON.parse(php(String.raw`
save_custom_block_entry($pdo, ['id' => ${EID}, 'block_id' => ${DEF}, 'person_id' => ${ID.pierre}, 'data' => ['note' => 'meunier', 'dec' => ['path' => [0]]]]);
save_custom_block_entry($pdo, ['id' => ${EID}, 'block_id' => ${DEF}, 'person_id' => ${ID.pierre}, 'data' => ['note' => 'meunier', 'dec' => ['path' => [1]]]]);
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([${EID}]); $a = json_decode($s->fetchColumn(), true);
$r = cpf_api_post($pdo, 'cpf_hist_restore', ['entry_id' => ${EID}, 'key' => 'note', 'i' => 0]);
$s->execute([${EID}]); $b = json_decode($s->fetchColumn(), true);
$errs = [];
foreach ([['entry_id' => ${EID}, 'key' => 'dec', 'i' => 0], ['entry_id' => ${EID}, 'key' => 'note', 'i' => 9], ['entry_id' => 999999, 'key' => 'note', 'i' => 0]] as $q) { try { cpf_api_post($pdo, 'cpf_hist_restore', $q); $errs[] = 'passé'; } catch (Throwable $e) { $errs[] = $e->getMessage(); } }
echo json_encode(['a' => $a, 'b' => $b, 'r' => $r, 'errs' => $errs], JSON_UNESCAPED_UNICODE);`));
        assert.strictEqual(out.a.note, 'meunier'); assert.deepStrictEqual(out.a._hist.note.map(x => x.v), ['tisserand'], 'l’ancienne valeur gardée (une fois : la même valeur ne se répète pas)');
        assert.ok(!out.a._hist.dec, 'pas d’historique sans le réglage');
        assert.ok(!out.a._notes && !out.a._chk, 'commentaire vidé, « à vérifier » parti avec le nouveau texte non lu');
        assert.strictEqual(out.b.note, 'tisserand'); assert.deepStrictEqual(out.b._hist.note.map(x => x.v), ['meunier'], 'la valeur du moment passe dans l’historique (↶ Annuler = remettre la n° 0)');
        assert.strictEqual(out.r.person_id, ID.pierre);
        assert.match(out.errs[0], /ne garde pas son historique/); assert.match(out.errs[1], /n’existe plus/); assert.match(out.errs[2], /n’existe plus/);
        // un commentaire et une zone de vivant pour la consultation
        php(String.raw`save_custom_block_entry($pdo, ['id' => ${EID}, 'block_id' => ${DEF}, 'person_id' => ${ID.pierre}, 'data' => ${J({...RAW, note: 'tisserand', _hist: undefined})}]);`);
        kioskOn(true);
        try {
            const k = JSON.parse(php(String.raw`$e = ${blockOf(ID.pierre, DEF)}['entries'][0]; $err = ''; try { cpf_api_post($pdo, 'cpf_hist_restore', ['entry_id' => ${EID}, 'key' => 'note', 'i' => 0]); } catch (Throwable $x) { $err = $x->getMessage(); } echo json_encode(['d' => $e['data'], 'err' => $err], JSON_UNESCAPED_UNICODE);`));
            const d = k.d;
            assert.ok(d.seg === null || d.seg === undefined, 'segments ADN : jamais en consultation'); assert.ok(d.hg === null || d.hg === undefined, 'haplogroupe : jamais en consultation');
            assert.ok(!d._hist && !d._notes && !d._chk, 'ni historique, ni commentaires');
            assert.deepStrictEqual(d.anno.zones[1], {x: 50, y: 10, w: 20, h: 30, n: 'Personne vivante', p: 0, hid: 1}, 'la zone d’un vivant : ni son nom, ni son visage');
            assert.deepStrictEqual([d.inh.rows[1].p, d.inh.rows[1].who, d.inh.rows[1].pn], [0, 'Personne vivante', 'Personne vivante'], 'héritier vivant masqué');
            const all = JSON.stringify(d); assert.ok(!/VALOMBRE|Luc|DURAND|H1script/.test(all), 'rien de privé : ' + all.slice(0, 200));
            assert.match(k.err, /consultation/i, 'rien ne s’écrit en consultation');
        } finally { kioskOn(false); }
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('decision') && window.LCNDA_FIELDS?.get('beforeafter') && window.LCNDA_FIELDS?.get('auto') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog && window.LCNDA_PICKER && window.LCNDA_EXT?.bpp?.fxfTree, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(600); };
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async (q = p) => { if (q === p) await closeDialogs(); await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(q); await sleep(500); };
        const D = 'dialog[open] form', fx = k => `${D} [data-fx="${k}"]`;
        const entryRow = () => JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries WHERE id=${EID}')->fetchColumn();`));

        await t('registre : les sortes nouvelles dans la palette ; les réglages en plus (communs et des sortes existantes) dans l’éditeur', async () => {
            const r = await p.evaluate(() => Object.fromEntries(window.LCNDA_FIELDS.all().map(d => [d.type, d.cat])));
            assert.deepStrictEqual(NEW_TYPES.map(k => r[k]), ['text', 'text', 'media', 'places', 'dates', 'media', 'people', 'people', 'people', 'graph', 'dates']);
            assert.ok(!r.groupphoto && !r.signcmp && !r.checkgrid && !r.minitree && !r.minitimeline && !r.weather && !r.moon, 'pas de sorte en double : ce sont des réglages');
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.bpp.CALCS.some(c => c[0] === 'tree3')), '🌳 mini-arbre dans « Calculé par l’app »');
            await openEditor(DEF);
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-be-add="${k}"]`), `palette : ${k}`);
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            for (const k of ['hist', 'comment', 'noPrint', 'ocrFill', 'aiFill']) assert.ok(await p.$eval(`${row('Métier noté')} [data-be="${k}"]`, e => e.checked), `réglage commun ${k}`);
            assert.ok(await p.$(`${row('Savait-il écrire ?')} [data-be="hist"]`) && !await p.$(`${row('Savait-il écrire ?')} [data-be="ocrFill"]`), 'OCR / IA : seulement pour un texte');
            assert.ok(!await p.$(`${row('Avancement')} [data-be="hist"]`), 'pas d’historique pour un champ calculé');
            assert.ok(await p.$eval(`${row('Photo de groupe')} [data-be="people"]`, e => e.checked) && await p.$eval(`${row('Deux signatures')} [data-be="cmp"]`, e => e.checked));
            assert.ok(await p.$eval(`${row('Inventaire')} [data-be="grid"]`, e => e.checked)); assert.strictEqual(await p.$eval(`${row('Inventaire')} [data-be="foot"]`, e => e.value), 'count');
            assert.ok(!await p.$eval(`${row('Le jour du mariage')} [data-be="cxMeteo"]`, e => e.checked) && await p.$eval(`${row('Le jour du mariage')} [data-be="cxLune"]`, e => e.checked));
            for (const k of NEW_TYPES) { await p.click(`#workspace [data-be-add="${k}"]`); await sleep(80); }
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('la fiche : chaque sorte affichée (arbre, trous, photo, plan, parts, blason, ADN, avancement, ce jour-là, vignettes, écritures, grille, mini-arbre)', async () => {
            await openFiche(); const c = card();
            await p.waitForFunction(s => document.querySelector(s)?.querySelector('.h-fxf-tree .h-fxf-p') && /éclairée à/.test(document.querySelector(s).textContent), c, {timeout: 15000})
                .catch(async e => { console.log('  [card] ' + (await p.$eval(c, x => x.innerText)).slice(0, 3000)); throw e; });
            const txt = await p.textContent(c);
            assert.match(txt, /⇒ Il ne savait pas écrire\./); assert.match(txt, /Pierre MAZAUD, laboureur\. Parrain : Jean LACOMBE\./, 'trous remplis d’après la fiche et à la main');
            assert.match(txt, /Métier noté : tisserand/, '75 : le résumé des autres champs');
            assert.match(txt, /Vers 1895–1905/); assert.match(txt, /la salle/); assert.match(txt, /Le total fait 1\/1|✓ Le total des parts fait bien 1\./);
            assert.match(txt, /Armes des MAZAUD/); assert.match(txt, /D’azur au moulin d’or/);
            assert.match(txt, /2 segments, 40,5 cM en tout/); assert.match(txt, /H1script/);
            assert.match(txt, /Fête nationale \(depuis 1880\)/, 'jour férié calculé'); assert.ok(!/La météo/.test(txt), 'la météo décochée n’est pas montrée');
            assert.match(txt, /Il faut un lieu placé sur la carte|pas installée/, 'population : dit clairement ce qui manque');
            assert.deepStrictEqual(await p.$$eval(`${c} .h-fxf-vign li`, x => x.map(e => e.textContent.trim())), ['1. Pierre MAZAUD', '2. Luc VALOMBRE', '3. inconnu'], 'vignettes nommées');
            assert.strictEqual(await p.$$eval(`${c} .h-fxf-cmp figure`, x => x.length), 2); assert.match(txt, /Avis : sans doute la même main/);
            assert.deepStrictEqual(await p.$$eval(`${c} .h-fxf-tg tbody tr`, x => x.map(r => [...r.cells].map(td => td.textContent.trim()).join(' | '))), ['armoire | ☑ coché | ☐ pas coché | 1', 'charrue | ☑ coché | ☑ coché | 2']);
            assert.match(await p.textContent(`${c} .h-fxf-tg tfoot`), /2\s*1/, 'ligne du bas : nombre de cases cochées');
            assert.match(await p.textContent(`${c} .h-fxf-meter + span`), /75 % — 3 champs remplis sur 4/, 'avancement sur les champs choisis');
            assert.deepStrictEqual(await p.$$eval(`${c} .h-fxf-tree .h-fxf-p`, x => x.map(e => e.textContent.trim())).then(a => a.filter(s => /MAZAUD|LACOMBE/.test(s))), ['Jean MAZAUD', 'Marie LACOMBE', 'Pierre MAZAUD'], '🌳 mini-arbre');
            assert.match(txt, /💬 Lu dans l’acte <img src=x/, '💬 le commentaire, en texte');
            assert.ok(await p.$(`${c} .h-fxf-noprint`), '🖨 marqué pour l’impression');
            assert.ok(await p.$eval(`${c} .h-fxf-flag`, e => /📷 à vérifier/.test(e.textContent)));
            const r = await p.evaluate(s => { const e = document.querySelector(s); return {xss: window.__xss, scripts: e.querySelectorAll('script').length, on: [...e.querySelectorAll('*')].filter(x => [...x.attributes].some(a => /^on/i.test(a.name))).length}; }, c);
            assert.deepStrictEqual([r.xss, r.scripts, r.on], [undefined, 0, 0], 'XSS : rien ne s’exécute');
            await p.emulateMedia({media: 'print'});
            assert.ok(await p.$eval(`${c} .h-fxf-noprint`, e => getComputedStyle(e.closest('.data-row')).display === 'none'), 'masqué à l’impression');
            await p.emulateMedia({media: 'screen'});
            const tx = await p.evaluate(() => { const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet MAZAUD'), e = b.entries[0]; return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})])); });
            assert.match(tx.fill, /^Pierre MAZAUD, laboureur\. Parrain : Jean LACOMBE\.\n/); assert.match(tx.tab, /Objet \| Pierre \| Jean/); assert.strictEqual(tx.prog, '75 %');
        });

        await t('« Remplir » : arbre pas à pas, trous, pièces, parts (total vérifié), ADN, grille à cocher, 📷 OCR, 💬 ; ↶ Annuler ; enregistré', async () => {
            php(String.raw`$pdo->exec('DELETE FROM custom_block_entries');`);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.__ocr = A.loadOcrEngine; A.loadOcrEngine = async () => ({recognize: async () => ({data: {text: 'Laboureur  à\nValombre'}})}); });
            await openFiche();
            await p.click(`${card()} [data-h-cb-edit="0"]`); await p.waitForSelector(`${fx('dec')} [data-fxf-dans]`, {timeout: 10000});
            // 72 : non → oui, puis ↶ revenir à la 1re question, puis non → non
            await p.click(`${fx('dec')} [data-fxf-dans="1"]`); await p.click(`${fx('dec')} [data-fxf-dans="0"]`);
            assert.match(await p.textContent(`${fx('dec')} .h-fxf-end`), /Il ne savait pas écrire/);
            await p.click(`${fx('dec')} [data-fxf-dback="0"]`); assert.ok(!await p.$(`${fx('dec')} .h-fxf-end`));
            await toastUndo('Retour à une question'); assert.match(await p.textContent(`${fx('dec')} .h-fxf-end`), /Il ne savait pas écrire/, '↶ Annuler');
            await p.click(`${fx('dec')} [data-fxf-dback="1"]`); await p.click(`${fx('dec')} [data-fxf-dans="1"]`);
            // 76 : la fiche remplit {prénom} {nom} {métier} ; {parrain} à écrire
            assert.match(await p.textContent(`${fx('fill')} [data-fxf-fprev]`), /Pierre MAZAUD, laboureur\. Parrain : …/);
            await p.fill(`${fx('fill')} [data-fxf-hole="parrain"]`, 'Jean LACOMBE');
            // 81
            await p.fill(`${fx('plan')} [data-fxf-r="n"]`, 'la salle'); await p.fill(`${fx('plan')} [data-fxf-r="w"]`, '6');  await p.fill(`${fx('plan')} [data-fxf-r="h"]`, '4');
            await p.click(`${fx('plan')} [data-fxf-radd]`); await p.fill(`${fx('plan')} [data-fxf-room]:nth-child(2) [data-fxf-r="n"]`, 'le grenier');
            await p.click(`${fx('plan')} [data-fxf-room]:nth-child(2) [data-fxf-rdel]`); assert.strictEqual(await p.$$eval(`${fx('plan')} [data-fxf-room]`, x => x.length), 1);
            await toastUndo('Pièce retirée'); assert.strictEqual(await p.$$eval(`${fx('plan')} [data-fxf-room]`, x => x.length), 2, '↶ Annuler');
            // 95 : 1/2 + 1/3 → il manque 1/6 ; puis 1/2 + 1/2 → ✓
            await p.fill(`${fx('inh')} [data-fxf-hw]`, 'Jean MAZAUD'); await p.fill(`${fx('inh')} [data-fxf-hs]`, '1/2');
            await p.click(`${fx('inh')} [data-fxf-hadd]`); await p.fill(`${fx('inh')} [data-fxf-heir]:nth-child(2) [data-fxf-hw]`, 'Anne DURAND'); await p.fill(`${fx('inh')} [data-fxf-heir]:nth-child(2) [data-fxf-hs]`, '1/3');
            await p.waitForFunction(s => /il manque 1\/6/.test(document.querySelector(s)?.textContent || ''), `${fx('inh')} [data-fxf-htot]`, {timeout: 5000});
            await p.fill(`${fx('inh')} [data-fxf-heir]:nth-child(2) [data-fxf-hs]`, '50 %');
            await p.waitForFunction(s => /fait bien 1/.test(document.querySelector(s)?.textContent || ''), `${fx('inh')} [data-fxf-htot]`, {timeout: 5000});
            // 112
            await p.selectOption(`${fx('hg')} [name="f_hg_line"]`, 'y'); await p.fill(`${fx('hg')} [name="f_hg"]`, 'R-M269');
            // 134 : une case cochée
            await p.fill(`${fx('tab')} tbody tr:nth-child(1) [data-fx-td]`, 'armoire');
            assert.strictEqual(await p.$$eval(`${fx('tab')} tbody tr:nth-child(1) input[type=checkbox][data-fxf-tick]`, x => x.length), 2, 'deux cases : Pierre, Jean');
            await p.$$eval(`${fx('tab')} tbody tr:nth-child(1) input[type=checkbox][data-fxf-tick]`, x => x[1].click());
            await p.waitForFunction(s => /Nombre|1/.test(document.querySelector(s)?.textContent || ''), `${fx('tab')} [data-fxf-tcalc]`, {timeout: 5000});
            // 87 : 📷 lire une image, ↶ Annuler, relire ; 90 : 💬
            await p.setInputFiles(`${fx('note')} [data-fxf-ocr]`, {name: 'acte.png', mimeType: 'image/png', buffer: png(20, 20)});
            await p.waitForFunction(s => document.querySelector(s)?.value === 'Laboureur à Valombre', `${fx('note')} [name="f_note"]`, {timeout: 5000});
            assert.match(await p.textContent(`${fx('note')} [data-fxf-chkmsg]`), /à vérifier/);
            await toastUndo('Texte lu'); assert.strictEqual(await p.$eval(`${fx('note')} [name="f_note"]`, e => e.value), '', '↶ Annuler');
            await p.setInputFiles(`${fx('note')} [data-fxf-ocr]`, {name: 'acte.png', mimeType: 'image/png', buffer: png(20, 20)});
            await p.waitForFunction(s => document.querySelector(s)?.value === 'Laboureur à Valombre', `${fx('note')} [name="f_note"]`, {timeout: 5000});
            await p.click(`${fx('note')} .h-fxf-tools summary`); await p.fill(`${fx('note')} [data-fxf-note]`, 'D’après l’acte de mariage');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            await p.waitForFunction(s => /R-M269/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 15000})
                .catch(async e => { console.log('  [card2] ' + (await p.$eval(card(), x => x.innerText)).slice(0, 2000)); throw e; });
            assert.ok(await p.$eval(card(), e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }), 'après l’enregistrement, le bloc touché est toujours à l’écran');
            const s = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            EID = Number(php(String.raw`echo $pdo->query('SELECT max(id) FROM custom_block_entries')->fetchColumn();`));
            assert.deepStrictEqual(s.dec.path, [1, 1]); assert.deepStrictEqual(s.fill, {fill: {parrain: 'Jean LACOMBE'}});
            assert.deepStrictEqual(s.plan.rooms.map(r => [r.n, r.w, r.h]), [['la salle', 6, 4], ['le grenier', '', '']]);
            assert.deepStrictEqual(s.inh.rows.map(r => [r.who, r.share]), [['Jean MAZAUD', '1/2'], ['Anne DURAND', '1/2']]);
            assert.deepStrictEqual(s.hg, {line: 'y', hg: 'R-M269', test: '', who: ''});
            assert.deepStrictEqual(s.tab.rows[0], ['armoire', '', '✓']);
            assert.deepStrictEqual([s.note, s._chk, s._notes], ['Laboureur à Valombre', {note: 'ocr'}, {note: 'D’après l’acte de mariage'}]);
            assert.match(await p.textContent(card()), /⇒ Regarde l’original\./);
        });

        await t('🕓 historique : nouvelle valeur, 🕓 sur la fiche, « ↶ Remettre », puis ↶ Annuler', async () => {
            await p.click(`${card()} [data-h-cb-edit="${EID}"]`); await p.waitForSelector(`${fx('note')} [name="f_note"]`, {timeout: 10000});
            await p.fill(`${fx('note')} [name="f_note"]`, 'meunier');
            await p.click(`${fx('note')} [data-fxf-ok]`); // ✔ Vérifié : le 📷 s'en va
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            await p.waitForSelector(`${card()} [data-fxf-histbtn="note"]`, {timeout: 15000});
            assert.ok(!entryRow()._chk, '✔ Vérifié');
            await p.click(`${card()} [data-fxf-histbtn="note"]`); await p.waitForSelector('dialog[open] [data-fxf-restore="0"]');
            assert.match(await p.textContent('dialog[open]'), /Maintenant : meunier[\s\S]*Laboureur à Valombre/);
            await p.click('dialog[open] [data-fxf-restore="0"]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] [data-fxf-restore]'), null, {timeout: 10000});
            await sleep(800); assert.strictEqual(entryRow().note, 'Laboureur à Valombre', 'remise');
            await toastUndo('Ancienne valeur remise'); await sleep(600);
            const e = entryRow(); assert.strictEqual(e.note, 'meunier', '↶ Annuler'); assert.deepStrictEqual(e._hist.note.map(x => x.v), ['Laboureur à Valombre']);
        });

        await t('consultation (kiosque) : lecture seule, ADN absent, vivants masqués, ni 🕓 ni 💬 ni sources à consulter', async () => {
            php(String.raw`save_custom_block_entry($pdo, ['id' => ${EID}, 'block_id' => ${DEF}, 'person_id' => ${ID.pierre}, 'data' => ${J({...RAW, note: 'meunier', seg: RAW.seg})}]);`);
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q); await openFiche(q);
                await q.waitForFunction(s => /Il ne savait pas écrire/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 15000});
                const all = await q.$eval(card(), e => e.outerHTML) + JSON.stringify(await q.evaluate(() => window.LCNDA_APP.state.currentPerson.heritage));
                { const m = /VALOMBRE|Lu dans l’acte|DURAND|H1script|cM en tout/.exec(all); assert.ok(!m, 'rien de privé dans la page — ' + (m ? all.slice(Math.max(0, m.index - 200), m.index + 80) : '')); }
                assert.deepStrictEqual(await q.$$eval(`${card()} .h-fxf-vign li`, x => x.map(e => e.textContent.trim())), ['1. Pierre MAZAUD', '2. Personne vivante', '3. inconnu']);
                assert.ok(await q.$(`${card()} .h-fxf-vign li:nth-child(2) .h-fxf-crop.is-hid`), 'pas son visage');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} textarea, ${card()} [data-fxf-histbtn], ${card()} [data-fxf-see]`), 'rien à remplir');
                await c2.close();
            } finally { kioskOn(false); }
        });

        await t('390 px, clair et sombre : l’éditeur, « Remplir » et la fiche ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; } }, theme);
                const over = sel => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, datalist, .h-fx-tscroll, .h-fxf-scroll'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace [data-fxf-common]').forEach(d => { d.open = true; })); await sleep(200);
                let o = await over('#workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card()); await sleep(1200);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="${EID}"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="dec"]'); await sleep(800);
                o = await over('dialog[open] *'); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} « Remplir » : ${JSON.stringify(o)}`);
                if (theme === 'dark') assert.strictEqual(await q.evaluate(() => document.documentElement.dataset.theme), 'dark');
                await c2.close();
            }
        });

        await t('aucune erreur JavaScript, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTous les essais passent.');
    process.exit(fails ? 1 : 0);
})();
