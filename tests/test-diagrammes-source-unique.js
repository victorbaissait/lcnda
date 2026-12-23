'use strict';
/**
 * 🎯 « Partir des données » : le SEUL endroit où l'on choisit Qui, les années et « Ce qui est compté » (heritage-diagram-source.js).
 *     node tests/test-diagrammes-source-unique.js
 * Bac à sable (tous les fichiers de diagrammes, dans l'ordre d'index.php) :
 *  1. anti-doublon : pour CHAQUE type, l'onglet « Réglages » ne montre ni Qui, ni années de données, ni « Ce qui est compté »
 *     (ni par sa clé, ni par son libellé : un type à venir qui l'oublie échoue) ; pas deux réglages du même nom dans un même
 *     panneau ; rien en double entre « Réglages », « Partir des données » et la présentation (⚙️ Personnaliser) ;
 *  2. les anciens diagrammes : mPop, mFrom, mTo, mCert, mVal passent dans spec.mq sans rien perdre (mêmes filtres envoyés au
 *     serveur), le dessin est le même ; la phrase lue dans « Réglages » (Qui · années · compté) ;
 *  3. ＋ plusieurs données : chaque type dit comment (bloc commun, « Compter dans ma base », carte, sortes d'événements) ou
 *     pourquoi pas (liste motivée) — un type à venir sans l'un ni l'autre fait échouer l'essai ; une carte branchée montre une
 *     autre donnée ou un calcul par lieu (A ÷ B) avec « Donnée montrée » ;
 *  4. textes neufs traduits (assets/i18n/src/diagrammes-source-unique.tsv).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

/* ── le bac à sable : tous les diagrammes, comme la page ── */
const idx = src('index.php');
const files = [...idx.matchAll(/assets\/js\/((?:heritage-diagram|app-diagram)[^"?]*\.js)/g)].map(m => m[1]).filter(f => f !== 'app-diagrammes-onglet.js');
files.push(...require('./lib/diagrammes-tard').tardFiles(path.resolve(__dirname, '..'))); // les dessins chargés à la demande : là tout de suite, pour être vérifiés eux aussi
const STORE = new Map();
const el = () => ({style: {}, classList: {add() {}, remove() {}, contains() { return false; }, toggle() {}}, setAttribute() {}, appendChild() {}, append() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, dataset: {}});
const API = {calls: []};
const sb = {window: {}, console: {log() {}, warn() {}, error() {}, info() {}}, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, MutationObserver: class { observe() {} }, CSS: {escape: s => s}, Response, Blob, DecompressionStream,
    fetch: async url => { const f = path.join(appRoot, String(url).split('?')[0]); if (!fs.existsSync(f)) return {ok: false, status: 404, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0)}; const b = fs.readFileSync(f); return {ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; },
    localStorage: {getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k)},
    document: {documentElement: el(), body: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: el, getElementById: () => null}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, api: (action, p) => { API.calls.push([action, p]); return Promise.resolve(API.reply ? API.reply(action, p) : {}); }};
sb.window.document = sb.document; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {};
vm.createContext(sb);
const loadErr = [];
for (const f of files) { try { vm.runInContext(src('assets/js/' + f), sb, {filename: f}); } catch (e) { loadErr.push(f + ' : ' + e.message); } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, DS = ext.diagramSource, O = ext.diagramAppOpts;
O.wireMaps();
const J = v => JSON.parse(JSON.stringify(v));
const norm = svg => { let out = String(svg).replace(/dgs\d+/g, '').replace(/data-(geo|lay|fb)-wait="[a-z]+\d+"/g, ''); const ids = [...new Set([...out.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]))]; ids.forEach((id, n) => { out = out.split(`"${id}"`).join(`"#${n}"`).split(`#${id})`).join(`#${n})`).split(`"#${id}"`).join(`"##${n}"`); }); return out; }; // les identifiants (g12, clip3, dlaqz…) changent d'un dessin à l'autre
const KINDS = Object.keys(R.KINDS);
const sample = k => ({kind: k, o: {}, ...J(R.KINDS[k].sample ? R.KINDS[k].sample() : {})});
const shown = (opts, spec) => opts.filter(o => !o.when || (() => { try { return o.when(spec); } catch (_) { return true; } })());
// ce qui ne doit plus jamais être dans « Réglages » (par le libellé : un type à venir est attrapé même sans clé connue)
const DATA_LABEL = /^Qui$|^Qui est compté|^Qui \(pour|Ce qui est compté|Ce qu’on compte|Ce qu'on compte|données de ma base|^(De|À) l’année \(données|^Années comptées$|^Hommes (et|ou) femmes$/i;

(async () => {
    await t('tous les fichiers de diagrammes se chargent (dont heritage-diagram-source.js, déclaré dans index.php)', () => {
        assert.deepEqual(loadErr, []);
        assert.ok(files.includes('heritage-diagram-source.js'), 'chargé par index.php');
        assert.ok(KINDS.length > 200, KINDS.length + ' types');
        assert.ok(DS && typeof DS.settingsOptions === 'function');
    });

    await t('anti-doublon : aucun type ne montre Qui, les années ou « Ce qui est compté » dans Réglages (seulement dans Partir des données)', () => {
        const bad = [];
        for (const k of KINDS) {
            const set = DS.settingsOptions(k), keys = new Set(set.map(o => o.k));
            set.forEach(o => { if (DS.role(k, o.k, o)) bad.push(`${k}.${o.k} (rôle ${DS.role(k, o.k, o)})`); if (DATA_LABEL.test(String(o.label || ''))) bad.push(`${k}.${o.k} « ${o.label} »`); });
            DS.srcOptions(k).forEach(o => { if (keys.has(o.k)) bad.push(`${k}.${o.k} : dans les deux onglets`); });
            // la présentation (titre, couleurs, fond, légende, largeur) : ⚙️ Personnaliser seulement
            set.forEach(o => { if (DS.PRESENTATION.includes(o.k)) bad.push(`${k}.${o.k} : présentation dans Réglages`); });
        }
        assert.deepEqual(bad, []);
    });

    await t('« Carte en grille » (l’exemple de l’utilisateur) : Qui, années et ce qui est compté dans Partir des données seulement', () => {
        const src0 = DS.srcOptions('tilegrid').map(o => o.k), set = DS.settingsOptions('tilegrid').map(o => o.k);
        for (const k of ['from', 'to']) { assert.ok(src0.includes(k), k + ' dans Partir des données (bloc 🎯)'); assert.ok(!set.includes(k), k + ' plus dans Réglages'); }
        // « Ce qui est compté » : le menu du bloc commun de la carte branchée (« Ce qu’on compte », dans Partir des données) écrit o.what — un seul menu
        assert.ok(!set.includes('what'), 'what plus dans Réglages'); assert.ok(!src0.includes('what'), 'pas un deuxième menu dans le bloc 🎯');
        assert.ok(O.MAP_CFG.tilegrid.keys.includes('what') && DS.dgoOwned('tilegrid', 'what'), 'le bloc « Ce qu’on compte » de Partir des données le mène');
        for (const k of ['flowsmap', 'flagmap']) assert.ok(DS.dgoOwned(k, 'mWho') && !DS.srcOptions(k).some(o => o.k === 'mWho') && !DS.settingsOptions(k).some(o => o.k === 'mWho'), k + ' : « Qui est compté » dans le bloc commun seulement');
        for (const k of ['mPop', 'mFrom', 'mTo']) { assert.ok(!src0.includes(k) && !set.includes(k), k + ' : remplacé par le bloc commun (groupe, période)'); assert.ok(DS.migrated('tilegrid', k)); }
    });

    await t('pas deux réglages du même nom dans un même panneau (Réglages, Partir des données), pour chaque type', () => {
        const bad = [];
        for (const k of KINDS) {
            const s = sample(k);
            for (const [name, list] of [['Réglages', DS.settingsOptions(k)], ['Partir des données', DS.srcOptions(k)]]) {
                const seen = new Map();
                shown(list, s).filter(o => !['html', 'link'].includes(o.type) && o.label).forEach(o => { const l = String(o.label).trim().toLowerCase(); if (seen.has(l) && seen.get(l) !== o.k) bad.push(`${k} · ${name} : « ${o.label} » (${seen.get(l)} et ${o.k})`); seen.set(l, o.k); });
            }
        }
        assert.deepEqual(bad, []);
    });

    await t('les anciennes cartes : mPop, mFrom, mTo, mCert, mVal rangés dans spec.mq, mêmes filtres envoyés, même dessin', () => {
        for (const k of ['tilegrid', 'spikemap', 'bivarmap', 'smallmaps', 'flowsmap', 'dotdensity']) {
            const s0 = {...sample(k)}; s0.o = {...s0.o, mPop: 'anc', mFrom: '1800', mTo: '1900', mCert: 'proved', mVal: 'MAZAUD', mSex: 'female'};
            const before = J(O.mapFilters(s0)), svg0 = norm(R.svg(J(s0)));
            const s1 = DS.migrate(J(s0));
            for (const x of ['mPop', 'mFrom', 'mTo', 'mCert', 'mVal']) assert.equal(s1.o[x], undefined, `${k}.${x} retiré`);
            assert.equal(s1.o.mSex, 'female', 'mSex reste (il se règle dans Partir des données)');
            assert.equal(s1.mq.pop, 'anc'); assert.equal(s1.mq.from, '1800'); assert.equal(s1.mq.to, '1900'); assert.equal(s1.mq.mval, 'MAZAUD');
            assert.deepEqual(J(O.mapFilters(s1)), before, k + ' : mêmes filtres');
            assert.equal(norm(R.svg(J(s1))), svg0, k + ' : même dessin');
        }
        // la carte qui a ses propres années : le croisement avec la période d'avant (aucun ancien diagramme ne change)
        const sp = {kind: 'tilegrid', o: {what: 'p_men', from: '1820', to: '1950'}, mq: {from: '1800', to: '1900'}};
        assert.deepEqual([O.mapFilters(sp).from, O.mapFilters(sp).to], ['1820', '1900']);
        // un diagramme qui n'a rien de tout cela : le même objet, rien d'ajouté
        const c = sample('columns'), c1 = DS.migrate(J(c)); assert.deepEqual(c1, J(c));
    });

    await t('chaque exemple de chaque type se dessine pareil après migrate (anciens diagrammes)', () => {
        const diff = [];
        for (const k of KINDS) { const s = sample(k); let a = '', b = ''; try { a = norm(R.svg(J(s))); b = norm(R.svg(DS.migrate(J(s)))); } catch (e) { diff.push(k + ' : ' + e.message); continue; } if (a !== b) diff.push(k); }
        assert.deepEqual(diff, []);
    });

    await t('la phrase de Réglages : « Qui : … · 1800–1900 · compté : … », et le bouton « Modifier dans Partir des données »', () => {
        const s = DS.migrate({kind: 'tilegrid', o: {what: 'births', mPop: 'desc', mFrom: '1800', mTo: '1900'}, rows: []});
        const S = DS.summary(s);
        assert.match(S.text, /Qui : /); assert.match(S.text, /1800–1900/); assert.match(S.text, /compté : naissances/i);
        const h = DS.sumHtml(s); assert.match(h, /data-dgs-go/); assert.match(h, /Modifier dans Partir des données/);
        assert.doesNotMatch(h, /<select|<input/, 'lecture seule');
        const live = DS.summary({kind: 'columns', o: {}, live: {q: {what: 'deaths', pop: 'anc', from: '1700', to: '1800', more: [{what: 'births'}]}}});
        assert.match(live.text, /1700–1800/); assert.match(live.text, /décès/i);
        assert.match(DS.sumHtml(sample('fan')), /data-dgs-go/);
        const blk = DS.blockHtml(sample('tilegrid'), (o) => `<label data-opt="${o.k}">${o.label}</label>`);
        assert.match(blk, /data-dgs-src/); for (const k of ['from', 'to']) assert.match(blk, new RegExp(`data-opt="${k}"`)); assert.doesNotMatch(blk, /data-opt="what"/);
        assert.equal(DS.blockHtml(sample('columns'), o => o.k), '', 'rien à montrer pour un type sans réglage de données');
    });

    await t('l’éditeur : Réglages = la phrase + les réglages du type ; Partir des données = le bloc 🎯 en tête ; ⚙️ Personnaliser pour la présentation', () => {
        const e = src('assets/js/heritage-diagrams.js');
        assert.match(e, /DS\.settingsOptions\(spec\.kind\)/); assert.match(e, /DS\.sumHtml\(spec\)/); assert.match(e, /diagramSource\?\.blockHtml\(spec, optHtml\)/);
        assert.match(e, /data-dgs-go'\)\) \{ tab = 'app'; srcFocus = true/); assert.match(e, /diagramSource\.migrate\(rec\.spec\)/);
        const o = src('assets/js/heritage-diagram-options.js');
        assert.match(o, /\[data-dgs-src\] \[data-opt=/, 'le bloc commun d’une carte ne refait pas « Ce qui est compté »');
    });

    await t('＋ plusieurs données : chaque type dit comment, ou pourquoi pas (un type à venir sans l’un ni l’autre échoue)', () => {
        const none = [], how = {};
        for (const k of KINDS) { const m = DS.multiOf(k); if (!m.how) none.push(k); (how[m.how] ||= []).push(k); if (m.how === 'exempt') assert.ok(m.why && m.why.length > 20, k + ' : une raison écrite'); }
        assert.deepEqual(none, []);
        // ceux que la règle cite : déjà faits, ou faits maintenant
        for (const k of ['columns', 'line', 'n1horizon', 'radialstack', 'sunhier', 'dplbarline', 'dplhills', 'radialbar', 'circlepack', 'rings', 'monthrose']) assert.ok(['more', 'count', 'types'].includes(DS.multiOf(k).how), k);
        for (const k of ['calendar', 'spiral', 'crises', 'monthrose']) assert.equal(DS.multiOf(k).how, 'more', k + ' : « ＋ Ajouter une donnée », dessinée à part (tests/test-diagrammes-series-plus.js)');
        for (const k of ['choropleth', 'bubblemap', 'cartogram', 'tilegrid', 'spikemap', 'ratemap', 'bivarmap', 'smallmaps', 'beforeafter', 'minichartmap', 'dotdensity', 'map3d']) assert.equal(DS.multiOf(k).how, 'map', k);
        for (const k of ['kpi', 'sankey', 'metro', 'flowmap', 'flowsmap', 'flagmap', 'fan', 'lifeweeks'].filter(x => R.KINDS[x])) assert.equal(DS.multiOf(k).how, 'exempt', k);
        // le code suit ce que la liste promet
        const plus = src('assets/js/heritage-diagram-plus.js'); assert.match(plus, /countMore\(pane, 'dplhills', io\)/); assert.match(plus, /if \(k === 'dplbarline'\) countMore/);
        assert.match(src('assets/js/heritage-diagram-nouveaux.js'), /'by', 'more', 'sort'/);
        const c = src('assets/js/heritage-diagram-cartes.js'); assert.match(c, /fillMany\(s, q, fillZones\)/); assert.match(c, /data-dgm-show/); assert.match(c, /fields: \['more'\]/);
        assert.match(src('assets/js/heritage-diagram-options.js'), /\['period'\]\), 'more'\], kind, period: 'event', first/);
        assert.match(src('assets/js/heritage-diagrams.js'), /ext\.diagramSource\?\.autoCount\?\.\(k\)/);
    });

    await t('carte branchée : « Donnée montrée » = B (une autre donnée) ou un calcul par lieu (A ÷ B)', async () => {
        // deux lieux inventés ; naissances : Tulle 4, Naves 2 ; décès : Tulle 1, Naves 2
        const places = {1: ['Tulle', '19', 45.27, 1.77, 'Corrèze'], 2: ['Naves', '19', 45.31, 1.75, 'Corrèze']};
        const items = {births: [[1, 1, 1850], [2, 1, 1851], [3, 1, 1852], [4, 1, 1853], [5, 2, 1850], [6, 2, 1851]], deaths: [[1, 1, 1900], [5, 2, 1900], [6, 2, 1901]]};
        API.reply = (a, p) => (a === 'diagram_app_count' ? {items: (items[p.what] || []).map(([pid, pl, y]) => [pid, pl, y, null, 1, 0]), places, people: {1: 'Jean MAZAUD', 2: 'Marie DURAND', 3: 'Paul LACOMBE', 4: 'Rose MAZAUD', 5: 'Anne VALOMBRE', 6: 'Louis DURAND'}, counted: 6} : {});
        const K = R.KINDS.tilegrid; let got = null;
        const r0 = K.resolve;
        const base = {kind: 'tilegrid', o: {what: 'births'}, mq: {more: [{what: 'deaths'}, {op: 'div', a: 1, b: 0}]}, rows: []};
        // births n'est pas une « mesure » du catalogue (ancien choix de la carte) : on prend la mesure « Hommes » pour la première donnée
        items.p_men = items.births;
        got = await r0({...J(base), o: {what: 'p_men', mShow: 1}});
        assert.equal(got.rows.length, 3, 'B : les décès (3 lignes)');
        got = await r0({...J(base), o: {what: 'p_men', mShow: 2}});
        const v = Object.fromEntries(got.rows.map(r => [r.label, r.v]));
        assert.equal(v.Tulle, .25); assert.equal(v.Naves, 1); assert.equal(got.o.__mesure.what.unit, 'avg');
        got = await r0({...J(base), o: {what: 'p_men'}});
        assert.equal(got.rows.length, 6, 'A par défaut');
        API.reply = null;
    });

    await t('textes neufs : dans assets/i18n/src/diagrammes-source-unique.tsv (8 langues) et dans en.json', () => {
        const tsv = src('assets/i18n/src/diagrammes-source-unique.tsv'), lines = tsv.trim().split('\n');
        assert.equal(lines[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const en = JSON.parse(src('assets/i18n/en.json'));
        for (const s of ['Modifier dans Partir des données', 'Qui, quelles années, ce qui est compté', 'Donnée montrée', 'Qui : {v}', 'compté : {v}', 'Titre, couleurs, fond, taille des textes, légende, format : tout est dans ⚙️ Personnaliser.']) {
            assert.ok(lines.some(l => l.split(' ¦ ')[0] === s), s + ' dans le TSV'); assert.ok(en[s], s + ' dans en.json'); }
        lines.slice(1).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
    });

    console.log(`\n${passed} ✓, ${failed} ✗`);
    process.exit(failed ? 1 : 0);
})();
