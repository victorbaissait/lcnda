/* 🎢 Mouvement (fonctions 13, 14, 16, 17, 18, 19 de docs/design/videos-evolution.html), sans navigateur puis, à la fin, dans l'app :
 *  heritage-diagram-course-mouvement.js, heritage-diagram-course-sorties.js, site-course-vive.js, et ce qu'ils ajoutent à heritage-anim-export.js.
 *  Avec les vrais calculs et les vrais dessins (app-course-core.js, heritage-diagram-course.js). Noms inventés seulement. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
/** une app en bac à sable ; more : charger aussi 🎢 (les dessins de la course, le mouvement, les sorties) */
function app(more = true, plus = []) {
    const sb = {window: {}, console, setTimeout, clearTimeout, Intl, TextEncoder, TextDecoder, URL, MutationObserver: class { observe() {} disconnect() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
        document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: () => ({}), head: null, body: {classList: {contains: () => false}}, documentElement: {lang: 'fr', classList: {contains: () => false}}}};
    sb.window.document = sb.document; sb.window.addEventListener = () => {}; vm.createContext(sb);
    const L = ['heritage-diagrams-render.js', 'heritage-diagram-lot17.js', 'heritage-diagram-perso.js', ...(more ? ['app-course-core.js', 'heritage-diagram-course.js', 'heritage-diagram-course-mouvement.js', 'heritage-diagram-course-sorties.js'] : [])];
    [...L, ...plus].forEach(f => vm.runInContext(src('assets/js/' + f), sb, {filename: f})); return sb.window.LCNDA_EXT;
}
const ext = app(), old = app(false), R = ext.diagramRender, CM = ext.courseMouvement, S = ext.courseSorties, V = require('../assets/js/site-course-vive.js'), X = require('../assets/js/heritage-anim-export.js');
const BAD = /Dessin impossible|NaN|undefined|Infinity|\[object/;
const rows = [[1800, 10, 5, 3], [1810, 11, 9, 4], [1820, 12, 14, 5], [1830, 13, 16, 20], [1840, 14, 18, 40]].flatMap(([y, a, b, c]) => [['MAZAUD', a], ['LACOMBE', b], ['DURAND', c]].map(([name, v]) => ({name, year: String(y), value: String(v)})));
const race = (o = {}, kind = 'barrace') => ({kind, o: {title: 'Naissances par famille', unit: 'naissances', source: 'Exemple inventé', course: {sources: [], show: 'one', calc: 'n', gap: 'smooth', top: 8, order: 'rank'}, motion: {dur: 20, hold: 2}, ...o}, rows: J(rows)});
const box = svg => svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
const place = (svg, k) => { const i = svg.indexOf(`data-course-place="${k}"`); return i < 0 ? '' : svg.slice(i, i + 1500); };

(async () => {
    await t('les anciens ⏩ et 🫧 : sans o.course ni o.motion, le même dessin qu’avant, au caractère près, à toutes les années', () => {
        for (const kind of ['barrace', 'bubblemove']) {
            const s = {kind, ...J(R.KINDS[kind].sample())}; assert.equal(CM.is(s), true); assert.equal(CM.on(s), false); assert.equal(CM.film(s), null);
            assert.equal(R.svg(J(s)), old.diagramRender.svg(J(s)), kind + ' à l’arrêt');
            const a = ext.diagramPerso.timeInfo(J(s)), b = old.diagramPerso.timeInfo(J(s)); assert.deepEqual(J(a.years), J(b.years));
            for (const y of a.years) assert.equal(R.svg(a.at(y)), old.diagramRender.svg(b.at(y)), `${kind} en ${y}`);
        }
        const z = {kind: 'columns', o: {title: 'x'}, series: [{name: 'a'}], rows: [{label: 'MAZAUD', s0: 3}]}; assert.equal(CM.is(z), false); assert.equal(R.svg(J(z)), old.diagramRender.svg(J(z)), 'les autres sortes ne bougent pas');
        assert.match(CM.html({kind: 'barrace', ...J(R.KINDS.barrace.sample())}), /data-cm-upgrade/); assert.doesNotMatch(CM.html({kind: 'barrace', ...J(R.KINDS.barrace.sample())}), /data-cm="dur"/, 'seulement le bouton tant qu’on n’est pas passé');
    });
    await t('✨ Passer à la nouvelle course : les chiffres ne changent pas, l’ancien diagramme n’est pas touché', () => {
        for (const kind of ['barrace', 'bubblemove']) { const s = {kind, ...J(R.KINDS[kind].sample())}, copy = J(s), n = CM.upgrade(s);
            assert.deepEqual(J(s), copy); assert.deepEqual(J(n.rows), copy.rows); assert.ok(n.o.course && n.o.motion); assert.equal(CM.on(n), true);
            const F = CM.film(n); assert.ok(F, kind + ' : un film'); for (const q of [0, .3, .5, 1]) { const v = F.svg(F.yearAt(F.dur * q)); assert.doesNotMatch(v, BAD, kind + ' ' + q); assert.match(v, /data-course-decor/); } }
        const c = {kind: 'barrace', ...J(R.KINDS.barrace.sample())}; c.o.cumul = true; assert.equal(CM.upgrade(c).o.course.calc, 'cumul', 'le total qui s’ajoute reste');
    });
    await t('13. le rythme : bornes, sens unique, douceur, ralentis, arrêt final, retour année → seconde', () => {
        const rg = [1800, 1900];
        for (const ease of CM.EASES) { let last = -1; for (let i = 0; i <= 200; i++) { const y = CM.warp(i / 200, {ease}, rg); assert.ok(y >= last - 1e-9 && y >= 1800 && y <= 1900, ease); last = y; } assert.equal(CM.warp(0, {ease}, rg), 1800); assert.ok(Math.abs(CM.warp(1, {ease}, rg) - 1900) < 1e-6); }
        assert.ok(Math.abs(CM.warp(.5, {ease: 'linear'}, rg) - 1850) < 1e-9); assert.ok(CM.warp(.05, {ease: 'inout'}, rg) < CM.warp(.05, {ease: 'linear'}, rg), 'départ plus doux');
        const m = {ease: 'linear', slow: [{from: 1840, to: 1850, k: 5}]}, at = y => CM.unwarp(y, m, rg); // 90 ans à 1, 10 ans à 5 : 140 parts
        assert.ok(Math.abs((at(1850) - at(1840)) - 50 / 140) < 1e-6); assert.ok(Math.abs(CM.warp(at(1847), m, rg) - 1847) < 1e-6);
        const n = CM.norm({dur: 'x', hold: -3, ease: 'zzz', slow: [{from: 1900, to: 1800}, null], bubbles: 'non', place: {'16:9': {title: {x: 99, y: null}}, autre: {}}}); assert.equal(n.dur, 20); assert.equal(n.hold, 0); assert.equal(n.ease, 'inout'); assert.equal(n.slow.length, 0); assert.equal(n.place['16:9'].title.x, 1.2);
        for (const v of [null, 3, 'x', []]) assert.equal(CM.norm(v).dur, 20);
        const F = CM.film(race()); assert.equal(F.total, 22); assert.equal(F.yearAt(21), 1840, 'la dernière image reste');
        const G = CM.film(race({time: {from: 1810, to: 1830}})); assert.deepEqual([G.from, G.to], [1810, 1830]);
    });
    await t('une image se calcule seule : la même, demandée dans n’importe quel ordre', () => {
        const same = s => s.replace(/crs\w+/g, 'crs'); const F = CM.film(race()), a = same(F.svg(1826.5)); F.svg(1801); F.svg(1839); assert.equal(same(F.svg(1826.5)), a); assert.equal(same(CM.film(race()).svg(1826.5)), a);
    });
    await t('les six sortes, trois formats exacts, fond transparent ; l’année n’est écrite qu’une fois', () => {
        for (const kind of CM.KINDS) { const s = {...J(ext.course.sample(kind === 'bubblemove' ? 'barrace' : kind)), kind}; if (kind === 'bubblemove') { Object.assign(s, J(R.KINDS.bubblemove.sample())); s.o = {...s.o, course: {sources: []}, motion: {dur: 10}}; }
            const F = CM.film(s); assert.ok(F, kind); for (const [f, wh] of Object.entries(CM.FORMATS)) { const v = F.svg(F.yearAt(F.dur * .4), {format: f}); assert.deepEqual(box(v), J(wh), kind + ' ' + f); assert.doesNotMatch(v, BAD, kind); assert.equal((v.match(/data-course-place="year"/g) || []).length, 1, kind); assert.doesNotMatch(v, /data-crs-year/, kind + ' : pas une deuxième année'); }
            assert.match(F.svg(F.to), /class="dg-bg"/); assert.doesNotMatch(F.svg(F.to, {transparent: true}), /class="dg-bg"/, kind + ' transparent'); }
    });
    await t('14. la carte du numéro 1 : le bon nom, depuis combien d’années ; année en compteur, cadran, frise ; tout se coupe', () => {
        const F = CM.film(race()); assert.match(place(F.svg(1805), 'leader'), />MAZAUD</); const end = place(F.svg(1840), 'leader'); assert.match(end, />DURAND</); assert.match(end, /40 naissances/); assert.match(end, /en tête depuis \d+ ans/);
        const L = CM.leaders(F.spec); assert.deepEqual(J(L.map(x => x.label)), ['MAZAUD', 'LACOMBE', 'DURAND']);
        const st = s => place(CM.film(race({motion: {year: {on: true, style: s}}})).svg(1820), 'year'); assert.match(st('count'), />1820</); assert.match(st('dial'), /<circle/); assert.match(st('frieze'), />1800<[\s\S]*>1840</);
        const no = CM.film(race({motion: {year: {on: false}, leader: {on: false}}})).svg(1820); assert.doesNotMatch(no, /data-course-place="(year|leader)"/);
    });
    await t('14. les bulles : proposées aux passages en tête, jamais ajoutées seules ; montrées à leur moment ; échappées', () => {
        const s = race(), L = CM.suggest(s); assert.equal(L.length, 2); assert.match(L[0].text, /LACOMBE dépasse MAZAUD/); assert.match(L[1].text, /DURAND dépasse LACOMBE/); assert.equal(s.o.motion.bubbles, undefined, 'rien d’ajouté');
        s.o.motion.bubbles = [L[0]]; assert.equal(CM.suggest(s).length, 1, 'une bulle prise n’est plus proposée');
        const F = CM.film(s); assert.doesNotMatch(F.svg(L[0].at - 1), /data-course-bubble/); assert.match(F.svg(L[0].at + 1), /data-course-bubble="0"/); assert.doesNotMatch(F.svg(1840), /data-course-bubble/, 'elle s’efface');
        const cut = CM.film(race({time: {from: 1810, to: 1830}, motion: {bubbles: [{at: 1805, text: 'avant'}, {at: 1810, text: 'au début'}, {at: 1835, text: 'après'}]}})); assert.match(cut.svg(1810.2), />au début</); for (const y of [1810.2, 1815, 1830]) assert.doesNotMatch(cut.svg(y), />(avant|après)</, 'une bulle d’une année qu’on ne montre pas, en ' + y);
        const b = race({motion: {bubbles: [{at: 1820, text: '<script>alert(1)</script>"&'}]}}); const v = CM.film(b).svg(1820.5); assert.doesNotMatch(v, /<script/); assert.match(v, /&lt;script/);
    });
    await t('14. une bulle qu’on n’a pas déplacée se pose là où elle ne cache ni nom ni chiffre, et n’en bouge plus ; déplacée, elle reste où on l’a mise', () => {
        /** les textes d'une image et le cadre de la bulle, avec leur boîte (mesure à part de celle de l'app) */
        const boxes = svg => { const st = [[0, 0, 1, '']], out = [], n = (a, q) => Number((a.match(new RegExp(` ${q}="(-?[\\d.]+)"`)) || [])[1]) || 0; for (const [, end, tag, a, self, tx] of svg.matchAll(/<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>([^<]*)/g)) { if (end) { if (st.length > 1) st.pop(); continue; }
            let [X, Y, K, who] = st.at(-1); const tr = (a.match(/ transform="([^"]*)"/) || [])[1] || ''; for (const [, op, v] of tr.matchAll(/(translate|scale)\(([^)]*)\)/g)) { const q = v.split(/[\s,]+/).map(Number); if (op === 'translate') { X += q[0] * K; Y += (q[1] || 0) * K; } else K *= q[0]; } who = (a.match(/ data-course-place="(\w+)"/) || [])[1] || who;
            if (tag === 'text' && tx.trim() && who !== 'bubble' && !/rotate/.test(tr)) { const f = n(a, 'font-size') * K, w = tx.trim().length * f * .5, x = X + n(a, 'x') * K - (/anchor="end"/.test(a) ? w : /anchor="middle"/.test(a) ? w / 2 : 0); out.push({t: tx.trim(), x, y: Y + n(a, 'y') * K - f * (/baseline="(middle|central)"/.test(a) ? .4 : .72), w, h: f * .72}); }
            if (tag === 'rect' && who === 'bubble') out.bubble = {x: X + n(a, 'x') * K, y: Y + n(a, 'y') * K, w: n(a, 'width') * K, h: n(a, 'height') * K}; if (!self) st.push([X, Y, K, who]); } return out; };
        const over = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1; let seen = 0;
        for (const kind of CM.KINDS) { const s = CM.upgrade({kind, ...J(R.KINDS[kind].sample())}), F0 = CM.film(s), y0 = F0.yearAt(F0.dur * .45); s.o.motion = {...s.o.motion, bubbles: [{at: y0, text: 'DURAND-VALOMBRE dépasse MAZAUD-LACOMBE'}]}; const F = CM.film(s), t0 = F.secOf(y0);
            for (const [format, [W, H]] of Object.entries(CM.FORMATS)) { let home = null; for (const d of [2, 0, 1, 3]) { const b = boxes(F.svg(F.yearAt(t0 + .1 + d), {format})), c = b.bubble; assert.ok(c, `${kind} ${format} : la bulle est montrée`); assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= W && c.y + c.h <= H, `${kind} ${format} : dans l’image`); assert.deepEqual(b.filter(x => over(c, x)).map(x => x.t), [], `${kind} ${format} : la bulle cache un texte`); if (home) assert.deepEqual(c, home, `${kind} ${format} : elle ne bouge pas`); home = c; seen++; } }
            const mine = {...s, o: {...s.o, motion: {...s.o.motion, bubbles: [{...s.o.motion.bubbles[0], pos: {'16:9': {x: .5, y: .5}}}]}}}, c = boxes(CM.film(mine).svg(y0 + .5, {format: '16:9'})).bubble; assert.ok(Math.abs(c.x + c.w / 2 - 640) < 1 && Math.abs(c.y + c.h / 2 - 360) < 1, kind + ' : là où on l’a mise'); const was = boxes(F.svg(y0 + .5, {format: '16:9'})).bubble; assert.deepEqual([c.w, c.h], [was.w, was.h], kind + ' : elle garde sa forme'); }
        // trois bulles qui se suivent de près : on les lit toutes les trois, chacune reste où elle est arrivée
        const all = svg => Object.fromEntries([...svg.matchAll(/data-course-bubble="(\d+)"[^>]*><rect[^>]*\/><rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map(([, i, x, y, w, h]) => [i, {x: +x, y: +y, w: +w, h: +h}]));
        for (const kind of CM.KINDS) { const s = CM.upgrade({kind, ...J(R.KINDS[kind].sample())}), F0 = CM.film(s), at = d => F0.yearAt(F0.dur * .4 + d); s.o.motion = {...s.o.motion, bubbles: [{at: at(1), text: 'MAZAUD dépasse LACOMBE'}, {at: at(0), text: 'DURAND-VALOMBRE dépasse MAZAUD-LACOMBE'}, {at: at(2), text: 'VALOMBRE dépasse DURAND'}]}; const F = CM.film(s), t0 = F.dur * .4;
            for (const format of Object.keys(CM.FORMATS)) { const v = all(F.svg(F.yearAt(t0 + 2.6), {format})), L = Object.values(v); assert.equal(L.length, 3, `${kind} ${format}`); L.forEach((p, i) => L.slice(i + 1).forEach(q => assert.ok(!over(p, q), `${kind} ${format} : une bulle en cache une autre ${JSON.stringify(v)}`))); const one = all(F.svg(F.yearAt(t0 + .5), {format})); assert.deepEqual(Object.keys(one), ['1']); assert.deepEqual(one[1], v[1], `${kind} ${format} : la première ne bouge pas quand les autres arrivent`); } }
        assert.equal(seen, 72); // sa taille seule : la place reste choisie toute seule (les autres morceaux, eux, ont besoin d'une place)
        const k = CM.norm({place: {'16:9': {bubble: {k: 1.5}, year: {k: 2}}}}).place['16:9']; assert.deepEqual(J(k), {bubble: {k: 1.5}}); const g = CM.film(race({motion: {bubbles: [{at: 1812, text: 'ici'}], place: {'16:9': {bubble: {k: 2}}}}})), h = CM.film(race({motion: {bubbles: [{at: 1812, text: 'ici'}]}})); assert.ok(boxes(g.svg(1813, {format: '16:9'})).bubble.h > 1.8 * boxes(h.svg(1813, {format: '16:9'})).bubble.h);
    });
    await t('14. la carte du premier : d’office partout, sauf sur des bulles 🫧, où on la met si on veut', () => {
        const s = CM.upgrade({kind: 'bubblemove', ...J(R.KINDS.bubblemove.sample())}), has = x => /data-course-place="leader"/.test(CM.film(x).svg(CM.film(x).to)), box1 = x => (CM.html(x).match(/<input[^>]*data-cm="leader"[^>]*>/) || [''])[0]; assert.ok(box1(s)); assert.equal(has(s), false); assert.doesNotMatch(box1(s), / checked/);
        const y = {...s, o: {...s.o, motion: {...s.o.motion, leader: {on: true}}}}; assert.equal(has(y), true); assert.match(box1(y), / checked/); const bare = {...s, o: {...s.o, motion: {dur: 20}}}; assert.equal(has(bare), false, 'rien de réglé : pas de carte'); assert.doesNotMatch(box1(bare), / checked/); assert.equal(has(race()), true); assert.match(box1(race()), / checked/); assert.equal(has(race({motion: {leader: {on: false}}})), false);
    });
    await t('un nom retiré de ce qui sort (un vivant) : ni barre, ni carte, ni bulle', () => {
        const s = race(), L = CM.suggest(s); s.o.motion.bubbles = J(L); assert.match(CM.film(s).svg(L[1].at + .5), /DURAND/);
        const out = {...s, rows: s.rows.filter(r => r.name !== 'DURAND')}, F = CM.film(out); for (let y = 1800; y <= 1840; y += 2) assert.doesNotMatch(F.svg(y), /DURAND/, 'en ' + y);
        // celui qui est dépassé non plus : « A dépasse B » nomme aussi B
        assert.ok(L.every(b => b.other && b.other !== b.key), JSON.stringify(L)); const over = L.find(b => /LACOMBE/.test(b.text) && !/^LACOMBE/.test(b.text)); assert.ok(over, JSON.stringify(L.map(b => b.text))); assert.match(CM.film(s).svg(over.at + .5), new RegExp('data-course-bubble'));
        const G = CM.film({...s, rows: s.rows.filter(r => r.name !== 'LACOMBE')}); for (let y = 1800; y <= 1840; y += 1) assert.doesNotMatch(G.svg(y), /LACOMBE/, 'dépassé, en ' + y);
    });
    await t('16. une place par format : le titre, l’année, la carte et les images bougent, seulement dans ce format', () => {
        const im = 'data:image/png;base64,iVBORw0KGgo=', s = race({motion: {place: {'16:9': {title: {x: .5, y: .9}, year: {x: .3, y: .5}, images: {x: .1, y: 0}}}}}); s.rows.forEach(r => { r.img = im; }); const F = CM.film(s), a = F.svg(1820, {format: '16:9'}), b = F.svg(1820, {format: '1:1'});
        assert.match(a, /<g class="dg-title" data-course-place="title" transform="translate/); assert.doesNotMatch(b, /<g class="dg-title" data-course-place="title" transform/);
        assert.match(place(a, 'year'), /x="384" y="360"/); assert.match(a, /data-course-place="images" transform="translate\(128 0\)"/); assert.doesNotMatch(b, /data-course-place="images" transform/);
        const p = race({motion: {bubbles: [{at: 1820, text: 'ici', pos: {'9:16': {x: .5, y: .1}}}]}}), G = CM.film(p); assert.notEqual(place(G.svg(1820.5, {format: '9:16'}), 'bubble'), place(G.svg(1820.5, {format: '16:9'}), 'bubble'));
    });
    await t('16. « 🎨 Refaire le dessin » : un titre repéré, réécrit, déplacé ou remplacé garde sa place et ses repères ; une seule marque', () => {
        const n = (v, k) => v.split(k).length - 1, T0 = '<svg viewBox="0 0 1000 500"><g class="dg-title" data-rk="titre" data-pn="Le titre"><text x="500" y="30">A</text></g><g data-course-img="MAZAUD" opacity="0.5" data-rk="a:m"><image x="1"/></g></svg>', P = {title: {x: .2, y: .5, k: 2}, images: {x: .1, y: 0}};
        const a = CM.placeAll(T0, {}, 1000, 500), b = CM.placeAll(T0, P, 1000, 500);
        assert.ok(a.includes('<g class="dg-title" data-rk="titre" data-pn="Le titre" data-course-place="title"><text x="500"'), a); assert.ok(a.includes('<g data-course-img="MAZAUD" opacity="0.5" data-rk="a:m" data-course-place="images"><image'), a);
        assert.ok(b.includes('<g class="dg-title" data-rk="titre" data-pn="Le titre" data-course-place="title" transform="translate(-800 190) scale(2)">'), b); assert.ok(b.includes('data-rk="a:m" data-course-place="images" transform="translate(100 0)">'), b);
        assert.equal(CM.placeAll(a, {}, 1000, 500), a, 'une seule fois'); assert.equal(CM.placeAll(b, P, 1000, 500), b, 'une seule fois, placé');
        assert.ok(CM.placeAll('<svg viewBox="0 0 1000 500"><g class="dg-title" transform="rotate(3)"><text x="500" y="30">A</text></g></svg>', P, 1000, 500).includes('transform="translate(-800 190) scale(2) rotate(3)"'), 'un seul transform, l’ancien est gardé');
        const f = 'app-refaire-core.js'; if (!fs.existsSync(path.join(appRoot, 'assets/js', f))) return console.log('  — ' + f + ' absent : la suite est sautée');
        const e = app(true, [f]), R2 = e.diagramRender, M2 = e.courseMouvement; if (!R2.marked) return console.log('  — R.marked absent : la suite est sautée');
        const bare = v => v.replace(/ data-rk="[^"]*"/g, '').replace(/( id="|url\(#| data-geo-wait=")[\w-]+/g, '$1…'), // les identifiants changent à chaque dessin
             twice = /<g[^>]* transform="[^"]*"[^>]* transform="/, png = 'data:image/png;base64,iVBORw0KGgo=';
        for (const kind of M2.KINDS) { const s = M2.upgrade({kind, ...J(R2.KINDS[kind].sample())}); s.o.title = 'Essai de titre'; s.o.format = M2.KEYF['16:9']; s.o.motion.place = {'16:9': {title: {x: .3, y: .5}}};
            const m = R2.marked(() => R2.svg(s)); assert.ok(m.pieces.some(p => p.key === 'titre'), kind + ' : le titre est un morceau'); assert.equal(bare(m.out), bare(R2.svg({...s, o: {...s.o, __rd: 1}})), kind + ' : le même dessin, les repères en plus');
            const at = v => (v.match(/<g class="dg-title"[^>]*data-course-place="title" transform="([^"]*)"/) || [])[1], home = at(R2.svg(s)); assert.ok(home, kind);
            for (const [w, ch] of Object.entries({texte: {t: 'Autre titre'}, deplace: {dx: 33}, image: {img: {href: png}}, ronde: {img: {href: png, shape: 'round'}}})) { const v = R2.svg({...s, o: {...s.o, rd: {m: {titre: ch}}}}); assert.doesNotMatch(v, BAD, kind + ' ' + w); assert.equal(n(v, 'data-course-place="title"'), 1, kind + ' ' + w); assert.doesNotMatch(v, twice, kind + ' ' + w); assert.equal(at(v), home, kind + ' ' + w + ' : la place choisie'); } }
    });
    await t('le papier, les vignettes et le Studio d’animation prennent la même image (année à l’arrêt, pas fins)', () => {
        const v = R.svg(race({at: 1820, format: '169'})); assert.match(place(v, 'year'), />1820</); assert.deepEqual(box(v), [1280, 720]); assert.match(place(R.svg(race()), 'year'), />1840</);
        const TI = ext.diagramPerso.timeInfo(race()); assert.ok(TI.years.length >= 200 && TI.years.length <= 601); assert.equal(TI.years[0], 1800); assert.equal(TI.years.at(-1), 1840); assert.match(place(R.svg(TI.at(1812.5)), 'year'), />1812</);
        const H = CM.html(race()); ['dur', 'hold', 'ease', 'leader', 'year', 'enter', 'exit', 'overtake'].forEach(k => assert.match(H, new RegExp(`data-cm="${k}"`), k)); assert.match(H, /Réglages avancés/); assert.doesNotMatch(H, BAD);
        assert.match(CM.html({...race(), rows: []}), /Pas encore de dates/);
    });
    await t('17. le GIF et la vidéo WebM à fond transparent ; sans transparence, les mêmes octets qu’avant', () => {
        const w = 4, h = 2, f = new Uint8ClampedArray(w * h * 4).fill(255); for (let i = 0; i < 4; i++) f.set([200, 30, 30, i < 2 ? 0 : 255], i * 4);
        const a = X.gif({w, h, frames: [f], delay: 8}), b = X.gif({w, h, frames: [f], delay: 8, transparent: true}), gce = u => { for (let i = 0; i < u.length; i++) if (u[i] === 0x21 && u[i + 1] === 0xF9) return [...u.slice(i + 3, i + 7)]; };
        assert.deepEqual(gce(a), [4, 8, 0, 0]); assert.deepEqual(gce(b), [9, 8, 0, 255]);
        const fr = [{data: Uint8Array.of(1, 2), ts: 0, key: true}, {data: Uint8Array.of(3), ts: 33333, key: false}], has = (u, ...x) => Buffer.from(u).includes(Buffer.from(x));
        const p = X.webm({w: 64, h: 36, frames: fr, durationMs: 66}), q = X.webm({w: 64, h: 36, frames: fr.map(x => ({...x, alpha: Uint8Array.of(9, 9)})), durationMs: 66});
        assert.ok(!has(p, 0x53, 0xC0) && !has(p, 0x75, 0xA1)); assert.ok(has(q, 0x53, 0xC0, 0x81, 1), 'AlphaMode'); assert.ok(has(q, 0x55, 0xEE, 0x81, 1)); assert.ok(has(q, 0x75, 0xA1)); assert.ok(has(q, 0xFB, 0x81, 256 - 33), 'l’image d’avant est dite'); assert.ok(has(q, 0xA5, 0x82, 9, 9));
    });
    await t('18. chaque outil reçoit ce qu’il sait prendre : le film s’il peut, sinon le dessin, l’image, les chiffres', () => {
        const mk = (key, ...kinds) => ({key, kinds, group: key, ready: () => key !== 'eteint'}), P = S.planOf([mk('montage-new', 'image', 'video'), mk('layout', 'image', 'svg'), mk('keynote', 'image', 'text', 'rows'), mk('sheet', 'rows'), mk('retouch', 'image'), mk('scanner', 'image'), mk('eteint', 'video'), mk('mots', 'text')]);
        assert.deepEqual(J(P.map(x => [x.t.key, x.kind])), [['montage-new', 'video'], ['layout', 'svg'], ['keynote', 'image'], ['sheet', 'rows'], ['retouch', 'image']]);
        const r = S.rowsOf(race()); assert.equal(r.length, 16); assert.deepEqual(J(r[1]), ['MAZAUD', '1800', '10']);
    });
    await t('18. dans le Studio d’animation, une course et un ancien ⏩ sont relus sans les vivants', async () => {
        const e = app(true, ['heritage-anim-render.js']), seen = []; e.diagramsInternals = {resolveLive: async (s, ro) => { seen.push([s.kind, !!ro?.share]); return {...s, rows: s.rows.filter(r => !ro?.share || r.name !== 'DURAND')}; }}; // DURAND : « vivant », montré à l'écran seulement
        const past = race(); delete past.o.course; delete past.o.motion; const st = await e.animRender.prepare({id: 'a', type: 'diagram', dur: 3, spec: race()}, 640, 360), sp = await e.animRender.prepare({id: 'b', type: 'diagram', dur: 3, spec: past}, 640, 360);
        assert.deepEqual(seen, [['barrace', true], ['barrace', true]]); const last = e.diagramRender.svg(st.time.at(1840)); assert.match(last, /MAZAUD/); assert.doesNotMatch(last, /DURAND/); const was = e.diagramRender.svg(sp.time.at(1840)); assert.match(was, /MAZAUD/); assert.doesNotMatch(was, /DURAND/);
    });
    let PK = null;
    await t('19. la page à manipuler : le lecteur redonne chaque image, glisse entre deux, rien d’extérieur', async () => {
        for (const kind of CM.KINDS) { const s = {...J(ext.course.sample(kind === 'bubblemove' ? 'barrace' : kind)), kind}; if (kind === 'bubblemove') { Object.assign(s, J(R.KINDS.bubblemove.sample())); s.o = {...s.o, course: {sources: []}, motion: {dur: 10}}; }
            const P = await S.packOf(s), c = J(P); assert.ok(V.ok(c), kind); assert.ok(JSON.stringify(c).length < 6e6); if (kind === 'barrace') PK = c;
            assert.equal(V.yearAt(c, c.dur), Math.floor(CM.film(s).to)); for (const q of [0, .21, .5, .777, 1]) { const v = V.svgAt(c, c.dur * q, 'u1-'); assert.match(v, /^<svg/); assert.doesNotMatch(v, /[\uE000-\uE003]|NaN|undefined|data-|\son\w+=/, kind); assert.equal((v.match(/<g\b/g) || []).length, (v.match(/<\/g>/g) || []).length, kind); }
            assert.match(V.svgAt(c, c.dur, 'u'), /<title>/, kind + ' : les chiffres au survol'); }
        const js = src('assets/js/site-course-vive.js'), h = S.pageHtml(PK, js, {title: '<b>MAZAUD</b>', lang: 'fr'}); assert.match(h, /default-src 'none'/); assert.match(h, /&lt;b&gt;MAZAUD/); assert.equal((h.match(/<\/script>/g) || []).length, 1); assert.doesNotMatch(h.replace(/http:\/\/www\.w3\.org\/\S+/g, ''), /https?:\/\//);
        const evil = S.pack([{year: 1, svg: '<svg viewBox="0 0 10 10"><script>alert(1)</script><rect x="1" onclick="a()" style="fill:url(http://x.example/a)"/><image href="http://x.example/a.png"/><text>&lt;b&gt;</text></svg>'}, {year: 2, svg: '<svg viewBox="0 0 10 10"></svg>'}], {}); assert.doesNotMatch(JSON.stringify(evil), /script|alert|onclick|x\.example/); assert.match(V.svgAt(evil, 0, 'u'), /&lt;b&gt;/);
        assert.equal(V.ok({...PK, t: ['<svg><script>1</script></svg>']}), false); assert.equal(V.ok({...PK, t: ['<svg onload="x"></svg>']}), false); assert.equal(V.ok({}), false); assert.equal(V.svgAt({t: ['<image href="\uE003"/>'], s: ['https://x.example/a.png'], f: [[0, 1, [], [0]], [0, 2, [], [0]]], dur: 1}, 0, 'u'), '<image href=""/>');
    });
    await t('19. le site publié : la course part avec son lecteur ; un vivant ou un paquet douteux ne part pas', async () => {
        const os = require('node:os'), net = require('node:net'), {spawn, spawnSync} = require('node:child_process'), {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server'), php = findPhp([devBundledPhp()]), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-course-'));
        const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_APP_SECRET: 'essai-0123456789'}; fs.mkdirSync(env.GENEALOGY_MEDIA_DIR); let proc = null;
        try {
            const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; db()->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Zoé','VALOMBRE','female','living')"); echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env}); assert.match(r.stdout, /ok$/, r.stderr);
            const port = await new Promise(res => { const n = net.createServer(); n.listen(0, '127.0.0.1', () => { const q = n.address().port; n.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/api.php?action=`, H = {'x-carnet-secret': env.GENEALOGY_APP_SECRET};
            proc = spawn(php, [...phpRuntimeArgs(php), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
            let boot = null; for (let i = 0; i < 150 && !boot; i++) { try { boot = await fetch(base + 'bootstrap', {headers: H}); } catch (_) { await new Promise(x => setTimeout(x, 100)); } }
            const cookie = (boot.headers.get('set-cookie') || '').split(';')[0], csrf = (await boot.json()).csrf, P = await S.packOf(race(), {limit: 1.5e6}), still = P.still; delete P.still;
            const post = async data => { const q = await fetch(base + 'save_website', {method: 'POST', headers: {...H, cookie, 'Content-Type': 'application/json'}, body: JSON.stringify({name: 'Essai', data, csrf})}), v = await q.json(); assert.equal(q.status, 200, JSON.stringify(v).slice(0, 300)); return v.result?.id || v.id; };
            const site = (c, d = 7) => ({v: 1, pages: [{id: 'a', name: 'Accueil', slug: 'index', html: `<div data-lc-block="diagram" data-diagram="${d}"></div>`}], css: '', js: '', theme: {}, settings: {title: 'Essai'}, frozen: {['diagram:' + d]: still, 'course:7': c}});
            const out = async c => { const id = await post(site(c)); return (await (await fetch(base + 'website_export&format=html&id=' + id, {headers: {...H, cookie}})).text()); };
            const good = await out(P), un = v => v.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), m = good.match(/class="lc-course-vive" data-course="([^"]*)"/); assert.ok(m, good.slice(0, 600)); const c = JSON.parse(un(m[1]));
            assert.ok(V.ok(c)); assert.equal(V.svgAt(c, 7.3, 'z'), V.svgAt(J(P), 7.3, 'z'), 'le même dessin après le serveur'); assert.match(good, /Course animée à manipuler/, 'le lecteur est dans la page');
            const zip = Buffer.from(await (await fetch(base + 'website_export&id=' + await post(site(P)), {headers: {...H, cookie}})).arrayBuffer()); assert.ok(zip.includes('js/course-lcnda.js'), 'le lecteur est dans le .zip');
            const ch = f => ({...J(P), t: J(P).t.map(f)}); for (const [w, b] of Object.entries({script: ch(x => x.replace('</svg>', '<script>1</script></svg>')), evenement: ch(x => x.replace('<svg', '<svg onload="a()"')), adresse: ch(x => x.replace('</svg>', '<image href="https://x.example/a.png"/></svg>')), renvoi: {...J(P), f: [[99, 1, [], []], [99, 2, [], []]]}})) assert.doesNotMatch(await out(b), /lc-course-vive" data-course/, w);
            const z = J(P); z.s[z.f[3][3][0]] = 'Zoé VALOMBRE'; const v = await out(z); assert.doesNotMatch(v, /Zoé|lc-course-vive" data-course/, 'une personne vivante nommée : la course ne part pas');
        } finally { proc?.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
    });
    await t('le code : un seul lecteur ▶ et un seul bouton vidéo, pas de confirm / prompt / alert, rien en ligne', () => {
        for (const f of ['heritage-diagram-course-mouvement.js', 'heritage-diagram-course-sorties.js', 'site-course-vive.js']) { const s = src('assets/js/' + f); assert.doesNotMatch(s, /\b(confirm|prompt|alert)\(|\beval\(|new Function/, f); assert.doesNotMatch(s.replace(/http:\/\/www\.w3\.org\/\S+/g, ''), /https?:\/\/(?!x)[a-z]/, f); assert.doesNotMatch(s, /➕|Personne #|fiche n°/, f); }
        assert.doesNotMatch(src('assets/js/heritage-diagram-course-mouvement.js'), /MediaRecorder|requestAnimationFrame/); assert.equal((src('assets/js/heritage-diagram-perso.js').match(/data-dgp-video title/g) || []).length, 1);
        const I = src('index.php'), at = f => I.indexOf('assets/js/' + f); assert.ok(at('heritage-diagram-course-mouvement.js') > at('heritage-diagram-course.js') && at('heritage-diagram-course.js') > 0); assert.ok(at('heritage-diagram-course-sorties.js') > at('heritage-diagram-theme-survol.js'));
    });
    await browserPart();
    console.log(`\n${passed} réussis, ${failed} échoué(s)`); process.exit(failed ? 1 : 0);
})();

/* ═════ Navigateur (NO_BROWSER=1 pour le sauter) : une base d'essai à part, jamais les données de l'utilisateur ═════ */
async function browserPart() {
    if (process.env.NO_BROWSER) return console.log('— NO_BROWSER : navigateur sauté');
    let chromium = null; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (_) {} }
    if (!chromium) return console.log('— Playwright absent : navigateur sauté');
    const os = require('node:os'), net = require('node:net'), {spawn, spawnSync} = require('node:child_process'), {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server'), php = findPhp([devBundledPhp()]), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-course-nav-')), SH = process.env.SHOTS;
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'}; fs.mkdirSync(env.GENEALOGY_MEDIA_DIR);
    const seed = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; db()->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_start) VALUES('Jean','MAZAUD','male','deceased',1)"); echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (!/ok$/.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await new Promise(res => { const n = net.createServer(); n.listen(0, '127.0.0.1', () => { const q = n.address().port; n.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, [...phpRuntimeArgs(php), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'}), browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        for (const [label, opts] of [['1440 px', {viewport: {width: 1440, height: 900}, acceptDownloads: true}], ['390 px sombre, mouvements réduits', {viewport: {width: 390, height: 844}, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce', acceptDownloads: true}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], stuck = [], big = label === '1440 px', tag = big ? 'grand' : 'petit'; p.setDefaultTimeout(60000); p.setDefaultNavigationTimeout(300000); // machine chargée : on attend, on ne vérifie pas moins
            p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); await p.goto(base, {waitUntil: 'domcontentloaded'});
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramsInternals && window.LCNDA_EXT?.courseSorties?.openExport && window.LCNDA_EXT?.animExport && window.LCNDA_EXT?.sendTargets, null, {timeout: 300000});
            if (!big) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async n => { if (SH) { fs.mkdirSync(SH, {recursive: true}); await p.screenshot({path: path.join(SH, `cm-${n}-${tag}.png`)}).catch(() => {}); } }, D = '.h-dg-dlg ', prev = () => p.$eval(D + '[data-dg-preview]', e => e.innerHTML);
            // un vrai clic ; s'il est impossible (caché dessous), l'essai continue et le dit à la fin
            const click = async q => { try { await p.locator(q).first().click({timeout: 20000}); } catch (e) { if (!await p.$(q)) throw e; stuck.push(q); await p.$eval(q, x => x.click()); } };
            const closeAll = () => p.evaluate(() => { document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }); });
            const open = async (s, tab = 'motion') => { await closeAll(); await p.evaluate(x => { window.LCNDA_EXT.openDiagramEditor(null, {spec: x, name: 'Essai'}); }, s); await p.waitForSelector(D + '[data-dg-preview] svg'); if (tab) { await click(D + `[data-dg-tab="${tab}"]`); await p.waitForSelector(D + '.cm'); } };
            const side = async w => { assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'rien ne déborde : ' + w); assert.deepEqual(await p.$$eval('.h-dg-dlg .cm *', l => l.filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className || e.tagName).slice(0, 5)), [], 'dans l’onglet : ' + w); };
            const until = async (fn, what, ms = 60000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('attente : ' + what); await p.waitForTimeout(250); } };
            await t(`navigateur : l’ancienne course garde son dessin, « ✨ Passer à la nouvelle course », puis ↶ (${label})`, async () => {
                const s = race(); delete s.o.course; delete s.o.motion; await open(s, ''); const before = await prev(); await click(D + '[data-dg-tab="motion"]'); await p.waitForSelector(D + '[data-cm-upgrade]'); assert.equal(await p.$$eval(D + '[data-course-decor]', l => l.length), 0, 'rien de nouveau tant qu’on ne l’a pas demandé'); assert.equal((await prev()).replace(/\d+/g, '0'), before.replace(/\d+/g, '0')); await shot('ancienne');
                await click(D + '[data-cm-upgrade]'); await p.waitForSelector(D + '[data-cm="dur"]'); await p.waitForSelector(D + '[data-course-place="leader"]', {state: 'attached'}); await side('après'); await shot('onglet');
                await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => x.getClientRects().length && /Annuler/.test(x.textContent) && !x.matches('[data-dg-undo]')).pop(); if (!b) throw new Error('pas de ↶ Annuler'); b.click(); }); await p.waitForSelector(D + '[data-cm-upgrade]'); assert.ok(!(await p.$eval('.h-dg-dlg', d => d._spec())).o.motion, 'revenu comme avant');
            });
            await t(`navigateur : 13. rythme, 14. bulles proposées puis relues, cadran (${label})`, async () => {
                await open(race()); await click(D + '[data-cm-sug]'); await p.waitForSelector(D + '[data-cm-sugok]'); assert.equal(await p.$$eval(D + '.crm-bub', l => l.length), 0, 'rien n’est ajouté tout seul'); await shot('proposees'); await click(D + '[data-cm-sugok]'); await p.waitForSelector(D + '.crm-bub'); await click(D + '[data-cm-see="0"]'); await p.waitForSelector(D + '[data-course-place="bubble"]', {state: 'attached'});
                await click(D + '[data-cm="ystyle"][value="dial"]'); await p.waitForSelector(D + '[data-course-place="year"] circle', {state: 'attached'}); assert.doesNotMatch(await prev(), BAD); await side('bulles'); await shot('bulles');
                if (!await p.$eval(D + '.crm-adv', d => d.open)) await click(D + '.crm-adv > summary'); /* (la section reste ouverte d’une fenêtre à l’autre) */ await click(D + '[data-cm-sadd]'); await p.waitForSelector(D + '.crm-slow'); await side('avancé'); await shot('avance'); assert.equal((await p.$eval('.h-dg-dlg', d => d._spec())).o.motion.slow.length, 1);
            });
            await t(`navigateur : ▶ lit la course, ⏸ l’arrête ; un seul lecteur, un seul bouton vidéo (${label})`, async () => {
                await open(race()); const y = () => p.$eval(D + '[data-course-place="year"]', e => e.textContent); assert.equal(await p.$$eval(D + '[data-dgp-video]', l => l.length), 1); assert.equal(await p.$$eval(D + '[data-dgp-p]', l => l.length), 1);
                await click(D + '[data-dgp-p]'); const a = await prev(); await until(async () => (await prev()) !== a, 'ça bouge'); const b0 = await y(); await until(async () => (await y()) !== b0, 'les années avancent'); await click(D + '[data-dgp-p]'); await p.waitForTimeout(600); const b = await y(); await p.waitForTimeout(2500); assert.equal(await y(), b, 'arrêté'); await shot('lecture');
            });
            await t(`navigateur : 16. placer à la souris et au clavier, une place par format (${label})`, async () => {
                const vb = f => p.waitForFunction(k => { const v = document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.viewBox.baseVal; return v && (k === '1:1' ? v.width === v.height : v.width < v.height); }, f);
                await open(race()); await click(D + '[data-cm-fmt="1:1"]'); await vb('1:1'); await p.waitForTimeout(1200);
                const sel = D + '[data-course-place="leader"]', at = () => p.$eval(sel, e => { const s = e.ownerSVGElement.getBoundingClientRect(), r = e.getBoundingClientRect(); return [(r.x - s.x) / s.width, (r.y - s.y) / s.height]; }).catch(() => [9, 9]); await p.locator(sel).scrollIntoViewIfNeeded(); const a = await at(), r = await p.locator(sel).boundingBox(), dx = big ? 60 : 30, dy = big ? 50 : 25;
                await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 - dx, r.y + r.height / 2 - dy, {steps: 4}); await p.mouse.up(); await until(async () => (await p.$eval('.h-dg-dlg', d => d._spec())).o.motion.place?.['1:1']?.leader, 'la place est gardée'); await p.waitForTimeout(1500); const b = await at(); assert.ok(b[0] < a[0] - .02 && b[1] < a[1] - .02, JSON.stringify([a, b]));
                await p.focus(sel); await p.keyboard.press('Shift+ArrowRight'); await until(async () => { const c = await at(); return c[0] < 5 && c[0] > b[0] + .01; }, 'au clavier'); await shot('carre');
                await click(D + '[data-cm-fmt="9:16"]'); await vb('9:16'); assert.equal(await p.$$eval(D + '[data-cm-unplace]', l => l.length), 0, 'rien n’a bougé en vertical'); await p.waitForTimeout(1200); await side('vertical'); await shot('vertical'); await click(D + '[data-cm-fmt="1:1"]'); await p.waitForSelector(D + '[data-cm-unplace]');
                // une bulle s'est posée toute seule : la première flèche part de là où on la voit, et elle garde sa forme
                await open(race({format: 'carre', motion: {dur: 20, hold: 2, bubbles: [{at: 1840, text: 'DURAND dépasse LACOMBE'}]}})); const bub = D + '[data-course-place="bubble"]', mid = () => p.$eval(bub, g => { const r = g.querySelectorAll('rect')[1], v = g.ownerSVGElement.viewBox.baseVal, n = k => Number(r.getAttribute(k)); return [(n('x') + n('width') / 2) / v.width, (n('y') + n('height') / 2) / v.height, n('width')]; }).catch(() => [9, 9, 0]);
                await p.waitForSelector(bub, {state: 'attached'}); await p.waitForTimeout(1200); const q0 = await mid(); assert.ok(q0[0] < 1, 'la bulle est là'); await p.focus(bub); await p.keyboard.press('ArrowRight'); await until(async () => (await p.$eval('.h-dg-dlg', d => d._spec())).o.motion.bubbles[0].pos?.['1:1'], 'la place de la bulle est gardée');
                await until(async () => { const q = await mid(); return Math.abs(q[0] - q0[0] - .005) < .002 && Math.abs(q[1] - q0[1]) < .002 && Math.abs(q[2] - q0[2]) < .2; }, 'elle part de là où elle était, sans changer de forme'); await shot('bulle-placee');
            });
            await t(`navigateur : 18. 📤 le menu commun ; le film part au montage, l’image au traitement de texte, les chiffres au tableur (${label})`, async () => {
                await open(race({motion: {dur: 2, hold: .5}})); await p.evaluate(() => { const E = window.LCNDA_EXT; window.__got = {}; E.openAvEditor = E.newMontage = (...a) => { window.__got.film = JSON.stringify(a); }; E.openTextDoc = (...a) => { window.__got.image = JSON.stringify(a); }; E.openRowsInSheet = (...a) => { window.__got.rows = JSON.stringify(a); }; });
                const menu = async re => { await click(D + '[data-cm-send]:not([disabled])'); await p.waitForFunction(() => [...document.querySelectorAll('button, [role="menuitem"]')].some(b => b.getClientRects().length && /Studio d’animation/.test(b.textContent) && /en film/.test(b.textContent))); if (re) await p.evaluate(x => { const b = [...document.querySelectorAll('button, [role="menuitem"]')].find(e => e.getClientRects().length && e.textContent.includes(x)); if (!b) throw new Error('absent du menu : ' + x); b.click(); }, re); };
                await menu(''); await shot('envoyer'); const txt = await p.evaluate(() => document.body.innerText); assert.match(txt, /l’image de 1840|le dessin de 1840/); await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (!big) return;
                await menu('Dans le Tableur'); await until(() => p.evaluate(() => window.__got.rows), 'les chiffres', 120000); assert.match(await p.evaluate(() => window.__got.rows), /MAZAUD.*1800/);
                await menu('Traitement de texte'); const im = await until(() => p.evaluate(() => window.__got.image), 'l’image', 240000); assert.match(im, /\.png|image/); await until(async () => !await p.$(D + '[data-cm-send][disabled]'), 'le bouton revient');
                await menu('Dans un nouveau montage vidéo'); const film = await until(() => p.evaluate(() => window.__got.film), 'le film', 400000); assert.match(film, /\.(mp4|webm)|video/); console.log('  ', film.slice(0, 220));
            });
            if (big) await t('navigateur : 17. ⤓ Exporter → WebM transparent, par la fenêtre ; MP4, GIF transparent, page à manipuler', async () => {
                const s = race({motion: {dur: 2, hold: .5, leader: {on: true}, year: {on: true, style: 'count'}}}); await open(s); await click(D + '[data-cm-out="mp4"]'); await p.waitForSelector('dialog.ui-export[open]'); const names = await p.$eval('dialog.ui-export[open]', e => e.innerText); for (const w of ['Vidéo MP4', 'Vidéo WebM', 'GIF animé', 'Une image par année', 'Page à manipuler']) assert.ok(names.includes(w), w);
                await click('dialog.ui-export[open] [data-fmt="webm"]'); await p.selectOption('dialog.ui-export[open] [data-ui-fsel="cbg"]', 'clear'); await p.selectOption('dialog.ui-export[open] [data-ui-fsel="csize"]', 'small'); await p.selectOption('dialog.ui-export[open] [data-ui-fsel="cfps"]', '15'); await shot('exporter');
                const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 400000}), click('dialog.ui-export[open] [data-ui-go]')]), file = path.join(dir, 'course.webm'); await dl.saveAs(file); const head = fs.readFileSync(file); assert.match(dl.suggestedFilename(), /\.webm$/); assert.equal(head.readUInt32BE(0), 0x1A45DFA3, 'un vrai WebM');
                const out = await p.evaluate(async ([s, b64]) => { const S = window.LCNDA_EXT.courseSorties, o = {}, size = async x => (await x.arrayBuffer()).byteLength;
                    const look = d => { let clear = 0, full = 0; for (let i = 3; i < d.length; i += 4) { if (d[i] < 20) clear++; else if (d[i] > 235) full++; } return {clear, full}; };
                    const alpha = async blob => { const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(blob); await new Promise((r, k) => { v.onloadeddata = r; v.onerror = () => k(new Error('vidéo illisible ' + (v.error?.message || ''))); setTimeout(() => k(new Error('vidéo : trop long')), 90000); }); await new Promise(r => { v.onseeked = r; v.currentTime = 1; }); const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const g = c.getContext('2d'); g.drawImage(v, 0, 0); return {w: c.width, h: c.height, dur: v.duration, ...look(g.getImageData(0, 0, c.width, c.height).data)}; };
                    const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); try { o.webm = {n: u8.length, ...(await alpha(new Blob([u8], {type: 'video/webm'})))}; } catch (e) { o.webm = {err: e.message}; }
                    try { const f = await S.makeFilm(s, {kind: 'mp4', size: 'small', fps: 12}); o.mp4 = {ext: f.ext, n: await size(f.blob)}; } catch (e) { o.mp4 = {err: e.message}; }
                    try { const f = await S.makeFilm(s, {kind: 'gif', transparent: true, size: 'small', fps: 10}), i = await createImageBitmap(f.blob), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); o.gif = {ext: f.ext, n: f.blob.size, w: c.width, h: c.height, ...look(g.getImageData(0, 0, c.width, c.height).data)}; } catch (e) { o.gif = {err: e.message}; }
                    o.png = await size(await S.png(s, 1820)); const P = await S.packOf(s, {}); o.page = S.pageHtml(P, await S.playerJs(), {title: 'Course', lang: 'fr'}); return o; }, [s, head.toString('base64')]);
                console.log('  ', JSON.stringify({...out, page: out.page.length})); assert.ok(out.png > 5000); assert.ok(!out.gif.err && out.gif.clear > 1000 && out.gif.full > 500, 'GIF transparent ' + JSON.stringify(out.gif)); assert.ok(!out.webm.err && out.webm.clear > 1000 && out.webm.full > 500, 'WebM transparent ' + JSON.stringify(out.webm));
                if (out.mp4.err) console.log('  — MP4 : ce Chromium n’a pas l’encodeur H.264 (' + out.mp4.err + ')'); else assert.ok(out.mp4.n > 5000, JSON.stringify(out.mp4));
                const f = path.join(dir, 'page.html'); fs.writeFileSync(f, out.page); const q = await ctx.newPage(), e2 = []; q.setDefaultTimeout(60000); q.on('pageerror', e => e2.push(e.message)); q.on('console', m => { if (m.type() === 'error') e2.push(m.text()); }); await q.goto('file://' + f);
                await q.waitForSelector('.lcc-play'); const a = await q.$eval('.lcc-view', e => e.innerHTML); await q.$eval('.lcc-range', r => { r.value = String(Number(r.max) / 3); r.dispatchEvent(new Event('input', {bubbles: true})); }); assert.notEqual(await q.$eval('.lcc-view', e => e.innerHTML), a, 'le curseur');
                await q.locator('.lcc-view [role="img"]').first().hover(); await q.waitForFunction(() => { const e = document.querySelector('.lcc-tip'); return e && !e.hidden && /MAZAUD|LACOMBE|DURAND/.test(e.textContent); }); if (SH) await q.screenshot({path: path.join(SH, 'cm-page.png')}); await q.mouse.move(2, 2);
                const y0 = await q.$eval('.lcc-year', e => e.textContent); await q.click('.lcc-play'); await q.waitForFunction(x => document.querySelector('.lcc-year').textContent !== x, y0); assert.deepEqual(e2, []); await q.close();
            });
            if (big) await t('navigateur : 19. dans « Mon site web », la course devient une page à manipuler ; ▶ Tester la lit ; le site la publie', async () => {
                await closeAll(); const id = await p.evaluate(async s => Number((await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name: 'Course', kind: s.kind, spec: s, links: []}})).result?.id), race({motion: {dur: 4, hold: .5}})); assert.ok(id > 0);
                await p.evaluate(id => { const W = window.LCNDA_EXT.siteWeb, d = W.blankSite(); d.pages[0].html = `<div data-lc-block="diagram" data-diagram="${id}"></div>`; W.open({data: d, name: 'Essai'}); }, id);
                await until(() => p.evaluate(id => (window.LCNDA_EXT.siteWeb.current?.site?.frozen?.['course:' + id]?.f?.length || 0) > 2, id), 'la course est prête pour le site', 240000); const sid = await p.evaluate(() => window.LCNDA_EXT.siteWeb.current.save({quiet: true})); assert.ok(sid > 0);
                const inFrame = async fn => { for (const f of p.frames()) { if (f === p.mainFrame()) continue; const v = await Promise.race([f.evaluate(fn).catch(() => null), new Promise(r => setTimeout(() => r(null), 5000))]); if (v) return v; } return null; };
                assert.equal(await until(() => inFrame(() => (document.querySelector('.lc-course-vive') ? 'n' + document.querySelectorAll('.lcc-play').length : null)), 'la course dans l’aperçu du site', 90000), 'n0', 'pas de lecteur pendant qu’on modifie : il serait enregistré dans la page');
                await p.evaluate(() => window.LCNDA_EXT.siteWeb.current.setMode('play')); await until(() => inFrame(() => !!document.querySelector('.lc-course-vive .lcc-play')), '▶ Tester', 90000); await shot('site');
                const html = await p.evaluate(async sid => (await fetch('api.php?action=website_export&format=html&id=' + sid)).text(), sid); assert.match(html, /class="lc-course-vive" data-course="/); assert.match(html, /lcc-play/); await closeAll();
            });
            await t(`navigateur : aucune erreur dans la console, chaque bouton se clique vraiment (${label})`, () => { assert.deepEqual(errors, []); assert.deepEqual(stuck, []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
