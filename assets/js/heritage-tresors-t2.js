/**
 * ✨ Trésors — personnalisation (T2, apparence et impression) : 🖼 portraits, 🎨 styles tout prêts, 🖨 impression.
 *  - 🖼 Portraits (et photos) d'un trésor : forme (ronds, carrés, ovales, dans un cadre), ton (sépia, noir et blanc) et ce qu'on montre
 *    quand une fiche n'a pas de portrait (une silhouette ou les initiales : T.portraitUrl rend alors une petite image).
 *    Posé par des classes (t2-pt-…, t2-tone-…) sur la page du trésor (section[data-tr-page]) ; repris à l'impression.
 *  - 🎨 Styles tout prêts (parchemin, album, journal ancien, moderne, enfant) : un design complet de 🎨 « Design de ce trésor… »
 *    (heritage-tresors-design.js : police, couleurs, blocs, listes) + un « preset » (trd-preset-…) pour le fond et les détails.
 *  - 🖨 Impression : papier, sens, marges, en-tête et pied de page ({titre}, {date}), numéros de page, page de garde — autour de la
 *    fenêtre « Imprimer » commune (ext.tresorPrint, heritage-tresors-jeux.js), pour ce trésor ou pour tous.
 *  - Les réglages : localStorage « genealogie-tresors-apparence » = {_tous: réglages communs, clé du trésor: les siens} (💾 Réglages enregistrés).
 *  - Les sections vont dans le panneau commun « ⚙️ Réglages de ce trésor » (ext.tresorPanelSections) ; sans lui, une petite fenêtre
 *    « 🖼 Portraits et impression… » (ext.tresorT2.openDialog).
 * API : LCNDA_EXT.tresorT2 = {KEY, read, write, clean, effective, PRESETS, applyPreset, openDialog, sections, silhouette, initials}
 * Essai : tests/test-tresors-t2.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-tresors-apparence', ALL = '_tous';
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const currentKey = () => document.querySelector('#workspace section[data-tr-page]')?.dataset.trPage || '';
    const featureOf = k => (ext.tresorFeatures || []).find(f => f.key === k);

    /* ═════════ Les réglages ═════════ */
    const SHAPES = [['', 'Comme prévu'], ['round', 'Ronds'], ['oval', 'Ovales'], ['square', 'Carrés'], ['frame', 'Dans un cadre']];
    const TONES = [['', 'Couleurs'], ['sepia', 'Sépia'], ['bw', 'Noir et blanc']];
    const NONES = [['', 'Comme prévu'], ['silhouette', 'Une silhouette'], ['initials', 'Les initiales']];
    const PAPERS = [['', 'Au choix'], ['A4', 'A4'], ['A5', 'A5'], ['A3', 'A3']];
    const ORIENTS = [['', 'Au choix'], ['portrait', 'Portrait'], ['landscape', 'Paysage']];
    const MARGINS = [['', 'Comme prévu'], ['0', 'Aucune'], ['8', 'Étroites (8 mm)'], ['15', 'Normales (15 mm)'], ['25', 'Larges (25 mm)']];
    const NUMS = [['', 'Sans'], ['center', 'En bas, au milieu'], ['right', 'En bas, à droite']];
    const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const inList = (l, v) => l.some(x => x[0] && x[0] === String(v ?? ''));
    function clean(d) {
        const o = {}; if (!isObj(d)) return o;
        if (inList(SHAPES, d.shape)) o.shape = d.shape;
        if (inList(TONES, d.tone)) o.tone = d.tone;
        if (inList(NONES, d.none)) o.none = d.none;
        if (inList(PAPERS, d.paper)) o.paper = d.paper;
        if (inList(ORIENTS, d.orient)) o.orient = d.orient;
        if (inList(MARGINS, d.margin)) o.margin = String(d.margin);
        if (inList(NUMS, d.num)) o.num = d.num;
        ['head', 'foot', 'coverTitle', 'coverSub'].forEach(k => { const v = txt(d[k], 120); if (v) o[k] = v; });
        if (d.cover === true) o.cover = true;
        return o;
    }
    const read = () => { try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return isObj(t) ? t : {}; } catch (_) { return {}; } };
    function write(t) {
        const out = {};
        Object.entries(isObj(t) ? t : {}).forEach(([k, d]) => { if (!/^[\w-]{1,60}$/.test(k)) return; const c = clean(d); if (Object.keys(c).length) out[k] = c; });
        try { if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out)); else localStorage.removeItem(KEY); } catch (_) {}
        return out;
    }
    /** les réglages d'un trésor : les communs, puis les siens par-dessus */
    const effective = (key, t = read()) => ({...clean(t[ALL]), ...(key && key !== ALL ? clean(t[key]) : {})});

    /* ═════════ 🖼 Les portraits ═════════ */
    const initialsOf = p => `${String(p?.first || p?.name || '?').trim()[0] || '?'}${String(p?.last || '').trim()[0] || ''}`.toUpperCase();
    const HUES = ['#7a5c3e', '#4f6d7a', '#6b4f7a', '#5b7a4f', '#7a4f55', '#4f5b7a', '#7a6a3e'];
    const hash = s => { let h = 5381; for (const ch of String(s)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return h; };
    const svgUrl = svg => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg data-t2pt="1" ')); // (repérée par « data-t2pt » : la forme et le ton s'y posent)
    /** une silhouette (homme, femme, ou neutre), sur fond doux : une image SVG en data: */
    function silhouette(p) {
        const f = p?.gender === 'female', bg = f ? '#eadfe3' : p?.gender === 'male' ? '#dfe5ea' : '#e6e2da', fg = f ? '#9a7f88' : p?.gender === 'male' ? '#7f8c99' : '#8f877a';
        const hair = f ? `<path d="M30 44c0-16 8-25 20-25s20 9 20 25c0 10-3 18-3 18H33s-3-8-3-18z" fill="${fg}" opacity=".75"/>` : '';
        return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/>${hair}<circle cx="50" cy="40" r="17" fill="${fg}"/><path d="M14 100c2-22 17-34 36-34s34 12 36 34z" fill="${fg}"/></svg>`);
    }
    /** les initiales sur un fond de couleur (toujours la même pour un même nom) */
    function initials(p) {
        const ini = initialsOf(p).replace(/[&<>"']/g, ''), bg = HUES[hash(`${p?.first || ''}${p?.last || ''}${p?.id || ''}`) % HUES.length];
        return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/><text x="50" y="50" dy=".35em" text-anchor="middle" font-family="Georgia,serif" font-size="${ini.length > 1 ? 40 : 48}" font-weight="700" fill="${(globalThis.LCNDA_UI?.inkOn?.(bg) || '#000000')}">${ini}</text></svg>`);
    }
    /** T.portraitUrl : sans portrait, la silhouette ou les initiales si le trésor le demande (sinon comme avant : '') */
    function wrapPortrait() {
        const T = ext.tresors?.T; if (!T || T.__t2pt) return !!T;
        const orig = T.portraitUrl;
        T.portraitUrl = p => { const u = orig(p); if (u || !p) return u; const n = effective(currentKey()).none; return n === 'silhouette' ? silhouette(p) : n === 'initials' ? initials(p) : u; };
        T.__t2pt = true; return true;
    }
    /** les classes de la page du trésor (forme et ton des portraits) */
    function paint(page) {
        if (!page) return; const d = effective(page.dataset.trPage);
        [...page.classList].filter(c => /^t2-(pt|tone)-/.test(c)).forEach(c => page.classList.remove(c));
        if (d.shape) page.classList.add('t2-pt-' + d.shape);
        if (d.tone) page.classList.add('t2-tone-' + d.tone);
    }
    const paintAll = () => document.querySelectorAll('section[data-tr-page]').forEach(paint);
    /** la même chose à l'impression (les images des médias et les silhouettes) */
    function portraitCss(d) {
        const I = 'img[src^="media/"],img[src*="data-t2pt"]', r = [];
        if (d.tone === 'sepia') r.push(`${I},svg image{filter:sepia(.85) contrast(1.05)}`);
        if (d.tone === 'bw') r.push(`${I},svg image{filter:grayscale(1)}`);
        if (d.shape === 'round') r.push(`${I}{border-radius:50%;object-fit:cover;aspect-ratio:1/1}`);
        if (d.shape === 'oval') r.push(`${I}{border-radius:50%;object-fit:cover}`);
        if (d.shape === 'square') r.push(`${I}{border-radius:0}`);
        if (d.shape === 'frame') r.push(`${I}{border-radius:0;border:2mm solid #fff;outline:.3mm solid #333;box-shadow:1mm 1mm 0 rgba(0,0,0,.25);background:#fff}`);
        return r.join('');
    }

    /* ═════════ 🎨 Les styles tout prêts (un design de heritage-tresors-design.js) ═════════ */
    const PRESETS = [
        {id: 'parchemin', icon: '📜', label: 'Parchemin', d: {font: 'garamond', bg: '#f1e4c3', card: '#faf1d8', ink: '#3b2a14', accent: '#7a4a12', link: '#7a4a12', under: 'off', lh: 1.6, frame: {br: 2, bs: 'double', bw: 3, bc: '#8a6a3a', shadow: 'off'}}},
        {id: 'album', icon: '📷', label: 'Album photo', d: {font: 'georgia', bg: '#ebe5da', card: '#ffffff', ink: '#2b2b2b', accent: '#8c2f39', link: '#8c2f39', layout: 'cards', frame: {br: 0, bs: 'solid', bw: 1, bc: '#cfc6b4', sh: [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}]}}},
        {id: 'journal', icon: '📰', label: 'Journal ancien', d: {font: 'times', bg: '#f2efe6', card: '#f7f4ec', ink: '#111111', accent: '#111111', link: '#111111', under: 'on', layout: 'cols2', lh: 1.35, frame: {br: 0, bs: 'solid', bw: 1, bc: '#111111', shadow: 'off'}}},
        {id: 'moderne', icon: '◻️', label: 'Moderne', d: {font: 'system', bg: '#ffffff', card: '#f5f6f8', ink: '#14161a', accent: '#2f6fdf', link: '#2f6fdf', under: 'off', frame: {br: 12, bs: 'solid', bw: 1, bc: '#d9dde3', sh: [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}]}}},
        {id: 'enfant', icon: '🧸', label: 'Pour les enfants', d: {font: 'comicsans', bg: '#fff6dc', card: '#ffffff', ink: '#2d2d2d', accent: '#e8590c', link: '#e8590c', title: 44, text: 18, frame: {br: 16, bs: 'solid', bw: 3, bc: '#e8590c', sh: [{x: 6, y: 6, b: 0, s: 0, c: 'encre', o: 100}]}}},
    ];
    const presetOf = id => PRESETS.find(p => p.id === id);
    /** le fond et les détails d'un style, à l'impression (P : le conteneur imprimé) */
    ext.tresorDesignPresetCss = (id, P = '.pg') => ({
        parchemin: `${P}{background:#f1e4c3 radial-gradient(ellipse at 20% 10%,rgba(255,255,255,.55),transparent 60%)}${P} h1,${P} h2,${P} h3{font-variant:small-caps;letter-spacing:.03em}`,
        album: `${P} img{border:2mm solid #fff;box-shadow:0 .6mm 2mm rgba(0,0,0,.3)}`,
        journal: `${P} h1{text-transform:uppercase;letter-spacing:.08em;text-align:center;border-bottom:1mm double #111;padding-bottom:2mm}`,
        moderne: `${P} h1{letter-spacing:-.01em}`,
        enfant: `${P} h1{color:#e8590c}`,
    })[id] || '';
    /** pose un style sur un trésor (ou sur tous : key = '_tous'), avec ↶ Annuler ; after : redessiner (le panneau) */
    function applyPreset(key, id, {after = null} = {}) {
        const TD = ext.tresorDesign, p = presetOf(id); if (!TD || !p || ro()) return false;
        const before = localStorage.getItem(TD.KEY), t = TD.read();
        t[key] = {...JSON.parse(JSON.stringify(p.d)), preset: p.id}; TD.write(t); TD.applyAll?.();
        after?.();
        const name = i18n(p.label);
        A().undoToast?.(key === TD.ALL ? i18n('Style « {name} » pour tous les trésors.', {name}) : i18n('Style « {name} » posé sur ce trésor.', {name}), {undo: () => { try { if (before == null) localStorage.removeItem(TD.KEY); else localStorage.setItem(TD.KEY, before); } catch (_) {} TD.applyAll?.(); after?.(); }});
        return true;
    }
    const presetsHtml = key => {
        const cur = ext.tresorDesign?.read?.()[key]?.preset || '';
        return `<div class="t2-presets" role="group" aria-label="${esc(i18n('Styles tout prêts'))}">${PRESETS.map(p => `<button type="button" class="t2-preset" data-t2-preset="${p.id}" aria-pressed="${cur === p.id}" style="--t2p-bg:${p.d.bg};--t2p-card:${p.d.card};--t2p-ink:${p.d.ink};--t2p-acc:${p.d.accent}"><span class="t2-preset-prev" aria-hidden="true"><i></i><em></em></span><span>${esc(p.icon)} ${esc(i18n(p.label))}</span></button>`).join('')}</div>`;
    };
    // 🎨 dans le panneau « Design de ce trésor… » : une section en haut (crochet ext.tresorDesignSections de heritage-tresors-design.js)
    (ext.tresorDesignSections = ext.tresorDesignSections || []).push({
        id: 't2-presets',
        html: key => `<section class="t2-dsec"><h3>${esc(i18n('Styles tout prêts'))}</h3>${presetsHtml(key)}<p class="trd-note">${esc(i18n('Un clic pose le style sur ce trésor ; tout reste réglable en dessous.'))}</p></section>`,
        click: (e, ctx) => { const b = e.target.closest('[data-t2-preset]'); if (!b) return false; ctx.push?.(); applyPreset(ctx.key, b.dataset.t2Preset, {after: () => ctx.draw?.()}); return true; },
    });

    /* ═════════ 🖨 L'impression ═════════ */
    const cssStr = s => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ')}"`;
    const today = () => { try { return new Date().toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); } };
    const fill = (s, title) => String(s || '').replace(/\{titre\}/g, () => title).replace(/\{date\}/g, today());
    /** le nom de famille de la personne de départ (pour la page de garde) */
    let famName = '';
    // (lu seulement quand un écran des Trésors est montré : pas l'arbre entier à chaque démarrage, ni sur l'écran d'installation sans base)
    const trShown = () => !!document.querySelector('#workspace > .h-tr');
    let famP = null;
    const loadFam = () => famP || (famP = ext.tresors?.T?.tree?.().then(tr => { const s = ext.tresors.T.start(tr); famName = s?.last ? String(s.last).toUpperCase() : ''; }).catch(() => {}) || null);
    function coverHtml(d, title) {
        const t = fill(d.coverTitle, title) || title, sub = fill(d.coverSub, title) || (famName ? i18n('La famille {name}', {name: famName}) : '');
        return `<div class="t2-cover"><div class="t2-cover-in"><p class="t2-cover-orn">❦</p><h1>${esc(t)}</h1>${sub ? `<p class="t2-cover-sub">${esc(sub)}</p>` : ''}<p class="t2-cover-date">${esc(today())}</p></div></div>`;
    }
    const COVER_CSS = '.t2-cover{break-after:page;page-break-after:always;display:flex;align-items:center;justify-content:center;min-height:240mm;text-align:center;font-family:Georgia,serif;color:#222}.t2-cover-in{border:.6mm double #555;padding:18mm 14mm;max-width:150mm}.t2-cover h1{font-size:28pt;margin:4mm 0}.t2-cover-sub{font-size:15pt;font-style:italic;margin:0 0 6mm}.t2-cover-date{font-size:10pt;color:#666;margin:0}.t2-cover-orn{font-size:22pt;margin:0;color:#7a4a12}';
    /** ce que l'impression d'un trésor ajoute : css, page de garde, options de la fenêtre */
    function printParts(key, title, {noCover = false} = {}) {
        const d = effective(key), css = [portraitCss(d)], opts = {};
        if (d.paper) opts.paper = d.paper;
        if (d.orient) opts.orientation = d.orient;
        const deco = d.head || d.foot || d.num;
        let margin = d.margin != null ? Number(d.margin) : null; if (deco && (margin == null || margin < 10)) margin = Math.max(margin || 0, 12);
        if (margin != null) { opts.margin = margin; css.push(`@page{margin:${margin}mm}`); }
        if (deco) {
            const box = [];
            if (d.head) box.push(`@top-center{content:${cssStr(fill(d.head, title))};font:9pt Georgia,serif;color:#555}`);
            if (d.foot) box.push(`@bottom-left{content:${cssStr(fill(d.foot, title))};font:9pt Georgia,serif;color:#555}`);
            if (d.num) box.push(`@bottom-${d.num === 'right' ? 'right' : 'center'}{content:counter(page) " / " counter(pages);font:9pt Georgia,serif;color:#555}`);
            css.push(`@page{${box.join('')}}`);
            if (d.cover && !noCover) css.push('@page:first{@top-center{content:none}@bottom-left{content:none}@bottom-center{content:none}@bottom-right{content:none}}');
        }
        const cover = d.cover && !noCover ? coverHtml(d, title) : '';
        if (cover) css.push(COVER_CSS);
        return {css: css.join(''), cover, opts};
    }
    /** la fenêtre « Imprimer » des trésors, avec les réglages d'impression du trésor (opts.t2Key : un autre trésor ; opts.t2NoCover) */
    function wrapPrint() {
        const orig = ext.tresorPrint; if (!orig || orig.__t2) return !!orig;
        const w = (title, css = '', body = '', opts = {}) => {
            const {t2Key, t2NoCover, ...o} = opts || {}, plain = String(title).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&');
            const p = printParts(t2Key || currentKey(), plain, {noCover: !!t2NoCover});
            return orig(title, `${css}${p.css}`, `${p.cover}${body}`, {...o, ...p.opts});
        };
        w.__t2 = true; ext.tresorPrint = w; return true;
    }
    ext.tresorPrintParts = printParts;

    /* ═════════ Les sections du panneau « ⚙️ Réglages de ce trésor » ═════════ */
    const seg = (k, items, val) => `<div class="t2-seg" role="group">${items.map(([v, l]) => `<button type="button" data-t2-set="${k}" data-v="${esc(v)}" aria-pressed="${String(val ?? '') === String(v)}">${esc(i18n(l))}</button>`).join('')}</div>`;
    const row = (lab, field) => `<div class="t2-row"><span class="t2-lab">${esc(i18n(lab))}</span>${field}</div>`;
    const own = key => clean(read()[key || ALL]);
    const scopeNote = key => (key === ALL ? '' : read()[ALL] && Object.keys(clean(read()[ALL])).length ? `<p class="t2-note">${esc(i18n('Des réglages communs à tous les trésors s’appliquent aussi.'))}</p>` : '');
    const acts = key => `<div class="t2-acts"><button type="button" class="button small secondary" data-t2-undo disabled>${esc(i18n('↶ Annuler'))}</button><button type="button" class="button small secondary" data-t2-reset>${esc(i18n('↺ Remettre comme au départ'))}</button>${key === ALL ? '' : `<button type="button" class="button small secondary" data-t2-toall>${esc(i18n('Pour tous les trésors'))}</button>`}</div>`;
    const portraitSec = key => { const d = effective(key);
        return `<div class="t2-sec" data-t2-sec="pt" data-t2-key="${esc(key)}">${scopeNote(key)}
            ${row('Forme', seg('shape', SHAPES, d.shape))}${row('Couleur des photos', seg('tone', TONES, d.tone))}${row('Sans portrait', seg('none', NONES, d.none))}
            <p class="t2-note">${esc(i18n('Les portraits et les photos de ce trésor, à l’écran et à l’impression.'))}</p>${acts(key)}</div>`; };
    const printSec = key => { const d = effective(key), field = (k, ph) => `<input type="text" data-t2-text="${k}" maxlength="120" value="${esc(own(key)[k] || '')}" placeholder="${esc(i18n(ph))}" aria-label="${esc(i18n(ph))}">`;
        return `<div class="t2-sec" data-t2-sec="pr" data-t2-key="${esc(key)}">${scopeNote(key)}
            ${row('Papier', seg('paper', PAPERS, d.paper))}${row('Sens', seg('orient', ORIENTS, d.orient))}
            ${row('Marges', `<select data-t2-sel="margin" aria-label="${esc(i18n('Marges'))}">${MARGINS.map(([v, l]) => `<option value="${v}"${String(d.margin ?? '') === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>`)}
            ${row('En-tête', field('head', 'ex. Famille MAZAUD · {titre}'))}${row('Pied de page', field('foot', 'ex. Imprimé le {date}'))}
            ${row('Numéros de page', seg('num', NUMS, d.num))}
            <label class="t2-check"><input type="checkbox" data-t2-check="cover"${d.cover ? ' checked' : ''}> ${esc(i18n('Une page de garde'))}</label>
            <div class="t2-cov"${d.cover ? '' : ' hidden'}>${row('Titre de la page de garde', field('coverTitle', 'Le titre du trésor'))}${row('Sous-titre', field('coverSub', 'ex. La famille MAZAUD'))}</div>
            <p class="t2-note">${esc(i18n('{titre} : le titre du trésor ; {date} : la date du jour. En-tête, pied et numéros s’impriment dans la marge.'))}</p>${acts(key)}</div>`; };
    /** relie une section (pt ou pr) : chaque changement est gardé tout de suite ; ↶ Annuler (dans la section), ↺, « Pour tous » (↶ Annuler) */
    function bindSec(el, key) {
        const sec = el.matches?.('[data-t2-sec]') ? el : el.querySelector('[data-t2-sec]'); if (!sec || sec.__t2) return; sec.__t2 = true;
        const k = key || ALL, kind = sec.dataset.t2Sec, hist = [];
        if (ro()) { sec.querySelectorAll('button, input, select').forEach(x => { x.disabled = true; }); return; }
        const snap = () => localStorage.getItem(KEY);
        const restore = s => { try { if (s == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, s); } catch (_) {} };
        const redraw = () => { const t = document.createElement('template'); t.innerHTML = (kind === 'pt' ? portraitSec : printSec)(k).trim(); const n = t.content.firstElementChild; sec.replaceWith(n); n.__hist = hist; bindSec(n, k); n.querySelector('[data-t2-undo]').disabled = !hist.length; paintAll(); };
        if (sec.__hist) hist.push(...sec.__hist); sec.querySelector('[data-t2-undo]').disabled = !hist.length;
        const set = (f, v) => { hist.push(snap()); const t = read(); const d = clean(t[k]); if (v === undefined || v === '' || v === false) delete d[f]; else d[f] = v; t[k] = d; write(t); redraw(); };
        sec.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !sec.contains(b)) return;
            if (b.matches('[data-t2-set]')) return set(b.dataset.t2Set, b.dataset.v || undefined);
            if (b.matches('[data-t2-undo]')) { if (!hist.length) return; restore(hist.pop()); return redraw(); }
            if (b.matches('[data-t2-reset]')) { hist.push(snap()); const t = read(), d = clean(t[k]), F = kind === 'pt' ? ['shape', 'tone', 'none'] : ['paper', 'orient', 'margin', 'head', 'foot', 'num', 'cover', 'coverTitle', 'coverSub']; F.forEach(f => delete d[f]); t[k] = d; write(t); return redraw(); }
            if (b.matches('[data-t2-toall]')) {
                const before = snap(), t = read(), d = clean(t[k]), F = kind === 'pt' ? ['shape', 'tone', 'none'] : ['paper', 'orient', 'margin', 'head', 'foot', 'num', 'cover'];
                const all = clean(t[ALL]); F.forEach(f => { if (d[f] != null) all[f] = d[f]; else delete all[f]; });
                t[ALL] = all; Object.keys(t).forEach(x => { if (x !== ALL) { const o = clean(t[x]); F.forEach(f => delete o[f]); t[x] = o; } }); write(t); redraw();
                A().undoToast?.(i18n('Ces réglages s’appliquent maintenant à tous les trésors.'), {undo: () => { restore(before); paintAll(); }});
            }
        });
        sec.addEventListener('change', e => {
            const s = e.target;
            if (s.matches('[data-t2-sel]')) return set(s.dataset.t2Sel, s.value || undefined);
            if (s.matches('[data-t2-check]')) return set(s.dataset.t2Check, s.checked || undefined);
            if (s.matches('[data-t2-text]')) return set(s.dataset.t2Text, txt(s.value, 120) || undefined);
        });
    }
    /** le trésor visé : celui du panneau, ou « tous » quand le panneau commun est réglé sur « Tous les trésors » (ctx.scope) */
    const scopeOf = (key, ctx) => (ctx?.scope === ALL || !key ? ALL : key);
    const SECTIONS = [
        {id: 't2-styles', title: '🎨 Styles tout prêts', html: (key, ctx) => `<div class="t2-sec" data-t2-sec="st">${presetsHtml(scopeOf(key, ctx))}<p class="t2-note">${esc(i18n('Le reste du design se règle dans « 🎨 Design de ce trésor… ».'))}</p></div>`,
            bind: (el, key, ctx) => { if (!el) return; const k = scopeOf(key, ctx); if (ro()) { el.querySelectorAll('[data-t2-preset]').forEach(b => { b.disabled = true; }); return; }
                el.addEventListener('click', e => { const b = e.target.closest('[data-t2-preset]'); if (!b) return; applyPreset(k, b.dataset.t2Preset, {after: () => el.querySelectorAll('[data-t2-preset]').forEach(x => x.setAttribute('aria-pressed', String(ext.tresorDesign?.read?.()[k]?.preset === x.dataset.t2Preset)))}); }); }},
        {id: 't2-portraits', title: '🖼 Portraits', html: (key, ctx) => portraitSec(scopeOf(key, ctx)), bind: (el, key, ctx) => el && bindSec(el, scopeOf(key, ctx))},
        {id: 't2-impression', title: '🖨 Impression', html: (key, ctx) => printSec(scopeOf(key, ctx)), bind: (el, key, ctx) => el && bindSec(el, scopeOf(key, ctx))},
    ];
    // le panneau commun (T1) : ext.tresorPanelSections, créé s'il n'existe pas encore
    ext.tresorPanelSections = ext.tresorPanelSections || [];
    SECTIONS.forEach(s => { if (!ext.tresorPanelSections.some(x => x.id === s.id)) ext.tresorPanelSections.push(s); });

    /** sans le panneau commun : une fenêtre « 🖼 Portraits et impression » (key : un trésor, ou '_tous') */
    function openDialog(key = currentKey() || ALL) {
        if (ro()) return null;
        const f = featureOf(key), d = document.createElement('dialog');
        d.className = 'modal t2-dlg'; d.setAttribute('aria-label', i18n('🖼 Portraits et impression'));
        d.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(i18n('TRÉSORS'))}</span><h2>${esc(i18n('🖼 Portraits et impression'))}</h2><small>${esc(f ? `${f.icon} ${i18n(f.title)}` : i18n('Tous les trésors'))}</small></div><button type="button" class="icon-button" data-t2-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="t2-dlg-body">${SECTIONS.filter(s => key !== ALL || s.id !== 't2-styles').map(s => `<section class="t2-dlg-sec" data-t2-ds="${s.id}"><h3>${esc(i18n(s.title))}</h3>${s.html(key)}</section>`).join('')}</div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button" data-t2-x>${esc(i18n('Fermer'))}</button></div></form>`;
        document.body.appendChild(d);
        SECTIONS.forEach(s => { const el = d.querySelector(`[data-t2-ds="${s.id}"]`); if (el) s.bind(el, key); });
        d.addEventListener('click', e => { if (e.target.closest('[data-t2-x]')) d.close(); });
        d.addEventListener('close', () => d.remove());
        d.showModal(); return d;
    }

    /* ═════════ Branché sur les pages des trésors ═════════ */
    function init() {
        wrapPortrait(); wrapPrint(); if (trShown()) loadFam();
        const ws = document.getElementById('workspace');
        if (ws && !ws.__t2pt) { ws.__t2pt = true; new MutationObserver(() => { if (trShown()) loadFam(); const pg = ws.querySelector(':scope > section[data-tr-page]'); if (pg && !pg.__t2) { pg.__t2 = true; wrapPortrait(); paint(pg); } }).observe(ws, {childList: true}); }
        paintAll();
    }
    window.addEventListener('storage', e => { if (e.key === KEY) paintAll(); });
    window.addEventListener('lcnda:data-changed', () => { famName = ''; famP = null; setTimeout(() => { if (trShown()) loadFam(); }, 500); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true}); else init();
    window.addEventListener('load', init, {once: true});

    ext.tresorT2 = {KEY, ALL, read, write, clean, effective, PRESETS, applyPreset, openDialog, sections: SECTIONS, silhouette, initials, printParts, paintAll};
})();
