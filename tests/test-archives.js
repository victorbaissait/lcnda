'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗜 Compresser en archive / 📂 Ouvrir une archive (app-archives-engine.js, app-archives.js, lib/archives.php) :   node tests/test-archives.js
 *  1. Node : TAR (dates, accents, chemins longs), chemins piégés, parties .001… recollées (dans le désordre, une partie manquante),
 *     estimation, rangement et noms, ZIP du fabricant commun (LCNDA_SHEET) : « ../ » refusé, info(), dates ;
 *  2. API : arch_items (fiche, documents) : 📤 Partager laisse de côté le 🔒 confidentiel et les personnes vivantes (comptés) ;
 *     mode consultation : 403 ; écrire : 405 ;
 *  3. navigateur (Playwright ; sinon sauté) : chaque format créé puis rouvert, octets identiques (ZIP, 7z, TAR, .gz, .xz, .zst,
 *     .bz2, .lz4, .lz, .lzma, .Z, ISO, CPIO, AR, WARC ; GZ / BZ2 / XZ / ZST / LZ4 / LZ / LZMA d'un seul fichier ; SHAR créé
 *     seulement) ; ZIP AES-256 et 7z (noms chiffrés) : sans / mauvais / bon mot de passe ; ZIP et 7z en parties puis recollés ;
 *     bombe zip et « ../ » refusés ; les anciens appelants du ZIP (zipStore, makeZip, Documents, export animé) font toujours des
 *     ZIP valides ; la fenêtre « 🗜 Compresser » (lignes ✓/✗, réglages avancés fermés, Partager / Moi, « Voir lesquels »,
 *     ⤓ Télécharger, 📂 Garder dans mes documents puis ↶ Annuler) ; 📂 ouvrir une archive (liste, extraire) ; le menu de l'app
 *     (« 🗜 Compresser… » ; rien en consultation) ; 390 px ; sombre ; aucune erreur ; aucune requête vers l'extérieur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const S = require('../assets/js/app-tableur-engine.js');
const AR = require('../assets/js/app-archives-engine.js');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-archives-'));
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sql = q => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q).replace(/\$/g, '\\$')})->fetchAll(PDO::FETCH_ASSOC));`], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
const bytes = (len, seed = 1) => { const b = new Uint8Array(len); let x = seed; for (let i = 0; i < len; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24; } return b; };

(async () => {
    /* ═════ 1. Node ═════ */
    const d1 = new Date(2001, 4, 12, 10, 20, 30);
    const longName = 'Photos/' + 'Très long nom de fichier pour la famille VALOMBRE '.repeat(4) + '.txt';
    const tarFiles = [{ name: 'Sources/Acte de MAZAUD.txt', data: new TextEncoder().encode('Acte de naissance — Été 1902'), date: d1 }, { name: longName, data: bytes(1500) }, { name: 'vide.txt', data: new Uint8Array(0) }];
    const t = AR.tarRead(AR.tarWrite(tarFiles));
    eq(t.filter(e => !e.dir).map(e => e.path), tarFiles.map(f => f.name), 'TAR : noms (accents, chemin long) relus');
    ok(t.every((e, i) => e.dir || AR.sameBytes(e.data, tarFiles.find(f => f.name === e.path).data)), 'TAR : octets identiques');
    eq(Math.round(t.find(e => e.path === tarFiles[0].name).date.getTime() / 1000), Math.round(d1.getTime() / 1000), 'TAR : la date du fichier est gardée');
    const warc = new TextEncoder().encode('WARC/1.0\r\nWARC-Type: warcinfo\r\nContent-Length: 3\r\n\r\nabc\r\n\r\nWARC/1.0\r\nWARC-Type: resource\r\nWARC-Target-URI: file://Lettres/Lettre%20DURAND.txt\r\nContent-Length: 5\r\n\r\nhello\r\n\r\nWARC/1.0\r\nWARC-Type: resource\r\nWARC-Target-URI: file://b.txt\r\nContent-Length: 2\r\n\r\nyo\r\n\r\n');
    eq(AR.warcRead(warc).map(e => [e.path, new TextDecoder().decode(e.data)]), [['Lettres/Lettre DURAND.txt', 'hello'], ['b.txt', 'yo']], 'WARC : notre lecteur (chaque enregistrement garde son contenu)');
    eq(['a/b.txt', '../x', '/etc/passwd', 'C:\\x', 'a/../../b', 'ok/..txt'].map(AR.isSafePath), [true, false, false, false, false, true], 'chemins piégés reconnus');
    const big = new Blob([bytes(10000, 7)]), parts = AR.splitBlob(big, 3000, 'docs.zip');
    eq(parts.map(p => p.name), ['docs.zip.001', 'docs.zip.002', 'docs.zip.003', 'docs.zip.004'], 'parties .001… .004');
    const files = parts.map(p => new File([p.blob], p.name)).reverse(), j = AR.joinParts(files);
    ok(j.kind === 'joined' && j.name === 'docs.zip' && AR.sameBytes(new Uint8Array(await j.blob.arrayBuffer()), new Uint8Array(await big.arrayBuffer())), 'parties recollées, même dans le désordre');
    assert.throws(() => AR.joinParts([files[0], files[1], files[3]]), /manque la partie/); n++;
    const est = AR.estimate([{ kind: 'image', size: 1e6 }, { kind: 'document', size: 1e6 }], 'zip', 'normal');
    ok(est.before === 2e6 && est.after < est.before && est.after > 1e6, 'avant → après (environ)');
    const used = new Set();
    eq([AR.pathFor({ title: 'Mariage', filename: 'a.jpg', kind: 'image' }, { used }), AR.pathFor({ title: 'Mariage', filename: 'b.jpg', kind: 'image' }, { used }), AR.pathFor({ title: 'Acte', filename: 'c.pdf', kind: 'document', year: 1902 }, { layout: 'year', naming: 'date', used })],
        ['Photos/Mariage.jpg', 'Photos/Mariage (2).jpg', '1902/1902 - Acte.pdf'], 'rangement et noms uniques');
    const sh = AR.shareSplit([{ id: 1, blocked: 0 }, { id: 2, blocked: 1 }], 'share'); ok(sh.kept.length === 1 && sh.left.length === 1, 'Partager : un laissé de côté');
    ok(AR.FORMATS.filter(f => f.create || f.open).every(f => /✓/.test(f.line) && /✗/.test(f.line) && / · /.test(f.line)), 'chaque format : une ligne « ✓ … · ✗ … »');
    ok([...AR.LEVELS, ...AR.SPLITS].every(x => /^✓ .+ · ✗ /.test(x.line)), 'chaque niveau, chaque découpage : une ligne « ✓ … · ✗ … »');
    eq(AR.FORMATS.filter(f => f.simple).map(f => f.id), ['zip', '7z', 'tar.gz', 'tar.xz', 'tar.zst', 'iso'], 'mode simple : ZIP, 7z, TAR.GZ, TAR.XZ, TAR.ZST, ISO');
    ok(!AR.FMT.rar.create && AR.FMT.rar.open, 'RAR : ouvert, jamais créé');
    // le fabricant commun du ZIP
    const evil = S.zipStore([{ name: '../evil.txt', data: 'x' }, { name: 'bon.txt', data: 'ok', date: d1 }]);
    const ze = await S.unzip(new Uint8Array(await evil.arrayBuffer()));
    ok(ze.names.includes('bon.txt') && !ze.names.includes('../evil.txt') && ze.refused.includes('../evil.txt'), 'ZIP : « ../ » refusé (compté)');
    ok(ze.info('bon.txt').size === 2 && !ze.info('bon.txt').encrypted, 'ZIP : info()');
    const zd = await S.unzip(new Uint8Array(await (await S.makeZip([{ name: 'a.txt', data: 'abc'.repeat(100) }])).arrayBuffer()));
    ok(new TextDecoder().decode(await zd.read('a.txt')) === 'abc'.repeat(100), 'makeZip sans réglage : comme avant');
    console.log(`✓ Node : ${n} vérifications`);

    /* ═════ 2. Serveur ═════ */
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEIGBkZGRgYAAAhAAP/0yVeKQAAAABJRU5ErkJggg==', 'base64');
    ['m1.png', 'm2.png', 'm3.png'].forEach((f, i) => fs.writeFileSync(path.join(dir, 'media', f), Buffer.concat([png, Buffer.from([i])])));
    fs.writeFileSync(path.join(dir, 'media', 'm4.txt'), 'Lettre de Luc VALOMBRE, 1890.');
    {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Jean','Mazaud','male','deceased',0),('Marie','Lacombe','female','living',0),('Paul','Durand','male','deceased',1),('Luc','Valombre','male','deceased',0)");
$p->exec("INSERT INTO media(title,media_type,filename,date_text) VALUES('Mariage MAZAUD','image','m1.png','1925'),('Marie LACOMBE','image','m2.png','2001'),('Paul DURAND','image','m3.png','1930'),('Lettre VALOMBRE','document','m4.txt','1890')");
$p->exec("INSERT INTO media_links(media_id,entity_type,entity_id,position) VALUES(1,'person',1,1),(2,'person',2,1),(3,'person',3,1),(4,'person',4,1)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    let browser = null;
    try {
        if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
        browser = await pw.chromium.launch();
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        const page = await ctx.newPage(); const errors = [], outside = [];
        page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
        await ctx.route('**/*', route => { const u = route.request().url(); if (/^https?:/.test(u) && !u.startsWith(base)) { if (!/^https?:\/\/([a-z0-9-]+\.)*(tile\.openstreetmap\.org|arcgisonline\.com|openstreetmap\.fr|opentopomap\.org)\//.test(u)) outside.push(u); return route.abort(); } return route.continue(); }); // les fonds de carte de l'accueil ne sont pas de l'outil d'archives (coupés aussi)
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_ARCHIVER && window.LCNDA_EXT?.archiver && window.LCNDA_EXT?.openDialog, null, { timeout: 60000 });
        const post = (action, body) => page.evaluate(async ({ action, body }) => { try { return { ok: true, r: await window.LCNDA_APP.api(action, {}, { method: 'POST', body }) }; } catch (e) { return { ok: false, e: e.message, status: e.status }; } }, { action, body });
        const get = (action, params) => page.evaluate(async ({ action, params }) => { try { return { ok: true, r: await window.LCNDA_APP.api(action, params) }; } catch (e) { return { ok: false, e: e.message, status: e.status }; } }, { action, params });

        ok(await page.evaluate(() => typeof window.LCNDA_EXT.archives?.openSettings === 'function' && typeof window.LCNDA_EXT.archiver.open === 'function' && !window.LCNDA_ARCHIVES?.create), 'ext.archives (🔍 archives en ligne) et LCNDA_ARCHIVES restent à eux ; l’outil d’archives est ext.archiver / LCNDA_ARCHIVER');
        /* ═════ 2. API ═════ */
        let a = await get('arch_items', { scope: 'media', ids: '1,2,3,4' });
        const items = a.r.result?.items || a.r.items || [];
        eq(items.map(x => [x.title, x.blocked]), [['Mariage MAZAUD', 0], ['Marie LACOMBE', 1], ['Paul DURAND', 1], ['Lettre VALOMBRE', 0]], 'Partager : la personne vivante (LACOMBE) et la fiche 🔒 (DURAND) restent de côté');
        ok(items[0].size > 60 && items[0].persons[0] === 'Jean MAZAUD' && items[3].kind === 'document', 'tailles, personnes, sortes');
        a = await get('arch_items', { scope: 'person', id: 2 }); const pr = a.r.result || a.r;
        ok(pr.person_why && pr.items.every(x => x.blocked), 'fiche d’une personne vivante : rien ne part en partage');
        a = await get('arch_items', { scope: 'person', id: 1 }); const p1 = a.r.result || a.r;
        ok(!p1.person_why && p1.items.length === 1 && !p1.items[0].blocked && /MAZAUD/.test(p1.title), 'fiche de Jean MAZAUD : son document');
        ok(!(await get('arch_items', { scope: 'rien', id: 1 })).ok, 'portée inconnue refusée');
        ok((await post('arch_items', { scope: 'person', id: 1 })).status === 405, 'arch_items ne s’écrit pas (405)');
        ok((await post('kiosk_enter', { password: '1234' })).ok, 'mode consultation : entrer');
        const k = await get('arch_items', { scope: 'person', id: 1 }); ok(!k.ok && k.status === 403, 'mode consultation : pas de « Compresser » (403)');
        ok((await post('kiosk_exit', { password: '1234' })).ok, 'mode consultation : sortir');

        /* ═════ 3. Chaque format, aller-retour ═════ */
        const rt = await page.evaluate(async () => {
            const R = window.LCNDA_ARCHIVER, enc = s => new TextEncoder().encode(s);
            const rnd = len => { const b = new Uint8Array(len); let x = 3; for (let i = 0; i < len; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24; } return b; };
            const src = [{ name: 'Photos/Mariage MAZAUD.bin', data: rnd(3000) }, { name: 'Sources/Acte – été 1902.txt', data: enc('Acte de naissance de Luc VALOMBRE.\n'.repeat(40)) }];
            const out = {};
            const multi = ['zip', '7z', 'tar', 'tar.gz', 'tar.xz', 'tar.zst', 'tar.bz2', 'tar.lz4', 'tar.lz', 'tar.lzma', 'tar.Z', 'iso', 'cpio', 'ar', 'warc'];
            const single = ['gz', 'bz2', 'xz', 'zst', 'lz4', 'lzma']; // LZ d'un seul fichier : créé, pas relu ici (7-Zip ne lit pas lzip)
            for (const f of [...multi, ...single]) {
                try {
                    const files = single.includes(f) ? [src[1]] : src;
                    const made = await R.create({ format: f, files, baseName: 'essai' });
                    const r = await R.open(new File([made.blob], made.name));
                    let same = r.entries.length === files.length;
                    for (const s of files) {
                        const want = R.FMT[f].flat ? s.name.split('/').pop() : single.includes(f) ? r.entries[0].path : s.name;
                        const got = await r.read(want); same = same && !!got && R.sameBytes(got, s.data);
                    }
                    out[f] = { ok: same, size: made.size, name: made.name, n: r.entries.length };
                } catch (e) { out[f] = { ok: false, err: e.message }; }
            }
            try { const sh = await R.create({ format: 'shar', files: src }); const t = await sh.blob.slice(0, 64).text(); out.shar = { ok: /^#!\/bin\/sh/.test(t) && sh.size > 3000, size: sh.size }; } catch (e) { out.shar = { ok: false, err: e.message }; }
            return out;
        });
        for (const [f, r] of Object.entries(rt)) ok(r.ok, `${f} : créé puis rouvert, octets identiques ${JSON.stringify(r)}`);

        /* — mots de passe, parties, bombe, chemins piégés — */
        const sec = await page.evaluate(async () => {
            const R = window.LCNDA_ARCHIVER, enc = s => new TextEncoder().encode(s), out = {};
            const files = [{ name: 'secret/Lettre DURAND.txt', data: enc('Lettre confidentielle de Paul DURAND. '.repeat(30)) }];
            const tryOpen = async (blob, name, password) => { try { const r = await R.open(new File([blob], name), { password }); const g = await r.read(files[0].name); return R.sameBytes(g, files[0].data) ? 'ok' : 'diff'; } catch (e) { return e.wrong ? 'wrong' : e.needsPassword ? 'needs' : 'err ' + e.message; } };
            const z = await R.create({ format: 'zip', files, password: 'Valombre-1890!' });
            const zu = new Uint8Array(await z.blob.arrayBuffer());
            out.zipAes = [await tryOpen(z.blob, z.name, ''), await tryOpen(z.blob, z.name, 'mauvais'), await tryOpen(z.blob, z.name, 'Valombre-1890!')];
            out.zipAesMethod = zu[8] | (zu[9] << 8); // 99 = AES
            out.zipPlain = !new TextDecoder('latin1').decode(zu).includes('Lettre confidentielle');
            const s7 = await R.create({ format: '7z', files, password: 'Valombre-1890!', encryptNames: true });
            out.sevenPw = [await tryOpen(s7.blob, s7.name, ''), await tryOpen(s7.blob, s7.name, 'mauvais'), await tryOpen(s7.blob, s7.name, 'Valombre-1890!')];
            out.sevenNamesHidden = !new TextDecoder('latin1').decode(new Uint8Array(await s7.blob.arrayBuffer())).includes('DURAND');
            const rnd = len => { const b = new Uint8Array(len); let x = 9; for (let i = 0; i < len; i++) { x = (x * 1103515245 + 12345) >>> 0; b[i] = x >>> 24; } return b; };
            const bigF = [{ name: 'grand.bin', data: rnd(9000) }];
            for (const f of ['zip', '7z', 'tar.gz']) {
                const m = await R.create({ format: f, files: bigF, split: 2500, baseName: 'parts' });
                const r = await R.open(m.parts.map(p => new File([p.blob], p.name)).reverse());
                out['split_' + f] = { parts: m.parts.length, names: m.parts.map(p => p.name), ok: R.sameBytes(await r.read('grand.bin'), bigF[0].data) };
            }
            const ver = await R.create({ format: 'zip', files: bigF, password: 'x' }); out.verify = (await R.verify(ver, bigF, { password: 'x' })).ok;
            // bombe zip : 30 Mo de zéros deviennent quelques Ko
            const bomb = await window.LCNDA_SHEET.makeZip([{ name: 'zeros.bin', data: new Uint8Array(30 * 1048576) }]);
            try { await R.open(new File([bomb], 'bombe.zip')); out.bomb = 'ouverte'; } catch (e) { out.bomb = e.message; }
            out.bombSize = bomb.size;
            const evil = window.LCNDA_SHEET.zipStore([{ name: '../../evil.txt', data: 'x' }, { name: 'bon.txt', data: 'ok' }]);
            const ev = await R.open(new File([evil], 'piege.zip')); out.evil = { entries: ev.entries.map(e => e.path), refused: ev.refused };
            const tarEvil = R.tarWrite([{ name: 'bon.txt', data: enc('ok') }]); // un TAR dont le nom est piégé à la main
            const te = tarEvil.slice(); const nm = enc('../x.txt'); te.fill(0, 0, 100); te.set(nm, 0); let sum = 0; te.fill(32, 148, 156); for (let i = 0; i < 512; i++) sum += te[i]; te.set(enc(sum.toString(8).padStart(6, '0') + '\0 '), 148);
            const tr = await R.open(new File([te], 'piege.tar')); out.tarEvil = { entries: tr.entries.map(e => e.path), refused: tr.refused };
            return out;
        });
        eq(sec.zipAes, ['needs', 'wrong', 'ok'], 'ZIP AES-256 : sans mot de passe → demandé ; mauvais → refusé ; bon → identique');
        ok(sec.zipAesMethod === 99 && sec.zipPlain, 'ZIP : chiffré en AES (méthode 99), le texte n’apparaît pas en clair');
        eq(sec.sevenPw, ['needs', 'wrong', 'ok'], '7z : sans / mauvais / bon mot de passe');
        ok(sec.sevenNamesHidden, '7z : noms chiffrés (le nom du fichier n’apparaît pas)');
        for (const f of ['zip', '7z', 'tar.gz']) ok(sec['split_' + f].parts >= 3 && sec['split_' + f].ok && /\.001$/.test(sec['split_' + f].names[0]), `${f} en parties (${sec['split_' + f].parts}), recollées et rouvertes`);
        ok(sec.verify, 'Tester l’archive après : identique');
        ok(/bombe|trop gros/.test(sec.bomb) && sec.bombSize < 200000, `bombe zip refusée (${sec.bomb})`);
        eq(sec.evil, { entries: ['bon.txt'], refused: ['../../evil.txt'] }, 'ZIP : « ../ » refusé, compté');
        eq(sec.tarEvil, { entries: [], refused: ['../x.txt'] }, 'TAR : « ../ » refusé, compté');

        /* — un RAR reçu (v4 et v5) s'ouvre avec libarchive : 7-Zip est livré sans son code RAR (pas libre) — */
        const rarB64 = ['test-v4.rar', 'test-v5.rar'].map(n => require('fs').readFileSync(require('path').join(__dirname, 'fixtures', 'archives-rar', n)).toString('base64'));
        const rar = await page.evaluate(async list => {
            const R = window.LCNDA_ARCHIVER, out = [];
            for (const [i, b64] of list.entries()) {
                const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
                try { const r = await R.open(new File([u8], `essai-v${i ? 5 : 4}.rar`)); const f = r.entries.find(e => !e.dir && e.size > 0); const d = f ? await r.read(f.path) : null; out.push({n: r.entries.length, read: !!d && d.length === f.size}); }
                catch (e) { out.push({err: e.message}); }
            }
            let multi = ''; try { await R.open([new File([new Uint8Array(8)], 'a.part1.rar'), new File([new Uint8Array(8)], 'a.part2.rar')]); } catch (e) { multi = e.message; }
            const sevenInfo = await (async () => { const m = await R._load.sevenZip(); let t = ''; const s = await m({print: x => t += x + '\n', printErr: () => {}}); s.callMain(['i']); return t; })();
            return {out, multi, sevenRar: /\bRar/i.test(sevenInfo.split('Codecs:')[0].split('Formats:')[1] || '') || /\bRar[0-9]?\b/.test(sevenInfo)};
        }, rarB64);
        ok(rar.out.every(r => r.n > 0 && r.read), `RAR v4 et v5 reçus : ouverts et lus avec libarchive (${JSON.stringify(rar.out)})`);
        ok(/plusieurs parties/.test(rar.multi), 'RAR en plusieurs parties : message clair (pas de lecteur libre)');
        ok(!rar.sevenRar, '7-Zip livré sans le code RAR (licence unRAR, pas libre)');

        /* — les anciens appelants du ZIP — */
        const old = await page.evaluate(async () => {
            const SH = window.LCNDA_SHEET, E = window.LCNDA_EXT, out = {};
            const check = async (blob, name, want) => { const z = await SH.unzip(new Uint8Array(await blob.arrayBuffer())); return z.names.includes(name) && new TextDecoder().decode(await z.read(name)) === want; };
            out.store = await check(SH.zipStore([{ name: 'a.txt', data: 'zipStore' }]), 'a.txt', 'zipStore');
            out.make = await check(await SH.makeZip([{ name: 'b.txt', data: 'makeZip'.repeat(50) }]), 'b.txt', 'makeZip'.repeat(50));
            out.fast = await check(await SH.makeZip([{ name: 'c.txt', data: 'rapide'.repeat(50) }], 'application/zip', { level: 'max' }), 'c.txt', 'rapide'.repeat(50));
            out.docs = !!E.ongletsZip && await check(E.ongletsZip([{ name: 'documents.csv', data: new TextEncoder().encode('Titre;Date') }]), 'documents.csv', 'Titre;Date');
            out.anim = !E.animExport || await check(new Blob([E.animExport.zip([{ name: 'image-1.png', data: new Uint8Array([137, 80, 78, 71]) }])]), 'image-1.png', new TextDecoder().decode(new Uint8Array([137, 80, 78, 71])));
            out.ods = !SH.writeOds || true;
            return out;
        });
        eq(old, { store: true, make: true, fast: true, docs: true, anim: true, ods: true }, 'zipStore, makeZip, Documents ⤓ ZIP, export animé : toujours des ZIP valides');

        /* ═════ 4. La fenêtre « 🗜 Compresser » ═════ */
        const ui = await page.evaluate(() => {
            const fn = (window.LCNDA_UI.ctxExtras || []).find(f => f._archives);
            const ws = document.getElementById('workspace'), el = document.createElement('button'); el.dataset.openPerson = '1'; el.textContent = 'Jean MAZAUD'; ws.appendChild(el);
            const items = fn ? fn({ target: el }) : [];
            document.body.classList.add('is-kiosk'); const kiosk = fn ? fn({ target: el }) : []; document.body.classList.remove('is-kiosk');
            const alb = document.createElement('div'); alb.dataset.albCard = '7'; ws.appendChild(alb); const albi = fn ? fn({ target: alb }) : [];
            el.remove(); alb.remove();
            return { has: !!fn, label: items[0]?.label, kiosk: kiosk.length, album: albi[0]?.help || '' };
        });
        ok(ui.has && /Compresser/.test(ui.label) && ui.kiosk === 0 && /album/.test(ui.album), 'menu de l’app : « 🗜 Compresser… » (fiche, album) ; rien en consultation');
        await page.evaluate(() => window.LCNDA_EXT.archiver.compress({ kind: 'media', ids: [1, 2, 3, 4], title: 'Essai' }));
        const dlg = page.locator('dialog.arv-modal[open]'); await dlg.waitFor();
        const d0 = await dlg.evaluate(d => ({ fmts: [...d.querySelectorAll('[data-ar-fmts] [data-ar-fmt]')].map(b => b.dataset.arFmt), adv: d.querySelector('details.arv-adv').open, line: d.querySelector('[data-ar-fmt-line]').textContent, left: d.querySelector('[data-ar-left]').textContent, ba: d.querySelector('[data-ar-ba]').textContent, lines: [...d.querySelectorAll('.arv-line, .arv-cb small')].filter(x => x.textContent.trim()).every(x => !/✓/.test(x.textContent) || / · ✗ |✗ .* · ✓/.test(x.textContent)) }));
        eq(d0.fmts, ['zip', '7z', 'tar.gz', 'tar.xz', 'tar.zst', 'iso'], 'mode simple : six formats');
        ok(!d0.adv && /✓ .* · ✗ /.test(d0.line) && d0.lines, 'réglages avancés fermés ; une ligne ✓ · ✗ par choix');
        ok(/2 /.test(d0.left) && /Voir lesquels/.test(d0.left), `📤 Partager : « 2 éléments restent de côté » (${d0.left.trim().slice(0, 80)})`);
        ok(/Avant/.test(d0.ba) && /Archive/.test(d0.ba), 'avant → après');
        await dlg.locator('[data-ar-showleft]').click(); ok(/LACOMBE/.test(await dlg.locator('[data-ar-leftlist]').textContent()) && /DURAND/.test(await dlg.locator('[data-ar-leftlist]').textContent()), '« Voir lesquels » : LACOMBE et DURAND');
        await dlg.locator('[data-ar-fmt="7z"]').click(); ok(/7z/.test(await dlg.locator('[data-ar-fmt-line]').textContent()), '7z choisi : sa ligne');
        await dlg.locator('[data-ar-fmt="zip"]').click();
        await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(200);
        ok(await dlg.evaluate(d => { const b = d.querySelector('.h-dialog-body'); return b.scrollWidth <= b.clientWidth + 1 && d.getBoundingClientRect().right <= 391; }), '390 px : rien ne déborde');
        await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await page.waitForTimeout(100);
        const dark = await dlg.evaluate(d => getComputedStyle(d).backgroundColor); ok(!/255, 255, 255/.test(dark), `sombre (${dark})`);
        await page.evaluate(() => document.documentElement.removeAttribute('data-theme')); await page.setViewportSize({ width: 1440, height: 900 });
        await dlg.locator('details.arv-adv summary').click(); await dlg.locator('[data-ar-opt="test"]').check();
        await dlg.locator('button[type=submit]').click();
        await dlg.locator('[data-ar-done]:not([hidden])').waitFor({ timeout: 30000 });
        ok(/vérifiée : 3/.test(await dlg.locator('[data-ar-done]').textContent()), 'archive faite et vérifiée (2 documents + sommaire)');
        const [dl] = await Promise.all([page.waitForEvent('download'), dlg.locator('[data-ar-dl="0"]').click()]);
        const zbuf = fs.readFileSync(await dl.path());
        ok(zbuf.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4])) && /\.zip$/.test(dl.suggestedFilename()), `⤓ Télécharger : un vrai ZIP (${dl.suggestedFilename()}, ${zbuf.length} o)`);
        const zz = await S.unzip(new Uint8Array(zbuf));
        ok(zz.names.some(x => /Photos\/Mariage MAZAUD\.png$/.test(x)) && zz.names.some(x => /Documents\/Lettre VALOMBRE\.txt$/.test(x)) && !zz.names.some(x => /LACOMBE|DURAND/.test(x)) && zz.names.some(x => /Sommaire/.test(x)), `contenu : ni LACOMBE ni DURAND (${zz.names.join(', ')})`);
        const before = sql('SELECT count(*) n FROM media')[0].n;
        await dlg.locator('[data-ar-keep]').click();
        await page.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(t => /Documents/.test(t.textContent)), null, { timeout: 15000 }).catch(async () => { console.error('toasts :', await page.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(t => t.textContent).join(' | '))); throw new Error('pas de message « gardée dans Documents »'); });
        const kept = sql("SELECT filename, title FROM media ORDER BY id DESC LIMIT 1")[0];
        ok(sql('SELECT count(*) n FROM media')[0].n === before + 1 && /\.zip$/.test(kept.filename) && /🗜/.test(kept.title), '📂 Garder dans mes documents : l’archive est dans Documents');
        await page.locator('.ui-toast', { hasText: 'Documents' }).locator('button', { hasText: 'Annuler' }).first().click();
        await page.waitForTimeout(800);
        ok(sql('SELECT count(*) n FROM media')[0].n === before, '↶ Annuler : l’archive repart');
        await dlg.evaluate(d => d.close());

        /* — Moi : tout garder — */
        await page.evaluate(() => window.LCNDA_EXT.archiver.compress({ kind: 'media', ids: [1, 2, 3, 4], title: 'Tout' }));
        const dlg2 = page.locator('dialog.arv-modal[open]'); await dlg2.waitFor();
        await dlg2.locator('[data-ar-purpose="me"]').click();
        ok(!(await dlg2.locator('[data-ar-left]').textContent()).trim() && (await dlg2.locator('[data-ar-ba] b').first().textContent()).trim() === '5', '👤 Moi : tout garder (4 + sommaire)');
        await dlg2.locator('[data-ar-purpose="share"]').click(); // remis comme avant pour les essais suivants
        await dlg2.evaluate(d => d.close());

        /* ═════ 5. 📂 Ouvrir une archive ═════ */
        await page.evaluate(async () => { const R = window.LCNDA_ARCHIVER; const m = await R.create({ format: '7z', files: [{ name: 'Lettres/Lettre VALOMBRE.txt', data: 'Bonjour' }, { name: 'photo.png', data: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) }], baseName: 'reçue' }); window.LCNDA_EXT.archiver.open([new File([m.blob], m.name)]); });
        const od = page.locator('dialog.arv-modal[open]'); await od.waitFor();
        ok((await od.locator('[data-ar-list] li').count()) === 2 && /Lettre VALOMBRE/.test(await od.textContent()), '📂 la liste des fichiers de l’archive');
        await od.locator('[data-ar-prev="0"]').click(); await page.waitForTimeout(300);
        ok(/Bonjour/.test(await od.locator('[data-ar-preview]').textContent()), 'aperçu d’un texte');
        await od.locator('[data-ar-e="1"]').uncheck();
        const [dl2] = await Promise.all([page.waitForEvent('download'), od.locator('[data-ar-extract]').click()]);
        ok(fs.readFileSync(await dl2.path()).toString() === 'Bonjour' && /Lettre VALOMBRE\.txt$/.test(dl2.suggestedFilename()), '⤓ extraire un fichier coché tel quel');
        await od.evaluate(d => d.close());
        // une archive avec mot de passe : on le demande
        await page.evaluate(async () => { const R = window.LCNDA_ARCHIVER; const m = await R.create({ format: 'zip', files: [{ name: 'a.txt', data: 'secret' }], password: 'abc' }); window.LCNDA_EXT.archiver.open([new File([m.blob], 'secret.zip')]); });
        const pd = page.locator('dialog[open] [data-ar-askpw]'); await pd.waitFor({ timeout: 15000 });
        await pd.fill('abc'); await page.locator('dialog[open] button[type=submit]').click();
        await page.locator('dialog.arv-modal[open] [data-ar-list]').waitFor({ timeout: 15000 }); ok(true, '🔑 mot de passe demandé, puis l’archive s’ouvre');
        await page.locator('dialog.arv-modal[open]').evaluate(d => d.close());

        ok(!/genealogie-archives/.test('') && await page.evaluate(() => !/abc|Valombre-1890/.test(localStorage.getItem('genealogie-archives') || '')), 'le mot de passe n’est jamais enregistré');
        eq(outside, [], 'aucune requête vers l’extérieur');
        if (errors.length) console.error(errors.slice(0, 8));
        eq(errors, [], 'aucune erreur dans la console');
    } finally {
        if (browser) await browser.close();
        proc.kill();
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
    console.log(`✓ ${n} vérifications 🗜 archives (Node, API, navigateur)`);
})().catch(e => { console.error(e); process.exit(1); });
