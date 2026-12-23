'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v5a :   node tests/test-outils-v5a.js     (SHOTS=dossier pour garder des captures)
 *  🎤 Présentation (heritage-keynote-v5a.js, serveur lib/slideshows_v5a.php) : 112 liens entre diapositives, 113 répétition minutée,
 *     114 table lumineuse, 115 commentaires, 116 rechercher / remplacer, 117 voix off au micro, 118 sous-titres (.vtt), 119 QR code,
 *     120 page HTML autonome, 121 quiz.
 *  🌳 Site familial complet (heritage-site-web-v5a.js, lib/website_v5a.php) : 138 pages de personnes et index des noms, 139 recherche,
 *     140 sitemap / robots / favicon / Open Graph, 141 verrou (chiffré), 142 mentions légales, 143 langues, 144 actualités et RSS, 145 QR code.
 *  🔒 Une personne vivante, une personne confidentielle et un événement confidentiel ne paraissent NULLE PART : pages, index des noms,
 *     recherche, sitemap, RSS, balises de partage.
 *  Sans navigateur : chaque calcul ; index.php ; réglages enregistrés ; textes traduits ; rien vers Internet.
 *  Navigateur : chaque outil utilisé, ↶ vérifié ; 1440 et 390 px, clair et sombre, sans débordement ; aucune erreur JS ; aucune requête au-dehors.
 *  Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const K5 = require('../assets/js/heritage-keynote-v5a.js');
const S5 = require('../assets/js/heritage-site-web-v5a.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/heritage-keynote-v5a.js', 'assets/js/heritage-site-web-v5a.js'];
const TOUCHED = [...FILES, 'assets/js/heritage-keynote.js', 'assets/js/heritage-site-web.js'];
let failed = 0, count = 0;
let apres = null; // après un échec : ferme ce qui est resté ouvert, pour que les essais suivants gardent leur sens
const t = async (name, fn) => { try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 120 s')), 120000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); if (apres) await apres().catch(() => {}); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HIDDEN = /VALOMBRE|Sophie|DURAND|Zorglub/; // la vivante, la confidentielle, l'événement confidentiel
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('113 / 118 temps et sous-titres : chrono lisible, WebVTT (diapositive sautée comptée à 0, temps de répétition si demandé, texte sans balise)', () => {
        assert.equal(K5.fmt(65), '1:05'); assert.equal(K5.fmt(3725), '1:02:05'); assert.equal(K5.vttTime(61.5), '00:01:01.500');
        const slides = [{id: 'a', dur: 4, v5a: {sub: 'Jean <b>MAZAUD</b> --> ici', rt: 7}}, {id: 'b', dur: 3, skip: true, v5a: {sub: 'sautée'}}, {id: 'c', dur: 5}, {id: 'd', dur: 2, v5a: {sub: 'Fin\n\nLACOMBE'}}];
        const v = K5.buildVtt(slides);
        assert.equal(v, 'WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.000\nJean &lt;b&gt;MAZAUD&lt;/b&gt; —&gt; ici\n\n2\n00:00:09.000 --> 00:00:11.000\nFin\nLACOMBE\n');
        assert.match(K5.buildVtt(slides, {rehearsal: true}), /2\n00:00:12\.000 --> 00:00:14\.000/, 'la répétition (7 s) remplace la durée (4 s)');
    });
    await t('116 rechercher : le texte cherché n’est jamais une expression (pas de piège), mot entier, majuscules ; remplacer', () => {
        assert.equal(K5.countIn('Jean MAZAUD et Pierre mazaud', K5.findRe('mazaud')), 2);
        assert.equal(K5.countIn('Jean MAZAUD et Pierre mazaud', K5.findRe('mazaud', {cs: true})), 1);
        assert.equal(K5.countIn('MAZAUDE MAZAUD', K5.findRe('MAZAUD', {word: true})), 1);
        assert.equal(K5.countIn('(a+)+ aaaa', K5.findRe('(a+)+')), 1, 'parenthèses prises telles quelles');
        assert.equal(K5.replaceIn('né à Naves, Naves', K5.findRe('naves'), '$& Corrèze'), 'né à $& Corrèze, $& Corrèze', '« $& » n’est pas interprété');
        assert.equal(K5.findRe(''), null); assert.equal(K5.findRe('x'.repeat(201)), null);
    });
    await t('112 liens : suivante, précédente, première, dernière, retour, une diapositive ; 114 déplacer', () => {
        const S = [{id: 's1'}, {id: 's2'}, {id: 's3'}];
        assert.deepEqual(['#next', '#prev', '#first', '#last', '#back', 's3', 'zz'].map(x => K5.resolveTarget(x, S, 1)), [2, 0, 0, 2, 'back', 2, null]);
        assert.equal(K5.resolveTarget('#next', S, 2), 2); assert.equal(K5.resolveTarget('#prev', S, 0), 0);
        assert.deepEqual(K5.moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']); assert.deepEqual(K5.moveItem(['a', 'b', 'c'], 0, 9), ['b', 'c', 'a']);
        assert.equal(K5.slideTitle({objs: [{t: 'text', html: '<p>Les <b>MAZAUD</b> de Naves</p>'}]}, 0), 'Les MAZAUD de Naves');
    });
    await t('119 QR code : seulement http(s), 200 octets au plus', () => {
        assert.ok(K5.urlOk('https://famille-mazaud.example/')); assert.ok(K5.urlOk('http://192.168.1.20/site/'));
        for (const bad of ['javascript:alert(1)', 'ftp://x.example/', 'https://x.example/' + 'é'.repeat(95), 'https://a b.example', 'data:text/html,x', '']) assert.ok(!K5.urlOk(bad), bad);
        assert.equal(S5.siteUrl('https://famille-mazaud.example'), 'https://famille-mazaud.example/'); assert.equal(S5.siteUrl('javascript:x'), null); assert.equal(S5.siteUrl(''), '');
    });
    await t('120 page HTML autonome : CSP fermée, rien d’extérieur, données échappées (« </script> » inoffensif), aucun innerHTML', () => {
        const h = K5.standaloneHtml({title: 'Les MAZAUD </title><script>alert(1)</script>', slides: [{title: '</script><script>alert(2)</script>', img: 'data:image/jpeg;base64,AAAA', links: [{x: 1, y: 2, w: 3, h: 4, to: 1, label: 'x'}], sub: 'Jean', notes: '', voice: '', quiz: {q: 'Q ?', choices: ['a', 'b'], ans: 1, why: ''}}]});
        assert.match(h, /Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:;/);
        assert.doesNotMatch(h, /(src|href)\s*=\s*["']?(https?:)?\/\//i); assert.doesNotMatch(h, /<script[^>]+src=/i); assert.doesNotMatch(h, /innerHTML/);
        assert.equal((h.match(/<\/script>/g) || []).length, 2, 'seulement les deux balises de l’app ferment un script');
        assert.doesNotMatch(h, /<title>Les MAZAUD <\/title><script>/);
    });
    await t('🌳 réglages du site familial : nettoyés (adresse, robots, couleur, langues, actualités)', () => {
        const c = S5.clean({url: 'javascript:alert(1)', robots: 'boom', favColor: 'red;x', langs: ['en', 'xx', 'en', 'de'], news: [{title: 'Cousinade', text: 'À Naves', date: '2026-07-14'}, 'x'], lock: 1, evil: 1});
        assert.equal(c.url, ''); assert.equal(c.robots, 'index'); assert.equal(c.favColor, '#7a2a2a'); assert.deepEqual(c.langs, ['en', 'de']); assert.equal(c.news.length, 1); assert.equal(c.lock, true); assert.ok(!('evil' in c));
    });
    await t('index.php (?v=), réglages enregistrés (app.js et api.php), aucune apostrophe droite dans ces commentaires', () => {
        const I = src('index.php');
        for (const f of TOUCHED) assert.match(I, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        assert.ok(I.indexOf('heritage-keynote.js?') < I.indexOf('heritage-keynote-v5a.js'), 'v5a après heritage-keynote.js');
        assert.ok(I.indexOf('heritage-site-web.js?') < I.indexOf('heritage-site-web-v5a.js'));
        for (const f of ['assets/js/app.js', 'api.php']) { const line = src(f).split('\n').find(l => l.includes("'genealogie-presentation-v5a'")); assert.ok(line && line.includes("'genealogie-site-v5a'"), f);
            assert.doesNotMatch(line.split('//')[1] || '', /'/, `${f} : pas d’apostrophe droite dans le commentaire`); }
        assert.match(src('lib/slideshows.php'), /keynote_v5a_clean_slide/); assert.match(src('lib/website.php'), /website_v5a_extend/);
    });
    await t('rien vers Internet, pas de confirm() ni prompt(), 📐 atelier de mise en page proposé, le verrou dit honnêtement ce qu’il protège', () => {
        for (const f of FILES) { const s = src(f); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:/, f); assert.doesNotMatch(s, /\b(confirm|prompt)\(/, f); assert.match(s, /📐 Améliorer dans l’atelier de mise en page|qrToLayout/, f); }
        const s = src('assets/js/heritage-site-web-v5a.js'); assert.match(s, /Pas protégé :/); assert.match(s, /ne peut pas empêcher qu’on copie les fichiers/); assert.match(s, /ce n’est pas un conseil juridique/);
        assert.match(src('lib/website_v5a.php'), /aes-256-gcm/); assert.match(src('lib/website_v5a.php'), /hash_pbkdf2\('sha256'/);
    });
    await t('textes traduits : chaque i18n(\'…\') des nouveaux fichiers est dans en.json ; TSV outils-v5a à 8 langues', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const f of FILES) for (const m of src(f).matchAll(/\bi18n\('((?:[^'\\]|\\.)+)'/g)) { const k = m[1].replace(/\\'/g, '\''); if (!(k in en)) miss.push(`${f}: ${k}`); }
        assert.deepEqual(miss, []);
        const tsv = src('assets/i18n/src/outils-v5a.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-v5a-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation,is_private) VALUES(1,'Jean','MAZAUD','male','deceased','laboureur',0),(2,'Marie','LACOMBE','female','deceased','couturière',0),(3,'Pierre','MAZAUD','male','deceased','meunier',0),(4,'Sophie','VALOMBRE','female','living','',0),(5,'Anne','DURAND','female','deceased','',1)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,4)");
$pdo->exec("INSERT INTO places(id,name) VALUES(1,'Naves'),(2,'Tulle')");
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ins = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,title,date_text,year,place_id,is_private) VALUES('person',?,?,?,?,?,?,?)");
foreach ([[1,'BIRT','','1801',1801,1,0],[2,'BIRT','','1805',1805,1,0],[3,'BIRT','','1832',1832,2,0],[3,'RESI','Rendez-vous Zorglub','1899',1899,2,1],[4,'BIRT','','1990',1990,2,0],[5,'BIRT','','1840',1840,1,0]] as $e) { $e[1] = $t($e[1]); $ins->execute($e); }
echo 'ok';`);
    const db = path.join(tmp, 'genealogy.sqlite');
    const q = sql => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${db}');echo json_encode($p->query(${JSON.stringify(sql)})->fetchAll(PDO::FETCH_ASSOC));`], { encoding: 'utf8' }).stdout || '[]');
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), errors = [], outside = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true, permissions: ['microphone'] });
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); // le fond de carte de l’app (déjà là, hors v5a) mis à part
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openKeynote && window.LCNDA_EXT?.keynoteV5a && window.LCNDA_EXT?.siteWeb && window.LCNDA_EXT?.siteV5a && window.LCNDA_EXT?.qr, null, { timeout: 60000 });
        const post = (a, body) => page.evaluate(([x, b]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: b }).then(r => r.result ?? r).catch(e => ({ error: e.message })), [a, body]);
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, .ui-toast').forEach(x => x.remove()));
        const undoClick = async rx => { await sleep(200); const ok = await page.evaluate(src0 => { const re = new RegExp(src0); const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => re.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; }, rx.source); await sleep(500); return ok; };
        const noOverflow = async what => { const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth })); assert.ok(o.sw <= o.w + 1, `${what} ${JSON.stringify(o)}`); };
        const dlgFits = async (sel, what) => { const o = await page.$eval(sel, d => ({ r: d.getBoundingClientRect().right, vw: window.innerWidth, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= o.vw + 1, `${what} ${JSON.stringify(o)}`); assert.ok(o.sw <= o.cw + 1, `${what} ${JSON.stringify(o)}`); };
        const setTheme = async th => { await page.emulateMedia({ colorScheme: th }); await page.evaluate(x => { document.documentElement.dataset.theme = x; }, th); };
        const submit = sel => page.locator(`dialog[open]:has(${sel}) button[type=submit]`).last().click();
        const closeDlg = sel => page.evaluate(s => document.querySelector(`dialog[open]:has(${s})`)?.close(), sel);

        /* ── 🔒 côté serveur : la diapositive garde seulement ce qui est permis ── */
        await t('🎤 serveur : slide.v5a enregistré et nettoyé (liens, temps, commentaires, voix, sous-titre, quiz)', async () => {
            const show = {mode: 'keynote', w: 1920, h: 1080, slides: [{id: 's1', objs: [{id: 'a', t: 'shape', kind: 'rect', x: 0, y: 0, w: 10, h: 10}], v5a: {
                links: [{obj: 'a', to: 's2'}, {obj: 'a', to: '#back'}, {obj: 'b c', to: 's2'}, {obj: 'z', to: 'javascript:x'}], rt: 12.34, sub: ' Jean MAZAUD ', evil: '<script>',
                comments: [{id: 'c1', text: 'Revoir la date', by: 'Marie', at: '2026-12-01T10:00:00Z', done: 1}, {text: '   '}],
                voice: {filename: '../../etc/passwd', media_id: 3}, quiz: {q: 'Année ?', choices: ['1801', '', '1805', 'x'.repeat(500)], ans: 9, why: 'Registre'}}}, {id: 's2', objs: [], v5a: {quiz: {q: 'Seule', choices: ['une']}}}]};
            const r = await post('save_slideshow', {name: 'Essai v5a', show}); assert.ok(r.id, JSON.stringify(r));
            const g = await page.evaluate(id => window.LCNDA_APP.api('slideshow', {id}), r.id); const v = g.show.slides[0].v5a;
            assert.deepEqual(v.links, [{obj: 'a', to: '#back'}], 'un lien par objet, cibles permises seulement');
            assert.equal(v.rt, 12.3); assert.equal(v.sub, 'Jean MAZAUD'); assert.ok(!('evil' in v)); assert.ok(!('voice' in v), 'chemin de fichier refusé');
            assert.equal(v.comments.length, 1); assert.equal(v.comments[0].done, true);
            assert.deepEqual(v.quiz.choices.map(c => c.length), [4, 4, 200]); assert.equal(v.quiz.ans, 2);
            assert.ok(!g.show.slides[1].v5a, 'un quiz d’une seule réponse ne reste pas');
        });

        /* ── 🎤 l’éditeur de présentation ── */
        const SHOW = {mode: 'keynote', w: 1920, h: 1080, theme: 'blanc', slides: [
            {id: 's1', dur: 5, notes: 'Parler de Jean MAZAUD', objs: [{id: 'ti', t: 'text', role: 'title', html: '<div>Les <b>MAZAUD</b> de Naves</div>', x: 100, y: 80, w: 1700, h: 200}, {id: 'go', t: 'shape', kind: 'rect', text: 'Aller à la fin', x: 100, y: 600, w: 500, h: 200}]},
            {id: 's2', dur: 5, objs: [{id: 't2', t: 'text', html: '<div>Marie LACOMBE, couturière</div>', x: 100, y: 80, w: 1700, h: 200}]},
            {id: 's3', dur: 5, objs: [{id: 't3', t: 'text', html: '<div>Fin des MAZAUD</div>', x: 100, y: 80, w: 1700, h: 200}]}]};
        await page.evaluate(s => window.LCNDA_EXT.openKeynote({name: 'Les MAZAUD', show: s}), SHOW);
        await page.waitForSelector('[data-kn5-dd]', { timeout: 20000 });
        const KS = () => page.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.keynoteCurrent.show.slides)));
        const go = i => page.evaluate(i => window.LCNDA_EXT.keynoteCurrent.v5a.goSlide(i), i);
        const stray = () => page.evaluate(() => document.querySelectorAll('dialog.h-modal[open]:not(.kn-dlg)').forEach(d => d.close())); // une fenêtre restée ouverte par un essai raté ne gêne pas les suivants
        const menu = async k => { await stray(); await page.click('[data-kn5-dd] > summary'); await page.click(`[data-kn5-dd] [data-kn5="${k}"]`); };
        const player = () => page.waitForSelector('dialog.kn-play-dlg[open] [data-pidx]');
        const pidx = () => page.textContent('dialog.kn-play-dlg[open] [data-pidx]');
        const exitPlayer = async () => { await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('dialog.kn-play-dlg[open]'), null, { timeout: 5000 }).catch(() => {}); };

        await t('🧰 le menu « Plus ▾ » de la présentation : dix outils', async () => {
            const n = await page.$$eval('[data-kn5-dd] [data-kn5]', l => l.map(b => b.dataset.kn5).join()); assert.equal(n, 'link,rehearse,light,comments,find,voice,subs,qr,html,quiz');
        });
        apres = async () => { for (let i = 0; i < 4 && await page.$('dialog.kn-play-dlg[open]'); i++) await exitPlayer(); await stray(); }; // la présentation (kn-dlg), elle, reste ouverte
        await t('112 🔗 lien : la forme mène à la diapositive 3 ; ↶ retire ; bouton « ↩ Retour » ; à la lecture, clic → 3, retour → 1', async () => {
            await go(0); await menu('link'); await page.waitForSelector('dialog[open] [data-kn5-lk="go"]');
            await page.selectOption('dialog[open] [data-kn5-lk="go"]', 's3'); await submit('[data-kn5-lk]');
            await page.waitForFunction(() => window.LCNDA_EXT.keynoteCurrent.show.slides[0].v5a?.links?.length === 1);
            assert.deepEqual((await KS())[0].v5a.links, [{obj: 'go', to: 's3'}]);
            assert.ok(await undoClick(/Liens de la diapositive/)); assert.ok(!(await KS())[0].v5a?.links, '↶ retire le lien');
            await clearToasts(); await menu('link'); await page.selectOption('dialog[open] [data-kn5-lk="go"]', 's3'); await submit('[data-kn5-lk]'); await sleep(200);
            await go(2); await menu('link'); await page.click('dialog[open] [data-kn5-addback]'); await sleep(300);
            const s3 = (await KS())[2]; const back = s3.v5a.links.find(l => l.to === '#back'); assert.ok(back && s3.objs.some(o => o.id === back.obj));
            await page.evaluate(() => window.LCNDA_EXT.keynoteCurrent.v5a.play(0, {noVoice: true})); await player(); await sleep(400);
            assert.equal((await pidx()).trim(), '1 / 3');
            await page.click('dialog.kn-play-dlg[open] [data-kn5-link="s3"]'); await page.waitForFunction(() => document.querySelector('dialog.kn-play-dlg[open] [data-pidx]').textContent.trim() === '3 / 3', null, { timeout: 5000 });
            await sleep(900); await page.click('dialog.kn-play-dlg[open] [data-kn5-link="#back"]'); await page.waitForFunction(() => document.querySelector('dialog.kn-play-dlg[open] [data-pidx]').textContent.trim() === '1 / 3', null, { timeout: 5000 });
            await exitPlayer(); await clearToasts();
        });
        await t('113 ⏱ répéter : chrono à l’écran, temps par diapositive gardés (et en durées si coché), ↶ remet', async () => {
            await menu('rehearse'); await player(); await page.waitForSelector('dialog.kn-play-dlg[open] .kn5-rh');
            await sleep(1300); // la 1re diapositive : son temps et le total vont ensemble (une seconde d'écart au plus, le temps d'ouvrir l'écran)
            const rh = await page.textContent('.kn5-rh'), [, d1, d2] = rh.match(/Diapositive 0:0(\d) · Total 0:0(\d)/) || []; assert.ok(d1 >= 1 && d2 >= d1 && d2 - d1 <= 1, rh);
            await page.keyboard.press('ArrowRight'); await sleep(700); await page.keyboard.press('ArrowRight'); await sleep(400); await exitPlayer();
            await page.waitForSelector('dialog[open] .kn5-tbl', { timeout: 5000 }); assert.match(await page.textContent('dialog[open]:has(.kn5-tbl)'), /Total : 0:0[2-3]/);
            await page.check('dialog[open] [name=asdur]'); await submit('.kn5-tbl'); await sleep(300);
            const s = await KS(); assert.ok(s[0].v5a.rt >= 1 && s[0].v5a.rt < 3, JSON.stringify(s[0].v5a)); assert.ok(s[1].v5a.rt > 0); assert.ok(Math.abs(s[0].dur - s[0].v5a.rt) <= 1, `durée ${s[0].dur} ≈ ${s[0].v5a.rt}`);
            assert.ok(await undoClick(/Temps de la répétition/)); assert.ok(!(await KS())[0].v5a.rt); assert.equal((await KS())[0].dur, 5); await clearToasts();
        });
        await t('114 🗂 table lumineuse : trois vignettes ; ▶ et glisser-déposer changent l’ordre ; ↶ remet ; 📐 proposé', async () => {
            await menu('light'); await page.waitForSelector('dialog[open] [data-kn5-t="2"]'); assert.ok(await page.$('dialog[open] [data-kn5-ltlayout]'));
            await page.click('dialog[open] [data-kn5-t="0"] [data-kn5-mv="1"]'); await sleep(200);
            assert.deepEqual((await KS()).map(s => s.id), ['s2', 's1', 's3']);
            assert.ok(await undoClick(/Diapositive déplacée/)); assert.deepEqual((await KS()).map(s => s.id), ['s1', 's2', 's3']); await clearToasts();
            await page.dragAndDrop('dialog[open] [data-kn5-t="2"]', 'dialog[open] [data-kn5-t="0"]'); await sleep(300);
            assert.deepEqual((await KS()).map(s => s.id), ['s3', 's1', 's2'], 'glisser la 3e sur la 1re');
            assert.ok(await undoClick(/Diapositive déplacée/)); assert.deepEqual((await KS()).map(s => s.id), ['s1', 's2', 's3']);
            await closeDlg('[data-kn5-lt]'); await clearToasts();
        });
        await t('115 💬 commentaires : ajouté (auteur, date), pastille, « fait » ; tous ; ↶', async () => {
            await go(1); await menu('comments'); await page.waitForSelector('dialog[open] [data-kn5-cl]');
            await page.fill('dialog[open] textarea[name=text]', 'Vérifier le métier de Marie LACOMBE'); await page.fill('dialog[open] input[name=by]', 'Paul'); await submit('[data-kn5-cl]');
            await page.waitForSelector('dialog[open] [data-kn5-cl] [data-kn5-c]'); const c = (await KS())[1].v5a.comments[0];
            assert.equal(c.text, 'Vérifier le métier de Marie LACOMBE'); assert.equal(c.by, 'Paul'); assert.match(c.at, /^\d{4}-\d\d-\d\dT/); assert.equal(c.done, false);
            assert.match(await page.textContent('[data-kn5-badge]'), /💬1/);
            await page.check('dialog[open] [data-kn5-cdone]'); await sleep(200); assert.equal((await KS())[1].v5a.comments[0].done, true); assert.equal((await page.textContent('[data-kn5-badge]')).trim(), '');
            await go(0); await page.check('dialog[open] [data-kn5-call]'); await sleep(100); assert.match(await page.textContent('dialog[open] [data-kn5-cl]'), /Marie LACOMBE/);
            await closeDlg('[data-kn5-cl]'); await clearToasts();
        });
        await t('116 🔎 rechercher / remplacer : compte, remplace partout sans casser les balises (et les notes si coché) ; ↶', async () => {
            await menu('find'); await page.waitForSelector('dialog[open] [data-kn5-hits]', { state: 'attached' });
            await page.fill('dialog[open] input[name=find]', 'mazaud'); await page.fill('dialog[open] input[name=rep]', 'MAZAUD-LACOMBE'); await page.check('dialog[open] input[name=notes]'); await sleep(200);
            assert.match(await page.textContent('dialog[open] [data-kn5-hinfo]'), /3 trouvés sur 2 diapositives/);
            await submit('[data-kn5-hits]'); await sleep(300);
            const s = await KS(); assert.match(s[0].objs[0].html, /<b>MAZAUD-LACOMBE<\/b>/); assert.match(s[2].objs[0].html, /Fin des MAZAUD-LACOMBE/); assert.equal(s[0].notes, 'Parler de Jean MAZAUD-LACOMBE');
            assert.ok(await undoClick(/3 remplacements/)); const b = await KS(); assert.match(b[0].objs[0].html, /<b>MAZAUD<\/b>/); assert.equal(b[0].notes, 'Parler de Jean MAZAUD'); await clearToasts();
        });
        await t('117 🎙 voix off : enregistrée au micro (rangée dans les médias), lue à la lecture ; ⇥ durée ; × retirer ↶', async () => {
            await go(0); await menu('voice'); await page.waitForSelector('dialog[open] [data-kn5-rec]');
            await page.click('dialog[open] [data-kn5-rec]'); await sleep(1600); await page.click('dialog[open] [data-kn5-rec]');
            await page.waitForFunction(() => window.LCNDA_EXT.keynoteCurrent.show.slides[0].v5a?.voice?.filename, null, { timeout: 20000 });
            const v = (await KS())[0].v5a.voice; assert.ok(fs.existsSync(path.join(media, v.filename)), 'le fichier est dans les médias');
            assert.equal(q(`SELECT media_type FROM media WHERE id=${Number(v.media_id)}`)[0].media_type, 'audio'); assert.ok(v.dur >= 1, JSON.stringify(v));
            await page.waitForSelector('dialog[open] [data-kn5-vnow] audio');
            await page.click('dialog[open] [data-kn5-vdel]'); await sleep(200); assert.ok(!(await KS())[0].v5a.voice);
            assert.ok(await undoClick(/Voix off retirée/)); assert.equal((await KS())[0].v5a.voice.filename, v.filename);
            await closeDlg('[data-kn5-vnow]'); await clearToasts();
        });
        await t('118 💭 sous-titres : écrits, montrés à la lecture (C cache), exportés en .vtt', async () => {
            await menu('subs'); await page.waitForSelector('dialog[open] [data-kn5-sub="0"]');
            await page.fill('dialog[open] [data-kn5-sub="0"]', 'Jean MAZAUD, laboureur à Naves'); await page.fill('dialog[open] [data-kn5-sub="2"]', 'Merci');
            const [dl] = await Promise.all([page.waitForEvent('download'), page.click('dialog[open] [data-kn5-vtt]')]); const vtt = fs.readFileSync(await dl.path(), 'utf8');
            assert.match(dl.suggestedFilename(), /\.vtt$/); assert.match(vtt, /^WEBVTT\n\n1\n00:00:00\.000 --> 00:00:05\.000\nJean MAZAUD, laboureur à Naves\n\n2\n00:00:10\.000 --> 00:00:15\.000\nMerci/);
            await submit('[data-kn5-sub]'); await sleep(200); assert.equal((await KS())[0].v5a.sub, 'Jean MAZAUD, laboureur à Naves');
            await page.evaluate(() => window.LCNDA_EXT.keynoteCurrent.v5a.play(0, {noVoice: true})); await player(); await sleep(300);
            assert.equal(await page.textContent('dialog.kn-play-dlg[open] .kn5-sub'), 'Jean MAZAUD, laboureur à Naves'); assert.ok(await page.isVisible('dialog.kn-play-dlg[open] .kn5-sub'));
            await page.keyboard.press('c'); assert.ok(!(await page.isVisible('dialog.kn-play-dlg[open] .kn5-sub')), 'C cache'); await page.keyboard.press('c');
            await exitPlayer(); await clearToasts();
        });
        await t('119 ▦ QR code : adresse refusée si pas http(s) ; posé en image sur la diapositive ; ↶', async () => {
            await go(1); await menu('qr'); await page.waitForSelector('dialog[open] [data-kn5-qrimg]');
            await page.fill('dialog[open] input[name=url]', 'javascript:alert(1)'); await submit('[data-kn5-qrimg]'); await sleep(200);
            assert.ok(await page.$('dialog[open] [data-kn5-qrimg]'), 'refusé : la fenêtre reste'); assert.equal((await KS())[1].objs.length, 1);
            await page.fill('dialog[open] input[name=url]', 'https://famille-mazaud.example/'); await page.fill('dialog[open] input[name=cap]', 'Notre site'); await sleep(200);
            assert.ok(await page.$('dialog[open] [data-kn5-qrimg] svg')); assert.ok(await page.$('dialog[open] [data-kn5-qrlay]'), '📐 proposé');
            await submit('[data-kn5-qrimg]'); await sleep(300);
            const o = (await KS())[1].objs; const im = o.find(x => x.t === 'image'); assert.match(im.src, /^data:image\/png;base64,/); assert.ok(o.some(x => x.t === 'text' && /Notre site/.test(x.html)));
            assert.ok(await undoClick(/QR code posé/)); assert.equal((await KS())[1].objs.length, 1); await clearToasts();
            await menu('qr'); await page.waitForSelector('dialog[open] [data-kn5-qrimg]'); await submit('[data-kn5-qrimg]'); await sleep(300); await clearToasts(); // reposé, pour la page HTML
        });
        await t('121 ❓ quiz : réponses vérifiées ; à la lecture, un clic révèle la bonne (et l’explication)', async () => {
            await go(2); await menu('quiz'); await page.waitForSelector('dialog[open] input[name=c0]');
            await page.fill('dialog[open] input[name=q]', 'En quelle année est né Jean MAZAUD ?'); await page.fill('dialog[open] input[name=c0]', '1799'); await submit('input[name=c0]'); await sleep(150);
            assert.ok(await page.$('dialog[open] input[name=c0]'), 'une seule réponse : refusé');
            await page.fill('dialog[open] input[name=c1]', '1801'); await page.fill('dialog[open] input[name=c2]', '1832'); await page.check('dialog[open] input[name=ans][value="1"]'); await page.fill('dialog[open] input[name=why]', 'Registre de Naves');
            await submit('input[name=c0]'); await sleep(200);
            assert.deepEqual((await KS())[2].v5a.quiz, {q: 'En quelle année est né Jean MAZAUD ?', choices: ['1799', '1801', '1832'], ans: 1, why: 'Registre de Naves'});
            await page.evaluate(() => window.LCNDA_EXT.keynoteCurrent.v5a.play(2, {noVoice: true})); await player(); await page.waitForSelector('dialog.kn-play-dlg[open] .kn5-quiz');
            await page.click('dialog.kn-play-dlg[open] [data-kn5-ch="0"]'); await sleep(100);
            assert.deepEqual(await page.$$eval('dialog.kn-play-dlg[open] [data-kn5-ch]', l => l.map(b => b.className)), ['is-no', 'is-ok', '']);
            assert.equal(await page.textContent('dialog.kn-play-dlg[open] .kn5-why'), 'Registre de Naves'); assert.equal((await pidx()).trim(), '3 / 3', 'le clic sur le quiz ne fait pas avancer');
            await exitPlayer(); await clearToasts();
        });
        await t('120 🌐 page HTML autonome : une page, rien d’extérieur ; la fiche d’une personne vivante n’y est pas ; elle marche hors ligne (lien, retour, quiz, sous-titres)', async () => {
            await page.evaluate(() => { const c = window.LCNDA_EXT.keynoteCurrent; c.show.slides[1].objs.push({id: 'pv', t: 'person', view: 'card', pid: 4, data: {name: 'Sophie VALOMBRE'}, name: 'Sophie VALOMBRE', x: 900, y: 300, w: 800, h: 500}); });
            const r = await page.evaluate(async () => { const x = await window.LCNDA_EXT.keynoteV5a.buildHtml(window.LCNDA_EXT.keynoteCurrent, {maxW: 800}); return {masked: x.masked, slides: x.slides, n: x.html.length}; });
            assert.deepEqual([r.masked, r.slides], [1, 3]);
            await menu('html'); await page.waitForSelector('dialog[open] select[name=q]'); await page.selectOption('dialog[open] select[name=q]', '1100'); await page.check('dialog[open] input[name=notes]');
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), submit('select[name=q]')]); const html = fs.readFileSync(await dl.path(), 'utf8');
            assert.match(dl.suggestedFilename(), /\.html$/); assert.match(html, /default-src 'none'/); assert.doesNotMatch(html, /VALOMBRE|Sophie/);
            assert.doesNotMatch(html, /(src|href)\s*=\s*["']?(https?:)?\/\//i); assert.match(html, /"voice":"data:audio\//, 'la voix est dedans'); assert.match(html, /Parler de Jean MAZAUD/, 'les notes si demandées');
            const p2 = await ctx.newPage(); const errs2 = [], out2 = []; p2.on('pageerror', e => errs2.push(e.message)); p2.on('request', x => { if (!/^(data|blob|file):/.test(x.url())) out2.push(x.url()); });
            const f = path.join(tmp, 'presentation.html'); fs.writeFileSync(f, html); await p2.goto('file://' + f); await p2.waitForSelector('#st img.sl');
            assert.equal(await p2.textContent('#n'), '1 / 3'); assert.equal(await p2.textContent('#sub'), 'Jean MAZAUD, laboureur à Naves');
            await p2.click('#st .ln'); assert.equal(await p2.textContent('#n'), '3 / 3', 'le lien mène à la 3e');
            await p2.click('#qz button:nth-of-type(1)'); assert.deepEqual(await p2.$$eval('#qz button', l => l.map(b => b.className)), ['no', 'ok', '']);
            await p2.click('#b'); assert.equal(await p2.textContent('#n'), '1 / 3', '↩ retour');
            await p2.setViewportSize({ width: 390, height: 844 }); const o = await p2.evaluate(() => document.documentElement.scrollWidth); assert.ok(o <= 391, `390 px : ${o}`);
            await p2.close(); assert.deepEqual(errs2, []); assert.deepEqual(out2, []);
            await page.evaluate(() => { const c = window.LCNDA_EXT.keynoteCurrent; c.show.slides[1].objs = c.show.slides[1].objs.filter(o => o.id !== 'pv'); }); await clearToasts();
        });
        await t('🔒 consultation (kiosque) : un commentaire ou un remplacement ne change rien', async () => {
            const before = JSON.stringify(await KS());
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await menu('comments'); await page.waitForSelector('dialog[open] [data-kn5-cl]'); await page.fill('dialog[open] textarea[name=text]', 'Essai'); await submit('[data-kn5-cl]'); await sleep(200); await closeDlg('[data-kn5-cl]');
            await menu('find'); await page.waitForSelector('dialog[open] [data-kn5-hits]', { state: 'attached' }); await page.fill('dialog[open] input[name=find]', 'Naves'); await submit('[data-kn5-hits]'); await sleep(200); await closeDlg('[data-kn5-hits]');
            assert.equal(JSON.stringify(await KS()), before); assert.ok(await page.locator('.toast, .ui-toast', { hasText: 'Mode consultation' }).count() >= 1);
            await page.evaluate(() => document.body.classList.remove('is-kiosk')); await clearToasts();
        });
        await t('390 px clair et sombre : table lumineuse et rechercher / remplacer ne débordent pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const th of ['light', 'dark']) {
                await setTheme(th); await menu('light'); await page.waitForSelector('dialog[open] [data-kn5-t="0"]'); await sleep(200);
                await dlgFits('dialog[open]:has([data-kn5-lt])', `table ${th}`); await noOverflow(`table ${th}`); await shot(`v5a-table-390-${th}.png`); await closeDlg('[data-kn5-lt]');
                await menu('quiz'); await page.waitForSelector('dialog[open] input[name=c0]'); await dlgFits('dialog[open]:has(input[name=c0])', `quiz ${th}`); await closeDlg('input[name=c0]');
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
            await page.evaluate(() => { const c = window.LCNDA_EXT.keynoteCurrent; c.dlg?.close?.(); }); await sleep(300);
        });

        /* ── 🌳 le site familial complet ── */
        const site = {settings: {title: 'Famille MAZAUD', desc: 'Les MAZAUD de Naves', lang: 'fr'}, pages: [{name: 'Accueil', html: '<h1>Famille MAZAUD</h1><p>Bienvenue.</p>'}]};
        const sid = Number((await post('save_website', {name: 'Le site des MAZAUD', data: site})).id); assert.ok(sid > 0);
        await page.evaluate(id => window.LCNDA_EXT.siteWeb.open({id}), sid); await page.waitForSelector('.sw-bar [data-sw-cmd="v5a"]', { timeout: 30000 });
        const ED = () => page.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.siteWeb.current.site.v5a || null)));
        const unzip = (zipFile, dir) => { fs.mkdirSync(dir, { recursive: true }); php(`$z=new ZipArchive(); if($z->open(${JSON.stringify(zipFile)})!==true) exit(1); $z->extractTo(${JSON.stringify(dir)}); $z->close();`); return walk(dir).map(f => path.relative(dir, f).replace(/\\/g, '/')).sort(); };
        const openSw5 = async () => { await stray(); await page.click('.sw-bar [data-sw-cmd="v5a"]'); await page.waitForSelector('dialog[open] .sw5'); };
        let files = [], dir = '';
        await t('🌳 la fenêtre : réglages, explication honnête du verrou, mentions « pas un conseil juridique » ; ↶ des réglages', async () => {
            await openSw5(); const txt = await page.textContent('dialog[open] .sw5');
            assert.match(txt, /Pas protégé :/); assert.match(txt, /ce n’est pas un conseil juridique/); assert.match(txt, /elle ne met rien en ligne elle-même/);
            await page.fill('dialog[open] input[name=url]', 'https://famille-mazaud.example'); await page.check('dialog[open] input[name=legal]'); await page.fill('dialog[open] input[name=owner]', 'Paul MAZAUD');
            await page.check('dialog[open] input[name=lang][value=en]'); await page.check('dialog[open] input[name=qr]'); await sleep(200);
            assert.ok(await page.$('dialog[open] [data-sw5-qrimg] svg'), 'aperçu du QR code');
            await page.fill('dialog[open] input[name=ntitle]', 'Cousinade 2027'); await page.fill('dialog[open] textarea[name=ntext]', 'Rendez-vous à Naves avec Sophie VALOMBRE.'); await page.click('dialog[open] [data-sw5-nadd]');
            await page.fill('dialog[open] input[name=ntitle]', 'Registre retrouvé'); await page.fill('dialog[open] textarea[name=ntext]', 'Le registre de 1801.'); await page.click('dialog[open] [data-sw5-nadd]');
            assert.equal(await page.locator('dialog[open] [data-sw5-n]').count(), 2);
            await page.click('dialog[open] [data-sw5-n="0"] [data-sw5-ndel]'); assert.equal(await page.locator('dialog[open] [data-sw5-n]').count(), 1);
            assert.ok(await undoClick(/Actualité supprimée/)); assert.equal(await page.locator('dialog[open] [data-sw5-n]').count(), 2); await clearToasts();
            await submit('.sw5'); await sleep(300);
            const v = await ED(); assert.equal(v.url, 'https://famille-mazaud.example/'); assert.equal(v.legal.owner, 'Paul MAZAUD'); assert.deepEqual(v.langs, ['en']); assert.equal(v.news.length, 2); assert.equal(v.qr, true);
            await page.locator('dialog[open] .sw5').count().then(n => assert.equal(n, 0));
        });
        await t('138-145 🔍 vérifier : 3 pages de personnes, 2 non publiées, sitemap, RSS, QR code', async () => {
            await openSw5(); await page.click('dialog[open] [data-sw5-check]'); await page.waitForSelector('dialog[open] [data-sw5-out] li', { timeout: 30000 });
            const r = await page.evaluate(() => window.LCNDA_EXT.siteV5a.lastCheck); const v = r.summary.v5a;
            assert.deepEqual([v.people, v.hidden, v.sitemap, v.rss, v.news, v.locked], [3, 2, true, true, 2, false]); assert.deepEqual(v.langs, ['fr', 'en']);
            assert.match(await page.textContent('dialog[open] [data-sw5-out]'), /3 pages de personnes \(2 personnes non publiées/);
            assert.ok(!r.files.some(f => HIDDEN.test(f)), JSON.stringify(r.files));
        });
        await t('138-145 ⤓ le .zip : pages des personnes visibles seulement ; vivante, confidentielle, événement confidentiel absents PARTOUT', async () => {
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('dialog[open] [data-sw5-zip]')]);
            assert.match(dl.suggestedFilename(), /^le-site-des-mazaud-familial-\d{4}-\d\d-\d\d\.zip$/);
            const zf = path.join(tmp, 'site.zip'); await dl.saveAs(zf); dir = path.join(tmp, 'site'); files = unzip(zf, dir);
            const R = f => fs.readFileSync(path.join(dir, f), 'utf8');
            const ppl = files.filter(f => /^personnes\/.+\.html$/.test(f)); assert.equal(ppl.length, 3, ppl.join()); assert.equal(files.filter(f => /^en\/personnes\//.test(f)).length, 3);
            for (const f of files) { if (/\.(html|xml|txt|js|css|svg)$/.test(f)) assert.doesNotMatch(R(f), HIDDEN, `${f} ne doit rien dire des personnes cachées`); }
            const jean = R(ppl.find(f => /jean-mazaud/.test(f))); assert.match(jean, /Jean MAZAUD/); assert.match(jean, /Pierre MAZAUD/); assert.match(jean, /Marie LACOMBE/);
            const pierre = R(ppl.find(f => /pierre-mazaud/.test(f))); assert.match(pierre, /1832/); assert.doesNotMatch(pierre, /1899/, 'l’événement confidentiel n’y est pas');
            const noms = R('noms.html'); for (const n of ['Jean MAZAUD', 'Marie LACOMBE', 'Pierre MAZAUD']) assert.match(noms, new RegExp(n));
            const idx = R('js/index-recherche-lcnda.js'); assert.equal((idx.match(/"u":"personnes\//g) || []).length, 3);
            const sm = R('sitemap.xml'); assert.match(sm, /<loc>https:\/\/famille-mazaud\.example\/<\/loc>/); assert.match(sm, /noms\.html/); assert.equal((sm.match(/personnes\//g) || []).length, 3);
            assert.match(R('robots.txt'), /Allow: \/\nSitemap: https:\/\/famille-mazaud\.example\/sitemap\.xml/);
            const rss = R('rss.xml'); assert.match(rss, /<title>Cousinade 2027<\/title>/); assert.match(rss, /actualites\.html#n-/);
            const home = R('index.html'); assert.match(home, /<meta property="og:title" content="[^"]*Famille MAZAUD/); assert.match(home, /og:url" content="https:\/\/famille-mazaud\.example\//); assert.match(home, /favicon\.svg/);
            assert.match(R('favicon.svg'), /^<svg[^>]*>.*>F<\/text>/s);
            const legal = R('mentions-legales.html'); assert.match(legal, /pas un conseil juridique/); assert.match(legal, /Paul MAZAUD/); assert.match(legal, /à compléter/);
            assert.match(R('en/noms.html'), /lang="en"/); assert.match(R('en/noms.html'), /class="lc5-nav"><a href="\.\.\/index\.html"/, 'accueil depuis en/ : un seul ../'); assert.match(R('en/personnes/' + path.basename(ppl[0])), /href="\.\.\/\.\.\/personnes\/[^"]+" hreflang="fr"/, 'la page en français depuis en/personnes/'); assert.match(R('qr-site.svg'), /^<svg /); assert.match(R('personnes/' + path.basename(ppl[0])), /qr-site\.svg/);
            for (const f of files.filter(x => x.endsWith('.html'))) assert.doesNotMatch(R(f), /<script[^>]+src=["']?https?:/i, f);
        });
        await t('139 🔎 la recherche du site, hors ligne : « mazaud » → 2, « valombre » → rien ; index des noms A → Z', async () => {
            const p2 = await ctx.newPage(); const errs2 = [], out2 = []; p2.on('pageerror', e => errs2.push(e.message)); p2.on('request', x => { if (!/^(data|blob|file):/.test(x.url())) out2.push(x.url()); });
            await p2.goto('file://' + path.join(dir, 'recherche.html')); await p2.fill('#lc5-q input', 'mazaud'); await sleep(200);
            assert.equal(await p2.locator('#lc5-res a').count(), 2); await p2.fill('#lc5-q input', 'valombre'); await sleep(200); assert.equal(await p2.locator('#lc5-res a').count(), 0);
            await p2.goto('file://' + path.join(dir, 'noms.html')); assert.deepEqual(await p2.$$eval('.lc5-letters a', l => l.map(a => a.textContent)), ['L', 'M']);
            await p2.setViewportSize({ width: 390, height: 844 }); assert.ok(await p2.evaluate(() => document.documentElement.scrollWidth) <= 391);
            await p2.close(); assert.deepEqual(errs2, []); assert.deepEqual(out2, []);
        });
        await t('141 🔒 verrou : pages, index et recherche chiffrés (noms illisibles, fichiers opaques, hors sitemap) ; le bon mot de passe ouvre', async () => {
            await page.check('dialog[open] input[name=lock]'); await sleep(100); assert.ok(await page.isVisible('dialog[open] input[name=pw]'));
            await page.fill('dialog[open] input[name=pw]', 'court'); await page.click('dialog[open] [data-sw5-zip]'); await sleep(200);
            await page.fill('dialog[open] input[name=pw]', 'les cerises de Naves en 1801'); await page.fill('dialog[open] input[name=pw2]', 'les cerises de Naves en 1801');
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('dialog[open] [data-sw5-zip]')]);
            const zf = path.join(tmp, 'site-verrou.zip'); await dl.saveAs(zf); const d2 = path.join(tmp, 'site-verrou'); const fl = unzip(zf, d2); const R = f => fs.readFileSync(path.join(d2, f), 'utf8');
            const ppl = fl.filter(f => /^personnes\//.test(f)); assert.equal(ppl.length, 3); assert.ok(ppl.every(f => /^personnes\/f[0-9a-f]{16}\.html$/.test(f)), ppl.join());
            for (const f of [...ppl, 'noms.html', 'recherche.html', 'js/index-recherche-lcnda.js']) { assert.doesNotMatch(R(f), /Jean|Pierre|LACOMBE|1801|1832/, f); } // (le titre du site, « Famille MAZAUD », reste lisible : il n’est pas protégé)
            assert.doesNotMatch(R('sitemap.xml'), /personnes\/|noms\.html/); assert.ok(!(await page.evaluate(() => JSON.stringify(window.LCNDA_EXT.siteWeb.current.site))).includes('cerises'), 'le mot de passe n’est gardé nulle part');
            const p2 = await ctx.newPage(); const errs2 = []; p2.on('pageerror', e => errs2.push(e.message));
            await p2.goto('file://' + path.join(d2, 'noms.html')); await p2.fill('.lc5-form input[type=password]', 'mauvais mot de passe'); await p2.click('.lc5-form button'); await p2.waitForSelector('.lc5-err:not([hidden])', { timeout: 15000 });
            await p2.fill('.lc5-form input[type=password]', 'les cerises de Naves en 1801'); await p2.click('.lc5-form button'); await p2.waitForFunction(() => /Jean MAZAUD/.test(document.body.textContent), null, { timeout: 15000 });
            await p2.goto('file://' + path.join(d2, 'recherche.html')); await p2.waitForSelector('#lc5-q input', { timeout: 15000 }); await p2.fill('#lc5-q input', 'lacombe'); await p2.waitForFunction(() => document.querySelectorAll('#lc5-res a').length === 1, null, { timeout: 15000 });
            await p2.close(); assert.deepEqual(errs2, []);
            await page.uncheck('dialog[open] input[name=lock]');
        });
        await t('140 robots « ne pas indexer » : robots.txt Disallow, pas de sitemap, balise noindex', async () => {
            if (await page.isChecked('dialog[open] input[name=lock]')) await page.uncheck('dialog[open] input[name=lock]');
            await page.selectOption('dialog[open] select[name=robots]', 'noindex'); await page.click('dialog[open] [data-sw5-check]'); await page.waitForFunction(() => window.LCNDA_EXT.siteV5a.lastCheck?.summary?.v5a?.robots === 'noindex', null, { timeout: 30000 });
            const r = await page.evaluate(() => window.LCNDA_EXT.siteV5a.lastCheck); assert.equal(r.summary.v5a.sitemap, false); assert.ok(!r.files.includes('sitemap.xml'));
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('dialog[open] [data-sw5-zip]')]); const zf = path.join(tmp, 'site-noindex.zip'); await dl.saveAs(zf); const d3 = path.join(tmp, 'site-noindex'); const fl = unzip(zf, d3);
            assert.match(fs.readFileSync(path.join(d3, 'robots.txt'), 'utf8'), /Disallow: \//); assert.ok(!fl.includes('sitemap.xml')); assert.match(fs.readFileSync(path.join(d3, 'noms.html'), 'utf8'), /<meta name="robots" content="noindex/);
            await page.selectOption('dialog[open] select[name=robots]', 'index');
        });
        await t('145 ▦ QR code : 📐 vers l’atelier de mise en page', async () => {
            assert.ok(await page.$('dialog[open] [data-sw5-qrlay]')); assert.match(await page.textContent('dialog[open] [data-sw5-qrlay]'), /📐 Améliorer dans l’atelier de mise en page/);
        });
        await t('390 px clair et sombre : la fenêtre du site familial ne déborde pas', async () => {
            await closeDlg('.sw5'); await page.setViewportSize({ width: 390, height: 844 });
            for (const th of ['light', 'dark']) { await setTheme(th); await stray(); await page.evaluate(() => window.LCNDA_EXT.siteV5a.open(window.LCNDA_EXT.siteWeb.current)); await page.waitForSelector('dialog[open] .sw5'); /* à 390 px, le bouton passe dans le menu « Fichier » */ await sleep(200); await dlgFits('dialog[open]:has(.sw5)', `site ${th}`); await noOverflow(`site ${th}`); await shot(`v5a-site-390-${th}.png`); await closeDlg('.sw5'); }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });
        await t('🔒 consultation (kiosque) : la fenêtre ne s’ouvre pas ; le serveur refuse un invité du réseau sans jeton', async () => {
            await stray(); await page.evaluate(() => document.body.classList.add('is-kiosk')); await page.evaluate(() => window.LCNDA_EXT.siteV5a.open(window.LCNDA_EXT.siteWeb.current)); await sleep(200);
            assert.equal(await page.locator('dialog[open] .sw5').count(), 0); await page.evaluate(() => document.body.classList.remove('is-kiosk'));
            const r = await fetch(base + 'api.php?action=website_v5a', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: sid, mode: 'check' }) });
            assert.ok(r.status >= 400, `sans jeton CSRF : ${r.status}`); await clearToasts();
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} outils v5a (présentation, site familial) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
