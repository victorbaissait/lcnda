'use strict';
/**
 * 📊 Diagrammes étonnants, lot e (assets/js/heritage-diagram-etonnants-e-def.js, heritage-diagram-etonnants-e.js, lib/diagram_etonnants-e.php) :
 *    feu d'artifice des naissances, système solaire de la famille, hélice des ancêtres, cœur de la famille, lignes de la main, empreinte, radiographie de l'arbre.
 *     node tests/test-diagrammes-etonnants-e.js     (sans navigateur)
 *  1. La déclaration (petit fichier) et l'attente du gros fichier ; 2. chaque exemple à 900 et 390 px, avec tous ses réglages ;
 *  3. des morceaux partout, des clés uniques et stables ; 4. le même dessin à l'octet près, un chiffre changé change le dessin ;
 *  5. vide, une ligne, 200 lignes, textes piégés ; 6. le mouvement (0, ½, 1) ; 7. les calculs vérifiés à la main ;
 *  8. « Partir des données » : ni vivant ni fiche confidentielle ; 9. la lecture de la base (PHP, sans serveur) ; 10. les textes en 7 langues.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), src = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0, failed = 0; const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', (e && e.stack) || e); } };
const DEF = 'heritage-diagram-etonnants-e-def.js', BIG = 'heritage-diagram-etonnants-e.js', TSV = 'diagrammes-etonnants-e.tsv';
const MOTEURS = ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js',
    'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-tard.js', DEF];
/** un bac à sable : les moteurs, puis (big) le gros fichier */
function boite({ big = true, app = null, i18n = null, base = null } = {}) {
    const sb = { window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
        document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
    sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.on = {}; sb.window.addEventListener = (k, f) => { (sb.on[k] ||= []).push(f); }; if (app) sb.window.LCNDA_APP = app; if (i18n) sb.window.LCNDA_I18N = i18n; vm.createContext(sb);
    for (const f of [...MOTEURS, ...(big ? [BIG] : [])]) vm.runInContext(src('assets/js/' + f), sb, { filename: f });
    if (base) sb.window.LCNDA_EXT.diagramManquants.loadBase = async () => J(base);
    return sb;
}
const J = x => JSON.parse(JSON.stringify(x)), KINDS = ['etfeu', 'etsolaire', 'ethelice', 'etcoeur', 'etmain', 'etempreinte', 'etradio'], BAD = /Dessin impossible|NaN|undefined|Infinity/;
const S0 = boite(), ext = S0.window.LCNDA_EXT, R = ext.diagramRender, AS = ext.diagramAssistant;
const exemple = (k, o = {}, x = {}) => { const s = J(R.KINDS[k].sample()); return { kind: k, ...s, ...x, o: { ...(s.o || {}), ...o } }; };
/** le dessin sans les noms de ses dégradés (ils changent avec les réglages, pas le dessin) */
const sansId = s => { [...new Set([...s.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))].forEach((x, i) => { s = s.split(`"${x}"`).join(`"#${i}"`).split(`#${x})`).join(`#${i})`); }); return s; };
const net = s => s.replace(/dgs\d+/g, ''), cles = s => [...s.matchAll(/data-pc="([^"]*)"/g)].map(m => m[1]), texte = s => [...s.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map(m => m[1].replace(/<[^>]+>/g, '')).join('\n');
/** ce qui est dans un morceau (avec ses sous-morceaux) */
const morceau = (svg, k) => { const i = svg.indexOf(`<g data-pc="${k}"`); if (i < 0) return ''; let n = 0; const re = /<g\b|<\/g>/g; re.lastIndex = i; for (let m; (m = re.exec(svg));) { n += m[0] === '</g>' ? -1 : 1; if (!n) return svg.slice(i, re.lastIndex); } return ''; };
/** le dessin seul : sans le titre, la légende et le cadre que l'app ajoute */
const nu = (k, sp, W = 868, fs2 = 12) => R.KINDS[k].render({ ...sp, kind: k }, W, fs2);
/** tout élément visible doit être dans un morceau */
function hors(svg) { const out = []; let d = 0, defs = 0; const pile = []; for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>/g)) { const [, f, n, a, z] = m; if (f) { const p = pile.pop(); if (p?.pc) d--; if (p?.defs) defs--; continue; } const pc = /data-pc=/.test(a), df = n === 'defs' || n === 'clipPath'; if (!z) { pile.push({ pc, defs: df }); if (pc) d++; if (df) defs++; } if (!d && !defs && /^(rect|circle|ellipse|line|polyline|polygon|path|text|image)$/.test(n)) out.push(m[0].slice(0, 90)); } return out; }
const valeurs = o => (o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'range' ? [o.min, o.max] : o.type === 'number' ? [1800, 0] : o.type === 'color' ? ['#3a7f5c'] : ['Texte ajouté']);

/* ── une petite base : la personne de départ et ses parents vivants, une fiche confidentielle, deux homonymes ── */
const P = (id, f, l, g, by, dy, fa, mo, bp, occ) => ({ id, f, l, g, by, dy, bp: bp || null, dp: null, fa: fa || null, mo: mo || null, occ: occ || '' });
const people = [P(1, 'Zoé', 'SECRETVIVANT', 'F', 1991, null, 2, 3, 1), P(2, 'Yves', 'SECRETVIVANT', 'M', 1961, null, 4, 5, 1), P(3, 'Xavière', 'SECRETVIVANT', 'F', 1963, null, 6, 7, 2), P(30, 'Wilfrid', 'SECRETVIVANT', 'M', 1993, null, 2, 3, 1),
    P(4, 'Paul', 'MAZAUD', 'M', 1925, 1999, 8, 9, 1, 'Menuisier'), P(5, 'Rose', 'LACOMBE', 'F', 1930, 2010, 10, 11, 2), P(6, 'Henri', 'DURAND', 'M', 1928, 1990, 12, 13, 3), P(7, 'Jeanne', 'VALOMBRE', 'F', 1931, 2005, null, null, 3),
    P(8, 'Jean', 'MAZAUD', 'M', 1890, 1916, 16, 17, 1, 'Cultivateur'), P(9, 'Louise', 'DURAND', 'F', 1893, 1970, null, null, 2), P(10, 'Cachou', 'CONFIDENTIEL', 'M', 1895, 1967, null, null, 2), P(11, 'Marie', 'LACOMBE', 'F', 1897, 1981, null, null, 2),
    P(12, 'Léon', 'DURAND', 'M', 1899, 1944, null, null, 3), P(13, 'Anne', 'VALOMBRE', 'F', 1901, 1988, null, null, 3), P(16, 'Jean', 'MAZAUD', 'M', 1860, 1931, null, null, 1), P(17, 'Catherine', 'LACOMBE', 'F', 1864, 1902, null, null, 1),
    P(20, 'Émile', 'MAZAUD', 'M', 1927, 1927, 8, 9, 1), P(21, 'Claire', 'MAZAUD', 'F', 1914, 1996, 8, 9, 1)];
const events = []; people.forEach(p => { if (p.by) events.push([p.id, p.by, 'birth', p.bp]); if (p.dy) events.push([p.id, p.dy, 'death', 2]); }); events.push([8, 1912, 'marriage', 2], [8, 1914, 'residence', 3], [4, 1950, 'residence', 2]);
const BASE = { people, places: { 1: ['Naves, Corrèze', 45.31, 1.77], 2: ['Tulle, Corrèze', 45.27, 1.77], 3: ['Uzerche, Corrèze', 45.42, 1.56] }, events, couples: [[8, 9, 1912, 2], [4, 5, 1950, 1], [6, 7, 1955, 3], [2, 3, 1989, 1], [16, 17, 1888, 1], [10, 11, 1926, 2]], root: 1 };
const appels = [], API = async (a, q) => { appels.push([a, q]); if (a !== 'diagram_lot17') throw new Error('route inconnue : ' + a);
    if (q.what === 'hidden') return { living: [1, 2, 3, 30], private: [10] }; if (q.what === 'etefaits') return { facts: people.filter(p => ![1, 2, 3, 30, 10].includes(p.id)).map(p => [p.id, events.filter(e => e[0] === p.id).length, p.id % 5, p.id === 8 ? 1 : 0]), breaks: [[8, 'Naissance', '1890', '1892'], [17, 'Décès', 'Naves', 'Tulle'], [21, 'Naissance', '1914', '1915']] };
    if (q.what === 'careers') return { rows: q.root === '8' ? [{ who: 'Jean MAZAUD', gen: 0, year: 1910, job: 'Scieur de long' }, { who: 'Jean MAZAUD', gen: 0, year: 1914, job: 'Soldat' }] : [] }; throw new Error('inconnu : ' + q.what); };
const SECRET = /SECRETVIVANT|Zoé|Yves|Xavière|Wilfrid|Cachou|CONFIDENTIEL|1991|1961|1963|1993|1895|1967|1989|1926/;

(async () => {
    /* ── 1. la déclaration ── */
    await t('le petit fichier : sept sortes, avec nom, aide, tableaux, réglages, exemple, « Partir des données » et morceaux nommés', () => {
        assert.ok(fs.statSync(path.join(root, 'assets/js', DEF)).size <= 45 * 1024, 'petit fichier ≤ 45 Ko'); assert.deepEqual(J(ext.diagramTard.kinds()), KINDS);
        const noms = Object.entries(R.KINDS).filter(([k]) => !KINDS.includes(k)).map(([, K]) => K.label), groupes = new Set(fs.readdirSync(path.join(root, 'assets/js')).filter(f => /\.js$/.test(f) && !/etonnants|cartes-mots/.test(f)).flatMap(f => [...src('assets/js/' + f).matchAll(/group: '([^']+)'/g)].map(m => m[1])));
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K.icon && K.label && K.group, k); assert.ok(K.help.length > 90 && K.help.length < 460, `${k} : aide ${K.help.length}`); assert.ok(groupes.has(K.group), `${k} : le groupe ${K.group} existe déjà`); assert.ok(!noms.includes(K.label), k + ' : nom déjà pris');
            assert.ok(K.grids.length && K.grids.every(g => g.key && g.label && g.cols.length)); assert.ok(K.options.length >= 12, `${k} : ${K.options.length} réglages`); assert.equal(K.options.filter(o => o.k === 'adv').length, 1, k + ' : réglages avancés'); assert.equal(new Set(K.options.map(o => o.k)).size, K.options.length, k + ' : réglage en double');
            assert.equal(K.multi, false); assert.ok(K.multiWhy); assert.ok(K.app.sources.length >= 3 && K.app.sources.at(-1)[0] === 'ex'); assert.ok(Object.keys(K.pieces).length >= 8 && K.pieces.fond, k + ' : morceaux'); assert.ok(K.time || K.animParams?.some(p => p.key === 'avance' && p.default === 1), k + ' : mouvement'); assert.ok(!/fiche n°|Personne #/.test(JSON.stringify(K.sample())));
            const caps = [...new Set([...JSON.stringify(K.sample()).matchAll(/(?<![A-ZÀ-Ý])[A-ZÀ-Ý]{4,}(?![A-ZÀ-Ý])/gu)].map(m => m[0]))].filter(w => !/^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/.test(w)); assert.deepEqual(caps, [], k + ' : noms inventés seulement');
            const adv = K.options.findIndex(o => o.k === 'adv'); K.options.forEach((o, i) => { if (i > adv) { assert.equal(o.when({ o: {} }), false, `${k}/${o.k} : caché au départ`); } else assert.ok(!o.when || o.when({ o: {} }) !== undefined); }); }
    });
    await t('sans le gros fichier : « Chargement du dessin… », le groupe demandé une fois, puis le dessin arrive', async () => {
        const s = boite({ big: false }), E = s.window.LCNDA_EXT, dem = []; s.window.LCNDA_LAZY = { load: async g => { dem.push(g); vm.runInContext(src('assets/js/' + BIG), s); return true; } };
        const sp = { kind: 'etradio', ...J(E.diagramRender.KINDS.etradio.sample()) }, a = E.diagramRender.svg(sp, 700); assert.match(a, /Chargement du dessin…/); assert.match(a, /data-geo-wait=/); await new Promise(r => setTimeout(r, 30)); assert.ok(dem.includes('etonnants-e')); assert.equal(await E.diagramTard.ready(sp), true);
        assert.match(E.diagramRender.svg(sp, 700), /data-pc="os:2"/);
        s.window.LCNDA_EXT.animeConstruit = { BUILD: { butterfly: 10 } }; (s.on.DOMContentLoaded || []).forEach(f => f()); assert.deepEqual(Object.keys(s.window.LCNDA_EXT.animeConstruit.BUILD), ['butterfly', 'etsolaire', 'ethelice', 'etmain', 'etempreinte', 'etradio'], 'la barre ▶ joue ce qui avance sans années');
    });

    /* ── 2 et 3. les exemples, les réglages, les morceaux ── */
    const poids = [];
    await t('chaque exemple à 900 et 390 px, avec chacun de ses réglages : pas de NaN, tout est dans un morceau, clés uniques, textes ≥ 9 px', () => {
        let n = 0; const voit = (k, W, sp, quoi) => { const v = R.svg(sp, W), l = `${k} ${W} ${quoi}`; n++; assert.doesNotMatch(v, BAD, l); const r = nu(k, sp, W - 32, W < 560 ? 11 : 12); assert.deepEqual(hors(r.svg), [], l + ' : hors morceau'); const c = cles(r.svg); assert.deepEqual(c.filter((x, i) => c.indexOf(x) !== i), [], l + ' : clé en double'); const ids = [...r.svg.matchAll(/\sid="([^"]*)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, l + ' : id en double');
            const roles = c.map(x => x.split(':')[0]).filter(x => !R.KINDS[k].pieces[x]); assert.deepEqual(roles, [], l + ' : rôle sans nom'); assert.ok(Number.isFinite(r.h) && r.h > 80 && r.h < 2400, l + ' : hauteur ' + r.h); assert.doesNotMatch(r.svg, /<(filter|mask|foreignObject|use|symbol|style|image|script)\b| class="| style="|rgba?\(|currentColor/, l);
            for (const m of r.svg.matchAll(/font-size="([\d.]+)"/g)) assert.ok(+m[1] >= 8.95, `${l} : texte de ${m[1]} px`); return v; };
        for (const k of KINDS) for (const W of [900, 390]) { const sp = exemple(k), v = voit(k, W, sp, 'exemple'); assert.ok(v.length <= 250 * 1024, `${k} : ${v.length} octets`); poids.push(`${k} ${W} : ${Math.round(v.length / 1024)} Ko`);
            for (const o of R.KINDS[k].options) for (const x of valeurs(o)) voit(k, W, exemple(k, { adv: true, [o.k]: x }), `${o.k}=${x}`); }
        console.log(`  (${n} dessins ; ${poids.join(', ')})`);
    });
    await t('un réglage touché change le dessin (chacun)', () => {
        const inertes = []; for (const k of KINDS) { const a = net(R.svg(exemple(k, { adv: true }), 900)); for (const o of R.KINDS[k].options) { if (['adv', 'who', 'mes'].includes(o.k)) continue; const avant = { bygp: true, branches: true, counter: true }, base = { adv: true, ...(/^g[0-3]$/.test(o.k) ? { bygp: true } : {}), ...(k === 'etcoeur' && /^box|glare$/.test(o.k) ? { support: '' } : {}) }, ref = net(R.svg(exemple(k, base), 900)); void avant; void a;
            if (!valeurs(o).some(x => net(R.svg(exemple(k, { ...base, [o.k]: x }), 900)) !== ref)) inertes.push(`${k}/${o.k}`); } } assert.deepEqual(inertes, []); });
    await t('les clés viennent des données : les lignes mélangées donnent les mêmes morceaux, avec les mêmes noms', () => {
        for (const k of KINDS) { const sp = exemple(k, k === 'etsolaire' ? { center: 'Louise MAZAUD' } : {}), mel = J(sp); mel.rows.reverse(); const v = x => [...nu(k, x).svg.matchAll(/data-pc="([^"]*)" data-pn="([^"]*)"/g)].map(m => m[1] + '=' + m[2]).filter(x2 => !/^nom:/.test(x2)).sort(); assert.deepEqual(v(mel), v(sp), k); }
    });

    /* ── 4. déterministe, et sensible aux chiffres ── */
    await t('même diagramme → même dessin à l’octet près (aussi dans un autre bac à sable) ; un chiffre changé change le dessin', () => {
        const R2 = boite().window.LCNDA_EXT.diagramRender; for (const k of KINDS) { const a = net(R.svg(exemple(k), 900)); assert.equal(net(R.svg(exemple(k), 900)), a, k); assert.equal(net(R2.svg(exemple(k), 900)), a, k + ' ailleurs'); }
        const chg = (k, g, i, c, v) => { const sp = exemple(k), a = sansId(nu(k, sp).svg); sp[g][i][c] = v; assert.notEqual(sansId(nu(k, sp).svg), a, `${k} ${g}.${c}`); };
        chg('etfeu', 'rows', 0, 'age', '12'); chg('etfeu', 'rows', 3, 'year', '1799'); chg('etsolaire', 'rows', 1, 'n', '2'); chg('ethelice', 'rows', 5, 'name', ''); chg('etcoeur', 'rows', 4, 'death', '1822'); chg('etmain', 'rows', 0, 'year', '1899'); chg('etempreinte', 'rows', 9, 'name', ''); chg('etradio', 'rows', 2, 'src', '0'); chg('etradio', 'breaks', 1, 'fixed', 'oui');
    });

    /* ── 5. vide, une ligne, 200 lignes, textes piégés ── */
    await t('vide : une phrase avec ce qu’il faut ; une ligne, lignes abîmées, réglages absurdes : jamais d’erreur', () => {
        for (const k of KINDS) for (const W of [900, 390]) { assert.match(R.svg({ kind: k }, W), /Pas encore assez de données pour/, k); const G = R.KINDS[k].grids, s = exemple(k);
            for (const sp of [{ kind: k, o: {} }, { ...s, rows: s.rows.slice(0, 1) }, { kind: k, rows: [null, 'x', 4, [], {}], branches: 'x', breaks: 7, o: null }, { kind: k, ...Object.fromEntries(G.map(g => [g.key, [0, 1, 2].map(i => Object.fromEntries(g.cols.map(c => [c.k, ['zzz', '-1e12', '31/02/1850'][i]])))])) },
                { ...s, o: Object.fromEntries(R.KINDS[k].options.map((o, i) => [o.k, ['x', -1e9, 1e9, null, {}][i % 5]])) }]) assert.doesNotMatch(R.svg(sp, W), BAD, `${k} ${W} ${JSON.stringify(sp).slice(0, 100)}`); }
    });
    await t('200 lignes : ni défaut, ni lenteur, ni dessin trop lourd', () => {
        const N = Array.from({ length: 200 }, (_, i) => ({ name: `Personne${i} MAZAUD`, year: String(1650 + i), age: String(i % 95), branch: 'B' + i % 7, sex: i % 2 ? 'f' : 'm', fa: i ? `Personne${(i - 1) >> 1} MAZAUD` : '', mo: '', spouse: '', n: String(i % 30), kids: '2', photo: i % 3 ? '' : '1', sosa: String(i + 2), dates: '1700–1760', birth: String(1650 + i), death: String(1700 + i), line: ['vie', 'mariage', 'enfant', 'metier', 'voyage'][i % 5], text: 'Texte ' + i, src: String(i % 9) }));
        for (const k of KINDS) for (const W of [900, 390]) { const t0 = process.cpuUsage(), v = R.svg({ kind: k, rows: N, breaks: N.slice(0, 40).map((r, i) => ({ sosa: String(i + 2), text: 'né ici ou là ' + i, fixed: i % 2 ? 'oui' : '' })), o: { gens: 6, deg: 6, birth: '1650', death: '1740', names: 'tous' } }, W), ms = process.cpuUsage(t0); assert.doesNotMatch(v, BAD, k); assert.ok(v.length < 900 * 1024, `${k} : ${v.length}`); assert.ok((ms.user + ms.system) / 1000 < 2500, `${k} : ${(ms.user + ms.system) / 1000} ms`); }
    });
    await t('textes et couleurs piégés : échappés partout', () => {
        const X = '<img src=x onerror="window.__xss=1">\'"&'; for (const k of KINDS) { const K = R.KINDS[k], G = Object.fromEntries(K.grids.map(g => [g.key, [0, 1, 2, 3].map(i => Object.fromEntries(g.cols.map(c => [c.k, c.type === 'number' ? String(i + 2) : c.type === 'color' ? '"><script>' : c.choices ? c.choices[i % c.choices.length][0] : /^(year|birth|death)$/.test(c.k) ? String(1800 + i * 9) : X + i])))]));
            const o = Object.fromEntries(K.options.filter(x => !x.choices).map(x => [x.k, x.type === 'color' ? 'url(javascript:x)' : x.type === 'number' || x.type === 'range' ? '' : x.type === 'check' ? true : X])); for (const W of [900, 390]) assert.doesNotMatch(R.svg({ kind: k, ...G, o: { ...o, birth: '1800', death: '1870', title: X } }, W), /<img|<script|onerror="|javascript:|"window/, k); }
    });

    /* ── 6. le mouvement ── */
    await t('le mouvement : à 1 (ou la dernière année) le dessin complet, avant un autre ; chaque instant se calcule seul', () => {
        for (const k of ['etsolaire', 'ethelice', 'etmain', 'etempreinte', 'etradio']) for (const W of [868, 358]) { const f = v => sansId(nu(k, exemple(k, v === null ? {} : { avance: v }), W).svg); const z = f(null); assert.equal(f(1), z, k + ' : 1 = le dessin complet'); const a = f(.5), b = f(.25); assert.notEqual(a, z, k); assert.notEqual(a, b, k); f(.9); assert.equal(f(.5), a, k + ' : sans l’image d’avant'); assert.doesNotMatch(f(0), BAD, k); assert.ok(cles(f(0)).includes('fond'), k); }
        for (const k of ['etfeu', 'etcoeur']) { const T = R.KINDS[k].time, sp = exemple(k), [a, b] = T.range(sp); assert.ok(a < b && a > 1600 && b < 2030, `${k} ${a}–${b}`); const f = y => sansId(nu(k, T.at(J(sp), y)).svg); assert.equal(f(b), sansId(nu(k, sp).svg), k + ' : la dernière année = le dessin complet'); assert.notEqual(f(Math.round((a + b) / 2)), f(b)); assert.doesNotMatch(f(a), BAD); }
        const n = v => cles(nu('etempreinte', exemple('etempreinte', { avance: v })).svg).filter(c => c.startsWith('crete:')).length; assert.ok(n(.2) < n(.6) && n(.6) < n(1), 'les crêtes poussent depuis le centre');
        assert.ok(!cles(nu('etradio', exemple('etradio')).svg).includes('vivant') && cles(nu('etradio', exemple('etradio', { avance: .5 })).svg).includes('vivant'), 'l’arbre vivant avant les rayons X');
    });

    /* ── 7. les calculs, vérifiés à la main ── */
    await t('feu d’artifice : une fusée par naissance passée, le compteur, la taille suit les années vécues', () => {
        const sp = { kind: 'etfeu', rows: [['A MAZAUD', 1800, 80], ['B MAZAUD', 1810, 5], ['C DURAND', 1820, 40], ['D DURAND', 1850, '']].map(([name, year, age]) => ({ name, year: String(year), age: String(age), branch: name.split(' ')[1] })), o: {} };
        const n = y => { const v = nu('etfeu', { ...sp, o: { at: y } }).svg; return [cles(v).filter(c => c.startsWith('fusee:')).length, texte(morceau(v, 'compteur')).replace(/\n/g, ' ')]; }; assert.equal(n(1850)[0], 4); assert.equal(n(1815)[0], 2); assert.match(n(1815)[1], /1815.*2 naissances/); assert.match(n(1850)[1], /1850.*4 naissances/); const l = nu('etfeu', sp).legend.map(x => x.label); assert.deepEqual(J(l).sort(), ['DURAND', 'MAZAUD']);
        const bt = k => +morceau(nu('etfeu', sp).svg, k).match(/<circle[^>]* r="([\d.]+)"/)[1]; assert.ok(bt('fusee:a-mazaud-1800') > bt('fusee:c-durand-1820') && bt('fusee:c-durand-1820') > bt('fusee:b-mazaud-1810'), '80 ans > 40 ans > 5 ans');
    });
    await t('système solaire : le degré de chacun (père 1, frère et grand-père 2, oncle 3, cousin 4), et le centre qui change', () => {
        const r = (name, fa, mo = '', spouse = '') => ({ name, sex: 'm', fa, mo, spouse, n: '3' }), rows = [r('Moi MAZAUD', 'Père MAZAUD', '', 'Rose DURAND'), r('Père MAZAUD', 'Papi MAZAUD'), r('Papi MAZAUD', ''), r('Frère MAZAUD', 'Père MAZAUD'), r('Oncle MAZAUD', 'Papi MAZAUD'), r('Cousin MAZAUD', 'Oncle MAZAUD'), r('Fils MAZAUD', 'Moi MAZAUD'), r('Rose DURAND', '')];
        const vus = o => cles(nu('etsolaire', { rows, o }).svg).filter(c => /^(planete|conjoint):/.test(c)).sort(); assert.deepEqual(vus({ deg: 1 }), ['conjoint:rose-durand', 'planete:fils-mazaud', 'planete:pere-mazaud']); assert.deepEqual(vus({ deg: 2 }).length, 5); assert.ok(!vus({ deg: 2 }).includes('planete:oncle-mazaud') && vus({ deg: 3 }).includes('planete:oncle-mazaud')); assert.ok(!vus({ deg: 3 }).includes('planete:cousin-mazaud') && vus({ deg: 4 }).includes('planete:cousin-mazaud'));
        const v = nu('etsolaire', { rows, o: { deg: 4, center: 'cousin mazaud' } }).svg; assert.match(morceau(v, 'soleil'), /Cousin MAZAUD/); assert.match(morceau(v, 'planete:oncle-mazaud'), /père/); assert.match(morceau(nu('etsolaire', { rows, o: { deg: 4 } }).svg, 'planete:cousin-mazaud'), /cousin/i);
    });
    await t('hélice : 3 couples possibles sur 2 générations ; un barreau cassé où il manque quelqu’un', () => {
        const v = nu('ethelice', { rows: [2, 3, 4].map(s => ({ sosa: String(s), name: `N${s} MAZAUD`, dates: '' })), o: { gens: 2 } }), c = cles(v.svg); assert.match(texte(v.svg), /1 couples? complets? sur 3/); assert.deepEqual(c.filter(x => /^(pere|mere):/.test(x)).sort(), ['mere:3', 'pere:2', 'pere:4']); assert.deepEqual(c.filter(x => x.startsWith('manque:')).sort(), ['manque:5', 'manque:6', 'manque:7']); assert.deepEqual(c.filter(x => x.startsWith('alliance:')), ['alliance:1']); assert.equal(c.filter(x => x.startsWith('barreau:')).length, 3); assert.match(v.desc, /pas une analyse ADN/);
    });
    await t('cœur : naissances, décès et vivants à une année ; le plus long calme ; sans année de décès, on ne dit pas « en vie »', () => {
        const rows = [['A', 1800, 1850], ['B', 1810, 1862], ['C', 1870, '']].map(([name, birth, death]) => ({ name, birth: String(birth), death: String(death), branch: '' })), v = y => { const s = nu('etcoeur', { rows, o: y ? { at: y } : {} }); return [s, ['naissances', 'deces', 'vivants', 'vie'].map(() => '')]; };
        const T = y => texte(v(y)[0].svg).replace(/\n/g, ' '); const lit = (y, mot) => { const s = v(y)[0].svg, k = cles(s).filter(c => /^chiffre:[^:]+$/.test(c)).find(c => new RegExp(mot, 'i').test(texte(morceau(s, c)))); return +texte(morceau(s, k + ':nombre')).replace(/\D/g, ''); };
        assert.deepEqual([lit(1820, 'naissance'), lit(1820, 'décès'), lit(1820, 'en vie')], [2, 0, 2]); assert.deepEqual([lit(1855, 'naissance'), lit(1855, 'décès'), lit(1855, 'en vie')], [2, 1, 1]); assert.equal(lit(1870, 'en vie'), 0, 'C n’a pas d’année de décès : pas comptée'); assert.match(T(0), /39 ans de calme/, 'de 1811 à 1849 : 39 années sans naissance ni décès'); assert.match(JSON.stringify(v(0)[0]), /1 personne|sans année de décès/);
    });
    await t('lignes de la main : l’âge, une boule par mariage et par métier, l’année posée à sa place sur la ligne de vie', () => {
        const s = nu('etmain', exemple('etmain')), pt2 = k => { const m = morceau(s.svg, k).match(/<circle cx="([\d.]+)" cy="([\d.]+)"/); return [+m[1], +m[2]]; }; assert.match(texte(s.svg), /83 ans, de 1861 à 1944/); assert.match(s.desc, /83 ans, 1 mariages, 5 enfants, 3 métiers, 3 lieux/); assert.equal(cles(s.svg).filter(c => c.startsWith('enfant:')).length, 5);
        const y = ['date:1861', 'date:1884', 'date:1914', 'date:1944'].map(k => pt2(k)[1]); assert.ok(y[0] < y[1] && y[1] < y[2] && y[2] < y[3], 'les années descendent'); const court = nu('etmain', exemple('etmain', { death: '1890' })).svg, m = morceau(court, 'date:1890').match(/cy="([\d.]+)"/); assert.ok(+m[1] < y[2], 'une vie de 29 ans s’arrête plus haut'); assert.ok(!cles(court).includes('date:1914'), 'rien après le décès');
        const g = nu('etmain', exemple('etmain')).svg, d = nu('etmain', exemple('etmain', { side: 'droite' })).svg, x = v => +morceau(v, 'date:1861').match(/cx="([\d.]+)"/)[1]; assert.ok(Math.abs(x(g) + x(d) - 868) < 1, 'la main droite est l’image de la gauche dans un miroir');
        const inc = (rows, r = nu('etmain', { rows, o: { name: 'Paul MAZAUD', birth: '1900' } })) => texte(r.svg).replace(/\s+/g, ' '); assert.match(inc([]), /Année de naissance : 1900/); assert.match(inc([{ line: 'metier', year: '1930', text: 'maçon' }]), /né en 1900, encore là en 1930/, 'pas de décès inventé'); assert.doesNotMatch(inc([]), /\d ans, de/);
    });
    await t('empreinte : un ancêtre inconnu laisse un blanc, le compte est juste, le même arbre a le même numéro', () => {
        const rows = [2, 3, 4, 5, 6].map(s => ({ sosa: String(s), name: `N${s} MAZAUD` })), f = (r, o = {}) => nu('etempreinte', { rows: r, o: { name: 'MAZAUD', gens: 3, ...o } }), nr = s => texte(s.svg).match(/n° ([\d-]+)/)[1], a = f(rows); assert.match(texte(a.svg), /5 ancêtres connus sur 14/); assert.match(texte(a.svg), /9 blancs/); assert.deepEqual(cles(a.svg).filter(c => c.startsWith('crete:')).sort(), ['crete:1', 'crete:2', 'crete:3', 'crete:4', 'crete:5', 'crete:6']);
        assert.equal(nr(f(J(rows).reverse())), nr(a), 'l’ordre des lignes ne compte pas'); assert.equal(nr(f(rows, { motif: 'arche', ink: '#ff0000' })), nr(a), 'ni la couleur ni le motif'); assert.notEqual(nr(f([...rows, { sosa: '7', name: 'N7 MAZAUD' }])), nr(a), 'un ancêtre de plus la change'); assert.notEqual(nr(f(rows, { name: 'DURAND' })), nr(a));
        const tous = f(Array.from({ length: 14 }, (_, i) => ({ sosa: String(i + 2), name: 'X' + i }))); assert.match(texte(tous.svg), /Aucun blanc/); const cx = s => { const xs = [...morceau(a.svg, 'crete:' + s).matchAll(/M(-?[\d.]+) /g)].map(m => +m[1]); return xs.reduce((p, q) => p + q, 0) / xs.length; }; assert.ok(cx(2) < cx(3), 'le père à gauche, la mère à droite');
    });
    await t('radiographie : plus de sources = os plus blanc ; une fracture = deux morceaux d’os ; réparée = une plaque ; un inconnu = en pointillés', () => {
        const rows = [[2, 0], [3, 2], [4, 9], [5, ''], [6, 1]].map(([s, q]) => ({ sosa: String(s), name: `N${s} MAZAUD`, src: String(q) })), f = b => nu('etradio', { rows, breaks: b, o: { gens: 2, contrast: 100 } }).svg, op = (v, s) => +morceau(v, 'os:' + s).match(/<g opacity="([\d.]+)"/)[1], v = f([]);
        assert.ok(op(v, 2) < op(v, 6) && op(v, 6) < op(v, 3) && op(v, 3) < op(v, 4), '0 < 1 < 2 < 9 sources'); assert.ok(Math.abs(op(v, 6) - (.2 + .8 * (1 - Math.exp(-1 / 2.6)))) < .011); assert.ok(cles(v).includes('manque:7') && !cles(v).some(c => c.startsWith('fracture'))); assert.match(morceau(v, 'os:2'), /aucune source/); assert.doesNotMatch(morceau(v, 'os:5'), /source/, 'nombre inconnu : rien n’est dit');
        const formes = x => (morceau(x, 'os:4').match(/<path d="[^"]*Z"/g) || []).length, casse = f([{ sosa: '4', text: 'né en 1800 ou 1802', fixed: '' }]), rep = f([{ sosa: '4', text: 'né en 1800 ou 1802', fixed: 'oui' }]); assert.equal(formes(v), 1); assert.equal(formes(casse), 2); assert.equal(formes(rep), 1); assert.match(morceau(rep, 'os:4'), /<rect/, 'la plaque'); assert.match(texte(casse), /N4 MAZAUD : né en 1800 ou 1802/); assert.match(texte(rep), /Réparée/); assert.ok(!cles(f([{ sosa: '7', text: 'x', fixed: '' }])).some(c => c.startsWith('fracture')), 'pas de fracture sur un os absent');
    });

    /* ── 8. « Partir des données » ── */
    const S3 = boite({ base: BASE, app: { api: API, state: { bootstrap: { startPersonId: 1 } } } }), R3 = S3.window.LCNDA_EXT.diagramRender, part = async (k, key, o = {}) => J(await R3.KINDS[k].app.fill({ kind: k, rows: [], o }, key));
    await t('chaque source remplit les tableaux ou explique ; un vivant n’est ni nommé ni daté, une fiche confidentielle n’est jamais prise', async () => {
        let n = 0; for (const k of KINDS) for (const [key] of R3.KINDS[k].app.sources) { if (key === 'ex') continue; let sp; try { sp = await part(k, key, key === 'who' ? { who: 'Paul Mazaud' } : {}); } catch (e) { assert.ok(/^[A-ZÀ-Ý].*\.$/.test(e.message) && !/undefined|null/.test(e.message), `${k} ${key} : ${e.message}`); continue; } n++; const s = JSON.stringify(sp); assert.doesNotMatch(s, SECRET, `${k} ${key} : ${(s.match(new RegExp('.{50}(' + SECRET.source + ').{30}')) || [''])[0]}`); assert.ok(sp.rows.length, `${k} ${key}`); assert.ok(sp.o.title); for (const W of [900, 390]) { const v = R3.svg(sp, W); assert.doesNotMatch(v, BAD, `${k} ${key}`); assert.doesNotMatch(v, SECRET, `${k} ${key} : dans le dessin`); assert.doesNotMatch(v, /Pas encore assez/, `${k} ${key}`); } }
        assert.ok(n >= 21, `${n} départs remplis`); assert.ok(appels.every(([a, q]) => a === 'diagram_lot17' && q.share === '1'), 'seulement des lectures, avec la règle du partage'); await assert.rejects(() => part('etmain', 'who', { who: 'Zoé' }), /Aucune personne décédée/); await assert.rejects(() => part('etsolaire', 'who', { who: 'Cachou' }), /Aucune personne décédée/);
    });
    await t('les nombres pris dans la base sont justes', async () => {
        const f = await part('etfeu', 'all'); assert.equal(f.rows.length, 13, '18 fiches − 4 vivants − 1 confidentielle'); assert.equal(f.rows.find(r => r.name === 'Claire MAZAUD').age, '82');
        const h = await part('ethelice', 'fa'); assert.deepEqual(h.rows.map(r => r.sosa), ['2', '3', '4', '5', '7', '8', '9'], 'le Sosa 6 du côté père est confidentiel : laissé vide'); const m = await part('etmain', 'who', { who: 'Jean Mazaud 1890' }); assert.equal(m.o.name, 'Jean MAZAUD'); assert.equal(m.o.birth, '1890', 'l’année départage deux homonymes'); assert.deepEqual(m.rows.filter(r => r.line === 'metier').map(r => r.text), ['Scieur de long', 'Soldat']); assert.deepEqual(m.rows.filter(r => r.line === 'enfant').map(r => r.text), ['Claire', 'Paul', 'Émile']); assert.equal(m.rows.find(r => r.line === 'mariage').year, '1912');
        const x = await part('etradio', 'tree'); assert.deepEqual(x.breaks.map(b => [b.sosa, b.text]), [['8', 'Naissance : 1890 ou 1892'], ['17', 'Décès : Naves ou Tulle']], 'seulement ses ancêtres'); assert.equal(x.rows.find(r => r.sosa === '2').src, '', 'un vivant : pas de nombre de sources'); assert.equal(x.rows.find(r => r.sosa === '4').src, '4');
        const s = await part('etsolaire', 'root'); assert.ok(s.rows.some(r => r.name === 'Jean MAZAUD (1860)') && s.rows.some(r => r.name === 'Jean MAZAUD (1890)'), 'deux homonymes restent deux personnes'); assert.equal(s.rows.find(r => r.name === 'Jean MAZAUD (1890)').photo, '1');
        const sans = boite({ base: BASE, app: { api: async (a, q) => { if (q.what === 'etefaits') throw new Error('panne'); return API(a, q); }, state: { bootstrap: { startPersonId: 1 } } } }), y = J(await sans.window.LCNDA_EXT.diagramRender.KINDS.etradio.app.fill({ kind: 'etradio', rows: [], o: {} }, 'tree')); assert.ok(y.rows.length && y.rows.every(r => r.src === '') && !y.breaks.length, 'sans réponse du serveur, rien n’est inventé');
    });

    /* ── 9. la lecture de la base ── */
    await t('lib/diagram_etonnants-e.php : lecture seule ; événements, sources, photos et contradictions ; ni vivant, ni fiche confidentielle', () => {
        const code = src('lib/diagram_etonnants-e.php'); assert.doesNotMatch(code, /\b(INSERT|UPDATE|DELETE|REPLACE|ALTER|DROP|CREATE)\b|file_put_contents|curl_|https?:\/\//); assert.match(src('lib/diagram_lot17.php'), /'etefaits'[\s\S]{0,300}diagram_etonnants-e\.php/);
        if (spawnSync('php', ['-v']).status !== 0) { console.log('  (php absent : la base n’est pas essayée)'); return; }
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ete-')); try {
            const php = String.raw`error_reporting(E_ALL); set_error_handler(function($n,$m,$f,$l){ throw new ErrorException($m,0,$n,$f,$l); }); chdir(getenv('RACINE')); require 'lib/paths.php'; (new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); require 'lib/bootstrap.php'; $p = db();
$P = $p->prepare('INSERT INTO persons (id, first_name, last_name, is_living, is_private) VALUES (?,?,?,?,?)'); foreach ([[1,'Jean','MAZAUD',0,0],[2,'Louise','DURAND',0,0],[3,'Zoe','VIVANTE',1,0],[4,'Cachou','CONFIDENTIEL',0,1]] as $r) { $P->execute($r); }
$p->exec('INSERT INTO families (id, partner1_id, partner2_id) VALUES (1,1,2)'); $ty = []; foreach ($p->query('SELECT id, gedcom_tag FROM event_types') as $r) { $ty[$r['gedcom_tag']] ??= $r['id']; } foreach (['BIRT'=>'birth','DEAT'=>'death','MARR'=>'marriage'] as $g=>$s) { if (!isset($ty[$g])) { throw new RuntimeException('type '.$g); } }
$E = $p->prepare('INSERT INTO events (person_id, family_id, event_type_id, date_text, year) VALUES (?,?,?,?,?)'); foreach ([[1,null,'BIRT','1820',1820],[1,null,'BIRT','1822',1822],[1,null,'DEAT','1890',1890],[2,null,'BIRT','1825',1825],[2,null,'BIRT','1825',1825],[3,null,'BIRT','1980',1980],[3,null,'BIRT','1981',1981],[4,null,'BIRT','1830',1830],[4,null,'BIRT','1833',1833]] as $r) { $r[2] = $ty[$r[2]]; $E->execute($r); } $E->execute([null,1,$ty['MARR'],'1845',1845]);
require_once APP_ROOT.'/lib/diagram_lot17.php'; $avant = md5_file(DATA_DIR.'/genealogy.sqlite'); $r = diagram_lot17_data($p, ['what'=>'etefaits','share'=>'1']); echo "\n@@".json_encode(['r'=>$r,'meme'=>$avant === md5_file(DATA_DIR.'/genealogy.sqlite')]);`;
            const r = spawnSync('php', ['-r', php], { env: { ...process.env, RACINE: root, GENEALOGY_DATA_DIR: dir, GENEALOGY_SKIP_REFERENCE: '1' }, encoding: 'utf8', timeout: 90000 }); assert.ok(r.stdout.includes('\n@@'), (r.stdout + r.stderr).slice(-900)); const o = JSON.parse(r.stdout.split('\n@@')[1]);
            assert.deepEqual(o.r.facts.map(x => x.slice(0, 2)), [[1, 4], [2, 3]], 'les événements de la personne et de son couple'); assert.deepEqual(o.r.breaks, [[1, 'Naissance', '1820', '1822']], 'deux fois la même année ne se contredit pas'); assert.equal(o.meme, true, 'la base n’a pas changé');
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });

    /* ── 10. les textes ── */
    await t('les textes : 7 langues, mêmes {variables}, rien d’oublié (déclaration, réglages, morceaux, dessins, messages)', async () => {
        const vus = new Set(), dire = { lang: 'fr', t: (s, v) => { vus.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)); } }, s = boite({ i18n: dire, base: BASE, app: { api: API, state: { bootstrap: { startPersonId: 1 } } } }), RT = s.window.LCNDA_EXT.diagramRender, add = x => { if (typeof x === 'string' && /[A-Za-zÀ-ÿ]{2}/.test(x)) vus.add(x); }; vus.clear();
        for (const k of KINDS) { const K = RT.KINDS[k]; [K.label, K.help, K.multiWhy, ...Object.values(K.pieces)].forEach(add); K.grids.forEach(g => { add(g.label); g.cols.forEach(c => { add(c.label); (c.choices || []).forEach(x => add(x[1])); }); }); [...K.options, ...(K.animParams || [])].forEach(o => { add(o.label); (o.choices || []).forEach(x => add(x[1])); }); K.app.sources.forEach(x => add(x[1]));
            const s0 = J(K.sample()); for (const W of [900, 390]) { RT.svg({ kind: k }, W); for (const o of K.options) for (const x of valeurs(o)) RT.svg({ kind: k, ...s0, o: { ...s0.o, adv: true, [o.k]: x } }, W); } RT.svg({ kind: k, ...s0, o: { ...s0.o, avance: .5 } }, 900); for (const [key] of K.app.sources) for (const who of ['', 'Jean Mazaud', 'Zoé']) try { RT.svg(await K.app.fill({ kind: k, ...s0, o: { who } }, key), 900); } catch { /* le message est noté */ } }
        for (const f of [DEF, BIG]) for (const m of src('assets/js/' + f).matchAll(/(?:i18n|manque)\(\s*'((?:[^'\\]|\\.)*)'|reason: '([^']*)'/g)) add((m[1] ?? m[2]).replace(/\\'/g, "'"));
        const dir = path.join(root, 'assets/i18n/src'), L = src('assets/i18n/src/' + TSV).replace(/\n$/, '').split('\n').filter(l => !l.startsWith('#')).map(l => l.split(' ¦ ')), la = new Set(); assert.deepEqual(L[0], ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl']); const vars = x => (x.match(/\{\w+\}/g) || []).sort().join(); for (const l of L.slice(1)) { assert.equal(l.length, 8, l[0]); l.slice(1).forEach((x, i) => { assert.ok(x.trim(), `${l[0]} : ${L[0][i + 1]} vide`); assert.equal(vars(x), vars(l[0]), l[0]); }); assert.ok(!la.has(l[0]), 'en double : ' + l[0]); la.add(l[0]); }
        for (const f of fs.readdirSync(dir)) if (f.endsWith('.tsv') && f !== TSV) for (const l of src('assets/i18n/src/' + f).split('\n')) { const c = l.split(' ¦ '); if (c.length >= 8) la.add(/^[a-zé=]+\|/.test(c[0]) ? c[0].slice(c[0].indexOf('|') + 1) : c[0]); } const oubli = [...vus].filter(x => /[A-Za-zÀ-ÿ]{2}/.test(x) && !la.has(x)); assert.deepEqual(oubli, []); console.log(`  (${L.length - 1} lignes, ${vus.size} textes vérifiés)`);
    });
    await t('« Je veux représenter… » : les sept dessins sont proposés, sans voler les autres', () => {
        const D = { people: [], places: {}, byId: new Map(), count: 100 }; for (const [q, k] of [['un feu d’artifice des naissances', 'etfeu'], ['le système solaire de ma famille', 'etsolaire'], ['une double hélice de mes ancêtres', 'ethelice'], ['le pouls de la famille', 'etcoeur'], ['les lignes de la main de ma grand-mère', 'etmain'], ['une empreinte digitale de la famille', 'etempreinte'], ['une radiographie de mon arbre', 'etradio']]) assert.equal(AS.suggest(q, D).items[0]?.kind, k, q);
        for (const q of ['la durée d’une génération', 'le jour et le mois des naissances', 'de père en père', 'une carte des naissances']) assert.ok(!KINDS.includes(AS.suggest(q, D).items[0]?.kind), q);
    });
    console.log(`\n${passed} réussis, ${failed} en échec`); process.exit(failed ? 1 : 0);
})();
