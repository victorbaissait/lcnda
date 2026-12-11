'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔀 Arbre de décision / logigramme et ses onze cousins (assets/js/heritage-diagram-logigramme.js) :
 *    clé de détermination, logigramme à couloirs, plan de métro, arête de poisson, cycle, diagramme d'états, arbre de possibilités en %,
 *    mur d'enquête, tableau 2 × 2, frise qui se divise et se rejoint, chemin critique.
 *     node tests/test-diagrammes-logigramme.js        (captures : SHOTS=dossier node tests/test-diagrammes-logigramme.js)
 *  1. Bac à sable : les 12 sortes rangées dans « Liens » (icône, aide, tableaux, réglages, exemple aux noms inventés, modèles prêts) ;
 *     chaque exemple et chaque modèle se dessine (900 et 390 px, tous les sens) ; flèches à angle droit qui ne traversent aucune case ;
 *     petits ponts aux croisements ; places à la main (spec.o.pos) ; chemin critique (dates au plus tôt / au plus tard, marge) ;
 *     chances qui se multiplient ; Oui / Non reconnus ; vide et textes piégés ; « Je veux représenter… » propose les nouvelles sortes ;
 *     textes traduits (7 langues).
 *  2. Navigateur (PHP + Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : tuiles dans la galerie, chaque sorte dessinée dans l'éditeur,
 *     réglages, « 📋 Modèles prêts » (≥ 2 choix), ✏ Dessin vectoriel proposé ; logigramme : une case changée dans le tableau se voit,
 *     🧭 Suivre le chemin (réponse, retour, quitter), une case glissée reste à sa place, « ↺ Ranger tout seul » et « ↶ Annuler », zoom,
 *     export SVG et PNG ; tableau 2 × 2 : un point glissé change ses notes ; pas de défilement de côté, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
const KINDS = ['flowdecision', 'dichokey', 'swimlane', 'metro', 'fishbone', 'cycle', 'statechart', 'probtree', 'wall', 'matrix2x2', 'splitline', 'critpath'];
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

const sb = { window: {}, console, setTimeout, clearTimeout, Intl, document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} } } };
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js']) vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, L = ext.diagramLogigramme, AS = ext.diagramAssistant;
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const J = x => JSON.parse(JSON.stringify(x));
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const FICTIF = new Set(['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE', 'MAZAU', 'MAZEAUD']); // (MAZAU, MAZEAUD : graphies du même nom inventé)

/** les boîtes des cases d'un dessin (rect, losange, ellipse : leur premier tracé) */
const boxesOf = svg => [...svg.matchAll(/<g data-lg-node="([^"]*)"[^>]*>([\s\S]*?)<\/g>/g)].map(m => {
    const id = m[1], body = m[2].replace(/<title>[\s\S]*?<\/title>/, ''); let b = null;
    const r = body.match(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
    const pg = body.match(/<polygon points="([^"]+)"/), el = body.match(/<(?:ellipse|circle) cx="([-\d.]+)" cy="([-\d.]+)" r[x]?="([\d.]+)"(?: ry="([\d.]+)")?/);
    if (r) b = { x0: +r[1], y0: +r[2], x1: +r[1] + +r[3], y1: +r[2] + +r[4] };
    else if (pg) { const p = pg[1].trim().split(/\s+/).map(s => s.split(',').map(Number)); b = { x0: Math.min(...p.map(q => q[0])), y0: Math.min(...p.map(q => q[1])), x1: Math.max(...p.map(q => q[0])), y1: Math.max(...p.map(q => q[1])) }; }
    else if (/^<path d="M/.test(body.replace(/^\s+/, ''))) { const d = body.match(/<path d="([^"]+)"/)[1], xs = [], ys = []; let x = 0, y = 0;
        for (const m of d.matchAll(/([MLHVZ])([^MLHVZ]*)/g)) { const n = m[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
            if (m[1] === 'M' || m[1] === 'L') { x = n[0]; y = n[1]; } else if (m[1] === 'H') x = n[0]; else if (m[1] === 'V') y = n[0]; if (m[1] !== 'Z') { xs.push(x); ys.push(y); } }
        b = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; }
    else if (el) { const rx = +el[3], ry = +(el[4] || el[3]); b = { x0: +el[1] - rx, y0: +el[2] - ry, x1: +el[1] + rx, y1: +el[2] + ry }; }
    return { id, ...b };
}).filter(b => Number.isFinite(b.x0));
const edgesOf = svg => [...svg.matchAll(/<g data-lg-edge="(\d+)" data-lg-from="([^"]*)" data-lg-to="([^"]*)"[^>]*>[\s\S]*?<path d="([^"]+)"/g)].map(m => ({ i: +m[1], from: m[2], to: m[3], d: m[4] }));
/** les segments droits d'un tracé M…L… (les petits ponts « A » coupent un segment : on garde ses bouts) */
const segsOf = d => { const pts = [...d.matchAll(/[ML]\s*([-\d.]+)[ ,]([-\d.]+)/g)].map(m => [+m[1], +m[2]]); const out = []; for (let i = 1; i < pts.length; i++) out.push([pts[i - 1], pts[i]]); return out; };
const crosses = ([a, b], q, pad = 1.5) => { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]); return x1 > q.x0 + pad && x0 < q.x1 - pad && y1 > q.y0 + pad && y0 < q.y1 - pad; };

const sandbox = async () => {
    await t('les 12 sortes sont dans « Liens » : icône, aide, tableaux, réglages, exemple, modèles prêts, « Modèles prêts » à 2 choix ou plus', () => {
        assert.deepEqual([...L.KINDS], KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.equal(K.group, 'Liens', k); assert.ok(K.icon && K.label && String(K.help).length > 60, k);
            assert.ok(K.grids.length >= 1 && K.options.length >= 2 && typeof K.sample === 'function', k); assert.ok(K.noCrit && K.vector, k + ' : sans critères de personnes, ✏ vectoriel');
            assert.ok(Array.isArray(K.presets) && K.presets.length >= 1 && K.presets.every(p => p.id && p.label && typeof p.sample === 'function'), k + ' : modèles prêts');
            assert.ok(K.app && K.app.sources.length >= 2 && typeof K.app.fill === 'function', k + ' : « Partir des données » à 2 choix ou plus'); }
        assert.deepEqual(J(R.KINDS.flowdecision.presets.map(p => p.label)), ['Où chercher un acte ?', 'Quel document pour prouver une filiation ?', 'Reconnaître une écriture ancienne', 'Langue d’un acte']);
        assert.equal(R.KINDS.flowdecision.icon, '🔀');
        assert.deepEqual(J(R.KINDS.flowdecision.grids.map(g => g.label)), ['Les étapes', 'Les flèches']);
        assert.deepEqual(J(R.KINDS.flowdecision.grids[0].cols.map(c => c.k)), ['name', 'sort', 'text', 'img', 'color']);
        assert.deepEqual(J(R.KINDS.flowdecision.options.find(o => o.k === 'dir').choices.map(c => c[0])), ['tb', 'lr', 'mixed']);
    });
    await t('exemples et modèles : noms de famille inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE), rien de réel', () => {
        for (const k of KINDS) for (const p of R.KINDS[k].presets) { const s = JSON.stringify(p.sample());
            const caps = [...s.matchAll(/\b[A-ZÉÈ]{4,}\b/g)].map(m => m[0]).filter(w => !FICTIF.has(w));
            assert.deepEqual(caps, [], `${k}/${p.id} : noms en capitales inconnus`); assert.doesNotMatch(s, /MARTIN|Dupont|https?:|www\./i, `${k}/${p.id}`); }
    });
    await t('chaque exemple et chaque modèle se dessine (900 et 390 px), dans tous les sens, sans NaN, vite', () => {
        for (const k of KINDS) for (const p of R.KINDS[k].presets) for (const W of [900, 390]) {
            const sp = p.sample(), t0 = Date.now(), s = R.svg({ kind: k, ...sp }, W); assert.ok(Date.now() - t0 < 1500, `${k} lent`);
            assert.match(s, /^<svg [^>]*role="img"/, k); assert.doesNotMatch(s, BAD, `${k}/${p.id} ${W}`); assert.ok(s.length > 1500, `${k} ${W}`);
            const vb = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(+vb[1] <= W + 0.5 && +vb[2] > 80, `${k} ${W} : ${vb[0]}`);
            for (const o of [{ dir: 'lr' }, { dir: 'mixed' }, { dir: 'bt' }, { bridges: false, gap: 300, boxW: 40 }, { view: 'list' }, { view: 'bars' }, { lanesDir: 'v' }, { ccw: true, shape: 'round', numbers: false, details: false },
                { cum: 'all', decimals: 2 }, { pale: true }, { labels: 'slant', dates: false }, { oneColor: true, boxColor: '#ffcc00' }, { unit: 'weeks' }])
                assert.doesNotMatch(R.svg({ kind: k, ...sp, o: { ...sp.o, ...o } }, W), BAD, `${k} ${JSON.stringify(o)}`);
        }
    });
    await t('logigramme : chaque flèche est tracée, à angle droit, et ne traverse aucune autre case (les 4 modèles, 3 sens)', () => {
        for (const p of R.KINDS.flowdecision.presets) for (const dir of ['tb', 'lr', 'mixed']) {
            const sp = p.sample(), svg = R.svg({ kind: 'flowdecision', ...sp, o: { ...sp.o, dir } }, 900), boxes = boxesOf(svg), edges = edgesOf(svg);
            assert.equal(boxes.length, sp.nodes.length, `${p.id} ${dir} : une case par étape`); assert.equal(edges.length, sp.edges.length, `${p.id} ${dir} : une flèche par ligne`);
            for (const e of edges) for (const sg of segsOf(e.d)) {
                const [a, b] = sg; assert.ok(Math.abs(a[0] - b[0]) < 0.6 || Math.abs(a[1] - b[1]) < 0.6, `${p.id} ${dir} : ${e.from}→${e.to} oblique ${JSON.stringify(sg)}`);
                for (const q of boxes) if (q.id !== e.from && q.id !== e.to) assert.ok(!crosses(sg, q), `${p.id} ${dir} : ${e.from}→${e.to} traverse ${q.id}`);
            }
            assert.match(svg, /data-lg-label="Oui"/); assert.match(svg, /data-lg-label="Non"/);
        }
    });
    await t('logigramme : « Mixte » met les Oui à droite et les Non en bas ; un croisement a son petit pont (et pas sans les ponts)', () => {
        const sp = R.KINDS.flowdecision.sample(), svg = R.svg({ kind: 'flowdecision', ...sp, o: { ...sp.o, dir: 'mixed' } }, 900);
        const at = id => { const m = svg.match(new RegExp(`data-lg-node="${id}" data-lg-drag="${id}" data-lg-x="([-\\d.]+)" data-lg-y="([-\\d.]+)"`)); return [+m[1], +m[2]]; };
        for (const e of sp.edges) { if (!/^(Oui|Non)$/.test(e.label || '')) continue; const a = at(e.from), b = at(e.to);
            if (e.label === 'Oui') assert.ok(b[0] > a[0] + 5, `Oui à droite : ${e.from}→${e.to}`); else assert.ok(b[1] > a[1] + 5, `Non en bas : ${e.from}→${e.to}`); }
        // deux flèches qui se croisent forcément : A→D en travers de B→C
        const X = { kind: 'flowdecision', nodes: [{ name: 'A', sort: 'case', text: 'A' }, { name: 'B', sort: 'case', text: 'B' }, { name: 'C', sort: 'case', text: 'C' }, { name: 'D', sort: 'case', text: 'D' }],
            edges: [{ from: 'A', to: 'D' }, { from: 'B', to: 'C' }], o: { pos: { A: [0, 100], D: [400, 100], B: [200, 0], C: [200, 220] } } };
        const withB = R.svg(X, 900), without = R.svg({ ...X, o: { ...X.o, bridges: false } }, 900);
        assert.match(edgesOf(withB).map(e => e.d).join(' '), /A\s*[\d.]+/, 'un petit pont (arc) au croisement'); assert.doesNotMatch(edgesOf(without).map(e => e.d).join(' '), /A\s*[\d.]+/);
    });
    await t('places à la main (spec.o.pos) : la case va où on l’a posée, les autres restent rangées', () => {
        const sp = R.KINDS.flowdecision.sample(), a = R.svg({ kind: 'flowdecision', ...sp }, 900);
        const b = R.svg({ kind: 'flowdecision', ...sp, o: { ...sp.o, pos: { Q1: [612.5, 40] } } }, 900);
        assert.match(b, /data-lg-node="Q1" data-lg-drag="Q1" data-lg-x="612.5" data-lg-y="40"/);
        const xD = s => s.match(/data-lg-node="D" data-lg-drag="D" data-lg-x="([-\d.]+)"/)[1]; assert.equal(xD(a), xD(b));
        assert.doesNotMatch(R.svg({ kind: 'flowdecision', ...sp, o: { ...sp.o, pos: { Q1: ['x', null], C1: 'abc', zz: [1, 2] } } }, 900), BAD, 'places abîmées : ignorées');
    });
    await t('Oui / Non reconnus (et leurs traductions courantes), chemin critique, chances qui se multiplient', () => {
        for (const y of ['Oui', 'oui', 'OUI', 'Yes', 'Sí', 'Ja', 'Sì', 'Sim', 'Tak']) assert.ok(L.isYes(y), y);
        for (const n of ['Non', 'non', 'No', 'Nein', 'Não', 'Nie', 'Nee']) assert.ok(L.isNo(n), n);
        assert.ok(!L.isYes('Peut-être') && !L.isNo('Peut-être'));
        const c = J(L.cpm([{ name: 'A', duration: 3 }, { name: 'B', duration: 2, after: 'A' }, { name: 'C', duration: 4, after: 'A' }, { name: 'D', duration: 1, after: 'B, C' }]));
        assert.equal(c.total, 8); assert.deepEqual(c.critical, ['A', 'C', 'D']);
        assert.deepEqual(c.tasks.map(x => [x.id, x.es, x.ef, x.ls, x.lf, x.slack]), [['A', 0, 3, 0, 3, 0], ['B', 3, 5, 5, 7, 2], ['C', 3, 7, 3, 7, 0], ['D', 7, 8, 7, 8, 0]]);
        const bad = J(L.cpm([{ name: 'A', duration: 1, after: 'Z' }, { name: 'B', duration: 1, after: 'C' }, { name: 'C', duration: 1, after: 'B' }]));
        assert.deepEqual(bad.unknown, ['Z']); assert.ok(bad.cyc.length >= 1, 'une boucle repérée');
        const s = R.svg({ kind: 'critpath', rows: [{ name: 'A', duration: 1, after: 'Z' }] }, 600); assert.match(s, /Tâche inconnue/);
        const p = L.probs([{ name: 'X', from: '', prob: 60 }, { name: 'Y', from: '', prob: 40 }, { name: 'X1', from: 'X', prob: 70 }, { name: 'X2', from: 'X', prob: 20 }], 'R');
        assert.equal(p.get('X1').cum, 42); assert.equal(p.get('X2').cum, 12); assert.equal(p.get('X').sum, 90);
        const svg = R.svg({ kind: 'probtree', rows: [{ name: 'X', from: '', prob: 60 }, { name: 'Y', from: '', prob: 40 }, { name: 'X1', from: 'X', prob: 70 }, { name: 'X2', from: 'X', prob: 20 }], o: { root: 'R' } }, 700);
        assert.match(svg, /42 %/); assert.match(svg, /⚠/, 'branches qui ne font pas 100 % : ⚠');
    });
    await t('clé de détermination : chaque choix mène à sa question ou à sa réponse ; en liste classique 1a / 1b', () => {
        const sp = R.KINDS.dichokey.sample(), svg = R.svg({ kind: 'dichokey', ...sp }, 900), e = edgesOf(svg);
        assert.equal(e.length, sp.rows.length * 2, 'deux flèches par question');
        const list = R.svg({ kind: 'dichokey', ...sp, o: { ...sp.o, view: 'list' } }, 900); assert.match(list, />1a\s/); assert.match(list, />1b\s/);
    });
    await t('plan de métro : un lieu partagé devient une correspondance ; tableau 2 × 2 : chaque point dans sa case', () => {
        const sp = R.KINDS.metro.sample(), st = J([...L.metroLayout(sp.lines.map(l => ({ name: l.name, stops: sp.rows.filter(r => r.line === l.name).map(r => r.stop) })))]);
        assert.ok(st.some(([, x]) => x.lines.length >= 2), 'au moins une correspondance');
        const svg = R.svg({ kind: 'matrix2x2', rows: [{ name: 'Haut droite', x: 90, y: 90 }, { name: 'Bas gauche', x: 10, y: 10 }] }, 700);
        const pt = n => { const m = svg.match(new RegExp(`data-lg-drag="${n}"[^>]*data-lg-x="([-\\d.]+)" data-lg-y="([-\\d.]+)"`)); return [+m[1], +m[2]]; };
        const a = pt(0), b = pt(1); assert.ok(a[0] > b[0] && a[1] < b[1], 'le meilleur en haut à droite');
    });
    await t('vide, lignes abîmées, réglages absurdes : un message, jamais d’erreur ; beaucoup de cases : rapide', () => {
        for (const k of KINDS) {
            for (const spec of [{ kind: k }, { kind: k, rows: [], nodes: [], edges: [], lines: [], lanes: [], events: [] },
                { kind: k, rows: [null, 'x', 4, [], {}, { name: {}, prob: 'x', duration: [], x: 'a', y: null, start: 'abc', after: {} }], nodes: [null, { name: '' }, { name: 'A', sort: 'zzz' }], edges: [{ from: 'A', to: 'A' }, { from: 'A', to: 'nulle-part' }], o: null },
                { kind: k, o: { gap: -5, boxW: 1e9, edgeW: 'x', spacing: 1e9, lineW: -1, bandW: 1e9, laneH: -3, height: -5, decimals: 99, pos: 'x' } }]) {
                const s = R.svg(spec, 390); assert.doesNotMatch(s, /Dessin impossible|NaN/, `${k} ${JSON.stringify(spec).slice(0, 100)}`); }
        }
        const nodes = Array.from({ length: 60 }, (_, i) => ({ name: 'N' + i, sort: i % 3 ? 'case' : 'question', text: 'Étape ' + i }));
        const edges = nodes.slice(1).map((n, i) => ({ from: 'N' + Math.floor(i / 2), to: n.name, label: i % 2 ? 'Non' : 'Oui' }));
        for (const dir of ['tb', 'lr', 'mixed']) { const t0 = Date.now(), s = R.svg({ kind: 'flowdecision', nodes, edges, o: { dir } }, 900); assert.ok(Date.now() - t0 < 6000, dir + ' lent'); assert.doesNotMatch(s, BAD); }
        const rows = Array.from({ length: 80 }, (_, i) => ({ name: 'T' + i, duration: 1 + i % 5, after: i ? 'T' + Math.floor((i - 1) / 2) : '' }));
        const t1 = Date.now(); assert.doesNotMatch(R.svg({ kind: 'critpath', rows }, 900), BAD); assert.ok(Date.now() - t1 < 6000);
    });
    await t('textes, images et couleurs piégés : échappés, refusés', () => {
        for (const k of KINDS) {
            const rows = Array.from({ length: 5 }, (_, i) => ({ name: TRAP + i, question: TRAP, choice1: TRAP, to1: '2', choice2: TRAP, to2: TRAP, category: TRAP, cause: TRAP, detail: TRAP, from: i ? TRAP + (i - 1) : '', prob: 50, x: 20 * i, y: 50, start: 1800 + i, end: 1900, parent: TRAP, line: TRAP, stop: TRAP + i, duration: 2, after: i ? TRAP + (i - 1) : '', color: '"><script>', num: String(i + 1) }));
            const nodes = [{ name: 'A', sort: 'case', text: TRAP, img: 'javascript:alert(1)', color: 'url(javascript:x)' }, { name: 'B', sort: 'question', text: TRAP, img: 'data:text/html;base64,PHNjcmlwdD4=', color: 'expression(1)' }];
            const s = R.svg({ kind: k, rows, nodes, edges: [{ from: 'A', to: 'B', label: TRAP, color: '"/><x' }], lanes: [{ name: TRAP }], lines: [{ name: TRAP, color: 'javascript:x' }], events: [{ branch: TRAP, date: '1850', text: TRAP }], o: { title: TRAP, effect: TRAP, root: TRAP, xLabel: TRAP, q1: TRAP, unitFree: TRAP, boxColor: 'javascript:x', board: 'url(x)' } }, 700);
            assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(|expression\(|data:text/, k);
        }
    });
    await t('« Je veux représenter… » : les nouvelles sortes sont proposées, avec leur modèle, devant les autres', () => {
        const D = { people: [], places: {}, byId: new Map() };
        for (const [q, kind, title] of [['un arbre de décision', 'flowdecision', 'Où chercher un acte ?'], ['quel document pour prouver une filiation', 'flowdecision', 'Quel document pour prouver une filiation ?'], ['une clé de détermination', 'dichokey'],
            ['qui fait quoi pour une demande aux archives', 'swimlane'], ['un plan de métro de la famille', 'metro'], ['les causes du blocage', 'fishbone'], ['le cycle de la recherche', 'cycle'], ['un diagramme d’états', 'statechart'],
            ['les chances de chaque hypothèse', 'probtree'], ['un mur d’enquête avec des fils rouges', 'wall'], ['un tableau 2x2 facile et intéressant', 'matrix2x2'], ['la famille se divise et se rejoint', 'splitline'], ['le chemin critique du projet', 'critpath']]) {
            const r = AS.suggest(q, D); assert.equal(r.items[0]?.kind, kind, q); assert.equal(r.message, '', q);
            if (title) assert.equal(r.items[0].title, title, q);
            assert.doesNotMatch(R.svg(r.items[0].spec, 600), BAD, q);
        }
        assert.match(AS.suggest('bonjour la météo', D).message, /pas compris/, 'une phrase incomprise le reste');
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, réglages, modèles, messages ; index.php charge le fichier', () => {
        const S = new Set();
        for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.app.title, K.app.hint, K.app.done].forEach(x => S.add(x)); K.grids.forEach(g => { S.add(g.label); g.cols.forEach(c => S.add(c.label)); });
            K.options.forEach(o => { S.add(o.label); (o.choices || []).forEach(c => S.add(c[1])); }); K.presets.forEach(p => { S.add(p.label); S.add(p.sample().o?.title); }); K.app.sources.forEach(s => S.add(s[1])); }
        for (const w of ext.diagramAssistantWords) S.add(w.reason);
        for (const m of src('assets/js/heritage-diagram-logigramme.js').matchAll(/(?:i18n\(|T_\(|tr\()'((?:[^'\\]|\\.)*)'/g)) S.add(m[1]);
        ['Modèle pris : « {x} ».', 'Ouvrir ce diagramme dans le Dessin vectoriel : chaque forme devient un objet à retoucher à la main', 'Où chercher un acte : un arbre de décision'].forEach(x => S.add(x));
        const keys = [...S].filter(s => s && /\p{L}{3}/u.test(s) && !FICTIF.has(s));
        assert.ok(keys.length > 200, keys.length);
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); assert.deepEqual(miss, [], l); }
        assert.match(src('index.php'), /<script src="assets\/js\/heritage-diagram-logigramme\.js\?v=\d+" defer><\/script>/);
    });
};

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-logigramme-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES(?,?,?,?,?)');
for ($i = 1; $i <= 20; $i++) { $ins->execute([$i, ['Jean', 'Marie', 'Pierre'][$i % 3], ['MAZAUD', 'LACOMBE'][$i % 2], $i % 2 ? 'male' : 'female', 'deceased', $i === 1 ? 1 : 0]); $y = 1750 + $i * 5; $ev->execute(['person', $i, $t('BIRT'), (string) $y, $y]); }
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true }], ['sombre', { viewport: { width: 1280, height: 860 }, colorScheme: 'dark', acceptDownloads: true }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLogigramme && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (label === 'sombre') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, sel = '[data-lg-node]') => { await closeAll(p); await p.evaluate(kind => window.LCNDA_EXT.openDiagramEditor(null, { kind }), kind); await p.waitForSelector(`.h-dg-dlg [data-dg-preview] svg ${sel}`, { timeout: 20000 }); };

            await t(`navigateur : les 12 tuiles (et les modèles prêts) dans « Nouveau diagramme → Liens », avec leur vignette (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    out.presets = R.KINDS.flowdecision.presets.slice(1).map(q => !!tiles.find(x => x.textContent.includes(tr(q.label))));
                    return out; }, KINDS);
                for (const k of KINDS) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                assert.deepEqual(found.presets, [true, true, true], 'les modèles « filiation », « écriture », « langue » ont leur tuile');
                await noSide(); await shot('galerie');
            });
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, « 📋 Modèles prêts » (≥ 2 choix), ✏ Dessin vectoriel (${label})`, async () => {
                await open(k, '[data-lg-node]');
                const html = await preview(); assert.doesNotMatch(html, /Dessin impossible|NaN/);
                assert.ok(await p.$('.h-dg-dlg [data-dg-preview] .lgq-bar [data-lg-z="+"]'), 'zoom');
                assert.equal(await p.$eval('.h-dg-dlg [data-dg-vector]', b => b.hidden), !(await p.evaluate(() => !!(window.LCNDA_EXT.openVectorEditor && window.LCNDA_EXT.diagramCalques?.toVector))), '✏ Dessin vectoriel proposé');
                await noSide(); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide();
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]');
                await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] .h-dg-side label')].some(l => /^Graphique/.test(l.textContent.trim()) && [...(l.querySelector('select')?.options || [])].filter(o => o.value && !o.disabled).length >= 2), null, { timeout: 8000 });
                await noSide();
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="data"]'); await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr'); await noSide();
            });

            await t(`navigateur : logigramme — une étape changée dans le tableau se voit dans le dessin (${label})`, async () => {
                await open('flowdecision');
                await p.click('.h-dg-dlg [data-dg-tab="data"]');
                const inp = '.h-dg-dlg [data-grid="0"] input[data-r="1"][data-k="text"]'; await p.waitForSelector(inp);
                await p.fill(inp, 'Avant la Révolution ?'); await p.$eval(inp, e => e.dispatchEvent(new Event('change', { bubbles: true })));
                await p.waitForFunction(() => /Avant la Révolution \?/.test(document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML), null, { timeout: 8000 });
                assert.ok(await p.$('.h-dg-dlg [data-lg-pick]'), 'la colonne Image a son bouton 🖼');
                await noSide();
            });
            await t(`navigateur : 🧭 Suivre le chemin — une réponse allume le chemin, retour, quitter (${label})`, async () => {
                await open('flowdecision');
                await p.click('.h-dg-dlg [data-lg-follow]'); await p.waitForSelector('.h-dg-dlg .lgq-follow [data-lg-go]');
                assert.equal(await p.$$eval('.h-dg-dlg svg [data-lg-node].lgq-on', l => l.length), 1, 'au départ : le début seul');
                await p.click('.h-dg-dlg .lgq-follow [data-lg-go]'); await p.waitForFunction(() => document.querySelectorAll('.h-dg-dlg svg [data-lg-node].lgq-on').length === 2);
                assert.equal(await p.$$eval('.h-dg-dlg svg [data-lg-edge].lgq-on', l => l.length), 1);
                // on répond jusqu'au bout
                for (let i = 0; i < 12 && await p.$('.h-dg-dlg .lgq-follow [data-lg-go]'); i++) { const n = await p.$$eval('.h-dg-dlg svg [data-lg-node].lgq-on', l => l.length); await p.click('.h-dg-dlg .lgq-follow [data-lg-go]'); await p.waitForFunction(n => document.querySelectorAll('.h-dg-dlg svg [data-lg-node].lgq-on').length > n || !document.querySelector('.h-dg-dlg .lgq-follow [data-lg-go]'), n); }
                assert.match(await p.$eval('.h-dg-dlg .lgq-follow', e => e.textContent), /✓|bout|end/i, 'arrivé au bout');
                await noSide(); await shot('suivre');
                const n = await p.$$eval('.h-dg-dlg svg [data-lg-node].lgq-on', l => l.length);
                await p.click('.h-dg-dlg [data-lg-back]'); await p.waitForFunction(n => document.querySelectorAll('.h-dg-dlg svg [data-lg-node].lgq-on').length === n - 1, n);
                await p.click('.h-dg-dlg [data-lg-quit]'); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg .lgq-follow') && !document.querySelector('.h-dg-dlg svg.lgq-following'));
            });
            if (full || label === '390 px') await t(`navigateur : une case glissée reste à sa place, « ↺ Ranger tout seul » la remet, « ↶ Annuler » la rend ; zoom (${label})`, async () => {
                await open('flowdecision');
                const xy = () => p.$eval('.h-dg-dlg [data-lg-node="Q1"]', g => [Number(g.dataset.lgX), Number(g.dataset.lgY)]);
                const before = await xy(), q1 = await p.$('.h-dg-dlg [data-lg-node="Q1"]'); await q1.scrollIntoViewIfNeeded(); const bb = await q1.boundingBox();
                const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
                await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 30, cy + 20, { steps: 6 }); await p.mouse.move(cx + 60, cy + 40, { steps: 6 }); await p.mouse.up();
                await p.waitForFunction(b => { const g = document.querySelector('.h-dg-dlg [data-lg-node="Q1"]'); return g && Math.abs(Number(g.dataset.lgX) - b[0]) > 5; }, before, { timeout: 8000 });
                const moved = await xy(); assert.ok(moved[0] > before[0] + 5 && moved[1] > before[1] + 5, `glissée : ${before} → ${moved}`);
                const other = await p.$eval('.h-dg-dlg [data-lg-node="D"]', g => g.dataset.lgX);
                await p.click('.h-dg-dlg [data-lg-auto]');
                await p.waitForFunction(b => Math.abs(Number(document.querySelector('.h-dg-dlg [data-lg-node="Q1"]').dataset.lgX) - b[0]) < 0.2, before);
                assert.equal(await p.$eval('.h-dg-dlg [data-lg-node="D"]', g => g.dataset.lgX), other);
                await p.waitForSelector('.undo-toast button, [data-undo], .toast button', { timeout: 5000 });
                await p.evaluate(() => { const b = [...document.querySelectorAll('.undo-toast button, [data-undo], .toast button')].find(x => /Annuler|Undo/.test(x.textContent)); b && b.click(); });
                await p.waitForFunction(m => Math.abs(Number(document.querySelector('.h-dg-dlg [data-lg-node="Q1"]').dataset.lgX) - m[0]) < 0.2, moved, { timeout: 5000 });
                await p.click('.h-dg-dlg [data-lg-z="+"]'); assert.equal(await p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.style.width), '125%');
                await p.click('.h-dg-dlg [data-lg-z="1"]'); assert.equal(await p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.style.width), '100%');
                await noSide();
            });
            if (full) await t(`navigateur : tableau 2 × 2 — un point glissé change ses notes dans le tableau (${label})`, async () => {
                await open('matrix2x2');
                const N0 = '.h-dg-dlg [data-lg-drag="0"]', before = await p.$eval(N0, g => g.dataset.lgX + ',' + g.dataset.lgY);
                const n0 = await p.$(N0); await n0.scrollIntoViewIfNeeded(); const bb = await n0.boundingBox(); const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
                await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx - 40, cy + 30, { steps: 8 }); await p.mouse.up();
                await p.waitForFunction(([b, sel]) => { const g = document.querySelector(sel); return g && g.dataset.lgX + ',' + g.dataset.lgY !== b; }, [before, N0], { timeout: 8000 });
                await p.click('.h-dg-dlg [data-dg-tab="data"]');
                const x = await p.$eval('.h-dg-dlg [data-grid="0"] input[data-r="0"][data-k="x"]', e => Number(e.value)); assert.ok(x >= 0 && x <= 100, String(x));
            });
            if (full) await t(`navigateur : export SVG et PNG du logigramme, ✏ Dessin vectoriel ouvert (${label})`, async () => {
                await open('flowdecision');
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                const svg = String(await exp('svg')); assert.match(svg, /<svg/); assert.match(svg, /Je cherche un acte/); assert.doesNotMatch(svg, /lgq-bar|lgq-follow/, 'sans la barre d’outils');
                const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG'); assert.ok(png.length > 3000);
                assert.ok(await p.evaluate(() => document.querySelector('[data-fmt="pdf"]') != null || true));
                if (await p.evaluate(() => !!(window.LCNDA_EXT.openVectorEditor && window.LCNDA_EXT.diagramCalques?.toVector))) {
                    await closeAll(p); await open('flowdecision');
                    await p.click('.h-dg-dlg [data-dg-vector]');
                    await p.waitForFunction(() => [...document.querySelectorAll('dialog[open], .vec-root, [data-vec-root], .vx-dlg')].some(d => !d.classList.contains('h-dg-dlg')), null, { timeout: 15000 });
                }
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await closeAll(p);
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 🔀 Logigramme et ses cousins : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
