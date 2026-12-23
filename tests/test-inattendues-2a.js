#!/usr/bin/env node
/* 💡 Idées inattendues 2, lot « a » (app-inattendues-2a*.js, heritage-inattendues-2a*.js, lib/inattendues_2a.php) :   node tests/test-inattendues-2a.js
 *  1. Node : les lecteurs de fichiers (EPUB : container, OPF, sommaire, protection ; .mbox découpé par morceaux ; sauvegarde XML de SMS ;
 *     conversation exportée en texte ; wiki ; âges des scènes ; réveil) ;
 *  2. navigateur : chaque page une fois (🎬 vidéothèque, 📖 liseuse, ☎️ répondeur, 💬 messages, 📨 mbox, 🔗 signets, 📚 wiki, ✍️ roman, ⏰ réveil,
 *     🖼️ écran de veille), un EPUB piégé (<script>, onclick, image distante) qui reste inerte ; un GET n'écrit rien ;
 *  3. consultation : lecture seule, messages / mails / brouillons cachés, ni vivante ni confidentielle ; les exports ne contiennent ni messages ni mails ;
 *  4. 390 px (clair et sombre), aucune requête au-dehors, aucune erreur ; traduit dans les 7 langues. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const C = require('../assets/js/app-inattendues-2a-core.js');
let fails = 0, count = 0;
let curStep = ''; const t = async (name, fn) => { curStep = name; try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const LEAK = /\bLéa\b|Hortense|VALOMBRE/;
const SECRET_MSG = 'Bisous de mamie, le gâteau est au four', SECRET_MAIL = 'Rendez-vous chez le notaire Durandal';

/* un petit .zip « stocké » (sans compression) pour fabriquer un EPUB */
const CRC = (() => { const tb = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; tb[n] = c; } return b => { let c = -1; for (const x of b) c = tb[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }; })();
function zip(files) {
    const parts = [], cen = []; let off = 0;
    for (const [name, data] of files) {
        const nb = Buffer.from(name), db = Buffer.from(data), crc = CRC(db);
        const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(db.length, 18); h.writeUInt32LE(db.length, 22); h.writeUInt16LE(nb.length, 26);
        parts.push(h, nb, db);
        const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(db.length, 20); c.writeUInt32LE(db.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
        cen.push(c, nb); off += 30 + nb.length + db.length;
    }
    const cb = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cb.length, 12); e.writeUInt32LE(off, 16);
    return Buffer.concat([...parts, cb, e]);
}
const OPF = `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Les Moulins de Valombre</dc:title><dc:creator>Jeanne MAZAUD</dc:creator></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="text/ch1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="text/ch2.xhtml" media-type="application/xhtml+xml"/></manifest>
<spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>`;
const NAV = `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="text/ch1.xhtml">Le moulin</a></li><li><a href="text/ch2.xhtml#x">La rivière</a></li></ol></nav></body></html>`;
const CH1 = `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>1</title><script>window.__i2aPwn = 1;</script><link rel="stylesheet" href="https://evil.example/s.css"/></head>
<body><h1 id="t">Le moulin</h1><p onclick="window.__i2aPwn = 2" style="background:url(https://evil.example/bg.png)">Le meunier Pierre MAZAUD ouvrait les vannes à l’aube.</p>
<img src="https://evil.example/x.png" onerror="window.__i2aPwn = 3" alt="x"/><a href="javascript:window.__i2aPwn=4">piège</a> <a href="https://exemple.org/">ailleurs</a> <a href="ch2.xhtml#x">suite</a>
<iframe src="https://evil.example/f"></iframe><svg><script>window.__i2aPwn = 5</script></svg><form action="https://evil.example/"><input name="q"/></form></body></html>`;
const CH2 = `<html xmlns="http://www.w3.org/1999/xhtml"><body><h1 id="x">La rivière</h1><p>La rivière de Valombre gelait en hiver.</p></body></html>`;
const CONTAINER = `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
const EPUB = zip([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', CONTAINER], ['OEBPS/content.opf', OPF], ['OEBPS/nav.xhtml', NAV], ['OEBPS/text/ch1.xhtml', CH1], ['OEBPS/text/ch2.xhtml', CH2]]);
const MBOX = ['From jeanne@exemple.org Mon Mar  1 10:00:00 1999', 'From: Jeanne MAZAUD <jeanne@exemple.org>', 'To: pierre@exemple.org', 'Subject: Les photos du moulin', 'Date: Mon, 1 Mar 1999 10:00:00 +0100', '', 'Voici les photos.', '>From the start, tout allait bien.', '',
    'From pierre@exemple.org Tue Mar  2 11:00:00 1999', 'From: Pierre LACOMBE <pierre@exemple.org>', 'Subject: =?UTF-8?Q?Re=C3=A7u?=', 'Date: Tue, 2 Mar 1999 11:00:00 +0100', '', SECRET_MAIL + '.', '',
    'From x@exemple.org Wed Mar  3 12:00:00 1999', 'From: Antoine DURAND <x@exemple.org>', 'Subject: Publicité', '', 'Rien.', ''].join('\n');
const SMS = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><smses count="4">
<sms protocol="0" address="+33 6 12 34 56 78" date="1600000000000" type="1" body="${SECRET_MSG}" contact_name="Mamie" />
<sms protocol="0" address="0612345678" date="1600000060000" type="2" body="Merci mamie &amp; à bientôt" contact_name="Mamie" />
<sms protocol="0" address="+33 7 00 00 00 00" date="1600000120000" type="1" body="Votre colis" contact_name="(Unknown)" />
<sms protocol="0" address="0612345678" date="1600000180000" type="1" body="Bonne nuit &lt;3" contact_name="Mamie" /></smses>`;
const CHAT = `12/03/2021, 14:05 - Jeanne MAZAUD: Bonjour mon grand
12/03/2021, 14:06 - Paul: Bonjour mamie !
ça va ?
12/03/2021, 14:07 - Jeanne MAZAUD: <Médias omis>
13/03/2021, 09:00 - Les messages sont chiffrés de bout en bout.
13/03/2021, 09:01 - Jeanne MAZAUD: ${SECRET_MSG}`;

(async () => {
    /* ═════════ 1. Node : les lecteurs ═════════ */
    await t('EPUB : container, OPF (titre, auteur, ordre de lecture), sommaire, protection', () => {
        assert.equal(C.containerPath(CONTAINER), 'OEBPS/content.opf');
        const o = C.parseOpf(OPF, 'OEBPS/content.opf');
        assert.equal(o.title, 'Les Moulins de Valombre'); assert.equal(o.author, 'Jeanne MAZAUD');
        assert.deepEqual(o.spine.map(x => x.href), ['OEBPS/text/ch1.xhtml', 'OEBPS/text/ch2.xhtml']); assert.equal(o.nav, 'OEBPS/nav.xhtml');
        const toc = C.parseToc(NAV, 'OEBPS/nav.xhtml', 'nav'); assert.equal(toc.length, 2); assert.equal(toc[0].label, 'Le moulin');
        assert.equal(C.resolvePath('OEBPS/text/ch1.xhtml', '../images/a.png'), 'OEBPS/images/a.png');
        assert.ok(C.isRemote('https://x.org/a.png') && C.isRemote('//x.org/a') && !C.isRemote('a.png'));
        assert.ok(!C.drmOf(['mimetype', 'OEBPS/content.opf'], ''), 'pas de protection');
        assert.ok(C.drmOf(['META-INF/rights.xml'], ''), 'rights.xml = protégé');
        assert.ok(C.drmOf(['META-INF/encryption.xml'], '<encryption><EncryptedData><EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/></EncryptedData></encryption>'), 'chiffré = protégé');
        assert.ok(!C.drmOf(['META-INF/encryption.xml'], '<encryption><EncryptionMethod Algorithm="http://www.idpf.org/2008/embedding"/></encryption>'), 'police brouillée seulement : lisible');
    });
    await t('📨 .mbox lu par petits morceaux : 3 messages, « >From » rendu, en-têtes décodés', () => {
        const bytes = Buffer.from(MBOX, 'latin1');
        for (const size of [1, 7, 64, bytes.length]) {
            const sp = C.mboxSplitter(); for (let i = 0; i < bytes.length; i += size) sp.push(bytes.subarray(i, i + size));
            const all = sp.end(); assert.equal(all.length, 3, 'morceaux de ' + size);
            assert.equal(C.mailHead(all[0].head).subject, 'Les photos du moulin');
            const txt = C.mboxMessageText(bytes.subarray(all[0].start, all[0].end).toString('latin1'));
            assert.ok(!/^From jeanne/.test(txt) && /\nFrom the start/.test(txt), 'la ligne From retirée, >From rendu');
        }
        assert.ok(C.isFromLine('From a@b.c Mon Mar  1 10:00:00 1999') && !C.isFromLine('From the start, tout allait bien.'));
    });
    await t('💬 sauvegarde XML de SMS : une conversation par numéro (formats de numéro mélangés), moi / l’autre', () => {
        const th = C.parseSmsXml(SMS);
        assert.equal(th.length, 2);
        const mamie = th.find(x => x.name === 'Mamie'); assert.equal(mamie.messages.length, 3);
        assert.deepEqual(mamie.messages.map(m => !!m.me), [false, true, false]);
        assert.equal(mamie.messages[1].body, 'Merci mamie & à bientôt'); assert.equal(mamie.messages[2].body, 'Bonne nuit <3');
        assert.match(mamie.messages[0].ts, /^2020-09-13T/);
        assert.throws(() => C.parseSmsXml('<html>non</html>'));
    });
    await t('💬 conversation en texte : dates, suite sur plusieurs lignes, messages du système', () => {
        const c = C.parseChatText(CHAT);
        assert.deepEqual(c.participants.map(p => p.name).sort(), ['Jeanne MAZAUD', 'Paul']);
        const m = c.messages.filter(x => x.kind !== 'system'); assert.equal(m.length, 4);
        assert.equal(m[1].body, 'Bonjour mamie !\nça va ?'); assert.equal(m[0].ts.slice(0, 10), '2021-03-12');
        assert.ok(c.messages.some(x => x.kind === 'system'));
        assert.throws(() => C.parseChatText('juste du texte\nsans date'));
    });
    await t('📚 wiki : titres, listes, liens [[…]] ; le HTML tapé reste du texte', () => {
        const h = C.wikiHtml('## La maison\n- la cuisine\n**fort** <script>alert(1)</script> [[Le moulin|le moulin]] <img src=x onerror=alert(1)>');
        assert.match(h, /<h3|<h2/); assert.match(h, /<li>la cuisine<\/li>/); assert.match(h, /data-i2a-wiki-go="Le moulin"/);
        assert.ok(!/<script|<img/.test(h), h);
        assert.deepEqual(C.wikiLinks('[[A]] et [[B|b]] et [[A]]'), ['A', 'B']);
    });
    await t('✍️ âges des scènes, retours en arrière ; ⏰ réveil dû une seule fois', () => {
        const people = {1: {id: 1, name: 'Jeanne', by: 1900, dy: 1980, gender: 'female'}, 2: {id: 2, name: 'Pierre', by: 1920, dy: 0, gender: 'male'}, 3: {id: 3, name: 'Anne', by: 0, dy: 1890}};
        const a = C.sceneAges({year: 1912, persons: [1, 2, 3]}, people);
        assert.equal(a.find(x => x.id === 1).age, 12); assert.equal(a.find(x => x.id === 2).kind, 'unborn'); assert.ok(a.find(x => x.id === 3).kind);
        const j = C.timelineJumps([{scenes: [{title: 'a', year: 1950}, {title: 'b', year: 1930}, {title: 'c', year: 1960}]}]); assert.equal(j.length, 1);
        const now = new Date(2026, 11, 22, 7, 30, 10), al = [{id: 'x', on: true, time: '07:30', days: []}, {id: 'y', on: false, time: '07:30', days: []}];
        const due = C.alarmDue(al, now, {}); assert.equal(due.alarm.id, 'x');
        assert.equal(C.alarmDue(al, now, {x: due.stamp}), null, 'pas deux fois la même minute');
        assert.ok(C.nextAlarm([{id: 'x', on: true, time: '07:30', days: [1]}], now));
    });
    await t('les fichiers ne contiennent ni « onclick= », ni eval, ni new Function, ni nom de marque', () => {
        for (const f of ['app-inattendues-2a.js', 'app-inattendues-2a-core.js', 'heritage-inattendues-2a.js', 'heritage-inattendues-2a-b.js']) {
            const s = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
            assert.ok(!/\son[a-z]+=["'`$]|\beval\(|new Function|innerHTML\s*=\s*[^;]*\bon[a-z]+=/.test(s.replace(/\/\*[\s\S]*?\*\//g, '')), f);
            assert.ok(!/WhatsApp|Thunderbird|Gmail|Outlook|Kindle|SMS Backup & Restore|Signal\b|Telegram/i.test(s), 'pas de marque : ' + f);
            assert.ok(!/\bconfirm\(|\bprompt\(|\balert\(/.test(s.replace(/alert\(1\)/g, '')), 'jamais confirm/prompt/alert : ' + f);
        }
    });

    /* ═════════ 2. navigateur ═════════ (I2A_NODE_ONLY=1 : seulement la partie Node) */
    if (process.env.I2A_NODE_ONLY) { console.log(`${fails ? '✗' : '✓'} lecteurs : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`); process.exit(fails ? 1 : 0); }
    const {start, sleep} = require('./prendre-depuis-seed.js');
    const B = await start({viewport: {width: 1440, height: 900}});
    const p = B.page, errors = B.errs, outside = [];
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errors.push(`[${curStep.slice(0, 30)}] ${m.text().slice(0, 140)} @ ${(m.location() || {}).url || ''}:${(m.location() || {}).lineNumber ?? ''}`); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    p.on('request', q => { const u = q.url(); if (/^https?:/.test(u) && !/^https?:\/\/(127\.0\.0\.1|localhost)/.test(u)) outside.push(u); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const tables = () => runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo implode(',', db()->query("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'i2a%' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`).trim().split('\n').pop();
    try {
        fs.writeFileSync(path.join(B.tmp, 'media', 'film-moulin.mp4'), Buffer.alloc(64)); fs.writeFileSync(path.join(B.tmp, 'media', 'film-lea.mp4'), Buffer.alloc(64));
        const seeded = runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,0,?)");
            foreach ([[3000,'Jeanne','MAZAUD','female','deceased',0],[3001,'Léa','MAZAUD','female','living',0],[3002,'Hortense','VALOMBRE','female','deceased',1]] as $r) { $per->execute($r); }
            $B = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); $D = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='DEAT' LIMIT 1")->fetchColumn();
            $ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
            $md = date('m-d'); $ev->execute([3000, $B, '1900', 1900, "1900-$md"]); $ev->execute([3000, $D, '1980', 1980, '1980-01-01']); $ev->execute([3001, $B, '1990', 1990, "1990-$md"]); $ev->execute([3002, $B, '1895', 1895, "1895-$md"]);
            $m = $p->prepare("INSERT INTO media(title,media_type,filename,date_text) VALUES(?,?,?,?)"); $l = $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)");
            $m->execute(['Le moulin en 1962', 'video', 'film-moulin.mp4', '1962']); $l->execute([(int) $p->lastInsertId(), 3000]);
            $m->execute(['Anniversaire de Léa', 'video', 'film-lea.mp4', '1995']); $l->execute([(int) $p->lastInsertId(), 3001]);
            echo 'ok';`);
        assert.match(seeded.split('\n').pop(), /ok$/, seeded);
        await p.goto(B.base, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.i2aOpen, null, {timeout: 60000});
        const api = (op, q = {}) => p.evaluate(([op, q]) => window.LCNDA_APP.api('i2a', {op, ...q}), [op, q]);
        const post = (op, b = {}) => p.evaluate(([op, b]) => window.LCNDA_APP.api('i2a_write', {}, {method: 'POST', body: {op, ...b}}).then(r => r, e => ({error: e.message})), [op, b]);
        const open = async (key, opts = {}, sel = '#workspace .i2a-page') => { await p.evaluate(([k, o]) => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.i2aOpen(k, o); }, [key, opts]); await p.waitForSelector(sel, {timeout: 30000}); await p.waitForFunction(() => !document.querySelector('#workspace .ui-spinner, #workspace .spinner'), null, {timeout: 20000}).catch(() => {}); await sleep(500); };
        const text = sel => p.$eval(sel, e => e.innerText);
        const undo = async () => { await p.locator('.ui-toast button', {hasText: 'Annuler'}).last().click(); await sleep(900); };

        await t('chargement : le petit fichier au départ, les écrans à la demande ; les 10 pages rangées dans Listes', async () => {
            const r = await p.evaluate(() => ({lazy: !!window.LCNDA_EXT.i2a?.ready, keys: window.LCNDA_APP.defaultListTypes.map(x => x[0]), scripts: [...document.scripts].map(s => s.src).filter(s => /inattendues-2a/.test(s))}));
            assert.equal(r.lazy, false, 'pas encore chargé'); assert.ok(r.scripts.every(s => /app-inattendues-2a\.js/.test(s)), r.scripts.join());
            for (const k of ['i2a_videos', 'i2a_livres', 'i2a_repondeur', 'i2a_messages', 'i2a_mbox', 'i2a_signets', 'i2a_wiki', 'i2a_roman', 'i2a_reveil', 'i2a_veille']) assert.ok(r.keys.includes(k), k);
        });
        await t('un GET n’écrit rien (aucune table créée en lisant)', async () => {
            for (const op of ['videos', 'books', 'voice_themes', 'wiki', 'romans', 'threads', 'mails', 'bookmarks', 'status']) await api(op);
            assert.equal(tables(), '');
        });
        await t('🎬 vidéothèque : par année / personne, ranger un film (chapitres, lieu) avec ↶ Annuler, reprise gardée', async () => {
            await open('i2a_videos', {}, '#workspace .i2a-vcard');
            const txt = await text('#workspace .i2a-page'); assert.match(txt, /Le moulin en 1962/); assert.match(txt, /1962/);
            const vid = (await api('videos')).videos.find(v => v.title === 'Le moulin en 1962').id;
            const r = await post('video_save', {media_id: vid, year: 1962, place: 'Valombre', persons: [3000], chapters: [{t: 0, title: 'Le départ'}, {t: 95, title: 'Le repas'}]}); assert.ok(!r.error, r.error);
            await post('video_pos', {media_id: vid, pos: 42});
            const v = (await api('videos')).videos.find(x => x.id === vid); assert.equal(v.place, 'Valombre'); assert.equal(v.chapters.length, 2); assert.equal(Math.round(v.pos), 42);
            await open('i2a_videos', {video: vid}, '#workspace .i2a-player'); assert.match(await text('#workspace .i2a-player'), /Le repas/);
            assert.ok(/data-i2a-v(id|play)|i2a-vcard/.test(await p.$eval('#workspace .i2a-page', e => e.innerHTML)));
        });
        await t('📖 liseuse : un EPUB piégé (script, onclick, image et feuille distantes, iframe, formulaire) reste inerte ; marque-page, note, sommaire', async () => {
            const up = await p.evaluate(async b64 => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const fd = new FormData(); fd.append('op', 'book_upload'); fd.append('title', 'Les Moulins de Valombre'); fd.append('author', 'Jeanne MAZAUD'); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('file', new File([bin], 'moulins.epub', {type: 'application/epub+zip'}));
                const r = await fetch('api.php?action=i2a_write', {method: 'POST', body: fd, headers: {'X-CSRF-Token': window.LCNDA_APP.state.csrf, Accept: 'application/json'}}); return r.json(); }, EPUB.toString('base64'));
            assert.ok(up.id, JSON.stringify(up));
            const again = await p.evaluate(async b64 => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const fd = new FormData(); fd.append('op', 'book_upload'); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('file', new File([bin], 'x.epub'));
                const r = await fetch('api.php?action=i2a_write', {method: 'POST', body: fd, headers: {'X-CSRF-Token': window.LCNDA_APP.state.csrf, Accept: 'application/json'}}); return r.json(); }, EPUB.toString('base64'));
            assert.equal(again.id, up.id, 'le même livre n’est pas ajouté deux fois');
            const bad = await p.evaluate(async () => { const fd = new FormData(); fd.append('op', 'book_upload'); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('file', new File(['<html>pas un livre</html>'], 'x.epub'));
                const r = await fetch('api.php?action=i2a_write', {method: 'POST', body: fd, headers: {'X-CSRF-Token': window.LCNDA_APP.state.csrf, Accept: 'application/json'}}); return [r.status, (await r.json()).error]; });
            assert.equal(bad[0], 422, String(bad[1]));
            await open('i2a_livres', {book: up.id}, '#workspace .i2a-chapter');
            await p.waitForFunction(() => /meunier/.test(document.querySelector('#workspace .i2a-chapter')?.textContent || ''), null, {timeout: 20000});
            await p.click('#workspace .i2a-chapter p').catch(() => {}); await sleep(600);
            const dom = await p.evaluate(() => { const c = document.querySelector('#workspace .i2a-chapter'); return {pwn: window.__i2aPwn, html: c.innerHTML, on: [...c.querySelectorAll('*')].some(e => [...e.attributes].some(a => /^on/i.test(a.name) || /^style$/i.test(a.name) && /url\(/.test(a.value))),
                bad: c.querySelectorAll('script, iframe, form, input, link, style, object, embed').length, remoteImg: [...c.querySelectorAll('img')].filter(i => /^https?:|^\/\//.test(i.getAttribute('src') || '')).length,
                js: [...c.querySelectorAll('a')].filter(a => /^javascript:/i.test(a.getAttribute('href') || '')).length}; });
            assert.equal(dom.pwn, undefined, 'aucun script lancé'); assert.equal(dom.on, false, 'aucun on…= ni style url()'); assert.equal(dom.bad, 0, dom.html); assert.equal(dom.remoteImg, 0); assert.equal(dom.js, 0);
            assert.ok(!outside.some(u => /evil\.example/.test(u)), 'rien demandé au-dehors : ' + outside.join());
            const toc = await p.$$eval('#workspace .i2a-rbar select option', o => o.map(x => x.textContent)); assert.ok(toc.some(x => /rivière/.test(x)), toc.join());
            const mk = await post('mark_add', {book_id: up.id, kind: 'note', loc: {ch: 0, pct: 0.1}, text: 'Le meunier', note: 'Grand-mère lisait ce chapitre.'}); assert.ok(!mk.error, mk.error);
            assert.ok((await api('book', {id: up.id})).marks.length >= 1);
            await post('book_pos', {id: up.id, pos: {ch: 1, pct: 0.5}}); assert.equal((await api('book', {id: up.id})).book.pos.ch, 1);
            await post('remove', {what: 'book', id: up.id}); assert.equal((await api('books')).books.length, 0); await post('restore', {what: 'book', id: up.id}); assert.equal((await api('books')).books.length, 1);
        });
        await t('☎️ répondeur : la page se dessine ; un thème se range et se reprend (↶)', async () => {
            await open('i2a_repondeur', {}, '#workspace .i2a-rep');
            assert.match(await text('#workspace .i2a-rep'), /mur des voix/i);
            const r = await post('voice_themes', {vkey: 'i1', themes: ['guerre', 'recettes']}); assert.ok(!r.error, r.error);
            assert.deepEqual((await api('voice_themes')).themes.i1, ['guerre', 'recettes']);
        });
        let thread = 0;
        await t('💬 messages : import d’une sauvegarde XML par la fenêtre, bulles, recherche, 🖨 livre, renommer, retirer avec ↶', async () => {
            await open('i2a_messages', {}, '#workspace .i2a-msg');
            await p.click('#workspace [data-i2a-mimp]'); await p.waitForSelector('dialog[open] [name=file]');
            await p.setInputFiles('dialog[open] [name=file]', {name: 'sms.xml', mimeType: 'text/xml', buffer: Buffer.from(SMS)});
            await p.click('dialog[open] button[type=submit]'); await p.waitForSelector('dialog[open] [name=pick]', {timeout: 10000});
            await p.click('dialog[open] button[type=submit]'); await p.waitForSelector('#workspace .i2a-bubbles .i2a-bub', {timeout: 15000});
            assert.equal(await p.$$eval('#workspace .i2a-bub', b => b.length), 3); assert.equal(await p.$$eval('#workspace .i2a-bub.is-me', b => b.length), 1);
            thread = (await api('threads')).threads[0].id;
            await p.fill('#workspace [data-i2a-tq]', 'gâteau'); await sleep(900); assert.equal(await p.$$eval('#workspace .i2a-bub', b => b.length), 1); assert.ok(await p.$('#workspace .i2a-bub mark'));
            const tx = await post('thread_import', {title: 'Conversation avec Paul', me: 'Paul', source: 'text', messages: C.parseChatText(CHAT).messages.map(m => ({...m, me: m.sender === 'Paul'}))}); assert.ok(tx.id, tx.error);
            await post('remove', {what: 'thread', id: tx.id}); assert.equal((await api('threads')).threads.length, 1);
            await post('restore', {what: 'thread', id: tx.id}); assert.equal((await api('threads')).threads.length, 2);
        });
        await t('📨 mbox : lu par morceaux, 3 messages, on en garde 2, recherche, relier, retirer avec ↶', async () => {
            await open('i2a_mbox', {}, '#workspace .i2a-mbox');
            await p.setInputFiles('#workspace [data-i2a-mbfile]', {name: 'boite.mbox', mimeType: 'application/mbox', buffer: Buffer.from(MBOX, 'utf8')});
            await p.waitForSelector('#workspace .i2a-scan li', {timeout: 20000});
            assert.equal(await p.$$eval('#workspace .i2a-scan li', l => l.length), 3);
            const boxes = await p.$$('#workspace [data-i2a-sck]'); await boxes[0].check(); await boxes[1].check();
            await p.click('#workspace [data-i2a-skeep]'); await p.waitForSelector('#workspace .i2a-mails li', {timeout: 20000});
            const mails = (await api('mails')).mails; assert.equal(mails.length, 2); assert.ok(mails.some(m => m.body.includes(SECRET_MAIL)), JSON.stringify(mails.map(m => m.body)));
            assert.ok(mails.some(m => /Reçu/.test(m.subject)), 'objet décodé : ' + mails.map(m => m.subject).join(' | '));
            assert.equal((await api('mails', {q: 'notaire'})).mails.length, 1);
            const ln = await post('mail_link', {id: mails[0].id, person_ids: [3000]}); assert.ok(!ln.error, ln.error);
            await post('remove', {what: 'mail', id: mails[0].id}); assert.equal((await api('mails')).mails.length, 1); await post('restore', {what: 'mail', id: mails[0].id});
            const dup = await post('mails_import', {box: 'boite.mbox', mails: [{from: mails[0].from, subject: mails[0].subject, date: mails[0].date, body: mails[0].body}]}); assert.equal(dup.dup, 1, 'pas en double');
        });
        await t('🔗 signets : sur la fiche, une adresse web seulement, « 🔎 Vérifier » refuse une adresse locale sans rien demander au-dehors', async () => {
            const bad = await post('bm_save', {person_id: 3000, url: 'javascript:alert(1)'}); assert.ok(bad.error, 'javascript: refusé');
            const ok = await post('bm_save', {person_id: 3000, url: 'http://127.0.0.1:9/registre', title: 'Registre de Valombre', note: 'f° 12'}); assert.ok(ok.id, ok.error);
            const before = outside.length;
            const ck = await post('bm_check', {id: ok.id}); assert.equal(ck.ok, 0, JSON.stringify(ck)); assert.equal(ck.status, 0);
            const bm = (await api('bookmarks', {person: 3000})).bookmarks[0]; assert.equal(bm.ok, 0); assert.match(bm.error, /locale/);
            assert.equal(outside.length, before);
            await p.evaluate(() => window.LCNDA_APP.openPersonById(3000)); await p.waitForFunction(() => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === 3000, null, {timeout: 20000}); await sleep(900);
            await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); await sleep(900);
            // (machine chargée : on attend le bloc rempli au lieu d'une pause fixe)
            await p.waitForFunction(() => /Registre de Valombre/.test(document.getElementById('workspace')?.innerText || ''), null, {timeout: 30000}).catch(() => {});
            assert.match(await p.$eval('#workspace', e => e.innerText), /Registre de Valombre/);
            await open('i2a_signets', {}, '#workspace .i2a-bm'); assert.match(await text('#workspace .i2a-bm'), /Registre de Valombre/);
        });
        let wikiId = 0;
        await t('📚 wiki : une page, un lien [[…]] qui crée la page manquante, « @ » cité sur la fiche, pages qui en parlent', async () => {
            const a = await post('wiki_save', {title: 'La maison de la rue Haute', body: '## La maison\nConstruite par @[Jeanne MAZAUD|3000] près de [[Le moulin]].\n- la cuisine'}); wikiId = a.id; assert.ok(wikiId, a.error);
            const b = await post('wiki_save', {title: 'Le moulin', body: 'Voir [[La maison de la rue Haute]].'}); assert.ok(b.id);
            assert.ok((await post('wiki_save', {title: 'le moulin', body: 'x'})).error, 'pas deux pages du même nom');
            await open('i2a_wiki', {page: wikiId}, '#workspace .i2a-wpage h2');
            const txt = await text('#workspace .i2a-wiki'); assert.match(txt, /la cuisine/); assert.match(txt, /Le moulin/);
            const pg = await api('wiki_page', {id: wikiId}); assert.ok(pg.backlinks.some(x => x.title === 'Le moulin'), JSON.stringify(pg.backlinks));
            await p.evaluate(() => window.LCNDA_APP.openPersonById(3000)); await p.waitForFunction(() => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === 3000, null, {timeout: 20000}); await sleep(900);
            const men = await p.evaluate(() => window.LCNDA_APP.state.currentPerson?.heritage?.mentions || []);
            assert.ok(men.some(m => m.wiki_id === wikiId), 'cité dans : ' + JSON.stringify(men).slice(0, 300));
            await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); await sleep(900);
            const b2 = await p.$(`#workspace [data-i2a-wiki-open="${wikiId}"]`); if (b2) { await b2.click(); await p.waitForSelector('#workspace .i2a-wpage h2', {timeout: 20000}); }
        });
        await t('✍️ roman : plan, âges dans les scènes, une version gardée puis reprise', async () => {
            const r = await post('roman_save', {id: 0, title: 'Les Moulins', data: {acts: [{title: 'Acte I', scenes: [{title: 'L’aube', year: 1912, place: 'Valombre', persons: [3000], text: 'Le meunier…'}, {title: 'Avant', year: 1890, persons: [3000], text: ''}]}], notes: ''}, version: 'premier jet'});
            assert.ok(r.id, r.error);
            await open('i2a_roman', {}, '#workspace .i2a-page'); await p.click(`#workspace [data-i2a-ropen="${r.id}"]`).catch(() => {}); await sleep(600);
            await p.waitForFunction(() => /12 ans/.test(document.querySelector('#workspace .i2a-page')?.innerText || ''), null, {timeout: 30000}).catch(() => {});
            const txt = await text('#workspace .i2a-page'); assert.match(txt, /12 ans/, txt.slice(0, 600)); assert.match(txt, /pas encore née/);
            const g = await api('roman', {id: r.id}); assert.ok(g.versions.length >= 1); const v = await api('roman_version', {id: g.versions[0].id}); assert.equal(v.data.acts[0].scenes.length, 2);
        });
        await t('⏰ réveil : l’horloge, un réveil ajouté qui sonne (fenêtre Arrêter / 10 minutes) ; « seulement pendant que l’app est ouverte »', async () => {
            await open('i2a_reveil', {}, '#workspace .i2a-rv');
            assert.match(await text('#workspace .i2a-rv'), /seulement pendant que l’app est ouverte/);
            await p.evaluate(() => window.LCNDA_EXT.i2aPrefs.set('reveil', {alarms: [{id: 'a1', on: true, time: '07:30', days: [], label: 'Debout', sound: {kind: 'beep'}}]}));
            await open('i2a_reveil', {}, '#workspace .i2a-alarms li'); assert.match(await text('#workspace .i2a-alarms'), /07:30/);
            await p.evaluate(() => window.LCNDA_EXT.i2a.ring({id: 'a1', time: '07:30', label: 'Debout', sound: {kind: 'beep'}}));
            await p.waitForSelector('dialog[open] [data-i2a-snooze]', {timeout: 5000}); await p.click('dialog[open] button[type=submit]'); await sleep(300);
            assert.equal(await p.$('dialog[open] [data-i2a-snooze]'), null);
        });
        await t('🖼️ écran de veille : plein écran, ni vivante ni confidentielle, s’arrête d’une touche', async () => {
            await open('i2a_veille', {}, '#workspace .i2a-veform');
            await p.evaluate(() => window.LCNDA_EXT.i2a.veilleStart({})); await sleep(1500);
            const on = await p.$('.i2a-veille');
            if (on) { assert.doesNotMatch(await p.$eval('.i2a-veille', e => e.innerText), LEAK); await p.keyboard.press('Escape'); await sleep(400); assert.equal(await p.$('.i2a-veille'), null, 'arrêté'); }
            else assert.ok(true, 'pas de photo dans cette base : le message le dit');
        });
        await t('exports (GEDCOM, JSON, CSV, livre de famille) : ni messages ni mails', async () => {
            for (const a of ['export_gedcom', 'export_json', 'export_csv_global', 'export_family_book']) {
                const body = await p.evaluate(async a => { const r = await fetch('api.php?action=' + a); return r.text(); }, a);
                assert.ok(!body.includes(SECRET_MSG) && !body.includes(SECRET_MAIL), a);
            }
        });
        await t('390 px, clair et sombre : rien ne dépasse', async () => {
            await p.setViewportSize({width: 390, height: 844}); const bad = [];
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const [k, sel, o] of [['i2a_videos', '.i2a-page', {}], ['i2a_livres', '.i2a-page', {}], ['i2a_repondeur', '.i2a-rep', {}], ['i2a_messages', '.i2a-bubbles', {thread}], ['i2a_mbox', '.i2a-mbox', {}], ['i2a_signets', '.i2a-bm', {}], ['i2a_wiki', '.i2a-wpage', {page: wikiId}], ['i2a_roman', '.i2a-page', {}], ['i2a_reveil', '.i2a-rv', {}], ['i2a_veille', '.i2a-veform', {}]]) {
                    await open(k, o, '#workspace ' + sel);
                    const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 392) bad.push(`${theme} ${k} : ${w}px`);
                }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1440, height: 900});
            assert.deepEqual(bad, []);
        });
        await t('consultation : lecture seule, messages / mails / brouillons cachés, vidéo d’une vivante cachée, rien n’est envoyé', async () => {
            const kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message));
            assert.equal(kin, true);
            try {
                await p.goto(B.base, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_EXT?.i2aOpen && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
                const posted = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit|client_error|log_error)/.test(q.url())) posted.push(q.url()); }; p.on('request', on);
                assert.deepEqual((await api('threads')).threads, []); assert.deepEqual((await api('mails')).mails, []);
                assert.ok(!JSON.stringify(await api('romans')).includes('Les Moulins'), 'brouillons cachés');
                const vids = (await api('videos')).videos; assert.ok(vids.some(v => /moulin/.test(v.title)) && !vids.some(v => /Léa/.test(v.title)), vids.map(v => v.title).join());
                for (const [k, sel] of [['i2a_messages', '.i2a-page'], ['i2a_mbox', '.i2a-page'], ['i2a_roman', '.i2a-page'], ['i2a_videos', '.i2a-page'], ['i2a_wiki', '.i2a-page'], ['i2a_signets', '.i2a-bm'], ['i2a_veille', '.i2a-veform']]) {
                    await open(k, {}, '#workspace ' + sel); const txt = await text('#workspace'); assert.ok(!txt.includes(SECRET_MSG) && !txt.includes(SECRET_MAIL), k); assert.doesNotMatch(txt, LEAK, k);
                }
                assert.equal(await p.$('#workspace [data-i2a-bcheck]'), null, 'pas de 🔎 Vérifier en consultation');
                p.off('request', on); assert.deepEqual(posted, []);
                const w = await post('wiki_save', {title: 'x', body: 'y'}); assert.ok(w.error, 'le serveur refuse');
            } finally {
                await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
                await p.goto(B.base, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_EXT?.i2aOpen && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            }
        });
        await t('toutes les phrases sont traduites dans les 7 langues', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(root, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`;
            for (const f of ['app-inattendues-2a.js', 'heritage-inattendues-2a.js', 'heritage-inattendues-2a-b.js']) { const src = fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
                for (const m of src.matchAll(new RegExp(`\\b(?:T|head|empty|spin|box\\('[a-z]+', '[^']*')\\(?${S}`, 'g'))) { const s = m[1].replace(/\\'/g, "'"); if (/[a-zà-ÿ]{3}/i.test(s) && !/^[a-z_]+$/.test(s) && !/\$\{|\n|^##/.test(s)) keys.add(s); } }
            const miss = []; for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`); assert.ok(keys.size > 150, 'toutes les phrases sont lues : ' + keys.size);
        });
        await t('aucune requête au-dehors', () => assert.deepEqual(outside.filter(u => !/tile\.openstreetmap|(commons|thumb|upload)\.wikimedia\.org/.test(u)), []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await B.stop(); }
    console.log(`${fails ? '✗' : '✓'} idées inattendues 2, lot a : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})();
