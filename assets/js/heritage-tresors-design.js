/**
 * ✨ Trésors — 🎨 « Design de ce trésor… » : un seul moteur pour toutes les pages des Trésors (pas un cas par trésor).
 *  - Ouvert depuis le ⋯ de l'en-tête de la page d'un trésor, et le clic droit / ⋯ de sa carte dans l'accueil des Trésors.
 *  - Réglages : police, taille du titre / du texte / des petits textes, interligne ; couleurs (accent, fond de la page, fond des blocs,
 *    texte, liens ; palette de l'app ou couleur à soi) ; liens soulignés ou non ; mise en page des listes (liste, 2 ou 3 colonnes,
 *    cartes, tableau compact, groupes repliés) ; forme des blocs (coins, trait, épaisseur, couleur, ombre : le même moteur que
 *    🖌 Cadres, ext.cadres, et son éditeur complet pour les traits dessinés) ; espace entre les blocs et dedans ; largeur ;
 *    icônes et description affichées ou non.
 *  - Aperçu en direct, « ↶ Annuler » (sans confirmation), « ↺ Remettre comme au départ », « Appliquer à tous les trésors »,
 *    « Copier le design de… ».
 *  - Posé par des classes (trd-…) et des variables CSS (--trd-…) sur la page du trésor (section[data-tr-page]) : tresors-design.css.
 *    Les blocs (traits sur 3 côtés au moins) sont repérés tout seuls (trd-b), leurs conteneurs (trd-c : grille ou rangée ;
 *    trd-f : à la suite) et les listes (trd-l : la plus extérieure seulement ; data-trd-list pour en désigner une).
 *  - Les groupes repliables d'un trésor : <details class="trd-grp"> (fermés en mise en page « Groupes repliés »).
 *  - L'impression (T.printNode) reprend le design : printParts(el) → {cls, css} sans la feuille de l'app.
 *  - Gardé dans localStorage « genealogie-tresors-design » = {_tous: design commun, clé du trésor: design à lui} (défaut du site :
 *    SITE_DEFAULT_KEYS). Mode consultation : le design se voit, rien pour le changer.
 * API : LCNDA_EXT.tresorDesign = {KEY, read, write, clean, effective, apply, open, printParts, LAYOUTS, FONTS}
 * Essai : tests/test-tresors-design.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-tresors-design', ALL = '_tous';
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const C = () => ext.cadres || null;
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

    /** les polices : la liste commune de l'app (app-fonts.js : toutes les polices, en familles, + mes polices ; le bouton « Aa… » ouvre la fenêtre commune) */
    const F = window.LCNDA_FONTS, FONTS = F.LIST;
    const cleanFontName = F.clean;
    const fontStack = F.stack;
    const fontLabel = f => (f && f.startsWith('local:') ? f.slice(6) : i18n((FONTS.find(x => x[0] === f) || FONTS[0])[1]));

    /** la mise en page des listes */
    const LAYOUTS = [['', '▦', 'Comme prévu'], ['list', '☰', 'Liste'], ['cols2', '◫', '2 colonnes'], ['cols3', '▥', '3 colonnes'], ['cards', '▤', 'Cartes'], ['table', '≣', 'Tableau compact'], ['groups', '▸', 'Groupes repliés']];
    const WIDTHS = [['', 'Toute la largeur'], ['1400', 'Large'], ['1100', 'Moyenne'], ['860', 'Étroite (lecture)']];
    const RANGES = {title: [16, 60, 'px'], text: [12, 26, 'px'], small: [10, 20, 'px'], lh: [1.1, 2.2, ''], gap: [0, 48, 'px'], pad: [0, 40, 'px']};
    const COLORS = ['accent', 'bg', 'card', 'ink', 'link'];
    const PAL = () => C()?.PALETTE || [['encre', 'var(--ink)', 'Noir', '#080808'], ['bleu', 'var(--blue)', 'Bleu de l’app', '#0066cc']];
    const okColor = c => typeof c === 'string' && (/^#[0-9a-f]{6}$/i.test(c) || PAL().some(p => p[0] === c));
    const colorCss = c => (PAL().find(p => p[0] === c)?.[1]) || c;
    const colorFlat = c => { const p = PAL().find(x => x[0] === c); return p ? (p[3] || p[1]) : c; };

    /** un design validé (le reste est jeté) */
    function clean(d) {
        const o = {}; if (!isObj(d)) return o;
        if (typeof d.font === 'string' && (FONTS.some(f => f[0] && f[0] === d.font) || (/^local:/.test(d.font) && cleanFontName(d.font.slice(6))))) o.font = d.font.startsWith('local:') ? 'local:' + cleanFontName(d.font.slice(6)) : d.font;
        Object.entries(RANGES).forEach(([k, [lo, hi]]) => { const v = Number(d[k]); if (d[k] !== '' && d[k] != null && Number.isFinite(v)) o[k] = Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10; });
        COLORS.forEach(k => { if (okColor(d[k])) o[k] = d[k]; });
        if (d.under === 'on' || d.under === 'off') o.under = d.under;
        if (LAYOUTS.some(l => l[0] && l[0] === d.layout)) o.layout = d.layout;
        if (WIDTHS.some(w => w[0] && w[0] === String(d.width))) o.width = String(d.width);
        if (d.icons === 'off') o.icons = 'off';
        if (d.desc === 'off') o.desc = 'off';
        if (isObj(d.frame) && C()) { const f = C().clean(d.frame); delete f.mg; delete f.mgc; delete f.head; if (Object.keys(f).length) o.frame = f; }
        if (typeof d.fond === 'string' && /^(fond:[a-z]{2,20}|perso:[a-z0-9]{4,24})$/.test(d.fond)) { o.fond = d.fond; // 🧩 le motif du fond (catalogue commun, app-fond-partout.js) ; fondP : la tuile d'un de Mes fonds, recopiée
            if (d.fond.startsWith('perso:') && isObj(d.fondP) && typeof d.fondP.svg === 'string' && d.fondP.svg.length <= 16384) o.fondP = {nom: String(d.fondP.nom || '').slice(0, 60), svg: d.fondP.svg, r: isObj(d.fondP.r) ? {...d.fondP.r} : {}}; }
        if (typeof d.preset === 'string' && /^[a-z]{2,20}$/.test(d.preset)) o.preset = d.preset; // 🎨 un style tout prêt (heritage-tresors-t2.js) : le fond et les détails
        return o;
    }
    const read = () => { try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return isObj(t) ? t : {}; } catch (_) { return {}; } };
    /** garde la table validée (rien de réglé : la clé est retirée) */
    function write(t) {
        const out = {};
        Object.entries(isObj(t) ? t : {}).forEach(([k, d]) => { if (!/^[\w-]{1,60}$/.test(k)) return; const c = clean(d); if (Object.keys(c).length) out[k] = c; });
        try { if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out)); else localStorage.removeItem(KEY); } catch (_) {}
        return out;
    }
    /** le design d'un trésor : le design commun, puis le sien par-dessus (le cadre : fusionné comme 🖌 Cadres) */
    function effective(key, t = read()) {
        const base = clean(t[ALL]), own = clean(t[key]);
        const out = {...base, ...own};
        if (base.frame || own.frame) out.frame = C()?.merge ? C().merge(base.frame || {}, own.frame || {}) : {...base.frame, ...own.frame};
        if (out.frame && !Object.keys(out.frame).length) delete out.frame;
        return out;
    }

    /* ═════════ Poser le design sur la page ═════════ */
    const LIST_SEL = '[data-trd-list], .h-tr-list, .tr-ep-list, .tr-ep-gens, .tr-ep-goods, .h-tr-cards, .h-tr-uv-list, .h-tr-qp-list, .h-tr-cj-list, .h-tr-world, .h-tr2-rec, .h-tr-candles, .h-tr-stamps, ul, ol';
    const NOT_BLOCK = 'svg, canvas, button, input, select, textarea, label, summary, table *, .h-tr-noprint *, .pk-box, .pk-box *, [class*="picker"]'; // (le choix d'une personne : un champ, pas un bloc)
    function mark(page) {
        const body = page.querySelector('[data-tr-body]'); if (!body) return;
        let n = 0; const seen = [], put = []; // tout mesurer d'abord, tout écrire ensuite
        for (const el of body.querySelectorAll('div, section, article, aside, li, details, figure, form, fieldset, dl, table, ul, ol')) {
            if (++n > 4000) break;
            if (el.dataset.trdSeen) continue;
            if (el.matches(NOT_BLOCK) || el.closest('svg') || el.parentElement?.closest('form')) { seen.push(el); continue; }
            const r = el.getBoundingClientRect(); if (r.width < 60 || r.height < 22) continue; // (pas encore à sa taille : revu plus tard)
            seen.push(el);
            const cs = getComputedStyle(el);
            const sides = ['Top', 'Right', 'Bottom', 'Left'].filter(s => parseFloat(cs[`border${s}Width`]) >= 1 && !/none|hidden/.test(cs[`border${s}Style`]) && !/rgba\([^)]*,\s*0\)$|transparent/.test(cs[`border${s}Color`])).length;
            if (sides >= 3 || el.classList.contains('trd-grp')) {
                const p = el.parentElement; put.push([el, p && p !== page ? p : null, p && p !== page && /grid|flex/.test(getComputedStyle(p).display) ? 'trd-c' : 'trd-f']);
            }
        }
        seen.forEach(el => { el.dataset.trdSeen = '1'; });
        put.forEach(([el, p, c]) => { el.classList.add('trd-b'); if (p) p.classList.add(c); });
        // les listes : la plus extérieure seulement (des colonnes dans des colonnes seraient trop serrées)
        for (const el of body.querySelectorAll(LIST_SEL)) {
            if (el.classList.contains('trd-l') || el.closest('svg, form, .h-tr-noprint, table')) continue;
            if (el.parentElement?.closest('.trd-l')) continue;
            if (!el.matches('[data-trd-list]') && el.children.length < 2) continue;
            el.classList.add('trd-l');
        }
    }
    let frameT = null;
    /** pose le cadre (ext.cadres) sur les blocs repérés ; un bloc qui n'en a plus : remis comme 🖼 Cadres le veut */
    function paintFrames(page, frame) {
        const Cd = C(); if (!Cd) return;
        page.querySelectorAll('.trd-b').forEach(el => {
            if (frame) { Cd.apply(el, frame); el.dataset.trdFr = '1'; }
            else if (el.dataset.trdFr) { Cd.apply(el, {}); delete el.dataset.trdFr; clearTimeout(frameT); frameT = setTimeout(() => ext.cadresPages?.paint?.(), 30); }
        });
    }
    const SH = {
        soft: [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}],
        strong: [{x: 6, y: 6, b: 0, s: 0, c: 'encre', o: 100}],
    };
    const VARS = ['font', 'title', 'text', 'small', 'lh', 'accent', 'bg', 'card', 'ink', 'link', 'gap', 'pad', 'mw'];
    function apply(page, d) {
        if (!page) return;
        const key = page.dataset.trPage; d = d || effective(key);
        [...page.classList].filter(c => /^trd-/.test(c)).forEach(c => page.classList.remove(c));
        VARS.forEach(v => page.style.removeProperty('--trd-' + v)); page.style.removeProperty('--blue'); page.style.removeProperty('--card-bg');
        ['background-image', 'background-size', 'background-repeat', 'background-position', 'background-color'].forEach(p => page.style.removeProperty(p)); page.classList.remove('trd-fond-dark');
        page.classList.add('trd');
        const set = (v, val, cls = v) => { page.style.setProperty('--trd-' + v, val); page.classList.add('trd-' + cls); };
        if (d.font) set('font', fontStack(d.font));
        ['title', 'text', 'small', 'gap', 'pad'].forEach(k => { if (d[k] != null) set(k, d[k] + 'px'); });
        if (d.lh != null) set('lh', String(d.lh));
        if (d.accent) { set('accent', colorCss(d.accent)); page.style.setProperty('--blue', colorCss(d.accent)); }
        if (d.bg) set('bg', colorCss(d.bg));
        if (d.card) { set('card', colorCss(d.card)); page.style.setProperty('--card-bg', colorCss(d.card)); }
        const fc = fondCss(d); if (fc) { page.style.backgroundImage = fc.image; page.style.backgroundSize = fc.size; page.style.backgroundRepeat = fc.repeat; page.style.backgroundPosition = '0 0'; if (fc.own && !d.bg) page.style.backgroundColor = fc.color; page.classList.add('trd-fond'); if (fc.dark && !d.ink) page.classList.add('trd-fond-dark'); }
        if (d.ink) set('ink', colorCss(d.ink));
        if (d.link) set('link', colorCss(d.link));
        if (d.under) page.classList.add('trd-u-' + d.under);
        if (d.layout) page.classList.add('trd-lay-' + d.layout);
        if (d.width) set('mw', d.width + 'px', 'mw');
        if (d.icons === 'off') page.classList.add('trd-noic');
        if (d.desc === 'off') page.classList.add('trd-nodesc');
        if (d.preset) page.classList.add('trd-preset-' + d.preset);
        mark(page);
        paintFrames(page, d.frame || null);
        // les groupes repliables : tous fermés en « Groupes repliés » (ceux qui arrivent aussi) ; en quittant ce mode, comme le trésor les avait mis
        const was = page.dataset.trdLay || '', now = d.layout || '';
        page.querySelectorAll('details.trd-grp').forEach(g => {
            if (!g.dataset.trdWasOpen) g.dataset.trdWasOpen = g.open ? '1' : '0';
            if (now === 'groups') { if (was !== 'groups' || !g.dataset.trdG) { g.open = false; g.dataset.trdG = '1'; } }
            else if (g.dataset.trdG) { g.open = g.dataset.trdWasOpen === '1'; delete g.dataset.trdG; }
        });
        page.dataset.trdLay = now;
        watch(page);
    }
    /** 🧩 le motif du fond : {image, size, repeat, color, own (le fond a sa couleur : kraft, liège…), dark} ou null */
    function fondCss(d) {
        const FP = window.LCNDA_FOND_PARTOUT; if (!d.fond || !FP?.ok(d.fond)) return null;
        const c = FP.css(d.fond, {base: d.bg ? colorFlat(d.bg) : '#ffffff', perso: d.fondP}); if (c.image === 'none') return null;
        return {...c, own: !!window.LCNDA_FOND?.BOARD_BASE?.[FP.kindOf(d.fond)]};
    }
    /** la page se redessine (un autre choix, un calcul qui arrive) : les nouveaux blocs reçoivent le design */
    function watch(page) {
        if (page.__trdObs) return;
        let t = 0;
        const ob = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { if (!page.isConnected) { ob.disconnect(); return; } apply(page); }, 60); });
        ob.observe(page.querySelector('[data-tr-body]') || page, {childList: true, subtree: true});
        page.__trdObs = ob;
    }
    const pages = () => [...document.querySelectorAll('section[data-tr-page]')];
    const applyAll = () => pages().forEach(p => apply(p));
    window.addEventListener('storage', e => { if (e.key === KEY) applyAll(); });

    /* ═════════ L'impression : le même design, sans la feuille de l'app ═════════ */
    function printParts(el) {
        const page = el?.closest?.('section[data-tr-page]'); if (!page) return {cls: '', css: ''};
        const d = effective(page.dataset.trPage), r = [], P = '.pg';
        if (d.font) r.push(`${P},${P} *{font-family:${fontStack(d.font)}}`);
        if (d.title) r.push(`${P} h1{font-size:${d.title}px}`);
        if (d.text) r.push(`${P}{font-size:${d.text}px}`);
        if (d.small) r.push(`${P} small,${P} .h-tr-muted,${P} .tr-ep-src{font-size:${d.small}px}`);
        if (d.lh) r.push(`${P}{line-height:${d.lh}}`);
        if (d.ink) r.push(`${P}{color:${colorFlat(d.ink)}}`);
        if (d.bg) r.push(`${P}{background:${colorFlat(d.bg)}}`);
        const fc = fondCss(d); if (fc) r.push(`/*trd-fond*/${P}{${fc.own && !d.bg ? `background-color:${fc.color};` : ''}background-image:${fc.image};background-size:${fc.size};background-repeat:${fc.repeat};-webkit-print-color-adjust:exact;print-color-adjust:exact}/*/trd-fond*/`); // « Sans le fond » à l'impression (heritage-tresors-jeux.js)
        if (d.card) r.push(`${P} .trd-b{background:${colorFlat(d.card)}}`);
        if (d.accent) r.push(`${P} h1,${P} h3,${P} .h-tr-big{color:${colorFlat(d.accent)}}`);
        if (d.link) r.push(`${P} a{color:${colorFlat(d.link)}}`);
        r.push(`${P} a{text-decoration:${d.under === 'on' ? 'underline' : 'none'}}`);
        if (d.frame && C()) r.push(`${P} .trd-b{${C().inline(d.frame)}}`);
        if (d.pad != null) r.push(`${P} .trd-b{padding:${d.pad}px ${Math.round(d.pad * 1.25)}px}`);
        if (d.gap != null) r.push(`${P} .trd-l,${P} .trd-c{gap:${d.gap}px}`);
        const cols = {list: 1, cols2: 2, cols3: 3}[d.layout];
        if (cols) r.push(`${P} .trd-l{display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:${d.gap ?? 10}px}`);
        if (d.layout === 'cards') r.push(`${P} .trd-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(55mm,1fr));gap:${d.gap ?? 10}px}${P} .trd-l>*{border:1px solid #333;padding:3mm}`);
        if (d.layout === 'table') r.push(`${P} .trd-l{display:block}${P} .trd-l>*{border:0;border-bottom:1px solid #bbb;margin:0;padding:1.5mm 2mm;box-shadow:none}`);
        if (d.icons === 'off') r.push(`${P} .h-tr-ic{display:none}`);
        if (d.preset && ext.tresorDesignPresetCss) r.push(ext.tresorDesignPresetCss(d.preset, P)); // 🎨 style tout prêt (heritage-tresors-t2.js)
        return {cls: '', css: r.join('')};
    }

    /* ═════════ Le panneau ═════════ */
    let pop = null;
    const close = () => { if (!pop) return; const p = pop; pop = null; p.__trdClose?.(); p.remove(); document.body.classList.remove('trd-pop-on'); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop && !document.querySelector('.ui-actmenu, dialog[open]:not(.trd-pop)')) close(); });
    // en quittant la page du trésor, le panneau se ferme
    window.addEventListener('hashchange', () => { if (pop && !document.querySelector(`section[data-tr-page="${pop.dataset.trdKey}"]`)) close(); });

    /**
     * open(key) : le panneau « 🎨 Design de ce trésor » de la page ouverte (key : le trésor ; par défaut celui à l'écran) → l'élément, ou null
     * (pas de page de trésor à l'écran, ou consultation)
     */
    function open(key) {
        if (ro()) return null;
        const page = key ? document.querySelector(`section[data-tr-page="${CSS.escape(String(key))}"]`) : document.querySelector('section[data-tr-page]');
        if (!page) return null;
        key = page.dataset.trPage;
        close();
        const f = (ext.tresorFeatures || []).find(x => x.key === key);
        const hist = []; let drag = false, cadEd = null;
        const snap = () => JSON.stringify(read());
        const commit = (mut, {push = true} = {}) => { if (push) hist.push(snap()); const t = read(); mut(t); write(t); applyAll(); };
        const own = () => clean(read()[key]);
        const setOwn = (k, v, opts) => commit(t => { const d = clean(t[key]); if (v === undefined || v === null || v === '') delete d[k]; else d[k] = v; t[key] = d; }, opts);
        const setFrame = (patch, opts) => commit(t => { const d = clean(t[key]); const fr = {...(d.frame || {})}; Object.entries(patch).forEach(([k, v]) => { if (v === undefined) delete fr[k]; else fr[k] = v; }); d.frame = fr; t[key] = d; }, opts);

        const el = document.createElement('div');
        el.className = 'trd-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', i18n('🎨 Design de ce trésor')); el.setAttribute('data-ui-off', '1');
        el.dataset.trdKey = key; el.tabIndex = -1;
        pop = el;

        const sw = (k, val, {frame = false} = {}) => `<div class="trd-sws" role="group" aria-label="${esc(i18n('Couleur'))}"><button type="button" class="trd-sw is-def" data-trd-col="${k}" data-v="" aria-pressed="${!val}" title="${esc(i18n('Par défaut'))}">∅</button>${PAL().map(p => `<button type="button" class="trd-sw" data-trd-col="${k}" data-v="${esc(p[0])}" aria-pressed="${val === p[0]}" title="${esc(i18n(p[2]))}" style="background:${esc(p[1])}"></button>`).join('')}<label class="trd-sw trd-sw-pick" title="${esc(i18n('Une couleur à moi'))}"><input type="color" data-trd-pick="${k}" value="${esc(/^#/.test(val || '') ? val : '#3c78d8')}" aria-label="${esc(i18n('Une couleur à moi'))}"${frame ? ' data-trd-frame' : ''}></label></div>`;
        const range = (k, lab, def, step = 1) => {
            const d = effective(key), v = d[k], [lo, hi, u] = RANGES[k], on = own()[k] != null;
            return `<div class="trd-row"><div class="trd-rowh"><span class="trd-lab">${esc(i18n(lab))}</span><output data-trd-out="${k}">${v != null ? esc(String(v) + u) : esc(i18n('Par défaut'))}</output>${on ? `<button type="button" class="trd-mini" data-trd-unset="${k}" title="${esc(i18n('Par défaut'))}">↺</button>` : ''}</div><input type="range" data-trd-range="${k}" min="${lo}" max="${hi}" step="${step}" value="${esc(String(v ?? def))}" aria-label="${esc(i18n(lab))}"></div>`;
        };
        const seg = (k, items, val, attr = 'data-trd-set') => `<div class="trd-seg" role="group">${items.map(([v, l, ic]) => `<button type="button" ${attr}="${k}" data-v="${esc(v)}" aria-pressed="${String(val ?? '') === String(v)}">${ic ? `<span aria-hidden="true">${esc(ic)}</span> ` : ''}${esc(i18n(l))}</button>`).join('')}</div>`;
        const colorRow = (k, lab) => `<div class="trd-row"><span class="trd-lab">${esc(i18n(lab))}</span>${sw(k, effective(key)[k])}</div>`;

        function draw() {
            const d = effective(key), o = own(), t = read(), fr = d.frame || {};
            const others = Object.keys(t).filter(k => k !== key && k !== ALL && (ext.tresorFeatures || []).some(x => x.key === k));
            const shadow = fr.sh ? (JSON.stringify(fr.sh) === JSON.stringify(SH.soft) ? 'soft' : JSON.stringify(fr.sh) === JSON.stringify(SH.strong) ? 'strong' : 'accent') : fr.shadow === 'off' ? 'off' : fr.shadow === 'on' ? 'on' : '';
            const scroll = el.querySelector('.trd-body')?.scrollTop || 0;
            el.innerHTML = `<div class="trd-head"><div><b>${esc(i18n('🎨 Design de ce trésor'))}</b><small>${esc(f ? `${f.icon} ${i18n(f.title)}` : key)}</small></div><button type="button" class="trd-x" data-trd-close aria-label="${esc(i18n('Fermer'))}" title="${esc(i18n('Fermer'))}">×</button></div>
            <div class="trd-bar"><button type="button" class="button small secondary" data-trd-undo${hist.length ? '' : ' disabled'}>${esc(i18n('↶ Annuler'))}</button><button type="button" class="button small secondary" data-trd-reset${Object.keys(o).length ? '' : ' disabled'}>${esc(i18n('↺ Remettre comme au départ'))}</button></div>
            <div class="trd-body">
            ${t[ALL] ? `<p class="trd-note">${esc(i18n('Un design commun à tous les trésors s’applique aussi.'))} <button type="button" class="trd-linkbtn" data-trd-reset-all>${esc(i18n('L’enlever'))}</button></p>` : ''}
            ${(ext.tresorDesignSections || []).map(s => { try { return s.html(key, d); } catch (_) { return ''; } }).join('') /* 🎨 sections ajoutées (styles tout prêts : heritage-tresors-t2.js) */}
            <section><h3>${esc(i18n('Le texte'))}</h3>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Police'))}</span><div class="trd-inline"><select data-trd-font aria-label="${esc(i18n('Police'))}" data-lcf-sample="${esc(i18n('Les trésors de la famille'))}" data-lcf-title="${esc(i18n('La police de ce trésor'))}">${F.options(d.font || '')}</select></div></div>
              ${range('title', 'Taille du titre', 40)}${range('text', 'Taille du texte', 16)}${range('small', 'Petits textes', 13)}${range('lh', 'Interligne', 1.5, 0.1)}
            </section>
            <section><h3>${esc(i18n('Les couleurs'))}</h3>
              ${colorRow('accent', 'Couleur d’accent (titres, boutons)')}${colorRow('bg', 'Fond de la page')}${window.LCNDA_FOND_PARTOUT ? `<div class="trd-row"><span class="trd-lab">${esc(i18n('Motif du fond'))}</span><div class="lcp-row">${window.LCNDA_FOND_PARTOUT.button(d.fond || '', {attr: 'data-trd-fond', perso: d.fondP, base: d.bg ? colorFlat(d.bg) : '#ffffff', empty: i18n('Aucun motif')})}${o.fond ? `<button type="button" class="trd-mini" data-trd-unset="fond" title="${esc(i18n('Sans motif'))}">↺</button>` : ''}</div>${fondCss(d)?.dark && !d.ink ? `<p class="trd-note">${esc(i18n('Ce fond est foncé : choisis un texte clair (Texte, plus bas) pour bien lire.'))}</p>` : ''}</div>` : ''}${colorRow('card', 'Fond des blocs')}${colorRow('ink', 'Texte')}${colorRow('link', 'Liens')}
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Liens soulignés'))}</span>${seg('under', [['', 'Par défaut'], ['on', 'Soulignés'], ['off', 'Sans trait']], d.under)}</div>
            </section>
            <section><h3>${esc(i18n('La mise en page'))}</h3>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Les listes'))}</span><div class="trd-seg is-grid" role="group">${LAYOUTS.map(([v, ic, l]) => `<button type="button" data-trd-set="layout" data-v="${v}" aria-pressed="${(d.layout || '') === v}"><span aria-hidden="true">${ic}</span> ${esc(i18n(l))}</button>`).join('')}</div></div>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Largeur'))}</span>${seg('width', WIDTHS, d.width)}</div>
              <div class="trd-row trd-checks"><label><input type="checkbox" data-trd-show="icons"${d.icons === 'off' ? '' : ' checked'}> ${esc(i18n('Les icônes'))}</label><label><input type="checkbox" data-trd-show="desc"${d.desc === 'off' ? '' : ' checked'}> ${esc(i18n('La description sous le titre'))}</label></div>
            </section>
            <section><h3>${esc(i18n('La forme des blocs'))}</h3>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Coins'))}</span>${seg('br', [['', 'Par défaut'], ['0', 'Carrés'], ['6', 'Arrondis'], ['16', 'Très ronds']], fr.br != null ? String(fr.br) : '', 'data-trd-fr')}</div>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Trait'))}</span>${seg('bs', [['', 'Par défaut'], ['solid', 'Plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillé'], ['double', 'Double'], ['none', 'Aucun']], ['', 'solid', 'dashed', 'dotted', 'double', 'none'].includes(fr.bs || '') ? fr.bs || '' : 'x', 'data-trd-fr')}</div>
              <div class="trd-row"><div class="trd-rowh"><span class="trd-lab">${esc(i18n('Épaisseur du trait'))}</span><output data-trd-out="bw">${fr.bw != null ? fr.bw + 'px' : esc(i18n('Par défaut'))}</output></div><input type="range" data-trd-range="bw" min="0" max="8" step="1" value="${fr.bw ?? 2}" aria-label="${esc(i18n('Épaisseur du trait'))}"></div>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Couleur du trait'))}</span>${sw('bc', fr.bc, {frame: true})}</div>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Ombre'))}</span>${seg('shadow', [['', 'Par défaut'], ['on', 'Celle de l’app'], ['off', 'Aucune'], ['soft', 'Douce'], ['strong', 'Forte'], ['accent', 'De la couleur d’accent']], shadow, 'data-trd-sh')}</div>
              ${C()?.editor ? `<button type="button" class="button small secondary" data-trd-cadres>${esc(i18n('🖌 Plus de traits et d’ombres…'))}</button>` : ''}
            </section>
            <section><h3>${esc(i18n('L’espace'))}</h3>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Densité'))}</span>${seg('dens', [['tight', 'Serré'], ['normal', 'Normal'], ['airy', 'Aéré'], ['xairy', 'Très aéré']], d.gap == null && d.pad == null ? 'normal' : ({'6|6': 'tight', '16|14': 'normal', '24|20': 'airy', '36|28': 'xairy'})[`${d.gap}|${d.pad}`] || '', 'data-trd-dens')}</div>
              ${range('gap', 'Entre les blocs', 14)}${range('pad', 'Dans les blocs', 14)}
            </section>
            <section><h3>${esc(i18n('Partager ce design'))}</h3>
              <button type="button" class="button small secondary" data-trd-toall>${esc(i18n('Appliquer à tous les trésors'))}</button>
              <div class="trd-row"><span class="trd-lab">${esc(i18n('Copier le design de…'))}</span>${others.length || t[ALL] ? `<select data-trd-copy aria-label="${esc(i18n('Copier le design de…'))}"><option value="">${esc(i18n('Choisir un trésor…'))}</option>${t[ALL] ? `<option value="${ALL}">${esc(i18n('Le design commun à tous'))}</option>` : ''}${others.map(k => { const g = ext.tresorFeatures.find(x => x.key === k); return `<option value="${esc(k)}">${esc(`${g.icon} ${i18n(g.title)}`)}</option>`; }).join('')}</select>` : `<p class="trd-note">${esc(i18n('Aucun autre trésor n’a encore son design.'))}</p>`}</div>
            </section></div>`;
            const b = el.querySelector('.trd-body'); if (b) b.scrollTop = scroll;
        }
        el.addEventListener('click', async e => {
            const q = s => e.target.closest(s);
            if (q('[data-trd-close]')) return close();
            for (const s of ext.tresorDesignSections || []) if (s.click?.(e, {key, draw, push: () => hist.push(snap())})) return; // 🎨 sections ajoutées (heritage-tresors-t2.js)
            if (q('[data-trd-undo]')) { if (!hist.length) return; const s = hist.pop(); try { if (s === '{}') localStorage.removeItem(KEY); else localStorage.setItem(KEY, s); } catch (_) {} applyAll(); return draw(); }
            if (q('[data-trd-reset]')) { commit(t => { delete t[key]; }); return draw(); }
            if (q('[data-trd-reset-all]')) { commit(t => { delete t[ALL]; }); return draw(); }
            if (q('[data-trd-toall]')) {
                const before = snap(), d = effective(key);
                commit(t => { Object.keys(t).forEach(k => delete t[k]); t[ALL] = d; });
                A().undoToast?.(i18n('Ce design s’applique maintenant à tous les trésors.'), {undo: () => { try { if (before === '{}') localStorage.removeItem(KEY); else localStorage.setItem(KEY, before); } catch (_) {} applyAll(); if (pop === el) draw(); }});
                return draw();
            }
            const st = q('[data-trd-set]'); if (st) { setOwn(st.dataset.trdSet, st.dataset.v || undefined); return draw(); }
            const cl = q('[data-trd-col]'); if (cl) { const k = cl.dataset.trdCol; if (k === 'bc') setFrame({bc: cl.dataset.v || undefined}); else setOwn(k, cl.dataset.v || undefined); return draw(); }
            const un = q('[data-trd-unset]'); if (un) { if (un.dataset.trdUnset === 'fond') commit(t => { const d = clean(t[key]); delete d.fond; delete d.fondP; t[key] = d; }); else setOwn(un.dataset.trdUnset, undefined); return draw(); }
            const fb = q('[data-trd-fond]'); if (fb) { // 🧩 la grille commune des fonds : survol = aperçu sur la page du trésor, clic = on garde (↶ Annuler)
                const FP = window.LCNDA_FOND_PARTOUT; if (!FP) return;
                FP.open({anchor: fb, title: i18n('Fond de ce trésor'), value: effective(key).fond || '', base: effective(key).bg ? colorFlat(effective(key).bg) : '#ffffff', skip: ['uni'], zIndex: 100010, // au-dessus du panneau (.trd-pop : 100001)
                    onPreview: v => apply(page, v ? {...effective(key), fond: v, fondP: FP.snap(v) || undefined} : undefined),
                    onPick: v => { commit(t => { const d = clean(t[key]); d.fond = v; const p = FP.snap(v); if (p) d.fondP = p; else delete d.fondP; t[key] = d; }); if (pop === el) draw(); }});
                return; }
            const fr = q('[data-trd-fr]'); if (fr) { const k = fr.dataset.trdFr, v = fr.dataset.v; setFrame({[k]: v === '' ? undefined : k === 'br' ? Number(v) : v, ...(k === 'br' ? {rc: undefined} : {})}); return draw(); }
            const sh = q('[data-trd-sh]'); if (sh) { const v = sh.dataset.v, acc = effective(key).accent || 'bleu';
                setFrame(v === '' ? {shadow: undefined, sh: undefined} : v === 'on' || v === 'off' ? {shadow: v, sh: undefined} : {shadow: undefined, sh: v === 'accent' ? [{x: 5, y: 5, b: 0, s: 0, c: acc, o: 70}] : SH[v]}); return draw(); }
            const dn = q('[data-trd-dens]'); if (dn) { const m = {tight: [6, 6, 1.3], normal: [null, null, null], airy: [24, 20, 1.6], xairy: [36, 28, 1.8]}[dn.dataset.v];
                commit(t => { const d = clean(t[key]); ['gap', 'pad', 'lh'].forEach((k, i) => { if (m[i] == null) delete d[k]; else d[k] = m[i]; }); t[key] = d; }); return draw(); }
            if (q('[data-trd-fontpick]')) {
                const UI = window.LCNDA_UI; if (!UI?.openFontPicker) return;
                const cur = own().font || ''; const name = await UI.openFontPicker({value: cur.startsWith('local:') ? cur.slice(6) : fontLabel(cur), sample: i18n('Les trésors de la famille'), title: i18n('La police de ce trésor')});
                if (name && pop === el) { const known = FONTS.find(x => x[0] && x[1].toLowerCase() === String(name).toLowerCase()); setOwn('font', known ? known[0] : 'local:' + cleanFontName(name)); UI.rememberFont?.(name); draw(); }
                return;
            }
            if (q('[data-trd-cadres]')) {
                const Cd = C(); if (!Cd?.editor) return;
                hist.push(snap());
                cadEd = Cd.editor(q('[data-trd-cadres]'), effective(key).frame || {}, s => { setFrame(Object.fromEntries([...Cd.KEYS.map(k => [k, undefined]), ...Object.entries(Cd.clean(s))]), {push: false}); }, {title: i18n('Les blocs de ce trésor'), preview: () => [...page.querySelectorAll('.trd-b')], head: false, onClose: () => { if (pop === el) draw(); }});
                return;
            }
        });
        el.addEventListener('change', e => {
            const s = e.target;
            if (s.matches('[data-trd-font]')) { setOwn('font', s.value || undefined); return draw(); }
            if (s.matches('[data-trd-show]')) { setOwn(s.dataset.trdShow, s.checked ? undefined : 'off'); return draw(); }
            if (s.matches('[data-trd-copy]')) { const k = s.value; if (!k) return; const src = clean(read()[k]); commit(t => { t[key] = src; }); return draw(); }
            if (s.matches('[data-trd-range], [data-trd-pick]')) { drag = false; return draw(); }
        });
        el.addEventListener('input', e => {
            const s = e.target;
            const r = s.closest('[data-trd-range]');
            if (r) { const k = r.dataset.trdRange, v = Number(r.value); if (k === 'bw') setFrame({bw: v}, {push: !drag}); else setOwn(k, v, {push: !drag}); drag = true;
                const o = el.querySelector(`[data-trd-out="${k}"]`); if (o) o.textContent = v + (k === 'bw' ? 'px' : RANGES[k][2]); return; }
            const p = s.closest('[data-trd-pick]');
            if (p) { const k = p.dataset.trdPick; if (k === 'bc') setFrame({bc: p.value}, {push: !drag}); else setOwn(k, p.value, {push: !drag}); drag = true; }
        });
        el.addEventListener('pointerup', () => { if (drag) { drag = false; draw(); } });
        draw();
        document.body.appendChild(el); document.body.classList.add('trd-pop-on'); // (grand écran : la page se pousse à gauche, l'aperçu reste visible)
        el.__trdClose = () => { try { cadEd?.close?.(); } catch (_) {} };
        el.focus({preventScroll: true});
        return el;
    }

    ext.tresorDesign = {KEY, ALL, read, write, clean, effective, apply, applyAll, open, close, printParts, LAYOUTS, FONTS, fontStack};
})();
