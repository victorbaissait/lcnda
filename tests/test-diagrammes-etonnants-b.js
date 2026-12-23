'use strict';
/**
 * 📊 Diagrammes étonnants, lot b (assets/js/heritage-diagram-etonnants-b-def.js et heritage-diagram-etonnants-b.js) :
 *    🕯 les bougies, 🃏 le château de cartes, ⚖ la balance, 🫙 les bocaux de billes, 💿 une vie en 33 tours.
 *     node tests/test-diagrammes-etonnants-b.js
 *  Déclaration complète ; exemple à 900 et 390 px avec chaque réglage, sans NaN ; même demande → même dessin à l'octet ; un chiffre changé
 *  change le dessin ; vide, une ligne, 200 lignes, textes piégés ; tout ce qui se voit est dans un morceau, clés uniques et stables ;
 *  mouvement (début, milieu, fin) ; sans « Habillage », les trois sortes d'avant à l'octet près ; « Partir des données » sans vivant ni fiche
 *  confidentielle ; calculs vérifiés à la main ; traductions.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', String(e && e.stack || e).slice(0, 1800)); } };
const J = x => JSON.parse(JSON.stringify(x));
const DEF = 'heritage-diagram-etonnants-b-def.js', BIG = 'heritage-diagram-etonnants-b.js';
const AVANT = ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js',
    'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-nouveaux1.js', 'heritage-diagram-tableau.js', 'heritage-diagram-perso.js', 'heritage-diagram-tard.js'];
function box(files, win = {}) {
    const el = () => ({style: {}, dataset: {}, classList: {add() {}, remove() {}, contains: () => false, toggle() {}}, setAttribute() {}, appendChild() {}, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null});
    const sb = {window: {...win}, console: {...console, error() {}, warn() {}}, setTimeout, clearTimeout, Intl, URL, TextEncoder, TextDecoder, MutationObserver: class { observe() {} disconnect() {} }, fetch: () => Promise.reject(new Error('hors ligne')), localStorage: {getItem: () => null, setItem() {}, removeItem() {}},
        document: {readyState: 'complete', addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: el, createElementNS: el, head: el(), body: el(), documentElement: el()}};
    sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.window.localStorage = sb.localStorage; sb.window.addEventListener = () => {}; sb.window.setTimeout = setTimeout; sb.window.clearTimeout = clearTimeout; vm.createContext(sb);
    for (const f of files) vm.runInContext(src('assets/js/' + f), sb, {filename: f}); return sb;
}
const sb = box([...AVANT, DEF, BIG]), ext = sb.window.LCNDA_EXT, R = ext.diagramRender, D = ext.diagramEtonnantsBDef, X = ext.diagramEtonnantsB, TD = ext.diagramTard, K = R.KINDS;
const vieux = box(AVANT).window.LCNDA_EXT, petit = box([...AVANT, DEF], {LCNDA_LAZY: {load: () => new Promise(() => {})}}).window.LCNDA_EXT;
const BAD = /Dessin impossible|NaN|undefined|Infinity|data-geo-wait/, TRAP = '<img src=x onerror="window.__xss=1">\'"&', VIDE = /Pas encore assez de données pour [^<]+/;
/** les cinq dessins : [nom, sorte, habillage, l'exemple] */
const CINQ = [['bougies', 'lifespans', 'bougies'], ['chateau', 'etchateau', ''], ['balance', 'n1compare', 'balance'], ['bocaux', 'shapefall', 'bocaux'], ['disque', 'etdisque', '']].map(([n, kind, look]) => ({n, kind, look, ex: () => { const s = J(look ? D.SAMPLES[look]() : K[kind].sample()); return {kind, ...s, o: {...s.o, ...(look ? {look} : {})}}; }}));
const draw = (s, W = 900) => R.svg(s, W), nu = (s, W = 868) => K[s.kind].render(J(s), W, 12), net = s => String(s).replace(/dgs\d+/g, 'dgsX'), sansId = s => net(s).replace(/\be[0-9a-z]{4,9}b([0-9a-z]{1,2})\b/g, 'id$1');
const avec = (c, o, more = {}) => { const s = c.ex(); return {...s, ...more, o: {...s.o, ...o}}; };
const cles = svg => [...svg.matchAll(/data-pc="([^"]*)"/g)].map(m => m[1]);
const mine = c => (c.look ? K[c.kind].options.filter(o => /^(bg|bl|bx)[A-Z]/.test(o.k) || ['adv', 'look', 'cats', 'sort'].includes(o.k)) : K[c.kind].options);
const valeurs = o => (o.choices ? o.choices.map(c => (Array.isArray(c) ? c[0] : c)) : o.groups ? ['', '2', '3', '13', 'Actes trouvés'] : o.type === 'check' ? [true, false] : o.type === 'range' || o.type === 'number' ? [o.min ?? 0, o.max ?? 100, ''] : o.type === 'color' ? ['#123456', '#fafafa'] : ['Texte', '']);
/** ce qui se voit et n'est dans aucun morceau ; la profondeur des morceaux */
function dehors(svg) {
    const out = [], st = []; let deep = 0; for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) { const [, end, tag, at, self] = m; if (end) { st.pop(); continue; } const pc = /data-pc="/.test(at), inPc = st.filter(x => x.pc).length; if (pc) deep = Math.max(deep, inPc + 1);
        if (/^(rect|circle|ellipse|line|polyline|polygon|path|text|image)$/.test(tag) && !inPc && !st.some(x => /^(defs|clipPath)$/.test(x.tag))) out.push(m[0].slice(0, 90)); if (!self) st.push({tag, pc}); }
    return {out, deep, reste: st.length};
}

(async () => {
    await t('le petit fichier (≤ 45 Ko) déclare tout ; le gros arrive après ; avant : « Chargement du dessin… »', () => {
        assert.ok(Buffer.byteLength(src('assets/js/' + DEF)) <= 45 * 1024, 'petit fichier');
        for (const k of D.KINDS) { const d = petit.diagramRender.KINDS[k]; assert.ok(d.icon && d.label && d.help && d.group && d.grids.length && d.options.length >= 8 && d.multiWhy && typeof d.sample === 'function' && d.pieces.fond, k); assert.match(petit.diagramRender.svg({kind: k, ...d.sample()}, 600), /Chargement du dessin…/); assert.ok(d.app.sources.length >= 4 && d.app.sources.at(-1)[0] === 'ex'); assert.ok(d.time || d.animParams?.some(p => p.key === 'avance' && p.default === 1), k + ' : le mouvement'); }
        for (const [k, l] of Object.entries(D.LOOKS)) { const d = petit.diagramRender.KINDS[k]; assert.deepEqual([...petit.diagramTard.lookOf(k)], [l]); assert.match(petit.diagramRender.svg({kind: k, ...D.SAMPLES[l]()}, 600), /Chargement du dessin…/); assert.ok(d.pieces.fond && d.presets.some(p => p.id === l && p.icon && typeof p.sample === 'function') && d.presets.some(p => p.id === 'base'), k + ' : sa tuile'); assert.ok(d.options.find(o => o.k === 'look').choices.some(c => c[0] === l)); }
        assert.ok(['Généalogie', 'Frises'].every(g => Object.values(vieux.diagramRender.KINDS).some(x => x.group === g)), 'groupes de la galerie qui existaient'); assert.ok(D.KINDS.every(k => !vieux.diagramRender.KINDS[k]), 'rien sous ces noms avant');
    });
    await t('exemples : des noms inventés, et chacun se dessine à 900 et 390 px (≤ 250 Ko), pareil à l’octet près', () => {
        for (const c of CINQ) { const s = c.ex(); assert.ok(/MAZAUD/.test(JSON.stringify(s)), c.n); for (const W of [900, 390]) { const v = draw(s, W); assert.doesNotMatch(v, BAD, c.n); assert.equal(net(v), net(draw(J(s), W)), c.n + ' : déterministe'); assert.ok(v.length < 250 * 1024, `${c.n} ${W} : ${v.length}`); const vb = v.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(+vb[1] <= W + 1 && +vb[2] < 3000, vb[0]); } }
    });
    let essais = 0; await t('chaque réglage, chaque valeur, à 900 et 390 px : jamais NaN, tout dans des morceaux', () => {
        for (const c of CINQ) for (const W of [868, 358]) for (const o of mine(c)) for (const v of valeurs(o)) { if (o.k === 'look' && v !== c.look) continue; const s = avec(c, {adv: true, [o.k]: v}), r = nu(s, W); essais++; assert.doesNotMatch(r.svg, BAD, `${c.n} ${W} ${o.k}=${v}`); assert.ok(r.h > 40 && r.h < 6000, `${c.n} ${o.k}=${v} : hauteur ${r.h}`); const x = dehors(r.svg); assert.deepEqual(x.out, [], `${c.n} ${W} ${o.k}=${v} : hors morceau`); assert.ok(x.deep <= 2, 'un seul niveau dans un morceau'); assert.equal(x.reste, 0, 'balises fermées'); }
    });
    await t('chaque réglage sert : au moins une valeur change le dessin', () => {
        const aide = {nameB: {face: 'B'}, face: {}, c3: {sleeve: 'photo'}, bxFrom: {bxMove: 'jump', avance: .05}, bxUnit: {}, bxMove: {avance: .3}, blSwing: {avance: .55}, bgSmoke: {bgYear: '1870'}, turns: {__an: 1903}, bgRows: {bgColor: 'group'}, bxHit: {}, view: {cut: ''}, bgFlame: {}, cats: {}, sort: {}, adv: null, look: null};
        for (const c of CINQ) for (const o of mine(c)) { if (o.type === 'html' || aide[o.k] === null) continue; const plus = aide[o.k] || {}, B2 = o.k === 'nameB' ? {rows: c.ex().rows.map(r => ({...r, face: 'B'}))} : {}, base = sansId(nu(avec(c, plus, B2)).svg); const vus = [...valeurs(o), 'zz|yy|xx|ww|vv', 40].filter(v => !(o.k === 'sort' && v === 40)).some(v => sansId(nu(avec(c, {...plus, [o.k]: v}, B2)).svg) !== base) || ['bxHit', 'bxNo'].includes(o.k); assert.ok(vus, `${c.n} : « ${o.label} » (${o.k}) ne change rien`); }
    });
    await t('formes simples : ni filtre, ni masque, ni style, ni classe, ni rgba ; couleurs en hexadécimal ; dégradés aux identifiants uniques', () => {
        for (const c of CINQ) for (const W of [868, 358]) { const {svg} = nu(c.ex(), W); assert.doesNotMatch(svg, /<(filter|mask|foreignObject|use|symbol|style|script)\b|\bstyle=|\bclass=|rgba?\(|hsl/, c.n); for (const m of svg.matchAll(/\b(?:fill|stroke|stop-color)="([^"]*)"/g)) assert.match(m[1], /^(#[0-9a-f]{6}|none|url\(#[\w-]+\))$/i, `${c.n} : ${m[0]}`);
            const ids = [...svg.matchAll(/\sid="([^"]*)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length); for (const m of svg.matchAll(/(?:url\(#|href="#)([\w-]+)/g)) assert.ok(ids.includes(m[1]), `${c.n} : #${m[1]}`); for (const m of svg.matchAll(/<clipPath[^>]*>(.*?)<\/clipPath>/g)) assert.equal((m[1].match(/<\w+/g) || []).length, 1, 'une seule forme par découpe'); for (const m of svg.matchAll(/<(\w+)[^>]*\sclip-path=/g)) assert.equal(m[1], 'g');
            for (const m of svg.matchAll(/font-size="([\d.]+)"/g)) assert.ok(+m[1] >= 8.99, `${c.n} ${W} : texte de ${m[1]} px`); }
    });
    await t('morceaux : clés uniques, rôles déclarés, noms lisibles, et les mêmes quand l’ordre des lignes change', () => {
        const tours = [{}, {bgScene: 'window', bgAge: true, bgYear: '1888', bgRows: 'group'}, {blForm: 'kitchen', blScene: 'desk'}, {bxScene: 'shop', bxMove: 'year', avance: .5}, {sleeve: 'photo'}, {sleeve: 'list'}, {cut: ''}, {stay: 'show'}];
        for (const c of CINQ) for (const o of tours) { const s = avec(c, o), v = nu(s).svg, k = cles(v); assert.equal(new Set(k).size, k.length, `${c.n} : clé en double ${k.filter((x, i) => k.indexOf(x) !== i)}`); const roles = new Set(k.map(x => x.split(':')[0])); for (const r of roles) assert.ok(K[c.kind].pieces[r], `${c.n} : rôle « ${r} » sans nom`); assert.doesNotMatch(v, /data-pn=""|Personne #|fiche n°/);
            if (c.n !== 'balance') { const s2 = J(s); s2.rows.reverse(); assert.deepEqual(cles(nu(s2).svg).sort(), k.slice().sort(), c.n + ' : clés stables'); } }
        for (const c of CINQ) for (const r of Object.keys(K[c.kind].pieces)) if (c.look === '') assert.ok(new RegExp(`pc\\([\`'](?:${r})\\b|: '${r}'|\`${r}:|'${r}'`).test(src('assets/js/' + BIG)), `${c.n} : « ${r} » déclaré mais jamais dessiné`);
        const s = CINQ[2].ex(), a = cles(nu({...s, o: {...s.o, blRow: 'Actes trouvés'}}).svg).sort(); s.rows.reverse(); assert.deepEqual(cles(nu({...s, o: {...s.o, blRow: 'Actes trouvés'}}).svg).sort(), a);
        const h = CINQ[0].ex(); h.rows = [{name: 'Jean MAZAUD', from: '1800', to: '1850'}, {name: 'Jean MAZAUD', from: '1810', to: '1880'}, {name: 'Jean MAZAUD', from: '1810', to: '1812'}]; const hk = cles(nu(h).svg).filter(x => x.startsWith('personne:')); assert.equal(new Set(hk).size, 3, 'trois homonymes : ' + hk);
    });
    await t('un chiffre changé change le dessin ; un nom aussi', () => {
        const change = {bougies: [r => { r[2].to = '1840'; }, r => { r[0].name = 'Paul ZORGLUB'; }], chateau: [r => { r.find(x => x.sosa === '6').proofs = '0'; }, r => { r[0].name = 'Paul ZORGLUB'; }], balance: [r => { r[0].a = '91'; }], bocaux: [r => { r[0].cat = '4'; }, r => { r[3].hit = r[3].hit ? '' : 'oui'; }], disque: [r => { r[2].from = '1899'; }, r => { r[1].label = 'Zorglub'; }]};
        for (const c of CINQ) for (const f of change[c.n]) { const s = c.ex(), a = nu(s).svg; f(s.rows); assert.notEqual(sansId(nu(s).svg), sansId(a), c.n); }
    });
    await t('vide, abîmé, une ligne, 200 lignes : une phrase claire ou un dessin, jamais une erreur', () => {
        for (const c of CINQ) for (const W of [900, 390]) {
            const o = c.look ? {look: c.look} : {}; for (const rows of [undefined, [], [{}, {}], [null, 'x', 4, []]]) { const v = draw({kind: c.kind, rows, o}, W); assert.match(v, VIDE, `${c.n} vide`); assert.doesNotMatch(v, BAD); }
            for (const v of ['zzz', '-1e12', '1e12', '31/02/1850', '   ']) assert.doesNotMatch(draw({kind: c.kind, o, rows: [0, 1, 2].map(() => Object.fromEntries(K[c.kind].grids[0].cols.map(g => [g.k, v])))}, W), BAD, `${c.n} : ${v}`);
            const s = c.ex(); if (c.n !== 'disque') assert.doesNotMatch(draw({...s, rows: s.rows.slice(0, 1)}, W), new RegExp(BAD.source + '|Pas encore'), c.n + ' : une ligne');
            assert.doesNotMatch(draw({...s, o: Object.fromEntries(mine(c).map((x, i) => [x.k, x.k === 'look' ? c.look : ['x', -1e9, 1e9, null, '#zz'][i % 5]]))}, W), BAD, c.n + ' : réglages absurdes');
        }
        const N = ['Jeanne', 'Pierre', 'Marie', 'Jean'], many = {bougies: i => ({name: `${N[i % 4]} MAZAUD ${i}`, from: String(1600 + i), to: i % 9 ? String(1640 + i) : '', group: 'G' + i % 5}), chateau: i => ({sosa: String(i + 2), name: `${N[i % 4]} DURAND`, proofs: String(i % 3)}), balance: i => ({label: 'Chiffre ' + i, kind: 'num', a: String(i * 7), b: String(i * 5 + 1)}), bocaux: i => ({label: 'P' + i, year: String(1600 + i), cat: String(i % 5), hit: i % 2 ? 'oui' : ''}), disque: i => ({from: String(1700 + i), label: 'Période ' + i})};
        for (const c of CINQ) for (const W of [900, 390]) { const s = c.ex(); s.rows = Array.from({length: 200}, (_, i) => many[c.n](i)); const t0 = process.cpuUsage(), v = draw(s, W), u = process.cpuUsage(t0); assert.doesNotMatch(v, new RegExp(BAD.source + '|Pas encore'), c.n + ' 200'); assert.ok((u.user + u.system) / 1000 < 2500, c.n + ' trop lent'); assert.ok(v.length < 900 * 1024, `${c.n} 200 : ${v.length}`); const k = cles(v); assert.equal(new Set(k).size, k.length); }
        const b = CINQ[3].ex(); b.rows = Array.from({length: 3000}, (_, i) => many.bocaux(i)); assert.match(draw(b), /1 bille = \d+ personnes/); assert.ok(cles(draw(b)).filter(x => x.startsWith('bille:')).length <= 345);
    });
    await t('textes et couleurs piégés : échappés', () => {
        for (const c of CINQ) for (const W of [900, 390]) { const s = c.ex(); s.rows = s.rows.slice(0, 5).map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /^(name|label|place|group|tint|unit|ref)$/.test(k) ? TRAP : v]))); s.o = {...s.o, ...Object.fromEntries(mine(c).filter(o => !o.choices && o.k !== 'look' && o.type !== 'check').map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : o.type === 'range' || o.type === 'number' || o.groups ? '' : TRAP])), nameA: TRAP, nameB: TRAP, name: TRAP, title: TRAP}; assert.doesNotMatch(draw(s, W), /<img|<script|onerror="|javascript:/, c.n); }
        const s = CINQ[3].ex(); s.rows[0].ref = 'person:1" onclick="x'; s.rows[1].ref = 'person:12'; const v = draw(s); assert.doesNotMatch(v, /onclick/); assert.match(v, /data-dtab-ref="12"/);
    });
    await t('le mouvement : début, milieu, fin ; 1 = le dessin complet ; une image ne dépend pas de celle d’avant', () => {
        for (const c of CINQ) for (const W of [900, 390]) { const plein = draw(c.ex(), W);
            if (K[c.kind].time && c.n !== 'balance') { const T = K[c.kind].time, [a, b] = T.range(c.ex()), im = [a, (a + b) / 2, b].map(y => draw(T.at(c.ex(), y), W)); im.forEach(v => assert.doesNotMatch(v, new RegExp(BAD.source + '|Pas encore'), c.n)); assert.equal(new Set(im).size, 3, c.n + ' : trois images'); assert.equal(draw(T.at(c.ex(), (a + b) / 2), W).length, im[1].length); }
            else for (const o of c.n === 'bocaux' ? [{}, {bxMove: 'jump'}, {bxMove: 'year'}, {bxMove: 'jump', bxFrom: ''}] : c.n === 'chateau' ? [{}, {cut: ''}, {cut: '3', floors: '6'}] : [{}, {blForm: 'kitchen', blWeights: 'people'}]) { const fin = draw(avec(c, o), W), im = [0, .25, .5, .75, .97].map(v => draw(avec(c, {...o, avance: v}), W)); im.forEach(v => assert.doesNotMatch(v, new RegExp(BAD.source + '|Pas encore'), c.n)); assert.ok(new Set(im).size >= 4, c.n + ' ' + JSON.stringify(o)); assert.ok(sansId(draw(avec(c, {...o, avance: 1}), W)) === sansId(fin), `${c.n} ${W} ${JSON.stringify(o)} : 1 = complet`);
                const h = im.map(v => v.match(/viewBox="0 0 ([\d.]+ [\d.]+)"/)[1]); assert.equal(new Set([...h, fin.match(/viewBox="0 0 ([\d.]+ [\d.]+)"/)[1]]).size, 1, `${c.n} ${JSON.stringify(o)} : la taille ne bouge pas`); } assert.ok(plein); }
        for (const c of CINQ) { const F = c.n === 'chateau' ? null : D.film(c.ex()); if (c.n === 'chateau') continue; assert.ok(F && F.dur >= 2 && F.to > F.from && F.still >= 0 && F.still <= F.dur, c.n + ' : ▶'); assert.doesNotMatch(F.svg(F.yearAt(F.dur / 2)), BAD); assert.ok(F.rec(1).years.length > 20); } assert.equal(D.film({kind: 'lifespans', ...K.lifespans.sample()}), null); assert.equal(D.film({kind: 'bars'}), null);
        const b = CINQ[0].ex(), nu1 = nu(b).svg, nu2 = nu({...b, o: {...b.o, __an: 1852}}).svg; assert.ok(sansId(nu1) === sansId(nu2), 'au repos : la même image que ▶ arrêté sur 1852');
    });
    await t('sans « Habillage », les trois sortes d’avant à l’octet près (exemples, réglages, lecture des années)', () => {
        let n = 0; for (const k of Object.keys(D.LOOKS)) { const V = vieux.diagramRender, old = V.KINDS[k], s0 = {kind: k, ...J(old.sample())}; assert.deepEqual(J(K[k].sample()), J(old.sample()));
            for (const W of [900, 390]) { assert.equal(net(draw(s0, W)), net(V.svg(s0, W)), k); assert.equal(net(draw({...s0, o: {...s0.o, look: ''}}, W)), net(V.svg({...s0, o: {...s0.o, look: ''}}, W))); assert.equal(net(draw({...s0, o: {...s0.o, look: 'inconnu'}}, W)), net(V.svg({...s0, o: {...s0.o, look: 'inconnu'}}, W)));
                for (const o of old.options) for (const v of valeurs(o).slice(0, 4)) { const s = {...s0, o: {...s0.o, [o.k]: v}}; assert.equal(net(draw(s, W)), net(V.svg(s, W)), `${k} ${o.k}=${v}`); n++; } }
            const a = ext.diagramPerso?.timeInfo?.(J(s0)), b = vieux.diagramPerso?.timeInfo?.(J(s0)); assert.equal(!!a, !!b, k + ' : ▶ comme avant'); if (a && b) { assert.deepEqual([a.from, a.to, a.years.length], [b.from, b.to, b.years.length]); const y = a.years[a.years.length >> 1]; assert.equal(net(draw(a.at(y))), net(vieux.diagramRender.svg(b.at(y), 900))); }
            assert.equal(old.options.filter(o => !K[k].options.some(x => x.k === o.k)).length, 0, 'aucun réglage perdu'); const w = J(old.options.map(o => [o.k, typeof o.when === 'function' ? !!o.when(s0) : true])), w2 = J(old.options.map(o => { const x = K[k].options.find(y => y.k === o.k); return [o.k, typeof x.when === 'function' ? !!x.when(s0) : true]; })); assert.deepEqual(w2, w, k + ' : les mêmes réglages visibles'); }
        assert.ok(n > 100, n + ' réglages comparés');
    });

    /* ═════════ les calculs, à la main ═════════ */
    await t('⚖ des poids dont la somme donne le nombre', () => {
        assert.deepEqual(J(X.enPoids(87, 1)), [50, 20, 10, 5, 2]); assert.deepEqual(J(X.enPoids(64, 1)), [50, 10, 2, 2]); assert.deepEqual(J(X.enPoids(999, 1)), [500, 200, 200, 50, 20, 20, 5, 2, 2]); assert.deepEqual(J(X.enPoids(0, 1)), []);
        for (let v = 1; v < 1000; v++) assert.equal(X.enPoids(v, 1).reduce((a, b) => a + b, 0), v); assert.ok(Math.abs(X.enPoids(4.3, .1).reduce((a, b) => a + b, 0) - 4.3) < 1e-9);
        const s = CINQ[2].ex(), v = nu(s); assert.match(v.desc, /^Ancêtres connus : 23 de plus pour MAZAUD, soit 1,4 fois l’autre\.$/); assert.ok(v.foot.some(f => /50 \+ 20 \+ 10 \+ 5 \+ 2 = 87/.test(f.text)));
        const e = nu(avec(CINQ[2], {}, {rows: [{label: 'Enfants', kind: 'num', a: '12', b: '12'}]})); assert.match(e.desc, /égalité, 12/); const ang = x => { const m = x.svg.match(/data-pc="aiguille"[^>]*><path d="M[^L]*L[^L]*L([\d.]+) /); return +m[1]; }; assert.ok(Math.abs(ang(e) - 434) < 2, 'égalité : l’aiguille au milieu ' + ang(e)); assert.notEqual(Math.round(ang(v)), Math.round(ang(e)));
        assert.match(nu(avec(CINQ[2], {}, {rows: [{label: 'Solde', kind: 'num', a: '-3', b: '12'}]})).desc, /négatif/); const p = nu(avec(CINQ[2], {}, {rows: [{label: 'Âge', kind: 'num', a: '58', na: '2', b: '61', nb: '40'}]})); assert.match(p.desc, /trop peu de personnes/); assert.match(p.svg, /trop peu \(n = 2\)/);
    });
    await t('🕯 qui était allumé : compté à la main', () => {
        const s = CINQ[0].ex(), an = y => nu({...s, o: {...s.o, bgYear: String(y)}}); assert.match(an(1852).svg, />4 allumées sur 8</); /* Marie, Antoine, Catherine, Louis */ assert.match(an(1746).svg, />1 allumée sur 8</); assert.match(an(1700).svg, />0 allumée sur 8</); assert.match(an(1813).svg, />5 allumées sur 8</); /* Pierre, Jean, Marie, Léonard, Antoine */
        const f = v => cles(v.svg).filter(x => x.startsWith('flamme:')).length; assert.equal(f(an(1852)), 4); assert.equal(f(an(1960)), 0); assert.match(an(1852).desc, /Marie LACOMBE \(68 ans\)/);
        const L = X.viesDe({...s, rows: [{name: 'A', from: '1800', to: '1850'}, {name: 'B', from: '1840', to: '1900'}, {name: 'C', from: '1845', to: '1846'}]}).L; assert.ok([1845, 1846].includes(X.belleAnnee(L)), 'l’année où il y en a le plus : ' + X.belleAnnee(L));
        const sans = nu({...s, rows: [{name: 'Rose DURAND', from: '1700', to: ''}], o: {...s.o, bgYear: '1730'}}); assert.ok(sans.foot.some(x => /Décès inconnu/.test(x.text)), 'hauteur supposée : écrit'); const jeune = nu({...s, rows: [{name: 'Rose DURAND', from: '1700', to: '1760'}, {name: 'Zoé DURAND', from: String(new Date().getFullYear() - 30), to: ''}], o: {...s.o, bgYear: ''}}); assert.doesNotMatch(jeune.svg, /Zoé/, 'née il y a 30 ans, sans décès : peut-être en vie, pas montrée');
    });
    await t('🃏 ce qui tomberait : compté à la main', () => {
        const s = CINQ[1].ex(), v = nu(s); assert.match(v.desc, /^Si le lien vers Marie LACOMBE était faux, 7 cartes sur 30 tomberaient/); // 5, 10, 11, 20, 21, 22, 23
        assert.match(nu({...s, o: {...s.o, cut: '3'}}).desc, /15 cartes sur 30/); assert.match(nu({...s, o: {...s.o, cut: '31'}}).desc, /1 carte sur 30 tomberait/); assert.deepEqual(J(X.dessus(5, 31)), [5, 10, 20, 21, 11, 22, 23]); assert.equal(X.etage(2), 0); assert.equal(X.etage(7), 1); assert.equal(X.etage(16), 3);
        const c = X.cartesDe(s); assert.equal(c.C.size, 30); assert.equal(c.sansPreuve, 10); assert.equal(c.faible.c.n, 11); assert.equal(c.faible.d, 3); assert.equal(X.cartesDe({...s, o: {need: 'dna'}}).sansPreuve, 25); assert.equal(X.cartesDe({...s, o: {need: '2'}}).sansPreuve, 30 - s.rows.filter(r => +r.proofs >= 2).length);
        const b = X.cartesDe({...s, o: {view: 3, floors: 3}}); assert.deepEqual([...b.C.values()].map(x => x.g).sort((x, y) => x - y), [6, 7, 12, 13, 14, 15, 24, 25, 26, 27, 28, 29, 30, 31]);
        const t1 = X.cartesDe({kind: 'etchateau', o: {}, rows: [{sosa: '2', name: 'Louis MAZAUD', proofs: '1'}, {sosa: '9', name: 'Anne SERVE', proofs: '1'}]}); assert.deepEqual([...t1.C.keys()].sort((x, y) => x - y), [2, 4, 9], 'le 4 manque : une carte sans nom tient sa place'); assert.equal(t1.faible.c.n, 4);
        assert.match(v.svg, /data-etb-sosa="5"/); assert.deepEqual(J(D.liens(s)[0]), ['', [['', 'Aucun : le château debout']]]); assert.equal(D.liens(s)[1][1].length, 2); const sosa = J(s); sosa.rows = sosa.rows.map(r => ({...r})); assert.equal(cles(v.svg).filter(x => x.startsWith('carte:')).length, 30);
    });
    await t('🫙 une bille par personne ; aucune ne se chevauche ni ne traverse le verre', () => {
        const s = CINQ[3].ex(), v = nu(s), k = cles(v.svg); assert.equal(k.filter(x => x.startsWith('bille:')).length, 88); assert.match(v.desc, /Personnes : 88\. Le bocal le plus rempli : Cultivateurs \(34\)/); assert.ok(v.legend.map(l => l.label).join() === 'Côté père,Côté mère');
        for (const [f, w, h] of [['', 120, 300], ['round', 120, 300], ['box', 120, 300], ['tube', 80, 300]]) for (const [n, r] of [[1, 14], [25, 12], [60, 9]]) { const P = X.tasse(n, w, h, r, f, 'essai'); assert.ok(P, `${f} ${n}`); assert.equal(P.length, n); P.forEach((p, i) => { assert.ok(Math.abs(p[0]) <= w / 2 - r + .01 && p[1] >= r - .01 && p[1] <= h - r + .01, `${f} : dedans`); for (let j = 0; j < i; j++) assert.ok(Math.hypot(p[0] - P[j][0], p[1] - P[j][1]) >= 2 * r - .05, `${f} : ${i} touche ${j}`); }); }
        assert.equal(X.tasse(500, 100, 200, 14, '', 'x'), null, 'trop plein : rien, on prend des billes plus petites');
        const c = X.bocauxDe({o: {cats: ''}, rows: [{label: 'A', year: '1790', cat: 'Maçon'}, {label: 'B', year: '1812', cat: 'Meunier'}, {label: 'C', year: '', cat: 'Maçon'}]}, 'century'); assert.deepEqual(J(c.labels), ['1700–1799', '1800–1899']); assert.deepEqual(c.U.map(c.of), [0, 1, -1]); assert.match(nu({kind: 'shapefall', o: {look: 'bocaux', bxBy: 'century'}, rows: [{label: 'A', year: '1790'}, {label: 'C', year: ''}]}).foot.map(f => f.text).join(), /Sans case ou sans année \(1\)/);
        const q = nu({kind: 'shapefall', o: {look: 'bocaux', bxNum: 'both'}, rows: [['A', 'Maçon'], ['B', 'Maçon'], ['C', 'Maçon'], ['D', 'Meunier']].map(([label, cat]) => ({label, cat, year: '1800'}))}); assert.match(q.svg, />3 · 75 %</); assert.match(q.svg, />1 · 25 %</);
    });
    await t('💿 le sillon est le temps : la pointe sur le bon sillon, la plage large selon sa durée', () => {
        const s = CINQ[4].ex(), v = nu(s, 1000).svg, ray = y => 338 - (y - 1874) / (1951 - 1874) * (338 - 116), pl = [...v.matchAll(/data-pc="plage:([^"]*)"[^>]*>.*?<path d="M([\d.]+) [\d.]+a([\d.]+) /g)].map(m => [m[1], +m[3]]); assert.equal(pl.length, 6); [1874, 1887, 1897, 1914, 1930, 1940].forEach((y, i) => assert.ok(Math.abs(pl[i][1] - ray(y)) < .11, `${y} : ${pl[i][1]} et ${ray(y)}`));
        for (const y of [1874, 1903, 1951]) { const w = nu({...s, o: {...s.o, at: String(y)}}, 1000).svg, a = +w.match(/data-pc="tete"[^>]*><g transform="translate\(862 146\) rotate\(([-\d.]+)\)/)[1] * Math.PI / 180, L = Math.hypot(462, 234) * .94, x = 862 + Math.cos(a) * L, z = 146 + Math.sin(a) * L; assert.ok(Math.abs(Math.hypot(x - 400, z - 380) - ray(y)) < 1, `${y} : la pointe à ${Math.hypot(x - 400, z - 380)}, le sillon à ${ray(y)}`); }
        assert.match(nu(s).desc, /^1903, 29 ans : « Mariée, rue des Portes » \(1897–1914, 17 ans\)\.$/); const p = X.plagesDe({o: {}, rows: [{from: '1900', label: 'A'}, {from: '1880', label: 'B'}, {from: '1900', label: 'C'}, {from: '1910', label: ''}]}); assert.deepEqual(J(p.t.map(q => [q.a, q.b, q.name])), [[1880, 1900, 'B'], [1900, 1910, 'A ; C']]); assert.equal(p.ouvert, false);
        const o = nu({kind: 'etdisque', o: {}, rows: [{from: '1900', label: 'Seule'}]}); assert.ok(o.foot.some(f => /L’année de fin manque/.test(f.text))); assert.match(o.svg, /1900–\?/); const B = nu({...s, o: {...s.o, face: 'B', nameB: 'Louis DURAND', at: ''}, rows: [...s.rows, {from: '1870', label: 'Marin', face: 'B'}, {from: '1899', label: '', face: 'B'}]}); assert.match(B.svg, /Louis</); assert.match(B.desc, /Marin/); assert.doesNotMatch(B.svg, /Enfance/);
    });

    /* ═════════ une petite base ═════════ */
    const P = (id, f, l, g, by, dy, bp, dp, fa, mo, occ = '') => ({id, f, l, g, by, dy, bp, dp, fa, mo, occ, bt: by ? String(by) : '', dt: dy ? String(dy) : ''});
    const BASE = {root: 1, places: {1: ['Treignac', 45.54, 1.79], 2: ['Guéret', 46.17, 1.87], 3: ['Paris', 48.85, 2.35]},
        people: [P(1, 'Zoé', 'Durand', 'f', 1980, null, 1, null, 2, 3), P(2, 'Yvon', 'Durand', 'm', 1938, null, 1, null, 4, 5, 'pilote'), P(3, 'Anne', 'Lacombe', 'f', 1941, 2001, 2, 2, 6, 7, 'Institutrice'), P(4, 'Henri', 'Durand', 'm', 1880, 1950, 1, 1, 8, 9, 'laboureur'), P(5, 'Rose', 'Mazaud', 'f', 1885, 1961, 1, 1, null, null, 'couturière'),
            P(6, 'Jean', 'Lacombe', 'm', 1901, 1975, 2, 3, null, null, 'maçon'), P(7, 'Catherine', 'Valombre', 'f', 1905, 1944, 2, 2), P(8, 'Martial', 'Durand', 'm', 1850, 1919, 1, 1, null, null, 'Laboureur'), P(9, 'Marie', 'Lacombe', 'f', 1853, 1880, 1, 1), P(10, 'Louis', 'Durand', 'm', 1908, 1970, 1, 3, 4, 5, 'maçon'), P(11, 'Jeanne', 'Durand', 'f', 1910, 1912, 1, 1, 4, 5),
            P(20, 'Secrète', 'Durand', 'f', 1911, 1990, 1, 3, 4, 5, 'espionne'), P(21, 'Vivien', 'Mazaud', 'm', 1990, null, 3, null, 10, null, 'pilote')],
        events: [[4, 1880, 'birth', 1], [4, 1901, 'military', 2], [4, 1950, 'death', 1], [6, 1901, 'birth', 2], [6, 1932, 'residence', 3], [6, 1975, 'death', 3], [20, 1930, 'residence', 3], [21, 2015, 'residence', 3], [2, 1960, 'residence', 3]], couples: [[4, 5, 1907, 1], [6, 7, 1926, 2], [2, 3, 1965, 1]]};
    const asked = [], NOMS = /Zoé|Yvon|Vivien|Secrète|espionne|pilote/, SECRET = new RegExp(NOMS.source + '|1980|1938|1990|1911'); // (l'année montrée au repos peut tomber sur l'une de ces dates)
    const brancher = B => { ext.diagramManquants.loadBase = async () => J(B); sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: B.root}}, toast() {}, api: async (a, q) => { asked.push([a, q]); return ({hidden: {living: [1, 2, 21], private: [20]}, l18cpsrc: {rows: [[3, 2], [4, 3], [6, 1], [7, 2], [8, 1], [10, 1]]}})[q.what] || {}; }}; };
    brancher(BASE);
    const from = async (kind, key, o = {}) => { const src1 = D.SRC[kind] ? 'etb' : '', s = J(src1 ? await D.prendre(kind, {kind, o, rows: []}, key) : await K[kind].app.fill({kind, o, rows: []}, key)); assert.equal(s.kind, kind); const txt = JSON.stringify([s.rows, {...s.o}]); assert.doesNotMatch(txt, SECRET, `${kind}/${key} : un vivant ou une fiche confidentielle`); for (const W of [900, 390]) { const v = draw(s, W); assert.doesNotMatch(v, new RegExp(BAD.source + '|Pas encore assez'), `${kind}/${key}`); assert.doesNotMatch(v, NOMS, `${kind}/${key}, dans le dessin`); assert.doesNotMatch(v, /Personne #|fiche n°/); } return s; };
    const SOURCES = {lifespans: ['tree', 'sib', 'place', 'all'], n1compare: ['sides', 'names', 'places', 'cents'], shapefall: ['trade', 'born', 'cent', 'base'], etchateau: ['tree', 'pere', 'mere', 'fort'], etdisque: ['rich', 'long', 'couple']};
    await t('« Partir des données » : chaque source, sans vivant ni fiche confidentielle, en lecture seule', async () => {
        for (const [k, l] of Object.entries(SOURCES)) for (const key of l) await from(k, key); assert.ok(asked.length && asked.every(([a, q]) => a === 'diagram_lot17' && q.share === '1'), 'une seule route, en lecture, avec la règle des exports');
        const apps = K.shapefall.app.sources.map(x => x[0]); assert.ok(['etb-trade', 'etb-born', 'etb-cent', 'etb-base'].every(x => apps.includes(x)) && apps.at(-1) === 'ex'); assert.equal((await K.shapefall.app.fill({kind: 'shapefall', o: {look: 'bocaux'}, rows: []}, 'ex')).o.look, 'bocaux'); assert.equal((await K.shapefall.app.fill({kind: 'shapefall', o: {}, rows: []}, 'ex')).o?.look, undefined);
    });
    await t('⚖ côté père et côté mère : compté à la main', async () => {
        const s = await from('n1compare', 'sides'), r = Object.fromEntries(s.rows.map(x => [x.label, [x.a, x.na, x.b, x.nb]])); assert.deepEqual(r['Ancêtres connus'], ['5', '', '3', '']); assert.deepEqual(r['Actes trouvés'], ['4', '', '5', '']); assert.deepEqual(r['Âge moyen au décès'], ['60.5', '4', '57.7', '3']); assert.equal(r['Villages différents'][2], '2'); assert.deepEqual([s.o.nameA, s.o.nameB, s.o.look], ['Côté père', 'Côté mère', 'balance']);
        const n = await from('n1compare', 'names'); assert.deepEqual([n.o.nameA, n.o.nameB], ['DURAND', 'LACOMBE']); const c = await from('n1compare', 'cents'); assert.deepEqual([c.o.nameA, c.o.nameB, c.rows[0].a, c.rows[0].b], ['1800–1899', '1900–1999', '4', '5']);
        const d = await from('n1compare', 'two', {nameA: 'henri durand', nameB: 'Rose MAZAUD'}); assert.deepEqual(d.rows.map(x => [x.label, x.a, x.b]), [['Âge au décès', '70', '76'], ['Enfants connus', '3', '3'], ['Actes trouvés', '3', '0'], ['Villages différents', '2', '1']]); await assert.rejects(from('n1compare', 'two', {nameA: 'Yvon DURAND', nameB: 'Rose MAZAUD'}), /personnes décédées/);
    });
    await t('🃏 le château de la base : le vivant garde sa place sans nom, le lien le plus risqué est trouvé', async () => {
        const s = await from('etchateau', 'tree'); assert.deepEqual(s.rows.map(r => [r.sosa, r.name, r.proofs]), [['2', 'Personne vivante', ''], ['3', 'Anne LACOMBE', '2'], ['4', 'Henri DURAND', '3'], ['5', 'Rose MAZAUD', '0'], ['6', 'Jean LACOMBE', '1'], ['7', 'Catherine VALOMBRE', '2'], ['8', 'Martial DURAND', '1'], ['9', 'Marie LACOMBE', '0']]);
        assert.equal(s.rows[0].pid, undefined, 'pas de lien vers la fiche d’un vivant'); assert.ok(nu(s).foot.some(f => /Personnes en vie \(1\)/.test(f.text))); assert.equal((await from('etchateau', 'fort')).o.cut, '5'); assert.equal((await from('etchateau', 'pere')).o.view, 2); assert.match(nu(await from('etchateau', 'mere')).desc, /2 sur 2/);
    });
    await t('🕯 🫙 depuis la base : comptés à la main', async () => {
        assert.deepEqual((await from('lifespans', 'tree')).rows.map(r => [r.name, r.from, r.to, r.group]), [['Martial DURAND', '1850', '1919', 'Côté père'], ['Marie LACOMBE', '1853', '1880', 'Côté père'], ['Henri DURAND', '1880', '1950', 'Côté père'], ['Rose MAZAUD', '1885', '1961', 'Côté père'], ['Jean LACOMBE', '1901', '1975', 'Côté mère'], ['Catherine VALOMBRE', '1905', '1944', 'Côté mère'], ['Anne LACOMBE', '1941', '2001', 'Côté mère']]);
        assert.deepEqual((await from('lifespans', 'sib')).rows.map(r => r.name), ['Louis DURAND', 'Jeanne DURAND']); assert.match((await from('lifespans', 'place')).o.title, /Treignac/); const a = await from('lifespans', 'all'); assert.equal(a.rows.length, 9); assert.equal(a.o.bgRows, 'group');
        const b = await from('shapefall', 'trade'); assert.equal(b.o.cats, 'Laboureur|Couturière|Institutrice|Maçon'); assert.deepEqual(b.rows.map(r => [r.label, r.cat, r.hit]).sort(), [['Anne LACOMBE', '2', ''], ['Henri DURAND', '0', 'oui'], ['Jean LACOMBE', '3', ''], ['Martial DURAND', '0', 'oui'], ['Rose MAZAUD', '1', 'oui']]); assert.equal(b.rows.find(r => r.label === 'Henri DURAND').tint, 'Génération 3');
        assert.equal((await from('shapefall', 'base')).o.cats, 'Laboureur|Maçon|Couturière|Institutrice'); const c = await from('shapefall', 'cent'); assert.equal(c.o.bxBy, 'century'); assert.match(nu(c).svg, />1800–1899</);
    });
    await t('💿 une vie de la base : ses périodes ; un vivant est refusé, son conjoint vivant n’est pas nommé', async () => {
        const h = await from('etdisque', 'name', {name: 'Henri Durand'}); assert.deepEqual(h.rows.map(r => [r.from, r.label, r.place]), [['1880', 'Enfance', 'Treignac'], ['1901', 'Soldat', 'Guéret'], ['1907', 'Mariage avec Rose MAZAUD ; Premier enfant', 'Treignac'], ['1950', '', '']]); assert.equal(h.o.name, 'Henri DURAND');
        const j = await from('etdisque', 'name', {name: 'Jean LACOMBE'}); assert.deepEqual(j.rows.map(r => [r.from, r.label]), [['1901', 'Enfance'], ['1926', 'Mariage avec Catherine VALOMBRE'], ['1932', 'À Paris'], ['1941', 'Premier enfant'], ['1944', 'Veuf'], ['1975', '']]); const a = await from('etdisque', 'name', {name: 'Anne Lacombe'}); assert.ok(a.rows.some(r => r.label === 'Mariage'));
        assert.equal((await from('etdisque', 'long')).o.name, 'Rose MAZAUD'); assert.equal((await from('etdisque', 'rich')).o.name, 'Jean LACOMBE'); const c = await from('etdisque', 'couple'); assert.deepEqual([c.o.name, c.o.nameB], ['Jean LACOMBE', 'Catherine VALOMBRE']); assert.ok(c.rows.some(r => r.face === 'B'));
        await assert.rejects(from('etdisque', 'start'), /en vie/); await assert.rejects(from('etdisque', 'name', {name: 'Yvon DURAND'}), /Personne de ce nom/); await assert.rejects(from('etdisque', 'name', {name: ''}), /Écris d’abord/);
    });
    await t('base vide, sans personne de départ, ou sources illisibles : une phrase claire', async () => {
        brancher({people: [], places: {}, events: [], couples: [], root: 0}); for (const [k, l] of Object.entries(SOURCES)) for (const key of l) await assert.rejects(from(k, key), e => /[a-zé] .*[.:]/.test(e.message) && !/undefined|null|not a function|Cannot|assert/.test(e.message), `${k}/${key}`);
        brancher(BASE); const api = sb.window.LCNDA_APP.api; sb.window.LCNDA_APP.api = async (a, q) => { if (q.what === 'l18cpsrc') throw new Error('panne'); return api(a, q); }; await assert.rejects(from('etchateau', 'tree'), /Les sources n’ont pas pu être lues : panne/); brancher(BASE);
    });
    await t('« Je veux représenter… » : chaque dessin se retrouve par ses mots', () => {
        const say = {'des bougies': ['lifespans', 'bougies'], 'qui vivait en meme temps': ['lifespans', 'bougies'], 'un chateau de cartes': ['etchateau', undefined], 'et si ce lien etait faux': ['etchateau', undefined], 'une balance': ['n1compare', 'balance'], 'des bocaux de billes': ['shapefall', 'bocaux'], 'un disque 33 tours': ['etdisque', undefined]};
        for (const [q, [k, p]] of Object.entries(say)) { const w = ext.diagramAssistantWords.find(x => x.rx.test(q)); assert.deepEqual([w?.kind, w?.preset], [k, p], q); assert.ok(w.reason); }
    });
    await t('toucher une carte dans l’éditeur retire son lien ; rien chez un invité', () => {
        let clic = null, set = null; const g = {setAttribute() {}, getAttribute: () => '5'}, svg = {querySelectorAll: () => [g], addEventListener: (_, f) => { clic = f; }}, prev = {querySelector: q => (q === 'svg' ? svg : null), closest: () => null}, api = {spec: () => ({o: {cut: ''}}), set: x => { set = x; }}; K.etchateau.afterDraw(prev, api); clic({target: {closest: () => g}}); assert.deepEqual(J(set), {cut: '5'});
        clic = null; sb.window.LCNDA_GUEST = true; K.etchateau.afterDraw(prev, api); assert.equal(clic, null); delete sb.window.LCNDA_GUEST;
    });
    await t('règles : pas de on…=, pas d’eval, pas de réseau, pas d’écriture, apostrophe ’ ; rien de rangé dans les fichiers partagés', () => {
        for (const f of [DEF, BIG]) { const s = src('assets/js/' + f); assert.doesNotMatch(s, /\bon(click|load|error|input|change)\s*=|\beval\(|new Function|fetch\(|XMLHttpRequest|innerHTML|\.style\.|➕/, f); for (const m of s.matchAll(/i18n\('((?:[^'\\]|\\.)*)'/g)) assert.doesNotMatch(m[1], /\\'/, 'apostrophe droite : ' + m[1]); }
    });
    await t('tous les textes ont leur ligne de traduction (7 langues)', () => {
        const lines = src('assets/i18n/src/diagrammes-etonnants-b.tsv').split('\n').filter(l => l.trim()); assert.equal(lines[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl'); const fr = lines.slice(1).map(l => l.split(' ¦ ')[0]); assert.equal(new Set(fr).size, fr.length, 'doublons');
        for (const l of lines.slice(1)) { const c = l.split(' ¦ '); assert.ok(c.length === 8 && c.every(x => x.trim()), 'ligne incomplète : ' + l.slice(0, 80)); const v = s => (s.match(/\{\w+\}/g) || []).sort().join(); c.slice(1).forEach(x => assert.equal(v(x), v(c[0]), 'variables : ' + x)); [1, 3, 5, 6, 7].forEach(i => assert.ok(!/[«»]/.test(c[i]), 'guillemets français : ' + c[i])); }
        const known = new Set(fr), dir = path.join(appRoot, 'assets/i18n/src'); for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.tsv'))) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) { const c = l.split(' ¦ '); if (c.length >= 8) known.add(c[0].trim()); }
        const need = new Set(), add = s => { if (typeof s === 'string' && /[A-Za-zÀ-ÿ]{2}/.test(s)) need.add(s); }, opt = o => { add(o.label); (o.choices || []).forEach(x => add(Array.isArray(x) ? x[1] : '')); };
        for (const k of D.KINDS) { const d = K[k]; [d.label, d.help, d.multiWhy, ...Object.values(d.pieces), ...d.app.sources.map(x => x[1]), ...(d.animParams || []).map(x => x.label)].forEach(add); d.grids.forEach(g => { add(g.label); g.cols.forEach(opt); }); d.options.forEach(opt); }
        for (const [k, l] of Object.entries(D.LOOKS)) { const d = K[k], vus = new Set(vieux.diagramRender.KINDS[k].options.map(o => o.k)), P0 = vieux.diagramRender.KINDS[k].pieces || {}; d.options.filter(o => !vus.has(o.k) || o.k === 'look').forEach(opt); Object.entries(d.pieces).filter(([r]) => !P0[r]).forEach(([, n]) => add(n)); add(d.presets.find(p => p.id === l).label); D.SRC[k][3].forEach(x => add(x[1])); add(D.SRC[k][2]); (d.animParams || []).filter(p => p.key === 'avance').forEach(p => add(p.label)); }
        D.WORDS.forEach(w => add(w.reason)); add('Couleur selon'); for (const f of [DEF, BIG]) { const s = src('assets/js/' + f); for (const m of s.matchAll(/i18n\('((?:[^'\\]|\\.)*)'/g)) add(m[1]); for (const m of s.matchAll(/PM\('\w+', '([^']*)', '([^']*)'/g)) { add(m[1]); add(m[2]); } }
        for (const c of CINQ) { const s = c.ex(); add(s.o.title); (s.o.cats || '').split('|').forEach(add); if (c.n === 'balance' || c.n === 'disque') s.rows.forEach(r => add(r.label)); }
        const miss = [...need].filter(s => !known.has(s)); assert.deepEqual(miss, [], `${miss.length} textes sans traduction`);
    });
    console.log(`\n${passed} réussis, ${failed} ratés (${essais} réglages dessinés)`); process.exit(failed ? 1 : 0);
})();
