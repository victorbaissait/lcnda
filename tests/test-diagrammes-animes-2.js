'use strict';
/**
 * 🎬 Diagrammes animés, propositions 11 à 20 (assets/js/heritage-diagram-anime-construit.js et les sortes qu'il anime).
 *     node tests/test-diagrammes-animes-2.js        (NO_BROWSER=1 : sans navigateur ; SANS_FILM=1 : sans fabriquer le GIF ; ANIME_SHOTS=<dossier> : captures)
 * 1. Sans navigateur, tous les fichiers de diagrammes et du Studio chargés comme dans index.php : sans animation demandée le dessin est le même
 *    au caractère près ; chaque image se calcule seule ; rien ne saute ; ce que dit la barre est juste ; pas assez de dates : le nombre est dit.
 * 2. Navigateur, à 1440 px puis à 390 px (sombre, mouvements réduits) : la barre ▶ des 19 sortes, « 🎬 Se construit », l'export, un GIF, le Studio, aucune erreur.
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
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true}); spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db()->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(\'Jean\',\'MAZAUD\',\'male\',\'deceased\')");'], {cwd: root, env}); // une base sans personne montre l'écran du premier lancement : l'app ne démarrerait pas
    const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}/`, proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch(), SHOTS = process.env.ANIME_SHOTS, D = '.h-dg-dlg', V = `${D} [data-dg-preview]`, X = `${D} [data-dgp-xsec="construit"]`, BAR = `${D} [data-dgp-play]`, there = {state: 'attached'};
    try {
        for (const [w, dark, opts] of [[1440, false, {}], [390, true, {hasTouch: true, reducedMotion: 'reduce'}]]) {
            const lab = `${w} px${dark ? ', sombre, mouvements réduits' : ''}`, ctx = await browser.newContext({viewport: {width: w, height: 900}, colorScheme: dark ? 'dark' : 'light', ...opts}), p = await ctx.newPage(), errors = [], off = []; p.setDefaultTimeout(60000);
            p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { off.push(r.request().url()); return r.abort(); }); // rien d'Internet
            // svg() : ce qui se voit (formes, places, couleurs, textes) ; l'aperçu, le thème, les bulles et ✎ renommer posent après coup des classes, des attributs, des infobulles et une phrase de description
            const same = (x, y, m) => { if (x === y) return; let i = 0; while (x[i] === y[i]) i++; assert.fail(`${m} : obtenu « ${x.slice(Math.max(0, i - 80), i + 120)} », attendu « ${y.slice(Math.max(0, i - 80), i + 120)} »`); };
            const tap = q => p.$eval(q, e => e.click()), svg = async () => norm(await p.$eval(`${V} svg`, e => { const c = e.cloneNode(true); c.querySelectorAll('*').forEach(x => [...x.attributes].forEach(n => { if (/^(class$|id$|role$|tabindex$|aria-|data-)/.test(n.name)) x.removeAttribute(n.name); })); c.querySelectorAll('title, desc').forEach(x => x.remove()); return c.innerHTML; })), shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, `${name}-${w}.png`)}); } };
            const open = async (k, o) => { await p.evaluate(([s, k2]) => { document.querySelectorAll('dialog').forEach(d => { if (d.open) d.close(); if (d.matches('.h-dg-dlg, .ui-export')) d.remove(); }); document.querySelectorAll('.h-dg-dlg').forEach(d => d.remove()); window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: k2}); }, [mk(k, o), k]); await p.waitForSelector(`${V} svg`, there); await p.waitForSelector(`${BAR} [data-dgp-p]`, there); };
            const seek = x => p.$eval(`${BAR} input[type=range]`, (r, v) => { r.value = String(Number(r.max) * v); r.dispatchEvent(new Event('input', {bubbles: true})); }, x), say = () => p.$eval(`${BAR} output`, e => e.textContent);
            const fits = async (q, k) => { const r = await p.$eval(q, e => [document.documentElement.scrollWidth - innerWidth, e.scrollWidth - e.clientWidth, Math.round(e.getBoundingClientRect().right - innerWidth)]); assert.ok(r.every(v => v <= 1), `${k} : ${q} déborde : ${r.join()}`); };
            const perso = async () => { await tap(`${D} [data-dg-tab="perso"]`); await p.waitForSelector(X, there); await p.$eval(X, e => { for (let x = e; x; x = x.parentElement) if (x.tagName === 'DETAILS') x.open = true; e.scrollIntoView(); }); };
            await t(`navigateur ${lab} : l’app démarre`, async () => { await p.goto(base, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => { const E = window.LCNDA_EXT; return window.LCNDA_APP?.state?.bootstrap && E?.openDiagramEditor && E.animeConstruit && E.animExport && E.openAnimStudio && E.diagramsInternals; }, null, {timeout: 120000}); if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); off.length = 0; });
            await t(`navigateur ${lab} : chaque sorte a sa barre ▶ ; le curseur change l’image, « ⤢ Tout » rend le dessin, rien ne déborde`, async () => {
                for (const k of [...BUILD, ...YEARS]) { await open(k); const rest = await svg(); await seek(.55); const mid = await svg(); assert.notEqual(mid, rest, k); assert.doesNotMatch(mid, BAD, k); assert.ok((await say()).length > 2, k); await fits(BAR, k); await shot(k);
                    await tap(`${BAR} [data-dgp-all]`); same(await svg(), rest, k + ' : ⤢ Tout'); assert.equal(await p.$eval(BAR, e => !!e.querySelector('[data-dgp-anim]') && !!e.querySelector('[data-dgp-video]')), true, k + ' : 🎬 et 🎞'); }
            });
            await t(`navigateur ${lab} : ▶ joue, ⏸ arrête`, async () => {
                const other = async (v, k) => { for (let i = 0; i < 200; i++) { const x = await svg(); if (x !== v) return x; await p.waitForTimeout(50); } throw new Error(k + ' ne bouge pas'); };
                for (const k of ['butterfly', 'lexis', 'marey', 'metro']) { await open(k); const a = await svg(); await tap(`${BAR} [data-dgp-p]`); await other(await other(a, k), k); assert.equal(await p.$eval(`${BAR} [data-dgp-p]`, e => e.textContent), '⏸'); await tap(`${BAR} [data-dgp-p]`); assert.equal(await p.$eval(`${BAR} [data-dgp-p]`, e => e.textContent), '▶'); const c = await svg(); await p.waitForTimeout(1500); same(await svg(), c, k + ' bouge encore à l’arrêt'); }
            });
            await t(`navigateur ${lab} : en sombre, aucune image claire pendant ▶ (pas d’éclair), et le liseré des textes suit l’encre`, async () => {
                // par le vrai réglage : posé à la main sur la page, le thème serait repris par le prochain applyDesign (réglages relus un peu plus tard)
                await p.evaluate(() => { localStorage.setItem('genealogie-design', JSON.stringify({...window.LCNDA_APP.readDesignSettings(), preset: 'dark'})); window.LCNDA_APP.applyDesign(); }); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
                // la page bouge aussi ailleurs à chaque image (une horloge, un message) : les observateurs groupés par image passaient alors après le dessin, et tout le mouvement se voyait en clair
                await p.evaluate(() => { const z = document.body.appendChild(document.createElement('i')); z.hidden = true; const bat = () => { z.textContent = String(performance.now()); window.__bat = requestAnimationFrame(bat); }; bat(); window.__batFin = () => { cancelAnimationFrame(window.__bat); z.remove(); }; });
                for (const k of ['lexis', 'marey']) { await open(k); await p.waitForFunction(q => document.querySelector(q)?.getAttribute('data-lc-th') === 'dark', `${V} svg`); await tap(`${BAR} [data-dgp-p]`);
                    const light = await p.evaluate(async q => { let c = 0; for (let i = 0; i < 40; i++) { await new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))); if (document.querySelector(q)?.getAttribute('data-lc-th') !== 'dark') c++; } return c; }, `${V} svg`); assert.equal(light, 0, `${k} : ${light} images claires sur 40 (thème de la page : ${await p.evaluate(() => document.documentElement.dataset.theme)})`); await tap(`${BAR} [data-dgp-p]`); }
                await p.evaluate(() => window.__batFin());
                await seek(.55); await p.waitForFunction(q => document.querySelector(q)?.getAttribute('data-lc-th') === 'dark', `${V} svg`); const caps = await p.$$eval(`${V} svg text[stroke="#ffffff"].lc-th-tx`, l => l.map(e => [e.classList.contains('lc-th-sep'), getComputedStyle(e).stroke])); assert.ok(caps.length > 0 && caps.every(([on, c]) => on && c !== 'rgb(255, 255, 255)'), 'marey : ' + JSON.stringify(caps)); await shot('marey-sombre');
                if (!dark) await p.evaluate(() => { localStorage.setItem('genealogie-design', JSON.stringify({...window.LCNDA_APP.readDesignSettings(), preset: 'default'})); window.LCNDA_APP.applyDesign(); });
            });
            await t(`navigateur ${lab} : ⚙️ 🎬 Se construit — la durée, construction ou années, l’export`, async () => {
                for (const k of ['butterfly', 'lexis', 'marey', 'metro', 'icicle']) { await open(k); await perso(); await fits(X, k); await fits(BAR, k); await shot(k + '-perso'); }
                await p.$eval(`${X} [data-dga-dur]`, e => { e.value = '5'; e.dispatchEvent(new Event('change', {bubbles: true})); }); await p.waitForFunction(q => Number(document.querySelector(q)?.max) === 5, `${BAR} input[type=range]`);
                await p.$eval(`${X} [data-dga-by][value="years"]`, e => { e.checked = true; e.dispatchEvent(new Event('change', {bubbles: true})); }); await p.waitForFunction(([q, r]) => document.querySelector(q)?.checked && document.querySelector(r)?.step === '1', [`${X} [data-dga-by][value="years"]`, `${BAR} input[type=range]`]);
                await tap(`${X} [data-dga-by][value="build"]`); await p.waitForFunction(q => document.querySelector(q)?.step === 'any', `${BAR} input[type=range]`);
                await tap(`${X} [data-dga-out]`); await p.waitForSelector('dialog.ui-export[open]', there); const txt = await p.$eval('dialog.ui-export[open]', e => e.textContent); for (const f of ['MP4', 'WebM', 'GIF']) assert.ok(txt.includes(f), f); await fits('dialog.ui-export[open]', 'export'); await shot('export');
            });
            if (!process.env.SANS_FILM) await t(`navigateur ${lab} : un vrai GIF se fabrique`, async () => {
                const g = await p.evaluate(async s => { const o = await window.LCNDA_EXT.animeConstruit.makeFilm(s, {kind: 'gif'}), b = new Uint8Array(await o.blob.arrayBuffer()); let c = 0; for (let i = 0; i < b.length - 2; i++) if (b[i] === 0x21 && b[i + 1] === 0xf9 && b[i + 2] === 4) c++; return {ext: o.ext, head: String.fromCharCode(...b.slice(0, 6)), c}; }, mk('waterfall', {time: {dur: 2}})); assert.equal(g.ext, 'gif'); assert.match(g.head, /^GIF8/); assert.ok(g.c >= 8, `${g.c} images`);
            });
            await t(`navigateur ${lab} : 🎞 le Studio s’ouvre avec les deux points ◆ de la construction`, async () => {
                await open('p25bricks'); await tap(`${BAR} [data-dgp-anim]`); await p.waitForSelector('dialog.an-dlg[open] canvas[data-an-cv]', there); const q = await p.evaluate(() => { const s = window.LCNDA_EXT.__anim.P.data.scenes[0]; return [s.type, s.spec.kind, s.dur, (s.params?.avance || []).map(x => x.v)]; }); assert.deepEqual(q, ['diagram', 'p25bricks', 14, [0, 1]]); await shot('studio');
            });
            await t(`navigateur ${lab} : aucune erreur, rien demandé à Internet pour ces diagrammes`, () => { assert.deepEqual(errors, []); assert.deepEqual(off.filter(u => !/tile|openstreetmap|geopf/.test(u)), []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};
(async () => { await nodePart(); if (!process.env.NO_BROWSER) await browserPart(); console.log(failed ? `\n✗ ${failed} échec(s), ${n} réussi(s)` : `\n✓ ${n} essais réussis`); process.exit(failed ? 1 : 0); })();
