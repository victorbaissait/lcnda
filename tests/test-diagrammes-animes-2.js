'use strict';
/**
 * 🎬 Diagrammes animés, propositions 11 à 20 (assets/js/heritage-diagram-anime-construit.js et les sortes qu'il anime).
 *     node tests/test-diagrammes-animes-2.js        (NO_BROWSER=1 : sans navigateur ; ANIME_SHOTS=<dossier> : captures)
 * 1. Sans navigateur, tous les fichiers de diagrammes et du Studio chargés comme dans index.php : sans animation demandée le dessin est le même
 *    au caractère près ; chaque image se calcule seule ; rien ne saute ; ce que dit la barre est juste ; pas assez de dates : le nombre est dit.
 * 2. Navigateur : la barre ▶, « 🎬 Se construit », 390 px, thème sombre, aucune erreur.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

const idx = fs.readFileSync(path.join(root, 'index.php'), 'utf8');
const files = [...idx.matchAll(/assets\/js\/((?:heritage-(?:diagram|anim|tournee)|app-(?:diagram|lune|course|anim))[^"?]*\.js)/g)].map(m => m[1]);
const el = () => ({style: {}, dataset: {}, classList: {add() {}, remove() {}, toggle() {}, contains: () => false}, appendChild() {}, append() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getContext: () => null});
const sb = {window: {}, console, setTimeout, clearTimeout, Intl, performance, TextDecoder, TextEncoder, Response, Blob, URL, CSS: {escape: s => s}, DecompressionStream, MutationObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} },
    localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, fetch: async () => ({ok: false, json: async () => ({}), text: async () => ''}),
    document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: el, head: el(), body: el(), documentElement: el()}};
Object.assign(sb.window, {document: sb.document, fetch: sb.fetch, localStorage: sb.localStorage, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({matches: false, addEventListener() {}}), LCNDA_APP: {state: {bootstrap: {startPersonId: 1}}}});
vm.createContext(sb);
for (const f of files) { try { vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sb, {filename: f}); } catch (e) { if (!/location is not defined/.test(e.message)) throw e; } }
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P = ext.diagramPerso, A = ext.animeConstruit, J = v => JSON.parse(JSON.stringify(v));
const BUILD = ['butterfly', 'htree', 'hourglass', 'icicle', 'n1descfan', 'p25bricks', 'constellation', 'waterfall', 'marey', 'metro', 'clock24', 'sunyear', 'moongrid'], YEARS = ['lexis', 'spiral', 'tempspiral', 'stripes', 'treerings', 'stcube'];
const OPTS = {butterfly: [{gens: 7}], htree: [{gens: 10, labels: 'names'}, {labels: 'none'}], hourglass: [{shape: 'fans'}, {links: false, genLabels: false}], icicle: [{dir: 'right'}], n1descfan: [{shape: 'full', labels: 'both'}], lexis: [{names: true, colorBy: 'group'}], spiral: [{turn: 'decade'}, {mode: 'points'}], tempspiral: [{layout: 'spiral'}], stripes: [{line: true}], constellation: [{names: 'all'}], waterfall: [{values: false}], marey: [{labels: false}], metro: [{labels: 'flat', dates: false}], stcube: [{angle: 120, spin: 'none'}, {spin: 'full'}], clock24: [{night: false}]};
const mk = (k, o = {}) => { const s = {kind: k, ...J(R.KINDS[k].sample())}; s.o = {...s.o, ...o}; return s; };
const all = () => [...BUILD, ...YEARS].flatMap(k => [{}, ...(OPTS[k] || [])].map(o => [k, o]));
const norm = s => s.replace(/dgs\d+/g, 'dgs'), BAD = /Dessin impossible|NaN|Infinity|undefined/;
const texts = svg => [...svg.matchAll(/<text[^>]*>([^<]*)/g)].map(m => m[1]);

const nodePart = async () => {
    await t('le fichier est chargé après les sortes, et chaque sorte suit un des deux contrats', () => {
        const i = files.indexOf('heritage-diagram-anime-construit.js'); assert.ok(i > 0);
        for (const f of ['heritage-diagram-plus40a.js', 'heritage-diagram-tableau.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-perso.js']) assert.ok(files.indexOf(f) >= 0 && files.indexOf(f) < i, f);
        assert.deepEqual(J(Object.keys(A.BUILD)), BUILD); assert.deepEqual(J(Object.keys(A.YEARS)), YEARS);
        BUILD.forEach(k => { const p = R.KINDS[k].animParams.filter(x => x.key === 'avance'); assert.equal(p.length, 1, k); assert.deepEqual([p[0].min, p[0].max, p[0].default], [0, 1, 1]); assert.ok(ext.animRender.animParamsOf(mk(k)).some(x => x.key === 'avance'), k + ' : le Studio voit le réglage'); });
        YEARS.forEach(k => { assert.equal(typeof R.KINDS[k].time.range, 'function', k); assert.equal(typeof R.KINDS[k].time.at, 'function', k); });
    });
    await t('sans animation demandée : le même SVG, au caractère près (avancée absente, vide ou à 1 ; module retiré)', () => {
        let c = 0; for (const [k, o] of all()) for (const W of [900, 390]) {
            ext.animeConstruit = undefined; const before = norm(R.svg(mk(k, o), W)); ext.animeConstruit = A;
            for (const x of [{}, {avance: 1}, {avance: ''}, {avance: null}]) { assert.equal(norm(R.svg(mk(k, {...o, ...x}), W)), before, `${k} ${JSON.stringify(o)} ${W} ${JSON.stringify(x)}`); c++; } }
        assert.ok(c > 200, c);
    });
    await t('chaque image se calcule seule, sans erreur, toujours à la même taille', () => {
        for (const [k, o] of all()) { const F = A.film(mk(k, o)); assert.ok(F, k + JSON.stringify(o)); const ts = [0, .13, .37, .5, .71, .93, 1], one = ts.map(x => norm(F.svg(F.yearAt(F.dur * x))));
            const G = A.film(mk(k, o)), back = ts.slice().reverse().map(x => norm(G.svg(G.yearAt(G.dur * x)))).reverse();
            one.forEach((s, i) => { assert.doesNotMatch(s, BAD, `${k} ${ts[i]}`); assert.equal(s, back[i], `${k} ${JSON.stringify(o)} : l’image ${ts[i]} dépend de la précédente`); assert.doesNotMatch(s, /<script|\son\w+=/i); assert.ok(F.label(F.yearAt(F.dur * ts[i])), k); });
            assert.equal(new Set(one.map(s => s.match(/viewBox="[^"]+"/)[0])).size, 1, `${k} ${JSON.stringify(o)} : la taille change`);
            assert.ok(new Set(one).size >= 5, k + ' : ça ne bouge pas'); }
    });
    await t('la fin d’une construction est le dessin complet ; les spécifications ne sont pas touchées', () => {
        for (const k of BUILD) { const s = mk(k), b = JSON.stringify(s), F = A.film(s); assert.equal(norm(F.svg(100)), norm(R.svg(mk(k))), k); F.svg(40); assert.equal(JSON.stringify(s), b, k); }
    });
    await t('🌳 11 : les générations arrivent l’une après l’autre et ne bougent plus', () => {
        const cells = (svg, rx) => new Map([...svg.matchAll(rx)].map(m => [m[1], m[0]]));
        for (const [k, rx] of [['butterfly', /<g data-n5-bf="(\d+)"[^>]*>/g], ['p25bricks', /data-p25-brick="(\d+)" data-known="1">(?:<title>[^<]*<\/title>)?<rect [^>]*>/g]]) {
            const F = A.film(mk(k)), end = cells(F.svg(100), rx); let last = 0; assert.ok(end.size > 5, k);
            for (let y = 0; y <= 100; y += 5) { const c = cells(F.svg(y), rx); assert.ok(c.size >= last, k); last = c.size; c.forEach((v, id) => assert.equal(v, end.get(id), k + ' ' + id)); }
            assert.equal(last, end.size); }
        const F = A.film(mk('butterfly')); assert.match(F.label(0), /^Génération 1 sur/); assert.match(F.label(99), /^Génération (\d+) sur \1$/);
    });
    await t('🧱 15 : rangée par rangée, le compte des connus suit ; les inconnus restent en creux', () => {
        const F = A.film(mk('p25bricks')), known = y => Number(texts(F.svg(y)).join('|').match(/ancêtres connus : (\d+)/)[1]); let a = 0; for (let y = 5; y < 100; y += 5) { const k = known(y); assert.ok(k >= a); a = k; } assert.equal(known(99.9), (F.svg(100).match(/data-known="1"/g) || []).length);
        assert.match(F.svg(99), /data-known="0"/);
    });
    await t('⏳ 12 Lexis : personne avant sa naissance, pas de point de décès avant le décès, l’échelle ne bouge pas', () => {
        const s = {kind: 'lexis', o: {}, rows: [{name: 'Jean MAZAUD', birth: '1800', death: '1860'}, {name: 'Marie LACOMBE', birth: '1830', death: '1890'}, {name: 'Paul DURAND', birth: '1840', death: ''}], marks: [], bands: []};
        const F = A.film(s); assert.equal(F.label(1820), '1820 · 1 en vie'); assert.equal(F.label(1835), '1835 · 2 en vie'); assert.equal(F.label(1870), '1870 · 1 en vie (décès connus seulement)');
        assert.ok(!F.svg(1829).includes('Marie LACOMBE')); assert.ok(F.svg(1831).includes('Marie LACOMBE'));
        const axis = y => texts(F.svg(y)).filter(x => /^1[789]\d0$/.test(x)).slice(0, 10).join(); assert.equal(axis(1810), axis(1890));
    });
    await t('🌀 13 : une bande par année, la couleur de chaque année ne change jamais ; la spirale s’enroule', () => {
        const F = A.film(mk('stripes')), bands = y => new Map([...F.svg(y).matchAll(/data-pp-year="(\d+)"[^>]*?fill="([^"]+)"/g)].map(m => [m[1], m[2]])), end = bands(F.to); assert.equal(end.size, F.to - F.from + 1);
        const half = bands(1900); assert.ok(half.has('1900') && !half.has('1901')); half.forEach((c, y) => assert.equal(c, end.get(y)));
        for (const o of [{}, {turn: 'year'}, {turn: 'decade'}]) { const s = mk('spiral', o); if (o.turn === 'year') s.rows = ['1901-02-03', '1902-06-10', '1903-08-01', '1904-12-25'].map((start, i) => ({name: 'Point ' + i, start})); const G = A.film(s), len = [.1, .5, .9].map(x => G.svg(G.yearAt(G.dur * x)).length); assert.ok(len[0] < len[1] && len[1] < len[2], JSON.stringify(o)); if (o.turn === 'year') assert.match(G.label(G.to), /25 décembre 1904/i); }
    });
    await t('🪵 14 : l’âge est juste, un anneau par année', () => {
        const s = {kind: 'treerings', o: {birth: '1840', death: '1900'}, rows: [{date: '1865', label: 'Mariage'}]}, F = A.film(s); assert.deepEqual([F.from, F.to], [1840, 1900]); assert.equal(F.label(1865), '1865 · 25 ans'); assert.equal(F.label(1900), '1900 · 60 ans');
        assert.ok(!F.svg(1864).includes('Mariage')); assert.ok(F.svg(1866).includes('Mariage')); const paths = y => (F.svg(y).match(/<path /g) || []).length; assert.ok(paths(1890) - paths(1850) >= 38);
    });
    await t('✨ 16 : dans l’ordre des naissances, sans date à la fin, et c’est dit avec le nombre', () => {
        const s = {kind: 'constellation', o: {names: 'all'}, rows: [{name: 'Anne', family: 'MAZAUD', born: '1850'}, {name: 'Benoît', family: 'MAZAUD', born: '1800'}, {name: 'Claire', family: 'LACOMBE', born: ''}, {name: 'Denis', family: 'LACOMBE', born: '1900'}]};
        const F = A.film(s), first = q => { for (let y = 0; y <= 100; y += .5) if (F.svg(y).includes(q)) return y; return 999; }, o = ['Benoît', 'Anne', 'Denis', 'Claire'].map(first); assert.deepEqual([...o].sort((a, b) => a - b), o); assert.ok(o[3] < 100 && new Set(o).size === 4, o.join()); assert.match(A.note(s).text, /: 1\. /); assert.equal(F.label(99.9), 'sans date');
    });
    await t('🪜 17 : le total écrit est celui des marches posées, jamais une valeur entre deux', () => {
        const s = {kind: 'waterfall', o: {}, rows: [{label: 'Départ', value: 10}, {label: 'Naissances', value: 7}, {label: 'Décès', value: -4}]}, F = A.film(s), seen = []; for (let y = 0; y < 100; y++) { const v = F.label(y).match(/total : (-?[\d.,]+)/)[1]; if (seen.at(-1) !== v) seen.push(v); }
        assert.deepEqual(seen, ['0', '10', '17', '13']);
        const G = A.film({kind: 'waterfall', o: {}, rows: [{label: 'Naissances', value: 7}, {label: 'Décès', value: -4}, {label: 'En 1850', type: 'total'}, {label: 'Naissances', value: 2}]}), s2 = []; for (let y = 0; y < 100; y++) { const v = G.label(y).match(/total : (-?[\d.,]+)/)[1]; if (s2.at(-1) !== v) s2.push(v); } assert.deepEqual(s2, ['0', '7', '3', '5'], 'un sous-total ne fait pas retomber le total');
    });
    await t('🚂 18 : l’heure défile, le train est à la bonne place, et l’à-peu-près est dit', () => {
        const s = {kind: 'marey', o: {}, stations: J(R.KINDS.marey.sample().stations || []), rows: J(R.KINDS.marey.sample().rows)}, F = A.film(mk('marey')); void s; assert.match(F.label(0), /^\d+ h \d\d$/); const m = y => { const [h, q] = F.label(y).split(' h ').map(Number); return h * 60 + q; }; assert.ok(m(20) < m(50) && m(50) < m(80));
        assert.match(F.svg(50), /🚂/); assert.match(F.svg(50), /la place des trains est calculée/); assert.match(A.note(mk('marey')).text, /calculée/); assert.ok(!F.svg(100).includes('🚂'));
        const line = (dates, name = 'Ligne A') => dates.map((d, i) => ({line: name, stop: name + i, date: d})), M = rows => ({kind: 'metro', o: {}, rows});
        assert.equal(A.film(M(line(['8h00', '', '9h00']))).label(50), '8 h 30'); assert.equal(A.film(M(line(['1900', '1910', '1920']))).label(50), '1910'); assert.match(A.film(M(line(['', '', '']))).label(50), /^Trajet à 50 %$/); assert.match(A.note(M(line(['', '', '']))).text, /sans horaire/);
        assert.match(A.film(M(line(['8h00', '', '9h00']))).svg(50), /la place est calculée/);
    });
    await t('🧊 19 : il tourne et finit à l’angle choisi ; « ne tourne pas » ne tourne pas ; la hauteur ne saute pas', () => {
        const box = (o, x) => { const F = A.film(mk('stcube', o)); return texts(F.svg(F.yearAt(F.dur * x))).length && F.svg(F.yearAt(F.dur * x)).match(/<(?:path|polygon|line)[^>]*>/)[0]; };
        assert.notEqual(box({}, .2), box({}, 1)); assert.equal(box({spin: 'none'}, .2), box({spin: 'none'}, 1)); assert.equal(box({}, 1), box({spin: 'none'}, 1)); assert.match(A.film(mk('stcube')).svg(1870), /la place est calculée en ligne droite/);
    });
    await t('🕰 20 : l’heure, le moment en cours, le jour de l’année et la lune sont justes', () => {
        const F = A.film({kind: 'clock24', o: {}, rows: [{activity: 'Dormir', from: '22:00', to: '6:00'}, {activity: 'Aux champs', from: '7:00', to: '12:00'}]});
        assert.match(F.label(50), /^12 h 00$/); assert.match(F.label(100 / 24 * 8.5), /^8 h (29|30) · Aux champs$/); assert.match(F.label(100 / 24 * 23), /^2[23] h \d\d · Dormir$/); assert.match(F.label(100 / 24 * 3), /Dormir$/);
        const S = A.film(mk('sunyear', {year: 2024})); assert.match(S.label(0), /^1 janv/); assert.match(S.label(99.9), /^31 déc/); const M = A.film(mk('moongrid', {year: 2024})); assert.match(M.label(100 * 24.5 / 366), /^25 janv.* pleine lune$/);
    });
    await t('trop peu de données : pas de film, et le nombre est dit', () => {
        for (const [s, rx] of [[{kind: 'butterfly', o: {}, rows: [{sosa: 1, name: 'Jean MAZAUD'}]}, /1 ancêtre/], [{kind: 'constellation', o: {}, rows: []}, /0 étoile/], [{kind: 'waterfall', o: {}, rows: [{label: 'a', value: 1}]}, /1 marche/], [{kind: 'marey', o: {}, stations: [], rows: [{train: 'x', station: 'y', time: '8h'}]}, /0 train/], [{kind: 'metro', o: {}, rows: []}, /0 ligne/], [{kind: 'lexis', o: {}, rows: [{name: 'Paul DURAND', birth: ''}]}, /datées : 0/], [{kind: 'stripes', o: {}, rows: [{year: 1900, value: 1}, {year: 1901, value: 2}]}, /datées : 2/]]) { assert.equal(A.film(s), null, s.kind); assert.match(A.html(s).replace(/<[^>]+>/g, ''), rx, s.kind); }
    });
    await t('au choix « construction / années » : ce qui était réglé avant le reste ; le Studio reçoit deux points ◆', () => {
        const s = mk('icicle'); assert.equal(A.mode(s), 'build'); assert.match(A.html(s), /type="radio"/); const old = mk('icicle', {time: {from: 1750, show: true}}); assert.equal(A.mode(old), 'plain'); assert.equal(A.film(old), null); assert.ok(P.timeInfo(old));
        assert.equal(P.timeInfo(mk('icicle', {time: {by: 'build'}})), null); assert.equal(A.film(mk('icicle', {time: {by: 'years'}})), null);
        const q = A.sceneParams(mk('butterfly')); assert.deepEqual(J(q.params.avance.map(x => [x.t, x.v])), [[0, 0], [.85, 1]]); assert.deepEqual(J(A.sceneParams(mk('lexis'))), {}); assert.equal(A.film(mk('butterfly', {time: {dur: 30}})).dur, 30);
        assert.equal(A.own(mk('butterfly')), true); assert.equal(A.own(mk('columns')), false); if (ext.diagramAnime) { const e = mk('butterfly', {entree: {how: 'fade', dur: 2}}); assert.equal(A.own(e), false); assert.equal(A.film(e), null); assert.ok(ext.diagramAnime.film(e).dur >= 2); }
        assert.equal(A.film(mk('columns')), null); assert.equal(A.mode(mk('columns')), '');
    });
    await t('🎞 le Studio : la construction ou les années, jamais les deux à la fois ; un film d’avant lit toujours ses années', async () => {
        const RN = ext.animRender, at = async (sc, p) => { const r = await RN.diagramSvgAt(sc, 1280, 720, p, p * sc.dur); return [norm(r.svg), r.year]; };
        for (const k of BUILD) { const spec = mk(k), sc = {id: 'x', type: 'diagram', spec, dur: 10, ...J(A.sceneParams(spec))}, a = await at(sc, .4), b = await at(sc, .86), c = await at(sc, 1); assert.equal(a[1], 'all', k); assert.notEqual(a[0], b[0], k); assert.equal(b[0], c[0], k + ' : bouge encore après la construction'); }
        for (const o of [{}, {time: {by: 'years'}}]) { const y = await at({id: 'y', type: 'diagram', spec: mk('icicle', o), dur: 10}, .5); assert.equal(typeof y[1], 'number'); }
    });
    await t('▶ la barre : le curseur montre l’instant, « ⤢ Tout » rend le dessin complet, l’année au repos sans espace', () => {
        const fake = () => { const m = {}, on = {}, e = {...el(), innerHTML: '', textContent: '', value: '', isConnected: true, on, querySelector: q => (m[q] ||= fake()), addEventListener: (k, f) => { on[k] = f; }, after() {}}; return e; }, mkEl = sb.document.createElement; sb.document.createElement = fake; sb.cancelAnimationFrame = () => {};
        try { for (const k of [...BUILD, ...YEARS]) { const s = mk(k), box = {...fake(), parentElement: {querySelector: () => null}}; box.innerHTML = 'au repos'; const bar = P.player(box, s), rg = bar.querySelector('input[type=range]'), out = bar.querySelector('output'), all = bar.querySelector('[data-dgp-all]');
            assert.equal(box.innerHTML, 'au repos', k); assert.match(out.textContent, BUILD.includes(k) ? /^100 %$/ : /^\d{4}$/, k); rg.value = String(bar._film.dur * .5); rg.on.input(); const mid = norm(box.innerHTML); assert.equal(mid, norm(bar._film.svg(bar._film.yearAt(bar._film.dur * .5))), k); assert.notEqual(mid, norm(R.svg(mk(k))), k);
            all.on.click(); assert.equal(norm(box.innerHTML), norm(R.svg(mk(k))), k + ' : ⤢ Tout'); assert.equal(Number(rg.value), bar._film.dur, k); } }
        finally { sb.document.createElement = mkEl; delete sb.cancelAnimationFrame; }
    });
    await t('De / À et la vidéo : des images régulières, du début à la fin', () => {
        const F = A.film(mk('stripes', {time: {from: 1900, to: 1950}})); assert.deepEqual([F.from, F.to], [1900, 1950]); const r = F.rec(1); assert.equal(r.years[0], 1900); assert.equal(r.years.at(-1), 1950); assert.ok(r.per >= 60 && r.per <= 90 && r.years.length <= 421); assert.doesNotMatch(R.svg(r.at(r.years[30])), BAD);
        const [w, h] = A.sizeOf(F.svg(1950), 1280); assert.ok(w % 2 === 0 && h % 2 === 0 && Math.max(w, h) === 1280);
    });
    await t('🔒 ni vivant ni confidentiel dans ce qui sort : ni nommé, ni compté ; sans réponse, rien ne sort', async () => {
        const APP = sb.window.LCNDA_APP; let ko = true; APP.api = async (a, q) => { assert.equal(a, 'diagram_lot17'); assert.deepEqual(J(q), {what: 'hidden', share: '1'}); if (ko) throw new Error('x'); return {living: [7], private: [8]}; };
        const s = {kind: 'icicle', o: {title: 'Descendance'}, rows: [{name: 'Jean MAZAUD', parent: '', pid: 1}, {name: 'Marie LACOMBE', parent: 'Jean MAZAUD', pid: 7}, {name: 'Paul DURAND', parent: 'Marie LACOMBE', pid: 3}, {name: 'Anne VALOMBRE', parent: 'Jean MAZAUD', pid: 4}, {name: 'Luc MAZAUD', parent: 'Jean MAZAUD', pid: 8}]};
        await assert.rejects(A.hide(s), /rien n’est exporté/); ko = false; assert.deepEqual(J((await A.hide(s)).rows.map(r => r.name)), ['Jean MAZAUD', 'Anne VALOMBRE']); assert.equal(s.rows.length, 5);
        const x = await A.hide({kind: 'butterfly', o: {title: 'Les ancêtres de Marie'}, rows: [{sosa: 1, name: 'Personne vivante'}, {sosa: 2, name: 'Jean MAZAUD'}, {sosa: 3, name: 'Anne VALOMBRE'}]}); assert.equal(x.rows.length, 2); assert.doesNotMatch(x.o.title, /Marie/); assert.ok(A.film(x)); assert.doesNotMatch(A.film(x).svg(60), BAD);
        const l = await A.hide({kind: 'lexis', o: {}, rows: [{name: 'Paul DURAND', birth: '1950', living: '1'}, {name: 'Jean MAZAUD', birth: '1800', death: '1860'}]}); assert.equal(l.rows.length, 1); delete APP.api;
    });
    await t('le film qui sort est relu « pour partager » ; un invité n’a pas les boutons ; textes échappés', async () => {
        let asked = null; const I = ext.diagramsInternals, X = ext.animExport; ext.diagramsInternals = {...(I || {}), resolveLive: async (s, o) => { asked = o; return s; }, exportDialog() {}}; ext.animExport = {...(X || {}), encodeFrames: async o => ({blob: {}, ext: 'mp4', o}), capabilities: async () => ({})}; const ST = ext.sendTo; let sent = ''; ext.sendTo = async k => { sent = k; };
        try { await A.send({spec: mk('butterfly')}); assert.equal(asked?.share, true); assert.equal(sent, 'video'); assert.match(A.html(mk('butterfly')), /data-dga-out/); sb.window.LCNDA_GUEST = true; asked = null; await A.send({spec: mk('butterfly')}); assert.equal(asked, null); assert.doesNotMatch(A.html(mk('butterfly')), /data-dga-out|data-dga-send/); assert.match(A.html(mk('butterfly')), /disabled/); }
        finally { delete sb.window.LCNDA_GUEST; ext.diagramsInternals = I; ext.animExport = X; ext.sendTo = ST; }
        const x = mk('clock24'); x.rows[0].activity = '<img src=x onerror="1">'; assert.doesNotMatch(A.film(x).svg(5), /<img/);
    });
};
const php = ['/opt/homebrew/opt/php@8.4/bin/php', 'php'].find(p => spawnSync(p, ['-v']).status === 0);
const browserPart = async () => {
    let chromium; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { /* absent */ } }
    if (!php || !chromium) { console.log('… pas de PHP ou de Playwright : partie navigateur sautée'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dga-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true}); spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: root, env});
    const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/`, proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch(), errors = [], SHOTS = process.env.ANIME_SHOTS;
    try {
        for (const [w, dark] of [[1440, false], [390, true]]) await t(`navigateur ${w} px${dark ? ', sombre' : ''} : ▶ joue, « Se construit » est là, rien ne déborde`, async () => {
            const p = await (await browser.newContext({viewport: {width: w, height: 900}, colorScheme: dark ? 'dark' : 'light'})).newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
            p.setDefaultTimeout(60000); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
            await p.goto(base, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.animeConstruit && window.LCNDA_EXT?.animExport, null, {timeout: 120000});
            for (const k of ['butterfly', 'lexis', 'marey', 'metro']) {
                await p.evaluate(([s, k2]) => { document.querySelectorAll('.h-dg-dlg').forEach(d => { d.close?.(); d.remove(); }); window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: k2}); }, [mk(k), k]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg');
                await p.waitForSelector('.h-dg-dlg [data-dgp-play] [data-dgp-p]'); const svg = () => p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.outerHTML), a = await svg();
                await p.$eval('.h-dg-dlg [data-dgp-p]', b => b.click()); await p.waitForTimeout(900); const b = await svg(); await p.waitForTimeout(600); const c = await svg(); assert.ok(a !== b && b !== c, k + ' ne bouge pas'); await p.$eval('.h-dg-dlg [data-dgp-p]', x => x.click());
                await p.$eval('.h-dg-dlg [data-dgp-play] input[type=range]', r => { r.value = String(Number(r.max) * .55); r.dispatchEvent(new Event('input', {bubbles: true})); }); assert.ok((await p.$eval('.h-dg-dlg [data-dgp-play] output', x => x.textContent)).length > 2);
                if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, `${k}-${w}.png`)}); }
                await p.$eval('.h-dg-dlg [data-dg-tab="perso"]', x => x.click()); await p.waitForSelector('.h-dg-dlg [data-dgp-xsec="construit"]', {state: 'attached'}); await p.$eval('.h-dg-dlg [data-dgp-xsec="construit"]', d => { d.open = true; d.scrollIntoView(); }); if (SHOTS) await p.screenshot({path: path.join(SHOTS, `${k}-${w}-perso.png`)});
                const over = await p.evaluate(() => { const s = document.querySelector('[data-dgp-xsec="construit"]'), r = document.querySelector('.h-dgp-play'); return [document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth, r.getBoundingClientRect().right - innerWidth]; }); assert.ok(over.every(x => x <= 1), k + ' déborde : ' + over.join());
            }
            await p.close();
        });
        await t('navigateur : aucune erreur', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};
(async () => { await nodePart(); if (!process.env.NO_BROWSER) await browserPart(); console.log(failed ? `\n✗ ${failed} échec(s), ${n} réussi(s)` : `\n✓ ${n} essais réussis`); process.exit(failed ? 1 : 0); })();
