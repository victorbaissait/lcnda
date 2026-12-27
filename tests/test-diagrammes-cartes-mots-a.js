'use strict';
/**
 * 🗺️✍ Cartes à mots, cartes 1 à 6 (assets/js/app-cartes-mots-core.js, heritage-diagram-cartes-mots-a-def.js, heritage-diagram-cartes-mots-a.js) :
 *    un mot par zone, la France vue par Mamie, la carte qui s'écrit toute seule, comment on dit chez nous, les records, mot contre mot.
 *     node tests/test-diagrammes-cartes-mots-a.js        (Node seul : ni navigateur ni serveur)
 *  1. Le moteur des mots : un mot reste dans sa forme (vérifié point par point), grandit avec elle, une à quatre lignes, tourné ; traits de rappel qui
 *     ne se croisent pas ; liste ; zones réunies (surface = la somme) ; listes collées, homonymes, textes piégés.
 *  2. Les six sortes : déclaration complète ; exemple à 900 et 390 px avec chaque réglage, sans NaN, pareil d'un dessin à l'autre ; un mot changé
 *     change le dessin ; vide, une ligne, 200 lignes, textes piégés ; tout ce qui se voit est dans un morceau, clés uniques et stables ;
 *     mouvement au début, au milieu, à la fin ; poids et temps.
 *  3. « Partir des données » sur une petite base inventée : calculs vérifiés à la main, jamais un vivant ni une fiche confidentielle.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

/* ═════════ Le bac à sable : les fonds de carte de l'app sont lus sur le disque ═════════ */
const fetchLocal = async u => { const f = path.join(appRoot, String(u).split('?')[0]); if (!fs.existsSync(f)) throw new Error('hors ligne ' + u); return new Response(fs.readFileSync(f)); };
const sb = { window: {}, console, setTimeout, clearTimeout, Intl, TextEncoder, TextDecoder, URL, Response, DecompressionStream, Blob, atob, btoa, fetch: fetchLocal, MutationObserver: class { observe() {} },
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch; vm.createContext(sb);
const CMA = ['app-cartes-mots-core.js', 'heritage-diagram-cartes-mots-a-def.js', 'heritage-diagram-cartes-mots-a.js'];
for (const f of ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js',
    'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-tard.js', ...CMA])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });

/* ═════════ Une petite base inventée ═════════
 * Corrèze (Tulle), Creuse (Guéret), Paris. Un vivant (SECRETVIVANT), une fiche confidentielle (SECRETPRIVE). */
const NOW = new Date().getFullYear(), BASE = (() => {
    const places = { 1: ['Tulle, Corrèze, France', 45.267, 1.767], 2: ['Guéret, Creuse, France', 46.17, 1.87], 3: ['Paris, France', 48.856, 2.352], 4: ['Tulle, Corrèze, France', null, null], 5: ['Lieu perdu', null, null] };
    const P = [], E = [], C = [], pers = (id, f, l, g, by, bp, dy, dp, fa, mo, occ = '', bt = '', dt = '') => { P.push({ id, f, l, g, by, bp, dy, dp, fa, mo, occ, bt: bt || String(by || ''), dt: dt || String(dy || '') }); if (by && bp) E.push([id, by, 'birth', bp]); if (dy && dp) E.push([id, dy, 'death', dp]); };
    const noce = (a, b, y, pl) => { C.push([a, b, y, pl]); E.push([a, y, 'marriage', pl], [b, y, 'marriage', pl]); };
    pers(1, 'Paul', 'SECRETVIVANT', 'm', NOW - 40, 1, null, null, 2, 3);
    pers(2, 'Jean', 'MAZAUD', 'm', 1900, 1, 1980, 1, 4, 5, 'cultivateur, maire'); pers(3, 'Marie', 'DURAND', 'f', 1905, 2, 1990, 2, 6, 7, 'couturière');
    pers(4, 'Léonard', 'MAZAUD', 'm', 1870, 1, 1967, 1, 8, 9, 'cultivateur', '3 mars 1870', '2 mars 1967'); pers(5, 'Anne', 'LACOMBE', 'f', 1875, 1, 1940, 1, null, null, 'fileuse');
    pers(6, 'Pierre', 'DURAND', 'm', 1872, 2, 1935, 3, null, null, 'maçon'); pers(7, 'Jeanne', 'VALOMBRE', 'f', 1874, 2, 1950, 2, null, null, 'maçon');
    pers(8, 'Antoine', 'MAZAUD', 'm', 1835, 4, 1900, 1, null, null, 'cultivateur'); pers(9, 'Marie', 'LACOMBE', 'f', 1840, 1, 1910, 1, null, null);
    pers(20, 'Zoé', 'SECRETPRIVE', 'f', 1850, 2, 1960, 2, null, null, 'espionne'); // confidentielle, et pourtant la plus vieille
    for (let i = 0; i < 6; i++) pers(30 + i, ['Louis', 'Louise', 'Jean', 'Jean', 'Marie', 'Marc'][i], 'MAZAUD', i % 2 ? 'f' : 'm', 1862 + i * 2 + (i === 5 ? -2 : 0), 1, 1920 + i, 1, 8, 9, 'cultivateur', i >= 4 ? '7 mai 1870' : '', '');
    P.filter(p => p.id >= 34).forEach(p => { p.by = 1870; }); E.filter(e => e[0] >= 34 && e[2] === 'birth').forEach(e => { e[1] = 1870; });
    noce(2, 3, 1930, 2); noce(4, 5, 1895, 1); noce(6, 7, 1898, 2); noce(8, 9, 1860, 1); noce(1, 3, 2010, 1);
    return { people: P, places, events: E, couples: C, root: 1 };
})();
const J = x => JSON.parse(JSON.stringify(x));
sb.window.LCNDA_APP = { state: { bootstrap: { startPersonId: 1 } }, api: async (a, q) => { if (a === 'anim_people') return J(BASE); if (a === 'diagram_lot17' && q?.what === 'hidden') return { living: [1], private: [20] }; throw new Error('route inattendue : ' + a); }, toast() {} };

const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, TD = ext.diagramTard, GC = ext.diagramCartes, K = sb.window.LCNDA_CARTES_MOTS, DEF = ext.cartesMotsA;
const KINDS = ['cmunmot', 'cmmamie', 'cmseule', 'cmparler', 'cmrecords', 'cmcontre'], BAD = /Dessin impossible|NaN|undefined|Infinity|\[object/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&', sampleOf = k => ({ kind: k, ...J(R.KINDS[k].sample()) });
/** un dessin, son fond chargé d'abord ; l'exemple ne passe jamais par le message d'attente */
const dessin = async (spec, w = 900) => { const s = await GC.resolve(J(spec)); s.kind = spec.kind; let v = R.svg(s, w); for (let i = 0; i < 30 && /data-geo-wait/.test(v); i++) { await new Promise(r => setTimeout(r, 25)); v = R.svg(s, w); } assert.ok(!/data-geo-wait/.test(v), 'le fond n’arrive pas'); return v; };
/** le même dessin, à ses identifiants près (dégradés, découpes : ils suivent les réglages) */
const sansId = s => s.replace(/(id="|url\(#|data-geo-map=")[^")]*/g, '$1');
const avec = (s, o) => ({ ...J(s), o: { ...J(s.o || {}), ...o } });
/** le mini-arbre du SVG : [{tag, attrs, parent…}] */
function arbre(svg) {
    const out = [], pile = []; const rx = /<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g; let m;
    while ((m = rx.exec(svg))) { if (m[1]) { pile.pop(); continue; } const a = {}; m[3].replace(/([\w:-]+)="([^"]*)"/g, (_, k, v) => { a[k] = v; return ''; }); const e = { tag: m[2], a, pile: pile.slice() }; out.push(e); if (!m[4]) pile.push(e); }
    assert.equal(pile.length, 0, 'balises mal fermées'); return out;
}
const VISIBLE = new Set(['rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'text', 'image']), PERMIS = new Set([...VISIBLE, 'g', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'title', 'desc', 'svg', 'tspan']);
/** ce que dit le contrat « 🎨 Refaire le dessin » sur un SVG */
function morceaux(svg, k) {
    const A = arbre(svg), cles = [];
    A.forEach(e => {
        assert.ok(PERMIS.has(e.tag), `${k} : <${e.tag}> n’est pas permis`); if (e.a['data-pc']) { cles.push(e.a['data-pc']); assert.ok(e.a['data-pn'], `${k} : ${e.a['data-pc']} sans nom lisible`); }
        const dansDefs = e.pile.some(p => p.tag === 'defs' || p.tag === 'clipPath'), corps = e.pile.some(p => p.a['data-geo-map']) || e.pile.some(p => p.a['data-pc']);
        if (VISIBLE.has(e.tag) && !dansDefs && corps) assert.ok(e.pile.some(p => p.a['data-pc']), `${k} : <${e.tag} ${JSON.stringify(e.a).slice(0, 160)}> visible hors d’un morceau (${e.pile.map(p => p.tag + (p.a.id || '')).join(' ')})`);
        assert.ok(e.tag === 'svg' || !e.a.style && !e.a.filter && !e.a.mask && !Object.keys(e.a).some(x => /^on/i.test(x)), `${k} : attribut interdit sur <${e.tag}>`);
        if (e.a['clip-path'] && e.pile.some(p => p.a['data-pc'])) assert.equal(e.tag, 'g', `${k} : clip-path sur <${e.tag}>`);
    });
    assert.equal(new Set(cles).size, cles.length, `${k} : clés en double ${cles.filter((c, i) => cles.indexOf(c) !== i).slice(0, 5)}`); return cles;
}
const carre = (x, y, c) => [[[x, y], [x + c, y], [x + c, y + c], [x, y + c]]];
/** le mot reste dans sa forme : chaque ligne, bord par bord */
function reste(rings, F, marge = 0) {
    K.lignes(F).forEach(l => { const w = l.l.w * F.s / 2 + marge, c = Math.cos(F.a), s = Math.sin(F.a); for (let i = 0; i <= 12; i++) for (const h of [-.62 * l.taille, 0]) { const u = -w + 2 * w * i / 12, x = l.x + u * c - h * s, y = l.y + u * s + h * c; assert.ok(K.dedans(rings, x, y), `« ${l.t} » sort de sa zone en ${x.toFixed(1)}, ${y.toFixed(1)}`); } });
}

async function moteur() {
    await t('moteur : un mot reste dans sa forme, grandit avec elle, se coupe en lignes, se tourne si c’est étroit', () => {
        const L = [[[0, 0], [200, 0], [200, 60], [60, 60], [60, 200], [0, 200]]]; // un L
        ['Bretagne', 'Trois kilos de beurre', 'Un mot'].forEach(m => { const F = K.ajuste(L, m, { max: 90 }); assert.ok(F && F.s > 5, m); reste(L, F); });
        const a = K.ajuste(carre(0, 0, 100), 'Chez nous', { max: 500 }), b = K.ajuste(carre(0, 0, 300), 'Chez nous', { max: 500 }); assert.ok(b.s > a.s * 2.5, 'trois fois plus grand : ' + a.s + ' → ' + b.s);
        assert.ok(K.ajuste(carre(0, 0, 100), 'La photo floue d’une marmotte', { max: 60 }).L.length >= 2); assert.equal(K.ajuste(carre(0, 0, 100), 'La photo floue d’une marmotte', { max: 60, lignes: 1 }).L.length, 1);
        const colonne = [[[0, 0], [30, 0], [30, 200], [0, 200]]]; assert.ok(Math.abs(K.ajuste(colonne, 'Une cigogne', { max: 90 }).deg) > 80, 'debout'); assert.equal(K.ajuste(colonne, 'Une cigogne', { max: 90, sens: 'droit' }).deg, 0);
        assert.ok(K.ajuste(carre(0, 0, 400), 'Petit', { max: 20 }).s <= 20.001, 'jamais plus que la taille choisie');
    });
    await t('moteur : trop grand, un trait de rappel qui ne croise pas les autres ; puis un numéro et la liste', () => {
        const formes = [0, 1, 2, 3].map(i => ({ cle: 'z' + i, nom: 'Zone ' + i, mot: 'Un mot bien trop long', rings: carre(200 + i * 12, 180, 10) })), P = K.place({ L: 500, H: 400, formes, max: 40, min: 14, petits: 'trait' });
        assert.equal(P.dedans.length, 0); assert.equal(P.traits.length + P.liste.length, 4); assert.ok(P.traits.length >= 2);
        const croix = (p, q) => { const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return o(p.ancre, p.bout, q.ancre) * o(p.ancre, p.bout, q.bout) < 0 && o(q.ancre, q.bout, p.ancre) * o(q.ancre, q.bout, p.bout) < 0; };
        P.traits.forEach((p, i) => P.traits.forEach((q, j) => { if (i < j) { assert.ok(!croix(p, q), 'deux traits se croisent'); assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, 'deux textes l’un sur l’autre'); } }));
        P.traits.forEach(p => assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 500 && p.y + p.h <= 400, 'hors de la carte'));
        const L = K.place({ L: 500, H: 400, formes, max: 40, min: 14, petits: 'liste' }); assert.deepEqual(J(L.liste.map(l => l.n)), [1, 2, 3, 4]);
    });
    await t('moteur : trop de mots pour les traits et la liste ; les plus lourds passent, les autres sont rendus dans « tus »', () => {
        const F = Array.from({ length: 40 }, (_, i) => ({ cle: 'z' + i, nom: 'Zone ' + i, mot: 'Un mot bien trop long', poids: i, rings: carre(30 + (i % 8) * 70, 30 + Math.floor(i / 8) * 70, 5) })), O = { L: 640, H: 420, formes: F, police: { fam: 'inter', poids: 700 }, max: 40, min: 12, nb: 6, surVides: true }, R1 = K.place({ ...O, nbListe: 10 }), P = R1.traits.length + R1.liste.length;
        assert.ok(R1.liste.length <= 10 && R1.traits.length <= 6 && P >= 10, `${R1.traits.length} traits, ${R1.liste.length} en liste`); assert.equal(P + R1.tus.length, 40); const vus = new Set([...R1.traits, ...R1.liste].map(x => x.f.poids)); assert.ok(Math.min(...vus) > Math.max(...R1.tus.map(f => f.poids)), 'les plus lourds d’abord'); assert.deepEqual(R1.liste.map(l => l.n), R1.liste.map((_, i) => i + 1));
        const R2 = K.place(O); assert.equal(R2.tus.length, 0, 'sans limite, rien ne se tait'); assert.equal(R2.traits.length + R2.liste.length, 40); assert.deepEqual([...K.plie('LACOMBE (10 sur 10)', { fam: 'inter', poids: 700 }, 14, 90)], ['LACOMBE', '(10 sur 10)'], 'un petit compte reste entier');
        const Q = K.place({ ...O, formes: [{ ...F[0], discret: true }] }); assert.equal(Q.traits.length + Q.liste.length + Q.dedans.length, 0, 'discret : ni trait ni liste');
    });
    await t('moteur : deux zones voisines réunies font une seule forme, de la surface des deux ; une île reste à part', () => {
        const Z = [carre(0, 0, 10), carre(10, 0, 10), carre(50, 50, 10)]; assert.deepEqual(J(K.voisines(Z)), [[0, 1]]);
        const U = K.reunit([Z[0], Z[1]]); assert.equal(U.length, 1); assert.equal(Math.abs(K.aire(U[0])), 200); assert.deepEqual(J(K.grappes(3, i => ['a', 'a', 'a'][i], K.voisines(Z))).map(g => g.length).sort(), [1, 2]);
    });
    await t('moteur : une liste collée est comprise (deux-points, tabulation, tiret, code), sans se bloquer sur un texte piégé', () => {
        const Z = [{ id: '53', name: 'Bretagne' }, { id: '28', name: 'Normandie' }, { id: '2A', name: 'Corse-du-Sud' }], L = J(K.lisListe('Bretagne : crêpes\nNormandie\tcidre\n\n2A = figatelli\n', Z)), T = JSON.stringify(L); assert.ok(T.includes('crêpes') && T.includes('cidre') && T.includes('figatelli'), T);
        const t0 = Date.now(); K.coupe('('.repeat(20000) + ' :'); K.lisListe((TRAP + '\n').repeat(500), Z); assert.ok(Date.now() - t0 < 1500, 'trop long');
    });
}

async function sortes() {
    await t('les six sortes : icône, groupe Cartes, aide, tableaux, réglages (simples puis avancés), noms des morceaux, « Partir des données », 📐 et ✏', () => {
        for (const k of KINDS) { const D = R.KINDS[k]; assert.ok(D, k); assert.ok(D.icon && D.label && D.help && D.group === 'Cartes', k); ['render', 'sample', 'from', 'afterDraw', 'resolve'].forEach(f => assert.equal(typeof D[f], 'function', k + '.' + f));
            assert.ok(D.grids.every(g => g.key && g.label && g.cols.length >= 2), k); assert.ok(D.options.length >= 40, `${k} : ${D.options.length} réglages`); assert.ok(D.options.some(o => o.k === 'adv'), k + ' : « Réglages avancés »'); assert.ok(D.vector, k);
            const seules = D.options.filter(o => o.type !== 'html' && !o.when).length; assert.ok(seules <= 26, `${k} : ${seules} réglages simples`);
            assert.ok(D.app.sources.length >= 3 && D.app.sources.at(-1)[0] === 'ex', k + ' : données'); ['fond', 'zone', 'mot', 'rappel', 'num', 'liste', 'source'].forEach(p => assert.ok(D.pieces[p], k + ' : morceau ' + p)); assert.ok(D.time || D.animParams?.length, k + ' : un mouvement'); }
    });
    for (const k of KINDS) {
        const S = sampleOf(k), ref = {};
        await t(`${k} : l’exemple à 900 et 390 px, en morceaux nommés, pareil d’un dessin à l’autre`, async () => {
            for (const w of [900, 390]) { const a = ref[w] = await dessin(S, w), b = await dessin(S, w); assert.ok(!BAD.test(a), BAD.exec(a)?.[0]); assert.equal(a, b, 'deux dessins différents'); assert.ok(a.length < 262144, `${w} px : ${Math.round(a.length / 1024)} Ko`);
                const C = morceaux(a, k); ['fond', 'source'].forEach(p => assert.ok(C.includes(p), `${k} ${w} : pas de morceau ${p}`)); assert.ok(C.filter(c => /^(mot|motapres|rappel|num)/.test(c)).length >= 5, `${w} px : presque pas de mots`); assert.ok(/IGN|INSEE|Natural Earth/.test(a), 'la source du fond');
                for (const m of a.matchAll(/<text[^>]*font-size="([\d.]+)"/g)) assert.ok(Number(m[1]) >= 8.5, `${w} px : un texte de ${m[1]} px`); }
        });
        await t(`${k} : chaque réglage à 900 et 390 px, sans NaN`, async () => {
            let n = 0; const D = R.KINDS[k], base0 = avec(S, { adv: true });
            for (const o of D.options) { if (o.type === 'html' || !o.k || ['map', 'country', 'cmw', 'frameZone', 'view', 'proj'].includes(o.k)) continue; let V = [];
                if (o.type === 'select') { const ch = o.groups ? (typeof o.groups === 'function' ? o.groups.call(o, base0) : o.groups).flatMap(g => g[1]) : o.choices || []; V = ch.map(c => c[0]); if (V.length > 9) V = [V[0], V[1], V[Math.floor(V.length / 2)], V.at(-1)]; if (o.k === 'level') V = ['dep', 'reg15', 'p1789']; if (o.k === 'frame') V = ['']; }
                else if (o.type === 'check') V = [true, false]; else if (o.type === 'range') V = [o.min, o.max]; else if (o.type === 'color') V = ['#336699', 'pas une couleur']; else if (o.type === 'number') V = [o.min ?? 1, 1850, '', 'abc']; else V = ['Un texte', TRAP];
                for (const v of V) { const s = await dessin(avec(S, { [o.k]: v }), n++ % 3 ? 900 : 390); assert.ok(!BAD.test(s), `${o.k} = ${v} : ${BAD.exec(s)?.[0]}`); assert.ok(!s.includes('<img'), o.k + ' : texte pas échappé'); morceaux(s, `${k} ${o.k}=${v}`); } }
            assert.ok(n > 60, n + ' dessins');
        });
        await t(`${k} : un mot changé change le dessin ; l’ordre des lignes ne change pas les clés`, async () => {
            const g = k === 'cmcontre' ? 'mots' : 'rows', X = J(S); if (k === 'cmcontre') X.mots = [{ zone: 'Corrèze', avant: 'Ferblantier', apres: 'Horloger' }]; else X.rows.forEach(r => { if (r.mot) r.mot = 'Zzyzx'; if (r.nom) r.nom = 'ZZYZX'; if (r.chiffre) r.chiffre = '4242'; });
            const a = await dessin(X, 900); assert.notEqual(a, ref[900]); assert.ok(/zzyzx|ferblantier|horloger|4242/i.test(a), 'le nouveau mot n’est pas écrit');
            if (k === 'cmunmot' || k === 'cmseule' || k === 'cmparler') { const S1 = k === 'cmparler' ? avec(S, { objet: S.rows[0].objet }) : S, Y = J(S1); Y.rows.reverse(); const c1 = morceaux(await dessin(S1, 900), k).sort(), c2 = morceaux(await dessin(Y, 900), k).sort(); assert.deepEqual(c2, c1); } assert.ok(g);
        });
        await t(`${k} : vide, une ligne, 200 lignes, zones inconnues, textes piégés`, async () => {
            const vide = await dessin({ kind: k, rows: [], groupes: [], mots: [], o: J(S.o) }, 390); assert.ok(!BAD.test(vide)); assert.ok(/<text/.test(vide), 'une phrase, pas un dessin vide');
            const cols = R.KINDS[k].grids.find(g => g.key === 'rows').cols, une = { kind: k, rows: [J(S.rows[0])], o: J(S.o) }; const u = await dessin(une, 900); assert.ok(!BAD.test(u)); morceaux(u, k + ' une ligne');
            const noms = ['Corrèze', 'Creuse', 'Lot', 'Bretagne', '19', '2A', 'Zone inconnue', 'Saint-Machin (Nulle part)'], deux = { kind: k, o: { ...J(S.o), frame: '', level: 'dep' }, rows: Array.from({ length: 200 }, (_, i) => Object.fromEntries(cols.map(c => [c.k, c.type === 'number' ? 1700 + i : c.type === 'color' ? '' : /^zones?$/.test(c.k) ? noms[i % noms.length] : `Mot ${i}`]))) }; const d = await dessin(deux, 390); assert.ok(!BAD.test(d)); morceaux(d, k + ' 200 lignes');
            for (const w of [900, 390]) { const p = { kind: k, o: { ...J(S.o), title: TRAP }, rows: ['Corrèze', TRAP, 'Limousin', '((((((((((', 'Lot'].map(z => Object.fromEntries(cols.map(c => [c.k, /^zones?$/.test(c.k) ? z : TRAP]))), mots: [{ zone: 'Creuse', avant: TRAP, apres: TRAP }] }, s = await dessin(p, w); assert.ok(!s.includes('<img') && !BAD.test(s)); morceaux(s, k + ' piégé'); }
        });
        await t(`${k} : le mouvement au début, au milieu et à la fin (à la fin : le dessin complet)`, async () => {
            const P = R.KINDS[k].time ? ['__year', [1650, 1800, 1920]] : k === 'cmcontre' ? ['rideau', [0, 37, 100]] : ['avance', [0, .5, 1]], D = []; for (const v of P[1]) { const s = await dessin(avec(S, { [P[0]]: v }), 390); assert.ok(!BAD.test(s)); morceaux(s, `${k} ${P[0]}=${v}`); D.push(s); }
            assert.ok(D[0] !== D[1] && D[1] !== D[2], 'rien ne bouge'); if (P[0] === 'avance') { assert.equal(sansId(D[2]), sansId(ref[390])); const n = s => morceaux(s, k).filter(c => /^(mot|rappel|num)/.test(c)).length; assert.ok(n(D[0]) <= n(D[1]) && n(D[1]) <= n(D[2])); }
        });
        await t(`${k} : les six habillages et les autres cartes (Europe, Suisse, États-Unis, provinces de 1789)`, async () => {
            for (const hab of ['papier', 'ecole', 'affiche', 'nuit', 'craie', 'encre']) { const s = await dessin(avec(S, { hab }), 900); assert.ok(!BAD.test(s)); morceaux(s, k + ' ' + hab); assert.ok(s.length < 310000, `${hab} : ${Math.round(s.length / 1024)} Ko`); }
            const L = [[{ map: 'eu' }, ['France', 'Italie', 'DE']], [{ map: 'ch', level: 'cant' }, ['Vaud', 'Berne', 'CH070']], [{ map: 'pays', country: 'US' }, ['Texas', 'Floride', 'Ohio']], [{ level: 'p1789' }, ['Bretagne', 'Limousin', 'Champagne']]];
            for (const [o, Z] of L) { const cols = R.KINDS[k].grids.find(g => g.key === 'rows').cols, s = await dessin({ kind: k, o: { ...o, title: 'X' }, rows: [...(k === 'cmcontre' ? Z.map((z, i) => [z, i, 1720]) : []), ...Z.map((z, i) => [z, i, 1900])].map(([z, i, an]) => Object.fromEntries(cols.map(c => [c.k, /^zones?$/.test(c.k) ? z : c.k === 'annee' ? an + i : /^(vue|objet)$/.test(c.k) ? 'Le même' : c.type === 'number' || c.type === 'color' ? '' : 'Mot ' + 'abc'[i]]))) }, 900); assert.ok(!BAD.test(s)); const C = morceaux(s, k + JSON.stringify(o)); assert.ok(C.filter(c => /^(mot|rappel|num)/.test(c)).length >= 3, `${JSON.stringify(o)} : ${C.filter(c => /^(mot|rappel|num)/.test(c))}`); assert.ok(!/Pas trouvé/.test(s), 'une zone pas trouvée'); }
        });
    }
}

async function calculs() {
    const petit = o => ({ kind: 'cmseule', o: { level: 'dep', ...o }, rows: [{ zone: 'Corrèze', annee: 1700, nom: 'MAZAUD', metier: 'Maçon' }, { zone: 'Corrèze', annee: 1750, nom: 'DURAND', metier: 'Meunier' }, { zone: '19', annee: 1760, nom: 'durand', metier: 'Meunier', n: 2 }, { zone: 'Creuse', annee: 1720, nom: 'LACOMBE', metier: 'Maçon' }] });
    const mot = (s, z) => { const f = s.match(new RegExp(`data-pc="(?:mot|rappel|num):${z}" data-pn="([^"]*)"`)); return f ? f[1] : ''; };
    await t('cmseule : le mot le plus fréquent, calculé à la main (casse, code ou nom de la zone, colonne « Nombre », période, année)', async () => {
        assert.match(mot(await dessin(petit({})), '19'), /DURAND \(3 sur 4\)/); assert.match(mot(await dessin(petit({ __year: 1740 })), '19'), /MAZAUD \(1 sur 1\)/); assert.match(mot(await dessin(petit({ at: 1755 })), '19'), /DURAND \(1 sur 2\)|MAZAUD \(1 sur 2\)/);
        assert.match(mot(await dessin(petit({ quoi: 'annee' })), '19'), /1700 \(4 actes\)/); assert.match(mot(await dessin(petit({ quoi: 'nb' })), '19'), /: 4/); assert.match(mot(await dessin(petit({ periode: '25', __year: 1760 })), '19'), /DURAND \(3 sur 3\)/); assert.match(mot(await dessin(petit({ rang: 'rare' })), '19'), /MAZAUD/); assert.equal(mot(await dessin(petit({ mini: 2 })), '23'), '');
    });
    await t('cmcontre : les mots de deux époques, comptés dans les actes ; ce qu’on écrit à la main passe avant', async () => {
        const S = { ...petit({}), kind: 'cmcontre' }; S.o = { level: 'dep', vue: 'barre', quoi: 'metier', an1: 1710, an2: 1760, periode: '50' }; const s = await dessin(S); assert.match(s, /data-pn="Corrèze : Meunier \(Maçon\)/); S.mots = [{ zone: 'Corrèze', avant: 'Vacher', apres: 'Verrier' }]; assert.match(await dessin(S), /Verrier \(Vacher\)/);
        S.o.vue = 'cote'; assert.match(await dessin(S), /Corrèze : Vacher → Verrier/);
    });
    await t('cmparler : les voisines qui disent pareil sont réunies, un mot confirmé reste à part ; cmmamie : une zone prise deux fois va à la dernière ligne', async () => {
        const S = { kind: 'cmparler', o: { level: 'dep' }, rows: [['Corrèze', ''], ['Creuse', ''], ['Haute-Vienne', 'oui'], ['Finistère', '']].map(([zone, ok]) => ({ objet: 'Le pain', zone, mot: 'Chocolatine', ok })) }, C = morceaux(await dessin(S), 'cmparler').filter(c => c.startsWith('zone:')); assert.ok(C.includes('zone:19') && !C.includes('zone:23'), 'Corrèze et Creuse réunies'); assert.ok(C.includes('zone:87') && C.includes('zone:29')); assert.equal(C.length, 101 - 1);
        const M = await dessin({ kind: 'cmmamie', o: { level: 'dep' }, rows: [{ vue: 'Moi', mot: 'Ici', zones: 'Corrèze, 23' }, { vue: 'Moi', mot: 'Là', zones: '23; 87, Zzz' }] }); assert.match(M, /<title>Ici : Corrèze<\/title>/); assert.match(M, /<title>Là : Creuse, Haute-Vienne<\/title>/); assert.match(M, /Pas trouvé sur cette carte : Zzz/);
    });
    await t('cmrecords : le deuxième record, « le même partout », la couleur par sorte', async () => {
        const S = sampleOf('cmrecords'); assert.match(mot(await dessin(S), '19'), /97 ans/); assert.match(mot(await dessin(avec(S, { quel: '2' })), '19'), /31 fois/); const P = morceaux(await dessin(avec(S, { quel: '=À pied' })), 'cmrecords').filter(c => c.startsWith('mot:')); assert.deepEqual(P, ['mot:23']);
        const n = new Set([...(await dessin(avec(S, { email: 'sorte' }))).matchAll(/data-pc="zone:\w+"[^>]*><title>[^<]*<\/title>(?:<g[^>]*>)?<path [^>]*stroke="(#\w+)"/g)].map(m => m[1])); assert.ok(n.size >= 5, n.size + ' couleurs');
    });
}

/* ═════════ Les villes : 35 000 communes sans 35 000 tracés ═════════ */
async function villes() {
    const V = (rows, o = {}, kind = 'cmunmot') => ({ kind, o: { level: 'com', ...o }, groupes: [], rows }), L = [['Tulle', 'Dentelle'], ['Brive-la-Gaillarde', 'Le rugby'], ['Ussel', 'La neige'], ['Uzerche', 'La perle'], ['Meymac', 'Vieilles pierres']].map(([zone, mot]) => ({ zone, mot }));
    const ko = v => v.length / 1024, ms = async f => { const d = Date.now(); const v = await f(); return [v, Date.now() - d]; }, zones = C => C.filter(c => c.startsWith('zone:')).map(c => c.slice(5));
    await t('villes : un département choisi montre toutes ses communes, et les départements autour ; « Ussel » y est sans ambiguïté', async () => {
        const v = await dessin(V(L, { frame: 'zone', frameZone: '19' })), C = morceaux(v, 'communes 19'), Z = zones(C), com = Z.filter(z => z.length === 5), dep = Z.filter(z => z.length < 5); assert.ok(!BAD.test(v)); assert.ok(com.length > 250 && com.every(z => z.startsWith('19')), com.length + ' communes'); assert.ok(dep.includes('87') && dep.includes('23') && !dep.includes('19'), 'les voisins, pas la Corrèze elle-même : ' + dep);
        for (const r of L) assert.ok(new RegExp(`<title>${r.zone}[^<]* : ${r.mot}</title>`).test(v), r.zone + ' a son mot'); assert.ok(!/Pas trouvé|plusieurs communes|homonyme/i.test(v.replace(/data-[\w-]+="[^"]*"/g, ''))); assert.ok(ko(v) < 250, Math.round(ko(v)) + ' Ko');
    });
    await t('villes : la France entière, seulement les communes qui ont un mot, en peu de temps et peu de place', async () => {
        const S = V([...L.filter(r => r.zone !== 'Ussel'), { zone: 'Ussel (19)', mot: 'La neige' }, { zone: 'Paris', mot: 'Le travail' }, { zone: 'Marseille', mot: 'Le bateau' }]); await dessin(S); const [v, d] = await ms(() => dessin(S, 901)), C = morceaux(v, 'communes FR'), com = zones(C).filter(z => z.length === 5);
        assert.deepEqual([...com].sort(), ['13055', '19031', '19136', '19272', '19275', '19276', '75056']); assert.ok(zones(C).filter(z => z.length < 5).length >= 94, 'les départements dessous'); assert.ok(ko(v) < 320, Math.round(ko(v)) + ' Ko'); assert.ok(d < 5000, d + ' ms');
        const deux = await dessin(V([{ zone: 'Ussel', mot: 'La neige' }])); assert.ok(!zones(morceaux(deux, 'homonymes')).some(z => z.length === 5), 'trois Ussel en France : on ne choisit pas à la place de quelqu’un'); assert.match(deux, /Ussel/);
        const choisi = await dessin({ ...V([{ zone: 'Ussel', mot: 'La neige' }]), places: { ussel: { lat: 45.548, lon: 2.309 } } }); assert.deepEqual(zones(morceaux(choisi, 'choisi')).filter(z => z.length === 5), ['19275'], 'le lieu choisi dans la liste est gardé'); assert.match(choisi, /<title>Ussel[^<]* : La neige<\/title>/);
    });
    await t('villes : un pays sans niveau au-dessus (comtés des États-Unis) garde ses limites, d’un seul tracé', async () => { const v = await dessin(V([{ zone: 'Los Angeles', mot: 'Le cinéma' }, { zone: 'Cook', mot: 'Le vent' }], { map: 'pays', country: 'US', level: 'cty' })), C = morceaux(v, 'comtés'); assert.ok(C.includes('autour'), C.join()); assert.ok(zones(C).length <= 2 && ko(v) < 700, Math.round(ko(v)) + ' Ko'); });
    await t('villes : les six sortes se dessinent par communes ; un « ? » qui ne tient pas ne remplit pas la liste', async () => {
        const o = { frame: 'zone', frameZone: '19' }, actes = [['Tulle', 1700, 'MAZAUD', 'Maçon', 3], ['Tulle', 1890, 'DURAND', 'Ouvrier', 9], ['Naves', 1720, 'LACOMBE', 'Laboureur', 5], ['Naves', 1900, 'LACOMBE', 'Cultivateur', 5]].map(([zone, annee, nom, metier, n]) => ({ zone, annee, nom, prenom: 'Jean', metier, n }));
        const M = await dessin(V([{ vue: 'Mamie', mot: 'Chez nous', zones: 'Tulle, Naves, Chameyrat' }], o, 'cmmamie')); assert.match(M, /<title>Chez nous : [^<]*Tulle[^<]*<\/title>/); morceaux(M, 'Mamie');
        const S = await dessin(V(actes, o, 'cmseule')); assert.match(S, /DURAND/); morceaux(S, 'seule'); const Q = await dessin({ ...V(actes, { ...o, quoi: 'metier', an1: 1720, an2: 1900 }, 'cmcontre'), mots: [] }); assert.match(Q, /Laboureur/); assert.match(Q, /Cultivateur/); morceaux(Q, 'contre');
        const P = await dessin(V([{ objet: 'Le pain', zone: 'Tulle', mot: 'la miche', ok: 'oui' }, { objet: 'Le pain', zone: 'Ussel', mot: 'la tourte', ok: '' }], o, 'cmparler')), CP = morceaux(P, 'parler'); assert.ok((P.match(/>\?</g) || []).length > 100, 'les « ? » sont sur la carte'); assert.ok(CP.filter(c => c.startsWith('liste')).length <= 2, 'pas de liste de « ? »');
        const D = await dessin(V([{ zone: 'Ussel', titre: 'Le plus vieil acte', chiffre: '1640', detail: 'un baptême', acte: '' }], o, 'cmrecords')); assert.match(D, /1640/); morceaux(D, 'records'); for (const v of [M, S, Q, P, D]) { assert.ok(!BAD.test(v)); assert.ok(ko(v) < 300, Math.round(ko(v)) + ' Ko'); }
    });
    await t('villes : 600 mots ; les premiers sont écrits, la liste a une fin, et on dit combien il en reste', async () => {
        const b = GC.loaded('fr-communes'), L = []; for (let i = 0; i < 600; i++) L.push(b.zones[(i * 58 + 7) % b.zones.length]); const S = V(L.map((z, i) => ({ zone: `${z.name} (${z.id})`, mot: ['Laboureur', 'Maçon', 'Tisserand'][i % 3] }))), [v, d] = await ms(() => dessin(S)), C = morceaux(v, '600 villes'), n = (r, c = C) => c.filter(x => x.startsWith(r + ':')).length, reste = s => Number((/([\d\s\u00a0\u202f]+) autres mots n’ont pas la place/.exec(s) || [0, '0'])[1].replace(/\D/g, ''));
        assert.equal(zones(C).filter(z => z.length === 5).length, 600, 'chaque ville garde sa couleur'); assert.ok(n('liste') <= 100 && n('liste') > 60, n('liste') + ' dans la liste'); assert.ok(n('rappel') >= 10 && n('rappel') <= 30, n('rappel') + ' traits'); assert.equal(n('rappel') + n('mot') + n('liste') + reste(v), 600, 'aucun mot perdu en silence');
        for (const z of L.slice(0, 40)) assert.ok(['rappel:', 'liste:', 'mot:'].some(r => C.includes(r + String(z.id).toLowerCase())), 'les premières lignes du tableau passent d’abord : ' + z.name); assert.ok(d < 20000, d + ' ms'); assert.ok(ko(v) < 600, Math.round(ko(v)) + ' Ko');
        const w = await dessin(V(S.rows, { nbListe: 0 })), D = morceaux(w, 'sans liste'); assert.equal(n('liste', D) + n('num', D), 0); assert.equal(n('rappel', D) + n('mot', D) + reste(w), 600);
        const A = L.slice(0, 200).flatMap((z, i) => [[1720, 'Laboureur'], [1900, 'Ouvrier']].map(([annee, metier], j) => ({ zone: `${z.name} (${z.id})`, annee, nom: 'DURAND', prenom: 'Jean', metier, n: 1 + (i + j) % 5 }))); for (const vue of ['rideau', 'barre', 'cote']) { const x = await dessin({ ...V(A, { quoi: 'metier', an1: 1720, an2: 1900, vue }, 'cmcontre'), mots: [] }); assert.ok(!BAD.test(x)); morceaux(x, 'contre ' + vue); if (vue === 'rideau') assert.ok(reste(x) > 100, 'mot contre mot : les mots sans place sont comptés, ' + reste(x)); }
    });
    await t('villes : un mot hors de la partie montrée est annoncé ; un tableau vide laisse la carte, pour toucher sa première zone', async () => {
        const v = await dessin(V([{ zone: 'Tulle', mot: 'Dentelle' }, { zone: 'Paris', mot: 'Le travail' }], { frame: 'zone', frameZone: '19' })); assert.match(v, /Hors de la partie montrée : Paris\./); assert.ok(!/Hors de la partie/.test(await dessin(V([{ zone: 'Tulle', mot: 'Dentelle' }], { frame: 'zone', frameZone: '19' }))));
        const w = await dessin({ kind: 'cmunmot', rows: [], groupes: [], o: { level: 'dep' } }); assert.ok(zones(morceaux(w, 'vide')).length >= 96); assert.match(w, /Écris un mot en face/); assert.match(w, /data-geo-hit/);
    });
    await t('villes : la phrase qui explique où sont passées les autres communes, seulement quand il le faut', () => { const O = R.KINDS.cmunmot.options.find(x => x.k === 't_com'); assert.ok(O, 'la phrase'); assert.ok(O.when({ o: { level: 'com' } })); assert.ok(!O.when({ o: { level: 'dep' } })); assert.ok(!O.when({ o: { level: 'com', frame: 'zone', frameZone: '19' } })); assert.match(O.html({ o: { level: 'com' } }), /Zoomer sur un département/); assert.ok(!/undefined/.test(O.html({ o: { map: 'ch', level: 'com' } }))); });
}

async function donnees() {
    const tout = {}; const de = async (k, src, o = {}) => { const s = await R.KINDS[k].app.fill({ ...sampleOf(k), o: { ...sampleOf(k).o, ...o } }, src); assert.equal(s.kind, k); tout[k + ':' + src] = s; const v = await dessin(s, 900); assert.ok(!BAD.test(v), `${k} ${src} ${BAD.exec(v)?.[0]}`); morceaux(v, `${k} ${src}`); tout[k + ':' + src + ':svg'] = v; return s; };
    await t('« Partir des données » : chaque source de chaque sorte se remplit et se dessine', async () => { for (const k of KINDS) for (const [src2] of R.KINDS[k].app.sources) await de(k, src2, k === 'cmunmot' && !src2.startsWith('x-') ? { level: 'dep' } : {}); });
    await t('jamais un vivant ni une fiche confidentielle, ni dans le tableau ni dans le dessin', () => { const s = JSON.stringify(tout); assert.ok(s.length > 1e5); assert.ok(!/SECRETVIVANT|secretvivant/i.test(s), 'un vivant est nommé'); assert.ok(!/SECRETPRIVE|espionne|Zoé/i.test(s), 'une fiche confidentielle est nommée'); assert.ok(!s.replace(/ d=\\"[^"\\]*\\"/g, '').includes(String(NOW - 40)), 'l’année d’un vivant'); /* sans les traits : leurs coordonnées sont aussi des nombres */ assert.ok(!/fiche n°|Personne #/.test(s)); });
    await t('un mot par zone : le métier, le nom, le prénom, le plus vieil acte, l’ancêtre le plus ancien, vérifiés à la main', () => {
        const g = (k, z) => tout['cmunmot:' + k].rows.find(r => r.zone === z)?.mot; assert.equal(g('metiers', 'Corrèze'), 'Cultivateur'); assert.equal(g('metiers', 'Creuse'), 'Maçon'); assert.equal(g('noms', 'Corrèze'), 'MAZAUD'); assert.equal(g('vieux', 'Corrèze'), '1835', 'un lieu sans coordonnées est rangé par son nom'); assert.equal(g('vieux', 'Creuse'), '1872'); assert.equal(g('anciens', 'Corrèze'), 'Antoine MAZAUD / 1835'); assert.equal(g('vieux', 'Paris'), '1935');
    });
    await t('la carte qui s’écrit toute seule et mot contre mot : autant d’actes que dans la base', () => {
        const n = l => l.reduce((s, r) => s + (Number(r.n) || 1), 0), ok = BASE.events.filter(e => ![1, 20].includes(e[0]) && e[3] !== 5); assert.equal(n(tout['cmseule:tous'].rows), ok.length); assert.equal(n(tout['cmcontre:tous'].rows), ok.length); assert.equal(n(tout['cmseule:mariages'].rows), ok.filter(e => e[2] === 'marriage').length);
        const moi = new Set([2, 3, 4, 5, 6, 7, 8, 9]); assert.equal(n(tout['cmseule:moi'].rows), ok.filter(e => moi.has(e[0])).length); assert.ok(tout['cmcontre:tous'].o.an1 < tout['cmcontre:tous'].o.an2);
    });
    await t('la France vue par mes grands-parents, la langue d’avant, la carte de « ? »', () => {
        const M = tout['cmmamie:branches'].rows; assert.ok(M.some(r => r.mot === 'MAZAUD' && r.zones === 'Corrèze')); assert.ok(M.some(r => /DURAND|VALOMBRE/.test(r.mot) && r.zones === 'Creuse')); const L = tout['cmparler:langues'].rows; assert.equal(L.length, 96); assert.equal(L.find(r => r.zone === 'Corrèze').mot, 'limousin');
        assert.equal(tout['cmparler:vide'].rows.length, 22); assert.ok(tout['cmparler:vide'].rows.every(r => !r.mot)); assert.ok((tout['cmparler:vide:svg'].match(/>\?</g) || []).length >= 20);
    });
    await t('les records : l’âge au jour près, la grande fratrie, les jumeaux, le grand départ ; jamais la fiche confidentielle pourtant plus âgée', () => {
        const L = tout['cmrecords:tous'].rows, r = titre => L.find(x => x.titre === titre && x.zone === 'Corrèze') || L.find(x => x.titre === titre); assert.equal(r('Le doyen').chiffre, '96 ans', '3 mars 1870 – 2 mars 1967 : 96 ans, pas 97'); assert.equal(r('Le doyen').detail, 'Léonard MAZAUD'); assert.equal(r('La grande fratrie').chiffre, '7 enfants'); assert.equal(r('Des jumeaux').chiffre, '1870');
        const d = L.find(x => x.titre === 'Parti à'); assert.ok(d && d.zone === 'Creuse' && /^30\d km$/.test(d.chiffre) && d.detail === '→ Paris', JSON.stringify(d)); assert.ok(L.every(x => x.zone && x.titre && x.chiffre));
    });
    await t('une base vide : une phrase claire, pas un dessin faux', async () => { const P = BASE.events; BASE.events = []; ext.diagramManquants.reset(); try { for (const k of ['cmseule', 'cmcontre', 'cmrecords']) await assert.rejects(R.KINDS[k].app.fill(sampleOf(k), 'tous'), /Aucun acte/); } finally { BASE.events = P; ext.diagramManquants.reset(); } });
}

async function reste2() {
    await t('« Je veux représenter… » mène à la bonne carte', () => { const W = ext.diagramAssistantWords, q = s => W.find(w => w.rx.test(s))?.kind; assert.equal(q('la france vue par mamie'), 'cmmamie'); assert.equal(q('comment on dit chocolatine'), 'cmparler'); assert.equal(q('un mot par region'), 'cmunmot'); assert.equal(q('les records de la famille'), 'cmrecords'); assert.equal(q('mot contre mot'), 'cmcontre'); assert.equal(q('le metier le plus frequent par departement'), 'cmseule'); });
    await t('un vivant n’entre pas dans les exemples ; noms inventés seulement ; pas d’adresse Internet dans les fichiers', () => { const s = CMA.map(f => src('assets/js/' + f)).join('\n'); const N = new Set([...JSON.stringify(KINDS.map(k => R.KINDS[k].sample())).matchAll(/\b[A-ZÉ]{4,}\b/g)].map(m => m[0])); ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'].forEach(n => N.delete(n)); assert.deepEqual([...N], []); assert.ok(!/https?:\/\//.test(s)); assert.ok(!/\beval\(|new Function|innerHTML\s*=\s*[^`'<]*\brow/.test(s)); });
}

(async () => {
    await GC.resolve({ kind: 'cmunmot', o: {} }); await moteur(); await sortes(); await calculs(); await villes(); await donnees(); await reste2();
    console.log(`\n${passed} essais réussis, ${failed} ratés.`); process.exit(failed ? 1 : 0);
})();
