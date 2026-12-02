/* LCNDA — 🖌 Cadres : l'épaisseur du trait, sa couleur, la rondeur des coins (et le style du trait, l'ombre, l'en-tête) de
 * n'importe quel bloc, widget ou section. Un seul module, branché partout (fiches thématiques, fiches des personnes, tableau de
 * bord et ses widgets — horloges et météo compris —, widgets de l'Atelier, livrets de famille…).
 *
 * Un style = {bw, bc, br, bs, shadow, head} ; une valeur vide = comme maintenant (aucun changement tant qu'on ne règle rien) :
 *   bw     épaisseur du trait, 0 à 8 px (0 = pas de trait)
 *   bc     couleur : un nom de la palette (PALETTE) ou « #rrggbb » ; rien d'autre (pas de CSS glissé dedans)
 *   br     rondeur des coins, 0 à 24 px
 *   bs     style du trait : 'solid' (plein), 'dashed' (tirets), 'dotted' (pointillé)
 *   shadow 'on' (l'ombre décalée bleue de l'app) ou 'off' (sans ombre)
 *   head   en-tête : 'plain' (sans fond) ou 'color' (coloré, de la couleur du trait)
 * Posé par des variables CSS (--cadre-bw, --cadre-bc, --cadre-br, --cadre-bs) et des classes (has-cadre-bw…), voir cadres.css.
 *
 * API : window.LCNDA_EXT.cadres
 *   clean(style)                 → le style validé (nombres bornés, couleurs de la palette ou #hex seulement, le reste jeté)
 *   isEmpty(style)               → true si rien n'est réglé
 *   merge(base, own)             → base (ex. « tous les blocs de la page ») + ce que le bloc a de propre
 *   apply(el, style)             → pose (ou retire) le style sur l'élément ; renvoie l'élément
 *   attrs(style)                 → {cls, css} pour écrire le style dans un gabarit HTML (class="… ${cls}" style="${css}")
 *   inline(style)                → CSS simple (border, border-radius, box-shadow) pour un export ou une impression sans cadres.css
 *   label(style)                 → « 2 px · Bleu · coins 8 px » (ou « Comme avant »)
 *   buttonHtml(attrs, {title})   → le petit bouton 🖌 « Cadre » à mettre dans une barre d'outils
 *   editor(anchor, style, onChange, {title, allowNone, preview, base, all, allLabel, head, onClose})
 *        → le petit panneau (aperçu en direct, ↶ Annuler, ↺ Comme avant, « Pour tous les blocs de cette page ») ; renvoie
 *          {el, close(), get()} ; onChange(style) à chaque changement gardé ; preview = élément(s) qui suivent en direct ;
 *          base = le style commun de la page (pour l'aperçu d'un bloc) ; all(style) = « Pour tous les blocs de cette page ».
 *   toAttr(style) / fromAttr(texte) → « bw:5;bc:rouge;br:12 » (un attribut data-cadre, Mon site web) ; cleanMap(table) → {clé: style} validée
 *   blocks({root, sel, key, get, set, …}) → 🖌 sur chaque bloc d'un écran, « Cadre de tous les blocs… », ↶ Annuler (voir plus bas)
 *   PALETTE, KEYS
 * Serveur : lib/cadres.php (cadre_clean), mêmes règles. Essai : tests/test-cadres.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

    /** la palette : [nom gardé, couleur à l'écran, libellé, couleur pour un export sans la feuille de l'app] */
    const PALETTE = [
        ['encre', 'var(--ink)', 'Noir', '#080808'], ['bleu', 'var(--blue)', 'Bleu de l’app', '#0066cc'], ['gris', 'var(--muted)', 'Gris', '#6d6d6d'],
        ['bordeaux', '#7a2a2a', 'Bordeaux'], ['or', '#a88a4a', 'Or vieilli'], ['sapin', '#2f6b3a', 'Vert sapin'], ['rose', '#d9488f', 'Rose'],
        ['bleuclair', '#3c78d8', 'Bleu clair'], ['rouge', '#d0182f', 'Rouge'], ['orange', '#e9a23b', 'Orange'], ['jaune', '#e1a500', 'Jaune d’or'],
        ['vert', '#1aa34a', 'Vert'], ['sepia', '#c9a25a', 'Sépia'], ['brun', '#5b3a29', 'Brun'], ['parchemin', '#e8dcc4', 'Parchemin'], ['blanc', '#ffffff', 'Blanc'],
    ];
    const KEYS = ['bw', 'bc', 'br', 'bs', 'shadow', 'head'];
    const BS = [['solid', 'Plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillé']];
    const SHADOW = [['on', 'Oui'], ['off', 'Non']];
    const HEAD = [['plain', 'Sans fond'], ['color', 'Coloré']];
    const CLASSES = ['has-cadre', 'has-cadre-bw', 'has-cadre-bc', 'has-cadre-br', 'has-cadre-bs', 'cadre-shadow-on', 'cadre-shadow-off', 'cadre-head-plain', 'cadre-head-color'];

    const int = (v, lo, hi) => { if (typeof v === 'number' && Number.isInteger(v)) return v >= lo && v <= hi ? v : null; if (typeof v === 'string' && /^\d{1,2}$/.test(v)) { const n = Number(v); return n >= lo && n <= hi ? n : null; } return null; };
    function color(v) {
        if (typeof v !== 'string') return '';
        const s = v.trim().toLowerCase();
        if (PALETTE.some(p => p[0] === s)) return s;
        if (/^#[0-9a-f]{6}$/.test(s)) return s;
        if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
        return '';
    }
    /** validation stricte : ce qui n'est pas prévu est jeté (jamais de texte CSS gardé tel quel) */
    function clean(style) {
        const s = isObj(style) ? style : {}, out = {};
        const bw = int(s.bw, 0, 8); if (bw !== null) out.bw = bw;
        const bc = color(s.bc); if (bc) out.bc = bc;
        const br = int(s.br, 0, 24); if (br !== null) out.br = br;
        if (BS.some(x => x[0] === s.bs)) out.bs = s.bs;
        if (SHADOW.some(x => x[0] === s.shadow)) out.shadow = s.shadow;
        if (HEAD.some(x => x[0] === s.head)) out.head = s.head;
        return out;
    }
    const isEmpty = s => !Object.keys(clean(s)).length;
    const merge = (base, own) => ({...clean(base), ...clean(own)});
    const colorCss = c => (PALETTE.find(p => p[0] === c)?.[1]) || c;
    const colorFlat = c => { const p = PALETTE.find(x => x[0] === c); return p ? (p[3] || p[1]) : c; };
    const colorLabel = c => { const p = PALETTE.find(x => x[0] === c); return p ? T(p[2]) : c; };

    /** {cls, css} : les classes et les variables, pour un gabarit HTML */
    function attrs(style) {
        const s = clean(style), cls = [], css = [];
        if ('bw' in s) { cls.push('has-cadre-bw'); css.push(`--cadre-bw:${s.bw}px`); }
        if (s.bc) { cls.push('has-cadre-bc'); css.push(`--cadre-bc:${colorCss(s.bc)}`); }
        if ('br' in s) { cls.push('has-cadre-br'); css.push(`--cadre-br:${s.br}px`); }
        if (s.bs) { cls.push('has-cadre-bs'); css.push(`--cadre-bs:${s.bs}`); }
        if (s.shadow) cls.push(`cadre-shadow-${s.shadow}`);
        if (s.head) cls.push(`cadre-head-${s.head}`);
        if (cls.length) cls.unshift('has-cadre');
        return {cls: cls.join(' '), css: css.join(';')};
    }
    /** pose le style sur un élément (ce qui était posé avant par ce module est retiré d'abord) */
    function apply(el, style) {
        if (!el || !el.classList) return el;
        el.classList.remove(...CLASSES);
        ['bw', 'bc', 'br', 'bs'].forEach(k => el.style.removeProperty(`--cadre-${k}`));
        const a = attrs(style);
        if (a.cls) el.classList.add(...a.cls.split(' '));
        a.css.split(';').filter(Boolean).forEach(d => { const i = d.indexOf(':'); el.style.setProperty(d.slice(0, i), d.slice(i + 1)); });
        return el;
    }
    /** CSS simple, pour un export (page web, impression) qui n'a pas cadres.css */
    function inline(style) {
        const s = clean(style), out = [];
        if ('bw' in s || s.bc || s.bs) out.push(`border:${'bw' in s ? s.bw : 2}px ${s.bs || 'solid'} ${s.bc ? colorFlat(s.bc) : '#080808'}`);
        if ('br' in s) out.push(`border-radius:${s.br}px`);
        if (s.shadow === 'off') out.push('box-shadow:none');
        if (s.shadow === 'on') out.push('box-shadow:4px 4px 0 rgba(5,93,255,.28)');
        return out.join(';');
    }
    function label(style) {
        const s = clean(style); if (!Object.keys(s).length) return T('Comme avant');
        const parts = [];
        if ('bw' in s) parts.push(s.bw ? T('trait {n} px', {n: s.bw}) : T('sans trait'));
        if (s.bs) parts.push(T(BS.find(x => x[0] === s.bs)[1]).toLowerCase());
        if (s.bc) parts.push(colorLabel(s.bc));
        if ('br' in s) parts.push(T('coins {n} px', {n: s.br}));
        if (s.shadow) parts.push(s.shadow === 'on' ? T('avec ombre') : T('sans ombre'));
        if (s.head) parts.push(s.head === 'plain' ? T('en-tête sans fond') : T('en-tête coloré'));
        return parts.join(' · ');
    }
    const buttonHtml = (attr, {title = '', cls = 'icon-button small'} = {}) => `<button type="button" class="${esc(cls)} cadre-btn" ${attr} title="${esc(title || T('Cadre : trait, couleur, coins'))}" aria-label="${esc(title || T('Cadre : trait, couleur, coins'))}">🖌</button>`;

    /* ═════════════ Le petit panneau de réglage ═════════════ */
    let open = null;
    function editor(anchor, style, onChange, opts = {}) {
        if (open) open.close();
        const {title = '', allowNone = true, base = null, all = null, allLabel = '', head = true, onClose = null} = opts;
        const previews = () => [].concat(typeof opts.preview === 'function' ? opts.preview() : (opts.preview || [])).filter(Boolean);
        let cur = clean(style);
        const start = {...cur}, hist = [];
        const host = anchor?.closest?.('dialog[open]') || document.body;
        const pop = document.createElement('div');
        pop.className = 'cadre-pop';
        pop.setAttribute('role', 'dialog');
        pop.setAttribute('aria-label', T('Cadre'));
        pop.tabIndex = -1;
        const seg = (k, list, none) => `<div class="cadre-seg" role="group" data-cadre-seg="${k}"><button type="button" data-cadre-set="${k}" data-v="" aria-pressed="${!cur[k]}">${esc(T(none))}</button>${list.map(([v, l]) => `<button type="button" data-cadre-set="${k}" data-v="${v}" aria-pressed="${cur[k] === v}">${esc(T(l))}</button>`).join('')}</div>`;
        const slider = (k, lab, lo, hi) => { const on = k in cur, v = on ? cur[k] : (k === 'bw' ? 2 : 0);
            return `<div class="cadre-row"><span class="cadre-lab">${esc(T(lab))}</span><input type="range" min="${lo}" max="${hi}" step="1" value="${v}" data-cadre-range="${k}" aria-label="${esc(T(lab))}" class="${on ? '' : 'is-default'}"><span class="cadre-num"><input type="number" min="${lo}" max="${hi}" step="1" value="${on ? v : ''}" placeholder="—" data-cadre-num="${k}" aria-label="${esc(T(lab))}"><small>px</small></span><button type="button" class="cadre-def${on ? '' : ' is-on'}" data-cadre-set="${k}" data-v="" title="${esc(T('Par défaut'))}">${esc(T('Par défaut'))}</button></div>`; };
        const swatches = () => `<div class="cadre-sws" role="group" aria-label="${esc(T('Couleur'))}"><button type="button" class="cadre-sw is-def" data-cadre-set="bc" data-v="" aria-pressed="${!cur.bc}" title="${esc(T('Par défaut'))}"><span>${esc(T('Par défaut'))}</span></button>${PALETTE.map(([n, c, l]) => `<button type="button" class="cadre-sw" data-cadre-set="bc" data-v="${n}" aria-pressed="${cur.bc === n}" title="${esc(T(l))}" aria-label="${esc(T(l))}"><i style="background:${c}"></i></button>`).join('')}<button type="button" class="cadre-sw is-other" data-cadre-other aria-pressed="${!!cur.bc && cur.bc.startsWith('#')}" title="${esc(T('Autre couleur…'))}" aria-label="${esc(T('Autre couleur…'))}"><i style="background:${cur.bc && cur.bc.startsWith('#') ? cur.bc : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)'}"></i></button></div>`;
        const draw = () => {
            pop.innerHTML = `<div class="cadre-pop-head"><b>🖌 ${esc(title ? T('Cadre — {t}', {t: title}) : T('Cadre'))}</b><button type="button" class="icon-button small" data-cadre-close title="${esc(T('Fermer'))}" aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="cadre-pv-wrap"><div class="cadre-pv card" data-cadre-pv><div class="card-head cadre-head"><h3>${esc(T('Aperçu'))}</h3></div><p>${esc(T('Le bloc ressemblera à ceci.'))}</p></div></div>
                ${slider('bw', 'Épaisseur du trait', allowNone ? 0 : 1, 8)}
                <div class="cadre-row is-col"><span class="cadre-lab">${esc(T('Style du trait'))}</span>${seg('bs', BS, 'Par défaut')}</div>
                <div class="cadre-row is-col"><span class="cadre-lab">${esc(T('Couleur'))}</span>${swatches()}</div>
                ${slider('br', 'Rondeur des coins', 0, 24)}
                <div class="cadre-row is-col"><span class="cadre-lab">${esc(T('Ombre'))}</span>${seg('shadow', SHADOW, 'Par défaut')}</div>
                ${head ? `<div class="cadre-row is-col"><span class="cadre-lab">${esc(T('En-tête'))}</span>${seg('head', HEAD, 'Comme maintenant')}</div>` : ''}
                <p class="cadre-sum muted" data-cadre-sum>${esc(label(cur))}</p>
                <div class="cadre-foot"><button type="button" class="button small secondary" data-cadre-undo ${hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><button type="button" class="button small secondary" data-cadre-reset ${isEmpty(cur) ? 'disabled' : ''}>${esc(T('↺ Comme avant'))}</button>${all ? `<button type="button" class="button small secondary" data-cadre-all>${esc(allLabel || T('Pour tous les blocs de cette page'))}</button>` : ''}<button type="button" class="button small" data-cadre-close>${esc(T('Fermer'))}</button></div>`;
            live();
        };
        const live = () => {
            const pv = pop.querySelector('[data-cadre-pv]'); if (pv) apply(pv, merge(base, cur));
            previews().forEach(el => apply(el, merge(base, cur)));
            const sum = pop.querySelector('[data-cadre-sum]'); if (sum) sum.textContent = label(cur);
        };
        const commit = (next, redraw = true) => {
            next = clean(next);
            if (JSON.stringify(next) === JSON.stringify(cur)) { if (redraw) draw(); return; }
            hist.push(cur); cur = next;
            if (redraw) draw(); else { live(); syncFoot(); }
            try { onChange?.({...cur}); } catch (e) { console.error(e); }
        };
        const syncFoot = () => { const u = pop.querySelector('[data-cadre-undo]'); if (u) u.disabled = !hist.length; const r = pop.querySelector('[data-cadre-reset]'); if (r) r.disabled = isEmpty(cur); };
        let viaAll = false; // « Pour tous les blocs » : l'écran fait son propre « ↶ Annuler » (onClose dit « rien de changé »)
        let dragFrom = null; // le style d'avant un glissé de curseur (une seule entrée d'↶ par glissé)
        pop.addEventListener('input', e => {
            const r = e.target.closest('[data-cadre-range], [data-cadre-num]'); if (!r) return;
            const k = r.dataset.cadreRange || r.dataset.cadreNum; if (r.value === '') return;
            if (!dragFrom) dragFrom = {...cur};
            const v = Math.max(Number(r.min), Math.min(Number(r.max), Math.round(Number(r.value) || 0)));
            cur = clean({...cur, [k]: v}); live();
            const other = pop.querySelector(r.dataset.cadreRange ? `[data-cadre-num="${k}"]` : `[data-cadre-range="${k}"]`); if (other && other !== r) other.value = v;
            pop.querySelector(`[data-cadre-range="${k}"]`)?.classList.remove('is-default');
            pop.querySelector(`.cadre-def[data-cadre-set="${k}"]`)?.classList.remove('is-on');
        });
        pop.addEventListener('change', e => {
            const r = e.target.closest('[data-cadre-range], [data-cadre-num]'); if (!r) return;
            const k = r.dataset.cadreRange || r.dataset.cadreNum;
            const from = dragFrom || {...cur}; dragFrom = null;
            const next = r.value === '' ? (({[k]: _, ...rest}) => rest)(cur) : cur;
            cur = from; commit(next, r.value === '');
        });
        pop.addEventListener('dblclick', e => { const r = e.target.closest('[data-cadre-range]'); if (!r) return; const k = r.dataset.cadreRange; const {[k]: _, ...rest} = cur; commit(rest); }); // C3 : double-clic = valeur de départ
        pop.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !pop.contains(b)) return;
            if (b.matches('[data-cadre-close]')) { close(); return; }
            if (b.matches('[data-cadre-set]')) { const k = b.dataset.cadreSet, v = b.dataset.v; if (v === '') { const {[k]: _, ...rest} = cur; commit(rest); } else commit({...cur, [k]: k === 'bw' || k === 'br' ? Number(v) : v}); return; }
            if (b.matches('[data-cadre-undo]')) { if (!hist.length) return; cur = hist.pop(); draw(); try { onChange?.({...cur}); } catch (err) { console.error(err); } return; }
            if (b.matches('[data-cadre-reset]')) { commit({}); return; }
            if (b.matches('[data-cadre-all]')) { const s = {...cur}; viaAll = true; close(); try { all(s); } catch (err) { console.error(err); } return; }
            if (b.matches('[data-cadre-other]')) {
                const UI = window.LCNDA_UI || {};
                const now = cur.bc && cur.bc.startsWith('#') ? cur.bc : '#055dff';
                if (UI.openColorBox) UI.openColorBox(b, {get: () => now, set: (v, final) => { const c = color(String(v || '').slice(0, 7)); if (!c) return; if (final) commit({...cur, bc: c}); else { cur = clean({...cur, bc: c}); live(); } }});
                else { const inp = document.createElement('input'); inp.type = 'color'; inp.value = now; inp.addEventListener('change', () => commit({...cur, bc: inp.value})); inp.click(); }
            }
        });
        pop.addEventListener('keydown', e => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
            if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !e.target.matches('input[type=number]')) { e.preventDefault(); pop.querySelector('[data-cadre-undo]')?.click(); }
        });
        const outside = e => { if (pop.contains(e.target) || e.target.closest?.('.ui-pop, .ui-colorbox, [class*="ui-color"], .cadre-btn') || (anchor && anchor.contains?.(e.target))) return; close(); };
        function place() {
            const narrow = window.innerWidth < 560;
            pop.classList.toggle('is-sheet', narrow);
            if (narrow) { Object.assign(pop.style, {left: '8px', right: '8px', top: 'auto', bottom: '8px'}); return; }
            const r = anchor?.getBoundingClientRect?.() || {left: 40, bottom: 80, top: 80, right: 40};
            const w = pop.offsetWidth || 340, h = pop.offsetHeight || 420;
            let left = Math.min(window.innerWidth - w - 8, Math.max(8, r.right - w));
            let top = r.bottom + 6; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
            if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
            Object.assign(pop.style, {left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto'});
        }
        function close() {
            if (!pop.isConnected) return;
            pop.remove(); document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', place);
            if (open?.el === pop) open = null;
            try { onClose?.({...cur}, !viaAll && JSON.stringify(cur) !== JSON.stringify(start)); } catch (e) { console.error(e); }
            try { anchor?.focus?.({preventScroll: true}); } catch (_) {}
        }
        draw();
        const canPop = typeof pop.showPopover === 'function';
        if (canPop) pop.setAttribute('popover', 'manual'); // au-dessus de tout, fenêtres comprises (la fenêtre des couleurs vient encore par-dessus)
        host.appendChild(pop);
        if (canPop) { try { pop.showPopover(); } catch (_) {} }
        place();
        setTimeout(() => { document.addEventListener('pointerdown', outside, true); }, 0);
        window.addEventListener('resize', place);
        try { pop.querySelector('[data-cadre-range="bw"]')?.focus({preventScroll: true}); } catch (_) {}
        open = {el: pop, close, get: () => ({...cur})};
        return open;
    }

    /* ═════════════ Un style écrit dans un attribut (« bw:5;bc:rouge;br:12 ») : Mon site web (data-cadre d'un bloc) ═════════════ */
    const toAttr = style => { const s = clean(style); return KEYS.filter(k => k in s).map(k => `${k}:${s[k]}`).join(';'); };
    const fromAttr = str => { const o = {}; String(str || '').slice(0, 200).split(';').forEach(d => { const i = d.indexOf(':'); if (i > 0) o[d.slice(0, i).trim()] = d.slice(i + 1).trim(); }); return clean(o); };
    /** une table {clé: style} validée (clés simples ; styles vides retirés) */
    const cleanMap = m => { const out = {}; if (!isObj(m)) return out; Object.entries(m).slice(0, 400).forEach(([k, st]) => { if (!/^[A-Za-z0-9_:.-]{1,80}$/.test(k)) return; const c = clean(st); if (Object.keys(c).length) out[k] = c; }); return out; };

    /* ═════════════ Un écran de blocs : 🖌 sur chaque bloc, « Cadre de tous les blocs… », ↶ Annuler ═════════════
     * blocks({root, sel, key, name, get, set, ro, host, after, allTitle, head}) → {paint(), edit(clé, ancre), editAll(ancre)}
     *   root : l'élément qui contient les blocs (ou () => élément) ; sel : le sélecteur des blocs dedans ; key(el) → la clé du bloc ;
     *   get() → la table gardée par l'écran {clé: style, __all: style} ; set(table) → l'enregistre (peut être une promesse ;
     *   appelé un peu après chaque changement, et tout de suite à la fermeture du panneau) ;
     *   name(el) → le nom du bloc ; ro() → vrai en consultation (le style se voit, les outils non ; par défaut : body.is-kiosk) ;
     *   host(el) → où mettre le 🖌 (rien : en coin, sur le bloc) ; after() → redessiner l'écran après ↶ ou « Pour tous » ;
     *   allTitle : « tous les blocs de la page » ; head : false si les blocs n'ont pas d'en-tête ; apply : false si l'écran pose le style lui-même. */
    function blocks(o) {
        const rootEl = () => (typeof o.root === 'function' ? o.root() : o.root);
        const ro = () => (o.ro ? !!o.ro() : document.body.classList.contains('is-kiosk'));
        const map = () => cleanMap(o.get?.());
        const els = () => { const r = rootEl(); return r ? [...r.querySelectorAll(o.sel)] : []; };
        const keyOf = el => String((o.key ? o.key(el) : el?.dataset?.cadreKey) || '');
        const nameOf = el => (el && o.name ? o.name(el) : '') || (el?.querySelector?.('h2, h3, h4, b')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) || T('Bloc');
        const find = k => els().find(el => keyOf(el) === k);
        let timer = 0, pending = null, last = null;
        const flush = () => { clearTimeout(timer); if (!pending) return Promise.resolve(); const m = pending; pending = null; last = m; try { return Promise.resolve(o.set(m)).catch(e => console.error(e)); } catch (e) { console.error(e); return Promise.resolve(); } };
        const later = m => { pending = m; clearTimeout(timer); timer = setTimeout(flush, o.delay ?? 300); };
        const redraw = () => { try { if (o.after) o.after(); else paint(); } catch (e) { console.error(e); } };
        const toast = (msg, before) => {
            const after = last || map();
            const put = async m => { pending = null; clearTimeout(timer); last = m; await o.set(m); redraw(); };
            const A = window.LCNDA_APP;
            if (A?.undoToast) A.undoToast(msg, {undo: () => put(before), redo: () => put(after)});
        };
        function paint() {
            const m = map(), noTools = ro();
            els().forEach(el => {
                const k = keyOf(el); if (!k) return;
                if (o.apply !== false) apply(el, merge(m.__all, m[k])); // (apply: false : l'écran pose lui-même le style, ex. en CSS simple)
                const h = (o.host && o.host(el)) || el, float = h === el; // host(el) vide : en coin, comme sans host
                const b = [...h.children].find(x => x.matches?.('[data-cadre-block]'));
                if (noTools) { b?.remove(); return; }
                if (b) return;
                h.insertAdjacentHTML('beforeend', buttonHtml(`data-cadre-block="${esc(k)}"`, {title: T('Cadre…'), cls: `icon-button small${float ? ' cadre-float' : ''}`}));
                if (float && getComputedStyle(el).position === 'static') el.classList.add('has-cadre-float');
            });
            const r = rootEl();
            if (r) { r.__cadreCtl = ctl; if (!r.__cadreBound) { r.__cadreBound = true; r.addEventListener('click', e => { const b = e.target.closest?.('[data-cadre-block]'); if (!b || !r.contains(b) || !r.__cadreCtl) return; e.preventDefault(); e.stopPropagation(); r.__cadreCtl.edit(b.dataset.cadreBlock, b); }, true); } }
        }
        function edit(k, anchor) {
            if (ro()) return null;
            const before = map(), name = nameOf(find(k));
            return editor(anchor || find(k), before[k] || {}, st => { const m = map(); if (isEmpty(st)) delete m[k]; else m[k] = clean(st); later(m); }, {
                title: name, base: before.__all || null, head: o.head !== false, preview: () => find(k),
                all: st => { const m = {}; Object.entries(map()).forEach(([x, v]) => { if (o.keep?.(x)) m[x] = v; }); if (!isEmpty(st)) m.__all = clean(st); pending = m; flush(); redraw(); toast(T('Tous les blocs de la page ont ce cadre'), before); },
                onClose: (st, changed) => { flush(); if (!changed) return; redraw(); toast(T('Cadre de « {nm} » changé', {nm: name}), before); }});
        }
        function editAll(anchor) {
            if (ro()) return null;
            const before = map();
            return editor(anchor, before.__all || {}, st => { const m = map(); if (isEmpty(st)) delete m.__all; else m.__all = clean(st); later(m); }, {
                title: o.allTitle || T('tous les blocs de la page'), head: o.head !== false, preview: () => els().filter(el => !before[keyOf(el)]),
                onClose: (st, changed) => { flush(); if (!changed) return; redraw(); toast(T('Cadre de tous les blocs changé'), before); }});
        }
        const ctl = {paint, edit, editAll, flush};
        return ctl;
    }

    // (ext.cadres.on / set : « Un cadre par personne » des listes de recherche, heritage-research-gaps.js ; gardés)
    ext.cadres = Object.assign(ext.cadres || {}, {clean, isEmpty, merge, apply, attrs, inline, label, buttonHtml, editor, colorCss, toAttr, fromAttr, cleanMap, blocks, PALETTE, KEYS, close: () => open?.close()});
})();
