/* LCNDA — 🗂 Diagrammes de carte : plus de liberté (toutes les cartes de Graphiques → Cartes).
 *
 *  A. « 🗂 Calques » dans ⚙️ Personnaliser : une ligne par élément — titre, légende, chaque zoom, îles, étiquettes, échelle, nord,
 *     source — avec 👁 masquer, 🔒 verrouiller (ne bouge plus à la souris), ▲▼ ordre du dessin, Aa police et taille.
 *  B. « 🖌 Dessiner cette carte » emporte aussi les zooms et les îles (un calque image chacun, heritage-carte-libre.js) ;
 *     « ✏ Ouvrir dans le Dessin vectoriel » : un groupe nommé par élément ; « ⛓ Rester lié » : quand le diagramme change, les groupes
 *     de données se refont tout seuls, les retouches des autres groupes restent ; un groupe de données retouché à la main → petit choix
 *     (garder mes retouches / remplacer) ; « ⛓ Délier » fige le dessin.
 *  C. Plus de réglages : frontières par niveau (zones, pays autour, limites des départements : couleur, épaisseur), couleur de la mer,
 *     ombre et cadre des vignettes, légende / échelle / nord / titre / source glissés où l'on veut, noms des villes glissés un par un,
 *     fond « papier ancien », une partie de la carte cachée (rectangle ou forme tracés sur l'aperçu).
 *
 *  Tout est gardé DANS le diagramme : spec.o.cq = {
 *     L: {clé: {h (masqué), on (échelle, nord : montrés), k (verrouillé), dx, dy (déplacé), f (police, app-fonts.js), s (taille × 0,5 à 3)}},
 *     ord: [clés du fond vers le dessus], bd: {zones|ctx|parent: {c, w}}, sea, ins: {sh, fc, fw}, paper, masks: [{t: 'r'|'p', p: [[x, y]…] (0 à 1)}],
 *     labs: {clé de zone: [dx, dy]} }   — clés : titre, legende, zoom:<n>, iles, etiq, echelle, nord, source.
 *  Sans o.cq, rien ne change (le dessin d'avant, à l'octet près pour finish). Le dessin : heritage-diagrams-render.js (titre, légende,
 *  source dans leur groupe ; R.__last : la projection), heritage-diagram-cartes.js (drawBase : frontières, mer ; étiquettes une à une),
 *  puis ici, R.finish (masquer, verrouiller, ordre, polices, échelle, nord, papier, masques, vignettes).
 *  Le lien du Dessin vectoriel : un groupe {diagLink: {id, linked, sig, w, h, name}} dont les enfants portent dgKey, dgData, dgSig.
 *  Textes : assets/i18n/src/diagrammes-carte-calques.tsv. Styles : assets/css/heritage-diagram-calques.css.
 *  Test : tests/test-diagrammes-carte-calques.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP;
    const R = () => ext.diagramRender;
    const hasDoc = typeof document !== 'undefined' && !!document.createElement;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const isF = Number.isFinite;
    const kiosk = () => hasDoc && !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const toast = (m, t) => A()?.toast?.(m, t);
    const undoToast = (m, undo) => (A()?.undoToast ? A().undoToast(m, {undo}) : toast(m));
    const SVGNS = 'http://www.w3.org/2000/svg';
    let seq = 0;

    /* ═════════ Le réglage ═════════ */
    const isMap = s => R()?.KINDS?.[s?.kind]?.group === 'Cartes';
    const cqOf = o => { const c = o?.cq; return c && typeof c === 'object' && !Array.isArray(c) ? c : null; };
    const lay = (o, k) => { const L = cqOf(o)?.L?.[k]; return L && typeof L === 'object' && !Array.isArray(L) ? L : {}; };
    const OFF = new Set(['echelle', 'nord']); // n'existaient pas : cachés tant qu'on ne les montre pas
    const shown = (o, k) => (OFF.has(k) ? !!lay(o, k).on : !lay(o, k).h);
    const MOVABLE = new Set(['titre', 'legende', 'echelle', 'nord', 'source']);
    const DATA = k => k === 'carte' || k === 'legende' || k === 'iles' || k === 'etiq' || k.startsWith('zoom:'); // ce qui suit les chiffres
    const NAMES = {titre: 'Titre', legende: SENS('Légende', 'legend'), iles: 'Îles et outre-mer', etiq: 'Étiquettes (noms des villes)', echelle: 'Échelle', nord: 'Flèche du nord', source: 'Source', carte: 'Carte', fond: 'Fond'};
    const ICONS = {titre: '🔤', legende: '🎨', iles: '🏝', etiq: '🏷', echelle: '📏', nord: '🧭', source: '📝', carte: '🗺', fond: '▭'};
    const zoomList = spec => { const GC = ext.diagramCartes; try { return spec?.kind === 'choropleth' && GC?.zoomsOf ? GC.zoomsOf(spec.o || {}) : []; } catch (_) { return []; } };
    const zoomName = (spec, i) => { const z = zoomList(spec)[i]; let t = ''; try { t = z ? ext.diagramCartes.zoomTitle?.(z) || z.t : ''; } catch (_) { t = z?.t || ''; } return i18n('Zoom : {t}', {t: t || i18n('Zoom {n}', {n: i + 1})}); };
    const nameOf = (spec, k) => (k.startsWith('zoom:') ? zoomName(spec, Number(k.slice(5))) : i18n(NAMES[k] || k));
    /** les calques de cette carte, du fond vers le dessus (l'ordre choisi, puis ceux qui manquent à leur place d'origine) */
    function layerKeys(spec) {
        const nat = ['iles', ...zoomList(spec).map((_, i) => `zoom:${i}`), 'etiq', 'legende', 'echelle', 'nord', 'titre', 'source'];
        const ord = Array.isArray(cqOf(spec?.o)?.ord) ? cqOf(spec.o).ord.filter((k, i, a) => typeof k === 'string' && nat.includes(k) && a.indexOf(k) === i) : [];
        return [...ord, ...nat.filter(k => !ord.includes(k))];
    }
    const BD = [['zones', 'Limites des zones'], ['ctx', 'Pays autour'], ['parent', 'Limites des départements (sur les communes)']];
    /** le réglage nettoyé : rien d'inutile n'est gardé (tout enlevé → plus de o.cq : le dessin d'avant) */
    function tidy(o) {
        const c = cqOf(o); if (!c) { delete o.cq; return; }
        if (c.L) { Object.keys(c.L).forEach(k => { const L = c.L[k]; if (!L || typeof L !== 'object') { delete c.L[k]; return; } Object.keys(L).forEach(p => { if (L[p] === '' || L[p] == null || L[p] === 0 || L[p] === false) delete L[p]; }); if (!Object.keys(L).length) delete c.L[k]; }); if (!Object.keys(c.L).length) delete c.L; }
        if (c.bd) { Object.keys(c.bd).forEach(k => { const b = c.bd[k] || {}; if (!hexOk(b.c)) delete b.c; if (!(Number(b.w) > 0)) delete b.w; if (!Object.keys(b).length) delete c.bd[k]; }); if (!Object.keys(c.bd).length) delete c.bd; }
        if (c.ins) { if (!c.ins.sh) delete c.ins.sh; if (!hexOk(c.ins.fc)) delete c.ins.fc; if (!(Number(c.ins.fw) > 0)) delete c.ins.fw; if (!Object.keys(c.ins).length) delete c.ins; }
        if (!hexOk(c.sea)) delete c.sea; if (!c.paper) delete c.paper;
        if (!Array.isArray(c.masks) || !c.masks.length) delete c.masks;
        if (!c.labs || typeof c.labs !== 'object' || !Object.keys(c.labs).length) delete c.labs;
        if (!Array.isArray(c.ord) || !c.ord.length) delete c.ord;
        if (!Object.keys(c).length) delete o.cq;
    }

    /* ═════════ Le dessin : après le dessin commun (R.finish) ═════════ */
    const tr = el => { const m = String(el?.getAttribute?.('transform') || '').match(/^\s*translate\(\s*(-?[\d.e+-]+)[\s,]+(-?[\d.e+-]+)\s*\)\s*$/); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
    /** le décalage (translate) des parents d'un élément jusqu'au <svg> */
    const offsetOf = (el, top) => { let x = 0, y = 0, p = el.parentNode; while (p && p !== top && p.nodeType === 1) { const [a, b] = tr(p); x += a; y += b; p = p.parentNode; } return [x, y]; };
    const SEL = {titre: '.dg-title, .dg-subtitle', legende: '[data-cq="legende"], .dg-legend', source: '.dg-src', iles: '[data-geo-isle]', etiq: '[data-cq="etiq"]', echelle: '[data-cq="echelle"]', nord: '[data-cq="nord"]'};
    const selOf = k => (k.startsWith('zoom:') ? `[data-geo-zoommark="${Number(k.slice(5))}"], [data-geo-zoom="${Number(k.slice(5))}"]` : SEL[k] || '');
    const nodesOf = (top, k) => { const s = selOf(k); if (!s) return []; const all = [...top.querySelectorAll(s)]; return all.filter(n => !all.some(m => m !== n && m.contains(n))); };
    const hav = (a, b) => { const R0 = 6371, t = Math.PI / 180, dl = (b[1] - a[1]) * t, dn = (b[0] - a[0]) * t, h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dn / 2) ** 2; return 2 * R0 * Math.asin(Math.min(1, Math.sqrt(h))); };
    const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p; };
    const fmtN = n => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 2}).format(n);
    /** 📏 l'échelle : une barre de longueur ronde (km ou m), d'environ un cinquième de la carte */
    function scaleSvg(pr, mw, mh, fs) {
        try {
            const cx = mw / 2, cy = mh / 2, a = pr.inv(cx, cy), b = pr.inv(cx + 100, cy); if (!a || !b || !a.every(isF) || !b.every(isF)) return '';
            const kmPer100 = hav(a, b); if (!(kmPer100 > 0)) return '';
            const km = nice(mw * .2 * kmPer100 / 100), px = km / kmPer100 * 100; if (!(px > 4)) return '';
            const lab = km >= 1 ? `${fmtN(km)} km` : `${fmtN(Math.round(km * 1000))} m`, h = Math.max(4, fs * .4), seg = px / 4, f = Math.max(8, fs * .8);
            let s = `<rect x="-6" y="${r1(-f - 6)}" width="${r1(px + 12)}" height="${r1(f + h + 12)}" fill="#ffffff" fill-opacity=".72"/>`;
            for (let i = 0; i < 4; i++) s += `<rect x="${r1(i * seg)}" y="0" width="${r1(seg)}" height="${r1(h)}" fill="${i % 2 ? '#ffffff' : '#1d1d1f'}" stroke="#1d1d1f" stroke-width=".8"/>`;
            s += `<text x="0" y="-4" font-size="${r1(f)}" fill="#1d1d1f">0</text><text x="${r1(px)}" y="-4" font-size="${r1(f)}" text-anchor="end" fill="#1d1d1f">${esc(lab)}</text>`;
            return `<g data-cq="echelle" transform="translate(${r1(Math.max(12, Math.min(mw * .42, mw - px - 18)))} ${r1(mh - h - 12)})">${s}</g>`;
        } catch (_) { return ''; }
    }
    /** 🧭 le nord : la flèche suit la projection (le nord n'est pas toujours en haut) */
    function northSvg(pr, mw, mh, fs) {
        let ang = 0; try { const c = pr.inv(mw / 2, mh / 2); if (c && c.every(isF)) { const p0 = pr.p(c[0], c[1]), p1 = pr.p(c[0], Math.min(89, c[1] + .5)); if (p0 && p1 && [...p0, ...p1].every(isF)) ang = Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1])) * 180 / Math.PI; } } catch (_) { ang = 0; }
        const s = Math.max(10, fs * 1.1);
        return `<g data-cq="nord" transform="translate(${r1(mw - s * 2)} ${r1(s * 2.6)})"><circle r="${r1(s * 1.55)}" fill="#ffffff" fill-opacity=".72"/><g transform="rotate(${r1(ang)})"><path d="M0 ${r1(-s)}L${r1(s * .55)} ${r1(s * .8)}L0 ${r1(s * .35)}Z" fill="#1d1d1f"/><path d="M0 ${r1(-s)}L${r1(-s * .55)} ${r1(s * .8)}L0 ${r1(s * .35)}Z" fill="#ffffff" stroke="#1d1d1f" stroke-width=".8"/><text y="${r1(-s * 1.15)}" font-size="${r1(s * .8)}" font-weight="700" text-anchor="middle" fill="#1d1d1f">N</text></g></g>`;
    }
    const PAPER_DEFS = id => `<filter id="${id}p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .45 0 0 0 0 .36 0 0 0 0 .2 0 0 0 -1.1 .6"/><feComposite in2="SourceGraphic" operator="in"/></filter><radialGradient id="${id}v" cx="50%" cy="50%" r="75%"><stop offset="62%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#5a3d12" stop-opacity=".3"/></radialGradient>`;
    const frag = (doc, html) => { const d = new DOMParser().parseFromString(`<svg xmlns="${SVGNS}">${html}</svg>`, 'image/svg+xml'); return [...d.documentElement.childNodes].map(n => doc.importNode(n, true)); };
    const fontStack = k => { try { return root.LCNDA_FONTS?.stack?.(k) || ''; } catch (_) { return ''; } };

    /** le dessin d'une carte avec ses calques (o.cq) ; sans o.cq, rendu tel quel */
    function apply(svg, spec) {
        const o = spec?.o || {}, c = cqOf(o); if (!c || !isMap(spec) || typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') return svg;
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml'), top = doc.documentElement;
        if (!top || top.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return svg;
        const id = `cq${++seq}`, last = R()?.__last || {}, fs = Number(last.fs) || 12;
        const mapG = top.querySelector('[data-geo-map]'), hit = mapG?.querySelector('[data-geo-hit]');
        const mw = Number(hit?.getAttribute('width')) || Number(last.geo?.w) || 0, mh = Number(hit?.getAttribute('height')) || Number(last.geo?.h) || 0;
        const defs = doc.createElementNS(SVGNS, 'defs'); defs.setAttribute('data-cq-defs', '1'); let defsHtml = '';
        const firstDrawn = () => [...top.children].find(n => !['desc', 'style', 'title', 'defs'].includes(n.nodeName.toLowerCase()));
        // ▭ fond « papier ancien » (toute l'image)
        if (c.paper) {
            defsHtml += PAPER_DEFS(id); top.querySelectorAll(':scope > rect.dg-bg').forEach(n => n.remove());
            const g = frag(doc, `<g data-cq-paper="1"><rect width="100%" height="100%" fill="#efe2c4"/><rect width="100%" height="100%" fill="#efe2c4" filter="url(#${id}p)"/><rect width="100%" height="100%" fill="url(#${id}v)"/></g>`)[0];
            top.insertBefore(g, firstDrawn() || null);
        }
        // 🙈 une partie de la carte cachée : un masque sur le dessin de la carte (pas sur les vignettes ni les noms)
        if (mapG && mw > 0 && mh > 0 && Array.isArray(c.masks) && c.masks.length) {
            const shapes = c.masks.slice(0, 40).map(m => { const p = (Array.isArray(m?.p) ? m.p : []).filter(q => Array.isArray(q) && q.length === 2 && q.every(isF)).slice(0, 200).map(([x, y]) => [clamp(x, -.5, 1.5) * mw, clamp(y, -.5, 1.5) * mh]);
                if (m.t === 'r' && p.length === 2) return `<rect x="${r1(Math.min(p[0][0], p[1][0]))}" y="${r1(Math.min(p[0][1], p[1][1]))}" width="${r1(Math.abs(p[1][0] - p[0][0]))}" height="${r1(Math.abs(p[1][1] - p[0][1]))}" fill="#000"/>`;
                return p.length >= 3 ? `<polygon points="${p.map(q => q.map(r1).join(',')).join(' ')}" fill="#000"/>` : ''; }).join('');
            if (shapes) {
                defsHtml += `<mask id="${id}m" maskUnits="userSpaceOnUse" x="${r1(-mw)}" y="${r1(-mh)}" width="${r1(mw * 3)}" height="${r1(mh * 3)}"><rect x="${r1(-mw)}" y="${r1(-mh)}" width="${r1(mw * 3)}" height="${r1(mh * 3)}" fill="#fff"/>${shapes}</mask>`;
                const stop = [...mapG.children].find(n => n.matches('[data-geo-zoommark],[data-geo-zoom],[data-geo-isle],[data-cq="etiq"],[data-geo-hit]'));
                const wrap = doc.createElementNS(SVGNS, 'g'); wrap.setAttribute('data-cq-masked', '1'); wrap.setAttribute('mask', `url(#${id}m)`);
                [...mapG.childNodes].slice(0, stop ? [...mapG.childNodes].indexOf(stop) : undefined).filter(n => !(n.nodeType === 1 && n.nodeName.toLowerCase() === 'defs')).forEach(n => wrap.appendChild(n));
                mapG.insertBefore(wrap, stop || null);
            }
        }
        // 📏 🧭 l'échelle et le nord : posés sur la carte (dans le même repère qu'elle)
        const pr = last.geo?.pr;
        if (mapG && pr && mw > 0) { ['echelle', 'nord'].forEach(k => { if (!shown(o, k)) return; const html = k === 'echelle' ? scaleSvg(pr, mw, mh, fs) : northSvg(pr, mw, mh, fs); if (html) frag(doc, html).forEach(n => mapG.parentNode.appendChild(n)); }); }
        // 🔍 les vignettes : ombre et cadre
        const ins = c.ins && typeof c.ins === 'object' ? c.ins : null;
        if (ins && (ins.sh || hexOk(ins.fc) || Number(ins.fw) > 0)) {
            if (ins.sh) defsHtml += `<filter id="${id}s" x="-15%" y="-15%" width="140%" height="140%"><feDropShadow dx="3" dy="3" stdDeviation="2.4" flood-color="#000" flood-opacity=".38"/></filter>`;
            top.querySelectorAll('[data-geo-zoom][data-geo-inset], [data-geo-isle]').forEach(g => {
                if (ins.sh) g.setAttribute('filter', `url(#${id}s)`);
                const rc = g.querySelector(':scope > rect'), w = Number(rc?.getAttribute('width')) || 0, h = Number(rc?.getAttribute('height')) || 0;
                if ((hexOk(ins.fc) || Number(ins.fw) > 0) && w > 0 && h > 0) frag(doc, `<rect data-cq-frame="1" width="${r1(w)}" height="${r1(h)}" fill="none" stroke="${hexOk(ins.fc) ? ins.fc : '#1d1d1f'}" stroke-width="${r2(clamp(Number(ins.fw) || 1.5, .3, 8))}"/>`).forEach(n => g.appendChild(n));
            });
        }
        // chaque calque : masqué, verrouillé, police et taille, déplacé ; puis l'ordre du dessin
        const keys = layerKeys(spec), outer = new Map();
        keys.forEach(k => {
            let nodes = nodesOf(top, k); if (!nodes.length) return;
            if (!shown(o, k)) { nodes.forEach(n => n.remove()); return; }
            const L = lay(o, k), f = typeof L.f === 'string' ? fontStack(L.f) : '', s = Number(L.s) > 0 ? clamp(Number(L.s), .3, 4) : 1;
            if (f || s !== 1) nodes.forEach(n => [...(n.nodeName.toLowerCase() === 'text' ? [n] : []), ...n.querySelectorAll('text')].forEach(t => {
                if (f) t.setAttribute('font-family', f);
                if (s !== 1) { const fz = Number(t.getAttribute('font-size')); if (fz > 0) t.setAttribute('font-size', String(r2(fz * s))); }
            }));
            if (L.k) nodes.forEach(n => n.setAttribute('data-cq-lock', '1'));
            if (MOVABLE.has(k) && (isF(Number(L.dx)) || isF(Number(L.dy))) && (Number(L.dx) || Number(L.dy))) {
                nodes = nodes.map(n => { const w = doc.createElementNS(SVGNS, 'g'); w.setAttribute('data-cq-move', k); w.setAttribute('transform', `translate(${r1(clamp(Number(L.dx) || 0, -4000, 4000))} ${r1(clamp(Number(L.dy) || 0, -4000, 4000))})`); if (L.k) w.setAttribute('data-cq-lock', '1'); n.parentNode.insertBefore(w, n); w.appendChild(n); return w; });
            }
            outer.set(k, nodes);
        });
        if (Array.isArray(c.ord) && c.ord.length) {
            keys.forEach(k => { const nodes = outer.get(k); if (!nodes?.length) return;
                const box = doc.createElementNS(SVGNS, 'g'); box.setAttribute('data-cq-layer', k);
                const [ox, oy] = offsetOf(nodes[0], top); if (ox || oy) box.setAttribute('transform', `translate(${r1(ox)} ${r1(oy)})`);
                if (k === 'iles' || k === 'etiq' || k.startsWith('zoom:')) box.setAttribute('data-geo-map', 'cq'); // 🔍 les vignettes se glissent toujours (heritage-diagram-cartes.js)
                nodes.forEach(n => { const [a, b] = offsetOf(n, top); if (Math.abs(a - ox) > .01 || Math.abs(b - oy) > .01) { const w = doc.createElementNS(SVGNS, 'g'); w.setAttribute('transform', `translate(${r1(a - ox)} ${r1(b - oy)})`); w.appendChild(n); box.appendChild(w); } else box.appendChild(n); });
                top.appendChild(box); });
        }
        if (defsHtml) { frag(doc, defsHtml).forEach(n => defs.appendChild(n)); top.insertBefore(defs, top.firstChild); }
        return new XMLSerializer().serializeToString(top);
    }
    const installFinish = () => { const DR = R(); if (!DR || DR.__cqFinish) return !!DR; DR.__cqFinish = true; const before = typeof DR.finish === 'function' ? DR.finish : null;
        // les calques d'abord (le dessin tel que composé), puis les autres finitions (format 16:9, A4… : heritage-diagram-donnees.js ; motifs)
        DR.finish = (svg, spec) => { let out = svg; try { out = apply(svg, spec); } catch (e) { console.error(e); out = svg; } return before ? before(out, spec) : out; };
        return true; };

    /* ═════════ A + C : ⚙️ Personnaliser → 🗂 Calques ═════════ */
    let plusOpen = false; // « 🎛 Plus de réglages » reste ouvert quand le panneau se redessine
    const openMore = new Set(); // les lignes dont « Aa » est ouvert (gardées ouvertes quand le panneau se redessine)
    const FONT_SIZES = [[.7, '70 %'], [.85, '85 %'], [1, '100 %'], [1.2, '120 %'], [1.5, '150 %'], [2, '200 %']];
    function fontOptions(v) { try { if (root.LCNDA_FONTS?.options) return root.LCNDA_FONTS.options(v || '', {first: i18n('Celle du diagramme'), actions: false}); } catch (_) {} return `<option value="">${esc(i18n('Celle du diagramme'))}</option>`; }
    function rowHtml(spec, k, i, n, ro) {
        const o = spec.o || {}, L = lay(o, k), vis = shown(o, k), lock = !!L.k, moved = MOVABLE.has(k) && (Number(L.dx) || Number(L.dy)), name = nameOf(spec, k), dis = ro ? ' disabled' : '';
        const ico = ICONS[k] || (k.startsWith('zoom:') ? '🔍' : '▭');
        return `<li class="h-cq-row${vis ? '' : ' is-off'}${lock ? ' is-locked' : ''}" data-cq-row="${esc(k)}">
            <span class="h-cq-name"><span aria-hidden="true">${ico}</span> ${esc(name)}</span>
            <span class="h-cq-btns">
              <button type="button" class="h-cq-b" data-cq-eye aria-pressed="${vis}" title="${esc(i18n(vis ? 'Masquer' : 'Montrer'))}" aria-label="${esc(i18n(vis ? 'Masquer : {n}' : 'Montrer : {n}', {n: name}))}"${dis}>${vis ? '👁' : '🚫'}</button>
              <button type="button" class="h-cq-b" data-cq-lock aria-pressed="${lock}" title="${esc(i18n(lock ? 'Déverrouiller' : 'Verrouiller (ne bouge plus à la souris)'))}" aria-label="${esc(i18n(lock ? 'Déverrouiller : {n}' : 'Verrouiller : {n}', {n: name}))}"${dis}>${lock ? '🔒' : '🔓'}</button>
              <button type="button" class="h-cq-b" data-cq-up title="${esc(i18n('Monter (dessiné par-dessus)'))}" aria-label="${esc(i18n('Monter : {n}', {n: name}))}"${i === 0 || ro ? ' disabled' : ''}>▲</button>
              <button type="button" class="h-cq-b" data-cq-down title="${esc(i18n('Descendre (dessiné dessous)'))}" aria-label="${esc(i18n('Descendre : {n}', {n: name}))}"${i === n - 1 || ro ? ' disabled' : ''}>▼</button>
              <button type="button" class="h-cq-b" data-cq-more aria-expanded="${openMore.has(k)}" title="${esc(i18n('Police et taille'))}" aria-label="${esc(i18n('Police et taille : {n}', {n: name}))}">Aa</button>
            </span>
            <div class="h-cq-more" data-cq-morebox${openMore.has(k) ? '' : ' hidden'}>
              <label class="h-dgp-row"><span>${esc(i18n('Police'))}</span><select data-cq-font${dis || (lock ? ' disabled' : '')}>${fontOptions(L.f)}</select></label>
              <label class="h-dgp-row"><span>${esc(i18n('Taille du texte'))}</span><select data-cq-size${dis || (lock ? ' disabled' : '')}>${FONT_SIZES.map(([v, l]) => `<option value="${v}"${Math.abs((Number(L.s) || 1) - v) < .01 ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
              ${moved && !ro ? `<p><button type="button" class="link-button" data-cq-home>${esc(i18n('⌖ Remettre à sa place'))}</button></p>` : ''}
            </div></li>`;
    }
    function html(spec) {
        const o = spec.o || {}, c = cqOf(o) || {}, ro = kiosk(), dis = ro ? ' disabled' : '', keys = layerKeys(spec).slice().reverse(); // du dessus vers le fond, comme un logiciel de dessin
        const bd = k => (c.bd && c.bd[k]) || {}, ins = c.ins || {}, masks = Array.isArray(c.masks) ? c.masks : [];
        const colorIn = (attr, v, def, label) => `<label class="h-dgp-row"><span>${esc(i18n(label))}</span><input type="color" ${attr} value="${esc(hexOk(v) ? v : def)}"${dis}></label>`;
        const linked = vlinkPref;
        return `<div class="h-cq" data-cq-pane>
            <ul class="h-cq-list" aria-label="${esc(i18n('Calques, du dessus vers le fond'))}">${keys.map((k, i) => rowHtml(spec, k, i, keys.length, ro)).join('')}</ul>
            <p class="ui-hint">${esc(i18n('Glisse la légende, l’échelle, le nord, le titre, la source ou le nom d’une ville sur l’aperçu pour le placer. Un calque 🔒 ne bouge plus.'))}</p>
            <details class="h-cq-sub" data-cq-sub="plus"${plusOpen ? ' open' : ''}><summary>${esc(i18n('🎛 Plus de réglages'))}</summary>
              <div class="h-cq-grp"><h5>${esc(i18n('Frontières'))}</h5>${BD.map(([k, l]) => `<div class="h-cq-bd" data-cq-bd="${k}"><span class="h-cq-bdl">${esc(i18n(l))}</span><input type="color" data-cq-bdc value="${esc(hexOk(bd(k).c) ? bd(k).c : (k === 'zones' ? '#ffffff' : k === 'ctx' ? '#c9c6bd' : '#4a4f57'))}" aria-label="${esc(i18n('Couleur : {n}', {n: i18n(l)}))}"${dis}><select data-cq-bdw aria-label="${esc(i18n('Épaisseur : {n}', {n: i18n(l)}))}"${dis}>${[['', 'Comme avant'], ['.3', 'Très fine'], ['.8', 'Fine'], ['1.5', 'Moyenne'], ['2.5', 'Épaisse'], ['4', 'Très épaisse']].map(([v, t]) => `<option value="${v}"${String(bd(k).w ?? '') === v ? ' selected' : ''}>${esc(i18n(t))}</option>`).join('')}</select></div>`).join('')}</div>
              <div class="h-cq-grp"><h5>${esc(i18n('Mer'))}</h5>${colorIn('data-cq-sea', c.sea, '#e3edf6', 'Couleur de la mer')}${hexOk(c.sea) && !ro ? `<button type="button" class="link-button" data-cq-seareset>${esc(i18n('↺ Mer comme avant'))}</button>` : ''}</div>
              <div class="h-cq-grp"><h5>${esc(i18n('Vignettes (zooms, îles)'))}</h5>
                <label class="checkbox-line"><input type="checkbox" data-cq-insh${ins.sh ? ' checked' : ''}${dis}> ${esc(i18n('Ombre portée'))}</label>
                ${colorIn('data-cq-infc', ins.fc, '#1d1d1f', 'Couleur du cadre')}
                <label class="h-dgp-row"><span>${esc(i18n('Épaisseur du cadre'))}</span><select data-cq-infw${dis}>${[['', 'Comme avant'], ['1', 'Fine'], ['2', 'Moyenne'], ['3.5', 'Épaisse']].map(([v, t]) => `<option value="${v}"${String(ins.fw ?? '') === v ? ' selected' : ''}>${esc(i18n(t))}</option>`).join('')}</select></label></div>
              <div class="h-cq-grp"><h5>${esc(i18n('Fond'))}</h5><label class="checkbox-line"><input type="checkbox" data-cq-paper${c.paper ? ' checked' : ''}${dis}> ${esc(i18n('Fond « papier ancien »'))}</label></div>
              <div class="h-cq-grp"><h5>${esc(i18n('Cacher une partie de la carte'))}</h5>
                <p class="h-cq-acts"><button type="button" class="button small secondary" data-cq-mask="r" aria-pressed="false"${dis}>${esc(i18n('▭ Tracer un rectangle'))}</button><button type="button" class="button small secondary" data-cq-mask="p" aria-pressed="false"${dis}>${esc(i18n('⬠ Tracer une forme'))}</button></p>
                <p class="ui-hint" data-cq-maskhint hidden></p>
                ${masks.length ? `<ul class="h-cq-masks">${masks.map((m, i) => `<li><span>${esc(m.t === 'r' ? i18n('Rectangle caché {n}', {n: i + 1}) : i18n('Forme cachée {n}', {n: i + 1}))}</span><button type="button" class="h-cq-b" data-cq-unmask="${i}" title="${esc(i18n('Montrer de nouveau'))}" aria-label="${esc(i18n('Montrer de nouveau'))}"${dis}>🗑</button></li>`).join('')}</ul>` : ''}</div>
            </details>
            <div class="h-cq-grp h-cq-draw"><h5>${esc(i18n('Retoucher à la main'))}</h5>
              <p class="h-cq-acts">${ext.carteLibre ? `<button type="button" class="button small secondary" data-cq-carte>${esc(i18n('🖌 Dessiner cette carte'))}</button>` : ''}${ext.openVectorEditor ? `<button type="button" class="button small secondary" data-cq-vector>${esc(i18n('✏ Ouvrir dans le Dessin vectoriel'))}</button>` : ''}</p>
              ${ext.openVectorEditor ? `<label class="checkbox-line"><input type="checkbox" data-cq-vlink${linked ? ' checked' : ''}> ${esc(i18n('⛓ Rester lié (le dessin suit les chiffres du diagramme)'))}</label>` : ''}</div>
            ${cqOf(o) && !ro ? `<p><button type="button" class="link-button" data-cq-reset>${esc(i18n('↺ Tous les calques comme au départ'))}</button></p>` : ''}
        </div>`;
    }
    /** un changement (↶ Annuler en un clic) */
    function edit(api, fn, msg) {
        if (kiosk()) return;
        const s = api.spec(); s.o = s.o || {}; const before = cqOf(s.o) ? clone(s.o.cq) : undefined;
        if (!cqOf(s.o)) s.o.cq = {}; fn(s.o.cq, s); tidy(s.o);
        api.changed();
        if (msg) undoToast(msg, () => { const o = api.spec().o = api.spec().o || {}; if (before === undefined) delete o.cq; else o.cq = before; api.changed(); api.repaintPerso?.(); });
    }
    const L0 = (c, k) => { c.L = c.L && typeof c.L === 'object' ? c.L : {}; c.L[k] = c.L[k] && typeof c.L[k] === 'object' ? c.L[k] : {}; return c.L[k]; };
    /** la fenêtre de l'éditeur et son aperçu */
    const prevOf = el => el.closest?.('.h-dg-dlg')?.querySelector('[data-dg-preview]') || null;
    let vlinkPref = true; // ⛓ Rester lié : coché par défaut (pas gardé : un choix du moment)
    function bind(el, api, sig) {
        const keyOf = t => t.closest?.('[data-cq-row]')?.dataset.cqRow || '';
        el.addEventListener('click', e => {
            const t = e.target; if (!t.closest?.('[data-cq-pane]')) return;
            const s = api.spec(), k = keyOf(t);
            if (t.closest('[data-cq-more]')) { const b = t.closest('[data-cq-more]'), box = b.closest('[data-cq-row]')?.querySelector('[data-cq-morebox]'); if (box) { box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); if (box.hidden) openMore.delete(k); else openMore.add(k); } return; }
            if (t.closest('[data-cq-eye]') && k) { const on = !shown(s.o || {}, k); return edit(api, c => { const L = L0(c, k); if (OFF.has(k)) L.on = on ? 1 : 0; else L.h = on ? 0 : 1; }, i18n(on ? 'Calque montré : {n}' : 'Calque masqué : {n}', {n: nameOf(s, k)})); }
            if (t.closest('[data-cq-lock]') && k) { const on = !lay(s.o || {}, k).k; return edit(api, c => { L0(c, k).k = on ? 1 : 0; }, i18n(on ? 'Calque verrouillé : {n}' : 'Calque déverrouillé : {n}', {n: nameOf(s, k)})); }
            const mv = t.closest('[data-cq-up],[data-cq-down]');
            if (mv && k) { const keys = layerKeys(s), i = keys.indexOf(k), j = i + (mv.matches('[data-cq-up]') ? 1 : -1); if (i < 0 || j < 0 || j >= keys.length) return; // la liste est montrée du dessus vers le fond
                [keys[i], keys[j]] = [keys[j], keys[i]]; edit(api, c => { c.ord = keys; }, i18n('Ordre des calques changé'));
                setTimeout(() => el.querySelector(`[data-cq-row="${CSS.escape(k)}"] ${mv.matches('[data-cq-up]') ? '[data-cq-up]' : '[data-cq-down]'}:not([disabled])`)?.focus(), 0); return; }
            if (t.closest('[data-cq-home]') && k) return edit(api, c => { const L = L0(c, k); delete L.dx; delete L.dy; }, i18n('Remis à sa place : {n}', {n: nameOf(s, k)}));
            if (t.closest('[data-cq-seareset]')) return edit(api, c => { delete c.sea; }, i18n('Mer comme avant'));
            const um = t.closest('[data-cq-unmask]'); if (um) { const i = Number(um.dataset.cqUnmask); return edit(api, c => { if (Array.isArray(c.masks)) c.masks.splice(i, 1); }, i18n('Partie de la carte montrée de nouveau')); }
            const mk = t.closest('[data-cq-mask]'); if (mk) { const pv = prevOf(el); if (!pv) return; if (pv._cqMask?.mode === mk.dataset.cqMask) stopMask(pv); else startMask(pv, mk.dataset.cqMask, el); return; }
            if (t.closest('[data-cq-reset]')) return edit(api, c => { Object.keys(c).forEach(x => delete c[x]); }, i18n('Calques remis comme au départ'));
            if (t.closest('[data-cq-carte]')) { const C = ext.carteLibre; if (C) C.open(C.fromDiagram(clone(s), api.name?.() || ''), {from: {kind: 'diagram'}}); return; }
            if (t.closest('[data-cq-vector]')) { toVector(clone(s), {name: api.name?.() || s.o?.title || '', id: api.id?.() || 0, linked: vlinkPref}); return; }
        }, sig);
        el.addEventListener('change', e => {
            const t = e.target; if (!t.closest?.('[data-cq-pane]')) return; const k = keyOf(t);
            if (t.matches('[data-cq-vlink]')) { vlinkPref = t.checked; return; }
            if (t.matches('[data-cq-font]') && k) return edit(api, c => { L0(c, k).f = t.value; }, i18n('Police changée'));
            if (t.matches('[data-cq-size]') && k) return edit(api, c => { const v = Number(t.value); L0(c, k).s = Math.abs(v - 1) < .01 ? 0 : v; }, i18n('Taille du texte changée'));
            const bdr = t.closest('[data-cq-bd]');
            if (bdr) { const lv = bdr.dataset.cqBd; return edit(api, c => { c.bd = c.bd || {}; const b = c.bd[lv] = c.bd[lv] || {}; if (t.matches('[data-cq-bdc]') && hexOk(t.value)) b.c = t.value; if (t.matches('[data-cq-bdw]')) b.w = Number(t.value) || 0; }, i18n('Frontières changées')); }
            if (t.matches('[data-cq-sea]') && hexOk(t.value)) return edit(api, c => { c.sea = t.value; }, i18n('Couleur de la mer changée'));
            if (t.matches('[data-cq-insh]')) return edit(api, c => { c.ins = c.ins || {}; c.ins.sh = t.checked ? 1 : 0; }, i18n('Ombre des vignettes changée'));
            if (t.matches('[data-cq-infc]') && hexOk(t.value)) return edit(api, c => { c.ins = c.ins || {}; c.ins.fc = t.value; }, i18n('Cadre des vignettes changé'));
            if (t.matches('[data-cq-infw]')) return edit(api, c => { c.ins = c.ins || {}; c.ins.fw = Number(t.value) || 0; }, i18n('Cadre des vignettes changé'));
            if (t.matches('[data-cq-paper]')) return edit(api, c => { c.paper = t.checked ? 1 : 0; }, i18n(t.checked ? 'Fond « papier ancien »' : 'Fond comme avant'));
        }, sig);
        el.addEventListener('toggle', e => { if (e.target?.matches?.('[data-cq-sub="plus"]')) plusOpen = e.target.open; }, {...(sig || {}), capture: true});
        el.addEventListener('keydown', e => { if (e.key === 'Escape' && el.querySelector('[data-cq-mask][aria-pressed="true"]')) { const pv = prevOf(el); if (pv) stopMask(pv); } }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({
        id: 'calques', title: `🗂 ${i18n('Calques')}`, when: isMap,
        hint: i18n('Chaque élément de la carte : le masquer, le verrouiller, le dessiner au-dessus ou dessous, changer sa police. Gardé avec ce diagramme et dans ses exports.'),
        html, bind,
    });

    /* ═════════ Sur l'aperçu : glisser, verrouillé, cacher une partie ═════════ */
    const MOVE_SEL = '[data-cq="echelle"], [data-cq="nord"], [data-cq="legende"], .dg-legend, .dg-title, .dg-subtitle, .dg-src';
    const keyOfNode = n => (n.matches('[data-cq="echelle"]') ? 'echelle' : n.matches('[data-cq="nord"]') ? 'nord' : n.matches('[data-cq="legende"], .dg-legend') ? 'legende' : n.matches('.dg-src') ? 'source' : 'titre');
    const svgK = svg => { const vb = svg.viewBox?.baseVal, r = svg.getBoundingClientRect(); return vb && vb.width && r.width ? vb.width / r.width : 1; };
    function startMask(prev, mode, pane) {
        stopMask(prev); prev._cqMask = {mode, pts: [], pane};
        pane?.querySelectorAll('[data-cq-mask]').forEach(b => { const on = b.dataset.cqMask === mode; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-active', on); });
        const h = pane?.querySelector('[data-cq-maskhint]'); if (h) { h.hidden = false; h.textContent = i18n(mode === 'r' ? 'Glisse sur la carte pour tracer le rectangle à cacher (Échap : arrêter).' : 'Clique les coins de la forme sur la carte ; double-clic ou clic sur le premier point pour finir (Échap : arrêter).'); }
        prev.classList.add('h-cq-tracing');
    }
    function stopMask(prev) {
        const m = prev._cqMask; prev._cqMask = null; prev.classList.remove('h-cq-tracing'); prev.querySelectorAll('[data-cq-draft]').forEach(n => n.remove());
        const pane = m?.pane; pane?.querySelectorAll('[data-cq-mask]').forEach(b => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-active'); }); const h = pane?.querySelector('[data-cq-maskhint]'); if (h) h.hidden = true;
    }
    /** un point de la souris → fraction de la carte (0 à 1) et point du dessin */
    const mapFrac = (prev, e) => { const svg = prev.querySelector('svg'), hit = svg?.querySelector('[data-geo-map] [data-geo-hit]'); if (!hit) return null; const r = hit.getBoundingClientRect(); if (!r.width || !r.height) return null; return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    const draftAt = (prev, pts, closed) => {
        const svg = prev.querySelector('svg'), hit = svg?.querySelector('[data-geo-map] [data-geo-hit]'); if (!hit) return;
        let d = svg.querySelector('[data-cq-draft]'); if (!d) { d = document.createElementNS(SVGNS, 'polygon'); d.setAttribute('data-cq-draft', '1'); d.setAttribute('fill', '#055dff'); d.setAttribute('fill-opacity', '.18'); d.setAttribute('stroke', '#055dff'); d.setAttribute('stroke-width', '1.5'); d.setAttribute('stroke-dasharray', '4 3'); d.setAttribute('pointer-events', 'none'); hit.parentNode.appendChild(d); }
        const w = Number(hit.getAttribute('width')), h = Number(hit.getAttribute('height'));
        d.setAttribute('points', pts.map(([x, y]) => `${r1(x * w)},${r1(y * h)}`).join(' ')); void closed;
    };
    function addMask(prev, m) { const api = prev._cqApi; if (!api) return; stopMask(prev); edit(api, c => { c.masks = Array.isArray(c.masks) ? c.masks : []; c.masks.push(m); }, i18n('Partie de la carte cachée')); api.repaintPerso?.(); }
    function afterDraw(prev, shownSpec, api) {
        if (!hasDoc || !prev) return;
        prev._cqApi = api;
        // les lignes des calques absents de cette carte : grisées
        const pane = prev.closest('.h-dg-dlg')?.querySelector('[data-cq-pane]'), svg = prev.querySelector('svg');
        if (pane && svg) pane.querySelectorAll('[data-cq-row]').forEach(r => { const k = r.dataset.cqRow; const abs = !OFF.has(k) && shown(api.spec().o || {}, k) && !nodesOf(svg, k).length; r.classList.toggle('is-absent', abs); r.title = abs ? i18n('Pas sur cette carte pour l’instant') : ''; });
        if (prev._cqBound) return; prev._cqBound = true;
        let drag = null;
        const ro = () => kiosk();
        prev.addEventListener('pointerdown', e => {
            const a = prev._cqApi; if (!a || e.button !== 0 || !isMap(a.spec())) return;
            const M = prev._cqMask;
            if (M) { const f = mapFrac(prev, e); if (!f) return; e.stopPropagation(); e.preventDefault(); prev._cqSwallow = Date.now();
                if (M.mode === 'r') { drag = {mask: true, f0: f, f1: f, id: e.pointerId}; try { prev.setPointerCapture(e.pointerId); } catch (_) {} return; }
                const first = M.pts[0], r = prev.querySelector('[data-geo-map] [data-geo-hit]')?.getBoundingClientRect();
                if (first && M.pts.length >= 3 && r && Math.hypot((f[0] - first[0]) * r.width, (f[1] - first[1]) * r.height) < 10) return addMask(prev, {t: 'p', p: M.pts.map(p => p.map(v => Math.round(v * 1e4) / 1e4))});
                M.pts.push(f); draftAt(prev, M.pts); return; }
            const locked = e.target.closest?.('[data-cq-lock]');
            if (locked && prev.contains(locked)) { e.stopPropagation(); e.preventDefault(); toast(i18n('🔒 Ce calque est verrouillé : déverrouille-le dans 🗂 Calques.')); return; }
            if (ro()) return;
            const lab = e.target.closest?.('[data-cq-lab]'), mv = lab ? null : e.target.closest?.(MOVE_SEL);
            const el = lab || (mv ? (mv.closest('[data-cq-move]') || mv) : null); if (!el || !prev.contains(el)) return;
            e.stopPropagation(); e.preventDefault();
            drag = {el, lab: lab ? lab.dataset.cqLab : '', key: lab ? 'etiq' : keyOfNode(mv), x0: e.clientX, y0: e.clientY, t0: el.getAttribute('transform') || '', k: svgK(prev.querySelector('svg')), moved: false, id: e.pointerId};
            try { prev.setPointerCapture(e.pointerId); } catch (_) {}
        }, true);
        prev.addEventListener('pointermove', e => {
            if (!drag) return;
            if (drag.mask) { const f = mapFrac(prev, e); if (!f) return; drag.f1 = f; const [a, b] = [drag.f0, f]; draftAt(prev, [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]]); e.stopPropagation(); return; }
            const dx = (e.clientX - drag.x0) * drag.k, dy = (e.clientY - drag.y0) * drag.k;
            if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 3) return; drag.moved = true; e.stopPropagation();
            drag.el.setAttribute('transform', `translate(${r1(dx)} ${r1(dy)}) ${drag.t0}`.trim()); drag.dx = dx; drag.dy = dy;
        }, true);
        const end = e => {
            if (!drag) return; const d = drag; drag = null; try { prev.releasePointerCapture(d.id); } catch (_) {}
            e.stopPropagation();
            const a = prev._cqApi; if (!a) return;
            if (d.mask) { const [p, q] = [d.f0, d.f1]; if (Math.abs(q[0] - p[0]) < .01 || Math.abs(q[1] - p[1]) < .01) { prev.querySelectorAll('[data-cq-draft]').forEach(n => n.remove()); return; } return addMask(prev, {t: 'r', p: [p, q].map(x => x.map(v => Math.round(v * 1e4) / 1e4))}); }
            if (!d.moved) return;
            if (d.lab) edit(a, c => { c.labs = c.labs && typeof c.labs === 'object' ? c.labs : {}; const o0 = Array.isArray(c.labs[d.lab]) ? c.labs[d.lab] : [0, 0]; c.labs[d.lab] = [r1(o0[0] + d.dx), r1(o0[1] + d.dy)]; }, i18n('Nom déplacé : {n}', {n: d.lab}));
            else edit(a, c => { const L = L0(c, d.key); L.dx = r1((Number(L.dx) || 0) + d.dx); L.dy = r1((Number(L.dy) || 0) + d.dy); }, i18n('Déplacé : {n}', {n: nameOf(a.spec(), d.key)}));
            a.repaintPerso?.();
        };
        prev.addEventListener('pointerup', end, true);
        // pendant un tracé (et le clic qui le finit) : la carte ne réagit pas au clic (fiche d'une zone…)
        prev.addEventListener('click', e => { if (prev._cqMask || Date.now() - (prev._cqSwallow || 0) < 600) { e.stopPropagation(); e.preventDefault(); } }, true);
        prev.addEventListener('pointercancel', () => { if (drag?.el) drag.el.setAttribute('transform', drag.t0); drag = null; prev.querySelectorAll('[data-cq-draft]').forEach(n => n.remove()); }, true);
        prev.addEventListener('dblclick', e => { const M = prev._cqMask; if (!M || M.mode !== 'p') return; e.stopPropagation(); e.preventDefault(); const pts = M.pts.filter((p, i, arr) => !i || Math.hypot(p[0] - arr[i - 1][0], p[1] - arr[i - 1][1]) > .002); if (pts.length >= 3) addMask(prev, {t: 'p', p: pts.map(p => p.map(v => Math.round(v * 1e4) / 1e4))}); }, true);
    }
    // Échap arrête un tracé : UNE seule écoute pour toute l'app (une par aperçu ouvert gardait chaque éditeur fermé en mémoire)
    if (hasDoc) document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const prev = [...document.querySelectorAll('.h-cq-tracing')].find(p => p._cqMask && p.isConnected); if (prev) { e.stopPropagation(); stopMask(prev); } }, true);
    const hookAfterDraw = () => { const P = ext.diagramPerso; if (!P?.afterDraw || P.afterDraw.__cq) return !!P; const before = P.afterDraw;
        P.afterDraw = function (prev, s, api) { const r = before.call(this, prev, s, api); try { if (isMap(api?.spec?.() || s)) afterDraw(prev, s, api); } catch (e) { console.error(e); } return r; }; P.afterDraw.__cq = true; return true; };

    /* ═════════ B : « 🖌 Dessiner cette carte » avec les zooms et les îles ═════════ */
    const b64 = s => { try { return btoa(unescape(encodeURIComponent(s))); } catch (_) { return ''; } };
    /** les vignettes d'une carte des diagrammes → un calque image chacune (les îles : un seul calque) dans la Carte à dessiner */
    function insetLayers(spec, dspec) {
        const K = R()?.KINDS?.[dspec?.kind]; if (!K?.render || typeof DOMParser === 'undefined') return spec;
        let out = null; try { out = K.render(dspec, 900, 12); } catch (_) { out = null; }
        const gw = Number(out?.geo?.w), gh = Number(out?.geo?.h); if (!out?.svg || !(gw > 0 && gh > 0)) return spec;
        const doc = new DOMParser().parseFromString(`<svg xmlns="${SVGNS}">${out.svg}</svg>`, 'image/svg+xml'); if (doc.querySelector('parsererror')) return spec;
        const zooms = [...doc.querySelectorAll('[data-geo-zoom][data-geo-inset]')], isles = [...doc.querySelectorAll('[data-geo-isle]')]; if (!zooms.length && !isles.length) return spec;
        const C = ext.carteLibre, Wv = Number(spec.view?.width) || 900, Hv = clamp(Math.round(Wv * gh / gw), 150, 4000); spec.view.height = Hv;
        const pr = C.project(spec.view.bbox, Wv, Hv, spec.view.projection), font = R().FONT || 'sans-serif', ser = new XMLSerializer();
        const box = n => { const rc = n.querySelector(':scope > rect'); return [Number(n.getAttribute('data-x')) || tr(n)[0], Number(n.getAttribute('data-y')) || tr(n)[1], Number(rc?.getAttribute('width')) || 0, Number(rc?.getAttribute('height')) || 0]; };
        const toLayer = (nodes, name, idx) => {
            const bs = nodes.map(box).filter(b => b[2] > 0 && b[3] > 0); if (!bs.length) return null;
            const x0 = Math.min(...bs.map(b => b[0])), y0 = Math.min(...bs.map(b => b[1])), x1 = Math.max(...bs.map(b => b[0] + b[2])), y1 = Math.max(...bs.map(b => b[1] + b[3]));
            const inner = nodes.map((n, i) => { const c = n.cloneNode(true); c.setAttribute('transform', `translate(${r1(bs[i][0] - x0)} ${r1(bs[i][1] - y0)})`); return ser.serializeToString(c); }).join('');
            const svg = `<svg xmlns="${SVGNS}" viewBox="0 0 ${r1(x1 - x0)} ${r1(y1 - y0)}" width="${r1(x1 - x0)}" height="${r1(y1 - y0)}" font-family="${esc(font)}">${inner}</svg>`, data = b64(svg); if (!data) return null;
            const a = pr.inv(x0 / gw * Wv, y0 / gh * Hv), b = pr.inv(x1 / gw * Wv, y1 / gh * Hv);
            return {id: `cq${Date.now().toString(36)}${idx}`, type: 'image', name, source: null, visible: true, locked: false, opacity: 1, blend: 'normal', style: {href: `data:image/svg+xml;base64,${data}`, bbox: [a[0], b[1], b[0], a[1]]}};
        };
        const add = [];
        if (isles.length) add.push(toLayer(isles, i18n('Îles et outre-mer'), 'i'));
        zooms.forEach((z, i) => { const t = z.querySelector(':scope > text')?.textContent || i18n('Zoom {n}', {n: i + 1}); add.push(toLayer([z], i18n('Zoom : {t}', {t}), 'z' + i)); });
        spec.layers = [...(spec.layers || []), ...add.filter(Boolean)];
        return C.normalize ? C.normalize(spec) : spec;
    }
    const wrapCarteLibre = () => { const C = ext.carteLibre; if (!C?.fromDiagram || C.fromDiagram.__cq) return !!C; const before = C.fromDiagram;
        C.fromDiagram = function (dspec, name = '') { const s = before.call(this, dspec, name); try { return insetLayers(s, dspec); } catch (e) { console.error(e); return s; } }; C.fromDiagram.__cq = true; return true; };

    /* ═════════ B : ✏ dans le Dessin vectoriel, ⛓ lié ═════════ */
    const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + s.length; };
    /** l'empreinte des chiffres d'un diagramme (après relecture : les données de l'app comptent aussi) */
    const dataSig = s => { const {o, ...rest} = s || {}; const oo = {...(o || {})}; delete oo.cq; delete oo.title; delete oo.subtitle; delete oo.source; let own = ''; try { own = String(R()?.KINDS?.[rest.kind]?.dataSig?.(s) || ''); } catch (_) {} // kind.dataSig(spec) : une sorte dont les données ne sont pas dans rows (📈 Diagramme en code : le texte dessiné)
        return hash(JSON.stringify({rest: {kind: rest.kind, rows: rest.rows, series: rest.series, places: rest.places, sets: rest.sets, events: rest.events}, o: oo, ...(own ? {own} : {})})); };
    /** l'empreinte d'un groupe tel qu'il est dans le dessin, ramené à sa place d'origine (déplacer ou agrandir le tout n'est pas une retouche) */
    function sigOf(g, fr = {x: 0, y: 0}, k = 1) {
        const VI = ext.vectorInternals, c = clone(g);
        if (VI?.mapObj && (fr.x || fr.y || Math.abs(k - 1) > 1e-9)) { try { VI.mapObj(c, (x, y) => [(x - fr.x) / k, (y - fr.y) / k], 1 / k); } catch (_) {} }
        return hash(JSON.stringify(c, (key, v) => (key === 'id' || key === 'dgSig' || key === 'dgKey' || key === 'dgData' ? undefined : typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
    }
    const vuid = () => 'cqv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    /** le diagramme en un groupe du vectoriel : un sous-groupe nommé par élément (fond, carte, chaque calque) */
    async function buildGroup(spec, {name = '', id = 0, linked = true} = {}) {
        const I = ext.diagramsInternals, VI = ext.vectorInternals; if (!VI?.importSvgText) throw new Error(i18n('Le Dessin vectoriel n’est pas chargé.'));
        let s0 = spec; try { s0 = I?.resolveLive ? await I.resolveLive(spec) : spec; } catch (_) { s0 = spec; }
        // un fond pas encore chargé (carte colorée) : on attend qu'il arrive
        for (let i = 0; i < 40 && /data-geo-wait=/.test(R().svg(s0)); i++) await new Promise(r => setTimeout(r, 150));
        const o = s0.o || {}, s1 = {...s0, o: {...o, cq: {...(cqOf(o) || {}), ord: layerKeys(s0)}}};
        // 🎨 chaque morceau du dessin (une barre, un nom, une ville) arrive avec son nom : on le retrouve dans la liste des objets (app-refaire-core.js)
        const mk = R().marked ? R().marked(() => R().svg(s1)) : null, svg = mk ? mk.out : R().svg(s1), doc = new DOMParser().parseFromString(svg, 'image/svg+xml'), top = doc.documentElement;
        if (mk?.pieces.length) { const nm = new Map(mk.pieces.map(p => [p.key, p.name])); top.querySelectorAll('[data-rk]').forEach(n => { const v = nm.get(n.getAttribute('data-rk')); if (v && !n.hasAttribute('data-pn')) n.setAttribute('data-pn', v); n.removeAttribute('data-rk'); }); }
        const vb = String(top.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), W = vb[2] || 900, H = vb[3] || 600;
        const ser = new XMLSerializer(), defs = [...top.querySelectorAll('defs')].map(d => ser.serializeToString(d)).join('');
        const head = `<svg xmlns="${SVGNS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${esc(top.getAttribute('font-family') || '')}" color="${esc(top.getAttribute('color') || '#1d1d1f')}">`;
        const take = nodes => { const h = nodes.map(n => ser.serializeToString(n)).join(''); nodes.forEach(n => n.remove()); return h; };
        const layers = [...top.querySelectorAll(':scope > [data-cq-layer]')].map(n => [n.getAttribute('data-cq-layer'), take([n])]);
        const fond = take([...top.querySelectorAll(':scope > rect.dg-bg, :scope > [data-cq-paper]')]);
        top.querySelectorAll(':scope > desc, :scope > style, :scope > title, :scope > defs').forEach(n => n.remove());
        const carte = take([...top.children]);
        const part = (key, inner) => { if (!inner) return null; let objs = []; try { objs = VI.importSvgText(head + defs + inner + '</svg>'); } catch (_) { objs = []; } if (!objs.length) return null;
            const g = {id: vuid(), type: 'group', name: `${ICONS[key] || (key.startsWith('zoom:') ? '🔍' : '')} ${nameOf(s0, key)}`.trim(), children: objs, dgKey: key, dgData: DATA(key)}; g.dgSig = sigOf(g); return g; };
        const kids = [part('fond', fond), part('carte', carte), ...layers.map(([k, h]) => part(k, h))].filter(Boolean);
        const map = isMap(s0), nm = String(name || o.title || i18n(map ? 'Carte' : 'Diagramme')).slice(0, 120), lk = !!linked && Number(id) > 0;
        const group = {id: vuid(), type: 'group', name: `${map ? '🗺' : '📊'} ${nm}`, clip: {id: vuid(), type: 'svgpath', name: i18n('Cadre'), d: `M0 0H${W}V${H}H0Z`, fill: '#000000', stroke: 'none', sw: 0}, children: kids,
            diagLink: {id: Number(id) || 0, linked: lk, sig: dataSig(s0), w: W, h: H, name: nm}};
        return {group, w: W, h: H};
    }
    async function toVector(spec, {name = '', id = 0, linked = true} = {}) {
        if (!ext.openVectorEditor) { toast(i18n('Le Dessin vectoriel n’est pas chargé.'), 'error'); return null; }
        try {
            const r = await buildGroup(spec, {name, id, linked});
            if (linked && !(Number(id) > 0)) toast(i18n('Enregistre d’abord le diagramme pour que le dessin reste lié : celui-ci est figé.'));
            busy = true; const V = await ext.openVectorEditor({name: r.group.diagLink.name, doc: {w: r.w, h: r.h, bg: '#ffffff', objs: [r.group]}}); setTimeout(() => { busy = false; }, 600);
            toast(r.group.diagLink.linked ? i18n('⛓ Ouvert dans le Dessin vectoriel, lié au diagramme : ses groupes de données suivront les chiffres.') : i18n('Ouvert dans le Dessin vectoriel.'));
            return V;
        } catch (e) { busy = false; toast(e.message || String(e), 'error'); return null; }
    }
    const walk = (arr, fn) => { for (const o of arr || []) { fn(o); if (Array.isArray(o.children)) walk(o.children, fn); } };
    const linkedGroups = V => { const out = []; walk(V?.doc?.objs, o => { if (o?.type === 'group' && o.diagLink && typeof o.diagLink === 'object') out.push(o); }); return out; };
    /** le petit choix quand un groupe de données a été retouché à la main : 'keep' | 'over' | null (plus tard) */
    function choose(names, diagName) {
        return new Promise(ok => {
            const d = document.createElement('dialog'); d.className = 'h-cq-choice'; d.setAttribute('aria-labelledby', 'h-cq-choice-t');
            d.innerHTML = `<h3 id="h-cq-choice-t">${esc(i18n('⛓ Le diagramme a changé'))}</h3><p>${esc(i18n('Les chiffres de « {n} » ont changé. Tu as retouché à la main :', {n: diagName || ''}))}</p><ul>${names.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
                <p class="h-cq-acts"><button type="button" class="button small" data-cq-ch="keep">${esc(i18n('✋ Garder mes retouches'))}</button><button type="button" class="button small secondary" data-cq-ch="over">${esc(i18n('↻ Remplacer par les nouveaux chiffres'))}</button><button type="button" class="button small secondary" data-cq-ch="later">${esc(i18n('Plus tard'))}</button></p>
                <p class="ui-hint">${esc(i18n('Les autres groupes se mettent à jour ; ce que tu as dessiné à côté reste.'))}</p>`;
            document.body.appendChild(d);
            const done = v => { d.close(); d.remove(); ok(v); };
            d.addEventListener('click', e => { const b = e.target.closest('[data-cq-ch]'); if (b) done(b.dataset.cqCh === 'later' ? null : b.dataset.cqCh); });
            d.addEventListener('cancel', e => { e.preventDefault(); done(null); });
            try { d.showModal(); } catch (_) { d.setAttribute('open', ''); }
            setTimeout(() => d.querySelector('[data-cq-ch="keep"]')?.focus(), 0);
        });
    }
    const syncing = new Set();
    /** un groupe lié : refait avec les chiffres d'aujourd'hui (force : même s'ils n'ont pas changé, même délié) */
    async function syncGroup(V, G0, {force = false} = {}) {
        const link = G0?.diagLink; if (!V || !link?.id || (!link.linked && !force) || syncing.has(G0.id)) return 'skip';
        syncing.add(G0.id);
        try {
            const I = ext.diagramsInternals, VI = ext.vectorInternals; await I.list(true); const d = I.byId(link.id); if (!d) return 'gone';
            const built = await buildGroup(I.specOf(d), {name: d.name, id: d.id, linked: link.linked});
            if (!force && built.group.diagLink.sig === link.sig) return 'same';
            const fr = VI.rbox(G0), k = (fr.w || link.w) / (link.w || fr.w || 1);
            const place = g => { VI.mapObj(g, (x, y) => [fr.x + x * k, fr.y + y * k], k); return g; };
            const kids0 = G0.children || [], touched = kids0.filter(c => c.dgData && c.dgSig && sigOf(c, fr, k) !== c.dgSig);
            let mode = 'over';
            if (touched.length) { mode = await choose(touched.map(c => c.name), d.name); if (!mode) return 'later'; }
            const fresh = new Map(built.group.children.map(c => [c.dgKey, c])), kids = [];
            kids0.forEach(c => {
                if (!c.dgKey || !c.dgData) { kids.push(c); fresh.delete(c.dgKey); return; } // dessiné à la main, titre, source… : gardés
                const nw = fresh.get(c.dgKey); fresh.delete(c.dgKey);
                if (mode === 'keep' && touched.includes(c)) { kids.push(c); return; }
                if (nw) { const g = place(nw); g.dgSig = sigOf(g, fr, k); kids.push(g); }
            });
            fresh.forEach(c => { if (c.dgData) { const g = place(c); g.dgSig = sigOf(g, fr, k); kids.push(g); } }); // un nouveau zoom…
            const cur = (() => { let f = null; walk(V.doc?.objs, o => { if (o.id === G0.id) f = o; }); return f; })() || G0;
            const G = {...cur, children: kids, diagLink: {...link, sig: built.group.diagLink.sig, name: d.name}};
            V.replace?.(G0.id, G, i18n('Dessin mis à jour avec le diagramme'));
            undoToast(mode === 'keep' ? i18n('⛓ Dessin mis à jour ; tes retouches sont gardées') : i18n('⛓ Dessin mis à jour avec les chiffres du diagramme'), () => V.cmd?.('undo'));
            return mode === 'keep' ? 'kept' : 'updated';
        } catch (e) { console.error(e); return 'error'; } finally { syncing.delete(G0.id); }
    }
    let busy = false;
    async function syncAll(only = 0) {
        const V = ext.vectorCurrent; if (!V?.doc || !V.dlg?.isConnected) return [];
        const out = []; for (const G of linkedGroups(V)) { if (G.diagLink.linked && (!only || Number(G.diagLink.id) === Number(only))) out.push(await syncGroup(V, G)); }
        return out;
    }
    /** dans le panneau ⓘ du vectoriel : lié ou délié, mettre à jour, délier / relier */
    function vectorPane(o) {
        const L = o.diagLink || {}, lk = !!L.linked;
        return `<div class="h-cq-vx" data-cq-vx="${esc(o.id)}"><p>${esc(lk ? i18n('⛓ Lié au diagramme « {n} » : ses groupes de données suivent les chiffres.', {n: L.name || ''}) : i18n('⛓ Délié du diagramme « {n} » : le dessin ne bouge plus.', {n: L.name || ''}))}</p>
            <p class="h-cq-acts">${L.id ? `<button type="button" class="button small secondary" data-cq-vx-sync>${esc(i18n('↻ Mettre à jour maintenant'))}</button>` : ''}${L.id ? `<button type="button" class="button small secondary" data-cq-vx-link="${lk ? 'off' : 'on'}">${esc(i18n(lk ? '⛓ Délier' : '⛓ Relier'))}</button>` : ''}</p></div>`;
    }
    function setLinked(V, oid, on) {
        let G = null; walk(V?.doc?.objs, o => { if (o.id === oid) G = o; }); if (!G?.diagLink) return false;
        const nG = {...G, diagLink: {...G.diagLink, linked: !!on}};
        V.replace?.(G.id, nG, i18n(on ? 'Relié au diagramme' : 'Délié du diagramme'));
        undoToast(on ? i18n('⛓ Relié : le dessin suit de nouveau le diagramme') : i18n('⛓ Délié : le dessin ne suit plus le diagramme'), () => V.cmd?.('undo'));
        return true;
    }
    if (hasDoc) {
        document.addEventListener('click', e => {
            const b = e.target.closest?.('[data-cq-vx-sync],[data-cq-vx-link]'); if (!b) return; const box = b.closest('[data-cq-vx]'), V = ext.vectorCurrent; if (!box || !V) return;
            e.preventDefault(); const oid = box.dataset.cqVx;
            if (b.matches('[data-cq-vx-link]')) { const on = b.dataset.cqVxLink === 'on'; setLinked(V, oid, on); if (on) { let G = null; walk(V.doc?.objs, o => { if (o.id === oid) G = o; }); if (G) syncGroup(V, G); } return; }
            let G = null; walk(V.doc?.objs, o => { if (o.id === oid) G = o; }); if (G) syncGroup(V, G, {force: true}).then(r => { if (r === 'same') toast(i18n('Le dessin est déjà à jour.')); });
        });
        // le diagramme vient d'être enregistré : un dessin ouvert qui lui est lié se met à jour
        document.addEventListener('lcnda:diagram-saved', e => { const id = Number(e?.detail?.id) || 0; if (id) setTimeout(() => syncAll(id), 50); });
        // un dessin qui s'ouvre (n'importe où dans l'app) : ses groupes liés se mettent à jour
        const watchOpen = () => { try { new MutationObserver(ms => { if (busy) return; if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && n.classList?.contains('vx-dlg')))) setTimeout(() => { if (!busy) syncAll(); }, 400); }).observe(document.body, {childList: true}); } catch (_) {} };
        if (document.body) watchOpen(); else document.addEventListener('DOMContentLoaded', watchOpen);
    }

    /* ═════════ Branchements ═════════ */
    const install = () => { installFinish(); hookAfterDraw(); wrapCarteLibre(); };
    install();
    if (hasDoc) { document.addEventListener('DOMContentLoaded', install); document.addEventListener('lcnda:carte-libre-ready', install); root.addEventListener?.('load', install); }
    ext.diagramCalques = {apply, layerKeys, nameOf, shown, tidy, html, toVector, buildGroup, syncGroup, syncAll, vectorPane, setLinked, insetLayers, dataSig, sigOf, scaleSvg, northSvg, nodesOf};
})();
