/* LCNDA — 🖌 Carte à dessiner : COULEURS ET NOMS « comme les pros » (maquette validée : docs/design/cartes-separees-qgis.html, 20 à 25).
 *  Le dessin (pur, sans fenêtre) et le panneau du calque. Se branche sur heritage-carte-libre.js par addHook : styler, layer, label, panel.
 *  · 20 🎨 classes : seuils naturels (jenks de heritage-diagram-cartes.js), écart-type, limites déplacées à la main sur l'histogramme
 *       (style.breaks), densité de points (style.dots), deux variables (style.bi), hachures (patternsFor de heritage-diagram-cartes.js) ;
 *  · 21 🎚️ style piloté par les données : style.dd = {rotate, opacity, width, stroke, color, size, font, labelSize} → {by: colonne ou formule, lo, hi}
 *       (lo et hi : la plus petite et la plus grande valeur donnent ces deux réglages ; vides : la valeur sert telle quelle) ; style.arrow ;
 *  · 22 🏷️ noms placés à la main : style.labelPos = {clé du nom: [lon, lat]}, ligne de rappel, masque, noms courbes qui s'évitent ;
 *  · 23 ✨ effets empilables style.fx = [{k, color, size, op, dx, dy}], formes inversées style.invert, faux relief style.tall ;
 *  · 25 📊 barres, courbes, étoiles par lieu : style.chart = {on, kind, fields, size, time, step}.
 *  Tout est écrit dans le SVG de la carte : PNG, SVG, PDF, page web et vignettes les montrent sans rien de plus.
 *  Formules : carteLibreSig.compile (jamais d'eval). Hasard des points : à graine, donc toujours le même dessin.
 *  API : window.LCNDA_EXT.carteStyles = {classesOf, stats, histogram, bivariate, BIV, dotsOf, fxFilter, fieldsOf, featKey, ddValue, install}
 *  Fenêtres (copier un style, QML, SLD, groupes, thèmes) : heritage-carte-styles-qgis.js. Textes : assets/i18n/src/carte-styles-sorties.tsv.
 *  Essai : tests/test-carte-styles-sorties.js. Styles : assets/css/carte-styles-sorties.css.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const C = () => ext.carteLibre, S = () => ext.carteLibreSig, G = () => ext.diagramCartes, A = () => root.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && typeof v !== 'boolean' && Number.isFinite(+v) ? +v : d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, num(v, a)));
    const f1 = v => Math.round(v * 10) / 10, f2 = v => Math.round(v * 100) / 100;
    const hex = (c, d = '#d7301f') => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : d);
    const NF = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 2}), fr = v => NF.format(Number(v)); // un seul outil pour tous : des milliers de petits graphiques écrivent des centaines de milliers de nombres
    const PAL = ['#1d6fb8', '#e8590c', '#2a9d8f', '#d7301f', '#7b4bb7', '#f2a900', '#d8468b', '#0f766e', '#8a5a2b', '#6b6b6b'];
    /** le plus grand d'une liste (au moins m) : une boucle, parce que Math.max(...liste) échoue au-delà d'environ 60 000 valeurs */
    const maxOf = (a, m = 1e-9) => { for (const v of a) if (v > m) m = v; return m; };
    const isPoly = f => /Polygon$/.test(f?.geometry?.type || ''), isPoint = f => f?.geometry?.type === 'Point';

    /* ═════════ Colonnes et valeurs ═════════ */
    const HIDE = /^(_zone|_n|_dateText|_country|person_id|place_id|ids|living|private|hidden)$/;
    /** les colonnes d'un calque : [{key, label, number}] (celles déclarées, puis celles vues dans les données) */
    function fieldsOf(L, fc) {
        const out = new Map(); (Array.isArray(L?.meta?.fields) ? L.meta.fields : []).forEach(f => out.set(f.key, {key: f.key, label: f.label || f.key, number: f.type !== 'text' && f.type !== 'date'}));
        const seen = new Map(); for (const f of fc?.features || []) { const p = f.properties || {}; for (const k of Object.keys(p)) { let e = seen.get(k); if (e === undefined) seen.set(k, e = HIDE.test(k) ? null : {n: 0, number: true}); const v = p[k]; if (!e || v == null || v === '' || typeof v === 'object') continue; e.n = 1; if (e.number && typeof v !== 'number' && !(typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v))) e.number = false; } }
        seen.forEach((e, k) => { if (e?.n && !out.has(k)) out.set(k, {key: k, label: k === '_year' ? T('Année') : k, number: e.number}); });
        return [...out.values()];
    }
    const labelOf = (L, k) => (Array.isArray(L?.meta?.fields) ? L.meta.fields : []).find(f => f.key === k)?.label || (k === '_year' ? T('Année') : k);
    const numOf = (f, k) => { const v = f?.properties?.[k]; return v == null || v === '' || typeof v === 'boolean' ? NaN : Number(typeof v === 'string' ? v.replace(',', '.') : v); };
    const valuesOf = (feats, k) => feats.map(f => numOf(f, k)).filter(Number.isFinite);
    /** la clé d'une entité, la même d'un dessin à l'autre : sa ligne du tableur (rid), son identifiant, sinon son nom et sa place */
    function featKey(f) {
        const p = f?.properties || {}, id = f?.rid ?? p.id ?? p.code ?? f?.id; if (id != null && id !== '') return String(id).slice(0, 80);
        const g = f?.geometry?.coordinates; let c = g; while (Array.isArray(c) && Array.isArray(c[0])) c = c[0];
        return `${String(p.name || p.label || '').slice(0, 60)}@${(c || []).slice(0, 2).map(x => Number(x).toFixed(4)).join(',')}`;
    }
    const seedOf = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
    const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

    /* ═════════ 20 — les classes ═════════ */
    function stats(vals) { const v = vals.filter(Number.isFinite).sort((a, b) => a - b), n = v.length; if (!n) return {n: 0, min: NaN, max: NaN, mean: NaN, sd: NaN, median: NaN}; const mean = v.reduce((a, b) => a + b, 0) / n; return {n, min: v[0], max: v[n - 1], mean, sd: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / n), median: n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2}; }
    const round3 = v => Number(Number(v).toPrecision(6));
    /** les bornes hautes des classes (la dernière = la plus grande valeur) pour « jenks » et « ecart » ; null pour les méthodes d'avant */
    function classesOf(vals, n, method) {
        if (method !== 'jenks' && method !== 'ecart') return null;
        const s = vals.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return []; const st = stats(s); if (st.min === st.max) return [st.max];
        if (method === 'jenks') { const starts = G()?.jenks?.(s, n) || []; if (!starts.length) return null; // début de chaque classe après la 1re → la plus grande valeur juste avant
            const out = starts.map(b => { let lo = s[0]; for (const v of s) { if (v < b) lo = v; else break; } return lo; }); return [...new Set([...out, st.max])]; }
        const step = n > 6 ? .5 : 1, out = []; for (let i = 1; i < n; i++) { const b = round3(st.mean + (i - n / 2) * step * st.sd); if (b >= st.min && b < st.max) out.push(b); }
        return [...out, st.max];
    }
    function histogram(vals, bins = 24) { const st = stats(vals), out = new Array(bins).fill(0); if (!st.n) return {...st, bins: out}; const w = (st.max - st.min) || 1; vals.forEach(v => { if (Number.isFinite(v)) out[Math.min(bins - 1, Math.floor((v - st.min) / w * bins))]++; }); return {...st, bins: out}; }
    /** deux variables à la fois : 3 × 3 couleurs (a : bas → haut, b : gauche → droite) */
    const BIV = {roseturquoise: [['#e8e8e8', '#ace4e4', '#5ac8c8'], ['#dfb0d6', '#a5add3', '#5698b9'], ['#be64ac', '#8c62aa', '#3b4994']], orangebleu: [['#e8e6f2', '#a0c1dd', '#4793bf'], ['#f0c3a0', '#a9a6a0', '#4f7f94'], ['#e07b3c', '#9c6440', '#3f4a50']]};
    function tertiles(v) { const s = v.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return [0, 0]; return [s[Math.floor(s.length / 3)], s[Math.floor(s.length * 2 / 3)]]; }
    function bivariate(feats, a, b, pal = 'roseturquoise') {
        const ta = tertiles(valuesOf(feats, a)), tb = tertiles(valuesOf(feats, b)), P = BIV[pal] || BIV.roseturquoise, cl = (v, t) => (v < t[0] ? 0 : v < t[1] ? 1 : 2);
        return {ta, tb, pal: P, classOf: f => { const x = numOf(f, a), y = numOf(f, b); return Number.isFinite(x) && Number.isFinite(y) ? [cl(x, ta), cl(y, tb)] : null; }};
    }
    /** densité de points : « 1 point = N » (N calculé si vide, et agrandi au-delà de max points) */
    const DOT_MAX = 12000;
    function dotsOf(feats, field, per = 0, max = DOT_MAX) {
        const zs = feats.filter(f => isPoly(f) && numOf(f, field) > 0), tot = zs.reduce((s, f) => s + numOf(f, field), 0); if (!tot) return {per: 1, zones: []};
        const nice = x => { const p = 10 ** Math.floor(Math.log10(x)), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
        let N = num(per, 0) > 0 ? num(per, 0) : Math.max(1, nice(tot / 1500)); if (tot / N > max) N = nice(tot / max);
        return {per: N, zones: zs.map(f => ({f, n: Math.round(numOf(f, field) / N)}))};
    }

    /* ═════════ 21 — le style piloté par les données ═════════ */
    const DD = [['rotate', 'Rotation (degrés, 0 = le nord)', [0, 360]], ['opacity', 'Opacité (0 à 1)', [.15, .95]], ['width', 'Épaisseur', [.5, 8]], ['stroke', 'Couleur du contour', null], ['color', 'Couleur de remplissage', null], ['size', 'Taille des points', [2, 14]], ['font', 'Police des noms', null], ['labelSize', 'Taille des noms', [8, 22]]];
    const COLOR_WORDS = {rouge: '#d7301f', bleu: '#1d6fb8', vert: '#2a9d8f', jaune: '#f2a900', orange: '#e8590c', violet: '#7b4bb7', rose: '#d8468b', noir: '#111111', blanc: '#ffffff', gris: '#6b6b6b', brun: '#8a5a2b', marron: '#8a5a2b'};
    const colorOf = v => { const s = String(v ?? '').trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(s)) return s; if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map(c => c + c).join(''); return COLOR_WORDS[s] || null; };
    /** la valeur d'une entité pour un réglage : « by » est une colonne (son nom exact) ou une formule */
    function ddValue(d, f, i) {
        const by = String(d?.by || '').trim(); if (!by) return null; const p = f?.properties || {};
        if (Object.prototype.hasOwnProperty.call(p, by)) return p[by];
        try { return S()?.compile(by).value(f, i) ?? null; } catch (_) { return null; }
    }
    const ddCheck = by => { const s = String(by || '').trim(); if (!s) return ''; try { S()?.compile(s); return ''; } catch (e) { return e.message || String(e); } };
    function ddMaker(L, feats) {
        const dd = L.style?.dd; if (!dd || typeof dd !== 'object') return null; const out = {}, rank = new Map(feats.map((f, i) => [f, i]));
        DD.forEach(([k, , range]) => {
            const d = dd[k]; if (!d?.by) return; const mem = new Map(), raw = f => { if (!mem.has(f)) mem.set(f, ddValue(d, f, rank.get(f) ?? 0)); return mem.get(f); };
            if (!range) { if (k === 'font') { out.font = f => { const v = raw(f); return v == null || v === '' ? null : String(v).slice(0, 60); }; return; }
                const cats = new Map(); feats.forEach(f => { const v = raw(f); if (v != null && v !== '' && !colorOf(v)) cats.set(String(v), 0); }); [...cats.keys()].forEach((v, i) => cats.set(v, PAL[i % PAL.length]));
                out[k] = f => { const v = raw(f); return v == null || v === '' ? null : colorOf(v) || cats.get(String(v)) || null; }; out[k].cats = cats; return; }
            const val = f => { const v = raw(f); return typeof v === 'number' ? v : v == null || v === '' ? NaN : Number(String(v).replace(',', '.')); };
            const lo = num(d.lo, NaN), hi = num(d.hi, NaN);
            if (Number.isFinite(lo) && Number.isFinite(hi)) { let mn = Infinity, mx = -Infinity; feats.forEach(f => { const v = val(f); if (Number.isFinite(v)) { mn = Math.min(mn, v); mx = Math.max(mx, v); } }); out[k] = f => { const v = val(f); return Number.isFinite(v) ? lo + (mx > mn ? (v - mn) / (mx - mn) : 1) * (hi - lo) : NaN; }; }
            else out[k] = f => { const v = val(f); if (!Number.isFinite(v)) return NaN; return k === 'rotate' ? v % 360 : k === 'opacity' ? clamp(v > 1 ? v / 100 : v, 0, 1) : clamp(v, 0, k === 'labelSize' ? 72 : 60); };
        });
        return Object.keys(out).length ? out : null;
    }

    /* ═════════ Ce qui n'est pas dessiné : toujours dit (légende, bandeau sur la carte, compte rendu des exports) ═════════ */
    const notes = new Map(), CHART_MAX = 600, CHART_TOP = 5000, FIELD_MAX = 12, FX_MAX = 8;
    const note = (L, msg) => { const l = notes.get(L.id) || []; if (!l.includes(msg)) l.push(msg); notes.set(L.id, l); };
    /** une case vide n'est pas un zéro : les lignes sans nombre sont dites */
    const noNumber = (L, feats, k, msg = '{n} élément(s) sans nombre dans « {c} », laissés de côté.') => { const n = k ? feats.filter(f => !Number.isFinite(numOf(f, k))).length : 0; if (n) note(L, T(msg, {n, c: labelOf(L, k)})); };
    /** la même chose en très court dans la légende (elle s'élargit avec ses textes) : c'est elle qui part dans le PNG, le SVG et la page web */
    const cut = (v, n = 40) => { const s = String(v ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }; // un nom trop long dans la légende : la coupe se voit
    const inLegend = (L, c, text, n) => c?.legend?.unshift({kind: 'text', label: '⚠ ' + T(text, {l: cut(L.name || T('Calque'), 18), n})});
    /** les messages des calques visibles, pour la carte qui vient d'être dessinée (puis oubliés) */
    function takeNotes(spec) { const o = (spec?.layers || []).filter(L => L.visible !== false).flatMap(L => (notes.get(L.id) || []).map(m => `${L.name || T('Calque')} : ${m}`)); notes.clear(); return [...new Set(o)]; }

    /* ═════════ Le crochet « styler » : couleurs, hachures, pilotage ═════════ */
    let busy = false, seq = 0;
    function styler(L, feats, ctx) {
        const st = L.style || {}; if (busy || L.type !== 'source') return null;
        const bi = st.bi?.on && st.bi.a && st.bi.b ? st.bi : null, dd = ddMaker(L, feats), dots = st.dots?.on && st.dots.field;
        if (!bi && !dd && !st.hatch && !st.arrow && !dots) return null;
        let base = null; busy = true; try { for (const fn of C()?.hooks?.styler || []) { if (fn === styler) continue; try { base = fn(L, feats, ctx); } catch (_) { base = null; } if (base) break; } } finally { busy = false; }
        const res = {...(base || {}), legend: [...(base?.legend || [])]}, th = ctx?.spec?.theme || {}, uid = `cst${(++seq).toString(36)}${Date.now().toString(36).slice(-4)}`; res.defs = base?.defs || '';
        const many = d => ({kind: 'text', label: T('{n} valeurs différentes : couleurs non listées ici.', {n: d.cats.size})}), lab = k => labelOf(L, k);
        if (bi) { const B = bivariate(feats, bi.a, bi.b, bi.pal); res.fill = f => { const c = B.classOf(f); return c ? B.pal[c[0]][c[1]] : null; };
            let svg = ''; B.pal.forEach((row, a) => row.forEach((c, b) => { svg += `<rect x="${b * 16}" y="${(2 - a) * 16 + 4}" width="16" height="16" fill="${c}"/>`; }));
            svg += `<path d="M54 52V8M50 13L54 7L58 13M2 58H46M41 54L47 58L41 62" fill="none" stroke="${esc(th.ink || '#222')}" stroke-width="1.2"/>`;
            res.legend = [{kind: 'title', label: L.name || T('Deux variables')}, {kind: 'svg', svg, r: 32, label: ''}, {kind: 'text', label: `↑ ${lab(bi.a)}`}, {kind: 'text', label: `→ ${lab(bi.b)}`}]; }
        if (dots) { res.fill = () => null; const D = dotsOf(feats, st.dots.field, st.dots.per); res.legend = [{kind: 'shape', shape: 'rond', color: hex(st.dots.color, th.acc || '#d7301f'), r: 2.4, label: T('1 point = {n} ({c})', {n: fr(D.per), c: lab(st.dots.field)})}]; }
        if (dd) {
            if (dd.color) { const b0 = res.fill; res.fill = f => dd.color(f) || b0?.(f) || null; if (dd.color.cats.size && dd.color.cats.size <= 9) res.legend.push({kind: 'title', label: lab(st.dd.color.by)}, ...[...dd.color.cats].map(([v, c]) => ({kind: 'box', color: c, op: .9, label: cut(v)}))); else if (dd.color.cats.size) res.legend.push({kind: 'title', label: lab(st.dd.color.by)}, many(dd.color)); }
            if (dd.stroke) { res.stroke = dd.stroke; if (dd.stroke.cats.size && dd.stroke.cats.size <= 9 && !dd.color) res.legend.push({kind: 'title', label: lab(st.dd.stroke.by)}, ...[...dd.stroke.cats].map(([v, c]) => ({kind: 'line', color: c, sw: 2, label: cut(v)}))); else if (dd.stroke.cats.size > 9) res.legend.push({kind: 'title', label: lab(st.dd.stroke.by)}, many(dd.stroke)); }
            ['rotate', 'opacity', 'width'].forEach(k => { if (dd[k]) res[k] = dd[k]; }); if (dd.size) { const b0 = res.size; res.size = f => { const v = dd.size(f); return Number.isFinite(v) ? v : b0?.(f); }; }
            if (dd.font || dd.labelSize) res.text = f => { const o = {}, ft = dd.font?.(f), sz = dd.labelSize?.(f); if (ft) o.font = fontKey(ft); if (Number.isFinite(sz)) o.size = clamp(sz, 4, 72); return o; };
            [['width', 'Épaisseur : {c}'], ['size', 'Taille : {c}'], ['opacity', 'Opacité : {c}']].forEach(([k, w]) => { if (dd[k]) res.legend.push({kind: 'text', label: T(w, {c: lab(st.dd[k].by)})}); });
        }
        if (st.arrow) res.marker = () => true;
        if (st.hatch && G()?.patternsFor) { // chaque couleur devient un motif, plus serré quand la valeur est plus grande
            const k = st.valueBy, own = hex(st.fill || '', th.acc || '#d7301f'), col = new Map(feats.filter(isPoly).map(f => [f, res.fill?.(f) || own])), P = G().patternsFor([...col].map(([f, c]) => ({fill: c, v: k ? numOf(f, k) : NaN})), uid);
            if (P) { res.defs += P.defs.replace(/^<defs>|<\/defs>$/g, ''); const u = c => { const id = P.map.get(String(c || '').toLowerCase()); return id ? `url(#${id})` : c; }; res.fill = f => u(col.get(f)); res.legend = res.legend.map(r => (r.kind === 'box' ? {...r, color: u(r.color), op: 1} : r)); if (!res.legend.length && L.name) res.legend.push({kind: 'box', color: u(own), op: 1, label: L.name}); } }
        if (!res.legend.length && L.name && st.legend !== false && feats.length) { const g = feats[0].geometry.type; res.legend.push(/Line/.test(g) ? {kind: 'line', color: st.stroke || th.ink, sw: num(st.strokeWidth, 1.5), label: L.name} : /Point/.test(g) ? {kind: 'shape', shape: st.shape || 'rond', color: st.color || st.stroke || th.ink, r: 4, label: L.name} : {kind: 'fill', color: st.fill || th.land, op: num(st.fillOpacity, .55), label: L.name}); }
        return res;
    }
    const fontKey = v => { const F = root.LCNDA_FONTS, s = String(v).trim(); if (!F?.LIST) return s; const low = s.toLowerCase(), hit = F.LIST.find(x => x[0] === low || String(x[1]).toLowerCase() === low); return hit ? hit[0] : s.replace(/["<>;{}]/g, ''); };

    /* ═════════ Le crochet « layer » : densité, inversion, relief, barres, effets ═════════ */
    const FX = [['halo', 'Halo net'], ['lueur', 'Lueur'], ['ombre', 'Ombre portée'], ['ombreInt', 'Ombre intérieure'], ['lueurInt', 'Lueur intérieure'], ['flou', 'Flou']];
    /** la pile d'effets → un filtre SVG ; chaque effet garde ce que les précédents ont fait */
    function fxFilter(id, list, W, H) {
        let out = '', cur = 'SourceGraphic', n = 0; const under = [], over = [];
        list.forEach(e => {
            const k = 'e' + (++n), sz = clamp(num(e.size, 4), 0, 60), col = hex(e.color, /ombre/.test(e.k) ? '#000000' : '#ffffff'), op = clamp(num(e.op, .8), 0, 1), dx = clamp(num(e.dx, /ombre/.test(e.k) ? 3 : 0), -80, 80), dy = clamp(num(e.dy, /ombre/.test(e.k) ? 3 : 0), -80, 80);
            const paint = (src, to) => `<feFlood flood-color="${col}" flood-opacity="${f2(op)}" result="${k}c"/><feComposite in="${k}c" in2="${src}" operator="in" result="${to}"/>`;
            if (e.k === 'flou') { out += `<feGaussianBlur in="${cur}" stdDeviation="${f2(sz / 2)}" result="${k}"/>`; cur = k; return; }
            if (e.k === 'halo') { out += `<feMorphology in="SourceAlpha" operator="dilate" radius="${f2(sz)}" result="${k}m"/>${paint(k + 'm', k)}`; under.unshift(k); return; }
            if (e.k === 'lueur' || e.k === 'ombre') { out += `<feGaussianBlur in="SourceAlpha" stdDeviation="${f2(sz / 2)}" result="${k}b"/><feOffset in="${k}b" dx="${f1(dx)}" dy="${f1(dy)}" result="${k}o"/>${paint(k + 'o', k)}`; under.unshift(k); return; }
            if (e.k === 'ombreInt' || e.k === 'lueurInt') { out += `<feComponentTransfer in="SourceAlpha" result="${k}i"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer><feGaussianBlur in="${k}i" stdDeviation="${f2(sz / 2)}" result="${k}b"/><feOffset in="${k}b" dx="${f1(dx)}" dy="${f1(dy)}" result="${k}o"/>${paint(k + 'o', k + 'p')}<feComposite in="${k}p" in2="SourceAlpha" operator="in" result="${k}"/>`; over.push(k); }
        });
        return `<filter id="${id}" filterUnits="userSpaceOnUse" x="-20" y="-20" width="${W + 40}" height="${H + 40}" color-interpolation-filters="sRGB">${out}<feMerge>${[...under, cur, ...over].map(x => `<feMergeNode in="${x}"/>`).join('')}</feMerge></filter>`;
    }
    const ringsOf = g => (g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []);
    const ringPx = (r, pr) => r.map(c => pr.p(c[0], c[1]));
    const pathOf = pts => pts.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join('') + 'Z';
    const PATH_RE = /<path d="[^"]*" fill="([^"]*)" fill-opacity="([^"]*)" fill-rule="evenodd" stroke="([^"]*)" stroke-width="([^"]*)"[^>]*>(?:<title>([^<]*)<\/title>)?<\/path>/g;
    const shade = (c, k) => { const h = hex(c, '#cccccc'); return '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join(''); };
    function layer(svg, L, feats, c) {
        const st = L.style || {}, {pr, W, H, th} = c; let out = svg; notes.delete(L.id);
        if (st.dots?.on && st.dots.field && L.type === 'source') out += drawDots(L, feats, c);
        if (st.tall?.on && feats.some(isPoly)) out = drawTall(out, L, feats, c);
        if (st.invert?.on && feats.some(isPoly)) {
            let keep = feats.filter(isPoly); if (String(st.invert.when || '').trim()) { try { const q = S().compile(st.invert.when); keep = keep.filter((f, i) => q.test(f, i)); } catch (_) { note(L, T('« Seulement si » n’est pas compris : toutes les zones sont gardées.')); } }
            const inner = keep.map(f => ringsOf(f.geometry).map(r => pathOf(ringPx(r, pr))).join('')).join('');
            const outline = st.invert.outline === false ? '' : `<path d="${inner}" fill="none" stroke="${esc(st.stroke || th.ink)}" stroke-width="${f1(num(st.strokeWidth, 1))}" stroke-linejoin="round"/>`;
            out = keep.length ? `<g data-cst-invert="${keep.length}"><path d="M-30 -30H${W + 30}V${H + 30}H-30Z${inner}" fill="${hex(st.invert.color, '#111827')}" fill-opacity="${f2(clamp(num(st.invert.op, .6), 0, 1))}" fill-rule="evenodd"/>${outline}</g>` : out;
        }
        if (st.chart?.on) out += drawCharts(L, feats, c);
        const fx = (Array.isArray(st.fx) ? st.fx : []).filter(e => e && e.on !== false && FX.some(x => x[0] === e.k)); if (fx.length > FX_MAX) { fx.length = FX_MAX; note(L, T('{n} effets au plus par calque.', {n: FX_MAX})); }
        if (fx.length && out) { const id = `${c.u}-fx${String(L.id).replace(/[^\w-]/g, '')}`; c.defs.push(fxFilter(id, fx, W, H)); out = `<g filter="url(#${id})">${out}</g>`; }
        return out;
    }
    function drawDots(L, feats, c) {
        const {pr, th} = c; let lost = 0;
        const st = L.style.dots, D = dotsOf(feats, st.field, st.per), col = hex(st.color, th.acc || '#d7301f'), R = clamp(num(st.size, 1.3), .4, 6); let d = '';
        const inG = S()?.inGeom; if (!inG) return '';
        D.zones.forEach(({f, n}) => { const r = rng(seedOf(featKey(f))), b = S().boxOf(f.geometry); let k = 0, tries = 0; while (k < n && tries++ < n * 40 + 200) { const x = b[0] + r() * (b[2] - b[0]), y = b[1] + r() * (b[3] - b[1]); if (!inG([x, y], f.geometry)) continue; const q = pr.p(x, y); d += `M${f1(q[0] - R)} ${f1(q[1])}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0`; k++; } lost += n - k; });
        if (num(st.per, 0) > 0 && D.per > num(st.per, 0)) note(L, T('1 point = {a} donnait trop de points : dessiné à {b}.', {a: fr(num(st.per)), b: fr(D.per)})); if (lost) { note(L, T('{k} point(s) sans place dans leur zone : non dessiné(s).', {k: lost})); inLegend(L, c, '{l} : {n} non dessiné(s)', lost); }
        noNumber(L, feats.filter(isPoly), st.field); const none = D.zones.filter(z => !z.n).length; if (none) note(L, T('{k} zone(s) sans aucun point : leur nombre est trop petit pour « 1 point = {b} ».', {k: none, b: fr(D.per)}));
        return d ? `<path data-cst-dots="${D.zones.reduce((s, z) => s + z.n, 0) - lost}" d="${d}" fill="${col}" fill-opacity=".85"/>` : '';
    }
    /** bâtiments (ou zones) en faux relief : les murs du fond vers l'avant, puis le toit */
    function drawTall(svg, L, feats, {pr}) {
        const t = L.style.tall, polys = feats.filter(isPoly), found = [...svg.matchAll(PATH_RE)].map(m => ({fill: m[1], stroke: m[3], sw: m[4], title: m[5] || ''}));
        const ang = clamp(num(t.angle, 70), 0, 180) * Math.PI / 180, big = clamp(num(t.h, 14), 1, 200), mx = maxOf(polys.map(f => Math.abs(numOf(f, t.field)) || 0)); noNumber(L, polys, t.field, '{n} élément(s) sans nombre dans « {c} » : dessiné(s) à plat.');
        const items = polys.map((f, i) => { const v = t.field ? numOf(f, t.field) : NaN, h = t.field ? (Number.isFinite(v) ? Math.max(1, v / mx * big) : 1) : big, rings = ringsOf(f.geometry).map(r => ringPx(r, pr)), ys = rings[0]?.map(q => q[1]) || [0]; return {s: found.length === polys.length ? found[i] : {fill: L.style.fill || '#d9c7a8', stroke: '#333333', sw: .6, title: ''}, h, rings, y: maxOf(ys, -Infinity)}; }).sort((a, b) => a.y - b.y);
        return `<g data-cst-tall="${items.length}">` + items.map(o => { const dx = Math.cos(ang) * o.h, dy = -Math.sin(ang) * o.h, flat = /^#/.test(o.s.fill) ? o.s.fill : '#d9c7a8', base = hex(t.wall, flat), stroke = o.s.stroke === 'none' ? shade(base, .5) : o.s.stroke; let w = '';
            const walls = []; o.rings.forEach(r => { for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; walls.push({y: (a[1] + b[1]) / 2, k: .55 + .3 * Math.abs((b[0] - a[0]) / l), d: `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}L${f1(b[0] + dx)} ${f1(b[1] + dy)}L${f1(a[0] + dx)} ${f1(a[1] + dy)}Z`}); } });
            walls.sort((a, b) => a.y - b.y).forEach(x => { w += `<path d="${x.d}" fill="${shade(base, x.k)}" stroke="${esc(shade(base, .45))}" stroke-width=".3" stroke-linejoin="round"/>`; });
            return `<g>${o.s.title ? `<title>${o.s.title}</title>` : ''}${w}<path d="${o.rings.map(r => pathOf(r.map(q => [q[0] + dx, q[1] + dy]))).join('')}" fill="${esc(/^url/.test(o.s.fill) ? o.s.fill : hex(t.roof, flat))}" fill-rule="evenodd" stroke="${esc(stroke)}" stroke-width="${o.s.sw}" stroke-linejoin="round"/></g>`; }).join('') + '</g>';
    }
    /** ce que montre chaque petit dessin : [{x, y, vals, name}] ; d'après des colonnes, ou des années regroupées par lieu */
    function chartData(L, feats, c) {
        const ch = L.style.chart, out = [];
        if (ch.time) {
            const yr = f => num(f.properties?._year ?? f.properties?.year, NaN), P = feats.filter(isPoint), ys = P.map(yr).filter(Number.isFinite), blank = P.length - ys.length; if (blank) note(L, T('{k} événement(s) sans année : non compté(s).', {k: blank})); if (!ys.length) { if (blank) inLegend(L, c, '{l} : {n} non compté(s)', blank); return {items: [], labels: []}; }
            let lo = Infinity, b = -Infinity; ys.forEach(y => { lo = Math.min(lo, y); b = Math.max(b, y); }); const step = clamp(num(ch.step, 25), 1, 200); let a = Math.floor(lo / step) * step; while ((b - a) / step > 40) a += step; const early = ys.filter(y => y < a).length; if (early) note(L, T('{k} événement(s) avant {a} non compté(s) : 40 périodes au plus. Prends plus d’années par barre.', {k: early, a: String(a)})); if (early + blank) inLegend(L, c, '{l} : {n} non compté(s)', early + blank); const nb = Math.floor((b - a) / step) + 1, by = new Map();
            P.forEach(f => { const y = yr(f); if (!Number.isFinite(y) || y < a) return; const [x, la] = f.geometry.coordinates, k = `${x.toFixed(4)},${la.toFixed(4)}`; let g = by.get(k); if (!g) { const q = c.pr.p(x, la); g = {x: q[0], y: q[1], vals: new Array(nb).fill(0), name: f.properties?.place || f.properties?.name || ''}; by.set(k, g); } g.vals[Math.floor((y - a) / step)] += num(f.properties?.n, 1) || 1; });
            return {items: [...by.values()], labels: Array.from({length: nb}, (_, i) => `${a + i * step}`), time: {a, b: a + nb * step - 1, step}};
        }
        const fs = (Array.isArray(ch.fields) ? ch.fields : []).slice(0, FIELD_MAX); if (ch.fields?.length > FIELD_MAX) note(L, T('{n} colonnes au plus par petit graphique.', {n: FIELD_MAX})); if (!fs.length) return {items: [], labels: []};
        feats.forEach(f => { const vals = fs.map(k => numOf(f, k)); if (!vals.some(Number.isFinite)) return; const g = c.centroidOf(f.geometry); if (!g) return; const q = c.pr.p(g[0], g[1]); out.push({x: q[0], y: q[1], vals, name: f.properties?.name || ''}); });
        return {items: out, labels: fs.map(k => labelOf(L, k))};
    }
    function drawCharts(L, feats, c) {
        const ch = L.style.chart, D = chartData(L, feats, c), sz = clamp(num(ch.size, 26), 10, 120), kind = ch.kind || 'barres', ink = c.th.ink, bg = c.th.bg, col = hex(ch.color, c.th.acc || '#d7301f'), many = !D.time && kind !== 'courbe';
        const items = D.items.filter(o => o.x > -sz && o.x < c.W + sz && o.y > -sz && o.y < c.H + sz), top = Math.round(clamp(num(ch.max, CHART_MAX) || CHART_MAX, 1, CHART_TOP)); if (!items.length) return '';
        if (items.length > top) { note(L, T('{k} petit(s) graphique(s) non dessiné(s) : {m} au plus (réglable dans le style).', {k: items.length - top, m: top})); inLegend(L, c, '{l} : {n} non dessiné(s)', items.length - top); items.length = top; }
        const under = items.reduce((s, o) => s + o.vals.filter(v => v < 0).length, 0); if (under) { note(L, T('{k} valeur(s) négative(s) : ces petits graphiques ne montrent que le positif.', {k: under})); inLegend(L, c, '{l} : {n} non dessiné(s)', under); }
        const all = maxOf(items.map(o => maxOf(o.vals.filter(Number.isFinite).map(Math.abs)))), axis = kind === 'etoile' ? D.labels.map((_, i) => maxOf(items.map(o => Math.abs(num(o.vals[i], 0))))) : null, colAt = i => (many ? hex(ch.colors?.[i], PAL[i % PAL.length]) : col); let out = '';
        items.sort((a, b) => a.y - b.y).forEach(o => {
            const mx = ch.own ? maxOf(o.vals.filter(Number.isFinite).map(Math.abs)) : all, n = o.vals.length, w = kind === 'etoile' ? sz : Math.max(sz, n * 4), h = sz, x0 = o.x - w / 2, y0 = o.y - h / 2, v01 = v => (Number.isFinite(v) ? Math.max(0, v) / mx : 0);
            let s = `<title>${esc((o.name ? o.name + ' — ' : '') + o.vals.map((v, i) => `${D.labels[i]} : ${Number.isFinite(v) ? fr(v) : '?'}`).join(' ; '))}</title>`;
            if (kind === 'etoile') { const m = Math.max(3, n), R = sz / 2, at = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / m; return [o.x + Math.cos(a) * r, o.y + Math.sin(a) * r]; };
                s += `<circle cx="${f1(o.x)}" cy="${f1(o.y)}" r="${f1(R)}" fill="${esc(bg)}" fill-opacity=".8" stroke="${esc(ink)}" stroke-width=".6"/>`; const P = Array.from({length: m}, (_, i) => at(i, Math.max(.06, i < n && Number.isFinite(o.vals[i]) ? Math.max(0, o.vals[i]) / axis[i] : 0) * R));
                s += `<path d="${pathOf(P)}" fill="${col}" fill-opacity=".35" stroke="${col}" stroke-width="1"/>`; for (let i = 0; i < n; i++) s += `<path d="M${f1(o.x)} ${f1(o.y)}L${f1(P[i][0])} ${f1(P[i][1])}" stroke="${colAt(i)}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`; }
            else { s += `<rect x="${f1(x0 - 2)}" y="${f1(y0 - 2)}" width="${f1(w + 4)}" height="${f1(h + 4)}" fill="${esc(bg)}" fill-opacity=".82" stroke="${esc(ink)}" stroke-width=".6"/>`;
                if (kind === 'courbe') { const P = o.vals.map((v, i) => [x0 + (n > 1 ? i / (n - 1) : .5) * w, y0 + h - v01(v) * (h - 2) - 1]); s += `<path d="M${f1(x0)} ${f1(y0 + h)}${P.map(q => `L${f1(q[0])} ${f1(q[1])}`).join('')}L${f1(x0 + w)} ${f1(y0 + h)}Z" fill="${col}" fill-opacity=".22"/><path d="${P.map((q, i) => (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1])).join('')}" fill="none" stroke="${col}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${f1(P[n - 1][0])}" cy="${f1(P[n - 1][1])}" r="1.8" fill="${col}"/>`; }
                else { const bw = w / n; o.vals.forEach((v, i) => { const hh = v01(v) * h; if (hh > 0) s += `<rect x="${f1(x0 + i * bw + bw * .1)}" y="${f1(y0 + h - hh)}" width="${f1(bw * .8)}" height="${f1(hh)}" fill="${colAt(i)}"/>`; }); s += `<path d="M${f1(x0)} ${f1(y0 + h)}H${f1(x0 + w)}" stroke="${esc(ink)}" stroke-width=".8"/>`; } }
            out += `<g data-cst-ch="1">${s}</g>`;
        });
        if (L.style.legend !== false) { c.legend.push({kind: 'title', label: L.name || T('Petits graphiques')}); if (D.time) c.legend.push({kind: 'text', label: T('De {a} à {b}, par {n} ans', {a: String(D.time.a), b: String(D.time.b), n: D.time.step})}); else if (many) D.labels.forEach((l, i) => c.legend.push({kind: 'box', color: colAt(i), op: 1, label: cut(l)})); else c.legend.push({kind: 'text', label: `${D.labels[0]} → ${D.labels[D.labels.length - 1]}`.slice(0, 60)});
            if (axis) c.legend.push({kind: 'text', label: T('Bord du cercle = le plus grand')}); else if (!ch.own) c.legend.push({kind: 'text', label: T('Le plus haut = {n}', {n: fr(all)})}); }
        return `<g data-cst-charts="${items.length}">${out}</g>`;
    }

    /* ═════════ 22 — le crochet « label » : nom placé à la main, ligne de rappel, masque, courbes ═════════ */
    const rectOf = (x, y, anchor, c) => { const w = c.w || String(c.text).length * c.size * .56, x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x; return [x0 - 3, y - c.size * .85 - 2, w + 6, c.size * 1.15 + 4]; };
    function label(c, f, L, x) {
        const st = L.style || {};
        if (c.kind === 'curve') { if (st.curveAvoid) c.avoid = true; return; }
        const key = featKey(f), pos = st.labelPos?.[key]; if (x.tool) c.key = `${L.id}|${key}`;
        if (Array.isArray(pos) && pos.length === 2 && pos.every(Number.isFinite)) c.pin = x.pr.p(pos[0], pos[1]);
        const mask = st.labelMask ? hex(st.maskColor, hex(x.th.bg, '#ffffff')) : '', call = c.pin && st.callout !== false; if (!mask && !call) return;
        const ax = c.x, ay = c.y, ink = esc(hex(st.callColor, x.th.ink || '#222222'));
        c.under = (tx, ty, an) => { const b = rectOf(tx, ty, an, c); let o = '';
            if (call) { const nx = Math.max(b[0], Math.min(b[0] + b[2], ax)), ny = Math.max(b[1], Math.min(b[1] + b[3], ay)); if (Math.hypot(nx - ax, ny - ay) > 5) o += `<path data-cst-call="1" d="M${f1(ax)} ${f1(ay)}L${f1(nx)} ${f1(ny)}" stroke="${ink}" stroke-width=".9" fill="none"/><circle cx="${f1(ax)}" cy="${f1(ay)}" r="1.6" fill="${ink}"/>`; }
            return mask ? `${o}<rect data-cst-mask="1" x="${f1(b[0])}" y="${f1(b[1])}" width="${f1(b[2])}" height="${f1(b[3])}" fill="${mask}" fill-opacity="${f2(clamp(num(st.maskOp, .9), 0, 1))}"/>` : o; };
    }

    /* ═════════ Le panneau du calque ═════════ */
    const HW = 268, HH = 92;
    const fmtOf = k => (/^_?(year|ann[ée]e|an)$/i.test(k || '') ? v => String(Math.round(v)) : fr); // une année s'écrit 1700, pas « 1 700 »
    function histHtml(vals, br, dis, f = fr) {
        const h = histogram(vals), mx = Math.max(1, ...h.bins), w = (h.max - h.min) || 1, X = v => 8 + (v - h.min) / w * (HW - 16), lim = br.filter(v => v > h.min && v < h.max);
        const bars = h.bins.map((n, i) => { const bw = (HW - 16) / h.bins.length, hh = n / mx * (HH - 26); return n ? `<rect x="${f1(8 + i * bw)}" y="${f1(HH - 16 - hh)}" width="${f1(bw - 1)}" height="${f1(hh)}" class="cst-bar"/>` : ''; }).join('');
        return `<svg class="cst-hist" data-cst-hist data-min="${h.min}" data-max="${h.max}" viewBox="0 0 ${HW} ${HH}" role="group" aria-label="${esc(T('Histogramme : glisse une limite pour la déplacer'))}">${bars}<path d="M8 ${HH - 16}H${HW - 8}" class="cst-ax"/>
            <path d="M${f1(X(h.mean))} 6V${HH - 16}" class="cst-mean"><title>${esc(T('Moyenne : {n}', {n: f(h.mean)}))}</title></path>
            ${lim.map((v, i) => `<g class="cst-lim" data-cst-lim="${i}" data-v="${v}" transform="translate(${f1(X(v))} 0)"${dis ? '' : ' tabindex="0"'} role="slider" aria-valuemin="${h.min}" aria-valuemax="${h.max}" aria-valuenow="${v}" aria-label="${esc(T('Limite {i}', {i: i + 1}))}"><rect x="-9" y="0" width="18" height="${HH - 12}" fill="transparent"/><path d="M0 4V${HH - 14}"/><rect x="-4" y="1" width="8" height="8"/></g>`).join('')}
            <text x="8" y="${HH - 3}">${esc(f(h.min))}</text><text x="${HW - 8}" y="${HH - 3}" text-anchor="end">${esc(f(h.max))}</text></svg>`;
    }
    const METHODS = [['quantiles', 'Autant de lieux partout', 'des classes faciles à lire', 'sépare des valeurs presque égales'], ['egal', 'Intervalles égaux', 'légende simple', 'une valeur extrême écrase le reste'], ['jenks', 'Seuils naturels (Jenks)', 'suit les vrais écarts entre les valeurs', 'bornes peu rondes'], ['ecart', 'Écart-type', 'montre qui sort de l’ordinaire', 'demande des valeurs bien réparties']];
    function advice(vals, n, f = fr) { const st = stats(vals); if (!st.n) return ''; const o = [esc(T('{n} valeurs, de {a} à {b} ; moyenne {m}, médiane {d}.', {n: st.n, a: f(st.min), b: f(st.max), m: f(st.mean), d: f(st.median)}))]; if (st.n < n * 3) o.push(`<b class="cl-warn">⚠ ${esc(T('Peu de valeurs pour {n} classes : prends-en moins, sinon la carte exagère les écarts.', {n}))}</b>`); return o.join(' '); }
    const kiosk = () => typeof document !== 'undefined' && !!document.body && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!root.LCNDA_GUEST);
    function panel(c) {
        const {L, sec, esc: e, spec} = c; if (ext.modeSimple?.isOpen?.() || !L || !['source', 'points'].includes(L.type)) return ''; const fc = c.dataOf(L.id); if (!fc?.features?.length) return '';
        const S0 = L.style || {}, F = fieldsOf(L, fc), N = F.filter(f => f.number), ro = kiosk(), dis = ro ? ' disabled' : '', has = fc.features, polys = has.some(isPoly), lines = has.some(f => /Line/.test(f.geometry?.type || '')), pts = has.some(isPoint), src = L.type === 'source'; let h = '';
        const sel = (k, list, cur, first) => `<select data-cst-k="${k}" aria-label="${e(T(first || k))}"${dis}>${first != null ? `<option value="">${e(T(first))}</option>` : ''}${list.map(f => `<option value="${e(f.key ?? f[0])}"${String(cur ?? '') === String(f.key ?? f[0]) ? ' selected' : ''}>${e(f.label ?? T(f[1]))}</option>`).join('')}</select>`;
        const chk = (k, l, v) => `<label class="cl-chk"><input type="checkbox" data-cst-k="${k}"${v ? ' checked' : ''}${dis}> ${e(T(l))}</label>`, row = (l, x) => `<div class="cl-row"><span class="cl-k">${e(T(l))}</span>${x}</div>`;
        const nb = (k, v, ph, a = {}) => `<input type="number" class="cl-year" data-cst-k="${k}" data-num="1" value="${e(v ?? '')}" placeholder="${e(ph)}"${a.min != null ? ` min="${a.min}"` : ''}${a.max != null ? ` max="${a.max}"` : ''} step="${a.step || 'any'}" aria-label="${e(T(a.l || 'Valeur'))}"${dis}>`, colr = (k, v, l) => `<span class="cst-col" data-cst-color="${k}" data-value="${hex(v)}" data-label="${e(T(l))}"></span>`;
        const opts = (name, k, list, cur) => list.map(([v, l, p, q]) => `<label class="cst-opt"><input type="radio" name="${name}" value="${v}" data-cst-k="${k}"${cur === v ? ' checked' : ''}${dis}><b>${e(T(l))}</b><span class="cl-mini">✓ ${e(T(p))} · ✗ ${e(T(q))}</span></label>`).join('');
        // 20
        if (src && F.length) {
            let b = row('Couleur selon', sel('valueBy', F, S0.valueBy, 'Une seule couleur')); const isNum = N.some(f => f.key === S0.valueBy);
            if (isNum) { const vals = valuesOf(fc.features, S0.valueBy), n = clamp(num(S0.classes, 5), 2, 9), txt = String(S0.breaks || '').trim(), typed = txt ? txt.split(/[;\s]+/).map(x => Number(x.replace(',', '.'))).filter(Number.isFinite).sort((x, y) => x - y) : [], m = S0.classMethod || 'quantiles';
                const br = typed.length ? typed : classesOf(vals, n, m) || ext.carteLibreOutils?.classesOf?.(vals, n, m) || [];
                b += `<fieldset class="cst-opts"><legend>${e(T('Découpage des classes'))}</legend>${opts('cst-method', 'classMethod', METHODS, typed.length ? '' : m)}</fieldset>
                    ${row('Classes', `<input type="range" min="2" max="9" step="1" value="${n}" data-cst-k="classes" data-num="1" aria-label="${e(T('Classes'))}"${dis}><output>${n}</output>`)}${histHtml(vals, br, ro, fmtOf(S0.valueBy))}
                    <p class="cl-mini">${advice(vals, n, fmtOf(S0.valueBy))}${typed.length ? ` <button type="button" class="cl-link" data-cst-cmd="auto"${dis}>${e(T('Revenir au calcul automatique'))}</button>` : ` ${e(T('Glisse une limite (ou ← →) pour la placer toi-même.'))}`}</p>`; }
            if (polys) b += `<div class="cl-row">${chk('hatch', 'Hachures au lieu des couleurs (noir et blanc)', S0.hatch)}</div>`;
            if (polys && N.length) { b += `<div class="cl-row">${chk('dots.on', 'Densité de points', S0.dots?.on)}</div>`; if (S0.dots?.on) b += row('Compter', sel('dots.field', N, S0.dots.field, '— choisir —')) + row('1 point =', nb('dots.per', S0.dots.per, T('auto'), {min: 0, l: '1 point ='}) + colr('dots.color', S0.dots.color || spec.theme?.acc, 'Couleur')) + row('Taille', nb('dots.size', S0.dots.size, '1.3', {min: .4, max: 6, step: .1, l: 'Taille'})) + `<p class="cl-mini">${e(T('Les points sont semés au hasard dans chaque zone : ils disent combien, pas où exactement.'))}</p>`; }
            if (N.length > 1) { b += `<div class="cl-row">${chk('bi.on', 'Deux variables à la fois', S0.bi?.on)}</div>`; if (S0.bi?.on) b += row('Première', sel('bi.a', N, S0.bi.a, '— choisir —')) + row('Seconde', sel('bi.b', N, S0.bi.b, '— choisir —')) + row('Couleurs', sel('bi.pal', [['roseturquoise', 'Rose et turquoise'], ['orangebleu', 'Orange et bleu']], S0.bi.pal || 'roseturquoise')); }
            h += sec('cst-classes', '🎨 Classes de couleurs des pros', b);
        }
        // 21
        if (src) { let b = `<datalist id="cst-fields">${F.map(f => `<option value="${e(f.key)}">`).join('')}</datalist>`;
            DD.forEach(([k, l, rg]) => { if ((k === 'rotate' || k === 'size') && !pts) return; const d = S0.dd?.[k] || {}, bad = d.by && !F.some(f => f.key === d.by) ? ddCheck(d.by) : ''; b += `<div class="cst-dd"><div class="cl-row"><span class="cl-k">${e(T(l))}</span><input type="text" list="cst-fields" data-cst-k="dd.${k}.by" value="${e(d.by || '')}" maxlength="300" placeholder="${e(T('colonne ou formule'))}" aria-label="${e(T(l))}"${dis}></div>${d.by && rg ? `<div class="cl-row"><span class="cl-k">${e(T('de … à'))}</span>${nb(`dd.${k}.lo`, d.lo, String(rg[0]), {l: 'Pour la plus petite valeur'})}<span>→</span>${nb(`dd.${k}.hi`, d.hi, String(rg[1]), {l: 'Pour la plus grande valeur'})}</div>` : ''}${bad ? `<p class="cl-warn">⚠ ${e(bad)}</p>` : ''}</div>`; });
            if (lines) b += `<div class="cl-row">${chk('arrow', 'Une flèche au bout de chaque trait (sens du départ vers l’arrivée)', S0.arrow)}</div>`;
            if (pts) b += `<div class="cl-row"><button type="button" class="cl-tb" data-cst-cmd="fleche"${dis}>↑ ${e(T('Dessiner les points en flèches'))}</button></div>`;
            b += `<p class="cl-mini">${e(T('Écris le nom d’une colonne, ou une formule (ex. : population / 100). « de … à » vide : la valeur sert telle quelle.'))}</p>`; h += sec('cst-dd', '🎚️ Style piloté par les données', b); }
        // 22
        if (src) { const nPos = Object.keys(S0.labelPos || {}).length; h += sec('cst-noms', '🏷️ Noms placés à la main', `<div class="cl-row"><label class="cl-chk"><input type="checkbox" data-cst-move${moveOn ? ' checked' : ''}${dis}> ${e(T('Déplacer les noms à la souris (ou au doigt)'))}</label></div>${S0.labels ? '' : `<p class="cl-mini">${e(T('Coche d’abord « Écrire les noms » (section Texte).'))}</p>`}
            <div class="cl-row cl-wrap">${chk('callout', 'Ligne de rappel jusqu’au lieu', S0.callout !== false)}${chk('labelMask', 'Masque sous le texte', S0.labelMask)}${S0.labelMask ? colr('maskColor', S0.maskColor || spec.theme?.bg, 'Couleur du masque') : ''}</div>
            ${lines ? `<div class="cl-row">${chk('curveAvoid', 'Les noms courbes s’évitent (sinon : tous écrits)', S0.curveAvoid)}</div>` : ''}<p class="cl-mini">${e(T('{n} nom(s) placé(s) à la main.', {n: nPos}))}${nPos ? ` <button type="button" class="cl-link" data-cst-cmd="labels-reset"${dis}>${e(T('Tous à leur place automatique'))}</button>` : ''}</p>`); }
        // 23
        const fx = Array.isArray(S0.fx) ? S0.fx : []; let b = fx.map((x, i) => `<div class="cst-fx"><div class="cl-row"><b>${e(T(FX.find(q => q[0] === x.k)?.[1] || x.k))}</b><span class="cl-sp"></span>${x.k === 'flou' ? '' : colr(`fx.${i}.color`, x.color || (/ombre/.test(x.k) ? '#000000' : '#ffffff'), 'Couleur')}<button type="button" class="cl-ib" data-cst-cmd="fx-up" data-i="${i}" aria-label="${e(T('Monter'))}"${dis}>▲</button><button type="button" class="cl-ib" data-cst-cmd="fx-del" data-i="${i}" aria-label="${e(T('Retirer l’effet'))}"${dis}>🗑</button></div>
            <div class="cl-row">${e(T('Taille'))} ${nb(`fx.${i}.size`, x.size, '4', {min: 0, max: 60, l: 'Taille'})}${x.k === 'flou' ? '' : `${e(T('Force'))} ${nb(`fx.${i}.op`, x.op, '0.8', {min: 0, max: 1, step: .05, l: 'Force'})}`}</div></div>`).join('');
        b += `<div class="cl-row"><select data-cst-fxadd aria-label="${e(T('Ajouter un effet'))}"${dis}><option value="">＋ ${e(T('Ajouter un effet'))}</option>${FX.map(([k, l]) => `<option value="${k}">${e(T(l))}</option>`).join('')}</select></div>`;
        if (polys) { b += `<div class="cl-row">${chk('invert.on', 'Assombrir tout sauf ces zones', S0.invert?.on)}</div>`; if (S0.invert?.on) b += row('Couleur', colr('invert.color', S0.invert.color || '#111827', 'Couleur') + nb('invert.op', S0.invert.op, '0.6', {min: 0, max: 1, step: .05, l: 'Force'})) + row('Seulement si', `<input type="text" data-cst-k="invert.when" maxlength="300" value="${e(S0.invert.when || '')}" placeholder="name = 'Valombre'" aria-label="${e(T('Seulement si'))}"${dis}>`);
            b += `<div class="cl-row">${chk('tall.on', 'Bâtiments en faux relief', S0.tall?.on)}</div>`; if (S0.tall?.on) b += row('Hauteur selon', sel('tall.field', N, S0.tall.field, 'Tous pareils')) + row('Hauteur', nb('tall.h', S0.tall.h, '14', {min: 1, max: 200, l: 'Hauteur'}) + colr('tall.wall', S0.tall.wall || S0.fill || '#d9c7a8', 'Couleur des murs')); }
        h += sec('cst-fx', '✨ Effets et formes inversées', b);
        // 25
        const ch = S0.chart || {}, yrs = pts && has.some(f => Number.isFinite(num(f.properties?._year ?? f.properties?.year, NaN)));
        if (N.length || yrs) { b = `<div class="cl-row">${chk('chart.on', 'Un petit graphique à chaque lieu', ch.on)}</div>`;
            if (ch.on) { b += `<fieldset class="cst-opts"><legend>${e(T('Forme'))}</legend>${opts('cst-chart', 'chart.kind', [['barres', '📊 Barres', 'pour comparer', 'serré avec beaucoup de colonnes'], ['courbe', '📈 Courbe', 'montre l’évolution', 'demande des colonnes dans l’ordre du temps'], ['etoile', '✴ Étoile', 'un profil d’un coup d’œil', 'plus difficile à lire']], ch.kind || 'barres')}</fieldset>`;
                if (yrs) b += `<div class="cl-row cl-wrap">${chk('chart.time', 'Compter les événements par période', ch.time)}${ch.time ? nb('chart.step', ch.step, '25', {min: 1, max: 200, l: 'Années par barre'}) + ` ${e(T('ans'))}` : ''}</div>`;
                if (!ch.time) b += `<fieldset class="cst-opts cst-cols"><legend>${e(T('Colonnes'))}</legend>${N.map(f => `<label class="cl-chk"><input type="checkbox" data-cst-field="${e(f.key)}"${(ch.fields || []).includes(f.key) ? ' checked' : ''}${dis}> ${e(f.label)}</label>`).join('')}</fieldset>`;
                b += row('Taille', nb('chart.size', ch.size, '26', {min: 10, max: 120, l: 'Taille'}) + colr('chart.color', ch.color || spec.theme?.acc, 'Couleur')) + row('Graphiques au plus', nb('chart.max', ch.max, String(CHART_MAX), {min: 1, max: CHART_TOP, step: 1, l: 'Graphiques au plus'})) + (ch.kind === 'etoile' ? `<p class="cl-mini">${e(T('Chaque branche va de 0 au plus grand nombre de sa colonne.'))}</p>` : `<div class="cl-row">${chk('chart.own', 'Chaque lieu à sa propre échelle', ch.own)}</div><p class="cl-mini">${e(T(ch.own ? 'Attention : deux barres de même hauteur ne veulent plus dire le même nombre.' : 'Même échelle partout : les hauteurs se comparent d’un lieu à l’autre.'))}</p>`); }
            h += sec('cst-chart', '📊 Barres, courbes, étoiles', b); }
        h += sec('cst-qgis', '📋 Styles QGIS', `<div class="cl-row cl-wrap"><button type="button" class="cl-tb" data-cst-cmd="copy">📋 ${e(T('Copier le style'))}</button><button type="button" class="cl-tb" data-cst-cmd="paste"${dis}>📥 ${e(T('Coller le style'))}</button><button type="button" class="cl-tb" data-cst-cmd="qgis">⇄ ${e(T('QML, SLD…'))}</button></div>`);
        return h;
    }

    /* ═════════ Les gestes ═════════ */
    let moveOn = false;
    const cur = () => C()?.current?.(), OKK = k => !/(^|\.)(__proto__|constructor|prototype)(\.|$)/.test(k);
    function setPath(o, path, v) { const ks = path.split('.'); let x = o; for (let i = 0; i < ks.length - 1; i++) { if (x[ks[i]] == null || typeof x[ks[i]] !== 'object') x[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[ks[i]]; } const k = ks[ks.length - 1]; if (v === undefined || v === '') delete x[k]; else x[k] = v; }
    /** change le style du calque choisi (une étape ↶) */
    function edit(fn) { const t = cur(); if (!t || t.ro) return; const s = t.spec(), L = s.layers.find(x => x.id === t.sel()); if (!L) return; L.style = L.style || {}; if (fn(L.style, L, s) !== false) t.set(s); }
    function setKey(k, v) {
        edit(st => { setPath(st, k, v); if (k === 'classMethod' || k === 'classes' || k === 'valueBy') delete st.breaks;
            if (k === 'chart.on' && v && !st.chart.fields?.length && !st.chart.time) { const f = cur().dataOf(cur().sel()), N = fieldsOf({}, f).filter(x => x.number && !/^(id|code|_year|year|lat|lon)$/i.test(x.key)); if (N.length > 1) st.chart.fields = N.slice(0, 4).map(x => x.key); else if ((f?.features || []).some(isPoint)) st.chart.time = true; }
            if (k.startsWith('dd.') && st.dd) Object.keys(st.dd).forEach(q => { if (!st.dd[q]?.by) delete st.dd[q]; }); });
    }
    function onChange(ev) {
        const t = ev.target; if (!t?.closest || !cur()?.el.contains(t)) return;
        if (t.matches('[data-cst-move]')) { moveOn = t.checked; paintMove(cur()); return; }
        if (t.matches('[data-cst-fxadd]')) { const k = t.value; if (k) edit(st => { const l = Array.isArray(st.fx) ? st.fx : []; if (l.length >= FX_MAX) { t.value = ''; A().toast?.(T('{n} effets au plus par calque.', {n: FX_MAX}), 'error'); return false; } st.fx = [...l, {k, size: k === 'flou' ? 2 : 4}]; }); return; }
        if (t.dataset?.cstField != null) { edit(st => { const c = st.chart = st.chart || {on: true}, f = t.dataset.cstField; c.fields = (c.fields || []).filter(x => x !== f); if (t.checked) { if (c.fields.length >= FIELD_MAX) { t.checked = false; A().toast?.(T('{n} colonnes au plus par petit graphique.', {n: FIELD_MAX}), 'error'); return false; } c.fields.push(f); } }); return; }
        const col = t.closest('[data-cst-color]'); if (col) { if (/^#[0-9a-f]{6}$/i.test(t.value || '')) setKey(col.dataset.cstColor, t.value.toLowerCase()); return; }
        const k = t.dataset?.cstK; if (!k || !OKK(k)) return; let v = t.type === 'checkbox' ? t.checked : t.value; if (t.dataset.num) v = v === '' ? undefined : Number(v); if (typeof v === 'string') v = v.slice(0, 300); setKey(k, v);
    }
    /** les cases de couleur (UI.colorField) prennent la place des repères du panneau */
    function paintColors(t) { const F = (root.LCNDA_UI || root.UI)?.colorField; t?.el?.querySelectorAll('[data-cst-color]:empty').forEach(x => { const v = x.dataset.value; if (F) { const el = F({value: v, compact: true}); x.append(el.el || el); } else { const i = document.createElement('input'); i.type = 'color'; i.value = v; x.append(i); } x.querySelectorAll('input,button').forEach(i => { if (!i.getAttribute('aria-label')) i.setAttribute('aria-label', x.dataset.label); if (t.ro) i.disabled = true; }); }); }
    function onClick(ev) {
        const b = ev.target?.closest?.('[data-cst-cmd]'); if (!b || !cur()?.el.contains(b)) return; const c = b.dataset.cstCmd, i = Number(b.dataset.i);
        if (c === 'auto') edit(st => { delete st.breaks; }); else if (c === 'labels-reset') edit(st => { delete st.labelPos; });
        else if (c === 'fleche') edit(st => { st.shape = 'fleche'; st.pointSize = Math.max(6, num(st.pointSize, 0)); });
        else if (c === 'fx-del') edit(st => { st.fx.splice(i, 1); if (!st.fx.length) delete st.fx; }); else if (c === 'fx-up') edit(st => { if (i < 1) return false; [st.fx[i - 1], st.fx[i]] = [st.fx[i], st.fx[i - 1]]; });
        else openTool(c);
    }
    /** les fenêtres (copier, QML, SLD, groupes, thèmes) : chargées à la première demande */
    async function openTool(c) { const t = cur(); if (!t) return; if (!ext.carteStylesQgis) await root.LCNDA_LAZY?.load('carteSorties'); if (!ext.carteStylesQgis) { A().toast?.(T('Module pas chargé : réessaie dans un instant.'), 'error'); return; } ext.carteStylesQgis.run(c, t); }
    // histogramme : glisser une limite, ou ← → au clavier
    const limOf = svg => [...svg.querySelectorAll('[data-cst-lim]')].map(g => Number(g.dataset.v)).sort((a, b) => a - b);
    const saveLim = svg => { const l = [...limOf(svg).map(round3), Number(svg.dataset.max)]; edit(st => { st.breaks = [...new Set(l)].join(' '); }); };
    const moveLim = (svg, g, v) => { const a = Number(svg.dataset.min), b = Number(svg.dataset.max); v = Math.max(a + (b - a) / 500, Math.min(b - (b - a) / 500, v)); g.dataset.v = v; g.setAttribute('aria-valuenow', round3(v)); g.setAttribute('transform', `translate(${f1(8 + (v - a) / (b - a) * (HW - 16))} 0)`); };
    let lim = null, lab = null;
    function onDown(ev) {
        const t = cur(); if (!t || t.ro) return; const g = ev.target?.closest?.('[data-cst-lim]'); if (g && t.el.contains(g)) { lim = {g, svg: g.closest('svg')}; ev.preventDefault(); return; }
        const tx = moveOn && ev.target?.closest?.('[data-cl-lab]'); if (!tx || !t.el.contains(tx)) return;
        const svg = tx.closest('svg'), m = svg.getScreenCTM(); if (!m) return; ev.preventDefault(); ev.stopPropagation(); // le nom, pas la carte
        lab = {tx, inv: m.inverse(), x0: ev.clientX, y0: ev.clientY};
    }
    function onMove(ev) {
        if (lim) { const r = lim.svg.getBoundingClientRect(), a = Number(lim.svg.dataset.min), b = Number(lim.svg.dataset.max), x = (ev.clientX - r.left) / r.width * HW; moveLim(lim.svg, lim.g, a + (x - 8) / (HW - 16) * (b - a)); lim.moved = true; ev.preventDefault(); return; }
        if (lab) { const k = Math.hypot(lab.inv.a, lab.inv.b); lab.dx = (ev.clientX - lab.x0) * k; lab.dy = (ev.clientY - lab.y0) * k; lab.tx.setAttribute('transform', `translate(${f1(lab.dx)} ${f1(lab.dy)})`); ev.preventDefault(); ev.stopPropagation(); }
    }
    function onUp() { if (lim) { const l = lim; lim = null; if (l.moved) saveLim(l.svg); return; } if (!lab) return; const d = lab; lab = null; if (Math.abs(d.dx || 0) + Math.abs(d.dy || 0) < 2) { d.tx.removeAttribute('transform'); return; } placeLabel(d.tx, d.dx, d.dy); }
    /** le nom écrit en tx bougé de (dx, dy) pixels de la carte : sa place est gardée en degrés, elle suit la carte */
    function placeLabel(tx, dx, dy) {
        const t = cur(); if (!t || t.ro) return; const raw = tx.getAttribute('data-cl-lab'), i = raw.indexOf('|'), s = t.spec(), L = s.layers.find(x => x.id === raw.slice(0, i)); if (!L) return;
        const b = tx.getBBox(), x = b.x + b.width / 2 + dx, y = Number(tx.getAttribute('y')) + dy, pr = C().project(s.view.bbox, s.view.width, s.view.height, s.view.projection), ll = pr.inv(x, y); if (!ll.every(Number.isFinite)) return;
        L.style = {...L.style, labelPos: {...(L.style?.labelPos || {}), [raw.slice(i + 1)]: ll.map(v => Math.round(v * 1e6) / 1e6)}}; t.set(s);
    }
    function onKey(ev) {
        const t = cur(); if (!t || t.ro) return; const g = ev.target?.closest?.('[data-cst-lim]'); if (g && t.el.contains(g) && /^Arrow(Left|Right)$/.test(ev.key)) { ev.preventDefault(); ev.stopPropagation(); const svg = g.closest('svg'), i = g.dataset.cstLim, w = Number(svg.dataset.max) - Number(svg.dataset.min); moveLim(svg, g, Number(g.dataset.v) + (ev.key === 'ArrowLeft' ? -1 : 1) * w / (ev.shiftKey ? 100 : 25)); saveLim(svg); setTimeout(() => cur()?.el.querySelector(`[data-cst-lim="${i}"]`)?.focus(), 0); return; }
        const tx = moveOn && ev.target?.closest?.('[data-cl-lab]'); if (!tx || !t.el.contains(tx)) return; const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[ev.key]; if (!d) return;
        ev.preventDefault(); ev.stopPropagation(); const k = ev.shiftKey ? 20 : 5, key = tx.getAttribute('data-cl-lab'); placeLabel(tx, d[0] * k, d[1] * k); setTimeout(() => [...(cur()?.el.querySelectorAll('[data-cl-lab]') || [])].find(x => x.getAttribute('data-cl-lab') === key)?.focus?.(), 0);
    }
    function paintMove(t) { if (!t?.el) return; t.el.classList.toggle('cst-moving', moveOn && !t.ro); t.el.querySelectorAll('[data-cl-lab]').forEach(x => { if (moveOn && !t.ro) x.setAttribute('tabindex', '0'); else x.removeAttribute('tabindex'); }); paintColors(t); }

    /** la ligne sous la carte : ce que les limites ont laissé de côté (sous, pour ne cacher ni l'échelle ni les sources) */
    function showNotes(t) { const m = t?.el?.querySelector('[data-cl-map]'), l = takeNotes(t?.live?.() || t?.spec?.()); if (!m) return; let d = t.el.querySelector('[data-cst-note]'); if (!l.length) { d?.remove(); return; } if (!d) { d = document.createElement('p'); d.className = 'cst-note'; d.setAttribute('data-cst-note', ''); d.setAttribute('role', 'status'); m.after(d); } const x = '⚠ ' + l.join(' · '); if (d.textContent !== x) d.textContent = x; }

    function install() {
        const CL = C(); if (install.done) return true; if (!CL?.addHook || !CL.hooks?.layer) return false; install.done = true;
        CL.hooks.styler.unshift(styler); CL.addHook('layer', layer); CL.addHook('label', label); CL.addHook('panel', panel);
        if (typeof document !== 'undefined' && document.addEventListener) { CL.addHook('draw', paintMove); CL.addHook('draw', showNotes); document.addEventListener('change', onChange); document.addEventListener('click', onClick);
            document.addEventListener('pointerdown', onDown, true); document.addEventListener('pointermove', onMove, true); document.addEventListener('pointerup', onUp, true); document.addEventListener('pointercancel', () => { lab?.tx.removeAttribute('transform'); lim = lab = null; }, true); document.addEventListener('keydown', onKey, true); }
        return true;
    }
    const api = {takeNotes, CHART_MAX, paintColors, classesOf, stats, histogram, bivariate, BIV, dotsOf, DOT_MAX, fxFilter, FX, DD, METHODS, fieldsOf, featKey, ddValue, ddCheck, styler, layer, label, chartData, openTool, setMove: v => { moveOn = !!v; paintMove(cur()); }, moving: () => moveOn, install};
    ext.carteStyles = api;
    if (!install() && typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', install, {once: true});
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
