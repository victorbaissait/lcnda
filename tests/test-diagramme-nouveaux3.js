'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Trois diagrammes de plus (assets/js/heritage-diagram-nouveaux3.js, lib/diagram_nouveaux3.php) :
 *  🗺 plan avec données · 🎯 barres radiales superposées · 🌞 soleil hiérarchique (+ 📍 image annotée : pose au clic, image dans l'export).
 *   node tests/test-diagramme-nouveaux3.js        (DN3_SHOTS=dossier pour garder des captures)
 * 1. Bac à sable : catalogue, exemples (1440, 900, 390 px), places des repères gardées en % et mises à l'échelle, couleurs selon
 *    chaque champ, fiche liée relue et nom masqué (vivant, confidentiel), image mise dans le dessin, longueurs des anneaux,
 *    angles du soleil (360° en tout, les parts d'une part jamais plus grandes qu'elle), zoom et fil, textes piégés, beaucoup de lignes.
 * 2. Serveur (tests/fixtures/diagram-nouveaux3-seed.php, base temporaire) : info (noms masqués, génération, côté), ancêtres,
 *    branches, hiérarchies (lieux, métiers, sources, patronymes, sans les vivants ni les fiches confidentielles), 422.
 * 3. Navigateur (Playwright, sinon partie sautée) : les 3 sortes dans la galerie, dessin à 1440 / 390 px / sombre, pose au clic,
 *    vivant masqué, image dans le dessin, zoom du soleil, « Partir des données » ; aucune erreur JavaScript, pas de défilement de côté.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const SHOTS = process.env.DN3_SHOTS || '';
const MINE = ['dataplan', 'radialstack', 'sunhier'];

/* ── 1. Bac à sable ── */
const sb = { window: {}, console, setTimeout, clearTimeout, Intl };
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-manquants.js', 'heritage-diagram-nouveaux3.js']) vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, N3 = ext.diagramNouveaux3;
const draw = (spec, W = 900) => R.svg(spec, W);
const circles = s => [...s.matchAll(/<g class="dn3-mk" data-dn3-i="(\d+)"[^>]*><title>[^<]*<\/title><circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="([^"]+)"/g)].map(m => ({ i: +m[1], cx: +m[2], cy: +m[3], r: +m[4], fill: m[5] }));
const plane = s => { const m = s.match(/<rect data-dn3-plane="1" x="0" y="0" width="([\d.]+)" height="([\d.]+)"/); return m ? { w: +m[1], h: +m[2] } : null; };

(async () => {
    await t('les 3 sortes sont au catalogue : icône, groupe (Images, Chiffres, Parts), tableau, réglages, exemple, « Partir des données »', () => {
        same([...N3.KINDS], MINE);
        same(MINE.map(k => R.KINDS[k].group), ['Images', 'Chiffres', 'Parts']);
        MINE.forEach(k => { const K = R.KINDS[k]; assert.ok(K.icon && K.label && K.help && K.grids.length && K.options.length >= 8 && typeof K.sample === 'function' && K.fromApp?.html && K.fromApp?.bind, k); });
        assert.equal(typeof R.KINDS.dataplan.resolve, 'function'); assert.equal(typeof R.KINDS.dataplan.afterDraw, 'function'); assert.equal(typeof R.KINDS.sunhier.afterDraw, 'function');
        assert.match(R.KINDS.sunburst?.label || 'Soleil des lignées', /lignées/, 'le soleil des lignées existant reste là');
    });
    await t('chaque exemple et chaque réglage se dessine (1440, 900, 390 px), sans NaN', () => {
        const OPTS = { dataplan: [{}, { colorBy: 'century' }, { colorBy: 'branch', list: 'side' }, { colorBy: 'status', sizeBy: 'value' }, { colorBy: 'one', list: 'none' }, { plan: 'farm' }, { plan: 'church' }, { plan: 'village', colorBy: 'group' }],
            radialstack: [{}, { scale: 'common' }, { scale: 'common', commonMax: 100, sweep: 360 }, { values: 'both', track: false, round: false, colorBy: 'one', cols: 1 }, { labels: false, hole: 70, gap: 0 }],
            sunhier: [{}, { zoom: 'France' }, { zoom: 'France › Nouvelle-Aquitaine › Corrèze' }, { depth: 1, labels: 'none' }, { colorBy: 'depth', sort: 'none', labels: 'name', hole: 60 }, { zoom: 'nulle part' }] };
        for (const k of MINE) for (const o of OPTS[k]) for (const W of [1440, 900, 390]) {
            const sp = R.KINDS[k].sample(), s = draw({ kind: k, ...sp, o: { ...sp.o, ...o } }, W);
            assert.match(s, /^<svg [^>]*role="img"/, k); assert.doesNotMatch(s, BAD, `${k} ${JSON.stringify(o)} ${W}`); assert.ok(s.length > 1500, `${k} ${JSON.stringify(o)} ${W}`);
            const vb = s.match(/viewBox="0 0 (\d+) (\d+)"/); assert.equal(+vb[1], W, 'jamais plus large que demandé');
        }
    });
    await t('🗺 places des repères gardées en % : le tableau n’est pas touché, les px suivent la largeur (export plus grand = même place)', () => {
        const spec = R.KINDS.dataplan.sample(), before = JSON.stringify(spec.rows);
        const a = draw({ kind: 'dataplan', ...spec }, 900), b = draw({ kind: 'dataplan', ...spec }, 1800);
        assert.equal(JSON.stringify(spec.rows), before, 'le dessin ne change pas les lignes');
        const ca = circles(a), cb = circles(b), pa = plane(a), pb = plane(b);
        assert.equal(ca.length, 7); assert.equal(cb.length, 7);
        assert.ok(Math.abs(pb.w / pa.w - (1800 - 32) / (900 - 32)) < .01, 'le plan grandit avec la largeur');
        ca.forEach((c, i) => {
            const r = spec.rows[c.i];
            assert.ok(Math.abs(c.cx / pa.w * 100 - r.x) < .1 && Math.abs(c.cy / pa.h * 100 - r.y) < .1, `repère ${i + 1} à ${r.x} %, ${r.y} %`);
            assert.ok(Math.abs(cb[i].cx / pb.w * 100 - r.x) < .1 && Math.abs(cb[i].cy / pb.h * 100 - r.y) < .1, `repère ${i + 1} au même % en grand`);
        });
        const M = N3.planModel({ ...spec }, 1000, 500); assert.equal(M.markers[0].px, 180); assert.equal(M.markers[0].py, 110);
        same(N3.planModel({ rows: [{ x: -20, y: 250, label: 'a' }, { x: 'abc', y: '', label: 'b' }] }, 100, 100).markers.map(m => [m.x, m.y]), [[0, 100], [50, 50]], 'bornées, et au milieu si inconnues');
    });
    await t('🗺 couleurs selon chaque champ (génération, siècle du décès, côté, statut, groupe, une seule) et légende', () => {
        const rows = [{ x: 10, y: 10, label: 'A', gen: 1, death: '1871', branch: 'pat', status: 'done', group: 'Nord' }, { x: 20, y: 10, label: 'B', gen: 2, death: 'vers 1910', branch: 'côté mère', status: 'à vérifier', group: 'Sud' },
            { x: 30, y: 10, label: 'C', gen: 3, death: '', branch: '', status: '', group: 'Nord' }, { x: 40, y: 10, label: 'D', gen: 2, death: '1899', branch: 'Père', status: 'à compléter', group: '' }];
        const M = (colorBy, extra = {}) => N3.planModel({ o: { colorBy, ...extra }, rows }, 100, 100);
        const g = M('gen'); assert.equal(g.markers[1].color, g.markers[3].color, 'même génération, même couleur'); assert.notEqual(g.markers[0].color, g.markers[1].color); assert.notEqual(g.markers[1].color, g.markers[2].color);
        same(g.legend.map(l => l.label), ['Génération 1 (personne de départ)', 'Génération 2', 'Génération 3']);
        const c = M('century'); same(c.legend.map(l => l.label), ['XIXe siècle', 'XXe siècle', 'Inconnu']); assert.equal(c.markers[0].color, c.markers[3].color, '1871 et 1899 : XIXe'); assert.equal(c.markers[2].color, '#9aa0a6');
        const b = M('branch'); same(b.markers.map(m => m.color), ['#4e79a7', '#e15759', '#9aa0a6', '#4e79a7']); same(b.legend.map(l => l.label), ['Côté père', 'Côté mère', 'Inconnu']);
        const s = M('status'); same(s.markers.map(m => m.color), ['#2e7d32', '#7b61ff', '#9aa0a6', '#e08a00']);
        const gr = M('group'); assert.equal(gr.markers[0].color, gr.markers[2].color); assert.notEqual(gr.markers[0].color, gr.markers[1].color); assert.equal(gr.markers[3].color, '#9aa0a6');
        const one = M('one', { markColor: '#123456' }); assert.ok(one.markers.every(m => m.color === '#123456')); same(one.legend, []);
        const svg = draw({ kind: 'dataplan', o: { plan: 'cemetery', colorBy: 'branch' }, rows }); assert.match(svg, /Côté père/); assert.match(svg, /fill="#e15759"/);
        same(['pat', 'Côté père', 'mère', 'x'].map(N3.branchOf), ['pat', 'pat', 'mat', '']); same(['Bien renseignée', 'presque vide', 'verify', '??'].map(N3.statusOf), ['done', 'todo', 'verify', '']);
        const big = N3.planModel({ o: { sizeBy: 'value', markSize: 10 }, rows: [{ label: 'a', value: 100 }, { label: 'b', value: 1 }, { label: 'c', value: '' }] }, 100, 100).markers.map(m => m.r);
        assert.ok(big[0] > big[1] && big[1] >= big[2] && big[0] <= 15 && big[2] >= 5, 'taille selon le chiffre, bornée : ' + big);
    });
    await t('🗺 liste sous le plan « 1 · Jean MAZAUD, 1802–1871 », fiche liée relue, vivant et confidentiel jamais nommés', async () => {
        const s = draw({ kind: 'dataplan', ...R.KINDS.dataplan.sample() }); assert.match(s, />1 · Jean MAZAUD, 1802–1871</); assert.match(s, />7 · Paul MAZAUD, 1861–1931</);
        const calls = [];
        sb.window.LCNDA_APP = { api: async (action, q) => { calls.push([action, q]); return { root: 1, people: { 4: { name: 'Jean MAZAUD', life: '1802–1871', gen: 3, branch: 'pat', dy: 1871, status: 'done', hidden: '' }, 8: { name: 'Personne vivante', life: '', gen: null, branch: '', dy: null, status: '', hidden: 'living' }, 9: { name: 'Fiche confidentielle', life: '', gen: null, branch: '', hidden: 'private' } }, places: { 1: 'Naves (Corrèze)' }, media: {} }; } };
        const spec = { kind: 'dataplan', o: { plan: 'cemetery', colorBy: 'gen', root: 1 }, rows: [{ x: 10, y: 10, label: 'écrit à la main', ref: 4 }, { x: 20, y: 20, label: 'Julie MAZAUD', life: '1990–', note: 'née à Naves', ref: 8, link: 'person', gen: 1 }, { x: 30, y: 30, label: 'Henri', ref: 9 }, { x: 40, y: 40, label: '', ref: 1, link: 'place' }, { x: 50, y: 50, label: 'Sans lien' }] };
        const res = await R.KINDS.dataplan.resolve(spec);
        same(calls, [['diagram_nouveaux3', { what: 'info', pids: '4,8,9', places: '1', media: '', root: 1 }]]);
        assert.equal(spec.rows[1].label, 'Julie MAZAUD', 'le tableau gardé n’est pas changé');
        const svg = draw(res);
        assert.match(svg, />1 · Jean MAZAUD, 1802–1871</, 'le nom de la fiche passe devant ce qui est écrit'); assert.doesNotMatch(svg, /écrit à la main/);
        assert.doesNotMatch(svg, /Julie|1990|née à Naves|Henri/, 'ni le nom, ni les années, ni la note d’un vivant ou d’une fiche confidentielle');
        assert.match(svg, />2 · Personne vivante</); assert.match(svg, />3 · Fiche confidentielle</); assert.match(svg, />4 · Naves \(Corrèze\)</); assert.match(svg, />5 · Sans lien</);
        const M = N3.planModel(res, 100, 100); assert.equal(M.markers[0].pid, 4); assert.equal(M.markers[0].color, M.legend.find(l => l.label === 'Génération 3').color);
        assert.equal(M.markers[1].hidden, 'living'); assert.equal(M.markers[1].color, '#9aa0a6', 'la génération écrite à la main ne passe pas devant la base');
        assert.match(svg, /data-pid="4"/);
        // un vivant tapé à la main (sans lien) reste ce qu'on a écrit ; sans app : pas d'appel
        delete sb.window.LCNDA_APP; const r2 = await R.KINDS.dataplan.resolve({ kind: 'dataplan', o: {}, rows: [{ x: 1, y: 1, ref: 4 }] }); assert.equal(r2.rows[0]._name, undefined);
    });
    await t('🗺 l’image du plan mise dans le dessin (data:) pour l’export ; rien d’autre accepté', () => {
        const data = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAEklEQVR4nGP4z8AARwzEcQAA2r0K/nC35OUAAAAASUVORK5CYII=';
        const sp = { kind: 'dataplan', o: { img: 'plan cimetière.png', ratio: .75 }, rows: [{ x: 50, y: 50, label: 'A' }] };
        assert.match(draw(sp), /<image href="media\/plan%20cimeti%C3%A8re\.png"/, 'aperçu : le fichier des médias');
        assert.match(draw({ ...sp, __img: data }), new RegExp(`<image href="${data.replace(/[+/.]/g, '\\$&')}"`), 'export : l’image dedans');
        for (const bad of ['javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/png;base64,AA"/><script>']) assert.doesNotMatch(draw({ ...sp, __img: bad }), /javascript|text\/html|svg\+xml|<script/, bad);
        const p = plane(draw(sp)); assert.ok(Math.abs(p.h / p.w - .75) < .01, 'la hauteur suit l’image');
        assert.match(draw({ kind: 'dataplan', o: {}, rows: [] }), /Choisis l’image du plan/);
    });
    await t('📍 image annotée : image dans l’export, surface cliquable, repères numérotés avec leur ligne du tableau', () => {
        const data = 'data:image/jpeg;base64,/9j/AAAA';
        const s = draw({ kind: 'annotated', o: { img: 'maison.jpg', ratio: .5 }, __img: data, rows: [{ x: 10, y: 10, label: 'Porte' }, { x: 20, y: 20, label: '' }, { x: 30, y: 30, label: 'Four' }] });
        assert.match(s, /<image href="data:image\/jpeg;base64,\/9j\/AAAA"/); assert.match(s, /<rect data-dn3-plane="1"/);
        same([...s.matchAll(/data-dn3-i="(\d+)"/g)].map(m => +m[1]), [0, 2], 'la ligne sans nom est sautée');
        assert.equal(typeof R.KINDS.annotated.resolve, 'function'); assert.equal(typeof R.KINDS.annotated.afterDraw, 'function');
    });
    await t('🎯 longueur des anneaux : valeur / son maximum, ou un même maximum ; 100 par défaut ; bornée', () => {
        const rows = [{ group: 'Père', label: 'Trouvés', value: 41, max: 62 }, { group: 'Père', label: 'Sourcés', value: 30, max: 41 }, { group: 'Mère', label: 'Trouvés', value: 27, max: 62 }, { group: 'Mère', label: 'Photo', value: 150, max: 100 }];
        const own = N3.ringModel({ rows }); same(own.map(g => g.name), ['Père', 'Mère']);
        same(own.flatMap(g => g.rings.map(r => Math.round(r.ratio * 1000) / 1000)), [.661, .732, .435, 1]);
        const com = N3.ringModel({ rows, o: { scale: 'common' } }); same(com.flatMap(g => g.rings.map(r => Math.round(r.ratio * 1000) / 1000)), [.273, .2, .18, 1], 'le plus grand (150) pour tous');
        same(N3.ringModel({ rows, o: { scale: 'common', commonMax: 300 } }).flatMap(g => g.rings.map(r => r.ratio)), [41 / 300, .1, .09, .5]);
        same(N3.ringModel({ rows: [{ label: 'a', value: 25 }, { label: 'b', value: 80 }] })[0].rings.map(r => r.ratio), [.25, .8], 'sans maximum : sur 100');
        same(N3.ringModel({ rows: [{ label: 'a', value: 250 }, { label: 'b', value: 500 }] })[0].rings.map(r => r.ratio), [.5, 1], 'sans maximum, au-delà de 100 : le plus grand');
        same(N3.ringModel({ rows: [{ label: 'a', value: -5, max: 10 }] })[0].rings[0].ratio, 0);
        const s = draw({ kind: 'radialstack', rows, o: { sweep: 360 } }); same([...s.matchAll(/class="dn3-ring" data-ratio="([\d.]+)"/g)].map(m => +m[1]), [.66, .73, .44, 1]);
        // l'arc de 66 % d'un tour : de midi (en haut) à environ 8 h, sens des aiguilles
        const m = s.match(/class="dn3-ring" data-ratio="0.66" d="M([\d.]+) ([\d.]+)A([\d.]+) [\d.]+ 0 (\d) 1 ([\d.]+) ([\d.]+)"/); assert.ok(m, 'arc dessiné');
        const [x0, y0, r, big, x1, y1] = m.slice(1).map(Number), cx = x0, cy = y0 + r, ang = (Math.atan2(y1 - cy, x1 - cx) * 180 / Math.PI + 90 + 360) % 360;
        assert.equal(big, 1); assert.ok(Math.abs(ang - 360 * 41 / 62) < 1, 'angle ' + ang);
        assert.match(s, />Trouvés · 66,1 %</, 'le nom au départ de l’anneau, avec son %');
        assert.match(draw({ kind: 'radialstack', rows, o: { values: 'both' } }), />Trouvés · 41 · 66,1 %</);
    });
    await t('🌞 angles : 360° en tout, les parts d’une part jamais plus que leur part, nombres additionnés', () => {
        const sp = R.KINDS.sunhier.sample(), L = N3.sunLayout(sp);
        const top = L.arcs.filter(a => a.d === 1); assert.ok(Math.abs(top.reduce((s, a) => s + a.a1 - a.a0, 0) - 360) < 1e-6, 'le premier anneau fait le tour');
        assert.equal(L.total, 64); same(top.map(a => [a.name, a.size]), [['France', 61], ['Argentine', 3]]);
        let checked = 0;
        for (const p of L.arcs) {
            const kids = L.arcs.filter(a => a.d === p.d + 1 && a.key.startsWith(p.key + ' › ') && !a.key.slice(p.key.length + 3).includes(' › '));
            if (!kids.length) continue; checked++;
            const span = kids.reduce((s, a) => s + a.a1 - a.a0, 0); assert.ok(span <= p.a1 - p.a0 + 1e-6, `${p.key} : ${span} ≤ ${p.a1 - p.a0}`);
            assert.ok(kids.every(a => a.a0 >= p.a0 - 1e-6 && a.a1 <= p.a1 + 1e-6), `${p.key} : dans sa part`);
            assert.ok(kids.reduce((s, a) => s + a.size, 0) <= p.size, `${p.key} : nombres`);
        }
        assert.ok(checked >= 6, String(checked));
        // un nombre posé sur une part (sans détail) : ses parts en dessous prennent moins que tout
        const L2 = N3.sunLayout({ rows: [{ l1: 'A', value: 6 }, { l1: 'A', l2: 'a1', value: 2 }, { l1: 'A', l2: 'a2', value: 2 }, { l1: 'B', value: 10 }] });
        const A = L2.arcs.find(a => a.key === 'A'), kids = L2.arcs.filter(a => a.d === 2);
        assert.equal(A.size, 10); assert.ok(Math.abs(A.a1 - A.a0 - 180) < 1e-6); assert.ok(Math.abs(kids.reduce((s, a) => s + a.a1 - a.a0, 0) - 72) < 1e-6, '4 sur 10 de 180°');
        const leaf = N3.sunLayout({ rows: [{ l1: 'x', l2: 'y' }, { l1: 'x', l2: 'z' }, { l1: 'w', l3: 'sauté' }] }); same(leaf.arcs.filter(a => a.d === 1).map(a => [a.name, a.size]), [['x', 2], ['w', 1]], 'vide = 1, un niveau vide arrête la ligne');
    });
    await t('🌞 zoom, fil d’Ariane, centre pour remonter, nombres et parts cliquables', () => {
        const sp = R.KINDS.sunhier.sample(), z = { ...sp, o: { ...sp.o, zoom: 'France › Nouvelle-Aquitaine' } }, L = N3.sunLayout(z);
        assert.equal(L.focus.name, 'Nouvelle-Aquitaine'); assert.equal(L.total, 34); same(L.crumbs.map(c => c.name), ['', 'France', 'Nouvelle-Aquitaine']);
        assert.ok(Math.abs(L.arcs.filter(a => a.d === 1).reduce((s, a) => s + a.a1 - a.a0, 0) - 360) < 1e-6, 'la partie montrée fait le tour');
        same(L.arcs.filter(a => a.d === 1).map(a => [a.name, a.size]), [['Corrèze', 28], ['Dordogne', 6]]);
        const s = draw({ kind: 'sunhier', ...z });
        assert.match(s, /data-dn3-zoom="" role="button"[^>]*>Tout</); assert.match(s, /data-dn3-zoom="France" role="button"[^>]*>France</); assert.match(s, /font-weight="700" fill="currentColor">Nouvelle-Aquitaine</);
        assert.match(s, /<circle [^>]*data-dn3-zoom="France" role="button"/, 'le centre remonte d’un niveau');
        assert.match(s, /data-dn3-zoom="France › Nouvelle-Aquitaine › Corrèze"/); assert.match(s, /<title>France › Nouvelle-Aquitaine › Corrèze › Naves : 14 \(41,2 %\)<\/title>/);
        assert.match(s, />Corrèze \(28\)</);
        assert.equal(N3.sunLayout({ ...sp, o: { zoom: 'France › Inconnue' } }).focus.name, '', 'une partie disparue : tout');
        const all = draw({ kind: 'sunhier', ...sp }); assert.doesNotMatch(all, /<circle [^>]*data-dn3-zoom/, 'tout en haut : rien à remonter');
    });
    await t('textes et couleurs piégés : échappés, couleurs refusées', () => {
        const rows = Array.from({ length: 6 }, (_, i) => ({ x: i * 10, y: i * 10, label: TRAP + i, life: TRAP, note: TRAP, group: TRAP + (i % 2), color: 'url(javascript:x)', value: i + 1, max: 10, l1: TRAP, l2: TRAP + i, l3: '"><script>', link: TRAP, branch: TRAP, status: TRAP, death: TRAP }));
        for (const k of [...MINE, 'annotated']) {
            const s = draw({ kind: k, rows, o: { title: TRAP, plan: 'cemetery', img: TRAP, colorBy: 'group', markColor: '"/><x', color: 'expression(1)', center: TRAP, centerText: TRAP, zoom: TRAP, c_x: 'javascript:y' } }, 700);
            assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(|expression\(|"\/><x/, k); assert.doesNotMatch(s, BAD, k);
        }
    });
    await t('vide, lignes abîmées, réglages absurdes : un message, jamais d’erreur ; beaucoup de lignes : rapide et borné', () => {
        for (const k of MINE) {
            for (const spec of [{ kind: k }, { kind: k, rows: [] }, { kind: k, rows: [null, 'x', 42, [], {}, { x: {}, y: [], label: {}, value: 'NaN', max: -5, l1: null, gen: 'x', ref: 'abc' }], o: null },
                { kind: k, rows: [{ x: 1e308, y: -1e308, label: 'a', value: 1e308, max: 1e-308, l1: 'a', gen: 1e9, death: '99999' }], o: { plan: 'cemetery', sweep: 'x', hole: 1e9, gap: -1, cols: 99, depth: 99, markSize: -3, height: -3 } }]) {
                const s = draw(spec, 400); assert.doesNotMatch(s, BAD, `${k} ${JSON.stringify(spec).slice(0, 90)}`);
            }
            const rows = Array.from({ length: 8000 }, (_, i) => ({ x: i % 100, y: (i * 7) % 100, label: 'P' + i, gen: i % 9, value: i % 50, max: 60, group: 'G' + (i % 40), l1: 'A' + (i % 7), l2: 'B' + (i % 31), l3: 'C' + (i % 211), l4: 'D' + i }));
            const t0 = Date.now(), s = draw({ kind: k, rows, o: { plan: 'cemetery' } }, 900); assert.ok(Date.now() - t0 < 5000, k); assert.ok(s.length < 6e6, k + ' ' + s.length); assert.doesNotMatch(s, BAD, k);
        }
    });

    /* ── 2. Serveur ── */
    const php = spawnSync('php', ['-v'], { encoding: 'utf8' }).status === 0 ? 'php' : null;
    if (!php) { console.log('— serveur et navigateur : PHP absent, partie sautée'); return end(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dn3-')), dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    const sd = spawnSync(php, [path.join(root, 'tests/fixtures/diagram-nouveaux3-seed.php')], { cwd: root, encoding: 'utf8', env }); const m = /^ok dn3 (.+)$/m.exec(sd.stdout || '');
    if (sd.status !== 0 || !m) { console.error(sd.stderr || sd.stdout); failed++; return end(); }
    const S = JSON.parse(m[1]);
    const port = await new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const base = `http://127.0.0.1:${port}/`, proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env, stdio: 'ignore' });
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const qs = o => Object.entries(o).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    const get = async q => { const r = await fetch(`${base}api.php?action=diagram_nouveaux3&${qs(q)}`); return { status: r.status, ...(await r.json()) }; };
    try {
        await t('serveur : info — noms, années, génération et côté depuis la personne de départ, statut ; vivant et confidentiel masqués', async () => {
            const d = await get({ what: 'info', pids: [S.paul, S.pierre, S.louise, S.jean, S.antoine, S.julie, S.henri].join(','), places: S.naves, media: S.plan });
            assert.equal(d.status, 200); assert.equal(d.root, S.paul);
            const P = d.people;
            same([P[S.paul], P[S.jean], P[S.antoine]].map(p => [p.name, p.life, p.gen, p.branch]), [['Paul MAZAUD', '1861–1931', 1, 'root'], ['Jean MAZAUD', '1802–1871', 3, 'pat'], ['Antoine DURAND', '1798–1860', 3, 'mat']]);
            same([P[S.pierre].branch, P[S.louise].branch], ['pat', 'mat']);
            same(P[S.julie], { gen: null, branch: '', hidden: 'living', name: 'Personne vivante', life: '', dy: null, status: '' });
            assert.equal(P[S.henri].name, 'Fiche confidentielle'); assert.equal(P[S.henri].hidden, 'private'); assert.equal(P[S.henri].life, '');
            assert.doesNotMatch(JSON.stringify(d), /Julie|Henri|1990|informaticienne/);
            assert.equal(P[S.jean].status, 'done', 'Jean : dates, lieux et une source'); assert.ok(['half', 'todo'].includes(P[S.pierre].status));
            assert.equal(d.places[S.naves], 'Naves (Corrèze)'); assert.equal(d.media[S.plan], 'Plan du cimetière');
            const r = await get({ what: 'info', pids: String(S.jean), root: S.pierre }); same([r.people[S.jean].gen, r.people[S.jean].branch], [2, 'pat'], 'depuis Pierre : son père');
        });
        await t('serveur : ancêtres (ordre Sosa) et branches (trouvés, sourcés, photo, datés)', async () => {
            same((await get({ what: 'ancestors', gens: 3 })).ids, [S.paul, S.pierre, S.louise, S.jean, S.marie, S.antoine, S.rose]);
            same((await get({ what: 'ancestors', gens: 2, root: S.pierre })).ids, [S.pierre, S.jean, S.marie]);
            const b = await get({ what: 'branches', gens: 3 }), row = (g, l) => b.rows.find(r => r.group === g && r.label === l);
            same([row('Côté père', 'Ancêtres trouvés').value, row('Côté père', 'Ancêtres trouvés').max], [3, 3]);
            same([row('Côté père', 'Avec une source').value, row('Côté mère', 'Avec une source').value], [1, 0]);
            same([row('Côté père', 'Avec une photo').value, row('Côté mère', 'Avec une photo').value], [0, 1], 'la photo de Rose');
            same([row('Tous les ancêtres', 'Ancêtres trouvés').value, row('Tous les ancêtres', 'Ancêtres trouvés').max], [6, 6]);
            const b4 = await get({ what: 'branches', gens: 4 }); assert.equal(b4.rows.find(r => r.group === 'Côté père' && r.label === 'Ancêtres trouvés').max, 7, '1 + 2 + 4 places');
        });
        await t('serveur : hiérarchies — lieux, métiers, sources, patronymes, sans vivant ni fiche confidentielle', async () => {
            const pl = await get({ what: 'tree', h: 'places' }); same(pl.levels, ['Pays', 'Région', 'Département', 'Commune']);
            same(pl.rows.map(r => [r.l1, r.l2, r.l3, r.l4, r.value]), [['France', 'Nouvelle-Aquitaine', 'Corrèze', 'Naves', 5], ['France', 'Auvergne-Rhône-Alpes', 'Cantal', 'Aurillac', 2], ['France', 'Nouvelle-Aquitaine', 'Corrèze', 'Tulle', 1]], 'Julie (vivante) et Henri (Buenos Aires, confidentiel) pas comptés');
            const ev = await get({ what: 'tree', h: 'places', count: 'events' }); assert.ok(ev.rows.find(r => r.l4 === 'Naves').value > 5, 'les événements');
            const tr = await get({ what: 'tree', h: 'trades' }); assert.equal(tr.rows.find(r => r.l2 === 'Cultivateur')?.value, 2, 'Jean et Antoine, une fois chacun'); assert.doesNotMatch(JSON.stringify(tr), /nformati|isserand/);
            assert.equal(tr.rows.find(r => r.l2 === 'Menuisier')?.l1, 'Artisanat', 'le menuisier (Pierre) à l’artisanat, pas à « Agriculture et forêt »');
            assert.equal(tr.rows.find(r => r.l2 === 'Cultivateur')?.l1, 'Agriculture et forêt');
            const so = await get({ what: 'tree', h: 'sources' }); same(so.rows.map(r => [r.l1, r.l2, r.l3]).sort(), [['Archive sans média', 'AD Corrèze', '3 E 123'], ['Source Internet', 'Geneanet', 'Arbre en ligne']]);
            same((await get({ what: 'tree', h: 'sources', count: 'links' })).rows.map(r => r.value), [1, 1]);
            const nm = await get({ what: 'tree', h: 'names' }); same(nm.rows.map(r => [r.l1, r.l2, r.value]), [['M', 'MAZAUD', 3], ['D', 'DURAND', 2], ['L', 'LACOMBE', 2]]);
        });
        await t('serveur : valeurs piégées refusées (422)', async () => {
            for (const q of [{ what: 'zzz' }, { what: 'tree', h: 'x' }, { what: 'info', pids: '1;DROP' }, { what: 'info', pids: '1,2', root: '1 OR 1=1' }, { what: 'branches', gens: '-3' }, { what: 'info', places: 'a' }])
                assert.equal((await get(q)).status, 422, JSON.stringify(q));
        });

        /* ── 3. Navigateur ── */
        let chromium = null;
        for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch (_) { chromium = null; } }
        if (!chromium) { console.log('— navigateur : Playwright absent, partie sautée'); return; }
        const browser = await chromium.launch();
        try {
            for (const [label, vp, dark] of [['clair, 1440 px', { width: 1440, height: 900 }, false], ['clair, 390 px', { width: 390, height: 844 }, false], ['sombre, 390 px', { width: 390, height: 844 }, true]]) {
                const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' }), p = await ctx.newPage(), errors = [];
                p.on('pageerror', e => errors.push(e.message)); p.on('console', msg => { if (msg.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap|ERR_/.test(msg.text())) errors.push(msg.text()); });
                p.on('dialog', d => d.dismiss());
                await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramNouveaux3, null, { timeout: 30000 }); await p.waitForTimeout(400);
                const close = () => p.evaluate(() => document.querySelectorAll('.h-dg-dlg, .h-dg-gallery, dialog').forEach(d => { if (d.open) d.close(); d.remove(); }));
                const open = async spec => { await close(); await p.evaluate(s => window.LCNDA_EXT.openDiagramEditor(null, typeof s === 'string' ? { kind: s } : { spec: s, name: 'Essai' }), spec); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); await p.waitForTimeout(300); };
                const preview = () => p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.outerHTML);
                const overflow = () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
                const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${vp.width}${dark ? '-sombre' : ''}.png`) }); };
                await t(`navigateur : les 3 sortes dans la galerie « Nouveau diagramme », chacune dans son groupe (${label})`, async () => {
                    await close(); await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); }); await p.waitForSelector('.h-dg-gallery [data-tpl]');
                    await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                    const tiles = await p.$$eval('.h-dg-gallery h4', hs => hs.map(h => [h.textContent, [...(h.nextElementSibling?.querySelectorAll('.h-dg-tile') || [])].map(b => b.textContent.trim())]));
                    const where = lab => tiles.filter(([, l]) => l.some(x => x.includes(lab))).map(([g]) => g);
                    same(where('Plan avec données'), ['Images']); same(where('Barres radiales superposées'), ['Chiffres']); same(where('Soleil hiérarchique'), ['Parts']);
                    const minis = await p.$$eval('.h-dg-gallery .h-dg-tile', l => l.filter(b => /Plan avec données|Barres radiales superposées|Soleil hiérarchique/.test(b.textContent)).map(b => b.querySelector('svg')?.outerHTML.length || 0));
                    assert.equal(minis.length, 3); assert.ok(minis.every(x => x > 1500), 'chaque tuile a son aperçu : ' + minis);
                    await shot('galerie'); await close();
                });
                await t(`navigateur : chaque sorte se dessine, « Graphique » a ses points de départ, sans défilement de côté (${label})`, async () => {
                    for (const k of MINE) { await open(k); const s = await preview(); assert.doesNotMatch(s, BAD, k); assert.ok(s.length > 1500, k);
                        assert.ok(await overflow() <= 1, `${k} : débordement ${await overflow()}`); await shot(k);
                        // « Partir des données » : « Graphique » en tête, avec ses points de départ (comme chaque type : tests/test-verif-demandes.js)
                        await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dgg]');
                        const nG = await p.$eval('.h-dg-dlg [data-dgg]', e => [...e.options].filter(o => o.value && !o.disabled).length); assert.ok(nG >= 2, `${k} : ${nG} choix dans « Graphique »`);
                        assert.ok(await overflow() <= 1, `${k} (Partir des données) : débordement ${await overflow()}`); }
                });
                await t(`navigateur : 🗺 un clic sur le plan pose un repère (en %), le vivant lié est masqué, l’image est dans le dessin (${label})`, async () => {
                    await open({ kind: 'dataplan', o: { title: 'Plan', img: 'plan.png', ratio: .75, colorBy: 'gen' }, rows: [{ x: 20, y: 20, label: 'Julie MAZAUD', ref: S.julie, link: 'person' }, { x: 60, y: 60, label: '', ref: S.jean }] });
                    await p.waitForFunction(() => /data:image\/jpeg;base64,/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, { timeout: 10000 });
                    let s = await preview(); assert.match(s, />1 · Personne vivante</); assert.match(s, />2 · Jean MAZAUD, 1802–1871</); assert.doesNotMatch(s, /Julie/);
                    assert.ok(await p.$('.h-dg-dlg .dn3-hint'), 'le mode d’emploi au-dessus du plan');
                    // le plan entier doit pouvoir être amené à l'écran, sans rien par-dessus (au téléphone aussi) : coins et milieu cliquables
                    const view = () => p.$eval('.h-dg-dlg [data-dn3-plane]', e => { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const b = e.getBoundingClientRect();
                        const free = [[.02, .02], [.98, .02], [.02, .98], [.98, .98], [.5, .5], [.8, .25], [.5, .9]].map(([fx, fy]) => document.elementFromPoint(b.left + b.width * fx, b.top + b.height * fy) === e);
                        return { x: b.left, y: b.top, w: b.width, h: b.height, free, inView: b.top >= 0 && b.bottom <= window.innerHeight && b.left >= 0 && b.right <= window.innerWidth }; });
                    let box = await view();
                    assert.ok(box.inView, `le plan entier tient à l'écran : ${JSON.stringify(box)}`); same(box.free, [true, true, true, true, true, true, true], 'rien ne couvre le plan');
                    await p.mouse.click(box.x + box.w * .8, box.y + box.h * .25); await p.waitForTimeout(500);
                    s = await preview(); assert.match(s, />3 · Repère 3</, 'un repère posé');
                    const pos = i => p.$eval(`.h-dg-dlg [data-dn3-i="${i}"] circle:not([data-dn3-grip])`, e => [+e.getAttribute('cx'), +e.getAttribute('cy')]);
                    const c = await pos(2), pl = await p.$eval('.h-dg-dlg [data-dn3-plane]', e => [+e.getAttribute('width'), +e.getAttribute('height')]);
                    assert.ok(Math.abs(c[0] / pl[0] - .8) < .02 && Math.abs(c[1] / pl[1] - .25) < .02, `posé où on a cliqué : ${c} / ${pl}`);
                    // glisser le repère 1 (20 %, 20 %) vers le bas du plan : positions relues juste avant (l'aperçu a été redessiné)
                    box = await view(); same(box.free.filter((_, k) => k !== 5), [true, true, true, true, true, true], 'rien ne couvre le plan (après le clic ; le point 80 %, 25 % porte maintenant le repère 3)');
                    const g1 = await p.$eval('.h-dg-dlg [data-dn3-i="0"] circle:not([data-dn3-grip])', e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
                    assert.equal(await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[data-dn3-i="0"]'), g1), true, 'le repère 1 se prend au doigt');
                    await p.mouse.move(g1[0], g1[1]); await p.mouse.down(); await p.mouse.move(g1[0] + 10, g1[1] + 20, { steps: 4 }); await p.mouse.move(box.x + box.w * .5, box.y + box.h * .9, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
                    const c1 = await pos(0);
                    assert.ok(Math.abs(c1[0] / pl[0] - .5) < .02 && Math.abs(c1[1] / pl[1] - .9) < .02, `glissé : ${c1}`);
                    const rows = await p.$$eval('.h-dg-dlg [data-grid="0"] tbody tr', l => l.length); assert.ok(rows >= 3, 'le tableau suit : ' + rows);
                    const xs = await p.$$eval('.h-dg-dlg [data-g="0"][data-k="x"]', l => l.map(e => Number(e.value))), ys = await p.$$eval('.h-dg-dlg [data-g="0"][data-k="y"]', l => l.map(e => Number(e.value)));
                    assert.ok(xs.every(x => x >= 0 && x <= 100) && Math.abs(xs[2] - 80) < 2 && Math.abs(xs[0] - 50) < 2 && Math.abs(ys[0] - 90) < 2, 'gardé en % : ' + xs + ' / ' + ys);
                    assert.ok(await overflow() <= 1); await shot('plan-pose');
                });
                await t(`navigateur : 🌞 « Partir des données » (patronymes), puis un clic sur une part zoome et le fil remonte (${label})`, async () => {
                    await open('sunhier'); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dn3-go]');
                    await p.selectOption('.h-dg-dlg [data-dn3="h"]', 'names'); await p.click('.h-dg-dlg [data-dn3-go]');
                    await p.waitForFunction(() => /MAZAUD/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, { timeout: 15000 });
                    assert.doesNotMatch(await preview(), /Julie/);
                    await p.click('.h-dg-dlg [data-dg-preview] path[data-dn3-zoom="M"]'); await p.waitForTimeout(500);
                    assert.match(await preview(), /font-weight="700" fill="currentColor">M</, 'zoomé sur M');
                    await p.click('.h-dg-dlg [data-dg-preview] text[data-dn3-zoom=""]'); await p.waitForTimeout(500);
                    assert.doesNotMatch(await preview(), /<circle [^>]*data-dn3-zoom/, 'revenu en haut'); assert.ok(await overflow() <= 1); await shot('soleil');
                });
                await t(`navigateur : 🎯 « Partir des données » : côté père, côté mère (${label})`, async () => {
                    await open('radialstack'); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dn3-go]');
                    await p.selectOption('.h-dg-dlg [data-dn3="gens"]', '3'); await p.click('.h-dg-dlg [data-dn3-go]');
                    await p.waitForFunction(() => /Tous les ancêtres/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, { timeout: 15000 });
                    const s = await preview(); assert.match(s, />Ancêtres trouvés · 100 %</); assert.match(s, /Côté mère/); assert.ok(await overflow() <= 1); await shot('anneaux');
                });
                await t(`navigateur : aucune erreur JavaScript (${label})`, () => { assert.deepEqual(errors, []); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    end();
})();
function end() { console.log(`${failed ? '✗' : '✓'} trois diagrammes de plus (plan, anneaux, soleil) : ${n} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
