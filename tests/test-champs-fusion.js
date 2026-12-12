#!/usr/bin/env node
/* 🧩 Éditeur de blocs : FUSION DES DOUBLONS (champs-plus-3). Une seule sorte par famille dans la palette ; les autres deviennent un réglage
 *  de celle-ci (heritage-champs-registre.js : FAMILIES, variantHtml, switchType) ; elles restent déclarées, jamais perdues.
 *   ☑️ Oui / non (+ 3e réponse « je ne sais pas » = ❔ yesno) · 📋 Liste de choix (+ plusieurs réponses = ✅ multi) · 👤 Personne(s)
 *   (+ plusieurs avec un rôle = 👥 people) · 📄 Texte long (+ mise en forme = 🅰️ richtext) · 📍 Lieu (+ date = 📌 placedate) · 📅 Date
 *   (sorte : années ou siècle = 📆 years, autre calendrier = 📜 caldate) · 🖼️ Médias et fichiers (comment : 📄 file, 🖼 mediapick, 🎙 voice)
 *   · 🔗 Lien internet (réglages « Site » et « Adresse avec l'identifiant »).
 *  1. Serveur : un bloc ancien rempli avec chaque sorte fusionnée → valeurs, texte simple (export), trésor, recueils ; réglages du lien.
 *  2. Navigateur : la palette sans doublon (🔍 trouve la tête : « voix », « brumaire ») ; le rangement enregistré qui nommait une sorte
 *     fusionnée ; le bloc ancien s'affiche, se remplit (rien ne change en réenregistrant), s'imprime et donne le même texte ; ses réglages
 *     de famille sont verrouillés (déjà rempli) et l'enregistrer ne change aucune sorte ; un bloc neuf fait avec tête + réglage donne les
 *     mêmes sortes et le même affichage ; le 🔁 Groupe ; 390 px clair et sombre sans débordement ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-fusion.js */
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

function png(w, h) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const raw = Buffer.alloc((w * 3 + 1) * h); for (let i = 0; i < raw.length; i++) raw[i] = i % (w * 3 + 1) ? 150 : 0;
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

/** le bloc ancien : chaque sorte fusionnée (et sa tête), tel qu'il était enregistré avant la fusion */
const OLD = [
    {key: 'nsp', type: 'yesno', label: 'Baptisé'}, {key: 'coche', type: 'checkbox', label: 'Signé'},
    {key: 'metiers', type: 'multi', label: 'Métiers', options: ['meunier', 'laboureur', 'tisserand']}, {key: 'un', type: 'select', label: 'Métier principal', options: ['meunier', 'laboureur']},
    {key: 'temoins', type: 'people', label: 'Témoins', options: ['témoin', 'parrain']}, {key: 'qui', type: 'person', label: 'Marraine'},
    {key: 'recit', type: 'richtext', label: 'Récit'}, {key: 'simple', type: 'longtext', label: 'Souvenirs'},
    {key: 'ou', type: 'placedate', label: 'Où et quand'}, {key: 'lieu', type: 'place', label: 'Lieu'},
    {key: 'epoque', type: 'years', label: 'Époque'}, {key: 'rep', type: 'caldate', label: 'Date républicaine', cal: 'republican'}, {key: 'quand', type: 'date', label: 'Date'},
    {key: 'album', type: 'mediapick', label: 'Album', only: 'image'}, {key: 'contrat', type: 'file', label: 'Contrat', only: 'pdf'}, {key: 'voix', type: 'voice', label: 'Souvenir raconté'},
    {key: 'photos', type: 'media', label: 'Photos', accept: 'image'}, {key: 'lien', type: 'url', label: 'Lien'},
];
const MERGED = ['yesno', 'multi', 'people', 'richtext', 'placedate', 'years', 'caldate', 'mediapick', 'file', 'voice'];
const HEADS = ['checkbox', 'select', 'person', 'longtext', 'place', 'date', 'media'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fusion-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'acte-valombre.png'), png(60, 40));
    fs.writeFileSync(path.join(tmp, 'media', 'chanson-durand.ogg'), Buffer.from('OggS fausse chanson'));
    fs.writeFileSync(path.join(tmp, 'media', 'contrat-lacombe.pdf'), PDF);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jeanne','LACOMBE','female','deceased')"); $ids['jeanne'] = (int) $pdo->lastInsertId();
$m = $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?,?,?,?)');
$m->execute(['Acte de baptême VALOMBRE', 'image', 'acte-valombre.png', 'acte-valombre.png']); $ids['img'] = (int) $pdo->lastInsertId();
$m->execute(['Chanson DURAND', 'audio', 'chanson-durand.ogg', '']); $ids['audio'] = (int) $pdo->lastInsertId();
$m->execute(['Contrat LACOMBE', 'pdf', 'contrat-lacombe.pdf', '']); $ids['pdf'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    /** les valeurs du bloc ancien (mêmes clés que OLD) */
    const RAW = {nsp: 'nsp', coche: 1, metiers: ['meunier', 'tisserand'], un: 'laboureur', temoins: [{id: ID.jeanne, role: 'témoin', p: true}, {txt: 'Jean DURAND', role: 'parrain'}], qui: ID.jeanne,
        recit: '<p><b>Pierre</b> MAZAUD, <i>meunier</i></p>', simple: 'Né au moulin.\nMort à VALOMBRE.', ou: {place: 'Tulle', lat: 45.267, lon: 1.77, date: '12 mai 1885'}, lieu: {text: 'Brive', lat: 45.15, lon: 1.53},
        epoque: {from: 1750, to: 1780, cent: ''}, rep: {cal: 'republican', text: '12 brumaire an III', greg: '1794-11-02'}, quand: 'vers 1750',
        album: {id: ID.img}, contrat: {id: ID.pdf}, voix: {id: ID.audio, dur: 12}, lien: 'https://archives.example.org/valombre'};
    /** le texte simple attendu de chaque champ (impression, export, recherche, blocs de la fiche dans une enquête) : celui d'avant la fusion */
    const TEXT = {nsp: 'Je ne sais pas', coche: 'oui', metiers: 'meunier, tisserand', un: 'laboureur', temoins: /^Jeanne LACOMBE.*, témoin ; Jean DURAND, parrain$/, qui: 'Jeanne LACOMBE',
        recit: 'Pierre MAZAUD, meunier', simple: 'Né au moulin.\nMort à VALOMBRE.', ou: 'à Tulle, 12 mai 1885', lieu: 'Brive', epoque: '1750–1780',
        rep: '12 brumaire an III (calendrier républicain) = 2 novembre 1794', quand: 'vers 1750', album: 'Acte de baptême VALOMBRE', contrat: 'Contrat LACOMBE', voix: /Chanson DURAND/, photos: '', lien: 'https://archives.example.org/valombre'};
    const textOk = (got, k) => { const w = TEXT[k]; if (w instanceof RegExp) assert.match(got, w, k); else assert.strictEqual(got, w, k); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0, STORED = null;
    await t('serveur : le bloc ancien (chaque sorte fusionnée) est gardé tel quel : sortes, valeurs, texte simple, trésor, recueils', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify(OLD)}
J, true);
$raw = json_decode(<<<'J'
${JSON.stringify(RAW)}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Ancien carnet VALOMBRE', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.pierre}, 'data' => $raw])['id'];
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true);
$texts = []; foreach ($def['fields'] as $f) { if (champs_plus_def($f['type'])) { $texts[$f['key']] = champs_plus_text($f, champs_plus_load($pdo, $f, $v[$f['key']] ?? null)); } }
$recueil = json_encode(recueil_media_targets($pdo, 'person', '${ID.pierre}'), JSON_UNESCAPED_UNICODE);
// 🔗 Lien internet : « Site » et « Adresse avec l'identifiant » gardés s'ils servent (un modèle sans {id} ou en javascript: refusé)
$u = custom_fields_clean([['key' => 'a', 'type' => 'url', 'label' => 'A', 'site' => 'Archives VALOMBRE', 'idUrl' => 'https://archives.example.org/fiche/{id}'], ['key' => 'b', 'type' => 'url', 'label' => 'B', 'idUrl' => 'javascript:alert({id})'], ['key' => 'c', 'type' => 'url', 'label' => 'C', 'idUrl' => 'https://x.example.org/'], ['key' => 'd', 'type' => 'url', 'label' => 'D']]);
$g = champs_plus_group_subs([['key' => 's1', 'type' => 'url', 'label' => 'S', 'site' => 'Archives', 'idUrl' => 'https://archives.example.org/{id}']]);
echo json_encode(['id' => $d['id'], 'entry' => $id, 'types' => array_column($def['fields'], 'type'), 'count' => $def['entry_count'], 'v' => $v, 'texts' => $texts, 'recueil' => $recueil, 'u' => $u, 'g' => $g, 'all' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id; STORED = out.v;
        assert.deepStrictEqual(out.types, OLD.map(f => f.type), 'aucune sorte retirée ni changée');
        MERGED.forEach(k => assert.ok(out.all.includes(k), `${k} : toujours une sorte connue du serveur`));
        assert.strictEqual(out.count, 1);
        const v = out.v;
        assert.strictEqual(v.nsp, 'nsp'); assert.strictEqual(v.coche, 1); assert.deepStrictEqual(v.metiers, ['meunier', 'tisserand']); assert.strictEqual(v.un, 'laboureur');
        assert.deepStrictEqual(v.temoins, [{id: ID.jeanne, role: 'témoin', p: true}, {txt: 'Jean DURAND', role: 'parrain', p: false}]); assert.strictEqual(v.qui, ID.jeanne);
        assert.match(v.recit, /<b>Pierre<\/b>/); assert.strictEqual(v.simple, RAW.simple); assert.strictEqual(v.ou.place, 'Tulle'); assert.strictEqual(v.ou.date, '12 mai 1885'); assert.strictEqual(v.lieu.text, 'Brive');
        assert.deepStrictEqual(v.epoque, {from: 1750, to: 1780, cent: ''}); assert.deepStrictEqual(v.rep, RAW.rep); assert.strictEqual(v.quand, 'vers 1750');
        assert.strictEqual(v.album.id, ID.img); assert.strictEqual(v.contrat.id, ID.pdf); assert.strictEqual(v.voix.id, ID.audio); assert.strictEqual(v.lien, RAW.lien);
        // le texte simple du serveur (champs_plus_text : export, recherche) : celui de chaque sorte, sans rien perdre
        const ST = out.texts;
        assert.strictEqual(ST.nsp, 'nsp'); assert.strictEqual(ST.metiers, 'meunier, tisserand'); assert.match(ST.temoins, /Jeanne LACOMBE[\s\S]*Jean DURAND/);
        assert.match(ST.ou, /Tulle.*12 mai 1885/); assert.match(ST.epoque, /1750.*1780/); assert.match(ST.rep, /12 brumaire an III/);
        assert.strictEqual(ST.album, 'Acte de baptême VALOMBRE'); assert.strictEqual(ST.contrat, 'Contrat LACOMBE'); assert.match(ST.voix, /Chanson DURAND/);
        assert.strictEqual(out.texts.recit.replace(/\s+/g, ' ').trim(), 'Pierre MAZAUD, meunier', 'texte du récit mis en forme (export)');
        // 🔗 réglages du lien
        const by = Object.fromEntries(out.u.map(f => [f.key, f]));
        assert.strictEqual(by.a.site, 'Archives VALOMBRE'); assert.strictEqual(by.a.idUrl, 'https://archives.example.org/fiche/{id}');
        assert.ok(!('idUrl' in by.b) && !('idUrl' in by.c) && !('site' in by.d) && !('idUrl' in by.d), 'un modèle sans {id} ou en javascript: refusé ; rien rangé s’il ne sert pas');
        assert.strictEqual(out.g[0].idUrl, 'https://archives.example.org/{id}', 'aussi dans un 🔁 Groupe');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.switchType && window.LCNDA_FIELDS?.get('voice') && window.LCNDA_FIELDS?.get('group') && window.LCNDA_FIELDS?.get('auto') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base, {timeout: 90000}); await ready(p);
        const api = (x, q = {}, o = undefined) => p.evaluate(([y, z, w]) => window.LCNDA_APP.api(y, z, w).catch(e => ({error: e.message})), [x, q, o]);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new], #workspace [data-be-cancel]', {timeout: 20000});
            if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000}); } // (l'éditeur resté ouvert : on revient à la liste)
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = id => `#workspace section[data-cb-def="${id}"]`;
        const shown = async id => { await p.waitForSelector(card(id), {timeout: 20000}); await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(id), {timeout: 15000}); };
        const openFiche = async (id = DEF) => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(id); await sleep(400); };
        const visible = () => p.$$eval('#workspace [data-be-add]', x => x.filter(e => e.offsetParent !== null).map(e => e.dataset.beAdd));
        const stored = id => JSON.parse(php(`echo $pdo->query('SELECT data_json FROM custom_block_entries WHERE block_id=${Number(id)} ORDER BY id LIMIT 1')->fetchColumn();`));
        const blockText = id => p.evaluate(n => { const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => Number(x.id) === n), e = b.entries[0];
            return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})])); }, Number(id));

        await t('palette : plus aucun doublon (les sortes fusionnées restent déclarées) ; les têtes et leurs nouveaux noms ; 🔍 trouve la tête', async () => {
            await p.evaluate(() => localStorage.removeItem('genealogie-champs-rangement'));
            const reg = await p.evaluate(m => { const F = window.LCNDA_FIELDS; return {has: m.map(k => F.has(k)), off: m.map(k => F.offPalette(F.get(k))), heads: m.map(k => F.headOf(k)), inArr: F.arrange().flatMap(c => c.types.map(x => x.def.type))}; }, MERGED);
            assert.ok(reg.has.every(Boolean), 'toujours déclarées'); assert.ok(reg.off.every(Boolean), 'hors de la palette');
            assert.deepStrictEqual(reg.heads, ['checkbox', 'select', 'person', 'longtext', 'place', 'date', 'date', 'media', 'media', 'media']);
            MERGED.forEach(k => assert.ok(!reg.inArr.includes(k), `${k} : pas dans le rangement`));
            await openEditor(DEF);
            for (const k of MERGED) assert.ok(!await p.$(`#workspace [data-fp] [data-be-add="${k}"]`), `palette : plus de ${k}`);
            for (const k of [...HEADS, 'url']) assert.ok(await p.$(`#workspace [data-fp] [data-be-add="${k}"]`), `palette : ${k}`);
            const lab = k => p.$eval(`#workspace [data-fp] [data-be-add="${k}"]`, e => e.textContent.trim());
            assert.match(await lab('checkbox'), /Oui \/ non/); assert.match(await lab('person'), /Personne\(s\)/); assert.match(await lab('media'), /Médias et fichiers/); assert.match(await lab('select'), /Liste de choix/);
            const all = await p.$$eval('#workspace [data-fp] [data-be-add]', x => x.map(e => e.textContent.trim()));
            assert.strictEqual(new Set(all).size, all.length, 'aucun nom en double');
            for (const [q, head] of [['voix', 'media'], ['micro', 'media'], ['tableur', 'media'], ['brumaire', 'date'], ['julien', 'date'], ['siècle', 'date'], ['plusieurs réponses', 'select'], ['je ne sais pas', 'checkbox'], ['mis en forme', 'longtext'], ['rôle', 'person'], ['identifiant', 'url']]) {
                await p.fill('#workspace [data-fp-q]', q); await sleep(80);
                const vis = await visible(); assert.ok(vis.includes(head), `🔍 « ${q} » → ${head} (${vis.join(',')})`); assert.ok(!vis.some(k => MERGED.includes(k)), `🔍 « ${q} » : aucune sorte fusionnée`);
            }
            await p.fill('#workspace [data-fp-q]', '');
        });

        await t('rangement enregistré qui nommait des sortes fusionnées : la tête prend leur place, reste visible, ⚙ Ranger s’ouvre', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-champs-rangement', JSON.stringify({own: [{id: 'u_mine', name: 'Mes champs', icon: '📁'}], hide: ['checkbox', 'richtext'], at: {voice: 'u_mine', yesno: 'u_mine', stars: 'u_mine'}, order: {u_mine: ['voice', 'yesno', 'stars']}})));
            await openEditor(DEF);
            assert.deepStrictEqual(await p.$$eval('#workspace [data-fp-cat="u_mine"] [data-be-add]', x => x.map(e => e.dataset.beAdd)), ['media', 'checkbox', 'stars'], 'Médias et fichiers et Oui / non à la place du micro et de « je ne sais pas »');
            assert.ok(await p.$eval('#workspace [data-fp] [data-be-add="checkbox"]', e => !e.classList.contains('is-fp-hidden')), 'Oui / non visible (« je ne sais pas » l’était)');
            assert.ok(await p.$('#workspace [data-fp] [data-be-add="longtext"]'), 'Texte long visible');
            await p.click('#workspace [data-fp-ranger]'); await p.waitForSelector('dialog[open] [data-fr-list]');
            const types = await p.$$eval('dialog[open] [data-fr-type]', x => x.map(e => e.dataset.frType));
            assert.ok(!types.some(k => MERGED.includes(k)), '⚙ Ranger : aucune sorte fusionnée');
            await p.click('dialog[open] [data-fr-thide="checkbox"]'); await sleep(200); // masquer la tête ensuite : retenu (le passage n'est fait qu'une fois)
            await closeDialogs(); await openEditor(DEF);
            assert.ok(!await p.$('#workspace [data-fp] [data-be-add="checkbox"]'), 'la tête masquée exprès reste masquée');
            const st = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-rangement')));
            assert.strictEqual(st.fus, 1); assert.ok(!st.hide.includes('yesno') && !st.hide.includes('richtext') && !('voice' in st.at), 'les sortes fusionnées ne sont plus nommées');
            await p.evaluate(() => localStorage.removeItem('genealogie-champs-rangement'));
        });

        await t('fiche : le bloc ancien montre chaque valeur comme avant ; texte simple (impression, export, recherche, enquêtes) inchangé', async () => {
            await openFiche();
            const txt = await p.textContent(card(DEF));
            for (const re of [/❔ Je ne sais pas/, /✅ oui/, /meunier/, /tisserand/, /laboureur/, /Jeanne LACOMBE/, /témoin/, /Jean DURAND/, /parrain/, /Tulle/, /12 mai 1885/, /Brive/, /1750–1780/,
                /12 brumaire an III/, /2 novembre 1794/, /vers 1750/, /Contrat LACOMBE|contrat-lacombe/, /archives\.example\.org\/valombre/]) assert.match(txt, re);
            assert.ok(await p.$(`${card(DEF)} .h-fx-rich b`), 'le récit mis en forme (gras)');
            assert.ok(await p.$(`${card(DEF)} img[src*="acte-valombre"]`), 'le média de l’app (image)');
            assert.ok(await p.$(`${card(DEF)} audio, ${card(DEF)} [src*="chanson-durand"], ${card(DEF)} [href*="chanson-durand"]`), 'la voix (son)');
            assert.ok(await p.$(`${card(DEF)} a[href="https://archives.example.org/valombre"]`), 'le lien');
            const text = await blockText(DEF);
            Object.keys(TEXT).forEach(k => textOk(text[k], k));
            // ✨ blocs de la fiche dans une enquête / une fiche (heritage-blocs-enquetes-2.js : FX.text pour les sortes du registre)
            const enq = await p.evaluate(n => { const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => Number(x.id) === n), e = b.entries[0];
                return b.fields.filter(f => F.get(f.type) && !F.get(f.type).builtin).map(f => [f.key, F.condOk(f, e.data, b.fields) ? F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields}) : '']); }, DEF);
            enq.forEach(([k, s]) => textOk(s, k));
            // ✨ trésor « Mes blocs » (tresor_mes_bloc, par l'API) : chaque ligne avec ses valeurs
            const tr = await api('tresors_mes', {bloc: DEF, person_id: ID.pierre});
            assert.ok(tr.bloc && tr.bloc.entries.length === 1, 'trésor : le bloc et sa ligne ' + JSON.stringify(tr).slice(0, 300));
            const row = tr.bloc.entries[0];
            assert.strictEqual(row.un, 'laboureur'); assert.strictEqual(row.qui, 'Jeanne LACOMBE'); assert.strictEqual(row.quand, 'vers 1750'); assert.strictEqual(row.metiers, 'meunier, tisserand'); assert.strictEqual(row.nsp, 'nsp'); assert.strictEqual(row.lien, RAW.lien);
            // 📚 recueils : la ligne du bloc ancien est toujours proposée
            const rc = await api('recueil_media_targets', {type: 'person', key: String(ID.pierre)});
            assert.match(JSON.stringify(rc), /Ancien carnet VALOMBRE/, 'recueils : la ligne du bloc');
            // 🖨 à l'impression : chaque valeur est encore là et montrée
            await p.emulateMedia({media: 'print'});
            const pr = await p.$eval(card(DEF), e => ({txt: e.innerText, shown: getComputedStyle(e).display !== 'none'}));
            assert.ok(pr.shown); for (const re of [/Je ne sais pas/, /tisserand/, /Jean DURAND/, /Tulle/, /1750–1780/, /2 novembre 1794/, /Pierre/]) assert.match(pr.txt, re, 'impression');
            await p.emulateMedia({media: 'screen'});
        });

        await t('« Remplir » le bloc ancien : chaque valeur revient dans la fenêtre ; réenregistrer sans rien toucher ne change rien', async () => {
            await openFiche();
            const eid = await p.evaluate(n => window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => Number(x.id) === n).entries[0].id, DEF);
            await p.$eval(`${card(DEF)} [data-h-cb-edit="${eid}"]`, b => b.click()); await p.waitForSelector('dialog[open] form [data-fx="nsp"]', {timeout: 10000}); await sleep(400);
            const D = 'dialog[open] form';
            assert.strictEqual(await p.$eval(`${D} [name="f_nsp"]:checked`, e => e.value), 'nsp');
            assert.ok(await p.$eval(`${D} [name="f_coche"]`, e => e.checked));
            assert.deepStrictEqual(await p.$$eval(`${D} [name="f_metiers"]:checked`, x => x.map(e => e.value)), ['meunier', 'tisserand']);
            assert.strictEqual(await p.$eval(`${D} [name="f_un"]`, e => e.value), 'laboureur');
            assert.match(await p.$eval(`${D} [data-fx="recit"] [data-fx-richarea]`, e => e.innerHTML), /<b>Pierre<\/b>/);
            assert.strictEqual(await p.$eval(`${D} [name="f_simple"]`, e => e.value), RAW.simple);
            assert.strictEqual(await p.$eval(`${D} [name="f_ou_date"]`, e => e.value), '12 mai 1885');
            assert.deepStrictEqual(await p.$$eval(`${D} [name="f_epoque_from"], ${D} [name="f_epoque_to"]`, x => x.map(e => e.value)), ['1750', '1780']);
            assert.strictEqual(await p.$eval(`${D} [name="f_rep_text"]`, e => e.value), '12 brumaire an III');
            assert.strictEqual(await p.$eval(`${D} [name="f_quand"]`, e => e.value), 'vers 1750');
            assert.strictEqual(await p.$eval(`${D} [name="f_lien"]`, e => e.value), RAW.lien);
            assert.match(await p.textContent(`${D} [data-fx="temoins"]`), /Jeanne LACOMBE[\s\S]*Jean DURAND/);
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000}); await sleep(600);
            assert.deepStrictEqual(stored(DEF), STORED, 'les valeurs enregistrées n’ont pas bougé');
        });

        await t('éditeur, bloc ancien : le réglage de chaque famille montre la sorte, verrouillé (déjà rempli) ; enregistrer ne change aucune sorte', async () => {
            await openEditor(DEF);
            const rows = await p.$$eval('#workspace [data-be-fields] > [data-be-i]', x => x.map(e => { const v = e.querySelector('[data-be-variant]'); return [e.dataset.beType, v ? (v.type === 'checkbox' ? (v.checked ? v.dataset.vOn : v.dataset.vOff) : v.value) : null, v ? v.disabled : null, !!e.querySelector('.h-fx-varlock')]; }));
            assert.deepStrictEqual(rows.map(r => r[0]), OLD.map(f => f.type));
            rows.forEach(([type, picked, dis, note]) => { if (type === 'url') { assert.strictEqual(picked, null); return; } assert.strictEqual(picked, type, `${type} : le réglage dit la sorte`); assert.strictEqual(dis, true, `${type} verrouillé`); assert.ok(note, `${type} : le 🔒 dit pourquoi`); });
            // ses réglages propres sont toujours là (choix, rôles, calendrier, sortes acceptées)
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.ok(await p.$(`${row('Métiers')} textarea[data-be="options"]`) && await p.$(`${row('Témoins')} textarea[data-be="options"]`) && await p.$(`${row('Date républicaine')} [data-be="cal"]`) && await p.$(`${row('Contrat')} [data-be="only"]`));
            await p.click('#workspace [data-be-save]'); await sleep(1200);
            const types = JSON.parse(php(`echo json_encode(array_column(array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${DEF}))[0]['fields'], 'type'));`));
            assert.deepStrictEqual(types, OLD.map(f => f.type), 'aucune sorte changée');
            assert.deepStrictEqual(stored(DEF), STORED, 'aucune valeur changée');
        });

        let NEW = 0;
        await t('bloc neuf : chaque tête + son réglage donne la sorte d’avant (3e réponse, plusieurs, rôles, mise en forme, date, calendrier, micro…), avec ↶ le réglage se défait', async () => {
            const made = await api('save_custom_block_def', {}, {method: 'POST', body: {name: 'Nouveau carnet DURAND', icon: '🧩', display: 'always', repeatable: 1, fields: [{key: 'x0', type: 'text', label: 'Titre'}]}});
            NEW = Number(made.result?.id || made.id); assert.ok(NEW > 0, JSON.stringify(made));
            await openEditor(NEW);
            const last = '#workspace [data-be-fields] > [data-be-i]:last-child';
            const add = async (head, pickType, label) => {
                await p.click(`#workspace [data-fp] [data-be-add="${head}"]`); await sleep(150);
                if (pickType && pickType !== head) {
                    const el = await p.$(`${last} [data-be-variant]`); assert.ok(el, `${head} : le réglage de la famille`);
                    if (await el.evaluate(e => e.type === 'checkbox')) await el.click(); else await el.selectOption(pickType); // (le champ se redessine aussitôt)
                    await sleep(200);
                }
                assert.strictEqual(await p.$eval(last, e => e.dataset.beType), pickType || head, `${head} → ${pickType}`);
                await p.fill(`${last} [data-be="label"]`, label); await sleep(50);
            };
            // une case puis décochée : revient à la tête (champ neuf : rien de rempli)
            await p.click('#workspace [data-fp] [data-be-add="checkbox"]'); await sleep(150);
            await p.click(`${last} [data-be-variant]`); await sleep(200); assert.strictEqual(await p.$eval(last, e => e.dataset.beType), 'yesno');
            await p.click(`${last} [data-be-variant]`); await sleep(200); assert.strictEqual(await p.$eval(last, e => e.dataset.beType), 'checkbox', 'le réglage se défait');
            assert.ok(await p.$eval(`${last} [data-be-variant]`, e => !e.disabled), 'champ neuf : jamais verrouillé');
            await p.click(`${last} [data-be-del]`); await sleep(200);
            const HEAD_OF = {yesno: 'checkbox', multi: 'select', people: 'person', richtext: 'longtext', placedate: 'place', years: 'date', caldate: 'date', mediapick: 'media', file: 'media', voice: 'media'};
            for (const f of OLD) await add(HEAD_OF[f.type] || f.type, f.type, f.label);
            // réglages gardés au passage : les choix de la liste (plusieurs réponses), les rôles proposés (par défaut), le calendrier
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            await p.fill(`${row('Métiers')} textarea[data-be="options"]`, 'meunier\nlaboureur\ntisserand');
            await p.fill(`${row('Métier principal')} textarea[data-be="options"]`, 'meunier\nlaboureur');
            assert.match(await p.$eval(`${row('Témoins')} textarea[data-be="options"]`, e => e.value), /témoin/, 'rôles proposés par défaut');
            await p.fill(`${row('Témoins')} textarea[data-be="options"]`, 'témoin\nparrain');
            assert.strictEqual(await p.$eval(`${row('Date républicaine')} [data-be="cal"]`, e => e.value), 'republican');
            await p.selectOption(`${row('Album')} [data-be="only"]`, 'image'); await p.selectOption(`${row('Contrat')} [data-be="only"]`, 'pdf'); await p.selectOption(`${row('Photos')} [data-be="accept"]`, 'image');
            // 🔗 Lien internet : site + adresse avec l'identifiant
            const urlRow = '#workspace [data-be-fields] > [data-be-i][data-be-type="url"]'; // (le dernier ajouté : son nom n'est pas encore redessiné)
            await p.fill(`${urlRow} [data-be="site"]`, 'Archives VALOMBRE'); await p.fill(`${urlRow} [data-be="idUrl"]`, 'https://archives.example.org/fiche/{id}');
            // l'aperçu dessine chaque sorte
            for (const k of MERGED) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            await p.click('#workspace [data-be-save]'); await sleep(1200);
            const def = JSON.parse(php(`echo json_encode(array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${NEW}))[0]['fields'], JSON_UNESCAPED_UNICODE);`));
            assert.deepStrictEqual(def.map(f => f.type), ['text', ...OLD.map(f => f.type)], 'les mêmes sortes qu’avant la fusion');
            const by = Object.fromEntries(def.map(f => [f.label, f]));
            assert.deepStrictEqual(by['Métiers'].options, ['meunier', 'laboureur', 'tisserand']); assert.deepStrictEqual(by['Témoins'].options, ['témoin', 'parrain']); assert.strictEqual(by['Date républicaine'].cal, 'republican');
            assert.strictEqual(by['Album'].only, 'image'); assert.strictEqual(by['Contrat'].only, 'pdf'); assert.strictEqual(by['Photos'].accept, 'image');
            assert.strictEqual(by['Lien'].site, 'Archives VALOMBRE'); assert.strictEqual(by['Lien'].idUrl, 'https://archives.example.org/fiche/{id}');
        });

        await t('bloc neuf : rempli comme l’ancien, il s’affiche et donne le même texte ; « Remplir » à la main (je ne sais pas, plusieurs, siècle, calendrier, identifiant)', async () => {
            const def = JSON.parse(php(`echo json_encode(array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${NEW}))[0]['fields'], JSON_UNESCAPED_UNICODE);`));
            const keyOf = Object.fromEntries(def.map(f => [f.label, f.key]));
            const data = {}; OLD.forEach(f => { data[keyOf[f.label]] = RAW[f.key]; });
            const r = await api('save_custom_block_entry', {}, {method: 'POST', body: {id: 0, block_id: NEW, person_id: ID.pierre, data}});
            assert.ok(!r.error, JSON.stringify(r));
            await openFiche(NEW);
            const a = await blockText(DEF), b = await blockText(NEW);
            OLD.forEach(f => { if (f.key === 'lien') return; assert.strictEqual(b[keyOf[f.label]], a[f.key], `${f.label} : le même texte`); });
            assert.strictEqual(b[keyOf['Lien']], 'Archives VALOMBRE : https://archives.example.org/valombre', 'le lien : le site devant (l’adresse ne suit pas le modèle : écrite en entier)');
            const shownTxt = s => s.replace(/\s+/g, ' ');
            await shown(DEF); const ta = shownTxt(await p.$eval(card(DEF), e => [...e.querySelectorAll('.data-row dd')].map(x => x.textContent).join(' | '))); await shown(NEW); const tb = shownTxt(await p.$eval(card(NEW), e => [...e.querySelectorAll('.data-row dd')].map(x => x.textContent).join(' | ')));
            assert.strictEqual(tb.replace(/Archives VALOMBRE : /, ''), ta, 'la fiche montre la même chose');
            // « Remplir » à la main dans le bloc neuf
            await p.$eval(`${card(NEW)} [data-h-cb-edit="0"]`, el => el.click()); await p.waitForSelector(`dialog[open] form [data-fx="${keyOf['Baptisé']}"]`, {timeout: 10000}); await sleep(300);
            const D = 'dialog[open] form', fx = l => `${D} [data-fx="${keyOf[l]}"]`, nm = l => `f_${keyOf[l]}`;
            await p.click(`${fx('Baptisé')} .h-fx-segbtn:has(input[value="nsp"])`);
            await p.check(`${D} [name="${nm('Métiers')}"][value="laboureur"]`);
            await p.fill(`${D} [name="${nm('Époque')}_cent"]`, 'XVIIIe'); await sleep(100);
            assert.match(await p.textContent(`${fx('Époque')} [data-fx-years]`), /XVIIIe siècle \(1701–1800\)/);
            await p.fill(`${D} [name="${nm('Date républicaine')}_text"]`, '12 brumaire an III'); await sleep(200);
            assert.match(await p.textContent(`${fx('Date républicaine')} [data-fx-conv]`), /2 novembre 1794/);
            await p.click(`${fx('Récit')} [data-fx-richarea]`); await p.keyboard.type('Jeanne ');
            assert.strictEqual(await p.$eval(`${D} [name="${nm('Lien')}"]`, e => e.getAttribute('placeholder')), 'Identifiant (ou l’adresse complète)');
            await p.fill(`${D} [name="${nm('Lien')}"]`, 'AB-12');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000}); await sleep(600);
            const v = JSON.parse(php(`echo $pdo->query('SELECT data_json FROM custom_block_entries WHERE block_id=${NEW} ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.strictEqual(v[keyOf['Baptisé']], 'nsp'); assert.deepStrictEqual(v[keyOf['Métiers']], ['laboureur']); assert.strictEqual(v[keyOf['Époque']].cent, 'XVIIIe');
            assert.deepStrictEqual(v[keyOf['Date républicaine']], {cal: 'republican', text: '12 brumaire an III', greg: '1794-11-02'}); assert.match(v[keyOf['Récit']], /Jeanne/);
            assert.strictEqual(v[keyOf['Lien']], 'https://archives.example.org/fiche/AB-12', 'l’identifiant devient l’adresse complète');
            await shown(NEW);
            assert.match(await p.textContent(card(NEW)), /Archives VALOMBRE : AB-12 ↗/);
            assert.ok(await p.$(`${card(NEW)} a[href="https://archives.example.org/fiche/AB-12"]`));
            const t2 = await p.evaluate(([n, k]) => { const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => Number(x.id) === n), e = b.entries[b.entries.length - 1], f = b.fields.find(x => x.key === k); return F.text(f, e.data[k], {entry: e, data: e.data, fields: b.fields}); }, [NEW, keyOf['Lien']]);
            assert.strictEqual(t2, 'Archives VALOMBRE : AB-12 — https://archives.example.org/fiche/AB-12', 'le texte (export) garde l’adresse');
            // l'identifiant revient dans la fenêtre « Remplir »
            const eid = await p.evaluate(n => { const b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => Number(x.id) === n); return b.entries[b.entries.length - 1].id; }, NEW);
            await p.$eval(`${card(NEW)} [data-h-cb-edit="${eid}"]`, el => el.click()); await p.waitForSelector(`dialog[open] form [name="${nm('Lien')}"]`, {timeout: 10000});
            assert.strictEqual(await p.$eval(`${D} [name="${nm('Lien')}"]`, e => e.value), 'AB-12');
            await closeDialogs();
        });

        await t('🔁 Groupe : le menu des sous-champs sans doublon ; le réglage de la famille change la sorte d’un sous-champ', async () => {
            await openEditor(NEW);
            await p.click('#workspace [data-fp] [data-be-add="group"]'); await sleep(200);
            const G = '#workspace [data-be-fields] > [data-be-i]:last-child [data-gs]';
            const opts = await p.$$eval(`${G} [data-gs-addtype] option`, x => x.map(e => [e.value, e.textContent.trim()]));
            const vals = opts.map(o => o[0]);
            assert.ok(!['yesno', 'multi', 'people', 'richtext', 'placedate', 'years', 'caldate', 'mediapick', 'voice'].some(k => vals.includes(k)), 'aucune sorte fusionnée : ' + vals.join(','));
            assert.ok(vals.includes('checkbox') && vals.includes('date'));
            assert.ok(opts.some(([v, l]) => v === 'file' && /Médias et fichiers/.test(l)), '🖼️ Médias et fichiers (les fichiers vont dans un groupe)');
            await p.selectOption(`${G} [data-gs-addtype]`, 'checkbox'); await p.click(`${G} [data-gs-add]`); await sleep(200);
            const sub = `${G} [data-gs-row]:last-child`;
            await p.click(`${sub} [data-gs-variant]`); await sleep(200);
            assert.strictEqual(await p.$eval(sub, e => e.dataset.type), 'yesno');
            assert.ok(JSON.parse(await p.$eval(`${G} [data-be="sub"]`, e => e.value)).some(s => s.type === 'yesno'), 'gardé dans le groupe');
            await p.selectOption(`${G} [data-gs-addtype]`, 'file'); await p.click(`${G} [data-gs-add]`); await sleep(200);
            await p.selectOption(`${sub} [data-gs-variant]`, 'voice'); await sleep(200);
            assert.strictEqual(await p.$eval(sub, e => e.dataset.type), 'voice');
            assert.ok(!(await p.$$eval(`${sub} [data-gs-variant] option`, x => x.map(e => e.value))).includes('media'), 'pas « Ajouter des fichiers » dans un groupe');
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('390 px, clair et sombre : l’éditeur (réglages de famille), la fiche et « Remplir » du bloc ancien ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base, {timeout: 90000}); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; } }, theme);
                const over = sel => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, datalist'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(DEF), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card(DEF)); await sleep(500);
                o = await over(`${card(DEF)} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card(DEF)} [data-h-cb-edit]:not([data-h-cb-edit="0"])`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="nsp"]'); await sleep(500);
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
