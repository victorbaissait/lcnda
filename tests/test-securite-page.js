#!/usr/bin/env node
/* 🔐 Sécurité de la page (injection côté navigateur, réglages abîmés) :   node tests/test-securite-page.js
 *  1. une base pleine de pièges — « <img src=x onerror=…> », « "><svg onload=…> », adresses « javascript: », « {{7*7}} », « ${7*7} »,
 *     inversion de sens (U+202E), textes de 10 000 signes — dans les noms, lieux, notes, sources, événements, médias, étiquettes (nom et
 *     couleur), enquêtes, vues enregistrées, groupes de noms ; puis tous les onglets, toutes les listes, tous les réglages, une fiche, la
 *     recherche, la palette de commandes et quelques toasts : rien ne s'exécute (window.__x jamais posé), aucune adresse « javascript: »
 *     cliquable, aucun attribut « on… » venu des données ;
 *  2. le localStorage abîmé (toutes les clés « genealogie-* » du code mises à null, un nombre, « { », un énorme tableau, « __proto__ ») :
 *     l'app démarre et ouvre ses écrans ; aucune pollution du prototype ({}.polluted reste vide) ;
 *  3. pas de service worker qui mettrait des données en cache.
 * Le serveur : un vrai « php -S » sur une base temporaire (même démarrage que tests/test-securite-nuit.js). */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const ok = msg => console.log('  ✓ ' + msg);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ONLY = process.env.SECU_PAGE_ONLY || ''; // « xss » ou « ls » pour une seule partie

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEUlEQVR4nGM4saoCK2IYSAkA+7xb4bzwD28AAAAASUVORK5CYII=', 'base64');
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

/* les pièges : chacun pose window.__x s'il s'exécute */
const XS = 'Zed</textarea></title></style><img src=x onerror=window.__x=1>"><svg onload=window.__x=1>\'><img src=x onerror=window.__x=1>{{7*7}}${7*7}\u202Eesrever';
const JS = 'javascript:window.__x=1//';
const LONG = 'A'.repeat(10000);

const SEED = String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php';
$pdo = db(); $X = getenv('SP_XS'); $J = getenv('SP_JS'); $L = getenv('SP_LONG');
$tag = static function (string $t) use ($pdo): int { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pdo->prepare('INSERT INTO surname_groups(id,name,description) VALUES(1,?,?)')->execute(["G$X", $X]);
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,middle_name,last_name,prefix,suffix,gender,living_status,is_start,is_bookmarked,surname_group_id,reference_number) VALUES(?,?,?,?,?,?,?,?,?,1,1,?)');
$ins->execute([1, "Jean$X", $X, "MAZ$X", $X, $X, 'male', 'deceased', 1, $X]);
$ins->execute([2, "Pierre$X", '', "MAZ$X", '', '', 'male', 'deceased', 0, '']);
$ins->execute([3, "Marie$X", '', "LAC$X", '', '', 'female', 'deceased', 0, '']);
$ins->execute([4, "Anne$X", '', "DUR$X", '', '', 'female', 'deceased', 0, '']);
$ins->execute([5, "Paul$X", '', "MAZ$X", '', '', 'male', 'living', 0, '']);
$ins->execute([6, $L, '', $L, '', '', 'unknown', 'unknown', 0, '']);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,2,3),(2,1,4)");
$pdo->exec("INSERT INTO family_children(family_id,child_id,position) VALUES(1,1,1),(2,5,1),(1,6,2)");
$pl = $pdo->prepare('INSERT INTO places(id,name,county,state,country,alternate_names,latitude,longitude,description) VALUES(?,?,?,?,?,?,?,?,?)');
$pl->execute([1, "Treignac$X", $X, $X, "France$X", $X, 45.53, 1.79, $X]); $pl->execute([2, $J, '', '', '', '', 45.6, 1.7, $J]);
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,address,title,description,cause,agency) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)");
foreach ([1, 2, 3, 4, 5] as $i) {
    $ev->execute(['person', $i, null, $tag('BIRT'), "12 mars 18{$i}0 $X", 1800 + $i * 10, (1800 + $i * 10) . '-03-12', 1, $X, $X, $X, $X, $X]);
    if ($i !== 5) { $ev->execute(['person', $i, null, $tag('DEAT'), "1 mai 18{$i}9", 1809 + $i * 10, (1809 + $i * 10) . '-05-01', 2, '', $X, $X, $X, '']); }
}
$ev->execute(['person', 1, null, $tag('OCCU'), '1830', 1830, '1830-01-01', 1, '', "Meunier$X", $X, '', '']);
$ev->execute(['family', null, 2, $tag('MARR'), '3 février 1830', 1830, '1830-02-03', 1, '', $X, $X, '', '']);
$pdo->prepare("INSERT INTO notes(entity_type,entity_id,title,body,created_at) VALUES('person',1,?,?,datetime('now')),('person',1,?,?,datetime('now'))")->execute(["Note$X", "<script>window.__x=1</script>$X [lien](javascript:window.__x=1) " . $J, 'Longue', $L]);
$pdo->prepare('INSERT INTO sources(id,title,author,agency,publication,url,text) VALUES(1,?,?,?,?,?,?)')->execute(["Registre$X", $X, $X, $X, $J, $X]);
$pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id,page,quality,note) VALUES('person',1,1,?,?,?)")->execute([$X, $X, $X]);
foreach ([1, 2] as $m) { file_put_contents(MEDIA_DIR . "/img00$m.png", base64_decode(getenv('SP_PNG'))); }
$md = $pdo->prepare("INSERT INTO media(id,title,description,media_type,filename,thumbnail,transcription,date_text,document_reference,document_title,document_url) VALUES(?,?,?,'image',?,?,?,?,?,?,?)");
$md->execute([1, "Photo$X", $X, 'img001.png', 'img001.png', $X, "1900$X", $X, $X, $J]); $md->execute([2, $X, $X, 'img002.png', 'img002.png', '', '', '', '', $J]);
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(2,'person',2)");
$pdo->prepare('INSERT INTO labels(id,name,color,description) VALUES(1,?,?,?),(2,?,?,?)')->execute(["Tag$X", 'red;background:url(x)"><img src=x onerror=window.__x=1>', $X, 'Tag2', 'expression(window.__x=1)', $X]);
$pdo->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'person',1),(2,'person',1),(1,'event',1)");
$pdo->prepare("INSERT INTO investigations(id,person_id,title,question,known_facts,documents,status) VALUES(1,1,?,?,?,?,'open')")->execute(["Enquête$X", $X, $X, $X]);
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,url,notes,status) VALUES(1,'lead',?,?,?,'to_explore'),(1,'source',?,?,?,'explored')")->execute(["Piste$X", $J, $X, $X, 'data:text/html,<script>window.__x=1</script>', $X]);
$pdo->prepare("INSERT INTO saved_views(module,name,config_json) VALUES('listes',?,'{}'),('carte',?,'{\"x\":1}')")->execute(["Vue$X", "Vue$X"]);
echo json_encode(['ok' => 1]);`;

/* les écrans : tirés du code (les onglets, les listes, les réglages), pour ne pas en oublier quand il en vient de nouveaux */
function screens() {
    const src = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8');
    const block = src.slice(src.indexOf('const modules = {'), src.indexOf('const defaultMenuOrder'));
    const mods = [...block.matchAll(/(?:^|[\s,{])([a-z_]+):\s*\[/g)].map(m => m[1]);
    const grab = name => { const s = src.slice(src.indexOf(`const ${name}`)); return [...s.slice(0, s.indexOf('\n')).matchAll(/\['([a-z0-9_]+)','/g)].map(m => m[1]); };
    return {mods: [...new Set(mods)], lists: grab('defaultListTypes'), maint: grab('defaultMaintenanceTabs')};
}

/* toutes les clés « genealogie-* » écrites en toutes lettres dans le code */
function lsKeys() {
    const dir = path.join(appRoot, 'assets/js'), keys = new Set();
    for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.js') || f.endsWith('.min.js')) continue;
        for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/['"`](genealogie-[a-z0-9-]+)['"`]/g)) keys.add(m[1]);
    }
    return [...keys];
}

/* dans la page : ce qui a pu s'exécuter, et ce qui pourrait s'exécuter d'un clic */
function installProbe() {
    const hits = [];
    Object.defineProperty(window, '__x', {configurable: false, get: () => (hits.length ? 1 : undefined), set: () => { hits.push(String(window.__where || '?')); }});
    window.__hits = hits;
}
function scanDom(rootDoc) {
    const bad = [], seen = new Set();
    const walk = root => {
        for (const el of root.querySelectorAll('*')) {
            for (const a of el.attributes) {
                const n = a.name.toLowerCase(), v = a.value || '';
                if (n.startsWith('on') && /__x/.test(v)) bad.push(`${el.tagName} ${n}=${v.slice(0, 60)}`);
                if (['href', 'src', 'action', 'formaction', 'xlink:href', 'data', 'poster'].includes(n) && /^\s*(javascript|vbscript|data:text\/html)/i.test(v.replace(/[\u0000-\u001f]/g, ''))) bad.push(`${el.tagName} ${n}=${v.slice(0, 60)}`);
                if (n === 'style' && /__x|url\(\s*x\)|expression\(/i.test(v)) bad.push(`${el.tagName} style=${v.slice(0, 80)}`);
            }
            if (el.tagName === 'SCRIPT' && /^\s*window\.__x=1\s*$/.test(el.textContent || '')) bad.push('SCRIPT ' + el.textContent.slice(0, 60)); // (les réglages en JSON de la page, échappés, ne comptent pas)
            if (el.shadowRoot && !seen.has(el.shadowRoot)) { seen.add(el.shadowRoot); walk(el.shadowRoot); }
            if (el.tagName === 'IFRAME') { try { if (el.contentDocument) walk(el.contentDocument); } catch (_) {} }
        }
    };
    walk(rootDoc || document);
    return [...new Set(bad)];
}

(async () => {
    let pw = null;
    for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-secu-page-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1', PHP_CLI_SERVER_WORKERS: '4',
        SP_XS: XS, SP_JS: JS, SP_LONG: LONG, SP_PNG: PNG.toString('base64')};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', SEED], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/"ok"/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = Number(process.env.SECU_PAGE_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    let browser = null;
    try {
        for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        browser = await pw.chromium.launch();
        const S = screens();
        assert.ok(S.mods.length > 20 && S.lists.length > 50 && S.maint.length > 30, `écrans lus dans app.js : ${S.mods.length} / ${S.lists.length} / ${S.maint.length}`);

        /* une page neuve, la sonde posée avant tout script de l'app */
        const newPage = async (initLs = null) => {
            const ctx = await browser.newContext({viewport: {width: 1280, height: 860}});
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
            await ctx.addInitScript(`(${installProbe})()`);
            if (initLs) await ctx.addInitScript(initLs);
            const page = await ctx.newPage();
            const errors = []; page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
            page.on('dialog', d => d.dismiss().catch(() => {}));
            await page.goto(base);
            await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
            return {ctx, page, errors};
        };
        const show = async (page, where, mod, extra = {}) => {
            await page.evaluate(([w, m, e]) => {
                window.__where = w; document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} });
                const st = window.LCNDA_APP.state; Object.assign(st, e); window.LCNDA_APP.setModule(m);
            }, [where, mod, extra]);
            await sleep(700);
            for (let k = 0; k < 20; k++) { if (!(await page.evaluate(() => !!document.querySelector('#workspace .loading, #workspace [aria-busy="true"]')))) break; await sleep(250); }
        };
        const verdict = async (page, label) => {
            const hits = await page.evaluate(() => window.__hits.slice());
            const dom = await page.evaluate(`(${scanDom})()`);
            return {hits, dom, label};
        };

        if (!ONLY || ONLY === 'xss') {
            const {ctx, page, errors} = await newPage();
            const found = [];
            const check = async label => { const v = await verdict(page, label); if (v.hits.length || v.dom.length) found.push(`${label} → exécuté : ${JSON.stringify([...new Set(v.hits)])} ; DOM : ${JSON.stringify(v.dom.slice(0, 4))}`); await page.evaluate(() => { window.__hits.length = 0; }); };
            // la fiche (toutes ses sections), l'arbre, les onglets
            await show(page, 'fiche', 'personnes', {currentPersonId: 1}); await sleep(800); await check('fiche');
            for (const tab of await page.$$eval('#workspace [data-fsec-tab], #workspace [role="tab"][data-tab]', b => b.map(x => x.dataset.fsecTab || x.dataset.tab).filter(Boolean)).catch(() => [])) {
                await page.evaluate(t => { window.__where = 'fiche/' + t; document.querySelector(`#workspace [data-fsec-tab="${t}"], #workspace [role="tab"][data-tab="${t}"]`)?.click(); }, tab); await sleep(300);
            }
            await check('fiche (onglets)');
            // survols (bulles, aperçus) : la fiche, la carte, l'arbre
            const hoverAll = (w) => page.evaluate(async where => { window.__where = where; const els = [...document.querySelectorAll('#workspace [title], #workspace [data-tip], #workspace [data-person-id], #workspace [data-open-person], #workspace svg g, #workspace .map-marker, #workspace [data-person-map-place]')].slice(0, 400);
                for (const el of els) { for (const t of ['pointerover', 'mouseover', 'mouseenter', 'mousemove', 'focusin']) el.dispatchEvent(new MouseEvent(t, {bubbles: t !== 'mouseenter', clientX: 50, clientY: 50})); }
                await new Promise(r => setTimeout(r, 600)); }, w);
            await hoverAll('fiche (survol)'); await check('fiche (survol)');
            // les fenêtres de modification (personne, événement, note, source) : leurs champs reçoivent les pièges
            for (const sel of ['#workspace [data-edit-person-inline]', '#workspace [data-edit-event]', '#workspace [data-edit-note]', '#workspace [data-edit-source]', '#workspace [data-edit-person]']) {
                await page.evaluate(x => { window.__where = 'fenêtre ' + x; document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); document.querySelector(x)?.click(); }, sel); await sleep(900); await check('fenêtre ' + sel);
            }
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }));
            for (const m of ['carte', 'graphiques', 'chronologie']) { await show(page, m, m, {currentPersonId: 1}); await hoverAll(m + ' (survol)'); await check(m + ' (survol)'); }
            for (const m of S.mods) { await show(page, m, m, {currentPersonId: 1, currentInvestigationId: 0}); await check('onglet ' + m); }
            await show(page, 'enquête', 'enquetes', {enquetesTab: 'enquetes', currentInvestigationId: 1, investigationFolderId: 0}); await sleep(800); await check('enquête');
            await show(page, 'recherche', 'recherche', {research: {category: 'all', q: 'Zed'}}); await check('recherche');
            // les listes et les réglages ajoutés par les modules au démarrage (🕰 Heures du monde…) en plus de ceux écrits dans app.js
            const rt = await page.evaluate(() => { const A = window.LCNDA_APP; return {lists: (A.defaultListTypes || []).map(x => x[0]), maint: (A.orderedMaintenanceTabs?.() || []).map(x => x[0])}; });
            S.lists = [...new Set([...S.lists, ...rt.lists])]; S.maint = [...new Set([...S.maint, ...rt.maint])];
            for (const l of S.lists) { await show(page, 'liste ' + l, 'listes', {listType: l, listDisplay: 'table'}); await check('liste ' + l); }
            for (const l of ['persons', 'events', 'places', 'media', 'labels']) { await show(page, 'liste cartes ' + l, 'listes', {listType: l, listDisplay: 'cards'}); await check('liste (cartes) ' + l); }
            for (const t of S.maint) { await show(page, 'réglages ' + t, 'maintenance', {maintenanceTab: t}); await check('réglages ' + t); }
            // la palette de commandes (recherche rapide), les toasts, l'aperçu avant impression d'une fiche
            await show(page, 'fiche', 'personnes', {currentPersonId: 1});
            await page.evaluate(x => { window.__where = 'toast'; const A = window.LCNDA_APP; A.toast?.(x); A.toast?.(x, 'error'); window.LCNDA_UI?.toast?.(x); }, XS); await sleep(400); await check('toasts');
            await page.evaluate(() => { window.__where = 'palette'; document.dispatchEvent(new KeyboardEvent('keydown', {key: 'k', ctrlKey: true, bubbles: true})); }); await sleep(500);
            await page.keyboard.type('Zed'); await sleep(1200); await check('palette de commandes');
            await page.keyboard.press('Escape');
            await page.evaluate(() => { window.__where = 'impression'; window.LCNDA_UI?.printPage?.('Fiche'); }); await sleep(1500); await check('aperçu avant impression');
            // l'export de la fiche en HTML (et en XHTML pour l'ePub) : lu comme un document, aucun attribut « on… », aucun lien « javascript: »
            await page.evaluate(`window.__scanDom = ${scanDom}`);
            const exp = await page.evaluate(async () => {
                const FE = window.LCNDA_FICHE_EXPORTS, d = await window.LCNDA_APP.api('person', {id: 1}), m = FE.buildModel(d, {privacy: 'show'}), out = [];
                for (const [k, html] of [['html', FE.toHtml(m)], ['xhtml', FE.toXhtml ? FE.toXhtml(FE.toHtml(m)) : '']]) {
                    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
                    const bad = window.__scanDom(doc); if (bad.length) out.push(k + ' : ' + bad.join(' ; '));
                }
                return out;
            });
            if (exp.length) found.push('export de la fiche → ' + exp.join(' | '));
            // 🕰 Heures du monde : le style et les villes (réglages gardés dans la base, widget) recopiés dans le cadran
            const hz = await page.evaluate(x => { const H = window.LCNDA_EXT?.horloges; if (!H?.clocksHtml) return ['module absent'];
                const html = H.clocksHtml([{id: 'c1', name: x, tz: 'Europe/Paris', lat: x, lon: x}], {...H.styleOf(), kind: 'both', text: x, face: x, ring: x, hands: x, second: x, bg: x});
                const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html'); return window.__scanDom(doc).concat(doc.querySelectorAll('img, svg svg, [onerror], [onload]').length ? ['élément injecté'] : []); }, XS);
            if (hz.length) found.push('Heures du monde → ' + hz.join(' ; '));
            // la couleur d'un type d'événement (elle part dans un style="") : seulement #rrggbb, à l'ajout comme à la modification
            const et = await page.evaluate(async bad => { const A = window.LCNDA_APP, post = (a, b) => A.api(a, {}, {method: 'POST', body: b});
                const r = await post('save_event_type', {scope: 'person', label: 'Essai couleur', icon: 'diamond', color: bad}); const id = Number(r?.id || r?.result?.id || r?.type?.id || 0);
                const r2 = id ? await post('save_event_type', {id, scope: 'person', label: 'Essai couleur', icon: 'diamond', color: 'red;background:url(x)'}) : null;
                const all = await A.api('event_types_admin', {}); const row = (all.types || all.event_types || all || []).find?.(t => t.label === 'Essai couleur');
                return {first: r?.color ?? r?.result?.color, second: r2?.color ?? r2?.result?.color, stored: row?.color}; }, 'red;background:url(x)"><img src=x onerror=window.__x=1>');
            for (const v of [et.first, et.second, et.stored].filter(x => x !== undefined)) if (!/^#[0-9a-f]{6}$/.test(String(v))) found.push('couleur de type d’événement gardée telle quelle : ' + v);
            if (et.stored === undefined && et.first === undefined) found.push('couleur de type d’événement : réponse illisible ' + JSON.stringify(et));
            await ctx.close();
            assert.deepEqual(found, [], 'des pièges sont passés :\n' + found.join('\n'));
            ok(`base piégée : ${S.mods.length} onglets, ${S.lists.length} listes, ${S.maint.length} pages de réglages, la fiche (onglets, survols, fenêtres de modification), une enquête, la recherche, la palette, les toasts, l'impression et l'export HTML — rien ne s'exécute, aucun lien « javascript: », couleurs (étiquettes, types d'événements) jamais recopiées dans un style`);
            if (errors.length) console.log('    (erreurs de page, pour info : ' + [...new Set(errors)].slice(0, 6).join(' | ') + ')');
        }

        if (!ONLY || ONLY === 'view') {
            /* une adresse forgée (« ?view={…} » d'un deuxième écran, « #maintenance/… ») ou un état d'écran abîmé : rien ne s'exécute */
            const urls = [['listes', 'listType'], ['enquetes', 'enquetesTab'], ['maintenance', 'maintenanceTab'], ['graphiques', 'graphMode'], ['recherche', 'researchKind'], ['personnes', 'currentPersonId']]
                .map(([m, k]) => [`?view ${k}`, base + '?view=' + encodeURIComponent(JSON.stringify({module: m, [k]: XS, hState: {hTab: XS, hView: XS}}))]);
            urls.push(['#maintenance', base + '#maintenance/' + encodeURIComponent(XS)], ['#personnes', base + '#personnes/1/' + encodeURIComponent(XS)]);
            const bad = [];
            for (const [label, url] of urls) {
                const {ctx, page} = await newPage();
                await page.evaluate(l => { window.__where = l; }, label);
                await page.goto(url); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 60000}); await sleep(1500);
                const v = await verdict(page, label); if (v.hits.length || v.dom.length) bad.push(`${label} → ${JSON.stringify(v.hits)} ${JSON.stringify(v.dom.slice(0, 3))}`);
                await ctx.close();
            }
            const ui = {}; for (const k of ['listType', 'enquetesTab', 'maintenanceTab', 'graphTab', 'graphMode', 'personTab', 'peopleScope', 'mapTag', 'mapDisplay', 'mapMode', 'listDisplay', 'researchKind', 'researchDisplay', 'investigationStatus', 'investigationDisplay', 'peopleQuery', 'mapSurname']) ui[k] = XS;
            for (const m of ['listes', 'personnes', 'carte', 'graphiques', 'recherche', 'enquetes', 'maintenance']) {
                const {ctx, page} = await newPage(`try { if (!sessionStorage.getItem('sp-ui')) { sessionStorage.setItem('sp-ui', '1'); localStorage.setItem('genealogie-baissait-ui-v2', ${JSON.stringify(JSON.stringify({...ui, module: m}))}); } } catch (_) {}`);
                await sleep(1500); const v = await verdict(page, 'état ' + m); if (v.hits.length || v.dom.length) bad.push(`état d'écran ${m} → ${JSON.stringify(v.hits)} ${JSON.stringify(v.dom.slice(0, 3))}`);
                await ctx.close();
            }
            assert.deepEqual(bad, [], 'adresses forgées :\n' + bad.join('\n'));
            ok(`adresses forgées (${urls.length} : ?view=…, #maintenance/…, #personnes/…) et état d'écran abîmé (7 onglets) : rien ne s'exécute`);
        }

        if (!ONLY || ONLY === 'ls') {
            const keys = lsKeys();
            assert.ok(keys.length > 200, 'clés lues : ' + keys.length);
            const huge = JSON.stringify(Array.from({length: 20000}, (_, i) => i));
            const variants = {null: 'null', nombre: '42', accolade: '{', tableau: huge, proto: '{"__proto__":{"polluted":"oui"},"constructor":{"prototype":{"polluted":"oui"}}}', piege: JSON.stringify(XS)};
            const trapObj = Object.fromEntries(['text', 'color', 'name', 'label', 'title', 'bg', 'face', 'ring', 'hands', 'second', 'accent', 'fill', 'stroke', 'icon', 'url', 'href', 'lat', 'lon', 'font', 'size', 'kind', 'layout', 'id', 'key', 'value', 'tz', 'shape', 'theme', 'style'].map(k => [k, XS]));
            variants.objet = JSON.stringify(trapObj); variants.liste = JSON.stringify([trapObj, {...trapObj, id: 2}]); // (des réglages piégés venus d'une sauvegarde : rien ne doit s'exécuter)
            for (const [name, val] of Object.entries(variants)) {
                const init = `(() => { const ks = ${JSON.stringify(keys)}, v = ${JSON.stringify(val)}; if (sessionStorage.getItem('sp-done')) return; sessionStorage.setItem('sp-done', '1'); try { localStorage.clear(); ks.forEach(k => { try { localStorage.setItem(k, v); } catch (_) {} }); } catch (_) {} })()`;
                const {ctx, page, errors} = await newPage(init);
                const visits = [['personnes', {currentPersonId: 1}], ['dashboard', {}], ['graphiques', {}], ['listes', {listType: 'persons'}], ['carte', {}], ['enquetes', {enquetesTab: 'enquetes', currentInvestigationId: 0}], ['fiches', {}], ['maintenance', {maintenanceTab: 'design'}]];
                if (name === 'objet' || name === 'liste') { S.mods.forEach(m => visits.push([m, {currentPersonId: 1, currentInvestigationId: 0}])); const rt = await page.evaluate(() => { const A = window.LCNDA_APP; return {lists: (A.defaultListTypes || []).map(x => x[0]), maint: (A.orderedMaintenanceTabs?.() || []).map(x => x[0])}; });
                    [...new Set([...S.lists, ...rt.lists])].forEach(l => visits.push(['listes', {listType: l}])); [...new Set([...S.maint, ...rt.maint])].forEach(t => visits.push(['maintenance', {maintenanceTab: t}])); } // (un fichier de réglages piégé, reçu d'un proche)
                const dead = [], dom = [];
                for (const [i, [m, e]] of visits.entries()) {
                    await show(page, `ls ${name} ${m}`, m, e);
                    const alive = await page.evaluate(() => (document.querySelector('#workspace')?.textContent || '').trim().length > 20);
                    if (!alive && i < 8) dead.push(m);
                    (await page.evaluate(`(${scanDom})()`)).forEach(x => dom.push(`${m} : ${x}`));
                }
                const polluted = await page.evaluate(() => ({}).polluted || Object.prototype.polluted || Array.prototype.polluted || null);
                const v = await verdict(page, name);
                await ctx.close();
                assert.deepEqual(dead, [], `localStorage « ${name} » : écrans vides ${dead.join(', ')} ; erreurs : ${[...new Set(errors)].slice(0, 5).join(' | ')}`);
                assert.equal(polluted, null, `localStorage « ${name} » : prototype pollué`);
                assert.deepEqual(v.hits, [], `localStorage « ${name} » : un piège s'est exécuté`);
                assert.deepEqual([...new Set(dom)], [], `localStorage « ${name} » : un piège est dans la page`);
                ok(`localStorage abîmé (« ${name} », ${keys.length} clés) : l'app démarre, ${visits.length} écrans s'ouvrent, pas de pollution du prototype` + (errors.length ? ` (${new Set(errors).size} erreur(s) de page tolérée(s))` : ''));
            }
        }

        /* 3. pas de service worker (rien n'est mis en cache par une page d'ailleurs) */
        const sw = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /service-?worker|^sw\.js$/i.test(f));
        // seule exception : assets/js/site-avance-visiteur.js, le script copié dans le site web exporté (option « lire hors ligne »), que l'app ne charge jamais elle-même
        const VISITOR = 'site-avance-visiteur.js', grep = (re, ...where) => spawnSync('grep', ['-rlE', re, ...where.map(x => path.join(appRoot, x))], {encoding: 'utf8'}).stdout.trim().split('\n').filter(Boolean).map(f => path.relative(appRoot, f)).sort();
        const reg = grep('serviceWorker\\.register', 'assets/js', 'index.php').filter(f => f !== 'assets/js/' + VISITOR);
        assert.deepEqual(sw, []); assert.deepEqual(reg, [], 'un service worker est enregistré');
        assert.deepEqual(grep('site-avance-visiteur\\.js', 'assets/js', 'index.php', 'api.php', 'lib', 'electron').filter(f => f !== 'assets/js/' + VISITOR), ['lib/website_avance_b.php'], 'le script du visiteur n’est lu que pour être copié dans le site exporté');
        assert.doesNotMatch(fs.readFileSync(path.join(appRoot, 'lib/website_avance_b.php'), 'utf8'), /<script[^>]*site-avance-visiteur/, 'jamais dans une page de l’app');
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/js', VISITOR), 'utf8'), /if \(d\.sw && 'serviceWorker' in navigator/, 'seulement si le site exporté le demande');
        ok('aucun service worker : rien de privé n\'est gardé en cache pour une autre origine');
        console.log('test-securite-page : tout est bon');
    } finally {
        if (browser) await browser.close();
        proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
})().catch(e => { console.error(e); process.exit(1); });
