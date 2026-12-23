/* LCNDA — 🛰 Diagrammes « vus d'en haut », lot b : les lumières et le ciel (le dessin ; la déclaration est dans heritage-diagram-haut-b-def.js).
 * Chargé à la demande (groupe haut-b), après app-vue-haut-dessin.js et app-vue-haut-terre.js.
 *   vhlumieres  les lieux de la famille, la nuit · vhsiecles  la France de nuit, commune par commune (Insee) · vhglobe  la Terre à l'heure d'un acte · vhmeteo  la météo de la famille
 * Données livrées avec l'app, lues seulement quand un de ces dessins en a besoin (rien n'est demandé à Internet) :
 *   assets/data/cc-communes.json.gz                         le nom et le centre des communes (déjà dans l'app)
 *   assets/data/vue-terre/population-communes.json.gz       les habitants de chaque commune, 1876-2025 (scripts/build-vue-terre-population.py, LICENCES-population.txt)
 *   assets/data/geo/metros-monde.json                       les grandes villes du monde (déjà dans l'app) ; assets/data/stars-hyg.json : les étoiles (déjà dans l'app)
 * Pour les essais : ext.vuHautB = {population, habitants, trouve, heureDe, moment, haut, temps, bulletin, …}
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, Tard = ext.diagramTard, V = ext.vuHaut, GC = ext.diagramCartes, L17 = ext.diagramLot17?.H;
    if (!Tard || !V?.dessin || !V?.terre || !GC || !L17) return;
    const D = V.dessin, E = V.terre, {pc, keyOf, idOf} = Tard, {q, q2, esc, clamp, lerp, mix, mot, rgb, hex} = D, RAD = Math.PI / 180, TAU = Math.PI * 2;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP, {rowsOf, str} = L17;
    const nf = n => (root.LCNDA_I18N?.fmtNumber ? root.LCNDA_I18N.fmtNumber(Math.round(n)) : new Intl.NumberFormat('fr-FR').format(Math.round(n)));
    const nf1 = n => (root.LCNDA_I18N?.fmtNumber ? root.LCNDA_I18N.fmtNumber(Math.round(n * 10) / 10) : new Intl.NumberFormat('fr-FR').format(Math.round(n * 10) / 10));
    const an4 = y => String(Math.round(y));
    const cle = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte').trim();
    const cleLieu = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); // la clé de spec.places (heritage-diagram-cartes.js)
    const anDe = v => { const m = String(v ?? '').match(/-?\d{3,4}/); return m ? Number(m[0]) : null; };
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    /** « Valence (Drôme) », « Tulle, Corrèze, France » → Valence, Tulle */
    const court = s => str(s, 90).replace(/\s*\([^)]*\)\s*$/, '').split(/\s*,\s*/)[0].trim() || str(s, 40);
    /** « à Tulle », « au Mans », « aux Sables-d'Olonne » (en français) */
    const aLieu = n => { const fr = !root.LCNDA_I18N?.lang || root.LCNDA_I18N.lang === 'fr'; if (fr && /^Le /.test(n)) return 'au ' + n.slice(3); if (fr && /^Les /.test(n)) return 'aux ' + n.slice(4); return T('à {place}', {place: n}); };

    /* ═════════ Les données livrées avec l'app ═════════ */
    const DONNEES = new Map();
    /** un fichier de assets/data, lu une fois : {v, err, p} */
    function donnee(nom) {
        const deja = DONNEES.get(nom); if (deja) return deja; const o = {v: null, err: false, p: null}; DONNEES.set(nom, o);
        o.p = (async () => {
            const r = await fetch('assets/data/' + nom, {credentials: 'same-origin'}); if (!r.ok) throw new Error(String(r.status));
            const b = await r.arrayBuffer(), u = new Uint8Array(b, 0, Math.min(2, b.byteLength)), gz = u[0] === 0x1f && u[1] === 0x8b;
            o.v = JSON.parse(gz ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(b));
        })().catch(() => { o.err = true; });
        return o;
    }
    const COM = () => donnee('cc-communes.json.gz'), POP = () => donnee('vue-terre/population-communes.json.gz'), VIL = () => donnee('geo/metros-monde.json'), ETO = () => donnee('stars-hyg.json');
    /** ce qui manque encore, en une promesse ; null si tout est là (un fichier en panne n'est pas attendu deux fois) */
    const manque = list => { const l = list.filter(x => x && !x.v && !x.err); return l.length ? Promise.all(l.map(x => x.p)) : null; };
    const enPanne = new Set();
    /** les fonds de carte de l'app (diagramCartes) : null s'ils sont là */
    function fonds(ids) { const l = ids.filter(id => id && !GC.loaded(id) && !enPanne.has(id)); return l.length ? Promise.all(l.map(id => GC.load(id).catch(() => { enPanne.add(id); }))) : null; }
    const attendre = (spec, W, H, p, msg) => Tard.attendre(spec, W, H, p, msg || T('Chargement des lieux…'));

    /* ═════════ La population des communes, 1876-2025 (Insee) ═════════
     * Le fichier est serré (scripts/build-vue-terre-population.py le décrit) : le premier recensement par taille, puis ce qui change d'un recensement à l'autre. */
    let PO = null;
    function population() {
        if (PO) return PO; const F = POP().v; if (!F) return null;
        const NS = 91, MI = 45, val = c => { const k = c - 35; return k > 57 ? k - 1 : k; }; // les 91 signes : de 35 à 126, sans 92
        const S6 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', v6 = new Uint8Array(128); for (let i = 0; i < 64; i++) v6[S6.charCodeAt(i)] = i;
        const codes = []; Object.keys(F.codes).sort().forEach(d => { const s = F.codes[d]; let c = 0; for (let i = 0; i < s.length; i++) { let g = val(s.charCodeAt(i)); if (g === NS - 1) { g = val(s.charCodeAt(i + 1)) * NS + val(s.charCodeAt(i + 2)); i += 2; } c += g + 1; codes.push(d + String(c).padStart(5 - d.length, '0')); } });
        const n = codes.length, R = F.ans.length, P = new Int32Array(n * R), r = F.r; let pos = 0;
        const bits = k => { let x = 0; for (let i = 0; i < k; i++, pos++) if (v6[r.charCodeAt((pos / 6) | 0)] >> (pos % 6) & 1) x += 2 ** i; return x; };
        for (let i = 0; i < n; i++) { const k = val(F.k0.charCodeAt(i)); P[i * R] = 2 ** k + bits(k) - 1; }
        const at = F.q.map(() => 0); let xp = 0;
        for (let t = 1; t < R; t++) for (let i = 0; i < n; i++) { const a = P[i * R + t - 1], k = 31 - Math.clz32(a + 1), z = val(F.q[k].charCodeAt(at[k]++)); P[i * R + t] = a + (z === NS - 1 ? F.x[xp++] : (z - MI) * 2 ** F.m[k] + bits(F.m[k])); }
        const rang = new Map(codes.map((c, i) => [c, i])), dep = codes.map(c => (c.startsWith('97') ? c.slice(0, 3) : c.slice(0, 2)));
        return (PO = {n, R, P, codes, rang, dep, ans: F.ans, depuis: F.depuis || {}, corse: F.corse, deps: F.dep, plus: F.plus || {}, source: F.source, url: F.url});
    }
    /** une valeur entre deux années connues, en ligne droite */
    const entre = (ans, vals, y) => { if (y <= ans[0]) return vals[0]; for (let i = 1; i < ans.length; i++) if (y <= ans[i]) return vals[i - 1] + (vals[i] - vals[i - 1]) * (y - ans[i - 1]) / (ans[i] - ans[i - 1]); return vals[vals.length - 1]; };
    /** la part de 1876 (de 1936 pour la Corse) qu'avait un département, une année d'avant les chiffres par commune ; null : on ne sait pas */
    function indice(po, dep, y) {
        if (dep === '2A' || dep === '2B') return po.corse ? entre([...po.corse.ans, 1936], [...po.corse.v, 1000], y) / 1000 : null;
        const v = po.deps?.v?.[dep]; return v ? entre([...po.deps.ans, 1876], [...v, 1000], y) / 1000 : null;
    }
    const COMMENT = ['compte', 'calcul', 'estime', 'inconnu'];
    /** les habitants d'une commune (son rang) une année : [nombre, comment on le sait (COMMENT)] */
    function habitantsDe(po, i, y) {
        const {P, R, ans} = po, d = po.dep[i], debut = po.depuis[d] || ans[0]; y = clamp(y, 1801, 2025);
        if (y < debut) { const k = indice(po, d, y); if (k === null || !(d in {'2A': 1, '2B': 1}) && debut > ans[0]) return [0, 3]; return [P[i * R + ans.indexOf(debut)] * k, 2]; }
        let t = 0; while (t < R - 1 && ans[t + 1] <= y) t++; if (ans[t] === y || t === R - 1) return [P[i * R + t], 0];
        return [P[i * R + t] + (P[i * R + t + 1] - P[i * R + t]) * (y - ans[t]) / (ans[t + 1] - ans[t]), 1];
    }
    /** les habitants d'une commune par son code Insee (Paris : la somme de ses arrondissements) */
    function habitants(code, y) {
        const po = population(); if (!po) return null; if (code === '75056') { let s = 0, c = 0; for (let k = 1; k <= 20; k++) { const x = habitantsDe(po, po.rang.get('751' + String(k).padStart(2, '0')), y); s += x[0]; c = Math.max(c, x[1]); } return {n: Math.round(s), comment: COMMENT[c]}; }
        const i = po.rang.get(code); if (i === undefined) return null; const [n, c] = habitantsDe(po, i, y); return {n: Math.round(n), comment: COMMENT[c]};
    }

    /* ═════════ Trouver un lieu : « Ussel (Corrèze) », « 19275 », « Québec 46.81, -71.21 » ═════════ */
    let CAR = null, VILLES = null; const TROUVES = new Map();
    function carnet() {
        const c = COM().v?.c, plus = POP().v?.plus; if (!c) return null; if (CAR && CAR.plus === !!plus) return CAR;
        const m = new Map(), add = (code, v) => { const k = cle(v[0]), e = {code, nom: v[0], lat: Number(v[1]), lon: Number(v[2])}; const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); };
        for (const code in c) add(code, c[code]); if (plus) for (const code in plus) if (!/^751\d\d$/.test(code)) add(code, plus[code]);
        TROUVES.clear(); return (CAR = {m, plus: !!plus, un: code => { const v = c[code] || plus?.[code]; return v ? {code, nom: v[0], lat: Number(v[1]), lon: Number(v[2])} : null; }});
    }
    const depDe = code => (code.startsWith('97') ? code.slice(0, 3) : code.slice(0, 2));
    /** la commune qui porte ce nom à cet endroit (Paris 5e, Tulle, « Ussel, Corrèze ») ; null : aucune */
    function codePres(nom, lon, lat, tol = .12) { const C = carnet(), k = cle(court(nom)), l = C && lat > -22 && lat < 52 ? C.m.get(k) || C.m.get(k.replace(/ (\d+(er|e|eme)?|\d+(er|e|eme)? arrondissement)$/, '')) || [] : []; return l.map(x => [Math.hypot(x.lat - lat, (x.lon - lon) * Math.cos(lat * RAD)), x]).filter(x => x[0] < tol).sort((a, b) => a[0] - b[0])[0]?.[1] || null; }
    /** → {lon, lat, nom, code, doute} ; {attend: Promise} s'il faut un autre fichier ; null : pas trouvé */
    function trouve(spec, brut) {
        const s = str(brut, 90); if (!s) return null; const P = GC.placeOf(spec || {}, s, []); if (P) { const n = court(P[2]), c = codePres(n, P[0], P[1]); return c ? {lon: P[0], lat: P[1], nom: c.nom, code: c.code} : {lon: P[0], lat: P[1], nom: n}; }
        const C = carnet(); if (!C) return COM().err ? null : {attend: COM().p}; const mem = TROUVES.get(s); if (mem && !mem.attend) return mem.v;
        const garde = v => { TROUVES.set(s, {v}); return v; }; if (/^(\d{5}|2[AB]\d{3})$/i.test(s)) { const u = C.un(s.toUpperCase()); if (u) return garde(u); }
        const m = s.match(/^(.*?)\s*(?:\(([^()]{1,40})\)|,\s*(.+))\s*$/), nom = cle(m ? m[1] : s), aide = m ? (m[2] || m[3] || '').split(/\s*,\s*/) : [], base = GC.loaded('fr-departements');
        const deps = new Set(aide.map(a => (base && GC.matchZone(base, a)?.id) || (/^(\d{2}|2[ab]|97\d)$/i.test(a.trim()) ? a.trim().toUpperCase() : '')).filter(Boolean));
        const monde = GC.loaded('monde-50m'), pays = !deps.size && monde ? aide.map(a => GC.matchZone(monde, a)?.id).find(Boolean) || '' : '', dehors = pays && pays !== 'FR';
        let l = dehors ? null : C.m.get(nom) || C.m.get(nom.replace(/^(le|la|les|l) /, '')) || C.m.get(nom.replace(/ (\d+(er|e|eme)?|arrondissement|\d+(er|e|eme)? arrondissement)$/, '')) || null;
        const choisit = l => (deps.size ? l.filter(x => deps.has(depDe(x.code))) : l);
        if (l && deps.size && !choisit(l).length) l = null; if (!l && !dehors && nom.length > 3) { const d = nom + ' '; l = []; C.m.forEach((v, k) => { if (k.startsWith(d)) l.push(...v); }); if (!choisit(l).length) l = null; }
        const zone = base && !m ? GC.matchZone(base, s) : null; if (zone && (!l || !l.some(x => depDe(x.code) === zone.id))) return garde({lon: zone.label[0], lat: zone.label[1], nom: zone.name, zone: zone.id}); // « Creuse » : le département, pas la commune de la Somme
        if (l) {
            l = choisit(l); if (l.length === 1) return garde({...l[0]});
            if (!POP().v && !POP().err) return {attend: POP().p}; const po = population(), poids = x => (po ? habitants(x.code, 1876)?.n || 0 : 0) + (po ? habitants(x.code, 2025)?.n || 0 : 0); // plusieurs communes de ce nom : la plus peuplée, et c'est écrit
            return garde({...l.slice().sort((a, b) => poids(b) - poids(a) || a.code.localeCompare(b.code))[0], doute: true});
        }
        if (!dehors && !POP().v && !POP().err && !C.plus) return {attend: POP().p}; // outre-mer : dans le fichier de la population
        if (!VIL().v && !VIL().err) return {attend: VIL().p};
        VILLES ||= new Map((VIL().v?.villes || []).map(v => [cle(v.n), {lon: Number(v.lon), lat: Number(v.lat), nom: v.n, pays: v.c}])); const v = VILLES.get(nom) || VILLES.get('la ' + nom) || VILLES.get('le ' + nom); return garde(v && (!dehors || v.pays === pays) ? v : null);
    }
    /** tous les lieux d'un tableau : {de(nom), attend, perdus: [noms], doutes: [noms]} */
    function lieux(spec, noms) {
        const m = new Map(), att = new Set(); for (const n of noms) { const s = str(n, 90); if (!s || m.has(s)) continue; const r = trouve(spec, s); if (r?.attend) att.add(r.attend); m.set(s, r?.attend ? null : r); }
        return {de: n => m.get(str(n, 90)) || null, attend: att.size ? Promise.all([...att]) : null, perdus: [...m].filter(([, v]) => !v).map(([k]) => k), doutes: [...new Set([...m.values()].filter(v => v?.doute).map(v => v.nom))]};
    }
    /** ce qu'il faut dire d'un lieu mal compris (sous l'image) */
    function notes(L) {
        const out = [], liste = l => l.slice(0, 4).map(court).join(', ') + (l.length > 4 ? '…' : '');
        if (L.perdus.length) out.push({k: 'warn', text: L.perdus.length > 1 ? T('Lieux pas trouvés : {list}. Écris leur position après leur nom : « Ussel 45.55, 2.31 ».', {list: liste(L.perdus)}) : T('Lieu pas trouvé : {list}. Écris sa position après son nom : « Ussel 45.55, 2.31 ».', {list: liste(L.perdus)})});
        if (L.doutes.length) out.push({k: 'note', text: T('Plusieurs communes portent ce nom ({list}) : la plus peuplée est montrée. Écris le département pour en choisir une autre : « Ussel (Corrèze) ».', {list: liste(L.doutes)})});
        return out;
    }

    /* ═════════ La carte : une projection, posée entre le titre et la source, avec la prise de vue ═════════ */
    const CADRES = {france: [-5.15, 41.36, 9.6, 51.1], europe: [-11, 35, 30, 61], monde: [-165, -52, 178, 74]};
    /** le cadre qui montre tous ces points, avec un peu d'air */
    function autour(P, mini = .9) {
        let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; P.forEach(p => { a = Math.min(a, p.lon); c = Math.max(c, p.lon); b = Math.min(b, p.lat); d = Math.max(d, p.lat); }); if (!Number.isFinite(a)) return CADRES.france;
        const dx = Math.max(mini, (c - a) * .1), dy = Math.max(mini * .7, (d - b) * .1); return [clamp(a - dx, -179, 179), clamp(b - dy, -78, 82), clamp(c + dx, -179, 179), clamp(d + dy, -78, 82)];
    }
    /** {p(lon, lat) → [x, y], inv(x, y) → [lon, lat], morceaux(anneau) → [[x, y…]], km : points d'image par kilomètre} */
    function carte(spec, view, W, H, {t = 0, b = 0, x0 = 0, y0 = 0, l = W, h = H, camera = true} = {}) {
        const large = view[2] - view[0] > 70 || view[3] - view[1] > 50, f = GC.fitProj({kind: large ? 'equalearth' : 'laea'}, view, l, Math.max(50, h - t - b), false), cam = camera ? D.cam(spec, l, h) : {p: (x, y) => [x, y], inv: (x, y) => [x, y]};
        const p = (lo, la) => { const a = f.p(lo, la), c = cam.p(a[0], a[1] + t); return [c[0] + x0, c[1] + y0]; }, inv = (x, y) => { const a = cam.inv(x - x0, y - y0); return f.inv(a[0], a[1] - t); };
        const morceaux = r => { const cut = f.cut ? f.cut(r) : null; if (cut) return cut.map(a => { const o = new Float64Array(a.length); for (let i = 0; i < a.length; i += 2) { const c = cam.p(a[i], a[i + 1] + t); o[i] = c[0] + x0; o[i + 1] = c[1] + y0; } return o; }); const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { const c = p(r[i], r[i + 1]); o[i] = c[0]; o[i + 1] = c[1]; } return [o]; };
        const lo = clamp((view[0] + view[2]) / 2, -179, 179), la = clamp((view[1] + view[3]) / 2, -80, 80), u = p(lo, la - .05), v = p(lo, la + .05), km = Math.max(1e-6, Math.hypot(u[0] - v[0], u[1] - v[1]) / 11.12);
        return {p, inv, morceaux, km, view, large, cle: [p(lo, la), p(lo + 1, la + 1), p(lo - 1, la + 1)].flat().map(x => Math.round(x * 10)).join(',') + `|${Math.round(W)}x${Math.round(H)}|${Math.round(x0)}`};
    }
    /** un tracé en pas relatifs (dixièmes de point), deux fois plus court qu'en positions : [[x, y]…] → « m…l… » */
    const pasCourt = v => (v === 0 ? '0' : (v / 10).toFixed(1).replace(/\.0$/, '').replace(/^(-?)0\./, '$1.'));
    function plume(P, ferme = true) {
        if (P.length < 2) return ''; let x = Math.round(P[0][0] * 10), y = Math.round(P[0][1] * 10), d = `M${pasCourt(x)} ${pasCourt(y)}l`, vide1 = true;
        for (let i = 1; i < P.length; i++) { const a = Math.round(P[i][0] * 10), b = Math.round(P[i][1] * 10); if (a === x && b === y) continue; const u = pasCourt(a - x), v = pasCourt(b - y); d += (vide1 || u[0] === '-' ? '' : ' ') + u + (v[0] === '-' ? '' : ' ') + v; vide1 = false; x = a; y = b; } return vide1 ? '' : d + (ferme ? 'z' : '');
    }
    /** le contour d'une zone, en tracé : ce qui est hors de l'image ne pèse rien */
    function contour(z, pr, W, H, tol = .7) {
        let d = ''; for (const poly of z.polys) for (const r of poly) for (const a of pr.morceaux(r)) {
            let s = [], n = 0, lx = 1e9, ly = 1e9, xa = 1e9, ya = 1e9, xb = -1e9, yb = -1e9, saut = false;
            for (let i = 0; i < a.length; i += 2) { const x = a[i], y = a[i + 1]; if (x !== x || y !== y) continue; const e = x < -40 || y < -40 || x > W + 40 || y > H + 40 ? 25 : tol; if (n && Math.abs(x - lx) < e && Math.abs(y - ly) < e) continue; if (n && Math.abs(x - lx) > W * .6) { saut = true; break; } s.push([x, y]); n++; lx = x; ly = y; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y; }
            if (saut || n < 3 || xb < 0 || yb < 0 || xa > W || ya > H || (xb - xa < 1.2 && yb - ya < 1.2)) continue; d += plume(s);
        } return d;
    }
    /** les limites entre des zones, chacune tracée une seule fois (deux voisins partagent la leur) */
    function frontieres(zones, pr, W, H, tol = .8) {
        const vus = new Set(); let d = ''; for (const z of zones) for (const poly of z.polys) for (const r of poly) {
            const a = pr.morceaux(r)[0], n = r.length / 2; if (!a || a.length !== r.length) { d += contour({polys: [[r]]}, pr, W, H, tol); continue; } let run = [], lx = 1e9, ly = 1e9;
            const fin = () => { if (run.length > 1) d += plume(run, false); run = []; lx = ly = 1e9; };
            for (let i = 0; i + 1 < n; i++) { const x0 = r[2 * i], y0 = r[2 * i + 1], x1 = r[2 * i + 2], y1 = r[2 * i + 3], k = x0 < x1 || (x0 === x1 && y0 < y1) ? `${x0},${y0},${x1},${y1}` : `${x1},${y1},${x0},${y0}`, X0 = a[2 * i], Y0 = a[2 * i + 1], X1 = a[2 * i + 2], Y1 = a[2 * i + 3];
                if (vus.has(k) || (Math.max(X0, X1) < -20 || Math.min(X0, X1) > W + 20 || Math.max(Y0, Y1) < -20 || Math.min(Y0, Y1) > H + 20)) { if (run.length) { run.push([X0, Y0]); fin(); } continue; } vus.add(k);
                if (!run.length) { run.push([X0, Y0]); lx = X0; ly = Y0; } if (Math.abs(X1 - lx) >= tol || Math.abs(Y1 - ly) >= tol) { run.push([X1, Y1]); lx = X1; ly = Y1; } if (i + 2 === n && run.length) { run.push([X1, Y1]); fin(); } } fin();
        } return d;
    }
    const TRACES = new Map();
    /** un tracé du fond, gardé en mémoire : ▶ redessine la même carte cent fois */
    function trace(nom, pr, f) { const k = nom + '|' + pr.cle; let v = TRACES.get(k); if (v === undefined) { v = f(); TRACES.set(k, v); if (TRACES.size > 60) TRACES.delete(TRACES.keys().next().value); } return v; }
    const deFrance = () => { const b = GC.loaded('fr-departements'); return b ? b.zones.filter(z => !z.outre && !/^97/.test(z.id)) : []; };
    /** les pays (la France aussi : ses départements, plus fins, sont posés dessus) */
    const lesPays = () => GC.loaded('monde-50m')?.zones || [];

    /* ═════════ Les étiquettes : aucune ne touche sa voisine ═════════ */
    /** list : [{x, y, r (rayon du point), l: [lignes], s (taille), w (importance), k (clé)}] → celles qui tiennent, avec leur place ; pris : rectangles déjà occupés [x, y, l, h] */
    function etiquettes(list, W, H, {t = 0, b = 0, x0 = 0, x1 = W, pris = [], loin = 0, marge = 3, tous = false, fils = []} = {}) {
        const occ = pris.slice(), traits = fils.slice(), mots = [], passe = (x1, y1, x2, y2, o) => { for (let i = 1; i < 14; i++) { const x = lerp(x1, x2, i / 14), y = lerp(y1, y2, i / 14); if (x > o[0] && x < o[0] + o[2] && y > o[1] && y < o[1] + o[3]) return true; } return false; }, libre = (x, y, l, h) => x >= x0 + 4 && y >= t + 2 && x + l <= x1 - 4 && y + h <= H - b - 2 && !occ.some(o => x < o[0] + o[2] && x + l > o[0] && y < o[1] + o[3] && y + h > o[1]), out = [];
        const L = list.slice().sort((a, c) => c.w - a.w || String(a.k).localeCompare(String(c.k)));
        if (!tous) L.forEach(e => occ.push([e.x - e.r, e.y - e.r, e.r * 2, e.r * 2, e.k]));
        for (const e of L) {
            const l = Math.max(...e.l.map((s, i) => D.largeur(s, i ? e.s2 || e.s * .86 : e.s))) * 1.05 + marge * 2, h = e.s * 1.22 + (e.l.length - 1) * (e.s2 || e.s * .86) * 1.25 + marge, r = e.r + 2; let pose = null;
            const essais = [[r, -h / 2, 'start'], [-r - l, -h / 2, 'end'], [-l / 2, -r - h, 'middle'], [-l / 2, r, 'middle'], [r * .7, -r * .7 - h, 'start'], [r * .7, r * .7, 'start'], [-r * .7 - l, -r * .7 - h, 'end'], [-r * .7 - l, r * .7, 'end']];
            for (let g = 1; g <= (loin ? 5 : 1) && !pose; g++) for (const [dx, dy, a] of g === 1 ? essais : Array.from({length: 12}, (_, i) => { const u = i * 30 * RAD, R = r + loin * (g - 1); return [Math.cos(u) * R + (Math.cos(u) < -.2 ? -l : Math.cos(u) > .2 ? 0 : -l / 2), Math.sin(u) * R - h / 2, Math.cos(u) < -.2 ? 'end' : Math.cos(u) > .2 ? 'start' : 'middle']; })) { const x = e.x + dx, y = e.y + dy; const moi = occ.findIndex(o => o[4] === e.k), sauf = moi >= 0 ? occ.splice(moi, 1)[0] : null, bx = clamp(e.x, x, x + l), by = clamp(e.y, y, y + h), ok = libre(x, y, l, h) && !traits.some(o => passe(...o, [x, y, l, h])) && !(g > 1 && mots.some(o => passe(e.x, e.y, bx, by, o))); if (sauf) occ.splice(moi, 0, sauf); if (ok) { if (g > 1) traits.push([e.x, e.y, bx, by]); pose = {x, y, cl: l, ch: h, a, loin: g > 1}; break; } }
            if (!pose) continue; occ.push([pose.x, pose.y, pose.cl, pose.ch]); mots.push([pose.x, pose.y, pose.cl, pose.ch]); out.push({...e, ...pose, px: e.x, py: e.y, tx: pose.a === 'start' ? pose.x + marge : pose.a === 'end' ? pose.x + pose.cl - marge : pose.x + pose.cl / 2, ty: pose.y + marge / 2 + e.s * .61});
        }
        return out;
    }
    /** le petit trait d'un nom posé loin de son point */
    const rappel = (e, c) => { const x = clamp(e.px, e.x, e.x + e.cl), y = clamp(e.py, e.y, e.y + e.ch), l = Math.hypot(x - e.px, y - e.py) || 1, k = Math.min(1, (e.r + 1) / l); return l > e.r + 4 ? `<line x1="${q(lerp(e.px, x, k))}" y1="${q(lerp(e.py, y, k))}" x2="${q(x)}" y2="${q(y)}" stroke="${c}" stroke-width=".9"/>` : ''; };
    /** « de Tulle », « d’Ussel », « du Mans » */
    const deNom = n => { const L = root.LCNDA_I18N; if (L?.lang && L.lang !== 'fr') return L.de ? L.de(n) : n; if (/^Le /.test(n)) return 'du ' + n.slice(3); if (/^Les /.test(n)) return 'des ' + n.slice(4); return L?.de ? L.de(n) : (/^[aeiouyàâéèêëîïôöûüœæh]/i.test(n) ? 'd’' : 'de ') + n; };
    const colle = s => String(s).replace(/ (?=[:;!?»])/g, '\ue000').replace(/« /g, '«\ue000').replace(/(\d) (?=(h|km|%|\d{3})(\b|$))/g, '$1\ue000').replace(/(\d\ue000h) (?=\d)/g, '$1\ue000');
    /** le titre a un voile qui descend un peu plus bas que lui : les textes du haut commencent dessous */
    const sousTitre = t => (t > 0 ? t * 1.42 : 0);
    const lignes = (s, l, z, n = 3) => L17.wrap(colle(s), l, z, n).map(m => m.replace(/\ue000/g, '\u00a0'));

    /* ═════════ Ce qui s'est passé, lieu par lieu (la famille s'allume, la météo) ═════════ */
    const SORTES = [['n', /^(naiss|ne\b|nee\b|bapt|birth|bebe|berceau)/], ['m', /^(mari|noce|union|epous|marr)/], ['d', /^(dec|mort|inhum|sepult|enterr|obs|buri|death)/], ['t', /^(metier|profession|occup|travail|emploi)/], ['p', /^(photo|portrait|image|cliche)/]];
    const DITS = {n: ['naissance', 'baptême'], m: ['mariage'], d: ['décès', 'sépulture'], t: ['métier'], p: ['photo']};
    const sorteDe = s => { const c = cle(s); return SORTES.find(([, r]) => r.test(c))?.[0] || (c && Object.keys(DITS).find(k => DITS[k].some(m => cle(T(m)) === c))) || 'a'; };
    /** les lignes du tableau rangées par lieu : [{k, nom, lon, lat, code, e: [{y, n, s, b, w}], tot}] ; un même endroit écrit de deux façons ne fait qu'un */
    function parLieu(spec, L) {
        const m = new Map(), noms = new Map(); rowsOf(spec, 'rows', 6000).forEach(r => {
            const p = L.de(r.place); if (!p) return; const brut = String(r.n ?? '').trim(), n = brut === '' ? 1 : clamp(Number(brut.replace(',', '.')) || 0, 0, 1e5); if (!(n > 0)) return;
            const id = p.code || `${Math.round(p.lon * 50)},${Math.round(p.lat * 50)}`; let g = m.get(id); if (!g) { let k = keyOf(p.nom); if (noms.has(k) && noms.get(k) !== id) k += '-' + keyOf(p.code ? depDe(p.code) : id); noms.set(k, id); m.set(id, g = {k, nom: p.nom, lon: p.lon, lat: p.lat, code: p.code || '', e: [], tot: 0}); }
            g.e.push({y: anDe(r.year), n, s: sorteDe(r.what), w: cle(r.what), b: str(r.branch, 40)}); g.tot += n; });
        return [...m.values()].sort((a, b) => b.tot - a.tot || a.k.localeCompare(b.k));
    }
    const MOTS = {n: ['{n} naissance', '{n} naissances'], m: ['{n} mariage', '{n} mariages'], d: ['{n} décès', '{n} décès'], t: ['{n} métier', '{n} métiers'], p: ['{n} photo', '{n} photos'], a: ['{n} autre évènement', '{n} autres évènements']};
    const compte = (s, n) => T(MOTS[s][n >= 2 ? 1 : 0], {n: nf(n)});
    /** ce qu'on lit en passant la souris sur un lieu */
    function resume(g, branches) {
        const S = {}; g.e.forEach(e => { S[e.s] = (S[e.s] || 0) + e.n; }); const Y = g.e.map(e => e.y).filter(y => y !== null), l = Object.keys(MOTS).filter(s => S[s]).map(s => compte(s, S[s])).join(', '), B = branches ? [...new Set(g.e.map(e => e.b).filter(Boolean))].sort() : [];
        return `${g.nom} : ${l}.${Y.length ? ' ' + (Math.min(...Y) === Math.max(...Y) ? T('En {y}.', {y: an4(Y[0])}) : T('De {a} à {b}.', {a: an4(Math.min(...Y)), b: an4(Math.max(...Y))})) : ''}${B.length ? ' ' + T('Branches : {list}.', {list: B.join(', ')}) : ''}`;
    }
    /** une très grande base : ce que « Partir des données » a dû regrouper */
    const notesBase = spec => (Number(spec.groupe) > 1 && rowsOf(spec, 'rows', 6000).length > 1000 ? [{k: 'note', text: T('Beaucoup d’évènements : les années sont regroupées par {n}.', {n: String(Math.round(Number(spec.groupe)))})}] : []);
    const bulle = s => `<title>${esc(s)}</title>`;
    const vide = (spec, W, H, fs, fond, texte, c = '#ffffff') => ({h: H, legend: [], desc: texte, svg: fond + pc('message', T('Le message'), L17.wrap(texte, W * .8, fs * 1.3, 4).map((s, i, l) => mot(W / 2, H / 2 + (i - (l.length - 1) / 2) * fs * 1.7, s, {s: Math.max(9.5, fs * 1.3), c, halo: c === '#ffffff' ? '#0c141f' : '#ffffff'})).join(''))});

    /* ═════════ 💡 La famille s'allume ═════════ */
    const NUIT_BRANCHES = ['#ffb54a', '#74cdfb', '#ff8573', '#a4e07c', '#d3a2ff', '#ffe680', '#ff9fd0', '#7fe3cb'];
    /** la couleur d'une branche, assez claire pour briller */
    const couleurBranche = (spec, i) => { if (!spec.o?.palette && !Array.isArray(spec.o?.colors)) return NUIT_BRANCHES[i % NUIT_BRANCHES.length]; let c = L17.pick(spec, i, ''); for (let k = 0; k < 5 && V.lum(c) < 130; k++) c = mix(c, '#ffffff', .22); return c; };
    /** l'année de l'image ; pendant ▶, elle s'arrête un moment sur chaque texte, puis rattrape son retard */
    function anneeDe(spec, o, dates) {
        const y = Number(spec.o?.__year); if (spec.o?.__year === undefined || !Number.isFinite(y)) return o.an === null ? null : Math.round(o.an); const p = o.pause || 0; if (!p) return y;
        const d = dates.map(x => x.y).filter(v => v <= y && y - v < 2 * p).pop(); return d === undefined ? y : y - d <= p ? d : d + 2 * (y - d - p);
    }
    /** la part de lumière qui reste, tant d'années après : [lumière, braise] */
    function reste(age, duree, fin) {
        if (age < 0) return [0, 0]; if (age <= duree) return [1, 0]; const a = age - duree;
        if (fin === 'coup') return [0, 0]; if (fin === 'braise') return [0, Math.max(0, 1 - a / (duree * 2 + 15)) ** .8]; const l = duree * .8 + 4; return a >= l ? [0, 0] : [(1 + Math.cos(Math.PI * a / l)) / 2, 0];
    }
    const garderQuoi = (o, e) => (o.quoi === '' ? true : o.quoi === 'liste' ? o.motsListe.some(m => e.w.includes(m)) : e.s === o.quoi);
    const datesDe = (spec, cle1) => rowsOf(spec, cle1, 400).map(r => ({y: anDe(r.year), text: str(r.text, 400)})).filter(d => d.y !== null && d.text).sort((a, b) => a.y - b.y || (a.text < b.text ? -1 : 1));
    /** les grands textes d'une carte de nuit : l'année, une ligne dessous ; rend le dessin et la place prise */
    function grandeAnnee(W, t, fs, an, sous, {c = '#ffffff', c2 = '#c3cde0', halo = '#04060c'} = {}) {
        const x = Math.max(12, W * .022), z = clamp(W * .062, 25, 62), y = sousTitre(t) + Math.max(6, W * .01) + z * .5, s2 = Math.max(9.5, fs); let s = '', bas = sousTitre(t) + 4, l = 0;
        if (an) { s += pc('annee', T('L’année'), mot(x, y, an, {s: z, a: 'start', c, halo})); bas = y + z * .5; l = D.largeur(an, z) * 1.06; }
        if (sous) { const Z = lignes(sous, W * .42, s2, 2); s += pc('compte', T('Le compte'), Z.map((m, i) => mot(x, bas + s2 * (.85 + i * 1.3), m, {s: s2, a: 'start', c: c2, halo, w: 600})).join('')); l = Math.max(l, ...Z.map(m => D.largeur(m, s2) * 1.06)); bas += s2 * (Z.length * 1.3 + .3); }
        return {svg: s, pris: an || sous ? [[x, t, l + 6, bas - t + 4]] : [], x, bas};
    }
    function lumieres(spec, W, fs) {
        const {H, t, b} = V.size(spec, W), o = V.vals(spec), att = manque([COM()]), att2 = fonds(['fr-departements', 'monde-50m']); if (att || att2) return attendre(spec, W, H, Promise.all([att, att2]));
        const L = lieux(spec, rowsOf(spec, 'rows', 6000).map(r => r.place)); if (L.attend) return attendre(spec, W, H, L.attend);
        o.motsListe = String(o.liste || '').split(/[,;]/).map(cle).filter(Boolean); const tous = parLieu(spec, L), nuit = o.fondc, uni = (c = nuit) => pc('fond', T('La nuit'), `<rect width="${q(W)}" height="${H}" fill="${c}"/>`), pied = [...notes(L), ...notesBase(spec)];
        if (!tous.length) return {...vide(spec, W, H, fs, uni(), T('Écris au moins un lieu et une année dans le tableau, ou pars de tes ancêtres.')), foot: pied};
        const P = tous.filter(g => { g.e = g.e.filter(e => garderQuoi(o, e)); return g.e.length; }), dates = datesDe(spec, 'dates'), Y = anneeDe(spec, o, dates), u = Math.sqrt(W * H) / 822;
        const mz = Math.max(9, fs * .8), mention = o.fond === 'terre' ? T('Les lumières de la famille sont un dessin, pas une photo. Le fond bleu : la vraie nuit de 2016, vue de l’espace.') : T('C’est un dessin, pas une photo.'), ml = lignes(mention, W * .62, mz, 3), hm = ml.length * mz * 1.3 + 6;
        const dit = Y === null ? null : dates.filter(d => d.y <= Y && Y - d.y <= o.reste).pop(), tz = Math.max(11, fs * 1.35), tl = dit ? lignes(dit.text, W * .6, tz, 3) : [], ht = tl.length ? tl.length * tz * 1.25 + 8 : 0;
        const view = CADRES[o.cadre] || autour(tous, 1.1), pr = carte(spec, view, W, H, {t: t + H * .02, b: b + H * .03}), cred = [];
        /* le fond */
        let s = '';
        if (o.fond === 'terre' || o.fond === 'relief') {
            const jour = o.fond === 'relief', r = E.pose(spec, jour ? 'jour' : 'nuit', pr, W, H, jour ? {gris: .75, clair: -.66, contraste: .95, teinteJour: '#33496f', part: .5} : {teinte: '#4a6399', force: .4, seuil: .2, sol: 1, fond: '#05070d'}); if (r.attend) return E.attente(spec, W, H, r.quand);
            s += pc('fond', T('La nuit'), r.svg); cred.push({k: 'src', keep: true, text: E.credit(jour ? 'jour' : 'nuit')});
        } else s += uni();
        const deps = o.fond === 'uni' ? [] : deFrance();
        if (!o.fond) { const d = trace('pays', pr, () => lesPays().map(z => contour(z, pr, W, H, .9)).join('')); if (d) s += pc('pays', T('Les pays autour'), `<path d="${d}" fill="${mix(nuit, '#7f9bd0', .085)}"/>`); const f = trace('terre', pr, () => deps.map(z => contour(z, pr, W, H, 1.6)).join('')); if (f) s += pc('terre', T('La France'), `<path d="${f}" fill="${mix(nuit, '#7f9bd0', .15)}"/>`); }
        if (o.limites && deps.length && !pr.large) { const f = trace('limites', pr, () => frontieres(deps, pr, W, H)); if (f) s += pc('limites', T('Les limites des départements'), `<path d="${f}" fill="none" stroke="${o.fond ? '#b9c9e8' : mix(nuit, '#8fabdf', .3)}" stroke-width="${q2(Math.max(.5, .8 * u))}" stroke-linejoin="round"${o.fond ? ' stroke-opacity=".28"' : ''}/>`); }
        /* les lumières */
        const noms = [...new Set(tous.flatMap(g => g.e.map(e => e.b)).filter(Boolean))].sort((a, c) => a.localeCompare(c, 'fr')), parBranche = o.coul === 'branche' && noms.length > 0, teinte = br => (parBranche ? (br ? couleurBranche(spec, noms.indexOf(br)) : '#cfd6e4') : o.lc), h = D.halos(spec, 'l'), feu = [], eti = [];
        const coeurs = []; let allumes = 0, corps = '';
        for (const g of P) {
            const par = new Map(); let I = 0, B = 0; g.e.forEach(e => { let l = 1, br = 0; if (Y !== null) { if (e.y === null) return; [l, br] = reste(Y - e.y, o.duree, o.fin); } if (l > 0) { I += e.n * l; par.set(e.b, (par.get(e.b) || 0) + e.n * l); } B += e.n * br; });
            const [x, y] = pr.p(g.lon, g.lat); if (!Number.isFinite(x) || x < -W * .1 || y < -H * .1 || x > W * 1.1 || y > H * 1.1) continue;
            if (I + B < .04) { if (Y !== null && !g.e.some(e => e.y !== null && e.y <= Y)) continue; feu.push([-1, pc('lumiere:' + g.k, g.nom, bulle(resume(g, noms.length)) + `<circle cx="${q(x)}" cy="${q(y)}" r="${q2(Math.max(.8, 1.15 * u))}" fill="#6b7894" fill-opacity=".7"/>`)]); if (o.noms === 'tous') eti.push({k: g.k, w: g.tot * 1e-3, x, y, r: 3 * u, l: [g.nom], s: Math.max(9.2, fs * .8), lit: false}); continue; } // éteint : il ne reste qu'un point gris
            if (I > .3) allumes++; const w = Math.sqrt(I), f = D.rnd(spec, 'p:' + g.k), ordre = [...par].sort((a, c) => c[1] - a[1] || (a[0] < c[0] ? -1 : 1)), c = teinte(ordre[0]?.[0] || ''), fo = clamp(o.force * (.42 + .16 * w), .1, 1.25), zoom = clamp(pr.km / u / 1.1, .22, 2.2) ** .5 * u ** .78 * 1.2; let d = '';
            if (B > .02 && I < .3) { const k = clamp(Math.sqrt(B) * .3, .22, 1) * Math.min(1, o.force); if (o.halo > 0) d += h.au(x, y, zoom * (6 + 3.4 * Math.sqrt(B)) * o.halo, '#e2401a', .5 * k); }
            if (I > .02 && o.halo > 0) { d += h.au(x, y, Math.min(W * .19, zoom * (11 + 9.5 * w) * o.halo), c, .68 * fo); if (w > 2.4) d += h.au(x, y, Math.min(W * .32, zoom * (20 + 17 * w) * o.halo), c, .17 * fo); }
            const tot = I + B, vif = I >= .3, m = Math.min(170, Math.round((6 + tot * 5.5) * (.7 + .3 * Math.min(2, o.force)))), rues = 3 + Math.floor(f() * 3), sens = f() * TAU, traces = new Map(); let cumul = 0, bi = 0;
            for (let i = 0; i < m; i++) {
                const a = f(), e = f(), r = f(), loin = Math.sqrt(i + .4), rue = i > 5 && a > .5; let dx, dy; // un point sur deux est au bord d'une rue
                if (rue) { const k = Math.floor((a - .5) * 2 * rues), an = sens + k / rues * TAU + Math.sin(k * 2.7) * .35, l = 1.25 * loin * (.35 + e * 1.15); dx = Math.cos(an) * l + (r - .5) * .9; dy = Math.sin(an) * l + (e - .5) * .9; } else { const an = a * 2 * TAU, l = .82 * loin * (e + r) * .72; dx = Math.cos(an) * l; dy = Math.sin(an) * l; }
                while (vif && bi < ordre.length - 1 && i / m > (cumul + ordre[bi][1]) / I) cumul += ordre[bi++][1];
                const gros = r > .8 ? 1.45 : r > .4 ? 1 : .7, cc = vif ? mix(teinte(ordre[bi]?.[0] || ''), '#ffffff', r > .5 ? .55 : .12) : r > .55 ? '#ff7a3a' : '#c9381a', kk = cc + '|' + gros; traces.set(kk, (traces.get(kk) || '') + `M${q(x + dx * zoom)} ${q(y + dy * zoom)}h.01`);
            }
            const op = vif ? clamp(fo + .3, .35, 1) : clamp(.35 + Math.sqrt(B) * .16, .3, .9) * Math.min(1, o.force); traces.forEach((dd, kk) => { const [cc, gros] = kk.split('|'); d += `<path d="${dd}" fill="none" stroke="${cc}" stroke-width="${q2(zoom * gros)}" stroke-linecap="round" stroke-opacity="${q2(op)}"/>`; });
            if (vif) d += `<circle cx="${q(x)}" cy="${q(y)}" r="${q2(zoom * (.8 + .42 * w) * Math.min(1.35, .6 + .4 * o.force))}" fill="${mix(c, '#ffffff', .78)}" fill-opacity="${q2(clamp(.45 + fo * .6, .3, 1))}"/>`;
            const rc = zoom * (1.6 + .85 * Math.sqrt(m)); if (I > .3) coeurs.push([x - rc, y - rc, 2 * rc, 2 * rc, g.k]);
            feu.push([I + B * .1, pc('lumiere:' + g.k, g.nom, bulle(resume(g, noms.length)) + d)]); if (I > .3 || o.noms === 'tous') eti.push({k: g.k, w: I + g.tot * 1e-3, x, y, r: zoom * (1.8 + .95 * Math.sqrt(m)), l: [g.nom], s: clamp(fs * (.86 + w * .06), 9.2, fs * 1.35), lit: I > .3});
        }
        corps = feu.sort((a, c) => a[0] - c[0]).map(x => x[1]).join(''); const defs = h.defs(); s += (defs || '') + corps;
        /* les textes */
        const ga = grandeAnnee(W, t, fs, o.grand && Y !== null ? an4(Y) : '', o.compte ? (Y === null ? (allumes === 1 ? T('1 lieu, toutes les années à la fois') : T('{n} lieux, toutes les années à la fois', {n: nf(allumes)})) : allumes === 1 ? T('1 lieu allumé') : allumes ? T('{n} lieux allumés', {n: nf(allumes)}) : T('Aucun lieu allumé')) : ''), x0 = ga.x, yb = H - b - 6, pris = [...ga.pris, [x0, yb - hm - ht, Math.max(...[...ml.map(m => D.largeur(m, mz)), ...tl.map(m => D.largeur(m, tz))]) * 1.08, hm + ht]];
        if (o.noms === '' || o.noms === 'tous') { const z = o.noms === 'tous' ? eti.map(e => ({...e, s: Math.max(9.1, e.s * .92)})) : eti.sort((a, c) => c.w - a.w || (a.k < c.k ? -1 : 1)).slice(0, Math.round(o.nmax)), mis = etiquettes(z, W, H, {t, b, pris: [...pris, ...coeurs], loin: Math.max(16, 20 * u), tous: o.noms === 'tous'}); s += mis.map(e => pc('nom:' + e.k, e.l[0], (e.loin ? rappel(e, '#8d9ab3') : '') + mot(e.tx, e.ty, e.l[0], {s: e.s, a: e.a, c: e.lit ? '#f6efe0' : '#8f97a8', halo: '#05070d', w: 600}))).join(''); if (o.noms === 'tous' && mis.length < z.length) { const n = z.length - mis.length; pied.push({k: 'note', text: n === 1 ? T('1 nom n’a pas trouvé de place : zoome, ou choisis une image plus grande.') : T('{n} noms n’ont pas trouvé de place : zoome, ou choisis une image plus grande.', {n: nf(n)})}); } }
        s += ga.svg; if (tl.length) s += pc('texte:' + dit.y, T('Le texte à cette date'), tl.map((m, i) => mot(x0, yb - hm - ht + tz * (.62 + i * 1.25), m, {s: tz, a: 'start', c: '#ffffff', halo: '#04060c'})).join(''));
        s += pc('mention', T('La phrase « c’est un dessin »'), ml.map((m, i) => mot(x0, yb - hm + mz * (.75 + i * 1.3), m, {s: mz, a: 'start', c: '#aab6cc', halo: '#04060c', w: 500})).join(''));
        const desc = Y === null ? T('Les lieux de la famille vus d’avion, la nuit, toutes les années à la fois : {n} lumières.', {n: nf(allumes)}) : T('Les lieux de la famille vus d’avion, la nuit, en {year} : {n} lumières. Les plus fortes : {list}.', {year: an4(Y), n: nf(allumes), list: eti.slice().sort((a, c) => c.w - a.w).slice(0, 3).map(e => e.l[0]).join(', ') || '—'});
        return {h: H, svg: s, legend: parBranche ? noms.slice(0, 12).map((n, i) => ({label: n, color: couleurBranche(spec, i)})) : [], desc, foot: [...pied, ...cred]};
    }

    /* ═════════ 🌃 La France de nuit, à l'époque ═════════
     * Une seule image, calculée ici : la mer, la terre et une lueur par commune (34 877), additionnées dans un tableau de nombres puis rangées en JPEG. Jamais 34 877 morceaux. */
    const toile = (w, h) => { if (E.moteur?.toile) return E.moteur.toile(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const imageSvg = (c, w, h, qual, type = 'image/jpeg') => `<image x="0" y="0" width="${q(w)}" height="${q(h)}" preserveAspectRatio="none" href="${E.moteur?.data ? E.moteur.data(c, type, qual) : c.toDataURL(type, qual)}"/>`;
    /** les anciennes régions, encore dans toutes les têtes : leurs départements */
    const ANCIENNES = {alsace: '67 68', aquitaine: '24 33 40 47 64', auvergne: '03 15 43 63', 'basse normandie': '14 50 61', bourgogne: '21 58 71 89', centre: '18 28 36 37 41 45', 'champagne ardenne': '08 10 51 52', 'franche comte': '25 39 70 90', 'haute normandie': '27 76', 'languedoc roussillon': '11 30 34 48 66', limousin: '19 23 87', lorraine: '54 55 57 88', 'midi pyrenees': '09 12 31 32 46 65 81 82', 'nord pas de calais': '59 62', picardie: '02 60 80', 'poitou charentes': '16 17 79 86', 'rhone alpes': '01 07 26 38 42 69 73 74'};
    let POS = null; const PROJ = new Map(), HAB = new Map(), MASQ = new Map(), NUITS = new Map();
    const memoire = (m, k, max, f) => { if (m.has(k)) return m.get(k); const v = f(); m.set(k, v); if (m.size > max) m.delete(m.keys().next().value); return v; };
    /** le centre de chaque commune, dans l'ordre du fichier de population */
    function positions(po) { if (POS) return POS; const c = COM().v?.c; if (!c) return null; const lon = new Float32Array(po.n), lat = new Float32Array(po.n); po.codes.forEach((k, i) => { const v = c[k] || po.plus[k]; lon[i] = v ? Number(v[2]) : NaN; lat[i] = v ? Number(v[1]) : NaN; }); return (POS = {lon, lat}); }
    const projete = (po, pr) => memoire(PROJ, pr.cle, 6, () => { const {lon, lat} = positions(po), x = new Float32Array(po.n), y = new Float32Array(po.n); for (let i = 0; i < po.n; i++) { if (lon[i] !== lon[i]) { x[i] = NaN; continue; } const p = pr.p(lon[i], lat[i]); x[i] = p[0]; y[i] = p[1]; } return {x, y}; });
    /** les habitants de toutes les communes une année (le même calcul que habitantsDe, d'un seul coup) */
    const habAn = (po, y) => memoire(HAB, y, 5, () => {
        const v = new Float32Array(po.n), {P, R, ans, dep} = po, K = new Map(); let t = 0; while (t < R - 1 && ans[t + 1] <= y) t++; const e = t < R - 1 ? clamp((y - ans[t]) / (ans[t + 1] - ans[t]), 0, 1) : 0, u = Math.min(R - 1, t + 1);
        for (let i = 0; i < po.n; i++) { const d = dep[i]; let k = K.get(d); if (k === undefined) { const debut = po.depuis[d] || ans[0]; k = y >= debut ? -1 : debut > ans[0] && !/^2[AB]$/.test(d) ? 0 : indice(po, d, y) ?? 0; K.set(d, k); } const j = i * R; v[i] = k < 0 ? P[j + t] + (P[j + u] - P[j + t]) * e : k * P[j + ans.indexOf(po.depuis[d] || ans[0])]; }
        return v;
    });
    /** remplit des contours dans une grille (pair-impair, ligne par ligne) */
    function remplir(M, w, h, polys, k, val) {
        for (const pieces of polys) {
            let a = 1e9, b = -1e9; for (const r of pieces) for (let i = 1; i < r.length; i += 2) { const y = r[i] * k; if (y < a) a = y; if (y > b) b = y; } a = Math.max(0, Math.floor(a)); b = Math.min(h - 1, Math.ceil(b)); if (!(b >= a)) continue; const L = Array.from({length: b - a + 1}, () => []);
            for (const r of pieces) { const n = r.length; for (let i = 0; i < n; i += 2) { let x0 = r[i] * k, y0 = r[i + 1] * k, x1 = r[(i + 2) % n] * k, y1 = r[(i + 3) % n] * k; if (!(y0 === y0 && y1 === y1) || y0 === y1) continue; if (y0 > y1) { [x0, x1] = [x1, x0]; [y0, y1] = [y1, y0]; } const s = Math.max(a, Math.ceil(y0 - .5)), e = Math.min(b, Math.ceil(y1 - .5) - 1), p = (x1 - x0) / (y1 - y0); for (let y = s; y <= e; y++) L[y - a].push(x0 + (y + .5 - y0) * p); } }
            L.forEach((X, j) => { if (X.length < 2) return; X.sort((c, d) => c - d); const o = (a + j) * w; for (let i = 0; i + 1 < X.length; i += 2) { const s = Math.max(0, Math.ceil(X[i] - .5)), e = Math.min(w - 1, Math.ceil(X[i + 1] - .5) - 1); for (let x = s; x <= e; x++) M[o + x] = val; } });
        }
    }
    const croise = (b, v, m) => !b || (b[0] < v[2] + m && b[2] > v[0] - m && b[1] < v[3] + m && b[3] > v[1] - m);
    /** 0 la mer, 1 les pays autour, 2 la France, 3 la France hors de la zone choisie */
    const masque = (pr, w, h, k, zone) => memoire(MASQ, `${pr.cle}|${w}x${h}|${zone.nom}`, 5, () => {
        const M = new Uint8Array(w * h), m = pr.large ? 400 : 8, met = (z, v) => { if (croise(z.bbox, pr.view, m)) remplir(M, w, h, z.polys.map(p => p.flatMap(r => pr.morceaux(r))), k, v); };
        lesPays().forEach(z => met(z, 1)); (GC.loaded('fr-departements')?.zones || []).forEach(z => met(z, !zone.deps || zone.deps.has(z.id) ? 2 : 3)); return M;
    });
    /** les lueurs d'une année, additionnées dans V (une moitié d'image si l'on veut : de xa à xb, de ya à yb) */
    function lueurs(V, w, h, k, po, pr, an, o, zone, [xa, ya, xb, yb]) {
        const N = habAn(po, an), P = projete(po, pr), u = pr.km / .58, S = (u <= 1 ? u : u ** .62) * o.taille * k, pts = clamp((u - 1.7) / 2.6, 0, 1), F = o.force * (u > 1 ? u ** .22 : 1), {deps} = zone; xa = Math.max(0, Math.round(xa * k)); ya = Math.max(0, Math.round(ya * k)); xb = Math.min(w, Math.round(xb * k)); yb = Math.min(h, Math.round(yb * k));
        const tache = (X, Y, R, a) => { // une lueur : un cœur serré, un halo doux
            const x0 = Math.max(xa, Math.ceil(X - R - .5)), x1 = Math.min(xb - 1, Math.floor(X + R - .5)), y0 = Math.max(ya, Math.ceil(Y - R - .5)), y1 = Math.min(yb - 1, Math.floor(Y + R - .5)), i2 = 1 / (R * R); if (x1 < x0 || y1 < y0) { if (R < .8) { const x = Math.floor(X), y = Math.floor(Y); if (x >= xa && x < xb && y >= ya && y < yb) V[y * w + x] += a * R * R * 1.6; } return; }
            for (let y = y0; y <= y1; y++) { const dy = y + .5 - Y, l = y * w; for (let x = x0; x <= x1; x++) { const dx = x + .5 - X, t = 1 - (dx * dx + dy * dy) * i2; if (t <= 0) continue; const t2 = t * t, t4 = t2 * t2; V[l + x] += a * (.42 * t2 + .9 * t4 * t4); } }
        };
        let vus = 0, total = 0;
        for (let i = 0; i < po.n; i++) {
            const n = N[i]; if (!(n > 0)) continue; const X = P.x[i] * k, Y = P.y[i] * k; if (!(X === X)) continue; const dedans = !deps || deps.has(po.dep[i]), cadre = X >= xa && X < xb && Y >= ya && Y < yb; if (cadre && dedans) { vus++; total += n; }
            const lg = Math.log10(n), villes = clamp((lg - 3.2) / .9, 0, 1), a = Math.min(1.15, .05 + n ** .62 / 330) * F * (o.campagne + (1 - o.campagne) * villes) * (dedans ? 1 : .22), R = Math.min(40, 1.6 + Math.sqrt(n) / 27) * S; if (a < .004 || X < xa - R || X > xb + R || Y < ya - R || Y > yb + R) continue;
            if (pts < 1) tache(X, Y, R, a * (1 - pts * .55)); else tache(X, Y, R * 1.15, a * .4);
            if (pts > 0) { // de près : les maisons, en petits points
                let g = (i + 1) * 2654435761 >>> 0; const f = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
                const nb = Math.min(1600, Math.round((2 + n ** .6 * .5) * Math.min(1, u / 5))), rk = (.22 + Math.sqrt(n) / 190) * pr.km * k * o.taille ** .5, rp = Math.max(.75, .95 * Math.min(1.7, u / 6)) * k * o.taille ** .5; for (let j = 0; j < nb; j++) { const e = f() * TAU, d = rk * (-Math.log(1 - f() * .985)) ** .8 * .62, b = f(); tache(X + Math.cos(e) * d, Y + Math.sin(e) * d, rp * (.75 + b * .7), pts * a ** .35 * (.35 + b * .75) * .9); }
            }
        }
        return {vus, total};
    }
    /** la couleur des lueurs : la flamme autrefois, l'électricité ensuite */
    function teinteAn(o, an) {
        const fixe = {or: '#ffc05a', glace: '#cfe3ff', braise: '#ff6a2c', moi: o.tc}[o.teinte]; if (fixe) return rgb(fixe); const E0 = [[1801, 255, 138, 48], [1876, 255, 158, 66], [1936, 255, 190, 112], [2023, 255, 226, 184]]; if (an <= 1801) return E0[0].slice(1);
        for (let i = 1; i < 4; i++) if (an <= E0[i][0]) { const t = (an - E0[i - 1][0]) / (E0[i][0] - E0[i - 1][0]); return [1, 2, 3].map(j => lerp(E0[i - 1][j], E0[i][j], t)); } return E0[3].slice(1);
    }
    /** la zone choisie : {deps (null : toute la France), nom, view, centre, rate} */
    function zoneChoisie(spec, o, premier) {
        const D0 = GC.loaded('fr-departements'), R0 = GC.loaded('fr-regions'), fr = {deps: null, nom: '', view: CADRES.france}; if (!o.cadre || !D0) return fr; const texte = str(o.zone, 80) || premier || ''; if (!texte) return {...fr, rate: ''};
        const boite = Z => { const b = [1e9, 1e9, -1e9, -1e9]; Z.forEach(z => { b[0] = Math.min(b[0], z.bbox[0]); b[1] = Math.min(b[1], z.bbox[1]); b[2] = Math.max(b[2], z.bbox[2]); b[3] = Math.max(b[3], z.bbox[3]); }); const dx = (b[2] - b[0]) * .05, dy = (b[3] - b[1]) * .05; return [b[0] - dx, b[1] - dy, b[2] + dx, b[3] + dy]; };
        const lot = (ids, nom) => { const Z = D0.zones.filter(z => ids.has(z.id)); return Z.length ? {deps: ids, nom, view: boite(Z)} : {...fr, rate: texte}; }, zd = GC.matchZone(D0, texte), c = zd && o.cadre !== 'village' ? null : trouve(spec, texte); if (c?.attend) return {attend: c.attend};
        const codeDep = zd?.id || (c?.code ? depDe(c.code) : '');
        if (o.cadre === 'village') { if (!c) return {...fr, rate: texte}; const la = o.rayon / 111.2, lo = la / Math.max(.2, Math.cos(c.lat * RAD)); return {deps: null, nom: c.nom, view: [c.lon - lo, c.lat - la, c.lon + lo, c.lat + la], centre: c}; }
        if (o.cadre === 'dep') { const z = D0.zones.find(x => x.id === codeDep); return z ? lot(new Set([z.id]), z.name) : {...fr, rate: texte}; }
        const a = ANCIENNES[cle(texte)]; if (a) return lot(new Set(a.split(' ')), texte); const zr = R0 && (GC.matchZone(R0, texte) || R0.zones.find(r => r.id === D0.zones.find(x => x.id === codeDep)?.parent)); return zr ? lot(new Set(D0.zones.filter(z => z.parent === zr.id).map(z => z.id)), zr.name) : {...fr, rate: texte};
    }
    /** ce qu'on doit dire du chiffre d'une année ; court : sur un téléphone ; deux : quand deux années se comparent */
    function dOu(po, y, {deux = false, court: c = false} = {}) {
        const A0 = po.ans, v = {year: an4(y)}; if (y < A0[0]) return c ? T('{year} : estimé par département.', v) : deux ? T('{year} : estimé, on n’a que le chiffre du département, réparti comme en 1876.', v) : T('Estimé : on n’a que le chiffre du département, réparti comme en 1876.');
        const i = A0.findIndex(x => x >= y); if (A0[i] === y) return c ? T('{year} : compté (Insee).', v) : deux ? T('{year} : habitants comptés (Insee).', v) : T('Habitants comptés en {year} (Insee).', v);
        v.a = an4(A0[i - 1]); v.b = an4(A0[i]); return c ? T('{year} : calculé entre {a} et {b}.', v) : deux ? T('{year} : calculé entre les recensements de {a} et de {b}.', v) : T('Entre les recensements de {a} et de {b} : calculé.', v);
    }
    /** un nombre estimé, arrondi : deux chiffres suffisent */
    const rondeur = n => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1); return Math.round(n / p) * p; };
    const gens = (n0, est, n = est && n0 < 1e6 ? rondeur(n0) : n0) => (n >= 1e6 ? (est ? T('environ {m} millions d’habitants', {m: nf1(n / 1e6)}) : T('{m} millions d’habitants', {m: nf1(n / 1e6)})) : est ? T('environ {n} habitants', {n: nf(n)}) : n < 2 ? T('{n} habitant', {n: nf(n)}) : T('{n} habitants', {n: nf(n)}));
    function siecles(spec, W, fs) {
        const {H, t, b} = V.size(spec, W), o = V.vals(spec), noir = c => pc('fond', T('La nuit'), `<rect width="${q(W)}" height="${H}" fill="${c}"/>`), a1 = manque([COM(), POP()]), a2 = fonds(['fr-departements', 'monde-50m', o.cadre === 'region' || o.limites === 'region' ? 'fr-regions' : '']);
        if (a1 || a2) return attendre(spec, W, H, Promise.all([a1, a2]), T('Chargement des habitants de 34 877 communes…')); const po = population(); if (!po || !COM().v || !E.canvasOk()) return vide(spec, W, H, fs, noir(o.nuit), T('Les habitants des communes n’ont pas pu être chargés. Recharge la page, puis réessaie.'));
        const lig = rowsOf(spec, 'rows', 400).filter(r => str(r.place, 90)), L = lieux(spec, lig.map(r => r.place)); if (L.attend) return attendre(spec, W, H, L.attend); const pied = notes(L), zone = zoneChoisie(spec, o, str(lig[0]?.place, 90)); if (zone.attend) return attendre(spec, W, H, zone.attend);
        if (zone.rate !== undefined) pied.push({k: 'warn', text: zone.rate ? T('« {zone} » n’a pas été trouvé : toute la France est montrée.', {zone: zone.rate}) : T('Écris la région, le département ou le village dans « Laquelle, lequel ? ».')});
        /* l'année, ou les deux nuits, et ce que ▶ fait bouger */
        const y0 = Number(spec.o?.__year), film = spec.o?.__year !== undefined && Number.isFinite(y0), ava = o.ava, borne = y => clamp(Math.round(y), 1801, 2025), A1 = borne(ava ? o.an : film ? y0 : o.an), av = film && ava ? clamp((y0 - o.an) / ((o.an2 - o.an) || 1), 0, 1) : null, B1 = borne(ava === 'cote' && film ? y0 : o.an2), part = ava === 'curseur' ? (av === null ? o.coupe / 100 : 1 - av) : ava === 'fondu' ? (av === null ? o.fondu / 100 : av) : 1;
        const debout = ava === 'cote' && H > W * 1.12, m = W * .012, haut = sousTitre(t) + (ava === 'cote' ? clamp(W * .075, 34, 74) : 0), bas = b + H * .055, boites = ava !== 'cote' ? [[0, 0, W, H]] : debout ? [[0, 0, W, (H + t - b) / 2], [0, (H + t - b) / 2, W, H]] : [[0, 0, W / 2, H], [W / 2, 0, W, H]];
        const prs = boites.map((B, i) => carte(spec, zone.view, W, H, ava !== 'cote' ? {t: t + H * .015, b: b + H * .02} : debout ? {t: i ? H * .05 : t + H * .05, b: i ? bas : bas - b, y0: B[1], h: B[3] - B[1]} : {t: haut, b: bas, x0: B[0] + m, l: W / 2 - 2 * m}));
        const k = E.moteur?.finesse || Math.min(film ? 1.25 : 2, clamp(1800 / Math.max(W, H), .5, 2)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)), clef = [prs.map(p => p.cle).join(';'), w, h, zone.nom, ava, A1, ava ? B1 : '', Math.round(part * 1000), o.taille, o.force, o.campagne, o.teinte, o.tc, o.nuit].join('|');
        const im = memoire(NUITS, clef, film ? 4 : 8, () => {
            const c = toile(w, h), g = c.getContext('2d'), I = g.createImageData(w, h), O = I.data, M = prs.map(p => masque(p, w, h, k, zone)), V1 = new Float32Array(w * h), deux = ava === 'curseur' || ava === 'fondu', V2 = deux ? new Float32Array(w * h) : V1, cx = W * part, st = [];
            st.push(lueurs(V1, w, h, k, po, prs[0], A1, o, zone, ava === 'curseur' ? [0, 0, W, H] : boites[0])); if (ava) st.push(lueurs(V2, w, h, k, po, prs[prs.length - 1], B1, o, zone, ava === 'cote' ? boites[1] : [0, 0, W, H]));
            /* de la force à la couleur : une table par sol (mer, pays autour, France, hors de la zone) et par nuit ; la mer et les voisins ne renvoient presque rien */
            const sol = [0, .1, .34, .17].map(m => rgb(mix(o.nuit, '#33456f', m))), rend = [.28, .5, 1, 1], NT = 4096, VM = 9, bl = c0 => c0.map(v => lerp(v, 255, .74)), table = C => { const Bl = bl(C), t = new Uint8ClampedArray(NT * 12); for (let z = 0; z < 4; z++) for (let i = 0; i < NT; i++) { const v = i / NT * VM * rend[z], a = 1 - Math.exp(-1.5 * v), e = clamp(Math.log(Math.max(v, 1e-6) / .8) / 2.1, 0, 1); for (let j = 0; j < 3; j++) { const y = sol[z][j] + (C[j] - sol[z][j]) * a; t[(z * NT + i) * 3 + j] = y + (Bl[j] - y) * e; } } return t; };
            const T1 = table(teinteAn(o, A1)), T2 = ava ? table(teinteAn(o, B1)) : T1, kv = NT / VM, xk = ava === 'curseur' ? Math.round(cx * k) : ava === 'cote' && !debout ? Math.round(W / 2 * k) : w, yk = ava === 'cote' && debout ? Math.round(boites[1][1] * k) : h, f = ava === 'fondu' ? part : 0;
            for (let y = 0, i = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, i++, j += 4) {
                const deux2 = x >= xk || y >= yk, z = (deux2 && ava === 'cote' ? M[1] : M[0])[i] * NT, v = (deux2 ? V2 : V1)[i] * kv, n = (z + (v < NT ? v | 0 : NT - 1)) * 3, Q = deux2 ? T2 : T1; let r = Q[n], gg = Q[n + 1], bb = Q[n + 2];
                if (f) { const v2 = V2[i] * kv, n2 = (z + (v2 < NT ? v2 | 0 : NT - 1)) * 3; r += (T2[n2] - r) * f; gg += (T2[n2 + 1] - gg) * f; bb += (T2[n2 + 2] - bb) * f; }
                O[j] = r; O[j + 1] = gg; O[j + 2] = bb; O[j + 3] = 255;
            }
            g.putImageData(I, 0, 0); return {svg: imageSvg(c, W, H, .8), st};
        });
        let s = noir(o.nuit) + pc('lueurs', T('Les lueurs des communes'), im.svg); const zones = (o.limites === 'region' ? GC.loaded('fr-regions') : GC.loaded('fr-departements'))?.zones || [];
        if (o.limites !== 'non') { const tr = prs.map((p, i) => trace(`lim${o.limites}${i}`, p, () => frontieres(zones.filter(z => croise(z.bbox, p.view, 4)), p, W, H, .9))); const d = boites.map((B, i) => { const g = `<path d="${tr[i]}" fill="none" stroke="#7d93c4" stroke-width="${q2(clamp(W / 1100, .45, 1.1))}" stroke-opacity=".34" stroke-linejoin="round"/>`; return cadreEn(spec, B, g, i); }).join(''); s += pc('limites', T('Les limites'), d); }
        if (ava === 'cote') s += pc('rideau', T('La limite des deux images'), debout ? `<line x1="0" y1="${q(boites[1][1])}" x2="${q(W)}" y2="${q(boites[1][1])}" stroke="#ffffff" stroke-width="1.5"/>` : `<line x1="${q(W / 2)}" y1="${q(t)}" x2="${q(W / 2)}" y2="${q(H - b)}" stroke="#ffffff" stroke-width="1.5"/>`);
        /* l'année, le compte, d'où vient le chiffre */
        const halo = '#02040a', x0 = Math.max(12, W * .022), pris = [], combien = (st, y, larg) => { if (!o.compte) return []; const est = y < po.ans[0]; if (W < 560) return [gens(Math.round(st.total), est)]; const tx = [(zone.nom ? (zone.deps ? T('{zone} : {n} communes', {zone: zone.nom, n: nf(st.vus)}) : T('Autour {ofPlace} : {n} communes', {ofPlace: deNom(zone.nom), n: nf(st.vus)})) : T('{n} communes', {n: nf(st.vus)})), gens(Math.round(st.total), est)]; return D.largeur(tx.join(' · '), sz) * 1.06 < larg ? [tx.join(' · ')] : tx; }, sz = Math.max(9.3, fs * .95);
        const titreAn = (cl, texte, x, y0, z, a, sous) => { const wa = D.largeur(texte, z) * 1.06, ws = Math.max(0, ...sous.map(m => D.largeur(m, sz) * 1.06)); if (o.grand) s += pc('annee:' + cl, T('L’année'), mot(x, y0 + z * .5, texte, {s: z, a, c: '#ffffff', halo})); const y1 = y0 + (o.grand ? z : 0); if (sous.length) s += pc('compte:' + cl, T('Le nombre de communes'), sous.map((m, i) => mot(x, y1 + sz * (.8 + i * 1.3), m, {s: sz, a, c: '#c9d3e6', halo, w: 600})).join('')); const l = Math.max(o.grand ? wa : 0, ws), h2 = (o.grand ? z : 0) + sous.length * sz * 1.3 + 6; pris.push([a === 'end' ? x - l - 6 : x - 4, y0 - 2, l + 10, h2]); };
        const zA = clamp(W * .062, 25, 62), yA = sousTitre(t) + Math.max(5, W * .008), st = im.st;
        if (!ava) titreAn('a', an4(A1), x0, yA, zA, 'start', combien(st[0], A1, W * .5));
        else if (ava === 'fondu') titreAn('a', T('{a} → {b}', {a: an4(A1), b: an4(B1)}), x0, yA, zA * .82, 'start', [T('Fondu : {p} % de la seconde nuit', {p: String(Math.round(part * 100))})]);
        else if (ava === 'curseur') { titreAn('a', an4(A1), x0, yA, zA, 'start', combien(st[0], A1, W * .42)); titreAn('b', an4(B1), W - x0, yA, zA, 'end', combien(st[1], B1, W * .42)); }
        else boites.forEach((B, i) => titreAn('ab'[i], an4(i ? B1 : A1), B[0] + x0, i && debout ? B[1] + Math.max(12, W * .018) : yA, zA * (debout ? .9 : .82), 'start', combien(st[i], i ? B1 : A1, (B[2] - B[0]) * .9)));
        const corse = !zone.deps && o.cadre !== 'village', serre = W < 560, mz = Math.max(9, fs * .8), ans2 = ava && A1 !== B1 ? [A1, B1] : [A1], dire = ans2.map(y => dOu(po, y, {deux: ans2.length > 1, court: serre})); if (corse && ans2.some(y => y < 1936 && y >= po.ans[0])) dire.push(serre ? T('Corse : estimée.') : T('Corse avant 1936 : estimée d’après le département.'));
        const ml = (serre ? [T('Nuit imaginée à partir des vrais chiffres.') + ' ' + dire.join(' ')] : [T('Nuit imaginée à partir des vrais chiffres : une lueur par commune, selon ses habitants.'), ...dire]).flatMap(m => lignes(m, W - 2 * x0, mz, 3)), hm = ml.length * mz * 1.32 + 6, ym = H - b - 6 - hm; pris.push([x0, ym, Math.max(...ml.map(m => D.largeur(m, mz))) * 1.06, hm]);
        if (ava === 'curseur') { const x = clamp(W * part, 1, W - 1), r = Math.max(9, W * .013), y = ym - r * 1.6; s += pc('rideau', T('Le curseur'), `<line x1="${q(x)}" y1="${q(t)}" x2="${q(x)}" y2="${q(ym - 4)}" stroke="#ffffff" stroke-width="1.6"/><rect x="${q(x - r * 1.5)}" y="${q(y - r)}" width="${q(r * 3)}" height="${q(r * 2)}" fill="#ffffff"/><path d="M${q(x - r * .5)} ${q(y - r * .5)}L${q(x - r)} ${q(y)}L${q(x - r * .5)} ${q(y + r * .5)}M${q(x + r * .5)} ${q(y - r * .5)}L${q(x + r)} ${q(y)}L${q(x + r * .5)} ${q(y + r * .5)}" fill="none" stroke="#11161f" stroke-width="1.6"/>`); pris.push([x - r * 1.5, y - r, r * 3, r * 2], [x - 3, t, 6, ym - t]); }
        s += pc('mention', T('D’où vient ce chiffre'), ml.map((m, i) => mot(x0, ym + mz * (.75 + i * 1.32), m, {s: mz, a: 'start', c: '#c3cee2', halo, w: 600})).join(''));
        /* mes villages */
        const dehors = new Set(), vus = new Set(), dedans = (p, B, i) => p[0] > B[0] + 3 && p[0] < B[2] - 3 && p[1] > Math.max(t, B[1]) + 3 && p[1] < Math.min(H - b, B[3]) - 3;
        boites.forEach((B, bi) => {
            const pr = prs[bi], E1 = []; lig.forEach(r => {
                const g = L.de(r.place); if (!g) return; const nom = str(r.text, 60) || g.nom, k0 = keyOf(g.nom) + (g.code ? '' : '-x'), cl = ava === 'cote' ? `${k0}-${'ab'[bi]}` : k0; if (vus.has(cl)) return; vus.add(cl); const p = pr.p(g.lon, g.lat); if (!dedans(p, B)) { dehors.add(g.nom); return; }
                const c = hexOk(r.color) ? r.color : o.jaune, a = g.code ? habitants(g.code, bi ? B1 : A1) : null, d = ava === 'curseur' || ava === 'fondu' ? (g.code ? habitants(g.code, B1) : null) : null, sait = x => x && x.comment !== 'inconnu', tx = !o.hab || !sait(a) ? '' : d ? T('{a} → {b} habitants', {a: nf(a.n), b: nf(d.n)}) : gens(a.n, a.comment === 'estime');
                E1.push({k: cl, w: (a?.n || 1) + 1, x: p[0], y: p[1], r: Math.max(5, 6.5 * Math.sqrt(W * H) / 822), l: [nom, ...(tx ? [tx] : [])], s: Math.max(10, fs * 1.02), s2: Math.max(9.2, fs * .88), c, note: `${nom}${a && sait(a) ? ` : ${gens(a.n, a.comment === 'estime')} (${an4(bi ? B1 : A1)})` : ''}`});
            });
            if (zone.centre && !E1.some(e => Math.hypot(e.x - pr.p(zone.centre.lon, zone.centre.lat)[0], e.y - pr.p(zone.centre.lon, zone.centre.lat)[1]) < 4)) { const p = pr.p(zone.centre.lon, zone.centre.lat), r = Math.max(7, W * .011); s += pc(ava === 'cote' ? 'autour:' + 'ab'[bi] : 'autour', T('Le village au milieu'), `<path d="M${q(p[0] - r)} ${q(p[1])}H${q(p[0] - r * .4)}M${q(p[0] + r * .4)} ${q(p[1])}H${q(p[0] + r)}M${q(p[0])} ${q(p[1] - r)}V${q(p[1] - r * .4)}M${q(p[0])} ${q(p[1] + r * .4)}V${q(p[1] + r)}" fill="none" stroke="#ffffff" stroke-width="1.5"/>` + mot(p[0], p[1] + r + fs * .9, zone.nom, {s: Math.max(9.5, fs), c: '#ffffff', halo})); pris.push([p[0] - r, p[1] - r, 2 * r, 2 * r + fs * 1.8]); }
            const mis = etiquettes(E1, W, H, {t: Math.max(t, B[1]), b: Math.max(b, H - B[3]), x0: B[0], x1: B[2], pris, loin: Math.max(18, 24 * Math.sqrt(W * H) / 822)}), ok = new Set(mis.map(e => e.k));
            s += E1.map(e => pc('village:' + e.k, e.l[0], bulle(e.note) + `<circle cx="${q(e.x)}" cy="${q(e.y)}" r="${q2(e.r)}" fill="none" stroke="${halo}" stroke-width="3.4" stroke-opacity=".6"/><circle cx="${q(e.x)}" cy="${q(e.y)}" r="${q2(e.r)}" fill="none" stroke="${e.c}" stroke-width="1.7"/>`)).join('') + mis.map(e => pc('nom:' + e.k, e.l[0], rappel(e, e.c) + mot(e.tx, e.ty, e.l[0], {s: e.s, a: e.a, c: e.c, halo}) + (e.l[1] ? mot(e.tx, e.ty + e.s * .55 + e.s2 * .72, e.l[1], {s: e.s2, a: e.a, c: '#ffffff', halo, w: 600}) : ''))).join('');
            const perdu = E1.filter(e => !ok.has(e.k)).length; if (perdu && !bi) pied.push({k: 'note', text: perdu === 1 ? T('1 nom de village n’a pas trouvé de place : zoome, ou choisis un cadre plus serré.') : T('{n} noms de villages n’ont pas trouvé de place : zoome, ou choisis un cadre plus serré.', {n: nf(perdu)})});
        });
        if (dehors.size) pied.push({k: 'note', text: T('Hors de cette image : {list}.', {list: [...dehors].slice(0, 5).join(', ') + (dehors.size > 5 ? '…' : '')})});
        pied.push({k: 'src', keep: true, text: A1 < po.ans[0] || (ava && B1 < po.ans[0]) || corse && A1 < 1936 ? T('Habitants : Insee, population des communes de 1876 à 2025, et Statistique générale de la France par département (Licence Ouverte 2.0)') : T('Habitants : Insee, population des communes de 1876 à 2025 (Licence Ouverte 2.0)')});
        const desc = ava ? T('La France de nuit, imaginée à partir du nombre d’habitants de chaque commune : {a} et {b}.', {a: an4(A1), b: an4(B1)}) : T('La France de nuit en {year}, imaginée à partir du nombre d’habitants de chaque commune : {n} communes, {m}.', {year: an4(A1), n: nf(st[0].vus), m: gens(Math.round(st[0].total), A1 < po.ans[0])});
        return {h: H, svg: s, legend: [], desc, foot: pied};
    }
    /** ce qui dépasse d'un cadre n'est pas montré */
    const cadreEn = (spec, B, svg, i) => { const id = idOf(spec, 'hbc' + i); return `<clipPath id="${id}"><rect x="${q(B[0])}" y="${q(B[1])}" width="${q(B[2] - B[0])}" height="${q(B[3] - B[1])}"/></clipPath><g clip-path="url(#${id})">${svg}</g>`; };


    /** la boule vue de face, dans le même sens que la projection « globe » des cartes : vers la droite de l'image, vers le haut, vers nous */
    const espace = (lon, lat) => { const l = lon * RAD, f = lat * RAD; return [Math.cos(f) * Math.cos(l), Math.cos(f) * Math.sin(l), Math.sin(f)]; }, fois = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    function face([lon, lat], rot) { const l = lon * RAD, f = lat * RAD, c = Math.cos(rot * RAD), s = Math.sin(rot * RAD), est = [-Math.sin(l), Math.cos(l), 0], nord = [-Math.sin(f) * Math.cos(l), -Math.sin(f) * Math.sin(l), Math.cos(f)]; return {d: est.map((v, i) => v * c - nord[i] * s), h: est.map((v, i) => v * s + nord[i] * c), n: espace(lon, lat)}; }
    /** un bruit doux dans l'espace : posé sur la boule, il n'a ni couture ni étirement */
    let GRAIN = null; const grain = (x, y, z) => {
        if (!GRAIN) { const f = D.rnd({o: {}}, 'nuages'); GRAIN = Float32Array.from({length: 32768}, () => f()); }
        const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w), i0 = i & 31, i1 = i + 1 & 31, j0 = (j & 31) << 5, j1 = (j + 1 & 31) << 5, k0 = (k & 31) << 10, k1 = (k + 1 & 31) << 10, G = GRAIN;
        const l = (m, n) => { const p = G[m + n + i0]; return p + (G[m + n + i1] - p) * a; }, d = l(k0, j0), e = l(k1, j0); const d2 = d + (l(k0, j1) - d) * b, e2 = e + (l(k1, j1) - e) * b; return d2 + (e2 - d2) * c;
    };
    const CIELS = new Map();
    /** les nuages, imaginés, du côté du jour : une image blanche plus ou moins transparente, vue de face comme le globe */
    function nuages({nw, nh, bw, bh, x0, y0, R, centre, rot, S, part}) {
        const c = toile(nw, nh), g = c.getContext('2d'), I = g.createImageData(nw, nh), O = I.data, F = new Float32Array(nw * nh).fill(-1), {d: P, h: Q, n: C} = face(centre, rot);
        const so = espace(S[0], S[1]), seuil = lerp(.63, .47, part), sx = fois(so, P), sy = fois(so, Q), ls = Math.hypot(sx, sy) || 1, vx = Math.round(sx / ls * 1.4), vy = Math.round(-sy / ls * 1.4), Jr = new Float32Array(nw * nh);
        for (let y = 0, i = 0; y < nh; y++) for (let x = 0; x < nw; x++, i++) {
            const dx = ((x + .5) / nw * bw + x0) / R, dy = -((y + .5) / nh * bh + y0) / R, r2 = dx * dx + dy * dy; if (r2 >= 1) continue; const z = Math.sqrt(1 - r2), X = dx * P[0] + dy * Q[0] + z * C[0], Y = dx * P[1] + dy * Q[1] + z * C[1], Z = dx * P[2] + dy * Q[2] + z * C[2];
            const j = clamp((X * so[0] + Y * so[1] + Z * so[2] + .04) / .26, 0, 1); if (j < .03) continue; const l = Math.abs(Z), u = grain(X * 1.7 + 5, Y * 1.7 + 3, Z * 2.4 + 9) - .5, w = grain(Y * 1.7 + 21, Z * 2.4 + 13, X * 1.7 + 2) - .5; // le grand mouvement de l'air
            let m = 0, f = 2.3, p = .5, X1 = X + u * .9, Y1 = Y + w * .9, Z1 = (Z + (u + w) * .3) * 1.7; for (let t = 0; t < 6; t++) { m += p * grain(X1 * f + t * 5, Y1 * f + t * 3, Z1 * f + t * 7); const a1 = X1 * .8 - Y1 * .6, b1 = X1 * .6 + Y1 * .8; X1 = a1 * .8 - Z1 * .6; Z1 = a1 * .6 + Z1 * .8; Y1 = b1; f *= 2.13; p *= .52; } // tourné à chaque tour : pas de trame
            F[i] = m / 1.021 + .035 * Math.exp(-((l / .13) ** 2)) - .045 * Math.exp(-(((l - .42) / .12) ** 2)) + .03 * Math.exp(-(((l - .78) / .12) ** 2)); Jr[i] = j * j * (3 - 2 * j); // plus à l'équateur et vers 50°, moins au-dessus des déserts
        }
        for (let y = 0, i = 0, k = 0; y < nh; y++) for (let x = 0; x < nw; x++, i++, k += 4) {
            if (F[i] < 0) continue; const e = clamp((F[i] - seuil) / .17, 0, 1), xa = x + vx, ya = y + vy, av = xa >= 0 && ya >= 0 && xa < nw && ya < nh && F[ya * nw + xa] >= 0 ? F[ya * nw + xa] : F[i], t = clamp(.93 + (F[i] - av) * 3.4, .74, 1); if (e <= 0) continue;
            O[k] = 255 * t; O[k + 1] = 255 * Math.min(1, t * 1.008); O[k + 2] = 255 * Math.min(1, t * 1.02); O[k + 3] = Math.round(e ** 1.25 * .95 * Jr[i] * 63) * 255 / 63;
        }
        g.putImageData(I, 0, 0); return imageSvg(c, bw, bh, undefined, 'image/png');
    }

    /* ═════════ 🌍 La Terre à l'heure de sa naissance ═════════ */
    const MOTS_N = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50};
    const nombre = s => { const l = String(s || '').split(' ').filter(w => w in MOTS_N); return l.length ? l.reduce((a, w) => a + MOTS_N[w], 0) : null; };
    /** l'heure d'un acte : « 4 h du matin », « 16:30 », « quatre heures et demie de relevée », « midi » → minutes depuis minuit ; null : pas d'heure */
    function heureDe(texte) {
        const s = cle(texte); if (!s) return null; let h = null, m = 0, suite = '';
        if (/\bminuit\b/.test(s)) { h = 0; suite = s.split('minuit')[1]; } else if (/\bmidi\b/.test(s) && !/\bapres midi\b/.test(s)) { h = 12; suite = s.split('midi')[1]; } else {
            const c = s.match(/\b(\d{1,2}) ?(?:h|hs|hrs?|heures?)? ?(\d{1,2})?(?!\d)(.*)$/), l = s.match(/^(.*?)\bheures?\b(.*)$/); if (c) { h = Number(c[1]); m = Number(c[2] || 0); suite = c[3]; } else if (l) { h = nombre(l[1]); suite = l[2]; } if (h === null) return null; }
        if (/\bmoins\b/.test(suite)) m = -(/quart/.test(suite) ? 15 : nombre(suite) || 0); else if (/trois quarts/.test(suite)) m = 45; else if (/\bquart\b/.test(suite)) m = 15; else if (/\bdemie?\b/.test(suite)) m = 30; else if (!m) { const c = suite.match(/\b(\d{1,2})\b/), n = /minute/.test(suite) || /^ et /.test(suite) ? nombre(suite.split('minute')[0]) : null; m = c ? Number(c[1]) : n || 0; }
        if (h < 12 && /\b(soir|apres midi|relevee|pm)\b/.test(s)) h += 12; else if (h < 12 && h >= 7 && /\bnuit\b/.test(s)) h += 12; else if (h === 12 && /\bsoir\b/.test(s)) h = 0; if (h > 24 || Math.abs(m) > 59) return null; return ((h * 60 + m) % 1440 + 1440) % 1440;
    }
    const GED = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    /** une date écrite → {y, m, d, flou: '' | 'jour' | 'mois'} ou null */
    function jourDe(texte) {
        const s = str(texte, 60); if (!s) return null; let r = ext.calendarMore?.parseDate?.(s) || null; const g = s.match(/(\d{1,2})?\s*\b([a-z]{3})\s+(\d{3,4})$/i), k = g ? GED.indexOf(g[2].toLowerCase()) : -1; if (!r && k >= 0) r = {y: Number(g[3]), m: k + 1, d: Number(g[1]) || undefined};
        if (!r?.m && root.LCNDA_AUTREFOIS && /\ban\b/i.test(s)) { try { const x = root.LCNDA_AUTREFOIS.republican(s); if (x?.ok && x.greg && x.dir !== 'greg2rep') r = x.greg; } catch (_) { /* pas une date républicaine */ } }
        if (!r) { const a = s.match(/(?:^|[^\d])(1\d{3}|20\d{2})(?!\d)/); if (a) r = {y: Number(a[1])}; } // « ABT 1802 » : l'année au moins
        if (!r || !(r.y > 0) || r.y > 2200) return null; return {y: r.y, m: r.m || 7, d: r.d || (r.m ? 15 : 1), flou: !r.m ? 'mois' : !r.d ? 'jour' : ''};
    }
    const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    /** « 14 juillet 1802 » (l'année en moins si l'on veut), dans la langue de l'app */
    function dateMots(t, annee = true) {
        const L = root.LCNDA_I18N?.lang; if (L && L !== 'fr') { try { return new Date(t).toLocaleDateString(root.LCNDA_I18N.locale?.() || L, {timeZone: 'UTC', day: 'numeric', month: 'long', ...(annee ? {year: 'numeric'} : {})}); } catch (_) { /* la date en français */ } }
        const d = new Date(t); return `${d.getUTCDate() === 1 ? '1er' : d.getUTCDate()} ${MOIS[d.getUTCMonth()]}${annee ? ' ' + d.getUTCFullYear() : ''}`;
    }
    /** « 4 h du matin », « 7 h 35 du soir », « midi » */
    function heureMots(min) {
        const n = ((Math.round(min) % 1440) + 1440) % 1440, h = Math.floor(n / 60), m = n % 60; if (!m && !h) return T('minuit'); if (!m && h === 12) return T('midi'); const x = {h: String(h > 12 ? h - 12 : h), m: String(m).padStart(2, '0')};
        if (h === 0) return T('minuit {m}', {m: String(m)}); if (h < 12) return m ? T('{h} h {m} du matin', x) : T('{h} h du matin', x); if (h < 18) return m ? T('{h} h {m} de l’après-midi', x) : T('{h} h de l’après-midi', x); return m ? T('{h} h {m} du soir', x) : T('{h} h du soir', x);
    }
    const dateUTC = (y, m, d, min = 0) => { const t = new Date(Date.UTC(2000, m - 1, d, 0, min)); t.setUTCFullYear(y + t.getUTCFullYear() - 2000); return t.getTime(); };
    const OU = new Map();
    /** le pays et le département d'un lieu : par son code Insee, sinon par sa position sur la carte (« Le Bourg 45.55, 2.31 ») */
    function ou(lieu) {
        const k = lieu.code || `${lieu.pays || ''}|${lieu.lon},${lieu.lat}`; if (OU.has(k)) return OU.get(k); const dans = (id, tol) => { const Z = GC.loaded(id)?.zones || []; for (const d of [0, tol, tol * 2.5]) for (const [a, b] of d ? [[d, 0], [-d, 0], [0, d], [0, -d]] : [[0, 0]]) { const x = lieu.lon + a, y = lieu.lat + b, z = Z.find(z => x >= z.bbox[0] && x <= z.bbox[2] && y >= z.bbox[1] && y <= z.bbox[3] && GC.inZone(z, x, y)); if (z) return z.id; } return ''; }; // un port est souvent juste à côté d'une côte simplifiée
        let dep = lieu.code ? depDe(lieu.code) : '', pays = lieu.code ? 'FR' : lieu.pays || ''; if (!lieu.code) { if (!pays || pays === 'FR') dep = dans('fr-departements', .04); pays = dep ? 'FR' : pays || dans('monde-50m', .2); if (pays === 'FR' && !dep) pays = ''; } const r = {dep, country: {FR: 'France', CA: 'Canada'}[pays] || pays}; if (GC.loaded('monde-50m') && GC.loaded('fr-departements')) OU.set(k, r); return r;
    }
    /** l'instant d'un acte : {utc, local (l'heure du lieu, en ms), min, kind, phrase} ; lieu : {lon, lat, nom, code} ; avant l'heure nationale, l'heure du soleil du village (calcul de heritage-ciel-heure.js) */
    function moment(j, min, lieu, TZ) {
        const local = dateUTC(j.y, j.m, j.d, min), C = ext.cielHeure, p2 = n => String(n).padStart(2, '0'), {dep, country} = ou(lieu); let r = null;
        if (C?.realHour && TZ && !/^97/.test(dep)) { try { r = C.realHour({date: `${String(j.y).padStart(4, '0')}-${p2(j.m)}-${p2(j.d)}`, time: `${p2(Math.floor(min / 60))}:${p2(min % 60)}`, place: {name: lieu.nom, country, county: GC.loaded('fr-departements')?.zones.find(z => z.id === dep)?.name || '', lat: lieu.lat, lng: lieu.lon}}, TZ); } catch (_) { r = null; } }
        const u = r?.utc && r.kind !== 'soleil' ? Date.parse(r.utc + ':00Z') : NaN; if (Number.isFinite(u)) { const fr = !root.LCNDA_I18N?.lang || root.LCNDA_I18N.lang === 'fr', ph = String(r.sentence || ''); return {utc: u, local, min, kind: r.kind, phrase: fr ? ph.replace(/\bde le /g, 'du ').replace(/\bde les /g, 'des ') : ph}; }
        const avant = r?.kind === 'soleil'; return {utc: local - lieu.lon * 240000, local, min, kind: 'soleil', suppose: !avant, phrase: avant ? T('{hour}, à l’heure du soleil {ofPlace} : chaque village avait alors la sienne.', {hour: maj(heureMots(min)), ofPlace: deNom(lieu.nom)}) : T('{hour}, à l’heure du soleil {ofPlace} : c’est ce que l’app a supposé.', {hour: maj(heureMots(min)), ofPlace: deNom(lieu.nom)})};
    }
    /** la hauteur du Soleil (degrés) et s'il monte, en un lieu, quand il est au zénith en S = [lon, lat] */
    function haut(lieu, S) { const f = lieu.lat * RAD, d = S[1] * RAD, h = (lieu.lon - S[0]) * RAD; return {h: Math.asin(clamp(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(h), -1, 1)) / RAD, monte: Math.sin(h) < 0}; }
    const CIEL = {jour: ['il fait jour', 'Il fait jour.'], leve: ['le Soleil se lève', 'Le Soleil se lève.'], couche: ['le Soleil se couche', 'Le Soleil se couche.'], aube: ['le jour se lève', 'Le jour se lève.'], soir: ['la nuit tombe', 'La nuit tombe.'], nuit: ['il fait nuit', 'Il fait nuit.']};
    const etat = ({h, monte}) => (h > 5 ? 'jour' : h > -.9 ? (monte ? 'leve' : 'couche') : h > -10 ? (monte ? 'aube' : 'soir') : 'nuit');
    const pas180 = a => ((a + 540) % 360 + 360) % 360 - 180;
    /** aller de A vers B sur la Terre, de tant de degrés */
    function vers(A0, B0, deg) {
        const v = ([lo, la]) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)], a = v(A0), b = v(B0), w = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)); if (w < 1e-4 || w > Math.PI - 1e-4) return A0;
        const t = deg * RAD / w, s = Math.sin(w), ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s, c = [0, 1, 2].map(i => a[i] * ka + b[i] * kb); return [Math.atan2(c[1], c[0]) / RAD, Math.asin(clamp(c[2], -1, 1)) / RAD];
    }
    const ecart = (a, b) => Math.acos(clamp(Math.sin(a[1] * RAD) * Math.sin(b[1] * RAD) + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.cos((a[0] - b[0]) * RAD), -1, 1)) / RAD;
    const NAIT = {n: '{name} naît {atPlace}.', m: '{name} se marie {atPlace}.', d: '{name} meurt {atPlace}.'};
    function globe(spec, W, fs) {
        const {H, t, b} = V.size(spec, W), o = V.vals(spec), v = V.read(spec), ciel0 = c => pc('fond', T('Le ciel'), `<rect width="${q(W)}" height="${H}" fill="${c}"/>`), nuit = '#04060d', TZf = donnee('tz-europe-amerique.json');
        const R0 = rowsOf(spec, 'rows', 400).filter(r => str(r.name, 80) || str(r.date, 60)), qui = cle(o.qui), bon = r => (!qui || cle(r.name).includes(qui)) && (!o.quel || sorteDe(r.what) === o.quel), main = R0.find(bon) || (qui && R0.find(r => cle(r.name).includes(qui))) || R0[0], pied = [];
        if (!main) return vide(spec, W, H, fs, ciel0(nuit), T('Écris une personne, une date et un lieu dans le tableau, ou pars de ta personne de départ.')); if (!bon(main)) pied.push({k: 'warn', text: T('Pas trouvé dans le tableau : l’app montre {name}.', {name: str(main.name, 80) || T('la première ligne')})});
        const a1 = manque([COM(), TZf, o.etoiles ? ETO() : null]), a2 = fonds(['fr-departements', 'monde-50m']); if (a1 || a2) return attendre(spec, W, H, Promise.all([a1, a2])); const autres = o.reperes === 'jour' || o.reperes === 'non' ? [] : rowsOf(spec, 'autres', 60).filter(r => str(r.place, 90));
        const L = lieux(spec, [main.place, ...R0.map(r => r.place), ...autres.map(r => r.place)]); if (L.attend) return attendre(spec, W, H, L.attend); const lieu = L.de(main.place), j = jourDe(main.date); pied.push(...notes(L)); if (spec.pres && autres.length) pied.push({k: 'note', text: T('Les autres : leur lieu connu le plus proche de cette date, à moins de dix ans.')});
        if (!lieu) return {...vide(spec, W, H, fs, ciel0(nuit), T('Il faut un lieu pour savoir où en était le Soleil : écris-le dans le tableau, ou sa position « Tulle 45.27, 1.77 ».')), foot: pied}; if (!j) return {...vide(spec, W, H, fs, ciel0(nuit), T('Il faut une date : écris-la dans le tableau, par exemple « 14 juillet 1802 ».')), foot: pied};
        /* l'instant */
        const lue = heureDe(main.time), min = o.heure === 'moi' ? Math.round(o.hc * 60) % 1440 : lue ?? 720, M = moment(j, min, lieu, TZf.v), av = clamp(Number(spec.o?.avance ?? 1), 0, 1), recul = (1 - av) * 12 * 3600000, utc = M.utc - recul, S = E.soleilA(new Date(utc)), Sfin = E.soleilA(new Date(M.utc)), film = av < 1;
        /* où est le globe, et quel côté il montre */
        const hh = H - t - b, debout = H > W * 1.08, cad = o.cadrage, d0 = ecart([lieu.lon, lieu.lat], Sfin), base = [lieu.lon, lieu.lat];
        let R = cad === 'pres' ? (debout ? W * .74 : Math.min(W * .6, H * .84)) : cad === 'milieu' ? Math.min(W * .44, hh * (debout ? .33 : .445)) : debout ? Math.min(W * .45, hh * .335) : Math.min(W * .355, hh * .47), X = cad === 'pres' ? (debout ? W * .6 : W * .78) : cad === 'milieu' || debout ? W / 2 : W * .985 - R, Y = cad === 'pres' ? (debout ? H * .8 : H * .72) : debout ? H - b - R - hh * .05 : t + hh / 2;
        const C0 = o.face === 'lieu' ? base : o.face === 'limite' ? vers(base, Sfin, d0 - 90) : o.face === 'jour' ? vers(base, Sfin, Math.min(d0, 66)) : vers(base, Sfin, clamp(d0 * .22, 8, 26)); X -= v.cx * W / 2; Y -= v.cy * H / 2; R *= v.z;
        const c1 = [pas180(C0[0]), clamp(C0[1] - v.i, -88, 88)], f = GC.fitProj({kind: 'ortho', lon: c1[0], lat: c1[1], rot: v.r}, [-180, -90, 180, 90], 2 * R, 2 * R, false), pt = l => { if (ecart([l.lon, l.lat], c1) > 88.5) return null; const p = f.p(l.lon, l.lat); return Number.isFinite(p[0]) ? [p[0] + X - R, p[1] + Y - R] : null; };
        const axes = face(c1, v.r); let s = ciel0(nuit), x0 = Math.max(12, W * .036); const haloT = '#04060d', cred = [{k: 'src', keep: true, text: E.credit('jour+nuit')}];
        /* les vraies étoiles, derrière la Terre */
        const e = ETO().v; if (o.etoiles && e?.ra) {
            const jj = utc / 86400000 + 2440587.5, gm = (280.46061837 + 360.98564736629 * (jj - 2451545)) % 360, foc = Math.max(W, H) * .72, tas = new Map();
            for (let i = 0; i < e.ra.length; i++) { const m = e.m[i] / 100; if (m > o.mag) continue; const u = espace(e.ra[i] / 1000 * 15 - gm, e.de[i] / 100), z = -fois(u, axes.n); if (z < .25) continue; const x = X + fois(u, axes.d) / z * foc, y = Y - fois(u, axes.h) / z * foc; if (x < 0 || y < 0 || x > W || y > H || Math.hypot(x - X, y - Y) < R * 1.015) continue;
                const g = m < 1 ? 3.4 : m < 2 ? 2.7 : m < 3 ? 2.1 : m < 4 ? 1.6 : 1.1, bv = e.bv?.[i] ?? 50, co = bv < 10 ? '#c9dcff' : bv > 110 ? '#ffd9b0' : '#ffffff', k = `${g}|${co}`; tas.set(k, (tas.get(k) || '') + `M${q(x)} ${q(y)}h.01`); }
            const kz = clamp(Math.sqrt(W * H) / 822, .7, 1.8); if (tas.size) { s += pc('etoiles', T('Les étoiles'), [...tas].sort().map(([k, d]) => { const [g, co] = k.split('|'); return `<path d="${d}" fill="none" stroke="${co}" stroke-width="${q2(g * kz)}" stroke-linecap="round" stroke-opacity="${q2(clamp(.35 + g * .2, 0, 1))}"/>`; }).join('')); cred.push({k: 'src', keep: true, text: T('Étoiles : HYG (CC BY-SA 4.0)')}); }
        }
        /* l'air autour de la Terre, plus clair du côté du Soleil ; puis la Terre */
        const uS = espace(S[0], S[1]), dS = [fois(uS, axes.d), -fois(uS, axes.h)];
        const ih = idOf(spec, 'hbh'), ic = idOf(spec, 'hbg'), hx = X + dS[0] * R * .035, hy = Y + dS[1] * R * .035, kf = film ? .36 : 1, B = [Math.max(0, X - R), Math.max(0, Y - R), Math.min(W, X + R), Math.min(H, Y + R)], bw = Math.max(4, B[2] - B[0]), bh = Math.max(4, B[3] - B[1]);
        s += pc('halo', T('L’air autour de la Terre'), `<defs><radialGradient id="${ih}" gradientUnits="userSpaceOnUse" cx="${q(hx)}" cy="${q(hy)}" r="${q(R * 1.12)}"><stop offset=".87" stop-color="#7fb8ff" stop-opacity=".6"/><stop offset=".93" stop-color="#4d8fe6" stop-opacity=".2"/><stop offset="1" stop-color="#3a78d0" stop-opacity="0"/></radialGradient></defs><circle cx="${q(hx)}" cy="${q(hy)}" r="${q(R * 1.12)}" fill="url(#${ih})"/>`);
        /* l'image source doit être lue en entier dès qu'on voit un pôle ou le 180e méridien : deux des points que E.pose regarde pour choisir sa fenêtre le lui disent */
        const pw = Math.round(bw * kf) | 1, ph = Math.round(bh * kf) | 1, brut = (x, y) => { const p = f.inv(x / kf + B[0] - X + R, y / kf + B[1] - Y + R); return p[0] === p[0] ? [pas180(p[0]), p[1]] : [NaN, NaN]; }; let entier = false; for (let i = 0; i <= 20 && !entier; i++) for (let k0 = 0; k0 <= 20; k0++) { const p = brut(pw * i / 20, ph * k0 / 20); if (Math.abs(p[0]) > 158 || Math.abs(p[1]) > 78) { entier = true; break; } }
        const pr = {inv: (x, y) => (entier && Math.abs(x - pw / 16) < 1e-9 && Math.abs(y - ph / 16) < 1e-9 ? [-180, -84] : entier && Math.abs(x - pw * 15 / 16) < 1e-9 && Math.abs(y - ph * 15 / 16) < 1e-9 ? [180, 84] : brut(x, y)), p: (lo, la) => { const p = f.p(lo, la); return [(p[0] + X - R - B[0]) * kf, (p[1] + Y - R - B[1]) * kf]; }};
        const im = E.pose(spec, 'jour+nuit', pr, pw, ph, {soleil: S.map(x => Math.round(x * 100) / 100), lumieres: o.villes ? 1 : 0, force: o.vforce, sol: 1, fond: '#060a14', clair: .04, contraste: 1.04}); if (im.attend) return E.attente(spec, W, H, im.quand);
        let calotte = ''; [90, -90].forEach(po => { const sc = Math.sign(po), hp = haut({lon: 0, lat: po}, S).h, tj = clamp((Math.sin(hp * RAD) + .1) / .22, 0, 1), c = mix(sc > 0 ? '#070c18' : '#10151f', sc > 0 ? '#123463' : '#dfe6ee', tj * tj * (3 - 2 * tj)); [[83.6, .3], [84.4, .4], [85.2, .75]].forEach(([l, op]) => { const P = []; for (let k0 = 0; k0 < 36; k0++) { const p = pt({lon: k0 * 10 - 180, lat: sc * l}); if (!p) return; P.push(p); } calotte += `<path d="${D.poly(P)}" fill="${c}" fill-opacity="${op}"/>`; }); });
        s += pc('globe', T('La Terre'), `<clipPath id="${ic}"><circle cx="${q(X)}" cy="${q(Y)}" r="${q(R)}"/></clipPath><g clip-path="url(#${ic})"><rect x="${q(B[0])}" y="${q(B[1])}" width="${q(bw)}" height="${q(bh)}" fill="#060a14"/><g transform="translate(${q(B[0])} ${q(B[1])}) scale(${Math.round(bw / pw * 1e5) / 1e5} ${Math.round(bh / ph * 1e5) / 1e5})">${im.svg}</g>${calotte}</g>`);
        /* les nuages : imaginés, seulement du côté du jour */
        if (o.nuages > 0 && E.canvasOk()) {
            const kn = Math.min(1, (film ? 170 : 380) / Math.max(bw, bh)) * (E.moteur?.finesse || 1), nw = Math.max(6, Math.round(bw * kn)), nh = Math.max(6, Math.round(bh * kn));
            const img = memoire(CIELS, [nw, nh, c1, S.map(x => Math.round(x * 20)), v.r, q(R), q(X), q(Y), q(B[0]), q(B[1]), o.nuages].join('|'), 6, () => nuages({nw, nh, bw, bh, x0: B[0] - X, y0: B[1] - Y, R, centre: c1, rot: v.r, S, part: o.nuages}));
            s += pc('nuages', T('Les nuages'), `<clipPath id="${ic}n"><circle cx="${q(X)}" cy="${q(Y)}" r="${q(R)}"/></clipPath><g clip-path="url(#${ic}n)"><g transform="translate(${q(B[0])} ${q(B[1])})">${img}</g></g>`);
        }
        /* les textes, à gauche du globe (au-dessus si l'image est debout) */
        const libre = (y, h) => { if (y + h < Y - R * 1.02 || y > Y + R * 1.02) return W - 2 * x0; const dy = y > Y ? y - Y : y + h < Y ? Y - y - h : 0, l = X - Math.sqrt(Math.max(0, R * R - dy * dy)) - x0 + R * .2; return debout ? W * .9 : l < W * .26 ? W * .4 : Math.min(l, W * .62); }, serre = W < 560, pris = [], bloc = (txt, y, z, c, max, w = 700) => { const Z = lignes(txt, Math.max(90, libre(y, z * 1.3 * 2)), z, max); let l = 0; const g = Z.map((m, i) => { l = Math.max(l, D.largeur(m, z) * (w < 700 ? 1.03 : 1.07)); return mot(x0, y + z * (.62 + i * 1.24), m, {s: z, a: 'start', c, halo: haloT, w}); }).join(''); pris.push([x0 - 2, y, l + 6, Z.length * z * 1.24 + 2]); return {g, bas: y + Z.length * z * 1.24, l, n: Z.length, fin: x0 + D.largeur(Z[Z.length - 1], z) * 1.04}; };
        const loc = M.local - recul, minL = ((Math.round(loc / 60000) % 1440) + 1440) % 1440, zM = clamp(W * (debout ? .062 : .047), 19, 58), zP = Math.max(10.5, fs * (serre ? 1.1 : 1.55)), zC = Math.max(9.4, fs * (serre ? .85 : 1.08)), zS = Math.max(9, fs * .82); let y = t + Math.max(12, H * .03), tr = null;
        { const d1 = dateMots(loc) + ',', d2 = heureMots(minL), z1 = Math.min(D.tient(d1, libre(y, zM) / 1.08, zM, 13), D.tient(d2, libre(y + zM * 1.24, zM) / 1.08, zM, 13)), ligne = (m, yy) => ({g: mot(x0, yy + z1 * .62, m, {s: z1, a: 'start', c: '#ffffff', halo: haloT, w: 800}), l: D.largeur(m, z1) * 1.08}), a = ligne(d1, y), c = ligne(d2, y + z1 * 1.22), bas = y + z1 * 2.44, u1 = {g: a.g}, u2 = {g: c.g, bas, fin: x0 + c.l}; pris.push([x0, y, Math.max(a.l, c.l) + 6, bas - y]); s += pc('moment', T('Le moment'), u1.g + u2.g); y = u2.bas + zP * .55; tr = [u2.fin, u2.bas - z1 * .6]; }
        const nom = str(main.name, 70) || T('Quelqu’un'), so = sorteDe(main.what), phrase = str(o.phrase, 200) || (NAIT[so] ? T(NAIT[so], {name: nom, atPlace: aLieu(lieu.nom)}) : T('{name}, {atPlace} : {what}.', {name: nom, atPlace: aLieu(lieu.nom), what: str(main.what, 60) || T('un évènement')}));
        if (o.textes !== 'moment') { const u = bloc(phrase, y, zP, o.tc, 4); if (!film) s += pc('phrase', T('La phrase'), u.g); y = u.bas + zC * .7; tr = [u.fin + 4, u.bas - zP * .62]; }
        const E1 = [], iciE = etat(haut(lieu, S)), listeA = autres.map(r => { const g = L.de(r.place); if (!g) return null; const ici = etat(haut(g, S)), h = heureMots((utc + g.lon * 240000) / 60000), n = str(r.name, 60), p = pt(g); if (p && p[0] > 4 && p[0] < W - 4 && p[1] > t && p[1] < H - b) E1.push({k: keyOf(n || g.nom), x: p[0], y: p[1], r: Math.max(3, 3.6 * Math.sqrt(W * H) / 822), l: [n || g.nom, `${g.nom}, ${h}`], s: Math.max(9.4, fs * .92), s2: Math.max(9, fs * .8), w: 1}); return {n, lieu: g.nom, h, ici, vu: !!p}; }).filter(Boolean);
        const jours = o.reperes === 'instant' || o.reperes === 'non' ? [] : R0.filter(r => r !== main && cle(r.name) !== cle(main.name)).map(r => ({r, d: jourDe(r.date)})).filter(x => x.d && !x.d.flou && !j.flou && x.d.m === j.m && x.d.d === j.d);
        if (o.textes !== 'moment') {
            const l1 = [T(CIEL[iciE][1])]; const lignes2 = listeA.map(a => (a.n ? T('{atPlace}, chez {name}, il est {hour} : {sky}.', {atPlace: maj(aLieu(a.lieu)), name: a.n, hour: a.h, sky: T(CIEL[a.ici][0])}) : T('{atPlace}, il est {hour} : {sky}.', {atPlace: maj(aLieu(a.lieu)), hour: a.h, sky: T(CIEL[a.ici][0])})));
            if (jours.length) lignes2.push(T('Un {day} aussi : {list}.', {day: dateMots(M.local, false), list: jours.slice(0, 5).map(x => `${str(x.r.name, 60)} (${an4(x.d.y)}${L.de(x.r.place) ? ', ' + L.de(x.r.place).nom : ''})`).join(', ') + (jours.length > 5 ? '…' : '')}));
            let g = ''; const u = bloc(l1[0], y, zC * (serre ? 1 : 1.12), '#ffffff', 2); g += u.g; y = u.bas + zC * .35; const max = serre && !debout ? 0 : debout ? 4 : 6; lignes2.slice(0, max).forEach(m => { if (y > H - b - H * .16) return; const w = bloc(m, y, zC, '#d3dcec', 3, 600); g += w.g; y = w.bas + zC * .3; }); s += pc('ciel', T('Jour ou nuit'), g);
        }
        /* ce qui est supposé : toujours écrit quand l'app a choisi à la place de l'acte */
        const dur = [], info = []; if (o.heure === 'moi') dur.push(T('Heure choisie : ce n’est pas celle de l’acte.')); else if (lue === null) dur.push(T('L’acte ne donne pas l’heure : l’app a pris midi.')); if (j.flou) dur.push(j.flou === 'jour' ? T('Le jour n’est pas connu : l’app a pris le 15 du mois.') : T('Le jour n’est pas connu : l’app a pris le 1er juillet.')); if (M.suppose) dur.push(M.phrase); else if (M.phrase) info.push(M.phrase);
        if (o.nuages > 0) dur.push(T('Nuages imaginés.')); if (o.villes) dur.push(T('Lumières des villes : celles de 2016.')); info.push(T('Le sol est celui d’aujourd’hui ; la lumière du Soleil est calculée pour cet instant.')); if (listeA.length) info.push(T('Dans les autres lieux : l’heure du soleil.'));
        if (serre && !debout) { info.length = 0; if (!M.suppose && M.kind === 'soleil') info.push(T('Heure du soleil {ofPlace}.', {ofPlace: deNom(lieu.nom)})); } const sup = o.textes === '' ? [...dur, ...info] : dur; if (sup.length) { let Z = [], y1 = H - b - 8; const larg = debout ? W - 2 * x0 : serre ? W * .36 : Math.max(W * .3, Math.min(W * .46, libre(H - b - H * .1, 10))); Z = sup.flatMap(m => lignes(m, larg, zS, 3)); y1 -= Z.length * zS * 1.3; const g = Z.map((m, i) => mot(x0, y1 + zS * (.7 + i * 1.3), m, {s: zS, a: 'start', c: '#a9b6cd', halo: haloT, w: 500})).join(''); s += pc('suppose', T('Ce qui est supposé'), g); pris.push([x0, y1, Math.max(...Z.map(m => D.largeur(m, zS))), Z.length * zS * 1.3]); }
        /* le lieu, et le trait qui y mène */
        const fils = [], p = pt(lieu), kr = clamp(Math.sqrt(W * H) / 822, .75, 2); if (p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) {
            if (o.trait && tr && !film && debout) { const yb = y + 6, l = p[1] - 7 * kr; if (l > yb + 12) { const xh = clamp(p[0], x0 + 4, W - x0), d = `M${q(xh)} ${q(yb)}L${q(p[0])} ${q(l)}`; fils.push([xh, yb, p[0], p[1]]); s += pc('trait', T('Le trait jusqu’au lieu'), `<path d="${d}" fill="none" stroke="${haloT}" stroke-width="${q2(3.6 * kr)}" stroke-opacity=".55"/><path d="${d}" fill="none" stroke="${o.tc}" stroke-width="${q2(1.5 * kr)}"/>`); } }
            else if (o.trait && tr && !film) { const coude = Math.max(tr[0] + 10 * kr, p[0] - Math.min(34 * kr, Math.abs(p[1] - tr[1]) * .5)), l = Math.hypot(p[0] - coude, p[1] - tr[1]) || 1, k = Math.max(0, 1 - 7 * kr / l); fils.push([tr[0] + 4, tr[1], coude, tr[1]], [coude, tr[1], p[0], p[1]]); s += pc('trait', T('Le trait jusqu’au lieu'), `<path d="M${q(tr[0] + 4)} ${q(tr[1])}H${q(coude)}L${q(lerp(coude, p[0], k))} ${q(lerp(tr[1], p[1], k))}" fill="none" stroke="${haloT}" stroke-width="${q2(3.6 * kr)}" stroke-opacity=".55"/><path d="M${q(tr[0] + 4)} ${q(tr[1])}H${q(coude)}L${q(lerp(coude, p[0], k))} ${q(lerp(tr[1], p[1], k))}" fill="none" stroke="${o.tc}" stroke-width="${q2(1.5 * kr)}"/>`); }
            s += pc('lieu', lieu.nom, bulle(`${lieu.nom} : ${T(CIEL[iciE][0])}`) + `<circle cx="${q(p[0])}" cy="${q(p[1])}" r="${q2(6.4 * kr)}" fill="none" stroke="${o.tc}" stroke-width="${q2(1.8 * kr)}"/><circle cx="${q(p[0])}" cy="${q(p[1])}" r="${q2(2.6 * kr)}" fill="${o.tc}"/>`); pris.push([p[0] - 8 * kr, p[1] - 8 * kr, 16 * kr, 16 * kr]);
        }
        if (E1.length && o.textes !== 'moment') { const mis = new Map(etiquettes(E1, W, H, {t, b, pris, fils, loin: 20 * kr}).map(e2 => [e2.k, e2])); s += E1.map(e2 => { const m = mis.get(e2.k); return pc('autre:' + e2.k, e2.l[0], bulle(e2.l.join(' · ')) + `<circle cx="${q(e2.x)}" cy="${q(e2.y)}" r="${q2(e2.r)}" fill="#ffffff" stroke="#0a0f1a" stroke-width="1"/>` + (m ? rappel(m, '#ffffff') + mot(m.tx, m.ty, m.l[0], {s: m.s, a: m.a, c: '#ffffff', halo: haloT}) + mot(m.tx, m.ty + m.s * .55 + m.s2 * .72, m.l[1], {s: m.s2, a: m.a, c: '#d3dcec', halo: haloT, w: 600}) : '')); }).join(''); }
        const desc = T('Le globe terrestre tel que le Soleil l’éclairait le {date}, {hour}. {phrase} {sky}', {date: dateMots(loc), hour: heureMots(minL), phrase, sky: T(CIEL[iciE][1])});
        return {h: H, svg: s, legend: [], desc, foot: [...pied, ...cred]};
    }
    const maj = s => s.charAt(0).toUpperCase() + s.slice(1);

    /* ═════════ 🌧 La météo de la famille ═════════ */
    const PLUIES = {'': [[.16, '#8fd3f5'], [.3, '#3f9be8'], [.46, '#2ea84f'], [.64, '#f3d32f'], [.84, '#f08a24'], [1.06, '#d92b2b'], [1.4, '#a11fa0']], bleus: [[.16, '#cfe6fb'], [.34, '#8fc2f2'], [.6, '#4b8fdc'], [.9, '#2458b0'], [1.3, '#12306e']], roses: [[.16, '#f7d9e3'], [.34, '#ee9fb8'], [.6, '#db5a86'], [.9, '#a92a5e'], [1.3, '#651339']]};
    const pluieDe = o => (o.couleurs === 'une' ? [[.16, mix(o.teinte, '#ffffff', .72)], [.34, mix(o.teinte, '#ffffff', .45)], [.6, mix(o.teinte, '#ffffff', .15)], [.9, mix(o.teinte, '#000000', .2)], [1.3, mix(o.teinte, '#000000', .5)]] : PLUIES[o.couleurs] || PLUIES['']);
    /** combien, pour un lieu, dans la fenêtre d'années qui finit en y : « sorte » ('' : tout) */
    const dansFenetre = (g, sorte, a, y) => g.e.reduce((s, e) => s + (e.y !== null && e.y >= a && e.y <= y && (sorte === '' || e.s === sorte) ? e.n : 0), 0);
    const NOMS_T = {n: ['Naissances', 'averses de naissances'], m: ['Mariages', 'pluie de noces'], d: ['Décès', 'ciel lourd'], t: ['Métiers', 'giboulées de métiers'], '': ['Tout ce qui se passe', 'averses de nouvelles']};
    const suite = l => (l.length < 2 ? l[0] || '' : l.length === 2 ? T('{a} et {b}', {a: l[0], b: l[1]}) : T('{list} et {last}', {list: l.slice(0, -1).join(', '), last: l[l.length - 1]}));
    const VENTS = ['du nord', 'du nord-est', 'de l’est', 'du sud-est', 'du sud', 'du sud-ouest', 'de l’ouest', 'du nord-ouest'];
    /** l'état du ciel d'une année : ce qui tombe et où, le soleil, le vent */
    function temps(G, o, y) {
        const a = y - o.fen + 1, pluie = G.map(g => ({g, n: dansFenetre(g, o.tombe, a, y)})).filter(x => x.n > 0).sort((p, r) => r.n - p.n || (p.g.k < r.g.k ? -1 : 1)), total = pluie.reduce((s, x) => s + x.n, 0), vivants = G.filter(g => g.e.some(e => e.y !== null && e.y <= y));
        const soleil = o.soleil === 'non' ? [] : o.soleil === 'sec' ? vivants.filter(g => !dansFenetre(g, '', a, y)).map(g => ({g, n: 1})).sort((p, r) => r.g.tot - p.g.tot || (p.g.k < r.g.k ? -1 : 1)) : G.map(g => ({g, n: dansFenetre(g, o.soleil, a, y)})).filter(x => x.n > 0).sort((p, r) => r.n - p.n || (p.g.k < r.g.k ? -1 : 1)); let vent = null;
        if (o.vent !== 'non') { // le vent : du centre de la famille d'avant vers celui de maintenant
            const N = Math.max(25, o.fen), c = (u, v) => { let s = 0, lo = 0, la = 0; G.forEach(g => { const n = dansFenetre(g, o.vent, u, v); s += n; lo += n * g.lon; la += n * g.lat; }); return s ? [lo / s, la / s, s] : null; }, A1 = c(y - 2 * N + 1, y - N), B1 = c(y - N + 1, y);
            if (A1 && B1) { const dx = (B1[0] - A1[0]) * Math.cos((A1[1] + B1[1]) / 2 * RAD) * 111.2, dy = (B1[1] - A1[1]) * 111.2, km = Math.hypot(dx, dy); if (km >= 8) vent = {de: A1, a: B1, km, cap: (Math.atan2(dx, dy) / RAD + 360) % 360}; }
        }
        return {a, y, pluie, total, soleil, vent, vivants};
    }
    /** le bulletin écrit par l'app : jamais « à Le… », seulement « sur … » et « vers … » */
    function bulletin(M, o, ton = o.ton) {
        const p = M.pluie, nom = x => x.g.nom, g1 = p.filter((x, i) => i < 3 && x.n >= Math.max(2, p[0].n * .5)), g2 = p.filter(x => !g1.includes(x)).slice(0, 2), drole = ton !== 'serieux', y = an4(M.y), out = [], k = o.tombe, sec = M.vivants.filter(g => !p.some(x => x.g === g) && !M.soleil.some(x => x.g === g)).sort((a, b) => b.tot - a.tot || (a.k < b.k ? -1 : 1))[0];
        const quand = o.fen > 1 ? T('de {a} à {b}', {a: an4(M.a), b: y}) : T('en {y}', {y}), v = {list: suite(g1.map(nom)), quand}, w = {list: suite(g2.map(nom))};
        if (!drole) {
            out.push(p.length ? T('Bulletin de {y} : {count} {quand}.', {y, count: k ? compte(k, M.total) : M.total >= 2 ? T('{n} évènements', {n: nf(M.total)}) : T('{n} évènement', {n: nf(M.total)}), quand}) : T('Bulletin de {y} : rien {quand}.', {y, quand}));
            if (p.length > 3) out.push(T('Surtout {list}.', {list: suite(p.slice(0, 3).map(x => `${aLieu(nom(x))} (${nf(x.n)})`))})); else if (p.length) out.push(maj(suite(p.map(x => (p.length > 1 ? `${aLieu(nom(x))} (${nf(x.n)})` : aLieu(nom(x)))))) + '.');
            if (M.soleil.length) out.push(T('Soleil : {what} ({list}).', {what: T({m: 'les mariages', n: 'les naissances', d: 'les décès', t: 'les métiers', sec: 'là où il ne se passe rien'}[o.soleil]), list: suite(M.soleil.slice(0, 3).map(nom))})); if (M.vent) out.push(T('La famille se déplace d’environ {km} km vers {dir}.', {km: nf(rondKm(M.vent.km)), dir: T(CAPS[Math.round(M.vent.cap / 45) % 8])})); return out.join(' ');
        }
        const F1 = {n: [T('Bulletin de {y} : fortes averses de naissances sur {list}', {y, ...v}), T('quelques berceaux vers {list}', w), T('Bulletin de {y} : temps sec, pas un seul berceau.', {y})], m: [T('Bulletin de {y} : pluie de noces sur {list}', {y, ...v}), T('quelques alliances vers {list}', w), T('Bulletin de {y} : aucune noce en vue, range les dragées.', {y})],
            d: [T('Bulletin de {y} : ciel lourd sur {list}', {y, ...v}), T('quelques nuages vers {list}', w), T('Bulletin de {y} : grand beau temps, personne ne manque à l’appel.', {y})], t: [T('Bulletin de {y} : giboulées de métiers sur {list}', {y, ...v}), T('quelques gouttes de travail vers {list}', w), T('Bulletin de {y} : pas un outil ne bouge.', {y})],
            '': [T('Bulletin de {y} : averses de nouvelles sur {list}', {y, ...v}), T('quelques gouttes vers {list}', w), T('Bulletin de {y} : il ne se passe rien, on s’ennuie un peu.', {y})]}[k];
        if (!p.length) out.push(F1[2]); else if (!g1.length) out.push(T('Bulletin de {y} : quelques gouttes sur {list}.', {y, list: suite(p.slice(0, 3).map(nom))})); else out.push(g2.length ? T('{a}, {b}.', {a: F1[0], b: F1[1]}) : F1[0] + '.');
        if (M.soleil.length) { const l = {list: suite(M.soleil.slice(0, 2).map(nom))}; out.push(o.soleil === k ? T('Pluie et soleil en même temps vers {list} : cherche l’arc-en-ciel.', l) : {sec: T('Plein soleil vers {list}, où il ne se passe rien.', l), m: T('Belles éclaircies de noces vers {list}.', l), n: T('Le soleil brille sur les berceaux vers {list}.', l), t: T('Le soleil brille sur l’ouvrage vers {list}.', l), d: T('Soleil doux vers {list}, en souvenir des disparus.', l)}[o.soleil]); }
        if (M.vent) out.push(M.vent.km > 60 ? T('Fort vent {from} : la famille file vers {dir}.', {from: T(VENTS[(Math.round(M.vent.cap / 45) + 4) % 8]), dir: T(CAPS[Math.round(M.vent.cap / 45) % 8])}) : T('Petit vent {from}.', {from: T(VENTS[(Math.round(M.vent.cap / 45) + 4) % 8])})); else if (sec && p.length) out.push(T('Temps sec vers {place}.', {place: sec.nom}));
        return out.join(' ');
    }
    const CAPS = ['le nord', 'le nord-est', 'l’est', 'le sud-est', 'le sud', 'le sud-ouest', 'l’ouest', 'le nord-ouest'], rondKm = k => (k < 100 ? Math.round(k / 5) * 5 : Math.round(k / 10) * 10);
    /** le bulletin d'une année : celui du tableau s'il y en a un, sinon celui de l'app */
    const texteDu = (spec, o, M) => datesDe(spec, 'bulletins').filter(d => d.y === M.y).pop()?.text || bulletin(M, o);
    function anneeMeteo(spec, o, G) { const y = Number(spec.o?.__year); if (spec.o?.__year !== undefined && Number.isFinite(y)) return Math.round(y); if (o.an !== null && Number.isFinite(o.an)) return Math.round(o.an); const l = G.flatMap(g => g.e.filter(e => o.tombe === '' || e.s === o.tombe).map(e => e.y)).filter(v => v !== null); return l.length ? Math.max(...l) : null; }

    function meteo(spec, W, fs) {
        const {H, t, b} = V.size(spec, W), o = V.vals(spec), att = manque([COM()]), att2 = fonds(['fr-departements', 'monde-50m']); if (att || att2) return attendre(spec, W, H, Promise.all([att, att2]));
        const L = lieux(spec, rowsOf(spec, 'rows', 6000).map(r => r.place)); if (L.attend) return attendre(spec, W, H, L.attend); const G = parLieu(spec, L), pied = [...notes(L), ...notesBase(spec)], mer = o.merc, fond0 = pc('fond', T('La mer'), `<rect width="${q(W)}" height="${H}" fill="${mer}"/>`), y = anneeMeteo(spec, o, G);
        if (!G.length || y === null) return {...vide(spec, W, H, fs, fond0, T('Écris au moins un lieu et une année dans le tableau, ou pars de tes ancêtres.'), '#1d1d1f'), foot: pied};
        const M = temps(G, o, y), encre = '#1d1d1f', u = Math.sqrt(W * H) / 822, serre = W < 560, texte = o.ton === 'non' ? '' : texteDu(spec, o, M), mz = Math.max(9, fs * .8), bz = Math.max(9.5, fs * (serre ? .82 : 1.12)), marge = Math.max(10, W * .02);
        /* le bas : le bulletin, la phrase d'honnêteté */
        const bl = texte ? lignes(texte, W - marge * 3.4, bz, serre ? 5 : 4) : [], hb = bl.length ? bl.length * bz * 1.32 + bz * 1.1 : 0, ment = T('C’est une image : il n’a pas plu ce jour-là.'), hm = mz * 1.5, y2 = H - b - 6 - hm, y1 = y2 - (hb ? hb + 5 : 0), hbd = o.bandeau ? Math.max(26, fs * 2.1) : 0, th = sousTitre(t), haut0 = hbd ? th + hbd + 6 : t + 4;
        const pr = carte(spec, CADRES[o.cadre] || autour(G, 1.1), W, H, {t: haut0, b: H - y1 + 4}); let s = fond0, defs = '';
        const terre = o.terrec, bord = mix(terre, '#5c5a48', .45), d1 = trace('pays', pr, () => lesPays().map(z => contour(z, pr, W, H, .9)).join('')), deps = deFrance(), d2 = trace('terre', pr, () => deps.map(z => contour(z, pr, W, H, 1.6)).join('')), d3 = pr.large ? '' : trace('limites', pr, () => frontieres(deps, pr, W, H));
        if (d1) s += pc('pays', T('Les pays autour'), `<path d="${d1}" fill="${mix(terre, mer, .32)}" stroke="${mix(bord, mer, .3)}" stroke-width="${q2(.7 * u)}"/>`); if (d2) s += pc('terre', T('La France'), `<path d="${d2}" fill="${terre}"/>`); if (d3) s += pc('limites', T('Les limites des départements'), `<path d="${d3}" fill="none" stroke="${mix(terre, '#5c5a48', .34)}" stroke-width="${q2(Math.max(.45, .7 * u))}" stroke-linejoin="round"/>`);
        /* la pluie : chaque lieu porte son averse, déchiquetée par le hasard */
        const src = M.pluie.map(x => { const p = pr.p(x.g.lon, x.g.lat); return {...x, x: p[0], y: p[1]}; }).filter(p => p.x > -W * .3 && p.x < W * 1.3 && p.y > -H * .3 && p.y < H * 1.3).slice(0, 90), ech = Math.max(2.6, src[0]?.n || 0) ** .5, ky = clamp(pr.km / .55, .45, 3) ** .55 * o.taille * u;
        src.forEach(p => { p.a = .34 + .95 * Math.sqrt(p.n) / ech; p.s = (15 + 9.5 * Math.sqrt(p.n)) * ky; const f = D.rnd(spec, 'm:' + p.g.k), inc = f() * Math.PI; p.ci = Math.cos(inc); p.si = Math.sin(inc); p.al = 1.15 + f() * .5; });
        const hz = D.rnd(spec, 'pluie'), g1 = hz() * 40, g2 = hz() * 40, e1 = 34 * ky, e2 = 11 * u; // un seul hasard pour tout le ciel : calculé une fois par case, et seulement là où il pleut
        const forceEn = (x, y0) => {
            let S1 = 0, max = 0, qui = null, a = null, c = 0, n = 0; for (const p of src) {
                const dx = x - p.x, dy = y0 - p.y, R = p.s * 3.6; if (dx > R || dx < -R || dy > R || dy < -R) continue; if (a === null) { a = (D.onde(5, x / e1 + g1, y0 / e1 + g2, 2) - .5) * 1.9; c = (D.onde(5, x / e1 + g2 + 19, y0 / e1 + g1 + 7, 2) - .5) * 1.9; n = .2 + 1.5 * D.onde(3, x / e2 + g1, y0 / e2 + g2, 3); }
                const ex = (dx * p.ci + dy * p.si) / (p.s * p.al) + a, ey = (-dx * p.si + dy * p.ci) / (p.s / p.al) + c, r2 = ex * ex + ey * ey; if (r2 > 7) continue; const v = p.a * Math.exp(-r2 * .6) * n; S1 += v * v; if (v > max) { max = v; qui = p; }
            } return [Math.sqrt(S1), qui];
        };
        const pal = pluieDe(o), cases = new Map(); if (src.length) {
            if (o.points) {
                const c = Math.max(3, Math.round(4.6 * u * 2) / 2), yb = Math.min(H, y1 + 40); for (let j = 0; j * c < yb; j++) { let run = null; for (let i = 0; i * c <= W; i++) { const [v, p] = i * c < W ? forceEn((i + .5) * c, (j + .5) * c) : [0, null]; let n = -1; while (n < pal.length - 1 && v >= pal[n + 1][0]) n++; const k = n < 0 || !p ? null : p.g.k; if (run && (run.k !== k || run.n !== n)) { const m = cases.get(run.k) || cases.set(run.k, new Map()).get(run.k); m.set(run.n, (m.get(run.n) || '') + `M${q(run.i * c)} ${q(j * c)}h${q((i - run.i) * c)}v${q(c)}h${q(-(i - run.i) * c)}z`); run = null; } if (k !== null && !run) run = {k, n, i}; } }
                s += src.filter(p => cases.has(p.g.k)).slice().reverse().map(p => pc('averse:' + p.g.k, p.g.nom, bulle(resume(p.g, false)) + [...cases.get(p.g.k)].sort((a, z) => a[0] - z[0]).map(([z, d]) => `<path d="${d}" fill="${pal[z][1]}" fill-opacity=".88"/>`).join(''))).join('');
            } else { // sans les gros points : des nappes lisses, de la plus légère à la plus forte ; chacune va au lieu où il pleut le plus dedans
                const g = D.champ((x, y0) => forceEn(x, y0)[0], W, Math.min(H, y1 + 40), Math.max(4.5, 6 * u)); let avant = [];
                pal.forEach(([z], n) => {
                    const l = D.courbes(g, z, {min: 4}), sens = l.length ? Math.sign(D.aire(l[0])) : 1, N = []; l.forEach(r => { if (Math.sign(D.aire(r)) === sens) N.push({r: [r]}); else N.filter(x => D.dedans(x.r[0], r[0][0], r[0][1])).pop()?.r.push(r); });
                    N.forEach(x => { const [px, py] = x.r[0][0]; x.qui = src.find(p => D.dedans(x.r[0], p.x, p.y)) || avant.filter(v => D.dedans(v.r[0], px, py)).pop()?.qui || src.slice().sort((a1, b1) => Math.hypot(a1.x - px, a1.y - py) - Math.hypot(b1.x - px, b1.y - py))[0]; const m = cases.get(x.qui.g.k) || cases.set(x.qui.g.k, new Map()).get(x.qui.g.k); m.set(n, (m.get(n) || '') + x.r.map(r => D.lisse(D.allege(r, 1.2 * u))).join('')); }); avant = N;
                });
                s += src.filter(p => cases.has(p.g.k)).map(p => pc('averse:' + p.g.k, p.g.nom, bulle(resume(p.g, false)) + [...cases.get(p.g.k)].sort((a1, z1) => a1[0] - z1[0]).map(([n, d]) => `<path d="${d}" fill="${pal[n][1]}" fill-rule="evenodd"/>`).join(''))).join('');
            }
        }
        /* anticyclone et dépression : du décor, posé d'après la pluie */
        const boite = [marge, haut0, W - marge, y1 - 4], pris = [], halo = '#ffffff', libreC = {x: (boite[0] + boite[2]) / 2, y: (boite[1] + boite[3]) / 2}; let cx = 0, cy = 0, cs = 0; src.forEach(p => { cx += p.x * p.n; cy += p.y * p.n; cs += p.n; });
        if (o.decor) {
            const g = cs ? [cx / cs, cy / cs] : [libreC.x, libreC.y], f = D.rnd(spec, 'ciel:' + y), coins = [[.13, .22], [.87, .2], [.12, .8], [.86, .72], [.5, .12]].map(([a, c]) => [lerp(boite[0], boite[2], a), lerp(boite[1], boite[3], c)]), loin = coins.map((c, i) => [Math.hypot(c[0] - g[0], c[1] - g[1]) + f() * W * .12, i]).sort((a, c) => c[0] - a[0]);
            const AN = coins[loin[0][1]], proche = coins.filter(c => c !== AN).map((c, i) => [Math.hypot(c[0] - g[0], c[1] - g[1]) + f() * W * .08 + i * .001, c]).sort((a, c) => a[0] - c[0])[0][1], DE = [lerp(proche[0], g[0], .16), lerp(proche[1], g[1], .16)], RA = W * .3, RD = W * .2, pente = f() * TAU;
            const P = D.champ((x, y0) => 1.25 * Math.exp(-((x - AN[0]) ** 2 + (y0 - AN[1]) ** 2) / (RA * RA)) - 1.35 * Math.exp(-((x - DE[0]) ** 2 + (y0 - DE[1]) ** 2) / (RD * RD)) + .22 * ((x / W - .5) * Math.cos(pente) + (y0 / H - .5) * Math.sin(pente)) + .3 * (D.onde(8, x / (W * .3) + 3, y0 / (W * .3) + 7, 2) - .5), W, H, Math.max(9, 14 * u));
            let d = ''; [-1.05, -.8, -.55, -.32, -.12, .08, .28, .5, .75, 1].forEach(n => { D.courbes(P, n, {min: 6}).forEach(r => { let run = []; const fin = () => { if (run.length > 3) d += D.lisse(run, false); run = []; }; r.concat([r[0]]).forEach(p => { if (p[0] > 2 && p[0] < W - 2 && p[1] > 2 && p[1] < H - 2) run.push(p); else fin(); }); fin(); }); });
            const z = clamp(W * .036, 15, 34), coul = [['A', AN, '#c22f1d'], ['D', DE, '#1d4fa8']], sombre = mix(mer, '#20344e', .62); s += pc('isobare', T('Anticyclone et dépression'), `<path d="${d}" fill="none" stroke="${sombre}" stroke-width="${q2(Math.max(.7, 1.05 * u))}" stroke-opacity=".62"/>` + coul.map(([l, p, c]) => mot(p[0], p[1], l, {s: z, c, halo, w: 800})).join('')); coul.forEach(([, p]) => pris.push([p[0] - z * .5, p[1] - z * .55, z, z * 1.1]));
        }
        /* le vent : trois flèches, du centre de la famille d'avant vers celui de maintenant */
        if (M.vent) {
            const A1 = pr.p(M.vent.de[0], M.vent.de[1]), B1 = pr.p(M.vent.a[0], M.vent.a[1]), dx = B1[0] - A1[0], dy = B1[1] - A1[1], l0 = Math.hypot(dx, dy) || 1, ux = dx / l0, uy = dy / l0, l = clamp(l0, W * .07, W * .24), g = Math.max(9, W * .021), m0 = [(A1[0] + B1[0]) / 2, (A1[1] + B1[1]) / 2], t2 = Math.max(5, W * .0095), c = '#22405f';
            let mx = m0[0], my = m0[1], top = Infinity; for (let r = 0; r <= 4; r++) for (let i = 0; i < (r ? 12 : 1); i++) { const x = m0[0] + Math.cos(i * 30 * RAD) * r * W * .06, y0 = m0[1] + Math.sin(i * 30 * RAD) * r * W * .06; let v = r * .09; for (let e = -2; e <= 2; e++) for (let k = -1; k <= 1; k++) { const px = x + ux * l * e / 4 - uy * g * k, py = y0 + uy * l * e / 4 + ux * g * k; v += px < boite[0] + 6 || px > boite[2] - 6 || py < boite[1] + 6 || py > boite[3] - 6 ? 9 : forceEn(px, py)[0] * .5; if (pris.some(b => px > b[0] - t2 && px < b[0] + b[2] + t2 && py > b[1] - t2 && py < b[1] + b[3] + t2)) v += 1; } if (v < top - 1e-6) { top = v; mx = x; my = y0; } }
            const fl = [-1, 0, 1].map(i => { const k = i ? .72 : 1; const ox = mx - uy * g * i, oy = my + ux * g * i, x1 = ox - ux * l / 2 * k, y1b = oy - uy * l / 2 * k, x2 = ox + ux * l / 2 * k, y2b = oy + uy * l / 2 * k; for (let e = 0; e <= 6; e++) pris.push([lerp(x1, x2, e / 6) - t2 * .7, lerp(y1b, y2b, e / 6) - t2 * .7, t2 * 1.4, t2 * 1.4]); return `M${q(x1)} ${q(y1b)}L${q(x2)} ${q(y2b)}M${q(x2 - ux * t2 * 1.5 - uy * t2)} ${q(y2b - uy * t2 * 1.5 + ux * t2)}L${q(x2)} ${q(y2b)}L${q(x2 - ux * t2 * 1.5 + uy * t2)} ${q(y2b - uy * t2 * 1.5 - ux * t2)}`; }).join('');
            s += pc('vent', T('Le vent'), bulle(T('Le vent : la famille va vers {dir}, d’environ {km} km.', {dir: T(CAPS[Math.round(M.vent.cap / 45) % 8]), km: nf(rondKm(M.vent.km))})) + `<path d="${fl}" fill="none" stroke="#ffffff" stroke-width="${q2(4.6 * u)}" stroke-opacity=".8" stroke-linejoin="round"/><path d="${fl}" fill="none" stroke="${c}" stroke-width="${q2(Math.max(1.4, 2.1 * u))}" stroke-linejoin="round"/>`);
        }
        /* le soleil : un disque plat et huit traits, à côté du lieu */
        const dans = p => p[0] > boite[0] && p[0] < boite[2] && p[1] > boite[1] && p[1] < boite[3], E1 = [], rs = Math.max(4.5, 7.5 * u); let ns = 0;
        const ajoute = (g, p, w) => { const e = E1.find(x => x.k === g.k); if (e) { e.w = Math.max(e.w, w); return; } E1.push({k: g.k, x: p[0], y: p[1], r: 2.4 * u, l: [g.nom], s: Math.max(9.4, fs * (w > 1 ? .98 : .88)), w}); };
        src.slice(0, serre ? 5 : 10).forEach(p => { if (dans([p.x, p.y])) ajoute(p.g, [p.x, p.y], 1 + p.n); });
        M.soleil.slice(0, 14).forEach(x => { if (ns >= (serre ? 3 : 5)) return; const p0 = pr.p(x.g.lon, x.g.lat), p = [p0[0] + rs * 2.1, p0[1] - rs * 2.1]; if (!dans(p0) || !dans(p) || pris.some(o2 => p[0] + rs * 1.7 > o2[0] && p[0] - rs * 1.7 < o2[0] + o2[2] && p[1] + rs * 1.7 > o2[1] && p[1] - rs * 1.7 < o2[1] + o2[3])) return; ns++; let r8 = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r8 += `M${q(p[0] + Math.cos(a) * rs * 1.28)} ${q(p[1] + Math.sin(a) * rs * 1.28)}L${q(p[0] + Math.cos(a) * rs * 1.75)} ${q(p[1] + Math.sin(a) * rs * 1.75)}`; }
            s += pc('soleil:' + x.g.k, x.g.nom, bulle(o.soleil === 'sec' ? T('{place} : il ne se passe rien, plein soleil.', {place: x.g.nom}) : `${x.g.nom} : ${o.soleil in MOTS ? compte(o.soleil, x.n) : nf(x.n)}`) + `<path d="${r8}" fill="none" stroke="#ffffff" stroke-width="${q2(3.4 * u)}"/><circle cx="${q(p[0])}" cy="${q(p[1])}" r="${q2(rs * 1.12)}" fill="#ffffff"/><path d="${r8}" fill="none" stroke="#e59400" stroke-width="${q2(1.7 * u)}"/><circle cx="${q(p[0])}" cy="${q(p[1])}" r="${q2(rs * .95)}" fill="#f7b500" stroke="#c97d00" stroke-width="${q2(u)}"/>`); pris.push([p[0] - rs * 1.8, p[1] - rs * 1.8, rs * 3.6, rs * 3.6]); ajoute(x.g, p0, .5); });
        /* le bandeau : l'année et ce qui tombe ; à droite, l'échelle */
        if (o.bandeau) {
            const zy = hbd * .7, ty = an4(y), ly = D.largeur(ty, zy) * 1.08, sous = o.fen > 1 ? T('{what}, de {a} à {b}', {what: T(NOMS_T[o.tombe][0]), a: an4(M.a), b: ty}) : T(NOMS_T[o.tombe][0]), zs = Math.max(9.3, fs * .95), lb = Math.min(W * .74, ly + D.largeur(sous, zs) * 1.06 + marge * 2.4), y0 = th; pris.push([marge, y0, lb, hbd]);
            s += pc('bandeau', T('L’année et ce qui tombe'), `<rect x="${q(marge)}" y="${q(y0)}" width="${q(lb)}" height="${q(hbd)}" fill="#14202f"/>` + mot(marge * 1.7, y0 + hbd * .53, ty, {s: zy, a: 'start', c: '#ffffff', halo: '#14202f', w: 800}) + mot(marge * 2.1 + ly, y0 + hbd * .54, sous, {s: zs, a: 'start', c: '#dfe8f3', halo: '#14202f', w: 600}));
            const n = pal.length, cw = Math.max(9, W * (serre ? .024 : .019)), le = n * cw, zt = Math.max(9, fs * .78), tx = [T('peu'), T('beaucoup')], w1 = D.largeur(tx[0], zt) * 1.1, w2 = D.largeur(tx[1], zt) * 1.1, x0 = W - marge - w2 - le - 8; if (x0 - w1 - 8 > marge + lb) { const ye = y0 + hbd * .5; s += pc('echelle', T('L’échelle de la pluie'), pal.map(([, c], i) => `<rect x="${q(x0 + i * cw)}" y="${q(ye - hbd * .17)}" width="${q(cw + .3)}" height="${q(hbd * .34)}" fill="${c}"/>`).join('') + `<rect x="${q(x0)}" y="${q(ye - hbd * .17)}" width="${q(le)}" height="${q(hbd * .34)}" fill="none" stroke="${encre}" stroke-width=".8"/>` + mot(x0 - 5, ye, tx[0], {s: zt, a: 'end', c: encre, halo, w: 600}) + mot(x0 + le + 5, ye, tx[1], {s: zt, a: 'start', c: encre, halo, w: 600})); pris.push([x0 - w1 - 8, y0, w1 + le + w2 + 20, hbd]); }
        }
        if (o.noms) s += etiquettes(E1, W, H, {t: haut0 - 4, b: H - y1 + 2, pris, loin: 20 * u}).map(e => pc('nom:' + e.k, e.l[0], `<circle cx="${q(e.px)}" cy="${q(e.py)}" r="${q2(Math.max(1.8, 2.3 * u))}" fill="${encre}" stroke="#ffffff" stroke-width="1"/>` + rappel(e, encre) + mot(e.tx, e.ty, e.l[0], {s: e.s, a: e.a, c: encre, halo}))).join('');
        /* le bulletin */
        if (bl.length) s += pc('bulletin', T('Le bulletin'), bulle(texte) + `<rect x="${q(marge)}" y="${q(y1)}" width="${q(W - 2 * marge)}" height="${q(hb)}" fill="#ffffff" stroke="${encre}" stroke-width="1.2"/>` + bl.map((m, i) => mot(marge * 1.7, y1 + bz * (1.2 + i * 1.32), m, {s: bz, a: 'start', c: encre, halo, w: 600})).join(''));
        s += pc('mention', T('La phrase « c’est une image »'), mot(marge, y2 + hm * .55, ment, {s: mz, a: 'start', c: encre, halo, w: 600}));
        if (!M.pluie.length && !bl.length) pied.push({k: 'note', text: T('Rien ne tombe cette année-là : change l’année, ou « Années comptées ensemble ».')});
        const desc = T('La météo de la famille en {year}. {text}', {year: an4(y), text: texte || bulletin(M, o, '')});
        return {h: H, svg: s, legend: [], desc, foot: pied};
    }
    /** 🔊 le bulletin affiché, lu par la voix de l'app (un vrai bouton sous l'image, jamais dans le dessin) */
    function boutonVoix(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector?.('[data-dg-expdlg]'), texte = () => String(prev.querySelector?.('[data-pc="bulletin"] title')?.textContent || '').trim(); if (!exp) return;
        const vieux = dlg.querySelector('[data-hb-voix]'); if (!texte()) { vieux?.remove(); return; } if (vieux) return;
        const voix = () => ext.access, b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.hbVoix = '1'; let veille = 0;
        const tais = () => { if (voix()?.stop) voix().stop(); else ext.tresors?.T?.hush?.(); }, parle = () => !!root.speechSynthesis?.speaking, lit = () => b.getAttribute('aria-pressed') === 'true';
        const dit = on => { b.textContent = on ? '⏹ ' + T('Arrêter la lecture') : '🔊 ' + T('Lire le bulletin'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (!on && veille) { clearInterval(veille); veille = 0; } }; dit(false);
        b.addEventListener('click', () => {
            if (lit()) { tais(); dit(false); return; } const t = texte(); if (!t) return;
            if (voix()?.speak) { if (voix().speak(t) === false) return; } else if (ext.tresors?.T?.say) ext.tresors.T.say(t); else return;
            dit(true); veille = setInterval(() => { if (!b.isConnected) { tais(); dit(false); } else if (!parle()) dit(false); }, 600);
        });
        exp.before(b);
        /* une autre sorte de dessin dans la même fenêtre : le bouton s'en va */
        if (typeof MutationObserver === 'function') { const o = new MutationObserver(() => { if (!b.isConnected) { o.disconnect(); return; } if (api?.spec?.()?.kind === 'vhmeteo') return; if (lit()) tais(); dit(false); b.remove(); o.disconnect(); }); o.observe(prev, {childList: true}); }
    }

    /* ═════════ « Partir des données » : ni vivant, ni fiche confidentielle, ni rien de ce qui les concerne ═════════ */
    const FAITS = [[/^(birth|birt|naiss)/, 'naissance'], [/^(bapt|bapm|chr)/, 'baptême'], [/^(death|deat|deces|décès)/, 'décès'], [/^(buri|crem|inhum|sepult)/, 'sépulture'], [/^(occu|profess|metier|métier)/, 'métier'], [/^resi/, 'résidence'], [/^(cens|recens)/, 'recensement'], [/^nati/, 'nationalité'], [/^divo/, 'divorce'], [/^emig/, 'émigration'], [/^immi/, 'immigration'], [/^mili/, 'service militaire']];
    const lireBase = async (what, q) => { try { const r = await A().api('diagram_lot17', {what, ...q}); return Array.isArray(r?.rows) ? r.rows : null; } catch (_) { return null; } };
    const kmEntre = (a, b) => ecart([a[1], a[0]], [b[1], b[0]]) * 111.2;
    /** qui est pris : personne → sa branche (mes ancêtres : le nom d'un des quatre grands-parents ; toute la famille : son nom, si c'est un des huit plus fréquents) */
    function famille(D, src) {
        const nom = p => String(p?.l || '').trim().toUpperCase(), montre = id => { const p = D.byId.get(id); return !!p && !D.isLiving(p); }, qui = new Map();
        if (src === 'all') {
            const m = new Map(); [...D.events.map(e => e[0]), ...D.couples.flatMap(c => [c[0], c[1]])].forEach(id => { if (montre(id)) { const n = nom(D.byId.get(id)); if (n) m.set(n, (m.get(n) || 0) + 1); } }); const huit = new Set([...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 8).map(x => x[0]));
            D.people.forEach(p => { if (montre(p.id)) qui.set(p.id, huit.has(nom(p)) ? nom(p) : ''); }); return {qui, montre};
        }
        const R = L17.rootOf(D), S = L17.sosaOf(D, R, 3), tete = s => { for (let p = S.get(s), i = 0; p && i < 8; i++, p = D.byId.get(p.fa)) if (!D.isLiving(p) && nom(p)) return nom(p); return ''; }, noms = [0, 0, 0, 0, 4, 5, 6, 7].map(s => (s ? tete(s) : ''));
        const file = [[R.id, 0]]; for (let i = 0; i < file.length && file.length < 60000; i++) { const [id, s] = file[i], p = D.byId.get(id); if (!p || qui.has(id)) continue; qui.set(id, noms[s === 0 || s === 2 ? 4 : s === 3 ? 6 : s]); file.push([p.fa, s === 0 ? 2 : s < 4 ? 2 * s : s], [p.mo, s === 0 ? 3 : s < 4 ? 2 * s + 1 : s]); }
        [...qui.keys()].forEach(id => { if (!montre(id)) qui.delete(id); }); return {qui, montre, racine: R};
    }
    /** les lieux de la base et leur position (spec.places) ; deux endroits du même nom : « Ussel 45.550, 2.310 » */
    function lieuxDe(D, spec) {
        const places = {...(spec.places && typeof spec.places === 'object' ? spec.places : {})}, pos = new Map(), noms = new Map(), autre = (n, ll) => { const k = cleLieu(n), v = pos.get(k); if (v && (Math.abs(v[0] - ll[0]) > .08 || Math.abs(v[1] - ll[1]) > .08)) return `${court(n)} ${ll[0].toFixed(3)}, ${ll[1].toFixed(3)}`; pos.set(k, ll); places[k] = {lat: ll[0], lon: ll[1], n}; return n; };
        return {places, poser: (n, ll) => (n && ll ? autre(str(n, 90), ll) : str(n, 90)), nom: id => { if (!noms.has(id)) { const n = str(D.placeName(id), 90), ll = D.ll(id); noms.set(id, n && ll ? autre(n, ll) : n); } return noms.get(id); }};
    }
    /** les évènements montrables d'une base, comptés par lieu, année, sorte et branche */
    async function evenements(spec, src, photos) {
        const D = await L17.base(), {qui, montre} = famille(D, src), N = lieuxDe(D, spec), m = new Map(), ne = new Set(), mort = new Set(), mot1 = s => FAITS.find(([r]) => r.test(s))?.[1] || String(s || '').slice(0, 30);
        D.events.forEach(([p, , s]) => { if (/^(birth|birt|naiss)/.test(s)) ne.add(p); if (/^(death|deat|deces|décès)/.test(s)) mort.add(p); });
        const add = (n, y, what, br) => { if (!n || !Number.isFinite(y)) return; const k = [n, y, what, br].join('\u0001'), v = m.get(k); if (v) v.n++; else m.set(k, {n: 1, place: n, y, what, branch: br}); };
        D.events.forEach(([p, y, s, l]) => { if (!qui.has(p) || /^(marr|mari|marc|marb|enga)/.test(s)) return; const w = mot1(s); if ((w === 'baptême' && ne.has(p)) || (w === 'sépulture' && mort.has(p))) return; add(N.nom(l), y, T(w), qui.get(p)); });
        D.couples.forEach(([a, b, y, l]) => { if ((qui.has(a) || qui.has(b)) && montre(a) && montre(b)) add(N.nom(l), y, T('mariage'), qui.get(a) ?? qui.get(b)); });
        if (photos) { const vues = new Set(); (await lireBase('hbphotos', {}) || []).forEach(([id, pid, y, n, la, lo]) => { if (vues.has(id) || (pid ? !qui.has(pid) : src !== 'all')) return; vues.add(id); add(N.poser(n, Number.isFinite(la) && Number.isFinite(lo) ? [la, lo] : null), y, T('photo'), qui.get(pid) || ''); }); }
        let l = [...m.values()], pas = 1; while (l.length > 5000 && pas < 200) { pas = pas === 1 ? 5 : pas * 2; const g = new Map(); l.forEach(x => { const y = Math.floor(x.y / pas) * pas, k = [x.place, y, x.what, x.branch].join('\u0001'), v = g.get(k); if (v) v.n += x.n; else g.set(k, {...x, y}); }); l = [...g.values()]; } // une très grande base : les années sont regroupées, et c'est écrit sous l'image
        if (!l.length) throw new Error(src === 'tree' ? T('Tes ancêtres n’ont pas encore de lieu avec une date : ajoute-les dans leurs fiches, puis recommence.') : T('Aucun évènement de la base n’a un lieu et une date : ajoute-les dans les fiches, puis recommence.'));
        l.sort((a, b) => a.y - b.y || (a.place < b.place ? -1 : a.place > b.place ? 1 : 0) || (a.what < b.what ? -1 : 1) || (a.branch < b.branch ? -1 : 1)); return {rows: l.map(x => ({place: x.place, year: String(x.y), what: x.what, n: String(x.n), branch: x.branch})), places: N.places, groupe: pas > 1 ? pas : 0};
    }
    /** trois textes pour le film, tous vrais : le début, l'arrivée là où l'on est le plus nombreux à la fin, le dernier évènement du premier pays */
    function reperes(rows) {
        const Y = rows.map(r => Number(r.year)), a = Math.min(...Y), b = Math.max(...Y), tiers = (b - a) / 3, plus = (u, v) => { const m = new Map(); rows.forEach(r => { const y = Number(r.year); if (y >= u && y <= v) m.set(r.place, (m.get(r.place) || 0) + Number(r.n)); }); return [...m].sort((x, z) => z[1] - x[1] || (x[0] < z[0] ? -1 : 1))[0]?.[0]; };
        const premier = rows.find(r => Number(r.year) === a), out = [[a, T('Le plus ancien évènement connu : {place}.', {place: court(premier.place)})]]; if (tiers < 12) return out.map(([y, text]) => ({year: String(y), text}));
        const debut = plus(a, a + tiers), fin = plus(b - tiers, b); if (fin && fin !== debut) { const y = Math.min(...rows.filter(r => r.place === fin).map(r => Number(r.year))); if (y > a + 8) out.push([y, T('Premier évènement connu {atPlace}.', {atPlace: aLieu(court(fin))})]); } const der = Math.max(...rows.filter(r => r.place === debut).map(r => Number(r.year))); if (der < b - 15 && !out.some(x => Math.abs(x[0] - der) < 6)) out.push([der, T('Dernier évènement connu {atPlace}.', {atPlace: aLieu(court(debut))})]);
        return out.sort((x, z) => x[0] - z[0]).map(([y, text]) => ({year: String(y), text}));
    }
    async function deLumieres(spec, src) { const r = await evenements(spec, src, true); return {...spec, rows: r.rows, dates: reperes(r.rows), places: r.places, groupe: r.groupe, o: {...(spec.o || {}), an: ''}}; }
    /** la météo : l'année choisie est celle où il « pleut » le plus */
    async function deMeteo(spec, src) {
        const r = await evenements(spec, src, false), o = V.vals({...spec, kind: 'vhmeteo'}), par = new Map(); r.rows.forEach(x => { if (o.tombe === '' || sorteDe(x.what) === o.tombe) par.set(Number(x.year), (par.get(Number(x.year)) || 0) + Number(x.n)); }); let best = null, top = 0;
        [...par.keys()].sort((a, b) => a - b).forEach(y => { let s = 0; for (let k = y - o.fen + 1; k <= y; k++) s += par.get(k) || 0; if (s >= top) { top = s; best = y; } }); return {...spec, rows: r.rows.map(({branch, ...x}) => x), bulletins: [], places: r.places, groupe: r.groupe, o: {...(spec.o || {}), an: best === null ? '' : String(best)}};
    }
    /** la France de nuit : les douze communes de France où il s'est passé le plus de choses */
    async function deSiecles(spec, src) {
        const D = await L17.base(), {qui, montre} = famille(D, src), m = new Map(); await Promise.all([COM().p, POP().p, ...['fr-departements', 'monde-50m'].map(id => GC.load(id).catch(() => null))]); const C = carnet(), dep = GC.loaded('fr-departements'); if (!C || !dep) throw new Error(T('Les communes de France n’ont pas pu être chargées. Recharge la page, puis réessaie.'));
        const compteLieu = (l, n) => { if (l) m.set(l, (m.get(l) || 0) + n); }; D.events.forEach(([p, , s, l]) => { if (qui.has(p) && !/^(marr|mari)/.test(s)) compteLieu(l, 1); }); D.couples.forEach(([a, b, , l]) => { if ((qui.has(a) || qui.has(b)) && montre(a) && montre(b)) compteLieu(l, 1); });
        const codes = new Map(); m.forEach((n, l) => { const nom = str(D.placeName(l), 90), ll = D.ll(l); if (!nom) return; const c = ll ? codePres(nom, ll[1], ll[0], .25) : (r => (r && !r.attend && r.code ? C.un(r.code) : null))(trouve({}, nom)); if (c) codes.set(c.code, (codes.get(c.code) || 0) + n); });
        const l = [...codes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 12).map(([c]) => { const u = C.un(c), d = dep.zones.find(z => z.id === depDe(c))?.name; return {place: d && c !== '75056' ? `${u.nom} (${d})` : u.nom, text: '', color: ''}; });
        if (!l.length) throw new Error(T('Aucune commune de France reconnue dans ces fiches : écris les lieux à la main dans le tableau.')); return {...spec, rows: l};
    }
    /** le globe : une personne montrable, son heure si l'acte la donne ; ceux nés le même jour ; où étaient les autres (le lieu connu à moins de dix ans) */
    async function deGlobe(spec, src) {
        const D = await L17.base(), montre = id => { const p = D.byId.get(id); return !!p && !D.isLiving(p); }, N = lieuxDe(D, spec), QUOI = {n: 'naissance', b: 'baptême', m: 'mariage', d: 'décès'}, faits = l => (l || []).filter(r => Array.isArray(r) && montre(r[0]) && (!r[10] || montre(r[10]))).map(([id, quoi, date, iso, year, time, place, la, lo, , conj]) => ({id, quoi, date: str(date, 60) || str(iso, 12), iso: str(iso, 12), y: Number(year) || null, time: str(time, 20), ll: Number.isFinite(la) && Number.isFinite(lo) ? [la, lo] : null, place: str(place, 90), conj}));
        const ligne = f => ({name: D.nameOf(D.byId.get(f.id)) + (f.conj ? ' + ' + D.nameOf(D.byId.get(f.conj)) : ''), what: T(QUOI[f.quoi]), date: f.date, time: f.time, place: N.poser(f.place, f.ll)}); let S = null, R = null; try { R = L17.rootOf(D); S = L17.sosaOf(D, R, 9); } catch (e) { if (src !== 'heures') throw e; }
        const ordre = S ? [...new Set([...S].sort((a, b) => a[0] - b[0]).map(([, p]) => p.id))].filter(montre) : [], rang = new Map(ordre.map((id, i) => [id, i])); let L1, main;
        if (src === 'heures') {
            L1 = faits(await lireBase('hbglobe', {heures: '1'})).filter(f => f.place && f.date); if (!L1.length) throw new Error(T('Aucune naissance de la base n’a son heure : écris-la dans « Heure de l’événement », puis recommence.')); L1.sort((a, b) => (rang.get(a.id) ?? 1e6) - (rang.get(b.id) ?? 1e6) || (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : a.id - b.id)); main = L1[0]; L1 = L1.slice(0, 300);
        } else {
            const lus = await lireBase('hbglobe', {ids: ordre.slice(0, 300).join(',')}); let F = faits(lus);
            if (!F.length) { F = ordre.map(id => D.byId.get(id)).filter(p => p.by && p.bp).map(p => ({id: p.id, quoi: 'n', date: str(p.bt, 60) || String(p.by), iso: '', y: p.by, time: '', ll: D.ll(p.bp), place: str(D.placeName(p.bp), 90)})); if (F.length) try { const c = await A().api('ciel_heure_ctx', {person_id: F[0].id}); if (c?.ok && c.time) F[0].time = str(c.time, 20); } catch (_) {} }
            const nes = F.filter(f => (f.quoi === 'n' || f.quoi === 'b') && f.place && f.date), note = f => (f.id === R.id ? 8 : 0) + (f.time ? 4 : 0) + (f.iso ? 2 : 0) + (f.quoi === 'n' ? 1 : 0); main = nes.sort((a, b) => note(b) - note(a) || rang.get(a.id) - rang.get(b.id))[0]; // une personne de départ vivante n'est jamais montrée : son ancêtre le plus proche dont on sait l'heure
            if (!main) throw new Error(T('Ni ta personne de départ ni ses ancêtres n’ont une naissance avec une date et un lieu : ajoute-les dans leurs fiches, puis recommence.')); L1 = [main, ...F.filter(f => f.id === main.id && f !== main && f.quoi !== 'b' && f.date && f.place)];
        }
        if (main.iso) { const deja = new Set(L1.map(f => f.id)); L1.push(...faits(await lireBase('hbglobe', {jour: main.iso.slice(5)})).filter(f => !deja.has(f.id) && f.place && f.date).slice(0, 6)); }
        /* où étaient les autres : les ancêtres en vie cette année-là, loin d'ici et loin les uns des autres */
        const y = main.y || Number(main.iso.slice(0, 4)) || anDe(main.date), ici = main.ll || null, ou = []; if (y && ici) { const pres = new Map(); D.events.forEach(([p, ye, , l]) => { const e = Math.abs(ye - y); if (e > 10 || p === main.id || !rang.has(p) || !D.ll(l)) return; const v = pres.get(p); if (!v || e < v[0]) pres.set(p, [e, l]); }); pres.forEach(([, l], p) => { const z = D.byId.get(p), ll = D.ll(l); if (!z.by || z.by > y || (z.dy && z.dy < y) || y - z.by > 95) return; const km = kmEntre(ll, ici); if (km >= 80) ou.push({p, l, ll, km}); }); }
        const autres = []; ou.sort((a, b) => b.km - a.km || rang.get(a.p) - rang.get(b.p)).forEach(v => { if (autres.length < 3 && autres.every(w => kmEntre(w.ll, v.ll) >= 80)) autres.push(v); });
        return {...spec, rows: L1.map(ligne), autres: autres.map(v => ({name: D.nameOf(D.byId.get(v.p)), place: N.nom(v.l)})), pres: autres.length ? 1 : 0, places: N.places, o: {...(spec.o || {}), qui: '', quel: '', phrase: '', title: ''}};
    }

    /* ═════════ Tout est prêt ═════════ */
    Tard.fill('haut-b', {
        vhlumieres: {render: lumieres, from: deLumieres},
        vhsiecles: {render: siecles, from: deSiecles},
        vhglobe: {render: globe, from: deGlobe},
        vhmeteo: {render: meteo, from: deMeteo, afterDraw: boutonVoix},
    });
    /** pour les essais : les calculs, sans le dessin */
    ext.vuHautB = {population, habitants, habitantsDe, habAn, trouve, lieux, heureDe, jourDe, moment, haut, etat, reste, anneeDe, parLieu, temps, bulletin, compte, heureMots, dateMots, teinteAn, zoneChoisie, aLieu, deNom, espace, face,
        pret: () => Promise.all([COM().p, POP().p, VIL().p, ETO().p, donnee('tz-europe-amerique.json').p, ...['fr-departements', 'fr-regions', 'monde-50m'].map(id => GC.load(id))]), tz: () => donnee('tz-europe-amerique.json').v};
})();
