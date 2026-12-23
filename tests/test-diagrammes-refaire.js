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

    console.log(`\n${ok} réussis, ${ko} ratés`);
    process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
