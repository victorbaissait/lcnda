'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📖 Récit défilant avec des diagrammes (assets/js/heritage-diagram-recit.js) et ♿ la phrase qui décrit chaque diagramme
 * (assets/js/heritage-diagram-description.js) :   node tests/test-recit-description.js   (captures : SHOTS=dossier)
 *  1. Bac à sable (vm, tous les fichiers des diagrammes déclarés dans index.php) : la phrase courte / détaillée des colonnes, des
 *     courbes, des parts, des autres sortes (repli), la phrase propre à une sorte (kind.describe) ; jamais une personne vivante,
 *     confidentielle, ni « Personne #12 » ; title / desc / aria-labelledby ; « pas dans les exports » ; ma phrase ; la phrase
 *     gardée telle quelle ; le PNG avec sa phrase (iTXt, CRC juste) ; les actions d'une étape (mettre en avant, zoomer, filtrer) ;
 *     la page HTML à part : sans aucun script, un dessin par étape, rien d'extérieur, partie des données « pour partager » (share) ;
 *  2. le code : chargé par index.php, textes traduits, ni confirm / prompt / alert, rien d'envoyé ailleurs ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px clair et 390 px sombre : un diagramme MAZAUD / LACOMBE / DURAND / VALOMBRE,
 *     « 📖 Récit défilant » dans l'éditeur, trois étapes, le défilement change le dessin, ▶ plein écran, la page HTML (sans
 *     vivant), la phrase dans l'aperçu et ⚙️ Personnaliser (sous le diagramme, ✎ réécrire, ↻ revenir), pas de défilement de côté,
 *     aucune erreur ; en mode consultation : le récit se lit, rien ne se modifie.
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
const SECRET = /Claire MAZAUD|Anne VIALLE|Personne #\d+/;

/* ═════ 1. Bac à sable ═════ */
const idx = src('index.php');
const files = ['app-i18n.js', ...[...idx.matchAll(/assets\/js\/((?:heritage-diagram|app-diagram)[^"?]*\.js)/g)].map(m => m[1]).filter(f => f !== 'app-diagrammes-onglet.js')];
files.push(...require('./lib/diagrammes-tard').tardFiles(path.resolve(__dirname, '..'))); // les dessins chargés à la demande : là tout de suite, pour être vérifiés eux aussi
const el = () => ({style: {}, dataset: {}, classList: {add() {}, remove() {}, contains() { return false; }, toggle() {}}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, hasAttribute() { return false; }, appendChild() {}, append() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }});
const sb = {window: {}, console: {log() {}, warn() {}, error() {}, info() {}}, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, TextEncoder, Blob, MutationObserver: class { observe() {} }, CSS: {escape: s => s},
    fetch: () => new Promise(() => {}), localStorage: {getItem: () => null, setItem() {}, removeItem() {}},
    document: {documentElement: el(), body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: el, getElementById: () => null}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, api: () => Promise.resolve({})};
sb.window.document = sb.document; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {};
vm.createContext(sb);
const loadErr = [];
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { loadErr.push(f + ' : ' + e.message); } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, D = ext.diagramDescribe, S = ext.diagramRecit, K = ext.storyKit;
const M = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const ALL = [38, 34, 31, 27, 25, 22, 21, 14, 24, 26, 23, 27], MAZ = [7, 9, 12, 8, 6, 5, 4, 2, 5, 6, 5, 6];
const cols = (o = {}) => ({kind: 'columns', series: [{name: 'Famille'}, {name: 'MAZAUD'}], rows: M.map((label, i) => ({label, s0: ALL[i], s1: MAZ[i]})), o: {title: 'Naissances par mois', ...o}});
const col1 = (o = {}) => ({kind: 'columns', series: [{name: 'Naissances'}], rows: M.map((label, i) => ({label, s0: ALL[i]})), o: {title: 'Naissances par mois', ...o}});
const line = {kind: 'line', series: [{name: 'Âge moyen au décès'}], rows: [['XVIIe', 31], ['XVIIIe', 36], ['XIXe', 45], ['XXe', 68]].map(([label, s0]) => ({label, s0})), o: {title: 'Âge au décès, par siècle'}};
const pie = {kind: 'pie', series: [{name: 'Personnes'}], rows: [['MAZAUD', 177], ['LACOMBE', 91], ['DURAND', 58], ['VALOMBRE', 30], ['A', 20], ['B', 15], ['C', 10], ['D', 6], ['E', 5]].map(([label, s0]) => ({label, s0})), o: {title: 'Noms de famille'}};
const sentences = s => (String(s).match(/[^.!?]+[.!?]+(\s|$)/g) || []).length;

const sandbox = async () => {
    await t('tout se charge (fichiers des diagrammes déclarés dans index.php), les deux modules sont là', () => {
        assert.deepEqual(loadErr, []); assert.ok(D && S && K, 'ext.diagramDescribe, ext.diagramRecit, ext.storyKit');
        assert.ok(files.includes('heritage-diagram-description.js') && files.includes('heritage-diagram-recit.js'));
    });
    await t('♿ colonnes : courte (1 phrase) et détaillée (3 phrases) : le plus haut, le plus bas, la part des trois premiers', () => {
        const a = D.auto(col1(), {len: 'short'}), b = D.auto(col1(), {len: 'long'});
        assert.equal(a, 'Janvier arrive en tête (38), août en dernier (14).'); assert.equal(sentences(a), 1);
        assert.match(b, /^« Naissances par mois » compte 312 sur 12 éléments\. Janvier arrive en tête \(38\), août en dernier \(14\)\. Les trois premiers rassemblent 33 % du total\.$/); assert.equal(sentences(b), 3);
        assert.match(D.auto(cols()), /^Janvier arrive en tête \(45\), août en dernier \(16\)\.$/, 'plusieurs séries : leur total');
    });
    await t('♿ courbe : du début à la fin, la plus forte hausse', () => {
        assert.equal(D.auto(line), 'Âge moyen au décès passe de 31 (XVIIe) à 68 (XXe).');
        const b = D.auto(line, {len: 'long'}); assert.match(b, /suit 4 points, de XVIIe à XXe\./); assert.match(b, /La plus forte hausse a lieu entre XIXe et XXe \(\+23\)\./); assert.equal(sentences(b), 3);
        const down = {...J(line), rows: [{label: '1800', s0: 50}, {label: '1850', s0: 20}, {label: '1900', s0: 25}]}; assert.match(D.auto(down, {len: 'long'}), /La plus forte baisse a lieu entre 1800 et 1850 \(−30\)/);
    });
    await t('♿ parts (camembert, anneau, carte proportionnelle…) : les 2 ou 3 plus grandes', () => {
        assert.equal(D.auto(pie), 'MAZAUD est la plus grande part (43 %), devant LACOMBE (22 %).');
        assert.equal(D.auto(pie, {len: 'long'}), '« Noms de famille » répartit 412 entre 9 éléments. MAZAUD vient en tête (43 %), devant LACOMBE (22 %) et DURAND (14 %). Les 6 autres font 21 %.');
        for (const k of ['donut', 'treemap', 'waffle']) assert.match(D.auto({...J(pie), kind: k}), /^MAZAUD est la plus grande part \(43 %\)/, k);
    });
    await t('♿ toutes les sortes : une phrase sans « undefined », « NaN » ni « #id » ; repli générique ; phrase propre à une sorte (kind.describe)', () => {
        const bad = [];
        for (const k of Object.keys(R.KINDS)) { const s = {kind: k, o: {}, ...J(R.KINDS[k].sample ? R.KINDS[k].sample() : {})};
            for (const len of ['short', 'long']) { let p = ''; try { p = D.auto(s, {len}); } catch (e) { bad.push(k + ' : ' + e.message); continue; } if (!p || /undefined|NaN|Infinity|\[object|Personne #/.test(p)) bad.push(`${k} (${len}) : ${p}`); } }
        assert.deepEqual(bad, []);
        assert.match(D.auto({kind: 'sankey', o: {}, ...J(R.KINDS.sankey.sample())}), /^Le plus haut : .+ \(\d+\) ; le plus bas : .+ \(\d+\)\.$/);
        const nm = {kind: 'nearestmap', ...J(R.KINDS.nearestmap.sample())}; assert.equal(D.auto(nm), R.KINDS.nearestmap.describe(nm), 'la phrase de « Le plus proche de… » (existait déjà)');
    });
    await t('♿ jamais une personne vivante, confidentielle, ni « Personne #12 » ; une ligne d’une personne de l’arbre n’est pas nommée', () => {
        const s = {kind: 'columns', series: [{name: 'Enfants'}], rows: [{label: 'Claire MAZAUD', s0: 9, living: '1'}, {label: 'Anne VIALLE', s0: 8, hidden: 'private'}, {label: 'Personne #12', s0: 7}, {label: 'Jean MAZAUD', s0: 5, pid: 4}, {label: 'Pierre DURAND', s0: 3}, {label: 'Louise LACOMBE', s0: 2}], o: {}};
        for (const len of ['short', 'long']) { const p = D.auto(s, {len}); assert.doesNotMatch(p, SECRET, p); assert.doesNotMatch(p, /Jean MAZAUD/, p); assert.match(p, /Pierre DURAND/); }
        const tl = {kind: 'timeline', rows: [{name: 'Claire MAZAUD', start: '1990', living: '1'}, {name: 'Jean MAZAUD', start: '1850', end: '1920'}], o: {}};
        assert.doesNotMatch(D.auto(tl, {len: 'long'}), /Claire|MAZAUD/, 'dessin de personnes : seulement les nombres');
        const svg = D.apply(R.svg(s, 600), s); assert.doesNotMatch(svg.match(/<desc[^>]*>[^<]*<\/desc>/)[0], SECRET);
        // une fiche de l'arbre (ref / link « person ») ou un nom que le dessin ne montre pas (vivant masqué par la sorte) : jamais cité
        const plan = {kind: 'dataplan', o: {}, rows: [{x: 20, y: 20, label: 'Julie MAZAUD', ref: 8, link: 'person', gen: 1}, {x: 40, y: 40, label: 'Sans lien'}]};
        for (const len of ['short', 'long']) assert.doesNotMatch(D.auto(plan, {len}), /Julie|\(8\)/, 'plan : ni le nom ni le numéro d’une fiche');
        if (R.KINDS.dataplan) assert.doesNotMatch(D.apply(R.svg(plan, 600), plan), /<desc[^>]*>[^<]*Julie/);
        const hid = {kind: 'columns', series: [{name: 'N'}], rows: [{label: 'Julie MAZAUD', s0: 8}, {label: 'Pierre DURAND', s0: 3}], o: {}};
        const ph = D.auto(hid, {shown: 'Personne vivante Pierre DURAND 8 3'}); assert.doesNotMatch(ph, /Julie/, ph);
        assert.doesNotMatch(D.apply(R.svg(hid, 600).replace(/Julie MAZAUD/g, 'Personne vivante'), hid), /<desc[^>]*>[^<]*Julie/, 'seulement ce que le dessin montre');
    });
    await t('♿ dans le dessin : <title>, <desc>, role="img" aria-labelledby ; ma phrase ; gardée telle quelle ; pas dans les exports ; sous le diagramme', () => {
        const svg = D.apply(R.svg(col1(), 600), col1()), m = svg.match(/^<svg[^>]*aria-labelledby="(\w+) (\w+)"[^>]*>/);
        assert.ok(m, 'aria-labelledby'); assert.match(svg, /^<svg[^>]*role="img"/); assert.ok(svg.includes(`<title id="${m[1]}">Naissances par mois</title><desc id="${m[2]}">Janvier arrive en tête (38), août en dernier (14).</desc>`));
        assert.equal((svg.match(/<desc/g) || []).length, (R.svg(col1(), 600).match(/<desc/g) || []).length || 1, 'une seule description en tête');
        const mine = col1({pp: {alt: 'Ma phrase à moi, sans chiffres.'}}); assert.match(D.apply(R.svg(mine, 600), mine), /<desc id="\w+">Ma phrase à moi, sans chiffres\.<\/desc>/);
        const fixed = col1({pp: {dsc: {fix: 'Phrase gardée.'}}}); assert.match(D.apply(R.svg(fixed, 600), fixed), />Phrase gardée\.<\/desc>/);
        const noExp = col1({pp: {desc: false}}); assert.doesNotMatch(D.apply(R.svg(noExp, 600), noExp, {exp: true}), /<desc|aria-labelledby/); assert.match(D.apply(R.svg(noExp, 600), noExp), /<desc/, 'dans l’app : toujours lue');
        const show = col1({pp: {dsc: {show: true}}}); assert.match(D.apply(R.svg(show, 600), show), /data-dgd-under="1"/); assert.doesNotMatch(D.apply(R.svg(show, 600), show, {exp: true}), /data-dgd-under/);
        const long = col1({pp: {dsc: {len: 'long'}}}); assert.equal(sentences(D.text(long)), 3);
        assert.match(D.paneHtml(col1()), /Afficher la phrase sous le diagramme[\s\S]*La mettre dans les exports[\s\S]*La recalculer quand les données changent[\s\S]*Courte \(une phrase\)[\s\S]*Détaillée \(3 phrases\)[\s\S]*✎ Réécrire moi-même[\s\S]*↻ Revenir à la phrase calculée/);
        assert.match(D.paneHtml(col1()), /✓ accessible aux malvoyants[\s\S]*✗ une phrase simple/);
    });
    await t('⤓ PNG : la phrase dans ses informations (iTXt « Description »), morceau valide (CRC)', () => {
        const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]);
        const out = D.pngWithText(png, 'Janvier arrive en tête (38).'); assert.equal(out.length > png.length, true);
        const dv = new DataView(out.buffer), len = dv.getUint32(33), type = String.fromCharCode(...out.slice(37, 41)); assert.equal(type, 'iTXt');
        const data = out.slice(41, 41 + len); assert.match(new TextDecoder().decode(data), /^Description\0\0\0\0\0Janvier arrive en tête \(38\)\.$/);
        let c = 0xffffffff; const tab = Array.from({length: 256}, (_, n) => { let x = n; for (let k = 0; k < 8; k++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1; return x >>> 0; });
        for (const b of out.slice(37, 41 + len)) c = tab[(c ^ b) & 0xff] ^ (c >>> 8); assert.equal(dv.getUint32(41 + len), (c ^ 0xffffffff) >>> 0, 'CRC');
        assert.deepEqual([...out.slice(-12)], [...png.slice(-12)], 'IEND reste au bout');
    });
    await t('📖 les actions d’une étape : tout montrer, mettre en avant (le reste en gris), zoomer, filtrer (série, mot), changer de diagramme', async () => {
        const base = col1();
        assert.deepEqual(J(S.stepSpec(base, {act: 'all'})), J(base));
        const hi = S.stepSpec(base, {act: 'hi', sel: ['janvier', 'février', 'mars']}); assert.equal(hi.rows.filter(r => r.color === '#c8ccd4').length, 9); assert.ok(hi.rows.slice(0, 3).every(r => r.color && r.color !== '#c8ccd4'));
        assert.notEqual(R.svg(hi, 600), R.svg(base, 600), 'le dessin change'); assert.match(R.svg(hi, 600), /#c8ccd4/);
        const hs = S.stepSpec(cols(), {act: 'hi', sel: ['MAZAUD']}); assert.equal(hs.series[0].color, '#c8ccd4'); assert.notEqual(hs.series[1].color, '#c8ccd4');
        assert.deepEqual(S.stepSpec(base, {act: 'zoom', from: 0, to: 2}).rows.map(r => r.label), ['janvier', 'février', 'mars']);
        const f = S.stepSpec(cols(), {act: 'filter', ser: '1'}); assert.equal(f.series.length, 1); assert.equal(f.series[0].name, 'MAZAUD'); assert.equal(f.rows[2].s0, 12); assert.equal(f.rows[2].s1, undefined);
        assert.deepEqual(S.stepSpec(base, {act: 'filter', q: 'MARS'}).rows.map(r => r.label), ['mars']);
        assert.deepEqual(J(S.stepSpec(base, {act: 'swap', dg: 4})), J(base));
        assert.equal(J(base).rows[0].color, undefined, 'le diagramme d’origine n’est pas touché');
        ext.diagramsInternals = {resolveLive: async s => J(s), drawSpec: s => R.svg(s, 600)};
        const [dim] = await S.renderSteps(() => ({...cols(), story: {steps: [{act: 'hi', sel: ['janvier', 'février', 'mars']}]}}), {share: false}); delete ext.diagramsInternals;
        assert.equal((dim.match(/opacity="\.22"/g) || []).length, 18, 'plusieurs séries : les 9 autres mois pâlis (× 2 séries)');
        assert.equal(S.stepsOf({story: {steps: Array.from({length: 60}, () => ({}))}}).length, 40, '40 étapes au plus');
    });
    await t('📖 page HTML à part : sans aucun script, un dessin par étape, rien d’extérieur, données « pour partager » (sans les vivants)', async () => {
        const calls = [];
        const living = {label: 'Claire MAZAUD', s0: 99, living: '1'};
        ext.diagramsInternals = {resolveLive: async (s, ro = {}) => { calls.push(!!ro.share); const c = J(s); if (!ro.share) c.rows.push(living); return c; },
            drawSpec: (s, x) => D.apply(R.svg(s, 600), s, x), get: async id => (id === 7 ? {id: 7, kind: 'pie', name: 'Noms', spec: J(pie)} : null), specOf: d => ({...J(d.spec), kind: d.kind})};
        const spec = {...col1(), story: {steps: [{title: 'Les naissances de la famille', text: '312 naissances, de 1690 à 1910.', act: 'all'}, {title: 'L’hiver', text: 'Janvier, février, mars.', act: 'hi', sel: ['janvier', 'février', 'mars']},
            {title: 'Les noms', text: 'Changer de diagramme.', act: 'swap', dg: 7}], o: {pos: 'right', speed: 'slow'}}};
        const html = await S.exportHtml('Naissances', () => spec, {download: false});
        assert.doesNotMatch(html, /<script|\bon[a-z]+=|javascript:/i, 'sans script'); assert.equal((html.match(/<svg/g) || []).length, 3, 'un dessin par étape');
        assert.match(html, /Les naissances de la famille[\s\S]*L’hiver[\s\S]*Les noms/); assert.match(html, /MAZAUD est la plus grande part/, 'le 3e : un autre diagramme');
        assert.ok(calls.length && calls.every(Boolean), 'toujours relu « pour partager » : ' + calls); assert.doesNotMatch(html, /Claire MAZAUD/);
        assert.doesNotMatch(html, /(src|href)="https?:/i, 'rien d’extérieur'); assert.match(html, /position:sticky/); assert.match(html, /prefers-reduced-motion/); assert.match(html, /aria-labelledby/);
        assert.doesNotMatch(K.clean('<svg><script>alert(1)</script><rect onload="x()"/><image href="https://ex.fr/a.png"/><a href="javascript:x"/></svg>'), /script|onload|https:|javascript/);
        delete ext.diagramsInternals;
    });
    await t('📖 lecture en kiosque et page : le kit commun (Carte-récit) sert aussi les cartes à dessiner', () => {
        const v2b = src('assets/js/heritage-carte-libre-v2b.js'); assert.match(v2b, /SK\(\)\.play\(/); assert.match(v2b, /SK\(\)\.pageHtml\(/);
        assert.doesNotMatch(v2b, /new IntersectionObserver/, 'la lecture n’est plus copiée dans la Carte-récit');
    });
};

/* ═════ 2. Le code ═════ */
const codeChecks = async () => {
    await t('le code : chargé par index.php (?v=), traduit, ni confirm / prompt / alert, rien d’envoyé ailleurs', () => {
        for (const f of ['heritage-diagram-recit.js', 'heritage-diagram-description.js']) {
            assert.match(idx, new RegExp(f.replace(/\./g, '\\.') + '\\?v=\\d+')); const js = src('assets/js/' + f);
            assert.doesNotMatch(js, /\bconfirm\(|\bprompt\(|\balert\(|fetch\(\s*['"`]https?:|XMLHttpRequest|sendBeacon/);
            assert.doesNotMatch(js, /type="color"[^`]*data-dgr/, 'couleurs : UI.colorField');
        }
        const tsv = src('assets/i18n/src/recit-description.tsv'); assert.match(tsv.split('\n')[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl$/);
        const en = JSON.parse(src('assets/i18n/en.json')); for (const k of ['Faire un récit défilant', 'Réécrire moi-même', 'Revenir à la phrase calculée', 'Lire en plein écran', 'Page HTML à part', '{a} arrive en tête ({va}), {b} en dernier ({vb}).']) assert.ok(en[k], 'en : ' + k);
        assert.match(src('assets/js/app-diagrammes-onglet.js'), /diagramRecit\?\.menuItems/, '⋯ d’un diagramme');
        assert.match(src('assets/js/heritage-diagrams.js'), /data-dg-story/); assert.match(src('assets/js/heritage-diagrams.js'), /drawSpec\(shared, \{exp: true\}\)/);
    });
};

/* ═════ 3. Navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','LACOMBE','female','deceased',0,0],[3,'Pierre','DURAND','male','deceased',0,0],[4,'Louise','VALOMBRE','female','deceased',0,0],
  [20,'Claire','MAZAUD','female','living',0,0],[22,'Anne','VIALLE','female','living',0,1]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : navigateur sauté'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-recit-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    let proc = null;
    try {
        const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext(opts), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [];
                p.on('pageerror', e => errors.push(String(e.message).slice(0, 300)));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text().slice(0, 300)); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramRecit && window.LCNDA_EXT?.diagramDescribe && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramsInternals, null, {timeout: 40000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'pas de défilement de côté');
                const id = await p.evaluate(async ([M, ALL, MAZ]) => { const spec = {series: [{name: 'Famille'}, {name: 'MAZAUD'}], rows: M.map((label, i) => ({label, s0: ALL[i], s1: MAZ[i]})), o: {title: 'Naissances par mois'}};
                    const r = await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name: 'Naissances par mois', kind: 'columns', spec}}); await window.LCNDA_EXT.diagramsInternals.list(true); return Number(r.result?.id || r.id); }, [M, ALL, MAZ]);
                await t(`♿ la phrase dans l’aperçu de l’éditeur : title, desc, aria-labelledby (${label})`, async () => {
                    await closeAll(p); await p.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), id);
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg[aria-labelledby]', {timeout: 30000});
                    const a = await p.$eval('[data-dg-preview] svg', s => { const [t1, d1] = s.getAttribute('aria-labelledby').split(' '); return {t: document.getElementById(t1)?.textContent, d: document.getElementById(d1)?.textContent, role: s.getAttribute('role')}; });
                    assert.equal(a.t, 'Naissances par mois'); assert.equal(a.d, 'Janvier arrive en tête (45), août en dernier (16).'); assert.equal(a.role, 'img'); await noSide();
                });
                await t(`♿ ⚙️ Personnaliser → ♿ : sous le diagramme, ✎ réécrire, ↻ revenir (avec ↶ Annuler) (${label})`, async () => {
                    await p.click('[data-dg-tab="perso"]'); await p.waitForSelector('[data-dgp-xsec="pp-a11y"]', {state: 'attached'});
                    await p.$eval('[data-dgp-xsec="pp-a11y"]', d => { d.open = true; d.scrollIntoView(); }); await p.waitForSelector('[data-dgd-pane]');
                    await p.check('[data-dgd-k="show"]'); await p.waitForSelector('[data-dg-preview] .dgd-under', {timeout: 10000});
                    assert.match(await p.textContent('[data-dg-preview] .dgd-under'), /Janvier arrive en tête/);
                    await p.check('[data-dgd-len][value="long"]'); await p.waitForFunction(() => /rassemblent/.test(document.querySelector('[data-dg-preview] svg desc')?.textContent || ''));
                    await p.click('[data-dgd-rewrite]'); await p.fill('[data-dgd-text]', 'Ma phrase : l’hiver est la saison des naissances.'); await p.click('[data-dgd-keep]');
                    await p.waitForFunction(() => /Ma phrase : l’hiver/.test(document.querySelector('[data-dg-preview] svg desc')?.textContent || ''));
                    await p.waitForSelector('[data-dgd-pane] [data-dgd-reset]:not([disabled])'); await p.click('[data-dgd-reset]');
                    await p.waitForFunction(() => /rassemblent/.test(document.querySelector('[data-dg-preview] svg desc')?.textContent || ''));
                    assert.equal(await p.evaluate(() => !!document.querySelector('#toast-region, .toast-region, [class*=toast]')), true, '↶ Annuler proposé');
                    await noSide(); await shot(p, `description-${tag}`);
                });
                await t(`📖 « 📖 Récit défilant » dans l’éditeur : trois étapes, le défilement change le dessin, plein écran (${label})`, async () => {
                    await p.click('dialog.h-dg-dlg[open] [data-dg-story]'); await p.waitForSelector('dialog.dgr-dlg[open]');
                    for (let i = 0; i < 3; i++) { await p.click('[data-dgr-add]'); await p.waitForSelector(`.dgr-step[data-i="${i}"]`); }
                    await p.fill('.dgr-step[data-i="0"] [data-dgr-f="title"]', 'Les naissances de la famille'); await p.fill('.dgr-step[data-i="0"] [data-dgr-f="text"]', '312 naissances, de 1690 à 1910.');
                    await p.fill('.dgr-step[data-i="1"] [data-dgr-f="title"]', 'L’hiver, saison des naissances'); await p.selectOption('.dgr-step[data-i="1"] [data-dgr-f="act"]', 'hi');
                    await p.waitForSelector('[data-dgr-sel="1"]'); for (const m of ['janvier', 'février', 'mars']) await p.check(`[data-dgr-sel="1"][value="${m}"]`);
                    await p.fill('.dgr-step[data-i="2"] [data-dgr-f="title"]', 'Seulement les MAZAUD'); await p.selectOption('.dgr-step[data-i="2"] [data-dgr-f="act"]', 'filter');
                    await p.waitForSelector('.dgr-step[data-i="2"] [data-dgr-f="ser"]'); await p.selectOption('.dgr-step[data-i="2"] [data-dgr-f="ser"]', '1');
                    await p.waitForTimeout(700);
                    assert.equal(await p.evaluate(() => (document.querySelector('dialog.h-dg-dlg[open]')._spec().story?.steps || []).length), 3, 'gardé dans le diagramme (spec.story)');
                    await p.waitForSelector('.dgr-scroll .st-step[data-i="2"]');
                    const svgAt = async i => { await p.$eval(`.dgr-scroll .st-step[data-i="${i}"]`, e => e.scrollIntoView({block: 'center'}));
                        await p.waitForFunction(i => document.querySelector('.dgr-scroll .st-step.is-on')?.dataset.i === String(i), i, {timeout: 8000}); await p.waitForTimeout(700); return p.$eval('.dgr-scroll [data-st-svg]', e => e.innerHTML); };
                    const s0 = await svgAt(0), s1 = await svgAt(1), s2 = await svgAt(2);
                    assert.ok(s0.includes('<svg') && !/#c8ccd4/i.test(s0), 'étape 1 : tout'); assert.match(s1, /#c8ccd4|opacity="\.22"/i, 'étape 2 : le reste en gris ou pâli'); assert.equal((s1.match(/opacity="\.22"/g) || []).length, 18, 'étape 2 : 9 mois × 2 séries pâlis');
                    assert.notEqual(s2, s1); assert.match(s2, /MAZAUD/); assert.equal(/>Famille</.test(s2), false, 'étape 3 : seulement MAZAUD');
                    await noSide(); await shot(p, `recit-editeur-${tag}`);
                    await p.click('[data-dgr-play]'); await p.waitForSelector('dialog.st-play[open] [data-st-svg] svg', {timeout: 15000});
                    assert.match(await p.textContent('dialog.st-play[open]'), /Seulement les MAZAUD/); await p.keyboard.press('ArrowRight'); await p.waitForFunction(() => /2 \//.test(document.querySelector('dialog.st-play[open] [data-st-pos]')?.textContent || ''));
                    await noSide(); await shot(p, `recit-plein-ecran-${tag}`);
                    await p.evaluate(() => document.querySelector('dialog.st-play[open]').close());
                    await p.click('.dgr-step[data-i="1"] [data-dgr-rm]'); await p.waitForFunction(() => document.querySelectorAll('.dgr-step').length === 2);
                    await p.evaluate(() => [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent))?.click()); // le bouton « ↶ Annuler » (pas le 🕘 historique)
                    await p.waitForFunction(() => document.querySelectorAll('.dgr-step').length === 3, null, {timeout: 5000});
                });
                await t(`📖 ⤓ page HTML à part : sans script, un dessin par étape, sans personne vivante ; ⚙️ réglages avancés ; 📐 atelier (${label})`, async () => {
                    const r = await p.evaluate(async () => { const I = window.LCNDA_EXT.diagramsInternals, r0 = I.resolveLive, seen = []; I.resolveLive = (s, ro = {}) => { seen.push(!!ro.share); return r0(s, ro); };
                        try { const dlg = document.querySelector('dialog.h-dg-dlg[open]'); const html = await window.LCNDA_EXT.diagramRecit.exportHtml('Naissances', () => dlg._spec(), {download: false}); return {html, seen}; } finally { I.resolveLive = r0; } });
                    assert.doesNotMatch(r.html, /<script/i); assert.equal((r.html.match(/<svg/g) || []).length, 3); assert.ok(r.seen.length && r.seen.every(Boolean), 'données « pour partager »'); assert.doesNotMatch(r.html, SECRET);
                    await p.click('.dgr-adv summary'); await p.waitForSelector('[data-dgr-o="pos"]'); assert.ok(await p.$('.dgr-adv .ui-color, .dgr-adv .dgr-colf'), 'couleurs : UI.colorField');
                    assert.match(await p.textContent('.dgr-adv'), /✓ par-dessus : le diagramme en grand · ✗ cache une partie du dessin/);
                    await p.selectOption('[data-dgr-o="pos"]', 'over'); await p.waitForSelector('.dgr-scroll.st-pos-over'); await noSide();
                    assert.ok(await p.$('[data-dgr-layout]'), '📐 Améliorer dans l’atelier de mise en page');
                    await shot(p, `recit-reglages-${tag}`); await closeAll(p);
                });
                await t(`📖 ⋯ d’un diagramme enregistré : « Faire un récit défilant », enregistré sur le serveur (${label})`, async () => {
                    const items = await p.evaluate(async id => { const d = await window.LCNDA_EXT.diagramsInternals.get(id); return window.LCNDA_EXT.diagramRecit.menuItems(d).map(x => x.label); }, id);
                    assert.deepEqual(items, ['Faire un récit défilant']);
                    await p.evaluate(id => window.LCNDA_EXT.diagramRecit.openFor(id), id); await p.waitForSelector('dialog.dgr-dlg[open] [data-dgr-add]');
                    await p.click('[data-dgr-add]'); await p.fill('.dgr-step[data-i="0"] [data-dgr-f="title"]', 'Les naissances de la famille'); await p.click('[data-dgr-add]'); await p.selectOption('.dgr-step[data-i="1"] [data-dgr-f="act"]', 'zoom');
                    await p.click('[data-dgr-close]'); await p.waitForTimeout(400);
                    const n = await p.evaluate(async id => ((await window.LCNDA_APP.api('diagrams')).diagrams.find(d => d.id === id)?.spec?.story?.steps || []).length, id); assert.equal(n, 2, 'gardé avec le diagramme');
                });
                await t(`📖 mode consultation : le récit se lit, rien ne se modifie (${label})`, async () => {
                    await p.evaluate(() => document.body.classList.add('is-kiosk'));
                    const items = await p.evaluate(async id => { await window.LCNDA_EXT.diagramsInternals.list(true); const d = await window.LCNDA_EXT.diagramsInternals.get(id); return window.LCNDA_EXT.diagramRecit.menuItems(d).map(x => x.label); }, id);
                    assert.deepEqual(items, ['Lire le récit défilant']);
                    await p.evaluate(id => window.LCNDA_EXT.diagramRecit.openFor(id), id); await p.waitForSelector('dialog.dgr-dlg.is-ro[open] .dgr-scroll .st-step');
                    const ro = await p.evaluate(() => ({add: !!document.querySelector('dialog.dgr-dlg[open] [data-dgr-add]'), edit: !!document.querySelector('dialog.dgr-dlg[open] textarea, dialog.dgr-dlg[open] .dgr-edit'), layout: !!document.querySelector('dialog.dgr-dlg[open] [data-dgr-layout]'), play: !!document.querySelector('dialog.dgr-dlg[open] [data-dgr-play]')}));
                    assert.deepEqual(ro, {add: false, edit: false, layout: false, play: true});
                    await noSide(); await shot(p, `recit-consultation-${tag}`);
                    await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeAll(p);
                });
                await t(`aucune erreur dans la console (${label})`, () => { assert.deepEqual(errors, []); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { if (proc) proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox(); await codeChecks();
    if (!process.env.RD_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Récit défilant et phrase qui décrit : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
