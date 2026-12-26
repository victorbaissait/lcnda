'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧨 Audit « Créer et partager » : failles, injections et un utilisateur qui fait n'importe quoi.
 *     node tests/test-audit-creer.js        (NO_BROWSER=1 : seulement la partie Node)
 * Zone : 📦 Pousse-cartons → 🛠 Atelier de niveaux (codes, fichiers « niveaux », QR) ; Ω caractères spéciaux (familles à soi, partage) ;
 *        🌐 Mon site web (📈 diagrammes Mermaid / Vega-Lite / Graphviz, aperçu isolé, chemins des fichiers) ; 📣 Préparer une annonce.
 *  1. Node : codes et fichiers piégés (__proto__, constructor, tailles folles, solution géante, balises, contrôle forgé), familles de
 *     signes piégées (balises, javascript:, on…=, inversion de sens d'écriture ‮, __proto__), regex de repérage de l'annonce sans ReDoS.
 *  2. Serveur : injections SQL (guillemets, ' OR 1=1 --, % et _, ids en tableau ou en texte), écriture par GET refusée, POST sans jeton
 *     refusé, la base ne change pas ; l'annonce ne laisse jamais passer une fiche confidentielle ; consultation en lecture seule.
 *  3. Navigateur : diagrammes piégés (%%{init}%%, click … call, javascript:, <img onerror>, foreignObject, Vega href / expressions,
 *     Graphviz URL / href) → aucun script, aucun lien dangereux ; l'aperçu du site reste isolé (sandbox sans allow-same-origin) ;
 *     l'atelier de niveaux maltraité (noms piégés, emoji, RTL, texte énorme, ↶ ↷ en boucle, double-clics, tailles folles, import de codes
 *     et fichiers piégés, mémoire du navigateur abîmée) ; les familles de signes importées piégées ; 390 px et thème sombre.
 *     Partout : aucune erreur JavaScript, aucune requête hors de 127.0.0.1, aucune fenêtre alert / confirm / prompt, rien de cassé ensuite.
 * Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const vm = require('node:vm');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0, count = 0;
async function t(name, fn) { try { await fn(); count++; console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n    ')); } }

/* ═════ 1. Node ═════ */
const M = require('../assets/js/app-jeu-atelier-niveaux-moteur.js');
const E = M.engines();
const P1d = ['#######', '#     #', '#   . #', '#     #', '#######'].join(''), P1o = ['       ', '       ', '  @$   ', '       ', '       '].join('');
const BASE = {v: 1, p: 1, w: 7, h: 5, t: M.rle(P1d), o: M.rle(P1o), n: 'Le grenier de VALOMBRE', a: 1, s: 'r'};
/** un code fabriqué à la main, avec un contrôle juste (le contenu est alors vérifié pour lui-même) */
const forge = (head, J) => { const data = Buffer.from(typeof J === 'string' ? J : JSON.stringify(J)).toString('base64url'); return `${head}-${data}-${M.hash(head + data).slice(-4)}`; };

function glyphes() {
    const store = {};
    const sb = {console, setTimeout, clearTimeout, URL, Blob: class {}, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'), escape, unescape,
        localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }},
        document: {body: {classList: {contains: () => false}}, documentElement: {classList: {contains: () => false}}}, CustomEvent: class { constructor(n) { this.type = n; } }};
    sb.window = sb; sb.dispatchEvent = () => {};
    vm.createContext(sb);
    vm.runInContext(read('assets/js/heritage-alphabets-data.js'), sb);
    vm.runInContext(read('assets/js/app-glyphes.js'), sb);
    return {G: sb.LCNDA_GLYPHES, store};
}
function annonceCore() {
    const w = {LCNDA_EXT: {}, LCNDA_I18N: null};
    const doc = {body: {classList: {contains: () => false}}, documentElement: {lang: 'fr'}, addEventListener() {}};
    const sb = {window: w, document: doc, console, setTimeout, clearTimeout, URL, Blob: class {}, Image: class {}, navigator: {}, TextEncoder, TextDecoder};
    Object.assign(w, sb); w.LCNDA_NOMS_DATES = sb.LCNDA_NOMS_DATES = require('../assets/js/app-noms-dates.js'); /* le retrait des noms est celui de toute l'app */ vm.createContext(sb); vm.runInContext(read('assets/js/heritage-annonce.js'), sb);
    return w.LCNDA_EXT.annonce.core;
}

async function nodePart() {
    console.log('🧨 Audit « Créer et partager » · Node');
    await t('niveaux : un code fabriqué à la main avec __proto__ / constructor ne pollue rien et les réglages inconnus sont refusés', async () => {
        assert.equal(M.decode(forge('PC1-7x5', BASE), E).ok, true, 'le code de base est bon');
        const raw = JSON.stringify(BASE).replace(/^\{/, '{"__proto__":{"pollue":1},"constructor":{"prototype":{"pollue":2}},');
        const r = M.decode(forge('PC1-7x5', raw), E);
        assert.equal(({}).pollue, undefined, 'Object.prototype intact'); assert.equal(r.ok, true);
        assert.equal(Object.getPrototypeOf(r.level), Object.prototype); assert.equal(r.level.pollue, undefined);
        const r2 = M.decode(forge('PC2-7x5', {...BASE, p: 2, x: JSON.parse('{"__proto__":{"pu":1}}')}), E);
        assert.equal(r2.ok, false); assert.match(r2.err, /réglage inconnu/);
        const r3 = M.decode(forge('PC2-7x5', {...BASE, p: 2, x: {constructor: 1}}), E);
        assert.equal(r3.ok, false); assert.match(r3.err, /réglage inconnu/);
    });
    await t('niveaux : tailles folles (10000 × 10000, 0, négatif), solution géante, contrôle abîmé, code énorme → refusés vite avec un message clair', async () => {
        const t0 = Date.now();
        const cases = [
            [forge('PC1-99x99', {...BASE, w: 99, h: 99}), /Taille de niveau impossible/],
            [forge('PC1-10x10', {...BASE, w: 10000, h: 10000}), /abîmé/],
            [forge('PC1-7x5', {...BASE, w: -7}), /abîmé/],
            [forge('PC1-7x5', {...BASE, s: '9999r9999l9999r9999l'}), /trop long/],
            [forge('PC1-7x5', {...BASE, s: 'r'.repeat(7000)}), /trop long|pas été vérifié/],
            [forge('PC1-7x5', {...BASE, t: '!z#'.repeat(5000)}), /trop long|abîmé/],
            [forge('PC1-7x5', '[1,2,3]'), /abîmé/],
            [forge('PC1-7x5', 'null'), /abîmé/],
            [forge('PC1-7x5', '{"v":1'), /abîmé/],
            ['PC1-7x5-' + 'A'.repeat(200000) + '-abcd', /trop long/],
            ['PC1-7x5-<script>alert(1)</script>-abcd', /pas un code/],
            ["PC1-7x5-' OR 1=1 --", /pas un code/],
            [{toString: () => { throw new Error('piège'); }}, null],
        ];
        for (const [c, re] of cases) {
            let r; try { r = M.decode(c, E); } catch (e) { r = {ok: false, err: 'EXCEPTION ' + e.message}; }
            assert.equal(r.ok, false, String(typeof c === 'string' ? c.slice(0, 40) : 'objet'));
            if (re) assert.match(r.err, re, String(typeof c === 'string' ? c.slice(0, 40) : 'objet'));
        }
        assert.ok(Date.now() - t0 < 3000, `trop lent : ${Date.now() - t0} ms`);
    });
    await t('niveaux : un nom avec balises, guillemets, emoji, RTL : gardé comme texte, sans < ni >, ni caractère de contrôle, 60 signes au plus', async () => {
        const n = '<img src=x onerror=alert(1)>"\'\u0000\u0007👪 ‮DURAND ' + 'x'.repeat(200);
        const r = M.decode(forge('PC1-7x5', {...BASE, n: n.slice(0, 110)}), E); assert.equal(r.ok, true);
        assert.doesNotMatch(r.level.name, /[<>\u0000-\u001f]/); assert.ok(r.level.name.length <= 60); assert.match(r.level.name, /👪/); assert.doesNotMatch(r.level.name, /[\u202A-\u202E\u2066-\u2069]/, 'pas d’inversion du sens d’écriture');
        assert.equal(M.decode(forge('PC1-7x5', {...BASE, n: 'x'.repeat(500)}), E).ok, false, 'nom trop long : refusé');
        assert.equal(M.decode(forge('PC1-7x5', {...BASE, n: {toString: 1}}), E).ok, false, 'nom qui n’est pas du texte');
    });
    await t('fichier « niveaux » : énorme, 501 niveaux, __proto__, entrées absurdes → refusé ou trié, jamais d’exception', async () => {
        const good = forge('PC1-7x5', BASE);
        assert.equal(M.readFile('x'.repeat(5 * 1024 * 1024)).ok, false);
        assert.match(M.readFile(JSON.stringify({format: 'lcnda-niveaux', v: 1, levels: Array(501).fill({code: good})})).err, /500 niveaux/);
        for (const bad of ['', 'null', '[]', '{"format":"lcnda-niveaux"}', '{"format":"lcnda-niveaux","v":1,"levels":{"length":3}}', '\uFEFF{"format":"lcnda-niveaux","v":2,"levels":[]}', 42, null, undefined]) {
            let r; try { r = M.readFile(bad, E); } catch (e) { r = {ok: 'EXCEPTION ' + e.message}; } assert.equal(r.ok, false, String(bad).slice(0, 30));
        }
        const txt = `{"__proto__":{"pollue":1},"format":"lcnda-niveaux","v":1,"levels":[{"code":1},null,"x",[],{"code":"${good}","recs":[{"who":"<b>LACOMBE</b>","v":3},{"who":{},"v":1},{"who":"x","v":-1},{"who":"y","v":1e12},"z",{"__proto__":{"v":5},"who":"w"}]},{"code":"${good}","__proto__":{"code":"x"}}]}`;
        const r = M.readFile(txt, E);
        assert.equal(({}).pollue, undefined); assert.equal(r.ok, true); assert.equal(r.levels.length, 2); assert.equal(r.refused.length, 4);
        assert.deepEqual(JSON.parse(JSON.stringify(r.levels[0].recs)), [{who: 'bLACOMBE/b', v: 3}]);
    });
    await t('Ω familles de signes : import piégé refusé (balises, javascript:, on…=, __proto__, constructor, ‮ dans le nom, énorme)', async () => {
        const {G, store} = glyphes();
        const P = s => { try { return G.parseShared(s); } catch (e) { return {err: e.message}; } };
        const fam = o => JSON.stringify({lcnda: 'glyphes', v: 1, name: 'Signes VALOMBRE', items: ['é', '†'], ...o});
        assert.deepEqual(JSON.parse(JSON.stringify(P(fam({})))), {name: 'Signes VALOMBRE', items: ['é', '†']});
        const bad = [
            fam({name: '<img src=x onerror=alert(1)>'}), fam({items: ['<svg onload=alert(1)>']}), fam({items: ['javascript:alert(1)']}), fam({items: ['" onmouseover=alert(1) x="']}),
            fam({items: ['data:text/html,x']}), fam({name: 'a\u0000b'}), fam({name: ['x']}), fam({items: 'é'}), fam({items: []}), fam({items: Array(2000).fill('é')}),
            fam({name: '\u202EDURAND'}), fam({name: 'MAZAUD\u2066x'}),
            '{"lcnda":"glyphes","v":1,"name":"a","items":["é"],"__proto__":{"pollue":1}}', '{"lcnda":"glyphes","v":1,"name":"a","items":["é"],"constructor":{"prototype":{"pollue":1}}}',
            'LCNDA-GLYPHES-1:%%%', 'LCNDA-GLYPHES-1:' + Buffer.from('{"lcnda":"glyphes"').toString('base64'), 'x'.repeat(10 * 1024 * 1024), '{"lcnda":"glyphes","v":2,"name":"a","items":["é"]}',
        ];
        for (const s of bad) { const r = P(s); assert.ok(r.err, `accepté à tort : ${String(s).slice(0, 80)}`); assert.ok(r.err.length < 200 && !/undefined|\[object/.test(r.err), r.err); }
        assert.equal(({}).pollue, undefined);
        // la mémoire du navigateur abîmée (ou trafiquée) : nettoyée à la lecture
        store['genealogie-glyphes'] = JSON.stringify({mine: [{name: {x: 1}, items: 'x'}, {name: '<b>\u202ELACOMBE', items: ["'onx=1", 'é', 7, null]}, 'z', null], rec: [1, null, 'é', '<i>'], mode: {}, fam: ['x']});
        const p = JSON.parse(JSON.stringify(G.prefs()));
        assert.deepEqual(p.rec, ['é']); assert.equal(p.mode, 'simple'); assert.equal(p.mine.length, 1); assert.doesNotMatch(p.mine[0].name, /[<>\u202E]/); assert.deepEqual(p.mine[0].items, ['é']);
        store['genealogie-glyphes'] = '{pas du json'; assert.equal(G.prefs().mode, 'simple');
    });
    await t('📣 annonce (sans écran) : repérage sans ReDoS sur un texte énorme ; les noms confidentiels remplacés même avec regex, guillemets, accents', async () => {
        const C = annonceCore();
        let t0 = Date.now(); C.scan('1, rue ' + 'a'.repeat(200000) + '\n' + '0'.repeat(100000) + ' ' + 'x@'.repeat(50000) + '.'.repeat(50000)); assert.ok(Date.now() - t0 < 2000, `repérage trop lent : ${Date.now() - t0} ms`);
        t0 = Date.now(); C.scan('12345 ' + 'A'.repeat(1) + "a' -".repeat(40000) + '!'); assert.ok(Date.now() - t0 < 2000, `repérage (code postal) trop lent : ${Date.now() - t0} ms`);
        const conf = [{first: 'Paul', last: 'MAZAUD', confidential: true}, {first: 'J.(a)+*', last: 'DU[RAND', confidential: true}];
        const v = C.view({title: 'Paul MAZAUD', text: 'mazaud paul, et J.(a)+* DU[RAND, et Paul-Henri MAZAUD', known: [{t: 'Paul  MAZAUD', on: true}], sought: [], reply: 'MAZAUD Paul'}, conf);
        assert.doesNotMatch(JSON.stringify(v), /MAZAUD|DU\[RAND/i, JSON.stringify(v));
    });
    await t('aucune requête vers l’extérieur et aucun alert / confirm / prompt dans les fichiers de la zone', async () => {
        for (const f of ['assets/js/app-jeu-atelier-niveaux.js', 'assets/js/app-jeu-atelier-niveaux-moteur.js', 'assets/js/app-jeu-atelier-niveaux-calcul.js', 'assets/js/app-glyphes.js', 'assets/js/heritage-annonce.js', 'assets/js/heritage-site-web-diagramme.js', 'assets/js/heritage-site-web-cm.js']) {
            const s = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
            assert.doesNotMatch(s, /(^|[^.\w])(alert|confirm|prompt)\s*\(/m, f); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:/, f);
        }
        for (const f of ['lib/annonces.php']) assert.doesNotMatch(read(f), /(?<!->)\b(exec|shell_exec|system|passthru|proc_open|popen)\s*\(|curl_init|file_get_contents\(\s*['"]https?:/, f);
    });
}

/* ═════ 2 et 3. Serveur et navigateur ═════ */
async function browserPart() {
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-creer-'));
    const dir = path.join(tmp, 'data'), mediaDir = path.join(dir, 'media'); fs.mkdirSync(mediaDir, {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$per = function ($f, $l, $living, $priv, $by) use ($pdo, $tag) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,'female',?,?)")->execute([$f, $l, $living, $priv]); $id = (int) $pdo->lastInsertId();
    if ($by) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)")->execute([$id, $tag('BIRT'), (string) $by, $by]); } return $id; };
$jeanne = $per('Jeanne', 'LACOMBE', 'deceased', 0, 1850); $lucie = $per('Lucie', 'DURAND', 'living', 0, 1955); $paul = $per('Paul', 'MAZAUD', 'deceased', 1, 1880); $per('Élodie', 'VALOMBRE', 'deceased', 1, 1870);
$per('Marie', 'LACOMBE', 'deceased', 0, 1862); $per('Pierre', 'DURAND', 'deceased', 0, 1871);
$pdo->prepare("INSERT INTO investigations(person_id, title, question, known_facts) VALUES(?,?,?,?)")->execute([$jeanne, 'Les parents de Jeanne LACOMBE', 'Qui sont les parents de Jeanne LACOMBE ?', "Paul MAZAUD était son parrain\nÉlodie VALOMBRE sa marraine"]);
echo json_encode(['inv' => (int) $pdo->lastInsertId(), 'lucie' => $lucie, 'paul' => $paul]);`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const seed = JSON.parse(r.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const dbFile = path.join(dir, 'genealogy.sqlite');
    const count = sql => { const q = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p = new PDO('sqlite:' . getenv('DBF')); echo json_encode($p->query(${JSON.stringify(sql)})->fetchAll(PDO::FETCH_NUM));`], {encoding: 'utf8', env: {...env, DBF: dbFile}}); return JSON.parse(q.stdout || 'null'); };
    let browser = null;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        console.log('🧨 Audit « Créer et partager » · serveur');
        const get = async q => { const res = await fetch(base + 'api.php?' + (typeof q === 'string' ? q : new URLSearchParams(q))); let j = null; try { j = await res.json(); } catch (_) {} return {status: res.status, j}; };
        await get({action: 'annonce', op: 'list', scope: 'inv', ref: seed.inv}); // la table se prépare
        await t('injections SQL et ids absurdes dans les lectures de l’annonce : refus propre (4xx), jamais une erreur 500 ni une fuite', async () => {
            const qs = [`action=annonce&op=list&scope=inv&ref=${seed.inv}%20OR%201=1`, "action=annonce&op=list&scope=inv&ref=1'%20OR%20'1'='1", 'action=annonce&op=list&scope=inv&ref[]=1',
                "action=annonce&op=list&scope=inv'--&ref=1", 'action=annonce&op=list&scope[]=inv&ref=1', 'action=annonce&op=prefill&scope=inv&ref=-1', 'action=annonce&op=prefill&scope=inv&ref=99999999999999999999',
                'action=annonce&op=%00list&scope=inv&ref=1', 'action=annonce&op=__proto__&scope=inv&ref=1', 'action=annonce&op=list&scope=ep&ref=1'];
            for (const q of qs) { const {status, j} = await get(q); assert.ok(status < 500, `${q} → ${status}`); assert.ok(!j || !JSON.stringify(j).includes('SQLSTATE'), q); if (status === 200) assert.deepEqual(j.annonces, [], q); }
        });
        await t('écriture par GET refusée ; POST sans jeton refusé ; la base ne change pas', async () => {
            const before = crypto.createHash('sha1').update(fs.readFileSync(dbFile)).digest('hex');
            for (const q of [`action=annonce_write&op=save&scope=inv&ref=${seed.inv}&draft[title]=x`, `action=annonce&op=save&scope=inv&ref=${seed.inv}`, `action=annonce&op=delete&id=1`, 'action=save_website&name=x', 'action=delete_website&id=1']) {
                const {j} = await get(q); assert.ok(!j || !j.annonce, q);
            }
            const res = await fetch(base + 'api.php?action=annonce_write', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({op: 'save', scope: 'inv', ref: seed.inv, draft: {title: 'CSRF'}})});
            assert.ok(res.status >= 400, `POST sans jeton : ${res.status}`);
            assert.equal(crypto.createHash('sha1').update(fs.readFileSync(dbFile)).digest('hex'), before, 'la base a changé');
            { const n = count('SELECT COUNT(*) FROM annonces'); assert.ok(n === null || n[0][0] === 0, 'aucune annonce écrite (la table elle-même ne naît qu’au premier enregistrement)'); }
        });
        if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); return; }
        console.log('🧨 Audit « Créer et partager » · navigateur');
        browser = await pw.chromium.launch();
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], {origin: base});
        const outside = [];
        await ctx.route('**/*', rt => { const u = rt.request().url(); if (u.startsWith(base) || /^(data|blob|about):/.test(u)) return rt.continue(); outside.push(u); return rt.abort(); });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage(), errors = [], dialogs = [];
        page.on('pageerror', e => { errors.push('pageerror ' + e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')); if (process.env.DEBUG) console.log('    [pageerror] ' + e.stack); });
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|favicon|Content Security Policy|Refused to/.test(m.text())) errors.push('console ' + m.text()); });
        page.on('dialog', d => { dialogs.push(d.type() + ' ' + d.message()); d.dismiss().catch(() => {}); });
        const J = (fn, arg) => page.evaluate(fn, arg);
        const post = (action, body) => J(async ([a, b]) => { try { return {ok: true, r: await window.LCNDA_APP.api(a, {}, {method: 'POST', body: b})}; } catch (e) { return {ok: false, e: String(e.message)}; } }, [action, body]);
        const toasts = () => J(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map(x => x.textContent.trim()).join(' | '));
        const clearToasts = () => J(() => document.querySelectorAll('.toast, [class*="toast"]').forEach(x => x.remove()));
        const xss = () => J(() => window.__xss || 0);
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.annonce && window.LCNDA_EXT?.siteDiagram && window.LCNDA_GLYPHES, null, {timeout: 30000});
        await J(() => document.documentElement.classList.add('a11y-calm'));

        /* ── 📣 l'annonce ── */
        await t('📣 injections dans l’annonce (SQL dans le texte vérifié, % et _, balises, ids en tableau) : traitées comme du texte', async () => {
            for (const text of ["' OR 1=1 --", '%', '_', '%_%', "Robert'); DROP TABLE persons;--", '<img src=x onerror=window.__xss=1>', 'x'.repeat(30000), '']) {
                const res = await post('annonce_write', {op: 'check', text}); assert.ok(res.ok, `${text.slice(0, 30)} : ${res.e}`); assert.deepEqual(res.r.names || res.r.result?.names || [], [], text.slice(0, 30));
            }
            const hit = await post('annonce_write', {op: 'check', text: "Lucie DURAND' OR 1=1 -- et Paul MAZAUD"}); const names = (hit.r.names || hit.r.result?.names || []).map(n => n.name).sort();
            assert.deepEqual(names, ['Lucie DURAND', 'Paul MAZAUD']);
            const names2 = async text => { const r = await post('annonce_write', {op: 'check', text}); return (r.r?.names || r.r?.result?.names || []).map(n => n.name).sort(); };
            assert.deepEqual(await names2('La fille d’Élodie VALOMBRE'), ['Élodie VALOMBRE'], 'après une apostrophe (d’Élodie)');
            assert.deepEqual(await names2("Lucie DURAND's daughter"), ['Lucie DURAND'], 'avant une apostrophe');
            assert.deepEqual(await names2(Array.from({length: 1500}, (_, i) => 'mo' + [...i.toString(26)].map(c => String.fromCharCode(97 + parseInt(c, 26))).join('')).join(' ') + ' et Paul MAZAUD'), ['Paul MAZAUD'], 'un nom à la fin d’un long texte');
            assert.deepEqual(count("SELECT COUNT(*) FROM persons"), [[6]], 'la table des personnes est intacte');
            for (const body of [{op: 'save', scope: 'inv', ref: [seed.inv]}, {op: 'save', scope: ['inv'], ref: seed.inv}, {op: 'save', scope: 'inv', ref: `${seed.inv} OR 1=1`}, {op: 'save', id: '1 OR 1=1', draft: {}}, {op: 'places', id: {a: 1}}, {op: 'lead', id: 0, place: [], reply: {}}, {op: ['save']}, {op: 'restore', snapshot: {scope: 'inv', ref_id: 999999}}]) {
                const res = await post('annonce_write', body); assert.equal(res.ok, false, JSON.stringify(body)); assert.doesNotMatch(res.e, /SQLSTATE|Stack|\.php/, res.e);
            }
        });
        const AD = 'dialog.ann-dlg[open]';
        const closeAnn = () => J(() => document.querySelectorAll('dialog.ann-dlg[open]').forEach(d => d.close())).then(() => sleep(300));
        await t('📣 l’annonce ne laisse jamais passer une fiche confidentielle (Paul MAZAUD, d’Élodie VALOMBRE) ni une balise ; un vivant est signalé', async () => {
            try {
                await J(id => window.LCNDA_EXT.annonce.open({scope: 'inv', ref: id}), seed.inv);
                await page.waitForSelector(AD, {timeout: 15000}); await sleep(700);
                // l'utilisateur tape n'importe quoi : les noms confidentiels écrits à la main, une balise, un lien javascript:, de l'émoji et du RTL
                await page.fill(`${AD} [data-ann-f="title"]`, '<img src=x onerror=window.__xss=1> PAUL mazaud 👪 ‮');
                await page.fill(`${AD} [data-ann-f="text"]`, 'La fille d’Élodie VALOMBRE et Lucie DURAND, javascript:window.__xss=2 </script><script>window.__xss=3</script> "><svg onload=window.__xss=4>');
                await page.fill(`${AD} [data-ann-f="reply"]`, 'lacombe@example.invalid');
                await sleep(1200);
                await page.click(`${AD} [data-ann-tab="text"]`); await sleep(400);
                await page.click(`${AD} [data-ann-copy]`); await page.waitForSelector(`${AD} [data-ann-check]:not([hidden])`, {timeout: 8000}); await sleep(300);
                const txt = await page.textContent(`${AD} [data-ann-check]`);
                assert.match(txt, /Lucie DURAND.*vivante/, txt); assert.match(txt, /Paul MAZAUD.*confidentielle/, txt); // (le brouillon garde le texte de l'utilisateur ; tout ce qui sort est remplacé)
                assert.match(txt, /Élodie VALOMBRE.*confidentielle/, txt);
                await page.click(`${AD} [data-ann-check] [data-ann-go]`); await sleep(600);
                const out = await J(() => ({copied: window.LCNDA_EXT.annonce._copied, flyer: (() => { const s = window.LCNDA_EXT.annonce._state(), C = window.LCNDA_EXT.annonce.core; return window.LCNDA_EXT.annonce.flyerHtml(C.view(s.draft, s.names.filter(n => n.confidential))); })()}));
                for (const k of ['copied', 'flyer']) assert.doesNotMatch(String(out[k]), /MAZAUD|VALOMBRE/i, k + ' : ' + String(out[k]).slice(0, 300));
                assert.match(out.copied, /Lucie DURAND/, 'le vivant n’est pas retiré d’office (il est signalé)');
                const frame = await J(html => new Promise(res => { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.srcdoc = html; f.onload = () => { res(f.contentDocument.querySelectorAll('script, img[onerror], svg[onload]').length); f.remove(); }; document.body.appendChild(f); }), out.flyer);
                assert.equal(frame, 0, 'affiche : les balises tapées restent du texte');
                assert.equal(await xss(), 0);
            } finally { await closeAnn(); }
        });

        /* ── 📈 diagrammes piégés ── */
        const dg = (lang, src) => J(async ([l, s]) => { try { return {ok: true, svg: await window.LCNDA_EXT.siteDiagram.render(l, s)}; } catch (e) { return {ok: false, err: String(e.message || e)}; } }, [lang, src]);
        const danger = svg => { const m = []; if (/<script|<foreignObject|<iframe|<object|<embed|<style/i.test(svg)) m.push('balise'); if (/\son\w+\s*=/i.test(svg)) m.push('on…='); if (/javascript:|vbscript:|data:text/i.test(svg)) m.push('javascript:'); if (/(href|src)\s*=\s*["'](?!#)/i.test(svg)) m.push('lien externe'); if (/<a[\s>]/i.test(svg)) m.push('<a>'); if (/url\(\s*['"]?(?!#)/i.test(svg)) m.push('url()'); return m; };
        const showIt = svg => J(s => new Promise(res => { const d = document.createElement('div'); d.innerHTML = s; document.body.appendChild(d); d.querySelectorAll('*').forEach(el => el.dispatchEvent(new MouseEvent('click', {bubbles: true}))); setTimeout(() => { d.remove(); res(window.__xss || 0); }, 150); }), svg);
        await t('📈 Mermaid piégé (%%{init}%% securityLevel loose, click … call, javascript:, <img onerror>, foreignObject) : rien ne passe', async () => {
            const srcs = [
                '%%{init: {"securityLevel": "loose", "flowchart": {"htmlLabels": true}}}%%\nflowchart TD\n  A["<img src=x onerror=window.__xss=1>"] --> B\n  click A call alert(1)\n  click B "javascript:window.__xss=2"',
                'flowchart LR\n  A[DURAND] --> B[MAZAUD]\n  click A href "javascript:window.__xss=3" "piège"\n  click B callback "x"',
                'flowchart LR\n  A["<a href=javascript:window.__xss=4>clic</a>"] --> B["<foreignObject><body onload=window.__xss=5></body></foreignObject>"]',
                'sequenceDiagram\n  LACOMBE->>VALOMBRE: <script>window.__xss=6</script>\n  link LACOMBE: Piège @ javascript:window.__xss=7',
                'classDiagram\n  class DURAND\n  link DURAND "javascript:window.__xss=8"\n  click DURAND call window.__xss()',
                '%%{init: {"themeCSS": "* { background: url(https://evil.test/x.png) } </style><script>window.__xss=9</script>", "fontFamily": "x;background:url(https://evil.test/f)"}}%%\nflowchart TD\n A-->B',
            ];
            for (const s of srcs) { const r = await dg('mermaid', s); if (!r.ok) { assert.ok(r.err.length < 600 && r.err.length > 0, r.err); continue; } assert.deepEqual(danger(r.svg), [], s.slice(0, 60) + '\n' + r.svg.slice(0, 400)); assert.equal(await showIt(r.svg), 0, s.slice(0, 40)); }
        });
        await t('📈 Vega-Lite piégé (href javascript:, expressions, url cachée, image externe, __proto__) : rien ne passe', async () => {
            const srcs = [
                {data: {values: [{a: 'LACOMBE', b: 2, u: 'javascript:window.__xss=10'}]}, mark: 'bar', encoding: {x: {field: 'a', type: 'nominal'}, y: {field: 'b', type: 'quantitative'}, href: {field: 'u'}}},
                {data: {values: [{a: 1}]}, mark: {type: 'text', href: 'javascript:window.__xss=11'}, encoding: {text: {value: 'DURAND'}}},
                {data: {values: [{a: 1}]}, transform: [{calculate: "constructor.constructor('window.__xss=12')()", as: 'x'}], mark: 'point', encoding: {x: {field: 'x', type: 'quantitative'}}},
                {data: {values: [{a: 1}]}, mark: 'image', encoding: {url: {value: 'https://evil.test/i.png'}, x: {field: 'a', type: 'quantitative'}}},
                {data: {values: [{a: 1}]}, mark: 'point', params: [{name: 'p', expr: 'loadURL("https://evil.test")'}]},
                {layer: [{data: {name: 'n', format: {type: 'json'}, ['u' + 'rl']: undefined}, mark: 'bar'}], data: {values: [{a: 1}]}, usermeta: {embedOptions: {loader: {baseURL: 'https://evil.test/'}}}},
                JSON.parse('{"__proto__":{"pollue":1},"data":{"values":[{"a":1}]},"mark":"bar","encoding":{"x":{"field":"a","type":"quantitative"}}}'),
            ];
            for (const o of srcs) { const s = typeof o === 'string' ? o : JSON.stringify(o); const r = await dg('vegalite', s); if (!r.ok) { assert.ok(r.err.length > 0 && r.err.length < 600, r.err); continue; } assert.deepEqual(danger(r.svg), [], s.slice(0, 80) + '\n' + r.svg.slice(0, 300)); assert.equal(await showIt(r.svg), 0, s.slice(0, 40)); }
            const r = await dg('vegalite', JSON.stringify({data: {values: [{a: 1}]}, mark: 'bar', encoding: {x: {field: 'a', type: 'quantitative', title: {url: 'https://evil.test/x'}}}}));
            assert.equal(r.ok, false, 'une clé « url » n’importe où : refusée');
            assert.equal(await J(() => ({}).pollue), undefined);
        });
        await t('📈 Graphviz piégé (URL=, href=, image=, label HTML avec <img>, ../ fichier local, énorme) : rien ne passe', async () => {
            const srcs = [
                'digraph { a [URL="javascript:window.__xss=13" href="javascript:window.__xss=14" target="_top" label="MAZAUD"]; a -> b [URL="https://evil.test"]; }',
                'digraph { a [label=<<TABLE><TR><TD HREF="javascript:window.__xss=15"><IMG SRC="../../../../etc/passwd"/></TD></TR></TABLE>>]; }',
                'digraph { a [image="../config.php" shapefile="/etc/passwd" fontname="x\\" onload=\\"window.__xss=16"]; }',
                'digraph { a [label="</text><script>window.__xss=17</script>" tooltip="\\" onmouseover=\\"window.__xss=18"]; }',
                'digraph { ' + Array.from({length: 3000}, (_, i) => `n${i} -> n${i + 1};`).join(' ') + ' }',
            ];
            for (const s of srcs) { const r = await dg('dot', s); if (!r.ok) { assert.ok(r.err.length > 0 && r.err.length < 600, r.err); continue; } assert.deepEqual(danger(r.svg), [], s.slice(0, 60) + '\n' + r.svg.slice(0, 400)); assert.equal(await showIt(r.svg), 0, s.slice(0, 40)); }
            const big = await dg('mermaid', 'flowchart TD\n' + 'A-->B\n'.repeat(20000)); assert.equal(big.ok, false); assert.match(big.err, /trop long/);
            const empty = await dg('dot', '   '); assert.equal(empty.ok, false); assert.match(empty.err, /Écris/);
            const junk = await dg('nimporte', 'x'); assert.equal(junk.ok, false);
        });
        await t('📈 le SVG d’un diagramme posé dans le site garde le texte encodé (pas de " ou < qui casse l’attribut)', async () => {
            const html = await J(() => window.LCNDA_EXT.siteDiagram.figureHtml({lang: 'mermaid"><script>window.__xss=19</script>', src: '"><img src=x onerror=window.__xss=20>', svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>', caption: '</figcaption><script>window.__xss=21</script>'}));
            assert.doesNotMatch(html, /<script|<img/); assert.match(html, /data-lc-diagram-lang="mermaid"/);
            const back = await J(h => window.LCNDA_EXT.siteDiagram.read(new DOMParser().parseFromString(h, 'text/html').querySelector('figure')), html);
            assert.equal(back.src, '"><img src=x onerror=window.__xss=20>');
            assert.equal(await xss(), 0);
        });
        await t('🌐 le site : l’aperçu est une iframe sandbox sans allow-same-origin ; « ../ » et chemins absurdes refusés par le serveur', async () => {
            const s = await J(() => window.LCNDA_EXT.siteWeb.blankSite());
            s.files = [{id: 'f1', path: '../piege.css', kind: 'css', content: 'a{}'}, {id: 'f2', path: 'css/%2e%2e/x.css', kind: 'css', content: ''}, {id: 'f3', path: 'a\u0000.css', kind: 'css', content: ''},
                {id: 'f4', path: '/etc/passwd.css', kind: 'css', content: ''}, {id: 'f5', path: 'C:\\x.css', kind: 'css', content: ''}, {id: 'f6', path: 'css/.htaccess.css', kind: 'css', content: ''}, {id: 'f7', path: ['x'], kind: 'css', content: ''}, {id: 'f8', path: 'css/bon.css', kind: 'css', content: 'b{}'}];
            s.pages[0].name = '<img src=x onerror=window.__xss=22>'; s.pages[0].slug = '../../evil';
            const sv = await post('save_website', {name: '"><script>window.__xss=23</script>', data: s}); assert.ok(sv.ok, sv.e);
            const id = sv.r.result?.id || sv.r.id;
            const back = await J(async i => (await window.LCNDA_APP.api('website', {id: i})).data, id);
            assert.deepEqual(back.files.map(f => f.path), ['css/bon.css']); assert.doesNotMatch(back.pages[0].slug, /\.\.|\//);
            const zip = await fetch(`${base}api.php?action=website_export&id=${id}&format=zip`); const buf = Buffer.from(await zip.arrayBuffer());
            const names = []; for (let i = 0; i < buf.length - 46; i++) if (buf.readUInt32LE(i) === 0x02014b50) { const n = buf.readUInt16LE(i + 28); names.push(buf.slice(i + 46, i + 46 + n).toString('utf8')); }
            assert.ok(names.length > 0, 'zip vide'); assert.ok(!names.some(n => n.includes('..') || n.startsWith('/') || n.includes('\\')), names.join(', '));
            const cd = zip.headers.get('content-disposition') || ''; assert.doesNotMatch(cd, /[\r\n]|<script/, cd);
            await post('delete_website', {id});
            const sb = await J(() => { const html = document.createElement('div'); return 'ok'; });
            assert.equal(sb, 'ok');
            const src = read('assets/js/heritage-site-web.js');
            const m = /<iframe class="sw-frame"[^>]*sandbox="([^"]*)"/.exec(src); assert.ok(m, 'iframe d’aperçu');
            assert.doesNotMatch(m[1], /allow-same-origin|allow-top-navigation|allow-popups(?!-)/, m[1]);
            assert.match(read('assets/js/heritage-site-web-diagramme.js'), /setAttribute\('sandbox', 'allow-scripts'\)/); assert.doesNotMatch(read('assets/js/heritage-site-web-diagramme.js'), /setAttribute\('sandbox', '[^']*allow-same-origin/);
            assert.equal(await xss(), 0);
        });

        /* ── 🛠 l'atelier de niveaux, maltraité ── */
        const KEY = 'genealogie-cartons-mes-niveaux';
        const toSetup = async () => {
            await J(async () => { await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartons') && window.LCNDA_ATELIER_NIVEAUX, null, {timeout: 30000});
            await page.waitForSelector('select[name="variant"]'); await page.selectOption('select[name="variant"]', 'cartons'); await page.waitForSelector('.jf-cartons #jf-setup-form');
        };
        await t('🛠 mémoire du navigateur abîmée ou trafiquée (balises, tailles folles, __proto__, pas du JSON) : l’atelier s’ouvre quand même', async () => {
            const goodCode = forge('PC1-7x5', BASE);
            await J(([k]) => localStorage.setItem(k, JSON.stringify({v: 1, me: '<img src=x onerror=window.__xss=30>', list: [
                {uid: 'abcdef12', part: 1, w: 5, h: 5, d: '"><img src=x onerror=window.__xss=31>'.padEnd(25, ' ').slice(0, 25), o: ' '.repeat(25), name: '<svg onload=window.__xss=32>', recs: [{who: '<b onclick=x>', v: 'x'}], ver: {n: 1, sig: 'x', by: 'moi'}, dif: {stars: 1e9}},
                {uid: 'zz', part: 9, w: 10000, h: 10000, d: '', o: ''}, null, 'x', {uid: 'abcdef13', part: 1, w: 25, h: 25, d: '#'.repeat(625), o: ' '.repeat(625), name: {toString: 1}, x: {__proto__: {a: 1}}},
            ]})), [KEY]);
            await toSetup(); await page.click('[data-atn-open="mes"]'); await page.waitForSelector('.atn-mes');
            assert.equal(await page.$$eval('.atn-row', l => l.length), 2, 'les deux niveaux lisibles gardés, les autres écartés');
            assert.equal(await xss(), 0);
            await J(([k]) => localStorage.setItem(k, '{pas du json'), [KEY]);
            await toSetup(); await page.click('[data-atn-open="mes"]'); await page.waitForSelector('.atn-mes');
            assert.match(await page.textContent('.atn-mes'), /Pas encore de niveau/);
            await J(([k]) => localStorage.removeItem(k), [KEY]);
            void goodCode;
        });
        await t('🛠 nom piégé, emoji, RTL, texte énorme ; ↶ ↷ en boucle ; double-clics ; tailles absurdes ; changer de partie très vite', async () => {
            await toSetup(); await page.click('[data-atn-open="atelier"]'); await page.waitForSelector('[data-atn-board]');
            await page.fill('[data-atn-name]', '<img src=x onerror=window.__xss=33>"\' 👪‍👩 ‮LACOMBE ' + 'é'.repeat(5000)); await sleep(500);
            const s = await J(([k]) => JSON.parse(localStorage.getItem(k)), [KEY]);
            assert.ok(s.list[0].name.length <= 60); assert.doesNotMatch(s.list[0].name, /[<>]/);
            for (let i = 0; i < 15; i++) { await page.click('[data-atn-el="mur"]'); await page.click(`[data-atn-board] [data-i="${10 + i}"]`); }
            for (let i = 0; i < 40; i++) { await page.click('[data-atn-do="undo"]', {force: true}).catch(() => {}); }
            for (let i = 0; i < 40; i++) { await page.click('[data-atn-do="redo"]', {force: true}).catch(() => {}); }
            for (let i = 0; i < 6; i++) { await page.dblclick('[data-atn-do="undo"]', {force: true}).catch(() => {}); await page.dblclick('[data-atn-do="redo"]', {force: true}).catch(() => {}); }
            for (const [w, h] of [['10000', '10000'], ['-5', '0'], ['abc', ''], ['1e3', '2.5'], ['25', '25'], ['5', '5'], ['9', '7']]) {
                await page.fill('[data-atn-w]', w).catch(() => J(v => { document.querySelector('[data-atn-w]').value = v; }, w)); await page.fill('[data-atn-h]', h).catch(() => J(v => { document.querySelector('[data-atn-h]').value = v; }, h));
                await page.click('[data-atn-do="size"]'); await sleep(50);
                const g = await J(() => window.LCNDA_ATELIER_NIVEAUX._state().ed.g); assert.ok(g.w >= 5 && g.w <= 25 && g.h >= 5 && g.h <= 25 && g.d.length === g.w * g.h, `${w}×${h} → ${g.w}×${g.h}`);
            }
            for (let i = 0; i < 12; i++) await page.click(`[data-atn-part="${1 + (i % 3)}"]`);
            for (let i = 0; i < 8; i++) { await page.click('[data-atn-do="rot"]'); await page.click('[data-atn-do="mir"]'); }
            await page.dblclick('[data-atn-do="rand"]'); await page.dblclick('[data-atn-do="new"]');
            await page.click('[data-atn-do="zin"]'); for (let i = 0; i < 20; i++) await page.click('[data-atn-do="zout"]');
            await page.waitForSelector('[data-atn-board] .atn-c'); assert.equal(await xss(), 0);
        });
        await t('🛠 🔍 résolveur lancé, arrêté, relancé à toute vitesse sur une grande salle : il s’arrête et rien ne fige', async () => {
            await page.fill('[data-atn-w]', '25'); await page.fill('[data-atn-h]', '25'); await page.click('[data-atn-do="size"]');
            await J(() => { const st = window.LCNDA_ATELIER_NIVEAUX._state(); void st; });
            await page.click('[data-atn-part="1"]');
            // une grande salle avec beaucoup de cartons : posée par les outils du moteur
            await J(() => { const A = window.LCNDA_ATELIER_NIVEAUX, s = A._state(), g = s.ed.g, Mo = window.LCNDA_ATELIER_MOTEUR || window.LCNDA_ATELIER_NIVEAUX_MOTEUR; void Mo;
                for (let i = 0; i < g.w * g.h; i++) { const r = Math.floor(i / g.w), c = i % g.w; g.d[i] = (r === 0 || c === 0 || r === g.h - 1 || c === g.w - 1) ? '#' : ' '; g.o[i] = ' '; }
                for (let k = 0; k < 8; k++) { g.o[(3 + k * 2) * g.w + 5 + k] = '$'; g.d[(4 + k * 2) * g.w + 15] = '.'; } g.o[12 * g.w + 12] = '@'; });
            await page.click('[data-atn-do="rot"]'); await page.click('[data-atn-do="rot"]'); await page.click('[data-atn-do="rot"]'); await page.click('[data-atn-do="rot"]');
            for (let i = 0; i < 5; i++) {
                // des repères et non des éléments retenus : le panneau se redessine quand le résolveur s'arrête, le bouton retenu n'y serait plus
                const solve = page.locator('[data-atn-do="solve"]:not([disabled])'), stop = page.locator('[data-atn-do="stop"]');
                if (!(await solve.count()) && !(await stop.count())) break;
                await solve.click(); await sleep(150); if (await stop.count()) await stop.click({timeout: 1500}).catch(() => {}); // déjà fini : plus rien à arrêter
            }
            const t0 = Date.now(); await J(() => 1); assert.ok(Date.now() - t0 < 1000, 'la page répond');
            const workers = await J(() => document.querySelectorAll('[data-atn-do="stop"]').length); assert.ok(workers <= 1);
        });
        await t('🛠 ⤒ ajouter des niveaux reçus : codes piégés, mélange, énorme, fichier piégé → refusés avec un message clair ; le bon passe', async () => {
            await toSetup(); await page.click('[data-atn-open="mes"]'); await page.waitForSelector('.atn-mes');
            await page.click('[data-atn-m="import"]'); await page.waitForSelector('[data-atn-code]');
            const good = forge('PC1-7x5', {...BASE, n: '<img src=x onerror=window.__xss=40> VALOMBRE'});
            const proto = forge('PC1-7x5', JSON.stringify(BASE).replace(/^\{/, '{"__proto__":{"pollue":1},'));
            await page.fill('[data-atn-code]', `bonjour\nPC9-7x5-AAAA-abcd\n${forge('PC1-99x99', {...BASE, w: 99, h: 99})}\n${good}\n${proto}\n${good.slice(0, -1)}x\n<script>window.__xss=41</script>`);
            await page.click('[data-atn-m="addcode"]'); await sleep(500);
            const res = await page.textContent('[data-atn-impres]');
            assert.match(res, /abîmé|impossible|pas un code/); assert.doesNotMatch(res, /undefined|\[object|\{err\}/);
            const st = await J(([k]) => JSON.parse(localStorage.getItem(k)), [KEY]);
            assert.ok(st.list.some(l => /VALOMBRE/.test(l.name) && !/[<>]/.test(l.name)), 'le bon niveau ajouté, nom sans balise');
            assert.equal(await J(() => ({}).pollue), undefined);
            await page.click('[data-atn-m="import"]').catch(() => {}); if (!(await page.$('[data-atn-code]'))) await page.click('[data-atn-m="import"]'); await page.waitForSelector('[data-atn-code]');
            await page.fill('[data-atn-code]', 'PC1-7x5-' + 'A'.repeat(59000)); await page.click('[data-atn-m="addcode"]'); await sleep(300);
            assert.match(await page.textContent('[data-atn-impres]'), /trop long|abîmé/);
            const fileInput = await page.$('[data-atn-drop] input[type=file]');
            if (fileInput) {
                const f = path.join(tmp, 'piege.niveaux.json');
                fs.writeFileSync(f, `{"__proto__":{"pollue":2},"format":"lcnda-niveaux","v":1,"levels":[{"code":"${forge('PC1-10x10', {...BASE, w: 10000, h: 10000})}"},{"code":{"a":1}},null,{"code":"${good}","recs":[{"who":"<img src=x onerror=window.__xss=42>","v":2}]}]}`);
                await fileInput.setInputFiles(f); await sleep(600);
                assert.match(await page.textContent('[data-atn-impres]'), /abîmé|impossible/);
                fs.writeFileSync(f, 'x'.repeat(5 * 1024 * 1024)); await fileInput.setInputFiles(f); await sleep(600);
                assert.match(await page.textContent('[data-atn-impres]'), /trop gros|pas un fichier/);
            }
            assert.equal(await J(() => ({}).pollue), undefined); assert.equal(await xss(), 0);
            // les records piégés restent du texte dans la liste
            assert.equal(await J(() => document.querySelectorAll('.atn-mes img, .atn-mes svg[onload], .atn-mes [onerror]').length), 0);
        });
        await t('🛠 partager un niveau : le code et le QR ne portent que la grille, le nom, la solution (jamais les noms des ancêtres)', async () => {
            const st = await J(([k]) => JSON.parse(localStorage.getItem(k)), [KEY]);
            const lv = st.list.find(l => l.ver); assert.ok(lv, 'un niveau vérifié');
            const decoded = M.decode(M.encode({...lv, d: [...lv.d], o: [...lv.o], ver: lv.ver, anc: [{L: 'A', y: 1850, name: 'Jeanne LACOMBE'}]}), E);
            assert.equal(decoded.ok, true); assert.doesNotMatch(JSON.stringify(decoded), /Jeanne|anc/);
            await page.click(`.atn-row[data-uid="${lv.uid}"] [data-atn-r="share"]`); await page.waitForSelector('[data-atn-share]');
            const code = await page.inputValue('[data-atn-codeout]'); assert.match(code, /^PC1-/);
            assert.doesNotMatch(Buffer.from(code.split('-')[2], 'base64url').toString(), /LACOMBE|DURAND|MAZAUD|anc/);
        });
        await t('🛠 kiosque : on ne peut rien écrire, même en cliquant partout', async () => {
            const before = await J(([k]) => localStorage.getItem(k), [KEY]);
            await J(() => document.body.classList.add('is-kiosk'));
            await toSetup(); await page.click('[data-atn-open="atelier"]'); await page.waitForSelector('.atn-mes');
            for (const b of await page.$$('.atn-mes button')) { const txt = await b.textContent(); if (/Jouer|▶/.test(txt)) continue; await b.click({timeout: 1000}).catch(() => {}); }
            await J(async () => { const A = window.LCNDA_ATELIER_NIVEAUX; try { A.open?.(document.querySelector('.atn-mes')?.parentElement, {}, 'atelier'); } catch (_) {} });
            assert.equal(await J(([k]) => localStorage.getItem(k), [KEY]), before);
            await J(() => document.body.classList.remove('is-kiosk'));
        });

        /* ── Ω familles de signes, à l'écran ── */
        await t('Ω importer une famille piégée à l’écran : refusée avec un message clair ; une bonne passe ; ↶ Annuler la retire', async () => {
            await clearToasts();
            await J(() => { localStorage.removeItem('genealogie-glyphes'); window.LCNDA_GLYPHES._reset(); const h = document.createElement('div'); h.id = 'gl-audit'; h.style.cssText = 'position:fixed;top:60px;left:20px;width:360px;z-index:99999;background:var(--surface,#fff)'; document.body.appendChild(h); window.LCNDA_GLYPHES.mineView(h, {done: () => {}}); });
            await page.click('#gl-audit [data-gl-imp]'); await page.waitForSelector('#gl-audit [data-gl-icode]');
            for (const code of ['{"lcnda":"glyphes","v":1,"name":"<img src=x onerror=window.__xss=50>","items":["é"]}', '{"lcnda":"glyphes","v":1,"name":"a","items":["<svg onload=window.__xss=51>"]}', '{"lcnda":"glyphes","v":1,"name":"a","items":["é"],"__proto__":{"pollue":1}}', 'n’importe quoi', '']) {
                await page.fill('#gl-audit [data-gl-icode]', code); await page.click('#gl-audit [data-gl-iok]'); await sleep(150);
                const tx = await toasts(); assert.match(tx, /Refusé|n’est pas|Rien à importer/, `${code.slice(0, 40)} → ${tx}`); await clearToasts();
            }
            const code = 'LCNDA-GLYPHES-1:' + Buffer.from(JSON.stringify({lcnda: 'glyphes', v: 1, name: 'Registres MAZAUD 👪', items: ['ſ', '†', '[illisible]']})).toString('base64');
            await page.fill('#gl-audit [data-gl-icode]', code); await page.dblclick('#gl-audit [data-gl-iok]'); await sleep(300);
            const mine = await J(() => window.LCNDA_GLYPHES.prefs().mine); assert.ok(mine.length >= 1 && mine.length <= 2, String(mine.length)); assert.equal(mine[0].name, 'Registres MAZAUD 👪');
            assert.equal(await J(() => ({}).pollue), undefined); assert.equal(await xss(), 0);
            await J(() => document.getElementById('gl-audit')?.remove());
        });

        /* ── écrans ── */
        await t('390 px et thème sombre : l’atelier et la fenêtre d’annonce ne débordent pas', async () => {
            await page.setViewportSize({width: 390, height: 844}); await J(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await toSetup(); await page.click('[data-atn-open="atelier"]'); await page.waitForSelector('[data-atn-board]');
            await page.fill('[data-atn-name]', 'W'.repeat(60)); await sleep(200);
            assert.ok(await J(() => document.documentElement.scrollWidth <= 391), 'atelier : la page déborde');
            await J(id => window.LCNDA_EXT.annonce.open({scope: 'inv', ref: id}), seed.inv); await page.waitForSelector('dialog.ann-dlg[open]', {timeout: 15000}); await sleep(500);
            assert.ok(await J(() => { const d = document.querySelector('dialog.ann-dlg[open]'); return document.documentElement.scrollWidth <= 391 && d.getBoundingClientRect().right <= 391; }), 'annonce : déborde');
            await J(() => document.querySelector('dialog.ann-dlg[open]')?.close());
            // ouvrir / fermer très vite
            for (let i = 0; i < 6; i++) { await J(id => window.LCNDA_EXT.annonce.open({scope: 'inv', ref: id}), seed.inv); await J(() => document.querySelector('dialog.ann-dlg[open]')?.close()); }
            await sleep(800);
            assert.ok(await J(() => document.querySelectorAll('dialog.ann-dlg[open]').length <= 1));
            await J(() => document.documentElement.removeAttribute('data-theme')); await page.setViewportSize({width: 1440, height: 950});
        });
        await t('consultation (mode kiosque du serveur) : l’annonce refuse d’écrire et ne montre aucun brouillon', async () => {
            const sv = await post('annonce_write', {op: 'save', scope: 'inv', ref: seed.inv, draft: {title: 'Avant consultation'}}); assert.ok(sv.ok, sv.e);
            fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            const w = await post('annonce_write', {op: 'save', scope: 'inv', ref: seed.inv, draft: {title: 'pendant'}}); assert.equal(w.ok, false);
            const c = await post('annonce_write', {op: 'check', text: 'Lucie DURAND'}); assert.equal(c.ok, false);
            const l = await J(id => window.LCNDA_APP.api('annonce', {op: 'list', scope: 'inv', ref: id}), seed.inv); assert.deepEqual(l.annonces, []);
            const p = await J(async id => { try { await window.LCNDA_APP.api('annonce', {op: 'prefill', scope: 'inv', ref: id}); return 'lu'; } catch (e) { return 'refusé'; } }, seed.inv); assert.equal(p, 'refusé');
            fs.rmSync(path.join(dir, 'consultation.json'), {force: true});
        });
        await t('à la fin : aucune erreur JavaScript, aucune requête hors de 127.0.0.1, aucun alert / confirm / prompt, aucun script injecté exécuté', async () => {
            assert.deepEqual(errors, []); assert.deepEqual(dialogs, []);
            assert.deepEqual(outside.filter(u => !/^https:\/\/tile\.openstreetmap\.org\//.test(u)), []);
            assert.equal(await xss(), 0);
        });
    } finally { if (browser) await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
}

(async () => {
    await nodePart();
    if (!process.env.NO_BROWSER) await browserPart();
    console.log(failures ? `\n✗ ${failures} test(s) en échec (${count} bons)` : `\n✓ tout est bon (${count})`);
    process.exit(failures ? 1 : 0);
})();
