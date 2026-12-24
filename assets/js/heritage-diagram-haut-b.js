/* LCNDA — 🛰 Diagrammes « vus d'en haut », lot b : les lumières et le ciel (le dessin ; la déclaration est dans heritage-diagram-haut-b-def.js).
 * À PLAT, dans l'allure de l'app (app-vue-haut-plan.js : V.plan) : des plans posés sur la page, noir, blanc, bleu, sans dégradé ni lueur.
 * Chargé à la demande (groupe haut-b), après app-vue-haut-dessin.js, app-vue-haut-plan.js et app-vue-haut-terre.js.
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
    if (!Tard || !V?.dessin || !V?.terre || !V?.plan || !GC || !L17) return;
    const D = V.dessin, E = V.terre, PL = V.plan, {pc, keyOf, idOf} = Tard, {q, q2, esc, clamp, lerp, mix, rgb, hex} = D, {BLANC, NOIR, BRANCHES} = PL, JAUNE = BRANCHES[2], BRAISE = BRANCHES[5], RAD = Math.PI / 180, TAU = Math.PI * 2;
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
        const large = view[2] - view[0] > 70 || view[3] - view[1] > 50, f = GC.fitProj({kind: large ? 'equalearth' : 'laea'}, view, l, Math.max(50, h - t - b), false), cam = camera ? D.cam(spec, l, h, {sans: ['i']}) : {p: (x, y) => [x, y], inv: (x, y) => [x, y]};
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
    /** les limites entre des zones, chacune tracée une seule fois (deux voisins partagent la leur) ; sauf : celles du tour, déjà dessinées */
    function frontieres(zones, pr, W, H, tol = .8, sauf = null) {
        const vus = new Set(); let d = ''; for (const z of zones) for (const poly of z.polys) for (const r of poly) {
            const a = pr.morceaux(r)[0], n = r.length / 2; if (!a || a.length !== r.length) { d += contour({polys: [[r]]}, pr, W, H, tol); continue; } let run = [], lx = 1e9, ly = 1e9;
            const fin = () => { if (run.length > 1) d += plume(run, false); run = []; lx = ly = 1e9; };
            for (let i = 0; i + 1 < n; i++) { const x0 = r[2 * i], y0 = r[2 * i + 1], x1 = r[2 * i + 2], y1 = r[2 * i + 3], k = x0 < x1 || (x0 === x1 && y0 < y1) ? `${x0},${y0},${x1},${y1}` : `${x1},${y1},${x0},${y0}`, X0 = a[2 * i], Y0 = a[2 * i + 1], X1 = a[2 * i + 2], Y1 = a[2 * i + 3];
                if (vus.has(k) || sauf?.has(k) || (Math.max(X0, X1) < -20 || Math.min(X0, X1) > W + 20 || Math.max(Y0, Y1) < -20 || Math.min(Y0, Y1) > H + 20)) { if (run.length) { run.push([X0, Y0]); fin(); } continue; } vus.add(k);
                if (!run.length) { run.push([X0, Y0]); lx = X0; ly = Y0; } if (Math.abs(X1 - lx) >= tol || Math.abs(Y1 - ly) >= tol) { run.push([X1, Y1]); lx = X1; ly = Y1; } if (i + 2 === n && run.length) { run.push([X1, Y1]); fin(); } } fin();
        } return d;
    }
    const TRACES = new Map();
    /** un tracé du fond, gardé en mémoire : ▶ redessine la même carte cent fois */
    function trace(nom, pr, f) { const k = nom + '|' + pr.cle; let v = TRACES.get(k); if (v === undefined) { v = f(); TRACES.set(k, v); if (TRACES.size > 60) TRACES.delete(TRACES.keys().next().value); } return v; }
    const deFrance = () => { const b = GC.loaded('fr-departements'); return b ? b.zones.filter(z => !z.outre && !/^97/.test(z.id)) : []; };
    /** les pays (la France aussi : ses départements, plus fins, sont posés dessus) */
    const lesPays = () => GC.loaded('monde-50m')?.zones || [];

    /** « de Tulle », « d’Ussel », « du Mans » */
    const deNom = n => { const L = root.LCNDA_I18N; if (L?.lang && L.lang !== 'fr') return L.de ? L.de(n) : n; if (/^Le /.test(n)) return 'du ' + n.slice(3); if (/^Les /.test(n)) return 'des ' + n.slice(4); return L?.de ? L.de(n) : (/^[aeiouyàâéèêëîïôöûüœæh]/i.test(n) ? 'd’' : 'de ') + n; };
    const colle = s => String(s).replace(/ (?=[:;!?»])/g, '\ue000').replace(/« /g, '«\ue000').replace(/(\d) (?=(h|km|%|\d{3})(\b|$))/g, '$1\ue000').replace(/(\d\ue000h) (?=\d)/g, '$1\ue000');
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

    /* ═════════ La carte à plat ═════════
     * Les pays voisins en gris, ceux qui comptent en aplat, cernés, avec leur ombre décalée. La prise de vue est déjà dans la projection ; P.rendu coupe ce qui dépasse du plateau. */
    const cadree = S => ({...S, cam: {neutre: false, scene: s => s}});
    /** la taille des textes suit l'image et le réglage « Taille des textes » ; jamais sous 9,3 points */
    const taille = (S, z, mini = z * .62, max = z * 2) => Math.max(9.3, clamp(S.mini ? mini : z * S.u, mini, max) * clamp(S.fs / 12, .7, 2));
    /** largeur / hauteur d'un cadre [ouest, sud, est, nord], pour choisir la forme du plateau */
    const allure = (v, a = .92, b = 1.5) => clamp((v[2] - v[0]) * Math.cos((v[1] + v[3]) / 2 * RAD) / Math.max(.1, v[3] - v[1]) * 1.06, a, b);
    const cleA = (a, b, c, d) => (a < c || (a === c && b < d) ? `${a},${b},${c},${d}` : `${c},${d},${a},${b}`), TOURS = new Map();
    /** le tour d'un groupe de zones : les limites que deux voisins partagent s'en vont → {R: [anneau [lon, lat, …], …], K: les clés de ces bords} */
    function tour(nom, zones) {
        let v = TOURS.get(nom); if (v) return v; const E1 = new Map(), N = new Map(), R = [], pt = (x, y) => x + ',' + y, add = (k, e) => { const l = N.get(k); if (l) l.push(e); else N.set(k, [e]); };
        for (const z of zones) for (const p of z.polys) for (const r of p) for (let i = 0; i + 3 < r.length; i += 2) { if (r[i] === r[i + 2] && r[i + 1] === r[i + 3]) continue; const k = cleA(r[i], r[i + 1], r[i + 2], r[i + 3]); if (E1.has(k)) E1.delete(k); else E1.set(k, [r[i], r[i + 1], r[i + 2], r[i + 3]]); }
        E1.forEach(e => { add(pt(e[0], e[1]), e); add(pt(e[2], e[3]), e); });
        E1.forEach(e0 => { if (e0.vu) return; let e = e0, [x, y] = e0; const r = [x, y], dep = pt(x, y); for (;;) { e.vu = true; if (e[0] === x && e[1] === y) { x = e[2]; y = e[3]; } else { x = e[0]; y = e[1]; } r.push(x, y); const k = pt(x, y); if (k === dep) break; e = N.get(k).find(s => !s.vu); if (!e) break; } if (r.length >= 8) R.push(r); });
        v = {R, K: new Set(E1.keys())}; TOURS.set(nom, v); if (TOURS.size > 40) TOURS.delete(TOURS.keys().next().value); return v;
    }
    const enFrance = b => b[0] > -6 && b[2] < 10.2 && b[1] > 41 && b[3] < 51.6, boiteR = r => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };
    /** les anneaux d'un pays : la France vient de ses départements (plus fins), et de ses îles lointaines */
    const anneauxDe = id => (id === 'FR' ? [...tour('FR', deFrance()).R, ...(lesPays().find(z => z.id === 'FR')?.polys || []).filter(p => !enFrance(boiteR(p[0]))).flat()] : (lesPays().find(z => z.id === id)?.polys || []).flat());
    const nomDe = ids => [...ids].sort().join('.'), croise = (b, v, m) => !b || (b[0] < v[2] + m && b[2] > v[0] - m && b[1] < v[3] + m && b[3] > v[1] - m);
    /** les tracés du fond : voisins (sauf ceux qui comptent), pays qui comptent, limites intérieures de zones */
    const dVoisins = (pr, w, h, tol, ids) => trace('voisins:' + nomDe(ids), pr, () => { const vue = E.vue(pr, w, h); return lesPays().filter(z => !ids.has(z.id) && croise(z.bbox, vue, 1)).map(z => contour(z, pr, w, h, tol)).join(''); });
    const dPays = (pr, w, h, tol, ids) => trace(`pays:${q2(tol)}:` + nomDe(ids), pr, () => contour({polys: [...ids].map(anneauxDe)}, pr, w, h, tol));
    const dLimites = (nom, zones, pr, w, h, tol, t = tour('FR', deFrance())) => trace('limites:' + nom, pr, () => frontieres(zones, pr, w, h, tol, t.K));
    const MASQUES = new Map();
    /** le pays en petits carreaux, gardé en mémoire comme les tracés : dans(x, y) répond tout de suite */
    function masque(nom, polys, pr, w, h, pas = 2) {
        const k = `${nom}|${pr.cle}|${q2(pas)}`; let v = MASQUES.get(k); if (v) return v; const nx = Math.ceil(w / pas) + 1, ny = Math.ceil(h / pas) + 1, G = new Uint8Array(nx * ny), X = Array.from({length: ny}, () => []);
        for (const p of polys) for (const r of p) for (const a of pr.morceaux(r)) for (let i = 0, n = a.length; i < n; i += 2) { const j = (i + 2) % n, x0 = a[i], y0 = a[i + 1], x1 = a[j], y1 = a[j + 1]; if (!(Math.abs(x0 - x1) < w * 2) || y0 === y1) continue; const haut = Math.max(y0, y1); for (let l = Math.max(0, Math.ceil(Math.min(y0, y1) / pas)); l < ny && l * pas < haut; l++) X[l].push(x0 + (x1 - x0) * (l * pas - y0) / (y1 - y0)); }
        X.forEach((l, y) => { l.sort((a, b) => a - b); for (let i = 0; i + 1 < l.length; i += 2) for (let x = Math.max(0, Math.ceil(l[i] / pas)); x < nx && x * pas < l[i + 1]; x++) G[y * nx + x] = 1; });
        v = {G, nx, ny, pas, dans: (x, y) => { const a = Math.round(x / pas), b = Math.round(y / pas); return a >= 0 && b >= 0 && a < nx && b < ny && G[b * nx + a] === 1; }}; MASQUES.set(k, v); if (MASQUES.size > 24) MASQUES.delete(MASQUES.keys().next().value); return v;
    }
    const joint = 'stroke-linejoin="miter" stroke-miterlimit="2"';
    /** un pays en aplat : son ombre bleue, son bord, et un fin liseré à l'intérieur (lisere '' : sans). Un pays noir garde un bord noir en fond sombre : son liseré blanc suffit */
    function aplat(S, d, {fill = NOIR, lisere = BLANC, sh = S.ombre * .85, line = S.v.lc || NOIR, dOmbre = d} = {}) {
        const bord = S.trait * 1.5 + (lisere ? 1.5 * S.u : 0);
        return (sh > 0 ? `<path d="${dOmbre}" transform="translate(${q(S.dx * sh)} ${q(S.dy * sh)})" fill="${S.shade}" stroke="${S.shade}" stroke-width="${q2(bord)}" ${joint} fill-rule="evenodd"/>` : '') + `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${q2(bord)}" ${joint} fill-rule="evenodd"/>`;
    }
    const filet = (S, d, c = BLANC, w = Math.max(.9, 1.5 * S.u)) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(w)}" ${joint}/>`;
    /** une couleur choisie : le noir de départ reste noir en fond sombre */
    const nuitDe = c => (/^#0{6}$/.test(c) ? NOIR : PL.fixe(c));

    /* ─── Les cases de texte, collées l'une sous l'autre, comme le tableau d'un jeu ─── */
    /** cases : [{cle, nom, l: [lignes], z, fond, c, w, h, bulle, signe: (x, y, taille) → un petit dessin à gauche}] ; larg : largeur au moins ; sh : l'ombre de l'ensemble, et un fin bord blanc (elle se détache aussi sur du noir) → {svg, w, h} ; x, y : le coin en haut à gauche */
    const signeDe = c => (c.signe ? c.z * 1.75 : 0), pxDe = c => Math.max(6, c.z * .5), larCase = c => Math.max(...c.l.map(t => PL.larg(t, c.z, c.w || 800))) + 2 * pxDe(c) + signeDe(c), hauCase = c => c.h || c.l.length * c.z * 1.24 + c.z * .56;
    const ecritCase = (S, c, x, y, w, h, avant = '') => { const fond = c.fond || S.fiche, pas = c.z * 1.24, x1 = x + pxDe(c), y0 = y + h / 2 - (c.l.length - 1) / 2 * pas; return pc(c.cle, c.nom, (c.bulle ? bulle(c.bulle) : '') + avant + PL.bloc(S, x, y, w, h, {fill: fond, lw: Math.max(1.2, S.fin)}) + (c.signe ? c.signe(x1 + c.z * .62, y + h / 2, c.z * .62) : '') + c.l.map((t, i) => PL.texte(S, x1 + signeDe(c), y0 + pas * i + c.z * .04, t, {s: c.z, a: 'start', w: c.w || 800, c: c.c || (fond === S.ink ? S.paper : S.ink)})).join('')); };
    function pile(S, x, y, cases, larg = 0, sh = 0) {
        const C = cases.filter(c => c && c.l.length), w = Math.max(larg, ...C.map(larCase)), H = C.reduce((h, c) => h + hauCase(c), 0); let yy = y, svg = '';
        C.forEach((c, i) => { const h = hauCase(c); svg += ecritCase(S, c, x, yy, w, h, !i && sh ? `<path d="${PL.dRect(x + S.dx * sh, y + S.dy * sh, w, H)}" fill="${S.shade}"/><path d="${PL.dRect(x, y, w, H)}" fill="${BLANC}" stroke="${BLANC}" stroke-width="${q2(Math.max(1.2, S.fin) * 3)}"/>` : ''); yy += h; });
        return {svg, w: C.length ? w : 0, h: H};
    }
    const mesurePile = (S, cases, larg = 0) => { const p = pile(S, 0, 0, cases, larg); return [p.w, p.h]; };
    /** une rangée de cases collées, d'un bord à l'autre, comme le tableau d'un jeu ; la dernière prend la place qui reste (son texte passe à la ligne, puis rapetisse) ; min : la largeur qu'une case garde pendant le film → {svg, h} */
    function rangee(S, x, y, larg, cases, h = 0) {
        const C = cases.filter(c => c && c.l.length), fin = C[C.length - 1]; if (!fin) return {svg: '', h: 0}; const L = C.slice(0, -1).map(c => Math.max(c.min || 0, larCase(c))), reste = larg - L.reduce((a, b) => a + b, 0), dedans = reste - 2 * pxDe(fin) - signeDe(fin);
        while (fin.z > 9.3 && Math.max(...fin.l.map(t => PL.larg(t, fin.z, fin.w || 800))) > dedans) fin.z = Math.max(9.3, fin.z - .5); if (Math.max(...fin.l.map(t => PL.larg(t, fin.z, fin.w || 800))) > dedans) fin.l = lignes(fin.l.join(' '), dedans / 1.06, fin.z, 3);
        const H = Math.max(h, ...C.map(hauCase)); let xx = x, svg = ''; C.forEach((c, i) => { const w = c === fin ? reste : L[i]; svg += ecritCase(S, c, xx, y, w, H); xx += w; }); return {svg, h: H};
    }
    /** le coin du plateau où une boîte l × h0 gêne le moins : G = [[x, y, poids], …] ce qu'il ne faut pas cacher → [x, y, gêne] */
    function coin(S, l, h0, G, e = Math.max(9, 16 * S.u), ordre = 'hg hd bg bd') {
        const P = {hg: [e, e], hd: [S.w - e - l, e], bg: [e, S.h - e - h0], bd: [S.w - e - l, S.h - e - h0]}; return ordre.split(' ').map((k, i) => { const [x, y] = P[k]; let g = 0; G.forEach(([a, b, n]) => { if (a > x - 7 && a < x + l + 7 && b > y - 7 && b < y + h0 + 7) g += n; }); return [x, y, g, i]; }).sort((a, b) => a[2] - b[2] || a[3] - b[3])[0];
    }

    /* ─── Les noms : aucun ne touche son voisin ─── */
    const coupeR = (x1, y1, x2, y2, o) => { for (let i = 1; i < 16; i++) { const x = lerp(x1, x2, i / 16), y = lerp(y1, y2, i / 16); if (x > o[0] - 2 && x < o[2] + 2 && y > o[1] - 2 && y < o[3] + 2) return true; } return false; };
    const croisent = (f, g) => { const c = (a, b) => (g[a] - f[0]) * (f[3] - f[1]) - (g[b] - f[1]) * (f[2] - f[0]), d = (a, b) => (f[a] - g[0]) * (g[3] - g[1]) - (f[b] - g[1]) * (g[2] - g[0]); return c(0, 1) * c(2, 3) < 0 && d(0, 1) * d(2, 3) < 0; };
    /** L : [{k, x, y, r (rayon du point), l: [lignes], s (taille), w (importance), fond, gris}] → celles qui tiennent, {…, svg} : d'abord toutes celles qui ont leur place contre leur point ; puis les autres un peu plus loin, au bout d'un trait, là où il est court et ne passe pas sur un autre point (points : ceux qui n'ont pas de nom), sauf pour les quatre plus importantes ; Pl : PL.places(S), où les points sont déjà réservés */
    function nommer(S, Pl, L, {loin = Math.max(13, 19 * S.u), tours = 4, trait = true, points = []} = {}) {
        const out = [], boites = [], fils = [], T0 = [...L, ...points], rang = L.slice().sort((a, b) => b.w - a.w || (String(a.k) < String(b.k) ? -1 : 1)), reste = [], pas = loin / 2;
        const pose = (e, contre, fort) => {
            const o = {s: e.s, px: e.s * .46, py: e.s * .2, lw: Math.max(1.1, S.fin * .8), ...(e.fond ? {fond: e.fond} : {}), ...(e.gris ? {c: S.grey} : {}), ...(e.gris2 ? {gris: e.gris2} : {})}, [l0, h0] = PL.mesure(e.l, e.s), l = l0 + 2 * o.px, h1 = h0 + 2 * o.py, r = e.r + 6, k = r * .75, autres = T0.filter(p => Math.hypot(p.x - e.x, p.y - e.y) >= 1), C = [];
            if (contre) C.push([r + l / 2, 0], [-r - l / 2, 0], [0, -r - h1 / 2], [0, r + h1 / 2], [k + l / 2, -k - h1 / 2], [k + l / 2, k + h1 / 2], [-k - l / 2, -k - h1 / 2], [-k - l / 2, k + h1 / 2]);
            else for (let g = 2; g <= tours * 2; g++) for (let i = 0; i < 24; i++) { const a = (i * 15 + g * 5) * RAD, R = e.r + 4 + pas * g; C.push([Math.cos(a) * (R + l / 2), Math.sin(a) * (R + h1 / 2)]); }
            let mieux = null, prix = 1e9; C.forEach(([dx, dy], n) => {
                const x = e.x + dx, y = e.y + dy; if (!Pl.libre(x, y, l, h1)) return; const b = [x - l / 2, y - h1 / 2, x + l / 2, y + h1 / 2], bx = clamp(e.x, b[0], b[2]), by = clamp(e.y, b[1], b[3]), f = [e.x, e.y, bx, by], fx = bx - e.x, fy = by - e.y; if (fils.some(v => coupeR(...v, b)) || (!contre && boites.some(v => coupeR(...f, v)))) return;
                const du = p => Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[2]), Math.max(b[1] - p.y, 0, p.y - b[3])) - p.r, d0 = du(e); let barre = false, c = contre ? n * .5 : Math.hypot(fx, fy); for (const p of autres) { // plus près d'un autre point que du sien, ou un trait qui passe sur un autre : on cherche mieux
                    const dp = du(p); c += contre ? (dp < d0 + 3 ? 30 : dp < 6 ? 4 : 0) : dp < 6 ? 26 : 0; if (contre) continue; const t = clamp(((p.x - e.x) * fx + (p.y - e.y) * fy) / (fx * fx + fy * fy || 1), 0, 1), d = Math.hypot(e.x + fx * t - p.x, e.y + fy * t - p.y); if (d < (p.r0 || p.r) + 1.5) { c += 90; barre = true; } else if (d < p.r) c += 9; }
                if (!contre) for (const v of fils) if (croisent(f, v)) c += 130; if (!contre && !fort && barre) return; if (c < prix) { prix = c; mieux = {x, y, b, l, h1, o, fil: contre ? null : f}; }
            }); return mieux && {...mieux, prix};
        };
        const met = (e, p) => { Pl.prend(p.x, p.y, p.l, p.h1); boites.push(p.b); let fil = '';
            if (p.fil) { fils.push(p.fil); const [x0, y0, x1, y1] = p.fil, d = Math.hypot(x1 - x0, y1 - y0) || 1, m = Math.min(1, (e.r + 1) / d), P = [[lerp(x0, x1, m), lerp(y0, y1, m)], [x1, y1]], lw = Math.max(1, S.fin * .7); fil = PL.trait(P, {c: NOIR, w: lw * 3}) + PL.trait(P, {c: BLANC, w: lw}); }
            out.push({...e, x1: p.x, y1: p.y, svg: fil + PL.etiquette(S, p.x, p.y, e.l, p.o).svg}); };
        for (const e of rang) { const p = pose(e, true); if (p && (p.prix < 30 || !trait)) met(e, p); else reste.push(e); } if (trait) for (const e of reste) { const fort = rang.indexOf(e) < 4, p = pose(e, false, fort) || (fort ? pose(e, true) : null); if (p) met(e, p); }
        return out;
    }
    const manquentNoms = n => (n === 1 ? T('1 nom n’a pas trouvé de place : zoome, ou choisis une image plus grande.') : T('{n} noms n’ont pas trouvé de place : zoome, ou choisis une image plus grande.', {n: nf(n)}));
    const CONTOURS = () => T('Contours : IGN (Licence Ouverte), Natural Earth (domaine public)');
    /* ═════════ 💡 La famille s'allume ═════════ */
    /** la couleur d'une branche : la palette choisie, sinon celles des joueurs dans les jeux de l'app */
    const couleurBranche = (spec, i) => (!spec.o?.palette && !Array.isArray(spec.o?.colors) ? BRANCHES[i % BRANCHES.length] : L17.pick(spec, i, BRANCHES[i % BRANCHES.length]));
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
    /** les pays où il s'est passé quelque chose : eux seuls sont en noir */
    const paysDe = G => { const S = new Set(); G.forEach(g => { const c = g.code ? 'FR' : ou(g).country; if (c) S.add({France: 'FR', Canada: 'CA'}[c] || c); }); return S.size ? S : new Set(['FR']); };
    /** le cadre d'une carte de lieux : celui qu'on a choisi ; sinon tous les lieux, et la France entière dès qu'ils en couvrent la moitié */
    function vueDe(o, G) { if (CADRES[o.cadre]) return CADRES[o.cadre]; const v = autour(G, 1.1), F0 = CADRES.france; return G.every(g => enFrance([g.lon, g.lat, g.lon, g.lat])) && v[3] - v[1] > (F0[3] - F0[1]) * .5 ? F0 : v; }
    /** une lumière : un rond cerné ; plusieurs branches : des parts, comme un gâteau */
    function lampe(S, x, y, r, parts) {
        const d = PL.dRond(x, y, r), lw = Math.max(1, S.fin * .8), clair = parts.some(p => PL.lum(p[1]) < .42), bord = `<path d="${d}" fill="${parts.length < 2 ? parts[0][1] : BLANC}" stroke="${NOIR}" stroke-width="${q2(lw * (clair ? 3.6 : 1.6))}"/>`; let s = '';
        if (parts.length > 1) { const tot = parts.reduce((a, p) => a + p[0], 0); let a = -Math.PI / 2; parts.forEach(([n, c]) => { const b = a + n / tot * TAU; s += `<path d="M${q(x)} ${q(y)}L${q(x + Math.cos(a) * r)} ${q(y + Math.sin(a) * r)}A${q(r)} ${q(r)} 0 ${b - a > Math.PI ? 1 : 0} 1 ${q(x + Math.cos(b) * r)} ${q(y + Math.sin(b) * r)}Z" fill="${c}"/>`; a = b; }); }
        return bord + s + (clair ? `<path d="${d}" fill="none" stroke="${BLANC}" stroke-width="${q2(lw * 1.3)}"/>` : '');
    }
    /** les anneaux autour des lumières ; deux lumières proches n'en font qu'un : à chaque étage, le tour de tous les ronds ensemble. De simples arcs, sans découpe ; garde(x, y) : on reste dans le pays */
    function anneaux(L, n, garde) {
        let s = ''; for (let k = n; k > 0; k--) { const R = L.map(l => [l.x, l.y, l.r + k * l.e]); R.forEach(([x, y, r], i) => {
            const m = clamp(Math.round(TAU * r / 3), 24, 180), pres = R.filter((c, j) => j !== i && Math.hypot(c[0] - x, c[1] - y) < c[2] + r), P = t => [x + Math.cos(t / m * TAU) * r, y + Math.sin(t / m * TAU) * r], ok = Array.from({length: m}, (_, t) => { const [a, b] = P(t); return !pres.some(c => Math.hypot(c[0] - a, c[1] - b) < c[2] - .01) && garde(a, b); });
            const z = ok.indexOf(false); if (z < 0) { s += PL.dRond(x, y, r); return; } let deb = -1; for (let t = z; t <= z + m; t++) { const v = ok[t % m] && t < z + m; if (v && deb < 0) deb = t; else if (!v && deb >= 0) { if (t - deb > 2) { const a = P(deb), b = P(t - 1); s += `M${q(a[0])} ${q(a[1])}A${q(r)} ${q(r)} 0 ${t - 1 - deb > m / 2 ? 1 : 0} 1 ${q(b[0])} ${q(b[1])}`; } deb = -1; } } }); }
        return s;
    }
    function lumieres(spec, W, fs) {
        const o = V.vals(spec), S0 = () => PL.scene(spec, W, fs, {ratio: 1.12, mini: .84}), att = manque([COM()]), att2 = fonds(['fr-departements', 'monde-50m']); if (att || att2) return attendre(spec, W, S0().H, Promise.all([att, att2]));
        const L = lieux(spec, rowsOf(spec, 'rows', 6000).map(r => r.place)); if (L.attend) return attendre(spec, W, S0().H, L.attend);
        o.motsListe = String(o.liste || '').split(/[,;]/).map(cle).filter(Boolean); const tous = parLieu(spec, L), pied = [...notes(L), ...notesBase(spec)];
        if (!tous.length) return {...PL.vide(S0(), T('Écris au moins un lieu et une année dans le tableau, ou pars de tes ancêtres.')), foot: pied};
        const ids = paysDe(tous), P = tous.filter(g => { g.e = g.e.filter(e => garderQuoi(o, e)); return g.e.length; }), dates = datesDe(spec, 'dates'), Y = anneeDe(spec, o, dates), film = spec.o?.__year !== undefined;
        const view = vueDe(o, tous), S = cadree(PL.scene(spec, W, fs, {ratio: W < 520 ? 1 / (1 / allure(view, .95, 1.6) + .16) : allure(view, .95, 1.6), mini: 1})), {w, h, u, mini} = S, nuit = nuitDe(o.fondc), photo = o.fond === 'terre' || o.fond === 'relief', uni = o.fond === 'uni', noms = [...new Set(tous.flatMap(g => g.e.map(e => e.b)).filter(Boolean))].sort((a, c) => a.localeCompare(c, 'fr')), parBranche = o.coul === 'branche' && noms.length > 0, teinte = br => (parBranche ? (br ? couleurBranche(spec, noms.indexOf(br)) : S.mid) : PL.fixe(o.lc));
        /* les cases : l'année, le compte, le texte à cette date ; leur place ne bouge pas pendant le film. Sur un téléphone : un bandeau, d'un bord à l'autre */
        const zA = taille(S, 46, 22, 84), zC = taille(S, 17, 11.5, 30), zT = taille(S, 15.5, 10.5, 28), dit = Y === null ? null : dates.filter(d => d.y <= Y && Y - d.y <= o.reste).pop(), larg = mini ? w : Math.max(PL.larg(T('{n} lieux allumés', {n: nf(Math.max(88, tous.length))}), zC) + zC, Math.min(w * .3, zT * 17)), textes = t => lignes(t, larg - zT * 1.4, zT, 4);
        const cAn = o.grand && Y !== null && {cle: 'annee', nom: T('L’année'), l: [an4(Y)], z: zA, fond: S.ink, min: PL.larg('0000', zA) + zA}, cN = n => o.compte && {cle: 'compte', nom: T('Le compte'), l: Y === null ? [n === 1 ? T('1 lieu') : T('{n} lieux', {n: nf(n)}), T('toutes les années à la fois')] : [n === 1 ? T('1 lieu allumé') : n ? T('{n} lieux allumés', {n: nf(n)}) : T('Aucun lieu allumé')], z: zC}, cT = d => d && {cle: 'texte:' + d.y, nom: T('Le texte à cette date'), l: textes(d.text), z: zT, w: 600};
        const boites = (x, y, n, d) => { if (!mini) return pile(S, x, y, [cAn, cN(n), cT(d)], larg, S.ombre * .5); const r = rangee(S, 0, 0, w, [cAn, cN(n)]), p = pile(S, 0, r.h, [cT(d)], w); return {svg: r.svg + p.svg, w, h: r.h + p.h}; };
        const haute = dates.slice().sort((a, b) => textes(b.text).length - textes(a.text).length)[0], {w: pw, h: ph} = boites(0, 0, 2, film ? haute : dit), m = Math.min(w, h) * .035;
        /* la carte ; les cases vont dans le coin où elles ne cachent aucun lieu, sinon la carte leur laisse le haut */
        const place = t => { const pr = carte(spec, view, w, h, {t: t + m, b: m, x0: m, l: w - 2 * m}); return [pr, tous.map(g => [...pr.p(g.lon, g.lat), 1])]; }; let [pr, G] = place(mini ? ph : 0), c0 = mini ? [0, 0, 0] : ph ? coin(S, pw, ph, G) : [0, 0, 0]; if (c0[2] && !uni) { const [p2, G2] = place(ph + 10), c2 = coin(S, pw, ph, G2); if (c2[2] < c0[2] && !S.v.cx && !S.v.cy && S.v.z <= 1) { pr = p2; G = G2; c0 = c2; } }
        const tol = clamp(2.8 * u, 1.1, 3.6), cred = []; let s = '';
        if (photo) {
            const jour = o.fond === 'relief', r = E.pose(spec, jour ? 'jour' : 'nuit', pr, w, h, jour ? {gris: .75, clair: -.5, contraste: .95, teinteJour: '#33496f', part: .4} : {teinte: '#4a6399', force: .5, seuil: .2, sol: 1, fond: '#05070d'}); if (r.attend) return E.attente(spec, W, S.H, r.quand);
            s += pc('photo', T('L’image de la NASA'), r.svg); cred.push({k: 'src', keep: true, text: E.credit(jour ? 'jour' : 'nuit')});
        } else if (!uni) { const g = dVoisins(pr, w, h, tol * 1.3, ids); if (g) s += pc('pays', T('Les pays autour'), `<path d="${g}" fill="${S.soft}" stroke="${S.grey}" stroke-width="${q2(Math.max(.7, S.fin * .5))}" stroke-linejoin="miter" fill-rule="evenodd"/>`); s += pc('terre', T('Les pays de la famille'), aplat(S, dPays(pr, w, h, tol, ids), {fill: nuit, dOmbre: dPays(pr, w, h, tol * 1.8, ids)})); cred.push({k: 'src', keep: true, text: CONTOURS()}); }
        const deps = uni || !ids.has('FR') || pr.large || !o.limites ? [] : deFrance(), sombre = photo ? BLANC : mix(nuit, '#ffffff', .3); if (deps.length) { const f = dLimites('dep', deps, pr, w, h, tol * 1.45); if (f) s += pc('limites', T('Les limites des départements'), filet(S, f, sombre, Math.max(.6, .9 * u))); }
        if (!photo && !uni) s += pc('terre:tour', T('Le tour des pays'), filet(S, dPays(pr, w, h, tol, ids)));
        /* les lumières : plus il s'y passe de choses, plus le rond est grand */
        const feux = [], eteints = [], base = (mini ? 3.2 : 5.7 * u) * Math.min(1.8, Math.max(1, pr.km / u / .8) ** .3) * o.force ** .55;
        for (const g of P) {
            const par = new Map(); let I = 0, B = 0; g.e.forEach(e => { let l = 1, br = 0; if (Y !== null) { if (e.y === null) return; [l, br] = reste(Y - e.y, o.duree, o.fin); } if (l > 0) { I += e.n * l; par.set(e.b, (par.get(e.b) || 0) + e.n * l); } B += e.n * br; });
            const [x, y] = pr.p(g.lon, g.lat); if (!Number.isFinite(x) || x < -20 || y < -20 || x > w + 20 || y > h + 20) continue; if (I + B < .04 && Y !== null && !g.e.some(e => e.y !== null && e.y <= Y)) continue; // la famille n'y est pas encore
            const f = {g, k: g.k, x, y, I, B, par: [...par].sort((a, c) => c[1] - a[1] || (a[0] < c[0] ? -1 : 1)), titre: bulle(resume(g, noms.length))};
            if (I >= .3) { f.r = base * (.62 + .56 * Math.sqrt(I)); f.e = (2.1 * u + f.r * .24) * (.55 + .45 * o.halo); feux.push(f); } else if (B > .02) { f.r = base * (.55 + .34 * Math.sqrt(B)); f.braise = true; feux.push(f); } else { f.r = Math.max(1.5, 2.6 * u); eteints.push(f); }
        }
        feux.sort((a, c) => c.r - a.r || (a.k < c.k ? -1 : 1)); const allumes = feux.filter(f => !f.braise), nb = Math.round(o.halo * 2 + (o.halo > 0 ? .4 : 0));
        if (nb && allumes.length) { const M = photo || uni ? null : masque('pays:' + nomDe(ids), [[...ids].flatMap(anneauxDe)], pr, w, h), d = anneaux(allumes, nb, M ? M.dans : () => true); if (d) s += pc('halo', T('Les anneaux des lumières'), `<path d="${d}" fill="none" stroke="${parBranche ? PL.fixe(BRANCHES[9]) : teinte('')}" stroke-width="${q2(Math.max(1, 1.7 * u))}"/>`); }
        s += eteints.map(f => pc('lumiere:' + f.k, f.g.nom, f.titre + `<path d="${PL.dRond(f.x, f.y, f.r)}" fill="none" stroke="${S.grey}" stroke-width="${q2(Math.max(.9, 1.4 * u))}"/>`)).join('') + feux.map(f => pc('lumiere:' + f.k, f.g.nom, f.titre + lampe(S, f.x, f.y, f.r, f.braise ? [[1, BRAISE]] : parBranche ? f.par.map(([b, n]) => [n, teinte(b)]) : [[1, teinte('')]]))).join('');
        /* les noms, puis les cases */
        const Pl = PL.places(S, 2), zN = taille(S, 15.5, 9.4, 26); if (ph) Pl.prend(c0[0] + pw / 2, c0[1] + ph / 2, pw + 4, ph + 4); feux.forEach(f => Pl.prend(f.x, f.y, 2 * f.r, 2 * f.r));
        const dedans = f => f.x > 0 && f.y > 0 && f.x < w && f.y < h, eti = f => ({k: f.k, x: f.x, y: f.y, r0: f.r, r: f.e && !f.braise ? f.r + nb * f.e - 2 : f.r, l: [f.g.nom], s: zN, w: f.I + f.B * .01 + f.g.tot * 1e-4, gris: !(f.I >= .3)}), veut = o.noms === 'survol' ? [] : o.noms === 'tous' ? [...feux, ...eteints].filter(dedans).map(eti) : allumes.filter(dedans).map(eti).sort((a, c) => c.w - a.w || (a.k < c.k ? -1 : 1)).slice(0, Math.round(o.nmax)), mis = nommer(S, Pl, veut, {tours: o.noms === 'tous' ? 3 : 5, points: allumes}); if (o.noms === 'tous' && mis.length < veut.length) pied.push({k: 'note', text: manquentNoms(veut.length - mis.length)});
        const dessus = mis.map(e => pc('nom:' + e.k, e.l[0], e.svg)).join('') + boites(c0[0], c0[1], allumes.length, dit).svg;
        pied.push({k: 'note', keep: true, text: o.fond === 'terre' ? T('Les lumières de la famille sont un dessin, pas une photo. Le fond : la vraie nuit de 2016, vue de l’espace.') : T('C’est un dessin, pas une photo.')}, {k: 'note', keep: true, text: eteints.length ? T('Plus il se passe de choses dans un lieu, plus sa lumière est grande. Un petit rond gris : elle s’est éteinte.') : T('Plus il se passe de choses dans un lieu, plus sa lumière est grande.')});
        const n = nf(allumes.length), desc = Y === null ? T('La carte des lieux de la famille, la nuit, toutes les années à la fois. Lumières : {n}.', {n}) : T('La carte des lieux de la famille, la nuit, en {year}. Lumières : {n}. Les plus grandes : {list}.', {year: an4(Y), n, list: allumes.slice().sort((a, c) => c.I - a.I).slice(0, 3).map(f => f.g.nom).join(', ') || '—'});
        return PL.rendu(S, {fill: uni ? nuit : S.paper, dessin: s, dessus, legend: parBranche ? noms.slice(0, 12).map((x, i) => ({label: x, color: couleurBranche(spec, i)})) : [], desc, foot: [...pied, ...cred]});
    }
    /* ═════════ 🌃 La France de nuit, à l'époque ═════════
     * Une carte noire et des carrés de lumière. De loin, une grille : chaque carré réunit les communes de sa case ; de près, un carré par commune, à sa vraie place. Jamais 34 877 morceaux. */
    /** les anciennes régions, encore dans toutes les têtes : leurs départements */
    const ANCIENNES = {alsace: '67 68', aquitaine: '24 33 40 47 64', auvergne: '03 15 43 63', 'basse normandie': '14 50 61', bourgogne: '21 58 71 89', centre: '18 28 36 37 41 45', 'champagne ardenne': '08 10 51 52', 'franche comte': '25 39 70 90', 'haute normandie': '27 76', 'languedoc roussillon': '11 30 34 48 66', limousin: '19 23 87', lorraine: '54 55 57 88', 'midi pyrenees': '09 12 31 32 46 65 81 82', 'nord pas de calais': '59 62', picardie: '02 60 80', 'poitou charentes': '16 17 79 86', 'rhone alpes': '01 07 26 38 42 69 73 74'};
    let POS = null; const PROJ = new Map(), HAB = new Map(), GRILLES = new Map();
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
    /** la couleur des lumières : la flamme autrefois, l'électricité ensuite */
    const EPOQUES = [[1801, BRAISE], [1885, JAUNE], [2025, BLANC]];
    function teinteAn(o, an) { const f = {or: JAUNE, glace: BLANC, braise: BRAISE, moi: PL.fixe(o.tc)}[o.teinte]; if (f) return f; const i = an < EPOQUES[1][0] ? 0 : 1, [a, c] = EPOQUES[i], [b, d] = EPOQUES[i + 1]; return mix(c, d, clamp((an - a) / (b - a), 0, 1)); }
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
    /** le tour de ce qui est en noir : la France, ou la zone choisie */
    const tourNuit = zone => tour('nuit:' + (zone.deps ? nomDe(zone.deps) : 'FR'), deFrance().filter(z => !zone.deps || zone.deps.has(z.id)));
    /** la grille d'une carte : ses cases entières dans le pays, et la case de chaque commune ; une commune du bord va dans la case la plus proche, aucune n'est perdue (l'outre-mer n'est pas sur la carte) */
    const grille = (po, pr, w, h, pas, zone) => memoire(GRILLES, [pr.cle, q(w), q(h), q2(pas), zone.deps ? nomDe(zone.deps) : ''].join('|'), 6, () => {
        const {x: X, y: Y} = projete(po, pr), M = masque('nuit:' + (zone.deps ? nomDe(zone.deps) : 'FR'), [tourNuit(zone).R], pr, w, h, Math.min(2, pas / 4)), nx = Math.ceil(w / pas), ny = Math.ceil(h / pas), x0 = (w - nx * pas) / 2, y0 = (h - ny * pas) / 2, bon = new Uint8Array(nx * ny), c = new Int32Array(po.n).fill(-1), e = pas * .32, B = [];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = x0 + (i + .5) * pas, b = y0 + (j + .5) * pas; if (M.dans(a, b) && M.dans(a - e, b - e) && M.dans(a + e, b - e) && M.dans(a - e, b + e) && M.dans(a + e, b + e)) { bon[j * nx + i] = 1; B.push([j * nx + i, a, b]); } }
        for (let k = 0; k < po.n; k++) {
            const x = X[k], y = Y[k]; if (!(x > -pas && y > -pas && x < w + pas && y < h + pas) || (zone.deps && !zone.deps.has(po.dep[k]))) continue; const i = Math.floor((x - x0) / pas), j = Math.floor((y - y0) / pas); let d0 = 1e9;
            for (let r = 0; r < 5 && c[k] < 0; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const a = i + u, b = j + v; if (Math.max(Math.abs(u), Math.abs(v)) !== r || a < 0 || b < 0 || a >= nx || b >= ny || !bon[b * nx + a]) continue; const d = Math.hypot(x0 + (a + .5) * pas - x, y0 + (b + .5) * pas - y); if (d < d0) { d0 = d; c[k] = b * nx + a; } }
        } return {nx, ny, B, c};
    });
    /** des carrés, rangés par taille ; chacun est un trait court et épais, trois fois plus léger qu'un rectangle : L [[x, y (son milieu), côté]…] → [[côté, tracé], …] du plus grand au plus petit */
    function carres(L, pas = .5) {
        const m = new Map(); for (const [x, y, c] of L) { const s = Math.max(pas, Math.round(c / pas) * pas); let p = m.get(s); if (!p) m.set(s, p = {x: 0, y: 0, d: ''}); const a = Math.round((x - s / 2) * 10), b = Math.round(y * 10), u = a - p.x, v = b - p.y; p.d += (p.d ? 'm' : 'M') + pasCourt(u) + (v < 0 ? '' : ' ') + pasCourt(v) + 'h' + pasCourt(Math.round(s * 10)); p.x = a + Math.round(s * 10); p.y = b; }
        return [...m].sort((a, b) => b[0] - a[0]).map(([s, p]) => [s, p.d]);
    }
    const traces = (L, c) => L.map(([s, d]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${pasCourt(Math.round(s * 10))}"/>`).join('');
    const GRAND = .035; // de près : le côté du carré d'une commune, en kilomètres, pour un habitant (la racine du nombre : la surface suit les habitants)
    /** les lumières d'une carte : deux (deux années) → côté(x) dit laquelle ; part : le mélange des deux nombres → {svg, st: [{vus, total}…], km : le côté d'une case, ou 0 : un carré par commune} */
    function nuits(po, pr, box, S, o, zone, N, couleurs, {coupe = null, part = 0, pas}) {
        const [xa, ya, xb, yb] = box, P = projete(po, pr), st = N.map(() => ({vus: 0, total: 0})), pres = 3.95 * pr.km >= 1.15 * pas, deux = N.length > 1, poids = n => { const v = clamp((Math.log10(n) - 3.2) / .9, 0, 1); return n * (o.campagne + (1 - o.campagne) * v); }, L = couleurs.map(() => []);
        const nb = i => (coupe === null && deux ? lerp(N[0][i], N[1][i], part) : 0), voit = i => { const x = P.x[i], y = P.y[i]; return x >= xa && x < xb && y >= ya && y < yb && (!zone.deps || zone.deps.has(po.dep[i])); };
        for (let i = 0; i < po.n; i++) if (voit(i)) N.forEach((n, k) => { if (n[i] > 0) { st[k].vus++; st[k].total += n[i]; } });
        if (pres) { // de près : la surface du carré suit le nombre d'habitants
            for (let i = 0; i < po.n; i++) { const x = P.x[i], y = P.y[i]; if (!(x > xa - 60 && x < xb + 60 && y > ya - 60 && y < yb + 60) || (zone.deps && !zone.deps.has(po.dep[i]))) continue; const k = coupe !== null && x >= coupe ? 1 : 0, n = coupe !== null ? N[k][i] : deux ? nb(i) : N[0][i]; if (!(n > 0)) continue; const c = GRAND * pr.km * Math.sqrt(poids(n) * o.force); if (c < .9 * S.u ** .5) continue; L[k].push([x, y, Math.min(pr.km * 26, Math.max(1.6, c * o.taille))]); }
            const lw = Math.max(1, 1.5 * S.u); return {svg: L.map((l, k) => { const G = carres(l, 1); return G.map(([s, d]) => `<path d="${d}" fill="none" stroke="${NOIR}" stroke-width="${pasCourt(Math.round((s + 2 * lw) * 10))}"/>` + traces([[s, d]], couleurs[k])).join(''); }).join(''), st, km: 0};
        }
        const G = grille(po, pr, S.w, S.h, pas, zone), km2 = (pas / pr.km) ** 2, V1 = N.map(() => new Float32Array(G.nx * G.ny)); for (let i = 0; i < po.n; i++) { const c = G.c[i]; if (c >= 0) N.forEach((n, k) => { if (n[i] > 0) V1[k][c] += poids(n[i]); }); }
        for (const [c, x, y] of G.B) { if (x < xa || x > xb || y < ya || y > yb) continue; const k = coupe !== null && x >= coupe ? 1 : 0, d = (coupe === null && deux ? lerp(V1[0][c], V1[1][c], part) : V1[k][c]) / km2, r = .45 * (d * o.force / 60) ** .55; if (r >= .15) L[k].push([x, y, pas * clamp(r * o.taille, .15, .94)]); }
        return {svg: L.map((l, k) => traces(carres(l), couleurs[k])).join(''), st, km: pas / pr.km};
    }
    function siecles(spec, W, fs) {
        const o = V.vals(spec), cote = o.ava === 'cote', S0 = () => PL.scene(spec, W, fs, {ratio: cote ? (W < 520 ? .46 : 1.95) : 1.11, mini: cote ? 1 : .87}), a1 = manque([COM(), POP()]), a2 = fonds(['fr-departements', 'monde-50m', o.cadre === 'region' || o.limites === 'region' ? 'fr-regions' : '']);
        if (a1 || a2) return attendre(spec, W, S0().H, Promise.all([a1, a2]), T('Chargement des habitants de 34 877 communes…')); const po = population(); if (!po || !COM().v) return PL.vide(S0(), T('Les habitants des communes n’ont pas pu être chargés. Recharge la page, puis réessaie.'));
        const lig = rowsOf(spec, 'rows', 400).filter(r => str(r.place, 90)), L = lieux(spec, lig.map(r => r.place)); if (L.attend) return attendre(spec, W, S0().H, L.attend); const pied = notes(L), zone = zoneChoisie(spec, o, str(lig[0]?.place, 90)); if (zone.attend) return attendre(spec, W, S0().H, zone.attend);
        if (zone.rate !== undefined) pied.push({k: 'warn', text: zone.rate ? T('« {zone} » n’a pas été trouvé : toute la France est montrée.', {zone: zone.rate}) : T('Écris la région, le département ou le village dans « Laquelle, lequel ? ».')});
        /* l'année, ou les deux nuits, et ce que ▶ fait bouger */
        const y0 = Number(spec.o?.__year), film = spec.o?.__year !== undefined && Number.isFinite(y0), ava = o.ava, borne = y => clamp(Math.round(y), 1801, 2025), A1 = borne(ava ? o.an : film ? y0 : o.an), av = film && ava ? clamp((y0 - o.an) / ((o.an2 - o.an) || 1), 0, 1) : null, B1 = borne(cote && film ? y0 : o.an2), part = ava === 'curseur' ? (av === null ? o.coupe / 100 : 1 - av) : ava === 'fondu' ? (av === null ? o.fondu / 100 : av) : 0;
        /* le plateau : une carte, ou deux côte à côte (l'une sur l'autre s'il est debout) */
        const al = allure(zone.view, .8, 1.6), S = PL.scene(spec, W, fs, {ratio: cote ? (W < 520 ? 1 / (2 / al + .26) : 2 * al * .9) : W < 520 ? 1 / (1 / al + .13) : al, mini: 1}), {w, h, u, mini} = S, nuit = nuitDe(o.nuit), debout = cote && h > w * 1.05, B = !cote ? [[0, 0, w, h]] : debout ? [[0, 0, w, h / 2], [0, h / 2, w, h]] : [[0, 0, w / 2, h], [w / 2, 0, w, h]], ans = ava ? [A1, B1] : [A1], couleurs = ans.map(y => teinteAn(o, y)), N = ans.map(y => habAn(po, y));
        const zA = taille(S, cote ? 34 : 46, cote || ava === 'curseur' ? 19 : 22, 84), zC = taille(S, 15.5, 10.5, 28), m = Math.min(w, h) * .03, combien = (st, y, l) => { if (!o.compte) return []; const est = y < po.ans[0], n = nf(st.vus), tx = [zone.nom ? (zone.deps ? T('{zone} : {n} communes', {zone: zone.nom, n}) : T('Autour de {place} : {n} communes', {place: zone.nom, n})) : T('{n} communes', {n}), gens(Math.round(st.total), est)]; return mini && !cote && !zone.nom ? [tx[1]] : tx.flatMap(t => lignes(t, l, zC, 2)); };
        const cAn = (k, texte, z = zA) => o.grand && {cle: 'annee:' + k, nom: T('L’année'), l: [texte], z, fond: S.ink, min: PL.larg(texte.replace(/\d/g, '0'), z) + z}, cN = (k, l) => l.length && {cle: 'compte:' + k, nom: T('Le nombre de communes'), l, z: zC, w: 700}, bande = mini || cote;
        /* où vont les cases : un bandeau d'un bord à l'autre (téléphone, deux images), sinon une pile dans un coin libre */
        const hB = bande ? Math.max(zA * 1.5, zC * 1.24 * (ava === 'curseur' ? 3 : 2) + zC * .7) : 0, lB = cote && !debout ? w / 2 : w, tB = bande && (o.grand || o.compte) ? hB : 0, lP = Math.max(PL.larg(T('{m} millions d’habitants', {m: '38,2'}), zC, 700) + zC * 1.2, zone.nom ? Math.min(w * .5, PL.larg(zone.deps ? T('{zone} : {n} communes', {zone: zone.nom, n: nf(4000)}) : T('Autour de {place} : {n} communes', {place: zone.nom, n: nf(4000)}), zC, 700) + zC * 1.2) : 0);
        const cartes = t => B.map(b => carte(spec, zone.view, w, h, {t: t + m, b: m, x0: b[0] + m, y0: b[1], l: b[2] - b[0] - 2 * m, h: b[3] - b[1]})); let prs = cartes(tB); const pas = mini ? clamp(Math.round(6.2 * (cote && !debout ? .8 : 1) * 2) / 2, 4.5, 8) : Math.max(5.5, Math.round((cote && !debout ? 8.6 : 11.6) * u * 2) / 2), coupe = ava === 'curseur' ? w * part : null;
        const hP = bande ? 0 : (o.grand ? zA * 1.8 : 0) + (o.compte ? zC * 3.1 : 0); let c0 = [0, 0]; if (hP && ava !== 'curseur') { const sol = pr => { const M = masque('nuit:' + (zone.deps ? nomDe(zone.deps) : 'FR'), [tourNuit(zone).R], pr, w, h, 2), G = []; for (let y = 8; y < h; y += 14) for (let x = 8; x < w; x += 14) if (M.dans(x, y)) G.push([x, y, 1]); lig.forEach(r => { const g = L.de(r.place); if (g) G.push([...pr.p(g.lon, g.lat), 60]); }); return coin(S, lP, hP, G); }; c0 = sol(prs[0]); if (c0[2] > 14 && !S.v.cx && !S.v.cy && S.v.z <= 1) { const p2 = cartes(hP + 8), c2 = sol(p2[0]); if (c2[2] < c0[2] * .6) { prs = p2; c0 = c2; } } }
        /* les cartes : ce qui est autour en gris, la nuit en noir, les carrés de lumière */
        const tol = clamp(2.8 * u, 1.1, 3.6), T0 = tourNuit(zone), nomT = zone.deps ? nomDe(zone.deps) : 'FR', reg = o.limites === 'region' ? GC.loaded('fr-regions')?.zones.filter(z => !z.outre) || [] : null, dep = deFrance(), im = [], C = [];
        prs.forEach((pr, i) => {
            const suf = cote ? ':' + 'ab'[i] : '', [de, dO] = [tol, tol * 1.8].map(t => trace(`nuit:${q2(t)}:` + nomT, pr, () => contour({polys: [T0.R]}, pr, w, h, t))); let s = '';
            const g = dVoisins(pr, w, h, tol * 1.3, new Set(['FR'])) + (zone.deps ? trace('reste:' + nomT, pr, () => contour({polys: [tour('FR', dep).R]}, pr, w, h, tol)) : ''); if (g) s += pc('pays' + suf, T('Autour'), `<path d="${g}" fill="${S.soft}" stroke="${S.grey}" stroke-width="${q2(Math.max(.7, S.fin * .5))}" stroke-linejoin="miter" fill-rule="nonzero"/>`);
            s += pc('terre' + suf, T('La nuit'), aplat(S, de, {fill: nuit, dOmbre: dO})); if (o.limites !== 'non') { const f = reg ? trace('lim:reg', pr, () => frontieres(reg, pr, w, h, tol * 1.45, tour('REG', reg).K)) : dLimites('dep', dep, pr, w, h, tol * 1.45); if (f) s += pc('limites' + suf, T('Les limites'), filet(S, f, mix(nuit, '#8a93a0', reg ? .75 : .5), Math.max(.7, (reg ? 1.8 : 1) * u))); }
            const r = nuits(po, pr, cote ? B[i] : [0, 0, w, h], S, o, zone, cote ? [N[i]] : N, cote ? [couleurs[i]] : ava === 'fondu' ? [mix(couleurs[0], couleurs[1], part)] : couleurs, {coupe, part, pas}); im.push(r); if (r.svg) s += pc('lueurs' + suf, T('Les lumières des communes'), r.svg); s += pc('terre' + (suf || ':tour') + (suf ? '-tour' : ''), T('Le tour'), filet(S, de)); C.push(s);
        });
        const st = cote ? im.map(r => r.st[0]) : im[0].st; let dessin = C[0]; if (cote) { const id = idOf(spec, 'hbs'); dessin = B.map((b, i) => `<defs><clipPath id="${id}${i}"><rect x="${q(b[0])}" y="${q(b[1])}" width="${q(b[2] - b[0])}" height="${q(b[3] - b[1])}"/></clipPath></defs><g clip-path="url(#${id}${i})">${C[i]}</g>`).join(''); }
        /* l'année et le compte */
        const Pl = PL.places(S, 2), prend = (x, y, l, z) => { if (l > 0 && z > 0) Pl.prend(x + l / 2, y + z / 2, l + 4, z + 4); }, lN = l => l / 1.06; let cases = '';
        const tete = (k, x, y, l, texte, st1, an, z = zA) => { const c = cAn(k, texte, z), n = cN(k, st1 ? combien(st1, an, Math.max(40, lN(l - (c ? Math.max(c.min, larCase(c)) : 0) - zC * 1.4))) : [T('Fondu : {p} % de la seconde nuit', {p: String(Math.round(part * 100))})]), r = rangee(S, x, y, l, [c, n], hB); prend(x, y, l, r.h); return r.svg; };
        const deuxAns = T('{a} → {b}', {a: an4(A1), b: an4(B1)});
        if (cote) cases = B.map((b, i) => tete('ab'[i], b[0], b[1], b[2] - b[0], an4(ans[i]), st[i], ans[i])).join('') + pc('rideau', T('La limite des deux images'), PL.trait(debout ? [[0, h / 2], [w, h / 2]] : [[w / 2, 0], [w / 2, h]], {c: S.line, w: S.gros}));
        else if (mini) cases = ava === 'curseur' ? tete('a', 0, 0, w / 2, an4(A1), st[0], A1) + tete('b', w / 2, 0, w / 2, an4(B1), st[1], B1) : ava === 'fondu' ? tete('a', 0, 0, w, deuxAns, null, 0, zA * .8) : tete('a', 0, 0, w, an4(A1), st[0], A1);
        else { const e = Math.max(9, 16 * u), met = (k, x, y, texte, l, z = zA, droite = false) => { const cs = [cAn(k, texte, z), cN(k, l)], [pw, ph] = mesurePile(S, cs, ava === 'curseur' ? 0 : lP), x1 = droite ? x - pw : Math.min(x, w - e - pw); prend(x1, y, pw, ph); return pile(S, x1, y, cs, ava === 'curseur' ? 0 : lP, S.ombre * .5).svg; };
            cases = ava === 'curseur' ? met('a', e, e, an4(A1), combien(st[0], A1, w * .3)) + met('b', w - e, e, an4(B1), combien(st[1], B1, w * .3), zA, true) : ava === 'fondu' ? met('a', c0[0], c0[1], deuxAns, o.compte ? [T('Fondu : {p} % de la seconde nuit', {p: String(Math.round(part * 100))})] : [], zA * .72) : met('a', c0[0], c0[1], an4(A1), combien(st[0], A1, w * .34)); }
        /* le curseur : une ligne nette, et sa poignée */
        let glisse = ''; if (coupe !== null) { const x = clamp(coupe, 2, w - 2), r = mini ? 11 : 15 * u, y = h - r * 2.6, lw = S.trait; prend(x - r * 1.4, y - r, r * 2.8, r * 2); const xh = clamp(x, r * 1.5, w - r * 1.5); glisse = pc('rideau', T('Le curseur'), PL.trait([[x, 0], [x, h]], {c: NOIR, w: lw * 2.4}) + PL.trait([[x, 0], [x, h]], {c: BLANC, w: lw}) + PL.bloc(S, xh - r * 1.3, y - r, r * 2.6, r * 2, {fill: S.paper, lw: S.trait, sh: S.ombre * .4}) + `<path d="M${q(xh - r * .3)} ${q(y - r * .5)}L${q(xh - r * .85)} ${q(y)}L${q(xh - r * .3)} ${q(y + r * .5)}ZM${q(xh + r * .3)} ${q(y - r * .5)}L${q(xh + r * .85)} ${q(y)}L${q(xh + r * .3)} ${q(y + r * .5)}Z" fill="${S.ink}"/>`); }
        /* mes villages */
        const dehors = new Set(), vus = new Set(), zN = taille(S, 15, 9.6, 26), rv = mini ? 4.6 : 7 * u; let reperes = '';
        B.forEach((b, bi) => {
            const pr = prs[bi], dans = p => p[0] > b[0] + rv && p[0] < b[2] - rv && p[1] > b[1] + tB + rv && p[1] < b[3] - rv, E1 = [], P2 = {libre: (x, y, l, z) => x - l / 2 > b[0] + 4 && x + l / 2 < b[2] - 4 && y - z / 2 > b[1] + 3 && y + z / 2 < b[3] - 3 && Pl.libre(x, y, l, z), prend: Pl.prend};
            lig.forEach(r => {
                const g = L.de(r.place); if (!g) return; const nom = str(r.text, 60) || g.nom, k0 = keyOf(g.nom) + (g.code ? '' : '-x'), cl = cote ? `${k0}-${'ab'[bi]}` : k0; if (vus.has(cl)) return; vus.add(cl); const p = pr.p(g.lon, g.lat); if (!dans(p)) { dehors.add(g.nom); return; }
                const c = hexOk(r.color) ? PL.fixe(r.color) : PL.fixe(o.jaune), a = g.code ? habitants(g.code, bi ? B1 : A1) : null, d = ava === 'curseur' || ava === 'fondu' ? (g.code ? habitants(g.code, B1) : null) : null, sait = x => x && x.comment !== 'inconnu', tx = !o.hab || !sait(a) ? '' : d ? T('{a} → {b} habitants', {a: nf(a.n), b: nf(d.n)}) : gens(a.n, a.comment === 'estime');
                const re = im[cote ? bi : 0].km || !a || !sait(a) ? rv : clamp(GRAND * pr.km * Math.sqrt((ava === 'curseur' ? (p[0] >= coupe ? d : a) : ava === 'fondu' && d ? {n: lerp(a.n, d.n, part)} : a).n * o.force) * o.taille / 2, rv * .55, pr.km * 13); Pl.prend(p[0], p[1], 2 * re, 2 * re); E1.push({k: cl, w: (a?.n || 1) + 1, x: p[0], y: p[1], r: re, l: [nom, ...(tx ? [tx] : [])], s: zN, fond: c, note: `${nom}${a && sait(a) ? ` : ${gens(a.n, a.comment === 'estime')} (${an4(bi ? B1 : A1)})` : ''}`});
            });
            if (zone.centre) { const p = pr.p(zone.centre.lon, zone.centre.lat); if (dans(p) && !E1.some(e => Math.hypot(e.x - p[0], e.y - p[1]) < 4)) { const r = rv * 1.7, lw = Math.max(1.4, S.fin); Pl.prend(p[0], p[1], 2 * r, 2 * r); const e = nommer(S, P2, [{k: 'autour', x: p[0], y: p[1], r, l: [zone.nom], s: zN * 1.08, w: 1, fond: S.ink}])[0]; reperes += pc(cote ? 'autour:' + 'ab'[bi] : 'autour', T('Le village au milieu'), `<path d="${PL.dRect(p[0] - r, p[1] - r, 2 * r, 2 * r)}" fill="none" stroke="${NOIR}" stroke-width="${q2(lw * 3)}"/><path d="${PL.dRect(p[0] - r, p[1] - r, 2 * r, 2 * r)}" fill="none" stroke="${BLANC}" stroke-width="${q2(lw)}"/>` + (e ? e.svg : '')); } }
            const mis = nommer(S, P2, E1); reperes += E1.map(e => pc('village:' + e.k, e.l[0], bulle(e.note) + `<path d="${PL.dRect(e.x - e.r, e.y - e.r, 2 * e.r, 2 * e.r)}" fill="${e.fond}" stroke="${BLANC}" stroke-width="${q2(rv * .95)}"/><path d="${PL.dRect(e.x - e.r, e.y - e.r, 2 * e.r, 2 * e.r)}" fill="${e.fond}" stroke="${NOIR}" stroke-width="${q2(rv * .5)}"/>`)).join('') + mis.map(e => pc('nom:' + e.k, e.l[0], e.svg)).join('');
            const perdu = E1.length - mis.length; if (perdu && !bi) pied.push({k: 'note', text: perdu === 1 ? T('1 nom de village n’a pas trouvé de place : zoome, ou choisis un cadre plus serré.') : T('{n} noms de villages n’ont pas trouvé de place : zoome, ou choisis un cadre plus serré.', {n: nf(perdu)})});
        });
        /* ce qu'il faut dire sous l'image */
        const corse = !zone.deps && o.cadre !== 'village', ans2 = ava && A1 !== B1 ? [A1, B1] : [A1], dire = ans2.map(y => dOu(po, y, {deux: ans2.length > 1})), km = im[0].km; if (corse && ans2.some(y => y < 1936 && y >= po.ans[0])) dire.push(T('Corse avant 1936 : estimée d’après le département.')); if (dehors.size) pied.push({k: 'note', text: T('Hors de cette image : {list}.', {list: [...dehors].slice(0, 5).join(', ') + (dehors.size > 5 ? '…' : '')})});
        pied.unshift({k: 'note', keep: true, text: [T('Nuit imaginée à partir des vrais chiffres.'), ...dire].join(' ')}, {k: 'note', keep: true, text: km ? T('Chaque carré réunit les communes d’une case de {n} km de côté : plus il y a d’habitants, plus il est grand.', {n: nf(km)}) : T('Un carré par commune, à sa place : plus elle a d’habitants, plus il est grand.')});
        pied.push({k: 'src', keep: true, text: A1 < po.ans[0] || (ava && B1 < po.ans[0]) || corse && A1 < 1936 ? T('Habitants : Insee, population des communes de 1876 à 2025, et Statistique générale de la France par département (Licence Ouverte 2.0)') : T('Habitants : Insee, population des communes de 1876 à 2025 (Licence Ouverte 2.0)')}, {k: 'src', keep: true, text: CONTOURS()});
        const desc = ava ? T('La France de nuit, imaginée à partir du nombre d’habitants de chaque commune : {a} et {b}.', {a: an4(A1), b: an4(B1)}) : T('La France de nuit en {year}, imaginée à partir du nombre d’habitants de chaque commune : {n} communes, {m}.', {year: an4(A1), n: nf(st[0].vus), m: gens(Math.round(st[0].total), A1 < po.ans[0])});
        return PL.rendu(cote ? {...S, cam: {neutre: true}} : cadree(S), {dessin, dessus: glisse + reperes + cases, desc, foot: pied});
    }
    /** la boule vue de face, dans le même sens que la projection « globe » des cartes : vers la droite de l'image, vers le haut, vers nous */
    const espace = (lon, lat) => { const l = lon * RAD, f = lat * RAD; return [Math.cos(f) * Math.cos(l), Math.cos(f) * Math.sin(l), Math.sin(f)]; }, fois = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    function face([lon, lat], rot) { const l = lon * RAD, f = lat * RAD, c = Math.cos(rot * RAD), s = Math.sin(rot * RAD), est = [-Math.sin(l), Math.cos(l), 0], nord = [-Math.sin(f) * Math.cos(l), -Math.sin(f) * Math.sin(l), Math.cos(f)]; return {d: est.map((v, i) => v * c - nord[i] * s), h: est.map((v, i) => v * s + nord[i] * c), n: espace(lon, lat)}; }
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
        const avant = r?.kind === 'soleil'; return {utc: local - lieu.lon * 240000, local, min, kind: 'soleil', suppose: !avant, phrase: avant ? T('{hour}, à l’heure du soleil de {place} : chaque village avait alors la sienne.', {hour: maj(heureMots(min)), place: lieu.nom}) : T('{hour}, à l’heure du soleil de {place} : c’est ce que l’app a supposé.', {hour: maj(heureMots(min)), place: lieu.nom})};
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
    const maj = s => s.charAt(0).toUpperCase() + s.slice(1);
    /* ─── Le jour et la nuit, à plat sur le disque ─── */
    /** la partie du disque où le Soleil est plus bas que k (le sinus de sa hauteur) : des tours [[x, y]…], à remplir en « evenodd » ; axes : face(…) ; uS : la direction du Soleil */
    function ombreDe(axes, uS, k, X, Y, R, n = 60) {
        const sd = fois(uS, axes.d), sh = fois(uS, axes.h), sn = fois(uS, axes.n), A = Math.hypot(sd, sh), phi = Math.atan2(sh, sd), rho = Math.sqrt(1 - k * k), bord = (a, b, m) => Array.from({length: m}, (_, i) => { const t = a + (b - a) * i / m; return [X + Math.cos(t) * R, Y - Math.sin(t) * R]; });
        const e1 = A > 1e-6 ? axes.n.map((v, i) => (v - sn * uS[i]) / A) : axes.d, e2 = [uS[1] * e1[2] - uS[2] * e1[1], uS[2] * e1[0] - uS[0] * e1[2], uS[0] * e1[1] - uS[1] * e1[0]], P = t => { const p = [0, 1, 2].map(i => k * uS[i] + rho * (Math.cos(t) * e1[i] + Math.sin(t) * e2[i])); return [X + fois(p, axes.d) * R, Y - fois(p, axes.h) * R]; };
        if (Math.abs(k) >= A) { const vu = k * sn - rho * A >= 0, cercle = () => Array.from({length: n * 2}, (_, i) => P(i / n * Math.PI)); return k > 0 || k >= A ? (vu ? [bord(0, TAU, n * 2), cercle()] : [bord(0, TAU, n * 2)]) : vu ? [cercle()] : []; }
        const t0 = Math.acos(clamp(-k * sn / (rho * A), -1, 1)), arc = Array.from({length: n + 1}, (_, i) => P(-t0 + 2 * t0 * i / n)), al = Math.acos(clamp(k / A, -1, 1)), fin = arc[n], te = Math.atan2(Y - fin[1], fin[0] - X), pres = a => Math.abs(((te - a + Math.PI) % TAU + TAU) % TAU - Math.PI), croit = pres(phi + al) < pres(phi - al);
        return [[...arc, ...bord(croit ? phi + al : phi - al, croit ? phi + TAU - al : phi - TAU + al, n).slice(1)]];
    }
    /** un tour coupé par un cadre [x0, y0, x1, y1] : rien ne dépasse, sans découpe */
    const tours = (L, c) => L.map(P => PL.borne(P, ...c)).filter(P => P.length > 2), dTours = L => L.map(P => plume(P)).join('');
    /** les terres vues de face : le tour des continents, sans les frontières */
    function terres(f, dx, dy, tol, c) {
        const Z = GC.loaded('monde-110m')?.zones || []; let d = ''; for (const r of tour('monde-110m', Z).R) { const cut = f.cut ? f.cut(r) : null, pieces = cut || [r], P = []; for (const a of pieces) { const L = []; let lx = 1e9, ly = 1e9; for (let i = 0; i < a.length; i += 2) { const p = cut ? [a[i], a[i + 1]] : f.p(a[i], a[i + 1]), x = p[0] + dx, y = p[1] + dy; if (x !== x || (Math.abs(x - lx) < tol && Math.abs(y - ly) < tol)) continue; L.push([x, y]); lx = x; ly = y; } if (L.length > 2 && Math.abs(D.aire(L)) > tol * tol * 3) P.push(L); } d += dTours(tours(P, c)); } return d;
    }
    /** un petit signe plat : le Soleil, la Lune, ou les deux moitiés quand le jour se lève ou s'en va */
    const signeCiel = (S, e) => (x, y, r) => {
        const lw = Math.max(1, S.fin * .7), k = r * .62; if (e === 'nuit') return `<path d="${PL.dRond(x, y, r)}" fill="${NOIR}" stroke="${S.line}" stroke-width="${q2(lw)}"/><path d="M${q(x + r * .16)} ${q(y - r * .56)}A${q(r * .56)} ${q(r * .56)} 0 1 0 ${q(x + r * .56)} ${q(y + r * .22)}A${q(r * .5)} ${q(r * .5)} 0 0 1 ${q(x + r * .16)} ${q(y - r * .56)}Z" fill="${BLANC}"/>`;
        let d = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; d += `M${q(x + Math.cos(a) * r * .86)} ${q(y + Math.sin(a) * r * .86)}L${q(x + Math.cos(a) * r * 1.14)} ${q(y + Math.sin(a) * r * 1.14)}`; }
        return `<path d="${d}" fill="none" stroke="${S.line}" stroke-width="${q2(lw * 1.3)}"/><path d="${PL.dRond(x, y, k)}" fill="${JAUNE}" stroke="${S.line}" stroke-width="${q2(lw)}"/>` + (e === 'jour' ? '' : `<path d="M${q(x - k)} ${q(y)}A${q(k)} ${q(k)} 0 0 0 ${q(x + k)} ${q(y)}Z" fill="${NOIR}"/>`);
    };
    /** un nuage à plat : trois bosses sur une base droite, d'un seul trait */
    const dNuage = (x, y, r) => `M${q(x - r * .62)} ${q(y + r * .43)}A${q(r * .38)} ${q(r * .38)} 0 0 1 ${q(x - r * .55)} ${q(y - r * .32)}A${q(r * .5)} ${q(r * .5)} 0 0 1 ${q(x + r * .41)} ${q(y - r * .34)}A${q(r * .41)} ${q(r * .41)} 0 0 1 ${q(x + r * .6)} ${q(y + r * .43)}Z`;
    function globe(spec, W, fs) {
        const o = V.vals(spec), cad = o.cadrage, petit = W < 520, S0 = () => PL.scene(spec, W, fs, {ratio: petit ? .72 : 1.45, mini: 1}), TZf = donnee('tz-europe-amerique.json'), vide1 = t => PL.vide(S0(), t);
        const R0 = rowsOf(spec, 'rows', 400).filter(r => str(r.name, 80) || str(r.date, 60)), qui = cle(o.qui), bon = r => (!qui || cle(r.name).includes(qui)) && (!o.quel || sorteDe(r.what) === o.quel), main = R0.find(bon) || (qui && R0.find(r => cle(r.name).includes(qui))) || R0[0], pied = [];
        if (!main) return vide1(T('Écris une personne, une date et un lieu dans le tableau, ou pars de ta personne de départ.')); if (!bon(main)) pied.push({k: 'warn', text: T('Pas trouvé dans le tableau : l’app montre {name}.', {name: str(main.name, 80) || T('la première ligne')})});
        const a1 = manque([COM(), TZf, o.etoiles ? ETO() : null, o.villes && o.terre !== 'photo' ? VIL() : null]), a2 = fonds(['fr-departements', 'monde-50m', 'monde-110m']); if (a1 || a2) return attendre(spec, W, S0().H, Promise.all([a1, a2])); const autres = o.reperes === 'jour' || o.reperes === 'non' ? [] : rowsOf(spec, 'autres', 60).filter(r => str(r.place, 90));
        const L = lieux(spec, [main.place, ...R0.map(r => r.place), ...autres.map(r => r.place)]); if (L.attend) return attendre(spec, W, S0().H, L.attend); const lieu = L.de(main.place), j = jourDe(main.date); pied.push(...notes(L)); if (spec.pres && autres.length) pied.push({k: 'note', text: T('Les autres : leur lieu connu le plus proche de cette date, à moins de dix ans.')});
        if (!lieu) return {...vide1(T('Il faut un lieu pour savoir où en était le Soleil : écris-le dans le tableau, ou sa position « Tulle 45.27, 1.77 ».')), foot: pied}; if (!j) return {...vide1(T('Il faut une date : écris-la dans le tableau, par exemple « 14 juillet 1802 ».')), foot: pied};
        /* l'instant */
        const lue = heureDe(main.time), min = o.heure === 'moi' ? Math.round(o.hc * 60) % 1440 : lue ?? 720, M = moment(j, min, lieu, TZf.v), av = clamp(Number(spec.o?.avance ?? 1), 0, 1), recul = (1 - av) * 12 * 3600000, utc = M.utc - recul, soleil = E.soleilA(new Date(utc)), Sfin = E.soleilA(new Date(M.utc)), film = av < 1;
        /* ce qui est écrit : le moment, la phrase, le jour ou la nuit ici et chez les autres. fini : à la fin du film (sa place ne bouge pas) */
        const nom = str(main.name, 70) || T('Quelqu’un'), so = sorteDe(main.what), phrase = str(o.phrase, 200) || (NAIT[so] ? T(NAIT[so], {name: nom, atPlace: aLieu(lieu.nom)}) : T('{name}, {atPlace} : {what}.', {name: nom, atPlace: aLieu(lieu.nom), what: str(main.what, 60) || T('un évènement')}));
        const jours = o.reperes === 'instant' || o.reperes === 'non' ? [] : R0.filter(r => r !== main && cle(r.name) !== cle(main.name)).map(r => ({r, d: jourDe(r.date)})).filter(x => x.d && !x.d.flou && !j.flou && x.d.m === j.m && x.d.d === j.d), ailleurs = autres.map(r => { const g = L.de(r.place); return g ? {g, n: str(r.name, 60)} : null; }).filter(Boolean);
        const dit = (u, s) => { const loc = M.local - (M.utc - u), m1 = ((Math.round(loc / 60000) % 1440) + 1440) % 1440, ici = etat(haut(lieu, s)); return {date: dateMots(loc), heure: heureMots(m1), ici, autres: ailleurs.map(a => { const e = etat(haut(a.g, s)), h = heureMots((u + a.g.lon * 240000) / 60000); return {...a, e, h, t: a.n ? T('{atPlace}, chez {name}, il est {hour} : {sky}.', {atPlace: maj(aLieu(a.g.nom)), name: a.n, hour: h, sky: T(CIEL[e][0])}) : T('{atPlace}, il est {hour} : {sky}.', {atPlace: maj(aLieu(a.g.nom)), hour: h, sky: T(CIEL[e][0])})}; })}; }, fini = dit(M.utc, Sfin), ce = film ? dit(utc, soleil) : fini;
        const memes = jours.length ? T('Un {day} aussi : {list}.', {day: dateMots(M.local, false), list: jours.slice(0, 5).map(x => `${str(x.r.name, 60)} (${an4(x.d.y)}${L.de(x.r.place) ? ', ' + L.de(x.r.place).nom : ''})`).join(', ') + (jours.length > 5 ? '…' : '')}) : '', PM = petit ? [21, 13.5, 10.6] : [29, 17, 13.4], e1 = clamp(W < 520 ? 1 : W / 900, .8, 2) * clamp(fs / 12, .8, 1.8);
        const restes = ce.autres.slice(6).map(a => a.t);
        /** toutes les cases, à cette largeur ; k : plus petit si ça ne tient pas */
        const cases = (S, d, l, k, vrai) => {
            const [zM, zP, zC] = PM.map((z, i) => Math.max([13, 10, 9.4][i], z * e1 * k)), z1 = Math.max(13, Math.min(zM, ...[fini.date + ',', fini.heure].map(t => (l - zM) / Math.max(1, PL.larg(t, 1))))), t = (s, z, sig) => lignes(s, (l - z * (sig ? 2.95 : 1.2)) / 1.05, z, 6), C = [{cle: 'moment', nom: T('Le moment'), l: [d.date + ',', d.heure], z: z1, fond: S.ink}];
            if (o.textes !== 'moment') { C.push({cle: 'phrase', nom: T('La phrase'), l: t(d === fini ? phrase : maj(aLieu(lieu.nom)), zP), z: zP}, {cle: 'ciel', nom: T('Jour ou nuit'), l: t(T(CIEL[d.ici][1]), zC * 1.08, 1), z: zC * 1.08, w: 700, signe: signeCiel(S, d.ici)}, ...d.autres.slice(0, 6).map(a => ({cle: 'ailleurs:' + keyOf(a.n || a.g.nom), nom: a.n || a.g.nom, l: t(a.t, zC, 1), z: zC, w: 600, signe: signeCiel(S, a.e), tout: a.t})), ...(memes ? [{cle: 'memejour', nom: T('Ceux nés le même jour'), l: t(memes, zC), z: zC, w: 600, tout: memes}] : [])); }
            const vus = new Map(); return C.map(c => { const n = (vus.get(c.cle) || 0) + 1; vus.set(c.cle, n); return {fond: S.paper, ...c, cle: n > 1 ? `${c.cle}-${n}` : c.cle}; });
        };
        /* la hauteur de chaque case ; plus : ce qui reste à remplir, partagé entre les cases sous le moment */
        const placeH = (S, l, k, plus = 0, nb = 99) => { const C = cases(S, fini, l, k), n = Math.min(nb, C.length) - 1; return C.map((c, i) => hauCase(c) + (i && n > 0 ? plus / n : 0)); }, combien = (S, l, k, hm) => { let a = 0; const C = cases(S, ce, l, k), H1 = placeH(S, l, k), n = H1.findIndex(v => (a += v) > hm + 1); if (n < 0) return C.length; restes.push(...C.slice(n).map(c => c.tout).filter(Boolean)); return n; }, ecris = (S, x, y, l, k, garde = () => true, sh = 0, plus = 0, nb = 99) => { const H1 = placeH(S, l, k, plus, nb); return pile(S, x, y, cases(S, ce, l, k).map((c, i) => (garde(c, i) ? {...c, h: H1[i]} : null)), l, sh); };
        /* le plateau : à côté, un panneau blanc et le ciel noir, comme un billet (l'un sous l'autre sur un téléphone ou debout) ; au milieu ou de tout près, le ciel prend toute la place */
        const Sp = PL.scene(spec, W, fs, {ratio: 1.45}), haute = (S, l, k, g = () => true) => { const C = cases(S, fini, l, k); return C.reduce((a, c, i) => a + (g(c, i) ? hauCase(c) : 0), 0); }, hautT = petit ? haute(Sp, Sp.w, 1) : 0, S = PL.scene(spec, W, fs, {ratio: petit ? 1 / (hautT / Sp.w + (cad === 'pres' ? .98 : .94)) : cad === 'milieu' ? 1.5 : 1.45, mini: 1}), {w, h, u, mini} = S;
        const debout = h > w * 1.02, plein = cad === 'milieu' || cad === 'pres', tient = (l, hm, g) => { let k = 1; while (k > .55 && haute(S, l, k, g) > hm) k *= .95; return k; }, lp = Math.round(w * .4); let ciel, k0, txt = '', bas = 0, X, Y, R; const estHaut = c => c.cle === 'moment' || c.cle === 'phrase' || c.cle === 'ciel';
        const e = Math.max(9, 16 * u); if (!plein && !debout) { k0 = tient(lp, h * .99); while (k0 < 1.5 && haute(S, lp, k0 * 1.04) < h * .97) k0 *= 1.04; ciel = [lp, 0, w, h]; txt = `${pc('panneau', T('Le panneau des textes'), PL.bloc(S, 0, 0, lp, h, {fill: S.paper, lw: S.trait}))}`; }
        else if (debout) { const g = plein ? estHaut : () => true; k0 = tient(w, h * .52, () => true); while (!petit && k0 < 1.7 && haute(S, w, k0 * 1.05) < h * .38) k0 *= 1.05; let h1 = haute(S, w, k0, g); if (!plein && h1 > h * .62) { let a = 0; for (const v of placeH(S, w, k0)) { if (a + v > h * .62 + 1) break; a += v; } h1 = a; } const h2 = plein ? haute(S, w, k0, c => !estHaut(c)) : 0; ciel = [0, h1, w, h - h2]; bas = h2; } else { k0 = 1; ciel = [0, 0, w, h]; }
        const cw = ciel[2] - ciel[0], ch = ciel[3] - ciel[1], lc = Math.min(w * (cad === 'pres' ? .38 : .27), 300 * u * 1.2); if (plein && !debout) k0 = tient(lc, h * .6, estHaut);
        if (cad === 'pres') { R = debout ? cw * .72 : Math.min(cw * .56, ch * .86); X = ciel[0] + cw * (debout ? .6 : .72); Y = ciel[1] + ch * (debout ? .78 : .74); } else { R = Math.min(cw, ch) * (plein && !debout ? .43 : .435); X = ciel[0] + cw / 2; Y = ciel[1] + ch / 2; }
        X -= S.v.cx * cw / 2; Y -= S.v.cy * ch / 2; R *= S.v.z; const deborde = X - R < ciel[0] - .5 || Y - R < ciel[1] - .5 || X + R > ciel[2] + .5 || Y + R > ciel[3] + .5;
        /* quel côté de la Terre on voit */
        const d0 = ecart([lieu.lon, lieu.lat], Sfin), base = [lieu.lon, lieu.lat], C0 = o.face === 'lieu' ? base : o.face === 'limite' ? vers(base, Sfin, d0 - 90) : o.face === 'jour' ? vers(base, Sfin, Math.min(d0, 66)) : vers(base, Sfin, clamp(d0 * .22, 8, 26));
        const c1 = [pas180(C0[0]), clamp(C0[1] - o.incl, -88, 88)], f = GC.fitProj({kind: 'ortho', lon: c1[0], lat: c1[1], rot: S.v.r}, [-180, -90, 180, 90], 2 * R, 2 * R, false), dx = X - R, dy = Y - R, pt = l => { if (ecart([l.lon, l.lat], c1) > 88.5) return null; const p = f.p(l.lon, l.lat); return Number.isFinite(p[0]) ? [p[0] + dx, p[1] + dy] : null; }, dansCiel = (p, m = 0) => p && p[0] > ciel[0] + m && p[0] < ciel[2] - m && p[1] > ciel[1] + m && p[1] < ciel[3] - m;
        const axes = face(c1, S.v.r), uS = espace(soleil[0], soleil[1]), idc = idOf(spec, 'hbc'), cadre = `<clipPath id="${idc}"><rect x="${q(ciel[0])}" y="${q(ciel[1])}" width="${q(cw)}" height="${q(ch)}"/></clipPath>`, coupe = s => (deborde && s ? `<g clip-path="url(#${idc})">${s}</g>` : s), cred = []; let s = deborde ? `<defs>${cadre}</defs>` : '';
        s += pc('ciel-noir', T('Le ciel'), `<path d="${PL.dRect(ciel[0], ciel[1], cw, ch)}" fill="${NOIR}"/>` + (S.v.ms && S.v.ms !== 'uni' ? PL.motif(S, PL.cadreP(ciel[0], ciel[1], cw, ch), S.v.ms, {c: mix(NOIR, BLANC, .26)}) : ''));
        /* les vraies étoiles, derrière la Terre : de petits carrés blancs */
        const et = ETO().v; if (o.etoiles && et?.ra) {
            const jj = utc / 86400000 + 2440587.5, gm = (280.46061837 + 360.98564736629 * (jj - 2451545)) % 360, foc = Math.max(cw, ch) * .78, tas = new Map(), kz = clamp(Math.sqrt(cw * ch) / 560, .72, 1.9), OX = plein ? X : ciel[0] + cw / 2, OY = plein ? Y : ciel[1] + ch / 2; let croix = '';
            for (let i = 0; i < et.ra.length; i++) { const m = et.m[i] / 100; if (m > o.mag) continue; const v = espace(et.ra[i] / 1000 * 15 - gm, et.de[i] / 100), z = -fois(v, axes.n); if (z < .22) continue; const x = OX + fois(v, axes.d) / z * foc, y = OY - fois(v, axes.h) / z * foc; if (!dansCiel([x, y], 5) || Math.hypot(x - X, y - Y) < R + 9 * u + 3) continue; const g = m < 1 ? 6 : m < 2 ? 5 : m < 3 ? 3.8 : m < 4 ? 2.8 : 1.9; if (m < 1.6) { const b = 8 * kz * (m < .6 ? 1.3 : 1); croix += `M${q(x - b)} ${q(y)}H${q(x + b)}M${q(x)} ${q(y - b)}V${q(y + b)}`; } const c = g * kz; tas.set(g, (tas.get(g) || '') + `M${q(x - c / 2)} ${q(y)}h${q(c)}`); }
            if (tas.size) { s += pc('etoiles', T('Les étoiles'), [...tas].sort((a, b) => a[0] - b[0]).map(([g, d]) => `<path d="${d}" fill="none" stroke="${BLANC}" stroke-width="${q(g * kz)}"/>`).join('') + (croix ? `<path d="${croix}" fill="none" stroke="${BLANC}" stroke-width="${q2(1.3 * kz)}"/>` : '')); cred.push({k: 'src', keep: true, text: T('Étoiles : HYG (CC BY-SA 4.0)')}); }
        }
        /* la Terre : son ombre bleue, le jour en clair, la nuit en noir ; entre les deux, des hachures. Ou les vraies images de la NASA */
        const rond = PL.dRond(X, Y, R), photo = o.terre === 'photo', bordT = Math.max(2, S.trait), sh = S.ombre * .9, PALE = PL.fixe('#dce8ff'), kn = Math.sin(-.9 * RAD), kn2 = Math.sin(-10 * RAD);
        if (sh > 0) s += coupe(pc('globe:ombre', T('L’ombre de la Terre'), `<path d="${PL.dRond(X + S.dx * sh, Y + S.dy * sh, R + bordT * .8)}" fill="${S.shade}"/>`));
        if (photo) {
            const kf = film ? .36 : 1, Bx = [Math.max(ciel[0], X - R), Math.max(ciel[1], Y - R), Math.min(ciel[2], X + R), Math.min(ciel[3], Y + R)], bw = Math.max(4, Bx[2] - Bx[0]), bh = Math.max(4, Bx[3] - Bx[1]), pw = Math.round(bw * kf) | 1, ph = Math.round(bh * kf) | 1, brut = (x, y) => { const p = f.inv(x / kf + Bx[0] - dx, y / kf + Bx[1] - dy); return p[0] === p[0] ? [pas180(p[0]), p[1]] : [NaN, NaN]; };
            /* l'image source doit être lue en entier dès qu'on voit un pôle ou le 180e méridien : deux des points que E.pose regarde pour choisir sa fenêtre le lui disent */
            let entier = false; for (let i = 0; i <= 20 && !entier; i++) for (let n = 0; n <= 20; n++) { const p = brut(pw * i / 20, ph * n / 20); if (Math.abs(p[0]) > 158 || Math.abs(p[1]) > 78) { entier = true; break; } }
            const pr = {inv: (x, y) => (entier && Math.abs(x - pw / 16) < 1e-9 && Math.abs(y - ph / 16) < 1e-9 ? [-180, -84] : entier && Math.abs(x - pw * 15 / 16) < 1e-9 && Math.abs(y - ph * 15 / 16) < 1e-9 ? [180, 84] : brut(x, y)), p: (lo, la) => { const p = f.p(lo, la); return [(p[0] + dx - Bx[0]) * kf, (p[1] + dy - Bx[1]) * kf]; }}, im = E.pose(spec, 'jour+nuit', pr, pw, ph, {soleil: soleil.map(x => Math.round(x * 100) / 100), lumieres: o.villes ? 1 : 0, force: o.vforce, sol: 1, fond: '#060a14', clair: .04, contraste: 1.04}); if (im.attend) return E.attente(spec, W, S.H, im.quand);
            const P = tours([Array.from({length: 120}, (_, i) => [X + Math.cos(i * 3 * RAD) * R, Y + Math.sin(i * 3 * RAD) * R])], ciel); s += `<defs><clipPath id="${idc}t"><path d="${dTours(P)}"/></clipPath></defs><g clip-path="url(#${idc}t)">${pc('globe', T('La Terre'), `<path d="${rond}" fill="${NOIR}"/><g transform="translate(${q(Bx[0])} ${q(Bx[1])}) scale(${Math.round(bw / pw * 1e5) / 1e5} ${Math.round(bh / ph * 1e5) / 1e5})">${im.svg}</g>`)}</g>`; cred.push({k: 'src', keep: true, text: E.credit('jour+nuit')});
        } else {
            const d = terres(f, dx, dy, clamp(R / 150, .8, 2.6), [ciel[0] - 30, ciel[1] - 30, ciel[2] + 30, ciel[3] + 30]), lwT = Math.max(1, 2 * u * clamp(R / (250 * u), .7, 1.6)), O1 = tours(ombreDe(axes, uS, kn, X, Y, R), ciel), O2 = tours(ombreDe(axes, uS, kn2, X, Y, R), ciel);
            s += coupe(pc('globe', T('La Terre'), `<path d="${rond}" fill="${PALE}"/><path d="${d}" fill="${BLANC}" stroke="${NOIR}" stroke-width="${q2(lwT)}" stroke-linejoin="miter" stroke-miterlimit="2" fill-rule="evenodd"/>`)); if (O1.length) { const id = idc + 'n', n1 = dTours(O1), n2 = dTours(O2), pasH = Math.max(3.2, R * .034);
                s += coupe(pc('nuit:aube', T('Le jour se lève, ou s’en va'), O1.map(P => PL.motif(S, P, 'hachures', {c: NOIR, pas: pasH, lw: pasH * .42})).join('') + `<path d="${n1}" fill="none" stroke="${NOIR}" stroke-width="${q2(lwT)}"/>`));
                if (n2) s += pc('nuit', T('La nuit'), `<path d="${n2}" fill="${NOIR}" fill-rule="evenodd"/>`) + `<defs><clipPath id="${id}"><path d="${n2}" clip-rule="evenodd"/></clipPath></defs><g clip-path="url(#${id})">${pc('nuit:terres', T('Les terres dans la nuit'), `<path d="${d}" fill="${mix(NOIR, '#5b626c', .55)}" stroke="${mix(NOIR, '#a9b0bb', .72)}" stroke-width="${q2(lwT * .6)}" stroke-linejoin="miter" stroke-miterlimit="2" fill-rule="evenodd"/>`)}</g>`; }
            cred.push({k: 'src', keep: true, text: T('Contours : Natural Earth (domaine public)')});
            if (o.villes) { const l = []; for (const v of VIL().v?.villes || []) { const la = Number(v.lat), lo = Number(v.lon); if (fois(espace(lo, la), uS) > kn) continue; const p = pt({lon: lo, lat: la}); if (!dansCiel(p, 2)) continue; const c = (.9 + Math.sqrt(Number(v.stations) || 1) / 7.5) * R / 210 * o.vforce ** .7; if (c > .7 * u ** .5) l.push([...p, Math.min(c, R * .06)]); } if (l.length) s += pc('villes', T('Les villes d’aujourd’hui'), traces(carres(l), JAUNE)); cred.push({k: 'src', keep: true, text: T('Villes d’aujourd’hui : OpenStreetMap (ODbL)')}); }
        }
        s += coupe(pc('globe:tour', T('Le tour de la Terre'), `<path d="${rond}" fill="none" stroke="${NOIR}" stroke-width="${q2(bordT * 2.4)}"/><path d="${rond}" fill="none" stroke="${BLANC}" stroke-width="${q2(bordT)}"/>`));
        /* les nuages : imaginés, seulement du côté du jour */
        if (o.nuages > 0) { const g = D.rnd(spec, 'nuages'), n = Math.max(1, Math.round(o.nuages * 26)), N1 = []; for (let i = 0; i < 400 && N1.length < n; i++) { const a = g() * TAU, r = Math.sqrt(g()) * .92, t = R * (.075 + g() * .06), x = Math.cos(a) * r, y = Math.sin(a) * r, z = Math.sqrt(1 - r * r), p = axes.n.map((v, c) => v * z + axes.d[c] * x + axes.h[c] * y), P = [X + x * R, Y - y * R]; if (fois(p, uS) < .16 || !dansCiel(P, t * 1.1) || N1.some(b => Math.abs(b[0] - P[0]) < (b[2] + t) * 1.1 && Math.abs(b[1] - P[1]) < (b[2] + t) * .7)) continue; N1.push([...P, t]); } if (N1.length) s += pc('nuages', T('Les nuages'), `<path d="${N1.map(b => dNuage(...b)).join('')}" fill="${PL.fixe('#cfd4db')}" stroke="${NOIR}" stroke-width="${q2(Math.max(1, 2 * u))}" stroke-linejoin="miter"/>`); }
        /* les cases de texte */
        const Pl = PL.places(S, 2), prend = (x, y, l, z) => { if (l > 0 && z > 0) Pl.prend(x + l / 2, y + z / 2, l, z); }; let depart = null;
        if (!plein && !debout) { const un = o.textes === 'moment', nb = combien(S, lp, k0, h), plus = Math.max(0, h - placeH(S, lp, k0).slice(0, nb).reduce((a, b) => a + b, 0)), r = ecris(S, 0, 0, lp, k0, (c, i) => i < nb, 0, plus, nb); txt += r.svg; const H1 = placeH(S, lp, k0, plus, nb); prend(0, 0, lp, h); depart = [lp, un ? H1[0] * .72 : H1[0] + H1[1] / 2]; }
        else if (debout) { const nb = plein ? 99 : combien(S, w, k0, h * .62), r = ecris(S, 0, 0, w, k0, plein ? estHaut : (c, i) => i < nb), r2 = plein ? ecris(S, 0, h - bas, w, k0, c => !estHaut(c)) : {svg: ''}; txt += r.svg + r2.svg; prend(0, 0, w, r.h); prend(0, h - bas, w, bas); depart = [null, r.h]; }
        else { const r = ecris(S, e, e, lc, k0, estHaut, S.ombre * .5); txt += r.svg; prend(e, e, lc, r.h); const H1 = placeH(S, lc, k0); depart = [e + lc, e + (o.textes === 'moment' ? H1[0] * .72 : H1[0] + H1[1] / 2)]; const g = c => !estHaut(c), hr = haute(S, lc, k0, g); if (hr) { const r2 = ecris(S, e, h - e - hr, lc, k0, g, S.ombre * .5); if (h - e - hr > e + r.h + 6) { txt += r2.svg; prend(e, h - e - hr, lc, hr); } else restes.push(...cases(S, ce, lc, k0).map(c => c.tout).filter(Boolean)); } }
        /* le lieu, et le trait qui y mène */
        const p = pt(lieu), kr = clamp(Math.sqrt(cw * ch) / 560, .72, 1.9), tc = PL.fixe(o.tc); let signes = ''; if (dansCiel(p, 4)) {
            const r = 7 * kr, lw = Math.max(2, 3 * kr); if (o.trait && !film) { const P = debout ? [[p[0], depart[1]], [p[0], p[1] - r]] : (() => { const sens = p[1] > depart[1] ? -1 : 1; return Math.abs(p[1] - depart[1]) < r * 2 ? [[depart[0], p[1]], [p[0] - r, p[1]]] : [[depart[0], depart[1]], [p[0], depart[1]], [p[0], p[1] + sens * r]]; })(); signes += pc('trait', T('Le trait jusqu’au lieu'), PL.trait(P, {c: NOIR, w: lw * 2.2}) + PL.trait(P, {c: tc, w: lw})); P.slice(1).forEach((b, i) => { for (let t = 0; t <= 12; t++) Pl.prend(lerp(P[i][0], b[0], t / 12), lerp(P[i][1], b[1], t / 12), lw * 2, lw * 2); }); }
            Pl.prend(p[0], p[1], 2 * r, 2 * r); const n = nommer(S, Pl, [{k: 'lieu', x: p[0], y: p[1], r, l: [lieu.nom], s: Math.max(10, 14.5 * kr * clamp(fs / 12, .8, 1.6)), w: 2, fond: tc}])[0];
            signes += pc('lieu', lieu.nom, bulle(`${lieu.nom} : ${T(CIEL[ce.ici][0])}`) + `<path d="${PL.dRond(p[0], p[1], r)}" fill="${tc}" stroke="${BLANC}" stroke-width="${q2(r * .95)}"/><path d="${PL.dRond(p[0], p[1], r)}" fill="${tc}" stroke="${NOIR}" stroke-width="${q2(r * .42)}"/>` + (n ? n.svg : ''));
        }
        /* les autres de la famille, là où ils sont */
        const E1 = o.textes === 'moment' ? [] : ce.autres.map(a => ({a, p: pt(a.g)})).filter(x => dansCiel(x.p, 6)).map(({a, p: P}) => ({k: keyOf(a.n || a.g.nom), x: P[0], y: P[1], r: 5 * kr, l: [a.n || a.g.nom, `${a.g.nom}, ${a.h}`], s: Math.max(9.6, 12.5 * kr * clamp(fs / 12, .8, 1.6)), w: 1})), dejaE = new Set(), E2 = E1.filter(x => !dejaE.has(x.k) && dejaE.add(x.k)); E2.forEach(x => Pl.prend(x.x, x.y, 2 * x.r, 2 * x.r));
        const mis = new Map(nommer(S, Pl, E2).map(x => [x.k, x])); signes += E2.map(x => pc('autre:' + x.k, x.l[0], bulle(x.l.join(' · ')) + `<path d="${PL.dRect(x.x - x.r, x.y - x.r, 2 * x.r, 2 * x.r)}" fill="${BLANC}" stroke="${BLANC}" stroke-width="${q2(x.r * .9)}"/><path d="${PL.dRect(x.x - x.r, x.y - x.r, 2 * x.r, 2 * x.r)}" fill="${BLANC}" stroke="${NOIR}" stroke-width="${q2(x.r * .5)}"/>` + (mis.get(x.k)?.svg || ''))).join('');
        /* ce qui est supposé : toujours écrit sous l'image quand l'app a choisi à la place de l'acte */
        const dur = [], info = []; if (o.heure === 'moi') dur.push(T('Heure choisie : ce n’est pas celle de l’acte.')); else if (lue === null) dur.push(T('L’acte ne donne pas l’heure : l’app a pris midi.')); if (j.flou) dur.push(j.flou === 'jour' ? T('Le jour n’est pas connu : l’app a pris le 15 du mois.') : T('Le jour n’est pas connu : l’app a pris le 1er juillet.')); if (M.suppose) dur.push(M.phrase); else if (M.phrase) info.push(M.phrase);
        if (o.nuages > 0) dur.push(T('Nuages imaginés.')); if (o.villes) dur.push(photo ? T('Lumières des villes : celles de 2016.') : T('Les villes allumées sont celles d’aujourd’hui.')); info.push(photo ? T('Le sol est celui d’aujourd’hui ; la lumière du Soleil est calculée pour cet instant.') : T('En clair, il fait jour ; en noir, il fait nuit ; entre les deux, en hachures, le jour se lève ou s’en va. C’est calculé pour cet instant.')); if (ailleurs.length && o.textes !== 'moment') info.push(T('Dans les autres lieux : l’heure du soleil.'));
        const sup = [...dur, ...(o.textes === '' ? info : [])]; if (restes.length) pied.push({k: 'note', text: restes.join(' ')}); if (sup.length) pied.push({k: 'note', keep: true, text: sup.join(' ')});
        const desc = T('Le globe terrestre tel que le Soleil l’éclairait le {date}, {hour}. {phrase} {sky}', {date: ce.date, hour: ce.heure, phrase, sky: T(CIEL[ce.ici][1])});
        return PL.rendu({...S, cam: {neutre: true}}, {fill: plein ? NOIR : S.paper, motif: 'uni', dessin: s + txt, dessus: signes, desc, foot: [...pied, ...cred]});
    }
    /* ═════════ 🌧 La météo de la famille ═════════ */
    /** les couleurs de la pluie, de la plus légère à la plus forte : [force, couleur] */
    const nuances = (c, L = [.72, .45, .15, -.2, -.5]) => L.map((k, i) => [[.16, .34, .6, .9, 1.3][i], k < 0 ? mix(c, NOIR, -k) : mix(c, BLANC, k)]);
    const PLUIES = {'': [[.16, mix(BRANCHES[1], BLANC, .55)], [.3, BRANCHES[1]], [.46, BRANCHES[3]], [.64, JAUNE], [.84, BRAISE], [1.06, BRANCHES[0]], [1.4, BRANCHES[4]]], bleus: nuances(PL.fixe('#055dff')), roses: nuances(BRANCHES[6])};
    const pluieDe = o => (o.couleurs === 'une' ? nuances(o.teinte) : PLUIES[o.couleurs] || PLUIES['']);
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
    /** une flèche plate, d'un seul tour : [x0, y0] → [x1, y1], épaisse de e */
    const dFleche = (x0, y0, x1, y1, e) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l, t = Math.min(l * .6, e * 2.3), P = (a, b) => [x0 + ux * a - uy * b, y0 + uy * a + ux * b]; return D.poly([P(0, -e / 2), P(l - t, -e / 2), P(l - t, -e * 1.45), P(l, 0), P(l - t, e * 1.45), P(l - t, e / 2), P(0, e / 2)]); };
    function meteo(spec, W, fs) {
        const o = V.vals(spec), S0 = () => PL.scene(spec, W, fs, {ratio: 1.02, mini: .78}), att = manque([COM()]), att2 = fonds(['fr-departements', 'monde-50m']); if (att || att2) return attendre(spec, W, S0().H, Promise.all([att, att2]));
        const L = lieux(spec, rowsOf(spec, 'rows', 6000).map(r => r.place)); if (L.attend) return attendre(spec, W, S0().H, L.attend); const G = parLieu(spec, L), pied = [...notes(L), ...notesBase(spec)], y = anneeMeteo(spec, o, G);
        if (!G.length || y === null) return {...PL.vide(S0(), T('Écris au moins un lieu et une année dans le tableau, ou pars de tes ancêtres.')), foot: pied};
        /* le plateau : le titre noir en haut, la carte, le bulletin en bas, comme le tableau d'un jeu ; s'il est large, les textes sont dans une colonne à gauche et la carte prend toute la hauteur */
        const petit = W < 520, M = temps(G, o, y), texte = o.ton === 'non' ? '' : texteDu(spec, o, M), view = vueDe(o, G), Sm = PL.scene(spec, W, fs, {ratio: 1}), bz0 = taille(Sm, 19, 11, 34), nl = petit ? 5 : 3, zy = taille(Sm, 34, 20, 64), zt = taille(Sm, 13, 9.6, 22); let hb = o.ton === 'non' ? 0 : nl * bz0 * 1.3 + bz0 * 1.1, hBan = o.bandeau ? zy * 1.55 : 0, hEch = o.bandeau && petit ? zt * 1.9 : 0;
        const S = cadree(PL.scene(spec, W, fs, {ratio: 1 / (1 / allure(view, .95, 1.6) + (hBan + hEch + hb) / Sm.w), mini: 1})), {w, h, u} = S, cote = hb > 0 && w > h * 1.45, gx = cote ? Math.round(w * (petit ? .43 : .34)) : 0; if (cote) hb = hBan = hEch = 0; const haut0 = hBan + hEch, y1 = h - hb, hc = y1 - haut0, wc = w - gx, m = Math.min(wc, hc) * .03, pr = carte(spec, view, w, h, {t: m, b: m, x0: gx + m, y0: haut0, l: wc - 2 * m, h: hc}), tol = clamp(2.8 * u, 1.1, 3.6), ids = paysDe(G);
        /* la mer et ses vagues, les pays autour, les pays de la famille */
        const mer = PL.cadreP(gx, haut0, wc, hc); let s = pc('mer', T('La mer'), PL.forme(S, PL.dRect(gx, haut0, wc, hc), {fill: o.merc, lw: 0, motif: S.v.me || 'ondes', pts: mer, mc: S.paper, pas: Math.max(13, 25 * u)}));
        const g0 = dVoisins(pr, w, h, tol * 1.3, ids); if (g0) s += pc('pays', T('Les pays autour'), `<path d="${g0}" fill="${S.soft}" stroke="${S.grey}" stroke-width="${q2(Math.max(.7, S.fin * .5))}" stroke-linejoin="miter" fill-rule="evenodd"/>`); const dT = dPays(pr, w, h, tol, ids); s += pc('terre', T('Les pays de la famille'), aplat(S, dT, {fill: o.terrec, lisere: '', line: S.line, dOmbre: dPays(pr, w, h, tol * 1.8, ids)}));
        if (ids.has('FR') && !pr.large) { const d3 = dLimites('dep', deFrance(), pr, w, h, tol * 1.45); if (d3) s += pc('limites', T('Les limites des départements'), filet(S, d3, S.mid, Math.max(.7, 1.1 * u))); }
        /* la pluie : chaque lieu porte son averse, déchiquetée par le hasard */
        const uk = Math.sqrt(wc * hc) / 740, src = M.pluie.map(x => { const p = pr.p(x.g.lon, x.g.lat); return {...x, x: p[0], y: p[1]}; }).filter(p => p.x > gx - wc * .3 && p.x < w + wc * .3 && p.y > haut0 - hc * .3 && p.y < y1 + hc * .3).slice(0, 90), ech = Math.max(2.6, src[0]?.n || 0) ** .5, ky = clamp(pr.km / uk / .62, .45, 3) ** .55 * o.taille * uk;
        src.forEach(p => { p.a = .34 + .95 * Math.sqrt(p.n) / ech; p.s = (16 + 9.5 * Math.sqrt(p.n)) * ky; const f = D.rnd(spec, 'm:' + p.g.k), inc = f() * Math.PI; p.ci = Math.cos(inc); p.si = Math.sin(inc); p.al = 1.15 + f() * .5; });
        const hz = D.rnd(spec, 'pluie'), g1 = hz() * 40, g2 = hz() * 40, e1 = 34 * ky, e2 = 13 * uk; // un seul hasard pour tout le ciel : calculé une fois par case, et seulement là où il pleut
        const forceEn = (x, yy) => {
            let S1 = 0, max = 0, qui = null, a = null, c = 0, n = 0; for (const p of src) {
                const dx = x - p.x, dy = yy - p.y, R = p.s * 3.6; if (dx > R || dx < -R || dy > R || dy < -R) continue; if (a === null) { a = (D.onde(5, x / e1 + g1, yy / e1 + g2, 2) - .5) * 1.9; c = (D.onde(5, x / e1 + g2 + 19, yy / e1 + g1 + 7, 2) - .5) * 1.9; n = .2 + 1.5 * D.onde(3, x / e2 + g1, yy / e2 + g2, 3); }
                const ex = (dx * p.ci + dy * p.si) / (p.s * p.al) + a, ey = (-dx * p.si + dy * p.ci) / (p.s / p.al) + c, r2 = ex * ex + ey * ey; if (r2 > 7) continue; const v = p.a * Math.exp(-r2 * .6) * n; S1 += v * v; if (v > max) { max = v; qui = p; }
            } return [Math.sqrt(S1), qui];
        };
        const pal = pluieDe(o), cases = new Map(), range = (k, n, v) => { const c = cases.get(k) || cases.set(k, new Map()).get(k), l = c.get(n); if (l) l.push(v); else c.set(n, [v]); }; if (src.length) {
            if (o.points) { // de gros carrés, comme sur un vrai radar
                const c = Math.max(6.6, Math.round(13.6 * uk * 2) / 2), nx = Math.ceil(wc / c), ny = Math.ceil(hc / c), x0 = gx + (wc - nx * c) / 2; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + .5) * c, yy = haut0 + (j + .5) * c, [v, p] = forceEn(x, yy); let n = -1; while (n < pal.length - 1 && v >= pal[n + 1][0]) n++; if (n >= 0 && p) range(p.g.k, n, [x, yy, c * .84]); }
                s += src.filter(p => cases.has(p.g.k)).slice().reverse().map(p => pc('averse:' + p.g.k, p.g.nom, bulle(resume(p.g, false)) + [...cases.get(p.g.k)].sort((a, z) => a[0] - z[0]).map(([z, l]) => traces(carres(l), pal[z][1])).join(''))).join('');
            } else { // sans les gros carrés : des nappes cernées, de la plus légère à la plus forte ; chacune va au lieu où il pleut le plus dedans
                const g = D.champ((x, yy) => (yy < haut0 - 40 || yy > y1 + 40 || x < gx - 40 ? 0 : forceEn(x, yy)[0]), w, h, Math.max(5, 8.5 * uk)); let avant = [];
                pal.forEach(([z], n) => {
                    const l = D.courbes(g, z, {min: 4}), sens = l.length ? Math.sign(D.aire(l[0])) : 1, N = []; l.forEach(r => { if (Math.sign(D.aire(r)) === sens) N.push({r: [r]}); else N.filter(x => D.dedans(x.r[0], r[0][0], r[0][1])).pop()?.r.push(r); });
                    N.forEach(x => { const [px, py] = x.r[0][0]; x.qui = src.find(p => D.dedans(x.r[0], p.x, p.y)) || avant.filter(v => D.dedans(v.r[0], px, py)).pop()?.qui || src.slice().sort((a1, b1) => Math.hypot(a1.x - px, a1.y - py) - Math.hypot(b1.x - px, b1.y - py))[0]; range(x.qui.g.k, n, x.r.map(r => D.lisse(D.allege(r, 7 * uk))).join('')); }); avant = N;
                });
                s += src.filter(p => cases.has(p.g.k)).map(p => pc('averse:' + p.g.k, p.g.nom, bulle(resume(p.g, false)) + [...cases.get(p.g.k)].sort((a1, z1) => a1[0] - z1[0]).map(([n, d]) => `<path d="${d.join('')}" fill="${pal[n][1]}" stroke="${NOIR}" stroke-width="${q2(n ? Math.max(.6, .9 * u) : Math.max(1, 2 * u))}" stroke-linejoin="round" fill-rule="evenodd"/>`).join(''))).join('');
            }
        }
        if (dT) s += pc('terre:tour', T('Le tour des pays'), filet(S, dT, S.line, S.trait * .8));
        /* anticyclone et dépression : du décor, posé d'après la pluie */
        const marge = Math.max(8, 14 * u), boite = [gx + marge, haut0 + marge, w - marge, y1 - marge], Pl = PL.places(S, 2), pris = [], prend = (x, yy, l, z) => { pris.push([x - l / 2, yy - z / 2, l, z]); Pl.prend(x, yy, l, z); }, libreC = {x: (boite[0] + boite[2]) / 2, y: (boite[1] + boite[3]) / 2}; let cx = 0, cy = 0, cs = 0; src.forEach(p => { cx += p.x * p.n; cy += p.y * p.n; cs += p.n; }); if (haut0) Pl.prend(w / 2, haut0 / 2, w, haut0); if (gx) Pl.prend(gx / 2, h / 2, gx, h); if (hb) Pl.prend(w / 2, y1 + hb / 2, w, hb); let jetons = '';
        if (o.decor) {
            const g = cs ? [cx / cs, cy / cs] : [libreC.x, libreC.y], f = D.rnd(spec, 'ciel:' + y), coins = [[.12, .2], [.9, .2], [.1, .84], [.9, .62], [.5, .07]].map(([a, c]) => [lerp(boite[0], boite[2], a), lerp(boite[1], boite[3], c)]), loin = coins.map((c, i) => [Math.hypot(c[0] - g[0], c[1] - g[1]) + f() * wc * .12, i]).sort((a, c) => c[0] - a[0]);
            const AN = coins[loin[0][1]], DE = coins.filter(c => c !== AN).map((c, i) => [Math.hypot(c[0] - g[0], c[1] - g[1]) + f() * wc * .08 + i * .001 + (src.some(p => Math.hypot(p.x - c[0], p.y - c[1]) < wc * .09) ? w : 0), c]).sort((a, c) => a[0] - c[0])[0][1], RA = wc * .3, RD = wc * .2, pente = f() * TAU;
            const P = D.champ((x, yy) => 1.25 * Math.exp(-((x - AN[0]) ** 2 + (yy - AN[1]) ** 2) / (RA * RA)) - 1.35 * Math.exp(-((x - DE[0]) ** 2 + (yy - DE[1]) ** 2) / (RD * RD)) + .22 * (((x - gx) / wc - .5) * Math.cos(pente) + (yy / h - .5) * Math.sin(pente)) + .3 * (D.onde(8, x / (wc * .3) + 3, yy / (wc * .3) + 7, 2) - .5), w, h, Math.max(9, 16 * uk));
            let d = ''; [-1.05, -.7, -.4, -.12, .12, .4, .72, 1].forEach(n => { D.courbes(P, n, {min: 6}).forEach(r => { let run = []; const fin = () => { if (run.length > 3) d += D.lisse(D.allege(run, 20 * uk), false); run = []; }; r.concat([r[0]]).forEach(p => { if (p[0] > gx + 1 && p[0] < w - 1 && p[1] > haut0 + 1 && p[1] < y1 - 1) run.push(p); else fin(); }); fin(); }); });
            const z = taille(S, 21, 12.5, 38), c = z * 1.5; s += pc('isobare', T('Anticyclone et dépression'), `<path d="${d}" fill="none" stroke="${S.grey}" stroke-width="${q2(Math.max(.8, 1.3 * u))}"/>`); jetons += [['A', AN, BRANCHES[0], T('Anticyclone')], ['D', DE, PL.fixe('#055dff'), T('Dépression')]].map(([l, p, k, n]) => { prend(p[0], p[1], c + 4, c + 4); return pc('isobare:' + l, n, bulle(n) + PL.bloc(S, p[0] - c / 2, p[1] - c / 2, c, c, {fill: k, lw: S.fin * 1.3, sh: S.ombre * .35}) + PL.texte(S, p[0], p[1] + z * .04, l, {s: z, c: BLANC})); }).join('');
        }
        /* le vent : trois flèches, du centre de la famille d'avant vers celui de maintenant */
        if (M.vent) {
            const A1 = pr.p(M.vent.de[0], M.vent.de[1]), B1 = pr.p(M.vent.a[0], M.vent.a[1]), dx = B1[0] - A1[0], dy = B1[1] - A1[1], l0 = Math.hypot(dx, dy) || 1, ux = dx / l0, uy = dy / l0, l = clamp(l0, wc * .11, wc * .24), g = Math.max(cote ? 9 : 12, wc * .026), m0 = [(A1[0] + B1[0]) / 2, (A1[1] + B1[1]) / 2], ep = Math.max(3, 5.2 * u);
            let mx = m0[0], my = m0[1], top = Infinity; for (let r = 0; r <= 6; r++) for (let i = 0; i < (r ? 12 : 1); i++) { const x = m0[0] + Math.cos(i * 30 * RAD) * r * wc * .06, yy = m0[1] + Math.sin(i * 30 * RAD) * r * wc * .06; let v = r * .07; for (let e = -2; e <= 2; e++) for (let k = -1; k <= 1; k++) { const px = x + ux * l * e / 4 - uy * g * k, py = yy + uy * l * e / 4 + ux * g * k; v += px < boite[0] + 6 || px > boite[2] - 6 || py < boite[1] + 6 || py > boite[3] - 6 ? 9 : forceEn(px, py)[0] * .5; if (pris.some(b => px > b[0] - ep * 2 && px < b[0] + b[2] + ep * 2 && py > b[1] - ep * 2 && py < b[1] + b[3] + ep * 2)) v += 1; } if (v < top - 1e-6) { top = v; mx = x; my = yy; } }
            const fl = [-1, 0, 1].map(i => { const k = i ? .72 : 1, ox = mx - uy * g * i, oy = my + ux * g * i, x0 = ox - ux * l / 2 * k, ya = oy - uy * l / 2 * k, x2 = ox + ux * l / 2 * k, yb = oy + uy * l / 2 * k; for (let e = 0; e <= 8; e++) prend(lerp(x0, x2, e / 8), lerp(ya, yb, e / 8), ep * 2.6, ep * 2.6); return dFleche(x0, ya, x2, yb, ep); }).join('');
            jetons += pc('vent', T('Le vent'), bulle(T('Le vent : la famille va vers {dir}, d’environ {km} km.', {dir: T(CAPS[Math.round(M.vent.cap / 45) % 8]), km: nf(rondKm(M.vent.km))})) + `<path d="${fl}" fill="${NOIR}" stroke="${BLANC}" stroke-width="${q2(ep * .9)}" stroke-linejoin="miter"/><path d="${fl}" fill="${NOIR}"/>`);
        }
        /* le soleil : un rond jaune et huit rayons, à côté du lieu, sans couvrir le point d'un autre */
        const dans = p => p[0] > boite[0] && p[0] < boite[2] && p[1] > boite[1] && p[1] < boite[3], E1 = [], rs = Math.max(6.4, 11 * uk), rp = Math.max(2.4, 3.4 * uk); let ns = 0;
        const ajoute = (g, p, n) => { const e = E1.find(x => x.k === g.k); if (e) { e.w = Math.max(e.w, n); return; } E1.push({k: g.k, x: p[0], y: p[1], r: rp, l: [g.nom], s: taille(S, 15, 9.8, 26), w: n}); };
        src.slice(0, petit ? 6 : 10).forEach(p => { if (dans([p.x, p.y])) ajoute(p.g, [p.x, p.y], 1 + p.n); });
        M.soleil.slice(0, 14).forEach(x => { if (ns >= (petit ? 3 : 5)) return; const p0 = pr.p(x.g.lon, x.g.lat), k = rs * 1.6; if (!dans(p0)) return; const p = [-45, -135, 45, 135, -90, 0, 180, 90].map((a, i) => { const c = [p0[0] + Math.cos(a * RAD) * rs * 2.4, p0[1] + Math.sin(a * RAD) * rs * 2.4]; return [...c, !dans(c) || pris.some(b => c[0] + k > b[0] && c[0] - k < b[0] + b[2] && c[1] + k > b[1] && c[1] - k < b[1] + b[3]) ? 99 : i * .1 + E1.filter(e => e.k !== x.g.k && Math.hypot(e.x - c[0], e.y - c[1]) < k + rp).length]; }).sort((a, b) => a[2] - b[2])[0]; if (p[2] >= 99) return; ns++; let r8 = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r8 += `M${q(p[0] + Math.cos(a) * rs * 1.2)} ${q(p[1] + Math.sin(a) * rs * 1.2)}L${q(p[0] + Math.cos(a) * rs * 1.6)} ${q(p[1] + Math.sin(a) * rs * 1.6)}`; }
            const lw = Math.max(1.2, S.fin); jetons += pc('soleil:' + x.g.k, x.g.nom, bulle(o.soleil === 'sec' ? T('{place} : il ne se passe rien, plein soleil.', {place: x.g.nom}) : `${x.g.nom} : ${o.soleil in MOTS ? compte(o.soleil, x.n) : nf(x.n)}`) + `<path d="${PL.dRond(p[0], p[1], rs * 1.25)}" fill="${BLANC}"/><path d="${r8}" fill="none" stroke="${BLANC}" stroke-width="${q2(lw * 3.6)}"/><path d="${r8}" fill="none" stroke="${NOIR}" stroke-width="${q2(lw * 1.4)}"/><path d="${PL.dRond(p[0], p[1], rs * .92)}" fill="${JAUNE}" stroke="${NOIR}" stroke-width="${q2(lw)}"/>`); prend(p[0], p[1], rs * 3.2, rs * 3.2); ajoute(x.g, p0, .5); });
        if (o.noms) { E1.forEach(e => Pl.prend(e.x, e.y, 2 * rp, 2 * rp)); jetons += nommer(S, Pl, E1).map(e => pc('nom:' + e.k, e.l[0], `<path d="${PL.dRect(e.x - rp, e.y - rp, 2 * rp, 2 * rp)}" fill="${NOIR}" stroke="${BLANC}" stroke-width="${q2(Math.max(1, rp * .5))}"/>` + e.svg)).join(''); }
        /* l'année, ce qui tombe, l'échelle, le bulletin : leur place ne bouge pas pendant le film */
        let cadre = ''; const ty = an4(y), sous = o.fen > 1 ? T('{what}, de {a} à {b}', {what: T(NOMS_T[o.tombe][0]), a: an4(M.a), b: ty}) : T(NOMS_T[o.tombe][0]), x1 = marge * 1.1, tx = [T('peu'), T('beaucoup')], w1 = PL.larg(tx[0], zt, 700), w2 = PL.larg(tx[1], zt, 700);
        const echelle = (xe, ye, c, cl, avant = '') => pc('echelle', T('L’échelle de la pluie'), avant + PL.texte(S, xe - zt * .5, ye, tx[0], {s: zt, a: 'end', c: cl, w: 700}) + pal.map(([, k], i) => `<path d="${PL.dRect(xe + i * c, ye - c / 2, c, c)}" fill="${k}" stroke="${cl}" stroke-width="${q2(Math.max(1, S.fin * .8))}"/>`).join('') + PL.texte(S, xe + pal.length * c + zt * .5, ye, tx[1], {s: zt, a: 'start', c: cl, w: 700}));
        /** le bulletin dans sa case ; un texte trop long rapetisse, puis est coupé (entier au survol, et lu en entier par la voix) */
        const ecrit = (x, yb, l, hh, z0, centre) => { const lx = l - marge * 2.4; let z = z0, L1 = lignes(texte, lx / 1.06, z, 99); while (L1.length * z * 1.3 > hh - z * .7 && z > 9.3) { z = Math.max(9.3, z * .95); L1 = lignes(texte, lx / 1.06, z, 99); } const max = Math.max(1, Math.floor((hh - z * .5) / (z * 1.3))); if (L1.length > max) L1 = [...L1.slice(0, max - 1), PL.coupe(L1.slice(max - 1).join(' '), lx, z)];
            const y0 = centre ? yb + hh / 2 - (L1.length - 1) / 2 * z * 1.3 : yb + z * 1.25; return pc('bulletin', T('Le bulletin'), bulle(texte) + PL.bloc(S, x, yb, l, hh, {fill: S.fiche, lw: S.trait}) + L1.map((t, i) => PL.texte(S, x + marge * 1.2, y0 + i * z * 1.3 + z * .04, t, {s: z, a: 'start', w: 700})).join('')); };
        if (cote) { // la colonne
            let yy = 0; if (o.bandeau) { const zz = clamp(Math.min(gx * .2, h * .12), 18, zy * 1.6), h1 = zz * 1.5, lx = gx - 2 * x1, zs = clamp(lx / 1.05 / Math.max(1, PL.larg(sous, 1, 700)), 9.3, taille(S, 20, 11, 30)), L1 = lignes(sous, lx / 1.04, zs, 3), h2 = L1.length * zs * 1.25 + zs * .7, c = Math.min(zt * 1.7, (lx - w1 - w2 - zt) / pal.length), h3 = Math.max(zt * 1.75, c * 1.5);
                cadre += pc('bandeau', T('L’année et ce qui tombe'), `<path d="${PL.dRect(0, 0, gx, h1)}" fill="${S.ink}"/>` + PL.texte(S, x1, h1 * .53, ty, {s: zz, a: 'start', c: S.paper}) + PL.bloc(S, 0, h1, gx, h2, {fill: S.fiche, lw: S.fin}) + L1.map((t, i) => PL.texte(S, x1, h1 + h2 / 2 + (i - (L1.length - 1) / 2) * zs * 1.25, t, {s: zs, a: 'start', w: 700})).join('')) + echelle(x1 + w1 + zt * .5, h1 + h2 + h3 / 2, c, S.ink, PL.bloc(S, 0, h1 + h2, gx, h3, {fill: S.fiche, lw: S.fin})); yy = h1 + h2 + h3; }
            cadre += ecrit(0, yy, gx, h - yy, bz0 * 1.4) + pc('bandeau:trait', T('Le trait du bandeau'), PL.trait([[gx, 0], [gx, h]], {c: S.line, w: S.trait}));
        } else if (o.bandeau) { // le bandeau : à droite (dessous sur un téléphone), l'échelle
            const ly = PL.larg('0000', zy), c = petit ? zt * .95 : zt * 1.25, le = pal.length * c, xe = petit ? x1 + w1 + zt * .7 : w - x1 - w2 - zt * .7 - le, dispo = (petit ? w - x1 : xe - w1 - zt * 2) - (x1 + ly + zy * .5), zs = clamp(dispo / Math.max(1, PL.larg(sous, 1, 700)), 9.3, taille(S, 17, 11.5, 30));
            cadre += pc('bandeau', T('L’année et ce qui tombe'), `<path d="${PL.dRect(0, 0, w, hBan)}" fill="${S.ink}"/>` + PL.texte(S, x1, hBan * .53, ty, {s: zy, a: 'start', c: S.paper}) + PL.texte(S, x1 + ly + zy * .5, hBan * .53, sous, {s: zs, a: 'start', c: S.paper, w: 700}));
            cadre += echelle(xe, petit ? hBan + hEch / 2 : hBan / 2, c, petit ? S.ink : S.paper, petit ? PL.bloc(S, 0, hBan, w, hEch, {fill: S.fiche, lw: S.fin}) : '') + pc('bandeau:trait', T('Le trait du bandeau'), PL.trait([[0, haut0], [w, haut0]], {c: S.line, w: S.trait}));
        }
        if (hb) cadre += ecrit(0, y1, w, hb, bz0, true);
        pied.unshift({k: 'note', keep: true, text: T('C’est une image : il n’a pas plu ce jour-là.')}); if (!M.pluie.length && !texte) pied.push({k: 'note', text: T('Rien ne tombe cette année-là : change l’année, ou « Années comptées ensemble ».')}); pied.push({k: 'src', keep: true, text: CONTOURS()});
        const desc = T('La météo de la famille en {year}. {text}', {year: an4(y), text: texte || bulletin(M, o, '')});
        return PL.rendu(S, {dessin: s + jetons, dessus: cadre, desc, foot: pied});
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
    ext.vuHautB = {population, habitants, habitantsDe, habAn, trouve, lieux, heureDe, jourDe, moment, haut, etat, reste, anneeDe, parLieu, temps, bulletin, compte, heureMots, dateMots, teinteAn, zoneChoisie, aLieu, deNom, espace, face, ombreDe,
        /** la grille de la France dans une image de w × h : la case de chaque commune, et la liste des cases */ cases: (w, h, pas) => grille(population(), carte({kind: 'vhsiecles', o: {}}, CADRES.france, w, h, {t: 0, b: 0, x0: 0, y0: 0, l: w, h}), w, h, pas, {}),
        pret: () => Promise.all([COM().p, POP().p, VIL().p, ETO().p, donnee('tz-europe-amerique.json').p, ...['fr-departements', 'fr-regions', 'monde-50m'].map(id => GC.load(id))]), tz: () => donnee('tz-europe-amerique.json').v};
})();
