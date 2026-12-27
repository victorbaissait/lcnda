/* LCNDA — 📊 Diagrammes : quatre ajouts (maquette validée docs/design/diagrammes-theme-survol-web.html).
 *  1. 🌗 Clair ou sombre : « Comme l’app » (au départ, conseillé), « Toujours clair », « Toujours sombre ». Seuls le fond, les textes
 *     et le quadrillage changent (les couleurs des séries restent) ; le contraste des textes est vérifié tout seul. Fait À L’ÉCRAN
 *     seulement (classes + feuille de style @media screen) : l’impression et les exports restent clairs, sauf « À l’export : comme
 *     à l’écran » (exportSvg). Suit le thème de l’app en direct (data-theme de <html>).
 *  2. 🎨 Un style de départ pour chaque sorte (colonnes et barres, camemberts et anneaux, cartes, arbres et éventails, courbes) :
 *     un diagramme sans style à lui prend celui de sa sorte (heritage-diagram-perso.js : defFor → ext.diagramKindStyle) ;
 *     « 💾 Ce style pour cette sorte » (⚙️ Personnaliser → 🎨 Style) et « ↺ Tout comme au départ » (↶ Annuler).
 *  3. 🖱 Les chiffres au survol, partout : la valeur, le pourcentage, jusqu’à 3 personnes puis « et N autres » ; souris, doigt,
 *     clavier (Tab sur chaque barre, part, point ; le lecteur d’écran lit la même chose). Jamais les vivants ni les fiches
 *     confidentielles (les personnes sont relues par le serveur : api diagram_bulle, comme la 💬 bulle). Rien à l’impression.
 *     ⚙️ Réglages avancés : le pourcentage, les personnes, « un clic ouvre la liste complète » (pas en consultation),
 *     « Montrer aussi les vivants (seulement chez toi) » (non au départ) : envoyé au serveur en ?vivants=1 (survol, liste complète,
 *     💬 bulle, liste des personnes d’une barre : ext.diagramLiving) ; le serveur ne l’écoute que pour le propriétaire — en consultation,
 *     pour un invité du réseau, dans les exports et la page web : jamais. Les fiches confidentielles restent toujours masquées.
 *  4. 🌐 ⤓ Page web (.html) dans ⤓ Exporter : un seul fichier, sans Internet ni suivi (règle CSP default-src 'none'), le dessin,
 *     les chiffres au survol, le zoom, la légende qui cache ou montre une série, titre / source / description pour les lecteurs
 *     d’écran ; seulement des nombres : aucune liste de personnes, aucun numéro de fiche. À côté : « 📐 Améliorer dans l’atelier
 *     de mise en page » (heritage-diagram-plus7.js, toLayout).
 * Réglages : « genealogie-diagrammes-affichage » ({theme, exp, pct, people, click, vivants}) et « genealogie-diagrammes-styles-sortes »
 * ({bars|parts|maps|trees|lines: id d’un style ou {name, v}}) ; page Réglages → Écrans → 📊 Diagrammes (design_diagrams).
 * API : ext.diagramTheme = {settings, save, resolved, applyAll, exportSvg, familyOf, kindStyle, buildPage, FAMS}.
 * Essai : tests/test-diagrammes-theme-survol.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    if (ext.diagramTheme) return;
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const R = () => ext.diagramRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const nf = (n, d = 0) => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr', {maximumFractionDigits: d});
    const kiosk = () => !!(window.LCNDA_GUEST || document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const toast = (m, k) => A()?.toast?.(m, k);
    const undoToast = (m, o) => (A()?.undoToast ? A().undoToast(m, o) : toast(m));
    const ls = {get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } },
        set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }};

    /* ═════════ Les réglages ═════════ */
    const KEY = 'genealogie-diagrammes-affichage', SKEY = 'genealogie-diagrammes-styles-sortes';
    const DEF = {theme: 'auto', exp: 'light', pct: true, people: true, click: false, vivants: false};
    const THEMES = ['auto', 'light', 'dark'], EXPS = ['light', 'screen'];
    /** même règle que lib/settings.php (diagrammes_affichage_clean_value) : seulement les clés connues */
    function clean(v) {
        const s = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, out = {};
        if (THEMES.includes(s.theme)) out.theme = s.theme;
        if (EXPS.includes(s.exp)) out.exp = s.exp;
        ['pct', 'people', 'click', 'vivants'].forEach(k => { if (typeof s[k] === 'boolean') out[k] = s[k]; });
        return out;
    }
    const settings = () => ({...DEF, ...clean(ls.get(KEY))});
    /** 👁 « Montrer aussi les vivants (seulement chez toi) » : le paramètre à joindre aux lectures des personnes (diagram_bulle, diagram_people).
     *  Jamais en consultation ; le serveur, lui, l’ignore de toute façon pour un invité (lib/diagram_bulle.php : dbl_show_living). */
    const livingParam = () => (settings().vivants && !kiosk() ? {vivants: '1'} : {});
    ext.diagramLiving = livingParam;
    function save(patch) {
        const next = clean({...settings(), ...patch}), out = {};
        Object.keys(next).forEach(k => { if (next[k] !== DEF[k]) out[k] = next[k]; });
        ls.set(KEY, Object.keys(out).length ? out : null);
        applyAll(true); syncControls();
    }
    const appDark = () => document.documentElement.dataset.theme === 'dark';
    /** le thème des diagrammes à l’écran : 'light' ou 'dark' */
    const resolved = () => { const t = settings().theme; return t === 'auto' ? (appDark() ? 'dark' : 'light') : t; };

    /* ═════════ 1. 🌗 Clair ou sombre ═════════ */
    const INK = {dark: '#e9edf5', light: '#1d1d1f'}, BG = {dark: '#171a22', light: '#ffffff'};
    /** une couleur → [r, g, b] (0–255) ou null */
    function rgbOf(c) {
        const t = String(c || '').trim().toLowerCase();
        if (t === 'white') return [255, 255, 255]; if (t === 'black') return [0, 0, 0];
        let m = t.match(/^#([0-9a-f]{3,8})$/);
        if (m) { let h = m[1]; if (h.length <= 4) h = h.slice(0, 3).replace(/./g, x => x + x); else h = h.slice(0, 6); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
        m = t.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
        return m ? [+m[1], +m[2], +m[3]] : null;
    }
    const lum = rgb => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(rgb[0]) + .7152 * f(rgb[1]) + .0722 * f(rgb[2]); };
    /** le rapport de contraste (WCAG) entre deux couleurs ; 21 si l’une est illisible (on ne touche à rien) */
    const ratio = (a, b) => { const x = rgbOf(a), y = rgbOf(b); if (!x || !y) return 21; const l1 = lum(x), l2 = lum(y); return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); };
    const grayish = rgb => Math.max(...rgb) - Math.min(...rgb) < 40;
    const DIAGRAM_SVG = ':is(.h-dg-svg, [data-dg-preview], .h-bl-host, .h-dg-embed, .h-dg-big, [data-dgo-svg]) svg[role="img"][color]';
    const OFF = '.ui-export-prev, .h-dg-mini, .h-dg-gallery';
    /** el → vrai s’il est écrit (ou tracé) sur une forme pleine du dessin : une barre, une part, une zone, un panneau… Elle garde sa couleur dans les deux thèmes, donc le texte aussi
     *  (avant, un texte blanc sur un panneau foncé devenait foncé). Il faut un dessin affiché ; au-delà de 9 000 formes, on ne regarde pas (faux partout). Chaque forme n’est mesurée que si l’on en a besoin */
    function poseSur(svg) {
        if (!svg.isConnected || typeof svg.getBBox !== 'function') return () => false;
        let L = null, F = null; const cadres = new Map(), CACHES = ':is(defs, clipPath, mask, pattern, marker, symbol)';
        const boite = (b, m) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const x of [b.x, b.x + b.width]) for (const y of [b.y, b.y + b.height]) { const X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } return [x0, y0, x1, y1]; };
        const commun = (a, b) => (a && b ? [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])] : a || b);
        /** la découpe (clip-path) qui tient ce groupe : une carte dépasse de son cadre, mais ce qui dépasse ne se voit pas */
        const decoupe = g => { if (!g || !svg.contains(g)) return null; if (cadres.has(g)) return cadres.get(g); let r = null;
            try { const id = (String(g.getAttribute('clip-path')).match(/#([^)"']+)/) || [])[1], c = id && svg.querySelector('#' + CSS.escape(id)); if (c && c.getAttribute('clipPathUnits') !== 'objectBoundingBox') { const m = g.getCTM(); for (const k of c.children) { const q = boite(k.getBBox(), m); r = r ? [Math.min(r[0], q[0]), Math.min(r[1], q[1]), Math.max(r[2], q[2]), Math.max(r[3], q[3])] : q; } } } catch (_) { r = null; }
            r = commun(r, decoupe(g.parentElement?.closest('[clip-path]'))); cadres.set(g, r); return r; };
        const mesure = el => { const st = getComputedStyle(el); if (st.fill === 'none' || st.display === 'none') return 0; const m0 = st.fill.startsWith('rgba') && st.fill.match(/,\s*([\d.]+)\)$/), a = (m0 ? Number(m0[1]) : 1) * Number(st.fillOpacity || 1) * Number(st.opacity || 1); if (a < .5) return 0;
            let b, m; try { b = el.getBBox(); m = el.getCTM(); } catch (_) { return 0; } if (!m || !(b.width > 1) || !(b.height > 1)) return 0;
            return {el, m, b: commun(boite(b, m), decoupe(el.closest('[clip-path]'))), droit: el.tagName.toLowerCase() === 'rect' && !m.b && !m.c}; };
        const couvre = (f, x, y) => { if (x < f.b[0] || x > f.b[2] || y < f.b[1] || y > f.b[3]) return false; if (f.droit) return true; try { f.inv = f.inv || f.m.inverse(); const p = svg.createSVGPoint(); p.x = x; p.y = y; return f.el.isPointInFill(p.matrixTransform(f.inv)); } catch (_) { return true; } };
        return el => {
            if (!L) { L = [...svg.querySelectorAll(`:is(rect, path, circle, ellipse, polygon):not([fill="none"], .dg-bg, ${CACHES} *)`)]; if (L.length > 9000) L = []; F = new Array(L.length); } if (!L.length) return false;
            let pts, m; try { m = el.getCTM(); const n = el.tagName.toLowerCase(); // un texte : son milieu ; un trait : deux points dessus
                if (n === 'text' || n === 'tspan' || typeof el.getTotalLength !== 'function') { const b = el.getBBox(); if (!(b.width > 0)) return false; pts = [[b.x + b.width / 2, b.y + b.height / 2]]; }
                else { const t = el.getTotalLength(); if (!(t > 0)) return false; pts = [.3, .7].map(k => { const q = el.getPointAtLength(t * k); return [q.x, q.y]; }); } } catch (_) { return false; } if (!m) return false;
            let a = 0, z = L.length; while (a < z) { const k = (a + z) >> 1; if (el.compareDocumentPosition(L[k]) & 2) a = k + 1; else z = k; } // les formes dessinées avant lui (2 : Node.DOCUMENT_POSITION_PRECEDING)
            return pts.every(([x0, y0]) => { const x = m.a * x0 + m.c * y0 + m.e, y = m.b * x0 + m.d * y0 + m.f; for (let i = a - 1; i >= 0; i--) { const f = F[i] === undefined ? (F[i] = mesure(L[i])) : F[i]; if (f && couvre(f, x, y)) return true; } return false; }); };
    }
    /** ce qu’il faut changer dans un dessin pour ce thème : [{el, attr, value, cls}] — sans rien toucher */
    function plan(svg, mode) {
        if (svg.getAttribute('data-plein') === '1') return {ops: [], bg: BG[mode]}; // une vue d'en haut remplit toute l'image : elle a ses propres couleurs, de jour comme de nuit
        const plat = svg.getAttribute('data-plat') === '1' && ext.vuHaut?.plan, dedans = plat ? el => !!el.closest('[data-pc]') : () => false; // un plan à plat a ses deux jeux de couleurs (V.plan.CLAIR et SOMBRE)
        const ops = [], bgRect = [...svg.children].find(c => c.tagName.toLowerCase() === 'rect' && c.classList.contains('dg-bg'));
        let bg = BG[mode];
        if (bgRect) {
            const f = bgRect.getAttribute('fill'), rgb = rgbOf(f);
            if (rgb && (mode === 'dark' ? lum(rgb) > .4 : lum(rgb) < .2)) ops.push({el: bgRect, attr: 'fill', value: BG[mode], cls: 'lc-th-bg'});
            else if (rgb) bg = f;
        } else if (mode === 'light') ops.push({el: svg, paper: true, cls: 'lc-th-paper'}); // transparent : une feuille blanche derrière
        else ops.push({el: svg, paper: true, cls: 'lc-th-night'});
        const fg = svg.getAttribute('color') || '#1d1d1f';
        const sur = poseSur(svg), change = ratio(fg, bg) < 4.5; if (change) ops.push({el: svg, attr: 'color', value: INK[mode], cls: 'lc-th-fg'});
        let n = 0; if (change) { // l’encre de la page change : un texte de cette encre écrit sur une forme claire du dessin garde la sienne ; un petit dessin dans le dessin suit
            for (const el of svg.querySelectorAll('text:not([fill]), text[fill="currentColor"], tspan[fill="currentColor"]')) { if (++n > 3000) break; if (!dedans(el) && !el.closest('[fill]:not(text, tspan, svg)') && sur(el)) ops.push({el, attr: 'fill', value: fg, cls: 'lc-th-keep'}); }
            svg.querySelectorAll('svg[color]').forEach(el => { if (ratio(el.getAttribute('color'), bg) < 4.5 && !sur(el)) ops.push({el, attr: 'color', value: INK[mode], cls: 'lc-th-fg'}); }); n = 0; }
        for (const el of svg.querySelectorAll('text[fill], tspan[fill]')) {
            if (++n > 3000) break;
            if (dedans(el)) continue; const f = el.getAttribute('fill'), rgb = rgbOf(f);
            if (rgb && grayish(rgb) && ratio(f, bg) < 3 && !sur(el)) ops.push({el, attr: 'fill', value: INK[mode], cls: 'lc-th-tx'});
        }
        n = 0;
        for (const el of svg.querySelectorAll('line[stroke], polyline[stroke], path[stroke][fill="none"]')) {
            if (++n > 3000) break;
            if (dedans(el)) continue; const f = el.getAttribute('stroke'), rgb = rgbOf(f);
            if (rgb && grayish(rgb) && ratio(f, bg) < 1.8 && !sur(el)) ops.push({el, attr: 'stroke', value: INK[mode], cls: 'lc-th-ln'});
        }
        // le liseré blanc : d'une forme, toujours ; d'un texte, seulement s'il passe en encre claire (sinon : clair sur blanc)
        const inked = el => { const f = el.getAttribute('fill') || ''; if (!f || f === 'currentColor') return ratio(fg, bg) < 4.5; const rgb = rgbOf(f); return !!rgb && grayish(rgb) && ratio(f, bg) < 3 && !sur(el); };
        if (mode === 'dark') svg.querySelectorAll('[stroke="#fff"], [stroke="#ffffff"], [stroke="white"]').forEach(el => { if (!dedans(el) && (el.tagName.toLowerCase() !== 'text' || inked(el))) ops.push({el, attr: 'stroke', value: bg, cls: 'lc-th-sep'}); });
        if (plat && mode === 'dark') { const A2 = plat.CLAIR, B2 = plat.SOMBRE, vers = new Map(Object.keys(A2).map(k => [A2[k], B2[k]])); // chaque couleur du plan clair devient celle du plan sombre
            svg.querySelectorAll('[data-pc] [fill], [data-pc] [stroke]').forEach(el => ['fill', 'stroke'].forEach(a => { const c = vers.get(String(el.getAttribute(a) || '').toLowerCase()); if (c) ops.push({el, attr: a, value: c, cls: 'lc-th-plat'}); })); }
        return {ops, bg};
    }
    const TH_CLS = ['lc-th-keep', 'lc-th-plat', 'lc-th-bg', 'lc-th-paper', 'lc-th-night', 'lc-th-fg', 'lc-th-tx', 'lc-th-ln', 'lc-th-sep'];
    function unthemeSvg(svg) {
        if (!svg.hasAttribute('data-lc-th')) return;
        svg.removeAttribute('data-lc-th'); svg.style.removeProperty('--lc-th-bg'); svg.style.removeProperty('--lc-th-ink'); svg.style.removeProperty('--lc-th-fg0');
        svg.querySelectorAll('.' + TH_CLS.join(', .')).forEach(el => el.classList.remove(...TH_CLS)); svg.classList.remove(...TH_CLS);
    }
    /** à l’écran : des classes (la feuille de style ne s’applique qu’à l’écran : l’impression reste claire) */
    function themeSvg(svg, mode) {
        if (svg.getAttribute('data-lc-th') === mode) return;
        unthemeSvg(svg);
        const {ops, bg} = plan(svg, mode);
        svg.style.setProperty('--lc-th-bg', BG[mode]); svg.style.setProperty('--lc-th-ink', INK[mode]); svg.style.setProperty('--lc-th-fg0', rgbOf(svg.getAttribute('color')) ? svg.getAttribute('color') : '#1d1d1f'); svg.style.setProperty('--lc-th-sepc', bg);
        ops.forEach(o => o.el.classList.add(o.cls));
        svg.setAttribute('data-lc-th', mode);
    }
    let raf = 0;
    function applyAll(force = false) {
        const mode = resolved();
        document.querySelectorAll(DIAGRAM_SVG).forEach(svg => {
            if (svg.parentElement?.closest('svg') || svg.closest(OFF)) return;
            if (force) unthemeSvg(svg);
            try { themeSvg(svg, mode); } catch (e) { console.error(e); }
        });
        try { markAll(); } catch (e) { console.error(e); }
    }
    const later = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; applyAll(false); }); };
    /** « À l’export : comme à l’écran » : le même changement écrit dans le fichier (attributs, pas de classes) */
    function exportSvg(svgText, mode = resolved()) {
        if (typeof svgText !== 'string' || !/^\s*<svg\b/.test(svgText)) return svgText;
        const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml'), svg = doc.documentElement;
        if (!svg || svg.tagName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) return svgText;
        // affiché un instant hors de l’écran : pour savoir sur quoi chaque texte est écrit, le navigateur doit le mesurer
        const hors = document.createElement('div'), vrai = document.importNode(svg, true); hors.setAttribute('aria-hidden', 'true'); hors.style.cssText = 'position:absolute;left:-30000px;top:0;width:1600px;opacity:0;pointer-events:none'; hors.appendChild(vrai); document.body.appendChild(hors);
        let ops; try { const A2 = [vrai, ...vrai.querySelectorAll('*')], B2 = [svg, ...svg.querySelectorAll('*')], de = new Map(A2.map((el, i) => [el, B2[i]])); ops = plan(vrai, mode).ops.map(o => ({...o, el: de.get(o.el)})).filter(o => o.el); } finally { hors.remove(); }
        ops.forEach(o => {
            if (o.paper) { const r = doc.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'dg-bg'); r.setAttribute('width', '100%'); r.setAttribute('height', '100%'); r.setAttribute('fill', BG[mode]); const first = [...svg.children].find(c => !/^(title|desc|style|defs)$/i.test(c.tagName)); svg.insertBefore(r, first || null); return; }
            o.el.setAttribute(o.attr, o.value);
            if (o.attr === 'color' && o.el === svg) { const st = svg.getAttribute('style') || ''; svg.setAttribute('style', /color:/.test(st) ? st.replace(/(^|;)\s*color:[^;]*/, `$1color:${o.value}`) : `${st}${st && !st.endsWith(';') ? ';' : ''}color:${o.value}`); }
        });
        return new XMLSerializer().serializeToString(svg);
    }

    /* ═════════ 2. 🎨 Un style de départ pour chaque sorte ═════════ */
    const FAMS = [['bars', '📊', 'Colonnes et barres'], ['parts', '🥧', 'Camemberts et anneaux'], ['maps', '🗺', 'Cartes'], ['trees', '🌳', 'Arbres et éventails'], ['lines', '📈', SENS('Courbes', 'lines')]];
    const LINE_IDS = /^(line|area|dplstep|dplhills|slope|spark|streamgraph|bump)/i, PART_IDS = new Set(['pie', 'donut', 'halfdonut', 'waffle', 'causesun', 'sunburst']);
    const BAR_IDS = new Set(['columns', 'bars', 'stacked', 'stacked100', 'pyramid', 'histogram', 'dplbarline', 'dpldiv']);
    /** la sorte d’un type de diagramme : 'bars' | 'parts' | 'maps' | 'trees' | 'lines' | '' (les autres : le style de tous) */
    function familyOf(kind) {
        const id = String(kind || ''), K = R()?.KINDS?.[id]; if (!K) return '';
        const g = String(K.group || ''), lab = String(K.label || '');
        if (g === 'Cartes' || g === 'Lieux' || g === 'Fonds de carte' || /^(map|carte|choro|tilegrid|cq|cx)/i.test(id)) return 'maps';
        if (LINE_IDS.test(id) || (/^(Courbe|Aire)/.test(lab) && g !== 'Généalogie')) return 'lines';
        if (PART_IDS.has(id) || g === 'Parts') return 'parts';
        if (g === 'Généalogie' || /fan|tree|arbre|eventail|éventail/i.test(id + ' ' + lab)) return 'trees';
        if (BAR_IDS.has(id) || g === 'Chiffres' || /^(Colonnes|Barres)/.test(lab)) return 'bars';
        return '';
    }
    const famLabel = f => { const x = FAMS.find(y => y[0] === f); return x ? `${x[1]} ${T(x[2])}` : ''; };
    function cleanKinds(v) {
        const s = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, out = {};
        FAMS.forEach(([f]) => { const x = s[f];
            if (typeof x === 'string' && x && x.length <= 80) out[f] = x;
            else if (x && typeof x === 'object' && !Array.isArray(x) && x.v && typeof x.v === 'object') { const v2 = ext.diagramPerso?.cleanStyle ? ext.diagramPerso.cleanStyle(x.v) : x.v; if (Object.keys(v2).length) out[f] = {name: String(x.name || T('Mon style')).slice(0, 60), v: v2}; } });
        return out;
    }
    const kinds = () => cleanKinds(ls.get(SKEY));
    const putKinds = m => { const c = cleanKinds(m); ls.set(SKEY, Object.keys(c).length ? c : null); };
    /** le style de départ d’une sorte de diagramme → {id, name, v} ou null (heritage-diagram-perso.js : defFor) */
    function kindStyle(kind) {
        const f = familyOf(kind); if (!f) return null;
        const x = kinds()[f]; if (!x) return null;
        if (typeof x === 'object') return {id: 'kind:' + f, name: x.name, v: x.v};
        const st = ext.diagramPerso?.styleById?.(x); return st ? {id: st.id, name: st.name, v: st.v} : null;
    }
    ext.diagramKindStyle = kindStyle;
    const repaintDiagrams = () => { document.querySelectorAll('[data-dg-embed]').forEach(x => { delete x.dataset.dgDone; }); try { window.dispatchEvent(new CustomEvent('lcnda:diagram-styles')); } catch (_) {} };
    function setKinds(next, message) {
        const before = clone(ls.get(SKEY));
        putKinds(next); repaintDiagrams(); syncControls();
        undoToast(message, {undo: () => { ls.set(SKEY, before); repaintDiagrams(); syncControls(); }, redo: () => { putKinds(next); repaintDiagrams(); syncControls(); }});
    }

    /* ═════════ Les choix (⚙️ Personnaliser et Réglages → Écrans → Diagrammes) ═════════ */
    let seq = 0;
    const pm = (ok, ko) => `<span class="dts-pc"><b class="is-ok">✓</b> ${esc(T(ok))} · <b class="is-ko">✗</b> ${esc(T(ko))}</span>`;
    const ro = () => (kiosk() ? ' disabled' : '');
    const OWNER_ONLY = ['click', 'vivants']; // jamais cochés en consultation
    function themeHtml() {
        const s = settings(), nm = 'dts-th-' + (++seq);
        const o = (v, label, extra, ok, ko) => `<label class="dts-o"><input type="radio" name="${nm}" value="${v}" data-dts-theme${s.theme === v ? ' checked' : ''}${ro()}><span><b>${esc(T(label))}</b>${extra ? ' ' + esc(T(extra)) : ''}${pm(ok, ko)}</span></label>`;
        return `<div class="dts-box" data-dts-themebox><h4 class="dts-h">🌗 ${esc(T('Suivre le thème clair ou sombre'))}</h4>
            <div class="dts-list" role="radiogroup" aria-label="${esc(T('Suivre le thème clair ou sombre'))}">
            ${o('auto', 'Comme l’app', '(conseillé)', 'jamais de diagramme blanc éblouissant le soir', 'l’aperçu change avec le thème')}
            ${o('light', 'Toujours clair', '', 'comme sur papier', 'vif en thème sombre')}
            ${o('dark', 'Toujours sombre', '', 'pour projeter dans le noir', 'mal imprimé')}</div>
            <label class="dts-row"><span>${esc(T('À l’export :'))}</span><select data-dts-exp${ro()}><option value="light"${s.exp === 'light' ? ' selected' : ''}>${esc(T('Clair (pour imprimer)'))}</option><option value="screen"${s.exp === 'screen' ? ' selected' : ''}>${esc(T('Comme à l’écran'))}</option></select></label>
            <p class="dts-note">${esc(T('Les couleurs des barres restent les mêmes ; seuls le fond, les textes et le quadrillage s’adaptent. Contraste vérifié tout seul.'))}</p></div>`;
    }
    function survolHtml({intro = true} = {}) {
        const s = settings(), k = kiosk();
        const box = (key, label, ok, ko, dis = false) => `<label class="dts-o"><input type="checkbox" data-dts-sv="${key}"${s[key] && !(OWNER_ONLY.includes(key) && k) ? ' checked' : ''}${dis || k ? ' disabled' : ''}><span>${esc(T(label))}${pm(ok, ko)}</span></label>`;
        return `<div class="dts-box" data-dts-svbox>${intro ? `<p class="dts-note">${esc(T('Passe la souris (ou le doigt, ou Tab au clavier) sur une barre, une part, un point : la valeur, le pourcentage et quelques personnes. Rien à l’impression.'))}</p>` : ''}
            <details class="dts-adv" data-ui-noremember><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>
            ${box('pct', 'Le pourcentage', 'situe la valeur', 'une ligne de plus')}
            ${box('people', 'Les personnes derrière (3 au plus, puis « et 12 autres »)', 'on sait qui', 'jamais les vivants ni les confidentiels')}
            ${box('click', 'Un clic ouvre la liste complète', 'on va plus loin', 'pas en consultation', k)}
            ${box('vivants', 'Montrer aussi les vivants (seulement chez toi)', 'on voit toute la famille', 'à ne pas montrer à l’écran devant d’autres', k)}
            <p class="dts-note">${esc(T('Les fiches confidentielles restent toujours masquées. En consultation, pour un appareil invité, dans les exports et la page web : jamais de vivants, quoi que dise ce réglage.'))}</p></details></div>`;
    }
    function kindsHtml() {
        const m = kinds(), all = ext.diagramPerso?.styles?.() || [], def = ext.diagramPerso?.getDefault?.();
        const allName = def ? T('Comme tous ({name})', {name: T(def.name)}) : T('Comme tous (comme avant)');
        const sel = f => { const cur = m[f], own = cur && typeof cur === 'object';
            return `<select data-dts-fam="${f}" aria-label="${esc(famLabel(f))}"${ro()}><option value="">${esc(allName)}</option>${own ? `<option value="__own" selected>${esc(T('{name} (le mien)', {name: cur.name}))}</option>` : ''}${all.map(st => `<option value="${esc(st.id)}"${cur === st.id ? ' selected' : ''}>${esc(st.ready ? T(st.name) : st.name)}</option>`).join('')}</select>`; };
        return `<div class="dts-box" data-dts-kindsbox><h4 class="dts-h">🎨 ${esc(T('Un style de départ pour chaque sorte'))}</h4>
            <p class="dts-note">${esc(T('Un nouveau diagramme prend le style de sa sorte. On peut toujours le changer ensuite.'))}</p>
            <div class="dts-kinds">${FAMS.map(([f]) => `<div><span>${esc(famLabel(f))}</span>${sel(f)}</div>`).join('')}</div>
            <p class="dts-pcl">${pm('moins de réglages à refaire', 'une petite liste de plus')}</p>
            <div class="dts-acts"><button type="button" class="button small secondary" data-dts-kindreset${ro()}>↺ ${esc(T('Tout comme au départ'))}</button></div>
            <p class="dts-note">${esc(T('« 💾 Ce style pour cette sorte » : dans un diagramme, ⚙️ Personnaliser → 🎨 Style.'))}</p></div>`;
    }
    /** ⚙️ Personnaliser → 🎨 Style (heritage-diagram-perso.js : styleSec) */
    function styleExtraHtml(spec) {
        const f = familyOf(spec?.kind);
        return `<div class="dts-in-style">${themeHtml()}${f ? `<div class="dts-box"><h4 class="dts-h">🎨 ${esc(T('Un style de départ pour chaque sorte'))}</h4>
            <p class="dts-note">${esc(T('Cette sorte : {kind}. Un nouveau diagramme de cette sorte prend son style.', {kind: famLabel(f)}))}</p>
            <div class="dts-acts"><button type="button" class="button small secondary" data-dts-kindsave="${f}"${ro()}>💾 ${esc(T('Ce style pour cette sorte'))}</button></div></div>` : ''}</div>`;
    }
    ext.diagramStyleExtra = {html: styleExtraHtml};
    /** les cases déjà dessinées suivent les réglages (deux endroits ouverts, ↶ Annuler) */
    function syncControls() {
        const s = settings();
        document.querySelectorAll('[data-dts-theme]').forEach(i => { i.checked = i.value === s.theme; });
        document.querySelectorAll('[data-dts-exp]').forEach(i => { i.value = s.exp; });
        document.querySelectorAll('[data-dts-sv]').forEach(i => { i.checked = !!s[i.dataset.dtsSv] && !(OWNER_ONLY.includes(i.dataset.dtsSv) && kiosk()); });
        document.querySelectorAll('[data-dts-kindsbox]').forEach(b => { b.outerHTML = kindsHtml(); });
    }
    /** un seul jeu d’écouteurs, sur le document : les choix marchent où qu’ils soient dessinés */
    document.addEventListener('change', e => {
        const t = e.target; if (!t?.closest?.('[data-dts-themebox], [data-dts-svbox], [data-dts-kindsbox]')) return;
        if (kiosk()) { syncControls(); return toast(T('Mode consultation : rien ne peut être changé.')); }
        if (t.matches('[data-dts-theme]') && t.checked) return save({theme: t.value});
        if (t.matches('[data-dts-exp]')) return save({exp: t.value});
        if (t.matches('[data-dts-sv]')) return save({[t.dataset.dtsSv]: t.checked});
        if (t.matches('[data-dts-fam]')) { const f = t.dataset.dtsFam, m = kinds(); if (t.value === '__own') return; if (t.value) m[f] = t.value; else delete m[f];
            return setKinds(m, T('Style de départ : {kind}', {kind: famLabel(f)})); }
    });
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-dts-kindsave], [data-dts-kindreset]'); if (!b) return;
        if (kiosk()) return toast(T('Mode consultation : rien ne peut être changé.'));
        if (b.hasAttribute('data-dts-kindreset')) { if (!Object.keys(kinds()).length) return toast(T('Chaque sorte prend déjà le style de tous.')); return setKinds({}, T('Styles de départ : tout comme au départ')); }
        const f = b.dataset.dtsKindsave, spec = currentSpec(b); if (!spec || !ext.diagramPerso?.currentStyle) return;
        const st = ext.diagramPerso.currentStyle(spec), m = kinds();
        m[f] = st.id && st.id !== 'custom' && !String(st.id).startsWith('kind:') && ext.diagramPerso.styleById?.(st.id) ? st.id : {name: st.name || T('Mon style'), v: st.v};
        setKinds(m, T('💾 « {name} » : le style de départ des {kind}', {name: T(String(st.name || '').replace(/ \(retouché\)$/, '')), kind: famLabel(f)}));
    });
    let paneApi = null; // l’éditeur ouvert (⚙️ Personnaliser) : pour lire son diagramme
    const currentSpec = () => { try { return paneApi?.spec?.() || null; } catch (_) { return null; } };

    /* ═════════ 3. 🖱 Les chiffres au survol ═════════ */
    const B = () => ext.diagramBulle;
    const titleOf = el => { const t = [...(el?.children || [])].find(c => String(c.tagName).toLowerCase() === 'title'); return t ? t.textContent.trim() : ''; };
    const idList = v => [...new Set(String(v ?? '').split(',').map(x => Math.floor(Number(x))).filter(x => x > 0 && x < 1e9))].slice(0, 500);
    const HOST = '.h-bl-host';
    /** l’élément visé → {el, host, title, d (ce que dit la bulle : title, valueText, pct, ids)} ou null */
    function markOf(t) {
        if (!t?.closest) return null;
        const host = t.closest(HOST); if (!host || host.closest(OFF)) return null;
        const svg = host.querySelector('svg'); if (!svg || !svg.contains(t) || t === svg) return null;
        const spec = host._blSpec || {};
        const own = t.closest('[data-dfa-pids], [data-dfa-pid]');
        if (own && svg.contains(own)) {
            const ti = titleOf(own) || own.dataset.dfaT || '';
            let d = null; try { d = B()?.dataOf?.({el: own, mode: 'title', title: ti}, spec, host); } catch (_) {}
            d = d || {title: ti, valueText: '', pct: null, ids: []};
            const ids = idList(own.dataset.dfaPids || own.dataset.dfaPid);
            return {el: own, host, d: {...d, ids: ids.length ? ids : d.ids || []}};
        }
        let tg = null; try { tg = B()?.targetOf?.(t, host); } catch (_) {}
        if (!tg && B()?.targetOf) return null; // la bulle sait ce qui se vise (pas une annotation, un bouton, un lien…)
        if (!tg) { // la bulle n’est pas encore là : un élément avec une info-bulle <title>
            let el = t.closest('rect,path,circle,ellipse,polygon,polyline,line,g,text,use');
            for (let k = 0; el && el !== svg && k < 6; k++, el = el.parentElement) { const ti = titleOf(el); if (ti) { tg = {el, mode: 'title', title: ti}; break; } }
            if (!tg) return null;
        }
        let d = null; try { d = B()?.dataOf?.(tg, spec, host); } catch (_) {}
        if (!d) { const s = String(tg.title || ''), i = s.lastIndexOf(' : '); d = {title: i > 0 ? s.slice(0, i) : s, valueText: i > 0 ? s.slice(i + 3) : '', pct: null, ids: []}; }
        if (!d.ids?.length && d.items?.length) d.ids = [...new Set(d.items.map(x => Number(x.pid)).filter(x => x > 0))];
        return {el: tg.el, host, d};
    }
    const head = d => `${d.title || T('Élément')}${d.valueText !== '' && d.valueText != null ? ' : ' + d.valueText : ''}`;
    const pctLine = d => (d.pct === null || d.pct === undefined || !Number.isFinite(d.pct) ? '' : T('{p} % du total', {p: nf(d.pct, 1)}));
    /** les personnes relues par le serveur : jamais les vivantes ni les fiches confidentielles */
    const memo = new Map();
    function peopleOf(ids) {
        const ids60 = ids.slice(0, 60).join(','), lp = livingParam(), k = ids60 + (lp.vivants ? '|v' : ''); if (memo.has(k)) return memo.get(k);
        const pr = A().api('diagram_bulle', {ids: ids60, ...lp}).then(r => (r.people || []).filter(p => p && !p.hidden && Number(p.id) > 0).map(p => String(p.name || '').trim()).filter(Boolean)).catch(e => { memo.delete(k); throw e; });
        memo.set(k, pr); if (memo.size > 60) memo.delete(memo.keys().next().value);
        return pr;
    }
    const peopleLine = (names, total) => { const shown = names.slice(0, 3), rest = Math.max(0, total - shown.length);
        if (!shown.length) return ''; return rest ? T('{list}, et {n} autres', {list: shown.join(', '), n: nf(rest)}) : shown.join(', '); };
    let tip = null, curMark = null, tipSeq = 0;
    function tipEl(host) {
        const parent = host.closest('dialog[open]') || document.body;
        if (!tip) { tip = document.createElement('div'); tip.className = 'dts-tip'; tip.id = 'dts-tip'; tip.setAttribute('role', 'tooltip'); tip.setAttribute('data-export-skip', '1'); tip.hidden = true; }
        if (tip.parentElement !== parent) parent.appendChild(tip);
        return tip;
    }
    function place(x, y) {
        if (!tip || tip.hidden) return;
        const w = tip.offsetWidth, h = tip.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
        let left = Math.min(Math.max(6, x + 12), Math.max(6, vw - w - 6)), top = y - h - 12; if (top < 6) top = Math.min(vh - h - 6, y + 18);
        tip.style.left = Math.round(left) + 'px'; tip.style.top = Math.round(Math.max(6, top)) + 'px';
        const got = tip.getBoundingClientRect(), dx = got.left - left, dy = got.top - Math.max(6, top); // une fenêtre qui décale ses enfants « fixed »
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { tip.style.left = Math.round(left - dx) + 'px'; tip.style.top = Math.round(Math.max(6, top) - dy) + 'px'; }
    }
    function hide() { if (curMark?.el) curMark.el.removeAttribute('aria-describedby'); curMark = null; if (tip) tip.hidden = true; }
    function blocked(host) { if (host.classList?.contains('is-refaire') || B()?.current?.()) return true; const st = B()?.settings?.(host._blSpec || {}); return !!(st && st.on !== false && st.open === 'hover'); }
    function show(m, x, y, {focus = false} = {}) {
        if (!m || blocked(m.host)) { hide(); return; }
        if (curMark?.el === m.el && tip && !tip.hidden) { place(x, y); return; }
        hide();
        const s = settings(), t = tipEl(m.host), my = ++tipSeq;
        const lines = [`<b>${esc(head(m.d))}</b>`]; const p = s.pct ? pctLine(m.d) : ''; if (p) lines.push(`<span>${esc(p)}</span>`);
        (m.d.facts || []).slice(0, 4).forEach(f => lines.push(`<span>${esc(f.filter(Boolean).join(' : '))}</span>`)); // un plan vu d’en haut : ce que dit le tableau
        const ids = s.people ? (m.d.ids || []) : [];
        if (ids.length) lines.push('<span class="dts-tip-p" data-dts-people>…</span>');
        t.innerHTML = lines.join('');
        t.hidden = false; curMark = m; place(x, y);
        if (focus) m.el.setAttribute('aria-describedby', t.id);
        if (ids.length && A()?.api) peopleOf(ids).then(names => { if (my !== tipSeq || !tip || tip.hidden) return; const box = tip.querySelector('[data-dts-people]'); if (!box) return; const l = peopleLine(names, ids.length);
            if (l) box.textContent = l; else box.textContent = T('{n} personnes, non nommées ici', {n: nf(ids.length)}); place(x, y); }).catch(() => { tip?.querySelector('[data-dts-people]')?.remove(); });
    }
    const at = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top]; };
    document.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const m = markOf(e.target); if (!m) { if (curMark && !curMark.el.matches(':focus')) hide(); return; }
        show(m, e.clientX, e.clientY);
    }, {passive: true});
    document.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; const m = markOf(e.target); if (m) show(m, e.clientX, e.clientY); else hide(); }, {passive: true});
    document.addEventListener('focusin', e => { const m = markOf(e.target); if (m && m.el === e.target) { const [x, y] = at(m.el); show(m, x, y, {focus: true}); } });
    document.addEventListener('focusout', e => { if (curMark?.el === e.target) hide(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && curMark) hide(); }, true);
    window.addEventListener('scroll', () => { if (curMark && !curMark.el.matches(':focus')) hide(); }, {passive: true, capture: true});
    // la bulle s’ouvre (clic) : l’info du survol s’efface
    document.addEventListener('click', () => { if (curMark && B()?.current?.()) hide(); });
    /** « Un clic ouvre la liste complète » (pas en consultation) : avant la bulle et la liste des personnes d’une barre */
    function clickOpens(e) {
        if (!settings().click || kiosk()) return;
        const m = markOf(e.target); if (!m || !(m.d.ids || []).length) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation?.(); hide(); B()?.close?.();
        openList(m.d.ids, head(m.d), !!m.host.closest('.h-dg-dlg, dialog[open]'));
    }
    document.addEventListener('click', clickOpens, true);
    document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && markOf(e.target)?.el === e.target) clickOpens(e); }, true);
    /** la liste complète : les personnes nommables, les autres seulement comptées */
    async function openList(ids, title, inEditor) {
        const dlg = document.createElement('dialog'); dlg.className = 'modal small-modal dts-list-dlg';
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(T('DIAGRAMME'))}</span><h2>${esc(title)}</h2><p class="muted">${esc(inEditor ? T('ferme l’éditeur pour ouvrir une fiche') : T('un clic ouvre la fiche'))}</p></div><button type="button" class="icon-button" data-dts-x aria-label="${esc(T('Fermer'))}">×</button></div><div class="dts-list-body" data-dts-lb>${UI()?.spinner ? UI().spinner(T('Lecture…')) : esc(T('Lecture…'))}</div>`;
        (document.querySelector('dialog[open]') && inEditor ? document.querySelector('dialog.h-dg-dlg[open]') || document.body : document.body).appendChild(dlg);
        dlg.addEventListener('close', () => dlg.remove());
        dlg.addEventListener('click', e => { if (e.target.closest('[data-dts-x]')) return dlg.close(); const b = e.target.closest('[data-dts-open]'); if (!b) return;
            if (inEditor) return toast(T('{name} : ferme l’éditeur et clique à nouveau pour ouvrir sa fiche.', {name: b.textContent.trim()}));
            dlg.close(); A()?.openPersonById?.(Number(b.dataset.dtsOpen)); });
        dlg.showModal();
        try {
            const r = await A().api('diagram_bulle', {ids: ids.slice(0, 500).join(','), ...livingParam()}), all = r.people || [], vis = all.filter(p => !p.hidden && Number(p.id) > 0), hid = all.length - vis.length;
            const yr = x => (x?.year ? String(x.year) : '');
            dlg.querySelector('[data-dts-lb]').innerHTML = `<div class="dts-list-items">${vis.map(p => `<button type="button" class="choose-list-item" data-dts-open="${Number(p.id)}"><b>${esc(p.name)}</b> <small class="muted">${esc([yr(p.birth) && '° ' + yr(p.birth), yr(p.death) && '† ' + yr(p.death)].filter(Boolean).join(' '))}</small></button>`).join('')}</div>
                ${hid ? `<p class="muted">${esc(T('{n} personnes vivantes ou confidentielles, non nommées.', {n: nf(hid)}))}</p>` : ''}${!vis.length && !hid ? `<p class="muted">${esc(T('Personne à montrer.'))}</p>` : ''}`;
        } catch (err) { dlg.querySelector('[data-dts-lb]').textContent = '⚠️ ' + (err.message || err); }
    }
    /** Tab : chaque barre, part, point se sélectionne ; le lecteur d’écran lit la valeur et le pourcentage */
    const MAX_MARKS = 400;
    function markAll() {
        const s = settings();
        document.querySelectorAll(HOST).forEach(host => {
            if (host.closest(OFF)) return;
            const svg = host.querySelector('svg'); if (!svg) return;
            const sig = (s.pct ? 'p' : '') + svg.childElementCount; if (svg._dtsSig === sig) return; svg._dtsSig = sig;
            const list = [...svg.querySelectorAll('[data-dfa-pids], [data-dfa-pid], [data-bl-k]')];
            if (list.length < MAX_MARKS) svg.querySelectorAll('title').forEach(t => { const el = t.parentElement; if (!el || el === svg || list.length >= MAX_MARKS || el.closest('.dg-note, [data-dfa-pids], [data-dfa-pid]') || list.includes(el)) return; if (t.textContent.trim()) list.push(el); });
            list.slice(0, MAX_MARKS).forEach(el => {
                const m = markOf(el); if (!m || m.el !== el) return;
                if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
                if (!el.hasAttribute('role')) el.setAttribute('role', el.matches('[data-dfa-pids], [data-dfa-pid]') ? 'button' : 'img');
                const p = s.pct ? pctLine(m.d) : '';
                el.setAttribute('aria-label', head(m.d) + (p ? ` — ${p}` : '') + (m.d.facts || []).slice(0, 4).map(f => ', ' + f.filter(Boolean).join(' : ')).join(''));
            });
        });
    }

    /* ═════════ 4. 🌐 La page web (.html) ═════════ */
    const SVGNS = 'http://www.w3.org/2000/svg';
    const PAGE_CSS = `:root{color-scheme:light dark;--bg:#f6f7f9;--card:#fff;--ink:#111;--mute:#555b66;--line:#111;--sh:#2c66c9}
@media (prefers-color-scheme:dark){:root{--bg:#14161c;--card:#1d2029;--ink:#eef0f5;--mute:#a8afbd;--line:#000;--sh:#3a77e0}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1100px;margin:0 auto;padding:16px}h1{font-size:clamp(22px,4vw,32px);line-height:1.15;margin:4px 0 6px}
p{margin:0 0 10px;max-width:75ch}.mute{color:var(--mute);font-size:14px}
figure{margin:12px 0;background:var(--card);border:2px solid var(--line);box-shadow:5px 5px 0 var(--sh);padding:10px}
.bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}
button{font:inherit;font-size:15px;min-height:40px;min-width:40px;border:2px solid var(--line);background:var(--card);color:var(--ink);padding:4px 10px;cursor:pointer;box-shadow:2px 2px 0 var(--sh)}
button[aria-pressed=false]{opacity:.55;text-decoration:line-through}
button:focus-visible,[data-tip]:focus-visible{outline:3px solid var(--sh);outline-offset:2px}
.chart{overflow:auto;max-width:100%;position:relative}.chart svg{display:block;width:100%;height:auto}
.legend{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.legend i{display:inline-block;width:14px;height:14px;border:1px solid var(--line);margin-right:6px;vertical-align:-2px}
[data-tip]{cursor:pointer}.off{visibility:hidden}
#tip{position:fixed;z-index:9;pointer-events:none;background:var(--card);color:var(--ink);border:2px solid var(--line);box-shadow:3px 3px 0 var(--sh);padding:6px 9px;font-size:14px;line-height:1.35;max-width:min(320px,90vw)}
#tip b,#tip span{display:block}figcaption{font-size:14px;color:var(--mute);margin-top:6px}footer{font-size:13px;color:var(--mute);margin-top:16px}
@media print{#tip,.bar,.legend{display:none!important}figure{box-shadow:none}}`;
    // le petit programme de la page (pas d’eval, aucune adresse : la règle de la page refuse tout ce qui viendrait d’Internet)
    const PAGE_JS = `(function(){'use strict';var c=document.getElementById('c'),svg=c.querySelector('svg'),tip=document.getElementById('tip'),z=1,cur=null;
function lines(el){return (el.getAttribute('data-tip')||'').split('\\n');}
function place(x,y){var w=tip.offsetWidth,h=tip.offsetHeight,l=Math.min(Math.max(6,x+12),Math.max(6,innerWidth-w-6)),t=y-h-12;if(t<6)t=Math.min(innerHeight-h-6,y+18);tip.style.left=Math.round(l)+'px';tip.style.top=Math.round(Math.max(6,t))+'px';}
function show(el,x,y){if(cur!==el){tip.textContent='';lines(el).forEach(function(l,i){var d=document.createElement(i?'span':'b');d.textContent=l;tip.appendChild(d);});cur=el;}tip.hidden=false;place(x,y);}
function hide(){tip.hidden=true;cur=null;}
function mark(t){while(t&&t!==svg&&t.nodeType===1){if(t.hasAttribute&&t.hasAttribute('data-tip'))return t;t=t.parentNode;}return null;}
c.addEventListener('pointermove',function(e){var m=mark(e.target);if(m)show(m,e.clientX,e.clientY);else if(cur&&document.activeElement!==cur)hide();});
c.addEventListener('pointerdown',function(e){var m=mark(e.target);if(m)show(m,e.clientX,e.clientY);});
c.addEventListener('pointerleave',function(){if(!cur||document.activeElement!==cur)hide();});
c.addEventListener('focusin',function(e){var m=mark(e.target);if(!m)return;var r=m.getBoundingClientRect();show(m,r.left+r.width/2,r.top);m.setAttribute('aria-describedby','tip');});
c.addEventListener('focusout',function(e){if(e.target.removeAttribute)e.target.removeAttribute('aria-describedby');hide();});
document.addEventListener('keydown',function(e){if(e.key==='Escape')hide();});
function zoom(k){z=k===0?1:Math.max(.5,Math.min(4,z*k));svg.style.width=(z*100)+'%';document.getElementById('zv').textContent=Math.round(z*100)+' %';}
document.getElementById('zin').addEventListener('click',function(){zoom(1.25);});
document.getElementById('zout').addEventListener('click',function(){zoom(.8);});
document.getElementById('z0').addEventListener('click',function(){zoom(0);});
var lg=document.getElementById('lg');if(lg)lg.addEventListener('click',function(e){var b=e.target.closest('button[data-k]');if(!b)return;var on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on?'true':'false');
svg.querySelectorAll('[data-k]').forEach(function(el){if(el.getAttribute('data-k')===b.getAttribute('data-k')){if(on){el.classList.remove('off');el.setAttribute('tabindex','0');}else{el.classList.add('off');el.setAttribute('tabindex','-1');}}});hide();});
})();`;
    const STRIP_ATTR = /^(data-|on)/i;
    /** la page web : un seul fichier, les nombres seulement (aucune personne, aucun numéro de fiche), rien à aller chercher sur Internet */
    function buildPage(svgText, spec, {name = '', desc = ''} = {}) {
        const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml'), svg = doc.documentElement;
        if (!svg || svg.tagName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error(T('Dessin illisible.'));
        const o = spec?.o || {}, K = R()?.KINDS?.[spec?.kind];
        const title = String(o.title || name || T(K?.label || 'Diagramme')).slice(0, 200);
        // 1. les éléments à chiffres : ce que dira le survol (avant de retirer les data-…)
        const marks = []; const all = [...svg.querySelectorAll('[data-bl]')], tot = all.map(x => Number(x.getAttribute('data-bl-v'))).filter(Number.isFinite).reduce((a, b) => a + Math.max(0, b), 0);
        all.forEach(el => { const v = Number(el.getAttribute('data-bl-v')), t = el.getAttribute('data-bl-t') || '', vt = el.getAttribute('data-bl-vt') || (Number.isFinite(v) ? nf(v, 2) : '');
            marks.push({el, d: {title: t, valueText: vt, pct: tot > 0 && Number.isFinite(v) ? v / tot * 100 : null}, key: t}); });
        const fake = {querySelector: () => null};
        let n = 0;
        svg.querySelectorAll('title').forEach(t => {
            const el = t.parentNode; if (!el || el === svg || n > 3000 || marks.some(m => m.el === el)) return; const ti = t.textContent.trim(); if (!ti) return; n++;
            let d = null; try { d = B()?.dataOf?.({el, mode: 'title', title: ti}, spec, fake); } catch (_) {}
            if (!d) { const i = ti.lastIndexOf(' : '); d = {title: i > 0 ? ti.slice(0, i) : ti, valueText: i > 0 ? ti.slice(i + 3) : '', pct: null}; }
            const parts = String(d.title || '').split(' — ');
            marks.push({el, d, key: parts.length > 1 ? parts[parts.length - 1] : parts[0]});
            t.remove(); // le survol de la page remplace l’info-bulle du navigateur
        });
        // un plan vu d’en haut : les morceaux qui comptent quelque chose (jamais un nom ni une date qui ne sont que dans le tableau)
        if (svg.getAttribute('data-plat') === '1' && B()?.planOf) { const vus = new Set();
            svg.querySelectorAll('[data-pc][data-pn]').forEach(el => { const at = {dataset: {pn: el.getAttribute('data-pn') || '', pc: el.getAttribute('data-pc') || ''}}, d = n < 3000 && !marks.some(m => m.el === el || el.contains(m.el)) ? B().planOf(at, spec, svg) : null;
                if (!d || !Number.isFinite(d.value) || vus.has(d.row)) return; vus.add(d.row); n++; marks.push({el, d: {title: d.title, valueText: nf(d.value, 2), pct: null}, key: ''}); }); }
        // 2. rien qui renvoie vers une personne, une adresse, un programme
        [svg, ...svg.querySelectorAll('*')].forEach(el => {
            const tag = el.tagName.toLowerCase();
            if (tag === 'script' || tag === 'foreignobject') { el.remove(); return; }
            [...el.attributes].forEach(a => {
                const nm = a.name.toLowerCase(), v = a.value;
                if (STRIP_ATTR.test(nm)) el.removeAttribute(a.name);
                else if ((nm === 'href' || nm === 'xlink:href') && !/^(data:|#)/i.test(v.trim())) el.removeAttribute(a.name);
                else if (/url\(\s*['"]?\s*(https?:|\/\/)/i.test(v)) el.removeAttribute(a.name);
            });
            if (tag === 'image' && !/^data:/i.test(el.getAttribute('href') || el.getAttribute('xlink:href') || '')) el.remove();
            if (tag === 'style') el.textContent = el.textContent.replace(/@import[^;]*;?/gi, '').replace(/url\(\s*['"]?\s*(https?:|\/\/)[^)]*\)/gi, 'none');
        });
        // 3. les éléments à chiffres : survol, clavier, lecteur d’écran, légende
        const keys = new Map();
        marks.forEach(m => {
            if (!m.el.isConnected && m.el.parentNode === null) return;
            const p = pctLine(m.d), line1 = head(m.d);
            m.el.setAttribute('data-tip', p ? `${line1}\n${p}` : line1); m.el.setAttribute('tabindex', '0'); m.el.setAttribute('role', 'img'); m.el.setAttribute('aria-label', p ? `${line1} — ${p}` : line1);
            const k = String(m.key || '').slice(0, 80); if (!k) return; m.el.setAttribute('data-k', k);
            if (!keys.has(k)) keys.set(k, m.el.getAttribute('fill') || '');
        });
        svg.removeAttribute('width'); svg.removeAttribute('height');
        let svgOut = new XMLSerializer().serializeToString(svg).replace(/\sxmlns(:\w+)?="[^"]*"/g, '').replace(/xlink:href=/g, 'href=');
        const legend = keys.size >= 2 && keys.size <= 24 ? `<div class="legend" id="lg" role="group" aria-label="${esc(T('Montrer ou cacher'))}">${[...keys].map(([k, c]) => `<button type="button" data-k="${esc(k)}" aria-pressed="true"><i style="background:${esc(/^#[0-9a-f]{3,8}$/i.test(c) ? c : 'transparent')}"></i>${esc(k)}</button>`).join('')}</div>` : '';
        const lang = esc(document.documentElement.lang || 'fr'), source = String(o.source || '').slice(0, 300), sub = String(o.subtitle || '').slice(0, 300);
        return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><title>${esc(title)}</title><style>${PAGE_CSS}</style></head>
<body><main><h1 id="t">${esc(title)}</h1>${sub ? `<p class="mute">${esc(sub)}</p>` : ''}${desc ? `<p id="d">${esc(desc)}</p>` : ''}
<figure aria-labelledby="t"${desc ? ' aria-describedby="d"' : ''}><div class="bar" role="group" aria-label="${esc(T('Zoom'))}"><button type="button" id="zout" aria-label="${esc(T('Plus petit'))}">−</button><button type="button" id="zin" aria-label="${esc(T('Plus grand'))}">＋</button><button type="button" id="z0">${esc(T('↺ Taille normale'))}</button><span id="zv" class="mute" aria-live="polite">100 %</span></div>
<div class="chart" id="c">${svgOut}</div>${legend}${source ? `<figcaption>${esc(T('Source :'))} ${esc(source)}</figcaption>` : ''}</figure>
<p class="mute">${esc(T('Passe la souris, le doigt ou Tab sur une barre, une part, un point pour lire son chiffre.'))}</p>
<div id="tip" role="tooltip" hidden></div>
<footer>${esc(T('Seulement des nombres : aucune personne vivante ou confidentielle. Ce fichier se suffit : aucun lien vers Internet, aucun suivi.'))}</footer></main>
<script>${PAGE_JS}</script></body></html>`;
    }
    async function pageExport(name, getSpec, o = {}) {
        const DI = ext.diagramsInternals; if (!DI?.resolveLive || !DI?.drawSpec) throw new Error(T('Les diagrammes ne sont pas chargés.'));
        const spec = await DI.resolveLive(getSpec(), {share: true}); // figé, sans les vivants (comme les autres exports)
        let svg = DI.drawSpec(spec, {exp: true});
        if (o.fields?.theme === 'screen') svg = exportSvg(svg);
        let desc = ''; try { desc = ext.diagramDescribe?.text ? String(ext.diagramDescribe.text(spec) || '') : ''; } catch (_) {}
        const html = buildPage(svg, spec, {name, desc});
        const blob = new Blob([html], {type: 'text/html;charset=utf-8'}), fname = o.filename || (o.base || 'diagramme') + '.html';
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast(T('✓ Page web enregistrée : {name}', {name: fname}));
        return html;
    }
    /** ⤓ Exporter (heritage-diagrams.js : exportDialog) : 🌐 la page web, 📐 l’atelier, et « À l’export : … » */
    ext.diagramExportExtra = ({name, getSpec}) => ({
        fields: [{id: 'theme', label: T('À l’export :'), value: settings().exp, options: [['light', T('Clair (pour imprimer)')], ['screen', T('Comme à l’écran')]], show: id => ['png', 'jpg', 'svg', 'copy', 'page'].includes(id)}],
        formats: [{id: 'page', label: '🌐 ' + T('Page web (.html)'), hint: T('vivante, à envoyer par courriel'), ext: 'html', quality: false, copy: false, goLabel: '⤓ ' + T('Page web (.html)'), run: o => pageExport(name, getSpec, o)},
            ...(!kiosk() && ext.diagramPlus7?.toLayout ? [{id: 'layout', label: '📐 ' + T('Atelier de mise en page'), hint: T('le dessin dans une page à composer'), ext: '', quality: false, copy: false, goLabel: '📐 ' + T('Améliorer dans l’atelier de mise en page'),
                run: async () => { const DI = ext.diagramsInternals, sp = getSpec(); const svg = DI?.drawSpec ? DI.drawSpec(await DI.resolveLive(sp, {share: true}), {exp: true}) : R().svg(sp); await ext.diagramPlus7.toLayout(svg, sp); }}] : [])]
    });

    /* ═════════ ⚙️ Personnaliser : 🖱 Chiffres au survol ═════════ */
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({id: 'survol', title: '🖱 ' + T('Chiffres au survol'), hint: T('La valeur, le pourcentage et quelques personnes au survol de chaque barre, part ou point.'),
        html: () => survolHtml(), bind: (el, api) => { paneApi = api; }});

    /* ═════════ Réglages → Écrans → 📊 Diagrammes ═════════ */
    const TAB = 'design_diagrams';
    function registerTab() {
        const tabs = A()?.defaultMaintenanceTabs; if (tabs && !tabs.some(t => t[0] === TAB)) tabs.push([TAB, '01e2', '📊 Diagrammes']);
        const k = ext.maintKeywords; if (k && !k[TAB]) k[TAB] = 'diagrammes graphiques thème clair sombre nuit style par sorte colonnes barres camemberts cartes arbres courbes survol pourcentage personnes page web html export';
    }
    registerTab(); document.addEventListener('DOMContentLoaded', registerTab, {once: true});
    ext.maintenance = ext.maintenance || {};
    ext.maintenance[TAB] = async token => {
        const ws = A().$('#workspace'); if (!ws) return;
        const help = esc(T('Le thème des diagrammes, un style de départ par sorte et les chiffres au survol. Tout est expliqué dans la FAQ.'));
        const header = UI()?.pageHeader ? UI().pageHeader({icon: '📊', title: T('Diagrammes'), help, saved: true}) : `<h2>📊 ${esc(T('Diagrammes'))}</h2>`;
        ws.innerHTML = `<section class="page dts-page" data-dts-page>${header}${kiosk() ? `<p class="notice">${esc(T('Mode consultation : rien ne peut être changé.'))}</p>` : ''}
            <div class="dts-grid"><article class="dts-card">${themeHtml()}</article><article class="dts-card">${kindsHtml()}</article>
            <article class="dts-card"><h4 class="dts-h">🖱 ${esc(T('Les chiffres au survol, partout'))}</h4>${survolHtml()}</article>
            <article class="dts-card"><h4 class="dts-h">🌐 ${esc(T('Exporter en page web interactive'))}</h4><p class="dts-note">${esc(T('Dans ⤓ Exporter, à côté de SVG, PNG et PDF : « 🌐 Page web (.html) ». Un seul fichier qui s’ouvre dans n’importe quel navigateur, même sans Internet : les chiffres au survol, le zoom, la légende qui cache ou montre une série. Seulement des nombres.'))}</p>${pm('plus vivant qu’une image, à envoyer par courriel', 'un format de plus')}</article></div></section>`;
        if (token !== undefined && token !== A().state.workspaceToken) return;
    };

    /* ═════════ Branchement ═════════ */
    /** un dessin remplacé prend le thème avant d'être peint : la barre ▶ en pose un neuf à chaque image, et attendre l'image d'après montrerait tout le mouvement en clair, en sombre (d'où lcndaImmediate : app-observateurs.js) */
    const atOnce = recs => {
        for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1 && n.tagName.toLowerCase() === 'svg' && n.isConnected && n.matches(DIAGRAM_SVG) && !n.parentElement.closest('svg') && !n.closest(OFF)) { try { themeSvg(n, resolved()); } catch (e) { console.error(e); } }
        later();
    };
    new MutationObserver(atOnce).observe(document.documentElement, {childList: true, subtree: true, lcndaImmediate: true});
    new MutationObserver(() => applyAll(true)).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
    window.addEventListener('storage', e => { if (e.key === KEY || e.key === SKEY) { applyAll(true); syncControls(); } });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => applyAll(true), {once: true}); else applyAll(true);

    ext.diagramTheme = {settings, save, clean, livingParam, resolved, applyAll, exportSvg, familyOf, kindStyle, kinds, buildPage, pageExport, markOf, FAMS, DEF, ratio};
})();
