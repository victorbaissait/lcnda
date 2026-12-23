'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🌐 Mon site web — l'éditeur de code sur CodeMirror 6 et le bloc « 📈 Diagramme en code » :   node tests/test-editeur-code.js
 *  1. sans serveur (Node) : bibliothèques livrées (licences, versions, commande), chargées à la demande seulement ; complétion avec ce
 *     que le site a déjà ; 🩺 propriété CSS inconnue, contraste, ordre des titres ; Markdown (sans HTML ni javascript:) ; différences
 *     ligne par ligne ; chercher et remplacer dans plusieurs fichiers ; morceaux ; réglage « genealogie-site-code » gardé avec les
 *     réglages du site (app.js et api.php) ;
 *  2. API : website_chart_data (GET, n'écrit rien) sans vivant ni confidentiel ; un chemin « ../ » refusé à l'enregistrement ;
 *  3. navigateur (Playwright) : CodeMirror chargé quand le code se montre, et l'éditeur simple s'il ne se charge pas ; les fonctions
 *     d'avant (Emmet, balises fermées, complétion, chercher/remplacer, aller à la ligne, commenter, dupliquer/déplacer/supprimer
 *     une ligne, retrait, ⌘D, accolade jumelle, ⇧⌥F, 🩺, barre du bas, ⌨, aperçu ↔ code, ⌘E, onglets, versions) ; plusieurs
 *     curseurs, plier, mini-carte ; 🧾 console (clic → la ligne ; messages forgés en ▶ Tester : du texte seulement) ; 🔎 dans tout
 *     le site + ↶ ; complétion du site ; vérification JS sans exécuter ; 🧩 morceaux (tout prêts et à soi) ; 🎨 pastille de couleur ;
 *     🖼 image ; 🕘 différences entre versions ; ⚙️ confort gardé ; ⌨️ touche à soi ; 📝 page Markdown exportée ; ⤒ .zip (« ../ »
 *     refusé) ; 👀 lecture seule (consultation) ; 📈 Mermaid, Vega-Lite, Graphviz dessinés dans une page isolée, figés en SVG nettoyé
 *     (ni script, ni adresse extérieure) dans la page et dans l'export ; « ⤓ Insérer mes données » sans vivant ni confidentiel ;
 *     📐 vers l'atelier ; 1440, 390 et sombre ; aucune requête vers l'extérieur ; aucune erreur ; un gros fichier reste rapide.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const C = require('../assets/js/heritage-site-web-code.js');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-editeur-code-'));
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hasPy = spawnSync('python3', ['-c', 'import zipfile'], { encoding: 'utf8' }).status === 0;

(async () => {
    /* ═════ 1. Sans serveur ═════ */
    {
        const V = 'assets/vendor/';
        const cm = fs.statSync(path.join(appRoot, V, 'codemirror/codemirror.min.js')).size;
        ok(cm > 200000 && cm < 1500000, `CodeMirror livré (${cm} o)`);
        const lic = fs.readdirSync(path.join(appRoot, V, 'codemirror')).filter(f => /^LICENSE/.test(f));
        ok(lic.length >= 15 && lic.every(f => /MIT|Permission is hereby granted/.test(read(V + 'codemirror/' + f))), `CodeMirror : une licence MIT par paquet (${lic.length})`);
        const rd = read(V + 'codemirror/README.txt');
        ok(/esbuild/.test(rd) && /@codemirror\/view 6\.\d+\.\d+/.test(rd) && /--format=iife/.test(rd), 'CodeMirror : README (versions et commande exacte)');
        ok(/MIT/.test(read(V + 'mermaid/LICENSE')) && fs.existsSync(path.join(appRoot, V, 'mermaid/mermaid.min.js')), 'Mermaid livré, licence MIT');
        ok(/Redistribution and use/.test(read(V + 'vega/LICENSE-vega')) && /Redistribution and use/.test(read(V + 'vega/LICENSE-vega-lite')), 'Vega et Vega-Lite : licence BSD-3');
        ok(/MIT|Permission is hereby granted/.test(read(V + 'viz/LICENSE-viz-js')) && /Eclipse Public License/.test(read(V + 'viz/LICENSE-graphviz')), 'Viz.js (MIT) et Graphviz (EPL-2.0)');
        const readme = read('README.md');
        ok(['CodeMirror', 'Mermaid', 'Vega-Lite', 'Viz.js'].every(x => readme.includes(x)), 'README.md : les quatre bibliothèques dans le tableau des licences');
        const ix = read('index.php');
        ok(!/vendor\/(codemirror|mermaid|vega|viz)\//.test(ix) && /heritage-site-web-diagramme\.js\?v=\d+"/.test(ix), 'index.php : aucune des bibliothèques chargée au démarrage (à la demande seulement)');
        const dg = read('assets/js/heritage-site-web-diagramme.js');
        const dgCode = dg.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ [^'`\n]*$/gm, '');
        ok(!/https?:\/\/(?!www\.w3\.org)/.test(dgCode) && /connect-src 'none'/.test(dgCode) && /sandbox', 'allow-scripts'/.test(dgCode) && !/allow-same-origin/.test(dgCode), 'diagrammes : page isolée (sandbox sans allow-same-origin, CSP sans réseau), aucune adresse extérieure');
        ok(/securityLevel:'strict'/.test(dg) && /htmlLabels:false/.test(dg), 'Mermaid : securityLevel « strict », étiquettes sans HTML');
        ok(/'genealogie-site-code'/.test(read('assets/js/app.js')) && /'genealogie-site-code'/.test(read('api.php')), 'réglage « genealogie-site-code » : dans SITE_DEFAULT_KEYS et site_defaults_allowed_keys()');
        ok(/website: \/\^data-\(sw-cmd\|swc-act\)\$\//.test(read('assets/js/heritage-editorkeys.js')) && /\['website', '🌐', 'Mon site web'\]/.test(read('assets/js/heritage-editorkeys.js')), '⌨️ Raccourcis : « 🌐 Mon site web » dans les éditeurs réglables');
        const tsv = read('assets/i18n/src/editeur-code.tsv').split('\n').filter(l => l && !l.startsWith('#'));
        ok(tsv[0] === 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl' && tsv.slice(1).every(l => l.split(' ¦ ').length === 8 && l.split(' ¦ ').every(x => x.trim())), 'i18n : editeur-code.tsv, 8 langues remplies');

        const sym = C.siteSymbols({ html: ['<div class="carte-mazaud" id="haut-lacombe">'], css: ['.durand-bloc { color: red; }', ':root { --valombre: #123456; }'], js: ['function montrerValombre() {}'] });
        eq([sym.classes, sym.ids, sym.fns, sym.vars.includes('--valombre')], [['carte-mazaud', 'durand-bloc'], ['haut-lacombe'], ['montrerValombre'], true], 'complétion : ce que le site a déjà (classes, id, variables, fonctions)');
        eq(C.siteCompletions('<p class="carte-', 16, 'html', sym).items.map(i => i.label), ['carte-mazaud'], 'complétion : une classe du site dans class=""');
        eq(C.siteCompletions('a { color: var(--va', 19, 'css', sym).items.map(i => i.label), ['--valombre'], 'complétion : une variable CSS du site');
        eq(C.siteCompletions('montr', 5, 'js', sym).items.map(i => i.label), ['montrerValombre'], 'complétion : une fonction du site');
        const lc = C.lintExtra('a { colr: red; }\n.b { color: #777777; background: #888888; }\n.c { color: #000; background: #fff; }', 'css');
        ok(lc.length === 2 && /inconnue : « colr » \(peut-être « color »/.test(lc[0].msg) && lc[1].line === 2 && /Contraste faible/.test(lc[1].msg), '🩺 CSS : propriété inconnue (avec suggestion) et contraste trop faible (le bon contraste passe)');
        ok(/Contraste faible/.test(C.lintExtra('<p style="color: #999; background-color: #aaa">x</p>', 'html')[0]?.msg || ''), '🩺 contraste aussi dans style=""');
        const lh = C.lintExtra('<h1>A</h1>\n<h2>B</h2>\n<h4>C</h4>', 'html');
        ok(lh.length === 1 && lh[0].line === 3 && /<h4> vient après un <h2>/.test(lh[0].msg), '🩺 ordre des titres (h2 → h4 saute un niveau)');
        const md = C.mdToHtml('# Les VALOMBRE\n\nUn **grand** *jour* et [la page](page.html)\n\n- MAZAUD\n- LACOMBE\n\n<script>alert(1)</script> [x](javascript:alert(1)) <img src=x onerror=alert(2)>');
        ok(/<h1>Les VALOMBRE<\/h1>/.test(md) && /<strong>grand<\/strong>/.test(md) && /<em>jour<\/em>/.test(md) && /<a href="page\.html">la page<\/a>/.test(md) && /<li>LACOMBE<\/li>/.test(md), 'Markdown : titres, gras, italique, liens, listes');
        ok(!/<script|<img|href="javascript/i.test(md), 'Markdown : ni balise ni javascript: (le texte est échappé)');
        const d = C.lineDiff('a\nMAZAUD\nc', 'a\nDURAND\nc\nd');
        eq([d.added, d.removed, d.same], [2, 1, false], 'différences ligne par ligne');
        const dh = C.diffHtml(d); ok(/is-add[^>]*>[\s\S]*DURAND/.test(dh) && /is-del[^>]*>[\s\S]*MAZAUD/.test(dh) && !/<script/.test(C.diffHtml(C.lineDiff('', '<script>x</script>'))), 'différences : en vert / en rouge, texte échappé');
        const files = [{ key: 'p:1', name: 'index.html', text: '<p>MAZAUD et mazaud</p>' }, { key: 'css', name: 'css/style.css', text: '/* MAZAUD */' }, { key: 'js', name: 'js/script.js', text: 'rien' }];
        const sa = C.searchAcross(files, 'mazaud', {});
        eq([sa.total, sa.files.map(f => f.name)], [3, ['index.html', 'css/style.css']], 'chercher dans tout le site');
        eq(C.searchAcross(files, 'mazaud', { cs: true }).total, 1, 'chercher : majuscules et minuscules');
        eq(C.searchAcross(files, '(', { regex: true }), null, 'chercher : expression fausse → null');
        eq(C.replaceAcross(files, 'MAZAUD', { cs: true }, 'DURAND').map(x => [x.name, x.text, x.n]), [['index.html', '<p>DURAND et mazaud</p>', 1], ['css/style.css', '/* DURAND */', 1]], 'remplacer dans tout le site (avant gardé pour ↶)');
        eq(C.snippetText('<div>\n  $0\n</div>', '    '), { text: '<div>\n      \n    </div>', cursor: 12 }, 'morceau : décalé comme la ligne, curseur à $0');
        ok(['html', 'css', 'js', 'md'].every(l => C.SNIPPETS.some(s => s.lang === l)), 'morceaux tout prêts pour HTML, CSS, JS et Markdown');
        { // la grosse page de l'audit (test-site-code-outils.js) : les nouvelles vérifications restent rapides elles aussi
            let big = ''; for (let i = 0; i < 20000; i++) big += `<div class="c${i}" style="color: #777; background: #888"><p>MAZAUD ${i} &amp; DURAND</p></div>\n<script>var x${i} = 1;</script>\n`;
            const t0 = Date.now(); const r = C.lintExtra(big.slice(0, 390000), 'html'); const t1 = Date.now() - t0;
            const t2 = Date.now(); C.siteSymbols({ html: [big] }); const t3 = Date.now() - t2;
            ok(r.length > 0 && t1 < 1500 && t3 < 1500, `grosse page : 🩺 contraste et titres en ${t1} ms, symboles du site en ${t3} ms`);
        }
        console.log(`✓ sans serveur : ${n} vérifications`);
    }

    /* ═════ 2. Serveur et API ═════ */
    {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,is_start) VALUES('Jean','Mazaud','male',1),('Marie','Lacombe','female',0),('Paulin','Durand','male',0),('Anne','Valombre','female',0),('Louis','Mazaud','male',0)"); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("UPDATE persons SET living_status='living' WHERE id=3"); $pdo->exec("UPDATE persons SET is_private=1 WHERE id=4");
$tag = static fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year) VALUES(?,?,?,?,?,?)");
foreach ([[1,'BIRT','1850',1850],[1,'DEAT','1920',1920],[2,'BIRT','1855',1855],[2,'DEAT','1931',1931],[3,'BIRT','1990',1990],[4,'BIRT','1862',1862],[4,'DEAT','1940',1940],[5,'BIRT','1878',1878],[5,'DEAT','1950',1950]] as [$pid,$t,$d,$y]) { $ev->execute(['person',$pid,null,$tag($t),$d,$y]); }
$im = imagecreatetruecolor(400, 300); imagefill($im, 0, 0, imagecolorallocate($im, 90, 120, 160)); imagejpeg($im, MEDIA_DIR . '/mazaud.jpg', 85);
$pdo->exec("INSERT INTO media(title,filename,media_type,date_text) VALUES('Jean MAZAUD au marché','mazaud.jpg','image','1900')");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'post_max_size=64M', '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    let pw = null; for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    let browser = null;
    try {
        const get = async q => (await fetch(base + 'api.php?' + new URLSearchParams(q))).json();
        const dbFile = path.join(dir, 'genealogy.sqlite'), sum = () => crypto.createHash('sha1').update(fs.readFileSync(dbFile)).digest('hex');
        await get({ action: 'website_chart_data', what: 'naissances' }); // une première lecture (la base se prépare)
        const before = sum();
        const nais = await get({ action: 'website_chart_data', what: 'naissances' }), deces = await get({ action: 'website_chart_data', what: 'deces' }), pre = await get({ action: 'website_chart_data', what: 'prenoms' });
        const byDec = Object.fromEntries(nais.rows.map(x => [x.decennie, x.nombre]));
        eq([byDec['1850'], byDec['1860'] || 0, byDec['1870'], byDec['1990'] || 0, nais.total], [2, 0, 1, 0, 3], 'données du diagramme : naissances par décennie sans la vivante (1990) ni la confidentielle (1862)');
        ok(!deces.rows.some(x => x.decennie === '1940' && x.nombre > 0) && deces.total === 3, 'décès : sans la confidentielle');
        ok(pre.rows.some(x => x.prenom === 'Jean') && !pre.rows.some(x => /Paulin|Anne/.test(x.prenom)), 'prénoms : sans la vivante ni la confidentielle');
        ok(!JSON.stringify([nais, deces, pre]).match(/Durand|Valombre|DURAND|VALOMBRE/), 'aucun nom de famille dans les données');
        eq((await get({ action: 'website_chart_data', what: 'bidon' })).what, 'naissances', 'sorte inconnue → naissances');
        eq(sum(), before, 'GET website_chart_data : n’écrit rien dans la base');

        if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
        browser = await pw.chromium.launch();
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-edittools-tab', 'website'); localStorage.removeItem('genealogie-site-web'); localStorage.removeItem('genealogie-site-code');
            localStorage.setItem('genealogie-editor-shortcuts', JSON.stringify({ website: { 'data-swc-act=dupline': 'Mod+Shift+L' } })); } catch (_) {} });
        const outside = [];
        await ctx.route('**/*', route => { const u = route.request().url(); if (u.startsWith(base) || /^(data|blob|about):/.test(u)) return route.continue(); outside.push(u); return route.abort(); });
        const page = await ctx.newPage(); const errors = [];
        page.on('pageerror', e => { if (!/nexistePas/.test(e.message)) errors.push('pageerror ' + e.message); }); page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_FAILED|nexistePas/.test(m.text())) errors.push('console ' + m.text()); }); // nexistePas : l'erreur voulue du script du site (🧾 console)
        page.on('dialog', dl => { errors.push('alert ' + dl.message()); dl.dismiss(); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.siteWeb && window.LCNDA_EXT?.siteCode && window.LCNDA_EXT?.siteDiagram && window.LCNDA_APP.state.csrf, null, { timeout: 30000 });
        const api = (action, body, getIt = false) => page.evaluate(async ({ action, body, getIt }) => { try { const r = getIt ? await window.LCNDA_APP.api(action, body || {}) : await window.LCNDA_APP.api(action, {}, { method: 'POST', body }); return { ok: true, r }; } catch (e) { return { ok: false, e: e.message }; } }, { action, body, getIt });
        { // le serveur revérifie chaque chemin de fichier (un .zip arrangé à la main ne passe pas non plus)
            const s = await page.evaluate(() => window.LCNDA_EXT.siteWeb.blankSite());
            s.files = [{ id: 'f1', path: '../piege.css', kind: 'css', content: 'a{}' }, { id: 'f2', path: 'css/bon.css', kind: 'css', content: 'b{}' }];
            const sv = await api('save_website', { name: 'Chemins', data: s }); ok(sv.ok, 'site avec un chemin piégé : enregistré (nettoyé)');
            const back = (await api('website', { id: sv.r.result.id }, true)).r.data;
            eq(back.files.map(f => f.path), ['css/bon.css'], 'serveur : « ../piege.css » refusé (website_file_path)');
            await api('delete_website', { id: sv.r.result.id });
        }
        eq(await page.evaluate(() => [!!window.LCNDA_CM, !!document.querySelector('script[src*="vendor/codemirror"]'), !!document.querySelector('script[src*="vendor/mermaid"], script[src*="vendor/vega"], script[src*="vendor/viz"]')]), [false, false, false], 'au départ : ni CodeMirror ni les bibliothèques de diagrammes');

        /* ── l'éditeur de site, vue « Les deux » ── */
        await page.evaluate(() => { window.LCNDA_APP.state.listType = 'edit_tools'; window.LCNDA_APP.setModule('listes'); });
        await page.waitForSelector('[data-et-tab="website"].is-active'); await sleep(300);
        await page.click('.h-et-bar [data-et-new]'); await page.waitForSelector('dialog[open] [data-tpl="blank"]');
        await page.click('dialog[open] [data-tpl="blank"]'); await page.waitForSelector('dialog.sw-dlg[open] [data-sw-frame]');
        const fr = page.frameLocator('[data-sw-frame]'); await fr.locator('header.site-entete').waitFor(); await sleep(300);
        const cur = (fn, arg) => page.evaluate(({ fn, arg }) => new Function('ed', 'arg', `return (${fn})(ed, arg)`)(window.LCNDA_EXT.siteWeb.current, arg), { fn: String(fn), arg });
        await cur(ed => { ed.site.css += '\n.carte-mazaud { padding: 4px; }\n'; ed.site.js = '// MAZAUD\n'; ed.page().html = ed.page().html.replace('</header>', '</header>\n<section class="section"><div class="conteneur"><h2>Les MAZAUD</h2><p class="carte-mazaud">Jean MAZAUD</p></div></section>'); ed.reload(); });
        await page.click('[data-sw-view="split"]');
        await page.waitForSelector('.swc[data-engine="cm"]', { timeout: 15000 });
        eq(await page.evaluate(() => [!!window.LCNDA_CM, typeof window.LCNDA_CM.view.EditorView, !!document.querySelector('script[src*="vendor/mermaid"]')]), [true, 'function', false], 'le code se montre → CodeMirror 6 chargé (et rien des diagrammes)');
        const val = () => cur(ed => ed.code.value);
        const setDoc = text => page.evaluate(t => { const v = window.LCNDA_EXT.siteWeb.current.code.view; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: t }, userEvent: 'input' }); v.focus(); }, text);
        const at = (from, to = from) => cur((ed, a) => { ed.code.reveal(a[0], a[1]); ed.code.focus(); }, [from, to]);
        const coords = async pos => { await page.evaluate(p => { const w = window.LCNDA_EXT.siteWeb.current.code.view; w.dispatch({ effects: window.LCNDA_CM.view.EditorView.scrollIntoView(p, { y: 'center' }) }); }, pos); await sleep(120); return page.evaluate(p => { const w = window.LCNDA_EXT.siteWeb.current.code.view; const r = w.coordsAtPos(p); return { x: r.left + 1, y: (r.top + r.bottom) / 2 }; }, pos); };
        const tab = async t => { await page.locator(`dialog.sw-dlg[open] [data-sw-tab="${t}"]`).last().click(); await sleep(150); };
        const diags = async () => { await cur(ed => ed.code.run('lintNow')); await sleep(500); return cur(ed => ed.code.run('diagnostics')); };

        /* ── ce qui était là reste là ── */
        await tab('js');
        await setDoc(''); await page.keyboard.type('ul>li*2'); await page.keyboard.press('Tab');
        await tab('html'); const html0 = await val();
        await at(html0.indexOf('</header>') + 9); await page.keyboard.press('Enter'); await page.keyboard.type('ul.liste-lacombe>li*2'); await page.keyboard.press('Tab'); await sleep(400);
        ok(/<ul class="liste-lacombe">\n\s*<li><\/li>\n\s*<li><\/li>\n\s*<\/ul>/.test(await val()), 'Emmet (Tab) dans CodeMirror');
        eq(await fr.locator('ul.liste-lacombe li').count(), 2, 'code → l’aperçu suit');
        await page.keyboard.type('<em>'); ok((await val()).includes('<em></em>'), 'balise fermée toute seule');
        await page.keyboard.type('Durand'); await page.keyboard.press('End');
        await page.keyboard.press('Enter'); await page.keyboard.type('<sec'); await page.waitForSelector('.cm-tooltip-autocomplete li', { timeout: 3000 });
        ok(await page.locator('.cm-tooltip-autocomplete li', { hasText: 'section' }).count() >= 1, 'complétion : balise');
        await page.keyboard.press('Escape'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace');
        await page.keyboard.type('<p class="carte-m'); await page.waitForSelector('.cm-tooltip-autocomplete li', { timeout: 3000 });
        ok(await page.locator('.cm-tooltip-autocomplete li', { hasText: 'carte-mazaud' }).count() === 1, 'complétion : une classe du site (CSS du site)');
        await page.keyboard.press('Escape');
        // chercher / remplacer (⌘F), aller à la ligne (⌃G)
        await setDoc('<ul>\n<li>MAZAUD</li>\n<li>MAZAUD</li>\n</ul>'); await at(0);
        await page.keyboard.press('Control+f'); await page.waitForSelector('.swc-find:not([hidden])');
        await page.fill('.swc-q', 'MAZAUD'); ok(/1 sur 2/.test(await page.textContent('.swc-count')) && await page.locator('.swc-hit').count() === 2, 'chercher (⌘F) : 1 sur 2, les deux surlignées');
        if (await page.locator('.swc-rep[hidden]').count()) await page.click('[data-swc-f="toggle"]');
        await page.fill('.swc-r', 'LACOMBE'); await page.click('[data-swc-f="all"]');
        eq(await val(), '<ul>\n<li>LACOMBE</li>\n<li>LACOMBE</li>\n</ul>', 'remplacer tout');
        await page.press('.swc-q', 'Escape'); eq(await page.locator('.swc-find[hidden]').count(), 1, 'Échap ferme la recherche');
        await at(0); await page.keyboard.press('Control+g'); await page.waitForSelector('.ask-text-dialog input'); await page.fill('.ask-text-dialog input', '3'); await page.press('.ask-text-dialog input', 'Enter'); await sleep(200);
        eq(await cur(ed => { const v = ed.code.view; return v.state.doc.lineAt(v.state.selection.main.head).number; }), 3, 'aller à la ligne (⌃G)');
        // commenter, dupliquer, déplacer, supprimer, retrait
        await page.keyboard.press('Control+/'); ok(/<!-- <li>LACOMBE<\/li> -->/.test(await val()), 'commenter (⌘/)');
        await page.keyboard.press('Control+/'); ok(!/<!--/.test(await val()), 'décommenter');
        await page.keyboard.press('Shift+Alt+ArrowDown'); eq((await val()).split('\n').filter(l => l === '<li>LACOMBE</li>').length, 3, 'dupliquer la ligne (⇧⌥↓)');
        await page.keyboard.press('Control+Shift+k'); eq((await val()).split('\n').length, 4, 'supprimer la ligne (⇧⌘K)');
        await setDoc('a\nb\nc'); await at(4); await page.keyboard.press('Alt+ArrowUp'); eq(await val(), 'a\nc\nb', 'déplacer la ligne (⌥↑)');
        await at(0); await page.keyboard.press('Tab'); eq(await val(), '  a\nc\nb', 'retrait (Tab)'); await page.keyboard.press('Shift+Tab'); eq(await val(), 'a\nc\nb', 'retrait arrière (⇧Tab)');
        await page.keyboard.press('Control+Shift+L'); eq(await val(), 'a\na\nc\nb', '⌨️ une touche à soi (Raccourcis → 🌐 Mon site web) : dupliquer la ligne');
        // plusieurs curseurs : ⌘D, ⌥ + clic
        await setDoc('<p>VALOMBRE</p>\n<p>VALOMBRE</p>\n<p>VALOMBRE</p>'); await at(3, 11);
        await page.keyboard.press('Control+d'); await page.keyboard.press('Control+d'); eq((await cur(ed => ed.code.run('cursors'))).length, 3, '⌘D : le mot suivant pareil, trois curseurs');
        await page.keyboard.type('MAZAUD'); eq(await val(), '<p>MAZAUD</p>\n<p>MAZAUD</p>\n<p>MAZAUD</p>', 'trois curseurs : une seule frappe change les trois');
        await page.keyboard.press('Escape'); await at(0);
        const p1 = await coords(1), p2 = await coords(16);
        await page.mouse.click(p1.x, p1.y); await page.keyboard.down('Alt'); await page.mouse.click(p2.x, p2.y); await page.keyboard.up('Alt');
        eq((await cur(ed => ed.code.run('cursors'))).length, 2, '⌥ + clic : un curseur de plus');
        ok(/2 curseurs/.test(await page.textContent('.swc-pos')), 'barre du bas : « 2 curseurs »');
        // accolade jumelle, ⇧⌥F, 🩺
        await tab('css'); await setDoc('.a{color:red;\n.b{x:1}'); await sleep(700);
        ok(/⚠️ \d+ à vérifier/.test(await page.textContent('.swc-lint')), '🩺 accolade non fermée signalée');
        await setDoc('.a {\ncolor: red;\n}\n.b {\n      margin: 0;\n}'); await at(3);
        ok(/jumelle ligne 3/.test(await page.textContent('.swc-pos')), 'accolade jumelle (barre du bas)');
        await page.keyboard.press('Shift+Alt+f'); eq(await val(), '.a {\n  color: red;\n}\n.b {\n  margin: 0;\n}', 'remettre en forme (⇧⌥F)');
        // 🩺 nouveaux : CSS inconnue, contraste, ordre des titres, JS (sans l'exécuter)
        await setDoc('.x { colr: red; color: #777777; background: #888888; }');
        const dc = (await diags()).map(x => x.msg).join(' | '); ok(/Propriété CSS inconnue : « colr »/.test(dc) && /Contraste faible/.test(dc), '🩺 propriété CSS inconnue et contraste faible (soulignés)');
        ok(await page.locator('.cm-lintRange').count() >= 1, 'soulignés dans le code');
        await tab('js'); await setDoc('document.title = "EXECUTE"; window.__lcRan = 1;\nlet total = 1 +* 2;\nconsole.log(total);');
        const dj = await diags(); ok(dj.some(x => /Erreur de syntaxe JavaScript à la ligne 2/.test(x.msg)), `🩺 erreur de syntaxe JavaScript (${JSON.stringify(dj)})`);
        eq(await page.evaluate(() => [document.title.includes('EXECUTE'), window.__lcRan]), [false, undefined], 'vérification JS : le code n’est jamais exécuté');
        await setDoc('const a = [1, 2];\nconsole.log(a);'); eq((await diags()).filter(x => /syntaxe/.test(x.msg)).length, 0, 'JS juste : rien à signaler');
        await tab('html'); await setDoc('<h1>A</h1>\n<h3>B</h3>'); ok((await diags()).some(x => /Le titre <h3> vient après un <h1>/.test(x.msg)), '🩺 ordre des titres');
        // ⌨ la liste des raccourcis
        await page.click('[data-swc-act="keys"]'); await page.waitForSelector('.swc-keys dt', { timeout: 3000 }).catch(() => {});
        { const kt = await page.locator('.swc-keys').allTextContents(); ok(await page.locator('.swc-keys dt').count() >= 14 && /(⌥|Alt)\s*\+?\s*clic/.test(kt.join(' ')), `⌨ raccourcis (avec ⌥ + clic, ⌘D, plier) (${await page.locator('[data-swc-act="keys"]').count()} boutons, ${JSON.stringify(kt).slice(0, 300)})`); }
        await page.mouse.click(5, 890); await sleep(100); eq(await page.locator('.swc-keys').count(), 0, '⌨ se ferme');
        // plier, mini-carte
        await setDoc('<section>\n  <div>\n    <p>MAZAUD</p>\n  </div>\n</section>\n<footer>\n  <p>x</p>\n</footer>');
        await cur(ed => ed.code.run('foldAll')); await sleep(150);
        ok(await cur(ed => ed.code.run('folded')) >= 2 && await page.locator('.cm-foldPlaceholder').count() >= 2, 'plier tout (les blocs repliés)');
        await cur(ed => ed.code.run('unfoldAll')); eq(await cur(ed => ed.code.run('folded')), 0, 'déplier tout');
        ok(await page.locator('.cm-foldGutter .swc-fold').count() >= 2, 'les ▾ pour plier dans la marge');
        await sleep(300); const mini = await cur(ed => ed.code.run('minimap'));
        eq([mini.hidden, mini.lines], [false, 8], 'mini-carte : montrée, toutes les lignes');

        /* ── ⚙️ confort, gardé ── */
        await page.click('[data-swc-act="comfort"]'); await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Texte plus grand' }).click(); await sleep(150);
        await page.click('[data-swc-act="comfort"]'); await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Retour à la ligne automatique' }).click(); await sleep(150);
        await page.click('[data-swc-act="comfort"]'); await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Nuit bleue' }).click(); await sleep(150);
        const pref = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-site-code')));
        eq([pref.fontSize, pref.wrap, pref.theme], [14, true, 'nuit'], '⚙️ confort gardé (taille, retour à la ligne, thème)');
        eq(await page.evaluate(() => { const e = document.querySelector('.swc[data-engine="cm"]'); return [e.style.getPropertyValue('--swc-fs'), e.dataset.cmtheme, !!e.querySelector('.cm-lineWrapping')]; }), ['14px', 'nuit', true], '⚙️ appliqué tout de suite');
        eq(await page.evaluate(async () => { const h = document.createElement('div'); document.body.appendChild(h); const e = window.LCNDA_EXT.siteCode.createAuto(h, { lang: 'css', value: 'a{}' }); const r = await e.cmReady(); const out = [r, e.el.style.getPropertyValue('--swc-fs'), e.el.dataset.cmtheme]; e.destroy(); h.remove(); return out; }), ['cm', '14px', 'nuit'], '⚙️ un autre éditeur ouvert ensuite reprend le même confort');
        await page.click('[data-swc-act="comfort"]'); await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Mini-carte' }).click(); await sleep(150);
        ok((await cur(ed => ed.code.run('minimap'))).hidden, 'mini-carte cachée par ⚙️');
        await page.evaluate(() => localStorage.removeItem('genealogie-site-code')); await page.evaluate(() => window.dispatchEvent(new Event('lcnda-site-code-prefs')));

        /* ── 🧩 morceaux, 🎨 couleur, 🖼 image ── */
        await setDoc(''); await page.click('[data-swc-act="snip"]'); await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Carte (titre, texte, lien)' }).click(); await sleep(150);
        ok(/^<article class="carte">\n {2}<h3>Titre<\/h3>/.test(await val()), '🧩 un morceau tout prêt (curseur à sa place)');
        await setDoc('<b>LACOMBE</b>'); await at(0, 14);
        await page.click('[data-swc-act="snip"]'); await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Garder la sélection comme morceau' }).click();
        await page.waitForSelector('.ask-text-dialog input'); await page.fill('.ask-text-dialog input', 'Nom en gras'); await page.press('.ask-text-dialog input', 'Enter'); await sleep(200);
        await setDoc(''); await page.click('[data-swc-act="snip"]'); await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Nom en gras' }).click(); await sleep(150);
        eq(await val(), '<b>LACOMBE</b>', '🧩 un morceau à soi, gardé et remis');
        await tab('css'); await setDoc('.x { color: #ff0000; }'); await sleep(300);
        ok(await page.locator('.swc-swatch').count() === 1, '🎨 pastille de couleur à côté de #ff0000');
        await page.evaluate(() => { const i = document.querySelector('.swc-swatch input'); i.value = '#00aa00'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(200);
        eq(await val(), '.x { color: #00aa00; }', '🎨 la couleur choisie (UI.colorField) remplace le texte');
        await page.evaluate(() => { window.LCNDA_EXT.siteKit.pickImages = async () => [{ id: 1, title: 'Jean MAZAUD au marché', filename: 'mazaud.jpg', media_type: 'image' }]; });
        await tab('html'); await setDoc(''); await page.click('[data-swc-act="image"]'); await sleep(300);
        ok(/^<img src="media\/mazaud\.jpg" alt="Jean MAZAUD au marché" loading="lazy">$/.test(await val()), `🖼 insérer une image de mes médias (${await val()})`);

        /* ── aperçu ↔ code, ⌘E, onglets ── */
        await setDoc('<header class="site-entete"><div class="conteneur">VALOMBRE</div></header>\n<section class="section"><p class="carte-mazaud">Jean MAZAUD</p></section>'); await sleep(500);
        const v1 = await val(); const pc = await coords(v1.indexOf('Jean') + 2); await page.mouse.click(pc.x, pc.y); await sleep(400);
        eq(await page.textContent('.sw-this code'), 'p.carte-mazaud', 'clic dans le code → l’élément choisi dans l’aperçu');
        await fr.locator('header.site-entete').click({ position: { x: 4, y: 4 } }); await sleep(300);
        ok(await page.locator('.swc-mark:not([hidden])').count() === 1, 'choisi dans l’aperçu → surligné dans le code');
        const pc2 = await coords(v1.indexOf('carte-mazaud') + 3); await page.mouse.click(pc2.x, pc2.y); await sleep(300); // ⌘E se tape dans le code (le curseur sur la classe)
        await page.keyboard.press('Control+e'); await sleep(300); ok(await page.locator('.sw-quick:not([hidden])').count() === 1 && /carte-mazaud/.test(await page.textContent('.sw-quick')), '⌘E : la petite fenêtre de style (de la classe sous le curseur)');
        await page.keyboard.press('Escape');
        for (const t of ['css', 'js', 'html']) { await tab(t); eq(await page.locator('.swc').first().getAttribute('data-lang'), t, `onglet ${t}`); }

        /* ── 🧾 console de l'aperçu ── */
        await tab('js'); await setDoc('console.log("VALOMBRE", {n: 1});\nconsole.warn("attention");\nnexistePas();\n');
        await page.click('[data-sw-mode="play"]'); await page.waitForSelector('[data-sw-console]:not([hidden]) [data-sw-conlist] li.is-error', { timeout: 8000 });
        const lis = await page.$$eval('[data-sw-conlist] li', l => l.map(x => [x.className, x.textContent, x.dataset.line || '']));
        ok(lis.length === 3 && /VALOMBRE \{"n":1\}/.test(lis[0][1]) && lis[1][0] === 'is-warn' && lis[2][0] === 'is-error' && /nexistePas/.test(lis[2][1]), `🧾 console : log, warn, erreur (${JSON.stringify(lis)})`);
        eq([lis[0][2], lis[2][2]], ['1', '3'], '🧾 chaque ligne ramenée à mon fichier (script.js ligne 1 et 3)');
        await tab('html'); await page.click('[data-sw-conlist] li.is-error'); await sleep(300);
        eq(await cur(ed => [ed.codeTab, ed.code.view.state.doc.lineAt(ed.code.view.state.selection.main.head).number]), ['js', 3], '🧾 clic → la ligne dans le code');
        { // ▶ Tester : un message forgé par le script du site n'est que du texte
            const htmlBefore = await cur(ed => ed.page().html);
            const pp = page.frames().find(f => f.url() === 'about:srcdoc');
            await pp.evaluate(() => { parent.postMessage({ lcSite: 1, type: 'console', level: 'error', text: '<img src=x onerror="parent.__pwn=1">LACOMBE', line: 1, col: 1 }, '*'); parent.postMessage({ lcSite: 1, type: 'console', level: 'evil', text: 'non' }, '*'); parent.postMessage({ lcSite: 1, type: 'console', level: 'log', text: 'x'.repeat(5000), line: -4, col: 1e9 }, '*'); parent.postMessage({ lcSite: 1, type: 'html', html: '<p>DURAND</p>' }, '*'); });
            await page.evaluate(() => window.postMessage({ lcSite: 1, type: 'console', level: 'error', text: 'pas de l’aperçu' }, '*')); await sleep(400);
            const all = await page.$$eval('[data-sw-conlist] li', l => l.map(x => x.textContent));
            ok(all.some(t => t.includes('<img src=x onerror="parent.__pwn=1">LACOMBE')) && await page.locator('[data-sw-conlist] img').count() === 0 && await page.evaluate(() => window.__pwn) === undefined, '🧾 message forgé : montré comme du texte, jamais comme du HTML');
            ok(!all.some(t => t.includes('non') && t.length < 10) && !all.some(t => t.includes('pas de l’aperçu')), '🧾 sorte inconnue et message d’ailleurs que l’aperçu : refusés');
            ok(all.some(t => t.length <= 2010 && /^› x{2000}$/.test(t)) && !all.some(t => t.length > 2100), `🧾 texte coupé à 2000 caractères, ligne impossible ignorée (${JSON.stringify(all.map(t => [t.length, t.slice(0, 30)]))})`);
            eq(await cur(ed => ed.page().html), htmlBefore, '▶ Tester : le message forgé ne réécrit pas la page');
        }
        await page.click('[data-sw-conclear]'); eq(await page.locator('[data-sw-conlist] li').count(), 0, '🧾 vider la console');
        await page.click('[data-sw-mode="select"]'); await sleep(300);
        await page.evaluate(() => window.postMessage({ lcSite: 1, type: 'console', level: 'error', text: 'hors Tester' }, '*')); await sleep(200);
        eq(await page.locator('[data-sw-conlist] li').count(), 0, '🧾 hors ▶ Tester : rien n’arrive dans la console');

        /* ── 🔎 chercher et remplacer dans tout le site, ↶ ── */
        await cur(ed => { ed.site.css = '/* MAZAUD */\n.carte-mazaud { color: #222; }'; ed.site.js = 'const nom = "MAZAUD";'; ed.page().html = '<p>Jean MAZAUD</p>'; ed.reload(); ed.setCodeTab('html', true); });
        await tab('html'); await at(0); await page.keyboard.press('Control+Shift+f'); await page.waitForSelector('dialog[open] [data-sall-q]');
        await page.fill('dialog[open] [data-sall-q]', 'MAZAUD'); await sleep(400);
        ok(/4 trouvailles dans 3 fichiers/.test(await page.textContent('dialog[open] [data-sall-sum]')), '🔎 dans tout le site (⇧⌘F) : 4 trouvailles (carte-mazaud aussi), 3 fichiers');
        await page.click('dialog[open] label:has([data-sall-o="cs"])'); await sleep(300);
        ok(/3 trouvailles dans 3 fichiers/.test(await page.textContent('dialog[open] [data-sall-sum]')), '🔎 majuscules et minuscules : 3 trouvailles');
        ok(await page.locator('dialog[open] .sw-sall-hit').count() === 3, '🔎 chaque trouvaille, cliquable');
        await page.fill('dialog[open] [data-sall-r]', 'DURAND'); await page.click('dialog[open] [data-sall-all]'); await sleep(300);
        eq(await cur(ed => [ed.page().html.includes('DURAND'), ed.site.css.includes('/* DURAND */'), ed.site.js.includes('DURAND'), ed.site.css.includes('carte-mazaud')]), [true, true, true, true], '🔎 remplacé dans les 3 fichiers (majuscules respectées : carte-mazaud gardé)');
        await page.locator('.ui-toast button', { hasText: 'Annuler' }).last().click(); await sleep(300); // ↶ tout de suite, la fenêtre 🔎 encore ouverte
        await page.click('dialog[open] .modal-actions [type="submit"]').catch(() => {}); await sleep(200);
        eq(await cur(ed => [ed.page().html, ed.site.css.startsWith('/* MAZAUD */'), ed.site.js]), ['<p>Jean MAZAUD</p>', true, 'const nom = "MAZAUD";'], '↶ remet les 3 fichiers');

        /* ── 🕘 différences entre deux versions ── */
        await cur(ed => ed.save({ quiet: true })); await page.waitForFunction(() => window.LCNDA_EXT.siteWeb.current.id > 0);
        const sid = await cur(ed => ed.id);
        ok((await api('save_website_version', { site_id: sid, label: 'Avant LACOMBE', data: await cur(ed => ed.site) })).ok, 'une version');
        await cur(ed => { ed.site.css += '\n.lacombe { margin: 0; }'; ed.changed(true); });
        await cur(ed => { ed.versions(); }); await page.waitForSelector('[data-vers-check]');
        const checks = page.locator('[data-vers-check]'); await checks.nth(0).check(); await checks.nth(1).check();
        await page.waitForSelector('.sw-vdiff', { timeout: 8000 });
        ok(/css\/style\.css/.test(await page.textContent('.sw-vdiff summary')) && /\.lacombe \{ margin: 0; \}/.test(await page.locator('.sw-vdiff .sw-dl.is-add').first().textContent()), '🕘 versions : le code, ligne par ligne (ajouté en vert)');
        await page.click('dialog.ui-vers[open] .modal-actions [data-vers-close]'); await sleep(300); // « Fermer » (Échap demanderait « Fermer sans enregistrer ? » : les cases cochées comptent comme une saisie)
        eq(await page.locator('dialog.ui-vers[open], dialog.confirm-box-dialog[open]').count(), 0, '🕘 versions refermées');

        /* ── 📈 Diagramme en code ── */
        outside.length = 0;
        await page.click('[data-sw-view="visual"]').catch(() => {});
        await page.evaluate(() => { const L = window.LCNDA_EXT.layoutKit; window.__lay = []; if (L) L.openEditor = async o => { window.__lay.push(o); }; });
        await cur(ed => { ed.insertBlock('codediagram'); }); // la fenêtre s'ouvre (on n'attend pas sa réponse ici)
        await page.waitForSelector('dialog[open] .sw-cdg-lang');
        const cards = await page.$$eval('dialog[open] .sw-cdg-lang', l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
        ok(cards.length === 3 && /Mermaid/.test(cards[0]) && /✓ très répandu \(GitHub, GitLab, Notion le lisent\), facile à écrire · ✗ peu fait pour les graphiques de chiffres/.test(cards[0])
            && /✓ la référence en dataviz \(Altair en Python, Jupyter\) · ✗ s’écrit en JSON, moins lisible/.test(cards[1]) && /✓ très ancien et solide, bon pour les grands réseaux · ✗ plus austère, plus lourd \(WebAssembly\)/.test(cards[2]), '📈 les trois langages, chacun avec sa ligne « ✓ · ✗ »');
        await page.waitForSelector('dialog[open] .sw-cdg-out svg', { timeout: 30000 });
        ok(/Jean VALOMBRE/.test(await page.textContent('dialog[open] .sw-cdg-out')), '📈 Mermaid : dessiné (dans la page isolée)');
        eq(await page.evaluate(() => { const f = document.querySelector('iframe.sw-cdg-engine[data-lang="mermaid"]'); return [f.getAttribute('sandbox'), !!window.mermaid, /connect-src (?:'|&#39;)none(?:'|&#39;)/.test(f.srcdoc)]; }), ['allow-scripts', false, true], '📈 Mermaid tourne dans une iframe sandbox (sans l’origine de l’app), jamais dans l’app');
        const outSvg = () => page.evaluate(() => document.querySelector('dialog[open] .sw-cdg-out')?.innerHTML || '');
        // nettoyé : ni script, ni style, ni foreignObject, ni image ; aucun attribut on…, aucun javascript:, aucun lien ni url() hors de la page, aucune adresse extérieure
        const clean = h => page.evaluate(h => { const d = new DOMParser().parseFromString(`<div>${h}</div>`, 'text/html'), els = [...d.body.querySelectorAll('*')];
            return els.length > 1 && !els.some(e => /^(script|style|foreignobject|image|iframe|object|embed|a)$/i.test(e.localName)) && els.every(e => [...e.attributes].every(a => !/^on/i.test(a.name) && !/javascript:/i.test(a.value)
                && !(/(^|:)href$|^src$/i.test(a.name) && !/^#/.test(a.value)) && !/url\(\s*['"]?(?!#)/i.test(a.value) && !/https?:\/\/(?!www\.w3\.org\/)/i.test(a.value))); }, h);
        ok(await clean(await outSvg()), '📈 SVG nettoyé : ni script, ni style, ni adresse extérieure');
        // Mermaid strict : un « click » vers javascript: ne passe pas
        await page.fill('dialog[open] [data-cdg-src]', 'flowchart LR\n  A[MAZAUD] --> B[LACOMBE]\n  click A "javascript:parent.__pwn=1"\n  B --> C["<img src=x onerror=parent.__pwn=2>"]');
        await page.waitForFunction(() => /LACOMBE/.test(document.querySelector('dialog[open] .sw-cdg-out')?.textContent || ''), null, { timeout: 15000 });
        ok(await clean(await outSvg()) && await page.evaluate(() => window.__pwn) === undefined && await page.locator('dialog[open] .sw-cdg-out img').count() === 0, '📈 Mermaid « strict » : lien javascript: et HTML dans une étiquette désamorcés');
        // Vega-Lite
        await page.click('dialog[open] [data-cdg-lang="vegalite"]');
        await page.waitForFunction(() => /Naissances par décennie/.test(document.querySelector('dialog[open] .sw-cdg-out svg')?.textContent || ''), null, { timeout: 30000 });
        ok(await clean(await outSvg()), '📈 Vega-Lite : dessiné, SVG nettoyé');
        await page.fill('dialog[open] [data-cdg-src]', JSON.stringify({ data: { url: 'https://evil.test/donnees.json' }, mark: 'bar', encoding: { x: { field: 'a', type: 'nominal' } } }));
        await page.waitForSelector('dialog[open] .sw-cdg-err', { timeout: 15000 });
        ok(/données par adresse \(url\) ne sont pas permises/.test(await page.textContent('dialog[open] .sw-cdg-err')), '📈 Vega-Lite : données par adresse (url) refusées');
        // ⤓ Insérer mes données
        await page.selectOption('dialog[open] [data-cdg-what]', 'naissances'); await page.click('dialog[open] [data-cdg-data]');
        await page.waitForFunction(() => /"decennie"/.test(document.querySelector('dialog[open] [data-cdg-src]').value), null, { timeout: 8000 });
        const spec = JSON.parse(await page.inputValue('dialog[open] [data-cdg-src]'));
        const vals = Object.fromEntries(spec.data.values.map(x => [x.decennie, x.nombre]));
        eq([vals['1850'], vals['1860'] || 0, vals['1870'], vals['1990'] || 0, spec.mark, 'url' in spec.data, '$schema' in spec], [2, 0, 1, 0, 'bar', false, false], '⤓ Insérer mes données : sans la vivante ni la confidentielle, sans adresse');
        await page.waitForFunction(() => /1850/.test(document.querySelector('dialog[open] .sw-cdg-out svg')?.textContent || ''), null, { timeout: 15000 });
        // Graphviz
        await page.click('dialog[open] [data-cdg-lang="dot"]');
        await page.waitForFunction(() => /Louise VALOMBRE/.test(document.querySelector('dialog[open] .sw-cdg-out svg')?.textContent || ''), null, { timeout: 45000 });
        ok(await clean(await outSvg()), '📈 Graphviz (DOT) : dessiné, SVG nettoyé');
        await page.fill('dialog[open] [data-cdg-src]', 'digraph { a [image="https://evil.test/x.png" URL="javascript:alert(1)" label="DURAND"]; a -> b; }');
        await page.waitForFunction(() => /DURAND/.test(document.querySelector('dialog[open] .sw-cdg-out svg')?.textContent || ''), null, { timeout: 15000 });
        ok(await clean(await outSvg()), '📈 Graphviz : image extérieure et lien javascript: retirés');
        await page.fill('dialog[open] [data-cdg-src]', 'digraph famille {\n  "Jean MAZAUD" -> "Paul MAZAUD";\n  "Marie LACOMBE" -> "Paul MAZAUD";\n}');
        await page.waitForFunction(() => /Marie LACOMBE/.test(document.querySelector('dialog[open] .sw-cdg-out svg')?.textContent || ''), null, { timeout: 15000 });
        // 📐 vers l'atelier
        await page.fill('dialog[open] [data-cdg-cap]', 'Les MAZAUD');
        await page.click('dialog[open] [data-cdg-layout]'); await sleep(300);
        ok(await page.evaluate(() => { const o = window.__lay?.[0]; const it = o?.doc?.pages?.[0]?.items || []; return it.some(x => /^data:image\/svg\+xml;base64,/.test(x.src || x.frame?.src || '')) || JSON.stringify(o).includes('data:image/svg+xml;base64,'); }), '📐 Améliorer dans l’atelier de mise en page : le diagramme y part en image');
        // 390 px et sombre
        await page.setViewportSize({ width: 390, height: 800 }); await sleep(300);
        eq(await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return [document.documentElement.scrollWidth <= 390, d.scrollWidth <= d.clientWidth + 1, getComputedStyle(document.querySelector('dialog[open] .sw-cdg-work')).gridTemplateColumns.split(' ').length]; }), [true, true, 1], '📈 à 390 px : une colonne, rien ne déborde');
        await page.setViewportSize({ width: 1440, height: 900 }); await sleep(200);
        await page.click('dialog[open] .modal-actions [type="submit"]'); await page.waitForSelector('dialog[open] .sw-cdg-lang', { state: 'detached', timeout: 15000 });
        const ph = await cur(ed => ed.page().html);
        const fig = /<figure class="lc-code-diagramme"[\s\S]*?<\/figure>/.exec(ph)?.[0] || '';
        ok(/data-lc-diagram-lang="dot"/.test(fig) && /<svg/.test(fig) && /Marie LACOMBE/.test(fig) && /<figcaption>Les MAZAUD<\/figcaption>/.test(fig) && await clean(fig.replace(/data-lc-texte="[^"]*"/, '')), '📈 figé dans la page : SVG nettoyé, le texte gardé pour le modifier');
        const srcBack = await page.evaluate(f => window.LCNDA_EXT.siteDiagram.read(new DOMParser().parseFromString(f, 'text/html').querySelector('figure')).src, fig);
        ok(/"Marie LACOMBE" -> "Paul MAZAUD"/.test(srcBack), '📈 le texte du diagramme se relit (pour ✎ Modifier)');
        await fr.locator('figure.lc-code-diagramme svg').first().click({ position: { x: 10, y: 10 } }); await sleep(300);
        ok(await page.locator('[data-sw-act="cdg-edit"]').count() === 1 && await page.locator('[data-sw-act="cdg-layout"]', { hasText: 'Améliorer dans l’atelier de mise en page' }).count() === 1, '📈 « Ceci est » : ✎ Modifier le diagramme et 📐 Améliorer dans l’atelier');
        await page.click('[data-sw-act="cdg-edit"]'); await page.waitForSelector('dialog[open] .sw-cdg-lang.is-on[data-cdg-lang="dot"]');
        ok(/"Marie LACOMBE"/.test(await page.inputValue('dialog[open] [data-cdg-src]')), '✎ Modifier : le texte revient, langage gardé');
        await page.fill('dialog[open] [data-cdg-src]', 'digraph { "Anne DURAND" -> "Paul MAZAUD"; }');
        await page.waitForFunction(() => /Anne DURAND/.test(document.querySelector('dialog[open] .sw-cdg-out svg')?.textContent || ''), null, { timeout: 15000 });
        await page.click('dialog[open] .modal-actions [type="submit"]'); await page.waitForSelector('dialog[open] .sw-cdg-lang', { state: 'detached', timeout: 15000 });
        const ph2 = await cur(ed => ed.page().html);
        ok(/Anne DURAND/.test(ph2) && !/Marie LACOMBE/.test(ph2) && (ph2.match(/lc-code-diagramme/g) || []).length === 1, '✎ Modifier : le diagramme remplacé, pas ajouté');
        await page.click('.ui-topbar [data-ui-cmd="undo"]'); await sleep(400);
        ok(/Marie LACOMBE/.test(await cur(ed => ed.page().html)), '↶ remet l’ancien diagramme');
        ok(!outside.length, `aucune requête vers l’extérieur (${outside.join(', ')})`);

        /* ── 📝 page Markdown, export ── */
        await cur(ed => ed.addPage({ md: true, name: 'Notes VALOMBRE' })); await cur(ed => { ed.setView('split'); ed.openTab(`p:${ed.page().id}`); }); await sleep(400);
        ok(await cur(ed => typeof ed.page().md === 'string' && ed.code.value.startsWith('# Notes VALOMBRE') && ed.code.lang === 'md'), '📝 page Markdown créée, son Markdown dans le code');
        await page.waitForSelector('.swc[data-engine="cm"]', { timeout: 15000 });
        await setDoc('# Notes VALOMBRE\n\nLa famille **MAZAUD**, voir [l’accueil](index.html).\n\n- Jean\n- Marie\n'); await sleep(500);
        eq(await fr.locator('main.lc-md h1').textContent(), 'Notes VALOMBRE', '📝 l’aperçu montre la page faite du Markdown');
        await cur(ed => ed.save({ quiet: true })); await sleep(400);
        const zipRes = await fetch(`${base}api.php?action=website_export&id=${sid}&format=zip`);
        ok(/zip/.test(zipRes.headers.get('content-type') || ''), 'export : un .zip');
        const zipFile = path.join(dir, 'site.zip'); fs.writeFileSync(zipFile, Buffer.from(await zipRes.arrayBuffer()));
        if (hasPy) {
            const z = JSON.parse(spawnSync('python3', ['-I', '-c', 'import zipfile,sys,json\nz=zipfile.ZipFile(sys.argv[1])\nprint(json.dumps({n:z.read(n).decode("utf-8","replace") for n in z.namelist() if n.endswith((".html",".css",".js"))}))', zipFile], { encoding: 'utf8' }).stdout);
            ok(/<h1>Notes VALOMBRE<\/h1>/.test(z['notes-valombre.html'] || '') && /<strong>MAZAUD<\/strong>/.test(z['notes-valombre.html']), '📝 la page Markdown exportée en HTML');
            const ix = z['index.html'] || '';
            const efig = /<figure class="lc-code-diagramme"[\s\S]*?<\/figure>/.exec(ix)?.[0] || '';
            ok(/<svg/.test(efig) && /Marie LACOMBE/.test(efig) && await clean(efig.replace(/data-lc-texte="[^"]*"/, '')), '📈 export : le diagramme figé en SVG, sans script ni adresse extérieure');
            ok(/script-src 'self'/.test(ix) && !/cdn|jsdelivr|unpkg|mermaid|vega|viz-global/i.test(ix), 'export : la même CSP, aucune bibliothèque ni origine de script en plus');
        }

        /* ── ⤒ importer un .zip (« ../ » refusé) ── */
        if (hasPy) {
            const zp = path.join(dir, 'import.zip');
            spawnSync('python3', ['-I', '-c', 'import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1],"w")\nz.writestr("site/index.html","<html><head><title>Les DURAND</title></head><body><h1>Les DURAND</h1></body></html>")\nz.writestr("site/css/style.css","h1{color:#123}")\nz.writestr("../piege.html","<p>x</p>")\nz.writestr("/absolu.html","<p>y</p>")\nz.close()', zp]);
            const b64 = fs.readFileSync(zp).toString('base64');
            const r = await page.evaluate(async b => { const bytes = Uint8Array.from(atob(b), c => c.charCodeAt(0)); const f = new File([bytes], 'site-durand.zip', { type: 'application/zip' }); const ed = await window.LCNDA_EXT.siteWeb.importZip({}, f); await new Promise(res => setTimeout(res, 800)); const cur = window.LCNDA_EXT.siteWeb.current; return { pages: cur.site.pages.map(p => p.slug), css: cur.site.css, toasts: [...document.querySelectorAll('.ui-toast')].map(t => t.textContent).join(' | '), ok: !!ed }; }, b64);
            ok(r.pages.includes('index') && r.css.includes('#123'), `⤒ .zip importé (pages, CSS) ${JSON.stringify(r.pages)}`);
            ok(/Pas lus[\s\S]*\.\.\/piege\.html/.test(r.toasts) && !r.pages.some(p => /piege|absolu/.test(p)), '⤒ .zip : « ../piege.html » et le chemin absolu ne sont pas lus (et on le dit)');
        }
        ok(await page.locator('.sw-dlg [data-ui-menu="Fichier"]').count() >= 1, 'le menu Fichier est là');
        await page.locator('dialog.sw-dlg[open] [data-ui-menu="Fichier"]').last().click(); // l'éditeur du dessus (le site importé s'est ouvert)
        ok(await page.locator('.ui-actmenu .ui-actmenu-i', { hasText: 'Importer un site (.zip)' }).count() === 1, '⤒ « Importer un site (.zip)… » dans Fichier'); await page.keyboard.press('Escape');

        /* ── 👀 lecture seule (consultation), sombre ── */
        const ro = await page.evaluate(async () => {
            document.body.classList.add('is-kiosk');
            const h = document.createElement('div'); h.style.cssText = 'position:fixed;left:0;top:0;width:600px;height:300px;z-index:99999'; document.querySelector('dialog.sw-dlg[open]').appendChild(h); // dans la fenêtre ouverte (le reste de la page est inerte)
            const e = window.LCNDA_EXT.siteCode.createAuto(h, { ...window.LCNDA_EXT.siteWeb.current.codeOpts(), lang: 'html', value: '<p>VALOMBRE</p>' });
            const r = await e.cmReady(); window.__ro = e; return [r, !!e.el.querySelector('.swc-ro'), !!e.el.querySelector('[data-swc-act="snip"]'), !!e.el.querySelector('[data-swc-act="image"]'), e.view.state.readOnly];
        });
        eq(ro, ['cm', true, false, false, true], '👀 consultation : « Lecture seule », sans morceaux ni image');
        await page.evaluate(() => { const c = window.__ro.view.contentDOM; c.focus(); }); await page.keyboard.type('MAZAUD'); await page.keyboard.press('Backspace');
        eq(await page.evaluate(() => window.__ro.value), '<p>VALOMBRE</p>', '👀 consultation : la frappe ne change rien');
        await page.evaluate(() => { window.__ro.destroy(); window.__ro.el.parentElement?.remove(); document.body.classList.remove('is-kiosk'); });
        await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; window.dispatchEvent(new Event('lcnda-site-code-prefs')); });
        await page.locator('dialog.sw-dlg[open] [data-sw-view="split"]').last().click(); await tab('css'); // l'éditeur du dessus : le site importé
        await sleep(300);
        const bg = await page.evaluate(() => { const c = getComputedStyle([...document.querySelectorAll('dialog.sw-dlg[open] .swc[data-engine="cm"] .cm-editor')].pop()).backgroundColor; const m = /(\d+), (\d+), (\d+)/.exec(c); return m ? (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3 : 255; });
        ok(bg < 90, `sombre : l’éditeur de code est sombre (${bg})`);
        await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });

        /* ── un gros fichier reste rapide ── */
        const big = Array.from({ length: 20000 }, (_, i) => `.ligne-${i} { color: #${(i % 4096).toString(16).padStart(3, '0')}; margin: ${i % 40}px; }`).join('\n');
        const t0 = Date.now(); await setDoc(big); await sleep(50);
        const tSet = Date.now() - t0;
        await at(big.length); const t1 = Date.now(); await page.keyboard.type('\n.fin-valombre { padding: 1px; }'); const tType = Date.now() - t1;
        // la frappe ne dépend pas de la taille : comparée à la même frappe dans un petit fichier, dans la même fenêtre (le temps de la machine de test compte pour les deux)
        await setDoc('.petit { color: red; }'); await sleep(400); await at(22); const t2 = Date.now(); await page.keyboard.type('\n.fin-valombre { padding: 1px; }'); const tSmall = Date.now() - t2;
        ok(tSet < 3000 && tType < tSmall * 2 + 1500, `gros fichier (20 000 lignes) : mis en ${tSet} ms, 34 touches en ${tType} ms (petit fichier : ${tSmall} ms)`);
        await setDoc(big + '\n.fin-valombre { padding: 1px; }'); await sleep(300);
        ok(await page.locator('.cm-line').count() < 400, 'gros fichier : seules les lignes visibles sont dessinées');
        eq((await cur(ed => ed.code.run('minimap'))).lines, 20001, 'mini-carte : toutes les lignes du gros fichier');

        /* ── CodeMirror ne se charge pas : l'éditeur simple reste ── */
        {
            const p2 = await ctx.newPage(); const e2 = []; p2.on('pageerror', e => e2.push(e.message));
            await p2.route('**/vendor/codemirror/**', r => r.abort());
            await p2.goto(base); await p2.waitForFunction(() => window.LCNDA_EXT?.siteCode?.createAuto, null, { timeout: 30000 });
            const r = await p2.evaluate(async () => { const h = document.createElement('div'); h.style.cssText = 'width:600px;height:300px'; document.body.appendChild(h); const e = window.LCNDA_EXT.siteCode.createAuto(h, { lang: 'html', value: '' }); window.__e = e; return [await e.cmReady(), e.engine, !!e.ta]; });
            eq(r, ['ta', 'ta', true], 'CodeMirror ne se charge pas → l’éditeur simple (textarea) reste');
            await p2.focus('.swc-ta'); await p2.keyboard.type('ul>li*2'); await p2.keyboard.press('Tab');
            ok(/<ul>\n\s*<li><\/li>\n\s*<li><\/li>\n<\/ul>/.test(await p2.evaluate(() => window.__e.value)), 'l’éditeur simple marche toujours (Emmet)');
            eq(e2, [], 'pas d’erreur sans CodeMirror'); await p2.close();
        }
        eq(errors, [], 'aucune erreur dans la console');
        ok(!outside.length, `aucune requête vers l’extérieur (${outside.join(', ')})`);
        console.log(`✓ navigateur : ${n} vérifications en tout`);
    } finally {
        if (browser) await browser.close();
        proc.kill();
        fs.rmSync(dir, { recursive: true, force: true });
    }
    console.log(`✓ éditeur de code et diagrammes en code : ${n} vérifications`);
})().catch(e => { console.error(e); process.exit(1); });
