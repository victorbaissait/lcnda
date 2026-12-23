'use strict';
/**
 * 📊 Diagrammes étonnants, lot C « Papier » (assets/js/heritage-diagram-etonnants-c-def.js, assets/js/heritage-diagram-etonnants-c.js) :
 *    🧾 ticket de caisse d'une vie, 🏷 étiquette de composition, 📐 notice de montage, 🚉 tableau des départs à palettes,
 *    📒 carnet de notes de l'arbre, 🗃 cartes perforées.
 *     node tests/test-diagrammes-etonnants-c.js        (Node seulement : ni navigateur, ni serveur)
 *  1. La déclaration (nom, aide, tableaux, réglages, morceaux, exemple, « Partir des données », mouvement) et l'attente du gros fichier.
 *  2. Le dessin à 900 et 390 px : sans NaN, le même à chaque fois, tout dans un morceau, clés uniques et stables, textes d'au moins 9 px,
 *     rien hors du cadre ; chaque réglage ; un chiffre changé ; vide, une ligne, 200 lignes, textes piégés ; le mouvement.
 *  3. Les calculs vérifiés à la main ; « 🎨 Refaire le dessin » (recolorer, réécrire, cacher) sur chaque sorte.
 *  4. « Partir des données » sur une petite base : ni vivant, ni fiche confidentielle ; les comptes vérifiés à la main.
 *  5. « Je veux représenter… », les textes traduits (7 langues), et les dessins dans ces langues.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = x => JSON.parse(JSON.stringify(x));

const ENGINES = ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js',
    'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-tard.js'];
const DEF = 'heritage-diagram-etonnants-c-def.js', BIG = 'heritage-diagram-etonnants-c.js';
function sandbox(files) {
    const sb = {window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
        document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: {appendChild() {}}, documentElement: {}}};
    sb.window.document = sb.document; sb.window.fetch = sb.fetch; vm.createContext(sb);
    for (const f of files) vm.runInContext(src('assets/js/' + f), sb, {filename: f});
    return sb;
}
const sb = sandbox([...ENGINES, 'app-refaire-core.js', DEF]), ext = sb.window.LCNDA_EXT, R = ext.diagramRender, TD = ext.diagramTard, RC = ext.refaireCore;
const KINDS = ['etticket', 'etetiquette', 'etpalettes', 'etcarnet', 'etperforee', 'etnotice'];
const BAD = /Dessin impossible|NaN|undefined|Infinity|\[object/;
const FORBIDDEN = /<(filter|mask|foreignObject|use|symbol|pattern|style|script|animate\w*)\b|\son\w+=|\sstyle="|\sclass="(?!dg-)/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const GROUPS = ['Généalogie', 'Frises', 'Chiffres', 'Couples et familles', 'Cartes', 'Lieux', 'Art et son', 'Ma recherche', 'Vie et mort'];
const specOf = (k, x = {}) => { const s = J(R.KINDS[k].sample()); return {kind: k, ...s, ...x, o: {...(s.o || {}), ...(x.o || {})}}; };
/** heard : les textes que nos dessins et nos « Partir des données » demandent à la traduction (pas ceux du moteur commun) */
let heard = null; const NEEDS = new Set(), listen = fn => { heard = NEEDS; try { return fn(); } finally { heard = null; } };
const draw = (s, w = 900) => listen(() => R.svg(J(s), w));
/** ce qui n'est dans aucun morceau (les textes d'un morceau sont eux aussi des morceaux : ils disent lequel les contient, « up ») */
const stray = svg => RC.pieces(svg).filter(p => p.auto && !p.up);
const keysIn = svg => [...svg.matchAll(/data-pc="([^"]*)"/g)].map(m => m[1]);
/** le dessin sans la balise du dessus (celle de la page, commune à toutes les sortes) */
const inner = svg => svg.replace(/^<svg[^>]*>/, '');
const bodyH = svg => Number(svg.match(/<svg[^>]*\sviewBox="0 0 [\d.]+ ([\d.]+)"/)?.[1]);

(async () => {
    await t('la déclaration : nom, icône, groupe, aide, tableaux, réglages, morceaux, exemple, « Partir des données », mouvement', () => {
        assert.deepEqual(J(ext.diagramEtonnantsCDef.KINDS), KINDS);
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k); assert.ok(K.icon && K.label && K.help.length > 60, k + ' : icône, nom, aide'); assert.ok(GROUPS.includes(K.group), k + ' : groupe ' + K.group);
            assert.ok(K.grids.length && K.grids.every(g => g.key && g.label && g.cols.length >= 2), k + ' : tableaux'); assert.ok(K.options.length >= 10, k + ' : réglages ' + K.options.length);
            assert.ok(K.options.some(o => o.k === 'adv') && K.options.some(o => o.when && !o.when({o: {}}) && o.when({o: {adv: true}})), k + ' : réglages avancés rangés à part');
            assert.ok(K.options.filter(o => o.type === 'color').length >= 3 && K.options.filter(o => o.type === 'color').every(o => /^#[0-9a-f]{6}$/i.test(o.def)), k + ' : couleurs');
            assert.ok(Object.keys(K.pieces).length >= 9, k + ' : morceaux'); const common = new Set(['title', 'subtitle', 'source', 'legend', 'palette', 'width', 'scale', 'fontScale', 'bg', 'bgColor', 'fg', 'titleAlign', 'tx', 'pp', 'p2', 'cq', 'look', 'note']), mineK = K.options.map(o => o.k); assert.equal(new Set(mineK).size, mineK.length, k + ' : deux réglages du même nom'); ext.diagramEtonnantsCDef.OWN[k].forEach(x => assert.ok(x === 'palette' || !common.has(x), `${k}.${x} : ce réglage est déjà celui de toutes les sortes`));
            ['titre', 'sous-titre', 'legende', 'source', 'note', 'groupes'].forEach(x => assert.ok(!K.pieces[x], `${k} : « ${x} » est déjà un morceau de la page`)); assert.ok(K.vector && K.noLegend && K.multi === false && K.multiWhy, k + ' : vectoriel, une seule donnée et pourquoi');
            assert.deepEqual(J(K.animParams.map(p => [p.key, p.min, p.max, p.step, p.default])), [['avance', 0, 1, .01, 1]], k); assert.ok(K.animParams[0].label.length > 5);
            assert.ok(K.app.sources.length >= 4 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données » avec l’exemple'); assert.equal(typeof K.app.fill, 'function'); assert.equal(typeof K.afterDraw, 'function');
        }
        assert.ok(Buffer.byteLength(src('assets/js/' + DEF)) <= 45 * 1024, 'petit fichier trop gros');
    });
    sb.window.LCNDA_LAZY = {load: () => new Promise(() => {})}; // le gros fichier « arrive » : on l'attend
    await t('avant le gros fichier : « Chargement du dessin… », pas d’erreur, et l’exemple se remplit sans lui', async () => {
        KINDS.forEach(k => { assert.ok(TD.wants({kind: k})); assert.match(draw(specOf(k)), /data-geo-wait="tard\d+"/, k); }); for (const k of KINDS) { const s = await R.KINDS[k].app.fill({kind: k, o: {}}, 'ex'); assert.ok(s.rows.length >= 4); }
    });
    sb.window.LCNDA_I18N = {t: (s, v) => { heard?.add((v?.ctx ? v.ctx + '|' : '') + s); return String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)); }}; // les textes vraiment demandés par les dessins
    vm.runInContext(src('assets/js/' + BIG), sb, {filename: BIG}); const LC = ext.diagramEtonnantsC;
    for (const k of KINDS) { for (const w of [900, 390]) { draw(specOf(k), w); draw(specOf(k, {o: {adv: true}}), w); draw({kind: k, o: {}, rows: [], lining: []}, w); } } // et tout ce que les essais suivants demandent
    await t('le gros fichier : les six dessins branchés, « Partir des données » aussi', () => { for (const k of KINDS) { assert.ok(!TD.wants({kind: k}), k); assert.equal(typeof R.KINDS[k].from, 'function', k); } });

    await t('les exemples à 900 et 390 px : sans NaN, le même dessin à chaque fois, moins de 250 Ko, rien d’interdit, une description', () => {
        for (const k of KINDS) for (const w of [900, 390]) { const a = draw(specOf(k), w); assert.doesNotMatch(a, BAD, `${k} ${w}`); assert.equal(a, draw(specOf(k), w), k + ' : pas déterministe'); assert.ok(a.length < 250 * 1024, k + ' : ' + a.length); assert.doesNotMatch(inner(a), FORBIDDEN, k); assert.ok(R.KINDS[k].render(specOf(k), w - 32, 12).desc.length > 40, k + ' : description'); }
    });
    await t('tout ce qui se voit est dans un morceau ; clés uniques, rôles déclarés, noms lisibles', () => {
        for (const k of KINDS) for (const w of [900, 390]) for (const avance of [1, .5]) { const svg = draw(specOf(k, {o: {avance}}), w), P = RC.pieces(svg, R.KINDS[k].pieces); const auto = stray(svg); assert.equal(auto.length, 0, `${k} ${w} : hors d’un morceau : ${auto.map(p => p.key).join(', ')}`);
            const keys = keysIn(svg); assert.equal(new Set(keys).size, keys.length, k + ' : clés en double : ' + keys.filter((x, i) => keys.indexOf(x) !== i)); keys.forEach(x => assert.ok(R.KINDS[k].pieces[x.split(':')[0]], `${k} : rôle sans nom : ${x}`)); P.forEach(p => assert.ok(p.name.trim(), k + ' : nom vide ' + p.key));
            const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, k + ' : ids en double'); for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]), `${k} : dégradé absent ${m[1]}`); }
    });
    await t('lisible : aucun texte sous 9 px, aucun morceau hors du cadre (900, 600 et 390 px)', () => {
        for (const k of KINDS) for (const w of [900, 600, 390]) { const s = specOf(k), svg = draw(s, w), h = R.KINDS[k].render(J(s), w - 32, 12).h; for (const m of svg.matchAll(/<(?:text|tspan)[^>]*font-size="([\d.]+)"/g)) assert.ok(+m[1] >= 8.95, `${k} ${w} : texte de ${m[1]} px`);
            for (const p of RC.pieces(svg)) if (p.box) assert.ok(p.box.x >= -3 && p.box.y >= -3 && p.box.x + p.box.w <= w - 32 + 3 && p.box.y + p.box.h <= h + 3, `${k} ${w} : ${p.key} dépasse : ${JSON.stringify(p.box)} (cadre ${w - 32} × ${h})`); }
    });
    await t('chaque réglage change le dessin, à 900 et 390 px, sans NaN', () => {
        const only = {etticket: {led: 1}, etnotice: {cols: [900]}, etcarnet: {holes: [900]}};
        for (const k of KINDS) for (const o of R.KINDS[k].options) { if (o.k === 'adv' || (o.k === 'palette')) continue; const vals = o.type === 'check' ? [!(o.def ?? false)] : o.type === 'select' ? o.choices.map(c => c[0]).filter(v => v !== (o.def ?? '')) : o.type === 'range' ? [o.min, o.max] : o.type === 'color' ? ['#13a5b7'] : [{clockTime: '08:15', missing: '40, 41', unseen: '7', whole: '300', top: 'Rose VALOMBRE'}[o.k] || 'Zoé ; 7'];
            for (const w of [900, 390]) { const before = draw(specOf(k), w); let changed = 0; for (const v of vals) { const svg = draw(specOf(k, {o: {adv: true, [o.k]: v}}), w); assert.doesNotMatch(svg, BAD, `${k}.${o.k}=${v} ${w}`); assert.doesNotMatch(inner(svg), FORBIDDEN, `${k}.${o.k}`); if (svg.replace(/e[0-9a-z]{4,8}(?=[a-z])/g, '') !== before.replace(/e[0-9a-z]{4,8}(?=[a-z])/g, '')) changed++; }
                const where = only[k]?.[o.k]; if (Array.isArray(where) && !where.includes(w)) continue; assert.ok(changed >= 1, `${k}.${o.k} ne change rien à ${w} px`); } }
    });
    await t('un chiffre changé change le dessin ; l’ordre des lignes ne change pas les clés', () => {
        const edit = {etticket: r => { r[0].value = '9'; }, etetiquette: r => { r[1].n = '300'; }, etpalettes: r => { r[0].n = '8'; }, etcarnet: r => { r[0].got = '100'; }, etperforee: r => { r[0].kids = '2'; }, etnotice: r => { r[1].a = '8'; }};
        for (const k of KINDS) { const a = specOf(k), b = specOf(k); if (k === 'etperforee') [a, b].forEach(s => { s.rows = s.rows.slice(0, 7); s.o.top = a.rows[0].name; }); edit[k](b.rows); const A = draw(a), B = draw(b); assert.notEqual(A, B, k); const c = J(a); c.rows.reverse(); if (c.lining) c.lining.reverse(); assert.deepEqual(keysIn(draw(c)).sort(), keysIn(A).sort(), k + ' : les clés dépendent de l’ordre'); if (k !== 'etnotice') assert.deepEqual(keysIn(B).filter(x => !/^trou:/.test(x)).sort(), keysIn(A).filter(x => !/^trou:/.test(x)).sort(), k + ' : les clés dépendent du chiffre'); }
        for (const [k, piece, f] of [['etticket', 'total', r => { r[5].value = '50'; }], ['etcarnet', 'moyenne', r => { r[0].got = '100'; }], ['etnotice', 'manque', null]]) { const a = specOf(k), b = specOf(k); if (f) f(b.rows); else b.o.missing = '17'; const of = s => RC.pieces(draw(s)).filter(p => p.role.startsWith(piece + '.t') || p.role === piece).map(p => p.key).sort(); assert.ok(of(a).length >= 2, k + ' : ' + of(a)); assert.deepEqual(of(b), of(a), `${k} : la clé de « ${piece} » dépend du chiffre`); assert.notEqual(draw(a), draw(b)); }
        const two = specOf('etticket', {rows: [{what: 'Maison', value: '1'}, {what: 'Maison', value: '4'}, {what: 'Maison', value: '4'}]}); assert.deepEqual(keysIn(draw(two)).filter(x => x.startsWith('ligne:')).sort(), ['ligne:maison-1', 'ligne:maison-4', 'ligne:maison-4-2']);
    });
    await t('vide, une seule ligne, 200 lignes, textes piégés', () => {
        for (const k of KINDS) { const empty = {kind: k, o: {}, rows: [], lining: []}; const e = draw(empty, 390); assert.match(e, /Pas encore assez de données/, k); assert.doesNotMatch(e, BAD); assert.equal(stray(e).length, 0, k + ' : message hors morceau'); draw({kind: k}, 390); draw({kind: k, o: null, rows: [null, 3, 'x', [], {}]}, 390);
            const one = specOf(k); one.rows = one.rows.slice(0, 1); if (one.lining) one.lining = []; for (const w of [900, 390]) assert.doesNotMatch(draw(one, w), new RegExp(BAD.source + '|Pas encore assez'), k + ' : une ligne');
            const many = specOf(k), base = many.rows; many.rows = Array.from({length: 200}, (_, i) => ({...base[i % base.length], [k === 'etperforee' ? 'name' : k === 'etpalettes' ? 'to' : k === 'etnotice' ? 'a' : 'what']: `Valeur ${i}`})); for (const w of [900, 390]) { const svg = draw(many, w), keys = keysIn(svg); assert.doesNotMatch(svg, BAD, k); assert.equal(new Set(keys).size, keys.length, k + ' : 200 lignes, clés en double'); assert.ok(svg.length < 600 * 1024, k + ' : ' + svg.length); }
            const trap = specOf(k); trap.rows = trap.rows.map(r => Object.fromEntries(Object.entries(r).map(([c, v]) => [c, ['unit', 'sex', 'side', 'job', 'sign', 'gone', 'step'].includes(c) || /^\d/.test(String(v)) ? v : TRAP]))); R.KINDS[k].options.forEach(o => { if (o.type === 'text' || o.type === 'color') trap.o[o.k] = TRAP; }); trap.o.adv = true; for (const w of [900, 390]) { const svg = draw(trap, w); assert.doesNotMatch(svg, /<img|onerror="|<script/i, k + ' : texte piégé'); assert.ok(RC.parse(svg), k + ' : SVG lisible'); } }
    });
    await t('le mouvement : 1 = le dessin complet, 0 et 0,5 sans NaN, chaque image se calcule seule', () => {
        for (const k of KINDS) for (const w of [900, 390]) { const full = draw(specOf(k), w), id = s => s.replace(/e[0-9a-z]{4,8}(?=[a-z])/g, ''); assert.equal(id(draw(specOf(k, {o: {avance: 1}}), w)), id(full), k + ' : 1 doit être le dessin complet'); const half = draw(specOf(k, {o: {avance: .5}}), w); assert.notEqual(id(half), id(full), k); const n = [0, .01, .13, .33, .5, .52, .77, .99].map(avance => { const svg = draw(specOf(k, {o: {avance}}), w); assert.doesNotMatch(svg, BAD, `${k} à ${avance}`); assert.equal(stray(svg).length, 0, `${k} à ${avance}`); return bodyH(svg); }); assert.equal(new Set(n).size, 1, k + ' : la hauteur change pendant le mouvement'); assert.equal(half, draw(specOf(k, {o: {avance: .5}}), w), k); }
    });

    await t('🧾 le ticket : les années s’additionnent, « dont » ne compte pas', () => {
        const L = LC.ticketLines(specOf('etticket')); assert.equal(LC.ticketTotal(L), 12 + 9 + 6 + 41 + 16); assert.equal(L.filter(r => r.u === 'of').length, 1); assert.match(draw(specOf('etticket')), />84 ANS</);
        const M = LC.ticketLines({rows: [{what: 'Kindheit', value: '10,5', unit: 'y'}, {what: 'Arbeit', value: '20', unit: 'y'}, {what: 'davon', value: '3', unit: 'of'}, {what: 'Haus', value: '2 ans', unit: 'n'}]}); assert.equal(LC.ticketTotal(M), 30.5); assert.equal(M[3].u, '');
    });
    await t('🏷 l’étiquette : toujours 100 %, les plus forts restes, « autres » à la fin', () => {
        const S = LC.shares(specOf('etetiquette').rows); assert.deepEqual(J(S.list.map(x => [x.name, x.p])), [['Laboureurs', 38], ['Tisserands', 19], ['Domestiques', 16], ['Maçons', 14], ['Meuniers', 7], ['Autres métiers', 6]]); assert.equal(S.tot, 332);
        for (const L of [[1, 1, 1], [1, 2, 3, 4, 5, 6, 7], [999, 1], [5], [1, 1, 1, 1, 1, 1], [.2, .3]]) assert.equal(LC.shares(L.map((n, i) => ({what: 'x' + i, n}))).list.reduce((s, x) => s + x.p, 0), 100, String(L)); assert.deepEqual(J(LC.shares([1, 1, 1].map((n, i) => ({what: 'x' + i, n}))).list.map(x => x.p)), [34, 33, 33]);
        assert.deepEqual(J(LC.shares([{what: 'Maçon', n: 2}, {what: 'macon', n: 3}, {what: 'Autres', n: 50}, {what: 'z', n: 0}, {what: 'y', n: -4}]).list.map(x => [x.name, x.n])), [['Maçon', 5], ['Autres', 50]]); const cut = LC.shares(Array.from({length: 12}, (_, i) => ({what: 'm' + i, n: 12 - i})), 5, 'Autres'); assert.equal(cut.list.length, 5); assert.equal(cut.list[4].n, 8 + 7 + 6 + 5 + 4 + 3 + 2 + 1);
    });
    await t('🚉 le tableau : par année, en capitales, coupé à la largeur ; plus de 30 départs : le nombre est dit', () => {
        const L = LC.boardRows({rows: [{year: 'vers 1889', to: 'Buenos Aires du Sud', n: 5, after: 'resté'}, {year: '1826', to: 'québec', n: 1, after: ''}]}, 12); assert.deepEqual(J(L.map(r => [r.y, r.cut, r.n, r.aft])), [['1826', 'QUÉBEC', '1', ''], ['1889', 'BUENOS AIRES', '5', 'RESTÉ']]);
        assert.match(draw(specOf('etpalettes', {rows: Array.from({length: 45}, (_, i) => ({year: 1800 + i, to: 'Ville ' + i, n: 1, after: ''}))})), /Autres départs, dans le tableau : 15</); assert.match(draw(specOf('etpalettes', {o: {unseen: '52'}})), /Autres départs, non montrés : 52</); assert.doesNotMatch(draw(specOf('etpalettes')), /Autres départs/);
    });
    await t('📒 le carnet : les notes au demi-point, la moyenne au dixième, sur 20 et sur 10, trois maîtres', () => {
        const D = LC.marks(specOf('etcarnet')); assert.deepEqual(J(D.L.map(l => l.m)), [13, 18, 16, 10.5, 3, 4.5]); assert.equal(D.m, 10.8); assert.equal(D.L[0].r, 'Bien. Encore 144 fiches à compléter.');
        const T = LC.marks(specOf('etcarnet', {o: {outof: '10', teacher: 'severe'}})); assert.deepEqual(J(T.L.map(l => l.m)), [6.5, 9, 8, 5, 1.5, 2.5]); assert.equal(T.L[4].r, 'Presque zéro : 350 fiches vides !'); ['', 'gentil', 'severe'].forEach(teacher => assert.deepEqual(J(LC.marks(specOf('etcarnet', {o: {teacher}})).L.map(l => l.m)), [13, 18, 16, 10.5, 3, 4.5], 'le caractère du maître ne change pas les notes')); const X = LC.marks({o: {}, rows: [{what: 'A', got: 9, total: 3}, {what: 'B', got: -2, total: 4}, {what: 'C', got: 1, total: 0}, {what: 'D', got: 2, total: 4, note: 'Mon mot'}]}); assert.deepEqual(J(X.L.map(l => [l.n, l.m])), [['A', 20], ['B', 0], ['D', 10]]); assert.equal(X.L[2].r, 'Mon mot'); for (const w of [900, 390]) assert.match(draw({kind: 'etcarnet', o: {}, rows: [{what: 'Récitation', unit: 'les souvenirs', got: 896, total: 5994}]}, w), />[^<]*5.098[^<]*</, 'un nombre ne se coupe pas en deux');
    });
    await t('🗃 la carte perforée : les bons trous, un fait inconnu reste sans trou, les cadrans comptent', () => {
        assert.deepEqual(J(LC.holesOf({name: 'x', sex: 'm', side: 'p', born: '1795', month: 3, age: 84, weddings: 1, kids: 7, job: 'terre', sign: 'non', gone: 'non'})), {sexe: 0, cote: 0, signe: 1, parti: 0, siecle: 2, annees: 9, mois: 2, mariages: 1, dizaines: 8, unites: 4, enfants: 7, metier: 0});
        assert.ok(Object.values(LC.holesOf({name: 'x'})).every(v => v === -1)); assert.equal(LC.holesOf({kids: 19}).enfants, 12); assert.equal(LC.holesOf({age: 103}).dizaines, 9); assert.equal(LC.holesOf({born: 1802}).siecle, 3); assert.equal(LC.holesOf({born: 1340}).siecle, -1); assert.equal(LC.holesOf({month: 13}).mois, -1);
        const svg = draw(specOf('etperforee')); assert.match(svg, />Cartes lues : 12</); assert.match(svg, />Savaient signer : 7</); assert.match(svg, />Ont eu 5 enfants ou plus : 7</); assert.equal(keysIn(svg).filter(k => k.startsWith('trou:')).length, 12); const half = draw(specOf('etperforee', {o: {avance: .5}})); assert.match(half, />Cartes lues : 6</); assert.match(half, />Pierre DURAND</);
        assert.equal(keysIn(draw({kind: 'etperforee', o: {}, rows: [{name: 'Rose DURAND', sex: 'f'}]})).filter(k => k.startsWith('trou:')).length, 1);
        const blank = draw({kind: 'etperforee', o: {}, rows: [{name: 'Rose DURAND', sex: 'f', kids: '2'}]}); assert.match(blank, />Savaient signer : \?</, 'personne ne le sait : « ? », pas 0'); assert.match(blank, />Ont eu 5 enfants ou plus : 0</); assert.match(draw(specOf('etperforee', {o: {whole: '3072'}})), />Cartes lues : 12\ssur\s3\s072</);
    });
    await t('📐 la notice : ce qu’il faut dans le sachet, les phrases, les pièces manquantes', () => {
        const S = LC.stepsOf(specOf('etnotice')); assert.deepEqual(J(S.bag), {men: 4, women: 3, houses: 1}); assert.deepEqual(J(S.L.map(r => r.t)), ['Prendre un Pierre et une Jeanne (1795).', 'Ajouter 5 enfants, un à la fois.', 'Poser le toit à Treignac.', 'Laisser partir Louis. Ne pas forcer.']);
        assert.deepEqual(J(LC.missingOf('17, 22 ; 23 et 17, 1')), [17, 22, 23]); assert.match(draw(specOf('etnotice')), />3 ancêtres à trouver</); assert.match(draw(specOf('etnotice', {o: {missing: ''}})), />Aucune, bravo\.</); assert.match(draw(specOf('etnotice', {o: {missing: '17'}})), />1 ancêtre à trouver</); assert.match(draw(specOf('etnotice', {o: {missing: '17 18 19 20 21 22 23'}})), />\+ 2</);
        assert.equal(LC.stepsOf({rows: [{step: 'couple', a: 'A', b: 'B', text: 'Ma phrase'}]}).L[0].t, 'Ma phrase');
    });
    await t('🎨 refaire le dessin : chaque morceau se recolore, se réécrit, se déplace, se cache', () => {
        const cases = {etticket: ['papier', 'enseigne'], etetiquette: ['etiquette', 'nom'], etpalettes: ['cadre', 'ville:1826-paris'], etcarnet: ['feuille', 'intitule'], etperforee: ['carte:jean-mazaud', 'phrase:carte'], etnotice: ['sachet', 'texte:couple-pierre']};
        for (const k of KINDS) { const svg = draw(specOf(k)), keys = RC.pieces(svg).map(p => p.key), [shape, word] = cases[k]; assert.ok(keys.includes(shape) && keys.includes(word), `${k} : ${shape}, ${word} dans ${keys.join(' ')}`); const red = RC.apply(svg, {v: 1, m: {[shape]: {c: '#13a5b7'}}}); assert.match(red, /#13a5b7/, k + ' : couleur'); assert.doesNotMatch(red, BAD);
            assert.match(RC.apply(svg, {v: 1, m: {[word]: {t: 'LIMOGES'}}}), />LIMOGES</, k + ' : texte'); assert.match(RC.apply(svg, {v: 1, m: {[word]: {dx: 12, dy: -5}}}), /translate\(12 -5\)/, k + ' : déplacé'); assert.ok(!RC.apply(svg, {v: 1, m: {[shape]: {h: 1}}}).includes(`data-pc="${shape}"`), k + ' : caché');
            const big = {etpalettes: 'annonce', etnotice: 'intitule'}[k] || word; assert.deepEqual(keysIn(RC.apply(svg, {v: 1, m: {[big]: {z: -1}}})).slice(0, 2), ['fond', big], k + ' : envoyé derrière, un morceau reste devant le fond');
            if (k === 'etnotice') { const bag = RC.apply(svg, {v: 1, m: {sachet: {c: '#13a5b7'}}}); assert.ok((bag.match(/stroke="#13a5b7"/g) || []).length >= 1 && !/<rect[^>]*fill="#13a5b7"/.test(bag), 'le sachet : la couleur va au trait et au titre, pas à un cache derrière lui'); }
            const role = keys.map(x => x.split(':')).find(x => x.length > 1)[0]; assert.notEqual(RC.apply(svg, {v: 1, m: {[role + ':*']: {c: '#13a5b7', tc: '#13a5b7'}}}), svg, k + ' : tous les pareils'); for (const key of keys) { const x = RC.apply(svg, {v: 1, m: {[key]: {c: '#aa3377', tc: '#aa3377', s: 1.1}}}); assert.ok(x !== svg && !BAD.test(x), `${k} : ${key} ne se laisse pas refaire`); } }
    });

    /* ═════════ une petite base ═════════ */
    const P = (id, f, l, g, by, dy, bp, dp, fa, mo, occ = '', bt = '') => ({id, f, l, g, by, dy, bp, dp, fa, mo, occ, bt: bt || (by ? String(by) : ''), dt: dy ? String(dy) : ''});
    const PEOPLE = [P(1, 'Zoé', 'Durand', 'f', 1980, null, 1, null, 2, 3), P(2, 'Yvon', 'Durand', 'm', 1938, null, 1, null, 4, 5), P(3, 'Anne', 'Lacombe', 'f', 1941, 2001, 2, 2, 6, 7, 'Institutrice'),
        P(4, 'Henri', 'Durand', 'm', 1880, 1950, 1, 1, 8, 9, 'Laboureur à Treignac', '14 mars 1880'), P(5, 'Rose', 'Mazaud', 'f', 1885, 1961, 1, 1, null, null, 'couturière'), P(6, 'Jean', 'Lacombe', 'm', 1901, 1975, 2, 3, null, null, 'maçon, tailleur de pierre'), P(7, 'Catherine', 'Valombre', 'f', 1905, 1940, 2, 2, null, null, ''),
        P(8, 'Martial', 'Durand', 'm', 1850, 1919, 1, 1, null, null, 'laboureur'), P(9, 'Marie', 'Lacombe', 'f', 1853, 1880, 1, 1, null, null, ''), P(10, 'Louis', 'Durand', 'm', 1908, 1970, 1, 3, 4, 5, 'maçon'), P(11, 'Jeanne', 'Durand', 'f', 1910, 1912, 1, 1, 4, 5), P(20, 'Secrète', 'Durand', 'f', 1911, 1990, 1, 3, 4, 5, 'espionne'), P(21, 'Vivien', 'Mazaud', 'm', 1990, null, 3, null, 10, null, 'pilote')];
    const DATA = {people: PEOPLE, places: {1: ['Treignac, 19260, Corrèze, France', 45.54, 1.79], 2: ['Guéret, 23000, Creuse, France', 46.17, 1.87], 3: ['Paris, France', 48.85, 2.35]}, root: 1,
        events: [[4, 1880, 'birth', 1], [4, 1950, 'death', 1], [10, 1908, 'birth', 1], [10, 1929, 'residence', 3], [10, 1970, 'death', 3], [6, 1901, 'birth', 2], [6, 1932, 'residence', 3], [6, 1950, 'residence', 2], [6, 1975, 'death', 3], [20, 1930, 'residence', 3], [21, 2015, 'residence', 3], [2, 1960, 'residence', 3]], couples: [[4, 5, 1907, 1], [6, 7, 1926, 2], [2, 3, 1965, 1]]};
    const asked = []; ext.diagramManquants.loadBase = async () => J(DATA);
    sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}, api: async (action, q) => { asked.push([action, q]); return ({hidden: {living: [1, 2, 21], private: [20]}, l18bwork: {rows: [3, 4, 5, 6, 10].map(pid => ({pid, has: [1, 1, 1, 1, 0, pid === 4 || pid === 6 ? 1 : 0]}))}, p25quality: {rows: [3, 4, 5, 6].map(id => ({ref: 'person:' + id, photo: id === 3 ? '1' : '0'}))}, p4texts: {rows: [{ref: 'person:4', text: 'x'}, {ref: 'act:9', text: 'y'}]}, p25sigs: {rows: [{person: 'Henri DURAND', signed: 'oui'}, {person: 'Rose MAZAUD', signed: 'non'}]}})[q.what] || {}; }};
    const SECRET = /Zoé|Yvon|Vivien|Secrète|espionne|pilote|1980|1938|1990|1911/;
    const from = async (k, key, o = {}) => { heard = NEEDS; const s = J(await R.KINDS[k].app.fill({kind: k, o, rows: []}, key).finally(() => { heard = null; })); assert.equal(s.kind, k); const {rows, lining, o: oo} = s; assert.doesNotMatch(JSON.stringify([rows, lining, oo]), SECRET, `${k}/${key} : un vivant ou une fiche confidentielle`); for (const w of [900, 390]) { const svg = draw(s, w); assert.doesNotMatch(svg, new RegExp(BAD.source + '|Pas encore assez'), `${k}/${key}`); assert.doesNotMatch(svg, SECRET, `${k}/${key} : dans le dessin`); } return s; };
    await t('« Partir des données » : toutes les sources marchent, sans vivant ni fiche confidentielle, en lecture seule', async () => {
        for (const k of KINDS) for (const [key] of R.KINDS[k].app.sources) { if (k === 'etticket' && ['start', 'who'].includes(key)) continue; if (key === 'ex') continue; await from(k, key); }
        assert.ok(asked.every(([a, q]) => a === 'diagram_lot17' && q.share === '1'), 'une seule route, en lecture seule, avec la règle des exports');
    });
    await t('🧾 depuis la base : une vie comptée à la main ; un vivant est refusé', async () => {
        const v = r => Object.fromEntries(r.rows.map(x => [x.what, `${x.value}${x.unit}`])); const s = await from('etticket', 'who', {who: 'Henri Durand, laboureur'}); assert.equal(s.o.who, 'Henri DURAND, Laboureur à Treignac'); assert.equal(s.o.inDate, '14 mars 1880'); assert.equal(s.o.shop, 'CHEZ DURAND');
        assert.deepEqual(v(s), {Enfants: '3n', 'Petits-enfants': '2n', 'Guerres traversées (France)': '2n', 'Avant le mariage': '27y', 'Depuis le mariage': '43y'}); assert.match(draw(s), />70 ANS</); // 1950 − 1880 ; Yvon, Louis et Jeanne (la fiche confidentielle n'est pas comptée)
        const j = await from('etticket', 'who', {who: 'Jean Lacombe'}); assert.equal(v(j)['Dont veuvage'], '35of'); assert.equal(v(j)['Lieux de vie connus'], '2n'); assert.equal((await from('etticket', 'old')).o.who.startsWith('Rose MAZAUD'), true); assert.equal((await from('etticket', 'moves')).o.who.startsWith('Jean LACOMBE'), true);
        await assert.rejects(from('etticket', 'start'), /personne vivante/); await assert.rejects(from('etticket', 'who', {who: 'Yvon Durand'}), /Personne de ce nom/); await assert.rejects(from('etticket', 'who', {who: ''}), /Écris d’abord/);
    });
    await t('🏷 🚉 📒 🗃 📐 depuis la base : les comptes à la main', async () => {
        const e = await from('etetiquette', 'all'); assert.deepEqual(J(e.rows.map(r => [r.what, r.n])), [['Laboureur', '2'], ['Maçon', '2'], ['Couturière', '1'], ['Institutrice', '1']]); assert.deepEqual(J(e.lining.map(r => [r.what, r.n])), [['Corrèze', '6'], ['Creuse', '3']]); assert.equal(e.o.name, 'DURAND'); assert.match(e.o.sub, /1850/);
        const m = await from('etetiquette', 'mother'); assert.deepEqual(J(m.lining.map(r => [r.what, r.n])), [['Creuse', '3']]);
        const b = await from('etpalettes', 'all'); assert.deepEqual(J(b.rows.map(r => [r.year, r.to, r.n, r.after])), [['1929', 'Paris', '1', 'resté'], ['1932', 'Paris', '1', 'revenu']]); assert.equal(b.o.board, 'DÉPARTS DURAND'); assert.equal(b.o.unseen, ''); assert.equal(b.o.c1, 'Trace en');
        const c = await from('etcarnet', 'all'); assert.deepEqual(J(c.rows.map(r => [r.what, r.got, r.total])), [['Écriture', '2', '9'], ['Calcul', '9', '9'], ['Géographie', '9', '9'], ['Travail manuel', '6', '8'], ['Dessin', '1', '4'], ['Récitation', '1', '9']]); assert.equal(c.o.pupil, 'L’arbre DURAND');
        const f = await from('etperforee', 'tree'), H = f.rows.find(r => r.name === 'Henri DURAND'); assert.deepEqual(H, {name: 'Henri DURAND', sex: 'm', side: 'p', born: '1880', month: '3', age: '70', weddings: '1', kids: '3', job: 'terre', sign: 'oui', gone: 'non'}); const JL = f.rows.find(r => r.name === 'Jean LACOMBE'); assert.deepEqual([JL.side, JL.job, JL.gone, JL.sign], ['m', 'pierre', 'loin', '']); assert.equal(f.rows.find(r => r.name === 'Marie LACOMBE').gone, '');
        const n = await from('etnotice', 'start'); assert.deepEqual(J(n.rows.map(r => [r.step, r.a, r.b, r.year])), [['couple', 'Henri', 'Rose', '1907'], ['kids', '3', '1', ''], ['house', 'Treignac', '', ''], ['work', 'laboureur', '', ''], ['leave', 'Louis', 'Paris', '']]); assert.equal(n.o.family, 'Famille DURAND · modèle 1907'); assert.equal(n.o.duration, '54 ans'); assert.equal(n.o.missing, '10, 11, 12, 13, 14, 15, 16, 17, 18, 19');
    });
    await t('une base vide ou sans personne de départ : une phrase claire, jamais une erreur obscure', async () => {
        ext.diagramManquants.loadBase = async () => ({people: [], places: {}, events: [], couples: [], root: 0}); sb.window.LCNDA_APP.state.bootstrap.startPersonId = 0;
        for (const k of KINDS) for (const [key] of R.KINDS[k].app.sources) if (key !== 'ex') await assert.rejects(R.KINDS[k].app.fill({kind: k, o: {who: 'Jean MAZAUD'}, rows: []}, key), e => /[a-zé] .*[.:]/.test(e.message) && !/undefined|null|not a function|Cannot/.test(e.message), `${k}/${key}`);
        ext.diagramManquants.loadBase = async () => J(DATA); sb.window.LCNDA_APP.state.bootstrap.startPersonId = 1;
    });

    await t('les mots des métiers et des lieux', () => {
        assert.equal(LC.jobOf('Laboureur à Treignac'), 'Laboureur'); assert.equal(LC.jobOf('MAÇON, puis entrepreneur'), 'Maçon'); assert.deepEqual(['maçon', 'tailleur de pierre', 'tailleur d’habits', 'maître d’école', 'meunier', 'sabotier', 'maréchal-ferrant', 'Domestique', 'cultivatrice', 'soldat', 'astronome', '', 'sans profession'].map(LC.jobClass), ['pierre', 'pierre', 'fil', 'ecole', 'commerce', 'bois', 'fer', 'maison', 'terre', 'armee', 'autre', '', '']);
        assert.deepEqual(['Treignac, 19260, Corrèze, Limousin, France', 'Treignac, Corrèze, France', 'Paris, France', 'Lyon', ''].map(LC.areaOf), ['Corrèze', 'Corrèze', 'Paris', 'Lyon', '']); assert.deepEqual([1, 2, 3, 4, 7, 9, 12].map(LC.sideOf), ['', 'p', 'm', 'p', 'm', 'p', 'm']);
    });
    await t('« Je veux représenter… » : chaque sorte se retrouve par ses mots', () => {
        const say = {etticket: ['Un ticket de caisse', 'une vie en ticket', 'L’addition d’une vie'], etetiquette: ['De quoi ma famille est faite', 'une étiquette de vêtement', 'la composition de ma famille'], etpalettes: ['Le tableau des départs', 'un panneau de gare', 'des lettres qui basculent', 'le tableau d’affichage de la gare'],
            etcarnet: ['Un carnet de notes', 'le bulletin de notes', 'le bulletin scolaire de mon arbre', 'le bulletin de mon arbre', 'noter mon arbre', 'les notes de mon arbre', 'une note pour l’arbre'], etperforee: ['Des cartes perforées', 'une carte perforée'], etnotice: ['Une notice de montage', 'le mode d’emploi de la famille', 'les pièces manquantes']};
        const none = {people: [], couples: [], events: [], places: {}, root: 0, byId: new Map()}, kindsFor = q => ext.diagramAssistant.suggest(q, none).items.map(x => x.kind);
        for (const [k, L] of Object.entries(say)) L.forEach(q => assert.equal(kindsFor(q)[0], k, q)); KINDS.forEach(k => assert.equal(kindsFor(R.KINDS[k].label)[0], k, 'son propre nom : ' + k)); assert.ok(ext.diagramAssistantWords.filter(w => KINDS.includes(w.kind)).every(w => w.reason && w.first));
        for (const q of ['les notes de musique', 'une carte postale', 'la carte des départs', 'le tableau des ancêtres', 'l’étiquette du bocal', 'les cartes du jeu', 'un billet de train', 'la gare du village', 'les métiers de la famille']) assert.ok(!kindsFor(q).some(k => KINDS.includes(k)), 'ce n’est pas pour nous : ' + q);
    });
    await t('tous les textes ont leur ligne de traduction (7 langues), sans guillemets français ailleurs', () => {
        const dir = path.join(appRoot, 'assets/i18n/src'), known = new Set(), mine = src('assets/i18n/src/diagrammes-etonnants-c.tsv').split('\n').filter(l => l.trim()); assert.equal(mine[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        for (const l of mine.slice(1)) { const c = l.split(' ¦ '); assert.ok(c.length === 8 && c.every(x => x.trim()), 'ligne incomplète : ' + l.slice(0, 80)); const v = s => (s.match(/\{\w+\}/g) || []).sort().join(); c.slice(1).forEach(x => assert.equal(v(x), v(c[0]), 'variables : ' + x)); [1, 3, 5, 6, 7].forEach(i => assert.ok(!c[i].includes('«'), 'guillemets français : ' + c[i])); }
        for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.tsv'))) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { const c = l.split(' ¦ '); if (c.length >= 8) known.add(c[0]); }
        const need = new Set(), add = s => { if (typeof s === 'string' && /[A-Za-zÀ-ÿ]{2}/.test(s)) need.add(s); };
        for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.multiWhy, ...Object.values(K.pieces), ...K.app.sources.map(s => s[1]), K.animParams[0].label].forEach(add); K.grids.forEach(g => { add(g.label); g.cols.forEach(c => { add(c.label); (c.choices || []).forEach(x => add(x[1])); }); }); K.options.forEach(o => { add(o.label); if (o.k !== 'palette') (o.choices || []).forEach(x => add(x[1])); }); }
        ext.diagramAssistantWords.filter(w => KINDS.includes(w.kind)).forEach(w => add(w.reason)); NEEDS.forEach(add); const code = src('assets/js/' + BIG);
        for (const m of code.matchAll(/(?:i18n|word|err|empty|add|row|txt)\(([^;]*)/g)) for (const q of m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) if (/[a-zà-ÿ]{2}/.test(q[1]) && /^[A-ZÀ-Ý{]|\s|’/.test(q[1]) && !/[<=;#]|sans-serif|monospace/.test(q[1])) add(q[1]);
        const found = s => known.has(s) || (/^[a-z]+\|/.test(s) && known.has(s.slice(s.indexOf('|') + 1))) || ['ticket', 'bulletin', 'perfo', 'depart'].some(c => known.has(`${c}|${s}`) && !NEEDS.has(s)); // comme app-i18n.js : « ctx|texte », sinon « texte »
        const miss = [...need].filter(s => !found(s)); assert.deepEqual(miss, [], `${miss.length} textes sans traduction`);
    });
    await t('dans les 7 autres langues : aucun mot coupé, rien hors du cadre, aucun texte sous 9 px (900 et 390 px)', () => {
        const LANG = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'], dir = path.join(appRoot, 'assets/i18n/src'), dict = LANG.map(() => new Map()), before = sb.window.LCNDA_I18N;
        for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.tsv')).sort((a, b) => /etonnants-c/.test(a) - /etonnants-c/.test(b))) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { const c = l.split(' ¦ '); if (c.length >= 8) LANG.forEach((_, i) => dict[i].set(c[0], c[i + 1])); }
        const wrong = []; LANG.forEach((lang, i) => { sb.window.LCNDA_I18N = {lang, t: (s, v) => String((v?.ctx && dict[i].get(`${v.ctx}|${s}`)) || dict[i].get(s) || s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m))};
            for (const k of KINDS) for (const w of [900, 390]) { const s = specOf(k), svg = draw(s, w), h = R.KINDS[k].render(J(s), w - 32, 12).h; assert.doesNotMatch(svg, BAD); if (/<(?:text|tspan)[^>]*>[^<]*…/.test(svg)) wrong.push(`${lang} ${k} ${w} : coupé`); if ([...svg.matchAll(/<(?:text|tspan)[^>]*font-size="([\d.]+)"/g)].some(m => +m[1] < 8.95)) wrong.push(`${lang} ${k} ${w} : trop petit`); for (const [, key, g] of svg.matchAll(/<g data-pc="(colonne:[^"]*)"[^>]*>(.*?)<\/g>/g)) { const c = /<circle cx="([\d.]+)" cy="[\d.]+" r="([\d.]+)"/.exec(g), m = /<text x="([\d.]+)" y="[\d.]+" text-anchor="start" dominant-baseline="middle" font-size="([\d.]+)"[^>]*>(<tspan.*?)<\/text>/.exec(g.slice(g.lastIndexOf('<text'))); if (m) for (const [, word] of m[3].matchAll(/<tspan[^>]*>([^<]*)</g)) if (+m[1] + LC.wd(word, +m[2]) > +c[1] - +c[2]) wrong.push(`${lang} ${k} ${w} : ${key}, « ${word} » sous le trou`); }
                RC.pieces(svg).forEach(p => { if (p.box && (p.box.x < -3 || p.box.y < -3 || p.box.x + p.box.w > w - 29 || p.box.y + p.box.h > h + 3)) wrong.push(`${lang} ${k} ${w} : ${p.key} dépasse`); }); } });
        sb.window.LCNDA_I18N = before; assert.deepEqual(wrong, []);
    });
    console.log(`\n${passed} réussis, ${failed} ratés`); process.exit(failed ? 1 : 0);
})();
