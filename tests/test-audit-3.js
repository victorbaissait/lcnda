#!/usr/bin/env node
/* ✍️ Audit « ce que l'app écrit » : un texte saisi, collé ou reçu ressort entier et lisible partout, quel que soit ce qu'il contient
 * (chevrons, guillemets, « $1 », « ? », « constructor », caractères invisibles collés d'un PDF, retours à la ligne).
 *  1. 📊 Les tableaux (CSV) : un vrai nombre reste un nombre, le reste est du texte, une colonne reste une colonne.
 *  2. 📦 Les fichiers à base de XML (zip, MusicXML, XSPF, GPX, KML, dessins SVG, GEDCOM, ePub, ODT, EAD, agenda, contacts).
 *  3. ✳️ Le Markdown et le LaTeX : liens, notes de bas de page, mots entre chevrons.
 *  4. 🗝 Des noms qui sont aussi des mots de JavaScript, ou de la ponctuation (« ? », « (Marie »).
 *  5. 🧩 Les types d'œuvres, trésors, réglages enregistrés et projets reçus : rien ne se perd, une taille est un nombre.
 *  6. 📈 Les diagrammes : étiquette entière, motifs, dessin tout prêt d'un diagramme en code reçu (navigateur).
 *  7. ⏳ Un texte ou un fichier plein de répétitions (ligne de tirets, dessin importé) ne fige pas la fenêtre.
 *     node tests/test-audit-3.js            (SANS_NAVIGATEUR=1 : sans les essais 6b, 6c, 6d et 6e)
 */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const root = path.join(__dirname, '..');
const js = f => fs.readFileSync(path.join(root, 'assets/js', f), 'utf8');
const load = f => require(path.join(root, 'assets/js', f));
let fails = 0, done = 0;
const t = async (name, fn) => { try { await fn(); done++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m));
const CTRL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/, DIRTY = 'Zo\u0002é MAZAUD\u000b';
/** un dessin de quelques lignes qui en vaut 2^n : des <use> emboîtés */
const nest = n => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><defs><g id="a0"><rect width="1" height="1"/></g>${Array.from({length: n}, (_, i) => `<g id="a${i + 1}"><use href="#a${i}"/><use href="#a${i}"/></g>`).join('')}</defs><use href="#a${n}"/></svg>`;
/** un morceau de fichier, du premier texte au second (compris) */
const cut = (src, from, to) => { const i = src.indexOf(from); assert.ok(i >= 0, 'introuvable : ' + from); const j = src.indexOf(to, i + from.length); assert.ok(j >= 0, 'fin introuvable : ' + to); return src.slice(i, j + to.length); };
/** les balises d'un dessin : un attribut écrit deux fois, une balise mal fermée ou un attribut sans valeur rendent le fichier illisible */
function xmlFaults(s) {
    const out = [], st = [];
    for (const m of s.matchAll(/<(\/?)([a-zA-Z][\w:.-]*)((?:[^"'<>]|"[^"]*"|'[^']*')*)>/g)) {
        const [, end, name, attrs] = m; if (end) { if (st.pop() !== name) out.push('mal fermé ' + name); continue; }
        const seen = new Set(), rest = attrs.replace(/([\w:.-]+)\s*=\s*("[^"]*"|'[^']*')/g, (x, k) => { if (seen.has(k)) out.push(`${name} ${k} écrit deux fois`); seen.add(k); return ''; });
        if (/[\w:]/.test(rest)) out.push(`${name} : attribut sans valeur ${rest.trim().slice(0, 40)}`);
        if (!/\/\s*$/.test(attrs)) st.push(name);
    }
    if (CTRL.test(s)) out.push('caractère interdit'); if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(s)) out.push('& seul');
    return out.concat(st.length ? ['non fermé ' + st.join(' ')] : []);
}

/* ═════════ des fichiers de la page, joués sans navigateur ═════════ */
const any = (name = 'x') => new Proxy(function () { return any(name + '()'); }, {
    get: (o, k) => k === Symbol.toPrimitive || k === 'toString' ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : k === 'length' ? 0
        : ['textContent', 'innerHTML', 'value', 'className', 'id'].includes(k) ? '' : k === 'dataset' || k === 'style' ? {} : k === 'children' || k === 'childNodes' ? []
        : ['querySelectorAll', 'getElementsByTagName', 'getClientRects'].includes(k) ? () => [] : ['querySelector', 'closest', 'getContext'].includes(k) ? () => (k === 'getContext' ? any('2d') : null)
        : k === 'measureText' ? s => ({width: String(s).length * 7}) : k === 'getAttribute' ? () => null : k === 'width' || k === 'height' ? 100 : any(name + '.' + String(k)), set: () => true, has: () => true});
function page(files) {
    const store = {}, ls = {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: () => null, length: 0};
    const doc = {documentElement: any('html'), body: any('body'), head: any('head'), createElement: any, createElementNS: (n, x) => any(x), createTextNode: () => any('t'), createDocumentFragment: () => any('f'), addEventListener() {}, removeEventListener() {},
        querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, currentScript: null, readyState: 'complete', cookie: '', fonts: any('fonts'), title: '', hidden: false, dispatchEvent() {}};
    const none = class { observe() {} disconnect() {} unobserve() {} takeRecords() { return []; } }, quiet = {log() {}, warn() {}, error() {}, info() {}, debug() {}};
    const win = {document: doc, localStorage: ls, sessionStorage: ls, console: quiet, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
        performance: {now: () => 0, mark() {}, measure() {}}, Intl, URL, URLSearchParams, TextEncoder, TextDecoder, Blob, AbortController, Event: class {}, CustomEvent: class {}, MutationObserver: none, ResizeObserver: none, IntersectionObserver: none,
        CSS: {escape: s => String(s).replace(/[^\w-]/g, c => '\\' + c), supports: () => true}, location: {href: 'http://127.0.0.1/', hash: '', search: '', pathname: '/', origin: 'http://127.0.0.1'}, history: any('h'),
        navigator: {userAgent: 'node', language: 'fr', platform: 'linux', onLine: false}, matchMedia: () => ({matches: false, addEventListener() {}, addListener() {}}), getComputedStyle: () => any('cs'), HTMLElement: class {}, Element: class {}, Node: class {},
        Image: class {}, Audio: class {}, DOMParser: class { parseFromString() { return any('doc'); } }, XMLSerializer: class { serializeToString() { return ''; } }, FileReader: class {}, FormData: class { append() {} }, Worker: class { postMessage() {} }, Path2D: class {},
        crypto: globalThis.crypto, atob, btoa, structuredClone, queueMicrotask, addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
        fetch: async u => { const f = path.join(root, String(u).replace(/\?.*$/, '')); if (!/^(assets|data)\//.test(String(u)) || !fs.existsSync(f)) return {ok: false, status: 404, json: async () => ({}), text: async () => ''}; const b = fs.readFileSync(f); return {ok: true, status: 200, json: async () => JSON.parse(b), text: async () => b.toString(), headers: {get: () => null}}; }};
    win.window = win.self = win.globalThis = win; vm.createContext(win);
    for (const f of files) { try { vm.runInContext(js(f), win, {filename: f, timeout: 30000}); } catch (_) { /* un fichier qui veut une vraie page : sans lui */ } }
    return win;
}
const order = [...fs.readFileSync(path.join(root, 'index.php'), 'utf8').matchAll(/<script src="assets\/js\/([^"?]+)/g)].map(m => m[1]);

(async () => {
    /* ═════════ 1. 📊 les tableaux ═════════ */
    const N = load('heritage-suivi-nature.js'), S = load('app-tableur-engine.js');
    await t('1. 📒 Suivi : registre et observations (CSV) — les textes restent du texte, les nombres négatifs des nombres', () => {
        const reg = N.registerCsv([{iso: '2026-01-02', kind: 'achat', pet_id: 1, species: 'chien', ident: '=1+1', count: 2, party: '@x', note: '-12,5'}, {iso: '2026-01-03', kind: 'vente', pet_id: 1, species: 'chat', ident: '+33 6', count: 1, note: 'a;b'}], {nameOf: () => '=A1'});
        assert.ok(reg.includes(";'=A1;") && reg.includes(";'=1+1;") && reg.includes(";'@x;-12,5"), reg); assert.ok(reg.includes(";'+33 6;") && reg.includes('"a;b"'), reg);
        const dwc = N.toDarwinCore([{id: 'o1', iso: '2026-01-02', vern: '=1+1', count: 1, lat: -12.5, lon: 1.5, locality: 'Tulle, le pré', by: '@MAZAUD'}], {blur: 0, recordedBy: true}); assert.ok(dwc.includes(",'=1+1,") && dwc.includes(",'@MAZAUD") && dwc.includes('"Tulle, le pré"') && dwc.includes(',-12.5,'), dwc);
    });
    const D = page(order.filter(f => /^(heritage-diagram|heritage-metros|heritage-horloges|heritage-carte-styles)/.test(f))), R = D.LCNDA_EXT.diagramRender, clone = x => JSON.parse(JSON.stringify(x));
    await t('1b. 📈 Diagrammes (CSV) : un nom de série n’est pas une formule et ne coupe pas la colonne ; -250 reste un nombre', () => {
        const c = D.LCNDA_EXT.diagramsInternals.specCsv({v: 1, kind: 'columns', rows: [{label: 'Dette', s0: -250, s1: '=1+1'}, {label: 'Rente', s0: '-12,5', s1: 3}], series: [{name: '=cmd|calc'}, {name: 'Tulle; Uzerche'}], o: {}}).split('\n');
        assert.ok(c[1].startsWith(`Catégorie;'=cmd|calc;"Tulle; Uzerche"`), c[1]); assert.ok(c[2].startsWith("Dette;-250;'=1+1"), c[2]); assert.ok(c[3].startsWith('Rente;-12,5;3'), c[3]);
    });

    /* ═════════ 2. 📦 les fichiers XML ═════════ */
    await t('2. 📦 Un fichier fabriqué par l’app (zip) : ses parties XML sont lisibles, un fichier de la personne n’est pas touché', async () => {
        const z = await S.makeZip([{name: 'a.xml', data: `<a>${DIRTY}</a>`}, {name: 'b.bin', data: new Uint8Array([2, 11, 65])}, {name: 'c.txt', data: DIRTY}], 'application/zip'), got = await S.unzip(await z.arrayBuffer());
        assert.equal(await got.text('a.xml'), '<a>Zoé MAZAUD</a>'); assert.deepEqual([...await got.read('b.bin')], [2, 11, 65]); assert.equal(await got.text('c.txt'), DIRTY);
    });
    await t('2b. 🎵 🐾 Partition, liste de musique et traces : un caractère invisible ne rend pas le fichier illisible', () => {
        const T = [{name: DIRTY, tag: DIRTY, points: [[1600000000, 45, 1, 100], [1600000100, 45.1, 1.1, 101]]}], SU = load('app-suivi-core.js');
        const files = {'MusicXML': load('app-inattendues-2b-core.js').musicXml({notes: [{m: 60, d: 4}], beats: 4, bpm: 90}, {title: DIRTY, composer: DIRTY}), 'XSPF': load('app-musique-core.js').exportXSPF([{title: DIRTY, artist: DIRTY, album: DIRTY, duration: 12, path: '/a/b.mp3'}], DIRTY)};
        for (const k of Object.keys(SU).filter(k => /^to(GPX|KML)$/i.test(k))) files[k] = SU[k](T);
        assert.ok(Object.keys(files).length >= 4, Object.keys(files).join()); for (const [k, s] of Object.entries(files)) { assert.ok(!CTRL.test(s), k); assert.ok(s.includes('Zoé MAZAUD'), k); }
    });
    await t('2c. 📈 ✒ Dessins (diagrammes, dessin vectoriel) : une étiquette collée d’un PDF laisse le fichier SVG lisible', () => {
        const inj = o => { for (const k in o) { if (typeof o[k] === 'string' && /^(label|name|title|text|from|to)$/.test(k)) o[k] += '\u0002\u000bfin'; else if (o[k] && typeof o[k] === 'object') inj(o[k]); } };
        for (const k of ['pie', 'timeline', 'sankey', 'treemap', 'line']) { const s = {kind: k, ...clone(R.KINDS[k].sample())}; inj(s); assert.deepEqual(xmlFaults(String(R.svg(s, 700))), [], k); }
        const V = page(order.filter(f => /^heritage-vector/.test(f))).LCNDA_EXT.vectorInternals, v = V.docSvg({w: 300, h: 200, objs: [{id: 'a', type: 'text', x: 10, y: 10, w: 100, h: 60, text: DIRTY, fs: 14, fill: '#000'}]}); assert.deepEqual(xmlFaults(v), []); assert.ok(v.includes('Zoé MAZAUD'));
    });
    await t('2d. 🖼 Un dessin repris de l’écran est copié en XML (pas en HTML) dans les fichiers', () => {
        const LIST = ['heritage-diagram-cartes-plus11', 'heritage-diagram-fleuves', 'heritage-diagram-lot18a', 'heritage-diagram-lot18b', 'heritage-diagram-lot18c', 'heritage-diagram-plus-proche', 'heritage-diagram-tableau', 'heritage-diagram-voyage', 'heritage-diagram-plus7', 'heritage-idees36-a2', 'heritage-idees36-c',
            'heritage-successoral-plus2', 'heritage-suivi-plus', 'heritage-suivi-plus2', 'heritage-tresors-lot22', 'heritage-tresors-lot22b', 'heritage-battue-carte', 'heritage-catalogue-plus-b'];
        for (const f of LIST) { const s = js(f + '.js'); assert.ok(s.includes('new XMLSerializer().serializeToString('), f); assert.ok(!/(svg'\)|\bs|\bc2?|\bsvg)\??\.outerHTML/.test(s), f + ' : ' + (/.{60}(svg'\)|\bs|\bc2?|\bsvg)\??\.outerHTML.{20}/.exec(s) || [''])[0]); }
        assert.match(js('plus-famille-lettre.js'), /replace\(\/&nbsp;\/g, '&#160;'\)/); assert.match(js('heritage-diagram-fleuves.js'), /<g data-fb-job="1">/);
    });
    await t('2e. 🕯 Jours de souvenir (.ics) : un nom sur deux lignes reste dans sa ligne', () => {
        const X = {}; new Function('X', cut(js('heritage-tresors-lot23b.js'), 'X.ics = (', "+ '\\r\\n'; };"))(X);
        const s = X.ics([{id: 'b1', d: '1850-03-04', kind: 'b', text: 'Naissance de Zoé\nMAZAUD, \u0002dite « ; »'}], 'Les jours'); assert.deepEqual(s.split(/\r\n|\r|\n/).filter(l => l && !/^[A-Z-]+(;[A-Z=-]+)*:/.test(l)), []); assert.match(s, /SUMMARY:.*Zoé\\nMAZAUD\\, dite « \\; »/);
    });

    const php = findPhp([devBundledPhp()]) || 'php', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit3-')); fs.mkdirSync(path.join(dir, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'};
    const code = String.raw`
require getcwd() . '/lib/bootstrap.php'; init_empty_database();
foreach (['gedcom', 'echanges', 'family_book', 'recueil_plus', 'website', 'website_avance', 'art_engine', 'tresors'] as $f) { require_once getcwd() . "/lib/$f.php"; }
$api = (string) file_get_contents(getcwd() . '/api.php'); function export_person_allowed(array $p): bool { return true; } // personne de vivant dans cette base
foreach (['person_select', 'family_book_branch', 'family_book_person_set', 'family_book_life_label', 'automatic_biography', 'export_option_enabled', 'export_privacy_enabled'] as $n) { if (!function_exists($n) && preg_match('/\nfunction ' . $n . '\(.*?\n\}\n/s', $api, $m)) { eval($m[0]); } }
$pdo = db(); $R = []; $try = static function (string $k, callable $fn) use (&$R): void { try { $R[$k] = $fn(); } catch (Throwable $e) { $R[$k] = 'ERREUR ' . $e->getMessage() . ' ' . basename($e->getFile()) . ':' . $e->getLine(); } };
$bad = static fn(string $s): int => (int) preg_match_all('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $s);
$pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,occupation) VALUES(1,?,?,'female','deceased',1,?)")->execute(["Zo\x02é", "MAZAUD\x0B", "Lingère\x1F"]);
$pdo->prepare("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Note',?)")->execute(["Vu \x0Csur <illisible>\x02"]);
$pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,description) VALUES('person',1,(SELECT id FROM event_types ORDER BY id LIMIT 1),'1850',1850,?)")->execute(["Dé\x03claré"]);
$pdo->exec("INSERT INTO recueils(id,title,description,reference) VALUES(1,'Registre' || char(2),'Trouvé ' || char(12) || 'à Tulle','AD19' || char(11))");
$try('gedcom', static function () use ($pdo, $bad) { $sink = ['stream' => fopen('php://memory', 'w+'), 'version' => '7', 'media_prefix' => 'media/']; export_gedcom($pdo, $sink); rewind($sink['stream']); $t = (string) stream_get_contents($sink['stream']); return [$bad($t), str_contains($t, 'Zoé'), str_contains($t, '<illisible>')]; });
$try('ics', static fn() => echanges_ics_text("Zo\x02é ; a, b\nfin")); $try('vcard', static fn() => echanges_vcard_text("Zo\x02é ; a, b\nfin"));
$q = ['sections' => 'cover,preface,people,index,chronology', 'preface' => "Un \x02mot <illisible>", 'title' => "Les MAZAUD\x0B"]; $o = family_book_options($q); $m = family_book_model($pdo, $o, $q);
$zip = static function (string $bytes) use ($bad): array { $f = tempnam(sys_get_temp_dir(), 'a3'); file_put_contents($f, $bytes); $z = new ZipArchive(); $z->open($f); $n0 = 0; $out = []; for ($i = 0; $i < $z->numFiles; $i++) { $n = $z->getNameIndex($i); if (preg_match('/\.(xml|xhtml|opf|ncx)$/', $n)) { $n0++; if ($bad((string) $z->getFromIndex($i))) { $out[] = $n; } } } $z->close(); unlink($f); return [$n0 > 2, $out]; };
$try('epub', static fn() => $zip(family_book_epub($m, $o))); $try('odt', static fn() => $zip(family_book_odt($m, $o)));
$line = static fn(bool $plain) => trim(implode('|', array_filter(explode("\n", family_book_markdown($m, $o, $plain)), static fn($l) => str_contains($l, 'illisible')))); $try('md', static fn() => $line(false)); $try('txt', static fn() => $line(true));
$try('ead', static function () use ($pdo, $bad) { $s = recueils_ead($pdo)['xml']; return [$bad($s), str_contains($s, '>Registre<')]; });
$try('crumb', static function () { $site = ['settings' => ['lang' => 'fr'], 'avA' => website_avA_clean(['crumbs' => true]), 'pages' => [['id' => 'a', 'name' => 'Accueil', 'html' => ''], ['id' => 'b', 'name' => 'Le domaine vendu $1 et \\1', 'html' => '']]];
    return preg_match('#aria-current="page">([^<]*)#', website_avA_doc($site, 1, "<html><head></head><body>\n<p>corps</p></body></html>", null), $x) ? $x[1] : ''; });
$set = ['kinds' => ['work' => ['fiche' => ['on' => ['technique'], 'off' => ['notes'], 'gorder' => ['main', 'photos'], 'forder' => ['main' => ['date', 'title']]], 'custom' => [['key' => 'c1', 'label' => 'Encadreur', 'type' => 'list', 'choices' => ['a', 'b']]]]]];
$try('reglages', static function () use ($pdo, $set) { art_save_settings($pdo, ['key' => 'global', 'data' => $set]); art_save_settings($pdo, ['key' => 'presets', 'data' => ['list' => [['name' => 'Mon réglage', 'date' => '2026', 'data' => $set]]]]);
    return [art_setting($pdo, 'global'), art_setting($pdo, 'presets')['list'][0]['data']]; });
$try('colonnes', static function () use ($pdo) { art_save_type($pdo, ['key' => '', 'label' => 'Vitrail', 'def' => ['groups' => [['key' => 'main', 'label' => 'L’œuvre', 'zone' => 'main', 'fields' => [['key' => 'title', 'label' => 'Titre', 'type' => 'text'], ['key' => 'lignes', 'label' => 'Couches', 'type' => 'rows', 'cols' => [['key' => 'c1', 'label' => 'Matière', 'type' => 'text', 'choices' => ['a', 'b']]]]]]]]]);
    foreach (art_types_all($pdo)[0]['def']['groups'][0]['fields'] as $f) { if ($f['key'] === 'lignes') { return $f['cols'][0]['label'] ?? null; } } return null; });
$try('boites', static function () { $d = [['id' => 'l', 'kind' => 'chart', 'src' => ['who' => 'all', 'filters' => [['f' => 'year', 'op' => 'in', 'v' => [1850, 1860]]]], 'opts' => ['title' => 'Naissances']]]; $out = [];
    foreach ([1, 2, 3] as $n) { $d = [['id' => 'x', 'kind' => 'box', 'opts' => ['title' => 'Boîte'], 'children' => $d]]; $out[] = str_contains((string) json_encode(tresor_clean_data(['pieces' => $d])), '[1850,1860]'); } return $out; });
$try('photos', static function () use ($pdo, $api) { // un colis (GedZip, Gramps…) avec des photos aux noms de tous les jours
    preg_match_all('/\nfunction (gedimport_\w+)\(.*?\n\}\n/s', $api, $m, PREG_SET_ORDER); foreach ($m as $f) { if (!function_exists($f[1])) { eval($f[0]); } } if (!class_exists('GedNode') && preg_match('/\n(?:final )?class GedNode\b.*?\n\}\n/s', $api, $m)) { eval($m[0]); } foreach (['imports', 'layout_docs'] as $f) { require_once getcwd() . "/lib/$f.php"; }
    $d = dirname(MEDIA_DIR) . '/colis'; @mkdir($d . '/media', 0775, true); $names = ['Acte de naissance (Zoé).png', 'photo #2.png', "L'église & le pont.png", 'IMG_0001.png', 'Mariage%20LACOMBE.png']; $ged = "0 HEAD\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Jean /MAZAUD/\n";
    foreach ($names as $i => $n) { file_put_contents("$d/media/$n", base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==') . $i); $ged .= "1 OBJE\n2 FILE media/$n\n" . ($i ? '' : "2 TITL Naissance de Zoé\n"); } file_put_contents("$d/a.ged", $ged . "0 TRLR\n");
    import_gedcom_into_db($pdo, "$d/a.ged", $d); $files = count(glob(MEDIA_DIR . '/*.png')); import_gedcom_into_db($pdo, "$d/a.ged", $d); $out = [];
    foreach ($pdo->query('SELECT title, filename FROM media ORDER BY id LIMIT 5')->fetchAll(PDO::FETCH_ASSOC) as $x) { $out[] = [$x['title'], layout_src_ok('media/' . $x['filename']), is_file(MEDIA_DIR . '/' . $x['filename'])]; } return [$out, $files, count(glob(MEDIA_DIR . '/*.png'))]; });
$part = static function (string $src, string $name): string { return preg_match('/\nfunction ' . $name . '\(.*?\n\}\n/s', $src, $m) ? $m[0] : ''; };
$try('demi', static function () use ($part) { eval(str_replace(["function request_json(", "file_get_contents('php://input')"], ['function a3_request_json(', "\$GLOBALS['corps']"], $part((string) file_get_contents(getcwd() . '/lib/bootstrap.php'), 'request_json'))); $out = [];
    foreach (['{"name":"abc\ud83d","id":4}', '{"name":"a\ud83d\ude00b\ud83d c","id":4}', '{"name":"C:\\\\ud83d \u00e9 \ude00","id":4}', '{"name":"😀 é","id":4}', '{"name":'] as $c) { $GLOBALS['corps'] = $c; $out[] = a3_request_json(); } return $out; });
$try('extrait', static function () use ($part, $api) { if (!function_exists('transcription_excerpt')) { eval($part($api, 'transcription_excerpt')); } $t = str_repeat('né à Égletons, baptisé en l’église de Tulle, décédé à Uzerche ; ', 60) . 'témoin : Étienne MAZAUD, maréchal-ferrant. ' . str_repeat('été passé ; ', 60);
    return array_map(static fn($q) => mb_stripos(transcription_excerpt($t, $q), $q) !== false, ['mazaud', 'MAZAUD', 'étienne', 'ÉTIENNE', 'Tulle']); });
$try('balises', static function () { foreach (['textdocs', 'plus_famille'] as $f) { require_once getcwd() . "/lib/$f.php"; }
    $l = ['<img src="media/x.png"onerror="a()">', "<img src='media/x.png'/onerror='a()'>", '<img/onerror="a()"src="media/x.png">', '<img alt=">" src="media/x.png" onerror=a()>', '<img src=x onabort=1 onblur=1 onclick=1 onchange=1 onerror=a()>', '<img alt onx="b"error="a()">', '<img o onx="b"nerror="a()">', '<p onclick onx="b"=a()>x</p>', '<a title="x"href="&#106;avascript:a()">x</a>', '<a href="java&#13;script:a()">x</a>', '<a href="&#106avascript:a()">x</a>', '<p>x</p><script src=https://x.test/a.js ', '<base href=https://x.test/ ', '<textarea><p title="</textarea><img src="x"onerror="a()">"></textarea>', '<scrijavascript:pt src=//x.test/a.js>x', '<scr onx="b"ipt src=//x.test/a.js>x', '<b onx="b"ase href=//x.test/>',
        '<p class="a" style="color:#111">Né à <a href="https://x.test/?a=1&amp;b=2" title="le 6 mars">Tulle</a>, 3 < 5 <img src="media/a%20b.jpg" alt="« l’acte »"><br/></p>', '<p><img src="data:image/png;base64,iVBORw0KGgo=" alt=""></p>'];
    return array_map(static fn($f) => array_map(static fn($h) => $f($h), $l), ['website_defuse', 'textdoc_defuse', 'pfam_clean_html']); });
$try('feuille', static fn() => array_map(static fn($c) => website_css_clean($c), ['a{}</st<style>yle><img src=x onerror=a()>', 'a{}</sty<!--le><b>', 'a{}</styjavascript:le><b>', 'a{content:"<"} b>c{color:red} /* 1 < 2 */']));
echo '#R#', json_encode($R, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE), "\n";`;
    const out = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, env, encoding: 'utf8', maxBuffer: 64e6}), P = (() => { try { return JSON.parse(String(out.stdout).split('#R#')[1]); } catch (_) { console.log(String(out.stderr || out.stdout).slice(0, 600)); return {}; } })();
    await t('2f. 🌳 GEDCOM, agenda (.ics), contacts (.vcf) et instrument de recherche (EAD) : aucun caractère interdit, le texte entier', () => {
        assert.deepEqual(P.gedcom, [0, true, true]); assert.equal(P.ics, 'Zoé \\; a\\, b\\nfin'); assert.equal(P.vcard, 'Zoé \\; a\\, b\\nfin'); assert.deepEqual(P.ead, [0, true]);
    });
    await t('2g. 📕 Le livre de famille (ePub, OpenDocument) s’ouvre', () => { assert.deepEqual(P.epub, [true, []]); assert.deepEqual(P.odt, [true, []]); });

    await t('2h. 🖼 Photos d’un colis (GedZip, Gramps…) nommées « Acte (Zoé).png », « photo #2.png » : l’app sait les relire partout, le vrai nom reste le titre', () => {
        assert.deepEqual(P.photos, [[['Naissance de Zoé', true, true], ['photo #2', true, true], ["L'église & le pont", true, true], ['', true, true], ['Mariage LACOMBE', true, true]], 5, 5]);
    });

    /* ═════════ 3. ✳️ Markdown et LaTeX ═════════ */
    await t('3. ✳️ Livre de famille en Markdown : « <illisible> » reste visible ; en texte simple, il est écrit tel quel', () => { assert.match(P.md, /mot \\<illisible>/); assert.match(P.txt, /mot <illisible>/); });
    await t('3b. ✳️ Fiches : un lien avec des * ou des __ garde son adresse ; la barre inversée en LaTeX', () => {
        const src = js('heritage-fiches.js'), a = src.indexOf('    function md(src) {'), md = new Function('esc', src.slice(a, src.indexOf('\n    let sheets = ', a)) + '\nreturn md;')(esc), ex = new Function(/const ex = t => .*/.exec(src)[0] + '\nreturn ex;')();
        const h = md('[vu le 3](https://web.archive.org/web/2020*/https://exemple.fr/*) et [p](https://a.fr/a__b__c), **gras**'); assert.ok(h.includes('href="https://web.archive.org/web/2020*/https://exemple.fr/*"') && h.includes('href="https://a.fr/a__b__c"') && h.includes('<strong>gras</strong>'), h);
        assert.equal(ex('C:\\photos_{x}'), 'C:\\textbackslash{}photos\\_\\{x\\}');
    });
    await t('3c. ✍ Traitement de texte ↔ Markdown : la note de bas de page et l’adresse d’un lien reviennent entières', () => {
        const TX = load('app-texte-formats.js'), d = TX.newDoc(), note = 'Acte <illisible>, vu *deux* fois\nle 3 mai 1901', href = 'https://exemple.org/wiki/Mazaud_(homonymie)';
        d.sections = [{page: null, blocks: [TX.para([TX.run('Zoé MAZAUD'), {note: {id: 'n1', k: 'foot', text: note}}, TX.run(' : voir '), TX.run('la page', {href}), TX.run('.')]), TX.para([TX.run('Fin')])]}];
        const md = TX.toMarkdown(d), r = TX.fromMarkdown(md), B = (r.doc || r).sections[0].blocks; assert.equal(B.length, 2, md); assert.equal(B[0].runs.find(x => x.note).note.text, note.replace('\n', ' ')); assert.equal(decodeURIComponent(B[0].runs.find(x => x.href).href), href); assert.equal(B[0].runs.at(-1).x, '.');
    });
    await t('3d. 🌐 Site : une page nommée « … $1 … » garde son nom dans le fil d’Ariane', () => assert.equal(P.crumb, 'Le domaine vendu $1 et \\1'));
    await t('3e. 🌐 ✍ Pages de site, documents et lettres reçus : aucune balise ne garde d’action cachée, un texte ordinaire revient tel quel', () => {
        const V = `"[^"]*"|'[^']*'|[^\\s>"'][^\\s>]*`, A = `[^\\s/>][^\\s/>=]*`, attrs = h => [...h.matchAll(new RegExp(`<[a-z][^\\s/>]*((?:[\\s/]*${A}(?:\\s*=\\s*(?:${V}))?)*)`, 'gi'))].flatMap(m => [...m[1].matchAll(new RegExp(`(${A})(?:\\s*=\\s*(${V}))?`, 'g'))].map(x => [x[1].toLowerCase(), x[2] || '']));
        const own = '<p class="a" style="color:#111">Né à <a href="https://x.test/?a=1&amp;b=2" title="le 6 mars">Tulle</a>, 3 < 5 <img src="media/a%20b.jpg" alt="« l’acte »"><br/></p>', pic = '<p><img src="data:image/png;base64,iVBORw0KGgo=" alt=""></p>';
        assert.ok(Array.isArray(P.balises), String(P.balises)); P.balises.forEach((l, i) => { l.slice(0, -2).forEach(h => assert.ok(!attrs(h).some(([n, v]) => n.startsWith('on') || (/^(href|src)$/.test(n) && /script|&#/i.test(v))) && !/<(script|base)\b/i.test(h), h)); if (i < 2) assert.deepEqual(l.slice(-2), [own, pic]); else assert.equal(l.at(-1), pic); });
        P.feuille.slice(0, 3).forEach(c => assert.ok(!/<\s*\/?\s*style/i.test(c), c)); assert.equal(P.feuille[3], 'a{content:"<"} b>c{color:red} /* 1 < 2 */', 'une feuille de styles ordinaire revient telle quelle');
    });

    /* ═════════ 4. 🗝 des noms qui piègent ═════════ */
    const WORDS = ['constructor', '__proto__', 'toString'];
    await t('4. 📔 Carnets : un joueur, une épreuve, un endroit nommés comme un mot de JavaScript comptent comme les autres', () => {
        const C = load('app-carnets-vie-core.js'); for (const w of WORDS) {
            assert.equal(JSON.stringify(C.champions([{date: '2024-01-02', noel: 0, text: w + ' : 12\nDURAND : 3'}, {date: '2024-02-02', noel: 0, text: w + ' : 9\nDURAND : 1'}])[0].champions), JSON.stringify([w]));
            assert.deepEqual(Object.keys(C.bests([{date: '2024-01-02', event: w, value: '12:30'}, {date: '2025-01-02', event: w, value: '11:30'}])), [w]); }
        const W = page(['app-carnets-vie-core.js', 'heritage-carnets-vie-b.js']), U = {esc, T: fill, btn: () => '', empty: s => s, ids: v => [].concat(v || []).map(Number).filter(Boolean), personName: () => 'constructor', MONTHS: ['a'], dFr: s => s, layoutBtn: () => '', chart: () => ''};
        const run = (view, r) => { const recs = [{id: 3, ...r}], host = {querySelector: () => ({addEventListener() {}}), innerHTML: ''}; W.LCNDA_EXT.carnetsVieViews[view].render(host, {U, recs, items: [], D: {places: {}}, today: '2026-12-23', ro: false, def: {types: [{k: 'ouvrage', fields: [{k: 'state', o: [['bon', 'Bon']]}]}]}, byId: () => recs[0], entsOf: () => []}); return host.innerHTML; };
        for (const w of WORDS) { assert.ok(run('rangement', {title: 'Tente', data: {where: w}}).includes(`${w}</h3>`), w); run('cartons', {title: 'Carton 1', data: {t: 'carton', to_room: w}}); assert.ok(run('annees', {title: 'CP', data: {child_text: w}}).includes(w), w); }
        assert.ok(run('auteurs', {title: 'Napperon', data: {t: 'ouvrage', who: [1]}}).includes('constructor'));
        assert.match(js('heritage-suivi-soins.js'), /labs = rows\('lab'\), by = Object\.create\(null\)/);
    });
    await t('4a. 📍 Un lieu nommé comme un mot de JavaScript : pas de région ni de département inventés, pas d’arrêt', () => {
        const so = load('app-sources-ouvertes-6-core.js'), sp = load('heritage-successoral-plus8-core.js'); assert.equal(so.regionOf('Ferme, constructor, France'), null); assert.equal(so.regionOf({county: 'constructor'}), null); assert.equal(so.regionOf('Rouen, Seine-Maritime')?.dept, '76');
        assert.equal(sp.deptOf('Ferme, constructor'), ''); assert.equal(sp.deptOf('', 'constructor'), 'constructor'); assert.equal(sp.deptOf('Tulle, Corrèze'), 'Corrèze');
        const src = js('heritage-suivi.js'), n = new Function('s', 'placeOfObs', 'D', /const bySite = .*?;\s.*?\}\);/.exec(src)[0] + ' return bySite;')({obs: ['constructor', 'constructor', 'Étang']}, x => x, null); assert.deepEqual(Object.entries(n), [['constructor', 2], ['Étang', 1]]);
    });
    await t('4b. 🧭 Fiche : carte des lieux, repères de maternité, agenda (app.js)', () => {
        const src = js('app.js'), fn = n => { const i = src.indexOf(`\n    function ${n}(`), line = src.slice(i + 1, src.indexOf('\n', i + 1)); return /\}\s*$/.test(line) && !/\{\s*$/.test(line) ? line : cut(src, `\n    function ${n}(`, '\n    }'); }, cst = n => new RegExp('\\n    const ' + n + ' *=.*').exec(src)[0];
        const ctx = {window: {}, localStorage: {getItem: () => null, setItem() {}}, ansText: n => n + ' ans', num1: x => String(x), personName: p => p.name, empty: s => s, card: (a, b, c, h) => h, isPlottableEventPlace: () => false, eventPlaceLabel: e => e.lieu, i18n: fill}; vm.createContext(ctx);
        vm.runInContext([cst('escapeHtml'), cst('displayDate'), ...['plural', 'genealogyDatePoint', 'parsedGenealogyDate', 'timelineDateLabel', 'ageAtTimelineDate', 'timelineYearFraction', 'maternityGapKey', 'maternityGapStatuses', 'maternityGapStatusLabel', 'maternityTimeline', 'personMapListHtml', 'personEventMap'].map(fn), cst('icsEscape')].join('\n') + '\nthis.F = {maternityTimeline, personEventMap, icsEscape};', ctx);
        for (const w of [...WORDS, 'Tulle']) assert.match(ctx.F.personEventMap([{lieu: w, type_label: 'Naissance', date_text: '1850'}]), /1 événement/, w);
        const h = ctx.F.maternityTimeline({id: 1, birth_year: 1820, birth_date: '1820'}, [{id: 2, birth_year: 1845, birth_date: '1845 <vers>', name: 'MAZAUD'}, {id: 3, birth_year: 1850, birth_date: '1850 <vers>', name: 'DURAND'}], [], []); assert.ok(!h.includes('<vers>') && h.includes('&lt;vers&gt;'), h.slice(0, 200));
        assert.equal(ctx.F.icsEscape('Zo\u0002é ; a'), 'Zoé \\; a');
    });
    await t('4c. 👵 « Grand-parent raconte » : un proche dont le prénom est « ? », « (Marie » ou « * »', () => {
        const src = js('heritage-tresors-papiers.js'), i = src.indexOf("const MONTHS_RE = 'janvier"), k = src.indexOf('function storyFacts'), m = {exports: {}}; let e = src.indexOf('{', src.indexOf(')', k)), d = 0; for (; e < src.length; e++) { if (src[e] === '{') d++; else if (src[e] === '}' && !--d) { e++; break; } }
        new Function('module', "const fold = s => String(s || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().trim();\n" + src.slice(i, e) + '\nmodule.exports = storyFacts;')(m);
        const L = [{id: 1, first: 'Jeanne', gender: 'female', father: 2, mother: 3}, {id: 2, first: 'Louis', gender: 'male'}, {id: 3, first: '?', gender: 'female'}], tr = {byId: new Map(L.map(p => [p.id, p])), kids: new Map([[2, [1]], [3, [1]]]), fams: new Map()}, T = {ancestors: () => [{id: 2, gen: 1}, {id: 3, gen: 1}]}, story = 'Mon père est né à Tulle en 1880. Ma mère faisait le pain.';
        L[2].first = 'Marie'; const n = m.exports(T, tr, 1, story).length; assert.ok(n > 0); const said = m.exports(T, tr, 1, 'Marie est née à Uzerche en 1882.'); assert.ok(said.length && said.every(x => x.who.join() === '3' && x.kin === 'nommé'), 'un proche nommé par son prénom est reconnu : ' + JSON.stringify(said)); for (const w of ['?', '(Marie', '*', '[inconnue', 'Marie+']) { L[2].first = w; assert.equal(m.exports(T, tr, 1, story).length, n, w); }
    });
    await t('4d. 🏥 🏘 Un type d’événement ou un nom de famille avec des chevrons s’affiche tel qu’il est écrit', () => {
        const f = new Function('esc', 'T', 'num', 'cap', 'yTxt', 'kmTxt', 'row', 'more', 'SRC', 'refLinks', 'KIND_WORD', 'instDates', cut(js('heritage-histoire-autour.js'), 'function institutionsHtml(', '\n    }\n') + '\nreturn institutionsHtml;')(esc, fill, v => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : null), s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1), String, k => k + ' km', (i, h) => `<li>${h}</li>`, x => x, {institutions: () => ''}, () => '', {}, () => '');
        for (const named of [true, false]) { const h = f({acts: [{event: {year: 1880, type: 'visite <retour>', address: 'hospice'}, what: 'event', i: {n: 'Hôtel-Dieu', kinds: []}, km: 1, named, others: []}]}, {person: {gender: 'male'}}); assert.ok(!h.includes('<retour>') && h.includes('Visite &lt;retour&gt;'), h); }
        const src = js('heritage-research.js'), i = src.indexOf("i18n('familles : {list}'"); let j = i, d = 0; do { if (src[j] === '(') d++; if (src[j] === ')') d--; j++; } while (d || src[j - 1] !== ')');
        assert.equal(new Function('i18n', 'esc', 'v', 'return ' + src.slice(i, j))(fill, esc, {families: [{surname: 'MAZAUD <dit>', name: 'MAZAUD <dit>', last_name: 'MAZAUD <dit>', count: 1}]}).includes('<dit>'), false);
    });

    /* ═════════ 5. 🧩 œuvres, trésors, projets ═════════ */
    await t('5. 🎨 💎 Réglages enregistrés sous un nom, colonnes d’un tableau, pièce rangée dans une boîte : rien ne se perd à l’enregistrement', () => {
        assert.ok(Array.isArray(P.reglages), String(P.reglages)); assert.deepEqual(P.reglages[1], P.reglages[0]); assert.equal(P.colonnes, 'Matière'); assert.deepEqual(P.boites, [true, true, true]);
    });
    await t('5b. 🎨 💎 Ce qui a déjà été abîmé s’ouvre quand même, sans les cases vides', () => {
        const W = page(['heritage-artist-fields.js', 'heritage-artist.js', 'heritage-artist-panel.js', 'heritage-tresors.js', 'heritage-tresors-mes.js'].filter(f => order.includes(f) || fs.existsSync(path.join(root, 'assets/js', f)))), M = W.LCNDA_EXT.tresorMes;
        assert.equal(JSON.stringify(W.LCNDA_ART.noHoles({kinds: {work: {custom: [null, {key: 'c1'}], groups: [null]}}})), '{"kinds":{"work":{"custom":[{"key":"c1"}],"groups":[]}}}');
        const it = M.norm({id: 3, name: 'x', data: {pieces: [{id: 'c', kind: 'cols', children: [{id: 'l', kind: 'people', title: 'Mes maçons', src: {who: 'scope', filters: [null], limit: 8}, show: {mode: 'list', fields: [null, null], click: true}, opts: {}}, {id: null, kind: null, src: null}], src: {filters: []}, show: {fields: ['photo']}, opts: {n: 2}}]}});
        const p = it.data.pieces[0].children; assert.equal(p.length, 1); assert.deepEqual([...p[0].src.filters], []); assert.ok(p[0].show.fields.every(Boolean));
    });
    await t('5c. 🎨 Un type d’œuvre reçu : la largeur d’une colonne et le nombre de lignes sont des nombres ou des mots connus', () => {
        const W = page(order.filter(f => /^(heritage-artist|heritage-oeuvres|heritage-profils|app-ui\.js)/.test(f))), A = W.LCNDA_ART, X = '3" data-x="1', store = {pid: 1, items: [], links: [], people: [], settings: {}, person: {}, of: () => [], get: () => null, linksFrom: () => [], linksTo: () => [], customFields: () => [], customGroups: () => [], settingsFor: () => ({}), genderOf: () => '', personTitle: () => '', otherOf: () => ({}), byId: new Map()};
        A.define({key: 'essai', label: 'Essai', many: 'Essais', icon: '✦', domain: 'autre', userType: true, groups: [{key: 'main', label: 'Groupe', zone: 'main', fields: [{key: 'k1', label: 'Champ', type: 'longtext', rows: X, w: X}, {key: 'k2', label: 'Lignes', type: 'rows', cols: [{key: 'c1', label: 'Col', type: 'text', w: X}]}]}]});
        const h = String(A.formHtml(store, {id: 3, kind: 'essai', title: 'T', data: {k1: 'a', k2: [{c1: 'a'}]}}, {k1: 'a', k2: [{c1: 'a'}]})) + A.rowHtml({key: 'k2', label: 'Lignes', type: 'rows', cols: [{key: 'c1', label: 'Col', type: 'text', w: X}]}, {c1: 'a'}, 0);
        assert.ok(h.includes('Champ') && h.includes('ar-cell')); assert.ok(!h.includes('data-x="1'), (/.{80}data-x="1.{20}/.exec(h) || [''])[0]);
    });
    await t('5d. 🔬 Projet de l’Atelier reçu : ses sortes d’éléments passent par le même tri que les réglages importés', () => {
        const s = js('heritage-research.js'), line = n => s.split('\n').find(l => l.startsWith('    const ' + n + ' ')) || `const ${n} = {};`;
        const run = new Function('H', `const i18n = x => x, plural = () => '', toast = () => {}, saveCfg = () => {}; const CFG = {types: []}; const CUSTOM_FIELD_TYPES = [['text', '']], VIEW_RULES = {}; ${['okKey', 'FIELD_KINDS', 'str', 'READ', 'cleanTree'].map(line).join('\n')}\n${cut(s, '\n    function cleanCfg(', '\n    }\n')}\n${cut(s, '\n    function mergeImportedTypes(', '\n    }\n')}\nmergeImportedTypes(H); return CFG.types;`);
        const r = run(JSON.stringify({format: 'lcnda-atelier-projet', custom_types: [{key: 'x_ok', icon: '🧩', label: 'Tombe', fields: [{key: 'f1', type: 'text', label: 'Carré'}, {key: '"><i>', type: 'text', label: 'x'}]}, {key: '"><i>', label: 'x', fields: 5}, null, 7]}));
        assert.deepEqual(r.map(x => [x.key, x.fields.map(f => f.key)]), [['x_ok', ['f1']]]);
    });

    await t('5e. 🗺 « Ouvrir une vue copiée » : un code mal fait ne bloque ni la carte ni la liste des options', () => {
        const code = v => Buffer.from(JSON.stringify({v: 1, ...v}), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        for (const [v, name, n] of [[{x: [null]}, '', 0], [{x: [{id: 'b', name: 'x', effect: 'filter', conds: 'oups'}]}, '', 1], [{x: [{id: 'c', name: 'x', effect: 'filter', conds: [null]}]}, '', 1], [{s: {mapSurname: {a: 1}, mapZoom: [3]}}, '', 0],
            [{s: {mapSurname: 'MAZAUD'}, x: [{id: 'a', name: 'Mes meuniers', effect: 'filter', conds: [{f: 'surname', op: 'is', v: 'MAZAUD'}]}]}, 'MAZAUD', 1]]) {
            const w = page(['heritage-carte-options-plus.js']), st = {module: 'personnes'}; w.LCNDA_APP = {state: st, persistUiState() {}, setModule() {}, toast() {}}; const O = w.LCNDA_EXT.carteOptionsPlus;
            assert.equal(O.applyView(code(v)), true); assert.equal(st.mapSurname, name); assert.equal(O.entries().filter(x => String(x.k).startsWith('c:')).length, n);
        }
    });
    /* ═════════ 6. 📈 les diagrammes ═════════ */
    await t('5f. 🖌 Carte à dessiner reçue : le nom interne d’un calque ou l’alignement d’un texte ne devient jamais une balise dans le dessin exporté', () => {
        const w = page(['heritage-diagrams-render.js', 'heritage-carte-libre.js']), C = w.LCNDA_EXT.carteLibre, bad = '"><script>window.__lu=1</script><g a="', FC = features => ({type: 'FeatureCollection', features}), f = (type, coordinates, name) => ({type: 'Feature', geometry: {type, coordinates}, properties: {name}});
        const draw = (id, anchor) => C.renderSync({title: 'Valombre', view: {bbox: [1.18, 45.78, 1.42, 45.94], width: 900, height: 620}, layers: [{id: id + 1, type: 'heat', name: 'Chaleur', data: FC([f('Point', [1.25, 45.85], DIRTY)]), style: {}},
            {id: id + 2, type: 'source', name: 'Routes', data: FC([f('LineString', [[1.21, 45.81], [1.38, 45.9]], 'Vieux chemin')]), style: {role: 'line', labels: true, strokeWidth: 3}}, {id: id + 3, type: 'text', name: 'Courbe', style: {text: 'Vieux bourg', curve: 40, size: 20}}, {id: id + 4, type: 'text', name: 'Texte', style: {text: 'Moulin', x: 100, y: 100, anchor}}]}, {});
        const good = draw('c', 'end'), svg = draw(bad, bad); for (const s of [good, svg]) assert.deepEqual(xmlFaults(s), []);
        assert.match(good, /text-anchor="end"[^>]*><tspan[^>]*>Moulin/); assert.match(good, /textPath href="#[\w-]+c3"/); assert.match(good, /url\(#[\w-]+c1\)/); assert.ok(!/<script/.test(svg));
        assert.equal((svg.match(/<(?:g|text|path|circle|tspan)\b/g) || []).length, (good.match(/<(?:g|text|path|circle|tspan)\b/g) || []).length, 'le même dessin, au nom près');
    });
    await t('6. 📈 Une étiquette « 10 $& puis 5 $` » ressort entière ; les cartes à motifs font un fichier lisible', async () => {
        const label = 'Loyer 10 $& puis 5 $` fin', s = String(R.svg({kind: 'chrono', o: {uncertain: true}, rows: [{date: 'vers 1850', label}, {date: '1860', label: 'b'}]}, 700)); assert.ok(s.includes('Loyer 10 $&amp; puis 5 $` fin'), (/<title>[^<]*/.exec(s) || [''])[0]);
        for (const k of ['choropleth', 'bivarmap', 'dotdensity']) { const d = {kind: k, ...clone(R.KINDS[k].sample())}; R.svg(d, 700); for (let i = 0; i < 40 && String(R.svg(d, 700)).length < 20000; i++) await new Promise(r => setTimeout(r, 100)); const v = String(R.svg({...d, o: {...(d.o || {}), patterns: true}}, 700)); assert.deepEqual(xmlFaults(v).slice(0, 2), [], k); }
    });
    await t('5g. 😀 Un texte coupé au milieu d’un émoji : la fiche s’enregistre, seule la moitié d’émoji disparaît', () => {
        assert.deepEqual(P.demi, [{name: 'abc', id: 4}, {name: 'a😀b c', id: 4}, {name: 'C:\\ud83d é ', id: 4}, {name: '😀 é', id: 4}, []]);
        const emo = 'a' + '😀'.repeat(70), rep = v => (typeof v === 'string' ? (/^[-\d.,\s#]*$/.test(v) ? v : emo) : Array.isArray(v) ? v.map(rep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, /^(kind|type|id|key|from|to|color)$/.test(k) ? x : rep(x)])) : v);
        for (const k of ['violin', 'kinmatrix', 'spiral', 'accordion']) { const d = {kind: k, ...clone(R.KINDS[k].sample())}; d.rows = rep(d.rows); const v = String(R.svg(d, 700)); assert.ok(v.includes('😀'), k); assert.doesNotThrow(() => encodeURIComponent(v), k + ' : le dessin ne peut plus devenir une image'); }
    });
    await t('5h. 🔎 Recherche dans les transcriptions : l’extrait montre le mot cherché, même loin dans un texte plein d’accents', () => assert.deepEqual(P.extrait, [true, true, true, true, true]));
    await t('5i. 🎨 Refaire le dessin : une image reçue faite de milliers de groupes emboîtés est refusée sans empêcher le dessin ; un nom coupé garde des lettres entières', () => {
        load('app-refaire-core.js'); const RC = globalThis.LCNDA_EXT.refaireCore, g = n => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><g data-pc="ville:tulle" data-pn="${n}"><rect x="1" y="1" width="50" height="20" fill="#cc0000"/><text x="5" y="15">Tulle</text></g></svg>`;
        const href = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg">' + '<g>'.repeat(21000) + '</g>'.repeat(21000) + '</svg>'), rd = {v: 1, m: {'ville:tulle': {c: '#112233', img: {href}}}};
        const v = RC.apply(g('Tulle'), rd); assert.match(v, /fill="#112233"/); assert.ok(!v.includes('<image')); assert.equal(RC.stats(g('Tulle'), rd).used, 1);
        assert.ok(RC.svgHref(nest(4))); assert.equal(RC.svgHref(nest(24)), '', 'des symboles emboîtés qui figent la fenêtre');
        assert.doesNotThrow(() => encodeURIComponent(RC.named(g('x'.repeat(39) + '😀 fin')))); assert.equal(RC.clean({m: {'ville:tulle': {t: 'x'.repeat(599) + '😀'}}}).m['ville:tulle'].t, 'x'.repeat(599));
    });
    await t('5j. 🔗 Un lien coupé en plein « %3A », une image nommée « remise 50% » : la lecture continue', () => {
        const S4 = load('app-sources-ouvertes-4-core.js'), S5 = load('app-sources-ouvertes-5-core.js'), P4 = load('app-paniers-liens-core.js'), A = load('heritage-site-web-avb.js'), dl = 'https://www.delpher.nl/nl/tijdschriften/view?identifier=';
        assert.equal(S4.parseLink(dl + 'dts%3A2938').notice, 'dts:2938'); assert.equal(S4.parseLink(dl + 'dts%3A2938%3').notice, 'dts%3A2938%3');
        assert.equal(S5.parseLink('https://www.wikitree.com/wiki/Lacomb%C3%A9-12').wikitreeId, 'Lacombé-12'); assert.equal(S5.parseLink('https://www.wikitree.com/wiki/Lacomb%-12').wikitreeId, 'Lacomb%-12');
        assert.equal(P4.momentOf('https://example.org/v#t=50%25'), P4.momentOf('https://example.org/v#t=50%'));
        const alt = h => A.auditHtml(h, '').filter(x => x.kind === 'alt').map(x => x.guess); assert.deepEqual(alt('<h1>Tulle</h1><img src="media/rue-de-tulle.jpg"><img src="remise 50%.png">'), ['Rue de tulle', 'Remise 50%']);
    });
    await t('7. ⏳ Un texte ou un fichier plein de répétitions ne fige pas la fenêtre', () => {
        const run = (what, file, pattern, body) => { const r = spawnSync(process.execPath, ['-e', `const L = eval(require('fs').readFileSync(${JSON.stringify(path.join(root, 'assets/js', file))}, 'utf8').match(${pattern})[1]); console.log(JSON.stringify((${body})(L)))`], {timeout: 15000, encoding: 'utf8'}); assert.ok(!r.error, what + ' : plus de 15 secondes'); assert.equal(r.status, 0, what + ' : ' + String(r.stderr).slice(0, 300)); return JSON.parse(r.stdout); };
        assert.equal(run('publipostage, une ligne de tirets', 'heritage-layout.js', /\.replace\((\/\(\?:\\s\*\[,·–—\].*?\/g), '\$1'\)/, `L => ('<p>Né à Tulle. ' + '— '.repeat(30) + 'fin.</p>').replace(L, '$1').length + '|' + '<p>Né à Tulle, , —</p>'.replace(L, '$1')`), 15 + 60 + 8 + '|<p>Né à Tulle</p>');
        assert.deepEqual(run('texte en colonnes, un nom de commune très long', 'heritage-tableur.js', /const m = (\/\^\((?:\(\?:)?\[A-Z.*?\$\/)\.exec/, `L => [!!L.exec('SAINT-REMY-EN-BOUZEMONT-SAINT-GENEST-ET-ISSON'), [...L.exec('SAINT MARTIN Jean Pierre')].slice(1)]`), [false, ['SAINT MARTIN', 'Jean Pierre']]);
        for (const [what, file, pattern] of [['cadre reçu', 'heritage-cadres.js', /transform: (\/\^\(\?:\\s\*\(\?:matrix.*?\$\/),/], ['fond reçu', 'app-fond.js', /const SV_TR = (\/.*?\/);/], ['pictogramme reçu', 'app-apparence.js', /const T_OK = (\/.*?\/);/]]) assert.deepEqual(run(what, file, pattern, `L => [L.test('scale(1  1)  '.repeat(20) + '!'), L.test('translate(10 20) rotate(45 5 5)')]`), [false, true], what);
        assert.equal(run('dessin importé, une feuille de style', 'heritage-vector.js', /st\.textContent\)\.matchAll\((\/.*?\/g)\)/, `L => [...('.a  '.repeat(18) + '> g {} .b, .c{fill:red}').matchAll(L)].map(m => m[1]).join('|')`).trim(), '.b, .c');
        assert.equal(run('partition importée, une balise jamais fermée', 'app-musique-core.js', /const rx = (\/<!\\\[CDATA.*?\/g);/, `L => { L.lastIndex = 0; L.exec('<note ' + 'a="1" '.repeat(26)); return 1; }`), 1);
    });
    fs.rmSync(dir, {recursive: true, force: true});

    /* 6b. dans un navigateur : une petite page avec les seuls fichiers utiles (sans PHP ni base) */
    let chromium = null; if (process.env.SANS_NAVIGATEUR !== '1') { try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { /* pas de navigateur ici */ } } }
    if (!chromium) console.log('· 6b non jouée : pas de navigateur');
    else {
        const files = ['heritage-diagrams-render.js', 'heritage-site-web-blocs.js', 'heritage-diagram-code.js', 'heritage-carte-v2b.js'], srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(`<!doctype html><meta charset="utf-8"><title>essai</title>${files.map(x => `<script src="/assets/js/${x}"></script>`).join('')}`); }
            if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); fs.createReadStream(f).pipe(r); });
        await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${srv.address().port}/`, br = await chromium.launch(), pg = await br.newPage(); pg.setDefaultTimeout(120000);
        try {
            await pg.goto(base, {timeout: 120000});
            await t('6b. 📈 Diagramme en code reçu avec son dessin tout prêt : le dessin repasse par le nettoyage, et ses formes restent', async () => {
                const mine = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><script>window.__lu = 1</' + 'script><a href="javascript:void 0"><rect width="40" height="20" fill="#055dff" onclick="1"/></a><text x="5" y="40">Tulle</text></svg>';
                const s = await pg.evaluate(svg => window.LCNDA_EXT.diagramRender.svg({kind: 'codediagram', cdg: {lang: 'mermaid', src: 'pie\n"a" : 1'}, __cdg: {svg}}, 700), mine);
                assert.ok(s.includes('Tulle') && s.includes('#055dff'), s.slice(0, 400)); assert.ok(!/<script|onclick|javascript:/i.test(s), (/.{40}(<script|onclick|javascript:).{40}/i.exec(s) || [''])[0]);
                assert.deepEqual(await pg.evaluate(l => l.map(x => window.LCNDA_EXT.siteKit.cleanSvg(x).split('<use').length - 1), [nest(4), nest(24)]), [9, 0], 'des symboles emboîtés qui figent la fenêtre');
            });
            await t('6c. 🖼 Un dessin copié de la page avec une espace insécable et un caractère invisible devient une image', async () => {
                const r = await pg.evaluate(async () => { const box = document.createElement('div'); box.innerHTML = '<svg viewBox="0 0 40 20" width="40" height="20"><text x="2" y="12">Zo\u0002é&nbsp;!</text></svg>'; document.body.appendChild(box);
                    const c = await window.LCNDA_EXT.v2bToLayout.svgToCanvas(new XMLSerializer().serializeToString(box.firstChild), 40, 20).catch(e => ({width: 'non : ' + e.message})); return c.width; }); assert.equal(r, 40);
            });
            await t('6d. 🕰 💎 « Image (PNG) » de la chronologie et de « Mes trésors » : le navigateur de l’app rend bien une image', async () => {
                const one = (f, from) => { const s = js(f), i = s.indexOf(from); assert.ok(i >= 0, from); return s.slice(i, s.indexOf('\n    }\n', i) + 7); };
                const r = await pg.evaluate(async ([chrono, mine]) => {
                    const box = document.createElement('div'); box.id = 'chrono-body'; box.innerHTML = '<div class="chrono-bars-inner"><p>1850&nbsp;: naissance de Zoé<br>à Tulle</p></div>'; document.body.appendChild(box); const say = s => s, out = {};
                    const ask = async (k, fn) => { try { const b = await fn(); out[k] = b.type + (b.size > 200 ? '' : ' vide'); } catch (e) { out[k] = 'non : ' + e.message; } };
                    await ask('chrono', () => new Function('$', 'T', 'A', chrono + '\nreturn pngBlob;')(q => document.querySelector(q), say, () => ({graphExportCss: () => 'p{color:#000}'}))(1));
                    const host = document.createElement('div'); host.innerHTML = '<p>Les moulins de la Corrèze&nbsp;<br>1850</p>'; const I = {id: 1, name: 'Mes moulins', icon: '💎', data: {}};
                    await ask('tresor', async () => (await new Function('outNode', 'printCss', 'esc', 'i18n', 'T', mine + '\nreturn pngBlob;')(async () => ({it: I, page: {remove() {}}, host}), () => '', say, say, () => ({canvasPng: c => new Promise((ok, ko) => { try { c.toBlob(b => (b ? ok(b) : ko(new Error('vide'))), 'image/png'); } catch (e) { ko(e); } })}))(1)).blob);
                    return out;
                }, [one('app-chronologie.js', '    async function pngBlob('), one('heritage-tresors-mes-atelier.js', '    async function pngBlob(')]);
                assert.deepEqual(r, {chrono: 'image/png', tresor: 'image/png'});
            });
            await t('6e. 🎨 Refaire le dessin : les retouches d’un diagramme reçu passent par le tri avant d’arriver dans les réglages', async () => {
                for (const f of ['app-refaire-core.js', 'heritage-diagram-refaire.js']) await pg.addScriptTag({url: `${base}assets/js/${f}`});
                const r = await pg.evaluate(async list => { const E = window.LCNDA_EXT, out = [];
                    for (const rd of list) { document.body.innerHTML = '<div id="prev"></div><div id="el"></div>'; const prev = document.getElementById('prev'), el = document.getElementById('el'), spec = {kind: 'columns', rows: [{label: 'Tulle', value: 4}, {label: 'Uzerche', value: 7}], o: {title: 'Essai', rd}};
                        const api = {prev, spec: () => spec, changed() { api.redraw(); }, redraw() { prev.innerHTML = E.diagramRefaire.render(prev, () => E.diagramRender.svg(spec, 600)); E.diagramRefaire.after(prev, spec, api); }, id: () => 0, name: () => 'x', goTab() {}}; let bad = '';
                        try { E.diagramRefaire.pane(el, api); if (!E.diagramRefaire.stateOf(prev).m) api.redraw(); const k = E.diagramRefaire.stateOf(prev).m.pieces.find(p => /tulle/.test(p.key))?.key; E.diagramRefaire.choose(prev, [k]); } catch (e) { bad = e.message; }
                        out.push([bad, el.querySelectorAll('x-pwn').length, el.querySelector('[data-rf-n=dx]')?.value ?? 'pas de réglage']); }
                    return out; }, [{v: 1, m: {'a:tulle': {dx: 12}}}, {v: 1, m: {'a:tulle': {dx: '"><x-pwn>', dy: '"><x-pwn>'}}}, {v: 1, m: {'a:tulle': null, 'a:uzerche': 5}}, 7]);
                assert.deepEqual(r, [['', 0, '12'], ['', 0, '0'], ['', 0, '0'], ['', 0, '0']]);
            });
        } finally { await br.close(); srv.close(); }
    }
    console.log(`\n${done} réussi(s), ${fails} échec(s)`); process.exitCode = fails ? 1 : 0;
})();
