'use strict';
/**
 * 🛰 Diagrammes « vus d'en haut » : l'outil d'essai partagé par tous les lots (Node seulement : ni navigateur, ni PHP, ni réseau).
 *   const H = require('./lib/diagrammes-haut.js'), t = H.compteur();
 *   const M = H.monde({files: ['heritage-diagram-haut-a-def.js', 'heritage-diagram-haut-a.js']});   les moteurs et mes fichiers, avec une fausse toile de dessin
 *   await H.eprouve(t, M, ['vhpays', 'chaleur@nuit'], {…})   tout ce que CHAQUE sorte (ou habillage : sorte@habillage) doit tenir ; o :
 *        pour:   {'vhpays.halo': {forme: 'pays'}}   les réglages à poser d'abord pour qu'un réglage se voie (sinon l'outil cherche tout seul)
 *        muets:  {'vhpays.titre2': 'pourquoi'}       un réglage, un choix ('vhpays.format=cm'), une case ('vhpays:rows.note') sans effet sur le dessin, avec la raison
 *        ordre:  {vhpays: false}                     l'ordre des lignes compte (les clés des morceaux peuvent changer)
 *        mots:   ['PARIS']                           les mots en capitales permis dans l'exemple (hors MAZAUD, LACOMBE, DURAND, VALOMBRE)
 *   await H.donnees(t, files, ['vhpays'])            « Partir des données » sur une petite base : ni vivant, ni fiche confidentielle, ni erreur obscure
 *   const svg = await M.dessine(spec, 900)           l'image finie (attend les images, les frontières) ; M.corps(spec, 900) → {h, svg, legend, desc, foot} du dessin seul
 *   M.spec('vhpays', {o: {…}, rows: […]}) · H.cles(svg) · H.textes(svg) · H.nu(svg) (sans identifiants ni images) · M.demandes : ce qui a été demandé à Internet
 *   H.touche(M, svg)   les textes qui se touchent (vide : tout est lisible)
 *   Un plan à plat (haut.plat: true) : pas de bleed ; ses réglages à lui (allure, motifs, cadrage) sont essayés à 900 et à 390 ; aucun texte n'en touche un autre, aucun dégradé.
 *   t.fin()
 * Un seul lot de réglages : HAUT_SEUL=vhpays node tests/test-diagrammes-haut-a.js
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const RACINE = path.resolve(__dirname, '../..'), JS = path.join(RACINE, 'assets/js/');
const J = x => JSON.parse(JSON.stringify(x)), dors = ms => new Promise(r => setTimeout(r, ms));
/** les moteurs, dans l'ordre d'index.php */
const MOTEURS = ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', 'app-diagram-plus-core.js', 'heritage-frontieres.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js',
    'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js', 'heritage-diagram-lot18b.js', 'heritage-diagram-plus40b.js', 'heritage-diagram-nouveaux.js',
    'heritage-diagram-tard.js', 'heritage-diagram-haut.js'], COMMUNS = ['app-vue-haut-dessin.js', 'app-vue-haut-terre.js', 'app-vue-haut-plan.js'], REFAIRE = 'app-refaire-core.js';

/* ═════════ Une fausse toile : des points inventés, toujours les mêmes ═════════ */
const md5 = s => crypto.createHash('md5').update(s).digest();
class Toile {
    constructor(w, h) { this.width = Math.max(1, Math.round(w)); this.height = Math.max(1, Math.round(h)); this.p = null; }
    get px() { return this.p || (this.p = new Uint8ClampedArray(this.width * this.height * 4)); }
    at(x, y) { const n = (y * this.width + x) * 4, p = this.px; return [p[n], p[n + 1], p[n + 2]]; }
    getContext() {
        const c = this; return {
            /* peindre toute la toile d'une couleur : seul cas où fillRect compte ici */
            fillRect(x, y, w, h) { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(this.fillStyle || ''); if (!m || x > 0 || y > 0 || x + w < c.width || y + h < c.height) return; const P = c.px, q = m.slice(1).map(v => parseInt(v, 16)); for (let n = 0; n < P.length; n += 4) { P[n] = q[0]; P[n + 1] = q[1]; P[n + 2] = q[2]; P[n + 3] = 255; } }, clearRect() {}, save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, clip() {}, fill() {}, stroke() {}, setTransform() {}, translate() {}, scale() {}, rotate() {},
            drawImage(im, ...a) {
                const [sx, sy, sw, sh, dx, dy, dw, dh] = a.length === 8 ? a : [0, 0, im.width, im.height, a[0], a[1], a[2] ?? im.width, a[3] ?? im.height], P = c.px;
                for (let y = Math.max(0, Math.floor(dy)); y < Math.min(c.height, Math.ceil(dy + dh)); y++) for (let x = Math.max(0, Math.floor(dx)); x < Math.min(c.width, Math.ceil(dx + dw)); x++) {
                    const u = Math.min(im.width - 1, Math.max(0, Math.floor(sx + (x + .5 - dx) / dw * sw))), v = Math.min(im.height - 1, Math.max(0, Math.floor(sy + (y + .5 - dy) / dh * sh))), q = im.at(u, v), n = (y * c.width + x) * 4; P[n] = q[0]; P[n + 1] = q[1]; P[n + 2] = q[2]; P[n + 3] = 255; }
            },
            createImageData: (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}),
            getImageData(x, y, w, h) { if (!x && !y && w === c.width && h === c.height) return {width: w, height: h, data: c.px.slice()}; const d = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) d.set(c.px.subarray(((y + j) * c.width + x) * 4, ((y + j) * c.width + x + w) * 4), j * w * 4); return {width: w, height: h, data: d}; },
            putImageData(I, x, y) { for (let j = 0; j < I.height; j++) c.px.set(I.data.subarray(j * I.width * 4, (j + 1) * I.width * 4), ((y + j) * c.width + x) * 4); },
        };
    }
}
/** une image inventée : des taches de lumière dont la place dépend du nom */
function fausseImage(nom, w, h) {
    const g = md5(nom), a = .05 + g[0] / 2600, b = .04 + g[1] / 2600, nuit = /nuit/.test(nom);
    return {width: w, height: h, naturalWidth: w, naturalHeight: h, at(x, y) { const v = Math.max(0, Math.sin(x * a + g[2]) * Math.cos(y * b + g[3])), f = v * v; return nuit ? [6 + 230 * f, 9 + 190 * f, 20 + 110 * f] : [60 + 120 * v, 80 + 90 * Math.abs(Math.sin(x * b)), 60 + 70 * Math.abs(Math.cos(y * a))]; }};
}
const moteur = demandes => ({
    finesse: .12, toile: (w, h) => new Toile(w, h),
    async image(src) {
        if (typeof src !== 'string') return fausseImage('tuile' + (await src.text?.() || ''), 64, 64);
        if (/^data:/.test(src)) return fausseImage(src.slice(0, 4000), 160, 120);
        const f = src.split('?')[0]; if (/^https?:/.test(f)) { demandes.push(f); throw new Error('hors ligne'); }
        assert.ok(fs.existsSync(path.join(RACINE, f)), `image absente : ${f}`); return /monde/.test(f) ? fausseImage(f, 512, 384) : fausseImage(f, 640, 576);
    },
    data(c, type) { const h = md5(Buffer.from(c.px.buffer)); return `data:${type || 'image/jpeg'};base64,${Buffer.concat([h, Buffer.from([c.width & 255, c.height & 255])]).toString('base64')}`; },
});

/* ═════════ Un monde : les moteurs, mes fichiers, une fausse base ═════════ */
function monde({files = [], api = null, internet = false, langue = null, sansCommuns = false} = {}) {
    const demandes = [], asked = new Set(), lire = u => fs.readFileSync(path.join(RACINE, String(u).split('?')[0]));
    const fetch = async u => { u = String(u); if (/^https?:/.test(u)) { demandes.push(u); if (!internet) throw new Error('hors ligne'); return new Response(Buffer.from('tuile ' + u)); } return new Response(lire(u.replace(/^\//, ''))); };
    const sb = {window: {}, console, setTimeout, clearTimeout, Intl, TextEncoder, TextDecoder, URL, Response, Blob, AbortController, performance, DecompressionStream, MutationObserver: class { observe() {} }, fetch, localStorage: {getItem: () => null, setItem() {}, removeItem() {}}, navigator: {},
        document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({style: {}, dataset: {}, setAttribute() {}, appendChild() {}, append() {}}), head: {appendChild() {}}, documentElement: {}}};
    sb.window.document = sb.document; sb.window.fetch = fetch; sb.globalThis = sb; vm.createContext(sb);
    const phrase = (s, v) => { asked.add(String(s)); return String(langue?.get(String(s)) ?? s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)); };
    sb.window.LCNDA_I18N = {t: phrase, lang: 'fr'}; if (api) sb.window.LCNDA_APP = {api, state: {bootstrap: {startPersonId: 1}}};
    const noms = files.map(f => path.basename(f)), charge = f => vm.runInContext(fs.readFileSync(JS + f, 'utf8'), sb, {filename: f});
    [...MOTEURS, ...noms.filter(f => /-def\.js$/.test(f)), ...(sansCommuns ? [] : COMMUNS), ...noms.filter(f => !/-def\.js$/.test(f)), REFAIRE].forEach(charge);
    const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, V = ext.vuHaut; if (V.terre) V.terre.moteur = moteur(demandes);
    const coupe = id => { const [k, look = ''] = String(id).split('@'); return [k, look]; };
    /** l'exemple d'une sorte, avec d'autres réglages ou d'autres lignes */
    const spec = (id, x = {}) => { const [k, look] = coupe(id), K = R.KINDS[k]; assert.ok(K, `sorte inconnue : ${k}`); const s = J(K.sample()); return {kind: k, ...s, ...J(x), o: {...(s.o || {}), ...(look ? {look} : {}), ...J(x.o || {})}}; };
    const attend = f => { const s = f(); return typeof s === 'string' ? s : s.svg; };
    async function pret(f) { for (let i = 0; i < 1500; i++) { if (!/data-geo-wait=/.test(attend(f))) return f(); await dors(i < 60 ? 3 : 12); } throw new Error('le dessin attend toujours : ' + attend(f).slice(0, 300)); }
    /** l'image finie */
    const dessine = (s, W = 900) => pret(() => R.svg(s, W));
    /** le dessin seul, tel que la sorte le rend (sans titre, ni légende, ni source posés dessus) */
    const corps = (s, W = 900, fs2 = 12) => pret(() => R.KINDS[s.kind].render(R.isBleed?.(s) ? s : s, R.isBleed?.(s) ? W : W - 32, fs2));
    return {sb, ext, R, V, K: R.KINDS, RC: ext.refaireCore, spec, dessine, corps, demandes, asked, files: noms, coupe};
}

/* ═════════ Lire un dessin ═════════ */
const FAUX = /Dessin impossible|\bNaN\b|\bundefined\b|\bInfinity\b|\[object /, PIEGE = '<img src=x onerror="window.__xss=1">\'"&';
const nu = svg => String(svg).replace(/href="data:[^"]*"/g, 'href="data:"').replace(/ id="[^"]*"/g, '').replace(/url\(#[^)]*\)/g, 'url()').replace(/dgs\d+/g, '');
/** pour comparer deux dessins : les images comptent, pas les identifiants */
const pareil = svg => String(svg).replace(/ id="[^"]*"/g, '').replace(/url\(#[^)]*\)/g, 'url()').replace(/dgs\d+/g, '');
const cles = svg => [...svg.matchAll(/data-pc="([^"]*)"/g)].map(m => m[1]);
const VIDES = /^(rect|circle|ellipse|line|polyline|polygon|path|image|stop)$/, FORMES = /^(rect|circle|ellipse|line|polyline|polygon|path|text|image)$/;
/** la grandeur d'une transformation */
const echelle = t => { let k = 1; for (const [, f, a] of String(t || '').matchAll(/(\w+)\(([^)]*)\)/g)) { const n = a.split(/[\s,]+/).filter(Boolean).map(Number); if (f === 'scale') k *= Math.sqrt(Math.abs(n[0] * (n[1] ?? n[0]))); else if (f === 'matrix') k *= Math.sqrt(Math.abs(n[0] * n[3] - n[1] * n[2])); } return k; };
/** parcourt les balises : dans quel morceau, à quelle grandeur */
function parcours(svg, vu) {
    const pile = [{k: 1, pc: ''}]; for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
        const [, fin, tag, at, seul] = m; if (fin) { if (pile.length > 1) pile.pop(); continue; }
        const A = Object.fromEntries([...at.matchAll(/([\w:-]+)="([^"]*)"/g)].map(x => [x[1], x[2]])), H = pile[pile.length - 1], E = {k: H.k * echelle(A.transform), pc: A['data-pc'] || H.pc, coupe: H.coupe || tag === 'clipPath'}; vu(tag, A, E, m.index); if (!seul) pile.push(E);
    }
}
const textes = svg => [...svg.matchAll(/<text\b[^>]*>((?:[^<]|<\/?tspan[^>]*>|<\/?textPath[^>]*>)*)<\/text>/g)].map(m => m[1].replace(/<[^>]*>/g, ''));
/** les règles d'un dessin fait de morceaux */
function regles(M, spec, b, W, quoi) {
    const s = b.svg, K = M.K[spec.kind], lk = M.ext.diagramTard.lookDef(spec), N = nu(s), plat = !!(lk || K)?.haut?.plat; assert.doesNotMatch(N + b.desc + JSON.stringify(b.foot || []) + JSON.stringify(b.legend || []), FAUX, quoi);
    assert.ok(typeof b.desc === 'string' && b.desc.length > 15, `${quoi} : une phrase décrit le dessin (desc)`);
    if (M.R.isBleed(spec)) assert.equal(b.h, M.V.size(spec, W).H, `${quoi} : hauteur rendue ≠ V.size(spec, W).H`); else assert.ok(b.h > 30 && b.h < 9000, `${quoi} : hauteur ${b.h}`);
    const C = cles(s), dbl = C.filter((x, i) => C.indexOf(x) !== i); assert.deepEqual([...new Set(dbl)].slice(0, 6), [], `${quoi} : clés de morceaux en double`); assert.ok(C.every(x => x && !/(^|:)(x|undefined|null)$/.test(x)), `${quoi} : une clé vide`);
    const ids = [...s.matchAll(/\sid="([^"]*)"/g)].map(m => m[1]); assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i).slice(0, 4), [], `${quoi} : identifiants en double`); for (const [, r] of s.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(r), `${quoi} : ${r} n'existe pas`); for (const [, r] of s.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(r), `${quoi} : ${r} n'existe pas`);
    const roles = {...(K.pieces || {}), ...(lk?.pieces || {}), message: 1}, miss = [...new Set(C.map(x => x.split(':')[0]))].filter(r => !roles[r]); assert.deepEqual(miss, [], `${quoi} : rôles absents de « pieces »`);
    const fautes = [], ko = m => { if (fautes.length < 8 && !fautes.includes(m)) fautes.push(m); };
    parcours(s, (tag, A, E) => {
        if (/^(filter|mask|foreignObject|use|symbol|style|pattern|script|img|iframe|a|animate|animateTransform|set)$/.test(tag)) ko(`balise <${tag}> interdite`);
        for (const [k, v] of Object.entries(A)) { if (/^(style|class|on\w+)$/i.test(k)) ko(`attribut ${k}= interdit`); if (/^(fill|stroke|stop-color)$/.test(k) && !/^(#[0-9a-f]{3}|#[0-9a-f]{6}|none|url\(#[^)]+\))$/i.test(v)) ko(`couleur ${k}="${v.slice(0, 40)}"`); if (/href$/.test(k) && !(tag === 'image' ? /^data:image\/(jpeg|png|webp|svg\+xml);base64,/.test(v) : tag === 'textPath' && /^#/.test(v))) ko(`lien ${v.slice(0, 40)}`); }
        if (FORMES.test(tag) && !E.pc && !E.coupe) ko(`<${tag}> hors d'un morceau`);
        if (tag === 'text' || (tag === 'tspan' && A['font-size'])) { const px = Number(A['font-size']) * E.k; if (!(px >= 8.95)) ko(`texte de ${px.toFixed(1)} px dans « ${E.pc} »`); }
        if (plat && (/Gradient$/.test(tag) || (/^(fill-opacity|opacity|stroke-opacity)$/.test(A.o = Object.keys(A).find(k => /^(fill-|stroke-)?opacity$/.test(k) && Number(A[k]) < 1) || '')))) ko(`à plat : <${tag}${A.o ? ' ' + A.o : ''}> dans « ${E.pc} » (ni dégradé, ni transparence)`);
    }); assert.deepEqual(fautes, [], quoi);
    for (const f of b.foot || []) assert.ok(['src', 'note', 'warn', 'grp'].includes(f.k) && f.text, `${quoi} : pied ${JSON.stringify(f)}`);
    return b;
}
/** les morceaux qui portent un texte restent dans l'image */
function dehors(M, spec, b, W) {
    const out = [], P = M.RC.pieces(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${b.h}">${b.svg}</svg>`, {}, {tout: true});
    for (const p of P) { const q = p.box; if (!q || !p.texts?.length || p.texts.every(x => !String(x || '').trim())) continue; if (P.some(z => z !== p && z.key.startsWith(p.key + ':'))) continue; if (q.x < -3 || q.y < -3 || q.x + q.w > W + 3 || q.y + q.h > b.h + 3) out.push(`${p.key} (${[q.x, q.y, q.x + q.w - W, q.y + q.h - b.h].map(v => Math.round(v)).join(', ')})`); }
    return out;
}

/** les textes qui se touchent, d'après leur place, leur taille et leur sens : ['MAZAUD × DURAND', …] (un nom écrit en rond n'est pas compté) */
function touche(M, svg, serre = .9) {
    const I = [1, 0, 0, 1, 0, 0], par = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
    const lire = t => { let m = I; for (const [, f, a] of String(t || '').matchAll(/(\w+)\(([^)]*)\)/g)) { const n = a.split(/[\s,]+/).filter(Boolean).map(Number), k = n[0] * Math.PI / 180; m = par(m, f === 'translate' ? [1, 0, 0, 1, n[0], n[1] || 0] : f === 'scale' ? [n[0], 0, 0, n[1] ?? n[0], 0, 0] : f === 'matrix' ? n : f === 'rotate' ? par(par([1, 0, 0, 1, n[1] || 0, n[2] || 0], [Math.cos(k), Math.sin(k), -Math.sin(k), Math.cos(k), 0, 0]), [1, 0, 0, 1, -(n[1] || 0), -(n[2] || 0)]) : I); } return m; };
    const pile = [{m: I, a: {}}], B = [], larg = M.ext.diagramRender.textW; let cache = 0;
    for (const x of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>([^<]*)/g)) {
        const [, fin, tag, at, seul, apres] = x; if (fin) { if (tag === 'defs') cache--; if (pile.length > 1) pile.pop(); continue; } if (tag === 'defs' && !seul) cache++;
        const A = Object.fromEntries([...at.matchAll(/([\w:-]+)="([^"]*)"/g)].map(y => [y[1], y[2]])), H = pile[pile.length - 1], E = {m: par(H.m, lire(A.transform)), a: {...H.a, ...Object.fromEntries(['text-anchor', 'font-size', 'font-weight', 'dominant-baseline'].filter(k => A[k]).map(k => [k, A[k]]))}}; if (!seul) pile.push(E);
        const s = apres.replace(/&[a-z#0-9]+;/g, 'x').trim(); if (tag !== 'text' || cache || !s) continue; const z = Number(E.a['font-size']) || 12, w = larg(s, z) * (Number(E.a['font-weight']) >= 700 ? 1.08 : 1) * serre, h = z * .74 * serre, X = Number(A.x) || 0, Y = (Number(A.y) || 0) - (E.a['dominant-baseline'] === 'middle' ? 0 : z * .36), a = E.a['text-anchor'], x0 = a === 'middle' ? X - w / 2 : a === 'end' ? X - w : X;
        B.push({s: apres.trim(), P: [[x0, Y - h / 2], [x0 + w, Y - h / 2], [x0 + w, Y + h / 2], [x0, Y + h / 2]].map(([u, v]) => [E.m[0] * u + E.m[2] * v + E.m[4], E.m[1] * u + E.m[3] * v + E.m[5]])});
    }
    /** deux rectangles tournés se touchent-ils ? (aucun de leurs côtés ne les sépare) */
    const croise = (P, Q) => { for (const R of [P, Q]) for (let i = 0; i < 2; i++) { const nx = R[i + 1][1] - R[i][1], ny = R[i][0] - R[i + 1][0], f = L => { const v = L.map(p => p[0] * nx + p[1] * ny); return [Math.min(...v), Math.max(...v)]; }, [a, b] = f(P), [c, d] = f(Q); if (b <= c || d <= a) return false; } return true; };
    const out = []; B.forEach((p, i) => B.slice(i + 1).forEach(q => { if (croise(p.P, q.P) && !(p.s === q.s && Math.hypot(p.P[0][0] - q.P[0][0], p.P[0][1] - q.P[0][1]) < 1)) out.push(`${p.s} × ${q.s}`); })); return out;
}

/* ═════════ Le compteur ═════════ */
function compteur() {
    let ok = 0, ko = 0; const t = async (nom, f) => { const t0 = Date.now(); try { const n = await f(); ok++; console.log(`✓ ${nom}${typeof n === 'string' ? ` (${n})` : ''}${Date.now() - t0 > 3000 ? ` — ${((Date.now() - t0) / 1000).toFixed(1)} s` : ''}`); } catch (e) { ko++; console.log(`✗ ${nom}\n    ${String(e?.stack || e).split('\n').slice(0, 9).join('\n    ')}`); } };
    t.fin = () => { console.log(`${ok} ✓  ${ko} ✗`); process.exit(ko ? 1 : 0); }; return t;
}

/* ═════════ Ce que chaque sorte doit tenir ═════════ */
const FICTIFS = new Set(['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']);
const COMMUNS_VH = {h: [{h: 7}, {h: 12}, {h: 18.5}, {h: 23}], az: [{h: 10, az: 40}, {h: 10, az: 220}], al: [{h: 10, al: 0}, {h: 10, al: 3}], af: [{h: 10, af: 0}, {h: 10, af: 1}], n: [{n: 0}, {n: .8}], m: [{m: .8}], g: [{g: 0}, {g: 1}], s: ['printemps', 'automne', 'hiver', 'ete'].map(s => ({s})), eau: [{eau: 'lagon'}, {eau: 'etang'}], ec: [{ec: '#aa3355'}], d: [{d: .25}, {d: 2}],
    z: [{z: 2.2}], i: [{i: 40}], r: [{r: 30}], cx: [{z: 2, cx: .5}], cy: [{z: 2, cy: .5}], v: [{v: 0}, {v: 1}], seed: [{seed: 7}, {seed: 1234}]};
/** les réglages communs d'un plan à plat */
const VH_PLAT = {pa: [{pa: 'pale'}, {pa: 'plan'}, {pa: 'noir'}, {pa: 'mien', pac: '#ffd0d0'}], bo: [{bo: 'double'}, {bo: 'aucun'}], pf: ['carre', 'large', 'tres', 'debout'].map(pf => ({pf})), om: [{om: 0}, {om: 2}], os: ['bg', 'hd', 'hg'].map(os => ({os})), oc: [{oc: '#aa3355'}], lt: [{lt: .5}, {lt: 2}], lc: [{lc: '#aa3355'}],
    ms: ['hachures', 'croise', 'points', 'lignes', 'quadrille', 'damier', 'ondes'].map(ms => ({ms})), me: [{me: 'lignes'}, {me: 'uni'}], vv: [{vv: 'bleu'}, {vv: 'blanc'}], z: [{z: 1.6}, {z: 3}], r: [{r: 30}, {r: -90}], cx: [{z: 2, cx: .4}, {z: 2, cx: -.4}], cy: [{z: 2, cy: .4}, {z: 2, cy: -.4}], seed: [{seed: 2}, {seed: 3}]};
const PARTIES = {allure: ['pa', 'bo', 'pf', 'lt', 'lc', 'om', 'os', 'oc'], motifs: ['ms', 'me', 'vv'], lumiere: ['h', 'az', 'al', 'af', 'n', 'm'], matiere: ['g', 's', 'sol', 'wc', 'eau', 'ec', 'd'], cam: ['z', 'i', 'r', 'cx', 'cy'], format: ['format', 'v'], hasard: ['seed']};

async function eprouve(t, M, sortes, {pour = {}, muets = {}, ordre = {}, mots = []} = {}) {
    if (process.env.HAUT_SEUL) sortes = sortes.filter(k => process.env.HAUT_SEUL.split(',').includes(k)); const permis = new Set([...FICTIFS, ...mots]), {V, K} = M;
    for (const id of sortes) {
        const [k, look] = M.coupe(id), kind = K[k], S0 = () => M.spec(id), D = look ? M.ext.diagramTard.lookDef(S0()) : kind, haut = D?.haut || {}, opts = look ? (D?.options || kind.options) : kind?.options || [], grids = kind?.grids || [];
        await t(`${id} : la déclaration est complète`, () => {
            assert.ok(kind && D, 'déclarée'); assert.ok(D.label?.length > 3); assert.ok(typeof kind.render === 'function'); assert.equal(!!D.bleed, !haut.plat, 'bleed: true (le dessin va jusqu’au bord), sauf à plat'); assert.ok(Object.keys(haut).length, 'haut: {…}'); assert.ok(Object.keys(D.pieces || {}).length >= 5, 'pieces : au moins cinq rôles nommés'); assert.ok('fond' in D.pieces, 'pieces.fond');
            if (!look) { assert.ok(kind.icon && kind.group && kind.help?.length > 80, 'icône, groupe, aide'); assert.ok(kind.multi === false && kind.multiWhy, 'multi: false, multiWhy'); assert.ok(kind.time || kind.animParams?.length, 'un mouvement (time ou animParams)'); assert.ok(kind.app?.sources?.length >= 2 && kind.app.sources.at(-1)[0] === 'ex' && typeof kind.from === 'function', '« Partir des données » (apps, from)'); }
            assert.ok(opts.filter(o => !['adv', 'look'].includes(o.k) && o.type !== 'html').length >= 8, `${opts.length} réglages`); assert.ok(opts.some(o => o.k === 'adv'), '« ⚙️ Réglages avancés ▸ »'); const at = opts.findIndex(o => o.k === 'adv'); for (const o of opts.slice(at + 1)) if (o.type !== 'html') assert.ok(typeof o.when === 'function' && !o.when({kind: k, o: {}}), `${o.k} : un réglage avancé reste caché tant que la case n’est pas cochée`);
            const noms = opts.map(o => o.k); assert.equal(new Set(noms).size, noms.length, 'deux réglages avec la même clé'); for (const r of ['scale', 'title', 'subtitle', 'source', 'legend', 'format', 'vh', 'vhImgs', 'rd', 'pp', 'p2', 'p3', 'tx', 'font', 'fontScale', 'bg', 'mapBg', 'colors', 'palette']) assert.ok(!noms.includes(r), `« ${r} » est déjà pris par les réglages de tous les diagrammes`);
            for (const o of opts) { if (o.type === 'select') { const v = o.choices.map(c => c[0]); assert.equal(new Set(v).size, v.length, o.k); assert.ok(o.choices.every(c => c[1])); } if (o.type === 'color') assert.match(o.def || '', /^#[0-9a-f]{6}$/i, o.k); if (o.type === 'range') assert.ok(o.def >= o.min && o.def <= o.max, `${o.k} : départ hors des bornes`); }
            const cap = JSON.stringify(kind.sample()).match(/\b[A-ZÀ-Ý]{4,}\b/g) || []; assert.deepEqual([...new Set(cap)].filter(x => !permis.has(x)), [], 'l’exemple ne nomme que MAZAUD, LACOMBE, DURAND, VALOMBRE (ou des mots permis)');
            return `${opts.length} réglages, ${Object.keys(D.pieces).length} rôles`;
        });
        if (!kind || !D) continue; let poids = 0;
        await t(`${id} : l'exemple à 900 et 390 px, en entier, dans des morceaux nommés, toujours pareil`, async () => {
            for (const W of [900, 390]) for (const f of [12, ...(W === 900 ? [16] : [])]) { const s = S0(), b = regles(M, s, await M.corps(s, W, f), W, `${id} ${W}`), out = dehors(M, s, b, W); assert.deepEqual(out.slice(0, 6), [], `${id} ${W} : textes hors de l’image`); if (haut.plat) assert.deepEqual(touche(M, b.svg).slice(0, 6), [], `${id} ${W} : des textes se touchent`); if (W === 900 && f === 12) poids = nu(b.svg).length; assert.equal((await M.corps(S0(), W, f)).svg, b.svg, `${id} ${W} : deux dessins différents pour les mêmes réglages`); }
            const T = []; for (let i = 0; i < 4; i++) { const t0 = process.hrtime.bigint(); await M.corps(S0(), 900); T.push(Number(process.hrtime.bigint() - t0) / 1e6); } T.sort((a, b) => a - b); assert.ok(poids < 270000, `${id} : ${Math.round(poids / 1024)} Ko de dessin (270 au plus)`); assert.ok(T[0] < 400, `${id} : ${Math.round(T[0])} ms`);
            const svg = await M.dessine(S0(), 900); assert.doesNotMatch(nu(svg), FAUX); assert.ok(svg.length < 1400000, `${Math.round(svg.length / 1024)} Ko avec les images`); return `${Math.round(poids / 1024)} Ko, ${Math.round(T[0])} ms`;
        });
        /* chaque réglage de la sorte */
        await t(`${id} : chaque réglage, chaque choix change vraiment le dessin`, async () => {
            const W = 900, mort = [], lies = [], im = async o => pareil(await M.dessine(M.spec(id, {o: {adv: true, ...o}}), W)), nuA = await im({}); assert.equal(pareil(await M.dessine(S0(), W)), nuA, 'cocher « Réglages avancés » ne change pas le dessin'); let n = 0;
            const val = (f, o) => (o[f.k] !== undefined ? o[f.k] : f.def ?? (f.type === 'select' ? f.choices[0][0] : f.type === 'check' ? false : ''));
            const essais = (f, o) => { const v = val(f, o); if (f.type === 'select') return f.choices.map(c => c[0]).filter(x => String(x) !== String(v)); if (f.type === 'check') return [!v]; if (f.type === 'range') return [f.min, f.max].filter(x => x !== Number(v)); if (f.type === 'color') return ['#12ab9f']; if (f.type === 'number') return [String((Number(v) || 0) + 3), '7'].filter(x => x !== String(v)).slice(0, 1); return f.type === 'text' ? ['Essai LACOMBE'] : []; };
            const base0 = M.spec(id, {o: {adv: true}}).o;
            for (const f of opts) {
                if (['adv', 'look'].includes(f.k) || ['html', 'link'].includes(f.type)) continue; const nomF = `${id}.${f.k}`; if (muets[nomF]) continue; let avec = pour[nomF] || {}; const visible = x => !f.when || f.when(M.spec(id, {o: {adv: true, ...x}}));
                if (!visible(avec)) { let trouve = null; const autres = opts.filter(g => g !== f && ['select', 'check'].includes(g.type) && !['adv', 'look'].includes(g.k)); for (const g of autres) { for (const v of essais(g, {...base0, ...avec})) if (visible({...avec, [g.k]: v})) { trouve = {...avec, [g.k]: v}; break; } if (trouve) break; }
                    if (!trouve) for (const g of autres) { for (const h of autres) { if (h === g) continue; for (const v of essais(g, {...base0, ...avec})) { for (const w of essais(h, {...base0, ...avec})) if (visible({...avec, [g.k]: v, [h.k]: w})) { trouve = {...avec, [g.k]: v, [h.k]: w}; break; } if (trouve) break; } if (trouve) break; } if (trouve) break; }
                    if (!trouve) { mort.push(`${f.k} « ${f.label} » : jamais visible (donne pour['${nomF}'])`); continue; } avec = trouve; lies.push(f.k); }
                const ref = await im(avec), vus = new Map([[ref, String(val(f, {...base0, ...avec}))]]);
                for (const v of essais(f, {...base0, ...avec})) { if (muets[`${nomF}=${v}`]) continue; n++; const s = await im({...avec, [f.k]: v}); assert.doesNotMatch(nu(s), FAUX, `${nomF} = ${v}`); if (vus.has(s)) mort.push(`${f.k} « ${f.label} » = ${v} : même dessin que ${vus.get(s) || 'le départ'}`); else vus.set(s, String(v)); }
            }
            assert.deepEqual(mort, [], `${id} : des réglages sans effet`); return `${n} essais`;
        });
        await t(`${id} : chaque réglage tient aussi à 390 px, sans rien d'interdit ni de texte hors de l'image`, async () => {
            const mal = []; let n = 0; for (const f of opts) { if (!['select', 'check', 'range'].includes(f.type) || ['adv', 'look'].includes(f.k)) continue; for (const v of f.type === 'select' ? f.choices.map(c => c[0]) : f.type === 'check' ? [true, false] : [f.min, f.max]) { const s = M.spec(id, {o: {adv: true, ...(pour[`${id}.${f.k}`] || {}), [f.k]: v}}); n++; try { const b = regles(M, s, await M.corps(s, 390), 390, `${id}.${f.k} = ${v}`), o = dehors(M, s, b, 390); if (o.length) mal.push(`${f.k} = ${v} : hors de l’image ${o.slice(0, 3).join(' ')}`); const g = haut.plat ? touche(M, b.svg) : []; if (g.length) mal.push(`${f.k} = ${v} : des textes se touchent (${g.slice(0, 3).join(', ')})`); } catch (e) { mal.push(String(e.message).split('\n').slice(0, 14).join(' ').slice(0, 400)); } } }
            assert.deepEqual(mal.slice(0, 8), [], `${mal.length} défauts`); return `${n} dessins`;
        });
        /* « 🛰 Vue d'en haut » : ce qui est proposé fait quelque chose */
        await t(`${id} : « 🛰 Vue d'en haut » : lumière, matière, prise de vue, format, hasard font tous quelque chose`, async () => {
            const sans = new Set((haut.sans || []).flatMap(x => PARTIES[x] || [x])), mort = [], im = async (vh, o = {}) => pareil(await M.dessine(M.spec(id, {o: {...o, ...(pour[`${id}.vh`] || {}), vh}}), 900)), ref = await im({}); let n = 0;
            const list = haut.plat ? VH_PLAT : {...COMMUNS_VH, ...((haut.sols || []).length ? {wc: [{wc: '#aa3355'}]} : {}), ...((haut.sols || []).length > 1 ? {sol: haut.sols.map(sol => ({sol}))} : {})};
            for (const [c, essais] of Object.entries(list)) { if (sans.has(c) || muets[`${id}.vh.${c}`]) continue; const vus = new Set([/^(az|al|af)$/.test(c) ? await im({h: 10}) : /^c[xy]$/.test(c) ? await im({z: 2}) : ref]); let d = 0; for (const x of essais) { n++; const s = await im(x); assert.doesNotMatch(nu(s), FAUX, `${c} ${JSON.stringify(x)}`); if (!vus.has(s)) d++; vus.add(s); } if (d < essais.length - (/^(h|s|sol|n|eau)$/.test(c) ? 1 : 0)) mort.push(`${c} : ${d} dessins différents sur ${essais.length}`); }
            if (haut.plat) for (const L of Object.values(VH_PLAT)) for (const x of L) for (const W of [900, 390]) { n++; const s = M.spec(id, {o: {vh: x}}), b = regles(M, s, await M.corps(s, W), W, `${id} ${JSON.stringify(x)} ${W}`), o = dehors(M, s, b, W); if (o.length) mort.push(`${JSON.stringify(x)} ${W} : textes hors de l’image ${o.slice(0, 3).join(' ')}`); }
            if (!haut.plat && !sans.has('format')) for (const f of ['169', 'a4p', 'carre', '916', 'banner', 'cm']) { n++; const s = M.spec(id, {o: {format: f, vh: {w: 30, H: 45}}}), svg = await M.dessine(s, 900), [, a, b] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), r = f === 'cm' ? 30 / 45 : V.RATIOS[f]; assert.ok(Math.abs(a / b / r - 1) < .01, `${f} : ${a} × ${b}`); const c = regles(M, s, await M.corps(s, 900), 900, `${id} ${f}`); const o = dehors(M, s, c, 900); if (o.length) mort.push(`format ${f} : textes hors de l’image ${o.slice(0, 3).join(' ')}`); }
            // un plan à plat : l'image entière (titre, légende et notes comprises) prend la forme choisie, à quelques pixels près (le cadre commun complète d'une marge)
            if (haut.plat && !sans.has('format')) for (const f of ['a4p', 'a4', 'cm', '916']) for (const W of f === 'a4' ? [900] : [900, 390]) { n++; const s = M.spec(id, {o: {format: f, vh: {w: 40, H: 50}}}), svg = await M.dessine(s, W), [, a, b] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), r = f === 'cm' ? .8 : V.RATIOS[f], c = regles(M, s, await M.corps(s, W), W, `${id} ${f} ${W}`), o = dehors(M, s, c, W), z = touche(M, c.svg); assert.ok(Math.abs(a / b / r - 1) < .04, `${f} ${W} : ${a} × ${b}`); if (o.length) mort.push(`format ${f} ${W} : textes hors de l’image ${o.slice(0, 3).join(' ')}`); if (z.length) mort.push(`format ${f} ${W} : textes qui se touchent ${z.slice(0, 3).join(' ; ')}`); }
            assert.deepEqual(mort, [], `${id} : proposé, mais sans effet (sinon, à mettre dans haut.sans)`); return `${n} essais`;
        });
        /* les tableaux */
        if (grids.length) await t(`${id} : tout ce qu'on écrit dans le tableau compte`, async () => {
            const im = async s => pareil(await M.dessine(s, 900)), ref = await im(S0()), mort = []; let n = 0;
            for (const g of grids) for (const c of g.cols) { const nomC = `${id}:${g.key}.${c.k}`; if (muets[nomC] || c.type === 'readonly') continue; const rows = S0()[g.key] || []; assert.ok(rows.length, `l’exemple remplit « ${g.label} »`); let vu = false; for (let i = 0; i < Math.min(rows.length, 5) && !vu; i++) { const v = rows[i][c.k], list = c.type === 'select' ? c.choices.map(x => x[0]).filter(x => String(x) !== String(v ?? '')) : c.type === 'color' ? ['#12ab9f'] : c.type === 'check' ? [!v] : c.type === 'number' || /^-?\d+([.,]\d+)?$/.test(String(v ?? '')) ? [String(Math.round((parseFloat(String(v).replace(',', '.')) || 4) * 1.6 + 2))] : ['Essai LACOMBE']; for (const x of list) { n++; const s = S0(); s.o = {...s.o, ...(pour[nomC] || {})}; const r0 = pour[nomC] ? await im(s) : ref; s[g.key][i] = {...s[g.key][i], [c.k]: x}; if (await im(s) !== r0) { vu = true; break; } } } if (!vu) mort.push(`${g.key}.${c.k} « ${c.label} »`); }
            assert.deepEqual(mort, [], `${id} : des colonnes sans effet`); return `${n} essais`;
        });
        if (grids.length) await t(`${id} : tableau vide, une ligne, 200 lignes, textes piégés, valeurs folles`, async () => {
            const g0 = grids[0].key, base = S0(), une = base[g0]?.[0] || {}, cas = {vide: Object.fromEntries(grids.map(g => [g.key, []])), une: {[g0]: [une]}, 'deux cents': {[g0]: Array.from({length: 200}, (_, i) => Object.fromEntries(Object.entries(base[g0][i % base[g0].length]).map(([a, v]) => [a, /^\d+$/.test(String(v)) && Number(v) < 1000 ? String(Number(v) + i % 7) : typeof v === 'string' && v && !/^[#\d]/.test(v) && grids[0].cols.find(c => c.k === a)?.type !== 'select' ? `${v} ${i}` : v])))},
                piege: Object.fromEntries(grids.map(g => [g.key, (base[g.key] || []).map(r => Object.fromEntries(g.cols.map(c => [c.k, ['select', 'number', 'color'].includes(c.type) ? r[c.k] : PIEGE])))])), folles: Object.fromEntries(grids.map(g => [g.key, (base[g.key] || []).map((r, i) => Object.fromEntries(g.cols.map(c => [c.k, c.type === 'number' ? ['-5', '1e99', 'abc', '0', '', '99999999'][i % 6] : c.type === 'color' ? 'rouge' : c.type === 'select' ? 'inconnu' : ['', 'x'.repeat(300), '1800', '   '][i % 4]])))]))};
            for (const [n, x] of Object.entries(cas)) for (const W of [900, 390]) { const s = {...S0(), ...J(x)}, t0 = Date.now(), b = regles(M, s, await M.corps(s, W), W, `${id} ${n} ${W}`); assert.ok(Date.now() - t0 < 6000, `${n} : ${Date.now() - t0} ms`); if (n !== 'deux cents') assert.deepEqual(dehors(M, s, b, W).slice(0, 4), [], `${id} ${n} ${W} : textes hors de l’image`); assert.ok(nu(b.svg).length < 900000, `${n} : ${Math.round(b.svg.length / 1024)} Ko`); if (n === 'vide') assert.ok(textes(b.svg).join(' ').length > 15, 'un tableau vide : une phrase dit quoi faire'); }
        });
        if (grids.length && ordre[id] !== false) await t(`${id} : les morceaux gardent leur clé quand l'ordre des lignes change`, async () => { const s = S0(), a = cles((await M.corps(s, 900)).svg).sort(); grids.forEach(g => { if (Array.isArray(s[g.key])) s[g.key].reverse(); }); assert.deepEqual(cles((await M.corps(s, 900)).svg).sort(), a); });
        /* le mouvement */
        if (!look || D.animParams || kind.time || kind.animParams) await t(`${id} : le mouvement`, async () => {
            const im = async s => pareil(await M.dessine(s, 900)), ref = await im(S0()); let n = 0;
            const tous = kind.animParams || [], miens = tous.filter(a => (a.when ? a.when(S0()) : !tous.some(x => x.when && x.key === a.key && x.when(S0())))); // un habillage a ses propres mouvements
            for (const a of miens) { const vus = []; for (const x of [0, .25, .5, .75, 1]) { const v = a.min + (a.max - a.min) * x, s = M.spec(id, {o: {[a.key]: v}}); regles(M, s, await M.corps(s, 900), 900, `${id} ${a.key} = ${v}`); vus.push(await im(s)); n++; } assert.ok(new Set(vus).size >= 4, `${a.key} : ${new Set(vus).size} images différentes sur 5`); assert.equal(await im(M.spec(id, {o: {[a.key]: a.default}})), ref, `${a.key} = ${a.default} (le départ) : le dessin complet`); if (a.wrap) assert.equal(vus[0], vus[4], `${a.key} : la boucle revient à son point de départ`); }
            if (kind.time) { const [a, b] = kind.time.range(S0()); assert.ok(Number.isFinite(a) && b > a, `années ${a}–${b}`); const vus = []; for (const x of [0, .5, 1]) { const s = kind.time.at(S0(), a + (b - a) * x) || S0(); regles(M, s, await M.corps(s, 900), 900, `${id} en ${a + (b - a) * x}`); vus.push(await im(s)); n++; } assert.equal(new Set(vus).size, 3, 'trois années, trois dessins'); } return `${n} images`;
        });
        /* 🎨 Refaire le dessin */
        await t(`${id} : « 🎨 Refaire le dessin » : pour chaque rôle, recolorer, déplacer, agrandir, tourner, cacher, réécrire`, async () => {
            const svg = await M.dessine(S0(), 900), roles = {...(kind.pieces || {}), ...(D.pieces || {})}, P = M.RC.pieces(svg, roles, {tout: true}), seen = new Set(); let n = 0; assert.ok(P.length, 'aucun morceau');
            for (const p of P) { if (p.auto || !(p.role in roles) || seen.has(p.role)) continue; seen.add(p.role); assert.ok(p.name && !/undefined|NaN/.test(p.name), `${p.key} : sans nom`); assert.ok(p.box, `${p.key} : sans boîte`); for (const ch of [...(p.color ? [{c: '#ff00aa'}] : []), {dx: 12, dy: -7}, {s: 1.3}, {r: 15}, {op: .4}, {h: 1}, ...(p.texts?.length ? [{t: 'Écrit par moi'}] : [])]) { const out = M.RC.apply(svg, {v: 1, m: {[p.key]: ch}}); assert.notEqual(out, svg, `${p.key} ${JSON.stringify(ch)} : rien ne change`); assert.doesNotMatch(nu(out), FAUX); if (ch.t) assert.match(out, /Écrit par moi/); n++; } }
            return `${n} retouches, ${seen.size} rôles sur ${Object.keys(roles).length}`;
        });
        if (look) await t(`${id} : sans cet habillage, le diagramme de départ n'a pas bougé`, async () => { const Z = monde({files: []}); for (const W of [900, 390]) { const a = Z.spec(k), b = M.spec(k); assert.equal(pareil(await M.dessine(b, W)), pareil(await Z.dessine(a, W))); } });
    }
    await t('rien n’a été demandé à Internet (une image fine ne vient que d’un clic)', () => assert.deepEqual(M.demandes, []));
}

/* ═════════ « Partir des données » : une petite base ═════════ */
// 1 = la personne de départ (vivante) ; 3 = sa mère (vivante) ; 9 = une fiche confidentielle ; 22 = un frère vivant ; tous les autres sont morts
const P0 = (id, f, l, by, dy, fa, mo, bp = 1, dp = 1, occ = '', g = '') => ({id, f, l, g, by, dy, bp, dp, fa, mo, bt: '', dt: '', occ});
const BASE = {root: 1,
    people: [P0(1, 'Vivien', 'SECRETVIVANT', 1980, null, 2, 3, 4, 0), P0(2, 'Jean', 'Mazaud', 1920, 1990, 4, 5, 1, 2, 'menuisier', 'M'), P0(3, 'Lucie', 'VIVANTEMERE', 1950, null, 6, 7, 4, 0), P0(4, 'Paul', 'Mazaud', 1890, 1960, 8, 9, 1, 3, 'maçon', 'M'), P0(5, 'Anne', 'Lacombe', 1895, 1970, 10, 11, 2, 1, 'couturière', 'F'), P0(6, 'Luc', 'Durand', 1915, 1985, 12, 13, 3, 3, 'laboureur', 'M'),
        P0(7, 'Rose', 'Valombre', 1918, 1999, null, null, 3, 3, '', 'F'), P0(8, 'Louis', 'Mazaud', 1860, 1930, 14, null, 1, 1, 'maçon', 'M'), P0(9, 'Zoé', 'CONFIDENTIELLE', 1865, 1940, null, null, 4, 4, 'secrète', 'F'), P0(10, 'Marc', 'Lacombe', 1866, 1931, null, null, 2, 2, 'meunier', 'M'), P0(11, 'Eva', 'Durand', 1870, 1950, null, null, 3, 2, '', 'F'), P0(12, 'Léon', 'Durand', 1880, 1950, null, null, 3, 3, 'laboureur', 'M'), P0(13, 'Marthe', 'Valombre', 1884, 1961, null, null, 3, 3, '', 'F'),
        P0(14, 'Pierre', 'Mazaud', 1828, 1899, null, null, 1, 1, 'laboureur', 'M'), P0(20, 'Émile', 'Mazaud', 1892, 1893, 8, 9, 1, 1, '', 'M'), P0(21, 'Berthe', 'Mazaud', 1894, 1980, 8, 9, 1, 2, '', 'F'), P0(22, 'Vivantfrere', 'SECRETVIVANT', 1955, null, 2, 3, 4, 0), P0(23, 'Ivan', 'Mazaud', 1897, 1970, 8, 9, 1, 3, 'marin', 'M')],
    places: {1: ['Tulle, Corrèze', 45.27, 1.77], 2: ['Ussel, Corrèze', 45.55, 2.31], 3: ['Figeac, Lot', 44.6, 2.03], 4: ['Lieusecret, Lot', 44, 2]},
    events: [[4, 1890, 'birth', 1], [4, 1914, 'residence', 2], [4, 1921, 'census', 2], [4, 1931, 'census', 3], [4, 1960, 'death', 3], [9, 1900, 'residence', 4], [2, 1920, 'birth', 1], [2, 1950, 'residence', 2], [2, 1990, 'death', 2], [1, 2005, 'residence', 4], [6, 1915, 'birth', 3], [6, 1985, 'death', 3], [12, 1880, 'birth', 3], [12, 1950, 'death', 3], [23, 1922, 'emigration', 2]],
    couples: [[2, 3, 1949, 2], [4, 5, 1919, 2], [6, 7, 1940, 3], [8, 9, 1889, 4], [10, 11, 1893, 2], [12, 13, 1908, 3]]};
const SECRETS = /SECRETVIVANT|Vivien|VIVANTEMERE|Lucie|Vivantfrere|CONFIDENTIELLE|Zoé|Lieusecret|secrète|\b1980\b|\b1955\b|\b2005\b|\b1865\b|\b1889\b/, VIVANTS = [1, 3, 22], CACHES = [9];
/** une fausse API : lectures seulement ; quoi(what, q) → la réponse d'une route propre au lot (undefined : route inconnue) */
const apiDe = (db = BASE, {vivants = VIVANTS, caches = CACHES, quoi = null, appels = []} = {}) => async (a, q, o) => { appels.push([a, q?.what || '']); assert.ok(!o || !/post/i.test(o.method || ''), `${a} : « Partir des données » ne fait que lire`); const own = quoi?.(a === 'diagram_lot17' ? q?.what : a, q, J(db)); if (own !== undefined && own !== null) return J(own); if (a === 'anim_people') return J(db); if (q?.what === 'hidden') return {living: vivants, private: caches}; throw new Error(`route inconnue ${a} ${JSON.stringify(q || {})}`); };
async function donnees(t, files, sortes, {base = BASE, quoi = null, secrets = SECRETS, permis = {}, vivants = VIVANTS, caches = CACHES} = {}) {
    const appels = [], M = monde({files, api: apiDe(base, {quoi, appels, vivants, caches})}); M.ext.diagramManquants = {...M.ext.diagramManquants, loadBase: async () => J(base)}; const bilan = {}; M.bilan = bilan; M.appels = appels;
    await t('« Partir des données » : chaque source remplit le diagramme ou dit simplement pourquoi ; jamais un vivant, jamais une fiche confidentielle', async () => {
        for (const id of sortes) { const [k] = M.coupe(id), K = M.K[k]; for (const [src] of K.app.sources) { if (src === 'ex') continue; let s; try { s = await K.app.fill(M.spec(id), src); } catch (e) { assert.ok(/^[A-ZÀ-Ý]/.test(e.message) && !/undefined|null|reading|is not|function/.test(e.message), `${id} ${src} : ${e.stack}`); bilan[`${id} ${src}`] = `« ${e.message} »`; assert.ok(permis[`${id} ${src}`], `${id} ${src} : rien trouvé sur la petite base (« ${e.message} ») ; si c’est normal, dis-le dans permis`); continue; }
            assert.equal(s.kind, k); if (id.includes('@')) s.o = {...s.o, look: id.split('@')[1]}; const txt = JSON.stringify(s); assert.doesNotMatch(txt, secrets, `${id} ${src}`); bilan[`${id} ${src}`] = (s[K.grids?.[0]?.key] || []).length; for (const W of [900, 390]) { const b = regles(M, s, await M.corps(s, W), W, `${id} ${src} ${W}`); assert.doesNotMatch(textes(b.svg).join(' ') + b.desc + JSON.stringify(b.foot || []) + [...b.svg.matchAll(/data-pn="([^"]*)"/g)].map(m => m[1]).join(' '), secrets, `${id} ${src} ${W}`); assert.deepEqual(dehors(M, s, b, W).slice(0, 4), [], `${id} ${src} ${W} : textes hors de l’image`); } } }
        console.log('    ' + Object.entries(bilan).map(([a, b]) => `${a} : ${b}`).join(' · '));
    });
    return M;
}

/* ═════════ Les textes à traduire ═════════ */
/** les textes demandés pendant les essais, et ceux des déclarations, qui n'ont pas encore de ligne dans assets/i18n/src */
function manquants(M, sortes) {
    const D = path.join(RACINE, 'assets/i18n/src'), su = new Set(); for (const f of fs.readdirSync(D)) if (f.endsWith('.tsv')) for (const l of fs.readFileSync(path.join(D, f), 'utf8').split('\n')) su.add(l.split(' ¦ ')[0].replace(/^=/, '').trim());
    const dits = new Set(M.asked), dit = s => { if (typeof s === 'string' && /\p{L}{2}/u.test(s)) dits.add(s); };
    for (const id of sortes) { const [k, look] = M.coupe(id), K = M.K[k], L = look ? M.ext.diagramTard.lookDef(M.spec(id)) : K; [K.label, K.help, K.group, K.multiWhy, L.label, ...Object.values(L.pieces || {}), ...(K.animParams || []).map(a => a.label)].forEach(dit); for (const o of L.options || K.options || []) { dit(o.label); (Array.isArray(o.choices) ? o.choices : []).forEach(c => dit(c[1])); } for (const g of K.grids || []) { dit(g.label); g.cols.forEach(c => { dit(c.label); (c.choices || []).forEach(x => dit(x[1])); }); } }
    return [...dits].filter(s => /\p{L}{2}/u.test(s) && !su.has(s));
}
/** le plus petit écart entre une étiquette (un petit rectangle bordé) et le tour noir du plateau, en pixels ; null sans plateau ou sans étiquette */
function ecartCadre(svg) {
    const n = (t, k) => Number((t.match(new RegExp(` ${k}="([-\\d.]+)"`)) || [])[1]), pile = [[0, 0]], L = [];
    for (const m of svg.matchAll(/<(\/?)(g|path)\b([^>]*?)(\/?)>/g)) {
        const [a, b] = pile[pile.length - 1]; if (m[2] === 'g') { if (m[1]) pile.pop(); else if (!m[4]) { const t = m[3].match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/); pile.push(t ? [a + Number(t[1]), b + Number(t[2])] : [a, b]); } continue; }
        const R = m[3].match(/ d="M([-\d.]+) ([-\d.]+)h([\d.]+)v([\d.]+)h-[\d.]+[zZ]"/); if (R && / stroke="(?!none)/.test(m[3])) L.push({x: a + Number(R[1]), y: b + Number(R[2]), l: Number(R[3]), h: Number(R[4]), e: (n(m[3], 'stroke-width') || 0) / 2});
    }
    const C = L.filter(r => r.l > 250 && r.h > 150).sort((a, b) => b.l * b.h - a.l * a.h)[0], E = C ? L.filter(r => r !== C && r.l > 16 && r.l < C.l * .75 && r.h > 9 && r.h < 90) : []; if (!E.length) return null;
    return Math.min(...E.map(r => Math.min(r.x - C.x, r.y - C.y, C.x + C.l - r.x - r.l, C.y + C.h - r.y - r.h) - r.e - C.e));
}

module.exports = {ecartCadre, monde, eprouve, donnees, manquants, compteur, regles, dehors, touche, cles, textes, nu, pareil, parcours, apiDe, BASE, SECRETS, P0, J, dors, FAUX, PIEGE, RACINE, fausseImage, Toile, moteur};
