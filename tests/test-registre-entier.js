#!/usr/bin/env node
/* 📚 « Tout un registre » (Listes › Ranger ce qu'on a trouvé) : assets/js/app-registre-entier-core.js (le moteur), lib/registre_entier.php (le serveur),
 * assets/js/heritage-registre-entier.js, -b.js (l'écran), heritage-registre-ailleurs.js (dans un recueil et un dépouillement).
 *  1. Moteur (Node) : numéros de photos, feuilles et colonnes, prises d'une même page, ce qui paraît faux, zones (json, js, tableau), taille d'une
 *     photo, comparer deux versions du tableau sans perdre une correction.
 *  2. Serveur (PHP, base neuve) : envoyer par paquets, reprendre après une coupure, fabriquer d'un coup, vérifier, réunir et séparer des pages,
 *     relier à une fiche, mettre à jour et revenir en arrière, tout défaire ; la même photo jamais recopiée ; consultation : lecture seule.
 *  3. Écran (sauté si NO_BROWSER=1) : l'exemple, puis un vrai registre inventé donné en .zip, du dépôt des fichiers à la mise à jour ; 1440 clair, 390 sombre.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE…
 *   node tests/test-registre-entier.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const zlib = require('zlib');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const M = require('../assets/js/app-registre-entier-core.js');
let fails = 0, count = 0, enEcran = false; // RGT_ECRAN=exemple,exemple-m,vrai,invite : seulement ces passages à l'écran
const t = async (name, fn) => { if (process.env.RGT_ECRAN && !enEcran) return; try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ═════ un petit registre inventé : deux cahiers, six pages, huit photos (une page prise deux fois, une page floue) ═════ */
const crcT = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** une « photo » : papier clair, des lignes d'écriture (des traits hachés) aux hauteurs données ; ton : pour que deux photos ne soient jamais pareilles */
function photo(w, h, ys, ton = 0) {
    const chunk = (k, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const x = Buffer.concat([Buffer.from(k), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(x)); return Buffer.concat([l, x, c]); }, ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 0;
    const raw = Buffer.alloc((w + 1) * h, 235 - ton); for (let y = 0; y < h; y++) { raw[y * (w + 1)] = 0; const l = ys.find(v => Math.abs(v - y) < 13); if (l != null) for (let x = 60; x < w - 90; x++) if ((x * 7 + (y >> 2) * 13 + l) % 23 < 9) raw[y * (w + 1) + 1 + x] = 40; }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const TITRES = ['N°', 'Nom', 'Prénom', 'Métier', 'Âge', 'Photo(s)', 'Cahier', 'Matricule', 'Lecture', 'Remarque'];
const LIGNES = [ // n°, nom, prénom, métier, âge, photos, cahier, matricule, lecture, remarque
    [1, 'MAZAUD', 'Jean', 'maçon', 30, '501, 502', 'Premier cahier', 'M1', 'nette', ''], [2, 'LACOMBE', 'Marie', 'fileuse', 28, '501, 502', 'Premier cahier', 'M2', 'nette', ''], [3, 'DURANT', 'Pierre', 'meunier', 41, '501, 502', 'Premier cahier', 'M3', 'douteuse', 'fin du nom effacée'],
    [4, 'VALOMBRE', 'Anne', 'lingère', 22, '503', 'Premier cahier', 'M4', 'nette', ''], [5, 'MAZAUD', 'Louise', 'servante', 19, '503', 'Premier cahier', 'M5', 'nette', ''], [7, 'DURAND', 'Simon', 'tailleur', 50, '503', 'Premier cahier', 'M7', 'nette', ''],
    [8, 'LACOMBE', 'Jean', 'berger', 17, '504', 'Second cahier', 'M8', 'nette', ''], [9, 'VALOMBR?', 'Louis', 'charron', 33, '504', 'Second cahier', 'M9', 'incomplète', ''], [10, 'MAZAUD', 'Jean', 'maçon', 31, '505', 'Second cahier', 'M10', 'nette', '']];
const PHOTOS = [['Photo', 'Ce que c’est', 'Ce que montre la photo', 'Autres photos de la même page', 'Netteté'], ['IMG_500.png', 'Page de titre', 'La couverture', '', 'nette'], ['IMG_501.png', 'Liste de noms', 'f° 1, en entier', '502', 'nette'], ['IMG_502.png', 'Liste de noms', 'f° 1, de plus près', '501', 'nette'], ['IMG_503.png', 'Liste de noms', 'f° 2', '', 'nette'], ['IMG_504.png', 'Liste de noms', 'f° 3', '', 'nette'], ['IMG_505.png', 'Liste de noms', 'f° 4', '', 'nette'], ['IMG_506.png', 'Liste de noms', 'f° 5, oubliée', '', 'nette']];
const FEUILLES = [{name: 'Noms', rows: [TITRES, ...LIGNES]}, {name: 'Les photos', rows: PHOTOS}, {name: 'Notes', rows: [['Mode d’emploi', ''], ['Lecture', 'douteuse : une lettre au moins n’est pas sûre']]}];
const FICHIERS = ['IMG_500.png', 'IMG_501.png', 'IMG_502.png', 'IMG_503.png', 'IMG_504.png', 'IMG_505.png', 'IMG_506.png'];
const POS = {IMG_501: [[1, 60, 100, 300, 40], [2, 60, 180, 300, 40], [3, 60, 260, 300, 40]], IMG_502: [[1, 60, 200, 500, 60]], IMG_503: [[4, 60, 100, 300, 40], [5, 60, 180, 300, 40], [6, 60, 260, 300, 40]], IMG_504: [[7, 60, 100, 300, 40], [8, 60, 180, 300, 40]]};

(async () => {
    /* ═════════ 1. le moteur ═════════ */
    await t('moteur : « IMG_3196.JPG » et « 3196 » sont la même photo ; « 12 à 14, 20 et 21 » les cinq', () => {
        assert.strictEqual(M.photoKey('IMG_3196.JPG'), '3196'); assert.strictEqual(M.photoKey('cahier/photo 0012.png'), '12'); assert.deepStrictEqual(M.splitPhotos('12 à 14, 20 et 21'), ['12', '13', '14', '20', '21']);
    });
    const sh = M.sheets(FEUILLES, FICHIERS), a = sh.find(s => s.main && s.kind === 'lignes'), B = M.lines(FEUILLES[a.i], a), P = M.photosOf(FEUILLES[1], sh[1]);
    await t('moteur : la feuille des noms, celle des photos, les colonnes reconnues, les autres gardées telles quelles', () => {
        assert.strictEqual(a.name, 'Noms'); assert.strictEqual(sh[1].kind, 'photos'); assert.deepStrictEqual(a.cols.filter(c => c.field).map(c => c.field), ['rang', 'nom', 'prenom', 'metier', 'age', 'photos', 'lecture', 'note']); assert.deepStrictEqual(B.free, ['Cahier', 'Matricule']); assert.strictEqual(B.lines.length, 9); assert.strictEqual(B.lines.filter(x => x.sure !== 'sure').length, 2);
    });
    await t('moteur : les prises d’une même page réunies, les chapitres, ce qui paraît faux', () => {
        const lk = M.link(B.lines, FICHIERS), F = M.leaves([...lk.have.keys()], P, B.lines); assert.deepStrictEqual(F, [['500'], ['501', '502'], ['503'], ['504'], ['505'], ['506']]);
        const C = M.chapters(B.lines, F, lk, 'Cahier'); assert.deepStrictEqual(C.map(c => [c.name, c.pages.length]), [['Premier cahier', 3], ['Second cahier', 3]]);
        const k = Object.fromEntries(M.checks(B.lines, lk, P).map(c => [c.key, c])); assert.strictEqual(k.saut.n, 1); assert.deepStrictEqual(k.saut.trous[0].slice(1), [6, 6]); assert.deepStrictEqual(k.pagevide.photos, ['506']); assert.strictEqual(k.doute.n, 2);
        const plus = [...B.lines]; plus.splice(3, 0, {...B.lines[2], i: 99, plus: {Cahier: 'Premier cahier'}}); const lk2 = M.link(plus, FICHIERS); assert.strictEqual(M.chapters(plus, F, lk2, 'Cahier').length, 2, 'une ligne ajoutée entre deux autres ne décale rien');
    });
    await t('moteur : les zones en .json, en .js et en tableau ; un .js reçu n’est jamais exécuté', () => {
        const p = M.positions(POS); assert.strictEqual(p.n, 9); assert.strictEqual(M.fit(p.pos, B.lines), 1); assert.strictEqual(p.pct, false); const d = M.data('window.boum = alert(1); const P = ' + JSON.stringify(POS) + ';'); assert.strictEqual(M.positions(d[0][1]).n, 9);
        const z = M.zonesTable([['Photo', 'n°', 'x', 'y', 'w', 'h'], ['501', 1, 10, 20, 30, 4], ['IMG_501.png', '2', '10,5', 30, 30, 4]]); assert.strictEqual(z.n, 2); assert.strictEqual(z.pct, true); assert.strictEqual(z.pos['501'][1].q[0], 10.5); assert.strictEqual(M.zonesTable(FEUILLES[0].rows), null);
    });
    await t('moteur : la taille d’une photo lue dans ses premiers octets (png, gif, webp, jpg, et jpg tourné par l’appareil)', () => {
        assert.deepStrictEqual(M.imageSize(new Uint8Array(photo(900, 1200, []))), [900, 1200]);
        const jpg = o => { const ex = Buffer.from([0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]), l = Buffer.alloc(2); l.writeUInt16BE(ex.length + 2); return new Uint8Array(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), l, ex, Buffer.from([0xff, 0xc0, 0, 17, 8, 0x0b, 0xd0, 0x0f, 0xc0, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]), Buffer.alloc(20)])); };
        assert.deepStrictEqual(M.imageSize(jpg(1)), [4032, 3024]); assert.deepStrictEqual(M.imageSize(jpg(6)), [3024, 4032]); assert.strictEqual(M.imageSize(new Uint8Array(40)), null);
    });
    await t('moteur : deux versions du tableau comparées ; une correction n’est jamais remplacée sans le dire ; nos colonnes « (LCNDA) » ne reviennent pas', () => {
        const rows = LIGNES.map(r => r.slice()); rows[2][1] = 'DURANDE'; rows[3][3] = 'couturière'; rows.splice(5, 0, [6, 'LACOMBE', 'Paul', 'enfant', 4, '503', 'Premier cahier', 'M6', 'nette', '']); rows.pop(); const s2 = {name: 'Noms', rows: [[...TITRES, 'Vérifié (LCNDA)'], ...rows.map(r => [...r, 'juste'])]}, i2 = M.sheets([s2], FICHIERS)[0]; assert.strictEqual(i2.cols[10].field, '-');
        const d = M.compare(B.lines, M.lines(s2, i2).lines, new Map([[3, {nom: 'DURAND'}]])); assert.deepStrictEqual([d.neuves.length, d.retirees.length, d.changees.length, d.conflits.length, d.pareilles], [1, 1, 1, 1, 6]); assert.strictEqual(d.conflits[0].fix.nom, 'DURAND'); assert.strictEqual(d.paires.length, 8);
    });

    /* ═════════ 2. le serveur ═════════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rgt-')); fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php', env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 28}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; }, sql = q => JSON.parse(php(`echo json_encode($pdo->query(${JSON.stringify(q).replace(/\$/g, '\\$')})->fetchAll(PDO::FETCH_NUM));`));
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jean','MAZAUD','male','deceased')"); $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Marie','LACOMBE','female','deceased')"); echo 'ok ' . kiosk_path();`], {cwd: root, encoding: 'utf8', env});
    if (!/ok /.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); } const kiosk = seed.stdout.slice(seed.stdout.indexOf('ok ') + 3).trim();
    const port = await new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); }), base = `http://127.0.0.1:${port}/`;
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, 'router.php'], {cwd: root, env, stdio: 'ignore'}); const fin = () => { try { srv.kill(); } catch (_) { /* déjà fini */ } fs.rmSync(tmp, {recursive: true, force: true}); }; process.on('exit', fin);
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'router-check'); break; } catch (_) { await sleep(100); } }
    let jar = '', csrf = ''; const dit = r => { const c = r.headers.getSetCookie?.() || []; if (c.length) jar = c.map(x => x.split(';')[0]).join('; '); };
    const get = async (action, q = {}) => { const r = await fetch(base + 'api.php?' + new URLSearchParams({action, ...q}), {headers: {Cookie: jar}}); dit(r); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j; };
    const post = async (action, body) => { const r = await fetch(base + 'api.php?action=' + action, {method: 'POST', headers: {Cookie: jar, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({...body, csrf})}); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j.result ?? j; };
    const refus = async (p, re) => { try { await p; } catch (e) { assert.ok(re.test(e.message), `« ${e.message} »`); return; } throw new Error('aurait dû être refusé'); };
    const envoie = async (buf, name) => { const {token} = await post('lot_begin', {count: 1, name: 'Essai'}), f = new FormData(); f.append('csrf', csrf); f.append('token', token); f.append('mode', 'new'); f.append('name', name); f.append('title', name.replace(/\.\w+$/, '')); f.append('file', new Blob([buf]), name); const r = await fetch(base + 'api.php?action=lot_item', {method: 'POST', headers: {Cookie: jar, 'X-CSRF-Token': csrf}, body: f}), j = await r.json(); if (!r.ok) throw new Error(j.error); return j.result.media_id; };
    csrf = (await get('bootstrap')).csrf;
    const LUS = ['nom', 'prenom', 'rang', 'lecture', 'grade', 'metier', 'age', 'naissance', 'lieu', 'date', 'role', 'note'], lue = x => { const o = {photos: x.photos, coupe: x.coupe, plus: x.plus, src: x.src || 0}; for (const k of LUS) if (x[k]) o[k] = x[k]; return o; };
    const zones = new Map(); for (const [k, l] of Object.entries(M.positions(POS).pos)) for (const z of l) zones.set(z.l, {...zones.get(z.l), ['!' + k]: [z.h, ...z.q]});
    const PAGES = [{k: ['500'], nom: ''}, {k: ['501', '502'], nom: ''}, {k: ['503'], nom: ''}, {k: ['504'], nom: ''}, {k: ['505'], nom: ''}, {k: ['506'], nom: ''}], cols = {feuille: 'Noms', cols: a.cols.map(c => ({c: c.c, name: c.name, field: c.field})), feuilles: []};
    let id = 0, D = null, mids = {}; const lit = async () => { D = await get('rgt_get', {id}); D.L = JSON.parse('[' + D.lignes.join(',') + ']'); return D; }, dep = () => sql('SELECT last_name, first_name, page_number, extra_info, age_text, occupation FROM archive_digest_people ORDER BY CAST(page_number AS INTEGER), id');

    await t('serveur : rien n’existe avant la première écriture ; les lectures répondent quand même', async () => {
        assert.deepStrictEqual((await get('rgt_list')).registres, []); assert.strictEqual((await get('rgt_get', {recueil: 1})).registre, null); assert.strictEqual((await get('rgt_search', {q: 'mazaud'})).aucun, true); assert.strictEqual(sql("SELECT COUNT(*) FROM sqlite_master WHERE name LIKE 'rgt_%'")[0][0], 0);
    });
    await t('serveur : envoyer par paquets ; un paquet renvoyé n’est pas doublé ; on sait ce qu’il reste après une coupure ; fabriquer trop tôt est refusé', async () => {
        await refus(post('rgt_start', {titre: '', pages: PAGES}), /titre/); id = (await post('rgt_start', {titre: 'Registre de Valombre, 1793', cote: 'cote inventée', pages: PAGES, chapitres: [{titre: 'Premier cahier', de: 1, a: 3}, {titre: 'Second cahier', de: 4, a: 6}], chap: 'Cahier', n: 9, date: '1793', qui: {q: 'livre', nom: 'S. LACOMBE', titre: 'Le registre de Valombre', an: '1987'}, fichier: 'releve.xlsx', cols, photos: PHOTOS.slice(1).map(p => ({k: M.photoKey(p[0]), nom: p[0], nature: p[1], texte: p[2]}))})).id;
        const L = B.lines.map(x => ({n: x.i, sure: x.sure, lu: lue(x), z: zones.get(x.i) || {}})); await post('rgt_lignes', {id, lignes: L.slice(0, 5)}); assert.strictEqual((await post('rgt_lignes', {id, lignes: L.slice(0, 5)})).n, 5); await refus(post('rgt_build', {id}), /photo/);
        const deja = await envoie(photo(600, 800, [120], 1), 'IMG_500.png'); mids['500'] = deja; await post('rgt_photos', {id, items: [{k: '500', media_id: deja}]}); const r = await get('rgt_reste', {id}); assert.strictEqual(r.manque.length, 6); assert.strictEqual(r.lignes, 5); assert.strictEqual(r.attendues, 9); assert.strictEqual((await get('rgt_list')).registres[0].envoi.envoyees, 1);
        for (const f of FICHIERS.slice(1)) { const k = M.photoKey(f); mids[k] = await envoie(photo(600, 800, [120, 200, 280], Number(k) % 9 + 2), f); await post('rgt_photos', {id, items: [{k, media_id: mids[k], nouveau: 1, ...(k === '503' ? {} : {w: 600, h: 800})}]}); }
        await refus(post('rgt_build', {id}), /en entier/); await post('rgt_lignes', {id, lignes: L.slice(5)}); assert.strictEqual(sql('SELECT COUNT(*) FROM recueils')[0][0], 0, 'rien de visible avant de fabriquer');
    });
    await t('serveur : fabriquer d’un coup : le recueil, 6 pages, 7 photos, 2 chapitres, le dépouillement et ses 9 noms ; les zones en %', async () => {
        const r = await post('rgt_build', {id}); assert.deepStrictEqual([r.noms, r.pages, r.zones_perdues], [9, 6, 0]); await lit(); assert.strictEqual(D.L.length, 9); assert.strictEqual(D.pages.length, 6); assert.strictEqual(D.registre.titre, 'Registre de Valombre, 1793');
        assert.deepStrictEqual(sql('SELECT COUNT(*) FROM recueil_images')[0], [7]); assert.strictEqual(D.photos.filter(p => p.page === D.pages[1].id).length, 2); assert.strictEqual(D.pages[1].best, mids['501']); assert.strictEqual(sql('SELECT COUNT(*) FROM media')[0][0], 7, 'aucune photo recopiée');
        const z = D.L[0][9]['501']; assert.deepStrictEqual(z.map(Math.round), [3, 10, 15, 27, 15, 43, 15, 60, 15]); assert.ok(D.L[3][9]['503'], 'la taille de la photo est lue dans le fichier quand l’écran ne l’a pas donnée'); const p = dep(); assert.strictEqual(p.length, 9); assert.deepStrictEqual(p[0].slice(0, 3), ['MAZAUD', 'Jean', '2']); assert.ok(/N° : 1 · Cahier : Premier cahier · Matricule : M1/.test(p[0][3]), p[0][3]);
        assert.ok(/Source des noms : « Le registre de Valombre », relevé de S\. LACOMBE, 1987/.test(sql('SELECT description FROM recueils')[0][0])); assert.deepStrictEqual(sql("SELECT t.title, a.position, b.position FROM recueil_toc t JOIN recueil_pages a ON a.id=t.page_from JOIN recueil_pages b ON b.id=t.page_to ORDER BY t.id"), [['Premier cahier', 1, 3], ['Second cahier', 4, 6]]); await refus(post('rgt_lignes', {id, lignes: []}), /déjà fabriqué/);
    });
    const L = i => D.L.find(x => x[1] === i);
    await t('serveur : corriger, douter, retirer, ajouter un nom : le dépouillement suit, ce que disait le tableau ne bouge jamais ; tout s’annule', async () => {
        const avant = JSON.stringify(dep()), s = await post('rgt_save', {id, lignes: [{i: 3, id: L(3)[0], moi: {nom: 'DURAND'}, suivi: [['nom', 'DURANT', 'DURAND']], etat: 'fix'}, {i: 8, id: L(8)[0], etat: 'doute'}, {i: 5, id: L(5)[0], hors: 1}, {i: 99, id: 0, n: 5.5, sure: 'sure', ajout: 1, lu: {photos: ['503'], plus: {Cahier: 'Premier cahier'}, rang: '6'}, moi: {nom: 'LACOMBE', prenom: 'Paul'}, etat: 'fix', zm: {503: [2, 10, 40, 30, 40, 50, 40, 60, 40]}}], pos: L(3)[0], q: 'doute'}); assert.strictEqual(s.saved, 4); assert.ok(s.ids[99]);
        let p = dep(); assert.strictEqual(p.length, 9); assert.ok(p.some(x => x[0] === 'DURAND' && x[1] === 'Pierre' && x[2] === '2')); assert.ok(p.some(x => x[0] === 'LACOMBE' && x[1] === 'Paul' && x[2] === '3')); assert.ok(!p.some(x => x[1] === 'Louise')); await lit(); assert.strictEqual(L(3)[2].nom, 'DURANT'); assert.strictEqual(L(3)[3].nom, 'DURAND'); assert.strictEqual(D.L.findIndex(x => x[1] === 5.5), 5); assert.strictEqual(D.registre.pos, L(3)[0]);
        const l = (await get('rgt_list')).registres[0]; assert.deepStrictEqual([l.noms, l.verifies, l.corriges, l.revoir], [9, 2, 2, 1]);
        await post('rgt_save', {id, lignes: [{i: 3, id: L(3)[0]}, {i: 8, id: L(8)[0]}, {i: 5, id: L(5)[0]}], del: [s.ids[99]]}); p = JSON.stringify(dep()); assert.strictEqual(p, avant);
    });
    await t('serveur : un nom corrigé dans Listes › Dépouillements compte aussi dans le registre', async () => { php(`$pdo->exec("UPDATE archive_digest_people SET last_name='VALOMBRE' WHERE last_name='VALOMBR?'");`); await lit(); assert.strictEqual(L(8)[3].nom, 'VALOMBRE'); php(`$pdo->exec("UPDATE archive_digest_people SET last_name='VALOMBR?' WHERE first_name='Louis'");`); });
    await t('serveur : séparer une prise, réunir, renommer, refaire les chapitres ; les noms suivent leur page ; renvoyer les pages d’avant remet tout', async () => {
        await lit(); const pages = () => sql('SELECT p.position, p.label, (SELECT COUNT(*) FROM recueil_images i WHERE i.page_id=p.id) FROM recueil_pages p ORDER BY p.position').map(x => x.join('|')), dpg = () => JSON.parse(sql('SELECT pages_json FROM archive_digest_entries')[0][0]).map(x => x.number).join(), phs = () => JSON.stringify(sql('SELECT media_id, page_number FROM archive_digest_media ORDER BY media_id')), avant = [pages(), dpg(), phs(), JSON.stringify(dep())];
        await post('rgt_pages', {id, pages: [PAGES[0], {k: ['501'], nom: 'Feuillet 1'}, {k: ['502'], nom: ''}, ...PAGES.slice(2, 4), {k: ['505', '506'], nom: ''}]}); await lit(); assert.strictEqual(D.pages.length, 6); assert.deepStrictEqual(pages().slice(1, 3).map(x => x.split('|').slice(1).join('|')), ['Feuillet 1|1', '|1']); assert.strictEqual(D.photos.find(p => p.k === '506').page, D.photos.find(p => p.k === '505').page); assert.strictEqual(dpg(), '1,2,2 bis,3,4,5'); assert.ok(phs().includes(`[${mids['502']},"2 bis"]`), phs());
        await post('rgt_pages', {id, pages: PAGES.map((p, i) => ({...p, dp: String(i + 1)}))}); assert.deepStrictEqual([pages(), dpg(), phs(), JSON.stringify(dep())], avant); assert.strictEqual(new Set(dep().map(x => x[2])).size, 4);
    });
    await t('serveur : « C’est sa fiche » relie le nom et pose l’identification sur la photo ; délier retire les deux', async () => {
        await lit(); const m = await get('rgt_maybe', {ligne: L(1)[0]}); assert.ok(m.fiches.some(f => f.person_id === 1), JSON.stringify(m)); const r = await post('rgt_link', {id: L(1)[0], person_id: 1, k: '502'}); assert.strictEqual(r.zone, true); assert.deepStrictEqual(sql('SELECT media_id, person_id FROM media_tags')[0], [mids['502'], 1]); await lit(); assert.strictEqual(L(1)[12], 1);
        await post('rgt_unlink', {id: L(1)[0]}); assert.strictEqual(sql('SELECT COUNT(*) FROM media_tags')[0][0], 0); assert.strictEqual(sql('SELECT COUNT(*) FROM archive_digest_people WHERE person_id IS NOT NULL')[0][0], 0); await post('rgt_link', {id: L(1)[0], person_id: 1});
    });
    await t('serveur : la page du recueil, le dépouillement et la recherche mènent au nom, à sa photo et à sa zone', async () => {
        const g = await get('rgt_page', {page: D.pages[1].id}); assert.strictEqual(g.noms.length, 3); assert.ok(g.noms[0].zones[mids['501']]); assert.strictEqual(g.noms[0].fiche, 'Jean MAZAUD'); const d = await get('rgt_digest', {id: D.registre.archive_digest_id}); assert.strictEqual(Object.keys(d.noms).length, 9);
        const s = await get('rgt_search', {q: 'lacombe mar'}); assert.strictEqual(s.noms.length, 1); assert.strictEqual(s.noms[0].page_id, D.pages[1].id); const o = await get('rgt_ou', {ligne: s.noms[0].id}); assert.strictEqual(o.media_id, mids['501']);
    });
    await t('serveur : un tableau plus récent : les corrections, les liens et les zones suivent ; ↶ revient exactement avant', async () => {
        await post('rgt_save', {id, lignes: [{i: 3, id: L(3)[0], moi: {nom: 'DURAND'}, suivi: [['nom', 'DURANT', 'DURAND']], etat: 'fix'}]}); await lit(); const avant = JSON.stringify([D.L, dep(), D.registre.fichier]);
        const s = await post('rgt_maj_debut', {id, fichier: 'releve-2.xlsx', n: 9, cols}), neuf = (n, x, vers, more = {}) => ({n, vers, sure: 'sure', lu: x, ...more}), v = i => L(i)[0], lu = i => L(i)[2];
        await post('rgt_maj_lignes', {id: s.id, lignes: [neuf(1, lu(1), v(1), {z: L(1)[9]}), neuf(2, lu(2), v(2)), neuf(3, {...lu(3), nom: 'DURANDE'}, v(3), {moi: {nom: 'DURAND'}, etat: 'fix', z: L(3)[9]}), neuf(4, {...lu(4), metier: 'couturière'}, v(4)), neuf(5, lu(5), v(5)), neuf(6, {nom: 'LACOMBE', prenom: 'Paul', rang: '6', photos: ['503']}, 0, {z: {'!503': [20, 60, 340, 160, 340, 260, 340, 360, 340]}}), neuf(7, lu(7), v(7)), neuf(8, lu(8), v(8)), neuf(9, lu(9), v(9))]});
        await refus(post('rgt_maj', {id}), /déjà finie/); const m = await post('rgt_maj', {id: s.id}); assert.deepStrictEqual([m.neuves, m.gardees, m.retirees], [1, 8, 1]); await lit(); assert.strictEqual(D.L.length, 9); assert.strictEqual(L(3)[3].nom, 'DURAND'); assert.strictEqual(L(1)[12], 1, 'toujours relié'); assert.deepStrictEqual(L(6)[9]['503'].slice(0, 3).map(Math.round), [3, 10, 43]); assert.ok(dep().some(x => x[5] === 'couturière')); assert.ok(D.registre.avant); assert.strictEqual((await get('rgt_list')).registres.length, 1);
        await post('rgt_maj_undo', {id}); await lit(); assert.strictEqual(JSON.stringify([D.L, dep(), D.registre.fichier]), avant); assert.strictEqual(D.registre.avant, null);
    });
    await t('serveur : consultation : on lit et on cherche, rien ne s’écrit ; une personne peut-être vivante est cachée', async () => {
        const y = new Date().getFullYear(); await post('rgt_save', {id, lignes: [{i: 4, id: L(4)[0], moi: {naissance: String(y - 40)}, etat: 'fix'}]}); fs.writeFileSync(kiosk, JSON.stringify({hash: 'essai', since: '2026-12-05'}));
        try { const d = await get('rgt_get', {id}); assert.strictEqual(d.lignes.length, 8); assert.strictEqual(d.registre.caches, 1); assert.strictEqual(d.registre.table, null); assert.strictEqual((await get('rgt_search', {q: 'valombre anne'})).noms.length, 0); await refus(get('rgt_ou', {ligne: L(4)[0]}), /caché/); await refus(post('rgt_save', {id, lignes: []}), /consultation/i); await refus(post('rgt_undo', {id}), /consultation/i); assert.deepStrictEqual((await get('rgt_maybe', {ligne: L(1)[0]})).fiches, []); }
        finally { fs.rmSync(kiosk, {force: true}); }
    });
    await t('serveur : des demandes abîmées sont refusées ou bornées, sans rien casser', async () => {
        await refus(post('rgt_save', {id: 9999}), /n’existe plus/); await refus(get('rgt_ou', {ligne: 9999}), /registre/); await post('rgt_save', {id, lignes: [{i: 1, id: L(1)[0], zm: {501: [1, 2, 3], 502: ['x'], '../x': null}, moi: 'x', suivi: 'x', etat: 'nul', non: ['a', -1]}], set: {cote: 'x'.repeat(900)}}); await lit(); assert.deepStrictEqual(L(1)[10], {'../x': null}); assert.strictEqual(L(1)[6], ''); assert.ok(D.registre.cote.length <= 300);
        await refus(post('rgt_pages', {id, pages: []}), /page/); await refus(post('rgt_maj_undo', {id}), /pas de mise à jour/);
    });
    await t('serveur : tout défaire : le recueil, le dépouillement, les noms, les liens, et les photos ajoutées ; celle qui était déjà là reste', async () => {
        const r = await post('rgt_undo', {id}); assert.strictEqual(r.photos, 6); for (const q of ['recueils', 'recueil_pages', 'recueil_images', 'archive_digest_entries', 'archive_digest_people', 'rgt_registres', 'rgt_lignes', 'rgt_photos', 'media_tags']) assert.strictEqual(sql(`SELECT COUNT(*) FROM ${q}`)[0][0], 0, q); assert.deepStrictEqual(sql('SELECT id FROM media'), [[mids['500']]]); assert.strictEqual(fs.readdirSync(path.join(tmp, 'media')).filter(f => /IMG_50[1-6]/i.test(f)).length, 0); assert.strictEqual((await get('rgt_list')).registres.length, 0);
    });
    await ecran();
    fin(); console.log(`${count} vérifications${fails ? `, ${fails} en échec` : ''}`); process.exit(fails ? 1 : 0);

    /* ═════════ 3. l'écran ═════════ */
    async function ecran() {
        if (process.env.NO_BROWSER) { console.log('— écran : sauté (NO_BROWSER)'); return; }
        enEcran = true; const quoi = process.env.RGT_ECRAN || 'exemple,exemple-m,vrai,invite';
        for (const [cle, f] of [['exemple', () => exemple(1440, false)], ['exemple-m', () => exemple(390, true)], ['vrai', vrai], ['invite', invite]]) if (quoi.split(',').includes(cle)) await f();
    }
    /** l'app ouverte, et de quoi relever : erreurs de page, débordements, textes trop petits */
    async function ouvrir(w, dark, base) {
        const R = require('./robot-maladroit.js'), V = await R.start({base, w, h: w < 600 ? 844 : 900, dark, context: {permissions: ['clipboard-read', 'clipboard-write'], ...(w < 600 ? {hasTouch: true} : {})}}), p = V.page, errs = [];
        p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/openstreetmap|ERR_FAILED|ERR_BLOCKED|net::/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.setDefaultTimeout(9000);
        await V.go('#listes'); await p.addStyleTag({content: '.toast{transition:none!important;animation:none!important}'}).catch(() => {});
        return Object.assign(V, {errs, J: (f, a) => p.evaluate(f, a), txt: async s => (await p.textContent(s)).replace(/\s+/g, ' ').trim(), w8: ms => p.waitForTimeout(ms), large: async quand => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 0, `déborde de ${o} px : ${quand}`); },
            annule: async () => { await p.locator('.ui-toast:not(.is-leaving) .ui-toast-btn:has-text("Annuler")').last().click(); await p.waitForTimeout(250); }, trace: async (x1, y1, x2, y2) => { await p.evaluate(() => document.getElementById('rgt-cv').scrollIntoView({block: 'center'})); const r = await p.locator('#rgt-cv').boundingBox(); await p.mouse.move(r.x + x1, r.y + y1); await p.mouse.down(); await p.mouse.move(r.x + x2, r.y + y2, {steps: 4}); await p.mouse.up(); }});
    }
    const X = 'window.LCNDA_EXT.registreEntier';
    /* ── l'exemple : tous les gestes de la maquette validée ── */
    async function exemple(w, dark) {
        const q = `${w} px ${dark ? 'sombre' : 'clair'}`, V = await ouvrir(w, dark, 'famille'), {page: p, J, txt, w8, large, annule, trace} = V, zone = () => J(() => { const X = window.LCNDA_EXT.registreEntier, z = X.zoneOf(X.V.k, X.R.sel); return z && {h: z.h, q: z.q}; }), nom = () => p.inputValue('[data-c=nom]');
        try {
            await t(`exemple, ${q} : ce que j’ai donné est compté ; la consigne se copie`, async () => {
                await J(() => window.LCNDA_EXT.rangerTrouve.open('registre', {})); await p.waitForSelector('#rgt-depot'); assert.ok(await p.isDisabled('#rgt-suiv')); await p.click('[data-rgt="demo"]'); await p.waitForFunction(() => window.LCNDA_EXT.registreEntier.R?.src === 'demo');
                const b = await txt('#rgt-boites'); assert.ok(/8 photos/.test(b) && /41 noms/.test(b) && /Tous les noms ont leur zone/.test(b), b); assert.ok(/Rien n’est rangé dans l’app/.test(await txt('#rgt-sorte'))); await p.click('summary:has-text("encore relevé")'); await p.click('[data-rgt="consigne"]'); await w8(120); assert.ok(/zones\.json/.test(await J(() => navigator.clipboard.readText()))); await p.click('[data-rgt="titres"]'); await w8(120); assert.ok(/Photo\tN° de page/.test(await J(() => navigator.clipboard.readText()))); await large('étape 1');
            });
            await t(`exemple, ${q} : les colonnes reconnues, une colonne laissée telle quelle, une autre feuille`, async () => {
                await p.click('#rgt-suiv'); assert.ok(/8 colonnes reconnues/.test(await txt('#rgt-cols-dit')), await txt('#rgt-cols-dit')); await p.selectOption('#rgt-cols [data-col="3"]', ''); assert.ok(/7 colonnes reconnues.*2 autres/.test(await txt('#rgt-cols-dit'))); await p.selectOption('#rgt-cols [data-col="3"]', 'metier'); await large('étape 2');
                await p.click('.rgt-f:has-text("Les photos")'); assert.strictEqual(await J(() => window.LCNDA_EXT.registreEntier.R.main), 1); await p.click('.rgt-f:has-text("Noms")'); assert.strictEqual(await J(() => window.LCNDA_EXT.registreEntier.R.L.length), 41);
            });
            await t(`exemple, ${q} : les pages : prise montrée d’abord, séparer, réunir, renommer, annuler, chapitres, noms des pages`, async () => {
                await p.click('#rgt-suiv'); await w8(200); assert.ok(/5 pages à partir de 8 photos.*41 noms.*3 chapitres/.test(await txt('#rgt-res')), await txt('#rgt-res')); await p.selectOption('#rgt-nomme', 'texte'); assert.ok(/f° 1 recto/.test(await txt('#rgt-pages'))); await p.selectOption('#rgt-chap', ''); assert.strictEqual(await p.locator('#rgt-pages h4').count(), 0); await p.selectOption('#rgt-chap', 'Quartier'); await p.selectOption('#rgt-nomme', 'ordre'); await large('étape 3');
                const F = () => J(() => window.LCNDA_EXT.registreEntier.R.F.map(f => f.join('+')).join(' ')), D = 'dialog[open] ', pg = p.locator('#rgt-pages button').nth(1); await pg.click(); assert.ok(/2 prises du même jour/.test(await txt(D + '.rgt-dlg'))); await large('fenêtre d’une page'); const f0 = await F(); await p.click(D + '[data-pg=etoile]'); assert.ok((await F()).split(' ')[1].startsWith('2103'), await F()); await p.locator(D + '[data-pg=separe]').nth(1).click(); assert.strictEqual((await F()).split(' ').length, 6);
                await p.selectOption(D + '[data-avec]', '2102'); await p.click(D + '[data-pg=reunit]'); assert.strictEqual((await F()).split(' ').length, 5); await p.fill(D + '[data-pn]', 'Folio 1'); assert.ok(/Folio 1/.test(await txt('#rgt-pages'))); await p.click(D + 'button:has-text("Fermer")'); await annule(); assert.strictEqual((await F()).split(' ').length, 6, 'réunir s’annule'); await pg.click(); await p.selectOption(D + '[data-avec]', {index: 2}); await p.click(D + '[data-pg=reunit]'); await p.click(D + 'button:has-text("Fermer")'); assert.strictEqual((await F()).split(' ').length, 5); assert.ok(f0);
            });
            await t(`exemple, ${q} : fabriquer, annuler, refaire`, async () => { assert.ok(/Fabriquer/.test(await txt('#rgt-suiv'))); await p.click('#rgt-suiv'); assert.ok(await p.isVisible('#rgt-fait')); await p.click('#rgt-fait [data-rgt="defaire"]'); assert.ok(!await p.isVisible('#rgt-fait')); await p.click('#rgt-suiv'); await p.click('#rgt-suiv'); await w8(400); });
            await t(`exemple, ${q} : la première douteuse, sa zone, la bande, un nom proche ; corriger, annuler, Entrée, je doute, Alt + flèche`, async () => {
                assert.ok(/Mazand/.test(await nom()), await nom()); assert.ok(/Mazaud \(\d+ fois\)/.test(await txt('#rgt-carte'))); assert.ok(await zone()); assert.ok(await p.isVisible('#rgt-bande')); await p.click('[data-a=prend]'); assert.strictEqual(await nom(), 'Mazaud'); assert.ok(/Garder ma correction/.test(await txt('[data-a=ok]')));
                await p.click('[data-a=ok]'); await w8(250); assert.ok(await J(() => { const R = window.LCNDA_EXT.registreEntier.R; return R.fix.get(3)?.nom === 'Mazaud' && R.st.get(3) === 'fix'; })); assert.ok(/Grandvel/.test(await nom()), 'on passe seul à la suivante'); await large('étape 4'); await p.click('[data-a=undo]'); await w8(250); assert.ok(await J(() => !window.LCNDA_EXT.registreEntier.R.fix.get(3))); assert.ok(/Mazand/.test(await nom()));
                await p.fill('[data-c=nom]', 'Mazaud'); await p.press('[data-c=nom]', 'Enter'); await w8(250); assert.strictEqual(await J(() => window.LCNDA_EXT.registreEntier.R.fix.get(3)?.nom), 'Mazaud'); await p.click('[data-a=doute]'); await w8(200); assert.ok(await J(() => [...window.LCNDA_EXT.registreEntier.R.st.values()].includes('doute'))); await p.keyboard.press('Alt+ArrowLeft'); await w8(200); assert.ok(/à revoir/.test(await txt('#rgt-carte')));
            });
            await t(`exemple, ${q} : toucher la photo choisit le nom, toucher le nom allume sa zone ; déplacer et redessiner une zone, annuler`, async () => {
                await p.click('[data-zo=tout]'); await J(() => document.getElementById('rgt-cv').scrollIntoView({block: 'center'})); const pt = await J(() => { const X = window.LCNDA_EXT.registreEntier, {R, V} = X, k = V.k, i = R.lk.by.get(k)[4], z = X.zoneOf(k, i), r = document.getElementById('rgt-cv').getBoundingClientRect(); return {i, x: r.left + V.x + (z.q[2] + z.q[4]) / 2 * V.s, y: r.top + V.y + (z.q[3] + z.q[5]) / 2 * V.s}; });
                await p.mouse.click(pt.x, pt.y); await w8(250); assert.strictEqual(await J(() => window.LCNDA_EXT.registreEntier.R.sel), pt.i); assert.ok(/Choisi sur la photo/.test(await txt('#rgt-carte'))); await p.locator('#rgt-li button').nth(2).click(); await w8(250); assert.ok(await J(() => { const {R, V} = window.LCNDA_EXT.registreEntier; return R.sel === R.lk.by.get(V.k)[2]; }));
                const z0 = await zone(); await p.click('[data-z=bouge]'); await J(() => document.getElementById('rgt-cv').scrollIntoView({block: 'center'})); const m = await J(() => { const {V} = window.LCNDA_EXT.registreEntier, z = V.z, r = document.getElementById('rgt-cv').getBoundingClientRect(); return {x: r.left + V.x + (z.q[2] + z.q[4]) / 2 * V.s, y: r.top + V.y + (z.q[3] + z.q[5]) / 2 * V.s}; }); await p.mouse.move(m.x, m.y); await p.mouse.down(); await p.mouse.move(m.x + 30, m.y + 20, {steps: 4}); await p.mouse.up(); await p.click('[data-z=oui]'); const z1 = await zone(); assert.ok(z1.q[0] > z0.q[0] && z1.q[1] > z0.q[1], JSON.stringify([z0, z1])); await annule(); assert.deepStrictEqual(await zone(), z0);
                await p.click('[data-z=neuve]'); await trace(60, 80, 200, 130); await p.click('[data-z=oui]'); assert.strictEqual(await J(() => window.LCNDA_EXT.registreEntier.R.zfix.size), 1);
            });
            await t(`exemple, ${q} : ce qui paraît faux : une ligne oubliée ajoutée, une ligne double retirée, un prénom rare, une photo sans nom`, async () => {
                await p.selectOption('#rgt-q', 'faux'); await w8(250); const vu = []; for (let g = 0; g < 12; g++) { const m = await txt('#rgt-carte .rgt-al'); vu.push(m.slice(0, 80)); if (/numéro 23 manque/.test(m) && !await J(() => window.LCNDA_EXT.registreEntier.R.L.some(x => x.ajout))) { await p.click('[data-a=ligne]'); await w8(250); await trace(90, 150, 200, 170); await p.click('[data-z=oui]'); await p.fill('[data-c=nom]', 'Durand'); await p.fill('[data-c=prenom]', 'Pierre'); await p.click('[data-a=ok]'); await p.click('[data-a=retour]'); await w8(200); } else if (/comptée deux fois/.test(m)) { await p.click('.rgt-al [data-a=oter]'); await w8(200); if (await J(() => { const R = window.LCNDA_EXT.registreEntier.R; return R.at < R.file.length && R.file.length > 0; }) && !/comptée deux fois/.test(await txt('#rgt-carte'))) continue; } else if (/Jehan/.test(m)) { await p.click('[data-a=prend]'); await p.click('[data-a=ok]'); await w8(200); continue; } const n = p.locator('[data-a=ap]'); if (await n.count() && await n.isEnabled()) { await n.click(); await w8(150); } else break; }
                const r = await J(() => { const R = window.LCNDA_EXT.registreEntier.R, a = R.L.find(x => x.ajout); return {ajout: a && R.fix.get(a.i)?.nom, rang: a?.rang, off: R.off.size, prenom: [...R.fix.values()].some(f => f.prenom === 'Jean'), plus: a?.plus}; }); assert.deepStrictEqual([r.ajout, r.rang, r.off, r.prenom], ['Durand', '23', 1, true], JSON.stringify([r, vu])); assert.ok(vu.some(v => /montre une liste/.test(v)), JSON.stringify(vu));
            });
            await t(`exemple, ${q} : au hasard et l’estimation ; chercher ; tous justes ; un nom oublié ; les trois façons de montrer la zone`, async () => {
                await p.selectOption('#rgt-q', 'hasard'); await w8(200); for (let i = 0; i < 6; i++) { await p.click('[data-a=ok]'); await w8(150); } assert.ok(/entre \d+ et \d+ sur 100/.test(await txt('#rgt-est')), await txt('#rgt-est')); await p.fill('#rgt-cher', 'valombre jac'); assert.strictEqual(await p.locator('#rgt-tr button').count(), 1); await p.click('#rgt-tr button'); await w8(250); assert.strictEqual(await p.inputValue('[data-c=prenom]'), 'Jacques'); await p.click('#rgt-page-ok'); assert.ok(!await p.isVisible('#rgt-page-ok'));
                await p.click('#rgt-neuf'); await w8(200); assert.ok(/Trace un cadre/.test(await txt('#rgt-zt'))); await p.locator('[data-a=undo]').first().click(); await w8(200); for (const v of ['cadre', 'sombre', 'surligne']) await p.selectOption('[data-o=montre]', v); await p.check('[data-o=noms]'); await p.uncheck('[data-o=noms]');
            });
            await t(`exemple, ${q} : mes corrections copiées ; le tableau relu : désaccord, nouvelles, changées ; ma correction gardée ; annuler`, async () => {
                await p.click('[data-et="5"]'); await p.click('[data-rgt="corr"]'); await w8(120); assert.ok(/Mazand\? » → « Mazaud/.test(await J(() => navigator.clipboard.readText()))); await p.click('#rgt-maj-ex'); await w8(200); const m = await txt('#rgt-maj-r'); assert.ok(/ligne que tu avais corrigée/.test(m) && /Valombré/.test(m), m); assert.ok(/lignes? nouvelles?/.test(m) && /lignes? changées?/.test(m), m); await large('étape 5');
                const n = await J(() => window.LCNDA_EXT.registreEntier.R.fix.size); await p.click('[data-rgt="applique"]'); await w8(250); const r = await J(() => { const R = window.LCNDA_EXT.registreEntier.R, l = g => R.L.find(x => x.rang === g); return [R.fix.get(l('36').i)?.nom, R.L.filter(x => x.plus.Quartier === 'La Forêt').length, l('32').prenom]; }); assert.deepStrictEqual(r, ['Valombre', 5, 'Antoinette']); await annule(); assert.strictEqual(await J(() => window.LCNDA_EXT.registreEntier.R.fix.size), n);
            });
            await t(`exemple, ${q} : le tableau corrigé en Excel et en CSV se télécharge, et l’app le relit`, async () => {
                const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-rgt="csv"]')]), f = fs.readFileSync(await d.path(), 'utf8'); assert.ok(/Vérifié \(LCNDA\)/.test(f) && /Mazaud/.test(f)); const [x] = await Promise.all([p.waitForEvent('download'), p.click('[data-rgt="xlsx"]')]), b = fs.readFileSync(await x.path()); assert.ok(/\.xlsx$/.test(x.suggestedFilename()) && b.length > 2000);
                const r = await J(async b64 => { const X = window.LCNDA_EXT.registreEntier, l = await X.lisTableau('a.xlsx', Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer), s = X.M.sheets(l, X.R.files), a = s.find(x => x.main); return [l.map(x => x.name), X.M.lines(l[a.i], a).lines.length, X.M.zonesTable(l[1].rows)?.n]; }, b.toString('base64')); assert.deepStrictEqual(r[0], ['Noms', 'Zones']); assert.ok(r[1] === 41 && r[2] >= 40, JSON.stringify(r));
            });
            await t(`exemple, ${q} : chaque étape sans débordement, les questions ouvertes, aucun texte trop petit, rien d’écrit dans l’app, aucune erreur`, async () => {
                for (const n of [4, 1, 2, 3, 4, 5]) { await p.click(`[data-et="${n}"]`); await w8(150); await large('étape ' + n); } assert.ok(await p.isVisible('#rgt-maj-f')); for (const d of await p.locator('#rgt-savoir > details > summary, .rgt-faq summary').all()) await d.click(); await large('questions'); const petit = await J(() => [...document.querySelectorAll('.rgt *')].filter(e => e.offsetParent && !e.children.length && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11).map(e => e.textContent.slice(0, 30))); assert.deepStrictEqual(petit, []);
                assert.strictEqual(V.sql("SELECT COUNT(*) FROM sqlite_master WHERE name LIKE 'rgt_%'")[0][0], 0); assert.deepStrictEqual(V.errs, []);
            });
        } finally { if (process.env.RGT_PHOTO) await p.screenshot({path: path.join(process.env.RGT_PHOTO, `ex-${w}.png`)}).catch(() => {}); await V.stop(); }
    }
    async function vrai() {}
    async function invite() {}
})().catch(e => { console.error(e); process.exit(1); });
