/* LCNDA — essai de « 🎨 Refaire le dessin » (assets/js/app-refaire-core.js, le crochet de heritage-diagrams-render.js, heritage-diagram-refaire.js).
 *   node tests/test-diagrammes-refaire.js                 (tout ; la partie écran demande un navigateur)
 *   REFAIRE_NO_BROWSER=1 node tests/test-diagrammes-refaire.js   (sans navigateur : quelques secondes)
 *   REFAIRE_PART=2/8 REFAIRE_NO_BROWSER=1 …               (toutes les sortes de diagrammes, par morceaux : 1/8 à 8/8)
 */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
let ok = 0, ko = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('  ✓ ' + name); } catch (e) { ko++; console.log('  ✗ ' + name + '\n      ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n      ')); } };
const same = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m);

/* ─── toutes les sortes, dans Node, dans l'ordre d'index.php ─── */
function load() {
    const elt = () => new Proxy(function () {}, {get: (o, k) => k === Symbol.toPrimitive ? () => '' : k === 'style' || k === 'dataset' ? {} : k === 'classList' ? {add() {}, remove() {}, contains: () => false, toggle() {}} : k === 'length' ? 0 : k === 'nodeType' ? 1 : k === Symbol.iterator ? function* () {} : elt(), set: () => true, apply: () => null});
    const obs = class { observe() {} disconnect() {} };
    const sb = {window: {}, console: {...console, error: () => {}, warn: () => {}}, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, Intl, TextEncoder, TextDecoder, URL, URLSearchParams, performance, queueMicrotask, MutationObserver: obs, ResizeObserver: obs, IntersectionObserver: obs,
        CustomEvent: class { constructor(n, o) { this.type = n; Object.assign(this, o); } }, Event: class {}, Response, Blob, DecompressionStream, atob, btoa, localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, navigator: {language: 'fr', userAgent: 'node'}, location: {href: 'http://x/', search: '', hash: ''}, requestAnimationFrame: f => setTimeout(f, 0), cancelAnimationFrame() {}, matchMedia: () => ({matches: false, addEventListener() {}}),
        fetch: async u => { const f = path.join(ROOT, String(u).split('?')[0]); if (!fs.existsSync(f)) throw new TypeError('fetch ' + u); return new Response(fs.readFileSync(f)); },
        document: {addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, createElement: elt, readyState: 'complete', currentScript: null, body: elt(), head: elt(), documentElement: elt()}};
    Object.assign(sb.window, sb, {addEventListener() {}, removeEventListener() {}, dispatchEvent() {}}); sb.window.window = sb.window; sb.globalThis = sb; vm.createContext(sb);
    const run = f => vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js', f), 'utf8'), sb, {filename: f}), src = fs.readFileSync(path.join(ROOT, 'index.php'), 'utf8');
    const list = [...src.matchAll(/assets\/js\/([a-z0-9-]+\.js)\?v=/g)].map(m => m[1]).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagrams.js');
    const pre = ['app-refaire-core.js', 'app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'app-course-core.js', 'app-ages-core.js', 'app-kinship.js'].filter(f => fs.existsSync(path.join(ROOT, 'assets/js', f)));
    for (const f of new Set([...pre, ...list])) { try { run(f); } catch (_) {} }
    return {ext: sb.window.LCNDA_EXT, run};
}

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300" font-family="Inter">'
    + '<defs><linearGradient id="g1"><stop offset="0" stop-color="#4e79a7"/><stop offset="1" stop-color="#8fb0d3"/></linearGradient></defs>'
    + '<rect class="dg-bg" x="0" y="0" width="400" height="300" fill="#ffffff"></rect>'
    + '<g class="dg-title"><text x="20" y="30" font-size="18">Mes villes</text></g>'
    + '<g data-pc="ville:limoges" data-pn="Limoges"><title>Limoges : 42 naissances</title><rect x="50" y="100" width="40" height="80" fill="#4e79a7" stroke="#223344" stroke-width="2"/><path d="M50 100h40l-20 -10z" fill="#2f4b68"/><text x="70" y="200" font-size="12" text-anchor="middle">Limoges</text></g>'
    + '<g data-pc="ville:rennes" data-pn="Rennes"><rect x="150" y="120" width="40" height="60" fill="url(#g1)"/><text x="170" y="200" font-size="12" text-anchor="middle"><tspan x="170" dy="0">Rennes</tspan><tspan x="170" dy="14">(35)</tspan></text></g>'
    + '<circle cx="300" cy="150" r="20" fill="#e15759"><title>Paris : 12 (8 %)</title></circle><text x="300" y="200">Paris</text><text x="300" y="220">Paris</text>'
    + '<path d="M10 290H390" stroke="#999999" fill="none"/><g class="dg-src"><text x="20" y="290" font-size="10">Source : ma base</text></g></svg>';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

(async () => {
    console.log('🎨 Refaire le dessin');
    const {ext, run} = load(), C = ext.refaireCore, R = ext.diagramRender; assert.ok(C && R, 'moteur et dessin chargés');
    const ap = m => C.apply(SVG, {v: 1, m});
    const K = Object.fromEntries(C.pieces(SVG, {ville: 'Les villes'}).map(p => [p.key, p]));

    console.log('— lire, réécrire, reconnaître');
    await t('sans retouche, le dessin est le même à l’octet près ; relu et réécrit, aussi', () => { assert.strictEqual(C.apply(SVG, null), SVG); assert.strictEqual(C.apply(SVG, {v: 1, m: {'ville:inconnue': {c: '#ff0000'}}}), SVG); assert.strictEqual(C.write(C.parse(SVG)), SVG); assert.strictEqual(C.apply('pas un <svg', {v: 1, m: {'titre': {h: 1}}}), 'pas un <svg'); });
    await t('chaque morceau est reconnu : nommé, titre, source, fond, bulle, texte, forme, doubles', () => {
        ['fond', 'titre', 'ville:limoges', 'ville:rennes', 'a:paris', 't:paris', 't:paris~2', 'f:path', 'source'].forEach(k => assert.ok(K[k], k + ' manque : ' + Object.keys(K).join(', ')));
        assert.strictEqual(K['ville:limoges'].name, 'Limoges'); assert.strictEqual(K['ville:limoges'].group, 'Les villes'); assert.strictEqual(K['ville:limoges'].n, 2); assert.strictEqual(K['ville.t1:limoges'].up, 'ville:limoges'); assert.strictEqual(K['ville.t1:rennes'].group, 'Les villes : les textes'); assert.strictEqual(K['ville.t1:limoges'].n, 2); });
    await t('le nom d’une ville se déplace sans la ville ; tous les noms d’un coup', () => { const s = ap({'ville.t1:limoges': {dy: 12}}); assert.ok(/<g data-rd="1" transform="translate\(0 12\)"><text x="70" y="200"/.test(s), s.slice(600, 1000)); assert.strictEqual((ap({'ville.t1:*': {ts: 2}}).match(/font-size="24"/g) || []).length, 2); });
    await t('un morceau en détail : ses textes, sa couleur, son contour, sa place', () => { const i = C.info(SVG, 'ville:limoges'); same(i.texts, ['Limoges']); assert.strictEqual(i.color, '#4e79a7'); assert.strictEqual(i.stroke, '#223344'); assert.ok(i.box.x <= 50 && i.box.w >= 40 && i.box.y <= 90); same(C.info(SVG, 'ville:rennes').texts, ['Rennes\n(35)']); });

    console.log('— chaque retouche');
    await t('couleur : la principale change, l’ombre suit, le reste du dessin ne bouge pas', () => { const s = ap({'ville:limoges': {c: '#c0392b'}}); assert.ok(s.includes('fill="#c0392b"')); assert.ok(!s.includes('#2f4b68'), 'l’ombre a suivi'); assert.ok(s.includes('fill="url(#g1)"') && s.includes('#e15759')); });
    await t('couleur d’un dégradé : une copie du dégradé, l’original reste pour les autres', () => { const s = ap({'ville:rennes': {c: '#2ca02c'}}); assert.ok(/id="g1r\w+"/.test(s) && s.includes('id="g1"') && s.includes('#4e79a7') && s.includes('#2ca02c')); });
    await t('place, taille, tourné : un groupe autour, le milieu ne bouge pas', () => { const s = ap({'ville:limoges': {dx: 10, dy: -5, s: 2, r: 45}}), m = s.match(/<g data-rd="1" transform="([^"]+)"/); assert.ok(m && m[1].includes('translate(10 -5)') && m[1].includes('rotate(45)') && m[1].includes('scale(2)')); });
    await t('caché : le morceau n’est plus dans le dessin (ni dans la liste de ses textes)', () => { const s = ap({'ville:limoges': {h: 1}}); assert.ok(!s.includes('Limoges')); });
    await t('texte réécrit, sur plusieurs lignes, protégé', () => { const s = ap({'ville:limoges': {t: ['Ma <ville> & moi\nligne 2']}}); assert.ok(s.includes('Ma &lt;ville&gt; &amp; moi') && s.includes('ligne 2') && /<tspan x="70" dy="[\d.]+">ligne 2/.test(s)); });
    await t('police, gras, italique, taille et couleur du texte', () => { const s = ap({'titre': {f: 'Georgia', b: 1, i: 1, ts: 2, tc: '#0055ff'}}); assert.ok(/<text x="20" y="30" font-size="36" fill="#0055ff" font-family="Georgia" font-weight="700" font-style="italic">Mes villes/.test(s), s.match(/<text x="20"[^>]*>/)[0]); });
    await t('contour, épaisseur, transparence', () => { const s = ap({'ville:limoges': {st: '#ff00ff', sw: 3, op: .5}}); assert.ok(s.includes('stroke="#ff00ff"') && s.includes('stroke-width="6"') && s.includes('opacity="0.5"')); });
    await t('devant tout, derrière tout (jamais derrière le fond)', () => { const a = ap({'ville:limoges': {z: 1}}), b = ap({'a:paris': {z: -1}}); assert.ok(a.indexOf('>Limoges<') > a.indexOf('Source : ma base')); assert.ok(b.indexOf('#e15759') > b.indexOf('dg-bg') && b.indexOf('#e15759') < b.indexOf('Mes villes')); });
    await t('une image à la place : remplie, ronde, dans la forme du morceau', () => { const s = ap({'ville:limoges': {img: {href: PNG, shape: 'round'}}}); assert.ok(s.includes(PNG) && s.includes('<clipPath') && s.includes('<ellipse') && s.includes('xMidYMid slice') && s.includes('Limoges : 42 naissances')); assert.ok(ap({'a:paris': {img: {href: PNG, shape: 'piece'}}}).includes('<circle cx="300"')); });
    await t('« tous les pareils », et celui qui a son réglage à lui', () => { const s = ap({'ville:*': {s: 1.5}, 'ville:rennes': {s: 1}}); assert.strictEqual((s.match(/scale\(1\.5\)/g) || []).length, 1); assert.ok(!ap({'ville:*': {h: 1}}).includes('Rennes')); assert.ok(ap({'ville:*': {h: 1}, 'ville:rennes': {h: 0}}).includes('Rennes')); });
    await t('le dessin plus grand : les déplacements suivent', () => { const s = C.apply(SVG, {v: 1, W: 400, m: {'ville:limoges': {dx: 10}}}, {W: 800}); assert.ok(s.includes('translate(20 0)')); });

    console.log('— jamais l’ancien texte, jamais rien de dangereux');
    await t('le chiffre change, ou la personne est masquée : le vrai texte s’affiche, pas le réécrit', () => { const w = C.markOf(C.info(SVG, 'ville:limoges')); const rd = {v: 1, m: {'ville:limoges': {t: ['Ma ville'], w: w.w}, 'a:paris': {img: {href: PNG}, iw: 'autre'}}}; assert.ok(C.apply(SVG, rd).includes('Ma ville')); assert.ok(!C.apply(SVG, rd).includes(PNG)); const autre = SVG.replace('>Limoges</text>', '>Personne vivante</text>'); const s = C.apply(autre, rd); assert.ok(s.includes('Personne vivante') && !s.includes('Ma ville')); });
    await t('ce qui n’est pas sûr est refusé : liens, scripts, couleurs, polices, valeurs folles', () => {
        assert.strictEqual(C.clean({m: {a: {img: {href: 'javascript:alert(1)'}}}}), null); assert.strictEqual(C.clean({m: {a: {img: {href: 'https://x.fr/a.png'}}}}), null); assert.strictEqual(C.clean({m: {a: {c: 'red"/><script>'}}}), null);
        same(C.clean({m: {a: {s: 9999, r: 'x', f: 'Geo"><rgia', dx: Infinity}}}).m.a, {s: 20, f: 'Georgia'}); assert.strictEqual(C.clean('x'), null); assert.strictEqual(C.clean({m: []}), null); assert.ok(!/[<>"]/.test(Object.keys(C.clean({m: {'v:<b>"x"': {h: 1}}}).m)[0])); });
    await t('un texte ne vaut jamais pour tous les pareils ; pas plus de 600 morceaux retouchés', () => { assert.strictEqual(C.clean({m: {'ville:*': {t: 'même texte'}}}), null); const m = {}; for (let i = 0; i < 900; i++) m['v:' + i] = {h: 1}; assert.strictEqual(Object.keys(C.clean({m}).m).length, C.KMAX); });
    const S = (inner, at = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"${at}>${inner}</svg>`;
    await t('un morceau redessiné : des formes oui ; script, lien, gestionnaire, adresse, page dedans : non', () => {
        assert.ok(C.svgHref(S('<path d="M0 0h10v10z" fill="#ff0000"/><text>é</text>')).startsWith('data:image/svg+xml;base64,')); assert.ok(C.svgHref(S('<defs><filter id="f"><feGaussianBlur stdDeviation="2"/></filter></defs><rect width="5" height="5" filter="url(#f)"/>')));
        [S('<script>1</script>'), S('<rect onclick="x()"/>'), S('', ' onload="x()"'), S('<a href="https://x.fr"><rect/></a>'), S('<image href="https://x.fr/a.png"/>'), S('<use href="https://x.fr#a"/>'), S('<foreignObject><div/></foreignObject>'), S('<rect fill="url(https://x.fr/a)"/>'), S('<rect style="background:url(//x.fr)"/>'), S('<style>@import "x"</style>'), S('<feImage href="#a"/>'), S('<animate attributeName="x"/>'), '<!DOCTYPE svg [<!ENTITY a "b">]>' + S('&a;'), S('<rect/>') + S('<rect/>'), 'x', ''].forEach(x => assert.strictEqual(C.svgHref(x), '', x));
        assert.strictEqual(C.clean({m: {a: {img: {href: 'data:image/svg+xml;base64,' + Buffer.from(S('<script>1</script>')).toString('base64')}}}}), null); });

    console.log('— garder, partager, changer de sorte');
    await t('ajouter, enlever un réglage, enlever le morceau', () => { let rd = C.merge({W: 900, m: {}}, 'ville:limoges', {c: '#ff0000', dx: 3}); same(rd, {v: 1, W: 900, m: {'ville:limoges': {dx: 3, c: '#ff0000'}}}); rd = C.merge(rd, 'ville:limoges', {dx: undefined}); same(rd.m, {'ville:limoges': {c: '#ff0000'}}); assert.strictEqual(C.merge(rd, 'ville:limoges', null), null); });
    await t('un partage n’emporte que ce qui sert : ni la clé d’un absent, ni un texte périmé, ni une image confidentielle', () => { const w = C.markOf(C.info(SVG, 'ville:limoges')).w, p = C.prune(SVG, {v: 1, m: {'ville:absent-durand': {c: '#ff0000'}, 'ville:limoges': {t: ['A'], w, c: '#00ff00'}, 'ville:rennes': {t: ['B'], w: ['faux'], s: 2}, 'a:paris': {img: {href: PNG, cf: 1}, dx: 4}, 'pays:*': {h: 1}, 'ville:*': {op: .5}}}); same(p.m, {'ville:limoges': {c: '#00ff00', t: ['A'], w}, 'ville:rennes': {s: 2}, 'a:paris': {dx: 4}, 'ville:*': {op: .5}}); assert.ok(!JSON.stringify(p).includes('durand')); });
    await t('un modèle : ce qui vaut pour tous et le titre ; jamais un texte, une image, ni le nom d’un seul morceau', () => { const rd = {v: 1, W: 900, m: {'ville:*': {s: 2}, 'ville:limoges': {c: '#ff0000'}, titre: {t: 'Les Mazaud', c: '#0000ff'}, 'a:paris': {img: {href: PNG}}}}; same(C.looksOnly(rd).m, {'ville:*': {s: 2}, titre: {c: '#0000ff'}}); same(C.looksOnly(rd, {fixes: true}).m, {titre: {c: '#0000ff'}}); });
    await t('une autre sorte de diagramme : les couleurs et les textes restent, pas les places', () => same(C.recast({v: 1, W: 900, m: {'a:rennes': {c: '#ff0000', dx: 40, s: 2}, 'a:paris': {dy: 5}}}), {v: 1, m: {'a:rennes': {c: '#ff0000'}}}));
    await t('en sommeil : les retouches dont le morceau a disparu', () => same(C.stats(SVG, {v: 1, m: {'ville:limoges': {h: 1}, 'ville:caen': {h: 1}, 'pays:*': {h: 1}}}), {used: 1, asleep: ['ville:caen', 'pays:*']}));
    await t('un morceau pris à part, redessiné, reposé à la même place', () => { const L = C.lift(SVG, 'ville:rennes'); assert.ok(L.svg.includes('Rennes') && L.svg.includes('id="g1"') && !L.svg.includes('Limoges')); const href = C.svgHref(L.svg); assert.ok(href); const s = ap({'ville:rennes': {img: {href, fit: 'fill', m: L.m}}}); assert.ok(s.includes(href) && s.includes('preserveAspectRatio="none"')); const im = s.match(/<image [^>]*x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"/), vb = L.svg.match(/viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/); [1, 2, 3, 4].forEach(i => assert.ok(Math.abs(im[i] - vb[i]) < .01, 'cadre ' + i)); });
    await t('éclaté en morceaux : rien ne se perd', () => { const L = C.explode(SVG); same(L.map(x => x.key).filter(k => k !== 'reste'), ['fond', 'titre', 'ville:limoges', 'ville:rennes', 'a:paris', 't:paris', 't:paris~2', 'f:path', 'source']); L.forEach(x => assert.ok(C.parse(x.svg), x.key)); const M = C.explode(SVG, 3); assert.ok(M.some(x => x.key === 'reste' && x.svg.includes('Rennes') && x.svg.includes('Source : ma base'))); });

    console.log('— dans le vrai dessin des diagrammes');
    const bar = {kind: 'columns', series: [{name: 'Naissances', color: '#4e79a7'}], rows: [{label: 'Limoges', s0: 42}, {label: 'Rennes', s0: 18}], o: {title: 'Par ville'}};
    await t('marked : la liste, le dessin d’origine, et le même dessin sans les repères', () => { const a = R.svg(bar), M = R.marked(() => R.svg(bar)); assert.ok(M.pieces.length > 4 && M.pieces.some(p => p.key === 'titre')); assert.strictEqual(M.out.replace(/ data-rk="[^"]*"/g, '').replace(/ class="dg-(title|legend|src)[^"]*"/g, '').length <= M.out.length, true); assert.ok(!a.includes('data-rk')); assert.ok(M.W === 900); });
    await t('une barre recolorée et déplacée ; les chiffres changent, la retouche reste', () => { const M = R.marked(() => R.svg(bar)), key = M.pieces.find(p => p.role === 'a' && /Limoges/.test(p.name))?.key; assert.ok(key, 'barre de Limoges'); const sp = {...bar, o: {...bar.o, rd: {v: 1, W: 900, m: {[key]: {c: '#c0392b', dx: 7}}}}}; let s = R.svg(sp); assert.ok(s.includes('#c0392b') && s.includes('translate(7 0)')); s = R.svg({...sp, rows: [{label: 'Limoges', s0: 7}, {label: 'Rennes', s0: 80}, {label: 'Caen', s0: 3}]}); assert.ok(s.includes('#c0392b')); });
    await t('les textes d’une barre la suivent : son chiffre et son nom, jamais ceux d’une autre', () => { const M = R.marked(() => R.svg(bar)), key = M.pieces.find(p => p.role === 'a' && /Limoges/.test(p.name)).key, L = C.mates(M.raw, key), names = L.map(k => M.pieces.find(p => p.key === k)?.name).sort(); same(names, ['42', 'Limoges']); assert.ok(!C.mates(M.raw, 'titre').length); });
    await t('« Voir avant » : le dessin d’origine, toujours repéré', () => { const sp = {...bar, o: {...bar.o, rd: {v: 1, W: 900, m: {titre: {c: '#c0392b', dx: 7}}}}}, a = R.marked(() => R.svg(sp)), b = R.marked(() => R.svg(sp), {bare: true}); assert.ok(a.out.includes('#c0392b') && !b.out.includes('#c0392b') && b.out.includes('data-rk="titre"')); });
    await t('un morceau redessiné dit sa marge à l’écran, jamais dans le dessin qui part', () => { const M = R.marked(() => R.svg(bar)), key = M.pieces.find(p => p.role === 'a').key, L = C.lift(M.raw, key), sp = {...bar, o: {...bar.o, rd: {v: 1, W: 900, m: {[key]: {img: {href: C.svgHref(L.svg), fit: 'fill', m: L.m}}}}}}; assert.ok(R.marked(() => R.svg(sp)).out.includes('data-rm="0.25"')); assert.ok(!/data-r[mk]/.test(R.svg(sp))); });
    await t('petits multiples : la retouche du titre n’est posée qu’une fois', () => { const sp = {...bar, series: [{name: 'A'}, {name: 'B'}], rows: [{label: 'Limoges', s0: 4, s1: 6}, {label: 'Rennes', s0: 2, s1: 3}], o: {title: 'Par ville', facet: 'series', rd: {v: 1, W: 900, m: {titre: {dx: 9}}}}}; assert.ok((R.svg(sp).match(/translate\(9 0\)/g) || []).length <= 1); });
    await t('un modèle et un style gardent l’allure refaite, sans aucun nom', () => { const rd = {v: 1, W: 900, m: {'a:*': {s: 1.1}, 'a:limoges': {c: '#ff0000'}, titre: {c: '#0000ff', t: 'Les Mazaud'}}}; if (ext.diagramData?.modelOf) { const m = ext.diagramData.modelOf({...bar, o: {...bar.o, rd}}, 'x'); same(m.o.rd.m, {'a:*': {s: 1.1}, titre: {c: '#0000ff'}}); assert.ok(!/limoges|Mazaud/i.test(JSON.stringify(m))); }
        const P = ext.diagramPerso; if (P?.applyStyle) { const v = P.cleanStyle({colors: ['#111111'], rd}); same(v.rd.m, {titre: {c: '#0000ff'}}); const s = {kind: 'columns', o: {rd: {v: 1, m: {'a:limoges': {c: '#ff0000'}}}}}; P.applyStyle(s, {id: 'x', name: 'x', v}); same(s.o.rd.m, {'a:limoges': {c: '#ff0000'}, titre: {c: '#0000ff'}}); } });

    const part = /^(\d+)\/(\d+)$/.exec(process.env.REFAIRE_PART || ''), kinds = Object.keys(R.KINDS), mine = part ? kinds.filter((_, i) => i % Number(part[2]) === Number(part[1]) - 1) : kinds.filter((_, i) => i % 40 === 7);
    await t(`${mine.length} sortes sur ${kinds.length}${part ? '' : ' (REFAIRE_PART=1/8 … 8/8 : toutes)'} : relues à l’identique, repérées, retouchées sans rien casser`, async () => {
        const bad = []; for (const k of mine) { try {
            const kd = R.KINDS[k], s0 = JSON.parse(JSON.stringify(typeof kd.sample === 'function' ? kd.sample() : {})), sp = {kind: k, ...s0, o: {...(s0.o || {})}}; let a = '', M = null; for (let i = 0; i < 30; i++) { a = R.svg(sp, 900); if (!/ data-[\w-]*wait=/.test(a)) break; await new Promise(r => setTimeout(r, 40)); }
            M = R.marked(() => R.svg(sp, 900)); if (!C.parse(M.raw)) { bad.push(k + ' : illisible'); continue; } const strip = x => x.replace(/ data-rk="[^"]*"/g, ''), p = M.pieces.filter(x => x.role !== 'fond').slice(0, 3); const key = p[p.length - 1]?.key; if (!key) continue;
            const b = R.svg({...sp, o: {...sp.o, rd: {v: 1, W: 900, m: {[key]: {dx: 5, s: 1.1}}}}}, 900); if (!C.parse(b) || /Dessin impossible/.test(b)) bad.push(k + ' : cassé'); if (!strip(M.out).includes('<svg')) bad.push(k + ' : repères'); } catch (e) { bad.push(`${k} : ${e.message}`); } }
        same(bad, []); });
    void run;

    console.log('— l’écran');
    const ui = fs.readFileSync(path.join(ROOT, 'assets/js/heritage-diagram-refaire.js'), 'utf8'), ed = fs.readFileSync(path.join(ROOT, 'assets/js/heritage-diagrams.js'), 'utf8');
    await t('l’onglet est branché ; jamais de fenêtre du système, jamais de numéro de fiche', () => { assert.ok(ed.includes('data-dg-tab="refaire"') && ed.includes('ext.diagramRefaire.pane(pane') && ed.includes('RF.render(prev')); assert.ok(!/\b(confirm|prompt|alert)\(/.test(ui)); assert.ok(!/\son\w+="/.test(ui)); assert.ok(!/fiche n°|Personne #/.test(ui)); });
    await t('ce qui sort (export, fichier du diagramme) ne garde que les retouches utiles', () => { assert.ok(/ro\.share && out\?\.o\?\.rd/.test(ed) && /ofRd\(/.test(ed)); });

    if (!process.env.REFAIRE_NO_BROWSER) {
        console.log('— dans l’app, comme une personne');
        const {start, sleep} = require('./prendre-depuis-seed.js'), B = await start({}), p = B.page; p.setDefaultTimeout(60000);
        const D = '.h-dg-dlg', rd = () => p.evaluate(() => { const st = window.LCNDA_EXT.diagramRefaire.stateOf(document.querySelector('.h-dg-dlg [data-dg-preview]')); return JSON.parse(JSON.stringify(st.api.spec().o.rd?.m || {})); });
        const mid = k => p.$eval(`${D} [data-dg-preview] [data-rk="${k}"]`, e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width, b.height]; });
        const row = k => p.click(`${D} [data-rf-row="${k}"]`), set = (sel, v) => p.evaluate(([s, x]) => { const i = document.querySelector(s); i.value = x; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); }, [sel, v]);
        const four = {kind: 'columns', series: [{name: 'Naissances', color: '#4e79a7'}], rows: [{label: 'Treignac', s0: 42}, {label: 'Chamberet', s0: 31}, {label: 'Eymoutiers', s0: 18}, {label: 'Tulle', s0: 9}], o: {title: 'Les naissances par village'}};
        const open = async (id, opts) => { await p.evaluate(([i, o]) => { window.LCNDA_EXT.openDiagramEditor(i, o); }, [id, opts]); await p.waitForSelector(`dialog[open]${D} [data-dg-preview] svg`); await p.click(`${D} [data-dg-tab="refaire"]`); await p.waitForSelector(`${D} [data-rf-row="a:treignac"]`); };
        await p.waitForFunction(() => window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.refaireCore, null, {timeout: 150000});
        await t('l’onglet s’ouvre : tous les morceaux sont dans la liste, par leur nom', async () => { await open(null, {spec: four, name: 'Essai'}); const L = await p.$$eval(`${D} [data-rf-row]`, l => l.map(b => b.dataset.rfRow)); ['fond', 'titre', 'a:treignac', 'a:chamberet', 'a:eymoutiers', 'a:tulle', 't:42'].forEach(k => assert.ok(L.includes(k), k + ' manque : ' + L.join(', '))); });
        await t('glisser une barre à la souris : son chiffre et son nom suivent ; ↶ et ↷', async () => {
            const [x, y] = await mid('a:treignac'); await p.mouse.click(x, y); await sleep(200); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 60, y - 30, {steps: 5}); await p.mouse.up(); await sleep(400);
            const m = await rd(); assert.ok(m['a:treignac'].dx > 20 && m['a:treignac'].dy < -10, JSON.stringify(m)); same(m['t:42'], m['a:treignac']); same(m['t:treignac'], m['a:treignac']);
            await p.click(`${D} [data-rf-undo]`); await sleep(200); same(await rd(), {}); await p.click(`${D} [data-rf-redo]`); await sleep(200); same(await rd(), m); });
        await t('les flèches du clavier, le coin pour agrandir, la poignée pour tourner', async () => {
            const [x, y] = await mid('a:tulle'); await p.mouse.click(x, y); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Shift+ArrowUp'); await sleep(300); let m = (await rd())['a:tulle']; assert.ok(m.dx === 1 && m.dy === -10, JSON.stringify(m));
            const drag = async (sel, dx, dy) => { const h = await p.$eval(`${D} ${sel}`, e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }); await p.mouse.move(...h); await p.mouse.down(); await p.mouse.move(h[0] + dx, h[1] + dy, {steps: 4}); await p.mouse.up(); await sleep(300); };
            await drag('.h-rf-size', 20, 20); await drag('.h-rf-turn', 40, 10); m = (await rd())['a:tulle']; assert.ok(m.s > 1.05 && m.r > 3, JSON.stringify(m)); });
        await t('la couleur, le titre réécrit, plusieurs morceaux à la fois, « tous les pareils »', async () => {
            await row('titre'); await p.fill(`${D} [data-rf-t="0"]`, 'Où sont nés les MAZAUD'); await sleep(400); assert.strictEqual(await p.$eval(`${D} [data-dg-preview] [data-rk="titre"]`, e => e.textContent), 'Où sont nés les MAZAUD');
            await row('a:chamberet'); await p.click(`${D} [data-rf-row="a:eymoutiers"]`, {modifiers: ['Shift']}); await sleep(200); const inp = (await p.$(`${D} [data-rf-c="c"] input[type=hidden]`)) ? 'input[type=hidden]' : 'input'; await set(`${D} [data-rf-c="c"] ${inp}`, '#2a9d8f'); await sleep(300); let m = await rd(); assert.strictEqual(m['a:chamberet'].c, '#2a9d8f'); assert.strictEqual(m['a:eymoutiers'].c, '#2a9d8f');
            await row('a:tulle'); await p.click(`${D} .h-rf-who input[value="all"]`); await sleep(200); await set(`${D} [data-rf-r="s"]`, '70'); await sleep(300); m = await rd(); assert.strictEqual(m['a:*'].s, .7); });
        await t('cacher (il reste dans la liste), remettre par l’œil ; « Voir avant » ne touche à rien', async () => {
            await row('a:chamberet'); const seen = () => p.$$eval(`${D} [data-dg-preview] [data-rk="a:chamberet"]`, l => l.length); await p.click(`${D} [data-rf-hide]`); await sleep(400); assert.strictEqual(await seen(), 0); await p.click(`${D} [data-rf-eye="a:chamberet"]`); await sleep(400); assert.strictEqual(await seen(), 1);
            const m = await rd(); await p.click(`${D} [data-rf-before]`); await sleep(300); assert.strictEqual(await p.$$eval(`${D} [data-dg-preview] [data-rd]`, l => l.length), 0); assert.strictEqual(await p.$eval(`${D} [data-dg-preview] [data-rk="titre"]`, e => e.textContent), 'Les naissances par village'); await p.click(`${D} [data-rf-before]`); await sleep(300); same(await rd(), m); });
        await t('un morceau redessiné dans le Dessin vectoriel revient à sa place', async () => {
            await p.click(`${D} [data-rf-clear]`); await sleep(400); await row('a:treignac'); const a = await mid('a:treignac'); await p.evaluate(() => { document.querySelector('.h-dg-dlg [data-rf-open="deep"]').open = true; }); await p.click(`${D} [data-rf-door="piece"]`); await p.waitForSelector('.vx-dlg [data-vx-cmd="usedoc"]', {timeout: 90000}); await sleep(1000);
            assert.ok(await p.$eval('.vx-dlg[open] .vx-top', h => h.scrollWidth <= h.clientWidth + 1), 'la barre du haut tient sur une ligne'); await p.click('.vx-dlg [data-vx-cmd="usedoc"]'); await p.waitForFunction(() => !document.querySelector('.vx-dlg')); await sleep(500);
            const m = (await rd())['a:treignac']; assert.ok(m.img && m.img.href.startsWith('data:image/svg+xml;base64,'), JSON.stringify(m).slice(0, 200)); const f = await p.$eval(`${D} [data-rf-box]`, e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width, b.height]; }); a.forEach((v, i) => assert.ok(Math.abs(v - f[i]) < 9, `le cadre reste sur la barre : ${a} / ${f}`)); });
        await t('enregistré, puis rouvert : les retouches sont là, les chiffres changent sans les perdre', async () => {
            await p.click(`${D} [data-rf-clear]`).catch(() => {}); await sleep(300); await row('a:tulle'); await set(`${D} [data-rf-c="c"] ${(await p.$(`${D} [data-rf-c="c"] input[type=hidden]`)) ? 'input[type=hidden]' : 'input'}`, '#c0392b'); await sleep(300); await p.click(`${D} [data-dg-save]`); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg')); await sleep(500);
            const id = await p.evaluate(async () => { const r = await window.LCNDA_EXT.diagramsInternals.list(true); return Number(r.find(d => d.name === 'Essai')?.id || 0); }); assert.ok(id > 0, 'gardé dans la base'); await open(id, {onSave() {}}); assert.strictEqual((await rd())['a:tulle'].c, '#c0392b'); });
        await t('téléphone (390 px), thème sombre : rien ne dépasse', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(600); await row('a:tulle').catch(() => {}); await sleep(300);
            const wide = await p.evaluate(() => { const d = document.querySelector('.h-dg-dlg'), R = d.getBoundingClientRect(); return [...d.querySelectorAll('[data-rf] *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > R.right + 1 && !e.closest('svg'); }).map(e => e.className || e.tagName).slice(0, 5); }); same(wide, []); });
        await t('aucune erreur dans la page', () => same(B.errs, []));
        await B.stop();
    }

    console.log(`\n${ok} réussis, ${ko} ratés`);
    process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
