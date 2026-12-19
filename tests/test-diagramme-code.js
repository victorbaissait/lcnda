'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📈 « Diagramme en code » dans 📈 Diagrammes et l'onglet « </> Code » de tous les diagrammes
 * (assets/js/heritage-diagram-code.js ; moteur : heritage-site-web-diagramme.js) :   node tests/test-diagramme-code.js
 *   (captures : SHOTS=dossier node tests/test-diagramme-code.js)
 *  1. Bac à sable (vm) : la sorte rangée dans « Schémas », ses exemples (MAZAUD, LACOMBE, DURAND, VALOMBRE), ses réglages
 *     avancés ajoutés au texte (Vega-Lite, DOT ; ceux du code gagnent), le thème Mermaid, les messages d'erreur en français
 *     (ligne), « Suivre les données » (data.values remplacées, le reste gardé), l'onglet « </> Code » : JSON lu, vérifié avec les
 *     définitions des réglages (choix, min, max, couleur), l'inconnu ignoré avec un avertissement, JSON faux → message clair,
 *     les numéros de personnes jamais montrés et gardés ; textes traduits ; rien en ligne ; pas de confirm/prompt/alert ;
 *  2. serveur (base neuve, familles inventées) : website_chart_data sans vivant ni fiche confidentielle, en GET sans écrire ;
 *  3. navigateur (Playwright ; sinon sauté), 1440 px clair puis 390 px sombre : créer le diagramme, les trois langages
 *     dessinés, code faux → message en français sans plantage, entrées malveillantes (script, onerror, javascript:, click de
 *     Mermaid, Vega-Lite par adresse, code énorme) refusées ou nettoyées, « ⤓ Insérer mes données » sans vivant ni
 *     confidentiel, « Suivre les données » redessiné après un changement de la base, puis l'atelier de mise en page (↻ à
 *     l'ouverture), le Dessin vectoriel « ⛓ Rester lié » et le Studio d'animation, l'onglet « </> Code » dans les deux sens
 *     (et ↶ Annuler) sur un autre diagramme, le mode consultation (lecture seule), pas de défilement de côté, aucune erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const SECRET = /Claire|1990|Paul DURAND|VIALLE/;

/* ═════ 1. Bac à sable ═════ */
const box = () => {
    const sb = {window: {LCNDA_APP: {state: {}, api: async (a, q) => (a === 'website_chart_data' ? {what: q.what, title: 'Naissances par décennie', rows: [{decennie: '1850', nombre: 2}, {decennie: '1860', nombre: 5}]} : {})}}, console, setTimeout, clearTimeout, TextEncoder, TextDecoder, Intl, Math, JSON};
    sb.document = {documentElement: {classList: {contains: () => false}}, body: {classList: {contains: () => false}}, querySelectorAll: () => [], addEventListener() {}};
    sb.window.document = sb.document;
    vm.createContext(sb);
    for (const f of ['heritage-diagrams-render.js', 'heritage-site-web-diagramme.js', 'heritage-diagram-code.js']) vm.runInContext(src('assets/js/' + f), sb, {filename: f});
    return sb.window.LCNDA_EXT;
};
const ext = box(), R = ext.diagramRender, K = R.KINDS, CD = ext.diagramCode, CT = ext.diagramCodeTab;

const sandbox = async () => {
    await t('la sorte « 📈 Diagramme en code » : rangée dans Schémas, branchée (resolve, render, onglet Données, ⤓ mes données), exemples aux noms inventés', () => {
        const k = K.codediagram; assert.ok(k, 'enregistrée'); assert.equal(k.group, 'Schémas'); assert.equal(k.icon, '📈');
        for (const f of ['render', 'resolve', 'dataPane']) assert.equal(typeof k[f], 'function', f);
        assert.equal(typeof k.fromApp?.html, 'function'); assert.ok(k.noSheet && k.noCrit && k.vector, 'pas de tableur, pas de critère, ouvrable dans le Dessin vectoriel');
        assert.ok(k.multi === false && k.multiWhy.length > 20, 'une raison écrite pour « une seule donnée »');
        const s = k.sample(); assert.equal(s.cdg.lang, 'mermaid'); assert.match(s.cdg.src, /MAZAUD/);
        const all = Object.values(CD.EXAMPLES).flat().map(x => x[1]).join('\n');
        for (const n of ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']) assert.match(all, new RegExp(n), n);
        assert.deepEqual(J(Object.keys(CD.EXAMPLES)), ['mermaid', 'vegalite', 'dot']); Object.values(CD.EXAMPLES).forEach(l => assert.ok(l.length >= 2, 'au moins deux exemples par langage'));
        CD.EXAMPLES.vegalite.forEach(([, v]) => assert.doesNotThrow(() => JSON.parse(v), 'exemple Vega-Lite : du JSON'));
        const w = R.svg({kind: 'codediagram', ...k.sample()}, 480); assert.match(w, /data-cdg-wait="w[0-9a-z]+"/, 'pas encore prêt (vignette) : un cadre d’attente'); assert.doesNotMatch(w, /Dessin impossible/);
        assert.equal(w, R.svg({kind: 'codediagram', ...k.sample()}, 480), 'le même cadre pour le même dessin');
        assert.ok(k.options.find(o => o.k === 'cdgMain').type === 'color' && k.options.find(o => o.k === 'cdgTheme').type === 'select', 'réglages avancés');
    });
    await t('réglages avancés : Vega-Lite (config ajoutée, celle du code gagne), DOT (attributs après {), Mermaid (thème par l’initialisation)', () => {
        const v = JSON.stringify({mark: 'bar', config: {mark: {color: '#ff0000'}}});
        const sv = JSON.parse(CD.styled('vegalite', v, {cdgMain: '#00aa00', cdgLine: '#222222', cdgFont: 'serif'}));
        assert.equal(sv.config.mark.color, '#ff0000', 'la couleur écrite dans le code gagne'); assert.equal(sv.config.axis.domainColor, '#222222'); assert.match(sv.config.font, /Georgia/);
        const sd = CD.styled('dot', 'digraph a { "x" -> "y"; }', {cdgMain: '#00aa00', cdgLine: '#222222'});
        assert.match(sd, /^digraph a \{ node \[style=filled, fillcolor="#00aa00", color="#222222"\]; edge \[color="#222222"\];/);
        assert.equal(CD.styled('dot', 'digraph a {}', {cdgMain: 'javascript:alert(1)'}), 'digraph a {}', 'une couleur fausse : rien ajouté');
        assert.equal(CD.styled('vegalite', '{faux', {cdgMain: '#00aa00'}), '{faux', 'JSON faux : laissé tel quel (le message vient au dessin)');
        assert.equal(CD.mermaidCfg({}), null); assert.deepEqual(J(CD.mermaidCfg({cdgTheme: 'forest'})), {theme: 'forest'});
        assert.equal(CD.mermaidCfg({cdgMain: '#123456'}).theme, 'base'); assert.equal(CD.mermaidCfg({cdgTheme: '"><script>'}), null, 'un thème inconnu : ignoré');
    });
    await t('messages d’erreur en français, avec la ligne quand on la connaît', () => {
        const m1 = CD.frErr('mermaid', 'flowchart TD\nA -->', new Error('Parse error on line 2:\n...'));
        assert.match(m1, /^Le code Mermaid a une erreur à la ligne 2\./); assert.match(m1, /Vérifie le premier mot/);
        const src0 = '{\n  "a": 1,\n  "b" 2\n}', m2 = CD.frErr('vegalite', src0, new Error('JSON : Expected \':\' after property name in JSON at position 18'));
        assert.match(m2, /^Le code Vega-Lite a une erreur à la ligne 3\./);
        assert.match(CD.frErr('dot', 'x', new Error('syntax error in line 1 near \'x\'')), /^Le code Graphviz \(DOT\) a une erreur à la ligne 1\. Vérifie les points-virgules/);
        assert.equal(CD.frErr('vegalite', '', new Error('Les données par adresse (url) ne sont pas permises : écris-les dans « values ».')), 'Les données par adresse (url) ne sont pas permises : écris-les dans « values ».', 'nos messages restent tels quels');
    });
    await t('« Suivre les données » : seules les valeurs sont relues (le titre et l’allure du code restent)', async () => {
        const mine = JSON.stringify({title: 'Mon titre', data: {values: [{decennie: '1700', nombre: 99}]}, mark: 'line', encoding: {x: {field: 'decennie', type: 'ordinal'}}});
        const r = await K.codediagram.resolve({kind: 'codediagram', o: {}, cdg: {lang: 'vegalite', src: mine, follow: 'naissances'}});
        assert.ok(r.__cdg && r.__cdg.err, 'pas de moteur ici : un message, pas de plantage'); assert.match(r.__cdg.err, /trop long|moteur|chargé|ne se dessine|bibliothèque|fetch|Le code/i);
        const keyOk = [...CD.cache.keys()].find(k => /"nombre": 5/.test(k)); assert.ok(keyOk, 'les valeurs d’aujourd’hui ont été mises'); assert.match(keyOk, /Mon titre/); assert.match(keyOk, /"line"/); assert.doesNotMatch(keyOk, /1700/);
    });
    await t('« </> Code » : le JSON lu, vérifié (choix, min, max, couleur), l’inconnu ignoré avec un avertissement', () => {
        const old = {kind: 'columns', o: {title: 'A', palette: 'pastel', tx: {title: {size: 1.2}}}, series: [{name: 'N'}], rows: [{label: 'x', s0: 1, pid: 42}], live: {key: 'my:secret', dg: {root: 7}}};
        const view = CT.viewOf(old); assert.equal(view.rows[0].pid, undefined, 'pas de numéro de personne'); assert.equal(view.live, undefined, 'la source n’est pas dans le code'); assert.equal(view.kind, 'columns');
        const code = JSON.parse(CT.codeOf(old)); code.o.palette = 'fluo'; code.o.scale = 99; code.o.fg = 'rouge'; code.o.title = 'B'; code.o.zzz = 1; code.truc = [1]; code.rows[0].s0 = 5; code.rows.push({label: 'y', s0: 2}); code.o.tx.title.size = 2;
        const r = CT.fromCode(JSON.stringify(code), old); assert.equal(r.err, undefined);
        assert.equal(r.spec.o.title, 'B'); assert.equal(r.spec.o.palette, 'pastel', 'un choix inconnu : l’ancien reste'); assert.equal(r.spec.o.scale, 2.5, 'ramené au maximum'); assert.equal(r.spec.o.fg, undefined, 'couleur fausse ignorée');
        assert.equal(r.spec.o.zzz, undefined); assert.equal(r.spec.truc, undefined); assert.equal(r.spec.o.tx.title.size, 2, 'un réglage de ⚙️ Personnaliser déjà là : gardé');
        assert.equal(r.spec.rows[0].s0, 5); assert.equal(r.spec.rows[0].pid, 42, 'le numéro caché est gardé'); assert.equal(r.spec.rows.length, 2); assert.deepEqual(J(r.spec.live), J(old.live), 'la source reste');
        const w = r.warns.join('\n'); for (const re of [/« palette » : choix possibles/, /« scale » ramené à 2\.5 \(le maximum\)/, /« fg » : il faut une couleur/, /« o\.zzz » n’est pas un réglage/, /« truc » n’est pas connu/]) assert.match(w, re);
        const bad = CT.fromCode('{\n  "kind": "columns",\n  "o": {"title": "x",}\n}', old); assert.match(bad.err, /^Le code n’est pas du JSON valide \(ligne 3, colonne \d+\)/);
        assert.match(CT.fromCode('[1,2]', old).err, /objet entre accolades/); assert.match(CT.fromCode('x'.repeat(1600000), old).err, /trop long/);
        const k2 = CT.fromCode(JSON.stringify({...code, kind: 'nimporte'}), old); assert.equal(k2.spec.kind, 'columns'); assert.match(k2.warns.join(), /n’est pas un type de diagramme/);
        const k3 = CT.fromCode(JSON.stringify({...code, live: {key: 'x'}}), old); assert.match(k3.warns.join(), /se règle dans 📊 Partir des données/); assert.deepEqual(J(k3.spec.live), J(old.live));
        const cd = CT.fromCode(JSON.stringify({kind: 'codediagram', o: {cdgSize: 500, cdgTheme: 'forest'}, cdg: {lang: 'dot', src: 'graph { a -- b }'}}), {kind: 'codediagram', o: {}, cdg: {lang: 'mermaid', src: 'x'}});
        assert.equal(cd.spec.cdg.lang, 'dot'); assert.equal(cd.spec.o.cdgSize, 200); assert.equal(cd.spec.o.cdgTheme, 'forest');
    });
    await t('textes traduits (diagramme-code.tsv, 8 colonnes) ; rien en ligne ; ni confirm, ni prompt, ni alert ; chargé par index.php', () => {
        const tsv = src('assets/i18n/src/diagramme-code.tsv').split('\n').filter(l => l && !l.startsWith('#')); assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl'); tsv.forEach(l => assert.equal(l.split(' ¦ ').length, 8, l.slice(0, 50)));
        const en = JSON.parse(src('assets/i18n/en.json')); for (const s of ['Diagramme en code (Mermaid, Vega-Lite, Graphviz)', 'Le code {lang} a une erreur à la ligne {n}.', 'Suivre les données (redessiné avec la base à chaque affichage)', 'Le diagramme en code', '</> Code']) assert.ok(en[s], 'traduit : ' + s);
        const js = src('assets/js/heritage-diagram-code.js').replace(/\/\*[\s\S]*?\*\//g, '');
        assert.doesNotMatch(js, /https?:\/\/|XMLHttpRequest|sendBeacon|\bconfirm\(|\bprompt\(|\balert\(|\beval\(|new Function|Personne #/);
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-code\.js\?v=\d+/); assert.ok(idx.indexOf('heritage-diagram-code.js') > idx.indexOf('heritage-diagram-plus40b.js'));
        assert.ok(!/vendor\/(mermaid|vega|viz)\//.test(idx), 'les bibliothèques ne se chargent qu’à la demande');
        const faq = src('assets/js/heritage-more.js'); assert.match(faq, /Comment écrire un diagramme en code dans Diagrammes \?/); assert.match(faq, /existe aussi dans l’onglet 📈 Diagrammes/);
    });
};

/* ═════ 2 et 3. Serveur, navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','LACOMBE','female','deceased',0,0],[3,'Pierre','DURAND','male','deceased',0,0],[4,'Louise','VALOMBRE','female','deceased',0,0],
  [20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES(?,?,?,?,?,?)');
foreach ([[1,'BIRT',1850],[2,'BIRT',1855],[3,'BIRT',1880],[4,'BIRT',1882],[1,'DEAT',1920],[20,'BIRT',1990],[21,'BIRT',1851]] as [$pid,$tag,$y]) { $ev->execute(['person',$pid,$t($tag),(string)$y,$y,(string)$y]); }
echo 'ok';`;
const ADD = String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(30,'Fortuné','LACOMBE','male','deceased')");
$b = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn(); $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',30,?,'1701',1701,'1701')")->execute([$b]); echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cdg-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const api = async (a, q) => (await fetch(`${base}api.php?action=${a}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
        const dbSize = () => fs.statSync(path.join(dir, 'genealogy.sqlite')).mtimeMs;
        await t('serveur : website_chart_data (GET, n’écrit rien) sans vivant ni fiche confidentielle', async () => {
            const m0 = dbSize(); const n = await api('website_chart_data', {what: 'naissances'}), f = await api('website_chart_data', {what: 'prenoms'});
            assert.deepEqual(J(n.rows.filter(r => r.nombre)), [{decennie: '1850', nombre: 2}, {decennie: '1880', nombre: 2}], JSON.stringify(n.rows));
            assert.doesNotMatch(JSON.stringify(n) + JSON.stringify(f), SECRET); assert.ok(f.rows.some(r => r.prenom === 'Jean'));
            assert.equal(dbSize(), m0, 'rien d’écrit');
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        let added = false;
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext(opts), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [], outside = [];
                const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, `cdg-${name}-${tag}.png`)}); } };
                p.on('pageerror', e => errors.push(String(e.message).slice(0, 300)));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text().slice(0, 300)); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); r.abort(); }); // rien d'Internet
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCode && window.LCNDA_EXT?.siteDiagram && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.siteKit, null, {timeout: 40000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
                const prev = () => p.$eval('dialog[open] [data-dg-preview]', e => e.innerHTML);
                const prevHas = (re, ms = 60000) => p.waitForFunction(s => new RegExp(s).test(document.querySelector('dialog[open] [data-dg-preview]')?.innerHTML || ''), re.source, {timeout: ms});
                const setCode = async v => { await p.fill('dialog[open] [data-cdg-src]', v); };
                const BAD = /<script|onerror|onload|javascript:|<foreignObject|href="https?:|xlink:href="https?:/i;

                await t(`créer « 📈 Diagramme en code » : l’exemple Mermaid dessiné, le code à gauche, ✓ · ✗ par langage (${label})`, async () => {
                    await closeAll(); await p.evaluate(() => { window.__cdgId = 0; window.LCNDA_EXT.openDiagramEditor(null, {kind: 'codediagram', onSave: id => { window.__cdgId = Number(id) || window.__cdgId; }}); });
                    await p.waitForSelector('dialog[open] [data-cdg-src]'); await prevHas(/data-cdg-lang="mermaid"/);
                    const h = await prev(); assert.match(h, /MAZAUD/); assert.doesNotMatch(h, BAD);
                    const pc = await p.$$eval('dialog[open] [data-cdg-pc] li', l => l.map(e => e.textContent)); assert.equal(pc.length, 3); pc.forEach(x => assert.match(x, /✓ .+ · ✗ .+/));
                    assert.ok(await p.$('dialog[open] [data-cdg-layout]'), '📐 Améliorer dans l’atelier de mise en page');
                    assert.equal(await p.$eval('dialog[open] [data-cdg-adv]', d => d.open), false, '« ⚙️ Réglages avancés ▸ » fermé au départ');
                    const thumb = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, s = {kind: 'codediagram', ...R.KINDS.codediagram.sample()}; s.cdg.src += '  Z["Jeanne VALOMBRE"]\n';
                        const host = document.createElement('div'); host.innerHTML = R.svg(s, 480); document.body.appendChild(host); const w0 = !!host.querySelector('[data-cdg-wait]');
                        for (let i = 0; i < 300 && host.querySelector('[data-cdg-wait]'); i++) await new Promise(r => setTimeout(r, 100)); const ok = !host.querySelector('[data-cdg-wait]') && /VALOMBRE/.test(host.innerHTML); host.remove(); return w0 && ok; });
                    assert.ok(thumb, 'une vignette pas encore prête se redessine seule');
                    await noSide(); await shot('mermaid');
                });
                await t(`les trois langages dessinés : Vega-Lite, Graphviz, retour à Mermaid (${label})`, async () => {
                    await p.selectOption('dialog[open] [data-cdg-lang]', 'vegalite'); await prevHas(/data-cdg-lang="vegalite"/); assert.match(await prev(), /MAZAUD/);
                    await p.selectOption('dialog[open] [data-cdg-lang]', 'dot'); await prevHas(/data-cdg-lang="dot"/); const h = await prev(); assert.match(h, /Pierre MAZAUD/); assert.doesNotMatch(h, BAD);
                    await p.selectOption('dialog[open] [data-cdg-exsel]', '1'); await p.click('dialog[open] [data-cdg-ex]'); await prevHas(/Murat/);
                    await p.selectOption('dialog[open] [data-cdg-lang]', 'mermaid'); await prevHas(/data-cdg-lang="mermaid"/); await noSide(); await shot('dot');
                });
                await t(`code faux : un message en français sous le code et dans l’aperçu, sans plantage ; puis il se redessine (${label})`, async () => {
                    await setCode('flowchart TD\n  A[Jean MAZAUD --> \n  ((((('); await p.waitForSelector('dialog[open] [data-cdg-err]:not([hidden])', {timeout: 30000});
                    const m = await p.$eval('dialog[open] [data-cdg-err]', e => e.textContent); assert.match(m, /Le code Mermaid a une erreur/, m);
                    assert.match(await prev(), /Ce code ne se dessine pas encore/);
                    await p.selectOption('dialog[open] [data-cdg-lang]', 'vegalite'); await setCode('{ "mark": "bar", "data": {"values": [1,2]} '); await p.waitForFunction(() => /Le code Vega-Lite a une erreur/.test(document.querySelector('dialog[open] [data-cdg-err]')?.textContent || ''), null, {timeout: 30000});
                    await setCode('{"data": {"url": "https://example.com/x.csv"}, "mark": "bar"}'); await p.waitForFunction(() => /par adresse \(url\) ne sont pas permises/.test(document.querySelector('dialog[open] [data-cdg-err]')?.textContent || ''), null, {timeout: 30000});
                    await p.selectOption('dialog[open] [data-cdg-lang]', 'dot'); await setCode('digraph { a -> }'); await p.waitForFunction(() => /Le code Graphviz \(DOT\) a une erreur/.test(document.querySelector('dialog[open] [data-cdg-err]')?.textContent || ''), null, {timeout: 30000});
                    await setCode('digraph { "Anne MAZAUD" -> "Louis VALOMBRE"; }'); await prevHas(/Louis VALOMBRE/); assert.equal(await p.$eval('dialog[open] [data-cdg-err]', e => e.hidden), true, 'le message s’en va');
                });
                await t(`entrées malveillantes : rien ne s’exécute, le SVG est nettoyé, l’adresse extérieure refusée, le code énorme refusé (${label})`, async () => {
                    const r = await p.evaluate(async () => { window.__xss = 0; const K = window.LCNDA_EXT.diagramRender.KINDS.codediagram, out = {};
                        const go = async (lang, src, o = {}) => { const s = await K.resolve({kind: 'codediagram', o, cdg: {lang, src}}); return s.__cdg; };
                        out.m1 = await go('mermaid', 'flowchart TD\n  A["<img src=x onerror=window.__xss=1>"] --> B["<script>window.__xss=2</script>"]\n  click A href "javascript:window.__xss=3"\n  click B callback "x"\n  C[<a href="https://evil.example/">lien</a>]');
                        out.m2 = await go('mermaid', '%%{init: {"securityLevel": "loose"}}%%\nflowchart TD\n  A --> B\n  click A call alert(1)');
                        out.v1 = await go('vegalite', JSON.stringify({data: {values: [{a: 'x', b: 1}]}, mark: {type: 'bar', href: 'javascript:window.__xss=4'}, encoding: {x: {field: 'a'}, y: {field: 'b', type: 'quantitative'}, href: {value: 'https://evil.example/'}}}));
                        out.v2 = await go('vegalite', JSON.stringify({data: [{name: 'x', url: 'https://evil.example/data.json'}], mark: 'bar'}));
                        out.d1 = await go('dot', 'digraph { a [URL="javascript:window.__xss=5", label="<b onmouseover=x>a</b>"]; b [href="https://evil.example/"]; a -> b; }');
                        out.big = await go('mermaid', 'flowchart TD\n' + '  A --> B\n'.repeat(9000));
                        out.theme = await go('mermaid', 'flowchart TD\n  A --> B', {cdgTheme: 'dark', cdgMain: '#00aa00'});
                        await new Promise(r => setTimeout(r, 600)); out.xss = window.__xss;
                        // dans le SVG : ni élément script / foreignObject, ni attribut on…, ni javascript:, ni lien vers l'extérieur (le texte affiché peut contenir ces mots)
                        const badOf = svg => { if (!svg) return []; const d = new DOMParser().parseFromString(svg, 'image/svg+xml'), bad = [];
                            d.querySelectorAll('*').forEach(el => { if (/^(script|foreignObject|iframe|object|embed)$/i.test(el.localName)) bad.push(el.localName);
                                [...el.attributes].forEach(a => { if (/^on/i.test(a.name) || /javascript:/i.test(a.value) || (/href$/i.test(a.name) && !/^#/.test(a.value)) || /https?:\/\/(?!www\.w3\.org)/i.test(a.value)) bad.push(el.localName + '@' + a.name + '=' + a.value.slice(0, 40)); }); });
                            return bad; };
                        Object.keys(out).forEach(k => { if (out[k] && typeof out[k] === 'object') out[k].bad = badOf(out[k].svg); });
                        return out; });
                    for (const k of ['m1', 'm2', 'v1', 'd1', 'theme']) { const x = r[k]; assert.ok(x.svg || x.err, k); assert.deepEqual(x.bad, [], k + ' : SVG nettoyé'); }
                    assert.ok(r.m1.svg, 'Mermaid dessine le texte, sans l’exécuter'); assert.ok(r.d1.svg); assert.ok(r.theme.svg);
                    assert.match(r.v2.err || '', /par adresse \(url\)/, 'Vega-Lite par adresse : refusé'); assert.match(r.big.err || '', /trop long/, 'code énorme : refusé en français');
                    assert.equal(r.xss, 0, 'rien n’a été exécuté');
                    assert.ok(await p.evaluate(() => [...document.querySelectorAll('iframe.sw-cdg-engine')].every(f => f.getAttribute('sandbox') === 'allow-scripts')), 'page isolée (sandbox sans allow-same-origin)');
                });
                await t(`« ⤓ Insérer mes données » + « Suivre les données » : sans vivant ni confidentiel ; « ⚙️ Réglages avancés » (couleur de l’app) (${label})`, async () => {
                    await p.selectOption('dialog[open] [data-cdg-what]', 'naissances'); await p.check('dialog[open] [data-cdg-follow]').catch(() => {});
                    await p.click('dialog[open] [data-cdg-data]'); await prevHas(/data-cdg-lang="vegalite"/);
                    await p.waitForFunction(() => /1850/.test(document.querySelector('dialog[open] [data-cdg-src]').value), null, {timeout: 20000});
                    const src0 = await p.$eval('dialog[open] [data-cdg-src]', e => e.value); assert.doesNotMatch(src0, SECRET); assert.match(src0, /"decennie": "1850",\s*"nombre": 2/);
                    await p.check('dialog[open] [data-cdg-follow]'); const sp = await p.evaluate(() => document.querySelector('dialog[open].h-dg-dlg')._spec()); assert.equal(sp.cdg.follow, 'naissances');
                    await p.click('dialog[open] [data-cdg-adv] > summary'); assert.ok(await p.$('dialog[open] [data-cdg-adv] .ui-color'), 'la couleur avec le sélecteur de l’app');
                    await p.evaluate(() => { const i = document.querySelector('dialog[open] [data-cdg-color-in="cdgMain"]'); i.value = '#aa3300'; i.dispatchEvent(new Event('change', {bubbles: true})); });
                    await prevHas(/#aa3300/i); await noSide(); await shot('donnees');
                    await p.evaluate(() => document.querySelector('dialog[open].h-dg-dlg [data-dg-name]').value = 'Naissances en code');
                    await p.click('dialog[open] [data-dg-save]'); await p.waitForFunction(() => window.__cdgId > 0, null, {timeout: 20000});
                    await closeAll();
                });
                const id = await p.evaluate(() => window.__cdgId);
                await t(`la base change → le diagramme suivi se redessine ; l’atelier (↻ à l’ouverture), le Dessin vectoriel « ⛓ Rester lié », le Studio d’animation suivent (${label})`, async () => {
                    const first = !added; // la base ne change qu'une fois (le premier passage) ; au second, elle a déjà « Fortuné LACOMBE » (1701)
                    const before = await p.evaluate(async id => { window.LCNDA_EXT.diagramCode.forget(); return window.LCNDA_EXT.diagramSvg(id); }, id);
                    assert.match(before, /data-cdg-lang="vegalite"/); if (first) assert.doesNotMatch(before, />1700</);
                    const gBefore = await p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals, d = await I.get(id); const r = await window.LCNDA_EXT.diagramCalques.buildGroup(I.specOf(d), {name: d.name, id, linked: true}); return {sig: r.group.diagLink.sig, n: JSON.stringify(r.group).length, json: JSON.stringify(r.group).slice(0, 200000)}; }, id);
                    assert.ok(gBefore.n > 500, 'le groupe du vectoriel a des formes');
                    if (!added) { const a = spawnSync(php, ['-r', ADD], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); assert.match(a.stdout, /ok/, a.stderr); added = true; }
                    const after = await p.evaluate(async id => { window.LCNDA_EXT.diagramCode.forget(); return window.LCNDA_EXT.diagramSvg(id); }, id);
                    assert.match(after, />1700</, 'la nouvelle décennie est dans le dessin'); assert.doesNotMatch(after, BAD);
                    // ✏ Dessin vectoriel « ⛓ Rester lié » : le groupe refait n'a plus la même empreinte (syncGroup le remplacera)
                    const gAfter = await p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals; await I.list(true); const d = I.byId(id); const r = await window.LCNDA_EXT.diagramCalques.buildGroup(I.specOf(d), {name: d.name, id, linked: true}); return {sig: r.group.diagLink.sig, linked: r.group.diagLink.linked, has: /1700/.test(JSON.stringify(r.group))}; }, id);
                    if (first) assert.notEqual(gAfter.sig, gBefore.sig, 'le dessin lié voit le changement'); assert.ok(gAfter.linked); assert.ok(gAfter.has, '1700 dans le groupe du vectoriel');
                    const vecOk = await p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals, d = I.byId(id); const V = await window.LCNDA_EXT.diagramCalques.toVector(I.specOf(d), {name: d.name, id, linked: true}); const cur = window.LCNDA_EXT.vectorCurrent; const ok = !!(cur?.doc?.objs?.length); document.querySelectorAll('dialog[open]').forEach(x => { x.close(); x.remove(); }); return ok || !!V; }, id);
                    assert.ok(vecOk, 'ouvert dans le Dessin vectoriel');
                    // 🎞 Studio d'animation : une scène « diagramme » qui suit le diagramme enregistré
                    const anim = await p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals, d = I.byId(id), sc = {id: 'sc1', type: 'diagram', dgId: id, follow: true, spec: JSON.parse(JSON.stringify(I.specOf(d))), dur: 3};
                        const r = await window.LCNDA_EXT.animRender.diagramSvgAt(sc, 640, 360, 0); return r?.svg || ''; }, id);
                    assert.match(anim, />1700</, 'le Studio d’animation dessine le diagramme avec les données d’aujourd’hui'); assert.match(anim, /data-cdg-lang="vegalite"/);
                    // 📐 l'atelier de mise en page : un cadre lié au diagramme, avec un vieux dessin, est refait à l'ouverture
                    await p.evaluate(id => { const KL = window.LCNDA_EXT.layoutKit, th = (KL.THEMES || [])[0], doc = KL.themeDoc(th, ''); doc.title = 'Essai';
                        doc.pages = [{id: KL.nid ? KL.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items: [KL.shapeItem('frame', {x: 20, y: 30, w: 160, h: 110, src: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg"/>'), fit: 'fit', fill: 'none', diagramId: id, name: 'Diagramme'})]}];
                        KL.openEditor({id: 0, name: 'Essai', doc}); }, id);
                    const frameOk = await p.waitForFunction(() => [...document.querySelectorAll('img, image')].some(i => { const s = i.getAttribute('src') || i.getAttribute('href') || ''; if (!s.startsWith('data:image/svg+xml;base64,')) return false; try { return /data-cdg-lang="vegalite"/.test(atob(s.slice(26))) && />1700</.test(atob(s.slice(26))); } catch (_) { return false; } }), null, {timeout: 30000}).then(() => true, () => false);
                    assert.ok(frameOk, 'l’atelier a refait le cadre lié avec les nouvelles données'); await noSide(); await shot('atelier'); await closeAll();
                });
                await t(`« </> Code » sur un autre diagramme : le code change les onglets, les onglets changent le code, JSON faux → message, ↶ Annuler (${label})`, async () => {
                    await closeAll(); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'columns'}));
                    await p.waitForSelector('dialog[open] [data-dg-tab="code"]'); await p.click('dialog[open] [data-dg-tab="code"]'); await p.waitForSelector('dialog[open] [data-dgc-src]');
                    const j = JSON.parse(await p.$eval('dialog[open] [data-dgc-src]', e => e.value)); assert.equal(j.kind, 'columns'); assert.ok(Array.isArray(j.rows));
                    j.o = {...(j.o || {}), title: 'Titre par le code', scale: 9, zz: 1}; j.rows[0].label = 'MAZAUD';
                    await p.fill('dialog[open] [data-dgc-src]', JSON.stringify(j, null, 2)); await prevHas(/Titre par le code/); assert.match(await prev(), /MAZAUD/);
                    const w = await p.$eval('dialog[open] [data-dgc-warn]', e => e.textContent); assert.match(w, /ramené à 2[.,]5/); assert.match(w, /o\.zz/);
                    await p.click('dialog[open] [data-dg-tab="opts"]'); await p.waitForSelector('dialog[open] [data-opt="title"]', {state: 'attached'}).catch(() => {});
                    await p.click('dialog[open] [data-dg-tab="perso"]'); await p.click('dialog[open] [data-dg-tab="data"]');
                    assert.ok(await p.$$eval('dialog[open] .h-dg-grid input', l => l.some(i => i.value === 'MAZAUD')), 'l’onglet Données a suivi le code');
                    await p.fill('dialog[open] .h-dg-grid tbody tr:first-child input:not([inputmode])', 'LACOMBE'); await p.dispatchEvent('dialog[open] .h-dg-grid tbody tr:first-child input:not([inputmode])', 'input');
                    await p.click('dialog[open] [data-dg-tab="code"]'); await p.waitForFunction(() => /LACOMBE/.test(document.querySelector('dialog[open] [data-dgc-src]')?.value || ''), null, {timeout: 10000});
                    await p.fill('dialog[open] [data-dgc-src]', '{ "kind": "columns", "o": { "title": "x", } }'); await p.waitForSelector('dialog[open] [data-dgc-err]:not([hidden])');
                    assert.match(await p.$eval('dialog[open] [data-dgc-err]', e => e.textContent), /pas du JSON valide \(ligne 1, colonne \d+\)/); assert.match(await prev(), /Titre par le code/, 'le dessin reste le dernier juste');
                    await p.fill('dialog[open] [data-dgc-src]', JSON.stringify({...j, o: {...j.o, title: 'Encore'}})); await prevHas(/Encore/);
                    await p.click('dialog[open] [data-dg-tab="opts"]'); // on quitte le code : ↶ Annuler est proposé
                    const undoB = p.locator('button', {hasText: '↶ Annuler'}).last(); await undoB.waitFor({timeout: 8000}); await undoB.click();
                    await p.waitForFunction(() => !/Encore/.test(document.querySelector('dialog[open] [data-dg-preview]')?.innerHTML || ''), null, {timeout: 10000});
                    await noSide(); await shot('onglet-code'); await closeAll();
                });
                await t(`mode consultation : le diagramme se lit, rien ne se modifie (${label})`, async () => {
                    await closeAll(); await p.evaluate(() => document.body.classList.add('is-kiosk'));
                    const view = await p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals, d = await I.get(id); window.LCNDA_EXT.diagramCode.forget(); return I.drawSpec(await I.resolveLive(I.specOf(d))); }, id);
                    assert.match(view, /data-cdg-lang="vegalite"/);
                    await p.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), id); await p.waitForSelector('dialog[open] [data-cdg-src]');
                    assert.ok(await p.$eval('dialog[open] [data-cdg-src]', e => e.readOnly), 'le code en lecture seule'); assert.equal(await p.$('dialog[open] [data-cdg-data]'), null, 'pas de « ⤓ Insérer »'); assert.equal(await p.$('dialog[open] [data-cdg-ex]'), null);
                    await p.click('dialog[open] [data-dg-tab="code"]'); await p.waitForSelector('dialog[open] [data-dgc-src]'); assert.ok(await p.$eval('dialog[open] [data-dgc-src]', e => e.readOnly), '« </> Code » en lecture seule');
                    await closeAll(); await p.evaluate(() => document.body.classList.remove('is-kiosk'));
                });
                await t(`site web inchangé : le bloc du site dessine toujours avec le même moteur (${label})`, async () => {
                    const r = await p.evaluate(async () => { try { return {ok: true, svg: await window.LCNDA_EXT.siteDiagram.render('mermaid', 'flowchart TD\n  A[Jean VALOMBRE] --> B[Marie VALOMBRE]')}; } catch (e) { return {ok: false, err: String(e.message)}; } });
                    assert.ok(r.ok, r.err); assert.match(r.svg, /Marie VALOMBRE/); assert.doesNotMatch(r.svg, BAD);
                });
                await t(`aucune erreur dans la console, rien vers Internet (${label})`, () => { assert.deepEqual(errors, []); assert.deepEqual(outside.filter(u => /mermaid|vega|viz|jsdelivr|unpkg|cdnjs|example\.(com|org)|evil/i.test(u)), [], 'ni bibliothèque ni adresse du code prise sur Internet (les tuiles de la carte de l’accueil ne sont pas d’ici)'); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { if (proc) proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CDG_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Diagramme en code : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
