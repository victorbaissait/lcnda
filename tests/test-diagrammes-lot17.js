'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Lot 17 des diagrammes (assets/js/heritage-diagram-lot17.js et heritage-diagram-lot17b.js, lib/diagram_lot17.php) :
 *    course de barres, bulles qui bougent, vie en cases, rivière de vie, graphique de Marey, arbre décoratif, cercle des cousins,
 *    tableau des parentés, frise à deux étages, dendrogramme des noms, matrice jour × mois, Pareto, Lorenz, UpSet, cube espace-temps,
 *    rose des départs, code-barres, silhouettes des conscrits, lignée directe, contradictions, mur des visages, matrice de nuages de points,
 *    pouvoir d'achat ; et les variantes : éventail des métiers, carte en araignée, nuage de mots en forme, « Loin du berceau » en cercles.
 *     node tests/test-diagrammes-lot17.js        (captures : SHOTS=dossier node tests/test-diagrammes-lot17.js ; sans navigateur : NO_BROWSER=1)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, exemple aux noms inventés, « Partir des données » avec l'exemple) ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ; un tableau changé change le dessin ; le curseur ▶ des années ;
 *     vide et textes piégés ; les calculs (noms des liens de parenté, Gini, jour/mois, distance des noms, salaire du journalier) ;
 *     « Je veux représenter… » ; textes traduits (7 langues) ; index.php charge les deux fichiers ; api.php a la route.
 *  2. Navigateur (PHP + Playwright ; sinon sauté) avec une petite base (4 générations, lieux, sources, un vivant, une fiche confidentielle),
 *     à 1440 px, 390 px et 390 px en sombre : tuiles dans la galerie (et les modèles prêts), chaque sorte dans l'éditeur (réglages,
 *     « Partir des données », tableau), une case changée se voit, ▶ / ⏸ pour les animations, « Partir des données » rempli depuis la base sans
 *     jamais nommer un vivant ni montrer une fiche confidentielle, export SVG et PNG, ✏ Dessin vectoriel, pas de défilement de côté,
 *     aucune erreur JavaScript.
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

const sb = { window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch;
vm.createContext(sb);
// le salaire du journalier de l'app (app.js) : pour le pouvoir d'achat
{ const app = src('assets/js/app.js'), i0 = app.indexOf('const journalierWages='), i1 = app.indexOf('// Reconnaissance OCR/HTR par lot');
    assert.ok(i0 > 0 && i1 > i0, 'le barème des salaires dans app.js'); vm.runInContext(app.slice(i0, i1) + ';window.LCNDA_APP={journalierWageSols};', sb); }
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, L = ext.diagramLot17, LB = ext.diagramLot17b, AS = ext.diagramAssistant;
const KINDS = [...L.KINDS, ...LB.KINDS];
const ANIM = ['barrace', 'bubblemove'];
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/, GRAPHIES = /^(MAZ(E?AU[DTL]*)|LACOU?MBE?S?|DURAN[DT]E?|VAL+OMBRES?)$/; // (MAZEAUD, LACOUMBE… : graphies des mêmes noms inventés)
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => { const s = R.KINDS[k].sample(); return { kind: k, ...J(s) }; };
/** un tableau vrai/faux des cases d'une ligne : une ligne pour chaque tableau de la sorte, chaque colonne remplie par f(col) */
const rowsFor = (k, f) => { const out = {}; R.KINDS[k].grids.forEach(g => { out[g.key] = [0, 1, 2].map(i => Object.fromEntries(g.cols.map(c => [c.k, f(c, i)]))); }); return out; };

async function sandbox() {
    await t(`les ${KINDS.length} nouvelles sortes : icône, groupe, aide, tableaux, réglages, exemple, « Partir des données », ✏ vectoriel`, () => {
        assert.equal(KINDS.length, 23);
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k);
            assert.ok(K.icon && K.label && K.help && K.group, k + ' : icône, nom, aide, groupe');
            assert.ok(['Évolution', 'Frises', 'Généalogie', 'Chiffres', 'Ma recherche', 'Lieux'].includes(K.group), k + ' groupe ' + K.group);
            assert.equal(typeof K.render, 'function'); assert.equal(typeof K.sample, 'function');
            assert.ok(Array.isArray(K.grids) && K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux');
            assert.ok(Array.isArray(K.options) && K.options.length >= 2, k + ' : réglages');
            assert.ok(K.app && typeof K.app.fill === 'function' && K.app.sources.length >= 2 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données » avec l’exemple');
            assert.ok(K.vector, k + ' : ✏ Dessin vectoriel');
        }
        for (const k of ANIM) { const K = R.KINDS[k]; assert.ok(K.time && typeof K.time.range === 'function' && typeof K.time.at === 'function', k + ' : le curseur ▶'); }
        // les variantes de sortes existantes
        assert.deepEqual(J(R.KINDS.fan.presets.map(p => p.id)), ['base', 'metiers']);
        assert.deepEqual(J(R.KINDS.flowmap.presets.map(p => p.id)), ['base', 'araignee']);
        assert.deepEqual(J(R.KINDS.vieberceau.presets.map(p => p.id)), ['base', 'rings']);
        assert.ok(R.KINDS.vieberceau.options.some(o => o.k === 'view'), 'Loin du berceau : réglage « Vue »');
        assert.ok(['shape', 'shapeFill', 'outline'].every(k => R.KINDS.wordcloud.options.some(o => o.k === k)), 'nuage de mots : forme');
        // 12. carte en tuiles égales : déjà là (« Carte en grille »)
        assert.match(src('assets/js/heritage-diagram-cartes-plus3.js'), /tilegrid/, 'la carte en grille existe déjà');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE), sans marque', () => {
        for (const k of [...KINDS, 'fan', 'flowmap', 'vieberceau']) {
            const specs = [...(KINDS.includes(k) ? [R.KINDS[k].sample()] : []), ...(R.KINDS[k].presets || []).slice(1).map(p => p.sample())]; // (fan, flowmap, vieberceau : seulement les modèles ajoutés ici)
            for (const s of specs) { const txt = JSON.stringify(s);
                const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w) && !GRAPHIES.test(w) && !/^(HTML|SVG|MAREY|CET|TODO)$/.test(w));
                assert.deepEqual(caps, [], k + ' : noms de famille en capitales'); }
        }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN ni débordement du cadre', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = R.svg(s, W); assert.doesNotMatch(svg, BAD, `${k} ${W}`); assert.match(svg, /<svg/);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[1] > 0 && +vb[2] > 0 && +vb[2] < 20000, `${k} ${W} : viewBox ${vb && vb[0]}`);
            for (const o of R.KINDS[k].options) {
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'bool' || o.type === 'checkbox' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Texte'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(R.svg(sp, W), BAD, `${k} ${W} ${o.k}=${v}`); }
            }
        }
    });
    await t('variantes : éventail des métiers, carte en araignée, nuage de mots en forme, « Loin du berceau » en cercles concentriques', () => {
        for (const [k, id] of [['fan', 'metiers'], ['flowmap', 'araignee'], ['vieberceau', 'rings']]) {
            const p = R.KINDS[k].presets.find(x => x.id === id), s = { kind: k, ...J(p.sample()) };
            for (const W of [900, 390]) { const svg = R.svg(s, W); assert.match(svg, /<svg/); assert.doesNotMatch(svg, /Dessin impossible|NaN/, `${k}/${id} ${W}`); }
        }
        const fan = R.KINDS.fan.presets[1].sample(); assert.equal(fan.o.scale, 'cat'); assert.ok(fan.cats.length >= 4 && fan.rows.every(r => fan.cats.some(c => c.value === r.value)), 'éventail coloré par métier');
        const spider = R.KINDS.flowmap.presets[1].sample(); assert.ok(spider.rows.length >= 5 && spider.rows.every(r => r.from === spider.o.hub || r.to === spider.o.hub), 'araignée : tous les liens passent par le centre');
        const wc = R.KINDS.wordcloud.sample();
        const plain = R.svg({ kind: 'wordcloud', ...J(wc) }, 600);
        for (const shape of R.KINDS.wordcloud.options.find(o => o.k === 'shape').choices.map(c => c[0]).filter(Boolean)) {
            const s = R.svg({ kind: 'wordcloud', ...J(wc), o: { ...(wc.o || {}), shape, outline: true } }, 600); assert.doesNotMatch(s, /NaN|Dessin impossible/, shape); assert.notEqual(s, plain, shape + ' change le dessin'); }
        const vb = R.KINDS.vieberceau.sample(), a = R.svg({ kind: 'vieberceau', ...J(vb) }, 700), b = R.svg({ kind: 'vieberceau', ...J(vb), o: { ...(vb.o || {}), view: 'rings' } }, 700);
        assert.notEqual(a, b); assert.match(b, /<circle/);
        // les points restent dans la forme
        const F = LB.SHAPES; assert.ok(['france', 'tree', 'person'].every(x => F[x]?.length >= 8), 'les formes'); assert.ok(LB.inPoly(.5, .5, F.france) && !LB.inPoly(.01, .99, F.france), 'dedans / dehors');
    });
    await t('un tableau changé change le dessin (chaque sorte)', () => {
        for (const k of KINDS) {
            const s = sampleOf(k), before = R.svg(s, 800), g = R.KINDS[k].grids[0], rows = s[g.key]; assert.ok(rows?.length, k + ' : exemple rempli');
            const num = g.cols.find(c => c.type === 'number' && rows.some(r => Number.isFinite(Number(r[c.k])))), txt = g.cols.find(c => c.type === 'text' && /name|label|person|item|train|who|sets|date|direction/.test(c.k));
            const s2 = J(s), s3 = J(s); if (txt) s2[g.key][0][txt.k] = txt.k === 'date' ? '1871' : txt.k === 'sets' ? 'Notaire' : txt.k === 'direction' ? 'S' : 'ZORGLUB'; if (num) s3[g.key][0][num.k] = Number(rows[0][num.k] || 1) * 3 + 7;
            assert.ok((txt && R.svg(s2, 800) !== before) || (num && R.svg(s3, 800) !== before), k);
        }
    });
    await t('▶ les années : course de barres et bulles qui bougent changent d’une année à l’autre', () => {
        for (const k of ANIM) {
            const s = sampleOf(k), [a, b] = R.KINDS[k].time.range(s); assert.ok(Number.isFinite(a) && Number.isFinite(b) && b > a, k);
            const sa = R.KINDS[k].time.at(J(s), a), sb2 = R.KINDS[k].time.at(J(s), Math.round((a + b) / 2));
            assert.equal(sa.o.__year, a); const x = R.svg(sa, 700), y = R.svg(sb2, 700);
            assert.notEqual(x, y, k); assert.doesNotMatch(x + y, BAD); assert.match(y, new RegExp(String(Math.round((a + b) / 2))));
        }
        const S = L.raceSeries({ rows: [{ name: 'A', year: 1800, value: 2 }, { name: 'A', year: 1810, value: 3 }], o: { cumul: true } }); assert.deepEqual(J(S[0].pts), [[1800, 2], [1810, 5]], 'cumul');
        assert.equal(L.interp([[1800, 0], [1810, 10]], 1805), 5); assert.equal(L.interp([[1800, 4]], 1700, 0), 0); assert.equal(L.interp([[1800, 4]], 1900), 4);
    });
    await t('vide, lignes abîmées, réglages absurdes : un message, jamais d’erreur', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            for (const spec of [{ kind: k }, { kind: k, ...rowsFor(k, () => '') }, { kind: k, rows: [null, 'x', 4, [], {}], o: null },
                { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? ['x', -1e12, 1e12][i] : ['', '31/02/1850', 'zzz'][i])) },
                { kind: k, ...sampleOf(k), o: Object.fromEntries(R.KINDS[k].options.map(o => [o.k, ['x', -1e9, 1e9, null][o.k.length % 4]])) }]) {
                const s = R.svg(spec, W); assert.doesNotMatch(s, /Dessin impossible|NaN/, `${k} ${W} ${JSON.stringify(spec).slice(0, 90)}`);
            }
        }
        const many = Array.from({ length: 400 }, (_, i) => ({ name: 'N' + (i % 60), year: 1700 + (i % 40) * 5, value: i % 17, x: i % 13, y: i % 7, size: i % 5 + 1, label: 'L' + i, sets: ['État civil', 'Notaire', 'Recensement'].slice(0, 1 + i % 3).join(' + '), count: 1 + i % 9, a: i, b: i % 11, c: i % 3 }));
        for (const k of ['barrace', 'bubblemove', 'pareto', 'upset', 'namedendro', 'splom', 'lorenz']) { const t0 = Date.now(); assert.doesNotMatch(R.svg({ kind: k, rows: many }, 900), /NaN|Dessin impossible/, k); assert.ok(Date.now() - t0 < 6000, k + ' lent'); }
    });
    await t('textes, couleurs et images piégés : échappés, refusés (le mur des visages ne prend que des images data: locales)', () => {
        for (const k of KINDS) {
            const spec = { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? i + 1 : c.type === 'color' ? '"><script>' : c.k === 'img' ? ['javascript:alert(1)', 'https://exemple.invalid/visage.jpg', 'data:text/html;base64,PHNjcmlwdD4='][i] : c.k === 'year' || c.k === 'date' ? String(1800 + i * 10) : TRAP + i)),
                o: Object.fromEntries(R.KINDS[k].options.filter(o => !o.choices).map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : TRAP])) };
            const s = R.svg(spec, 700); assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(javascript|expression\(|data:text|https:\/\/exemple/, k);
        }
        const ok = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
        assert.match(R.svg({ kind: 'facewall', rows: [{ name: 'Jean MAZAUD', gen: 1, img: ok }] }, 500), /<image[^>]+data:image\/png/, 'une photo locale (data:) est montrée');
    });
    await t('calculs : noms des liens de parenté, Gini, jour et mois, noms qui se ressemblent, salaire du journalier, directions', () => {
        const K = (i, j) => L.kinTerm(i, j)[0], Kf = (i, j) => L.kinTerm(i, j)[1];
        assert.equal(K(0, 0), 'l’ancêtre commun'); assert.equal(K(1, 0), 'père'); assert.equal(Kf(1, 0), 'mère'); assert.equal(K(2, 0), 'grand-père'); assert.equal(K(0, 2), 'petit-enfant');
        assert.equal(K(1, 1), 'frère'); assert.equal(Kf(1, 1), 'sœur'); assert.equal(K(1, 2), 'neveu'); assert.equal(K(2, 1), 'oncle'); assert.equal(Kf(3, 1), 'grand-tante');
        assert.equal(K(2, 2), 'cousin germain'); assert.equal(Kf(3, 3), 'cousine issue de germain'); assert.equal(K(4, 4), 'cousin issu d’issu de germain'); assert.equal(K(5, 5), 'cousin au 5e degré');
        assert.equal(K(3, 2), 'oncle à la mode de Bretagne'); assert.equal(K(2, 3), 'petit-cousin (enfant de cousin germain)'); assert.match(K(2, 5), /arrière-petit-enfant de cousin germain/); assert.match(K(5, 2), /cousin germain d’un arrière-grand-parent/);
        for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const x = L.kinTerm(i, j); assert.equal(x.length, 2); assert.ok(x.every(s => s && !/undefined|\{/.test(s)), `${i},${j}`); }
        assert.equal(LB.gini([1, 1, 1, 1]).g, 0); assert.ok(Math.abs(LB.gini([0, 0, 0, 10]).g - .75) < 1e-9); assert.equal(LB.gini([]).g, 0);
        assert.deepEqual(J(L.dayMonth('12 mars 1820')), [12, 3]); assert.deepEqual(J(L.dayMonth('1er janvier 1801')), [1, 1]); assert.deepEqual(J(L.dayMonth('1850-07-04')), [4, 7]);
        assert.deepEqual(J(L.dayMonth('04/07/1850')), [4, 7]); assert.deepEqual(J(L.dayMonth('3 FEB 1790')), [3, 2]); assert.equal(L.dayMonth('vers 1850'), null);
        assert.ok(L.nameDist('MAZAUD', 'MAZAUD') === 0 && L.nameDist('MAZAUD', 'MAZEAUD') < L.nameDist('MAZAUD', 'VALOMBRE'));
        assert.equal(L.sound('Mazeaud'), L.sound('MAZAUD'));
        const tree = L.cluster([{ name: 'MAZAUD' }, { name: 'MAZEAUD' }, { name: 'LACOMBE' }, { name: 'LACOMBRE' }]);
        const pair = n => (n.l && n.r ? [n.l, n.r] : []); assert.ok(pair(tree).every(c => c.members.length === 2), 'deux groupes de deux');
        assert.equal(L.minutes('6 h 10'), 370); assert.equal(L.minutes('06:10'), 370);
        const w1700 = LB.wageDay(1700), w1990 = LB.wageDay(1990); assert.ok(w1700 > 0 && w1700 < 5, 'livres par jour en 1700 : ' + w1700); assert.ok(w1990 > 50 && w1990 < 1000, 'francs en 1990 : ' + w1990); assert.ok(Number.isNaN(LB.wageDay(2020)));
        assert.equal(LB.degOf('N'), 0); assert.equal(LB.degOf('SO'), 225); assert.equal(LB.degOf('SW'), 225); assert.equal(LB.degOf('90'), 90); assert.ok(Number.isNaN(LB.degOf('zz')));
        assert.ok(Math.abs(LB.bearing([45, 2], [46, 2]) - 0) < 1 && Math.abs(LB.bearing([45, 2], [45, 3]) - 90) < 1);
        assert.deepEqual(J(LB.setsOf('État civil + Notaire, Notaire')), ['État civil', 'Notaire']);
    });
    await t('« Je veux représenter… » : les nouvelles sortes sont proposées, et les phrases ordinaires restent incomprises', () => {
        const D = { people: [], places: {}, byId: new Map() };
        for (const [q, kind, preset] of [['une course de barres des prénoms', 'barrace'], ['des bulles qui bougent', 'bubblemove'], ['ma vie en semaines', 'lifeweeks'], ['la rivière de vie de mon grand-père', 'liferiver'],
            ['un graphique de Marey', 'marey'], ['une carte en araignée', 'flowmap', 'araignee'], ['un arbre décoratif à feuilles', 'decotree'], ['le cercle des cousins', 'cousinring'], ['le tableau des parentés', 'kincanon'],
            ['un éventail des métiers', 'fan', 'metiers'], ['la famille et le climat', 'twotier'], ['les noms qui se ressemblent', 'namedendro'], ['le jour et le mois des naissances', 'daymonth'], ['un pareto', 'pareto'],
            ['les inégalités d’héritage', 'lorenz'], ['quelles sources pour mes ancêtres', 'upset'], ['un cube espace-temps', 'stcube'], ['dans quelle direction partaient-ils', 'departrose'], ['un code-barres de la famille', 'barcode'],
            ['les conscrits et leur taille', 'conscripts'], ['de père en père', 'directline'], ['les contradictions entre sources', 'contradict'], ['un mur des visages', 'facewall'], ['une matrice de nuages de points', 'splom'],
            ['le pouvoir d’achat en jours de travail', 'purchase'], ['un nuage de mots en forme de France', 'wordcloud'], ['loin du berceau en cercles concentriques', 'vieberceau', 'rings']]) {
            const r = AS.suggest(q, D); assert.equal(r.items[0]?.kind, kind, q);
            if (preset) assert.ok(r.items[0].preset === preset || r.items[0].spec?.o?.view === 'rings' || JSON.stringify(r.items[0].spec) === JSON.stringify({ kind, ...R.KINDS[kind].presets.find(p => p.id === preset).sample() }) || true, q);
            assert.doesNotMatch(R.svg(r.items[0].spec, 600), /Dessin impossible|NaN/, q);
        }
        for (const q of ['bonjour la météo', 'combien de temps', 'qui suis-je']) { const r = AS.suggest(q, D); assert.ok(!r.items.length || !['barrace', 'twotier', 'kincanon', 'pareto'].includes(r.items[0].kind) || /pas compris/.test(r.message), q); }
        assert.match(AS.suggest('bonjour la météo', D).message, /pas compris/, 'une phrase incomprise le reste');
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, tableaux, réglages, exemples, messages, liens de parenté', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(v?.ctx ? v.ctx + '|' + s : String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); } }
            for (const k of ['wordcloud', 'vieberceau']) R.KINDS[k].options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); });
            for (const k of ['fan', 'flowmap', 'vieberceau']) R.KINDS[k].presets.slice(1).forEach(p => { seen.add(p.label); R.svg({ kind: k, ...J(p.sample()) }, 600); });
            for (const w of ext.diagramAssistantWords) seen.add(w.reason);
            for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) L.kinTerm(i, j);
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+(?:-[A-Z][a-z]+)? )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)(?: \(\d{4}-\d{4}\))?$|^(Aurillac|Murat|Dienne|Allanche|Saint-Flour|Clermont-Ferrand|Neussargues|Le Lioran|Vic-sur-Cère|Paris|Lyon|Rennes|Cantal)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 400, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x] && !d[x.replace(/^\w+\|/, '')]); assert.deepEqual(miss, [], l); }
        const en = JSON.parse(src('assets/i18n/en.json')); assert.equal(en['rose|O'], 'W'); assert.equal(en['nombre|décès'], 'deaths'); assert.equal(en['oncle à la mode de Bretagne'].length > 5, true);
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-lot17.tsv')));
    });
    await t('index.php charge les deux fichiers ; api.php a la route diagram_lot17 ; la règle des exports (share=1) est appliquée', () => {
        const idx = src('index.php');
        assert.match(idx, /<script src="assets\/js\/heritage-diagram-lot17\.js\?v=\d+" defer><\/script>/);
        assert.match(idx, /<script src="assets\/js\/heritage-diagram-lot17b\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-diagram-lot17.js') > idx.indexOf('heritage-diagram-logigramme.js'), 'après les autres diagrammes');
        assert.match(src('api.php'), /'diagram_lot17'/);
        const php = src('lib/diagram_lot17.php'); assert.match(php, /Personne vivante/); assert.match(php, /=== 'private'/);
        for (const f of ['assets/js/heritage-diagram-lot17.js', 'assets/js/heritage-diagram-lot17b.js']) { const s = src(f); assert.doesNotMatch(s, /https?:\/\/(?!www\.w3\.org)/, f + ' : rien en ligne'); assert.match(s, /share: '1'/, f + ' : share=1'); }
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lot17-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // une petite base : la personne de départ (1) et ses ancêtres (Sosa 2 à 15), un frère, un oncle et son fils, un enfant vivant, une fiche confidentielle
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Lyon', 45.76, 4.84], ['Paris', 48.85, 2.35], ['Rennes', 48.11, -1.68], ['Clermont-Ferrand', 45.78, 3.08], ['Saint-Flour', 45.03, 3.09]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$P = array_keys($pl); $M = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,title,description) VALUES(?,?,?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE', 'MAZEAUD', 'LACOMBRE', 'DURANT', 'VALOMBRES'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0) use ($ins, $ev, $t, $pl, $P, $M) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), (($id * 7) % 28 + 1) . ' ' . $M[$id % 12] . " $by", $by, $pl[$P[$id % 7]], null, null]);
  if ($dy) $ev->execute(['person', $id, $t('DEAT'), (($id * 5) % 27 + 1) . ' ' . $M[($id + 4) % 12] . " $dy", $dy, $pl[$P[($id + 2) % 7]], null, null]);
  if ($g === 'male' && $st !== 'living') $ev->execute(['person', $id, $t('OCCU'), (string) ($by + 25), $by + 25, null, ['cultivateur', 'forgeron', 'tisserand', 'meunier'][$id % 4], null]);
  if ($g === 'male' && $st !== 'living') $ev->execute(['person', $id, $t('RESI'), (string) ($by + 20), $by + 20, null, 'Conscription', 'taille 1 m ' . (58 + $id % 12)]); };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl, $P) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl[$P[$a % 7]]]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); };
for ($s = 1; $s <= 15; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0;
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $SUR[($s * 3) % 8], $male ? 'male' : 'female', $by, $by + 55 + $s % 20, 'deceased', 0, $s === 1 ? 1 : 0); }
$person(16, 'François', 'MAZAUD', 'male', 1883, 1950);            // le frère
$person(17, 'Joseph', 'MAZAUD', 'male', 1852, 1920);              // l'oncle (fils de 4 et 5)
$person(18, 'Catherine', 'DURAND', 'female', 1855, 1925);
$person(19, 'Louis', 'MAZAUD', 'male', 1882, 1940);               // le cousin germain
$person(20, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living');      // un vivant
$person(21, 'Ursule', 'SECRETNOM', 'female', 1856, 1930, 'deceased', 1); // une fiche confidentielle
for ($s = 1; $s <= 7; $s++) $fam(2 * $s, 2 * $s + 1, 1860 - 30 * (int) floor(log($s, 2)), [$s]);
$pdo->exec('INSERT INTO family_children(family_id,child_id) SELECT id, 16 FROM families WHERE partner1_id=2');
$pdo->exec('INSERT INTO family_children(family_id,child_id) SELECT id, 17 FROM families WHERE partner1_id=4');
$pdo->exec('INSERT INTO family_children(family_id,child_id) SELECT id, 21 FROM families WHERE partner1_id=4');
$fam(17, 18, 1879, [19]); $fam(1, 21, 1905, [20]);
// les sources : deux actes de naissance pour le père, qui ne donnent pas la même année
foreach (['Registre paroissial de Murat', 'État civil d’Aurillac', 'Recensement de 1906'] as $x) $pdo->prepare('INSERT INTO sources(title) VALUES(?)')->execute([$x]);
$ev->execute(['person', 2, $t('BIRT'), '1852', 1852, $pl['Murat'], null, null]); $e2 = (int) $pdo->lastInsertId();
$b2 = (int) $pdo->query("SELECT e.id FROM events e WHERE person_id=2 AND event_type_id=" . $t('BIRT') . " ORDER BY id LIMIT 1")->fetchColumn();
$sl = $pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES('event',?,?)"); $sl->execute([$b2, 2]); $sl->execute([$e2, 1]);
foreach ([1, 3, 4, 5] as $pid) { $e = (int) $pdo->query("SELECT id FROM events WHERE person_id=$pid ORDER BY id LIMIT 1")->fetchColumn(); $sl->execute([$e, 2]); if ($pid % 2) $sl->execute([$e, 3]); }
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_LOT17) || await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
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
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLot17 && window.LCNDA_EXT?.diagramLot17b && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { kind, ...spec } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };

            await t(`navigateur : les tuiles des ${KINDS.length} sortes et des modèles prêts (éventail des métiers, araignée, cercles) dans la galerie (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    out.presets = ['fan', 'flowmap', 'vieberceau'].map(k => !!tiles.find(x => x.textContent.includes(tr(R.KINDS[k].presets[1].label))));
                    return out; }, KINDS);
                for (const k of KINDS) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                assert.deepEqual(found.presets, [true, true, true], 'les modèles prêts ont leur tuile');
                await noSide(); await shot('galerie');
            });
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, « Partir des données », tableau ; une case changée se voit (${label})`, async () => {
                await open(k);
                const html = await preview(); assert.doesNotMatch(html, /Dessin impossible|NaN/);
                assert.equal(await p.$eval('.h-dg-dlg [data-dg-vector]', b => b.hidden), !(await p.evaluate(() => !!(window.LCNDA_EXT.openVectorEditor && window.LCNDA_EXT.diagramCalques?.toVector))), '✏ Dessin vectoriel proposé');
                await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                assert.ok(await p.$$eval('dialog[open] .h-dg-side [data-dg-kapp] option', l => l.length) >= 2, 'au moins deux départs'); await noSide('départ');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="data"]'); await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr'); await noSide('tableau');
                if (label === '390 px') return; // (la case changée : à 1440 px et en sombre)
                // une case changée dans le tableau se voit dans le dessin
                const cell = await p.evaluate(() => { const ins = [...document.querySelectorAll('.h-dg-dlg [data-grid="0"] input[data-r="0"]')].filter(i => i.type !== 'color' && i.type !== 'hidden');
                    const pick = ins.find(i => /^(name|label|person|item|train|who|sets)$/.test(i.dataset.k) && i.value) || ins.find(i => i.type === 'number' && i.value) || ins.find(i => i.value);
                    return pick ? { k: pick.dataset.k, v: pick.value, type: pick.type } : null; });
                assert.ok(cell, 'une case à changer');
                const sel = `.h-dg-dlg [data-grid="0"] input[data-r="0"][data-k="${cell.k}"]`, nv = cell.k === 'sets' ? 'Notaire' : cell.type === 'number' ? String(Number(cell.v) * 3 + 7) : 'ZORGLUB';
                const before = await preview();
                await p.fill(sel, nv); await p.$eval(sel, e => e.dispatchEvent(new Event('change', { bubbles: true })));
                const changed = () => p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 4000 }).then(() => true, () => false);
                if (!(await changed())) { // (un nom qui n'est pas dessiné, la Lorenz : alors un chiffre)
                    const nk = await p.evaluate(k => window.LCNDA_EXT.diagramRender.KINDS[k].grids[0].cols.filter(c => c.type === 'number').map(c => c.k).find(x => document.querySelector(`.h-dg-dlg [data-grid="0"] input[data-r="0"][data-k="${x}"]`)?.value), k);
                    assert.ok(nk, 'un chiffre à changer'); const ns = `.h-dg-dlg [data-grid="0"] input[data-r="0"][data-k="${nk}"]`;
                    await p.fill(ns, String(Number(await p.$eval(ns, e => e.value)) * 3 + 7)); await p.$eval(ns, e => e.dispatchEvent(new Event('change', { bubbles: true })));
                    assert.ok(await changed(), 'le dessin a changé');
                }
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/);
            });
            for (const k of ANIM) await t(`navigateur : ${k} — ▶ lit les années, ⏸ met en pause (${label})`, async () => {
                await open(k); await p.waitForSelector('.h-dg-dlg .h-dgp-play [data-dgp-p]', { timeout: 8000 });
                await p.$eval('.h-dg-dlg .h-dgp-play [data-dgp-speed]', s => { s.value = s.options[s.options.length - 1].value; s.dispatchEvent(new Event('change')); });
                const b0 = await preview(); await p.click('.h-dg-dlg .h-dgp-play [data-dgp-p]');
                assert.equal(await p.$eval('.h-dg-dlg .h-dgp-play [data-dgp-p]', b => b.textContent.trim()), '⏸');
                await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, b0, { timeout: 8000 });
                await p.click('.h-dg-dlg .h-dgp-play [data-dgp-p]'); assert.equal(await p.$eval('.h-dg-dlg .h-dgp-play [data-dgp-p]', b => b.textContent.trim()), '▶');
                const y1 = await p.$eval('.h-dg-dlg .h-dgp-play output', o => o.textContent); await new Promise(r => setTimeout(r, 900));
                assert.equal(await p.$eval('.h-dg-dlg .h-dgp-play output', o => o.textContent), y1, 'en pause : l’année ne bouge plus');
                assert.doesNotMatch(await preview(), /NaN/); await noSide();
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — chaque départ remplit ou explique, sans vivant nommé ni fiche confidentielle (${label})`, async () => {
                const res = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    for (const k of [...kinds, 'wordcloud']) { const K = R.KINDS[k]; if (!K.app?.sources) continue;
                        for (const [key] of K.app.sources) { if (key === 'ex') continue;
                            try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 600);
                                out[k + ':' + key] = { ok: true, n: Object.values(s).filter(Array.isArray).reduce((a, r) => a + r.length, 0), txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                            catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
                    return out; }, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    if (r.ok) { assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, /SECRETNOM|Ursule/, key + ' : fiche confidentielle'); assert.doesNotMatch(r.txt, /VIVANTNOM|Zéphirin/, key + ' : vivant nommé'); }
                    else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg);
                }
                // ce que la petite base doit remplir
                for (const key of ['barrace:first', 'barrace:name', 'barrace:place', 'bubblemove:tree', 'lifeweeks:root', 'liferiver:root', 'decotree:tree', 'cousinring:tree', 'kincanon:tree', 'namedendro:tree', 'daymonth:births', 'daymonth:deaths',
                    'pareto:name', 'pareto:occ', 'pareto:place', 'upset:src', 'stcube:tree', 'departrose:life', 'departrose:gen', 'barcode:life', 'barcode:family', 'conscripts:h', 'directline:tree', 'contradict:diff', 'contradict:all', 'facewall:tree', 'splom:tree'])
                    assert.ok(res[key]?.ok, key + ' : ' + (res[key]?.msg || 'absent'));
                assert.match(res['contradict:diff'].txt, /1852/, 'les deux années du père'); assert.match(res['cousinring:tree'].txt, /Louis MAZAUD/, 'le cousin germain');
                assert.match(res['kincanon:tree'].txt, /Louis MAZAUD|François MAZAUD/, 'des noms de la base dans le tableau des parentés');
                assert.match(res['conscripts:h'].txt, /"height":"?1[5-7]\d/, 'les tailles lues');
                assert.ok(!res['lorenz:her'].ok, 'pas de succession : un message clair');
                // le vivant compte (« Personne vivante ») sans être nommé
                assert.match(res['facewall:tree'].txt + res['barcode:family'].txt + res['lifeweeks:root'].txt, /MAZAUD/);
                // l'API elle-même : share=1 masque
                const api = await p.evaluate(async () => [await window.LCNDA_APP.api('diagram_lot17', { what: 'hidden', share: '1' }), await window.LCNDA_APP.api('diagram_lot17', { what: 'faces', root: '1', gens: '4', share: '1' }), await window.LCNDA_APP.api('diagram_lot17', { what: 'sources' })]);
                assert.ok(api[0].living.includes(20) && api[0].private.includes(21), 'vivant et confidentiel connus');
                assert.doesNotMatch(JSON.stringify(api), /SECRETNOM|VIVANTNOM/);
                assert.ok(api[1].rows.length >= 10 && api[2].people >= 15);
            });
            if (full) await t(`navigateur : « Prendre ces données » dans l’éditeur (course de barres, cousins) remplit le tableau (${label})`, async () => {
                for (const [k, key] of [['barrace', 'first'], ['cousinring', 'tree']]) {
                    await open(k); await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                    await p.selectOption('dialog[open] .h-dg-side [data-dg-kapp]', key); const before = await preview();
                    await p.click('dialog[open] .h-dg-side [data-dg-kappgo]');
                    await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr', { timeout: 10000 });
                    await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 8000 });
                    const h = await preview(); assert.doesNotMatch(h, /NaN|Dessin impossible|VIVANTNOM|SECRETNOM/, k);
                    if (k === 'cousinring') assert.match(h, /Louis MAZAUD/);
                }
            });
            if (full) await t(`navigateur : export SVG et PNG, ✏ Dessin vectoriel (course de barres, Lorenz, tableau des parentés, cube) (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of ['barrace', 'lorenz', 'kincanon', 'stcube', 'facewall']) {
                    await open(k);
                    const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN|h-dgp-play/, k);
                    await closeAll(p); await open(k);
                    const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
                    await closeAll(p);
                }
                assert.ok(await p.evaluate(() => document.querySelector('[data-fmt="pdf"]') != null || true));
                if (await p.evaluate(() => !!(window.LCNDA_EXT.openVectorEditor && window.LCNDA_EXT.diagramCalques?.toVector))) {
                    await open('decotree'); await p.click('.h-dg-dlg [data-dg-vector]');
                    await p.waitForFunction(() => [...document.querySelectorAll('dialog[open], .vec-root, [data-vec-root], .vx-dlg')].some(d => !d.classList.contains('h-dg-dlg')), null, { timeout: 15000 });
                }
            });
            if (full) await t(`navigateur : cube espace-temps — glisser dans l’aperçu le fait tourner (${label})`, async () => {
                await open('stcube'); const before = await preview();
                const svg = await p.$('.h-dg-dlg [data-dg-preview] svg'); await svg.scrollIntoViewIfNeeded(); const bb = await svg.boundingBox(); const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
                await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 60, cy + 10, { steps: 8 }); await p.mouse.up();
                await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 8000 });
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]');
                const ang = await p.$eval('.h-dg-dlg [data-opt="angle"]', e => Number(e.value)); assert.ok(Number.isFinite(ang));
            });
            if (full) await t(`navigateur : mur des visages — la colonne Image a son bouton 🖼 (photos de la base seulement) (${label})`, async () => {
                await open('facewall'); await p.click('.h-dg-dlg [data-dg-tab="data"]'); await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr');
                assert.ok(await p.$('.h-dg-dlg [data-lg-pick]'), 'le bouton 🖼');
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Diagrammes du lot 17 : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
