'use strict';
/**
 * Relecture des diagrammes étonnants, des cartes à mots, de « Refaire le dessin », des animés et des courses (sans navigateur, sans internet) :
 *     node tests/test-relecture-F.js
 *  Un acte ou un lieu confidentiel n'entre pas dans un diagramme ; un réglage abîmé reprend celui de départ ; l'image reste lisible par
 *  tous les programmes ; une grande base ne fige pas la fenêtre. Base et dossiers temporaires, noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm'), {spawnSync} = require('node:child_process');
const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n    ')); } };

/** le moteur des diagrammes dans Node, dans l'ordre d'index.php, avec les fichiers chargés à la demande */
function load(win = {}) {
    const elt = () => new Proxy(function () {}, {get: (o, k) => k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' ? {} : k === 'classList' ? {add() {}, remove() {}, contains: () => false, toggle() {}} : k === 'length' ? 0 : k === 'nodeType' ? 1 : k === Symbol.iterator ? function* () {} : elt(), set: () => true, apply: () => null});
    const obs = class { observe() {} disconnect() {} };
    const sb = {window: {}, console: {...console, error() {}, warn() {}}, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, Intl, TextEncoder, TextDecoder, URL, URLSearchParams, performance, queueMicrotask, MutationObserver: obs, ResizeObserver: obs, IntersectionObserver: obs,
        CustomEvent: class { constructor(n, o) { this.type = n; Object.assign(this, o); } }, Event: class {}, Response, Blob, DecompressionStream, atob, btoa, localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, navigator: {language: 'fr', userAgent: 'node'}, location: {href: 'http://x/', search: '', hash: ''}, requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame() {}, matchMedia: () => ({matches: false, addEventListener() {}}),
        fetch: async u => { const f = path.join(ROOT, String(u).split('?')[0]); if (!fs.existsSync(f)) throw new TypeError('fetch ' + u); return new Response(fs.readFileSync(f)); },
        document: {addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: elt, readyState: 'complete', currentScript: null, body: elt(), head: elt(), documentElement: elt()}};
    Object.assign(sb.window, sb, {addEventListener() {}, removeEventListener() {}, dispatchEvent() {}}, win); sb.window.window = sb.window; sb.globalThis = sb; vm.createContext(sb);
    const run = f => vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), sb, {filename: f}), src = fs.readFileSync(path.join(ROOT, 'index.php'), 'utf8');
    const list = [...src.matchAll(/assets\/js\/([a-z0-9-]+\.js)\?v=/g)].map(m => m[1]).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagrams.js');
    const pre = ['app-refaire-core.js', 'app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'app-course-core.js', 'app-ages-core.js', 'app-kinship.js'];
    const late = [...'abcdef'].map(x => `heritage-diagram-etonnants-${x}.js`);
    for (const f of new Set([...pre, ...list, ...late])) { try { run(f); } catch (_) { /* un fichier qui demande un vrai écran */ } }
    return sb.window.LCNDA_EXT;
}
const clone = v => JSON.parse(JSON.stringify(v));

(async () => {
    const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rf-')); fs.mkdirSync(path.join(TMP, 'media'));
    try {
        console.log('🔒 Ce qui est confidentiel');
        await t('un acte et un lieu confidentiels ne sont ni nommés ni comptés dans les données des diagrammes ; les autres restent', () => {
            const env = {...process.env, GENEALOGY_DATA_DIR: TMP, GENEALOGY_MEDIA_DIR: path.join(TMP, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'};
            const p = spawnSync('php', ['-r', `require 'lib/paths.php'; $p = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p = null;
                require 'lib/bootstrap.php'; require_once 'lib/heritage_tools.php'; require_once 'lib/visibilite.php'; require_once 'lib/anim_studio.php'; $d = db(); vis_ensure($d);
                $ty = fn($g) => (int) $d->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn();
                foreach ([[1, 'Treignac, Corrèze'], [2, 'LIEU-DE-L-ACTE, Corrèze'], [3, 'COIN-SECRET, Corrèze']] as $r) { $d->prepare('INSERT INTO places(id,name) VALUES(?,?)')->execute($r); }
                foreach ([[1, 'Jean', 'MAZAUD', 'male'], [2, 'Marie', 'LACOMBE', 'female'], [3, 'Pierre', 'DURAND', 'male'], [4, 'Jeanne', 'VALOMBRE', 'female']] as $r) { $d->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,'deceased')")->execute($r); }
                $d->exec('INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,4)');
                $e = $d->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,year,sort_date,place_id,is_private) VALUES(?,?,?,?,?,?,?,?)');
                foreach ([['person', 1, null, $ty('BIRT'), 1701, '1701-01-01', 1, 0], ['person', 2, null, $ty('BIRT'), 1703, '1703-01-01', 3, 0], ['person', 1, null, $ty('RESI'), 1667, '1667-01-01', 2, 1], ['family', null, 1, $ty('MARR'), 1666, '1666-01-01', 2, 1], ['family', null, 2, $ty('MARR'), 1731, '1731-01-01', 1, 0]] as $r) { $e->execute($r); }
                $d->exec('INSERT INTO ' . VIS_TABLE . "(entity_type,entity_id,confidential) VALUES('place',3,1)");
                $n = fn() => json_encode($d->query('SELECT (SELECT COUNT(*) FROM main.events), (SELECT COUNT(*) FROM main.places), (SELECT COUNT(*) FROM main.' . VIS_TABLE . ')')->fetch(PDO::FETCH_NUM)); $a = $n();
                $own = anim_people($d); $_GET['share'] = '1'; $out = anim_people($d); echo '@@', json_encode([$own, $out, $a === $n()], JSON_UNESCAPED_UNICODE);`], {cwd: ROOT, env, encoding: 'utf8', timeout: 60000, maxBuffer: 64e6});
            const i = String(p.stdout).indexOf('@@'); assert.ok(i >= 0, (p.stdout || p.stderr || '').slice(0, 600)); const [own, out, still] = JSON.parse(p.stdout.slice(i + 2)); assert.equal(still, true, 'rien n’est écrit');
            for (const [who, D] of [['dans l’app', own], ['pour partager', out]]) { const s = JSON.stringify(D); ['1666', '1667', 'LIEU-DE-L-ACTE', 'COIN-SECRET'].forEach(x => assert.ok(!s.includes(x), who + ' : ' + x)); ['1701', '1703', '1731', 'Treignac'].forEach(x => assert.ok(s.includes(x), who + ' manque : ' + x)); assert.equal(D.people.length ?? Object.keys(D.people).length, 4); }
        });

        console.log('🌳 Une grande base');
        // 1 023 fiches (10 générations), des mariages, les frères et sœurs d'un ancêtre lointain ; chaque acte lu est compté
        const N = 1023, people = [], places = {}, events = [], couples = []; for (let i = 1; i <= 40; i++) places[i] = [`Village${i}, 19000, Corrèze, France`, 45, 1];
        for (let i = 1; i <= N; i++) { const y = 1900 - 28 * Math.floor(Math.log2(i)) + i % 9; people.push({id: i, f: 'Jean', l: ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'][i % 4], g: i % 2 && i > 1 ? 'f' : 'm', by: y, dy: y + 60 + i % 20, bp: 1 + i % 40, dp: 1 + (i * 7) % 40, fa: 2 * i <= N ? 2 * i : null, mo: 2 * i + 1 <= N ? 2 * i + 1 : null, bt: String(y), dt: String(y + 60), occ: ''}); events.push([i, y, 'birth', 1 + i % 40], [i, y + 40, 'residence', 1 + (i * 3) % 40]); }
        for (let i = 1; 2 * i + 1 <= N; i++) couples.push([2 * i, 2 * i + 1, 1898 - 28 * Math.floor(Math.log2(i)), 1 + i % 40]);
        for (let k = 0; k < 6; k++) { people.push({...people[399], id: 2001 + k, by: 1660 + k, dy: 1730}, {...people[8], id: 2101 + k, fa: null, mo: null, by: 1661 + k, dy: 1731}); couples.push([2001 + k, 2101 + k, 1690 + k, 3]); }
        const base = {people, places, events, couples, root: 1}, reads = {n: 0}, api = async (a, q = {}) => a === 'anim_people' ? {...clone(base), events: count(clone(events)), couples: count(clone(couples))} : q.what === 'hidden' ? {living: [], private: []} : q.what === 'l18cpsrc' ? {rows: people.map(p => [p.id, p.id % 5])} : {rows: []};
        const count = L => L.map(r => { const id = r[0]; Object.defineProperty(r, 0, {get: () => { reads.n++; return id; }, enumerable: true, configurable: true}); return r; });
        const ext = load({LCNDA_APP: {api, state: {bootstrap: {startPersonId: 1}}, toast() {}}}), R = ext.diagramRender, from = (kind, key) => R.KINDS[kind].app.fill({kind, ...clone(R.KINDS[kind].sample())}, key); assert.ok(R?.KINDS.etbol && ext.diagramLot17, 'moteur chargé');
        await from('etbol', 'eight').catch(() => {}); // la base est lue et rangée une fois
        for (const [kind, key, name] of [['etbol', 'places', 'les villages de mes ancêtres'], ['etdisque', 'rich', 'la vie la mieux connue'], ['etpapillons', 'siblings', 'les frères et sœurs d’un ancêtre'], ['ettrousseau', 'longest', 'la vie aux maisons les plus nombreuses']])
            await t(`${name} (${kind}) : la liste des actes n’est pas relue pour chaque ancêtre`, async () => { reads.n = 0; const s = await from(kind, key); assert.ok(s.rows.length, 'des lignes'); assert.ok(reads.n < 12 * (events.length + couples.length), `${reads.n} lectures pour ${events.length + couples.length} actes`); });
        await t('les actes d’une personne : les siens, dans l’ordre, et un couple une seule fois', () => {
            const H = ext.diagramLot17.H, D = {events: [[1, 1800, 'a'], [2, 1801, 'b'], [1, 1790, 'c']], couples: [[1, 2, 1820], [3, 1, 1830], [4, 4, 1840]]}, J = v => JSON.stringify(v);
            assert.equal(J(H.eventsOf(D, 1)), J([D.events[0], D.events[2]])); assert.equal(J(H.couplesOf(D, 1)), J([D.couples[0], D.couples[1]])); assert.equal(H.couplesOf(D, 4).length, 1); assert.equal(H.eventsOf(D, 9).length, 0); assert.equal(H.eventsOf({}, 1).length, 0);
        });
        await t('des centaines de petites zones autour d’une carte : les traits se cherchent sans tout compter, à la même place', () => {
            const M = require(path.join(ROOT, 'assets/js/app-cartes-mots-core.js')), carre = (x, y, d) => [[x, y], [x + d, y], [x + d, y + d], [x, y + d]].flat(), real = Math.floor; let n = 0;
            const formes = []; for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) formes.push({cle: `z${j}-${i}`, nom: '', rings: [carre(150 + i * 25, 100 + j * 25, 25)], mot: 'Saint-Genest-et-Isson'});
            const place = () => M.place({L: 900, H: 800, formes, police: M.POLICES.main, max: 30, min: 9.2, petits: 'trait', taille: 13, nb: 60}); const r0 = place(); Math.floor = v => { n++; return real(v); }; let r; try { r = place(); } finally { Math.floor = real; }
            assert.ok(r.traits.length > 5, 'des traits : ' + r.traits.length); assert.deepEqual(r.traits.map(x => [x.f.cle, Math.round(x.x), Math.round(x.y)]), r0.traits.map(x => [x.f.cle, Math.round(x.x), Math.round(x.y)])); assert.ok(n < 2.5e6, n + ' calculs de case'); // la même entrée donne toujours le même compte
        });

        console.log('🧩 Des réglages et des textes abîmés');
        await t('un choix inconnu dans un fichier reprend celui de départ, quel que soit son nom', () => {
            for (const [kind, key] of [['eticeberg', 'sky'], ['etpapillons', 'wings'], ['etcarnet', 'teacher'], ['etetiquette', 'fabric'], ['etperforee', 'd2'], ['etmain', 'surf'], ['etcordes', 'noeud']]) for (const v of ['constructor', '__proto__', 'toString']) {
                const s = {kind, ...clone(R.KINDS[kind].sample())}; s.o = {...(s.o || {})}; delete s.o[key]; const want = R.svg(clone(s), 900); s.o[key] = v; const got = R.svg(s, 900);
                assert.ok(!/Dessin impossible|undefined/.test(got), `${kind}.${key} = ${v}`); assert.equal(got.length, want.length, `${kind}.${key} = ${v} : pas le dessin de départ`); assert.equal(s.o[key], v, 'le réglage reçu n’est pas changé');
            }
        });
        await t('un signe invisible interdit dans une image (copié d’un PDF) est retiré, le texte reste', () => {
            const s = {kind: 'columns', ...clone(R.KINDS.columns.sample())}, k = Object.keys(s.rows[0]).find(x => typeof s.rows[0][x] === 'string'); s.rows[0][k] = 'MAZ\ufffeAUD\uffff'; s.o = {...(s.o || {}), title: 'Les\ufffe années'}; const svg = R.svg(s, 900);
            assert.ok(!/[\ufffe\uffff]/.test(svg), 'signe interdit'); assert.ok(svg.includes('MAZAUD') && svg.includes('Les années'), 'le texte reste');
        });
        await t('une ligne du ticket sans nom porte son chiffre, dans la liste des morceaux', () => {
            const s = {kind: 'etticket', o: {}, rows: [{what: 'Enfance', value: '20 ans', unit: 'y'}, {what: '', value: '43 ans', unit: 'y'}, {what: '', value: '7 ans', unit: 'of'}]}, svg = R.svg(s, 900); assert.ok(!svg.includes('undefined')); assert.ok(svg.includes('Ligne : 43 ans') && svg.includes('Ligne : 7 ans'));
        });
    } finally { fs.rmSync(TMP, {recursive: true, force: true}); }
    console.log(`\n${pass} réussis, ${fail} ratés`); process.exit(fail ? 1 : 0);
})();
