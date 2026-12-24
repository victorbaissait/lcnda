#!/usr/bin/env node
/* 💡 Idées inattendues, 3e série (app-inattendues3*.js, heritage-inattendues3*.js, heritage-diagram-inattendues3.js, lib/inattendues3.php,
 *  sauvegarde-recue.php, electron/lan-gate.js « sauvegarde ») :
 *     flock … timeout 1200 node tests/test-inattendues-3.js      (I3_NODE_ONLY=1 : seulement les calculs ; I3_NO_BROWSER=1 : sans navigateur)
 *  1. Node : netteté (variance du laplacien), numéro de vue et page sautée, date et lieu de prise (EXIF) et renommage {prise} {lieu-prise}
 *     en dossiers, la rue maison par maison, mes chiffres (meilleure semaine), le défi du jour (jamais un vivant), les médailles, le
 *     concours (points, classement), l'adresse « de la maison » ; la page de visite (textes, script) ; fichiers sans on…= ni eval ;
 *  2. PHP : la même règle d'adresse que le navigateur (i3_lan_host_ok) — jamais Internet, jamais 127.0.0.1 ;
 *  3. deux ordinateurs (vrai PHP + vraie porte du wifi) : appairage avec le code, réception coupée au départ, copie COMPLÈTE chiffrée
 *     fichier par fichier (vide, 5 Mo, accents, doublon), envoi coupé puis repris, rien en clair chez l'autre, retour à une copie dans
 *     une nouvelle généalogie (ici, là-bas, depuis une clé USB), bloc abîmé, mauvaise clé, N copies gardées sans perdre un bloc utilisé,
 *     place pleine, actions forgées ; l'appareil « sauvegarde » ne peut rien lire d'autre, un appareil invité ne dépose rien ;
 *  4. navigateur : chaque écran une fois, un GET n'écrit rien, consultation (rien, tout est refusé), 390 px clair et sombre, aucune
 *     requête au-dehors, aucune erreur ; la page de visite signale une photo floue et une vue sautée. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const zlib = require('zlib');
const crypto = require('crypto');
const {spawnSync} = require('child_process');
const C = require('../assets/js/app-inattendues3-core.js');
const LOT = require('../assets/js/app-lot-engine.js');
const VISIT = require('../assets/js/heritage-complements-core.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const src = f => fs.readFileSync(path.join(root, f), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MINE = ['assets/js/app-inattendues3.js', 'assets/js/app-inattendues3-core.js', 'assets/js/heritage-inattendues3.js', 'assets/js/heritage-inattendues3-b.js', 'assets/js/heritage-diagram-inattendues3.js', 'lib/sauvegarde_reseau.php'];

/* ═════ petites fabriques ═════ */
const CRCT = (() => { const tb = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; tb[n] = c >>> 0; } return tb; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (const x of b) c = CRCT[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); };
/** un PNG en niveaux de gris, chaque point donné par px(x, y) → 0-255 */
function png(w, h, px) {
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0;
    const raw = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = px(x, y);
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/** un JPEG (seulement l'en-tête) avec un bloc EXIF gros-boutiste : date de prise et position GPS */
function jpegExif(date = '1987:08:12 10:20:30', lat = [45, 30, 0], lng = [2, 15, 0], ns = 'N', ew = 'E') {
    const b = Buffer.alloc(178); b.write('MM', 0, 'latin1'); b.writeUInt16BE(42, 2); b.writeUInt32BE(8, 4);
    const ent = (at, tag, type, cnt, val) => { b.writeUInt16BE(tag, at); b.writeUInt16BE(type, at + 2); b.writeUInt32BE(cnt, at + 4); if (typeof val === 'string') b.write(val, at + 8, 'latin1'); else b.writeUInt32BE(val, at + 8); };
    b.writeUInt16BE(2, 8); ent(10, 0x8769, 4, 1, 38); ent(22, 0x8825, 4, 1, 76); b.writeUInt32BE(0, 34);
    b.writeUInt16BE(1, 38); ent(40, 0x9003, 2, 20, 56); b.writeUInt32BE(0, 52); b.write(date + '\0', 56, 'latin1');
    b.writeUInt16BE(4, 76); ent(78, 1, 2, 2, ns + '\0'); ent(90, 2, 5, 3, 130); ent(102, 3, 2, 2, ew + '\0'); ent(114, 4, 5, 3, 154); b.writeUInt32BE(0, 126);
    [lat, lng].forEach((v, k) => v.forEach((x, i) => { b.writeUInt32BE(x, 130 + k * 24 + i * 8); b.writeUInt32BE(1, 134 + k * 24 + i * 8); }));
    const app1 = Buffer.concat([Buffer.from([0xFF, 0xE1, 0, 0]), Buffer.from('Exif\0\0', 'latin1'), b]); app1.writeUInt16BE(app1.length - 2, 2);
    return Buffer.concat([Buffer.from([0xFF, 0xD8]), app1, Buffer.from([0xFF, 0xD9])]);
}
const GED = ['0 HEAD', '1 CHAR UTF-8', '1 GEDC', '2 VERS 5.5.1', '0 @I1@ INDI', '1 NAME Auguste /VALOMBRE/', '1 SEX M', '1 BIRT', '2 DATE 12 MAR 1801', '2 PLAC Valombre', '1 FAMC @F1@',
    '0 @I2@ INDI', '1 NAME Benoît /VALOMBRE/', '1 SEX M', '1 BIRT', '2 DATE 1770', '1 FAMS @F1@', '0 @I3@ INDI', '1 NAME Rose /DURAND/', '1 SEX F', '1 DEAT', '2 DATE 1840', '1 FAMS @F1@',
    '0 @F1@ FAM', '1 HUSB @I2@', '1 WIFE @I3@', '1 CHIL @I1@', '1 MARR', '2 DATE 1799', '0 TRLR', ''].join('\n');

(async () => {
    /* ═════════ 1. Node : les calculs ═════════ */
    await t('📸 netteté : une page unie est floue, un damier net ; la sensibilité change le seuil', () => {
        const W = 32, flat = new Float32Array(W * W).fill(128), chk = new Float32Array(W * W).map((_, i) => ((i % W) + Math.floor(i / W)) % 2 ? 255 : 0);
        assert.equal(C.lapVar(flat, W, W), 0); assert.ok(C.lapVar(chk, W, W) > 10000, String(C.lapVar(chk, W, W)));
        assert.ok(C.blurry(C.lapVar(flat, W, W))); assert.ok(!C.blurry(C.lapVar(chk, W, W)));
        assert.ok(C.blurry(80, 'high') && !C.blurry(80, 'normal') && !C.blurry(30, 'low'));
        const rgba = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]); const g = C.gray(rgba, 2, 1); assert.ok(Math.abs(g[0] - 255) < 0.01 && g[1] === 0);
        // la page du téléphone fait le même calcul (même noyau)
        assert.match(VISIT.PAGE_JS, /function lapVar\(g,w,h\)/); assert.match(VISIT.PAGE_JS, /BLUR=\{low:25,normal:60,high:110\}/);
        assert.deepEqual(C.BLUR_T, {low: 25, normal: 60, high: 110});
    });
    await t('📸 numéro de vue lu dans la cote, page reprise ou sautée', () => {
        assert.equal(C.viewIn('Naissance de Jean MAZAUD, vue 123'), 123); assert.equal(C.viewIn('registre f° 12 v°'), 12); assert.equal(C.viewIn('rien'), null);
        assert.equal(C.pageStep(12, 13), 'ok'); assert.equal(C.pageStep(12, 12), 'same'); assert.equal(C.pageStep(12, 15), 'skip'); assert.equal(C.pageStep(12, 10), 'back'); assert.equal(C.pageStep(null, 4), 'ok');
        assert.deepEqual(C.skipped(12, 15), [13, 14]); assert.deepEqual(C.skipped(12, 13), []);
    });
    await t('📸 la page de visite : son script se lit, tous ses textes sont fournis par l’app, la sensibilité se choisit', () => {
        new vm.Script(VISIT.PAGE_JS);
        const comp = src('assets/js/heritage-complements-2.js');
        for (const k of ['view', 'page', 'expected', 'blurry', 'skipped', 'same', 'view_short', 'blur_short', 'shot_help', 'blur_label', 'blur_off', 'blur_low', 'blur_normal', 'blur_high']) {
            assert.ok(VISIT.PAGE_TEXTS.includes(k), k); assert.match(comp, new RegExp(`\\b${k}: i18n\\(`), 'heritage-complements-2.js : ' + k);
        }
        const html = VISIT.visitPageHtml({visit: 'v1', items: [{id: 'a', cote: '3E 12', title: 'Naissance vue 12'}]}, Object.fromEntries(VISIT.PAGE_TEXTS.map(k => [k, k])));
        assert.match(html, /<select id="vm-blur">/); assert.match(html, /default-src 'none'/);
    });
    await t('🗂️ EXIF : date et position lues dans un JPEG (nord / sud, est / ouest), rien sans EXIF', () => {
        assert.deepEqual(C.exifTaken(jpegExif()), {date: '1987-08-12', time: '10:20:30', lat: 45.5, lng: 2.25});
        const s = C.exifTaken(jpegExif('2001:02:03 04:05:06', [33, 52, 0], [151, 12, 36], 'S', 'W')); assert.equal(s.date, '2001-02-03'); assert.equal(s.lat, -33.866667); assert.equal(s.lng, -151.21);
        assert.equal(C.exifTaken(jpegExif('0000:00:00 00:00:00', [0, 0, 0], [0, 0, 0])), null);
        assert.equal(C.exifTaken(Buffer.from([0xFF, 0xD8, 0xFF, 0xD9])), null); assert.equal(C.exifTaken(png(4, 4, () => 0)), null); assert.equal(C.exifTaken(Buffer.alloc(0)), null);
        assert.equal(C.fmtTaken('1987-08-12', '10:20:30', 'AAAA/MM'), '1987/08'); assert.equal(C.fmtTaken('1987-08-12', '10:20:30', 'JJ-MM-AA hh mn'), '12-08-87 10 20'); assert.equal(C.fmtTaken('', '', 'AAAA'), '');
        const near = C.nearest({lat: 45.5, lng: 2.25}, [{name: 'Valombre', lat: 45.51, lng: 2.25}, {name: 'Loin', lat: 46.5, lng: 2}, {name: 'x', lat: NaN, lng: 1}]); assert.equal(near.name, 'Valombre');
        assert.equal(C.nearest({lat: 45.5, lng: 2.25}, [{name: 'Loin', lat: 48, lng: 2}]), null);
        assert.equal(C.gpsKey(45.5004, 2.2501), C.gpsKey(45.5007, 2.2498), 'même lieu à quelques mètres près');
    });
    await t('🗂️ Renommer : {prise} et {lieu-prise} dans le nom, des dossiers par date (au plus 3, sans « .. »), « Sans date »', () => {
        const it = {name: 'IMG_0001.JPG', taken: {date: '1987-08-12', time: '10:20:30'}, takenPlace: 'Saint-Clair'};
        assert.ok(LOT.TOKENS.some(x => /prise/.test(JSON.stringify(x))), 'les jetons sont proposés');
        assert.equal(LOT.renameBase(it, 0, {pattern: '{prise} {lieu-prise}'}), '1987-08-12 Saint-Clair');
        assert.equal(LOT.renameBase(it, 0, {pattern: '{prise:JJ-MM-AAAA}_{nom}'}), '12-08-1987_IMG_0001');
        assert.equal(LOT.folderOf(it, {pattern: '{nom}', folder: '{prise:AAAA}/{prise:AAAA-MM} {lieu-prise}'}), '1987/1987-08 Saint-Clair');
        assert.equal(LOT.folderOf({...it, takenPlace: '../../etc'}, {pattern: '{nom}', folder: '{lieu-prise}/../a/b/c/d'}).split('/').length <= 3, true);
        assert.doesNotMatch(LOT.folderOf({...it, takenPlace: '../..'}, {pattern: '{nom}', folder: '{lieu-prise}/x'}), /\.\./);
        assert.equal(LOT.folderOf({name: 'b.jpg'}, {pattern: '{nom}', folder: '{prise:AAAA}'}), 'Sans date');
        assert.equal(LOT.folderOf(it, {pattern: '{nom}'}), '', 'sans dossier : à plat');
    });
    await t('🏘️ la rue maison par maison : adresses lues, la rue la plus suivie, numéros dans l’ordre (bis), ancêtres', () => {
        assert.deepEqual(C.address('12 bis rue des Lilas'), {no: 12, suffix: 'bis', street: 'rue des Lilas', key: 'rue des lilas'});
        assert.equal(C.address('rue des Lilas, 12').no, 12); assert.equal(C.address('6 r. des Lilas').key, 'rue des lilas'); assert.equal(C.address(''), null);
        const G = C.streetGrid([{address: '4 rue du Bourg', year: 1836, household: 'Pierre MAZAUD', members: 5, anc: true}, {address: 'rue du Bourg, 6', year: 1836, household: 'Jean DURAND', members: 3},
            {address: '6 r. du Bourg', year: 1841, household: 'Pierre MAZAUD', members: 6, anc: true}, {address: '4 bis rue du Bourg', year: 1841, household: 'Louis LACOMBE', members: 2},
            {address: '2 place du Marché', year: 1841, household: 'Rose VALOMBRE', members: 1}, {address: 'rue du Bourg', year: 1846, household: 'Anne DURAND', members: 1}, {address: '8 rue du Bourg', year: 'x', household: 'y'}]);
        assert.equal(G.street, 'rue du Bourg'); assert.deepEqual(G.numbers, ['4', '4 bis', '6', '?']); assert.deepEqual(G.years, [1836, 1841, 1846]);
        assert.equal(G.cells['1841|6'][0].anc, true); assert.equal(G.cells['1836|6'][0].household, 'Jean DURAND'); assert.equal(G.streets.length, 2);
        assert.equal(C.streetGrid([{address: '2 place du Marché', year: 1841, household: 'x'}, {address: '4 rue du Bourg', year: 1836, household: 'y'}, {address: '6 rue du Bourg', year: 1836, household: 'z'}], 'marché').street, 'place du Marché');
    });
    await t('🏘️ le diagramme « Toute une rue » se dessine (900 et 390 px), surligne les ancêtres, dit quoi ajouter quand c’est vide', () => {
        const sb = {window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
            document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: {appendChild() {}}, documentElement: {}}};
        sb.window.document = sb.document; sb.window.LCNDA_I3_CORE = C; vm.createContext(sb);
        for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-lot17.js', 'heritage-diagram-inattendues3.js'])
            vm.runInContext(src('assets/js/' + f), sb, {filename: f});
        const R = sb.window.LCNDA_EXT.diagramRender, K = R.KINDS.streetgrid;
        assert.ok(K && K.icon === '🏘️' && K.group === 'Lieux' && K.vector && K.grids[0].cols.length === 5 && K.app, 'la sorte est rangée');
        const sample = JSON.parse(JSON.stringify(K.sample()));
        const caps = [...new Set([...JSON.stringify(sample.rows).matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !/^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/.test(w)); assert.deepEqual(caps, [], 'noms inventés seulement');
        for (const W of [900, 390]) { const svg = R.svg({kind: 'streetgrid', ...sample}, W); assert.doesNotMatch(svg, /NaN|undefined|Dessin impossible/); assert.ok((svg.match(/data-i3-anc="1"/g) || []).length >= 4, 'ancêtres surlignés'); assert.match(svg, /rue du Bourg/); }
        assert.match(R.svg({kind: 'streetgrid', rows: []}, 600), /Ajoute les ménages/);
        assert.doesNotMatch(R.svg({kind: 'streetgrid', rows: [null, 4, {address: '<b>x</b>', year: 'zz'}], o: {maxCols: 'x'}}, 600), /NaN|<b>x/);
    });
    await t('📊 mes chiffres : les 12 derniers mois (même vides), la meilleure semaine (un acte pèse plus qu’une minute), l’âge', () => {
        const m = C.lastMonths({'2026-11': {acts: 3}}, 3, '2026-12-22'); assert.deepEqual(m.map(x => x.month), ['2026-10', '2026-11', '2026-12']); assert.equal(m[1].acts, 3);
        assert.equal(C.lastMonths({}, 12, '2026-01-05')[0].month, '2025-02');
        const b = C.bestWeek({'2026-03-02': {acts: 2}, '2026-03-04': {sources: 1}, '2026-03-10': {persons: 1, seconds: 600}, 'x': {acts: 99}});
        assert.equal(b.week, '2026-03-02'); assert.equal(b.score, 13); assert.equal(b.totals.acts, 2); assert.equal(C.bestWeek({}), null);
        assert.equal(C.monday('2026-03-08'), '2026-03-02');
        assert.equal(C.ageAt(1935, '1935-12-23', '2026-12-22'), 90); assert.equal(C.ageAt(1935, '', '2026-12-22'), 91); assert.equal(C.ageAt(null, '', '2026-12-22'), null);
    });
    await t('🎯 défi du jour : jamais une personne vivante, confidentielle ou « à part » ; le même toute la journée ; les ancêtres d’abord', () => {
        const tree = {people: [{id: 1, living: true, by: 1950}, {id: 2, priv: true, dy: 1900}, {id: 5, sh: true, dy: 1900}, {id: 3, by: 1850, dy: 1910, portrait: false},
            {id: 4, by: 1820, portrait: true, occ: 'meunier', father: 9}], families: [{id: 9, a: 3, b: 4, my: 0}, {id: 10, a: 1, b: 3, my: 0}]};
        const cands = C.defiCandidates(tree, {unsourced: [1, 3]});
        assert.ok(cands.length >= 5); assert.ok(cands.every(c => ![1, 2, 5].includes(c.id) && ![1, 2, 5].includes(c.other)), JSON.stringify(cands));
        assert.deepEqual(cands.filter(c => c.kind === 'source').map(c => c.id), [3]); assert.deepEqual(cands.filter(c => c.kind === 'marriage').map(c => c.key), ['marriage:9']);
        assert.ok(cands.some(c => c.key === 'death:4') && !cands.some(c => c.key === 'occupation:4') && !cands.some(c => c.key === 'parents:4'));
        assert.deepEqual(C.defiCandidates(tree, {kinds: ['photo']}).map(c => c.key), ['photo:3']);
        const d1 = C.defiOfDay(cands, '2026-12-22'), d2 = C.defiOfDay(cands, '2026-12-22'); assert.deepEqual(d1, d2, 'le même toute la journée');
        assert.equal(C.defiOfDay(cands, '2026-12-22', {prefer: [4]}).id, 4, 'un ancêtre d’abord');
        const sk = C.defiOfDay(cands, '2026-12-22', {skips: [d1.key]}); assert.notEqual(sk.key, d1.key, '↷ un autre');
        assert.equal(C.defiOfDay(cands, '2026-12-22', {done: cands.map(c => c.key)}), null);
    });
    await t('🏅 médailles : étapes franchies, générations complètes', () => {
        const m = C.medals({ancestors: 12, fullGens: 5, sources: 0, oldest: 1690}); const got = k => m.find(x => x.key === k).got;
        assert.ok(got('anc10') && !got('anc100') && got('gen5') && !got('gen7') && !got('src1') && got('old'));
        assert.ok(C.medals({}).every(x => !x.got), 'rien au départ'); assert.ok(m.every(x => x.icon && x.title));
        const by = new Map([[1, {father: 2, mother: 3}], [2, {father: 4, mother: 5}], [3, {father: 6}]]); assert.equal(C.fullGens(by, 1), 2); assert.equal(C.fullGens(new Map(), 1), 1);
    });
    await t('🏆 concours : points, envois d’un même cousin additionnés (sans tenir compte des accents / majuscules), ex aequo, dates', () => {
        assert.equal(C.score({acts: 1, photos: 1, ancestors: 1, facts: 1}), 11);
        const L = C.leaderboard([{cousin: 'Paul LACOMBE', acts: 2, photos: 1}, {cousin: 'paul lacombe ', ancestors: 1}, {cousin: 'Anne DURAND', acts: 2, photos: 1, ancestors: 1}, {cousin: 'Élise MAZAUD', facts: 2}]);
        assert.deepEqual(L.map(x => [x.cousin, x.points, x.rank]), [['Anne DURAND', 15, 1], ['Paul LACOMBE', 15, 1], ['Élise MAZAUD', 2, 3]]); assert.equal(L[1].files, 2);
        assert.ok(C.contestOpen({start: '2026-12-01', end: '2026-12-31'}, '2026-12-22')); assert.ok(!C.contestOpen({start: '2026-12-01', end: '2026-12-31'}, '2027-01-01')); assert.ok(C.contestOpen({}, '2030-01-01'));
    });
    const HOSTS = [['192.168.1.20', true], ['10.0.0.5', true], ['172.16.3.4', true], ['172.31.255.1', true], ['172.32.0.1', false], ['8.8.8.8', false], ['127.0.0.1', false], ['0.0.0.0', false],
        ['example.com', false], ['localhost', false], ['169.254.0.1', false], ['169.254.3.1', true], ['fd12::1', true], ['fe80::1', true], ['2001:db8::1', false], ['::1', false], ['192.168.1.300', false], ['', false], ['192.168.1.20.nip.io', false]];
    await t('🖥️ adresse « de la maison » (navigateur) : 192.168…, 10…, 172.16-31… ; jamais Internet ni cet ordinateur', () => {
        for (const [h, ok] of HOSTS) assert.equal(C.lanHost(h), ok, h);
    });
    await t('les fichiers : ni « on…= », ni eval, ni new Function, ni confirm / alert / prompt, ni marque, ni « Personne #id », ni adresse web', () => {
        for (const f of MINE) {
            const s = src(f).replace(/\/\*[\s\S]*?\*\//g, '');
            assert.ok(!/\son[a-z]+=["'`$]|\beval\(|new Function/.test(s), f); assert.ok(!/\bconfirm\(|\bprompt\(|\balert\(/.test(s), 'jamais confirm/prompt/alert : ' + f);
            assert.ok(!/Personne #|#\$\{[a-z.]*id\}/i.test(s), '« Personne #id » : ' + f);
            assert.ok(!/Spotify|iTunes|Ancestry|Geneanet|MyHeritage|FamilySearch|Google|Apple|Microsoft|Dropbox|WhatsApp|Facebook|Amazon|Audible/.test(s), 'pas de marque : ' + f);
            assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(s), 'aucune adresse web : ' + f);
        }
        assert.match(src('assets/js/app.js'), /'genealogie-inattendues-3'/); assert.match(src('api.php'), /'genealogie-inattendues-3'/);
        assert.match(src('assets/js/app-a-la-demande.js'), /inattendues3: \['heritage-inattendues3\.js\?v=\d+', 'heritage-inattendues3-b\.js\?v=\d+'\]/);
        const idx = src('index.php'); for (const f of ['app-inattendues3-core.js', 'app-inattendues3.js', 'heritage-diagram-inattendues3.js']) assert.match(idx, new RegExp(f.replace(/\./g, '\\.') + '\\?v=\\d+'), f);
        assert.doesNotMatch(idx, /heritage-inattendues3(-b)?\.js/, 'les écrans se chargent à la demande');
        assert.match(src('assets/js/heritage-transcribe-gabarit.js'), /data-i3-open="guide-matricule"/, 'lien depuis le gabarit militaire');
    });
    await t('traduit : chaque texte du fichier de traduction a ses 7 langues ; la FAQ a une entrée par idée', () => {
        const rows = src('assets/i18n/src/inattendues-3.tsv').split('\n').filter(l => l && !l.startsWith('#')).slice(1).map(l => l.split(' ¦ '));
        assert.ok(rows.length > 350, String(rows.length)); assert.ok(rows.every(r => r.length === 8 && r.every(x => x.trim())), 'huit colonnes pleines');
        for (const c of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const d = JSON.parse(src(`assets/i18n/${c}.json`)); const miss = rows.filter(r => !(r[0] in d) || !String(d[r[0]]).trim()).map(r => r[0]); assert.deepEqual(miss.slice(0, 5), [], c + ' : ' + miss.length);
        }
        const faq = src('assets/js/heritage-more.js');
        for (const q of ['⏳ Urgence mémoire', '🖥️ Comment envoyer ma sauvegarde', '📸 Visite aux archives', '🗂️ Comment ranger mes photos', '📝 Ma vie', '🎧 Le livre audio', '🏘️ Comment voir toute une rue', '🪖 Comment lire une fiche matricule', '📊 Mes chiffres', '🎯 Le défi du jour', '🏅 Les médailles', '🏆 Comment organiser un concours'])
            assert.ok(faq.includes(`['${q}`), 'FAQ : ' + q);
        for (const c of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) assert.equal(src(`assets/i18n/faq/src/${c}/inattendues-3.tsv`).trim().split('\n').length, 12, 'FAQ ' + c);
    });

    /* ═════════ 2. PHP : la même règle d'adresse ═════════ */
    const {findPhp, phpRuntimeArgs, devBundledPhp, PhpServer} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    await t('🖥️ adresse « de la maison » (PHP, i3_lan_host_ok) : la même réponse que le navigateur', () => {
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', 'require "lib/inattendues3.php"; foreach (json_decode($argv[1]) as $h) { echo i3_lan_host_ok($h) ? 1 : 0; }', JSON.stringify(HOSTS.map(h => h[0]))], {cwd: root, encoding: 'utf8'});
        assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout.trim(), HOSTS.map(h => (h[1] ? 1 : 0)).join(''));
        for (const f of ['lib/inattendues3.php', 'lib/sauvegarde_reseau.php', 'sauvegarde-recue.php', 'lib/reseau_local.php', 'lib/visite_mobile.php']) { const l = spawnSync(php, ['-l', f], {cwd: root, encoding: 'utf8'}); assert.equal(l.status, 0, f + ' ' + l.stdout); }
    });
    if (process.env.I3_NODE_ONLY) return finish();

    /* ═════════ 3. deux ordinateurs : la sauvegarde par le réseau de la maison ═════════ */
    await lanTwoComputers();
    if (process.env.I3_NO_BROWSER) return finish();

    /* ═════════ 4. navigateur ═════════ */
    await browser();
    finish();

    function finish() { console.log(`${fails ? '✗' : '✓'} idées inattendues 3 : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`); process.exit(fails ? 1 : 0); }

    async function lanTwoComputers() {
        const {LanGate} = require('../electron/lan-gate.js');
        const HOME = {ip: '192.168.1.20', prefix: 24};
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-i3-lan-'));
        const seed = (dir, who) => {
            fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
            const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
                require 'lib/bootstrap.php'; db()->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(1,?,?,'male','deceased',0)")->execute(['Jean', $argv[1]]); echo 'ok';`, who],
            {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}});
            if (!/ok$/.test(r.stdout.trim())) throw new Error(r.stderr || r.stdout);
        };
        const rxDir = path.join(tmp, 'rx'), txDir = path.join(tmp, 'tx'); seed(rxDir, 'LACOMBE'); seed(txDir, 'SECRETVALOMBRE');
        const oldEnv = {...process.env};
        let rx = null, tx = null, gate = null;
        const main = srv => { const jar = {}; let csrf = '';
            const ask = async (p, o = {}) => { const r = await srv.request(p, {timeout: 120000, ...o, headers: {...(o.headers || {}), cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ')}});
                for (const sc of [].concat(r.headers['set-cookie'] || [])) { const kv = sc.split(';')[0], i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); } return r; };
            const get = async (action, q = '') => { const r = await ask(`/api.php?action=${action}${q}`); return JSON.parse(r.body.toString() || '{}'); };
            const post = async (action, body) => { if (!csrf) { const h = await ask('/'); csrf = JSON.parse((h.body.toString().match(/window\.INSTALL_CSRF = ("[^"]*")/) || [])[1] || '""'); }
                const r = await ask('/api.php?action=' + action, {method: 'POST', body: JSON.stringify({...body, csrf}), headers: {'content-type': 'application/json', 'x-csrf-token': csrf}});
                let j = {}; try { j = JSON.parse(r.body.toString()); } catch (_) { j = {raw: r.body.toString()}; } j.status = r.status; return j; };
            return {get, post}; };
        const ask = (method, p, {cookie = '', body = null, headers = {}} = {}) => new Promise(resolve => {
            const h = {host: `${HOME.ip}:${gate.port}`, ...headers}; if (cookie) h.cookie = cookie;
            const data = body === null ? null : Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body)); if (data) { h['content-length'] = data.length; h['content-type'] = h['content-type'] || 'application/json'; }
            const req = http.request({host: '127.0.0.1', port: gate.port, method, path: p, headers: h, agent: false}, res => { const c = []; res.on('data', x => c.push(x)); res.on('end', () => { const b = Buffer.concat(c).toString(); let j = {}; try { j = JSON.parse(b); } catch (_) {} resolve({status: res.statusCode, json: j, text: b, headers: res.headers}); }); });
            req.on('error', e => resolve({status: 0, json: {}, text: e.message})); req.end(data || undefined);
        });
        try {
            rx = new PhpServer({phpPath: php, appRoot: root, pool: 2, dataDir: rxDir, mediaDir: path.join(rxDir, 'media'), sessionDir: path.join(tmp, 'rxs'), logFile: path.join(tmp, 'rx.log')}); rx.on('error', () => {});
            await rx.start();
            gate = new LanGate({server: rx, dataDir: rxDir, appRoot: root, test: {bind: '127.0.0.1', address: HOME, peer: () => '192.168.1.52'}});
            assert.equal((await gate.open({passwordOk: true})).ok, true);
            // l'ordinateur qui envoie : son PHP joint la porte (qui écoute ici sur 127.0.0.1) — porte d'essai, jamais dans l'app installée
            Object.assign(process.env, {GENEALOGY_TEST: '1', LCNDA_I3_TEST_DIAL: `127.0.0.1:${gate.port}`});
            tx = new PhpServer({phpPath: php, appRoot: root, pool: 2, dataDir: txDir, mediaDir: path.join(txDir, 'media'), sessionDir: path.join(tmp, 'txs'), logFile: path.join(tmp, 'tx.log')}); tx.on('error', () => {});
            await tx.start();
            const R = main(rx), S = main(tx);
            let dev = null;
            await t('🖥️ réception coupée au départ ; une adresse d’Internet ou de cet ordinateur est refusée avant toute connexion', async () => {
                assert.equal((await R.get('inat3', '&op=lan')).receive.on, false);
                for (const host of ['8.8.8.8:8080', 'exemple.org:80', '127.0.0.1:80', `192.168.1.20`]) { const r = await S.post('inat3_write', {op: 'lan_pair_start', host}); assert.equal(r.status, 422, host + ' ' + JSON.stringify(r)); }
                assert.equal(gate.status().requests.length, 0, 'rien n’est arrivé à la porte');
            });
            await t('🖥️ appairage : le même code à 6 chiffres sur les deux écrans, accepté ici comme « 🖥️ Dépose sa sauvegarde »', async () => {
                const inv = gate.status().invite;
                const r = await S.post('inat3_write', {op: 'lan_pair_start', host: `${HOME.ip}:${gate.port}`, invite: inv ? inv.code : '', name: 'Portable de Paul'}); assert.equal(r.status, 200, JSON.stringify(r));
                const rq = gate.status().requests.find(x => x.name === 'Portable de Paul'); assert.ok(rq, JSON.stringify(gate.status().requests)); assert.equal(rq.wants, 'sauvegarde');
                assert.equal(rq.code, r.result.pending.code, 'le même code');
                const a = gate.accept(rq.id, 'sauvegarde'); assert.equal(a.ok, true); assert.equal(a.device.kind, 'sauvegarde'); dev = a.device;
                const p = await S.post('inat3_write', {op: 'lan_pair_poll'}); assert.equal(p.result.state, 'accepte', JSON.stringify(p)); assert.ok(p.result.key && p.result.target, 'clé de secours et ordinateur relié');
                assert.doesNotMatch(JSON.stringify(await S.get('inat3', '&op=lan')), /token|lcnda_appareil/, 'le jeton ne sort pas de PHP');
            });
            const token = () => JSON.parse(fs.readFileSync(path.join(txDir, 'sauvegarde-reseau.json'), 'utf8')).target.token;
            const txState = () => JSON.parse(fs.readFileSync(path.join(txDir, 'sauvegarde-reseau.json'), 'utf8'));
            const rxRoot = () => path.join(rxDir, 'sauvegardes-recues', dev.id);
            const walk = d => (fs.existsSync(d) ? fs.readdirSync(d, {withFileTypes: true}).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
            // l'ordinateur qui envoie : ses photos et documents (noms et contenus connus, pour les chercher en clair chez l'autre)
            const big = crypto.randomBytes(5 * 1024 * 1024 + 123), photo = Buffer.concat([Buffer.from('JPEGDATA-Germaine-'), crypto.randomBytes(2000)]);
            const MEDIA = {'vide.txt': Buffer.alloc(0), 'Mariage à Valombre.mp4': big, 'Mémé Germaine.jpg': photo, 'doublon/Mémé Germaine (copie).jpg': photo, 'notes/secret.txt': Buffer.from('CONTENU-SECRET-MAZAUD\n')};
            for (const [rel, b] of Object.entries(MEDIA)) { const f = path.join(txDir, 'media', rel); fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, b); }
            const pushAll = async (fresh = true, max = 600) => { let r = null, n = 0; do { r = await S.post('inat3_write', {op: 'lan_push', fresh: fresh && n === 0}); assert.equal(r.status, 200, JSON.stringify(r)); n++; } while (!r.result.done && n < max); assert.equal(r.result.done, true, 'envoi fini'); return r.result; };
            const keyOf = () => txState().key;
            const keys = k => { const raw = crypto.pbkdf2Sync(k.toUpperCase().replace(/[^A-Z0-9]/g, ''), 'lcnda-sauvegarde-reseau-v1', 150000, 64, 'sha256'); return {mac: raw.subarray(32)}; };
            const blobId = (k, b) => crypto.createHmac('sha256', keys(k).mac).update(b).digest('hex');
            const restoreAll = async (P, src, name, key) => {
                const s0 = await P.post('inat3_write', {op: 'lan_restore_start', ...src, name, key}); assert.equal(s0.status, 200, JSON.stringify(s0)); let r = s0.result, n = 0;
                while (!r.done && n++ < 200) { const x = await P.post('inat3_write', {op: 'lan_restore_step', key}); assert.equal(x.status, 200, JSON.stringify(x)); r = x.result; }
                assert.equal(r.done, true); return r;
            };
            const sameFiles = (gdir, skip = []) => { for (const [rel, b] of Object.entries(MEDIA)) { if (skip.includes(rel)) continue; const f = path.join(gdir, 'media', rel); assert.ok(fs.existsSync(f), rel); assert.ok(fs.readFileSync(f).equals(b), 'identique : ' + rel); } };
            const personIn = (dbf, name) => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `$p = new PDO('sqlite:' . $argv[1]); echo (int) $p->query("SELECT count(*) FROM persons WHERE last_name = " . $p->quote($argv[2]))->fetchColumn();`, dbf, name], {encoding: 'utf8'}); return Number(r.stdout.trim()); };
            const gens = d => { try { return JSON.parse(fs.readFileSync(path.join(d, 'genealogies.json'), 'utf8')).list.length; } catch (_) { return 0; } };
            let copyName = '';
            await t('🖥️ la porte : seulement les six actions de la sauvegarde, paramètres vérifiés ; un appareil invité ou une fausse signature : refusé ; réception coupée : refusé', async () => {
                const ck = `lcnda_appareil=${token()}`;
                for (const p of ['/api.php?action=bootstrap', '/api.php?action=export_gedcom', '/', '/media.php?id=1', '/terrain.php?action=state']) { const r = await ask('GET', p, {cookie: ck}); assert.equal(r.status, 403, p); assert.doesNotMatch(r.text, /LACOMBE/, p); }
                assert.equal((await ask('GET', '/sauvegarde-recue.php?action=info', {cookie: ck, headers: {origin: `http://${HOME.ip}:${gate.port}`}})).status, 403, 'jamais une page web');
                for (const p of ['action=state&name=lcnda-20261222-101010-abcd.zip', 'action=put&name=x', 'action=done', 'action=../info']) assert.equal((await ask('GET', `/sauvegarde-recue.php?${p}`, {cookie: ck})).status, 403, p);
                assert.equal((await ask('GET', '/sauvegarde-recue.php?action=get&id=../../genealogy.sqlite&offset=0', {cookie: ck})).status, 422, 'nom de bloc refusé par la porte');
                assert.equal((await ask('POST', '/sauvegarde-recue.php?action=copy&name=../x', {cookie: ck, body: Buffer.alloc(32)})).status, 422, 'nom de copie refusé');
                assert.equal((await ask('POST', `/sauvegarde-recue.php?action=part&id=${'a'.repeat(64)}&offset=-1&total=40&sha=${'b'.repeat(64)}`, {cookie: ck, body: Buffer.alloc(40)})).status, 422, 'position refusée');
                assert.equal((await ask('GET', '/sauvegarde-recue.php?action=bundle', {cookie: ck})).status, 405, 'mauvaise méthode');
                assert.equal((await ask('POST', '/sauvegarde-recue.php?action=have', {cookie: ck, body: Buffer.alloc(300 * 1024)})).status, 413, 'trop gros');
                const off = await ask('GET', '/sauvegarde-recue.php?action=info', {cookie: ck}); assert.equal(off.status, 403); assert.equal(off.json.off, true);
                const push = await S.post('inat3_write', {op: 'lan_push', fresh: true}); assert.equal(push.status, 422); assert.match(push.error, /Recevoir les sauvegardes/);
                // une fausse signature de la porte, directement au PHP de l'autre ordinateur
                const forged = await rx.request('/sauvegarde-recue.php?action=info', {headers: {'x-carnet-gate': 'faux', 'x-carnet-device': 'abcdef0123456789', 'x-carnet-device-kind': 'sauvegarde'}});
                assert.equal(forged.statusCode || forged.status, 403, 'signature fausse');
                // un appareil invité (👁 lecture) : jamais la page de dépôt
                const inv = gate.status().invite; const dm = await ask('POST', '/__lan/demande', {body: {name: 'Tablette de Lucie', invite: inv ? inv.code : '', kind: 'lecture'}}); assert.equal(dm.status, 200, dm.text);
                const acc = gate.accept(dm.json.id, 'lecture'); assert.equal(acc.ok, true);
                const et = await ask('GET', `/__lan/etat?id=${dm.json.id}&k=${dm.json.poll}`); const gck = String([].concat(et.headers['set-cookie'] || [])[0] || '').split(';')[0]; assert.match(gck, /^lcnda_appareil=/);
                await R.post('inat3_write', {op: 'lan_receiver', on: true});
                assert.equal((await ask('GET', '/sauvegarde-recue.php?action=info', {cookie: gck})).status, 403, 'un invité ne dépose rien');
                assert.equal((await ask('GET', '/sauvegarde-recue.php?action=info', {cookie: ck})).status, 200, 'l’ordinateur accepté, oui');
                await R.post('inat3_write', {op: 'lan_receiver', on: false});
            });
            await t('🖥️ tout part chiffré : envoi coupé puis repris au bon endroit ; l’autre ordinateur ne voit ni un nom ni un contenu', async () => {
                const on = await R.post('inat3_write', {op: 'lan_receiver', on: true}); assert.equal(on.result.receive.on, true); assert.equal(on.result.prev.on, false, 'pour ↶ Annuler');
                const st0 = await S.get('inat3', '&op=lan'); assert.equal(st0.send.scope, 'all', 'Tout, par défaut'); assert.equal(st0.estimate.files, 5); assert.ok(st0.estimate.media >= big.length);
                const sst = txState(); sst.test_step = 0; fs.writeFileSync(path.join(txDir, 'sauvegarde-reseau.json'), JSON.stringify(sst)); // essais : un pas = une chose
                let r = await S.post('inat3_write', {op: 'lan_push', fresh: true}); assert.equal(r.status, 200, JSON.stringify(r));
                let n = 0, partSeen = false;
                while (!r.result.done && n++ < 300) { if (walk(path.join(rxRoot(), 'parts')).some(f => fs.statSync(f).size > 0)) { partSeen = true; break; } r = await S.post('inat3_write', {op: 'lan_push'}); assert.equal(r.status, 200, JSON.stringify(r)); }
                assert.ok(partSeen, 'le gros fichier part par morceaux');
                const partSize = walk(path.join(rxRoot(), 'parts')).map(f => fs.statSync(f).size)[0];
                await R.post('inat3_write', {op: 'lan_receiver', on: false}); // coupure au milieu
                const cut = await S.post('inat3_write', {op: 'lan_push'}); assert.equal(cut.status, 422); assert.match(cut.error, /Recevoir les sauvegardes/);
                assert.ok((await S.get('inat3', '&op=lan')).send.upload, 'l’envoi en cours est gardé');
                await R.post('inat3_write', {op: 'lan_receiver', on: true});
                r = await S.post('inat3_write', {op: 'lan_push'}); assert.equal(r.status, 200, JSON.stringify(r));
                const parts = walk(path.join(rxRoot(), 'parts')); assert.ok(!parts.length || fs.statSync(parts[0]).size > partSize, 'repris après le morceau déjà reçu, pas depuis le début');
                const s2 = txState(); delete s2.test_step; fs.writeFileSync(path.join(txDir, 'sauvegarde-reseau.json'), JSON.stringify(s2));
                const res = await pushAll(false);
                assert.equal(res.files, 5); copyName = (await R.get('inat3', '&op=lan')).received[0].name;
                const blobs = walk(path.join(rxRoot(), 'blobs')); assert.equal(blobs.length, 6, 'la base, le manifeste et 4 contenus (le doublon une seule fois)');
                assert.ok(blobs.some(f => path.basename(f) === blobId(keyOf(), photo)), 'nom opaque = HMAC du contenu');
                for (const f of [...walk(rxRoot()), ...walk(path.join(rxDir, 'sauvegardes-recues'))]) {
                    assert.doesNotMatch(path.relative(rxDir, f), /Mémé|Germaine|Mariage|Valombre|secret|vide\.txt|\.jpg|\.mp4/i, 'nom en clair : ' + f);
                    const b = fs.readFileSync(f);
                    for (const needle of ['SECRETVALOMBRE', 'CONTENU-SECRET-MAZAUD', 'JPEGDATA-Germaine', 'Mémé Germaine', 'Mariage à Valombre', 'notes/secret.txt', 'SQLite format']) assert.ok(!b.includes(Buffer.from(needle)), `« ${needle} » en clair dans ${path.relative(rxDir, f)}`);
                    assert.ok(!b.includes(big.subarray(777777, 777777 + 64)), 'contenu de la vidéo en clair');
                }
                assert.doesNotMatch(JSON.stringify(await R.get('inat3', '&op=lan')), /SECRETVALOMBRE|Mémé|Mariage/);
            });
            await t('🖥️ revenir à une copie sur l’ordinateur qui a reçu : NOUVELLE généalogie, chaque fichier identique (vide, 5 Mo, accents, doublon) ; mauvaise clé : rien n’est fait', async () => {
                const g0 = gens(rxDir);
                const bad = await R.post('inat3_write', {op: 'lan_restore_start', source: 'local', device: dev.id, name: copyName, key: 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF'}); assert.equal(bad.status, 422); assert.match(bad.error, /Clé de secours incorrecte/);
                assert.equal(gens(rxDir), g0, 'aucune généalogie créée');
                const r = await restoreAll(R, {source: 'local', device: dev.id}, copyName, keyOf());
                assert.equal(r.restored, 5); assert.equal(r.n_missing + r.n_damaged + r.n_skipped, 0, JSON.stringify(r));
                assert.equal(gens(rxDir), g0 + 1); const gdir = path.join(rxDir, 'genealogies', r.gid); sameFiles(gdir);
                assert.equal(personIn(path.join(gdir, 'genealogy.sqlite'), 'SECRETVALOMBRE'), 1, 'la base revenue');
                assert.equal(personIn(path.join(rxDir, 'genealogy.sqlite'), 'LACOMBE'), 1, 'la généalogie ouverte n’a pas changé'); assert.equal(personIn(path.join(rxDir, 'genealogy.sqlite'), 'SECRETVALOMBRE'), 0);
            });
            await t('🖥️ un bloc abîmé là-bas : signalé et non remis (le reste revient) ; seules les nouveautés repartent', async () => {
                const second = await pushAll(true); const h = (await S.get('inat3', '&op=lan')).send.history; // la base repart à chaque copie ; la vidéo, non
                assert.equal(h[0].size, second.sent); assert.ok(second.sent < h[1].size - big.length / 2, `la vidéo ne repart pas : ${second.sent} / ${h[1].size}`); assert.equal(h[0].files, 5);
                const vid = path.join(rxRoot(), 'blobs', blobId(keyOf(), big).slice(0, 2), blobId(keyOf(), big)); const orig = fs.readFileSync(vid);
                const t2 = Buffer.from(orig); t2[3 * 1024 * 1024] ^= 0x55; fs.writeFileSync(vid, t2);
                try {
                    const r = await restoreAll(R, {source: 'local', device: dev.id}, copyName, keyOf());
                    assert.equal(r.n_damaged, 1); assert.deepEqual(r.damaged, ['Mariage à Valombre.mp4']); assert.equal(r.restored, 4);
                    assert.ok(!fs.existsSync(path.join(rxDir, 'genealogies', r.gid, 'media', 'Mariage à Valombre.mp4')), 'jamais un fichier faux');
                } finally { fs.writeFileSync(vid, orig); }
            });
            await t('🖥️ revenir à une copie depuis l’ordinateur qui l’a envoyée (sa clé) ; 💾 copie sur clé USB puis retour « depuis un dossier »', async () => {
                const r = await restoreAll(S, {source: 'remote'}, copyName, ''); assert.equal(r.restored, 5, JSON.stringify(r)); sameFiles(path.join(txDir, 'genealogies', r.gid));
                const usb = path.join(tmp, 'CLE-USB'); fs.mkdirSync(usb);
                let x = await R.post('inat3_write', {op: 'lan_rx_export', start: true, device: dev.id, name: copyName, dir: usb}); let n = 0;
                while (x.status === 200 && !x.result.done && n++ < 100) x = await R.post('inat3_write', {op: 'lan_rx_export'});
                assert.equal(x.status, 200, JSON.stringify(x)); assert.equal(x.result.done, true); assert.equal(x.result.missing, 0, 'rien ne manque');
                { // un morceau perdu sur l’ordinateur qui a reçu : la copie sur clé le dit
                    const lost = path.join(rxRoot(), 'blobs', blobId(keyOf(), big).slice(0, 2), blobId(keyOf(), big)), usb2 = path.join(tmp, 'CLE-USB-2'); fs.mkdirSync(usb2); fs.renameSync(lost, lost + '.cache');
                    try { let y = await R.post('inat3_write', {op: 'lan_rx_export', start: true, device: dev.id, name: copyName, dir: usb2}); let k = 0; while (y.status === 200 && !y.result.done && k++ < 100) y = await R.post('inat3_write', {op: 'lan_rx_export'}); assert.equal(y.result.missing, 1, JSON.stringify(y.result)); }
                    finally { fs.renameSync(lost + '.cache', lost); }
                }
                const bad = await R.post('inat3_write', {op: 'lan_rx_export', start: true, device: dev.id, name: copyName, dir: path.join(rxDir, 'sauvegardes-recues')}); assert.equal(bad.status, 422, 'jamais dans le dossier des copies reçues');
                const l = await S.post('inat3_write', {op: 'lan_restore_list', source: 'folder', dir: usb}); assert.equal(l.status, 200, JSON.stringify(l)); assert.deepEqual(l.result.copies.map(c => c.name), [copyName]);
                const u = await restoreAll(S, {source: 'folder', dir: usb}, copyName, keyOf()); assert.equal(u.restored, 5); sameFiles(path.join(txDir, 'genealogies', u.gid));
                assert.equal((await S.post('inat3_write', {op: 'lan_restore_list', source: 'folder', dir: tmp})).status, 422, 'un dossier sans copie');
            });
            await t('🖥️ N copies gardées : un bloc encore utilisé par une copie gardée n’est jamais effacé', async () => {
                assert.equal((await S.post('inat3_write', {op: 'lan_settings', keep: 2})).result.keep, 2);
                const sid = blobId(keyOf(), MEDIA['notes/secret.txt']), sf = path.join(rxRoot(), 'blobs', sid.slice(0, 2), sid);
                fs.rmSync(path.join(txDir, 'media', 'notes', 'secret.txt'));
                await pushAll(true); // 3 copies faites → 2 gardées ; la 2e utilise encore le document retiré
                const kept = () => fs.readdirSync(path.join(rxRoot(), 'copies')).filter(f => f.endsWith('.ids'));
                assert.equal(kept().length, 2); assert.ok(fs.existsSync(sf), 'encore utilisé par une copie gardée');
                const allIds = () => kept().flatMap(f => { const b = fs.readFileSync(path.join(rxRoot(), 'copies', f)); const o = []; for (let i = 0; i < b.length; i += 32) o.push(b.subarray(i, i + 32).toString('hex')); return o; });
                for (const id of allIds()) assert.ok(fs.existsSync(path.join(rxRoot(), 'blobs', id.slice(0, 2), id)), 'bloc utilisé présent : ' + id);
                await sleep(1100); await pushAll(true);
                assert.equal(kept().length, 2); assert.ok(!fs.existsSync(sf), 'plus utilisé par aucune copie gardée : effacé');
                for (const id of allIds()) assert.ok(fs.existsSync(path.join(rxRoot(), 'blobs', id.slice(0, 2), id)), 'bloc utilisé présent : ' + id);
                const st = await S.get('inat3', '&op=lan'); assert.ok(st.send.history.length >= 4); assert.equal(st.send.last_error, '');
            });
            await t('🖥️ la place choisie là-bas est prise : message clair, rien n’est abîmé', async () => {
                await R.post('inat3_write', {op: 'lan_receiver', quota_gb: 1});
                const fake = path.join(rxDir, 'sauvegardes-recues', '0000000000000000'); fs.mkdirSync(fake, {recursive: true}); fs.writeFileSync(path.join(fake, 'usage.json'), JSON.stringify({bytes: 2 * 1024 ** 3}));
                fs.writeFileSync(path.join(txDir, 'media', 'nouvelle.jpg'), crypto.randomBytes(5000));
                let r = null, n = 0; do { r = await S.post('inat3_write', {op: 'lan_push', fresh: n === 0}); n++; } while (r.status === 200 && !r.result.done && n < 20);
                assert.equal(r.status, 422, JSON.stringify(r)); assert.match(r.error, /plein.*1 Go/);
                fs.rmSync(fake, {recursive: true}); await R.post('inat3_write', {op: 'lan_receiver', quota_gb: 50});
                const ok = await pushAll(false); assert.equal(ok.done, true, 'reprend une fois la place libérée');
            });
            await t('🖥️ la copie prend aussi les photos à trier, celles des propositions de la famille et les objets 3D des maisons ; un carnet confidentiel est gardé, et l’app dit où il se relit', async () => {
                const hex = () => crypto.randomBytes(16).toString('hex'), runIn = (dir, code, ...args) => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', "require 'lib/paths.php'; require 'lib/bootstrap.php'; " + code, ...args], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', LCNDA_KEYRING_KEY: ''}}); assert.equal(r.status, 0, r.stderr || r.stdout); return r.stdout; };
                const side = {[`a-trier/${hex()}.jpg`]: crypto.randomBytes(3000), [`a-trier/${hex()}-v.jpg`]: crypto.randomBytes(900), [`famille-propositions/${hex()}.png`]: crypto.randomBytes(1200)}, model = `house-models/${hex()}.stl`, foreign = `house-models/${hex()}.stl`, twin = `annexes/a-trier/${hex()}.jpg`;
                side[model] = crypto.randomBytes(4000);
                for (const [rel, b] of Object.entries({...side, [foreign]: Buffer.from('objet d’une autre généalogie'), [`media/${twin}`]: Buffer.from('un dossier « annexes » de mes médias')})) { fs.mkdirSync(path.dirname(path.join(txDir, rel)), {recursive: true}); fs.writeFileSync(path.join(txDir, rel), b); }
                runIn(txDir, String.raw`$p = db(); houses_ensure($p); $p->prepare("INSERT INTO house_models(name, ext, filename) VALUES('Armoire', 'stl', ?)")->execute([$argv[1]]);
                    require_once 'lib/carnets_vie.php'; require_once 'lib/mes_cles.php'; cv_schema($p); $p->prepare("INSERT INTO cv_items(carnet, kind, sealed, uuid) VALUES('sante', 'note', ?, 'u1')")->execute([mes_cles_seal('carnets-vie:sante', '{"title":"Carnet de Germaine"}')]);`, path.basename(model));
                const nMedia = walk(path.join(txDir, 'media')).length, st = await S.get('inat3', '&op=lan'); assert.equal(st.sealed, 1, 'dit avant l’envoi'); assert.equal(st.estimate.files, nMedia + 4, 'l’objet 3D d’une autre généalogie ne part pas');
                const sent = await pushAll(true); assert.equal(sent.files, nMedia + 4); const name = sent.history[0].name;
                const same = (dir, shared, r) => { for (const [rel, b] of Object.entries(side)) { const f = path.join(rel === model ? shared : dir, rel); assert.ok(fs.existsSync(f), rel); assert.ok(fs.readFileSync(f).equals(b), 'identique : ' + rel); } assert.ok(fs.existsSync(path.join(dir, 'media', twin)), 'un dossier « annexes » des médias reste dans les médias'); assert.equal(r.restored, nMedia + 4); assert.equal(r.n_missing + r.n_damaged + r.n_skipped, 0, JSON.stringify(r)); };
                const far = await restoreAll(R, {source: 'local', device: dev.id}, name, keyOf()); same(path.join(rxDir, 'genealogies', far.gid), rxDir, far);
                assert.equal(far.sealed_unreadable, 1, 'illisible ailleurs : dit'); for (const d of ['a-trier', 'famille-propositions']) assert.ok(!fs.existsSync(path.join(rxDir, d)), 'jamais dans la généalogie ouverte là-bas : ' + d);
                assert.ok(!fs.existsSync(path.join(rxDir, foreign)));
                const here = await restoreAll(S, {source: 'remote'}, name, ''); same(path.join(txDir, 'genealogies', here.gid), txDir, here); assert.equal(here.sealed_unreadable, 0, 'sur l’ordinateur d’origine, tout se relit');
                assert.ok((await pushAll(true)).sent < 12000 + fs.statSync(path.join(txDir, 'genealogy.sqlite')).size, 'rien n’a changé : ces fichiers ne repartent pas');
                await S.post('inat3_write', {op: 'lan_settings', scope: 'db'}); const only = await pushAll(true); assert.equal(only.files, 0, '« La généalogie seule » : aucun fichier'); await S.post('inat3_write', {op: 'lan_settings', scope: 'all'});
            });
            await t('🖥️ « Oublier cet ordinateur » se reprend (↶) ; réception recoupée : l’envoi le dit', async () => {
                const f = await S.post('inat3_write', {op: 'lan_forget'}); assert.equal(f.result.target, null); assert.equal(f.result.prev, true);
                assert.equal((await S.post('inat3_write', {op: 'lan_push'})).status, 422);
                assert.ok((await S.post('inat3_write', {op: 'lan_unforget'})).result.target, 'repris');
                await R.post('inat3_write', {op: 'lan_receiver', on: false});
                const r = await S.post('inat3_write', {op: 'lan_push', fresh: true}); assert.equal(r.status, 422); assert.match(r.error, /Recevoir les sauvegardes/);
            });
        } catch (e) { fails++; console.log('✗ deux ordinateurs : mise en place\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); }
        finally {
            for (const k of ['GENEALOGY_TEST', 'LCNDA_I3_TEST_DIAL']) { if (k in oldEnv) process.env[k] = oldEnv[k]; else delete process.env[k]; }
            try { if (gate) await gate.close('quit'); } catch (_) {}
            for (const s of [tx, rx]) { try { if (s) await s.stop(); } catch (_) {} }
            try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
        }
    }

    async function browser() {
        const {start} = require('./prendre-depuis-seed.js');
        const B = await start({viewport: {width: 1440, height: 900}});
        const p = B.page, errors = B.errs, outside = [];
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u)) outside.push(u); });
        const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
        const tables = () => runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo implode(',', db()->query("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'i3%' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`).trim().split('\n').pop();
        const persons = () => Number(runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo db()->query("SELECT count(*) FROM persons")->fetchColumn();`).trim().split('\n').pop());
        try {
            const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
                $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,0,?)");
                foreach ([[4100,'Marcel','LACOMBE','male','living',0],[4101,'Germaine','DURAND','female','living',0],[4102,'Henri','VALOMBRE','male','deceased',0],[4103,'Lucie','MAZAUD','female','living',0]] as $r) { $per->execute($r); }
                $B = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); $D = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='DEAT' LIMIT 1")->fetchColumn();
                $ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
                $y = (int) date('Y'); $ev->execute([4100, $B, (string) ($y - 91), $y - 91, ($y - 91) . '-03-02']); $ev->execute([4101, $B, (string) ($y - 84), $y - 84, ($y - 84) . '-01-01']); $ev->execute([4103, $B, '1990', 1990, '1990-05-05']);
                $ev->execute([4102, $B, '1880', 1880, '1880-01-01']); $ev->execute([4102, $D, '1950', 1950, '1950-01-01']);
                $p->prepare("INSERT INTO media(title,media_type,filename) VALUES('La voix de Germaine','audio','germaine.mp3')")->execute(); $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',4101)")->execute([(int) $p->lastInsertId()]);
                echo 'ok';`);
            assert.match(seeded.split('\n').pop(), /ok$/, seeded);
            await p.goto(B.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.i3 && window.LCNDA_EXT?.tresors?.open, null, {timeout: 60000});
            const api = (op, q = {}) => p.evaluate(([op, q]) => window.LCNDA_APP.api('inat3', {op, ...q}), [op, q]);
            const post = (op, b = {}) => p.evaluate(([op, b]) => window.LCNDA_APP.api('inat3_write', {}, {method: 'POST', body: {op, ...b}}).then(r => r, e => ({error: e.message})), [op, b]);
            const open = async (key, sel) => { await p.evaluate(k => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.tresors.open(k); }, key); await p.waitForSelector(`#workspace ${sel}`, {timeout: 30000}); await sleep(600); };
            const text = () => p.$eval('#workspace', e => e.innerText);
            const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(900); };

            await t('chargement : seulement le petit fichier au départ ; les écrans et la feuille de style à la première ouverture', async () => {
                const r = await p.evaluate(() => ({lazy: !!window.LCNDA_EXT.I3?.views, css: !!document.getElementById('i3-css'), scripts: [...document.scripts].map(s => s.src).filter(s => /inattendues3/.test(s))}));
                assert.equal(r.lazy, false); assert.equal(r.css, false); assert.ok(r.scripts.every(s => /app-inattendues3(-core)?\.js|heritage-diagram-inattendues3\.js/.test(s)), r.scripts.join());
                const keys = await p.evaluate(() => window.LCNDA_EXT.tresorFeatures.map(f => f.key)); for (const k of ['urgence-memoire', 'ma-vie', 'livre-audio', 'guide-matricule', 'mes-chiffres', 'defi-du-jour', 'medailles', 'concours-cousins']) assert.ok(keys.includes(k), k);
                const w = await p.evaluate(() => window.LCNDA_APP.defaultDashboardBlocks.map(b => b[0])); for (const k of ['urgence_memoire', 'defi_du_jour', 'medailles', 'mes_chiffres']) assert.ok(w.includes(k), k);
                const on = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-dashboard-blocks') || '[]')); assert.ok(!JSON.stringify(on).includes('urgence_memoire'), 'rien n’apparaît tout seul au tableau de bord');
            });
            await t('un GET n’écrit rien (ni table, ni fichier de réglage)', async () => {
                for (const op of ['urgence', 'stats', 'defi', 'mavie', 'contest', 'lan']) { const r = await api(op); assert.ok(r && !r.error, op); }
                await api('nearest', {pts: '45.5,2.25;91,0'});
                assert.equal(tables(), ''); for (const f of ['sauvegarde-reseau.json', 'sauvegarde-recue.json']) assert.ok(!fs.existsSync(path.join(B.tmp, f)), f);
            });
            await t('⏳ urgence mémoire : le plus âgé sans souvenir gardé en tête ; « Déjà commencé » ; pas une personne de 36 ans', async () => {
                const u = await api('urgence'); assert.equal(u.people[0].name, 'Marcel LACOMBE'); assert.equal(u.people[0].none, true);
                const g = u.people.find(x => x.name === 'Germaine DURAND'); assert.ok(g && !g.none && g.has.audio === 1); assert.ok(!u.people.some(x => /Lucie|Henri/.test(x.name)));
                assert.equal((await api('urgence', {age: 90})).people.length, 1);
                await open('urgence-memoire', '[data-i3-list] .i3-card'); assert.match(await text(), /Marcel LACOMBE/); assert.match(await text(), /Déjà commencé \(1\)/);
                await p.locator('#workspace details.i3-more > summary').click(); await sleep(300); assert.match(await text(), /Germaine DURAND/);
            });
            await t('📝 ma vie : une réponse gardée toute seule (et relue), « 🖨 » et le texte proposés', async () => {
                await open('ma-vie', '[data-i3-ans]');
                await p.locator('#workspace [data-i3-ans]').first().fill('Je suis né à Valombre, un matin de neige.'); await sleep(2500);
                assert.match(JSON.stringify((await api('mavie')).doc), /un matin de neige/);
                assert.equal(tables().includes('i3_docs'), true, 'la table naît à la première écriture');
                await open('ma-vie', '[data-i3-ans]'); assert.ok(await p.evaluate(() => [...document.querySelectorAll('#workspace [data-i3-ans]')].some(x => /matin de neige/.test(x.value))));
            });
            await t('🎧 livre audio : des chapitres, jamais une personne vivante sans le demander', async () => {
                await open('livre-audio', '[data-i3-af]'); await p.waitForFunction(() => !document.querySelector('#workspace [data-i3-chs] .ui-spinner, #workspace [data-i3-chs] .spinner'), null, {timeout: 30000}).catch(() => {}); await sleep(800);
                assert.doesNotMatch(await p.$eval('#workspace [data-i3-chs]', e => e.innerText), /Marcel LACOMBE|Germaine DURAND|Lucie MAZAUD/);
            });
            await t('🪖 guide du registre matricule : une case expliquée au clic, les abréviations cherchées', async () => {
                await open('guide-matricule', '[data-i3-box]');
                await p.locator('#workspace [data-i3-box="2"]').click(); await sleep(300); const ex = await p.$eval('#workspace [data-i3-explain]', e => e.innerText); assert.match(ex, /classe/i);
                await p.fill('#workspace [data-i3-abq]', 'R.I.T'); await sleep(300); const rows = await p.$$eval('#workspace [data-i3-ab] tr', r => r.map(x => x.innerText)); assert.ok(rows.length >= 1 && rows.every(x => /R\.I\.T|territoriale/i.test(x)), rows.join(' | '));
            });
            await t('📊 mes chiffres : les tuiles et le tableau ; les comptes viennent de la base', async () => {
                const s = await api('stats'); assert.ok(s.months && s.facts && Number(s.facts.persons) >= 4, JSON.stringify(s.facts));
                await open('mes-chiffres', '[data-i3-metric]'); assert.match(await text(), /meilleure semaine|Pas encore assez/i);
            });
            await t('🎯 défi du jour : une tâche (jamais une personne vivante), « ✓ C’est fait » se reprend avec ↶ Annuler', async () => {
                await open('defi-du-jour', '[data-i3-defi]'); const tx = await p.$eval('#workspace [data-i3-defi]', e => e.innerText); assert.doesNotMatch(tx, /Marcel|Germaine|Lucie/);
                const btn = await p.$('#workspace [data-i3-ddone]');
                if (btn) { await btn.click(); await sleep(500); const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-inattendues-3') || '{}')); assert.equal((pr.defi?.done || []).length, 1); await undo(); const pr2 = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-inattendues-3') || '{}')); assert.equal((pr2.defi?.done || []).length, 0); }
            });
            await t('🏅 médailles : éteintes au départ, allumées à la demande (rien n’est envoyé)', async () => {
                await open('medailles', 'input[name=i3-mon]'); assert.equal(await p.$eval('#workspace input[name=i3-mon][value=off]', e => e.checked), true); assert.match(await text(), /éteintes/);
                await p.locator('#workspace input[name=i3-mon][value=on]').check(); await sleep(800);
                assert.equal((await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-inattendues-3') || '{}'))).medals?.on, true);
                await p.locator('#workspace input[name=i3-mon][value=off]').check(); await sleep(300);
            });
            await t('🏆 concours : un GEDCOM compté dans une copie temporaire (rien ajouté à la base), classement, envoi retiré puis repris', async () => {
                const before = persons();
                const c = await post('contest_save', {name: 'Concours de Noël', start: '2026-12-01', end: '2026-12-31', prize: 'le gâteau'}); const cid = c.result?.id; assert.ok(cid, JSON.stringify(c));
                const up = await p.evaluate(async ([cid, ged]) => { const fd = new FormData(); fd.append('op', 'entry_file'); fd.append('contest_id', String(cid)); fd.append('cousin', 'Paul LACOMBE'); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('file', new File([ged], 'paul.ged', {type: 'text/plain'}));
                    const r = await fetch('api.php?action=inat3_write', {method: 'POST', body: fd, headers: {'X-CSRF-Token': window.LCNDA_APP.state.csrf, Accept: 'application/json'}}); return [r.status, await r.json()]; }, [cid, GED]);
                assert.equal(up[0], 200, JSON.stringify(up[1])); const e = up[1].result; assert.ok(e.id && ['acts', 'photos', 'ancestors', 'facts'].every(k => Number.isInteger(e[k]) && e[k] >= 0), JSON.stringify(e)); assert.ok(e.ancestors + e.facts + e.acts > 0, 'des trouvailles comptées');
                assert.equal(persons(), before, 'rien n’est ajouté à la généalogie');
                assert.equal((await post('entry_add', {contest_id: cid, cousin: 'Anne DURAND', acts: 1})).result?.id > 0, true);
                assert.equal((await post('entry_add', {contest_id: cid, cousin: ''})).error ? 1 : 0, 1, 'le nom du cousin est demandé');
                await open('concours-cousins', '[data-i3-board]'); const tx = await text(); assert.match(tx, /Paul LACOMBE/); assert.match(tx, /Anne DURAND/); assert.doesNotMatch(tx, /Auguste|Benoît/, 'jamais les noms reçus');
                await post('entry_delete', {id: e.id}); assert.ok(!(await api('contest')).entries.some(x => x.id === e.id)); await post('entry_restore', {id: e.id}); assert.ok((await api('contest')).entries.some(x => x.id === e.id));
            });
            await t('🖥️ Réglages → Sauvegarde vers un autre ordinateur : la page, réception coupée, une adresse d’Internet refusée', async () => {
                await p.evaluate(() => window.LCNDA_EXT.maintenance.sauvegarde_reseau()); await p.waitForSelector('#workspace [data-i3-pair]', {timeout: 30000}); await sleep(500);
                assert.equal(await p.$eval('#workspace input[name=i3-rx][value=off]', e => e.checked), true);
                assert.ok(await p.$('#workspace [data-i3-restore] [data-i3-rfolder]'), '↩ Revenir à une copie, depuis un dossier');
                assert.match(await text(), /Place prise par les copies reçues/);
                assert.ok((await post('lan_pair_start', {host: '8.8.8.8:8080'})).error); assert.ok((await post('lan_pair_start', {host: 'exemple.org:80'})).error);
                const out = outside.filter(u => !/tile\.openstreetmap|(commons|thumb|upload)\.wikimedia\.org/.test(u)); assert.ok(!out.length, out.join());
            });
            await t('📸 la page de visite sur le téléphone : photo floue signalée, vue sautée signalée, numéro qui avance', async () => {
                const T0 = await p.evaluate(() => { const T = window.LCNDA_I18N ? s => window.LCNDA_I18N.t(s) : s => s; return {blurry: T('📸 Photo floue : reprends-la avant de tourner la page.'), skipped: T('Vue sautée ? {n} vue(s) manquent à partir de la vue {from}.')}; });
                const TT = Object.fromEntries(VISIT.PAGE_TEXTS.map(k => [k, k])); Object.assign(TT, {blurry: T0.blurry, skipped: T0.skipped, same: 'same {n}', view_short: 'vue {n}', expected: 'attendue {n}', kept: 'gardé {time}', saved: '{name}'});
                const html = VISIT.visitPageHtml({visit: 'i3t', format: 'lcnda-visite', items: [{id: 'a', cote: '3E 12', title: 'Naissance de Jean MAZAUD vue 12'}]}, TT);
                const vp = await p.context().newPage(); const perr = []; vp.on('pageerror', e => perr.push(String(e)));
                await vp.route('**/i3-visite-essai.html', r => r.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: html}));
                await vp.goto(B.base.replace(/\/?$/, '/') + 'i3-visite-essai.html'); await vp.waitForSelector('.vm-c input[type=file]', {state: 'attached'});
                assert.equal(await vp.$eval('.vm-c input[type=number]', e => e.value), '12', 'vue attendue lue dans la cote');
                await vp.setInputFiles('.vm-c input[type=file]', {name: 'a.png', mimeType: 'image/png', buffer: png(64, 64, () => 128)});
                await vp.waitForFunction(() => /vm-hint is-warn/.test(document.querySelector('.vm-c .vm-hint')?.className || ''), null, {timeout: 15000});
                assert.match(await vp.$eval('.vm-c .vm-hint', e => e.textContent), /floue|blurry/i); assert.equal(await vp.$eval('.vm-c input[type=number]', e => e.value), '13', 'le numéro avance');
                await vp.fill('.vm-c input[type=number]', '16');
                await vp.setInputFiles('.vm-c input[type=file]', {name: 'b.png', mimeType: 'image/png', buffer: png(64, 64, (x, y) => ((x + y) % 2 ? 255 : 0))});
                await vp.waitForFunction(() => /16|vue/.test(document.querySelector('.vm-c .vm-hint')?.textContent || '') && document.querySelectorAll('.vm-c figure').length === 2, null, {timeout: 15000});
                const h2 = await vp.$eval('.vm-c .vm-hint', e => e.textContent); assert.match(h2, /3/); assert.doesNotMatch(h2, /floue/i, 'le damier est net : ' + h2);
                const caps = await vp.$$eval('.vm-c figcaption', f => f.map(x => x.textContent)); assert.ok(caps.some(c => /vue 12/.test(c) && /blur_short/.test(c)) && caps.some(c => /vue 16/.test(c)), caps.join(' | '));
                assert.deepEqual(perr, []); await vp.close();
            });
            await t('390 px, clair et sombre : rien ne dépasse', async () => {
                await p.setViewportSize({width: 390, height: 844}); const bad = [];
                for (const theme of ['light', 'dark']) {
                    await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                    for (const [k, sel] of [['urgence-memoire', '[data-i3-list]'], ['ma-vie', '[data-i3-ans]'], ['livre-audio', '[data-i3-af]'], ['guide-matricule', '[data-i3-box]'], ['mes-chiffres', '[data-i3-metric]'], ['defi-du-jour', '[data-i3-defi]'], ['medailles', 'input[name=i3-mon]'], ['concours-cousins', '[data-i3-board]']]) {
                        await open(k, sel); const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 392) bad.push(`${theme} ${k} : ${w}px`);
                    }
                    await p.evaluate(() => window.LCNDA_EXT.maintenance.sauvegarde_reseau()); await p.waitForSelector('#workspace [data-i3-pair]'); await sleep(400);
                    const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 392) bad.push(`${theme} réglages : ${w}px`);
                }
                await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
                assert.deepEqual(bad, []);
            });
            await t('exports (GEDCOM, JSON) : ni « Ma vie », ni concours', async () => {
                for (const a of ['export_gedcom', 'export_json']) { const body = await p.evaluate(async a => (await fetch('api.php?action=' + a)).text(), a); assert.ok(!body.includes('matin de neige') && !body.includes('Concours de Noël'), a); }
            });
            await t('consultation : rien n’est lu (« locked »), tout est refusé (423), aucun nom de proche âgé à l’écran, rien n’est envoyé', async () => {
                const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
                try {
                    await p.goto(B.base, {timeout: 90000}); await p.waitForFunction(() => window.LCNDA_EXT?.i3 && window.LCNDA_EXT?.tresors?.open && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                    const posted = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) posted.push(q.url()); }; p.on('request', on);
                    for (const op of ['urgence', 'stats', 'mavie', 'contest', 'lan', 'defi']) { const r = await api(op); assert.equal(r.locked, true, op); assert.doesNotMatch(JSON.stringify(r), /Marcel|matin de neige|Concours/, op); }
                    for (const [k, sel] of [['urgence-memoire', '.i3-page'], ['ma-vie', '.i3-page'], ['concours-cousins', '.i3-page'], ['guide-matricule', '[data-i3-box]']]) { await open(k, sel); await sleep(500); assert.doesNotMatch(await text(), /Marcel LACOMBE|matin de neige|Paul LACOMBE/, k); }
                    p.off('request', on); assert.deepEqual(posted, []);
                    const w = await p.evaluate(async () => { const r = await fetch('api.php?action=inat3_write', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({op: 'lan_receiver', on: true, csrf: window.LCNDA_APP.state.csrf})}); return r.status; });
                    assert.ok([403, 423].includes(w), String(w));
                    for (const op of ['lan_restore_list', 'lan_restore_start', 'lan_rx_export', 'lan_push']) { const st = await p.evaluate(async op => (await fetch('api.php?action=inat3_write', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({op, source: 'local', csrf: window.LCNDA_APP.state.csrf})})).status, op); assert.ok([403, 423].includes(st), op + ' ' + st); }
                } finally {
                    await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                    await p.goto(B.base, {timeout: 90000}); await p.waitForFunction(() => window.LCNDA_EXT?.i3 && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                }
            });
            await t('aucune requête au-dehors', () => assert.deepEqual(outside.filter(u => !/tile\.openstreetmap|(commons|thumb|upload)\.wikimedia\.org/.test(u)), []));
            await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
        } finally { await B.stop(); }
    }
})();
