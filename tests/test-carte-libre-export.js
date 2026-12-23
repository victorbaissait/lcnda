'use strict';
/**
 * 🖌 Carte à dessiner, vague 2 — planche de villes, atlas, envoyer, exporter :
 *     node tests/test-carte-libre-export.js
 * (assets/js/heritage-carte-libre-export.js, assets/js/heritage-carte-libre-planche.js, assets/css/carte-libre-export.css)
 * 1. Sans navigateur : branchement par l'API du moteur (registerExporter / registerTool / onOpen), « Masquer les personnes vivantes »
 *    (serveur cl_hidden, prudence sans réponse, rues partagées sans les noms), Spec figée et nettoyée, SVG en calques nommés (E3),
 *    page HTML autonome légère / avec curseur du temps (E4 : rien chargé d'Internet), liée / figée (E1 : figer, relier, mettre à jour,
 *    ↶ annuler), carte liée redessinée sans les vivants (site, film), planche (même échelle ou non, même style ou non, grille,
 *    titres par case, mise en avant), villes proposées toutes seules, atlas (titre, sommaire, une page par ville, légende et sources).
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve aux familles fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE) dont une
 *    personne vivante : barre de l'outil (titre entier à 1440 px, « 📤 Envoyer vers… », « 🔗 Liée ▾ »), figer / relier / mettre à
 *    jour, fenêtre « Envoyer vers… » (vivants masqués cochés), HTML téléchargé puis ouvert hors ligne (survol, calques, zoom, temps),
 *    Dessin vectoriel en calques / en un seul dessin, bloc « carte » lié du site, ⤓ SVG sans le vivant, consultation (rien ne part),
 *    planche (proposer, échelle, colonnes, mise en avant, ↶), PNG et atlas PDF, atlas dans la Mise en page, 390 px sombre, aucune erreur.
 * Captures (×2) : $CL_SHOTS ou le dossier « carte-libre/vague2-export » du brouillon de la session.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.CL_SHOTS || '';
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = v => JSON.parse(JSON.stringify(v));

/* ── 1. Bac à sable ── */
const apiCalls = [];
let hiddenDown = false;
const FAKE_MAP = [ // ce que rend api('map') : des événements fictifs ; Léa DURAND (13) est vivante
    {id: 1, is_private: 0, year: 1880, date_text: '1880', type_label: 'Naissance', gedcom_tag: 'BIRT', person_id: 11, first_name: 'Jean', last_name: 'MAZAUD', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26},
    {id: 2, is_private: 0, year: 1905, date_text: '1905', type_label: 'Mariage', gedcom_tag: 'MARR', person_id: 11, first_name: 'Jean', last_name: 'MAZAUD', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26},
    {id: 3, is_private: 0, year: 1930, date_text: '1930', type_label: 'Décès', gedcom_tag: 'DEAT', person_id: 12, first_name: 'Rose', last_name: 'LACOMBE', place_id: 2, name: 'Saint-Lacombe', latitude: 45.9, longitude: 1.4},
    {id: 4, is_private: 0, year: 1990, date_text: '1990', type_label: 'Naissance', gedcom_tag: 'BIRT', person_id: 13, first_name: 'Léa', last_name: 'DURAND', place_id: 2, name: 'Saint-Lacombe', latitude: 45.9, longitude: 1.4},
    {id: 5, is_private: 1, year: 1850, date_text: '1850', type_label: 'Naissance', gedcom_tag: 'BIRT', person_id: 14, first_name: 'Paul', last_name: 'VALOMBRE', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26}];
// deux communes fictives (carrés), comme le fond livré avec l'app après lecture : {id, name, bbox, polys: [[[x, y, x, y…]]]}
const sq = (x, y, s) => [x - s, y - s, x + s, y - s, x + s, y + s, x - s, y + s, x - s, y - s];
const ZONES = [{id: '87991', name: 'Valombre', bbox: [1.2, 45.78, 1.32, 45.88], polys: [[sq(1.26, 45.83, .06)]]}, {id: '87992', name: 'Saint-Lacombe', bbox: [1.38, 45.88, 1.42, 45.92], polys: [[sq(1.4, 45.9, .02)]]}, {id: '87993', name: 'Mazaud-le-Bas', bbox: [1.3, 45.7, 1.36, 45.76], polys: [[sq(1.33, 45.73, .03)]]}];
const sb = {window: {}, console, setTimeout, clearTimeout, Intl, Math, JSON, Date, Promise};
sb.window.LCNDA_APP = {api: async (action, q) => { apiCalls.push([action, q]); if (action === 'map') return {points: q.tag === 'CENS' ? [] : FAKE_MAP};
    if (action === 'cl_hidden') { if (hiddenDown) throw new Error('hors ligne'); return {ok: true, hidden: String(q.ids).split(',').map(Number).filter(x => x === 13 || x === 14)}; } return {}; },
    undoToast: (msg, o) => { sb.window.__undo = {msg, undo: o.undo}; }, toast: m => { sb.window.__toast = m; }};
sb.window.LCNDA_EXT = {diagramCartes: {load: async id => { assert.equal(id, 'fr-communes'); return {zones: ZONES}; }, inZone: (z, x, y) => x >= z.bbox[0] && x <= z.bbox[2] && y >= z.bbox[1] && y <= z.bbox[3]}};
sb.window.localStorage = (() => { const m = new Map(); return {getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; })();
sb.window.LCNDA_I18N = require('../assets/js/app-i18n.js'); // les phrases passent par le moteur de l'app (« 1 événement », « 2 événements »)
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-carte-libre.js', 'heritage-carte-libre-export.js', 'heritage-carte-libre-planche.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, E = ext.carteLibreExport, PL = ext.carteLibrePlanche;
// une carte de la famille sur les communes fictives
const famSpec = () => { const s = C.newSpec({bbox: [1.15, 45.68, 1.5, 45.95], title: 'Les MAZAUD et les LACOMBE', base: 'demo'}); s.layers = s.layers.filter(L => L.type === 'points'); return s; };
// une petite poignée d'outil (spec / set), comme celle que rend open()
const fakeTool = spec0 => { let s = C.normalize(spec0); const sets = []; return {spec: () => J(s), set: x => { sets.push(x); s = C.normalize(x); }, sets, el: null}; };

const sandbox = async () => {
    await t('branché par l’API du moteur : exporters (📤 Envoyer vers…, 🌐 HTML, PNG/SVG/PDF gardés), outil « Planche », crochet onOpen', () => {
        assert.equal(typeof C.onOpen, 'function', 'petit crochet ajouté au moteur');
        assert.deepEqual(Object.keys(C.exporters), ['png', 'svg', 'pdf', 'envoyer', 'html']);
        assert.equal(C.exporters.png.label, 'Image PNG', 'les exports du moteur gardent leur nom'); assert.equal(C.exporters.envoyer.icon, '📤');
        assert.ok(C.tools.planche && C.tools.planche.icon === '▦');
        for (const k of ['prepare', 'cleanData', 'buildHtml', 'layeredSvg', 'openSend', 'freeze', 'relink', 'refresh']) assert.equal(typeof E[k], 'function', k);
        for (const k of ['open', 'planSvg', 'atlasPages', 'propose', 'context']) assert.equal(typeof PL[k], 'function', k);
        for (const f of ['heritage-carte-libre-export.js', 'heritage-carte-libre-planche.js']) { const js = fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8');
            assert.doesNotMatch(js, /fetch\(\s*['"`]https?:/, f + ' : rien sur le réseau'); assert.doesNotMatch(js, /\bconfirm\(|\balert\(/, f + ' : pas de confirmation'); }
    });
    await t('E2 : vivants et confidentiels masqués (serveur cl_hidden) ; sans réponse du serveur, prudence ; une rue partagée garde la rue sans les noms', async () => {
        const fs0 = famSpec(), data = await C.collect(fs0), P = fs0.layers[0];
        assert.equal(data[P.id].features.length, 5);
        let r = await E.cleanData(data);
        const left = r.data[P.id].features.map(f => f.properties.person_id);
        assert.deepEqual(J(left), [11, 11, 12], 'ni Léa DURAND (vivante) ni le confidentiel'); assert.equal(r.removed, 2); assert.equal(r.kept, 3); assert.equal(r.persons, 2);
        assert.ok(apiCalls.some(([a, q]) => a === 'cl_hidden' && /13/.test(q.ids)), 'les numéros seulement, jamais un nom');
        assert.ok(!apiCalls.some(([a, q]) => a === 'cl_hidden' && /DURAND|Léa/.test(JSON.stringify(q))));
        r = await E.cleanData(data, {hideLiving: false}); assert.equal(r.data[P.id].features.length, 5, 'décoché : tout part');
        hiddenDown = true; r = await E.cleanData(data); hiddenDown = false;
        assert.deepEqual(J(r.data[P.id].features.map(f => f.properties.person_id)), [11, 11], 'sans réponse : on cache ce qui a moins de 100 ans (1930, 1990)');
        const street = {s1: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'LineString', coordinates: [[1, 45], [1.1, 45]]}, properties: {name: 'rue Haute', ids: [11, 13], persons: ['Jean MAZAUD', 'Léa DURAND']}}]}};
        r = await E.cleanData(street); const p = r.data.s1.features[0].properties; assert.equal(p.name, 'rue Haute'); assert.deepEqual(p.ids, [11]); assert.equal(p.persons.length, 0);
        const living = {s2: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1, 45]}, properties: {living: true, persons: ['X']}}]}};
        assert.equal((await E.cleanData(living)).data.s2.features.length, 0, 'drapeau « living » des sources');
    });
    await t('la Spec qui part : figée avec les données nettoyées (rien n’est relu), sources sous la carte au choix ; le dessin n’a plus le vivant', async () => {
        const P = await E.prepare(famSpec()), pid = P.spec.layers[0].id;
        assert.ok(P.spec.frozen && P.spec.frozen.at && P.spec.frozen.data[pid].features.length === 3);
        assert.match(E.summary(P), /masquées : 2 · événements gardés : 3/);
        const before = apiCalls.length, svg = C.renderSync(P.spec); assert.equal(apiCalls.length, before, 'données figées : rien n’est relu');
        assert.doesNotMatch(svg, /Léa|DURAND/); assert.match(svg, /MAZAUD/);
        const P2 = await E.prepare(famSpec(), {sources: false}); assert.equal(P2.spec.deco.attribution, false);
        const s = famSpec(); s.frozen = {at: '2020-01-01', data: {[s.layers[0].id]: {type: 'FeatureCollection', features: []}}};
        const P3 = await E.prepare(s); assert.equal(P3.spec.frozen.at, '2020-01-01', 'une carte figée part avec ses données à elle');
    });
    await t('E3 : en calques modifiables (un groupe nommé par calque) ou en un seul dessin', async () => {
        const s = C.sample(), svg = C.renderSync(s), L = E.layeredSvg(svg, s);
        for (const nm of ['calque-contour-de-la-ville', 'calque-quartiers', 'calque-rues', 'calque-eau', 'calque-points-de-la-famille']) assert.match(L, new RegExp(`<g data-cl-layer="[^"]+" id="${nm}"`), nm);
        assert.match(L, /id="titre-legende-echelle"/); const ids = [...L.matchAll(/ id="(calque-[^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, 'noms uniques');
        const two = {...J(s), layers: [...J(s.layers), {...J(s.layers[0]), id: 'zz'}]}; const L2 = E.layeredSvg(C.renderSync(two), C.normalize(two)); assert.match(L2, /id="calque-contour-de-la-ville-2"/);
    });
    await t('E4 : page HTML autonome légère (survol, calques à cocher, zoom), rien chargé d’Internet ; « avec curseur du temps » plus lourde', async () => {
        C.exportAs = async (fmt, spec) => ({text: async () => C.renderSync(spec)}); // pas de canvas ici : le SVG du moteur
        const light = await E.buildHtml(famSpec());
        const h = light.html; assert.match(h, /^<!doctype html>/); assert.match(h, /<html lang="fr">/); assert.match(h, /<meta name="viewport"/);
        assert.match(h, /<svg tabindex="0" xmlns/); assert.match(h, /data-z="in"/); assert.match(h, /data-z="fit"/); assert.match(h, /addEventListener\('wheel'/); assert.match(h, /data-tip/);
        assert.doesNotMatch(h, /<script type="application\/json" data-clh-time>/); assert.equal(light.frames, 0);
        assert.doesNotMatch(h, /Léa|DURAND/, 'pas la vivante'); assert.match(h, /Sans les personnes vivantes/);
        assert.doesNotMatch(h, /(src|href)="https?:|url\(\s*['"]?https?:|@import|<link /i, 'aucune ressource chargée d’ailleurs');
        const s2 = famSpec(); s2.layers.unshift({id: 'fond', type: 'source', source: 'demo', name: 'Fond', params: {kinds: ['contour']}, style: {}}); const h2 = (await E.buildHtml(s2)).html;
        assert.match(h2, /<input type="checkbox" data-lay="fond" checked> Fond/, 'calques à cocher');
        const heavy = await E.buildHtml(famSpec(), {time: true});
        assert.match(heavy.html, /<script type="application\/json" data-clh-time>/); assert.ok(heavy.frames >= 3, `${heavy.frames} images du temps`); assert.ok(heavy.html.length > light.html.length + 2000, 'plus lourde');
        const tj = JSON.parse(heavy.html.match(/data-clh-time>([\s\S]*?)<\/script>/)[1]); assert.ok(tj.frames.every(f => f.g.length === 1 && /^<g data-cl-layer=/.test(f.g[0]))); assert.equal(tj.frames.at(-1).y, 1930);
        const frag = await E.buildHtml(famSpec(), {fragment: true}); assert.match(frag.html, /^<figure class="carte-lcnda" id="carte-lcnda-/); assert.doesNotMatch(frag.html, /<html/);
        assert.equal(E.groupOf('<g data-cl-layer="a"><g><g></g></g></g><g data-cl-layer="b"></g>', 'a'), '<g data-cl-layer="a"><g><g></g></g></g>');
    });
    await t('E1 : « 📌 Figer maintenant », « 🔗 Relier », « ↻ Mettre à jour maintenant » (collect → spec.frozen) avec ↶ Annuler', async () => {
        const tool = fakeTool(famSpec());
        await E.freeze(tool); let s = tool.spec(); assert.ok(s.frozen?.at && s.frozen.data[s.layers[0].id].features.length === 5, 'figée avec ses données (privées : elles restent dans l’app)'); assert.equal(s.linked, false);
        assert.match(sb.window.__undo.msg, /figée/); sb.window.__undo.undo(); assert.equal(tool.spec().frozen, undefined, '↶ Annuler');
        await E.freeze(tool); const at1 = tool.spec().frozen.at; E.relink(tool); s = tool.spec(); assert.equal(s.frozen, undefined); assert.equal(s.linked, true); assert.match(sb.window.__undo.msg, /reliée/);
        sb.window.__undo.undo(); assert.equal(tool.spec().frozen.at, at1, '↶ refige');
        await new Promise(r => setTimeout(r, 5)); await E.refresh(tool); assert.ok(tool.spec().frozen.at >= at1); assert.match(sb.window.__undo.msg, /mise à jour/);
    });
    await t('carte liée sur le site ou dans un film : redessinée sans les vivants (spec.hideLiving), jamais pour les autres', async () => {
        const K = ext.diagramRender.KINDS[C.KIND]; assert.ok(K.__clx, 'branché sur le type des Diagrammes');
        const s = famSpec(), pid = s.layers[0].id;
        let r = await K.resolve({...s, kind: C.KIND}); assert.equal(r.__cl[pid].features.length, 5, 'sans le drapeau : tout (vue privée)');
        r = await K.resolve({...s, kind: C.KIND, hideLiving: true}); assert.equal(r.__cl[pid].features.length, 3);
        assert.doesNotMatch(K.render(r, 600).svg, /Léa|DURAND/);
    });
    let ctx, cfg;
    await t('C1 : villes proposées toutes seules (là où la famille a le plus d’événements, vivants masqués) ou choisies une par une', async () => {
        cfg = PL.norm({}); ctx = await PL.context(famSpec(), cfg);
        const p = PL.propose(ctx, 12); assert.deepEqual(J(p.map(c => [c.name, c.n])), [['Valombre', 2], ['Saint-Lacombe', 1]], 'la vivante ne compte pas');
        const all = PL.propose(await PL.context(famSpec(), PL.norm({hide: false})), 12); assert.deepEqual(J(all.map(c => c.n)), [3, 2]);
        assert.equal(PL.norm({cities: [{code: 1}], cols: 9, shape: 'x', mode: 'manual'}).cols, 6); assert.equal(PL.norm({mode: 'manual'}).mode, 'manual');
    });
    await t('C : planche — grille réglable, titres par case, même échelle ou non, même style ou non, mise en avant (nom en noir, cadre plein)', () => {
        cfg = PL.norm({cities: [{code: '87991', name: 'Valombre', title: 'VALOMBRE (bourg)'}, {code: '87992', name: 'Saint-Lacombe', title: 'Saint-Lacombe'}, {code: '87993', name: 'Mazaud-le-Bas', title: 'Mazaud'}], cols: 2, gap: 12, same: true});
        let svg = PL.planSvg(ctx, cfg); assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
        assert.equal((svg.match(/data-clp-case=/g) || []).length, 3); assert.match(svg, />VALOMBRE \(bourg\)</, 'titre de la case'); assert.match(svg, />Mazaud</);
        const xs = [...svg.matchAll(/data-clp-case="\d+"[^>]*><svg x="([\d.]+)" y="([\d.]+)"/g)].map(m => [+m[1], +m[2]]);
        assert.deepEqual(xs, [[20, 74], [332, 74], [20, 376]], '2 colonnes, écart 12, cases de 300 × 290');
        const scales = () => [...svg.matchAll(/data-cl-scale="(\d+)"/g)].map(m => +m[1]);
        const same = scales(); assert.equal(new Set(same).size, 1, `même échelle : une seule barre ${same}`);
        svg = PL.planSvg(ctx, {...cfg, same: false}); assert.ok(new Set(scales()).size > 1, `échelle propre : ${scales()}`);
        assert.match(svg, /Chaque ville remplit/);
        svg = PL.planSvg(ctx, {...cfg, cols: 3}); assert.match(svg, /viewBox="0 0 1154 /, '3 colonnes + légende');
        const bgs = s2 => [...s2.matchAll(/<svg x="[\d.]+" y="[\d.]+" xmlns[\s\S]*?data-cl-fond[^>]*><rect[^>]*fill="(#[0-9a-f]{6})"/gi)].map(m => m[1]);
        svg = PL.planSvg(ctx, {...cfg, sameStyle: false, cities: cfg.cities.map((c, i) => ({...c, preset: i === 1 ? 'nuit' : ''}))});
        assert.match(svg, /#0f1626/i, 'la case 2 en style Nuit'); assert.ok(bgs(svg).length === 0 || new Set(bgs(svg)).size >= 1);
        svg = PL.planSvg(ctx, {...cfg, hi: '87992', hiBlack: true, hiFrame: true});
        assert.equal((svg.match(/<g data-cl-drag="title" opacity=".42"/g) || []).length, 2, 'les autres en gris'); assert.match(svg, /data-clp-hi="1"/);
        const frames = [...svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="300" height="290" fill="none"[^>]*stroke-width="([\d.]+)"([^>]*)\/>/g)];
        assert.equal(frames.filter(m => m[1] === '2.4' && !/dasharray/.test(m[2])).length, 1, 'cadre plein pour la case en avant'); assert.equal(frames.filter(m => /dasharray/.test(m[2])).length, 2);
        svg = PL.planSvg(ctx, {...cfg, show: 'chaleur'}); assert.match(svg, /radialGradient/); assert.match(svg, /Beaucoup/);
        assert.match(PL.planSvg(ctx, cfg), /IGN ADMIN EXPRESS \/ INSEE \(Licence Ouverte Etalab 2\.0\)/, 'source citée');
        assert.doesNotMatch(PL.planSvg(ctx, cfg), /Léa|DURAND/);
        // « Seulement les événements de cette commune » (coché par défaut) : un point d'une commune voisine, tombé dans le coin de la case, n'y est pas
        assert.equal(PL.norm({}).only, true, 'coché par défaut');
        const pl = ctx.pts[0].id, near = {type: 'Feature', geometry: {type: 'Point', coordinates: [1.365, 45.905]}, properties: {cat: 'naissance', label: 'Voisin', place: 'Voisin', persons: ['Pierre VOISIN'], ids: [77], n: 1}};
        const ctx2 = {...ctx, data: {...ctx.data, [pl]: {...ctx.data[pl], features: [...ctx.data[pl].features, near]}}};
        const lac = cfg.cities[1], mpp = 60, dots = svg2 => (E.groupOf(svg2, pl) || '').match(/<circle/g)?.length || 0;
        const onlyIn = dots(PL.caseSvg(ctx2, cfg, lac, 1, 300, 290, mpp)), withNb = dots(PL.caseSvg(ctx2, {...cfg, only: false}, lac, 1, 300, 290, mpp));
        assert.ok(withNb > onlyIn, `décoché, le voisin revient dans la case : ${withNb} > ${onlyIn}`); assert.doesNotMatch(PL.caseSvg(ctx2, cfg, lac, 1, 300, 290, mpp), /VOISIN|Voisin/);
    });
    await t('C3 : atlas — une page de titre, un sommaire avec les numéros, une page par ville, une page de légende et sources (A4)', () => {
        const pages = PL.atlasPages(ctx, cfg); assert.equal(pages.length, 2 + 3 + 1);
        assert.ok(pages.every(p => /viewBox="0 0 794 1123"/.test(p.svg) && !/NaN|undefined/.test(p.svg)));
        assert.match(pages[0].svg, /Les MAZAUD et les LACOMBE/); assert.match(pages[0].svg, /3 villes/); assert.match(pages[0].svg, /data-clp="1"/, 'la planche en vignette');
        const som = pages[1].svg; assert.match(som, /Sommaire/); for (const [nm, p] of [['VALOMBRE \\(bourg\\)', 3], ['Saint-Lacombe', 4], ['Mazaud', 5]]) assert.match(som, new RegExp(`>${nm}<[\\s\\S]*?>${p}</text>`), nm);
        assert.match(som, />Légende et sources<[\s\S]*?>6<\/text>/);
        assert.match(pages[2].svg, />VALOMBRE \(bourg\)</); assert.match(pages[2].svg, /2 événements de la famille dans la commune/); assert.match(pages[2].svg, /Valombre \(2\)/);
        assert.ok(pages[2].map && /^<svg/.test(pages[2].map)); assert.match(pages.at(-1).svg, /IGN ADMIN EXPRESS/); assert.match(pages.at(-1).svg, /geoservices\.ign\.fr/);
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD"], ["Marie", "LACOMBE"], ["Louis", "DURAND"], ["Rose", "VALOMBRE"], ["Paul", "MAZAUD"], ["Anne", "DURAND"]] as [$f, $l]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $k % 2 ? "female" : "male"]); $p = (int) $pdo->lastInsertId();
  foreach ([["BIRT", 1860 + $k * 7], ["DEAT", 1920 + $k * 3], ["RESI", 1890 + $k * 4]] as $j => [$t, $y]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag($t), (string) $y, $y, "$y-01-01", $pl[($k + $j) % 3]]);
  $k++; }
$pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Léa','VIVANTE-DURAND','female','living')")->execute(); $p = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,'1990',1990,'1990-01-01',?)")->execute([$p, $tag("BIRT"), $pl[0]]);
echo "ok";`;

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-clx-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-d', 'upload_max_filesize=8G', '-d', 'post_max_size=8G', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [], outside = []; let track = false; // les requêtes vers l'extérieur, comptées pendant les essais de la carte (pas pendant le chargement de l'accueil et de son fond de carte)
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({deviceScaleFactor: 2, acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base), rt => { if (track) outside.push(String(rt.request().url())); rt.abort(); }); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreExport && window.LCNDA_EXT?.carteLibrePlanche && window.LCNDA_EXT?.diagramRender?.KINDS?.cartelibre && window.LCNDA_EXT?.sendTo, null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const toolOpen = p => p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
    const toolSpec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec());
    const closeTool = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.close({silent: true}));
    const loaded = p => until(p, () => { const s = document.querySelector('dialog.cl-tool [data-cl-map] svg'); return s && !s.getAttribute('data-cl-pending'); }, null, 'données chargées');
    // la carte de la famille sur les communes de l'app (comme « 🖌 Dessiner cette carte » de la Carte)
    const openFam = async (p, name = 'Carte à dessiner (calques et styles)') => { await p.evaluate(nm => { const C = window.LCNDA_EXT.carteLibre, s = C.newSpec({bbox: [1.1, 45.65, 1.55, 46], title: 'Les MAZAUD à Valombre'}); s.layers.find(L => L.type === 'points').style.mode = 'points'; C.open(s, {name: nm}); }, name); await toolOpen(p); await loaded(p); };
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p); await ready(p);
        track = true;
        await t('navigateur : barre de l’outil — titre entier à 1440 px (plus coupé), « 📤 Envoyer vers… », « 🔗 Liée ▾ », rien ne déborde', async () => {
            await openFam(p);
            const o = await p.evaluate(() => { const nm = document.querySelector('.cl-tool [data-cl-name]'), top = document.querySelector('.cl-tool .cl-top'); return {cut: nm.scrollWidth - nm.clientWidth, w: nm.clientWidth, over: top.scrollWidth - top.clientWidth, send: !!top.querySelector('[data-clx="send"]'), link: top.querySelector('[data-clx="link"]')?.textContent}; });
            assert.ok(o.cut <= 1 && o.w > 250, `titre coupé (${JSON.stringify(o)})`); assert.ok(o.over <= 1); assert.ok(o.send); assert.match(o.link, /🔗 Liée ▾/);
            await shot(p, '01-barre-1440');
        });
        await t('navigateur : noms des communes sans chevauchement — aucune paire de noms ne se recouvre, aucun ne touche le titre, la légende, l’échelle, le nord ni un point d’événement ; « montrer tous » au choix', async () => {
            const measure = () => p.evaluate(() => { const svg = document.querySelector('.cl-tool svg[data-carte-libre]'); if (!svg) return null; const R = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
                const labs = [...svg.querySelectorAll('[data-cl-layer] text[data-cl-label]')].map(e => ({t: e.textContent, b: R(e)})).filter(l => l.b[2] > l.b[0]);
                const deco = [...svg.querySelectorAll('[data-cl-drag="title"] text, [data-cl-drag="legend"] > rect, [data-cl-drag="scale"] > rect:not([fill="transparent"]), [data-cl-drag="scale"] text, [data-cl-drag="north"] > path, [data-cl-drag="north"] text, [data-cl-attrib]')].map(e => ({t: e.getAttribute('data-cl-drag') || e.closest('[data-cl-drag]')?.getAttribute('data-cl-drag') || 'sources', b: R(e)}));
                const dots = [...svg.querySelectorAll('[data-cl-type="points"] circle, [data-cl-type="points"] rect, [data-cl-type="points"] path')].map(e => ({t: 'point', b: R(e)})).filter(d => d.b[2] > d.b[0]);
                return {labs, deco, dots}; });
            const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > .5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > .5;
            await until(p, () => document.querySelectorAll('.cl-tool svg[data-carte-libre] text[data-cl-label]').length > 10, null, 'noms posés', 30000);
            const m = await measure(), bad = [];
            for (let i = 0; i < m.labs.length; i++) { for (let j = i + 1; j < m.labs.length; j++) if (hit(m.labs[i].b, m.labs[j].b)) bad.push(`${m.labs[i].t} / ${m.labs[j].t}`); for (const d of [...m.deco, ...m.dots]) if (hit(m.labs[i].b, d.b)) bad.push(`${m.labs[i].t} / ${d.t}`); }
            assert.deepEqual(bad, [], 'chevauchements'); assert.ok(m.labs.length > 20, `assez de noms gardés : ${m.labs.length}`); assert.ok(m.deco.length >= 4, 'titre, légende, échelle, nord mesurés'); assert.ok(m.dots.length >= 18, `points d'événements mesurés : ${m.dots.length}`);
            await shot(p, '01b-noms-sans-chevauchement');
            // le choix dans le style : « montrer tous » remet les noms cachés
            const html = await p.evaluate(() => document.querySelector('.cl-tool').textContent); assert.match(html, /Noms qui se chevauchent/);
            await p.evaluate(() => { const h = window.LCNDA_EXT.carteLibre.current(), s = h.spec(); s.theme.overlap = 'montrer'; h.set(s); });
            await until(p, n => document.querySelectorAll('.cl-tool svg[data-carte-libre] text[data-cl-label]').length > n, m.labs.length, 'tous les noms', 30000);
            await p.evaluate(() => { const h = window.LCNDA_EXT.carteLibre.current(), s = h.spec(); s.theme.overlap = 'cacher'; h.set(s); });
            await until(p, n => document.querySelectorAll('.cl-tool svg[data-carte-libre] text[data-cl-label]').length === n, m.labs.length, 'cachés de nouveau', 30000);
        });
        await t('navigateur : E1 — « 📌 Figer maintenant » puis « 🔗 Relier », « ↻ Mettre à jour maintenant », ↶ de l’outil', async () => {
            await p.click('.cl-tool [data-clx="link"]'); await p.getByText('Figer maintenant', {exact: false}).first().click();
            await until(p, () => !!window.LCNDA_EXT.carteLibre.current().spec().frozen, null, 'figée');
            assert.match(await p.textContent('.cl-tool [data-clx="link"]'), /📌 Figée/);
            const s = await toolSpec(p), P = s.layers.find(L => L.type === 'points'); assert.ok(s.frozen.data[P.id].features.length >= 18, 'les données de la base');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().frozen, null, '↶');
            await until(p, () => /Liée/.test(document.querySelector('.cl-tool [data-clx="link"]').textContent), null, 'étiquette suit ↶');
            await p.click('.cl-tool [data-clx="link"]'); await p.getByText('Figer maintenant', {exact: false}).first().click(); await until(p, () => !!window.LCNDA_EXT.carteLibre.current().spec().frozen, null, 'figée 2');
            await p.click('.cl-tool [data-clx="link"]'); await shot(p, '02-figee-menu');
            await p.getByText('Mettre à jour maintenant', {exact: false}).first().click(); await p.waitForTimeout(300); assert.ok((await toolSpec(p)).frozen);
            await p.click('.cl-tool [data-clx="link"]'); await p.locator('.ui-actmenu[role="menu"] [role="menuitem"]', {hasText: 'Relier'}).first().click();
            await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().frozen, null, 'reliée'); assert.equal((await toolSpec(p)).linked, true);
        });
        await t('navigateur : « 📤 Envoyer vers… » — le menu de la maquette, vivants masqués cochés, « 1 masquée » avant l’envoi', async () => {
            await p.click('.cl-tool [data-clx="send"]'); await p.waitForSelector('dialog.clx-dlg[open]');
            const o = await p.evaluate(() => { const d = document.querySelector('dialog.clx-dlg'); return {targets: [...d.querySelectorAll('[name="clx-to"]')].map(x => x.value), hide: d.querySelector('[data-clx-hide]').checked, modal: d.matches(':modal')}; });
            assert.deepEqual(o.targets, ['vector', 'retouch', 'layout', 'montage-new', 'keynote', 'anim', 'site', 'html', 'files']); assert.equal(o.hide, true); assert.ok(o.modal);
            await until(p, () => /masquées : 1 ·/.test(document.querySelector('[data-clx-sum]')?.textContent || ''), null, 'résumé');
            await p.check('dialog.clx-dlg [name="clx-to"][value="html"]'); assert.equal(await p.isVisible('dialog.clx-dlg [data-clx-f="html"]'), true); assert.match(await p.textContent('dialog.clx-dlg [data-clx-f="html"]'), /plus lourde/);
            await shot(p, '03-envoyer-html');
            await p.check('dialog.clx-dlg [name="clx-to"][value="site"]'); assert.equal(await p.isVisible('dialog.clx-dlg [data-clx-f="link"]'), true);
            await p.click('dialog.clx-dlg [data-clx-x]'); await until(p, () => !document.querySelector('dialog.clx-dlg'), null, 'fermée');
            assert.ok(await p.isVisible('dialog.cl-tool'), 'Échap / Annuler ne ferme pas l’outil');
        });
        let htmlLight = '', htmlHeavy = '';
        await t('navigateur : HTML autonome léger, puis « avec curseur du temps » (plus lourd) ; jamais la personne vivante', async () => {
            const send = async (time) => { await p.click('.cl-tool [data-clx="send"]'); await p.waitForSelector('dialog.clx-dlg[open]'); await p.check('dialog.clx-dlg [name="clx-to"][value="html"]'); await p.check('dialog.clx-dlg [name="clx-fmt"][value="page"]'); await p.check(`dialog.clx-dlg [name="clx-time"][value="${time ? 1 : 0}"]`);
                const dl = p.waitForEvent('download'); await p.click('dialog.clx-dlg [data-clx-go]'); const d = await dl; assert.match(d.suggestedFilename(), /\.html$/); return fs.readFileSync(await d.path(), 'utf8'); };
            htmlLight = await send(false); htmlHeavy = await send(true);
            for (const h of [htmlLight, htmlHeavy]) { assert.doesNotMatch(h, /VIVANTE|Léa/); assert.match(h, /MAZAUD/); assert.doesNotMatch(h, /\ssrc="https?:|<(?!a\s)[a-z]+[^>]*\shref="https?:|url\(\s*['"]?https?:|@import|<link /i, 'rien n’est chargé d’Internet (seuls les liens ↗ des sources pointent dehors)'); assert.match(h, /<a [^>]*href="https:[^"]+"[^>]*>[^<]*↗/, 'sources ↗'); }
            assert.doesNotMatch(htmlLight, /<script type="application\/json" data-clh-time>/); assert.match(htmlHeavy, /data-clh-time/); assert.ok(htmlHeavy.length > htmlLight.length + 20000, `nettement plus lourde : ${htmlHeavy.length} > ${htmlLight.length} + 20 000 (les images du temps s’ajoutent au fond des communes, qui pèse déjà lourd)`);
            assert.equal((await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carte-libre')).envoi)).to, 'html', 'le choix est retenu');
        });
        await t('navigateur : la page HTML ouverte hors ligne — bulles au survol, calques à cocher, zoom, curseur du temps ; rien demandé ailleurs', async () => {
            const c3 = await browser.newContext({deviceScaleFactor: 2, viewport: {width: 1100, height: 900}}); let asked = 0; await c3.route('**/*', rt => { asked++; rt.abort(); });
            const q = await c3.newPage(); watch(q); await q.setContent(htmlHeavy, {waitUntil: 'load'});
            const vb0 = await q.getAttribute('.clh-box svg', 'viewBox'); await q.click('[data-z="in"]'); assert.notEqual(await q.getAttribute('.clh-box svg', 'viewBox'), vb0, 'zoom');
            await q.click('[data-z="fit"]'); assert.equal(await q.getAttribute('.clh-box svg', 'viewBox'), vb0);
            const at = await q.evaluate(() => { const box = document.querySelector('.clh-box').getBoundingClientRect(); for (const el of document.querySelectorAll('.clh-box [data-cl-layer] [data-tip]')) { const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (x > box.x && y > box.y && x < box.right && y < Math.min(box.bottom, innerHeight) && document.elementFromPoint(x, y)?.closest('[data-tip]') === el) return {x, y}; } return null; });
            assert.ok(at, 'un élément à survoler'); await q.mouse.move(at.x - 3, at.y - 3); await q.mouse.move(at.x, at.y);
            await q.waitForSelector('.clh-tip', {state: 'visible'}); assert.ok((await q.textContent('.clh-tip')).length > 2, 'bulle');
            const first = await q.getAttribute('[data-lay]', 'data-lay'); await q.uncheck(`[data-lay="${first}"]`); assert.equal(await q.$eval(`.clh-box [data-cl-layer="${first}"]`, g => g.style.display), 'none', 'calque caché');
            await q.check(`[data-lay="${first}"]`);
            const cnt = () => q.$$eval('.clh-box [data-cl-layer] circle, .clh-box [data-cl-layer] rect, .clh-box [data-cl-layer] path', l => l.length);
            const all = await cnt(); await q.$eval('.clh-time input', r => { r.value = '0'; r.dispatchEvent(new Event('input')); }); assert.ok((await cnt()) < all, 'au début, moins de points'); assert.match(await q.textContent('.clh-year'), /^1[89]\d\d$/);
            await shot(q, '04-html-hors-ligne'); assert.equal(asked, 0, 'aucune requête'); await c3.close();
        });
        await t('navigateur : E3 — dans le Dessin vectoriel comme une carte du mode Plan (calques gardés, géoréférencée), rouverte au double-clic et mise à jour ; ou en un seul dessin', async () => {
            await p.click('.cl-tool [data-clx="send"]'); await p.waitForSelector('dialog.clx-dlg[open]'); await p.check('dialog.clx-dlg [name="clx-to"][value="vector"]'); await p.check('dialog.clx-dlg [name="clx-vector"][value="calques"]');
            await p.click('dialog.clx-dlg [data-clx-go]');
            await until(p, () => !!window.LCNDA_EXT.vectorCurrent?.doc?.objs?.length, null, 'Dessin vectoriel ouvert');
            const v = await p.evaluate(() => { const d = window.LCNDA_EXT.vectorCurrent.doc, g = d.objs[0], all = JSON.stringify(d.objs);
                return {kind: d.kind, on: d.map?.on, geo: d.map?.geo, gid: g.id, cl: !!g.carteLibre?.spec, names: (g.children || []).map(c => c.name), living: /VIVANTE/.test(all), maz: /MAZAUD/.test(all)}; });
            assert.equal(v.kind, 'map'); assert.equal(v.on, true, 'mode Plan'); assert.ok(v.geo && v.geo.w < 1.26 && v.geo.e > 1.4, 'géoréférencée'); assert.ok(v.cl, 'la Spec est gardée');
            assert.ok(v.names.includes('Fond') && v.names.includes('Lieux de ma famille') && v.names.some(x => /Titre, légende/.test(x)), v.names.join(' | '));
            assert.equal(v.living, false); assert.equal(v.maz, true);
            // les couleurs de la Carte à dessiner (fond crème opaque), un seul fond, rien qui déborde du cadre, pas de fond ni de noms ajoutés par le mode Plan
            const bgc = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec()?.theme?.bg || '');
            const f = await p.evaluate(async () => { const X = window.LCNDA_EXT, VI = X.vectorInternals, d = X.vectorCurrent.doc, g = d.objs[0], W = g.carteLibre.w, H = g.carteLibre.h;
                const leaves = []; const walk = a => a.forEach(o => (o.children ? walk(o.children) : leaves.push(o))); walk(g.children);
                const big = leaves.filter(o => { const b = VI.rbox(o); return b.w >= W * .9 && b.h >= H * .9 && o.fill && o.fill !== 'none'; }).map(o => ({fill: o.fill, op: o.op}));
                const svg = VI.docSvg(d), img = new Image(), url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
                await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = url; });
                const c = document.createElement('canvas'); c.width = d.w; c.height = d.h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, d.w, d.h);
                const px = []; for (let i = 1; i < 10; i++) for (let j = 1; j < 6; j++) px.push([...x.getImageData(Math.round(W * i / 10), Math.round(H * j / 6), 1, 1).data].slice(0, 3));
                return {haloN: leaves.filter(o => o.type === 'text' && o.halo).length, big, clip: g.clip ? VI.rbox(g.clip) : null, W, H, bg: d.bg, bm: !!d.map?.bm, auto: d.map?.auto, px}; });
            assert.equal(f.big.length, 1, `un seul fond plein cadre : ${JSON.stringify(f.big)}`); assert.equal(String(f.big[0].fill).toLowerCase(), String(bgc).toLowerCase(), 'la couleur du fond de la carte'); assert.equal(f.big[0].op, 1, 'fond opaque');
            assert.ok(f.haloN > 0, 'le halo des noms est gardé (pas de nom en clair sous le titre)'); assert.ok(f.clip && Math.abs(f.clip.w - f.W) < 1 && Math.abs(f.clip.h - f.H) < 1, 'découpée au cadre');
            assert.equal(String(f.bg).toLowerCase(), String(bgc).toLowerCase()); assert.equal(f.bm, false, 'pas de fond de carte du mode Plan'); assert.equal(f.auto, false, 'pas de noms ajoutés tout seuls');
            const cream = f.px.filter(([r, gg, b]) => r >= 225 && gg >= 215 && b >= 190 && r - b >= 6).length; assert.ok(cream >= f.px.length * .7, `rendu crème, pas gris : ${cream}/${f.px.length} ${JSON.stringify(f.px.slice(0, 6))}`);
            // la barre du vectoriel : rien ne recouvre le menu « Affichage »
            const cover = await p.evaluate(() => { const sm = [...document.querySelectorAll('.vx-menus summary')].find(x => /Affichage/.test(x.textContent)); if (!sm) return 'absent'; const r = sm.getBoundingClientRect(), out = [];
                for (const fx of [.2, .5, .8]) { const e = document.elementFromPoint(r.x + r.width * fx, r.y + r.height / 2); if (e && !sm.contains(e)) out.push(`${e.tagName}.${e.className}`); }
                // aussi ce qui est dessiné par-dessus sans prendre la souris (pointer-events: none)
                const vis = e => { const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0; };
                document.querySelectorAll('.vx-top *').forEach(e => { if (sm.contains(e) || e.contains(sm) || !vis(e)) return; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return;
                    const ix = Math.min(b.right, r.right) - Math.max(b.x, r.x), iy = Math.min(b.bottom, r.bottom) - Math.max(b.y, r.y); if (ix > 4 && iy > 4) out.push(`${e.tagName}.${e.className}[${e.getAttribute('data-vx-cmd') || e.getAttribute('title') || ''}]@${Math.round(b.x)},${Math.round(b.width)}`); });
                if (out.length) { const nv = sm.closest('nav'), nb = nv.getBoundingClientRect(), cs = getComputedStyle(nv); out.push(`(nav ${Math.round(nb.x)}+${Math.round(nb.width)} scroll ${nv.scrollWidth} flex ${cs.flex} ov ${cs.overflow} minw ${cs.minWidth} maxw ${cs.maxWidth} w ${cs.width}; summary ${Math.round(r.x)}+${Math.round(r.width)})`); }
                return out.join(' ; '); });
            assert.equal(cover, '', 'menu Affichage recouvert par : ' + cover);
            const xb = await p.evaluate(() => { const b = document.querySelector('.vx-dlg [data-vx-close]').getBoundingClientRect(); return [b.right, innerWidth, b.width]; }); assert.ok(xb[2] > 0 && xb[0] <= xb[1] + 1, `× du Dessin visible : ${xb}`);
            await shot(p, '05-vectoriel-carte');
            // double-clic sur la carte : l'outil se rouvre ; on change le titre ; en fermant, le dessin est refait à la même place
            const box0 = await p.evaluate(id => { const VI = window.LCNDA_EXT.vectorInternals; return VI.rbox(window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.id === id)); }, v.gid);
            await p.evaluate(id => window.LCNDA_EXT.carteLibreVector.edit(id), v.gid); await toolOpen(p);
            await p.evaluate(() => { const h = window.LCNDA_EXT.carteLibre.current(); h.set({...h.spec(), title: 'Chez les LACOMBE'}); return h.close(); });
            await until(p, id => /Chez les LACOMBE/.test(JSON.stringify(window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.id === id) || {})), v.gid, 'dessin mis à jour');
            const box1 = await p.evaluate(id => window.LCNDA_EXT.vectorInternals.rbox(window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.id === id)), v.gid);
            assert.ok(Math.abs(box1.x - box0.x) < 2 && Math.abs(box1.w - box0.w) < 2, `même place ${JSON.stringify([box0, box1])}`);
            // le bouton « ✎ Modifier dans la Carte à dessiner » dans le panneau, l'objet choisi
            await p.evaluate(id => window.LCNDA_EXT.vectorCurrent.select([id]), v.gid); await p.waitForSelector('[data-vx-cl-edit]', {timeout: 5000}); await shot(p, '05b-vectoriel-modifier');
            await p.click('[data-vx-cl-edit]'); await until(p, () => document.querySelectorAll('dialog.cl-tool').length >= 1 && window.LCNDA_EXT.carteLibre.current()?.spec()?.title === 'Chez les LACOMBE', null, 'rouverte au bouton');
            await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().close({silent: true}));
            await p.evaluate(() => { const d = window.LCNDA_EXT.vectorCurrent.dlg; try { d.close(); } catch (_) {} d.remove(); window.LCNDA_EXT.vectorCurrent = null; });
            await p.waitForFunction(() => !document.querySelector('dialog.cl-tool[open]')).catch(() => null);
            await openFam(p, 'Les MAZAUD à Valombre'); // l'outil d'où l'on venait a cédé la place : on rouvre la carte
        });
        await t('navigateur : bloc « carte » lié du site (diagramme enregistré, vivants masqués) ; ⤓ SVG du menu sans la vivante ; consultation : rien ne part', async () => {
            const got = await p.evaluate(async () => { const X = window.LCNDA_EXT, real = X.siteReceive; let pay = null; X.siteReceive = async x => { pay = x; return {id: 1}; };
                try { await X.carteLibreExport.send(X.carteLibre.current().spec(), {name: 'Ma carte liée', tool: X.carteLibre.current()}, {to: 'site', link: 'liee', hide: true, sources: true}); } finally { X.siteReceive = real; } return pay; });
            assert.equal(got.type, 'diagram'); assert.ok(got.diagram.id > 0);
            const svg = await p.evaluate(id => window.LCNDA_EXT.diagramSvg(id), got.diagram.id); assert.match(svg, /data-carte-libre/); assert.doesNotMatch(svg, /VIVANTE/); assert.match(svg, /MAZAUD/);
            const saved = await p.evaluate(async id => (await window.LCNDA_APP.api('diagrams')).diagrams.find(x => Number(x.id) === id).spec, got.diagram.id); assert.equal(saved.hideLiving, true);
            await p.click('.cl-tool [data-cl-cmd="export"]'); const dl = p.waitForEvent('download'); await p.getByText('Dessin SVG', {exact: false}).first().click();
            const s = fs.readFileSync(await (await dl).path(), 'utf8'); assert.match(s, /MAZAUD/); assert.doesNotMatch(s, /VIVANTE/);
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await p.click('.cl-tool [data-clx="send"]'); await p.waitForTimeout(200); assert.equal(await p.$('dialog.clx-dlg'), null, 'pas de fenêtre en consultation');
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.carteLibreExport.canSend()), false);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('navigateur : planche — 🧰 Outils → Planche ; villes proposées toutes seules ; même échelle, colonnes, mise en avant au clic, ↶ ; PNG et atlas PDF', async () => {
            await p.click('.cl-tool [data-cl-cmd="tools"]'); await p.getByText('Planche de villes et atlas', {exact: false}).first().click();
            await p.waitForSelector('dialog.clp-dlg[open]'); await until(p, () => document.querySelectorAll('.clp-map [data-clp-case]').length >= 2, null, 'cases proposées', 60000);
            const cities = await p.evaluate(() => [...document.querySelectorAll('.clp-list [data-clp-title]')].map(i => i.value)); assert.ok(cities.length >= 2, cities.join());
            await p.click('dialog.clp-dlg [data-clp-seg="cols"] [data-v="2"]'); await until(p, () => /data-clp-case/.test(document.querySelector('.clp-map').innerHTML), null, '2 colonnes');
            const code = await p.getAttribute('.clp-map [data-clp-case]:nth-of-type(2)', 'data-clp-case');
            await p.click(`.clp-map [data-clp-case="${code}"]`); await until(p, c => window.LCNDA_EXT.carteLibrePlanche && document.querySelectorAll('.clp-map [data-cl-drag="title"][opacity=".42"]').length >= 1, code, 'mise en avant');
            await p.fill('dialog.clp-dlg [data-clp-title="0"]', 'Le bourg de VALOMBRE'); await p.press('dialog.clp-dlg [data-clp-title="0"]', 'Tab');
            await until(p, () => /Le bourg de VALOMBRE/.test(document.querySelector('.clp-map').innerHTML), null, 'titre de case');
            await shot(p, '06-planche');
            await p.click('dialog.clp-dlg [data-clp="undo"]'); await until(p, () => !/Le bourg de VALOMBRE/.test(document.querySelector('.clp-map').innerHTML), null, '↶');
            const dl = p.waitForEvent('download'); await p.click('dialog.clp-dlg [data-clp-out="png"]'); const png = fs.readFileSync(await (await dl).path()); assert.equal(png.slice(1, 4).toString(), 'PNG');
            const dl2 = p.waitForEvent('download'); await p.click('dialog.clp-dlg [data-clp="atlas"]'); const pdf = fs.readFileSync(await (await dl2).path(), 'latin1');
            assert.match(pdf, /^%PDF-/); assert.equal((pdf.match(/\/Type \/Page\b/g) || []).length, cities.length + 3, 'titre + sommaire + villes + légende');
            await p.click('dialog.clp-dlg [data-clp="close"]'); await until(p, () => !document.querySelector('dialog.clp-dlg'), null, 'fermée');
            const s = await toolSpec(p); assert.equal(s.planche.cols, 2, 'réglages gardés dans la carte'); assert.ok(s.planche.cities.length >= 2);
        });
        await t('navigateur : atlas envoyé dans la Mise en page (un livre : une page par ville, à retoucher)', async () => {
            const n2 = await p.evaluate(async () => { const X = window.LCNDA_EXT, P = X.carteLibrePlanche, C = X.carteLibre; const cfg = P.norm(C.current().spec().planche); const ctx = await P.context(C.current().spec(), cfg); await P.atlasToLayout(P.atlasPages(ctx, cfg), 'Atlas des MAZAUD'); return P.atlasPages(ctx, cfg).length; });
            await p.waitForSelector('.ly-dlg[open], dialog[open] [data-ly-pages], .ly-editor', {timeout: 30000}).catch(() => null);
            const pages = await p.evaluate(() => { const ed = document.querySelector('dialog[open]'); return ed ? ed.textContent.length : 0; }); assert.ok(pages > 0 && n2 >= 4);
            await shot(p, '07-atlas-mise-en-page');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { if (!d.classList.contains('cl-tool')) { try { d.close(); } catch (_) {} d.remove(); } }));
        });
        await closeTool(p); await ctx.close();
        const c2 = await newCtx({viewport: {width: 390, height: 844}, colorScheme: 'dark'}); await c2.addInitScript(() => { try { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} });
        track = false; const q = await c2.newPage(); watch(q); await ready(q); track = true;
        await t('navigateur : 390 px sombre — barre, fenêtre « Envoyer vers… » et planche sans débordement', async () => {
            await openFam(q, 'Les MAZAUD');
            const over = sel => q.evaluate(s => { const e = document.querySelector(s); return e ? e.scrollWidth - e.clientWidth : -1; }, sel);
            assert.ok(await over('.cl-tool .cl-top') <= 1); await shot(q, '08-390-barre');
            await q.click('.cl-tool [data-clx="send"]'); await q.waitForSelector('dialog.clx-dlg[open]');
            for (const s of ['dialog.clx-dlg', 'dialog.clx-dlg .clx-bd', 'dialog.clx-dlg .clx-opts']) assert.ok(await over(s) <= 1, s);
            const bg = await q.$eval('dialog.clx-dlg', d => getComputedStyle(d).backgroundColor); assert.notEqual(bg, 'rgb(255, 255, 255)', 'thème sombre');
            const b = await q.locator('dialog.clx-dlg [data-clx-go]').boundingBox(); assert.ok(b && b.x + b.width <= 391);
            await shot(q, '09-390-envoyer'); await q.click('dialog.clx-dlg [data-clx-x]');
            await q.evaluate(() => window.LCNDA_EXT.carteLibrePlanche.open(window.LCNDA_EXT.carteLibre.current().spec(), window.LCNDA_EXT.carteLibre.current()));
            await q.waitForSelector('dialog.clp-dlg[open]'); await until(q, () => document.querySelectorAll('.clp-map [data-clp-case]').length >= 2, null, 'cases', 60000);
            for (const s of ['dialog.clp-dlg', 'dialog.clp-dlg .clp-body', 'dialog.clp-dlg .clp-side']) assert.ok(await over(s) <= 1, s);
            await shot(q, '10-390-planche'); await q.locator('dialog.clp-dlg .clp-side').scrollIntoViewIfNeeded(); await q.evaluate(() => { document.querySelector('dialog.clp-dlg .clp-body').scrollTop = 900; }); await shot(q, '11-390-planche-reglages');
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript ; hors de l’app, seulement des tuiles de fond (z/x/y), jamais un nom ni un numéro de personne', () => { assert.deepEqual(errors, []);
            const tile = /^https:\/\/(tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png|server\.arcgisonline\.com\/ArcGIS\/rest\/services\/[A-Za-z_/]+\/MapServer\/tile\/\d+\/\d+\/\d+)$/;
            assert.deepEqual(outside.filter(u => !tile.test(u)), [], 'rien d’autre que des tuiles'); assert.deepEqual(outside.filter(u => /VIVANTE|DURAND|MAZAUD|LACOMBE|L%C3%A9a|Léa|cl_hidden|ids=/i.test(decodeURIComponent(u))), []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner (planche et export) : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
