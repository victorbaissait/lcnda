/* LCNDA — 🧩 Les fonds partout : la grille commune des fonds (app-fond.js, window.LCNDA_FOND) dans les autres outils.
 *
 * Mêmes groupes repliables (Papiers, Lignes et grilles, Motifs, Matières et ambiances, Images et filigranes), mêmes vignettes,
 * « Mes fonds » (clé genealogie-fonds-perso) et « ✏️ Créer mon fond » (le même éditeur), le même panneau que le fond d'un tableau
 * (heritage-boards-fonds.js : bords noirs, coins carrés, ombre bleue décalée) : survol ou flèches = aperçu, clic / Entrée = on garde,
 * Échap = on revient. Les choix propres à un outil (ex. la liseuse : Sombre, Papier, Blanc, Couleur à choisir) restent, dans un
 * groupe à eux en tête de la grille : rien de ce qui était choisi avant ne se perd.
 * Le dessin est celui des tableaux (intensité normale, la couleur du support du fond : liège, ardoise, kraft…).
 *
 * Une valeur gardée par un outil : « fond:<clé du catalogue> » ou « perso:<id> » (un de Mes fonds) ; snap(v) recopie la tuile
 * d'un de Mes fonds pour qu'elle voyage avec le document (autre ordinateur, fichier exporté).
 * Utilisé par : la liseuse, la présentation, le design des arbres, la mise en page, Mon site web, le design des trésors.
 * API : window.LCNDA_FOND_PARTOUT = {ok, kindOf, valueOf, layers, css, inline, label, snap, open, close, isOpen, draw, exportCheck, button}
 * Essai : tests/test-fonds-partout.js
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP || {};
    const F = () => window.LCNDA_FOND || null;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const HEX = /^#[0-9a-f]{6}$/i;
    const RX = /^(fond:[a-z]{2,20}|perso:[a-z0-9]{4,24})$/;
    /** une valeur d'outil qui vient du catalogue ? */
    const ok = v => RX.test(String(v || ''));
    /** « fond:kraft » → « kraft » ; « perso:ab12 » reste « perso:ab12 » */
    const kindOf = v => { const s = String(v || ''); return s.startsWith('fond:') ? s.slice(5) : s.startsWith('perso:') ? s : ''; };
    const valueOf = k => (String(k).startsWith('perso:') ? String(k) : 'fond:' + k);
    const roNow = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    /** les morceaux d'une liste CSS séparés par des virgules (pas celles entre parenthèses ou guillemets) */
    function splitTop(s) {
        const out = []; let d = 0, q = '', cur = '';
        for (const ch of String(s)) { if (q) { if (ch === q) q = ''; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '(') d++; else if (ch === ')') d--; else if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; continue; } cur += ch; }
        if (cur.trim()) out.push(cur.trim()); return out;
    }
    /** la tuile d'un de Mes fonds (ici, ou la copie gardée avec le document) */
    function persoOf(kind, copy) {
        const L = F(); if (!L) return null;
        return L.persoGet?.(kind) || (copy && typeof copy === 'object' ? L.cleanFond?.({id: String(kind).slice(6), ...copy}) : null) || null;
    }
    /** {color, layers: [{img, size}], dark} : le dessin d'un fond, comme sur un tableau ; base = la couleur de l'outil quand le fond n'en a pas */
    function layers(v, {base = '#ffffff', perso = null, thumb = false, int = 6} = {}) {
        const L = F(), kind = kindOf(v); if (!L || !kind) return {color: HEX.test(base) ? base : '#ffffff', layers: [], dark: false};
        const color = L.BOARD_BASE?.[kind] || (HEX.test(base) ? base : '#ffffff'), dark = !!L.BOARD_DARK?.has(kind) || lum(color) < .25;
        const Fb = {kind, size: 'm', int: int * 2, color: 'avant', off: [], blur: 0};
        let b = {img: 'none', size: 'auto'};
        try {
            if (kind.startsWith('perso:')) { const p = persoOf(kind, perso); if (p) b = L.persoBg(p, Fb, {dark}, thumb); }
            else if (kind !== 'photo' && kind !== 'uni') b = L.bgOf(Fb, {dark, blue: '#0066cc', line: ''}, kind, thumb);
        } catch (_) { b = {img: 'none', size: 'auto'}; }
        const imgs = b.img && b.img !== 'none' ? splitTop(b.img) : [], sizes = splitTop(b.size || 'auto');
        return {color, layers: imgs.map((img, i) => ({img, size: sizes[i % sizes.length] || 'auto'})), dark};
    }
    /** les propriétés CSS (background-*) d'un fond */
    function css(v, o = {}) {
        const R = layers(v, o);
        return {color: R.color, image: R.layers.map(l => l.img).join(', ') || 'none', size: R.layers.map(l => l.size).join(', ') || 'auto',
            repeat: R.layers.map(l => (/^100% 100%$/.test(l.size) ? 'no-repeat' : 'repeat')).join(', ') || 'repeat', dark: R.dark};
    }
    /** le même, en une ligne de style (sans la couleur si color = false : le motif seul, par-dessus la couleur de l'outil) */
    function inline(v, o = {}) {
        const c = css(v, o), parts = [];
        if (o.color !== false) parts.push(`background-color:${c.color}`);
        if (c.image !== 'none') parts.push(`background-image:${c.image}`, `background-size:${c.size}`, `background-repeat:${c.repeat}`, 'background-position:0 0');
        return parts.join(';');
    }
    /** le nom d'un fond, pour un bouton */
    const label = (v, perso = null) => { const k = kindOf(v), L = F(); if (!k || !L) return ''; if (k.startsWith('perso:')) return persoOf(k, perso)?.nom || perso?.nom || T('Mon fond');
        return T((L.KINDS.find(x => x[0] === k) || [])[1] || ''); };
    /** la tuile d'un de Mes fonds, recopiée (pour qu'elle voyage avec le document) ; null pour un fond du catalogue */
    const snap = v => { const k = kindOf(v); if (!k.startsWith('perso:')) return null; const p = F()?.persoGet?.(k); return p ? {nom: p.nom, svg: p.svg, r: {...p.r}} : null; };
    /** sur un canevas (export, PowerPoint) : le dessin du tableau, tuile par tuile (heritage-boards-fonds.js) */
    async function draw(x, w, h, v, o = {}) {
        const BF = window.LCNDA_EXT?.boardFonds, k = kindOf(v); if (!k) return false;
        const R = layers(v, o);
        if (BF?.drawCanvas) { await BF.drawCanvas(x, w, h, {bg: k, bgColor: '', bgPattern: '', fond: {paper: R.color, ...(k.startsWith('perso:') && o.perso ? {perso: o.perso} : {})}}, {k: o.k || 1}); return true; }
        x.fillStyle = R.color; x.fillRect(0, 0, w, h); return true;
    }
    /** le bouton « 🧩 Fond » d'un outil : la petite vignette du fond et son nom (attr : ses attributs à lui) */
    function button(v, {attr = '', base = '#ffffff', perso = null, empty = '', cls = 'button small secondary'} = {}) {
        const has = ok(v), c = has ? css(v, {base, perso, thumb: true}) : null, nm = has ? label(v, perso) : empty || T('Aucun motif');
        const sw = c ? `background-color:${c.color};background-image:${c.image};background-size:${c.size}` : `background-color:${HEX.test(base) ? base : '#ffffff'}`;
        return `<button type="button" class="${cls} lcp-btn" ${attr} aria-haspopup="dialog" title="${esc(T('Choisir le fond'))}"><span class="lcp-sw" aria-hidden="true" style="${esc(sw)}"></span><span>🧩 ${esc(nm)}</span></button>`;
    }
    /** la case « Sans le fond » d'une fenêtre d'export (la même que sur les tableaux) */
    const exportCheck = (show = () => true) => ({id: 'nobg', label: T('Sans le fond (moins d’encre)'), checked: false, show});

    /* ═════════ Le panneau : la grille commune ═════════ */
    let pop = null;
    /**
     * open({anchor, title, value, extra, base, perso, onPreview, onPick, canEdit, skip})
     *  value : la valeur de l'outil (« fond:… », « perso:… » ou une clé de ses choix à lui) ;
     *  extra : {label, items: [[clé, nom, ligne, style?]]} — ses choix à lui, en tête (style : {img, size, color} de la vignette) ;
     *  onPreview(valeur | null) : l'aperçu (null = revenir au choix gardé) ; onPick(valeur) : le choix gardé.
     */
    function open(o = {}) {
        if (pop) { const same = pop.anchor === o.anchor; close(); if (same) return null; }
        const L = F(); if (!L?.pickerHtml) return null;
        const X = o.extra && Array.isArray(o.extra.items) ? o.extra : null, xk = k => 'x:' + k;
        const toK = v => (ok(v) ? kindOf(v) : X && X.items.some(i => i[0] === v) ? xk(v) : '');
        const fromK = k => (k.startsWith('x:') ? k.slice(2) : valueOf(k));
        let kept = o.value; const openG = {};
        const can = () => (o.canEdit ? o.canEdit() : true) && !roNow();
        const el = document.createElement('div');
        el.className = 'h-bd-fondpop lcf-box lcf-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', o.title || T('Le fond'));
        if (o.zIndex) el.style.zIndex = String(o.zIndex);
        const fs = document.fullscreenElement;
        (o.host || o.anchor?.closest?.('dialog[open]') || (fs && o.anchor && fs.contains(o.anchor) ? fs : null) || document.body).appendChild(el); // dans une fenêtre (présentation, mise en page…) ou le plein écran (liseuse) : dedans, sinon elle serait inerte ou cachée
        pop = {el, anchor: o.anchor, o, restore: () => o.onPreview?.(null)};
        const thumb = k => { if (k.startsWith('x:')) { const it = X.items.find(i => i[0] === k.slice(2)); return it?.[3] || {img: 'none', size: 'auto', color: '#ffffff'}; }
            const R = layers(valueOf(k), {base: o.base, thumb: true}); return {img: R.layers.map(l => l.img).join(', ') || 'none', size: R.layers.map(l => l.size).join(', ') || 'auto', color: R.color}; };
        const draw2 = () => {
            const kind = toK(kept);
            const extra = X ? [['outil', X.label, X.items.map(([k, t, s]) => [xk(k), t, s || ''])]] : [];
            el.innerHTML = `<div class="h-bd-fondhead"><b>${esc(o.title || T('Le fond'))}</b><button type="button" class="icon-button" data-lcp-x aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
                <p class="muted h-bd-fondhint">${esc(T('Survole pour voir, clique pour garder, Échap pour revenir.'))}</p>
                <div class="lcf-groups" data-lcf-choices>${L.pickerHtml({kind, open: openG, pills: false, extra, skip: ['photo', ...(o.skip || [])]})}</div>
                <div class="lcf-mine-bar" ${can() ? '' : 'hidden'}><button type="button" class="button small" data-lcp-create>✏️ ${esc(T('Créer mon fond'))}</button><span class="muted">${esc(T('Vierge, ou à partir d’un fond ci-dessus : une petite tuile qui se répète (gardée dans « Mes fonds », pour les pages aussi).'))}</span></div>
                ${can() ? '' : `<p class="muted" data-lcp-ro>${esc(T('Consultation : on regarde, on ne change rien.'))}</p>`}`;
            L.paintThumbs(el, thumb);
            place();
        };
        const pick = (k, save) => {
            const v = fromK(k);
            if (!save) { o.onPreview?.(v); return; }
            if (!can()) { A().toast?.(T('Consultation : le fond ne change pas.')); return; }
            kept = v; o.onPick?.(v); draw2(); el.querySelector(`[data-lcf-kind="${CSS.escape(k)}"]`)?.focus({preventScroll: true});
        };
        function place() {
            const r = o.anchor?.getBoundingClientRect?.(), W = window.innerWidth;
            if (!r || W <= 520) { el.classList.add('is-sheet'); el.style.left = ''; el.style.top = ''; return; }
            el.classList.remove('is-sheet'); const w = el.offsetWidth, hh = el.offsetHeight;
            el.style.left = `${Math.max(16, Math.min(W - w - 16, r.left))}px`;
            el.style.top = `${Math.max(8, Math.min(r.bottom + 6, window.innerHeight - Math.min(hh, window.innerHeight - 16) - 8))}px`;
        }
        el.addEventListener('click', e => {
            const gh = e.target.closest('[data-lcf-group]'); if (gh) { const g = gh.dataset.lcfGroup; openG[g] = gh.getAttribute('aria-expanded') !== 'true'; draw2(); el.querySelector(`[data-lcf-group="${g}"]`)?.focus({preventScroll: true}); return; }
            const k = e.target.closest('[data-lcf-kind]'); if (k) { pick(k.dataset.lcfKind, true); return; }
            if (e.target.closest('[data-lcp-x]')) { close(); o.anchor?.focus?.(); return; }
            if (e.target.closest('[data-lcp-create]')) { if (!can()) return; const from = toK(kept); L.openMaker({from: from && !from.startsWith('x:') ? from : '', eyebrow: o.title || '', onUse: id => { openG.mes = true; pick('perso:' + id, true); }, onChange: () => { if (pop?.el === el) draw2(); }}); }
        });
        el.addEventListener('pointerover', e => { const k = e.target.closest?.('[data-lcf-kind]'); if (k) pick(k.dataset.lcfKind, false); });
        el.addEventListener('focusin', e => { const k = e.target.closest?.('[data-lcf-kind]'); if (k) pick(k.dataset.lcfKind, false); });
        el.addEventListener('pointerleave', () => o.onPreview?.(null));
        el.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); o.anchor?.focus?.(); return; }
            L.pickerKeys(e, el);
        });
        el.addEventListener('contextmenu', e => { const k = e.target.closest('[data-lcf-kind]'); if (!k) return; e.preventDefault(); o.onPreview?.(null); tileMenu(k.dataset.lcfKind, {x: e.clientX, y: e.clientY}); });
        /** le clic droit sur une vignette : le menu de l'app (« ✓ Prendre ce fond » ; pour un de Mes fonds : Renommer, Modifier, Dupliquer…) */
        function tileMenu(k, at) {
            const UI = window.LCNDA_UI; if (!UI?.menuAt) return;
            const extras = can() ? [{icon: '✓', label: T('Prendre ce fond'), run: () => pick(k, true)}] : [];
            if (k.startsWith('perso:')) L.mineMenu(k, at, {extras, onChange: () => { if (pop?.el === el) draw2(); }});
            else if (extras.length) UI.menuAt(at, extras, {title: el.querySelector(`[data-lcf-kind="${CSS.escape(k)}"]`)?.getAttribute('title') || o.title || ''});
        }
        const outside = e => { if (!pop || el.contains(e.target) || o.anchor?.contains?.(e.target) || e.target.closest?.('.ui-actmenu, [role="menu"], .ui-colorbox, .ui-pop, .toast, .ui-toast')) return;
            const dl = e.target.closest?.('dialog'); if (dl && !dl.contains(el)) return; // une autre fenêtre par-dessus (Créer mon fond, Renommer…)
            close(); };
        setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
        const onKey = e => { if (e.key !== 'Escape' || !pop || el.contains(e.target) || [...document.querySelectorAll('dialog[open]')].some(d => !d.contains(el))) return; e.preventDefault(); e.stopPropagation(); close(); };
        window.addEventListener('keydown', onKey, true);
        pop.outside = outside; pop.onKey = onKey;
        draw2();
        (el.querySelector('.lcf-ch.is-on') || el.querySelector('.lcf-gh'))?.focus({preventScroll: true});
        return el;
    }
    function close() { if (!pop) return; const p = pop; pop = null; document.removeEventListener('pointerdown', p.outside, true); window.removeEventListener('keydown', p.onKey, true); p.restore(); p.el.remove(); }

    window.LCNDA_FOND_PARTOUT = {RX, ok, kindOf, valueOf, layers, css, inline, label, snap, open, close, isOpen: () => !!pop, draw, exportCheck, splitTop, button};
})();
