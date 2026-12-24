'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ➕ Diagrammes « plus 40 », seconde moitié (assets/js/heritage-diagram-plus40b.js) : carte en camemberts, le monde vu de mon village,
 *    globe qui tourne, carte origine-destination en grille, mini-frises sur la carte, histomap, époques emboîtées, les mots dans le temps,
 *    mot en contexte, jeu de l'oie d'une vie, bande dessinée, diagramme de séquence, schéma de données, moyeu et rayons, matrice de
 *    risques, tapis de famille, mélodie des données, calligramme, affiche typographique (« carte à mini-graphiques » : minichartmap).
 *     node tests/test-diagrammes-plus40b.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_P4B=21018)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, couleurs, exemple aux noms inventés, « Partir des données ») ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ni « #id » ; vide → un message qui dit quoi ajouter ;
 *     calculs de référence : distance azimutale = distance du grand cercle (1 %), l'orthographique cache la face arrière, le contexte
 *     (KWIC) trouve chaque occurrence, les mots comptés par décennie, les notes montent avec les valeurs, le calligramme reste dans
 *     sa forme ; réglages gardés (genealogie-diagram-plus40b) ; textes traduits ; index.php ; rien en ligne.
 *  2. Navigateur (PHP + Playwright ; sinon sauté), petite base avec un vivant, une fiche confidentielle et des textes, à 1440 px, 390 px
 *     et 390 px en sombre : catalogue (TEMPLATES), tuiles, chaque sorte dans l'éditeur, état vide, « Partir des données » sans vivant
 *     ni fiche confidentielle (textes compris), export SVG et PNG, pas de défilement de côté, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b} (± ${eps})`);

const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const store = {};
const sb = { window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, MutationObserver: class { observe() {} },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    fetch: async url => { try { const b = readF(url); return { ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } catch (_) { return { ok: false }; } },
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.window.localStorage = sb.localStorage;
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus7.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js',
    'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-nouveaux5.js', 'app-lune-core.js', 'heritage-diagram-pousses.js', 'heritage-diagram-plus40a.js', 'heritage-diagram-plus40b.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P4 = ext.diagramPlus40b;
const KINDS = ['piemap', 'azimuthal', 'globe', 'odgrid', 'minitimemap', 'histomap', 'nestederas', 'wordtime', 'kwic', 'gooseboard', 'datacomic', 'sequence', 'dataschema', 'hubspoke', 'riskmatrix', 'familycarpet', 'melody', 'calligram', 'typoposter'];
const GROUP = k => (KINDS.indexOf(k) < 5 ? 'Cartes' : KINDS.indexOf(k) < 12 ? 'Temps et récit' : KINDS.indexOf(k) < 15 ? 'Schémas' : 'Art et son');
const NO_APP = ['sequence', 'dataschema', 'riskmatrix']; // des schémas à la main : rien dans la base ne les donne
const GEO = ['piemap', 'azimuthal', 'globe', 'odgrid', 'minitimemap'];
const FONT_K = new Set(['font', 'font2']); // les noms des polices (LCNDA_FONTS) ne se traduisent pas
const BAD = /Dessin impossible|NaN|undefined|Infinity|#\d+\b(?![0-9a-f])|fiche n°/;
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => ({ kind: k, ...J(R.KINDS[k].sample()) });
const svgOf = (spec, W = 800) => R.svg(spec, W);
const clean = s => s.replace(/(fill|stroke|color)="#[0-9a-f]{3,6}"/gi, '').replace(/url\(#[\w-]+\)|id="[\w-]+"/g, '');
const attrs = (svg, re) => [...svg.matchAll(re)].map(m => m.slice(1));
const hav = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(x)); };

async function sandbox() {
    for (const k of GEO) svgOf(sampleOf(k), 900); for (let i = 0; i < 3; i++) await ext.diagramCartes.pending();
    await t('les 19 sortes : icône, groupe, aide, tableaux, réglages, couleurs, exemple, « Partir des données », vectoriel ; aucun nom déjà pris', () => {
        assert.deepEqual(J(P4.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K && K.icon && K.label && String(K.help).length > 60, k);
            assert.equal(K.group, GROUP(k), k + ' : groupe'); assert.equal(typeof K.render, 'function'); assert.ok(K.vector, k); assert.equal(typeof K.afterDraw, 'function', k + ' : réglages gardés');
            assert.ok(K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux'); assert.ok(K.options.length >= 1, k + ' : réglages');
            assert.ok(K.app && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données »'); if (!NO_APP.includes(k)) assert.ok(K.app.sources.length >= 2, k + ' : un départ depuis la base');
            assert.ok(K.options.filter(o => o.type === 'color').length >= 1, k + ' : des couleurs (UI.colorField)'); }
        const others = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagram-plus40b.js').map(f => src('assets/js/' + f)).join('');
        for (const k of KINDS) assert.doesNotMatch(others, new RegExp(`\\b${k}: \\{icon|add\\('${k}'|\\b${k}: \\['`), k + ' : nom libre');
        assert.match(R.KINDS.minichartmap.label, /Petits graphiques sur la carte/, 'la carte à mini-graphiques existe déjà (minichartmap)');
        assert.equal(typeof R.KINDS.globe.time.range, 'function', 'globe : ▶ Lecture (vidéo)'); assert.equal(R.KINDS.globe.animParams[0].key, 'rot', 'globe : Studio d’animation (GIF)');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE) et marqués « exemple »', () => {
        for (const k of KINDS) { const s = R.KINDS[k].sample(), txt = JSON.stringify(s);
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w)); assert.deepEqual(caps, [], k);
            assert.match(txt, /exemple invent/i, k + ' : marqué exemple'); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN ni « #id »', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = svgOf(s, W); assert.doesNotMatch(clean(svg), BAD, `${k} ${W}`); assert.doesNotMatch(svg, /data-geo-wait/, k);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[2] > 80 && +vb[2] < 20000, `${k} ${W} : ${vb && vb[0]}`);
            for (const o of R.KINDS[k].options) { if (o.type === 'html' || /^hb/.test(o.k)) continue;
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Murat'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(clean(svgOf(sp, W)), /NaN|Dessin impossible|undefined|Infinity/, `${k} ${W} ${o.k}=${v}`); } }
        }
    });
    await t('vide : un message clair qui dit quoi ajouter (jamais un dessin blanc), et rien ne casse', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            const s = svgOf({ kind: k }, W); assert.match(s, /<text[^>]*>[^<]*(Ajoute|ajoute)[^<]*</, `${k} ${W} : message`);
            for (const spec of [{ kind: k, rows: [null, 'x', 4, [], {}], o: null }, { kind: k, rows: [{ name: '<b>x</b>', text: '<b>x</b>', x: 'zzz', value: 'x', year: 'x', lat: 'a', from: '25:99', prob: 9 }] }])
                assert.doesNotMatch(svgOf(spec, W), /NaN|Dessin impossible|<b>x/, k);
        }
    });
    await t('🧭 azimutale équidistante : la distance au centre est celle du grand cercle (à 1 % près), et la direction est vraie', () => {
        const C0 = [44.93, 2.44], pts = [[48.857, 2.352], [45.5, -73.57], [-34.6, -58.38], [-22.27, 166.44], [10.82, 106.63], [64.1, -21.9], [-33.9, 18.4], [44.93, 2.5]];
        for (const p of pts) { const q = P4.aeqd(C0[0], C0[1], p[0], p[1]), d = Math.hypot(q.x, q.y) * 6371.0088, g = hav(C0, p); near(d / g, 1, .01, `distance ${p}`); }
        const n = P4.aeqd(0, 0, 10, 0); near(Math.atan2(n.x, n.y), 0, 1e-9, 'plein nord'); const e = P4.aeqd(0, 0, 0, 10); near(Math.atan2(e.x, e.y), Math.PI / 2, 1e-9, 'plein est');
        const svg = svgOf(sampleOf('azimuthal'), 800), rows = sampleOf('azimuthal').rows.slice(1), got = attrs(svg, /data-km="([\d.]+)" data-px="([\d.]+)" data-kmpx="([\d.e+-]+)"/g);
        assert.equal(got.length, rows.length, 'un point par lieu');
        got.forEach(([km, px, kmpx], i) => { const g = hav(C0, [+rows[i].lat, +rows[i].lon]); near(+km / g, 1, .01, 'km ' + rows[i].name); near(+px * +kmpx / g, 1, .01, 'rayon dessiné ' + rows[i].name); });
        assert.ok((svg.match(/data-p4b-ring="/g) || []).length >= 2, 'des cercles de distance'); assert.match(svg, /data-p4b-land="1"/);
    });
    await t('🌍 orthographique : la face arrière est cachée (points, et lieux non dessinés)', () => {
        assert.equal(P4.ortho(0, 0, 0, 10).vis, true); assert.equal(P4.ortho(0, 0, 0, 180).vis, false); assert.equal(P4.ortho(0, 0, 0, 95).vis, false); assert.equal(P4.ortho(45, 2, -45, -178).vis, false, 'antipode');
        const q = P4.ortho(0, 0, 0, 90); near(Math.hypot(q.x, q.y), 1, 1e-9, 'le bord à 90°');
        const spec = { kind: 'globe', o: { rot: '0', tilt: '0', spin: false }, rows: [{ name: 'Devant', lat: '10', lon: '5' }, { name: 'Derrière', lat: '10', lon: '178' }, { name: 'Côté', lat: '0', lon: '80' }] }, svg = svgOf(spec, 800);
        assert.deepEqual(attrs(svg, /data-p4b-place="(\d+)"/g).map(a => +a[0]), [0, 2]); assert.match(svg, /data-p4b-hidden="1"/); assert.doesNotMatch(svg, />Derrière</);
        const s2 = svgOf({ ...spec, o: { ...spec.o, rot: '180' } }, 800); assert.deepEqual(attrs(s2, /data-p4b-place="(\d+)"/g).map(a => +a[0]), [1], 'tourné d’un demi-tour : l’autre face');
        const s3 = svgOf({ ...spec, o: { ...spec.o, __rot: 180 } }, 800); assert.deepEqual(attrs(s3, /data-p4b-place="(\d+)"/g).map(a => +a[0]), [1], 'la lecture (▶) fait tourner');
    });
    await t('🔎 mot en contexte : chaque occurrence est trouvée (accents, majuscules, plusieurs par texte, suites de mots), jamais un bout de mot', () => {
        const rows = [{ text: 'Le moulin, le Moulin et le MOULIN.' }, { text: 'moulinier ; remoulin ; moulins' }, { text: 'Le moulin neuf est au moulin-neuf.' }, { text: 'Église de l’église ; ÉGLISE.' }, { text: '' }];
        const h = P4.kwicFind(rows, 'moulin'); assert.equal(h.length, 5); assert.deepEqual(J(h.map(x => x.row)), [0, 0, 0, 2, 2]); assert.deepEqual(J(h.map(x => x.hit)), ['moulin', 'Moulin', 'MOULIN', 'moulin', 'moulin']);
        assert.equal(h[1].left, 'Le moulin, le '); assert.equal(h[1].right, ' et le MOULIN.');
        assert.equal(P4.kwicFind(rows, 'eglise').length, 3, 'sans accents'); assert.deepEqual(J(P4.kwicFind(rows, 'moulin neuf').map(x => x.hit)), ['moulin neuf', 'moulin-neuf'], 'une suite de mots');
        const texts = sampleOf('kwic').rows, n = texts.reduce((s, r) => s + (r.text.toLowerCase().match(/(?<![a-zà-ÿ])moulin(?![a-zà-ÿ])/g) || []).length, 0);
        const svg = svgOf(sampleOf('kwic'), 800); assert.equal((svg.match(/data-p4b-kwic="/g) || []).length, n, 'une ligne par occurrence'); assert.match(svg, new RegExp(`${n} fois`));
        const s2 = svgOf({ kind: 'kwic', o: { word: 'moulin' }, rows: [{ text: 'au moulin', ref: 'act:12' }] }, 800); assert.match(s2, /data-ref="act:12"/); assert.doesNotMatch(s2, />[^<]*act:12/, 'la référence ne se lit pas');
        sb.window.LCNDA_GUEST = true; try { assert.doesNotMatch(svgOf({ kind: 'kwic', o: { word: 'moulin' }, rows: [{ text: 'au moulin', ref: 'act:12' }] }, 800), /data-ref=/, 'consultation : rien ne s’ouvre'); } finally { delete sb.window.LCNDA_GUEST; }
    });
    await t('🔤 les mots dans le temps : les comptes par décennie sont justes (et par 1 000 mots)', () => {
        const rows = [{ text: 'Le blé, le pain, le blé.', year: '1851' }, { text: 'Blé noir ; BLÉ.', year: '1859' }, { text: 'Le pain.', year: '1862' }, { text: 'du pain de blé', year: '1875' }, { text: 'sans date blé' }, { text: 'emblé blés', year: '1855' }];
        const c = P4.wordCounts(rows, ['blé', 'pain', 'blé noir']); assert.deepEqual(J(c.map(e => [e.d, e.n])), [[1850, [4, 1, 1]], [1860, [0, 1, 0]], [1870, [1, 1, 0]]]);
        assert.deepEqual(J(c.map(e => e.tot)), [11, 2, 4], 'mots lus');
        const svg = svgOf({ kind: 'wordtime', o: { words: 'blé, pain' }, rows }, 800); assert.match(svg, /data-p4b-word="0" data-counts="1850:4,1860:0,1870:1"/); assert.match(svg, /data-p4b-word="1" data-counts="1850:1,1860:1,1870:1"/);
        assert.match(svgOf({ kind: 'wordtime', o: { words: 'blé', step: '25' }, rows }, 800), /data-counts="1850:4,1875:1"/);
        assert.deepEqual(J(P4.wordsOf({}, [{ text: 'moulin moulin moulin église église gare' }])), ['moulin', 'eglise'], 'vide : les plus fréquents');
    });
    await t('🎵 mélodie : les notes montent avec les valeurs (jamais plus grave quand la valeur grandit), pour chaque gamme', () => {
        const v = [5, 1, 9, 3, 3, 12, 0, 7, 11, 2, 8];
        for (const scale of Object.keys(P4.SCALES)) for (const oct of [1, 2, 3]) { const n = P4.notesOf(v, { scale, oct, root: 60 }), idx = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
            for (let i = 1; i < idx.length; i++) assert.ok(n[idx[i]] >= n[idx[i - 1]], `${scale} ${oct} : ${v[idx[i - 1]]} → ${v[idx[i]]}`);
            assert.equal(Math.min(...n), 60, 'la plus petite valeur : la tonique'); assert.equal(Math.max(...n), 60 + 12 * oct, 'la plus grande : l’octave du dessus'); }
        const svg = svgOf({ kind: 'melody', rows: [1, 2, 3, 4].map(x => ({ value: String(x) })) }, 800); assert.deepEqual(attrs(svg, /data-midi="(\d+)"/g).map(a => +a[0]), [60, 69, 76, 84], 'deux octaves de do majeur : 1 → do, 4 → do deux octaves plus haut');
    });
    await t('✍ calligramme : chaque ligne de texte reste dans la forme (maison, arbre, cœur, cercle, tracé à soi), à 900 et 390 px', () => {
        for (const shape of ['', 'tree', 'heart', 'circle', 'custom']) for (const W of [900, 390]) {
            const spec = { ...sampleOf('calligram'), o: { shape, path: 'M10 10 L200 10 Q240 120 120 220 C60 200 20 140 10 10 Z' } }, L = P4.calli(spec, W, 14); assert.ok(L.lines.length > 4, `${shape} ${W}`);
            for (const l of L.lines) for (const [x, y] of [[l.x1, l.y - L.half], [l.x2, l.y - L.half], [l.x1, l.y + L.half], [l.x2, l.y + L.half]]) assert.ok(P4.inPoly(L.poly, x, y), `${shape} ${W} : « ${l.s} » sort de la forme en ${x}, ${y}`);
            const svg = svgOf(spec, W); assert.equal((svg.match(/data-p4b-cl="/g) || []).length, L.lines.length); assert.match(svg, /lengthAdjust="spacingAndGlyphs"/);
        }
        assert.equal(P4.pathPts('M0 0 h10 v10 h-10 z').length, 4); assert.equal(P4.pathPts('rien'), null);
    });
    await t('les autres : camemberts, grille OD, mini-frises, histomap, époques, jeu de l’oie, BD, séquence, schéma, moyeu, risques, tapis, affiche', () => {
        const pm = svgOf(sampleOf('piemap'), 900), rr = attrs(pm, /data-total="([\d.]+)" data-r="([\d.]+)"/g).map(a => [+a[0], +a[1]]); assert.equal(rr.length, 8);
        rr.forEach(([tt, r]) => near(r / Math.sqrt(tt), rr[0][1] / Math.sqrt(rr[0][0]), .02, 'surface ∝ total'));
        const od = svgOf(sampleOf('odgrid'), 900), want = sampleOf('odgrid').rows.reduce((s, r) => s + +r.count, 0); assert.equal(attrs(od, /data-p4b-od="[\d,]+" data-n="(\d+)"/g).reduce((s, a) => s + +a[0], 0), want, 'chaque départ compté une fois');
        assert.equal(attrs(od, /data-p4b-odc="[\d,>]+" data-n="(\d+)"/g).reduce((s, a) => s + +a[0], 0), want, 'les petites grilles aussi');
        const mt = svgOf(sampleOf('minitimemap'), 900); assert.equal(attrs(mt, /data-p4b-mtl="\d+" data-n="(\d+)"/g).reduce((s, a) => s + +a[0], 0), sampleOf('minitimemap').rows.length);
        const H = P4.histoShares(sampleOf('histomap').rows); H.share.forEach(r => near(r.reduce((s, v) => s + v, 0), 1, 1e-9, 'les parts font 1')); assert.equal((svgOf(sampleOf('histomap'), 800).match(/data-p4b-stream="/g) || []).length, 4);
        const ne = svgOf(sampleOf('nestederas'), 800); assert.deepEqual([1, 2, 3].map(l => (ne.match(new RegExp(`data-level="${l}"`, 'g')) || []).length), [3, 6, 6]);
        const go = svgOf(sampleOf('gooseboard'), 900); assert.equal((go.match(/data-p4b-sq="/g) || []).length, 63); assert.equal((go.match(/data-ev="1"/g) || []).length, 14); assert.equal(P4.spiral(9, 7).length, 63); assert.equal(new Set(P4.spiral(9, 7).map(String)).size, 63);
        assert.equal((svgOf(sampleOf('datacomic'), 800).match(/data-p4b-panel="/g) || []).length, 4);
        const sq = svgOf(sampleOf('sequence'), 800), ys = attrs(sq, /data-p4b-msg="\d+" data-from="\d+" data-to="\d+" data-y="([\d.]+)"/g).map(a => +a[0]); assert.equal(ys.length, 8); assert.ok(ys.every((y, i) => !i || y > ys[i - 1]), 'de haut en bas');
        const ds = svgOf(sampleOf('dataschema'), 800); assert.equal((ds.match(/data-p4b-table="/g) || []).length, 5); assert.equal((ds.match(/data-p4b-rel="/g) || []).length, 4);
        const hs = svgOf(sampleOf('hubspoke'), 800); assert.equal((hs.match(/data-p4b-node="\d+"/g) || []).length, 14); assert.match(hs, /data-depth="3"/);
        const rm = svgOf(sampleOf('riskmatrix'), 800); assert.equal((rm.match(/data-p4b-cell="/g) || []).length, 25); assert.equal((rm.match(/data-p4b-risk="/g) || []).length, 10); assert.match(rm, /data-p="4" data-g="4" data-zone="3"/); assert.equal(P4.zoneOf(1, 1), 0); assert.equal(P4.zoneOf(5, 5), 3);
        const c1 = svgOf(sampleOf('familycarpet'), 800); assert.equal(c1, svgOf(sampleOf('familycarpet'), 800), 'toujours le même dessin'); assert.equal((c1.match(/data-p4b-row="/g) || []).length, 24);
        assert.match(c1, /data-motif="diamond" data-reps="4"/); assert.equal(P4.motifOf('f'), 'chevron'); assert.equal(P4.motifOf(''), 'dots');
        const tp = svgOf(sampleOf('typoposter'), 800); assert.equal((tp.match(/data-p4b-fig="/g) || []).length, 5); assert.match(svgOf({ ...sampleOf('typoposter'), o: { font: 'courier' } }, 800), /font-family="&quot;Courier New&quot;,monospace"/);
    });
    await t('💾 les derniers choix d’allure sont gardés (genealogie-diagram-plus40b) et repris par l’exemple ; rien en mode consultation', () => {
        const spec = { kind: 'riskmatrix', o: { c3: '#aa0000', title: 'pas gardé', probNames: 'non' } }, api = { spec: () => spec };
        R.KINDS.riskmatrix.afterDraw({}, api); const v = JSON.parse(store['genealogie-diagram-plus40b']); assert.deepEqual(J(v.riskmatrix), { c3: '#aa0000' });
        assert.equal(R.KINDS.riskmatrix.sample().o.c3, '#aa0000');
        delete store['genealogie-diagram-plus40b']; sb.window.LCNDA_GUEST = true; try { R.KINDS.riskmatrix.afterDraw({}, api); assert.equal(store['genealogie-diagram-plus40b'], undefined, 'invité : rien'); } finally { delete sb.window.LCNDA_GUEST; }
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, groupes, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.group, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { if (/^hb/.test(o.k)) return; if (o.label) seen.add(o.label); if (!FONT_K.has(o.k)) (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices && !/^hb/.test(o.k)) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); } }
            R.svg({ kind: 'kwic', o: { word: 'zzz' }, rows: [{ text: 'a' }] }, 900); R.svg({ kind: 'calligram', o: { shape: 'custom', path: 'x' }, rows: [{ text: 'a' }] }, 900);
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+ )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Murat|Paris|Lyon|Bordeaux|Alger|Montréal|Buenos Aires|Nouméa|Hô Chi Minh-Ville|New York|Aurillac|Salers|Saint-Flour|Mauriac|Maurs|Riom-ès-Montagnes|Chaudes-Aigues|Clermont-Ferrand|Georgia|Times|personne|famille|evenement|lieu|source|MAZAUD, LACOMBE, DURAND, VALOMBRE)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 200, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-plus40b.tsv')));
    });
    await t('index.php charge le fichier après la 1re moitié (et les cartes) ; rien en ligne ; la lecture des textes respecte la règle des exports', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-diagram-plus40b\.js\?v=\d+" defer><\/script>/);
        for (const f of ['plus40a', 'pousses', 'cartes-plus7', 'loin-de', 'habillage', 'cartes']) assert.ok(idx.indexOf('heritage-diagram-plus40b.js') > idx.indexOf(`heritage-diagram-${f}.js`), f);
        const js = src('assets/js/heritage-diagram-plus40b.js'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|https?:\/\//, 'pas de requête'); assert.match(js, /is-kiosk/); assert.match(js, /LCNDA_GUEST/); assert.doesNotMatch(js, /localStorage\.setItem\((?!LS_KEY)/);
        const php = src('lib/diagram_plus40b.php'); assert.match(php, /df_hidden_people/); assert.doesNotMatch(php, /INSERT|UPDATE|DELETE/);
        assert.match(src('assets/js/heritage-diagram-projections.js'), /'azimuthal'/, 'pas de choix de projection pour les sortes qui ont la leur');
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-p4b-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Salers', 45.14, 2.5], ['Paris', 48.857, 2.352]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']; $P = ['Aurillac', 'Murat', 'Salers', 'Paris'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0) use ($ins, $ev, $t, $pl, $P) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), (1 + $id % 27) . ' mai ' . $by, $by, $pl[$P[$id % 4]]]);
  if ($dy) $ev->execute(['person', $id, $t('DEAT'), "9 juin $dy", $dy, $pl[$P[($id + 1) % 4]]]);
  $ev->execute(['person', $id, $t('RESI'), (string) ($by + 25), $by + 25, $pl[$P[($id + 2) % 4]]]); };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl, $P) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl[$P[$f % 4]]]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(?,?,?,?)')->execute([$f, $k, 'biological', 'biological']); };
for ($s = 1; $s <= 31; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8, 16], true);
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 50 + $s % 25, 'deceased', 0, $s === 1 ? 1 : 0); }
for ($s = 1; $s <= 15; $s++) $fam(2 * $s, 2 * $s + 1, 1880 - 30 * (int) floor(log($s, 2)) - 2, [$s]);
$person(50, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living'); $person(52, 'Louise', 'VALOMBRE', 'female', 1885, 1950); $person(53, 'Paul', 'MAZAUD', 'male', 1908, 1979); $fam(1, 52, 1905, [50, 53]);
$person(51, 'Ursule', 'SECRETNOM', 'female', 1856, 1930, 'deceased', 1); $fam(51, 2, 1876, []);
$note = $pdo->prepare('INSERT INTO notes(entity_type,entity_id,title,body) VALUES(?,?,?,?)');
$note->execute(['person', 2, 'Le moulin', 'Pierre tient le moulin de Murat ; le moulin moud le blé. Son petit-fils Zéphirin VIVANTNOM en parle encore.']);
$note->execute(['person', 4, 'La foire', 'Le blé se vend à la foire ; le moulin tourne.']);
$note->execute(['person', 50, 'Vivant', 'Le moulin moderne de MOTVIVANT.']);
$note->execute(['person', 51, 'Secret', 'Le moulin caché de MOTSECRET.']);
$pdo->exec("INSERT INTO media(title,transcription,date_text) VALUES('Lettre du moulin','Lettre : le moulin est vendu en 1890.','1890'),('Photo','Au moulin avec MOTPHOTO.','2001')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(2,'person',50)");
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_P4B) || 21018, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_P4B=… pour en choisir un autre)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true }], ['390 px sombre', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', acceptDownloads: true }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base, { timeout: 60000 });
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramPlus40b && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const waitGeo = () => p.waitForFunction(() => !document.querySelector('.h-dg-dlg [data-dg-preview] [data-geo-wait]'), null, { timeout: 20000 });
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { spec: { kind, o: {}, ...spec } } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };
            await t(`navigateur : les 19 sortes dans le catalogue (TEMPLATES) une seule fois, et leurs tuiles (${label})`, async () => {
                const [inTpl, models] = await p.evaluate(kinds => { const all = window.LCNDA_EXT.diagramsInternals.TEMPLATES(), model = x => x.preset || x.o; return [kinds.map(k => all.filter(x => x.kind === k && !model(x)).length), all.filter(x => kinds.includes(x.kind) && model(x)).map(x => [x.kind, x.preset || JSON.stringify(x.o)])]; }, KINDS);
                assert.deepEqual(inTpl, KINDS.map(() => 1), 'une fois chacune dans le catalogue');
                assert.deepEqual(models, [['calligram', 'portrait']], 'un seul modèle prêt en plus : 🧾 « Le portrait en noms » (heritage-diagram-etonnants-d-def.js), une seule fois');
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    return out; }, KINDS);
                for (const k of KINDS) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                await noSide(); await shot('galerie');
            });
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, départs, état vide (${label})`, async () => {
                await open(k); if (GEO.includes(k)) await waitGeo();
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/); await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                assert.ok(await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg [data-opt][type="color"]')].every(e => !e.offsetParent || e.closest('.ui-color')), null, { timeout: 8000 }).then(() => true, () => false), 'les couleurs : le sélecteur de l’app (UI.colorField)');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]'); await noSide('départ');
                await open(k, { rows: [], o: {} });
                const e = await preview(); assert.match(e, /Ajoute|ajoute/, 'état vide : dire quoi ajouter'); assert.doesNotMatch(clean(e).replace(/#[0-9a-f]{6}\b/gi, ''), /#\d+\b(?![0-9a-f])/, 'jamais « #id »'); await noSide('vide');
            });
            if (full) await t(`navigateur : 🌍 le globe tourne seul, se tourne à la souris ; 🎵 ▶ Jouer et ■ Arrêter (${label})`, async () => {
                await open('globe'); await waitGeo(); const r0 = await p.$eval('[data-p4b-globe]', g => +g.dataset.rot); await p.waitForFunction(r => Math.abs(+document.querySelector('[data-p4b-globe]').dataset.rot - r) > 2, r0, { timeout: 8000 });
                const b = await p.$eval('[data-p4b-globe]', g => { const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.mouse.move(b[0], b[1]); await p.mouse.down(); await p.mouse.move(b[0] + 60, b[1] + 10, { steps: 4 }); await p.mouse.up();
                await p.waitForSelector('.h-dg-dlg [data-p4b-globe]', { timeout: 8000 }); assert.doesNotMatch(await preview(), /NaN/);
                await open('melody'); await p.waitForSelector('.h-dg-dlg [data-p4b-play]'); await p.click('.h-dg-dlg [data-p4b-play]'); await p.waitForTimeout(400); await p.click('.h-dg-dlg [data-p4b-stop]');
            });
            if (full) await t(`navigateur : 💾 un réglage d’allure changé est gardé dans genealogie-diagram-plus40b (${label})`, async () => {
                await open('calligram'); await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt="outline"]');
                await p.click('.h-dg-dlg [data-opt="outline"]'); await p.waitForFunction(() => /"outline":false/.test(localStorage.getItem('genealogie-diagram-plus40b') || ''), null, { timeout: 8000 });
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — sans vivant nommé ni fiche confidentielle, textes compris (${label})`, async () => {
                const res = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    for (const k of kinds) { const K = R.KINDS[k];
                        for (const [key] of K.app.sources) { if (key === 'ex') continue;
                            try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 700);
                                out[k + ':' + key] = { ok: true, n: (s.rows || []).length, txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                            catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
                    return out; }, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    assert.ok(r.ok, key + ' : ' + r.msg);
                    assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, /SECRETNOM|Ursule|MOTSECRET/, key + ' : fiche confidentielle'); assert.doesNotMatch(r.txt, /VIVANTNOM|Zéphirin|MOTVIVANT|MOTPHOTO/, key + ' : vivant'); assert.doesNotMatch(r.txt, /\b1995\b/, key + ' : vivant (année)');
                    assert.doesNotMatch(r.txt.replace(/="#[0-9a-f]{3,8}"/gi, '').replace(/url\(#[\w-]+\)/g, ''), /fiche n°|"#\d+"|>#\d+</, key + ' : jamais « #id »');
                }
                assert.match(res['kwic:texts'].txt, /Personne vivante en parle/, 'le nom d’un vivant dans un texte : masqué'); assert.match(res['kwic:texts'].txt, /moulin est vendu/, 'la transcription d’un média');
                const wt = res['wordtime:texts'].txt; assert.match(wt, /data-p4b-word/);
            });
            if (full) await t(`navigateur : export SVG et PNG des 19 sortes (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of KINDS) {
                    await open(k); if (GEO.includes(k)) await waitGeo(); const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k); if (GEO.includes(k)) await waitGeo(); const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
                    await closeAll(p);
                }
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await closeAll(p);
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}
(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ ➕ Diagrammes « plus 40 » (2e moitié) : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
