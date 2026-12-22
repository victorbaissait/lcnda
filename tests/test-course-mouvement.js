/* 🎢 Mouvement (fonctions 13, 14, 16, 17, 18, 19 de docs/design/videos-evolution.html), sans navigateur :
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
function app(more = true) {
    const sb = {window: {}, console, setTimeout, clearTimeout, Intl, TextEncoder, TextDecoder, URL, MutationObserver: class { observe() {} disconnect() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
        document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: () => ({}), head: null, body: {classList: {contains: () => false}}, documentElement: {lang: 'fr', classList: {contains: () => false}}}};
    sb.window.document = sb.document; sb.window.addEventListener = () => {}; vm.createContext(sb);
    const L = ['heritage-diagrams-render.js', 'heritage-diagram-lot17.js', 'heritage-diagram-perso.js', ...(more ? ['app-course-core.js', 'heritage-diagram-course.js', 'heritage-diagram-course-mouvement.js', 'heritage-diagram-course-sorties.js'] : [])];
    L.forEach(f => vm.runInContext(src('assets/js/' + f), sb, {filename: f})); return sb.window.LCNDA_EXT;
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
        const b = race({motion: {bubbles: [{at: 1820, text: '<script>alert(1)</script>"&'}]}}); const v = CM.film(b).svg(1820.5); assert.doesNotMatch(v, /<script/); assert.match(v, /&lt;script/);
    });
    await t('un nom retiré de ce qui sort (un vivant) : ni barre, ni carte, ni bulle', () => {
        const s = race(), L = CM.suggest(s); s.o.motion.bubbles = J(L); assert.match(CM.film(s).svg(L[1].at + .5), /DURAND/);
        const out = {...s, rows: s.rows.filter(r => r.name !== 'DURAND')}, F = CM.film(out); for (let y = 1800; y <= 1840; y += 2) assert.doesNotMatch(F.svg(y), /DURAND/, 'en ' + y);
    });
    await t('16. une place par format : le titre, l’année, la carte et les images bougent, seulement dans ce format', () => {
        const im = 'data:image/png;base64,iVBORw0KGgo=', s = race({motion: {place: {'16:9': {title: {x: .5, y: .9}, year: {x: .3, y: .5}, images: {x: .1, y: 0}}}}}); s.rows.forEach(r => { r.img = im; }); const F = CM.film(s), a = F.svg(1820, {format: '16:9'}), b = F.svg(1820, {format: '1:1'});
        assert.match(a, /<g class="dg-title" data-course-place="title" transform="translate/); assert.doesNotMatch(b, /<g class="dg-title" data-course-place="title" transform/);
        assert.match(place(a, 'year'), /x="384" y="360"/); assert.match(a, /data-course-place="images" transform="translate\(128 0\)"/); assert.doesNotMatch(b, /data-course-place="images" transform/);
        const p = race({motion: {bubbles: [{at: 1820, text: 'ici', pos: {'9:16': {x: .5, y: .1}}}]}}), G = CM.film(p); assert.notEqual(place(G.svg(1820.5, {format: '9:16'}), 'bubble'), place(G.svg(1820.5, {format: '16:9'}), 'bubble'));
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
    await t('le code : un seul lecteur ▶ et un seul bouton vidéo, pas de confirm / prompt / alert, rien en ligne', () => {
        for (const f of ['heritage-diagram-course-mouvement.js', 'heritage-diagram-course-sorties.js', 'site-course-vive.js']) { const s = src('assets/js/' + f); assert.doesNotMatch(s, /\b(confirm|prompt|alert)\(|\beval\(|new Function/, f); assert.doesNotMatch(s.replace(/http:\/\/www\.w3\.org\/\S+/g, ''), /https?:\/\/(?!x)[a-z]/, f); assert.doesNotMatch(s, /➕|Personne #|fiche n°/, f); }
        assert.doesNotMatch(src('assets/js/heritage-diagram-course-mouvement.js'), /MediaRecorder|requestAnimationFrame/); assert.equal((src('assets/js/heritage-diagram-perso.js').match(/data-dgp-video title/g) || []).length, 1);
        const I = src('index.php'), at = f => I.indexOf('assets/js/' + f); assert.ok(at('heritage-diagram-course-mouvement.js') > at('heritage-diagram-course.js') && at('heritage-diagram-course.js') > 0); assert.ok(at('heritage-diagram-course-sorties.js') > at('heritage-diagram-theme-survol.js'));
    });
    console.log(`\n${passed} réussis, ${failed} échoué(s)`); process.exit(failed ? 1 : 0);
})();
