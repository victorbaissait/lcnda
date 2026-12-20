'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🛡 Protection contre le code venu d'ailleurs (Content-Security-Policy de la fenêtre principale, lib/csp.php) :   node tests/test-csp.js
 *  - statique : la règle (script-src 'self' + jeton de la page + 'wasm-unsafe-eval', ni 'unsafe-inline' ni 'unsafe-eval', object-src 'none',
 *    base-uri, worker-src) ; chaque <script> écrit dans index.php et l'écran du verrou porte le jeton ; plus aucun « onclick=… »,
 *    « onerror=… », « onsubmit=… » dans le HTML fait par l'app (assets/js) ; plus de new Function / eval ;
 *  - serveur : l'en-tête est là sur index.php (un jeton différent à chaque ouverture) ; (l'écran du verrou : vérifié dans le code) ;
 *  - navigateur : l'app ouverte, chaque onglet et les entrées de la colonne (Graphiques, Carte, Listes), la fiche d'une personne,
 *    l'éditeur de site (aperçu qui exécute ses scripts), les diagrammes en code (Mermaid, Graphviz, Vega-Lite sans eval), la lecture
 *    du texte (Tesseract en WebAssembly), les petits
 *    gestes passés en data- (image cassée, formulaire, bouton) : AUCUN refus de la règle (securitypolicyviolation, console),
 *    aucune erreur JavaScript ; et la règle refuse bien un « onerror=… » glissé dans la page et un script d'une autre adresse.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { if (failed) { process.exitCode = 1; console.log(`Échec : ${failed} vérification(s) en erreur, ${passed} bonnes`); } else console.log(`✓ protection de la page (CSP) : ${passed} vérifications`); };

(async () => {
    /* ─── statique ─── */
    await t('statique : la règle de lib/csp.php', () => {
        const s = read('lib/csp.php');
        const pol = s.match(/function csp_main_policy\(\): string\s*\{\s*return (.+);\n\}/)[1];
        assert.match(pol, /script-src 'self' 'nonce-" \. csp_nonce\(\) \. "' 'wasm-unsafe-eval'; script-src-attr 'none'; object-src 'none'; base-uri 'self'; worker-src 'self' blob:; frame-ancestors 'self'/);
        assert.doesNotMatch(pol, /'unsafe-inline'|'unsafe-eval'|https?:|\*/, 'ni unsafe-inline, ni unsafe-eval, ni adresse extérieure');
        assert.match(s, /random_bytes\(18\)/, 'jeton : 18 octets au hasard');
    });
    await t('statique : index.php et l’écran du verrou — l’en-tête, et le jeton sur chaque <script> écrit dans la page', () => {
        for (const f of ['index.php', 'lib/verrou_page.php']) {
            const s = read(f);
            assert.match(s, /header\('Content-Security-Policy: ' \. csp_main_policy\(\)/, f);
            const tags = s.match(/<script\b[^>]*>/g) || [];
            assert.ok(tags.length > 3, f);
            const bad = tags.filter(x => !/\bsrc=/.test(x) && !/csp_nonce_attr\(\)/.test(x));
            assert.deepEqual(bad, [], `${f} : <script> sans le jeton`);
            assert.match(s, /i18n_page_script\(csp_nonce\(\)\)/, f);
        }
        assert.match(read('index.php'), /<script src="assets\/js\/app-csp\.js\?v=\d+"<\?= csp_nonce_attr\(\) \?>><\/script>[^\n]*\n\s*<script src="assets\/js\/app-observateurs\.js/, 'app-csp.js en tout premier');
        assert.match(read('lib/i18n.php'), /'<script' \. \$na \. '>window\.LCNDA_I18N_DATA='/);
    });
    await t('statique : plus de « onclick=… », « onerror=… », « onsubmit=… » dans le HTML fait par l’app, ni de new Function / eval', () => {
        const dir = path.join(appRoot, 'assets/js'), bad = [];
        const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) {
            const s = fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), rel = path.relative(appRoot, p); // (sans les commentaires)
            for (const m of s.matchAll(/\son(click|error|load|submit|change|input|keydown|keyup|mouseover|mouseout|focus|blur)=\\?["']/g)) bad.push(`${rel} : ${s.slice(m.index, m.index + 50)}`);
            for (const m of s.matchAll(/(?<![\w.$])(new Function\s*\(|Function\s*\(\s*['"`]|eval\s*\()/g)) bad.push(`${rel} : ${s.slice(m.index, m.index + 40)}`);
        } });
        walk(dir);
        assert.deepEqual(bad, []);
        const csp = read('assets/js/app-csp.js');
        for (const k of ['data-lc-nosubmit', 'data-lc-imgfail', 'data-lc-click', "'securitypolicyviolation'", 'withNonce']) assert.ok(csp.includes(k), k);
    });
    await t('statique : Vega dessine sans eval (vega-interpreter), la petite page des diagrammes porte le jeton', () => {
        const dg = read('assets/js/heritage-site-web-diagramme.js');
        assert.match(dg, /'assets\/vendor\/vega\/vega-interpreter\.js\?v=\d+'/);
        assert.match(dg, /V\.parse\(vg,null,\{ast:true\}\),\{renderer:'none',loader:loader,expr:V\.expressionInterpreter\}/);
        assert.match(dg, /if\(NONCE\)s\.nonce=NONCE;/);
        assert.match(read('assets/vendor/vega/vega-interpreter.js'), /vega\.expressionInterpreter = expression;/);
        assert.match(read('assets/vendor/vega/LICENSE-vega-interpreter'), /Redistribution and use/);
    });

    /* ─── serveur et navigateur ─── */
    const phpPath = findPhp([devBundledPhp()]);
    let chromium = null;
    try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    if (!phpPath || !chromium) { console.log('— PHP ou Playwright absent : partie navigateur sautée'); return finish(); }

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-csp-'));
    const dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start) VALUES (1,'Jean','FAURE','male',1),(2,'Marie','LACHAUD','female',0),(3,'Pierre','FAURE','male',0),(4,'Rose','MAZEL','female',0)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,3,4)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1)");
$t = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
$pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,?,'3 mai 1850',1850)")->execute([$t]);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env, maxBuffer: 1 << 26 });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exitCode = 1; return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: { ...env, PHP_CLI_SERVER_WORKERS: '4' }, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }

    let nonce1 = '';
    await t('serveur : l’en-tête de index.php, un jeton nouveau à chaque ouverture, le même dans la page', async () => {
        const r1 = await fetch(base), r2 = await fetch(base), h1 = r1.headers.get('content-security-policy') || '', h2 = r2.headers.get('content-security-policy') || '';
        assert.match(h1, /^script-src 'self' 'nonce-[A-Za-z0-9_-]{24}' 'wasm-unsafe-eval'; script-src-attr 'none'; object-src 'none'; base-uri 'self'; worker-src 'self' blob:; frame-ancestors 'self'$/, h1);
        nonce1 = h1.match(/'nonce-([^']+)'/)[1];
        assert.notEqual(nonce1, h2.match(/'nonce-([^']+)'/)[1], 'un jeton par ouverture');
        const html = await r1.text(), inline = (html.match(/<script\b[^>]*>/g) || []).filter(x => !/\bsrc=/.test(x));
        assert.ok(inline.length >= 5, 'des <script> écrits dans la page');
        assert.deepEqual(inline.filter(x => !x.includes(`nonce="${nonce1}"`)), [], 'chacun porte le jeton de la page');
        assert.ok(html.includes(`<script src="assets/js/app-csp.js?v=`) && html.includes(`nonce="${nonce1}"></script>`));
        assert.equal(r1.headers.get('x-frame-options'), 'SAMEORIGIN');
    });

    const browser = await chromium.launch();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.addInitScript(() => {
            try { ['suivi', 'animaux', 'fiches', 'adn', 'tresors', 'documents', 'catalogue'].forEach(k => localStorage.setItem('genealogie-menu-' + k, '1')); } catch (_) {}
            window.__cspV = [];
            document.addEventListener('securitypolicyviolation', e => window.__cspV.push(`${e.effectiveDirective} ${String(e.blockedURI).slice(0, 80)} ${String(e.sourceFile || '').slice(-60)}:${e.lineNumber} « ${String(e.sample || '').slice(0, 60)} »`));
        });
        await ctx.route(u => !u.href.startsWith(base), r => r.abort()); // pas d'internet (tuiles, polices…)
        const page = await ctx.newPage();
        let errs = [], csp = [];
        page.on('pageerror', e => errs.push('pageerror ' + e.message));
        page.on('console', m => { const x = m.text(); if (/Content Security Policy|Refused to (execute|load|evaluate|compile|run)/i.test(x)) csp.push(`console (${m.location()?.url?.slice(-50) || ''}) ${x.slice(0, 260)}`); else if (m.type() === 'error' && !/Failed to load resource/.test(x)) errs.push('console.error ' + x.slice(0, 260)); });
        const violations = async () => { const v = await page.evaluate(() => [...window.__cspV]); await page.evaluate(() => { window.__cspV.length = 0; }); return v.concat(csp.splice(0)); };
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_CSP, null, { timeout: 30000 });
        await page.waitForTimeout(1200);

        await t('navigateur : le jeton est lu par la page (LCNDA_CSP), jamais dans le HTML (attribut masqué)', async () => {
            const r = await page.evaluate(() => ({ n: window.LCNDA_CSP.nonce, attr: document.querySelector('script[nonce]')?.getAttribute('nonce') }));
            assert.equal(r.n.length, 24); assert.equal(r.attr, '', 'le navigateur cache l’attribut nonce (pas lisible par un sélecteur CSS)');
        });
        await t('navigateur : ouverture de l’app sans aucun refus ni erreur', async () => { assert.deepEqual(await violations(), []); assert.deepEqual(errs, []); });

        /* les onglets et la colonne */
        const problems = [];
        const settle = async () => { await page.waitForFunction(() => ![...document.querySelectorAll('#workspace .ui-spinner,#workspace .loading-screen')].some(e => e.offsetParent), null, { timeout: 12000 }).catch(() => {}); await page.waitForTimeout(250); };
        const check = async id => { await settle(); const v = await violations(); if (v.length || errs.length) problems.push(`${id} → ${v.concat(errs).slice(0, 3).join(' ¦ ')}`); errs = []; };
        const go = async hash => { await page.evaluate(h => { document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); location.hash = h; }, hash); await page.waitForTimeout(400); };
        let screens = 0;
        for (const m of ['dashboard', 'personnes', 'suivi', 'documents', 'catalogue', 'graphiques', 'carte', 'listes', 'chronologie', 'recherche', 'enquetes', 'fiches', 'adn', 'comparaison', 'tresors', 'maintenance', 'jeu']) {
            await go('#' + m); await check(m); screens++;
            if (!['graphiques', 'carte', 'listes'].includes(m)) continue;
            const sides = await page.$$eval('#sidebar-content [data-side-value]', l => l.map(x => x.dataset.sideValue));
            for (const s of sides) {
                await page.evaluate(v => [...document.querySelectorAll('#sidebar-content [data-side-value]')].find(x => x.dataset.sideValue === v)?.click(), s);
                await page.waitForTimeout(350); await check(`${m}/${s}`); screens++;
            }
        }
        for (const s of ['', 'identite', 'famille', 'vie', 'documents', 'tout']) { await go(`#personnes/1${s ? '/' + s : ''}`); await page.waitForTimeout(500); await check('fiche ' + (s || '(départ)')); screens++; }
        await t(`navigateur : ${screens} écrans (onglets, colonne, fiche) sans aucun refus de la règle ni erreur`, () => { assert.ok(screens > 40, `seulement ${screens}`); assert.deepEqual(problems, []); });

        await t('navigateur : les diagrammes en code (Mermaid, Graphviz, Vega-Lite) se dessinent dans leur petite page, sans eval', async () => {
            const src = { mermaid: 'flowchart TD\n  A[Jean FAURE] --> B[Pierre FAURE]', dot: 'digraph { "Jean FAURE" -> "Pierre FAURE"; }',
                vegalite: JSON.stringify({ data: { values: [{ d: '1850', n: 4 }, { d: '1860', n: 7 }] }, mark: 'bar', encoding: { x: { field: 'd', type: 'ordinal' }, y: { field: 'n', type: 'quantitative' } } }) };
            for (const [lang, s] of Object.entries(src)) {
                const r = await page.evaluate(async ([l, x]) => { try { return { ok: true, svg: await window.LCNDA_EXT.siteDiagram.render(l, x) }; } catch (e) { return { ok: false, err: e.message }; } }, [lang, s]);
                assert.ok(r.ok && /<svg/.test(r.svg), `${lang} : ${r.err || ''}`);
            }
            assert.deepEqual(await violations(), []); assert.deepEqual(errs, []);
        });

        await t('navigateur : l’éditeur de site — l’aperçu exécute ses scripts (jeton), ▶ Tester exécute le JavaScript du site', async () => {
            await go('#listes');
            await page.evaluate(() => { window.LCNDA_EXT.siteWeb.open({ data: window.LCNDA_EXT.siteWeb.blankSite(), name: 'La famille FAURE' }); });
            await page.waitForSelector('dialog.sw-dlg[open] [data-sw-frame]');
            await page.waitForFunction(() => window.LCNDA_EXT.siteWeb.current?.ready === true, null, { timeout: 15000 }); // le pont (script de l'aperçu) a répondu
            const srcdoc = await page.evaluate(() => document.querySelector('[data-sw-frame]').srcdoc);
            assert.match(srcdoc, new RegExp(`<script data-lcb nonce="${await page.evaluate(() => window.LCNDA_CSP.nonce)}">`));
            await page.evaluate(() => { const ed = window.LCNDA_EXT.siteWeb.current; ed.site.js = 'document.body.setAttribute("data-js-du-site", "oui");'; ed.setMode('play'); });
            let ran = false; for (let i = 0; i < 40 && !ran; i++) { for (const f of page.frames()) { try { if (await f.evaluate(() => document.body?.getAttribute('data-js-du-site') === 'oui')) ran = true; } catch (_) {} } if (!ran) await page.waitForTimeout(250); }
            assert.ok(ran, 'le JavaScript du site a tourné dans l’aperçu ▶ Tester');
            assert.deepEqual(await violations(), []); assert.deepEqual(errs, []);
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }));
        });

        await t('navigateur : les petits gestes passés en data- (image cassée, formulaire qui ne s’envoie pas, bouton)', async () => {
            const r = await page.evaluate(async () => {
                const host = document.createElement('div'); document.body.appendChild(host);
                host.innerHTML = '<figure id="f1"><img data-lc-imgfail="fig-hide" src="data:image/png;base64,AAAA"></figure>'
                    + '<figure id="f2"><img data-lc-imgfail="fig-class:is-noimg remove" src="data:image/png;base64,AAAA"></figure>'
                    + '<figure id="f3"><img data-lc-imgfail="fig-text" data-lc-imgfail-text="Image indisponible <b>" src="data:image/png;base64,AAAA"></figure>'
                    + '<p id="p4"><img data-lc-imgfail="span:air-noimg" data-lc-imgfail-text="📜" src="data:image/png;base64,AAAA"></p>'
                    + '<form id="fo" data-lc-nosubmit><button>Envoyer</button></form><pre id="pre">à copier</pre><button id="cp" data-lc-click="copy-prev" data-done="✓ Copié">📋</button>';
                await new Promise(r => setTimeout(r, 400));
                const href = location.href; host.querySelector('#fo button').click(); await new Promise(r => setTimeout(r, 300));
                let copied = ''; try { navigator.clipboard.writeText = async x => { copied = x; }; } catch (_) {}
                host.querySelector('#cp').click(); await new Promise(r => setTimeout(r, 200));
                const out = { f1: host.querySelector('#f1').hidden, f2: host.querySelector('#f2').className + '|' + !!host.querySelector('#f2 img'), f3: host.querySelector('#f3').textContent, p4: host.querySelector('#p4').innerHTML, stay: location.href === href, cp: host.querySelector('#cp').textContent, copied };
                host.remove(); return out;
            });
            assert.deepEqual(r, { f1: true, f2: 'is-noimg|false', f3: 'Image indisponible <b>', p4: '<span class="air-noimg">📜</span>', stay: true, cp: '✓ Copié', copied: 'à copier' });
            assert.deepEqual(await violations(), []); assert.deepEqual(errs, []);
        });

        await t('navigateur : une page faite par l’app dans un cadre (srcdoc, comme les aperçus) exécute ses scripts avec le jeton, pas sans', async () => {
            const r = await page.evaluate(async () => {
                const mk = html => new Promise(res => { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.style.display = 'none';
                    const on = e => { if (e.source === f.contentWindow) { window.removeEventListener('message', on); res(e.data); f.remove(); } }; window.addEventListener('message', on);
                    setTimeout(() => { window.removeEventListener('message', on); res('rien'); f.remove(); }, 1500); f.srcdoc = html; document.body.appendChild(f); });
                const doc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'"><script>parent.postMessage("a tourné","*")</script>';
                return [await mk(window.LCNDA_CSP.withNonce(doc)), await mk(doc)];
            });
            assert.deepEqual(r, ['a tourné', 'rien']);
            const v = await violations(); assert.ok(v.length >= 1 && v.every(x => /script-src/.test(x)), 'le second est refusé : ' + v.join(' ¦ '));
        });

        await t('navigateur : la règle refuse un « onerror=… » glissé dans la page et un script venu d’une autre adresse', async () => {
            const r = await page.evaluate(async () => {
                const host = document.createElement('div'); document.body.appendChild(host);
                host.innerHTML = '<img src="data:image/png;base64,AAAA" onerror="window.__pirate=1">';
                const s = document.createElement('script'); s.src = 'https://pirate.example/x.js'; let blocked = false; s.onerror = () => { blocked = true; }; document.head.appendChild(s);
                const i = document.createElement('script'); i.textContent = 'window.__pirate2=1'; document.head.appendChild(i);
                await new Promise(r => setTimeout(r, 600)); host.remove(); s.remove(); i.remove();
                return { a: window.__pirate || 0, b: window.__pirate2 || 0, blocked };
            });
            assert.deepEqual(r, { a: 0, b: 0, blocked: true });
            const v = (await violations()).join('\n');
            assert.match(v, /script-src-attr/, 'onerror refusé'); assert.match(v, /script-src-elem https:\/\/pirate\.example/, 'script d’ailleurs refusé'); assert.match(v, /script-src-elem inline/, 'script écrit sans le jeton refusé');
            errs = [];
        });

        await t('navigateur : un module ajouté par une adresse de l’app (dynamique) et un fil de calcul blob: marchent', async () => {
            const r = await page.evaluate(async () => {
                const w = new Worker(URL.createObjectURL(new Blob(['postMessage(6*7)'], { type: 'text/javascript' })));
                const v = await new Promise(res => { w.onmessage = e => res(e.data); setTimeout(() => res('rien'), 2000); }); w.terminate();
                const wasm = await WebAssembly.instantiate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])).then(() => 'ok', e => e.message);
                return { v, wasm };
            });
            assert.deepEqual(r, { v: 42, wasm: 'ok' });
            assert.deepEqual(await violations(), []); assert.deepEqual(errs, []);
        });
        await t('navigateur : la lecture du texte (Tesseract, WebAssembly, fil de calcul) marche sous la règle', async () => {
            const r = await page.evaluate(async () => {
                const c = document.createElement('canvas'); c.width = 900; c.height = 200; const g = c.getContext('2d');
                g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; g.font = 'bold 72px Arial, sans-serif'; g.fillText('JEAN FAURE 1850', 30, 130);
                try { const T = await window.LCNDA_APP.loadOcrEngine(); const res = await T.recognize(c.toDataURL('image/png'), 'fra'); return String(res?.data?.text || ''); } catch (e) { return 'ERREUR ' + e.message; }
            });
            assert.match(r, /FAURE/, r);
            assert.deepEqual(await violations(), []); assert.deepEqual(errs, []);
        });
        await ctx.close();
    } finally {
        await browser.close();
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})().catch(e => { console.error(e); process.exitCode = 1; });
