#!/usr/bin/env node
/* Essai : 🌐 Mon site web → 🚀 Diffusion et qualité, ♿, 📤 publier seulement ce qui change (idées 14 à 26 de docs/design/site-web-avance.html).
 *  Sans serveur : réglages nettoyés (rien d'allumé au départ), audit ♿ et « corriger », brouillons, traductions « à revoir ».
 *  Serveur (faux services sur 127.0.0.1, jamais Internet) : liens extérieurs (une fois chacun ; adresses privées et redirections vers
 *  le privé refusées, le faux serveur privé n'est jamais touché), export (noindex au départ ; hors ligne, traductions, auteur,
 *  livre d'or, mesure + CSP ; schema.org des seuls décédés), publication incrémentale (empreintes, effacés, journal, ↶), secrets jamais
 *  dans l'export, le journal, site-publish.json ; télécommande seulement par un appareil invité ; invités et consultation refusés.
 *  Navigateur : le site exporté servi sur http://localhost (service worker enregistré, cache à l'empreinte, mode lecture, présentation,
 *  aucune erreur CSP) ; dans l'app : ♿ audit + corriger + ↶, 🚀 panneau, 📤 onglets WebDAV/SFTP, 390 px, aucune erreur JS.
 *  Lancer : flock …/browser2.lock timeout 1200 node tests/test-site-avance-b.js */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const appRoot = path.resolve(__dirname, '..');
globalThis.LCNDA_EXT = { siteCode: require(path.join(appRoot, 'assets/js/heritage-site-web-code.js')) };
const AVB = require(path.join(appRoot, 'assets/js/heritage-site-web-avb.js'));
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-avb-'));
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
const GATE = 'porte-essai-' + crypto.randomBytes(6).toString('hex');
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1', GENEALOGY_GATE_SECRET: GATE };
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env });
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const unzip = (zipFile, out) => { fs.mkdirSync(out, { recursive: true }); const r = php(`$z=new ZipArchive(); if($z->open(${JSON.stringify(zipFile)})!==true) exit(1); $z->extractTo(${JSON.stringify(out)}); $z->close();`); assert.strictEqual(r.status, 0, r.stderr); return walk(out).map(f => path.relative(out, f).replace(/\\/g, '/')).sort(); };

(async () => {
    /* ═════ 1. Sans serveur ═════ */
    const d0 = AVB.clean({});
    eq([d0.pwa, d0.read, d0.seo.findable, d0.seo.jsonld, d0.stats.on, d0.contact.on, d0.present.on], [false, false, false, false, false, false, false], 'rien d’allumé au départ (moteurs : ne pas indexer ; pas de mesure ; pas de livre d’or)');
    eq(AVB.clean({ stats: { on: true, url: 'http://mesure.example/x.js' } }).stats.on, false, 'mesure : https seulement, sinon éteinte');
    eq(AVB.clean({ stats: { on: true, url: 'https://mesure.famille-mazaud.example/s.js' } }).stats.on, true, 'mesure : une adresse https donnée par le propriétaire');
    eq([AVB.domainOf('https://famille-mazaud.fr/'), AVB.domainOf('pas un nom'), AVB.httpsUrl('javascript:alert(1)')], ['famille-mazaud.fr', null, null], 'nom de domaine et adresses vérifiés');
    const page = '<h1>Famille</h1><h3>Saut</h3><img src="media/maison-lacombe.jpg"><p style="color:#999999;background:#ffffff;font-size:9px">pâle</p><a href="https://example.org">cliquez ici</a>';
    const css = '.carte { color: #aaaaaa; background-color: #ffffff; }\n.mini { font-size: 10px; }';
    const au = AVB.auditHtml(page, css), kinds = au.map(x => x.kind).sort();
    eq(kinds, ['alt', 'contrast', 'contrast', 'heading', 'link', 'small', 'small'], 'audit ♿ : image sans texte, titre qui saute, lien vague, petits textes, contrastes (page et CSS)');
    let h = page, c = css;
    for (const kind of ['alt', 'heading', 'link', 'small', 'contrast']) {
        for (;;) { const it = AVB.auditHtml(h, c).find(x => x.kind === kind); if (!it) break; const r = AVB.fixOne(it, h, c, kind === 'link' ? 'La maison LACOMBE en 1900' : undefined); assert.ok(r, kind); h = r.html; c = r.css; }
    }
    eq(AVB.auditHtml(h, c), [], 'audit ♿ : tout « corriger » → plus rien à signaler');
    ok(/alt="Maison lacombe"/.test(h) && /<h2>Saut<\/h2>/.test(h) && />La maison LACOMBE en 1900<\/a>/.test(h) && /font-size: 14px/.test(c), 'corriger : texte de l’image, niveau du titre, texte du lien, taille du texte');
    const rr = AVB.fixColor('#aaaaaa', '#ffffff'); ok(globalThis.LCNDA_EXT.siteCode.contrastRatio(globalThis.LCNDA_EXT.siteCode.parseColor(rr, {}), globalThis.LCNDA_EXT.siteCode.parseColor('#ffffff', {})) >= 4.5, 'contraste corrigé ≥ 4,5:1 (' + rr + ')');
    const site0 = { settings: { title: 'Famille MAZAUD', lang: 'fr' }, pages: [{ slug: 'index', name: 'Accueil', html: '<p>Bonjour</p>' }] };
    const dr = AVB.draftOf(site0, 'index', 'Sophie DURAND'); eq([dr.kind, dr.author, dr.base === AVB.hash('<p>Bonjour</p>')], ['lcnda-page-draft', 'Sophie DURAND', true], 'brouillon de page : fichier, auteur, empreinte de départ');
    ok(AVB.readDraft('{"kind":"autre"}').error && AVB.readDraft('pas du json').error && AVB.readDraft(JSON.stringify(dr)).draft.html === '<p>Bonjour</p>', 'brouillon : un faux fichier est refusé');
    const v1 = AVB.clean({ tr: { langs: ['en', 'de'], pages: { index: { en: { html: '<p>Hello</p>', src: AVB.hash('<p>Bonjour</p>') } } } } });
    eq(AVB.trStatus(site0, v1).rows[0].cells, { en: 'ok', de: 'none' }, 'traductions : traduite / pas traduite');
    eq(AVB.trStatus({ ...site0, pages: [{ ...site0.pages[0], html: '<p>Bonjour à tous</p>' }] }, v1).rows[0].cells.en, 'stale', 'traductions : la page a changé → « à revoir »');
    const sw = fs.readFileSync(path.join(appRoot, 'assets/js/site-avance-sw.js'), 'utf8');
    ok(/"__LCNDA_VERSION__"/.test(sw) && /\["__LCNDA_FILES__"\]/.test(sw) && /lcnda-site-/.test(sw), 'service worker : modèle avec l’empreinte et la liste des fichiers');
    for (const f of ['assets/js/heritage-site-web-avb.js', 'assets/js/site-avance-visiteur.js', 'assets/js/site-avance-sw.js']) {
        const t = fs.readFileSync(path.join(appRoot, f), 'utf8'); ok(!/\beval\(|new Function|\.innerHTML\s*=\s*[^`'"]*location|\son[a-z]+=\s*["']/.test(t.replace(/\/\*[\s\S]*?\*\//g, '')), `${f} : ni eval, ni new Function, ni on*=`);
    }
    ok(spawnSync(phpPath, ['-l', path.join(appRoot, 'lib/website_avance_b.php')]).status === 0 && spawnSync(phpPath, ['-l', path.join(appRoot, 'lib/website_publish.php')]).status === 0, 'PHP lisible');
    const appJs = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8'), apiPhp = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8');
    ok(appJs.includes("'genealogie-site-avance-b'") && apiPhp.includes("'genealogie-site-avance-b'"), 'clé de réglages perso dans app.js et api.php');
    const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8'); ok(/heritage-site-web-avb\.js\?v=\d+/.test(idx) && /site-web-avb\.css\?v=\d+/.test(idx), 'index.php : script et styles');
    console.log(`✓ sans serveur : ${n} vérifications`);

    /* ═════ 2. Serveur ═════ */
    {
        const r = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,is_start) VALUES('Jean','Mazaud','male',1),('Pierre','Mazaud','male',0),('Marie','Lacombe','female',0),('Lucie','Mazaud','female',0),('Paul','Valombre','male',0)"); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("UPDATE persons SET living_status='living' WHERE id=4"); $pdo->exec("UPDATE persons SET is_private=1 WHERE id=5");
$tag = static fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name,county) VALUES('Tulle','Corrèze')");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?,?)");
foreach ([[1,'BIRT','1850',1850,1],[1,'DEAT','1920',1920,1],[2,'BIRT','1820',1820,1],[2,'DEAT','1880',1880,1],[3,'BIRT','1825',1825,1],[4,'BIRT','1990',1990,1],[5,'BIRT','1860',1860,1],[5,'DEAT','1930',1930,1]] as [$pid,$t,$d,$y,$pl]) { $ev->execute(['person',$pid,null,$tag($t),$d,$y,$pl]); }
$pdo->exec("INSERT INTO families(partner1_id,partner2_id) VALUES(2,3)"); $f = (int) $pdo->lastInsertId(); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES($f,1)");
echo 'ok';`);
        if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    }
    /* les faux services : un « site public » (liens), un « serveur privé » (ne doit JAMAIS être touché), Netlify, GitHub */
    const hits = []; const privateHits = [];
    const mock = { calls: [], token: 'nfp_essai_0123456789abcdefghij', ghToken: 'github_pat_essai_0123456789abcdef', ghRef: '', deployFiles: [] };
    let mockPort = 0;
    const mockSrv = http.createServer((req, res) => {
        let body = []; req.on('data', x => body.push(x)); req.on('end', () => {
            body = Buffer.concat(body); const u = req.url, host = String(req.headers.host || '');
            const send = (code, o, hd = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...hd }); res.end(o === undefined ? '' : JSON.stringify(o)); };
            if (host.startsWith('site-public.test')) {
                hits.push(req.method + ' ' + u); assert.ok(/LCNDA-verification-des-liens/.test(req.headers['user-agent'] || ''), 'User-Agent qui dit ce que c’est');
                if (u === '/ok') return send(200, {});
                if (u === '/head405') return req.method === 'HEAD' ? send(405) : send(200, { ok: 1 });
                if (u === '/vers-prive') return send(302, undefined, { Location: `http://127.0.0.1:${mockPort}/secret` });
                if (u === '/vers-10') return send(301, undefined, { Location: 'http://10.0.0.7/admin' });
                if (u === '/vers-ok') return send(302, undefined, { Location: '/ok' });
                if (u === '/gros') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(Buffer.alloc(300000, 97)); return; }
                return send(404, { e: 'introuvable' });
            }
            if (!u.startsWith('/netlify/') && !u.startsWith('/github/')) { privateHits.push(u); return send(200, { secret: 1 }); }
            mock.calls.push({ m: req.method, u, type: req.headers['content-type'] || '', size: body.length, head: body.subarray(0, 2).toString('latin1'), json: /json/.test(req.headers['content-type'] || '') ? (() => { try { return JSON.parse(body.toString('utf8')); } catch (_) { return null; } })() : null });
            if (u.startsWith('/netlify/')) {
                if (req.headers.authorization !== `Bearer ${mock.token}`) return send(401, { message: 'Access Denied' });
                if (req.method === 'POST' && u === '/netlify/sites') return send(201, { id: 'abc123-site-id', ssl_url: 'https://essai-lcnda.netlify.app' });
                if (req.method === 'POST' && u === '/netlify/sites/abc123-site-id/deploys') {
                    if (body.subarray(0, 2).toString('latin1') === 'PK') return send(200, { id: 'd1', ssl_url: 'https://essai-lcnda.netlify.app' });
                    const files = JSON.parse(body.toString('utf8')).files || {}; mock.digest = files;
                    return send(200, { id: 'd2', required: [...new Set(Object.values(files).filter(s => !(mock.known || new Set()).has(s)))] });
                }
                if (req.method === 'PUT' && u.startsWith('/netlify/deploys/d2/files/')) { mock.deployFiles.push(decodeURIComponent(u.slice('/netlify/deploys/d2/files/'.length))); return send(200, {}); }
                return send(404, { message: 'Not found' });
            }
            if (req.headers.authorization !== `Bearer ${mock.ghToken}`) return send(401, { message: 'Bad credentials' });
            const g = u.slice(7), sha = x => x.repeat(40);
            if (g === '/user') return send(200, { login: 'victor' });
            if (g === '/repos/victor/notre-site' && req.method === 'GET') return send(200, { name: 'notre-site' });
            if (g.endsWith('/git/blobs')) return send(201, { sha: sha('b') });
            if (g.endsWith('/git/trees')) return send(201, { sha: sha('e') });
            if (g.includes('/git/ref/heads/')) return mock.ghRef ? send(200, { object: { sha: mock.ghRef } }) : send(404, { message: 'Not Found' });
            if (g.includes('/git/commits/')) return send(200, { tree: { sha: sha('e') } });
            if (g.endsWith('/git/commits')) return send(201, { sha: sha('c') });
            if (g.endsWith('/git/refs')) { mock.ghRef = sha('c'); return send(201, {}); }
            if (g.includes('/git/refs/heads/')) return send(200, {});
            if (g.endsWith('/pages') && req.method === 'POST') return send(409, {});
            if (g.endsWith('/pages')) return send(200, { html_url: 'https://victor.github.io/notre-site/' });
            return send(404, { message: 'Not Found' });
        });
    });
    mockPort = await freePort(); await new Promise(r => mockSrv.listen(mockPort, '127.0.0.1', r));
    env.LCNDA_PUBLISH_TEST_BASE = `http://127.0.0.1:${mockPort}`; env.LCNDA_SITE_LINKS_TEST_PORT = String(mockPort);
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'post_max_size=64M', '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    let browser = null, staticSrv = null;
    try {
        /* l'API comme l'app (cookie de session, jeton CSRF), sans navigateur */
        let cookie = '';
        const raw = async (url, opt = {}) => { const r = await fetch(base + url, { ...opt, headers: { ...(opt.headers || {}), ...(cookie ? { cookie } : {}) }, redirect: 'manual' }); const sc = r.headers.getSetCookie?.() || []; if (sc.length) cookie = sc.map(c => c.split(';')[0]).join('; '); return r; };
        const boot = await (await raw('api.php?action=bootstrap')).json(); const csrf = boot.csrf; assert.ok(csrf, 'jeton CSRF');
        const call = async (action, body, getIt = false, headers = {}) => {
            const r = getIt ? await raw('api.php?' + new URLSearchParams({ action, ...Object.fromEntries(Object.entries(body || {}).map(([k, v]) => [k, String(v)])) }), { headers })
                : await raw('api.php?action=' + action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, ...headers }, body: JSON.stringify({ ...(body || {}), csrf }) });
            let j = null; try { j = await r.json(); } catch (_) { j = null; } return { status: r.status, j };
        };
        const api = async (action, body, getIt = false) => { const { status, j } = await call(action, body, getIt); return status < 400 && j && !j.error ? { ok: true, r: j.result || j } : { ok: false, e: (j && j.error) || String(status) }; };
        /** une demande « comme un appareil invité » (en-têtes signés par la porte) */
        const asGuest = (action, body, method = 'POST') => call(action, body, method === 'GET', { 'X-Carnet-Gate': GATE, 'X-Carnet-Device': 'a1b2c3d4e5f60718' });
        const zipOf = async (id, file) => { const r = await raw('api.php?action=website_export&id=' + id + '&format=zip'); assert.strictEqual(r.status, 200, 'export ' + r.status); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); };
        const v5aZip = async id => { const r = await raw('api.php?action=website_v5a', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ id, mode: 'zip', csrf }) }); return { st: r.status, buf: Buffer.from(await r.arrayBuffer()) }; };

        /* 2a. 🔗 les liens extérieurs */
        const P = `http://site-public.test:${mockPort}`;
        const s1 = { v: 1, settings: { title: 'Famille MAZAUD', lang: 'fr' }, pages: [{ id: 'p1', name: 'Accueil', slug: 'index', html: '<header class="site-entete"><nav data-lc-block="menu"></nav></header><h1>Bienvenue</h1>', title: '', desc: '' }], css: 'body { font-family: Georgia, serif; }', js: '' };
        s1.pages[0].html += `<section><h2>Liens</h2><a href="${P}/ok">a</a><a href="${P}/ok">a encore</a><a href="${P}/head405">b</a><a href="${P}/vers-prive">c</a><a href="${P}/vers-10">d</a><a href="${P}/vers-ok">e</a><a href="${P}/404">f</a><a href="${P}/gros">g</a><a href="http://127.0.0.1:${mockPort}/direct">h</a><a href="http://169.254.169.254/latest/meta-data/">i</a><a href="http://[::1]:${mockPort}/v6">j</a><p>Jean Mazaud et Lucie Mazaud.</p></section>`;
        s1.pages.push({ id: 'p2', name: 'Histoire', slug: 'histoire', html: '<h1>Histoire</h1><p>Pierre Mazaud.</p>', title: '', desc: '' });
        const sv = await api('save_website', { name: 'Site essai', data: s1 }); ok(sv.ok, 'enregistrer ' + (sv.e || '')); const id = sv.r.id;
        const L = await api('website_avb', { op: 'links', id }); ok(L.ok, 'vérifier les liens ' + (L.e || ''));
        const by = Object.fromEntries(L.r.links.map(x => [x.url.replace(P, 'P').replace(`127.0.0.1:${mockPort}`, 'LOCAL').replace(`[::1]:${mockPort}`, 'LOCAL6'), x]));
        eq([by['P/ok'].ok, by['P/head405'].ok, by['P/vers-ok'].ok, by['P/404'].ok, by['P/gros'].ok], [true, true, true, false, true], 'liens : bon, HEAD refusé → GET, redirection vers le même site, 404, grosse page bornée');
        eq([by['P/vers-prive'].refused, by['P/vers-10'].refused, by['http://LOCAL/direct'].refused, by['http://169.254.169.254/latest/meta-data/'].refused, by['http://LOCAL6/v6'].refused], [true, true, true, true, true], 'liens : adresse privée, boucle, lien local et redirection vers le privé refusés');
        eq(privateHits, [], 'le faux serveur privé n’a jamais été touché (anti-SSRF, redirections revérifiées)');
        eq(hits.filter(x => x === 'HEAD /ok').length, 2, 'chaque lien une fois (le doublon de /ok n’est pas réessayé ; la 2e fois vient de la redirection /vers-ok)');
        eq(L.r.links.length, 10, 'une ligne par adresse distincte');

        /* 2b. l'export : noindex au départ, rien d'autre */
        const z0 = path.join(dir, 's0.zip'); await zipOf(id, z0); const f0 = unzip(z0, path.join(dir, 's0')); const R0 = f => fs.readFileSync(path.join(dir, 's0', f), 'utf8');
        ok(/<meta name="robots" content="noindex, nofollow">/.test(R0('index.html')) && /Disallow: \//.test(R0('robots.txt')), 'moteurs : « ne pas indexer » au départ (balise et robots.txt)');
        ok(!f0.includes('sw.js') && !f0.includes('manifest.webmanifest') && !f0.includes('js/site-plus-lcnda.js') && !/mesure|data-lcnda-mesure/.test(R0('index.html')), 'au départ : ni hors ligne, ni script en plus, ni mesure');

        /* 2c. tout allumé */
        const back = (await api('website', { id }, true)).r.data;
        back.avb = { pwa: true, pwaName: 'MAZAUD', read: true, seo: { findable: true, jsonld: true }, stats: { on: true, url: 'https://mesure.famille-mazaud.example/script.js' },
            contact: { on: true, mode: 'form', email: 'famille@mazaud.example', endpoint: 'https://formulaire.famille-mazaud.example/recevoir', guestbook: true, entries: [{ name: 'Sophie DURAND', text: 'Merci pour Lucie Mazaud et Paul Valombre !' }] },
            present: { on: true, delay: 8 }, domain: 'famille-mazaud.fr', tr: { langs: ['en'], pages: { index: { en: { name: 'Home', html: '<h1>Welcome</h1><p>Lucie Mazaud and Jean Mazaud.</p>' } } } }, authors: { histoire: { name: 'Sophie DURAND' } } };
        back.v5a = { people: true, search: false, sitemap: true, robots: 'index' };
        ok((await api('save_website', { id, name: 'Site essai', data: back })).ok, 'réglages enregistrés avec le site');
        const z1 = path.join(dir, 's1.zip'); await zipOf(id, z1); const f1 = unzip(z1, path.join(dir, 's1')); const R1 = f => fs.readFileSync(path.join(dir, 's1', f), 'utf8');
        ok(['sw.js', 'manifest.webmanifest', 'js/site-plus-lcnda.js', 'css/site-plus-lcnda.css', 'index.en.html', 'livre-d-or.html', 'icone-lcnda.svg'].every(f => f1.includes(f)), 'export : hors ligne, script, traduction, livre d’or : ' + f1.join(' '));
        const swTxt = R1('sw.js'), ver = (swTxt.match(/var VERSION = "([0-9a-f]{16})"/) || [])[1];
        ok(ver && !/__LCNDA_/.test(swTxt) && /"index\.html"/.test(swTxt), 'service worker : version = empreinte de l’export, liste des fichiers');
        const man = JSON.parse(R1('manifest.webmanifest')); eq([man.name, man.display, man.start_url], ['MAZAUD', 'standalone', './'], 'manifest.webmanifest');
        const ix = R1('index.html'), en = R1('index.en.html');
        ok(/<link rel="manifest"/.test(ix) && /data-sw="sw\.js"/.test(ix) && /data-read=/.test(ix) && /data-present="index\.html\|histoire\.html"/.test(ix), 'pages : manifest, hors ligne, lecture, présentation');
        ok(!/name="robots" content="noindex/.test(ix), '« être trouvé » choisi : plus de noindex');
        ok(/<html[^>]*lang="en"/.test(en) && /Welcome/.test(en) && /hreflang="fr"/.test(en) && /class="lc-avb-langs"/.test(ix) && /href="index\.en\.html"/.test(ix), 'traduction : page en anglais, sélecteur de langue des deux côtés');
        ok(!/Lucie/.test(en) && /Jean/.test(en), 'traduction : le filtre des personnes cachées s’applique (la vivante retirée)');
        ok(/Page écrite par Sophie DURAND/.test(R1('histoire.html')), 'auteur de la page');
        const lb = R1('livre-d-or.html');
        ok(/action="https:\/\/formulaire\.famille-mazaud\.example\/recevoir"/.test(lb) && /mailto:famille@mazaud\.example/.test(lb) && /relus avant d’être affichés/.test(lb) && /Merci pour/.test(lb) && !/Lucie|Valombre/.test(lb), 'livre d’or : formulaire, courriel, modération, noms cachés retirés');
        const cspIx = (ix.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
        ok(/script-src 'self' https:\/\/mesure\.famille-mazaud\.example/.test(cspIx) && /connect-src 'self' https:\/\/mesure\.famille-mazaud\.example/.test(cspIx) && /<script src="https:\/\/mesure\.famille-mazaud\.example\/script\.js" defer data-lcnda-mesure>/.test(ix), 'mesure : le script choisi, permis dans la CSP de la page');
        ok(/outil libre/.test(ix) || f1.some(f => /mentions-legales/.test(f) && /outil libre/.test(R1(f))), 'mesure : dite aux visiteurs (mentions légales ou bas de page)');
        ok(/Allow: \//.test(R1('robots.txt')), 'robots.txt : permis (choix du propriétaire)');
        // schema.org : par le site familial complet (pages des personnes)
        const zfam = await v5aZip(id);
        eq(zfam.st, 200, 'site familial complet fabriqué'); const z2 = path.join(dir, 's2.zip'); fs.writeFileSync(z2, zfam.buf); const f2 = unzip(z2, path.join(dir, 's2'));
        const pages2 = f2.filter(f => /\.html$/.test(f)).map(f => fs.readFileSync(path.join(dir, 's2', f), 'utf8'));
        const lds = pages2.flatMap(t => [...t.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m => JSON.parse(m[1])));
        ok(lds.length >= 2 && lds.every(o => o['@type'] === 'Person' && o.deathDate), 'schema.org Person : seulement des personnes décédées (' + lds.map(o => o.name).join(', ') + ')');
        ok(!lds.some(o => /Lucie|Paul|Marie/.test(o.name)), 'schema.org : ni la vivante, ni la confidentielle, ni une personne sans décès connu');
        back.avb.seo = { findable: false, jsonld: true }; await api('save_website', { id, name: 'Site essai', data: back });
        const zfam2 = await v5aZip(id);
        const z3 = path.join(dir, 's3.zip'); fs.writeFileSync(z3, zfam2.buf); const f3 = unzip(z3, path.join(dir, 's3'));
        const all3 = f3.filter(f => /\.html$/.test(f)).map(f => fs.readFileSync(path.join(dir, 's3', f), 'utf8'));
        { const bad = f3.filter(f => /\.html$/.test(f)).filter(f => { const t = fs.readFileSync(path.join(dir, "s3", f), "utf8"); return /<head/.test(t) && !/name="robots" content="noindex/.test(t); }); if (bad.length) console.error("SANS NOINDEX", bad.slice(0, 5), fs.readFileSync(path.join(dir, "s3", bad[0]), "utf8").slice(0, 1500)); }
        ok(!all3.some(t => /application\/ld\+json/.test(t)) && all3.filter(t => /<head/.test(t)).every(t => /name="robots" content="noindex/.test(t)), 'sans « être trouvé » : ni schema.org, et noindex sur toutes les pages');
        back.avb.seo = { findable: true, jsonld: true }; await api('save_website', { id, name: 'Site essai', data: back });

        /* 2d. 📕 livre, 🌐 HTTPS (refusé : adresse privée), télécommande */
        const bk = await api('website_avb', { op: 'book', id }); ok(bk.ok && bk.r.chapters === 2 && /@page/.test(bk.r.html) && /counter\(page\)/.test(bk.r.html) && /Sommaire/.test(bk.r.html) && /Index des noms/.test(bk.r.html) && !/Lucie/.test(bk.r.html), 'livre : sommaire, numéros de page, index des noms, sans la vivante');
        ok(bk.r.index.some(e => /Jean/.test(e.name)) && !bk.r.index.some(e => /Lucie|Paul/.test(e.name)), 'livre : l’index des noms (personnes qui paraissent)');
        const hs = await api('website_avb', { op: 'https', domain: 'localhost.invalid' }); ok(hs.ok && hs.r.https === false, 'HTTPS : nom introuvable → message, rien d’essayé ailleurs');
        const ps = await api('website_avb', { op: 'present_start' }); ok(ps.ok && /^\d{6}$/.test(ps.r.code), 'présentation : code à 6 chiffres');
        eq((await api('website_present_remote', { code: ps.r.code, cmd: 'next' })).ok, false, 'télécommande : refusée depuis la fenêtre principale (seulement un téléphone relié)');
        const g1 = await asGuest('website_present_remote', { code: '000000', cmd: 'next' }); eq(g1.status, 403, 'télécommande : mauvais code refusé');
        const g2 = await asGuest('website_present_remote', { code: ps.r.code, cmd: 'next' }); eq([g2.status, g2.j?.ok], [200, true], 'télécommande : un appareil invité avec le bon code');
        const pl = await api('website_avb_poll', { after: 0 }, true); ok(pl.ok && pl.r.cmds.some(c => c.cmd === 'next'), 'l’ordinateur reçoit la commande');
        eq((await asGuest('website_avb', { op: 'links', id })).status, 423, 'invité : vérifier les liens refusé (lecture seule)');
        eq((await asGuest('website_avb_poll', { after: 0 }, 'GET')).status, 403, 'invité : rien lu de la présentation');
        await api('website_avb', { op: 'present_stop' });

        /* 2e. 📤 publication incrémentale, journal, ↶ ; secrets */
        const p1 = await api('website_publish', { id, provider: 'netlify', token: mock.token }); ok(p1.ok && p1.r.sent === p1.r.files, 'Netlify : 1re fois, tout part (.zip) ' + (p1.e || ''));
        mock.known = new Set();
        const p2 = await api('website_publish', { id, provider: 'netlify' }); ok(p2.ok, 'republier ' + (p2.e || ''));
        ok(mock.calls.some(c => c.u === '/netlify/sites/abc123-site-id/deploys' && /json/.test(c.type)), 'Netlify : envoi par empreintes');
        mock.known = new Set(Object.values(mock.digest)); mock.deployFiles = [];
        const dig2 = { ...mock.digest };
        const p3 = await api('website_publish', { id, provider: 'netlify' }); { const d = Object.keys(mock.digest).filter(k => dig2[k] !== mock.digest[k]); if (d.length) console.error('CHANGÉS', d.join(' ')); } eq([p3.ok, p3.r.sent, mock.deployFiles.length], [true, 0, 0], 'rien n’a changé : aucun fichier envoyé');
        const b2 = (await api('website', { id }, true)).r.data; b2.pages[1].html = '<h1>Histoire</h1><p>Pierre Mazaud, meunier.</p>';
        await api('save_website', { id, name: 'Site essai', data: b2 }); mock.deployFiles = [];
        const p4 = await api('website_publish', { id, provider: 'netlify' }); ok(p4.ok && p4.r.sent >= 1 && p4.r.sent < 6 && mock.deployFiles.includes('histoire.html') && !mock.deployFiles.includes('index.html'), `une page changée : seulement elle (et ce qui en dépend) part (${mock.deployFiles.join(', ')})`);
        const b3 = (await api('website', { id }, true)).r.data; b3.pages.splice(1, 1); delete b3.avb.authors.histoire; await api('save_website', { id, name: 'Site essai', data: b3 });
        mock.known = new Set(Object.values(mock.digest));
        const p5 = await api('website_publish', { id, provider: 'netlify' }); ok(p5.ok && p5.r.removed >= 1, 'page retirée : comptée comme effacée (' + p5.r.removed + ')');
        const st = await api('website_publish_state', { id }, true); ok(st.r.journal.length === 5 && st.r.journal[0].provider === 'netlify' && st.r.journal.every(e => e.n && e.at), 'journal des publications');
        const rv = await api('website_publish', { id, provider: 'netlify', revert: st.r.journal[1].n }); ok(rv.ok && rv.r.journal.revert_of === st.r.journal[1].n, '↶ revenir à la publication d’avant ' + (rv.e || ''));
        ok(mock.digest['/histoire.html'], '↶ : la page retirée revient en ligne');
        // GitHub : CNAME, puis un commit posé sur l'arbre d'avant avec seulement ce qui change
        const gh1 = await api('website_publish', { id, provider: 'github', token: mock.ghToken, repo: 'notre-site' }); ok(gh1.ok, 'GitHub ' + (gh1.e || ''));
        const tree1 = mock.calls.filter(c => c.u.endsWith('/git/trees')).pop().json; ok(tree1.tree.some(t => t.path === 'CNAME') && !tree1.base_tree, 'GitHub : 1re fois tout l’arbre, avec CNAME (nom de domaine)');
        const blobs0 = mock.calls.filter(c => c.u.endsWith('/git/blobs')).length;
        const b4 = (await api('website', { id }, true)).r.data; b4.pages[0].html += '<p>Ajout.</p>'; await api('save_website', { id, name: 'Site essai', data: b4 });
        const gh2 = await api('website_publish', { id, provider: 'github', repo: 'notre-site' }); const tree2 = mock.calls.filter(c => c.u.endsWith('/git/trees')).pop().json;
        ok(gh2.ok && tree2.base_tree && mock.calls.filter(c => c.u.endsWith('/git/blobs')).length - blobs0 === gh2.r.sent && gh2.r.sent < gh1.r.sent, `GitHub : commit sur l’arbre d’avant, ${gh2.r.sent} fichier(s) au lieu de ${gh1.r.sent}`);
        // WebDAV et SFTP : rangés dans 🔑 Mes clés, jamais ailleurs
        const DAVPASS = 'MotDePasseDav-' + crypto.randomBytes(5).toString('hex');
        const KEY = `-----BEGIN OPENSSH PRIVATE KEY-----\n${crypto.randomBytes(120).toString('base64').replace(/(.{70})/g, '$1\n')}\n-----END OPENSSH PRIVATE KEY-----`;
        ok((await api('website_publish_settings', { provider: 'webdav', url: 'https://nas.famille-mazaud.example/dav/site/', user: 'victor', pass: DAVPASS })).ok, 'WebDAV : réglé');
        ok(/https/.test((await api('website_publish_settings', { provider: 'webdav', url: 'http://nas.example/dav/', user: 'v', pass: 'x' })).e || ''), 'WebDAV : http refusé');
        const sft = await api('website_publish_settings', { provider: 'sftp', host: 'ssh.famille-mazaud.example', user: 'victor', dir: '/www', hostkey: 'ssh-ed25519 ' + crypto.randomBytes(51).toString('base64'), key: KEY });
        const st2 = (await api('website_publish_state', { id }, true)).r;
        if (st2.sftp.available) { ok(sft.ok, 'SFTP : réglé ' + (sft.e || '')); ok(st2.sftp.has_key && st2.sftp.hostkey === 'ssh-ed25519', 'SFTP : clé gardée (montrée seulement « gardée »)'); { const nk = await api('website_publish_settings', { provider: 'sftp', host: 'ssh2.example.org', user: 'v', key: KEY }); ok(/clé publique du serveur/.test(nk.e || ''), 'SFTP : sans la clé du serveur, refusé ' + JSON.stringify(nk)); }
            { const enc = '-----BEGIN OPENSSH PRIVATE KEY-----\n' + Buffer.concat([Buffer.from('openssh-key-v1\0'), Buffer.from([0, 0, 0, 10]), Buffer.from('aes256-ctr'), crypto.randomBytes(90)]).toString('base64').replace(/(.{70})/g, '$1\n') + '\n-----END OPENSSH PRIVATE KEY-----';
              const ek = await api('website_publish_settings', { provider: 'sftp', host: 'ssh.famille-mazaud.example', user: 'victor', dir: '/www', key: enc });
              ok(!ek.ok && /phrase de passe/.test(ek.e || ''), 'SFTP : une clé protégée par une phrase de passe est refusée, avec la raison ' + JSON.stringify(ek)); } }
        ok(st2.webdav.has_password && !JSON.stringify(st2).includes(DAVPASS) && !JSON.stringify(st2).includes(KEY.slice(40, 80)), 'l’écran ne reçoit jamais le mot de passe ni la clé');
        const keyBit = KEY.split('\n')[1];
        const leaks = walk(dir).filter(f => !/\.sqlite(-wal|-shm)?$/.test(f) && !/\.db$/.test(f)).filter(f => { const t = fs.readFileSync(f).toString('latin1'); return t.includes(DAVPASS) || t.includes(keyBit) || (t.includes(mock.token) && !/site-publish\.json$/.test(f)); });
        eq(leaks.map(f => path.relative(dir, f)), [], 'secrets : ni dans les exports, ni dans le journal, ni dans les fichiers de l’app (seulement chiffrés dans la base)');
        const pubJson = fs.readFileSync(path.join(dir, 'site-publish.json'), 'utf8'); ok(!pubJson.includes(DAVPASS) && !pubJson.includes(keyBit), 'site-publish.json : ni le mot de passe WebDAV ni la clé SFTP');
        const z4 = path.join(dir, 's4.zip'); await zipOf(id, z4); ok(!fs.readFileSync(z4).includes(DAVPASS) && !fs.readFileSync(z4).includes(mock.token), 'l’export ne contient aucun secret');
        // consultation : rien
        await api('kiosk_enter', { password: 'secret1' });
        ok(/consultation/i.test((await api('website_avb', { op: 'links', id })).e || ''), 'mode consultation : vérifier les liens refusé');
        ok(/consultation/i.test((await api('website_publish', { id, provider: 'netlify', revert: 1 })).e || ''), 'mode consultation : ↶ publication refusé');
        await api('kiosk_exit', { password: 'secret1' });
        console.log(`✓ serveur : ${n} vérifications`);

        if (!pw || process.env.AVB_NO_BROWSER) { console.log('  – navigateur : sauté'); return; }
        browser = await pw.chromium.launch();
        /* ═════ 3. Le site exporté, servi sur http://localhost ═════ */
        const sdir = path.join(dir, 's1');
        const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', txt: 'text/plain', json: 'application/json' };
        staticSrv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(sdir, p); if (!f.startsWith(sdir) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f).slice(1)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
        const sport = await freePort(); await new Promise(r => staticSrv.listen(sport, '127.0.0.1', r));
        const vctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const vp = await vctx.newPage(); const verr = [];
        vp.on('pageerror', e => verr.push(e.message)); vp.on('console', m => { if (m.type() === 'error' && !/mesure\.famille-mazaud|ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(m.text())) verr.push(m.text()); });
        await vctx.route(/mesure\.famille-mazaud\.example|formulaire\./, r => r.abort()); // aucun réseau au-dehors pendant l'essai
        await vp.goto(`http://localhost:${sport}/`);
        const reg = await vp.evaluate(async () => { const r = await Promise.race([navigator.serviceWorker.ready, new Promise(res => setTimeout(() => res(null), 8000))]); return r ? r.scope : ''; });
        ok(/^http:\/\/localhost:\d+\/$/.test(reg), 'site exporté : le service worker s’enregistre sur http://localhost (' + reg + ')');
        const cacheNames = await vp.evaluate(async () => { for (let i = 0; i < 40; i++) { const k = await caches.keys(); if (k.length) return k; await new Promise(r => setTimeout(r, 200)); } return []; });
        eq(cacheNames, ['lcnda-site-' + ver], 'cache nommé d’après l’empreinte de l’export');
        await vp.click('.lc-avb-bar button:has-text("Lecture")'); ok(await vp.evaluate(() => document.documentElement.classList.contains('lc-lecture')), 'mode lecture : allumé par le visiteur');
        const ow = await vp.evaluate(() => document.documentElement.scrollWidth); ok(ow <= 391, `site exporté à 390 px : rien ne déborde (${ow})`);
        await vp.click('.lc-avb-bar button:has-text("Présentation")'); await vp.waitForSelector('.lc-avb-show .lc-avb-stage h1'); ok(true, 'présentation : la page s’affiche en grand');
        await vp.keyboard.press('ArrowRight'); await vp.waitForFunction(() => /Histoire|Welcome|Bonjour|Liens/.test(document.querySelector('.lc-avb-stage')?.textContent || ''));
        await vp.keyboard.press('Escape'); ok(!(await vp.$('.lc-avb-show')), 'présentation : Échap la ferme');
        eq(verr.filter(e => !/Content Security Policy.*mesure/.test(e)), [], 'site exporté : aucune erreur JS ni CSP');
        await vctx.close();

        /* ═════ 4. Dans l'app ═════ */
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-edittools-tab', 'website'); } catch (_) {} });
        const pg = await ctx.newPage(); const errors = [];
        pg.on('pageerror', e => errors.push('pageerror ' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push('console ' + m.text()); });
        pg.on('dialog', dl => { errors.push('alert ' + dl.message()); dl.dismiss(); });
        await pg.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 }); await pg.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.siteWeb && window.LCNDA_EXT?.siteAvb && window.LCNDA_APP.state.csrf, null, { timeout: 120000 });
        await pg.evaluate(id => window.LCNDA_EXT.siteWeb.open({ id }), id); await pg.waitForSelector('dialog.sw-dlg[open] [data-sw-cmd="avb-audit"]', { timeout: 30000 });
        await pg.evaluate(() => { const ed = window.LCNDA_EXT.siteWeb.current; ed.site.pages[0].html += '<img src="media/ferme-durand.jpg"><h4>Trop bas</h4>'; ed.afterRestore(); ed.changed(true); });
        await pg.click('dialog.sw-dlg[open] [data-sw-cmd="avb-audit"]'); await pg.waitForSelector('dialog[open] [data-avb-audit] [data-avb-fix]');
        const nb = await pg.locator('dialog[open] [data-avb-fix]').count(); ok(nb >= 2, `♿ audit : ${nb} point(s)`);
        ok(await pg.evaluate(() => { const li = [...document.querySelectorAll('dialog[open] [data-avb-audit] li')].find(x => x.querySelector('input')?.value === 'Ferme durand'); li?.querySelector('[data-avb-fix]').click(); return !!li; }), '♿ texte proposé d’après le nom du fichier'); await pg.waitForTimeout(200);
        ok(await pg.evaluate(() => /alt="Ferme durand"/.test(window.LCNDA_EXT.siteWeb.current.site.pages[0].html)), '♿ corriger : texte de l’image posé');
        ok(await pg.evaluate(() => { const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => /accessibilit/i.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; }), '« ↶ Annuler » proposé');
        await pg.waitForTimeout(400); ok(await pg.evaluate(() => !/alt="Ferme durand"/.test(window.LCNDA_EXT.siteWeb.current.site.pages[0].html)), '↶ Annuler défait la correction');
        await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(200);
        const fitA = await pg.$eval('dialog[open]:has([data-avb-audit])', d => ({ r: d.getBoundingClientRect().right, vw: innerWidth, sw: d.scrollWidth, cw: d.clientWidth })); ok(fitA.r <= fitA.vw + 1 && fitA.sw <= fitA.cw + 1, '♿ à 390 px : ' + JSON.stringify(fitA));
        await pg.evaluate(() => document.querySelector('dialog[open]:has([data-avb-audit]) button[type=submit]')?.click()); await pg.waitForTimeout(300); await pg.setViewportSize({ width: 1440, height: 900 });
        ok(!(await pg.$('dialog[open]:has([data-avb-audit])')) && !(await pg.$('dialog.confirm-box-dialog[open]')), '♿ « Fermer » ferme sans question');
        await pg.evaluate(() => window.LCNDA_EXT.siteAvb.open(window.LCNDA_EXT.siteWeb.current)); await pg.waitForSelector('dialog[open] [data-avb-tab]');
        for (const t of ['qualite', 'moteurs', 'langues', 'visiteurs', 'auteurs', 'presentation', 'livre', 'domaine']) { await pg.click(`dialog[open] [data-avb-tab="${t}"]`); ok(await pg.isVisible(`dialog[open] [data-avb-pane="${t}"]`), `🚀 onglet ${t}`); }
        await pg.setViewportSize({ width: 390, height: 844 }); await pg.waitForTimeout(150);
        for (const t of ['moteurs', 'langues', 'visiteurs', 'auteurs']) { await pg.click(`dialog[open] [data-avb-tab="${t}"]`); const o = await pg.$eval('dialog[open]:has([data-avb-tab])', d => ({ r: d.getBoundingClientRect().right, vw: innerWidth, sw: d.scrollWidth, cw: d.clientWidth })); ok(o.r <= o.vw + 1 && o.sw <= o.cw + 1, `🚀 ${t} à 390 px : ${JSON.stringify(o)}`); }
        await pg.click('dialog[open] [data-avb-tab="moteurs"]'); await pg.check('dialog[open] [name=findable][value="0"]'); ok(await pg.isHidden('dialog[open] [data-avb-findwarn]'), 'moteurs : la mise en garde suit le choix');
        await pg.evaluate(() => document.querySelector('dialog[open]:has([data-avb-tab]) button[type=submit]')?.click()); await pg.waitForTimeout(300);
        ok(await pg.evaluate(() => window.LCNDA_EXT.siteWeb.current.site.avb?.seo?.findable === false), 'réglage gardé dans le site (avec ↶)');
        await pg.setViewportSize({ width: 1440, height: 900 });
        ok(!(await pg.$('dialog[open]:has([data-avb-tab])')) && !(await pg.$('dialog.confirm-box-dialog[open]')), '🚀 « Enregistrer les réglages » ferme sans question');
        await pg.evaluate(() => window.LCNDA_EXT.siteWeb.current.save()); await pg.waitForTimeout(300);
        await pg.click('dialog.sw-dlg[open] [data-sw-cmd="publish"]'); await pg.waitForSelector('dialog[open] [data-pub-tab="webdav"]');
        await pg.click('dialog[open] [data-pub-tab="webdav"]'); ok(await pg.isVisible('dialog[open] [data-pub-pane="webdav"]') && !(await pg.inputValue('dialog[open] [name=dav_pass]')), '📤 WebDAV : onglet, mot de passe jamais prérempli');
        ok(await pg.locator('dialog[open] [data-avb-pubjournal] li').count() >= 5, '📤 journal des publications visible');
        await pg.keyboard.press('Escape');
        eq(errors, [], 'aucune erreur JS dans l’app');
        console.log(`✓ total : ${n} vérifications`);
    } finally {
        if (browser) await browser.close().catch(() => {});
        proc.kill(); mockSrv.close(); if (staticSrv) staticSrv.close();
        fs.rmSync(dir, { recursive: true, force: true });
    }
})().catch(e => { console.error(e); process.exit(1); });
