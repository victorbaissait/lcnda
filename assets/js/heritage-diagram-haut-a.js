/* LCNDA — 🌍 Diagrammes vus d'en haut, lot A : la Terre, de jour et de nuit. Le dessin (groupe « haut-a » d'app-a-la-demande.js ; noms, aide,
 * réglages et exemples : heritage-diagram-haut-a-def.js).
 *
 *   vhpays     les lumières de la nuit d'aujourd'hui découpées aux frontières d'une année
 *   vhfamille  si ma famille était un pays : contour, capitale, exclaves, drapeau, carte d'identité
 *   vhrelief   le pays en relief, posé sur la table
 *
 * Tout vient de fichiers livrés avec l'app, demandés au premier besoin (aucun appel Internet au dessin) :
 *   frontières   heritage-frontieres.js (la France, 1766 à aujourd'hui) · monde-frontieres.json.gz (CShapes, 1816 à 2019)
 *                territoires/territoires-cartes.json.gz (cartes anciennes, de l'an 1 à 1815) · geo/*.json (départements, communes, provinces de 1789…)
 *   lieux        cc-communes.json.gz (nom et centre des communes)
 *   altitudes    tm-sol.json.gz (altitude du centre de chaque commune de France : IGN, RGE ALTI®) et l9b-sommets.json.gz (Wikidata)
 *   images       V.terre (NASA) ; une image plus fine seulement sur un clic
 *
 * ext.diagramHautA = {pays(q), noms(q), fondre, reunir, couper, km2, plan, trace, lueur, …} : le découpage servira aussi aux fonds de carte
 * (heritage-diagram-fond-carte.js, « ✂ Découper à la forme de… », à faire).
 * Essai : tests/test-diagrammes-haut-a.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, V = ext.vuHaut, D = V?.dessin, E = V?.terre, PL = V?.plan, Tard = ext.diagramTard, GC = ext.diagramCartes, FR = ext.frontieres;
    if (!D || !E || !PL || !Tard || !GC || ext.diagramHautA) return;
    const I = () => root.LCNDA_I18N, T = (s, v) => (I() ? I().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const plural = (n, un, des) => (I()?.plural ? I().plural(n, un, des) : `${nb(n)} ${n < 2 ? un : des}`), de = s => (I()?.de ? I().de(s) : (/^[aeiouyhàâéèêëîïôûœ]/i.test(s) ? 'd’' : 'de ') + s);
    const nb = (n, d = 0) => (I()?.num ? I().num(n, d) : Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d}));
    const {q, q2, clamp, lerp, RAD, TAU, mix, clair, fonce} = D, pc = Tard.pc, hyp = Math.hypot, HEX = /^#[0-9a-f]{6}$/i, num = v => { const n = Number(String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return String(v ?? '').trim() === '' || !Number.isFinite(n) ? null : n; };
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[’'‘\-–—.,]/g, ' ').replace(/\s+/g, ' ').trim();
    const clarte = c => { const n = parseInt(String(c).slice(1), 16) || 0; return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11; };
    const doux = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

    /* ═════════ Ce qu'il faut attendre ═════════
     * Un dessin demande ses fichiers en passant : s'il en manque un, il s'arrête là (throw {attend}) et se refait tout seul quand le fichier est arrivé. */
    const boites = new Map(), rates = new Set();
    async function ouvrir(url) {
        const r = await fetch(`${url}?v=${GC.GEO_V || 1}`, {credentials: 'same-origin'}); if (!r.ok) throw new Error(String(r.status)); const b = await r.arrayBuffer(), u = new Uint8Array(b);
        return JSON.parse(u[0] === 0x1f && u[1] === 0x8b ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(b));
    }
    const perdu = () => ({dit: T('Un fichier de l’app n’a pas pu être lu : rien n’est perdu, recharge la page puis réessaie.')});
    function fichier(url, lire = x => x) {
        let b = boites.get(url); if (b?.v) return b.v; if (b?.rate) throw perdu();
        if (!b) { boites.set(url, b = {}); b.p = ouvrir(url).then(j => { b.v = lire(j); }).catch(() => { b.rate = true; setTimeout(() => boites.delete(url), 8000); }); }
        throw {attend: b.p};
    }
    function carte(id) { const b = GC.loaded(id); if (b) return b; if (rates.has(id)) throw perdu(); throw {attend: GC.load(id).catch(() => { rates.add(id); setTimeout(() => rates.delete(id), 8000); })}; }
    const promesses = new Map();
    function attendre(cle, f) { const h = promesses.get(cle); if (h?.v) return h.v; if (h?.rate) throw perdu(); if (h) throw {attend: h.p}; const o = {}; promesses.set(cle, o); o.p = f().then(v => { o.v = v; }).catch(() => { o.rate = true; setTimeout(() => promesses.delete(cle), 8000); }); throw {attend: o.p}; }
    /** plusieurs fichiers à la fois : on attend tout ce qui manque d'un coup */
    function ensemble(...f) { const out = [], W = []; for (const g of f) { try { out.push(g()); } catch (e) { if (!e?.attend) throw e; W.push(e.attend); out.push(null); } } if (W.length) throw {attend: Promise.all(W)}; return out; }

    /* ═════════ Les contours ═════════
     * Un anneau = [lon, lat, lon, lat…] ; une forme = des anneaux ; le tour est dans le sens inverse des aiguilles, un trou dans l'autre sens. */
    const nk = (x, y) => Math.round((x + 180) * 1e5) * 4e7 + Math.round((y + 90) * 1e5);
    /** l'aire à plat, signée (positive : un tour ; négative : un trou) */
    const aire2 = r => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; return s / 2; };
    /** l'aire vraie, sur la sphère, en km² (même signe) */
    const km2 = r => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += (r[j] - r[i]) * RAD * (2 + Math.sin(r[j + 1] * RAD) + Math.sin(r[i + 1] * RAD)); return s * 6371.0088 ** 2 / 2; };
    const surface = R => Math.abs(R.reduce((s, r) => s + km2(r), 0));
    const retourne = r => { const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = r[r.length - 2 - i]; o[i + 1] = r[r.length - 1 - i]; } return o; };
    const boite = r => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { if (r[i] < a) a = r[i]; if (r[i] > c) c = r[i]; if (r[i + 1] < b) b = r[i + 1]; if (r[i + 1] > d) d = r[i + 1]; } return [a, b, c, d]; };
    const boites2 = R => R.map(boite).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
    /** un point est-il dans la forme ? */
    const dans = (R, x, y) => { let c = false; for (const r of R) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const yi = r[i + 1], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (r[j] - r[i]) * (y - yi) / (yj - yi) + r[i]) c = !c; } return c; };
    /** le tour commun de zones qui se touchent (départements, communes d'un même fond) : les bords partagés s'annulent */
    function fondre(polys) {
        const N = new Map(), XY = new Map(), out = [];
        polys.forEach(P => P.forEach((r0, h) => {
            let L = r0.length; if (L < 6) return; const a = aire2(r0); if (!a) return; const r = (a > 0) === (h === 0) ? r0 : retourne(r0); if (r[0] === r[L - 2] && r[1] === r[L - 1]) L -= 2;
            for (let i = 0; i < L; i += 2) {
                const j = (i + 2) % L, ka = nk(r[i], r[i + 1]), kb = nk(r[j], r[j + 1]); if (ka === kb) continue; const back = N.get(kb), k = back ? back.indexOf(ka) : -1; if (k >= 0) { back.splice(k, 1); if (!back.length) N.delete(kb); continue; }
                let l = N.get(ka); if (!l) N.set(ka, l = []); l.push(kb); if (!XY.has(ka)) XY.set(ka, [r[i], r[i + 1]]); if (!XY.has(kb)) XY.set(kb, [r[j], r[j + 1]]);
            }
        }));
        for (const [k0] of N) while (N.get(k0)?.length) {
            const ring = []; let k = k0, prev = null, g = 0;
            do { ring.push(k); const l = N.get(k); if (!l?.length) break; let pick = 0;
                if (l.length > 1 && prev !== null) { const p = XY.get(prev), c = XY.get(k), ai = Math.atan2(p[1] - c[1], p[0] - c[0]); let best = Infinity; l.forEach((kk, i) => { const z = XY.get(kk); let d = ai - Math.atan2(z[1] - c[1], z[0] - c[0]); while (d <= 1e-9) d += TAU; if (d < best) { best = d; pick = i; } }); }
                const nx = l.splice(pick, 1)[0]; if (!l.length) N.delete(k); prev = k; k = nx;
            } while (k !== k0 && ++g < 2e5);
            if (ring.length > 2) { const r = new Float64Array(ring.length * 2); ring.forEach((z, i) => { const p = XY.get(z); r[2 * i] = p[0]; r[2 * i + 1] = p[1]; }); out.push(r); }
        }
        return out;
    }
    /** les bords rangés par cases, pour chercher vite */
    function cases(R, pas) { const M = new Map(); R.forEach((r, ri) => { for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const x1 = Math.floor(Math.max(r[i], r[j]) / pas), y1 = Math.floor(Math.max(r[i + 1], r[j + 1]) / pas); for (let x = Math.floor(Math.min(r[i], r[j]) / pas); x <= x1; x++) for (let y = Math.floor(Math.min(r[i + 1], r[j + 1]) / pas); y <= y1; y++) { const k = (x + 5000) * 1e4 + y + 5000; let l = M.get(k); if (!l) M.set(k, l = []); l.push(ri, j); } } }); return {M, pas, R}; }
    /** la distance au bord le plus proche, si elle est plus petite que e (en degrés de latitude) */
    function proche(C, x, y, e) {
        const kx = Math.cos(y * RAD), p = C.pas; let best = e * e, hit = false;
        for (let a = Math.floor((x - e / kx) / p); a <= Math.floor((x + e / kx) / p); a++) for (let b = Math.floor((y - e) / p); b <= Math.floor((y + e) / p); b++) { const l = C.M.get((a + 5000) * 1e4 + b + 5000); if (!l) continue; for (let i = 0; i < l.length; i += 2) { const r = C.R[l[i]], j = l[i + 1], z = (j + 2) % r.length, ax = (r[j] - x) * kx, ay = r[j + 1] - y, dx = (r[z] - r[j]) * kx, dy = r[z + 1] - r[j + 1], t = clamp(-(ax * dx + ay * dy) / (dx * dx + dy * dy || 1e-12), 0, 1), u = ax + dx * t, v = ay + dy * t, d = u * u + v * v; if (d < best) { best = d; hit = true; } } }
        return hit ? Math.sqrt(best) : Infinity;
    }
    /** deux fonds différents n'ont pas les mêmes points au même endroit : les bords qui se touchent presque sont poussés un peu dehors, pour ne laisser ni fente ni filet */
    function pousse(B, A, e) { const C = cases(A, .2); return B.map(r => { const n = r.length, o = new Float64Array(n); for (let i = 0; i < n; i += 2) { const p = (i + n - 2) % n, z = (i + 2) % n, x = r[i], y = r[i + 1]; if (proche(C, x, y, e) === Infinity) { o[i] = x + 1.3e-7; o[i + 1] = y + .9e-7; continue; } const kx = Math.cos(y * RAD); let tx = (r[z] - r[p]) * kx, ty = r[z + 1] - r[p + 1]; const l = hyp(tx, ty) || 1; tx /= l; ty /= l; o[i] = x + ty * e * 1.05 / kx; o[i + 1] = y - tx * e * 1.05; } return o; }); }
    /** la réunion (dedans = false) ou la partie commune (dedans = true) de deux formes : on coupe aux croisements, on garde les bords du bon côté, on recolle ; deux bords exactement confondus ne se croisent pas : « pousse » d'abord */
    function croise(A, B, dedans, pas = .2) {
        const C = cases(A, pas), cA = new Map(), cB = new Map(), add = (M, ri, i, t, P) => { const k = ri * 1e6 + i; let l = M.get(k); if (!l) M.set(k, l = []); l.push([t, P]); }, out = [], start = new Map(); let n = 0;
        B.forEach((r, ri) => { for (let j = 0; j < r.length; j += 2) {
            const z = (j + 2) % r.length, x1 = r[j], y1 = r[j + 1], x2 = r[z], y2 = r[z + 1], seen = new Set();
            for (let a = Math.floor(Math.min(x1, x2) / pas); a <= Math.floor(Math.max(x1, x2) / pas); a++) for (let b = Math.floor(Math.min(y1, y2) / pas); b <= Math.floor(Math.max(y1, y2) / pas); b++) { const l = C.M.get((a + 5000) * 1e4 + b + 5000); if (!l) continue; for (let i = 0; i < l.length; i += 2) {
                const id = l[i] * 1e6 + l[i + 1]; if (seen.has(id)) continue; seen.add(id); const s = A[l[i]], u = l[i + 1], v = (u + 2) % s.length, x3 = s[u], y3 = s[u + 1], x4 = s[v], y4 = s[v + 1], d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3); if (Math.abs(d) < 1e-18) continue;
                const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d, w = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d; if (t <= 0 || t >= 1 || w <= 0 || w >= 1) continue; const P = {x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, n: n++}; add(cB, ri, j, t, P); add(cA, l[i], u, w, P); } }
        } });
        const range = (R, cut, autre) => R.forEach((r, ri) => {
            const seq = []; for (let j = 0; j < r.length; j += 2) { seq.push({x: r[j], y: r[j + 1]}); const l = cut.get(ri * 1e6 + j); if (l) l.sort((a, b) => a[0] - b[0]).forEach(([, P]) => seq.push(P)); }
            const i0 = seq.findIndex(s => s.n !== undefined); if (i0 < 0) { if (dans(autre, r[0], r[1]) === dedans) out.push(r); return; }
            let cur = [seq[i0]]; for (let k = 1; k <= seq.length; k++) { const s = seq[(i0 + k) % seq.length]; cur.push(s); if (s.n !== undefined) { const [a, b] = cur; if (dans(autre, (a.x + b.x) / 2, (a.y + b.y) / 2) === dedans) { let l = start.get(a.n); if (!l) start.set(a.n, l = []); l.push(cur); } cur = [s]; } }
        });
        range(A, cA, B); range(B, cB, A);
        for (const [, l0] of start) while (l0.length) { let ch = l0.pop(), g = 0; const pts = [], beg = ch[0].n; for (;;) { for (let i = 0; i < ch.length - 1; i++) pts.push(ch[i].x, ch[i].y); const e = ch[ch.length - 1].n; if (e === beg || ++g > 5000) break; const l = start.get(e); if (!l?.length) break; ch = l.pop(); } if (pts.length >= 6) out.push(Float64Array.from(pts)); }
        return out;
    }
    const reunir = (A, B, pas) => croise(A, B, false, pas), couper = (A, B, pas) => croise(A, B, true, pas);
    /** les tours (chacun avec ses trous), du plus grand au plus petit */
    function morceaux(R) { const tours = R.filter(r => aire2(r) > 0).map(r => ({r, b: boite(r), a: km2(r), trous: []})).sort((x, y) => y.a - x.a); R.filter(r => aire2(r) < 0).forEach(h => { const m = tours.filter(o => h[0] >= o.b[0] && h[0] <= o.b[2] && h[1] >= o.b[1] && h[1] <= o.b[3] && dans([o.r], h[0], h[1])).pop(); if (m) m.trous.push(h); }); return tours; }
    /** un tracé plus léger, au plus près de l'ancien (Douglas-Peucker) ; tol dans l'unité des points */
    function allege(r, tol) {
        const n = r.length / 2; if (n < 8) return r; const keep = new Uint8Array(n); let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = (r[2 * i] - r[0]) ** 2 + (r[2 * i + 1] - r[1]) ** 2; if (d > fd) { fd = d; far = i; } } keep[0] = keep[far] = 1;
        const pile = [[0, far], [far, n]]; while (pile.length) { const [a, b] = pile.pop(); if (b - a < 2) continue; const bi = b % n, x1 = r[2 * a], y1 = r[2 * a + 1], dx = r[2 * bi] - x1, dy = r[2 * bi + 1] - y1, l = dx * dx + dy * dy || 1e-18; let m = -1, md = tol * tol; for (let i = a + 1; i < b; i++) { const px = r[2 * i] - x1, py = r[2 * i + 1] - y1, t = clamp((px * dx + py * dy) / l, 0, 1), d = (px - dx * t) ** 2 + (py - dy * t) ** 2; if (d > md) { md = d; m = i; } } if (m > 0) { keep[m] = 1; pile.push([a, m], [m, b]); } }
        const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(r[2 * i], r[2 * i + 1]); return out.length >= 6 ? Float64Array.from(out) : r;
    }
    /** les limites intérieures d'un groupe de zones : les bords que deux zones partagent, mis bout à bout */
    function limites(Z) {
        const cl = (x, y) => Math.round(x * 1e5) * 1e8 + Math.round(y * 1e5), E = new Map(), V2 = new Map(), out = []; Z.forEach(z => z.polys.flat().forEach(r => { for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const a = cl(r[j], r[j + 1]), b = cl(r[i], r[i + 1]); if (a === b) continue; const k = a < b ? `${a},${b}` : `${b},${a}`, e = E.get(k); if (e) e.n++; else E.set(k, {n: 1, a, b, A: [r[j], r[j + 1]], B: [r[i], r[i + 1]]}); } }));
        const S = [...E.values()].filter(e => e.n > 1), met = (k, e) => { let l = V2.get(k); if (!l) V2.set(k, l = []); l.push(e); }; S.forEach(e => { met(e.a, e); met(e.b, e); }); const suit = (e, k) => { const P = []; for (;;) { e.vu = true; const u = e.a === k; if (!P.length) P.push(...(u ? e.A : e.B)); P.push(...(u ? e.B : e.A)); k = u ? e.b : e.a; const l = V2.get(k); if (l.length !== 2) break; const n = l[0] === e ? l[1] : l[0]; if (n.vu) break; e = n; } out.push(Float64Array.from(P)); };
        V2.forEach((l, k) => { if (l.length !== 2) l.forEach(e => { if (!e.vu) suit(e, k); }); }); S.forEach(e => { if (!e.vu) suit(e, e.a); }); return out;
    }

    /* ═════════ Les territoires ═════════ */
    /** les noms français des cartes anciennes (elles sont en anglais) ; « = » sépare, « ; » sépare les paires ; ce qui n'y est pas garde son nom */
    const ANCIENS = Object.fromEntries(('Sweden=Suède;Holy Roman Empire=Saint-Empire;Papal States=États pontificaux;Ottoman Empire=Empire ottoman;Prussia=Prusse;Venice=Venise;Venetia=Vénétie;Scotland=Écosse;Britany=Bretagne;Sardinia=Sardaigne;Cyprus=Chypre;Denmark-Norway=Danemark-Norvège;Byzantine Empire=Empire byzantin;Sicily=Sicile;Sámi=Laponie;Saami=Laponie;Samis=Laponie;Sami=Laponie;Aragón=Aragon;Armenia=Arménie;Morocco=Maroc;Spain=Espagne;Swiss Confederation=Suisse;Switzerland=Suisse;Helvetic Republic=Suisse;Austrian Empire=Autriche;Georgia=Géorgie;Kingdom of Georgia=Géorgie;Georgian Kingdom=Géorgie;Oldenburg=Oldenbourg;Thuringia=Thuringe;Bulgar Khanate=Khanat bulgare;Corsica=Corse;England and Ireland=Angleterre et Irlande;Lombardy=Lombardie;Lucca=Lucques;Modena=Modène;Parma=Parme;Poland=Pologne;Republic of the Seven Zenden=Valais (les Sept Dizains);Tsardom of Muscovy=Moscovie;Tuscany=Toscane;Alans=Alains;Celtic kingdoms=Royaumes celtiques;Denmark=Danemark;Dumonii=Cornouailles (Dumnonii);Dumnonia=Domnonée;Genoa=Gênes;Hafsid Caliphate=Califat hafside;Hanover=Hanovre;Kingdom of Sardinia=Royaume de Sardaigne;Mamluke Sultanate=Sultanat mamelouk;Milan=Milan;Milano (Austria)=Milan;Naples=Naples;Poland-Lithuania=Pologne-Lituanie;Polish–Lithuanian Commonwealth=Pologne-Lituanie;Safavid Empire=Perse;Persia=Perse;Teutonic Knights=Chevaliers teutoniques;Volga Bulgars=Bulgares de la Volga;Algiers=Alger;Baden=Bade;Bavaria=Bavière;Bremen=Brême;Bulgars=Bulgares;Danube Bulgars=Bulgares du Danube;Carolingian Empire=Empire carolingien;Crimean Khanate=Khanat de Crimée;Danes=Danois;Dutch Republic=Provinces-Unies;Netherlands=Provinces-Unies;Batavian Republic=République batave;Eastern Roman Empire=Empire romain d’Orient;Western Roman Empire=Empire romain d’Occident;Roman Empire=Empire romain;Rome (Constantinus)=Empire romain;Rome (Diocletianus)=Empire romain;Rome (Galerius)=Empire romain;Rome (Maximian)=Empire romain;England=Angleterre;Hamburg=Hambourg;Hungary=Hongrie;Imperial Hungary=Hongrie;Kingdom of Hungary=Hongrie;Kingdom of France=France;Norway=Norvège;Kingdom of Norway=Norvège;Parthian Empire=Empire parthe;Russian Empire=Empire russe;Ryazan=Riazan;Serbia=Serbie;Raška=Serbie;Austrian Netherlands=Pays-Bas autrichiens;Habsburg Netherlands=Pays-Bas des Habsbourg;Baltic tribes=Tribus baltes;Boihaenum=Bohême;Bosporian Kingdom=Royaume du Bosphore;Burgandy=Royaume de Bourgogne;Castile=Castille;Castilla=Castille;Castille=Castille;Croatia=Croatie;Croatian kingdom=Croatie;Duchy of Benevento=Duché de Bénévent;English territory=Terres anglaises de France;Fatimid Caliphate=Califat fatimide;Geneva=Genève;Granada=Grenade;Grand Duchy of Moscow=Moscovie;Kingdom of Ireland=Irlande;Irlanda=Irlande;Kingdom of the Two Sicilies=Deux-Siciles;Lombard principalities=Principautés lombardes;Lombard duchies=Duchés lombards;Mecklenburg-Schwerin=Mecklembourg-Schwerin;Mecklenburg-Strelitz=Mecklembourg-Strelitz;Sardinia-Piedmont=Savoie-Piémont;Savoy=Savoie;Sasanian Empire=Empire sassanide;Saxony=Saxe;Schaumburg-Lippe=Schaumbourg-Lippe;Seljuk Caliphate=Empire seldjoukide;Seljuk Empire=Empire seldjoukide;Trebizond=Trébizonde;United Kingdom=Grande-Bretagne;United Kingdom of Great Britain and Ireland=Royaume-Uni;Württemberg=Wurtemberg;Abbasid Caliphate=Califat abbasside;Umayyad Caliphate=Califat omeyyade;Aghlabid Emirate=Émirat aghlabide;Asturias=Asturies;Broërec=Broërec;Burgundians=Burgondes;Cantia=Kent;Dacia=Dacie;Emirate of Córdoba=Cordoue;Caliphate of Córdoba=Cordoue;Emirate of Sicily=Sicile;Frankish Kingdom=Royaume franc;Franks=Francs;Frisians=Frisons;Golden Horde=Horde d’or;Khanate of the Golden Horde=Horde d’or;Grand Duchy of Hesse=Grand-duché de Hesse;Guta=Gotland;Heruli=Hérules;Icelandic Commonwealth=Islande;Idrisid Caliphate=Royaume idrisside;Ilkhanate=Ilkhanat;Kalmar Union=Union de Kalmar;Karelians=Caréliens;Kievan Rus=Rus’ de Kiev;Kyivan Rus=Rus’ de Kiev;Lithuania=Lituanie;Mercia=Mercie;Neustria=Neustrie;Northmen=Normands;Northumbria=Northumbrie;Picts=Pictes;Prussians=Prussiens;Saxons=Saxons;Slavs=Slaves;Slavic tribes=Slaves;Slavonic tribes=Slaves;Swedes=Suédois;Swedes and Goths=Suédois et Goths;Vasconia=Vasconie;Visigothic Kingdom=Royaume wisigoth;Visigoths=Wisigoths;Ostrogoths=Ostrogoths;Watassid Morocco=Maroc;Wattasid Caliphate=Maroc;Merinides=Maroc;Welsh=Pays de Galles;Zayyanid Caliphate=Tlemcen;Abdelouadides=Tlemcen;Almohad Caliphate=Califat almohade;Almoravid dynasty=Empire almoravide;Angevin Empire=Empire Plantagenêt;Armorica=Armorique;Astrakhan Khanate=Khanat d’Astrakhan;Balts=Baltes;Blue Horde=Horde bleue;White Horde=Horde blanche;Bosnia=Bosnie;Brandenburg=Brandebourg;Duchy of Swabia=Duché de Souabe;Swabia=Souabe;East Francia=Francie orientale;West Francia=Francie occidentale;Electoral Hesse=Hesse-Cassel;Great Moravia=Grande-Moravie;Hunnic Empire=Empire des Huns;Moldova=Moldavie;Montenegro=Monténégro;Moravians=Moraves;Odrysian Kingdom=Thrace;Other Rus Principalities=Principautés russes;Palatinate=Palatinat;Pechenegs=Petchénègues;Pomerania=Poméranie;Principality of Galicia-Volhynia=Galicie-Volhynie;Principality of Kyiv=Kiev;Principality of Novgorod=Novgorod;Principality of Polotsk=Polotsk;Principality of Vladimir-Suzdal=Vladimir-Souzdal;Principality of Wallachia=Valachie;Republic of Kraków=Cracovie;San Marino=Saint-Marin;Scythians=Scythes;Suebi=Suèves;Suomi=Finnois;Finns=Finnois;Sweden–Norway=Suède-Norvège;Timurid Empire=Empire timouride;Turingians=Thuringiens;Anglo-Saxons=Anglo-Saxons;Czechs=Tchèques;Magyars=Magyars;Central Asian khanates=Khanats d’Asie centrale').split(';').map(p => p.split('=')));
    /** les mots qui ne comptent pas pour reconnaître un pays : « Royaume de Bavière » et « Bavière » sont le même */
    const noyau = s => fold(s).replace(/^(le |la |les |l )/, '').replace(/^((grand |grande )?(royaume|duche|empire|republique|principaute|comte|electorat|grand duche|ville libre)) (de la |de l |des |du |de |d )/, '').replace(/\(.*\)/, '').trim();
    const MONDE = 'assets/data/monde-frontieres.json.gz', CARTES = 'assets/data/territoires/territoires-cartes.json.gz', LISTE = 'assets/data/cc-communes.json.gz', ALTI = 'assets/data/tm-sol.json.gz', SOMMETS = 'assets/data/l9b-sommets.json.gz';

    /** les pays de 1816 à 2019 : {au(année) → [{nom, g, f, t}], tours(g) → anneaux} */
    function modernes() {
        return fichier(MONDE, J => {
            const arcs = [], formes = new Map(), arc = i => { const k = i < 0 ? ~i : i; if (!arcs[k]) { const d = J.arcs[k], o = new Float64Array(d.length); let x = 0, y = 0; for (let j = 0; j < d.length; j += 2) { x += d[j]; y += d[j + 1]; o[j] = x * J.q; o[j + 1] = y * J.q; } arcs[k] = o; } return arcs[k]; };
            const nomA = (gw, d) => { const p = J.np[gw]; return p ? (p.find(([a, b]) => d >= a && d < b) || p[p.length - 1])[2] : J.n[gw] || ''; }, euro = g => { const b = J.box[g].map(v => v * J.q); return b[2] > -25 && b[0] < 50 && b[3] > 34; };
            const ents = J.e.filter(e => !e[3] && nomA(e[0], e[1]) && euro(e[5])).map(([gw, f, t, , , g]) => ({gw, f, t, g}));
            const tours = g => { if (!formes.has(g)) formes.set(g, fondre(J.geoms[g].map(P => P.map(R => { const p = []; R.forEach((i, n) => { const a = arc(i), l = a.length / 2; for (let j = n ? 1 : 0; j < l; j++) { const jj = i < 0 ? l - 1 - j : j; p.push(a[2 * jj], a[2 * jj + 1]); } }); return Float64Array.from(p); })))); return formes.get(g); };
            return {ents, tours, nomA, attr: J.attr};
        });
    }
    /** les cartes anciennes, de l'an 1 à 1815 */
    function anciennes() {
        return fichier(CARTES, J => ({ans: J.years.slice().sort((a, b) => a - b), q: J.q, sur: Object.fromEntries(Object.entries(J.snaps).map(([y, L]) => { const M = new Map(); L.forEach(f => { const n = String(f.n || '').trim(); if (!n) return; const fr = ANCIENS[n] || n; if (!M.has(fr)) M.set(fr, []); M.get(fr).push(f); }); return [y, M]; }))}));
    }
    const delta = (d, k) => { const o = new Float64Array(d.length); let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; o[i] = x * k; o[i + 1] = y * k; } return o; };
    const carteDe = (A, an) => A.ans.filter(y => y <= an).pop() ?? A.ans[0];
    /** les noms des pays d'Europe cette année-là */
    function nomsEurope(an) { if (an < 1816) { const A = anciennes(); return [...A.sur[carteDe(A, an)].keys()]; } const M = modernes(), d = clamp(an, 1816, 2019) * 1e4 + 701; return [...new Set(M.ents.filter(e => d >= e.f && d <= e.t).map(e => M.nomA(e.gw, d)))]; }
    /** le même pays sous un autre nom : « Bavière » et « Royaume de Bavière », « Pologne » et « Pologne-Lituanie » */
    const strict = (L, nom) => { const n = noyau(nom); return n ? L.find(x => noyau(x) === n) || L.filter(x => fold(x).startsWith(n + ' ') || fold(x).endsWith(' ' + n)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0] || '' : ''; };
    const memeNom = (L, nom) => { const f = fold(nom); return L.find(x => fold(x) === f) || strict(L, nom) || (f.length > 3 && L.filter(x => fold(x).startsWith(f)).sort((a, b) => a.length - b.length)[0]) || (f.length > 3 && L.filter(x => fold(x).includes(f)).sort((a, b) => a.length - b.length)[0]) || ''; };

    const memo = new Map(), garder = (k, f) => { if (memo.has(k)) return memo.get(k); const v = f(); if (memo.size > 400) memo.delete(memo.keys().next().value); memo.set(k, v); return v; };
    /** la France d'une année : ses départements, et de 1795 à 1814 les pays réunis */
    function france(an) {
        const G = attendre('frontieres', () => FR.ready()), F = FR.frenchAt(an); if (!G['fr-departements']) throw perdu();
        const pris = f => (G[f]?.zones || []).filter(z => !z.outre && (FR.isFrench(F, f, z.id) || (z.id === 'ITC2' && FR.isFrench(F, f, 'ITC1')))); // la vallée d'Aoste était dans le Piémont réuni (département de la Doire)
        const cle = 'fr|' + FR.FILES.map(f => pris(f).map(z => z.id).join(',')).join('|');
        return garder(cle, () => { let R = fondre(pris('fr-departements').flatMap(z => z.polys)); FR.FILES.slice(1).forEach(f => { const B = fondre(pris(f).flatMap(z => z.polys)); if (B.length) R = reunir(R, pousse(B, R, .05)); }); return R.filter(r => Math.abs(km2(r)) > (aire2(r) > 0 ? 2 : 700)); }); // les petites fentes entre deux fonds : bouchées
    }
    /** le morceau principal et ce qui l'entoure (les îles proches) ; sans les îles : le plus grand seul */
    function autour(R, iles = true) {
        const M = morceaux(R); if (!M.length) return R; if (!iles) return [M[0].r, ...M[0].trous]; const b = M[0].b, c = Math.cos((b[1] + b[3]) / 2 * RAD), d = hyp((b[2] - b[0]) * c, b[3] - b[1]), max = Math.max(d * .6, 2.7);
        return M.filter(m => hyp(Math.max(0, m.b[0] - b[2], b[0] - m.b[2]) * c, Math.max(0, m.b[1] - b[3], b[1] - m.b[3])) <= max).flatMap(m => [m.r, ...m.trous]);
    }
    const FONDS = {dep: ['fr-departements'], region: ['fr-regions', 'fr-regions-2015'], com: ['fr-communes'], prov: ['fr-1789-provinces'], gen: ['fr-1789-generalites'], dio: ['fr-1789-dioceses'], bai: ['fr-1789-bailliages'], monde: ['monde-50m']};
    /** le nom de départ de chaque sorte de territoire : on choisit, on voit tout de suite */
    const EXEMPLE = {dep: 'Corrèze', region: 'Limousin', com: 'Ussel (Corrèze)', prov: 'Limousin', gen: 'Limoges', dio: 'Limoges', bai: 'Tulle', monde: 'Belgique', europe: 'Savoie'};
    const DIT = {dep: 'département', region: 'région', com: 'commune', prov: 'province de 1789', gen: 'généralité de 1789', dio: 'diocèse de 1789', bai: 'bailliage de 1789', monde: 'pays d’aujourd’hui'};
    const DEVANT = {gen: 'Généralité de ', dio: 'Diocèse de ', bai: 'Bailliage de '};
    /** le contour fin d'un département, vu de près : celui de ses communes réunies (le fond des départements est simplifié) */
    const finDep = z => { const C = carte('fr-communes'); return garder('fin|' + z.id, () => { const L = C.zones.filter(c => String(c.parent) === String(z.id)); return L.length ? fondre(L.flatMap(c => c.polys)).filter(r => aire2(r) > 0 || Math.abs(km2(r)) > .5) : fondre(z.polys); }); };
    /** cherche une zone par son nom dans les fonds de cette sorte : {z, base} */
    function zoneDe(t, nom) {
        if (t === 'com') { const base = carte('fr-communes'); carte('fr-departements'); const m = GC.matchCommune(base, nom); if (m.z) return {z: m.z, base}; if (base.byName?.get(fold(nom.replace(/\(.*\)|,.*/g, '')))?.length > 1 || /homonym|plusieurs/i.test(m.why || '')) throw {dit: T('Plusieurs communes s’appellent « {nom} » : ajoute le département entre parenthèses, comme « Ussel (Corrèze) ».', {nom})}; return null; }
        const L = ensemble(...FONDS[t].map(id => () => carte(id))), dv = DEVANT[t], tries = dv ? [nom, dv + nom, dv.replace(/de $/, 'd’') + nom] : [nom];
        for (const base of L) for (const n of tries) { const z = GC.matchZone(base, n); if (z) return {z, base}; }
        if (dv) for (const base of L) { const f = fold(nom), z = base.zones.find(o => fold(o.name).split(' ').slice(2).join(' ') === f) || (f.length > 3 && base.zones.find(o => fold(o.name).includes(f))); if (z) return {z, base}; }
        return null;
    }
    /**
     * Un territoire : q = {t: 'france' | 'auj' | 'famille' (rows : mes lieux) | 'region' | 'dep' | 'com' | 'prov' | 'gen' | 'dio' | 'bai' | 'europe' | 'monde' | 'main', nom, an, forme: [[lat, lon]…], iles}
     *   → {R: anneaux, nom, sous: « 1789 », attr: d'où vient le tracé, note: ce qu'il faut savoir}
     * Un fichier manque encore : throw {attend}. Le territoire n'existe pas : throw {dit: une phrase simple}.
     */
    function pays(Q) {
        const t = Q.t || 'france', an = Math.round(Number(Q.an) || 0), nom = String(Q.nom || '').trim() || EXEMPLE[t] || '';
        const LIM = T('Contours : IGN, Admin Express (Licence Ouverte 2.0)');
        if (t === 'france' || t === 'auj') {
            const y = t === 'auj' ? 2016 : clamp(an, 1766, 2100), R = france(y);
            return {R: autour(R, Q.iles !== false), nom: T('France'), sous: t === 'auj' ? T('Frontières d’aujourd’hui') : T('Frontières de {y}', {y}), an: y, attr: y >= 1795 && y < 1814 ? T('Contours : IGN, © EuroGeographics (Eurostat), © contributeurs OpenStreetMap (ODbL)') : LIM,
                note: t === 'auj' || y >= 1919 ? '' : y < 1816 ? T('Avant 1816, les frontières sont approchées, d’après les limites d’aujourd’hui.') : T('Frontières approchées, d’après les limites d’aujourd’hui.')};
        }
        if (t === 'main') {
            const P = (Q.forme || []).map(p => (Array.isArray(p) ? p : [p?.lat, p?.lon])).map(p => p.map(num)).filter(([a, o]) => a !== null && o !== null && Math.abs(a) <= 85 && Math.abs(o) <= 180); if (P.length < 3) throw {dit: T('Pose au moins trois points dans le tableau « Ma forme » (latitude, longitude), ou clique sur l’image.')};
            const r = Float64Array.from(P.flatMap(([a, o]) => [o, a])); if (!aire2(r)) throw {dit: T('Les points de ta forme sont tous sur la même ligne : écarte-les un peu.')}; return {R: [aire2(r) > 0 ? r : retourne(r)], nom: '', sous: T('Forme dessinée à la main'), attr: '', note: ''};
        }
        if (t === 'famille') { // les départements de « Mes lieux », trous bouchés ; un morceau très éloigné n'est pas dans la découpe, et c'est dit
            const {L} = mesLieux({rows: Q.rows || []}); if (!L.length) throw {dit: T('Écris au moins un lieu dans le tableau « Mes lieux », ou prends ceux de ton arbre avec « Partir des données ».')};
            const F0 = familleDe(L, {maille: 'dep', min: 0, trous: true}), peu = F0.n <= 3, F = peu ? familleDe(L, {maille: 'dep', min: 0, trous: true, fin: true}) : F0, {pres, loin} = ranger(F, F.G[0], 'dep', ''); return {R: pres.flatMap(g => g.R), nom: T('Le pays de ma famille'), sous: '', attr: LIM, fins: peu ? F.Z.filter(z => z.base === 'fr-departements') : null, note: loin.length ? T('Trop loin pour cette découpe : {lieux}.', {lieux: loin.slice(0, 4).map(g => g.lieux[0].nom).join(', ') + (loin.length > 4 ? '…' : '')}) : ''};
        }
        if (t === 'europe') {
            const y = clamp(an || 1600, 1, 2019), L = nomsEurope(y), n = memeNom(L, nom); if (!n) throw {dit: T('« {nom} » n’est pas sur la carte de {y}. Essaie un autre nom, ou une autre année.', {nom, y}), noms: L};
            if (y < 1816) { const A = anciennes(), s = carteDe(A, y), R = garder(`a|${s}|${n}`, () => fondre(A.sur[s].get(n).flatMap(f => f.g.map(P => P.map(r => delta(r, A.q)))))); return {R: autour(R, Q.iles !== false), nom: n, sous: String(y), an: y, sur: s, attr: T('Frontières : historical-basemaps, A. Ourednik et contributeurs (GPL-3.0)'), note: s === y ? T('Avant 1816, les frontières sont approchées.') : T('Frontières approchées : carte ancienne de l’an {m}, la plus proche avant {y}.', {m: Math.max(1, s), y})}; }
            const M = modernes(), d = y * 1e4 + 701, e = M.ents.filter(x => d >= x.f && d <= x.t && M.nomA(x.gw, d) === n).map(x => ({x, a: surface(M.tours(x.g))})).sort((a, b) => b.a - a.a)[0].x;
            return {R: autour(M.tours(e.g), Q.iles !== false), nom: n, sous: String(y), an: y, attr: T('Frontières : CShapes 2.0 et CShapes-Europe (ETH Zürich, CC BY-NC-SA 4.0)'), note: ''};
        }
        const h = zoneDe(t, nom); if (!h) throw {dit: T('« {nom} » : aucun nom comme celui-là pour « {quoi} ». Vérifie comment il s’écrit.', {nom, quoi: T(DIT[t] || 'territoire')})};
        const {z, base} = h, R = t === 'dep' && !z.old ? finDep(z) : garder(`${base.id}|${z.id}|${z.name}|${z.parent || ''}`, () => fondre(z.polys)), vieux = /^fr-1789/.test(base.id);
        return {R: autour(R, Q.iles !== false), nom: z.name, sous: vieux ? T('en 1789') : '', attr: base.id === 'monde-50m' ? T('Contours : Natural Earth (domaine public)') : vieux ? T('Contours : Atlas d’Ancien Régime (CC BY-SA 4.0), IGN') : LIM, note: vieux ? T('Limites de 1789 approchées, d’après les communes d’aujourd’hui.') : ''};
    }
    /** les noms possibles pour cette sorte de territoire (proposés sous « Son nom ») */
    function nomsDe(Q) {
        const t = Q.t, tri = L => [...new Set(L)].sort((a, b) => a.localeCompare(b, 'fr')); if (t === 'europe') return tri(nomsEurope(clamp(Math.round(Number(Q.an) || 1600), 1, 2019))); if (!FONDS[t] || t === 'com') return [];
        const dv = DEVANT[t]; return tri(ensemble(...FONDS[t].map(id => () => carte(id))).flatMap(b => b.zones.filter(z => !z.old).map(z => (dv ? z.name.replace(/^\S+ (de la |de |du |des |d’|d')/, '') : z.name))));
    }
    /** les mêmes, tout de suite : [] tant que le fond n'est pas chargé */
    const noms = Q => { try { return nomsDe(Q); } catch (e) { return []; } };

    /* ═════════ La carte : une projection à surfaces justes, centrée sur le territoire ═════════ */
    /** {p(lon, lat) → [x, y], inv(x, y) → [lon, lat], k (points par km)} : la boîte B (ou la forme R) tient dans la place libre [x0, y0, x1, y1] */
    function plan(R, [x0, y0, x1, y1]) {
        const M = morceaux(R), gros = M[0]?.b || boites2(R), l0 = (gros[0] + gros[2]) / 2, f0 = clamp((gros[1] + gros[3]) / 2, -80, 80), s0 = Math.sin(f0 * RAD), c0 = Math.cos(f0 * RAD), KM = 6371.0088;
        const f = (lo, la) => { let d = lo - l0; d = ((d + 540) % 360 + 360) % 360 - 180; const a = la * RAD, s = Math.sin(a), c = Math.cos(a), cd = Math.cos(d * RAD), k = Math.sqrt(2 / Math.max(1e-6, 1 + s0 * s + c0 * c * cd)); return [KM * k * c * Math.sin(d * RAD), -KM * k * (c0 * s - s0 * c * cd)]; };
        let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; R.forEach(r => { for (let i = 0; i < r.length; i += 2) { const [x, y] = f(r[i], r[i + 1]); if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } });
        const k = Math.min((x1 - x0) / Math.max(.2, c - a), (y1 - y0) / Math.max(.2, d - b)), ox = (x0 + x1) / 2 - (a + c) / 2 * k, oy = (y0 + y1) / 2 - (b + d) / 2 * k;
        const inv = (X, Y) => { const x = (X - ox) / k, y = -(Y - oy) / k, r = hyp(x, y); if (r < 1e-9) return [l0, f0]; if (r > 2 * KM) return [NaN, NaN]; const g = 2 * Math.asin(r / 2 / KM), sg = Math.sin(g), cg = Math.cos(g), la = Math.asin(clamp(cg * s0 + y * sg * c0 / r, -1, 1)) / RAD; let lo = l0 + Math.atan2(x * sg, r * c0 * cg - y * s0 * sg) / RAD; lo = ((lo + 540) % 360 + 360) % 360 - 180; return [lo, la]; };
        return {k, inv, p: (lo, la) => { const [x, y] = f(lo, la); return [x * k + ox, y * k + oy]; }};
    }
    /** la même, vue par la « Prise de vue » du diagramme (zoom, rotation, inclinaison) : tout se dessine dans l'image finale, qui reste nette */
    function vise(spec, W, H, R, place) { const g = plan(R, place), c = D.cam(spec, W, H); return c.neutre ? g : {k: g.k * c.k, p: (lo, la) => c.p(...g.p(lo, la)), inv: (x, y) => g.inv(...c.inv(x, y))}; }
    /** la place libre : sous le titre, au-dessus de la source, avec une marge (en part de la largeur) */
    const place = (S, m) => { const e = Math.min(S.W, S.H - S.t - S.b) * m; return [e, S.t + e, S.W - e, S.H - S.b - e]; };
    /** le tracé d'une forme dans l'image, en nombres courts (chaque point écrit par rapport au précédent) */
    function trace(R, p = null, tol = .35, min = 1.2) {
        let out = ''; for (const r of R) {
            let d = '', n = 0, lx = 0, ly = 0, a = Infinity, b = Infinity, c = -Infinity, e = -Infinity; for (let i = 0; i < r.length; i += 2) { const P = p ? p(r[i], r[i + 1]) : [r[i], r[i + 1]], x = Math.round(P[0] * 10), y = Math.round(P[1] * 10); if (x !== x || y !== y) continue; if (n && Math.abs(x - lx) + Math.abs(y - ly) < tol * 10) continue; const ux = n ? x - lx : x, uy = n ? y - ly : y, t = v => String(v / 10).replace(/^(-?)0\./, '$1.'), sy = t(uy); d += (n ? (n === 1 ? 'l' : ux < 0 ? '' : ' ') : 'M') + t(ux) + (sy[0] === '-' ? '' : ' ') + sy; lx = x; ly = y; n++; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > e) e = y; }
            if (n > 2 && Math.max(c - a, e - b) >= min * 10) out += d + 'Z';
        } return out;
    }
    const enPx = (R, p) => R.map(r => { const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { const [x, y] = p(r[i], r[i + 1]); o[i] = x; o[i + 1] = y; } return o; });
    /** une lueur tout autour d'une forme, dehors seulement : quelques traits larges, de plus en plus serrés ; d : le tracé exact, L : la forme en points d'image */
    function lueur(id, d, L, W, H, {r = 24, c = '#6e96ff', f = 1, dedans = false} = {}) {
        if (!(r > .5)) return ''; const n = r < 8 ? 6 : r < 20 ? 11 : 16, dd = trace(L.map(x => allege(x, clamp(r * .05, .6, 3))), null, clamp(r * .06, .6, 3)), prof = u => (1 - u) ** 2.4 * .9 * f; let s = '', av = 0;
        for (let i = n; i > 0; i--) { const v = clamp(prof((i - .5) / n), 0, .97), a = 1 - (1 - v) / (1 - av); av = v; if (a > .004) s += `<path d="${dd}" fill="none" stroke="${c}" stroke-width="${q(2 * r * i / n)}" stroke-opacity="${Math.round(a * 1000) / 1000}" stroke-linejoin="round"/>`; }
        return `<defs><clipPath id="${id}"><path d="${dedans ? d : `M-60-60H${W + 60}V${H + 60}H-60Z${d}`}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#${id})">${s}</g>`;
    }
    /** l'image de la Terre dans cette carte : la fine si elle est déjà rangée dans le diagramme, sinon celle de l'app ; l'image manque encore : on attend */
    function terre(spec, genre, pr, W, H, o) { const B = E.vue(pr, W, H), k = E.cherche(spec, genre, B), r = k ? E.posePhoto(spec, k, pr, W, H, o) : E.pose(spec, genre, pr, W, H, o); if (r.attend) throw {attend: r.quand, dit: T('Chargement de l’image…')}; return r.svg; }

    /* ═════════ Les textes ═════════ */
    /** coupe une phrase en lignes qui tiennent dans la largeur */
    function lignes(s, w, z, max = 6) { const out = []; let cur = ''; // un signe double ne commence pas une ligne, un petit mot ne se sépare pas de son nombre
        for (const m of String(s).trim().replace(/ ([;:?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(^| )(\p{L}{1,2}) (?=\d)/gu, '$1$2\u00a0').split(/[ \t\r\n]+/).filter(Boolean)) { const t = cur ? cur + ' ' + m : m; if (cur && D.largeur(t, z) * 1.06 > w) { out.push(cur); cur = m; } else cur = t; } if (cur) out.push(cur); return out.slice(0, max).map(l => { let x = l; while (x.length > 3 && D.largeur(x, z) * 1.06 > w) x = x.slice(0, -2).trimEnd() + '…'; return x; }); }
    /** un message au milieu, quand il manque quelque chose : jamais un dessin vide */
    function message(spec, W, S, dit, o = {}) { const z = clamp(W / 46, 11, 20), L = lignes(dit, W * .8, z, 8), y = S.t + (S.H - S.t - S.b) / 2 - (L.length - 1) * z * .7, c = V.ink(spec); return {h: S.H, legend: [], desc: dit, svg: pc('fond', T('Le fond'), `<rect width="${W}" height="${S.H}" fill="${o.fond || (c === '#ffffff' ? '#0b101c' : '#eef2f6')}"/>`) + pc('message', T('Le message'), L.map((l, i) => D.mot(W / 2, y + i * z * 1.4, l, {s: z, c, halo: '', w: 600})).join(''))}; }
    /** un dessin qui attend ce qui lui manque, et qui dit simplement ce qui ne va pas */
    const dessiner = f => (spec, W, fs) => { const S = V.size(spec, W); try { return f(spec, W, fs, S); } catch (e) { if (e?.attend) return Tard.attendre(spec, W, S.H, e.attend, e.dit || T('Chargement des frontières…')); if (e?.dit) return message(spec, W, S, e.dit); throw e; } };
    /** la même chose pour un plan à plat (V.plan) : le message est écrit sur le plateau blanc */
    const dessinerPlat = f => (spec, W, fs) => { try { return f(spec, W, fs); } catch (e) { const S = e?.attend || e?.dit ? PL.scene(spec, W, fs, {ratio: 1.12, mini: .82}) : null; if (e?.attend) return Tard.attendre(spec, W, S.H, e.attend, e.dit || T('Chargement des frontières…')); if (e?.dit) return PL.vide(S, e.dit); throw e; } };
    /** des noms posés sans se toucher, les plus importants d'abord ; ceux qui n'ont pas la place ne sont pas écrits ; pris : les places déjà occupées */
    function poserNoms(L, {W, H, t = 0, b = 0, pris = []}) {
        const P = pris.slice(), out = []; L.slice().sort((a, c) => c.poids - a.poids || (a.cle < c.cle ? -1 : 1)).forEach(o => {
            const w = D.largeur(o.nom, o.s) * 1.08 + 4, h = o.s * 1.2, e = o.r + o.s * .34, g = e * .72; const C = [[o.x + e, o.y, 'start'], [o.x - e, o.y, 'end'], [o.x, o.y - o.r - h * .62, 'middle'], [o.x, o.y + o.r + h * .62, 'middle'], [o.x + g, o.y - g - h * .3, 'start'], [o.x + g, o.y + g + h * .3, 'start'], [o.x - g, o.y - g - h * .3, 'end'], [o.x - g, o.y + g + h * .3, 'end']];
            for (const [x, y, a] of C) { const x0 = a === 'start' ? x : a === 'end' ? x - w : x - w / 2, B = [x0, y - h / 2, x0 + w, y + h / 2]; if (B[0] < 5 || B[2] > W - 5 || B[1] < t + 3 || B[3] > H - b - 3 || P.some(z => z.de !== o.cle && B[0] < z[2] && B[2] > z[0] && B[1] < z[3] && B[3] > z[1])) continue; P.push(B); out.push({...o, X: x, Y: y, a, B}); return; }
        }); return out;
    }
    /** un point est-il à moins de e points d'image du bord ? (C : les bords rangés par cases ; un lieu de la frontière tombe parfois juste dehors, les tracés sont simplifiés) */
    function presDu(C, x, y, e) { const p = C.pas; for (let a = Math.floor((x - e) / p); a <= Math.floor((x + e) / p); a++) for (let b = Math.floor((y - e) / p); b <= Math.floor((y + e) / p); b++) { const l = C.M.get((a + 5000) * 1e4 + b + 5000); if (l) for (let i = 0; i < l.length; i += 2) { const r = C.R[l[i]], j = l[i + 1], z = (j + 2) % r.length, dx = r[z] - r[j], dy = r[z + 1] - r[j + 1], t = clamp(((x - r[j]) * dx + (y - r[j + 1]) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1); if (hyp(r[j] + dx * t - x, r[j + 1] + dy * t - y) < e) return true; } } return false; }
    const cote = (x, y, r, cle) => Object.assign([x - r, y - r, x + r, y + r], {de: cle});

    /* ═════════ Mes lieux ═════════ */
    /** les centres des communes, par nom : cherche(« Ussel (19) ») → [lat, lon] ; un nom porté par plusieurs communes sans département : rien (on le dit) */
    const communes = () => fichier(LISTE, J => { const M = new Map(); Object.entries(J.c).forEach(([k, [n, la, lo]]) => { const f = fold(n); let l = M.get(f); if (!l) M.set(f, l = []); l.push([k, la, lo]); }); return {M, c: J.c}; });
    function centreDe(nom) {
        const s = String(nom || '').trim(), m = s.match(/^(.*?)\s*(?:\(([^()]+)\)|,\s*(.+))$/), n = fold(m ? m[1] : s), ind = m ? fold(m[2] || m[3]) : ''; if (!n) return null; const C = communes(); let L = C.M.get(n) || C.M.get(n.replace(/^(saint|sainte) /, x => (x[5] === 'e' ? 'ste ' : 'st '))) || C.M.get(n.replace(/^st /, 'saint ').replace(/^ste /, 'sainte ')) || [];
        if (L.length > 1 && ind) { const num2 = (ind.match(/^\d[\dab]/) || [])[0], dep = num2 ? num2.toUpperCase() : GC.matchZone(carte('fr-departements'), ind)?.id; if (dep) L = L.filter(x => x[0].startsWith(dep)); }
        return L.length === 1 ? [L[0][1], L[0][2]] : null;
    }
    /** les lignes du tableau « Mes lieux », réunies par lieu : {nom, cle, lat, lon, n, br, de, a} ; perdus : ceux qu'on ne sait pas placer */
    function mesLieux(spec) {
        const M = new Map(), perdus = []; let w = null;
        (Array.isArray(spec.rows) ? spec.rows : []).slice(0, 2000).forEach(r => { const nom = String(r?.lieu ?? '').trim().slice(0, 80); if (!nom) return; let lat = num(r.lat), lon = num(r.lon); if (lat === null || lon === null || Math.abs(lat) > 85 || Math.abs(lon) > 180) { try { [lat, lon] = centreDe(nom) || [null, null]; } catch (e) { if (!e?.attend) throw e; w = e; return; } if (lat === null) { if (!perdus.includes(nom)) perdus.push(nom); return; } }
            const cle = Tard.keyOf(nom), n = Math.max(0, num(r.n) ?? 1), p = Math.max(0, Math.round(num(r.p) ?? 0)), an = num(String(r.de ?? '').match(/-?\d{1,4}/)?.[0]), fin = num(String(r.a ?? '').match(/-?\d{1,4}/)?.[0]), br = String(r.br ?? '').trim().slice(0, 40), h = M.get(cle);
            if (h) { h.n += n; h.p += p; if (an !== null && (h.de === null || an < h.de)) h.de = an; if (fin !== null && (h.a === null || fin > h.a)) h.a = fin; if (br && n > h.max) { h.br = br; h.max = n; } } else M.set(cle, {nom, cle, lat, lon, n, p, max: n, br, de: an, a: fin}); });
        if (w) throw w; // sur l'image, un nom court : « Ussel (Corrèze) » → « Ussel » (sauf si deux lieux s'appellent pareil)
        const L = [...M.values()], court = n => n.replace(/\s*\([^()]*\)\s*$/, '').split(',')[0].trim() || n, F = new Map(); L.forEach(o => { const c = fold(court(o.nom)); F.set(c, (F.get(c) || 0) + 1); }); L.forEach(o => { if (F.get(fold(court(o.nom))) === 1) o.nom = court(o.nom); });
        return {L, perdus};
    }
    /** « Partir des données » a gardé les lieux les plus cités seulement : on le dit sur l'image */
    const surTous = spec => { const n = (spec.rows || []).length, t = Number(spec.o?.sur); return t > n && n > 0 ? {k: 'note', keep: true, text: T('Les {n} lieux les plus cités, sur {total}.', {n: nb(n), total: nb(t)})} : null; };
    /** les couleurs des branches, dans l'ordre alphabétique (elles ne changent pas si le tableau est rangé autrement) */
    const TEINTES = ['#ffc43c', '#ff6b6b', '#59c3ff', '#7ddc6f', '#d58bff', '#ff9e4a', '#4fe0c4', '#f59ac8', '#c9d15a', '#a9b7ff'];
    function branches(spec, L, base = TEINTES) { const P = Array.isArray(spec.o?.colors) && spec.o.colors.some(c => HEX.test(c)) ? spec.o.colors.filter(c => HEX.test(c)) : spec.o?.palette && ext.diagramRender.PALETTES[spec.o.palette] || base, N = [...new Set(L.map(o => o.br).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')); return new Map(N.map((b, i) => [b, P[i % P.length]])); }
    /** la marque d'un lieu : rond, étoile, losange ou cœur */
    function marque(f, x, y, r, c, bord = '#1b1405') {
        const at = `fill="${c}" stroke="${bord}" stroke-width="${q(Math.max(.6, r * .16))}" stroke-linejoin="round"`, X = v => q(x + v * r), Y = v => q(y + v * r);
        if (f === 'etoile') return `<path d="${D.poly(Array.from({length: 10}, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, k = r * (i % 2 ? .56 : 1.4); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }))}" ${at}/>`;
        if (f === 'losange') return `<path d="M${X(0)} ${Y(-1.35)}L${X(1.35)} ${Y(0)}L${X(0)} ${Y(1.35)}L${X(-1.35)} ${Y(0)}Z" ${at}/>`;
        if (f === 'coeur') return `<path d="M${X(0)} ${Y(1.3)}C${X(-2.1)} ${Y(-.2)} ${X(-.8)} ${Y(-1.7)} ${X(0)} ${Y(-.5)}C${X(.8)} ${Y(-1.7)} ${X(2.1)} ${Y(-.2)} ${X(0)} ${Y(1.3)}Z" ${at}/>`;
        return `<circle cx="${q(x)}" cy="${q(y)}" r="${q(r)}" ${at}/>`;
    }
    const pied = (...l) => l.filter(x => x && x.text);
    /** là où sont le titre et la source : mes textes s'alignent dessus */
    const titreA = (spec, W) => (spec.o?.titleAlign === 'left' ? [16, 'start'] : spec.o?.titleAlign === 'right' ? [W - 16, 'end'] : [W / 2, 'middle']), BORD = 16;

    /* ═════════ 1. Un pays d'autrefois, la nuit d'aujourd'hui ═════════ */
    const DEPART = 1766, CETTE = () => new Date().getFullYear();
    const qui = (o, spec, an) => ({t: o.terr, nom: o.nom, an, forme: spec.forme, rows: spec.rows, iles: o.iles !== false});
    /** trois chiffres qui comptent : les tracés sont simplifiés, un nombre au km² près mentirait */
    const rond3 = v => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 2); return Math.round(v / p) * p; };
    /** la vie d'un pays d'Europe, de carte en carte : [[année, nom cette année-là, surface en km² ou 0], …] */
    function vie(nom0) {
        return garder('vie|' + noyau(nom0), () => {
            const [A, M] = ensemble(anciennes, modernes), n0 = noyau(nom0), out = [], voir = y => { const n = strict(nomsEurope(y), nom0); out.push([y, n, n ? surface(pays({t: 'europe', nom: n, an: y}).R) : 0]); };
            A.ans.forEach(s => voir(Math.max(1, s))); const E2 = M.ents.filter(e => [e.f, Math.min(e.t, 20191231)].some(d => noyau(M.nomA(e.gw, d)) === n0));
            [...new Set([1816, ...E2.flatMap(e => [e.f, e.t]).flatMap(d => [Math.floor(d / 1e4), Math.floor(d / 1e4) + 1])])].filter(y => y >= 1816 && y <= 2019).sort((a, b) => a - b).forEach(voir); return out;
        });
    }
    /** les changements d'un territoire : [[année, phrase], …] ; pour la France, ceux de heritage-frontieres.js ; pour un pays d'Europe, ceux que dit sa surface */
    function changements(o) {
        if (o.terr === 'france') return FR.EVENTS.map(([y, s]) => [y, T('{y} : {phrase}.', {y, phrase: T(s)})]); if (o.terr !== 'europe') return [];
        const nom = String(o.nom || '').trim() || EXEMPLE.europe; return garder('chg|' + noyau(nom), () => { let av = 0; const out = []; vie(nom).forEach(([y, n, a]) => { const v = {y, nom: n || nom, a: nb(rond3(av)), b: nb(rond3(a))}; if (!a) { if (av) out.push([y, T('{y} : {nom} n’est plus sur la carte.', v)]); } else if (!av) out.push([y, T('{y} : {nom}, {b} km².', v)]); else if (Math.abs(a - av) / av > .015) out.push([y, a > av ? T('{y} : le pays s’agrandit, de {a} à {b} km².', v) : T('{y} : le pays rétrécit, de {a} à {b} km².', v)]); av = a; }); return out; });
    }
    /** les années qu'on peut faire défiler : [de, à] ; un territoire sans année : celles de mes lieux */
    function annees(spec) {
        const o = V.vals(spec); if (spec.kind === 'vhfamille') { const Y = (spec.rows || []).flatMap(r => [r?.de, r?.a]).map(x => num(String(x ?? '').match(/\d{3,4}/)?.[0])).filter(y => y !== null); return Y.length ? [Math.min(...Y), Math.max(Math.max(...Y), Math.min(...Y) + 10)] : null; }
        if (o.terr === 'france') return [DEPART, CETTE()];
        if (o.terr === 'europe') { try { const L = vie(String(o.nom || '').trim() || EXEMPLE.europe).map((x, i, a) => [x[0], a[i + 1] ? a[i + 1][0] - 1 : 2019, x[2]]).filter(x => x[2]); if (L.length) return [L[0][0], Math.max(L[0][0] + 1, L[L.length - 1][1])]; } catch (e) { if (!e?.attend) throw e; } return [1, 2019]; }
        const Y = (spec.rows || []).map(r => num(String(r?.de ?? '').match(/\d{3,4}/)?.[0])).filter(y => y !== null); if (!Y.length) return null; const a = Math.min(...Y); return [a - 1, Math.max(Math.max(...Y) + 5, a + 10)];
    }
    /** l'arrêt sur une date importante : pendant quelques années, le film reste sur elle (rien d'autre ne change entre deux dates) */
    function tenir(o, an) { const n = Number(o.arret ?? 2); if (!(n > 0) || !['france', 'europe'].includes(o.terr)) return an; let C = []; try { C = changements(o); } catch (e) { if (!e?.attend) throw e; } const c = C.filter(([y]) => y <= an).pop(); return c && an - c[0] <= n ? c[0] : an; }
    /** l'image du film à cette année : __year, l'année montrée (elle s'arrête sur les dates) ; __film, la vraie : un lieu qui commence pendant l'arrêt apparaît à son heure */
    const aLAnnee = (spec, an) => ({...spec, o: {...spec.o, __year: tenir(V.vals(spec), Math.round(an)), __film: Math.round(an)}});
    const entre = (spec, [a, b]) => { const t = spec.o?.time || {}, f = num(t.from), g = num(t.to); return [f === null ? a : clamp(f, a, b), g === null ? b : clamp(g, a, b)]; };

    /* ─── À plat : un plateau blanc, le pays en noir, une trame de petits carrés ───
     * L'image de la NASA livrée avec l'app est lue une seule fois : sa clarté, rangée par cases, donne la taille des carrés, comme dans une demi-teinte d'imprimeur. */
    const JAUNE = '#f2c230', LAMPES = {naturelle: JAUNE, glace: PL.BLANC, braise: PL.BRANCHES[5]}, TAILLES = [.3, .46, .62, .8], PALIERS = {'': [.13, .25, .42, .62], peu: [.22, .33, .47, .65], non: [.42, .5, .6, .74]};
    const merc = la => { const s = Math.sin(clamp(la, -85, 85) * RAD); return .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
    /** la clarté de la nuit dans cette vue : {M (0 à 255 par point de l'image), iw, ih, k, ox, oy} ; null si l'appareil n'a pas de toile de dessin */
    function clartes(pr, w, h) {
        if (!E.canvasOk()) return null; const B = E.vue(pr, w, h), [z0, x0, y0, nx, ny] = E.IMAGES['nuit-europe'], n = 2 ** z0, X = lo => (lo + 180) / 360 * n, nom = X(B[0]) >= x0 && X(B[2]) <= x0 + nx && merc(B[3]) * n >= y0 && merc(B[1]) * n <= y0 + ny ? 'nuit-europe' : 'nuit-monde';
        return attendre('clartes|' + nom, async () => {
            const src = `assets/data/vue-terre/${nom}.webp`, im = await (E.moteur ? E.moteur.image(src) : new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; })), iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, b = 256, c = E.moteur ? E.moteur.toile(iw, b) : Object.assign(document.createElement('canvas'), {width: iw, height: b}), g = c.getContext('2d', {willReadFrequently: true}), M = new Uint8Array(iw * ih), [z, x1, y1, n1] = E.IMAGES[nom], sc = iw / (n1 * 256);
            // par bandes, pour ne pas remplir la mémoire d'un téléphone ; le sol bleuté est retiré : il ne reste que ce qui est allumé
            for (let y = 0; y < ih; y += b) { const l = Math.min(b, ih - y); g.drawImage(im, 0, -y, iw, ih); const d = g.getImageData(0, 0, iw, l).data; for (let i = 0, o = y * iw; i < iw * l; i++) { const r = d[4 * i], v = d[4 * i + 1], u = d[4 * i + 2]; M[o + i] = clamp((r * .5 + v * .4 + u * .1 - 26 - Math.max(0, u - (r + v) / 2) * 1.2) / 174, 0, 1) * 255; } }
            return {M, iw, ih, k: 2 ** z * 256 * sc, ox: x1 * 256 * sc, oy: y1 * 256 * sc};
        });
    }
    /** deux cartes au même cadre ont le même signe : la trame et les voisins ne sont calculés qu'une fois pour tout un film */
    const signe = (pr, w, h) => [[0, 0], [w, 0], [w / 2, h], [w / 3, h / 4]].map(([x, y]) => pr.inv(x, y).map(v => Math.round(v * 1e4)).join()).join(';') + '|' + Math.round(w) + 'x' + Math.round(h);
    /** la grille : la clarté de chaque case (0 à 1), {nx, ny, v, pas, gros : la taille d'un point de l'image, en cases} ; une image agrandie est lue entre ses points */
    function grilleNuit(pr, w, h, pas) {
        const C = clartes(pr, w, h); if (!C) return null; return garder(`trame|${signe(pr, w, h)}|${pas}`, () => {
            const nx = Math.ceil(w / pas), ny = Math.ceil(h / pas), v = new Float32Array(nx * ny), LX = new Float64Array((nx + 1) * (ny + 1)), LY = new Float64Array(LX.length), at = (X, Y) => (X < 0 || Y < 0 || X >= C.iw || Y >= C.ih ? 0 : C.M[Y * C.iw + X] / 255); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const [lo, la] = pr.inv(i * pas, j * pas); LX[j * (nx + 1) + i] = ((lo + 180) / 360) * C.k - C.ox; LY[j * (nx + 1) + i] = merc(la) * C.k - C.oy; }
            const m = (ny >> 1) * (nx + 1) + (nx >> 1), gros = 1 / Math.max(1e-6, Math.abs(LX[m + 1] - LX[m])); // la taille d'un point de l'image, en cases
            for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1, n = clamp(Math.round(Math.abs(LX[b] - LX[a]) / 1.15), 2, 9); let s = 0, max = 0;
                for (let g = .5 / n; g < 1; g += 1 / n) for (let f = .5 / n; f < 1; f += 1 / n) { const X = (LX[a] * (1 - f) + LX[b] * f) * (1 - g) + (LX[c] * (1 - f) + LX[d] * f) * g, Y = (LY[a] * (1 - f) + LY[b] * f) * (1 - g) + (LY[c] * (1 - f) + LY[d] * f) * g; let z; if (gros < .6) z = at(Math.floor(X), Math.floor(Y)); else { const x = Math.floor(X - .5), y = Math.floor(Y - .5), p = X - .5 - x, r = Y - .5 - y; z = (at(x, y) * (1 - p) + at(x + 1, y) * p) * (1 - r) + (at(x, y + 1) * (1 - p) + at(x + 1, y + 1) * p) * r; } s += z; if (z > max) max = z; }
                v[j * nx + i] = s / n / n * .72 + max * .28; }
            return {nx, ny, v, pas, gros}; });
    }
    /** les carrés d'une taille : un seul tracé ; chaque carré est un trait sans longueur à bout carré */
    const carres = (L, s, c) => { if (!L.length) return ''; let d = '', x = 0, y = 0; L.forEach(([a, b], i) => { d += i && b === y ? `m${q(a - x)} 0h0` : `M${q(a)} ${q(b)}h0`; x = a; y = b; }); return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(s)}" stroke-linecap="square"/>`; };

    const PRES = .95; // à partir de ce grossissement (points par km), les départements sont dessinés autour
    /** un tour coupé au cadre [x0, y0, x1, y1], côté par côté : rien n'est écrit pour ce qui ne se voit pas */
    function borne(r, x0, y0, x1, y1) {
        for (const [c, lim, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const out = []; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const a = (r[j + c] - lim) * s, b = (r[i + c] - lim) * s; if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); out.push(r[j] + (r[i] - r[j]) * t, r[j + 1] + (r[i + 1] - r[j + 1]) * t); } if (b >= 0) out.push(r[i], r[i + 1]); } r = out; if (r.length < 6) return null; }
        return Float64Array.from(r);
    }
    /** la même chose, seulement pour un tour qui dépasse du plateau */
    const auPlateau = (r, w, h) => { const b = boite(r); return b[0] < 0 || b[1] < 0 || b[2] > w || b[3] > h ? borne(r, 0, 0, w, h) : r; };
    /** une ligne ouverte coupée au plateau : [[x, y], …] → ses morceaux visibles */
    function borneLigne(P, w, h) {
        const out = []; let L = null; for (let i = 1; i < P.length; i++) { const [x, y] = P[i - 1], dx = P[i][0] - x, dy = P[i][1] - y; let a = 0, b = 1, ok = true; for (const [p, q1] of [[-dx, x], [dx, w - x], [-dy, y], [dy, h - y]]) { if (!p) { if (q1 < 0) ok = false; } else if (p < 0) a = Math.max(a, q1 / p); else b = Math.min(b, q1 / p); } if (!ok || a > b) { L = null; continue; } if (!L || a > 0) out.push(L = [[x + dx * a, y + dy * a]]); L.push([x + dx * b, y + dy * b]); if (b < 1) L = null; }
        return out;
    }
    const FRANCE = ['france', 'auj', 'famille', 'region', 'dep', 'com', 'prov', 'gen', 'dio', 'bai'];
    /** les pays d'aujourd'hui autour, en aplat gris ; vu de près, les limites des départements en plus ; sauf ceux que le pays recouvre en entier.
     *  La France d'aujourd'hui vient du même tracé que nos territoires : les côtes tombent juste, et la Savoie de 1815 est un pays voisin, pas la mer */
    function voisins(S, pr, G, o) {
        const {w, h} = S, B = E.vue(pr, w, h), vu = b => b[0] < B[2] && b[2] > B[0] && b[1] < B[3] && b[3] > B[1], pres = pr.k > PRES, ign = pres || FRANCE.includes(o.terr), M = carte('monde-50m'), DZ = ign ? carte('fr-departements').zones.filter(z => !z.outre) : [], fin = Math.max(.8, S.fin * .55), trait = `stroke="${S.grey}" stroke-width="${q2(fin)}" stroke-linejoin="miter"`;
        const cache = z => { if (ign && /^france$/i.test(z.name)) return true; const P = z.polys.map(p => p[0]).sort((a, b) => b.length - a.length)[0], n = P.length / 2, s = Math.max(1, Math.floor(n / 14)); let t = 0, m = 0; for (let i = 0; i < n; i += s) { t++; if (dans(G.R, P[2 * i], P[2 * i + 1])) m++; } return m > t * .7 || (m > t * .4 && z.label && dans(G.R, z.label[0], z.label[1])); };
        const aplat = R => { const d = trace(enPx(R.filter(r => vu(boite(r))), pr.p).map(r => auPlateau(r, w, h)).filter(Boolean).map(r => allege(r, 1)), null, .5, 5); return d ? `<path d="${d}" fill="${S.soft}" ${trait} fill-rule="evenodd"/>` : ''; };
        let s = aplat(M.zones.filter(z => vu(z.bbox) && !cache(z)).flatMap(z => z.polys.flatMap(p => p.map(r => Float64Array.from(r))))); if (DZ.some(z => vu(z.bbox) && z.label && !dans(G.R, z.label[0], z.label[1]))) s += aplat(france(2016));
        if (pres) { let d = ''; garder('limites', () => limites(DZ)).filter(r => vu(boite(r))).forEach(r => { const P = []; for (let i = 0; i < r.length; i += 2) { const p = pr.p(r[i], r[i + 1]); if (!P.length || hyp(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 2 || i === r.length - 2) P.push(p); } if (P.length > 1) borneLigne(P, w, h).forEach(m => { d += D.poly(m, false); }); }); if (d) s += `<path d="${d}" fill="none" ${trait}/>`; }
        return s;
    }

    /** la marque d'un lieu, à plat : une couleur, un liseré blanc, un bord noir ; elle se lit sur le noir comme sur le blanc */
    function repere(f, x, y, r, c, S) {
        const P = {losange: [[0, -1.35], [1.35, 0], [0, 1.35], [-1.35, 0]], etoile: Array.from({length: 10}, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? .62 : 1.5; return [Math.cos(a) * k, Math.sin(a) * k]; })}[f], d = P ? D.poly(P.map(([a, b]) => [x + a * r, y + b * r])) : f === 'coeur' ? `M${q(x)} ${q(y + 1.3 * r)}C${q(x - 2.1 * r)} ${q(y - .2 * r)} ${q(x - .8 * r)} ${q(y - 1.7 * r)} ${q(x)} ${q(y - .5 * r)}C${q(x + .8 * r)} ${q(y - 1.7 * r)} ${q(x + 2.1 * r)} ${q(y - .2 * r)} ${q(x)} ${q(y + 1.3 * r)}Z` : f === 'rond' ? PL.dRond(x, y, r) : PL.dRect(x - r, y - r, 2 * r, 2 * r), e = Math.max(1.1, r * .3);
        return `<path d="${d}" fill="${PL.NOIR}" stroke="${PL.NOIR}" stroke-width="${q2(e * 3.4)}" stroke-linejoin="miter"/><path d="${d}" fill="${c}" stroke="${PL.BLANC}" stroke-width="${q2(e * 1.7)}" stroke-linejoin="miter" paint-order="stroke"/>`;
    }
    /** les étiquettes des lieux, les plus cités d'abord, là où elles ne cachent ni un repère ni une autre étiquette */
    function etiqueter(S, L, P) {
        return L.map(l => { const z = l.s, [lw, lh] = PL.mesure([l.nom], z), W1 = lw + z, H1 = lh + z * .48, e = l.r * 1.45 + 4.6, X = l.x, Y = l.y; let out = null;
            for (const [x, y] of [[X + e + W1 / 2, Y], [X - e - W1 / 2, Y], [X, Y - e - H1 / 2], [X, Y + e + H1 / 2], [X + e + W1 / 2, Y - H1 * .8], [X + e + W1 / 2, Y + H1 * .8], [X - e - W1 / 2, Y - H1 * .8], [X - e - W1 / 2, Y + H1 * .8]]) if (P.libre(x, y, W1, H1)) { P.prend(x, y, W1, H1); out = pc(`nom:${l.cle}`, l.nom, PL.etiquette(S, x, y, [l.nom], {s: z}).svg); break; } return out; }).filter(Boolean).join('');
    }

    /** l'allure de l'image, d'après celle du territoire : largeur / hauteur */
    const allure = R => { const P = plan(R, [0, 0, 1000, 1000]), b = boites2(enPx(R, P.p)), r = (b[2] - b[0]) / Math.max(1, b[3] - b[1]); return r < .66 ? .84 : r > 1.7 ? 1.45 : 1.12; };
    const vhpays = dessinerPlat((spec, W, fs) => {
        const o = V.vals(spec), photo = o.dessin === 'photo', film = Number.isFinite(spec.o?.__year), dates = o.terr === 'france' || o.terr === 'europe', ici = film ? tenir(o, Math.round(spec.o.__year)) : o.terr === 'europe' ? Math.round(o.anE || 1600) : o.an;
        if (o.terr === 'main' && o.poser) return poserPlat(spec, PL.scene(spec, W, fs, {ratio: 1.12, mini: .82}), photo);
        const an = ici, G = pays(qui(o, spec, an)), C = dates ? changements(o) : [], id = Tard.idOf(spec, 'v');
        // le cadre : le pays seul ; quand les années défilent, tout ce qu'il a couvert (on compare), sauf si « le cadre suit le pays »
        let cadre = G.R; if (film && dates && !o.cadre) { const [a, c] = entre(spec, annees(spec)), R = garder(`cadre|${o.terr}|${o.nom}|${a}|${c}|${o.iles}`, () => [a, ...C.map(x => x[0]).filter(y => y > a && y <= c), c].flatMap(y => { try { return pays(qui(o, spec, y)).R.filter(r => r.length > 40 || aire2(r) > .01).map(r => allege(r, .03)); } catch (e) { if (e?.attend) throw e; return []; } })); if (R.length) cadre = R; }
        // l'image s'allonge avec un pays tout en hauteur ou tout en largeur ; pas quand le cadre suit le pays : le film garde sa taille
        const S = PL.scene(spec, W, fs, {ratio: film && o.cadre ? 1.12 : allure(cadre), mini: .82}), {w, h, u, mini} = S;
        // l'étiquette noire (le pays, son année) et la phrase du dernier changement
        const zt = mini ? 12.5 : clamp(21 * u * 1.18, 13, 40), zp = Math.max(9.2, zt * .72), ligne1 = G.nom || G.sous, ligne2 = G.nom ? G.sous : '', dit = o.phrase === 'non' ? null : C.filter(([y]) => y <= an).pop(), PH = dit && (o.phrase !== 'moment' || an - dit[0] <= Math.max(1, o.arret)) ? dit[1] : '';
        const larg = Math.max(w * (mini ? .5 : .35), 120), L1 = o.date ? [PL.coupe(ligne1, w * .7, zt), ...(ligne2 ? [ligne2] : [])] : [], [a1, b1] = L1.length ? PL.mesure(L1, zt) : [0, 0], l1 = a1 ? a1 + zt * 1.1 : 0, h1 = b1 ? b1 + zt * .6 : 0, l2 = Math.max(l1, larg), toutes = o.phrase === 'non' ? [] : film ? C.map(c => c[1]) : PH ? [PH] : [], nl = Math.max(0, ...toutes.map(t => lignes(t, l2 - zp * 1.3, zp, 4).length)), h2 = nl ? nl * zp * 1.28 + zp * .7 : 0, bw = Math.max(l1, nl ? l2 : 0), bh = h1 + h2;
        // la place : l'étiquette va dans un coin vide ; s'il n'y en a pas, la carte lui laisse une bande
        const e0 = Math.max(9, 16 * u), sh = S.ombre * .85 * o.halo / 26, vue1 = (t, b) => { const m = Math.min(w, h) * o.marge / 100, pr = vise(spec, w, h, cadre, [m, t + m, w - m - S.dx * sh * .5, h - b - m - S.dy * sh * .5]); return {pr, px: enPx(cadre, pr.p)}; }; let {pr, px: pc0} = vue1(0, 0), coin = null;
        if (bw) { const libre = ([x, y]) => { const a = x - 5, b = y - 5, c = x + bw + 5, d = y + bh + 5; return !pc0.some(r => { for (let i = 0; i < r.length; i += 2) if (r[i] > a && r[i] < c && r[i + 1] > b && r[i + 1] < d) return true; return false; }) && ![0, .5, 1].some(p => [0, .5, 1].some(q1 => dans(pc0, x + bw * p, y + bh * q1))); }, coins = [[e0, e0], [e0, h - e0 - bh], [w - e0 - bw, e0], [w - e0 - bw, h - e0 - bh]]; coin = coins.find(libre); if (!coin) { ({pr, px: pc0} = vue1(bh + e0 * .8, 0)); coin = coins[0]; } }
        note(spec, pr, w, h); const px = enPx(G.R, pr.p), net = px.map((r, i) => ({r: allege(r, clamp(3 * u, 1.1, 4)), trou: aire2(G.R[i]) < 0})), bout = (L, min, ox = 0, oy = 0) => trace(L.map(x => auPlateau(ox || oy ? x.r.map((v, i) => v + (i % 2 ? oy : ox)) : x.r, w, h)).filter(Boolean), null, .5, min), grand = Math.max(0, ...net.map(x => { const b = boite(x.r); return Math.max(b[2] - b[0], b[3] - b[1]); }));
        // d : tout le pays ; seuil : sous cette taille, une île reste un aplat, sans trait blanc ni ombre ; un trou (une enclave) montre ce qu'il y a dessous, jamais l'ombre
        const seuil = Math.max(26 * Math.max(.6, u), .1 * grand), d = bout(net, 5 * Math.max(.7, u)), dO = bout(net, seuil), trous = bout(net.filter(x => x.trou), 9 * Math.max(.7, u)), nuit = /^#0{6}$/.test(o.ciel) ? PL.NOIR : o.ciel, oc = o.haloC.toLowerCase() === '#1d4ed8' ? S.shade : o.haloC, bord = o.trait * u + S.trait * 1.5, lampe = o.lum === 'perso' ? o.lumC : LAMPES[o.lum], miter = 'stroke-linejoin="miter" stroke-miterlimit="1.6"';
        let s = ''; const entier = photo && o.reste === 'lumieres', image = () => terre(spec, 'nuit', pr, w, h, {teinte: o.lum === 'perso' ? o.lumC : o.lum, force: o.force, fond: o.ciel, seuil: {peu: .3, non: .75}[o.faibles] || 0, sol: .55});
        if (o.reste && !entier) s += pc('voisins', T('Les pays voisins'), voisins(S, pr, G, o));
        if (entier) s += pc('photo', T('La nuit, vue de l’espace'), image());
        else { if (sh > 0) s += pc('ombre', T('L’ombre du pays'), `<path d="${bout(net, seuil, S.dx * sh, S.dy * sh)}" fill="${oc}" stroke="${oc}" stroke-width="${q2(bord)}" ${miter} fill-rule="evenodd"/>`);
            s += pc('pays', G.nom || T('Le pays'), (trous ? `<path d="${trous}" fill="${o.reste ? S.soft : S.paper}"/>` : '') + `<path d="${d}" fill="${nuit}" stroke="${S.line}" stroke-width="${q2(bord)}" ${miter} fill-rule="evenodd"/>`); if (photo) s += pc('photo', T('La nuit, vue de l’espace'), `<defs><clipPath id="${id}p"><path d="${d}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#${id}p)">${image()}</g>`); }
        if (o.trait > 0) s += pc('contour', T('La frontière'), `<path d="${dO ? dO + trous : d}" fill="none" stroke="${o.traitC.toLowerCase() === '#ffffff' ? PL.BLANC : o.traitC}" stroke-width="${q2(Math.max(.8, o.trait * u * (entier ? 1.7 : 1)))}" ${miter}${o.pointille ? ` stroke-dasharray="${q(Math.max(3, 6 * u))} ${q(Math.max(2.4, 4.4 * u))}"` : ''}/>`);
        // mes lieux
        const notes = [o.lieux && surTous(spec)].filter(Boolean), legend = [], Pl = PL.places(S, 2); let n = 0, dessus = ''; if (coin) Pl.prend(coin[0] + bw / 2, coin[1] + bh / 2, bw, bh);
        if (o.lieux) {
            const {L: ML, perdus} = mesLieux(spec), pres = o.reste ? null : cases(px, 40), vus = ML.filter(l => !film || l.de === null || l.de <= Math.round(spec.o.__film ?? spec.o.__year)), max = Math.max(1, ...ML.map(l => l.n)), BR = o.parBr ? branches(spec, ML, PL.BRANCHES.filter(c => c !== JAUNE && c !== lampe)) : null, bleu = o.lieuC.toLowerCase() === '#055dff' ? S.blue : o.lieuC, z = mini ? 9.4 : clamp(15.5 * u * 1.1, 10, 26);
            const V1 = vus.map(l => ({...l, P: pr.p(l.lon, l.lat)})).filter(l => l.P[0] > 4 && l.P[0] < w - 4 && l.P[1] > 4 && l.P[1] < h - 4 && (!pres || dans(px, ...l.P) || presDu(pres, ...l.P, 14 * u + 4))).sort((x, y) => y.n - x.n || (x.cle < y.cle ? -1 : 1)).slice(0, 400).map(l => ({...l, x: l.P[0], y: l.P[1], r: Math.max(mini ? 2.6 : 3.2, 6.6 * u) * o.taille * (o.parNb ? .66 + .84 * Math.sqrt(l.n / max) : 1), s: z}));
            V1.forEach(l => { const c = BR ? BR.get(l.br) || S.mid : bleu, r = l.r * 1.45; dessus += pc(`lieu:${l.cle}`, l.nom, repere(o.marque, l.x, l.y, l.r, c, S)); Pl.prend(l.x, l.y, 2 * r, 2 * r); n++; }); const mots = o.noms === 'non' ? '' : etiqueter(S, o.noms === 'trois' ? V1.slice(0, 3) : V1, Pl); dessus += mots;
            if (n) { if (BR) BR.forEach((c, nomB) => { if (film || V1.some(l => l.br === nomB)) legend.push({label: nomB, color: c}); }); else if (PL.lum(bleu) < .8) legend.push({label: T('Un lieu de ma famille'), color: bleu}); }
            if (perdus.length) notes.push({k: 'warn', text: perdus.length === 1 ? T('« {lieu} » n’est pas placé : écris son département entre parenthèses, ou sa latitude et sa longitude.', {lieu: perdus[0]}) : T('{n} lieux ne sont pas placés : écris leur département entre parenthèses, ou leur latitude et leur longitude.', {n: nb(perdus.length)})});
        }
        // la trame : quatre tailles nettes ; une case trop pâle reste noire ; un carré ne mord ni sur la frontière, ni sur un repère
        const g = photo ? null : grilleNuit(pr, w, h, Math.max(5, Math.round(11 * u * (mini ? 1.35 : 1.1) * o.trame))), J = TAILLES.map(() => []), N = [];
        if (g) {
            const K = cases(px, 40), S0 = PALIERS[o.faibles], libre = (x, y, r) => !Pl.L.some(b => x + r > b[0] + 1 && x - r < b[2] - 1 && y + r > b[1] + 1 && y - r < b[3] - 1); for (let j = 0; j < g.ny; j++) { const y = (j + .5) * g.pas; for (let i = 0; i < g.nx; i++) { const v = g.v[j * g.nx + i] * o.force; if (v < S0[0]) continue; const x = (i + .5) * g.pas; let t = v < S0[1] ? 0 : v < S0[2] ? 1 : v < S0[3] ? 2 : 3; const r = t1 => g.pas * TAILLES[t1] / 2; const e = r(t) + 2; if (x < e || y < e || x > w - e || y > h - e || !libre(x, y, r(t))) continue;
                if (dans(px, x, y)) { while (t >= 0 && presDu(K, x, y, r(t) * 1.25 + bord * .25 + .6)) t--; if (t >= 0) J[t].push([x, y]); } else if (o.reste === 'lumieres' && t > 0 && !presDu(K, x, y, r(t) + bord)) N.push([x, y]); } }
            if (N.length) s += pc('voisins:lumieres', T('Les lumières des voisins'), carres(N, g.pas * TAILLES[1], S.mid)); if (J.some(L => L.length)) { if (PL.lum(lampe) < .8) legend.unshift({label: T('Une lumière d’aujourd’hui'), color: lampe}); s += pc('lumieres', T('Les lumières de la nuit'), J.map((L, t) => carres(L, g.pas * TAILLES[t], lampe)).join('')); }
        }
        // le pays et son année en noir, la phrase du changement en blanc, collée dessous
        const lw = Math.max(1.2, S.fin); if (coin && PH) { const L = lignes(PH, l2 - zp * 1.3, zp, 4), hp = L.length * zp * 1.28 + zp * .7; dessus += pc('phrase', T('La phrase du changement'), PL.bloc(S, coin[0], coin[1] + h1, l2, hp, {fill: S.fiche, lw}) + L.map((l, i) => PL.texte(S, coin[0] + zp * .65, coin[1] + h1 + zp * (.35 + .64 + i * 1.28), l, {s: zp, a: 'start', w: 600})).join('')); }
        if (coin && L1.length) dessus += pc('date', T('Le pays et son année'), PL.bloc(S, coin[0], coin[1], bw, h1, {fill: S.ink, lw: entier ? lw * 1.2 : lw, line: entier ? PL.BLANC : S.line}) + L1.map((t, i) => PL.texte(S, PH ? coin[0] + zt * .55 : coin[0] + bw / 2, coin[1] + zt * (i ? 1.94 : .88), t, {s: i ? zt * .8 : zt, a: PH ? 'start' : 'middle', c: S.paper, w: i ? 600 : 800})).join(''));
        const quoi = o.terr === 'main' ? T('une forme dessinée à la main') : G.sous ? `${G.nom}, ${G.sous.toLowerCase()}` : G.nom;
        return PL.rendu({...S, cam: {neutre: true}}, {dessin: s, dessus, legend, desc: T('Les lumières de la nuit d’aujourd’hui, découpées : {quoi}.', {quoi}) + (n ? ' ' + plural(n, 'lieu de la famille.', 'lieux de la famille.') : ''),
            foot: pied(G.note && {k: 'note', keep: true, text: G.note}, g && J.some(L => L.length) && {k: 'note', keep: true, text: T('Plus un carré est grand, plus l’endroit est éclairé aujourd’hui.') + (g.gros > 3 ? ' ' + T('D’aussi près, l’image est agrandie : les lumières sont approchées.') : '')}, o.reste && !entier && {k: 'note', keep: true, text: T('Autour, en gris : les limites d’aujourd’hui.')}, ...notes, {k: 'src', keep: true, text: [E.credit('nuit'), G.attr, o.reste && !entier ? (pr.k > PRES ? T('Autour : Natural Earth (domaine public), IGN') : T('Autour : Natural Earth (domaine public)')) : ''].filter(Boolean).join(' · ')})});
    });
    /** la carte où l'on pose les points de sa forme : un clic, un point */
    function poserPlat(spec, S, photo) {
        const {w, h, u, mini} = S, P = points(spec), pr = carteAuDoigt(spec, w, h), X = P.map(([la, lo]) => pr.p(lo, la)), z = mini ? 11 : clamp(20 * u, 12, 32), dit = P.length < 3 ? T('Clique sur l’image pour poser les points de ta forme : il en faut au moins trois.') : T('{n} points posés. Continue le tour, ou décoche « Poser les points sur l’image » pour voir la découpe.', {n: P.length}), L = lignes(dit, w * .84, z, 3), lh = L.length * z * 1.3 + z * .8, lw = Math.min(w - 20, Math.max(...L.map(l => PL.larg(l, z))) + z * 1.6);
        const fond = photo ? terre(spec, 'nuit', pr, w, h, {sol: 1}) : voisins(S, pr, {R: []}, {terr: 'main'}), r = Math.max(3, 6 * u);
        return PL.rendu({...S, cam: {neutre: true}}, {dessin: `${pc('pays', T('La carte où poser les points'), `<rect width="${q(w)}" height="${q(h)}" fill="${S.paper}"/>` + fond)}${X.length ? pc('contour', T('Ma forme'), PL.trait(X, {c: photo ? PL.BLANC : S.line, w: S.trait, ferme: X.length > 2}) + X.slice(0, 400).map(([x, y], i) => PL.bloc(S, x - r, y - r, 2 * r, 2 * r, {fill: i === X.length - 1 ? JAUNE : S.blue, lw: S.fin})).join('')) : ''}`,
            dessus: pc('date', T('Quoi faire'), PL.bloc(S, (w - lw) / 2, h - lh - 14 * u - 4, lw, lh, {fill: S.ink, lw: 0}) + L.map((l, i) => PL.texte(S, w / 2, h - lh - 14 * u - 4 + z * (.4 + .65 + i * 1.3), l, {s: z, c: S.paper, w: 700})).join('')), desc: dit, foot: pied({k: 'src', keep: true, text: photo ? E.credit('nuit') : T('Contours : Natural Earth (domaine public)')})});
    }

    /* ═════════ Les altitudes ═════════
     * L'app a l'altitude du centre de chaque commune de France (35 000 points de l'IGN) et quelques centaines de sommets : assez pour dessiner les montagnes et les
     * vallées, pas chaque colline. Quand la carte du relief est installée (avec la Météo d'autrefois), elle sert pour les territoires de moins de 450 km. */
    const altis = () => { const [A, C, S] = ensemble(() => fichier(ALTI), communes, () => fichier(SOMMETS)); return garder('altis', () => { const lon = [], lat = [], z = []; for (const k in A.c) { const v = A.c[k][2], c = C.c[k]; if (v === null || !c) continue; lon.push(c[2]); lat.push(c[1]); z.push(v); } S.rows.forEach(r => { if (r.alt > 0 && r.lon > -5.6 && r.lon < 10 && r.lat > 41 && r.lat < 51.5) { lon.push(r.lon); lat.push(r.lat); z.push(r.alt); } }); CIMES.forEach(([, a, la, lo]) => { lon.push(lo); lat.push(la); z.push(a); }); return {lon: Float64Array.from(lon), lat: Float64Array.from(lat), z: Float64Array.from(z)}; }); };
    /** des sommets connus, avec leur altitude (IGN) et leur place : [nom, mètres, latitude, longitude] */
    const CIMES = [['Mont Blanc', 4806, 45.8326, 6.8652], ['Barre des Écrins', 4102, 44.9222, 6.36], ['La Meije', 3983, 45.0047, 6.3086], ['Grande Casse', 3855, 45.4053, 6.8278], ['Mont Pelat', 3051, 44.2667, 6.7025], ['Vignemale', 3298, 42.7739, -.1472], ['Pic du Midi de Bigorre', 2876, 42.9369, .1411], ['Pic du Midi d’Ossau', 2884, 42.8431, -.4381], ['Canigou', 2784, 42.5189, 2.4566], ['Pic Carlit', 2921, 42.5697, 1.9319], ['Monte Cinto', 2706, 42.3794, 8.9458], ['Mont Ventoux', 1910, 44.1741, 5.2786],
        ['Puy de Sancy', 1886, 45.5283, 2.8142], ['Plomb du Cantal', 1855, 45.0589, 2.7617], ['Puy Mary', 1783, 45.1094, 2.6764], ['Mont Mézenc', 1753, 44.9153, 4.1856], ['Crêt de la Neige', 1720, 46.2706, 5.9397], ['Mont Lozère', 1699, 44.4258, 3.7394], ['Pierre-sur-Haute', 1634, 45.6539, 3.8086], ['Mont Aigoual', 1565, 44.1214, 3.5814], ['Puy de Dôme', 1465, 45.7725, 2.9644], ['Crêt de la Perdrix', 1432, 45.3819, 4.5786], ['Grand Ballon', 1424, 47.9011, 7.0986], ['Hohneck', 1363, 48.0378, 7.0192], ['Puy de Montoncel', 1287, 45.9358, 3.7108], ['Ballon d’Alsace', 1247, 47.8222, 6.8461], ['Pic de Nore', 1211, 43.4247, 2.4633], ['Montagne Sainte-Victoire', 1011, 43.5319, 5.6119], ['Mont Bessou', 976, 45.5742, 2.2], ['Haut-Folin', 901, 46.9947, 4.0347], ['Mont des Avaloirs', 416, 48.4578, -.1386], ['Roc’h Ruz', 385, 48.4117, -3.8908]];
    /** la grille des hauteurs du territoire, dans l'image : {v, nx, ny, pas, x0, y0, h(x, y), min, max, src} ; null si l'app ne connaît pas les altitudes ici */
    function hauteurs(R, p, cadre, pas) { const B = boites2(R), cle = 'h|' + [...B, ...p(B[0], B[1]), ...p(B[2], B[3]), ...p(B[0], B[3]), ...cadre, pas].map(v => Math.round(v * 1e3)).join(','); return garder(cle, () => { const G = grille(R, p, cadre, pas); if (G) G.cle = cle; return G; }); }
    /** la part de la forme qui est dans la France d'aujourd'hui (là où l'app connaît les altitudes) */
    function enPart(R) { const FR1 = cases(france(2016), .5), B = boites2(R), px = Math.max(B[2] - B[0], B[3] - B[1]) / 26; let n = 0, m = 0; for (let x = B[0] + px / 2; x < B[2]; x += px) for (const [a, b] of traverse(R, x)) for (let y = a + px * .3; y < b; y += px) { n++; if (dans(FR1.R, x, y) || presDu(FR1, x, y, .03)) m++; } return n ? m / n : 1; }
    function grille(R, p, [x0, y0, x1, y1], pas) {
        const B = boites2(R), nx = Math.ceil((x1 - x0) / pas) + 3, ny = Math.ceil((y1 - y0) / pas) + 3, som = new Float64Array(nx * ny), cnt = new Float64Array(nx * ny), petit = B[2] - B[0] <= 5.9 && B[3] - B[1] <= 3.9; let n = 0, fin = null, part = 1;
        if (petit && root.LCNDA_APP?.api) { const m = .06, b = [B[0] - m, B[1] - m, B[2] + m, B[3] + m].map(v => v.toFixed(3)); fin = attendre('relief|' + b, () => root.LCNDA_APP.api('cartes_outils', {op: 'relief', s: b[1], w: b[0], n: b[3], e: b[2], size: 160}).then(r => (r?.installed && Array.isArray(r.z) && r.covered >= .6 ? r : {}), () => ({}))); }
        const met = (lo, la, z) => { const [X, Y] = p(lo, la), i = Math.round((X - x0) / pas) + 1, j = Math.round((Y - y0) / pas) + 1; if (i < 0 || j < 0 || i >= nx || j >= ny) return; som[j * nx + i] += z; cnt[j * nx + i]++; n++; return j * nx + i; }, pics = new Set();
        if (fin?.z) { const {rows, cols, z} = fin, s = +fin.s, w = +fin.w, no = +fin.n, e = +fin.e; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const v = z[j * cols + i]; if (v !== null) met(w + (i + .5) / cols * (e - w), no - (j + .5) / rows * (no - s), v); } }
        else {
            // hors de la France d'aujourd'hui, rien n'est connu : c'est dessiné à plat, et c'est dit sur l'image
            part = enPart(R); if (part < .3) return null; if (part < .985) { const F1 = cases(france(2016), .5); for (let lo = B[0]; lo < B[2]; lo += .2) for (let la = B[1]; la < B[3]; la += .14) if (dans(R, lo, la) && !dans(F1.R, lo, la) && !presDu(F1, lo, la, .1)) met(lo, la, 0); }
            const A = altis(), m = .35; for (let i = 0; i < A.z.length; i++) if (A.lon[i] > B[0] - m && A.lon[i] < B[2] + m && A.lat[i] > B[1] - m && A.lat[i] < B[3] + m) met(A.lon[i], A.lat[i], A.z[i]); CIMES.forEach(([, a, la, lo]) => { const c = met(lo, la, a); if (c !== undefined) { som[c] = a * cnt[c]; pics.add(c); } }); }
        if (n < 3) return null;
        // les cases sans point : remplies depuis des grilles de plus en plus larges, puis adoucies (les points connus ne bougent guère)
        const niv = [{v: som.map((s, i) => (cnt[i] ? s / cnt[i] : 0)), c: cnt.map(c => (c ? 1 : 0)), nx, ny}]; while (niv[niv.length - 1].nx > 2 || niv[niv.length - 1].ny > 2) { const a = niv[niv.length - 1], ax = Math.max(1, Math.ceil(a.nx / 2)), ay = Math.max(1, Math.ceil(a.ny / 2)), v = new Float64Array(ax * ay), c = new Float64Array(ax * ay); for (let j = 0; j < a.ny; j++) for (let i = 0; i < a.nx; i++) { const k = (j >> 1) * ax + (i >> 1), w = a.c[j * a.nx + i]; v[k] += a.v[j * a.nx + i] * w; c[k] += w; } for (let k = 0; k < v.length; k++) if (c[k]) { v[k] /= c[k]; c[k] = Math.min(1, c[k]); } niv.push({v, c, nx: ax, ny: ay}); }
        for (let l = niv.length - 2; l >= 0; l--) { const a = niv[l], b = niv[l + 1]; for (let j = 0; j < a.ny; j++) for (let i = 0; i < a.nx; i++) { const k = j * a.nx + i; if (a.c[k] >= 1) continue; const u = clamp((i - .5) / 2, 0, b.nx - 1), w = clamp((j - .5) / 2, 0, b.ny - 1), i0 = Math.floor(u), j0 = Math.floor(w), i1 = Math.min(b.nx - 1, i0 + 1), j1 = Math.min(b.ny - 1, j0 + 1), f = u - i0, g = w - j0, z = (b.v[j0 * b.nx + i0] * (1 - f) + b.v[j0 * b.nx + i1] * f) * (1 - g) + (b.v[j1 * b.nx + i0] * (1 - f) + b.v[j1 * b.nx + i1] * f) * g; a.v[k] = a.v[k] * a.c[k] + z * (1 - a.c[k]); a.c[k] = Math.max(a.c[k], .999); } }
        const v = niv[0].v, base = v.slice(), at = (i, j) => v[clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)], tours = Math.round(clamp(14 / pas * 4, 6, 26));
        for (let t = 0; t < tours; t++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, m = (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 4; v[k] = cnt[k] ? m * .45 + base[k] * .55 : m; }
        // vu de près, deux communes voisines à des hauteurs différentes feraient des bosses : on adoucit encore, sauf les sommets
        const loin = 4.4 * hyp(...[p(B[0], B[1]), p(B[0], B[1] + .1)].reduce((a, b) => [a[0] - b[0], a[1] - b[1]])) / 11.1 / pas, doux2 = fin?.z ? 0 : Math.round(clamp(loin * loin * .7, 1, 8)); for (let t = 0; t < doux2; t++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, m = (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 4; v[k] = pics.has(k) ? m * .5 + base[k] * .5 : m * .8 + v[k] * .2; }
        const G = {v, nx, ny, pas, x0, y0, part, src: fin?.z ? 'fin' : 'communes', h(x, y) { const u = clamp((x - x0) / pas + 1, 0, nx - 1.001), w = clamp((y - y0) / pas + 1, 0, ny - 1.001), i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j, k = j * nx + i; return (v[k] * (1 - f) + v[k + 1] * f) * (1 - g) + (v[k + nx] * (1 - f) + v[k + nx + 1] * f) * g; }};
        return G;
    }

    /* ═════════ La maquette : une forme épaisse, avec ses montagnes ═════════
     * On regarde la carte un peu de côté, depuis le sud : ce qui est haut monte dans l'image. Pour chaque colonne de points, on avance du sud vers le nord et on garde
     * ce qui se voit (une montagne cache ce qui est juste derrière). On en tire des courbes de niveau et des ombres, qui sont des surfaces simples. */
    const ALTI_C = [[0, '#8fb07a'], [100, '#a3bd84'], [200, '#bccb90'], [350, '#d6d49b'], [500, '#e2cd92'], [800, '#d6b27a'], [1200, '#c3935f'], [1600, '#a8784f'], [2100, '#94705a'], [2700, '#a99c96'], [3300, '#d8d4d2'], [4000, '#f6f6f5']];
    /** la couleur d'une altitude, comme dans un atlas */
    const parAltitude = z => { let i = 0; while (i < ALTI_C.length - 2 && z > ALTI_C[i + 1][0]) i++; const [a, c] = ALTI_C[i], [b, d] = ALTI_C[i + 1]; return mix(c, d, clamp((z - a) / (b - a), 0, 1)); };
    /** les étages d'un atlas entre deux altitudes : serrés en plaine, larges en montagne */
    const ATLAS = [25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 1000, 1200, 1400, 1700, 2000, 2400, 2800, 3200, 3700, 4300];
    const etages = (a, b, n) => { const L = ATLAS.filter(z => z > a && z < b); if (L.length >= n * .6) { const k = Math.ceil(L.length / n); return L.filter((_, i) => i % k === 0); } const e = echelon(b - a, n), out = []; for (let z = Math.ceil((a + 1e-6) / e) * e; z < b; z += e) out.push(z); return out; };
    /** un écart rond entre deux étages, pour n étages environ */
    const echelon = (h, n) => { const v = Math.max(1, h / n), p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= v * .92) || v; };
    /** ce qu'une colonne traverse : [[haut, bas], …], du nord au sud (y vers le bas) */
    const traverse = (px, x) => { const Y = []; for (const r of px) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i] > x) !== (r[j] > x)) Y.push(r[j + 1] + (r[i + 1] - r[j + 1]) * (x - r[j]) / (r[i] - r[j])); Y.sort((a, b) => a - b); const out = []; for (let i = 0; i + 1 < Y.length; i += 2) if (Y[i + 1] - Y[i] > .05) out.push([Y[i], Y[i + 1]]); return out; };
    /**
     * Le terrain vu de côté. px : la forme en points d'image (tours et trous) ; G : la grille des hauteurs ; o : {fois (points d'image par mètre), z0 (l'altitude de la table), L, ombres, pas}
     *   → {A, S, Y, D: dedans, nx, ny, pas, x0, y0} : pour chaque point de l'image, l'altitude, la lumière (1 : à plat), le y du sol qu'on y voit
     */
    function vueDeCote(px, G, {fois, z0, L, ombres, pas, plat}) {
        const B = boites2(px), e = pas * 3, haut = (x, y) => Math.max(0, G.h(x, y) - z0) * fois, x0 = B[0] - e, gy0 = B[1] - e, nx = Math.ceil((B[2] - B[0] + 2 * e) / pas) + 1, gn = Math.ceil((B[3] - B[1] + 2 * e) / pas) + 1, ZA = new Float32Array(nx * gn), Z = new Float32Array(nx * gn), O = new Float32Array(nx * gn); let zmax = 0;
        // le sol vu tout droit : son altitude, sa hauteur dans l'image, sa lumière
        for (let j = 0, n = 0; j < gn; j++) for (let i = 0; i < nx; i++, n++) { const z = G.h(x0 + i * pas, gy0 + j * pas); ZA[n] = z; Z[n] = z > z0 ? (z - z0) * fois : 0; if (Z[n] > zmax) zmax = Z[n]; }
        const az = L.az * RAD, lx = Math.sin(az), ly = -Math.cos(az), ch = Math.cos(42 * RAD), sh = Math.sin(42 * RAD), pente = pas / clamp((L.len || .9) * 2.6, .6, 6), k2 = 1.5 / (2 * pas), V8 = Array.from({length: 7}, (_, k) => [Math.round(lx * (k + 1.6)), Math.round(ly * (k + 1.6)), (k + 1.6) * pente]);
        for (let j = 0, n = 0; j < gn; j++) for (let i = 0; i < nx; i++, n++) {
            const g = i ? n - 1 : n, d = i < nx - 1 ? n + 1 : n, h = j ? n - nx : n, b = j < gn - 1 ? n + nx : n, gx = (Z[d] - Z[g]) * k2, gy = (Z[b] - Z[h]) * k2; let l = (-gx * lx * ch - gy * ly * ch + sh) / Math.sqrt(1 + gx * gx + gy * gy) / sh;
            if (ombres && l > .5) { const zz = Z[n]; if (zmax - zz > pente) for (const [dx, dy, m] of V8) { const u = i + dx, v = j + dy; if (u < 0 || v < 0 || u >= nx || v >= gn) break; if (Z[v * nx + u] - zz > m) { l = .5; break; } } } O[n] = l;
        }
        if (plat) { const C = {A: ZA, S: O, Y: null, In: null, nx, ny: gn, pas, x0, y0: gy0, haut: () => 0}; ferme(C, C.A); ferme(C, C.S); return C; } // vu tout droit : rien n'est caché
        const y0 = B[1] - e - zmax, ny = Math.ceil((B[3] + e - y0) / pas) + 1, N = nx * ny, A = new Float32Array(N), S = new Float32Array(N), Y = new Float32Array(N), In = new Float32Array(N), plein = new Uint8Array(ny);
        for (let i = 0; i < nx; i++) {
            const x = x0 + i * pas, V2 = traverse(px, x), h1 = y => { const v = (y - gy0) / pas, j = v <= 0 ? 0 : v >= gn - 1.001 ? gn - 2 : Math.floor(v), f = v - j, n = j * nx + i; return Z[n] * (1 - f) + Z[n + nx] * f; }; plein.fill(0); let hor = Infinity;
            for (let k = V2.length - 1; k >= 0; k--) {
                const [a, b] = V2[k]; let yp = b, sp = b - h1(b); if (sp < hor) hor = Math.min(hor, sp);
                while (yp > a) { const yg = Math.max(a, yp - pas), s = yg - h1(yg); if (s < hor) { const hi = Math.min(hor, sp), r1 = Math.min(ny - 1, Math.ceil((hi - y0) / pas) - 1); for (let r = Math.max(0, Math.ceil((s - y0) / pas)); r <= r1; r++) if (!plein[r]) { const t = sp - s < 1e-6 ? 1 : (sp - y0 - r * pas) / (sp - s), n = r * nx + i; plein[r] = 1; Y[n] = yp + (yg - yp) * (t < 0 ? 0 : t > 1 ? 1 : t); In[n] = 1; } hor = s; } yp = yg; sp = s; }
            }
            // juste dehors : le sol continue, pour que les courbes ne tournent pas le long du bord (elles y sont coupées)
            let last = -1; for (let r = 0; r < ny; r++) if (plein[r]) { if (last < 0) for (let k = 0; k < r; k++) Y[k * nx + i] = Y[r * nx + i] - (r - k) * pas; else if (r - last > 1) for (let k = last + 1; k < r; k++) Y[k * nx + i] = k - last < r - k ? Y[last * nx + i] + (k - last) * pas : Y[r * nx + i] - (r - k) * pas; last = r; } if (last < 0) for (let r = 0; r < ny; r++) Y[r * nx + i] = y0 + r * pas; else for (let k = last + 1; k < ny; k++) Y[k * nx + i] = Y[last * nx + i] + (k - last) * pas;
            for (let r = 0, n = i; r < ny; r++, n += nx) { const v = (Y[n] - gy0) / pas, j = v <= 0 ? 0 : v >= gn - 1.001 ? gn - 2 : Math.floor(v), f = v < 0 ? 0 : v > gn - 1 ? 1 : v - j, m = j * nx + i; A[n] = ZA[m] * (1 - f) + ZA[m + nx] * f; S[n] = O[m] * (1 - f) + O[m + nx] * f; }
        }
        const C = {A, S, Y, In, nx, ny, pas, x0, y0, haut}; ferme(C, A); ferme(C, S); ferme(C, In); return C;
    }
    /** l'altitude la plus basse et la plus haute dans la forme */
    function extremes(px, G, B = boites2(px)) { let a = Infinity, b = -Infinity; for (let x = B[0] + G.pas / 2; x < B[2]; x += G.pas) for (const [h, l] of traverse(px, x)) for (let y = h; y <= l; y += G.pas) { const z = G.h(x, y); if (z < a) a = z; if (z > b) b = z; } return b > a ? [a, b] : [0, 1]; }
    /** les courbes d'un champ à ce niveau, fermées : [x, y, x, y…] en cases ; ce qui dépasse le niveau est toujours à droite du trait (un tour est positif, un trou négatif) */
    let SUITE = new Int32Array(0);
    function isolignes(F, nx, ny, l) {
        const N = nx * ny * 2, out = []; if (SUITE.length < N) SUITE = new Int32Array(N); const S = SUITE.fill(-1, 0, N), dep = [];
        for (let j = 0; j < ny - 1; j++) for (let i = 0, n = j * nx; i < nx - 1; i++, n++) {
            const a = F[n] >= l, b = F[n + 1] >= l, c = F[n + nx + 1] >= l, d = F[n + nx] >= l, k = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0); if (k === 0 || k === 15) continue; const h = 2 * n, g = h + 1, r = h + 3, m = h + 2 * nx; // les quatre bords de la case : haut, gauche, droite, bas
            const va = (x, y) => { S[x] = y; dep.push(x); };
            if (k === 1) va(h, g); else if (k === 2) va(r, h); else if (k === 4) va(m, r); else if (k === 8) va(g, m); else if (k === 3) va(r, g); else if (k === 6) va(m, h); else if (k === 12) va(g, r); else if (k === 9) va(h, m); else if (k === 7) va(m, g); else if (k === 11) va(r, m); else if (k === 13) va(h, r); else if (k === 14) va(g, h);
            else { const plein = F[n] + F[n + 1] + F[n + nx] + F[n + nx + 1] >= 4 * l; if (k === 5) { if (plein) { va(h, r); va(m, g); } else { va(h, g); va(m, r); } } else if (plein) { va(g, h); va(r, m); } else { va(r, h); va(g, m); } }
        }
        for (const d0 of dep) { if (S[d0] < 0) continue; const R = []; let e = d0; do { const n = e >> 1, x = n % nx, y = (n - x) / nx; if (e & 1) R.push(x, y + (l - F[n]) / (F[n + nx] - F[n])); else R.push(x + (l - F[n]) / (F[n + 1] - F[n]), y); const z = S[e]; S[e] = -1; e = z; } while (e >= 0 && e !== d0); if (e === d0 && R.length > 7) out.push(R); }
        return out;
    }
    /** les surfaces où le champ dépasse ce niveau : des anneaux en points d'image */
    function auDessus(C, F, niveau, tol = .5, mini = 10) {
        const {nx, ny, pas, x0, y0} = C; return isolignes(F, nx, ny, niveau).map(r => { const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = x0 + r[i] * pas; o[i + 1] = y0 + r[i + 1] * pas; } return o; }).filter(r => Math.abs(aire2(r)) > mini).map(r => allege(r, tol));
    }
    /** un champ fermé au bord de sa grille (rien ne dépasse dehors) */
    function ferme(C, F) { const {nx, ny} = C; for (let i = 0; i < nx; i++) F[i] = F[(ny - 1) * nx + i] = -1e6; for (let j = 0; j < ny; j++) F[j * nx] = F[j * nx + nx - 1] = -1e6; return F; }
    /** le tracé d'anneaux déjà en points d'image */
    const traits = (R, min = .5) => trace(R, null, .3, min);

    /* la tranche : bois (contreplaqué), pierre (couches de roche) ou papier empilé ; dessinée à plat, sans dégradé */
    const TRANCHES = {bois: {c: ['#cda06b', '#ab7f4b', '#c0925c'], pas: [5, 5], trait: '#7d5a32'}, pierre: {c: ['#aeaaa1', '#928e86', '#9f9b92'], pas: [6, 13], trait: '#5f5b55'}, papier: {c: ['#f7f4ed'], pas: [3, 3], trait: '#b9b2a2'}};
    /** les bords qu'on voit depuis le sud : des suites de points [x, y] */
    function bords(px) { const out = []; px.forEach(r => { const n = r.length / 2, sud = i => r[2 * ((i + 1) % n)] < r[2 * i] - 1e-9; let d = 0; while (d < n && sud(d)) d++; if (d === n) return; for (let k = 0, cur = null; k <= n; k++) { const i = (d + k) % n; if (k < n && sud(i)) { if (!cur) cur = [[r[2 * i], r[2 * i + 1]]]; cur.push([r[2 * ((i + 1) % n)], r[2 * ((i + 1) % n) + 1]]); } else if (cur) { out.push(cur); cur = null; } } }); return out; }
    function tranche(spec, px, haut, ep, matiere, J, k = 1) {
        const M = TRANCHES[matiere] || TRANCHES.bois, f = D.rnd(spec, 'tranche'), avec = L => L.map(c => c.map(([x, y]) => [x, y, haut(x, y)])), CH = avec(bords(px)), CS = avec(bords(px.map(r => allege(r, 1)))), max = Math.max(0, ...CH.map(c => Math.max(...c.map(p => p[2])))), out = [];
        // une couche entre deux hauteurs : du bas (a) au haut (b), jamais plus haut que le sol à cet endroit ; b absent : un simple trait à la hauteur a
        const couche = (L, a, b) => { let d = ''; L.forEach(c => { let m = []; const ferme = () => { if (m.length > 1) d += b === undefined ? D.poly(m.map(([x, y]) => [x, y - a]), false) : D.poly([...m.map(([x, y, h]) => [x, y - Math.min(h, b)]), ...m.reverse().map(([x, y]) => [x, y - a])]); m = []; }; for (const p of c) if (p[2] >= a - 1e-6) m.push(p); else ferme(); ferme(); }); return d; };
        out.push(`<path d="${couche(CH, -ep, 1e6)}" fill="${J(M.c[0])}"/>`);
        for (let z = -ep, i = 0; z < max && i < 70; i++) { const h = (M.pas[0] + f() * (M.pas[1] - M.pas[0])) * Math.max(.8, k), d = M.c.length === 1 ? (i ? couche(CS, z) : '') : i % 2 ? couche(CS, z, z + h) : ''; if (d) out.push(M.c.length === 1 ? `<path d="${d}" fill="none" stroke="${J(M.trait)}" stroke-width="${q(Math.max(.6, .8 * k))}"/>` : `<path d="${d}" fill="${J(M.c[1 + (i >> 1) % 2])}"/>`); z += h; }
        // la matière : quelques traits fins, couchés dans le bois et la pierre
        if (matiere !== 'papier') { let d = ''; const pas = (matiere === 'bois' ? 11 : 19) * k; CH.forEach(c => { const P = D.suivre(c, 4 * k), n = Math.max(1, Math.round(pas / (4 * k))); for (let i = 0; i + 3 < P.length; i += n) { const l = 1 + Math.floor(f() * 3), Q = P.slice(i, i + l + 1), h = Math.min(...Q.map(p => haut(p.x, p.y))), z = -ep + (.08 + f() * .84) * (ep + h); if (f() < .72) d += 'M' + Q.map(p => `${q(p.x)} ${q(p.y - z)}`).join('L'); } }); if (d) out.push(`<path d="${d}" fill="none" stroke="${J(M.trait)}" stroke-opacity=".5" stroke-width="${q(Math.max(.7, .9 * k))}"/>`); }
        return out.join('');
    }

    /* ═════════ 2. Si ma famille était un pays ═════════ */
    const MAILLES = {dep: 'fr-departements', canton: 'fr-cantons-2014', com: 'fr-communes'}, DITM = {dep: ['département', 'départements'], canton: ['canton', 'cantons'], com: ['commune', 'communes']};
    /** hors de France : provinces belges, cantons suisses et luxembourgeois, régions d'Europe ; plus loin, un rond de 25 km autour du lieu */
    const VOISINS = [['be-provinces', [2.5, 49.4, 6.5, 51.6]], ['ch-cantons', [5.9, 45.8, 10.6, 47.9]], ['lu-cantons', [5.7, 49.4, 6.6, 50.2]], ['eu-nuts2', [-25, 34, 45, 72]]];
    const tout = (base, lo, la) => { let z = GC.zoneAt(base, lo, la); if (z) return z; for (const e of [.015, .04, .08]) for (let i = 0; i < 12; i++) { const a = i * TAU / 12; z = GC.zoneAt(base, lo + Math.cos(a) * e * 1.4, la + Math.sin(a) * e); if (z) return z; } return null; }; // le tracé des côtes est simplifié : on cherche tout près
    const enFrance = (lo, la) => lo > -5.4 && lo < 9.8 && la > 41.2 && la < 51.3;
    const cercle = (lo, la, km = 25) => Float64Array.from(Array.from({length: 40}, (_, i) => { const a = i * TAU / 40, d = km / 111.2; return [lo + Math.cos(a) * d / Math.cos(la * RAD), la + Math.sin(a) * d]; }).flat());
    /** la zone d'un lieu : {cle, nom, polys, base} */
    function zoneDuLieu(maille, l) {
        if (enFrance(l.lon, l.lat)) { const b = carte(MAILLES[maille]), z = tout(b, l.lon, l.lat); if (z) return {cle: `${b.id}|${z.id || z.name + '@' + z.bbox[0]}`, id: z.id, nom: z.name, polys: z.polys, base: b.id}; }
        for (const [id, B] of VOISINS) if (l.lon > B[0] && l.lon < B[2] && l.lat > B[1] && l.lat < B[3]) { const b = carte(id), z = tout(b, l.lon, l.lat); if (z && !(id === 'eu-nuts2' && /^FR/.test(z.id))) return {cle: `${id}|${z.id || z.name}`, nom: z.name, polys: z.polys, base: id}; }
        return {cle: 'rond|' + l.cle, nom: l.nom, polys: [[cercle(l.lon, l.lat)]], base: 'rond'};
    }
    /**
     * Le pays de la famille : les zones où il s'est passé assez de choses, réunies.
     *   L : les lieux (mesLieux) ; o = {maille, min, trous (bouchés), an (seulement ce qui existe cette année-là), fin (peu de départements : leur contour fin)}
     *   → {R (toute la forme), G: morceaux [{R, b, a, lieux, n, de}] (le plus cité d'abord), Z: zones, n, base}
     */
    function familleDe(L, o) {
        const Z = new Map(); let w = []; L.forEach(l => { let z; try { z = zoneDuLieu(o.maille, l); } catch (e) { if (!e?.attend) throw e; w.push(e.attend); return; } let h = Z.get(z.cle); if (!h) Z.set(z.cle, h = {...z, n: 0, de: null, lieux: []}); h.n += l.n; h.lieux.push(l); if (l.de !== null && (h.de === null || l.de < h.de)) h.de = l.de; }); if (w.length) throw {attend: Promise.all(w)};
        const an = Number.isFinite(o.an) ? o.an : Infinity, garde = [...Z.values()].filter(z => z.n >= o.min && (z.de === null || z.de <= an)).sort((a, b) => (a.cle < b.cle ? -1 : 1)); if (!garde.length) return {R: [], G: [], Z: [], n: 0, toutes: Z.size, lieux: [], bouches: 0};
        const R0 = garder('fam|' + (o.fin ? 'fin|' : '') + garde.map(z => z.cle + (z.base === 'rond' ? z.polys[0][0][0] : '')).join(','), () => { const par = new Map(); garde.forEach(z => { if (!par.has(z.base)) par.set(z.base, []); par.get(z.base).push(z); }); let R = []; [...par].sort((a, b) => b[1].length - a[1].length).forEach(([b, l]) => { const N = b === 'rond' ? l.map(z => z.polys[0][0]) : fondre(l.flatMap(z => (o.fin && b === 'fr-departements' ? finDep({id: z.id, polys: z.polys}).map(r => [r]) : z.polys))); R = R.length ? reunir(R, b === 'rond' ? N : pousse(N, R, .05)) : N; }); return R; });
        let bouches = 0; const M = morceaux(R0).map(m => { const gros = m.trous.filter(r => Math.abs(km2(r)) > 4); if (o.trous) bouches += gros.length; return {...m, trous: o.trous ? [] : gros, lieux: []}; }), lieux = garde.flatMap(z => z.lieux); // un trou de moins de 4 km² vient d'un tracé simplifié : jamais montré
        lieux.forEach(l => { let best = null, bd = Infinity; for (const m of M) { const d = hyp(Math.max(0, m.b[0] - l.lon, l.lon - m.b[2]) * Math.cos(l.lat * RAD), Math.max(0, m.b[1] - l.lat, l.lat - m.b[3])); if (d > bd || (d === 0 && !dans([m.r], l.lon, l.lat))) { if (d === 0 && bd > .001) { best = best || m; } continue; } if (d === 0) { best = m; bd = 0; break; } best = m; bd = d; } (best || M[0]).lieux.push(l); });
        // une île sans lieu suit le morceau le plus proche qui en a un
        const G = M.filter(m => m.lieux.length).map(m => ({tours: [m], lieux: m.lieux, b: m.b})), ecart = (a, b) => hyp(Math.max(0, a[0] - b[2], b[0] - a[2]) * .7, Math.max(0, a[1] - b[3], b[1] - a[3])); M.filter(m => !m.lieux.length).forEach(m => { const g = G.slice().sort((a, b) => ecart(m.b, a.b) - ecart(m.b, b.b))[0]; if (g) g.tours.push(m); });
        G.forEach(g => { g.R = g.tours.flatMap(m => [m.r, ...m.trous]); g.b = boites2(g.R); g.a = surface(g.R); g.n = g.lieux.reduce((s, l) => s + l.n, 0); const Y = g.lieux.map(l => l.de).filter(y => y !== null); g.de = Y.length ? Math.min(...Y) : null; g.lieux.sort((a, b) => b.n - a.n || (a.cle < b.cle ? -1 : 1)); }); G.sort((a, b) => b.n - a.n || b.a - a.a);
        return {R: G.flatMap(g => g.R), G, Z: garde, n: garde.length, toutes: Z.size, lieux, bouches};
    }
    /** ce qui est près du morceau principal reste à sa place, ce qui est loin ira dans un encart ; beaucoup de morceaux éparpillés : on regarde de plus haut, et le pays devient un archipel */
    function ranger(tot, corps, maille, excl) {
        const autres = tot.G.filter(g => g !== corps), cd = Math.cos((corps.b[1] + corps.b[3]) / 2 * RAD), long = B => Math.max((B[2] - B[0]) * cd, B[3] - B[1]), joint = (A, B) => [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[2], B[2]), Math.max(A[3], B[3])], ecart = (A, B) => hyp(Math.max(0, A[0] - B[2], B[0] - A[2]) * cd, Math.max(0, A[1] - B[3], B[1] - A[3])), nT = tot.G.reduce((x, g) => x + g.n, 0); let pres, loin;
        for (let e = {dep: .9, canton: .35, com: .22}[maille]; ; e *= 2) { let cadre = corps.b.slice(); pres = [corps]; loin = autres.slice(); for (let fini = excl === 'non'; !fini;) { fini = true; loin = loin.filter(g => { if (excl !== 'place' && ecart(cadre, g.b) > Math.max(long(cadre) * .35, e)) return true; cadre = joint(cadre, g.b); pres.push(g); fini = false; return false; }); } if (excl || loin.length <= 3 || loin.reduce((x, g) => x + g.n, 0) < nT * .2 || e > 1.85) return {pres, loin}; }
    }
    /** le plus haut sommet connu dans la forme ; sinon la commune la plus haute (l'altitude de son centre) ; null hors de France */
    function plusHaut(R) {
        const B = boites2(R), dd = (la, lo) => lo >= B[0] && lo <= B[2] && la >= B[1] && la <= B[3] && dans(R, lo, la); return garder('haut|' + B.join() + R.length + '|' + R.reduce((s, r) => s + r.length, 0), () => {
            const S = sommets().filter(s => dd(s.lat, s.lon)).sort((a, b) => b.alt - a.alt)[0], [A, C] = ensemble(() => fichier(ALTI), communes); let best = null; for (const k in A.c) { const v = A.c[k], c = C.c[k]; if (!c || v[2] === null || (best && v[2] <= best.alt) || !dd(c[1], c[2])) continue; best = {nom: c[0], alt: v[2], lat: c[1], lon: c[2], commune: true}; } return S && (!best || S.alt >= best.alt) ? S : best; });
    }
    /** les sommets connus de l'app, sans doublon : {nom, alt, lat, lon} */
    const sommets = () => { const S = fichier(SOMMETS); return garder('sommets', () => { const L = CIMES.map(([nom, alt, lat, lon]) => ({nom, alt, lat, lon})); S.rows.forEach(r => { if (r.alt > 0 && enFrance(r.lon, r.lat) && !L.some(s => hyp((s.lon - r.lon) * .72, s.lat - r.lat) < .035)) L.push({nom: String(r.n).replace(/^\p{Ll}/u, c => c.toUpperCase()), alt: Math.round(r.alt), lat: r.lat, lon: r.lon}); }); return L; }); };

    /* ═════════ Le drapeau : un modèle, trois couleurs, un emblème ; des aplats francs ═════════ */
    const EMBLEMES = {
        etoile: (x, y, r, c) => `<path d="${D.poly(Array.from({length: 10}, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, k = r * (i % 2 ? .4 : 1); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; }))}" fill="${c}"/>`,
        arbre: (x, y, r, c) => `<path d="${D.rond(x, y - r * .3, r * .68)}" fill="${c}"/><path d="M${q(x - r * .13)} ${q(y + r * .2)}H${q(x + r * .13)}V${q(y + r)}H${q(x - r * .13)}Z" fill="${c}"/>`,
        montagne: (x, y, r, c) => `<path d="${D.poly([[-1.15, .7], [-.35, -.75], [.1, -.05], [.45, -.42], [1.15, .7]].map(([a, b]) => [x + a * r, y + b * r]))}" fill="${c}"/>`,
        riviere: (x, y, r, c) => `<path d="${[-.5, 0, .5].map(d => `M${q(x - r)} ${q(y + d * r)}q${q(r * .5)} ${q(-r * .4)} ${q(r)} 0t${q(r)} 0`).join('')}" fill="none" stroke="${c}" stroke-width="${q(Math.max(.8, r * .2))}"/>`,
        epi: (x, y, r, c) => `<path d="M${q(x)} ${q(y + r)}V${q(y - r * .5)}" fill="none" stroke="${c}" stroke-width="${q(Math.max(.7, r * .12))}"/><path d="${[[0, -.85], [-.28, -.5], [.28, -.5], [-.3, -.12], [.3, -.12], [-.3, .26], [.3, .26]].map(([a, b]) => { const g = [x + a * r, y + b * r], s = Math.sign(a) * .16; return D.poly([[g[0] - r * .02 + s * r, g[1] - r * .26], [g[0] + r * .15, g[1]], [g[0] - s * r * .5, g[1] + r * .22], [g[0] - r * .15, g[1]]]); }).join('')}" fill="${c}"/>`,
        cle: (x, y, r, c) => `<path d="${D.rond(x - r * .55, y, r * .42)}${D.rond(x - r * .55, y, r * .2)}M${q(x - r * .15)} ${q(y - r * .1)}H${q(x + r)}V${q(y + r * .45)}H${q(x + r * .8)}V${q(y + r * .1)}H${q(x + r * .6)}V${q(y + r * .36)}H${q(x + r * .4)}V${q(y + r * .1)}H${q(x - r * .15)}Z" fill="${c}" fill-rule="evenodd"/>`,
    };
    /** où va l'emblème, et sa taille (en part de la hauteur) : dans la bande du milieu, le triangle, le losange, le rond… */
    const PLACE = {h3: [.5, .5, .2], v3: [.5, .5, .25], h2: [.5, .5, .27], v2: [.5, .5, .27], diag: [.5, .5, .24], tri: [.145, .5, .15], quart: [.5, .5, .27], los: [.5, .5, .24], bord: [.5, .5, .25], rond: [.5, .5, .21]};
    function drapeau(x, y, w, h, o, bord = '#111111') {
        const a = o.dr1, b = o.dr2, c = o.dr3, P = (l, col) => `<path d="${D.poly(l.map(([u, v]) => [x + w * u, y + h * v]))}" fill="${col}"/>`, R = (u0, v0, u1, v1, col) => P([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col), m = o.embl === 'rien' ? 1 / 3 : .27; // la bande du milieu est plus large quand elle porte un emblème
        const M = {v3: () => R(0, 0, m, 1, a) + R(m, 0, 1 - m, 1, b) + R(1 - m, 0, 1, 1, c), h3: () => R(0, 0, 1, m, a) + R(0, m, 1, 1 - m, b) + R(0, 1 - m, 1, 1, c), v2: () => R(0, 0, .5, 1, a) + R(.5, 0, 1, 1, b), h2: () => R(0, 0, 1, .5, a) + R(0, .5, 1, 1, b), diag: () => R(0, 0, 1, 1, a) + P([[0, 1], [1, 0], [1, 1]], c) + P([[0, 1], [0, .74], [.82, 0], [1, 0], [1, .26], [.18, 1]], b),
            tri: () => R(0, 0, 1, .5, a) + R(0, .5, 1, 1, c) + P([[0, 0], [.42, .5], [0, 1]], b), quart: () => R(0, 0, .5, .5, a) + R(.5, 0, 1, .5, b) + R(0, .5, .5, 1, b) + R(.5, .5, 1, 1, c), los: () => R(0, 0, 1, 1, a) + P([[.5, .08], [.94, .5], [.5, .92], [.06, .5]], b), bord: () => R(0, 0, 1, 1, a) + R(.12, .18, .88, .82, b), rond: () => R(0, 0, 1, 1, a) + `<path d="${D.rond(x + w / 2, y + h / 2, h * .36)}" fill="${b}"/>`}[o.drap];
        if (!M) return ''; const mot1 = o.embl === 'initiale', [u, v, r] = PLACE[o.drap === 'tri' && mot1 ? 'h2' : o.drap], ex = x + w * u, ey = y + h * v, er = h * r, E1 = EMBLEMES[o.embl];
        // un bord de la deuxième couleur détache l'emblème quand il passe sur une bande
        const e = mot1 ? D.mot(ex, ey + er * .1, [...String(o.pays || 'M').trim()][0]?.toUpperCase() || 'M', {s: Math.max(9.2, er * 2.3), c: o.emblC, halo: b, w: 800}) : E1 ? `<g stroke="${b}" stroke-width="${q(er * .42)}" stroke-linejoin="round">${E1(ex, ey, er, b).replace(/ stroke="[^"]*" stroke-width="[^"]*"/g, ` stroke="${b}" stroke-width="${q(er * .55)}"`)}</g>` + E1(ex, ey, er, o.emblC) : '';
        return M() + e + `<path d="M${q(x)} ${q(y)}h${q(w)}v${q(h)}h${q(-w)}Z" fill="none" stroke="${bord}" stroke-width="${q(Math.max(.7, h * .03))}"/>`;
    }

    /* ═════════ La carte d'identité ═════════ */
    const LIGNES = [['capitale', 'Capitale'], ['superficie', 'Superficie'], ['sommet', 'Plus haut sommet'], ['population', 'Population'], ['exclave', 'Exclave']];
    /** « 114 personnes, de 1640 à 1921 » */
    function dates1(Q) {
        // pendant le film, on ne connaît que la première et la dernière année de chaque lieu : la population est estimée entre les deux
        const part = l => (Q.an === null || l.de === null || l.a === null || l.a <= l.de ? 1 : clamp((Q.an - l.de) / (l.a - l.de), 0, 1)), n = Math.round(Q.lieux.reduce((s, l) => s + (l.p ? Math.max(1, l.p * part(l)) : 0), 0)), A = Q.lieux.map(l => l.de).filter(y => y !== null), B = Q.lieux.map(l => l.a ?? l.de).filter(y => y !== null), dit = !n ? '' : Q.an === null ? plural(n, 'personne', 'personnes') : T('environ {n}', {n: plural(n, 'personne', 'personnes')}); if (!A.length) return dit; const v = {n: dit, a: Math.min(...A), b: Math.min(Math.max(...B), Q.an ?? 9999)}; return v.b <= v.a ? (dit ? T('{n}, en {a}', v) : T('en {a}', v)) : dit ? T('{n}, de {a} à {b}', v) : T('de {a} à {b}', v);
    }
    /** ses lignes, dans l'ordre du tableau : [{cle, nom, txt, vide}] */
    function identite(spec, Q) {
        const rows = Array.isArray(spec.carte) && spec.carte.some(r => r && (r.l || r.nom)) ? spec.carte.slice(0, 40) : LIGNES.map(([l, nom]) => ({l, nom})), out = [], vus = new Map(), nomP = n => { let c = Tard.keyOf(n), i = (vus.get(c) || 0) + 1; vus.set(c, i); return i > 1 ? `${c}-${i}` : c; };
        const calc = {
            capitale: () => (!Q.cap ? '…' : Q.an === null && Q.cap.n >= 1 ? T('{nom}, {n}', {nom: Q.cap.nom, n: plural(Math.round(Q.cap.n), 'événement', 'événements')}) : Q.cap.nom),
            superficie: () => T('{n} km²', {n: nb(rond3(Q.aire))}),
            sommet: () => { const s = Q.R.length && plusHaut(Q.R); return !s ? T('pas connu de l’app hors de France') : s.commune ? T('{nom} (la commune la plus haute), {n} m', {nom: s.nom, n: nb(s.alt)}) : T('{nom}, {n} m', {nom: s.nom, n: nb(s.alt)}); },
            population: () => dates1(Q) || '…',
            exclave: () => { const L = Q.exclaves.map(g => (g.de === null ? g.lieux[0].nom : T('{nom}, depuis {y}', {nom: g.lieux[0].nom, y: g.de}))); return !L.length ? T('aucune') : L.length > 3 ? [...L.slice(0, 2), T('et {n} autres', {n: L.length - 2}).replace(/ /g, '\u00a0')].join(' ; ') : L.join(' ; '); },
        };
        rows.forEach(r => { if (!r || r.voir === 'non') return; const l = String(r.l || 'libre'), txt = String(r.txt ?? '').trim().slice(0, 160), nom = String(r.nom ?? '').trim().slice(0, 60) || T(l === 'exclave' && Q.exclaves.length > 1 ? 'Exclaves' : LIGNES.find(x => x[0] === l)?.[1] || ''); if (!nom && !txt && !calc[l]) return; out.push({cle: nomP(nom || txt || l), nom, txt: txt || calc[l]?.() || '…'}); }); return out;
    }
    /** la place qu'elle prend et son dessin : {h, svg(x, y)} ; w : sa largeur ; deux colonnes si elle est large */
    function carton(spec, o, L, w, z, sombre) {
        const c1 = sombre ? '#ffffff' : '#1d1d1f', c2 = sombre ? '#b9c4d6' : '#5b6470', col = w > 430 ? 2 : 1, m = z * 1.05, cw = (w - m * 2 - (col - 1) * z * 1.4) / col, zn = Math.max(9.1, z * .82), aCote = col === 1, wn = aCote ? Math.min(cw * .42, Math.max(...L.map(l => D.largeur(l.nom, zn)), 0) * 1.08 + z * .7) : 0;
        const B = L.map(l => { const N = lignes(l.nom, aCote ? wn - z * .4 : cw, zn, 2), X = lignes(l.txt, aCote ? cw - wn : cw, z, 3); return {...l, N, X, h: aCote ? Math.max(N.length * zn, X.length * z) * 1.24 + z * .5 : N.length * zn * 1.2 + X.length * z * 1.24 + z * .62}; }), tete = z * 2.7, R = []; for (let i = 0; i < B.length; i += col) R.push(B.slice(i, i + col)); const hs = R.map(r => Math.max(...r.map(b => b.h))), h = m * 1.5 + tete + hs.reduce((a, b) => a + b, 0);
        return {h, svg: (x, y) => {
            const fh = z * 2, fw = o.drap === 'non' ? 0 : fh * 1.5; let s = pc('carton', T('La carte d’identité'), `<path d="M${q(x)} ${q(y)}h${q(w)}v${q(h)}h${q(-w)}Z" fill="${sombre ? '#0b1120' : '#ffffff'}" fill-opacity="${sombre ? .82 : .94}" stroke="${c1}" stroke-width="1"/>`
                + D.mot(x + m + (fw ? fw + z * .8 : 0), y + m + z * .42, T('Carte d’identité du pays'), {s: zn, c: c2, halo: '', a: 'start', w: 500}) + D.mot(x + m + (fw ? fw + z * .8 : 0), y + m + z * 1.62, D.tient(o.pays || '…', w - m * 2 - fw - z, z * 1.3, 9.2) > 9.2 ? o.pays || '…' : lignes(o.pays || '…', w - m * 2 - fw - z, 9.2, 1)[0], {s: D.tient(o.pays || '…', w - m * 2 - fw - z, z * 1.3, 9.2), c: c1, halo: '', a: 'start', w: 800})), yy = y + m + tete;
            if (fw) s += pc('drapeau:carte', T('Le drapeau de la carte d’identité'), drapeau(x + m, y + m, fw, fh, o, c1));
            R.forEach((r, i) => { r.forEach((b, j) => { const bx = x + m + j * (cw + z * 1.4), g = aCote ? pc(`ligne:${b.cle}`, b.nom || b.txt, b.N.map((t, n) => D.mot(bx, yy + zn * (.62 + n * 1.2), t, {s: zn, c: c2, halo: '', a: 'start', w: 500})).join('') + b.X.map((t, n) => D.mot(bx + wn, yy + z * (.55 + n * 1.24), t, {s: z, c: c1, halo: '', a: 'start', w: 700})).join('')) : pc(`ligne:${b.cle}`, b.nom || b.txt, b.N.map((t, n) => D.mot(bx, yy + zn * (.6 + n * 1.2), t, {s: zn, c: c2, halo: '', a: 'start', w: 500})).join('') + b.X.map((t, n) => D.mot(bx, yy + b.N.length * zn * 1.2 + z * (.55 + n * 1.24), t, {s: z, c: c1, halo: '', a: 'start', w: 700})).join('')); s += g; }); yy += hs[i]; });
            return s; }};
    }

    const vhfamille = dessiner((spec, W, fs, S) => {
        const o = V.vals(spec), {H, t, b} = S, film = Number.isFinite(spec.o?.__year), an = film ? Math.round(spec.o.__year) : null, k = clamp(W / 900, .62, 1.6), z = Math.max(9.6, fs * (W < 520 ? .84 : 1.05)), nuit = o.vue === 'nuit', fond = nuit ? '#000000' : '#e7ebee', L0 = V.light(spec);
        const bf = fold(o.br), rows = (Array.isArray(spec.rows) ? spec.rows : []).filter(r => !bf || fold(r?.br) === bf), {L: ML, perdus} = mesLieux({...spec, rows}), eA = o.eA, eB = o.eB, L = ML.filter(l => (eA === null && eB === null) || (l.de !== null && l.de <= (eB ?? 9999) && (l.a ?? l.de) >= (eA ?? -9999)));
        if (!L.length) throw {dit: bf && ML.length === 0 ? T('Aucun lieu pour la branche « {nom} » : vérifie ce nom dans la colonne « Branche » du tableau.', {nom: o.br}) : ML.length ? T('Aucun lieu à cette époque : élargis les années, ou laisse-les vides.') : T('Écris au moins un lieu dans le tableau « Mes lieux », ou prends ceux de ton arbre avec « Partir des données ».')};
        let tot = familleDe(L, {maille: o.maille, min: o.min, trous: o.trous}); const fin = o.maille === 'dep' && tot.n > 0 && tot.n <= 3; if (fin) tot = familleDe(L, {maille: 'dep', min: o.min, trous: o.trous, fin}); if (!tot.n) throw {dit: T('Aucune zone n’a {n} événements : baisse ce nombre, ou choisis des départements.', {n: o.min})};
        // la capitale : le lieu le plus cité, ou celui que tu as choisi
        let cap = tot.lieux.slice().sort((x, y) => y.n - x.n || (x.cle < y.cle ? -1 : 1))[0], capPerdue = ''; if (String(o.cap || '').trim()) { const f = fold(o.cap), h = tot.lieux.find(l => fold(l.nom) === f) || tot.lieux.find(l => fold(l.nom).startsWith(f)); if (h) cap = h; else { const c = centreDe(o.cap); if (c) cap = {nom: String(o.cap).replace(/\s*\(.*$/, ''), cle: Tard.keyOf(o.cap), lat: c[0], lon: c[1], n: 0, p: 0, de: null, a: null, br: ''}; else capPerdue = o.cap; } }
        const F = film ? familleDe(L, {maille: o.maille, min: o.min, trous: o.trous, an, fin}) : tot, chez = X => X.G.find(g => g.lieux.includes(cap)) || X.G.find(g => dans(g.R, cap.lon, cap.lat)) || X.G[0], corps = chez(tot);
        const {pres, loin} = ranger(tot, corps, o.maille, o.excl), vuA = g => (film ? F.G.filter(x => x.lieux.some(l => g.lieux.includes(l))) : [g]), RC = pres.flatMap(g => g.R), RV = pres.flatMap(vuA).filter((g, i, A) => A.indexOf(g) === i).flatMap(g => g.R);
        const Q = {cap: F.lieux?.includes(cap) || !tot.lieux.includes(cap) ? cap : null, aire: F.G.reduce((s, g) => s + g.a, 0), R: F.R, lieux: F.lieux || [], exclaves: F.G.filter(g => !corps.lieux.some(l => g.lieux.includes(l))), an};
        // la carte d'identité prend sa place d'abord : à droite d'une image large, en bas sinon
        const e = Math.round(W * .028) + 6, cote2 = W / H > 1.18, ID = o.idc ? identite(spec, Q) : null; let zc = W < 520 ? z : z * 1.2, cw = cote2 ? W * .36 : W - 2 * e, CA = ID && carton(spec, o, ID, cw, zc, nuit); if (CA) { const maxi = (H - t - b) * (cote2 ? .94 : W < 520 ? .56 : .4); while (CA.h > maxi && zc > 9.1) { zc = Math.max(9.1, zc * .94); CA = carton(spec, o, ID, cw, zc, nuit); } }
        const zr = z * 1.12, ty = t || 8, t2 = ty + zr * (film ? 3.9 : 1.9), zone = {...S, t: t2, b: b + (CA && !cote2 ? CA.h + e : 0)}, pl = place(zone, .05); if (CA && cote2) pl[2] = W - cw - e * 1.8;
        // les encarts : dans un coin vide si la carte en laisse un ; sinon en colonne à côté, ou en rangée dessous (la place est la même tout le long du film)
        const nL = o.excl === '' ? loin.length : 0, ew = clamp((pl[2] - pl[0]) * .24, 84, 230), eh = ew * .74, zl = Math.max(9.1, z * .88), hl = zl * 1.5, pasV = eh + hl + 6, pasH = ew + 8, vue1 = P => { const pr = vise(spec, W, H, RC, P); return {pr, px: enPx(RC, pr.p)}; }; let {pr, px} = vue1(pl), coins = [];
        if (nL) {
            const N = Math.min(nL, W < 520 ? 2 : 3), x1 = cote2 && CA ? pl[2] : W - e, y1 = H - zone.b - e * .4, h = pasV * N - 6, bord = 8 * k, C4 = [[0, 1], [1, 1], [0, 0], [1, 0]].map(([u, v]) => [u ? x1 - ew : e, v ? y1 - h : t2 + 2]), plein = ([x, y]) => px.some(r => { for (let i = 0; i < r.length; i += 2) if (r[i] > x - bord && r[i] < x + ew + bord && r[i + 1] > y - bord && r[i + 1] < y + h + bord) return true; return false; }) || [0, .5, 1].some(a => [0, .5, 1].some(c => dans(px, x + ew * a, y + h * c))), libre = C4.find(c => !plein(c));
            if (libre && h < (y1 - t2) * .9) coins = Array.from({length: N}, (_, i) => [libre[0], libre[1] + i * pasV]);
            else { const nc = clamp(Math.floor((y1 - t2 + 6) / pasV), 1, nL), nr = clamp(Math.floor((x1 - e + 8) / pasH), 1, nL), A = vue1([pl[0] + ew + e * .6, pl[1], pl[2], pl[3]]), B = vue1([pl[0], pl[1], pl[2], pl[3] - eh - hl - e * .3]); if (A.pr.k * (1 + nc * .04) > B.pr.k * (1 + nr * .04)) { ({pr, px} = A); const y0 = (t2 + y1 - nc * pasV + 6) / 2; coins = Array.from({length: nc}, (_, i) => [e, y0 + i * pasV]); } else { ({pr, px} = B); const x0 = (e + x1 - nr * pasH + 8) / 2; coins = Array.from({length: nr}, (_, i) => [x0 + i * pasH, y1 - eh - hl]); } }
        }
        const id = Tard.idOf(spec, 'f'), d = trace(RV, pr.p), pxV = film ? enPx(RV, pr.p) : px; note(spec, pr, W, H);
        let s = '', sansRelief = false; const masque = c => `<path d="M-2-2H${W + 2}V${H + 2}H-2Z${d}" fill="${c}" fill-rule="evenodd"/>`;
        const fondVu = (R, pp, w, h, ident) => { // l'image de nuit, de jour, ou le relief, dans ce cadre
            if (o.vue !== 'relief') return terre(spec, o.vue, pp, w, h, nuit ? {fond: '#000000', sol: .55} : {clair: .62, contraste: 1.22});
            const P = enPx(R, pp.p).map(r => retourne(allege(r, .5))).filter(r => Math.abs(aire2(r)) > 8); if (!P.length) return `<rect width="${q(w)}" height="${q(h)}" fill="#a8bd8c"/>`; const BB = boites2(P), g = clamp(Math.max(BB[2] - BB[0], BB[3] - BB[1]) / 150, 2.5, 6), G = hauteurs(R, pp.p, [BB[0] - g * 2, BB[1] - g * 2, BB[2] + g * 2, BB[3] + g * 2], g); if (!G) { sansRelief = true; return `<rect width="${q(w)}" height="${q(h)}" fill="#a8bd8c"/>`; }
            const [a, z1] = extremes(P, G, BB), z0 = Math.max(0, a), X = peindre(spec, P, G, pp, w, h, {couleurs: 'altitude', fois: clamp(Math.max(BB[2] - BB[0], BB[3] - BB[1]) * .05, 8, 48) * clamp(Math.sqrt((z1 - z0) / 900), .35, 1) / Math.max(80, z1 - z0), z0, L: {...L0, az: 315, len: 1}, J: c => c, ombres: true, force: 1, plat: true}); return X.sol + X.ombres; };
        if (RV.length) s += pc('fond', nuit ? T('Les lumières de la nuit') : o.vue === 'jour' ? T('La Terre, de jour') : T('Le relief'), fondVu(RV, pr, W, H)) + pc('reste', T('Autour du pays'), masque(fond)) + pc('halo', T('Le halo'), lueur(id + 'h', d, pxV, W, H, {r: 24 * k, c: nuit ? '#6e96ff' : '#8ea3b5', f: nuit ? 1 : .55})) + pc('contour', T('Le contour'), `<path d="${d}" fill="none" stroke="${nuit ? '#cfdcff' : '#3a4652'}" stroke-width="${q((nuit ? 1 : 1.3) * k)}" stroke-linejoin="round"/>`);
        else s += pc('fond', T('Le fond'), `<rect width="${W}" height="${H}" fill="${fond}"/>`);
        // les lieux, la capitale et son drapeau
        const encre = nuit ? '#ffffff' : '#1d1d1f', hc = nuit ? '#04060c' : '#ffffff', hal = D.halos(spec, 'l'), max = Math.max(1, ...tot.lieux.map(l => l.n)), pris = [], nom = []; let a = '', dr = '';
        const poser = (l, P, kk, dans2) => { const r = (l === cap ? 6.2 : 3.4 + 2.6 * Math.sqrt(l.n / max)) * kk; a += pc(`lieu:${l.cle}`, l.nom, (nuit ? hal.au(P[0], P[1], r * 4.4, '#ffc43c', .9) : '') + marque('rond', P[0], P[1], r, nuit ? '#ffd35c' : '#c62f2f', nuit ? '#1b1405' : '#ffffff')); if (!dans2) { pris.push(cote(P[0], P[1], r, l.cle)); nom.push({cle: l.cle, nom: l === cap ? T('{nom} (capitale)', {nom: l.nom}) : l.nom, x: P[0], y: P[1], r: r * 1.12, s: Math.max(9.2, z * (l === cap ? 1.14 : .96)), poids: l === cap ? 1e9 : l.n}); } };
        pres.flatMap(g => g.lieux).filter(l => Q.lieux.includes(l)).map(l => [l, pr.p(l.lon, l.lat)]).filter(([, P]) => P[0] > -9 && P[0] < W + 9 && P[1] > -9 && P[1] < H + 9).sort(([x], [y]) => y.n - x.n || (x.cle < y.cle ? -1 : 1)).slice(0, 300).forEach(([l, P]) => poser(l, P, k)); if (Q.cap && !tot.lieux.includes(cap)) poser(cap, pr.p(cap.lon, cap.lat), k);
        if (Q.cap && o.plante && o.drap !== 'non') { const [x, y] = pr.p(cap.lon, cap.lat), h = Math.max(15, 24 * k), m = h * 2.05; dr = pc('mat', T('Le mât'), `<path d="M${q(x)} ${q(y)}V${q(y - m)}" fill="none" stroke="${nuit ? '#ffffff' : '#1d1d1f'}" stroke-width="${q(Math.max(1.3, 1.8 * k))}"/>`) + pc('drapeau:plante', T('Le drapeau planté'), drapeau(x, y - m, h * 1.5, h, o, nuit ? '#ffffff' : '#1d1d1f')); pris.push(cote(x, y, 4, cap.cle), [x - 2, y - m - 2, x + h * 1.5 + 2, y - m + h + 2]); }
        // les encarts des exclaves lointaines
        const vus = loin.map(g => [g, vuA(g)]).filter(([, v]) => v.length); let enc = '';
        if (nL) loin.slice(0, coins.length).forEach((g, i) => { const v = vuA(g); if (!v.length) return; const [x, y] = coins[i], p2 = plan(g.R, [ew * .1, eh * .1, ew * .9, eh * .9]), RR = v.flatMap(j => j.R), dd = trace(RR, p2.p), cle = Tard.keyOf(g.lieux[0].nom), dit = g.lieux.length > 1 ? T('Exclave : {nom} et autour', {nom: g.lieux[0].nom}) : T('Exclave : {nom}', {nom: g.lieux[0].nom}), al = a; a = ''; g.lieux.filter(l => Q.lieux.includes(l)).slice(0, 6).forEach(l => { const P = p2.p(l.lon, l.lat); poser(l, [P[0] + x, P[1] + y], k * .72, true); }); const pts = a; a = al;
            enc += pc(`encart:${cle}`, dit, `<path d="M${q(x)} ${q(y)}h${q(ew)}v${q(eh)}h${q(-ew)}Z" fill="${fond}"/><defs><clipPath id="${id}e${i}"><path d="${dd}" clip-rule="evenodd"/></clipPath></defs><g transform="translate(${q(x)} ${q(y)})"><g clip-path="url(#${id}e${i})">${fondVu(RR, p2, ew, eh)}</g><path d="${dd}" fill="none" stroke="${nuit ? '#9fb9ff' : '#3a4652'}" stroke-width="1.2" stroke-linejoin="round"/></g><path d="M${q(x)} ${q(y)}h${q(ew)}v${q(eh)}h${q(-ew)}Z" fill="none" stroke="${encre}" stroke-opacity=".8" stroke-width="1"/>` + D.mot(x + ew / 2, y + eh + hl * .52, D.largeur(dit, zl) > ew ? lignes(dit, ew * 1.04, 9.1, 1)[0] : dit, {s: D.tient(dit, ew, zl, 9.1), c: encre, halo: hc})) + pts; pris.push([x - 3, y - 3, x + ew + 3, y + eh + hl]); });
        const txt = poserNoms(nom, {W: cote2 && CA ? pl[2] + e : W, H, t: t2, b: zone.b, pris}); s += (nuit ? hal.defs() : '') + a + enc + dr + txt.map(l => pc(`nom:${l.cle}`, l.nom, D.mot(l.X, l.Y, l.nom, {s: l.s, a: l.a, c: encre, halo: hc, w: l.poids === 1e9 ? 800 : 700}))).join('');
        // sous le titre : de quoi ce pays est fait
        const nM = F.Z.filter(z1 => z1.base === MAILLES[o.maille]).length, nA = F.n - nM, [tx, ta] = titreA(spec, W), mots = [nM ? plural(nM, ...DITM[o.maille]) : '', nA ? plural(nA, 'zone à l’étranger', 'zones à l’étranger') : '', F.bouches ? plural(F.bouches, 'trou bouché', 'trous bouchés') : '', Q.exclaves.length ? plural(Q.exclaves.length, 'exclave', 'exclaves') : '', !o.idc && Q.lieux.length ? dates1(Q) : ''].filter(Boolean), res = mots.join(' · ') || T('Le pays n’existe pas encore.');
        if (film) s += pc('annee', T('L’année'), D.mot(tx, ty + zr * 1.05, String(an), {s: zr * 1.75, a: ta, w: 800, c: encre, halo: fond}));
        s += pc('resume', T('De quoi il est fait'), D.mot(tx, ty + zr * (film ? 2.75 : .8), D.tient(res, W * .92, zr, 9.2) > 9.2 ? res : lignes(res, W * .94, 9.2, 1)[0], {s: D.tient(res, W * .92, zr, 9.2), a: ta, w: 600, c: nuit ? '#c9d3ea' : '#3d4753', halo: fond})); if (CA) s += CA.svg(cote2 ? W - cw - e : e, cote2 ? t2 + Math.max(0, (H - b - t2 - CA.h) * .4) : H - b - CA.h - e * .5);
        const restent = nL ? vus.length - coins.length : 0, notes = [surTous(spec), perdus.length && {k: 'warn', text: perdus.length === 1 ? T('« {lieu} » n’est pas placé : écris son département entre parenthèses, ou sa latitude et sa longitude.', {lieu: perdus[0]}) : T('{n} lieux ne sont pas placés : écris leur département entre parenthèses, ou leur latitude et leur longitude.', {n: nb(perdus.length)})}, capPerdue && {k: 'warn', text: T('Capitale « {nom} » introuvable : c’est le lieu le plus cité qui est montré.', {nom: capPerdue})}, restent > 0 && {k: 'note', text: plural(restent, 'autre exclave n’est pas dessinée.', 'autres exclaves ne sont pas dessinées.')}, film && Q.lieux.some(l => l.p) && {k: 'note', keep: true, text: T('Pendant le film, la population est estimée entre la première et la dernière année de chaque lieu.')}, sansRelief && {k: 'note', text: T('L’app ne connaît pas le relief d’une partie du pays : elle reste unie.')}];
        return {h: H, legend: [], svg: s, desc: T('Le pays {nom} : {quoi}.', {nom: o.pays || T('de ma famille'), quoi: res}), foot: pied({k: 'note', keep: true, text: T('Le contour suit les limites d’aujourd’hui.')}, ...notes, {k: 'src', keep: true, text: [o.vue === 'relief' ? T('Altitudes : IGN, RGE ALTI® (Licence Ouverte 2.0)') : E.credit(o.vue), T('Contours : IGN, Admin Express (Licence Ouverte 2.0)'), F.Z.some(z1 => z1.base !== MAILLES[o.maille] && z1.base !== 'rond') ? '© EuroGeographics (Eurostat)' : ''].filter(Boolean).join(' · ')})};
    });
    /* ═════════ 7. Le pays en relief, posé sur la table ═════════ */
    const LUMIERES = [[.34, .22], [.52, .19], [.7, .15], [.86, .11]], CLARTES = [[1.1, .13], [1.22, .13]]; // [seuil, force] : les versants à l'ombre et au soleil
    /** les dernières vues de côté : changer un nom ou la table ne recalcule pas les montagnes */
    const VUES = new Map(), vue = (px, G, o) => { const k = [G.cle, px.length, px[0]?.length, o.fois.toFixed(6), o.z0, o.L.az, o.L.len, o.ombres, o.pas.toFixed(3), o.plat].join('|'), v = VUES.get(k); if (v) return v; const C = vueDeCote(px, G, o); while (VUES.size > 2) VUES.delete(VUES.keys().next().value); VUES.set(k, C); return C; };
    /**
     * Peint le terrain : o = {couleurs: 'altitude' | 'satellite' | 'teinte' | 'bois', teinte, fois (points d'image par mètre), z0, L, J, ombres, force, plat (vu tout droit), image: C => svg, fin}
     *   → {sol, ombres (à couper par clip), clip (le tracé : le pays vu de côté), C (la vue de côté), haut(x, y)}
     */
    function peindre(spec, px, G, pr, W, H, o) {
        const B = boites2(px), pas = clamp(Math.max(B[2] - B[0], B[3] - B[1]) / (o.fin === false ? 150 : 250), 1.8, 6), C = vue(px, G, {...o, pas}), {J, L} = o, sat = o.couleurs === 'satellite', mem = C.mem || (C.mem = new Map()), une = (k, f) => { if (!mem.has(k)) { if (mem.size > 12) mem.clear(); mem.set(k, f()); } return mem.get(k); };
        const [zmin, zmax] = une('z', () => { let a = Infinity, b = -Infinity; if (o.plat) [a, b] = extremes(px, G, B); else for (let n = 0; n < C.A.length; n++) if (C.In[n] > 0) { if (C.A[n] < a) a = C.A[n]; if (C.A[n] > b) b = C.A[n]; } return b > a ? [a, b] : [0, 1]; });
        const clip = une('clip', () => trace(px.map(r => { const x = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { x[i] = r[i]; x[i + 1] = r[i + 1] - C.haut(r[i], r[i + 1]); } return x; }), null, .3) + (o.plat ? '' : trace(auDessus(C, C.In, .98, .6, 30), null, .4)));
        const sol = sat ? o.image(C) : une(['sol', o.couleurs, o.teinte, L.nuit, L.chaud, L.dx, L.dy].join('|'), () => {
            const N = o.couleurs === 'altitude' ? etages(zmin, zmax, 15) : etages(zmin, zmax, o.couleurs === 'bois' ? 10 : 13), part = z => clamp((z - zmin) / (zmax - zmin), 0, 1), col = o.couleurs === 'altitude' ? (z, i) => parAltitude((z + (N[i] ?? zmax)) / 2) : o.couleurs === 'bois' ? (z, i) => mix(i % 2 ? '#e6cda2' : '#dcc093', '#f6e8cd', part(z)) : z => { const t = part(z); return t < .5 ? mix(fonce(o.teinte, .14), o.teinte, t * 2) : mix(o.teinte, '#ffffff', (t - .5) * 1.3); };
            return `<path d="M${q(C.x0)} ${q(C.y0)}h${q(C.nx * pas)}v${q(C.ny * pas)}h${q(-C.nx * pas)}Z" fill="${J(col(zmin, 0))}"/>` + N.map((z, i) => { const d = traits(auDessus(C, C.A, z, .6, 20)); return !d ? '' : o.couleurs === 'bois' ? `<path d="${d}" fill="#5a3d1c" fill-opacity=".2" transform="translate(${q(L.dx * 2.2)} ${q(L.dy * 2.2)})"/><path d="${d}" fill="${J(col(z, i + 1))}" stroke="${J('#a57c47')}" stroke-width=".7"/>` : `<path d="${d}" fill="${J(col(z, i + 1))}"/>`; }).join(''); });
        const ombres = une(['ombres', o.force, sat, L.nuit].join('|'), () => { const M = ferme(C, Float32Array.from(C.S, v => -v)), t1 = (F, n, c, f) => { const d = traits(auDessus(C, F, n, .7, 26)); return d ? `<path d="${d}" fill="${c}" fill-opacity="${q2(f)}"/>` : ''; }; return LUMIERES.slice().reverse().map(([t, f]) => t1(M, -t, '#1a1420', f * o.force)).join('') + CLARTES.map(([t, f]) => t1(C.S, t, sat ? '#ffe9a6' : '#ffffff', f * o.force * (1 - L.nuit * .8) * (sat ? .62 : 1))).join(''); });
        return {sol, ombres, clip, C, haut: C.haut, zmin, zmax};
    }
    /** les sommets à nommer : les plus hauts, assez loin les uns des autres (sinon ils seraient tous dans les Alpes) */
    function aNommer(px, pr, n, ecart) { const out = []; for (const s of sommets().slice().sort((a, b) => b.alt - a.alt)) { if (out.length >= n) break; const [x, y] = pr.p(s.lon, s.lat); if (dans(px, x, y) && !out.some(o => hyp(o.x - x, o.y - y) < ecart)) out.push({...s, x, y}); } return out; }

    const vhrelief = dessiner((spec, W, fs, S) => {
        const o = V.vals(spec), {H, t, b} = S, L = V.light(spec), J = D.jour(L), k = clamp(W / 900, .5, 1.6), z = Math.max(9.4, W < 520 ? fs * .86 : fs), sat = o.couleurs === 'satellite', nuit = L.nuit > .5;
        if (o.terr === 'main' && o.poser) return auDoigt(spec, W, S, 'jour');
        const G0 = pays(qui(o, spec, o.terr === 'europe' ? Math.round(o.anE || 1600) : o.an)), id = Tard.idOf(spec, 'r'), P0 = place(S, .045), ep = o.ep * k, monteMax = clamp((P0[3] - P0[1]) * .056, 11, 60) * o.haut, pr = vise(spec, W, H, G0.R, [P0[0], P0[1] + monteMax * .8, P0[2], P0[3] - ep * 1.2]); note(spec, pr, W, H);
        const px = enPx(G0.R, pr.p).map(r => retourne(allege(r, .5))).filter(r => Math.abs(aire2(r)) > 8), B = boites2(px), gr = clamp(Math.max(B[2] - B[0], B[3] - B[1]) / 170, 3, 6), G = hauteurs(G0.R, pr.p, [B[0] - gr * 2, B[1] - gr * 2, B[2] + gr * 2, B[3] + gr * 2], gr);
        if (!G) throw {dit: T('L’app ne connaît pas les altitudes de ce territoire. Choisis un territoire en France, ou installe la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois) : elle apporte le relief des pays d’Europe.')};
        // la hauteur : les montagnes montent, une plaine reste basse ; combien de fois plus que la vraie, c'est écrit dessous
        const [zmin, zmax] = extremes(px, G, B), z0 = Math.max(0, zmin), av = clamp(Number(spec.o?.avance ?? 1), 0, 1), plein = monteMax * clamp(Math.sqrt((zmax - z0) / 900), .3, 1) / Math.max(80, zmax - z0), fois = plein * doux(av), x = Math.round(plein * 1e3 / pr.k);
        const X = peindre(spec, px, G, pr, W, H, {couleurs: o.couleurs, teinte: o.teinte, fois, z0, L, J, ombres: o.ombres, force: 1, fin: av < 1 ? false : undefined, image: C => { const inv = (x, y) => { const i = clamp(Math.round((x - C.x0) / C.pas), 0, C.nx - 1), j = clamp(Math.round((y - C.y0) / C.pas), 0, C.ny - 1); return pr.inv(x, y + (C.Y[j * C.nx + i] - (C.y0 + j * C.pas))); }; return terre(spec, 'jour', {inv, k: pr.k}, W, H, {clair: .62, contraste: 1.22, relief: q2(fois * 1e5)}); }});
        const table = o.table ? o.tableC : '#ffffff', ombre = o.table && (ep > 0 || fois > 0) ? [1, .72, .46, .24].map(u => `<path d="${trace(px, (x, y) => [x + L.dx * (ep + 3 * k) * u * 1.1, y + ep + L.dy * (ep + 3 * k) * u * .5 + ep * .25 * u], .5)}" fill="#1c1206" fill-opacity="${q2(.12 * (L.op / .34))}"/>`).join('') : '';
        let s = pc('fond', o.table ? T('La table') : T('Le fond'), `<rect width="${W}" height="${H}" fill="${J(table)}"/>`) + (ombre ? pc('ombre', T('L’ombre sur la table'), ombre) : '') + (ep > 0 ? pc('tranche', T('La tranche'), tranche(spec, px, X.haut, ep, o.matiere, J, k)) : '');
        const nuance = sat && L.nuit > .02 ? `<rect width="${W}" height="${H}" fill="#0a1430" fill-opacity="${q2(L.nuit * .56)}"/>` : sat && L.chaud > .02 ? `<rect width="${W}" height="${H}" fill="#ffb05a" fill-opacity="${q2(L.chaud * .2)}"/>` : '';
        s += pc('pays', T('Le pays'), `<defs><clipPath id="${id}"><path d="${X.clip}"/></clipPath></defs><g clip-path="url(#${id})">${X.sol}${X.ombres}${nuance}</g>`);
        const bosse = ([x, y]) => [x, y - X.haut(x, y)];
        // les limites des départements, en fin blanc
        if (o.lim && pr.k > .25 && !['dep', 'com'].includes(o.terr)) { const Bz = boites2(G0.R), dep = G0.fins ? garder('limites|' + G0.fins.map(z => z.id).join(), () => limites(G0.fins.map(z => ({polys: finDep(z).map(r => [r])})))) : essaieAttend(() => garder('limites', () => limites(carte('fr-departements').zones.filter(z => !z.outre)))), T1 = dep.filter(r => { const b1 = boite(r); return b1[0] < Bz[2] && b1[2] > Bz[0] && b1[1] < Bz[3] && b1[3] > Bz[1]; }); let d = ''; T1.forEach(r => { const P = []; for (let i = 0; i < r.length; i += 2) { const p = pr.p(r[i], r[i + 1]); if (!P.length || hyp(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 1.6 || i === r.length - 2) P.push(p); } if (P.length > 1) d += D.poly(P.map(bosse), false); }); if (d) s += pc('limites', T('Les limites des départements'), `<defs><clipPath id="${id}l"><path d="${X.clip}"/></clipPath></defs><g clip-path="url(#${id}l)"><path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="${sat ? .62 : .8}" stroke-width="${q(Math.max(.7, 1 * k))}" stroke-linejoin="round"/></g>`); }
        s += D.soleil(spec, W, H, L) && pc('lueur', T('La lumière du soir'), D.soleil(spec, W, H, L)); if (L.brume > 0) s += pc('brume', T('La brume'), D.brume(spec, W, H, L, D.rnd(spec, 'brume')));
        // les noms : les plus hauts sommets, puis mes lieux
        const pris = [], nom = [], notes = [], surTable = clarte(J(table)) < 120 ? {c: '#ffffff', halo: '#0c141f'} : {c: '#1d1d1f', halo: '#ffffff'}; let a = ''; const blanc = nuit || sat || (o.couleurs === 'teinte' && clarte(o.teinte) < 120), encre = blanc ? '#ffffff' : '#1d1d1f', hal = blanc ? '#0c141f' : '#ffffff', veutS = o.noms === '' || o.noms === 'sommets', veutL = o.noms === '' || o.noms === 'lieux', dessus = P => P[0] > 4 && P[0] < W - 4 && P[1] > t && P[1] < H - b;
        if (veutS) aNommer(px, pr, W < 520 ? Math.ceil(o.nbS * .6) : o.nbS, Math.max(B[2] - B[0], B[3] - B[1]) * .085).forEach(m => { const [x, y] = bosse([m.x, m.y]), r = Math.max(3.4, 4.6 * k), cle = Tard.keyOf(m.nom); if (!dessus([x, y])) return; a += pc(`sommet:${cle}`, m.nom, `<path d="M${q(x)} ${q(y - r)}L${q(x + r * 1.1)} ${q(y + r * .8)}H${q(x - r * 1.1)}Z" fill="${encre}" stroke="${hal}" stroke-width="${q(Math.max(.8, 1.1 * k))}" stroke-linejoin="round"/>`); pris.push(cote(x, y, r, 's:' + cle)); nom.push({cle: 's:' + cle, role: `nom:${cle}`, nom: T('{nom}, {n} m', {nom: m.nom, n: nb(m.alt)}), x, y, r: r * 1.1, s: Math.max(9.2, z * .94), poids: 1e4 + m.alt}); });
        if (veutL) { const {L: ML, perdus} = mesLieux(spec), bordC = cases(px, 40), max = Math.max(1, ...ML.map(l => l.n)); ML.map(l => ({...l, P: pr.p(l.lon, l.lat)})).filter(l => dans(px, ...l.P) || presDu(bordC, ...l.P, 14 * k)).sort((x, y) => y.n - x.n || (x.cle < y.cle ? -1 : 1)).slice(0, 300).forEach(l => { const [x, y] = bosse(l.P), r = (3.6 + 2.2 * Math.sqrt(l.n / max)) * k; if (!dessus([x, y])) return; a += pc(`lieu:${l.cle}`, l.nom, marque('rond', x, y, r, '#c62f2f', '#ffffff')); pris.push(cote(x, y, r, l.cle)); nom.push({cle: l.cle, role: `nom:${l.cle}`, nom: l.nom, x, y, r: r * 1.15, s: Math.max(9.2, z), poids: 2e4 * (l.n / max)}); });
            if (perdus.length) notes.push({k: 'warn', text: perdus.length === 1 ? T('« {lieu} » n’est pas placé : écris son département entre parenthèses, ou sa latitude et sa longitude.', {lieu: perdus[0]}) : T('{n} lieux ne sont pas placés : écris leur département entre parenthèses, ou leur latitude et leur longitude.', {n: nb(perdus.length)})}); notes.push(surTous(spec)); }
        const vusN = new Set(); s += a + poserNoms(nom, {W, H, t, b, pris}).map(l => { const cle = vusN.has(l.role) ? l.role + '-m' : l.role; vusN.add(cle); const cx = (l.B[0] + l.B[2]) / 2, dehors = !dans(px, cx, l.Y) && !dans(px, cx, l.Y + X.haut(cx, l.Y)); return pc(cle, l.nom, D.mot(l.X, l.Y, l.nom, {s: l.s, a: l.a, ...(dehors ? surTable : {c: encre, halo: hal})})); }).join(''); // un nom posé sur la table prend la couleur qui s'y lit
        return {h: H, legend: [], svg: s, desc: T('{nom} en relief, comme une maquette posée sur une table.', {nom: G0.nom || T('Une forme dessinée à la main')}), foot: pied(plein > 0 && {k: 'note', keep: true, text: x > 1 ? T('Le relief est accentué pour bien se voir : environ {n} fois.', {n: nb(x)}) : T('Le relief est accentué pour bien se voir.')}, G0.note && {k: 'note', keep: true, text: G0.note}, G.part < .985 && {k: 'note', keep: true, text: T('Hors de la France d’aujourd’hui, l’app ne connaît pas les altitudes : c’est dessiné à plat.')}, ...notes, {k: 'src', keep: true, text: [sat ? E.credit('jour') : '', G.src === 'fin' ? T('Altitudes : Copernicus DEM GLO-90 (grille de 30″), © DLR / Airbus, Copernicus.') : T('Altitudes : IGN, RGE ALTI® (Licence Ouverte 2.0)'), G0.attr].filter(Boolean).join(' · ')})};
    });

    /* ═════════ Dans la fenêtre du diagramme ═════════
     * Les petits blocs des réglages (blocs.terr, blocs.fine, blocs.annees), les noms proposés, et les points posés en cliquant sur l'image. */
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])), hasDom = typeof document !== 'undefined' && typeof document.addEventListener === 'function';
    const invite = () => { try { return !!E.invite(); } catch (_) { return true; } }, aide = s => `<p class="ui-hint">${esc(s)}</p>`;
    const bouton = (k, dit, o = {}) => `<button type="button" class="button small${o.seul ? '' : ' secondary'}" data-vha="${k}"${o.v !== undefined ? ` data-v="${esc(o.v)}"` : ''}>${esc(dit)}</button>`;
    /** une fonction qui demande des fichiers : on les attend, puis on recommence */
    async function pret(f) { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!e?.attend) throw e?.dit ? new Error(e.dit) : e; await e.attend; } } throw new Error(T('Un fichier de l’app n’a pas pu être lu : rien n’est perdu, recharge la page puis réessaie.')); }
    /** comme dans un dessin : ce qui manque se fait attendre, le reste ne casse rien */
    const essaieAttend = f => { try { return f(); } catch (e) { if (e?.attend) throw e; return []; } };
    const essaie = (f, sinon) => { try { return f(); } catch (e) { return sinon; } };
    const blocs = {
        /** sous « Son nom » : ce qu'on peut écrire, et quand le pays existait */
        terr(s) {
            const o = V.vals(s), nom = String(o.nom || '').trim() || EXEMPLE[o.terr] || '';
            if (o.terr === 'main') return aide(T('Coche « Poser les points sur l’image », puis clique : chaque clic ajoute un point, dans l’ordre du tour. Tu peux aussi les écrire dans le tableau « Ma forme ».')) + (invite() ? '' : `<p>${bouton('point-moins', T('↶ Retirer le dernier point'))} ${bouton('point-zero', T('Recommencer la forme'))}</p>`);
            if (o.terr === 'com') return aide(T('Écris la commune, et son département quand plusieurs portent ce nom : « Ussel (Corrèze) ».'));
            if (o.terr === 'europe') { const L = essaie(() => vie(nom), []), P = []; L.forEach(([y, , a], i) => { const fin = L[i + 1] ? L[i + 1][0] : 2019; if (!a) return; const z = P[P.length - 1]; if (z && z[1] === y) z[1] = fin; else P.push([y, fin]); }); return aide(T('Commence à écrire : l’app propose les pays de cette année-là.') + (P.length ? ' ' + T('« {nom} » est sur les cartes : {quand}.', {nom, quand: P.map(([a, b]) => `${a}–${b}`).join(', ')}) : '')); }
            return NOMME(o.terr) ? aide(T('Commence à écrire : l’app propose les noms de sa liste.')) : '';
        },
        /** une image plus fine : seulement sur un clic, rangée ensuite dans le diagramme */
        fine(s) {
            if (invite()) return ''; const L = FINES[s?.kind]?.(V.vals(s)) || [], a = Object.values(s?.o?.vhImgs || {}).map(p => p?.s).filter(x => E.SOURCES[x]); if (!L.length && !a.length) return '';
            return (L.length ? `<p>${L.map(k => bouton('fine', '⤓ ' + T(E.SOURCES[k].nom), {v: k})).join(' ')}</p>` + aide(T('Une image plus fine de ce cadre, demandée une seule fois à {sites}, seulement quand tu cliques. Elle est rangée dans le diagramme : ensuite, plus rien n’est demandé.', {sites: [...new Set(L.map(k => E.SOURCES[k].site))].join(' / ')})) : '')
                + (a.length ? `<p>✓ ${esc(T('Image fine rangée dans ce diagramme : {nom}.', {nom: [...new Set(a.map(k => T(E.SOURCES[k].nom)))].join(', ')}))} ${bouton('fine-non', T('La retirer'))}</p>` : '');
        },
        /** ce que le film montre, et où régler sa vitesse */
        annees(s) {
            const o = V.vals(s), C = essaie(() => changements(o), []); return aide(T('Vitesse, boucle, première et dernière année, pas : dans la barre ▶ sous l’image.'))
                + (C.length ? `<details><summary>${esc(plural(C.length, 'date importante', 'dates importantes'))}</summary><ul>${C.map(([y, d]) => `<li>${invite() ? esc(d) : `<button type="button" class="link-button" data-vha="an" data-v="${y}">${esc(d)}</button>`}</li>`).join('')}</ul></details>` : '');
        },
        /** ce que l'app a réuni, et ce qu'elle a laissé dehors */
        famille(s) {
            const o = V.vals(s), r = essaie(() => { const bf = fold(o.br), {L} = mesLieux({...s, rows: (s.rows || []).filter(x => !bf || fold(x?.br) === bf)}); return L.length ? familleDe(L, {maille: o.maille, min: o.min, trous: o.trous}) : null; }, null);
            return aide([r && T('Réunies : {n} zones, sur {total} où il s’est passé quelque chose.', {n: nb(r.n), total: nb(r.toutes)}), o.maille === 'canton' && T('Une ville partagée entre plusieurs cantons compte pour une seule zone.'), T('Après avoir changé l’époque, refais « Partir des données » : les événements de ces années-là sont recomptés.')].filter(Boolean).join(' '));
        },
        /** où sont la direction de la lumière et la longueur des ombres */
        lumiere: () => aide(T('D’où vient la lumière, longueur et force des ombres : dans « 🛰 Vue d’en haut », partie Lumière.')),
        /** les branches du tableau, et les lieux les plus cités : un clic suffit */
        branches(s) { const L = [...new Set((s.rows || []).map(r => String(r?.br ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr')).slice(0, 14); return invite() || !L.length ? '' : aide(T('Dans ton tableau :')) + `<p>${[['', T('Toutes')], ...L.map(x => [x, x])].map(([v1, n]) => bouton('mot', n, {v: 'br|' + v1})).join(' ')}</p>`; },
        capitale(s) { const L = essaie(() => mesLieux(s).L.sort((a, b) => b.n - a.n || (a.cle < b.cle ? -1 : 1)).slice(0, 6), []); return invite() || !L.length ? '' : `<p>${L.map(l => bouton('mot', l.nom, {v: 'cap|' + l.nom})).join(' ')}</p>`; },
        /** le drapeau dessiné soi-même */
        drapeau: () => aide(T('Pour ton propre drapeau : « 🎨 Refaire le dessin », touche le drapeau, puis mets à sa place une image ou un dessin fait dans l’app. Il reste planté sur la capitale.')),
    };
    const NOMME = t => !!EXEMPLE[t];
    /** les images fines utiles à une sorte, selon ce qu'elle montre */
    const FINES = {vhpays: o => (o.dessin === 'photo' ? ['nuit'] : []), vhfamille: o => (o.vue === 'nuit' ? ['nuit'] : o.vue === 'jour' ? ['jour', 'photo'] : []), vhrelief: o => (o.couleurs === 'satellite' ? ['jour', 'photo'] : [])};
    /** la dernière carte dessinée : pour demander l'image fine du même cadre */
    let dernier = null; const note = (spec, pr, W, H) => { dernier = {kind: spec.kind, pr, W, H}; };

    /** les points de « Ma forme », tels qu'ils sont écrits */
    const points = spec => (Array.isArray(spec.forme) ? spec.forme : []).map(r => [num(r?.lat), num(r?.lon)]).filter(([a, b]) => a !== null && b !== null && Math.abs(a) <= 85 && Math.abs(b) <= 180);
    /** la carte où l'on pose les points : la France, l'Europe ou le monde, selon où ils sont (elle ne bouge pas quand on en ajoute un) */
    function carteAuDoigt(spec, W, H) { const P = points(spec), tient = ([a, b, c, d]) => P.every(([la, lo]) => lo >= a && lo <= c && la >= b && la <= d), B = [[-5.6, 41.1, 10, 51.4], [-25, 34, 45, 71], [-170, -58, 178, 80]].find(tient) || [-170, -58, 178, 80]; return vise(spec, W, H, [Float64Array.from([B[0], B[1], B[2], B[1], B[2], B[3], B[0], B[3]])], [W * .03, H * .1, W * .97, H * .92]); }
    function auDoigt(spec, W, S, genre) {
        const {H} = S, P = points(spec), pr = carteAuDoigt(spec, W, H), z = clamp(W / 62, 9.4, 15), X = P.map(([la, lo]) => pr.p(lo, la)), nuit = genre === 'nuit', FRc = essaie(() => trace(pays({t: 'auj'}).R, pr.p, .8), '');
        const dit = P.length < 3 ? T('Clique sur l’image pour poser les points de ta forme : il en faut au moins trois.') : T('{n} points posés. Continue le tour, ou décoche « Poser les points sur l’image » pour voir la découpe.', {n: P.length}), L = lignes(dit, W * .86, z * 1.15, 3);
        return {h: H, legend: [], desc: dit, svg: pc('fond', T('La carte où poser les points'), terre(spec, genre, pr, W, H, nuit ? {sol: 1} : {}) + (FRc ? `<path d="${FRc}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1"/>` : ''))
            + (X.length ? pc('contour', T('Ma forme'), `<path d="${D.poly(X, X.length > 2)}" fill="#ffc43c" fill-opacity="${X.length > 2 ? .22 : 0}" stroke="#ffc43c" stroke-width="2" stroke-linejoin="round"/>` + X.slice(0, 400).map(([x, y], i) => `<circle cx="${q(x)}" cy="${q(y)}" r="${q(i === X.length - 1 ? z * .5 : z * .32)}" fill="${i === X.length - 1 ? '#ffffff' : '#ffc43c'}" stroke="#141414" stroke-width="1"/>`).join('')) : '')
            + pc('date', T('Quoi faire'), L.map((l, i) => D.mot(W / 2, H - S.b - z * (1.1 + (L.length - 1 - i) * 1.5), l, {s: z * 1.15})).join('')), foot: pied({k: 'src', keep: true, text: E.credit(genre)})};
    }

    if (hasDom) {
        const deLui = el => { const dlg = el?.closest?.('.h-dg-dlg'), prev = dlg?.querySelector?.('[data-dg-preview]'), api = prev?._vhaApi, spec = api?.spec?.(); return spec && SORTES.includes(spec.kind) ? {dlg, prev, api, spec} : null; };
        const dire = (m, k) => root.LCNDA_APP?.toast?.(m, k), change = (Z, f) => { if (invite()) return; Z.spec.o = Z.spec.o || {}; f(Z.spec, Z.spec.o); Z.api.changed(); };
        const FAIRE = {
            'point-moins': Z => change(Z, s => { s.forme = (Array.isArray(s.forme) ? s.forme : []).filter(r => num(r?.lat) !== null || num(r?.lon) !== null).slice(0, -1); }),
            'point-zero': Z => { const avant = JSON.stringify(Z.spec.forme || []); change(Z, (s, o) => { s.forme = []; o.poser = true; }); root.LCNDA_APP?.undoToast?.(T('Forme effacée : clique sur l’image pour poser les points'), {undo: () => { Z.api.spec().forme = JSON.parse(avant); Z.api.changed(); }}); },
            an: (Z, b) => change(Z, (s, o) => { const y = Number(b.dataset.v), e = V.vals(s).terr === 'europe'; o[e ? 'anE' : 'an'] = e ? String(y) : y; }),
            mot: (Z, b) => { const [k, ...v] = b.dataset.v.split('|'); change(Z, (s, o) => { if (k === 'br' || k === 'cap') { o[k] = v.join('|'); if (!o[k]) delete o[k]; } }); },
            'fine-non': Z => change(Z, (s, o) => { delete o.vhImgs; }),
            async fine(Z, b) {
                const k = b.dataset.v, dit = b.textContent; if (invite()) return; b.disabled = true; try {
                    dernier = null; await pret(() => { const s = ext.diagramRender.svg(Z.spec, 1200); if (/data-geo-wait=/.test(s)) throw {attend: new Promise(r => setTimeout(r, 250))}; return s; }); if (!dernier) throw new Error(T('Attends que la carte soit dessinée, puis réessaie.'));
                    const B = E.vue(dernier.pr, dernier.W, dernier.H); await E.fine(Z.spec, k, B, {px: 1300, sur: x => { b.textContent = T('Chargement : {n} %', {n: Math.round(x * 100)}); }}); Z.api.changed(); dire(T('Image plus fine rangée dans le diagramme.'));
                } catch (e) { dire(e?.message || String(e), 'error'); } finally { b.disabled = false; b.textContent = dit; }
            },
        };
        document.addEventListener('click', e => {
            const b = e.target?.closest?.('[data-vha]'); if (b) { const Z = deLui(b); if (Z && FAIRE[b.dataset.vha]) { e.preventDefault(); FAIRE[b.dataset.vha](Z, b); } return; }
            const svg = e.target?.closest?.('[data-dg-preview] svg'), Z = svg && deLui(svg); if (!Z || invite()) return; const o = V.vals(Z.spec); if (o.terr !== 'main' || !o.poser) return;
            const ajoute = (lon, lat) => { if (Number.isFinite(lon) && Number.isFinite(lat)) change(Z, s => { const L = (Array.isArray(s.forme) ? s.forme : []).filter(x => num(x?.lat) !== null && num(x?.lon) !== null); if (L.length < 400) s.forme = [...L, {lat: String(Math.round(lat * 1e3) / 1e3), lon: String(Math.round(lon * 1e3) / 1e3)}]; }); };
            if (V.plat?.(Z.spec)) { // un plan à plat : la carte est dans son plateau, on part de sa place à l'écran
                const g = svg.querySelector('[data-pc="pays"]'), c = g?.querySelector('rect'), m = g?.getScreenCTM?.(); if (!c || !m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), w = Number(c.getAttribute('width')), h = Number(c.getAttribute('height')); if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) return; ajoute(...carteAuDoigt(Z.spec, w, h).inv(p.x, p.y)); return;
            }
            const v = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), r = svg.getBoundingClientRect(); if (!(v[2] > 0 && r.width > 0)) return; const W = v[2], H = V.size(Z.spec, W).H, [lon, lat] = carteAuDoigt(Z.spec, W, H).inv((e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * v[3]); ajoute(lon, lat);
        });
        // « Son nom » : la liste des noms possibles, faite quand on arrive dans la case
        document.addEventListener('focusin', async e => {
            const i = e.target; if (!i?.matches?.('input[data-opt="nom"]')) return; const Z = deLui(i); if (!Z) return; const o = V.vals(Z.spec), id = 'vha-noms', L = await pret(() => nomsDe({t: o.terr, an: o.anE})).catch(() => []); let d = Z.dlg.querySelector('#' + id); if (!d) { d = document.createElement('datalist'); d.id = id; Z.dlg.append(d); } d.innerHTML = L.slice(0, 1200).map(n => `<option value="${esc(n)}"></option>`).join(''); i.setAttribute('list', id);
        });
    }
    /** après chaque dessin de l'aperçu : les petits blocs disent ce qui est vrai maintenant */
    function apres(prev, api) { const dlg = prev?.closest?.('.h-dg-dlg'), s = api?.spec?.(); dlg?.querySelectorAll?.('[data-vha-bloc]').forEach(el => { const h = blocs[el.dataset.vhaBloc]?.(s) || ''; if (el._vha !== h) { const ouvert = el.querySelector('details')?.open; el._vha = h; el.innerHTML = h; const d = el.querySelector('details'); if (d && ouvert) d.open = true; } }); }

    /* ═════════ « Partir des données » ═════════
     * Les événements qui ont un lieu et une année ; jamais un vivant (ni un mariage avec un vivant), jamais une fiche confidentielle. */
    async function arbre(quoi, gens = 12) {
        const H = ext.diagramLot17.H, B = await H.base(), tous = quoi === 'all', rac = tous ? null : H.rootOf(B), S = tous ? null : H.sosaOf(B, rac, gens), de = new Map();
        // la branche d'un ancêtre : le nom du grand-parent dont il descend ; un vivant n'est pas nommé
        const nomB = s => { while (s > 7) s >>= 1; if (s < 4) return ''; const p = S.get(s); return p && !B.isLiving(p) && p.l ? titre(p.l) : T(s < 6 ? 'Côté père' : 'Côté mère'); };
        if (S) S.forEach((p, s) => { if (s > 1 && !de.has(p.id)) de.set(p.id, s); }); const cpt = new Map(); if (tous) B.people.forEach(p => { if (!B.isLiving(p) && p.l) cpt.set(fold(p.l), (cpt.get(fold(p.l)) || 0) + 1); });
        const grands = new Set([...cpt].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 9).map(x => x[0])), bon = id => { const p = B.byId.get(id); return p && !B.isLiving(p) && (tous || de.has(id)) ? p : null; };
        const br = p => (tous ? (p.l && grands.has(fold(p.l)) ? titre(p.l) : '') : nomB(de.get(p.id))), out = [], mettre = (p, an, lieu, genre) => { const ll = B.ll(lieu), nom = B.placeName(lieu); if (ll && nom) out.push({nom, lat: ll[0], lon: ll[1], an: Number.isFinite(an) ? an : null, qui: [p.id], br: br(p), genre}); };
        if (quoi === 'births') B.events.forEach(([id, an, g, lieu]) => { const p = bon(id); if (p && g === 'birth') mettre(p, an, lieu, g); });
        else { B.events.forEach(([id, an, g, lieu]) => { const p = bon(id); if (p) mettre(p, an, lieu, g); }); B.couples.forEach(([a, b, an, lieu]) => { const x = bon(a), y = bon(b), X = B.byId.get(a), Y = B.byId.get(b); if ((x || y) && !B.isLiving(X) && !B.isLiving(Y)) { mettre(x || y, an, lieu, 'marriage'); if (out.length && x && y) out[out.length - 1].qui = [a, b]; } }); }
        if (!out.length) throw new Error(quoi === 'births' ? T('Aucune naissance de tes ancêtres n’a un lieu placé sur la carte : ouvre Lieux, puis place les plus cités.') : T('Aucun événement n’a un lieu placé sur la carte : ouvre Lieux, puis place les plus cités.'));
        return {B, S, ev: out};
    }
    const titre = s => String(s || '').toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    /** « Tulle, 19000, Corrèze, France » → « Tulle (Corrèze) » : court, et sans confondre deux communes du même nom */
    const nomCourt = s => { const L = String(s || '').split(',').map(x => x.trim()).filter(x => x && !/^\d[\dAB]?\d*$/i.test(x) && !/^france$/i.test(x)); return L.length > 1 ? `${L[0]} (${L[1].replace(/[()]/g, '')})` : L[0] || ''; };
    /** les lieux de ces événements, les plus cités d'abord : [{lieu, n, br, de, a, lat, lon, qui}] */
    function parLieu(ev, max = 120) {
        const M = new Map(); ev.forEach(e => { const nom = nomCourt(e.nom), k = Tard.keyOf(nom); let o = M.get(k); if (!o) M.set(k, o = {lieu: nom, n: 0, B: new Map(), de: null, a: null, lat: e.lat, lon: e.lon, qui: new Set()}); o.n++; if (e.br) o.B.set(e.br, (o.B.get(e.br) || 0) + 1); if (e.an !== null) { o.de = o.de === null ? e.an : Math.min(o.de, e.an); o.a = o.a === null ? e.an : Math.max(o.a, e.an); } e.qui.forEach(i => o.qui.add(i)); });
        const L = [...M.values()].sort((a, b) => b.n - a.n || (a.lieu < b.lieu ? -1 : 1)); return {tous: L.length, L: L.slice(0, max).map(o => ({...o, br: [...o.B].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] || ''}))};
    }
    const r3 = v => String(Math.round(v * 1e3) / 1e3), ecrit = o => ({lieu: o.lieu, n: String(o.n), br: o.br, de: o.de === null ? '' : String(o.de), lat: r3(o.lat), lon: r3(o.lon)});
    /** l'année de départ et de fin du film : celles des lieux, dans les bornes du territoire */
    const filmDe = L => { const Y = L.flatMap(o => [o.de, o.a]).filter(y => y !== null); return Y.length ? {from: Math.min(...Y), to: Math.max(...Y, Math.min(...Y) + 10), step: Math.max(1, Math.ceil((Math.max(...Y) - Math.min(...Y)) / 60))} : null; };
    async function vhpaysDe(spec, k) {
        const {ev} = await arbre(k), {L, tous} = parLieu(ev, 300), o = {...(spec.o || {}), title: k === 'all' ? T('Les lieux de la famille, vus de nuit') : k === 'births' ? T('Là où sont nés mes ancêtres, vu de nuit') : T('Les lieux de mes ancêtres, vus de nuit')}, f = filmDe(L); if (f) o.time = {...(o.time || {}), ...f, from: Math.max(DEPART, f.from), to: Math.max(DEPART + 10, f.to)};
        return {...spec, rows: L.map(ecrit), o: combien(o, tous, L.length)};
    }
    /** combien de lieux en tout, quand on n'a gardé que les plus cités (écrit sur l'image) */
    const combien = (o, tous, n) => { const x = {...o}; delete x.sur; if (tous > n) x.sur = tous; return x; };
    /** le nom du pays : celui de la ligne des pères (jamais lu sur un vivant), sinon le nom le plus porté */
    function nomDuPays(B, S, ev) {
        const bon = p => p && !B.isLiving(p) && String(p.l || '').trim(); if (S) for (let s = 1; s < 4096; s *= 2) if (bon(S.get(s))) return S.get(s).l.toLocaleUpperCase('fr');
        const M = new Map(), vus = new Set(); ev.forEach(e => e.qui.forEach(i => { if (vus.has(i)) return; vus.add(i); const p = B.byId.get(i); if (bon(p)) { const k = p.l.toLocaleUpperCase('fr'); M.set(k, (M.get(k) || 0) + 1); } })); return [...M].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] || '';
    }
    async function vhfamilleDe(spec, k) {
        const v = V.vals(spec), {B, S, ev: tout1} = await arbre(k), libre = v.eA === null && v.eB === null, ev = libre ? tout1 : tout1.filter(e => e.an !== null && e.an >= (v.eA ?? -9999) && e.an <= (v.eB ?? 9999)); if (!ev.length) throw new Error(T('Aucun événement placé sur la carte entre ces deux années : élargis l’époque, ou laisse-la vide.'));
        // chaque personne compte une fois, là où sa vie laisse le plus de traces
        const M = new Map(), P = new Map(); ev.forEach(e => { const c = Tard.keyOf(nomCourt(e.nom)); e.qui.forEach(i => { let m = M.get(i); if (!m) M.set(i, m = new Map()); m.set(c, (m.get(c) || 0) + 1); }); }); M.forEach(m => { const c = [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]; P.set(c, (P.get(c) || 0) + 1); });
        const {L, tous} = parLieu(ev, 600), o = {...(spec.o || {})}, f = filmDe(L), ex = String(o.pays || '').trim(); if (!ex || ex === 'MAZAUD') o.pays = nomDuPays(B, S, ev) || T('Ma famille'); o.title = k === 'all' ? T('Si toute la famille était un pays') : k === 'births' ? T('Le pays où sont nés mes ancêtres') : T('Si ma famille était un pays'); if (f) o.time = {...(o.time || {}), ...f}; delete o.cap;
        return {...spec, o: combien(o, tous, L.length), rows: L.map(x => { const {n, br, de: d, lat, lon, lieu} = ecrit(x); return {lieu, n, p: String(P.get(Tard.keyOf(x.lieu)) || 0), br, de: d, a: x.a === null ? '' : String(x.a), lat, lon}; })};
    }
    async function vhreliefDe(spec, k) {
        const {ev} = await arbre(k), {L, tous} = parLieu(ev, 300); return {...spec, rows: L.map(x => { const {lieu, n, lat, lon} = ecrit(x); return {lieu, n, lat, lon}; }), o: combien({...(spec.o || {}), title: k === 'all' ? T('Le pays de la famille, en relief') : k === 'births' ? T('Le pays où sont nés mes ancêtres, en relief') : T('Le pays de mes ancêtres, en relief')}, tous, L.length)};
    }

    const SORTES = ['vhpays', 'vhfamille', 'vhrelief'];
    Tard.fill('haut-a', {vhpays: {render: vhpays, from: vhpaysDe}, vhfamille: {render: vhfamille, from: vhfamilleDe}, vhrelief: {render: vhrelief, from: vhreliefDe}});
    ext.diagramHautA = {pays, noms, nomsDe, fondre, reunir, couper, pousse, morceaux, dans, aire2, km2, surface, plan, trace, lueur, allege, enPx, annees, aLAnnee, changements, tenir, mesLieux, centreDe, carteDe, anciennes, modernes, nomsEurope, france, blocs, apres, pret, dessiner, points, carteAuDoigt, drapeau, familleDe, plusHaut, identite, limites};
})();
