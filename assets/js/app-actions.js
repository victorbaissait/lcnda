/* LCNDA — K14 « ⋯ » et clic droit : toujours le même menu d'actions de l'app (UI.menuAt, maquette harmonisation K14, validée).
 * - « ⋯ » fait d'un <details> (en-têtes de page, vignettes…) : un clic ouvre UI.menuAt avec les mêmes boutons (cliqués pour de vrai :
 *   leurs écouteurs ne changent pas) ; sans ceux qui sont cachés (hidden, « Masqué » d'une barre à la carte : data-bar-hidden, app-barres.js).
 * - Clic droit sur une ligne de liste, une vignette, une carte : le menu de son « ⋯ » à l'endroit de la souris, sinon un menu fait
 *   de ses boutons (↗ Ouvrir d'abord, 🗑 Supprimer en rouge en bas).
 * - Clic droit sur un objet d'un éditeur (dessin, mise en page, présentation, tableau, maison) : Couper, Copier, Coller, Dupliquer,
 *   Premier plan…, Grouper…, Supprimer, avec leurs touches (les commandes de l'éditeur, cliquées pour de vrai).
 * - Maj + clic droit, ou clic droit dans une case de texte : le menu du navigateur (copier, coller, orthographe…).
 * - data-ctx-off sur un élément ou un parent : pas de menu de l'app ; data-ctx-menu : la ligne a un menu même hors des listes connues.
 * API : LCNDA_UI.contextMenu(e, items, {title}) — pour un outil qui a son propre menu (clic droit d'un repère, d'un point…).
 */
(() => {
    'use strict';
    const i18n = (text, vars) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(text, vars) : String(text ?? '')); // 🌐 app-i18n.js
    const UI = window.LCNDA_UI = window.LCNDA_UI || {};
    const A = () => window.LCNDA_APP || {};
    const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
    const EMO = /^((?:\p{Extended_Pictographic}|[↗↶↷✎✕×＋⤓⤒⧉↻↺⇄⌫🗑★☆⭐▶⏵⏸⊞⊟←→↑↓]|\p{Regional_Indicator})(?:[️‍⃣]|\p{Extended_Pictographic})*)\s*/u;
    const visible = el => el && el.isConnected && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

    /** le menu à l'endroit de la souris (clic droit) */
    UI.contextMenu = (e, items, o = {}) => { e?.preventDefault?.(); return UI.menuAt({x: e.clientX, y: e.clientY}, items, o); };

    /* ── un bouton (ou un lien) → une ligne de menu ── */
    const shortcutOf = b => b.querySelector('kbd')?.dataset.k || b.querySelector('kbd')?.textContent?.trim() || b.dataset.shortcut || ((b.getAttribute('title') || '').match(/\(([^()]{1,12})\)/)?.[1] || '').replace(/^(?!.*[⌘⇧⌥⌃]|Ctrl|Maj).*$/, '');
    function itemOf(b) {
        let label = '';
        const span = b.querySelector(':scope > span:not(.ui-actmenu-ico)');
        const txt = clean([...b.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && !n.matches('kbd, svg, img, .k-keys, small'))).map(n => n.textContent).join(' '));
        label = clean(span?.textContent) || txt;
        const name = clean(b.getAttribute('aria-label') || b.getAttribute('title') || b.dataset.tbLabel || '').replace(/\s*\([^()]*\)\s*$/, '');
        let icon = '';
        const m = label.match(EMO); if (m) { icon = m[1]; label = clean(label.slice(m[0].length)); }
        // un bouton icône, des initiales (« JM ») : son nom (bulle) à la place
        if (!label || label.length <= 1 || /^[\p{Lu}?]{1,3}$/u.test(label)) { label = name; if (!icon && b.matches('.icon-delete')) icon = '🗑'; if (!icon && b.matches('.icon-edit')) icon = '✎'; }
        if (!label) return null;
        // un lien vers une fiche (le nom) : « ↗ Ouvrir « nom » »
        if (b.matches('a, .table-link, [class*="-link"]') && !/^(ouvrir|voir|afficher|modifier|supprimer|retirer|ajouter|nouve|＋|aller)/i.test(label)) { label = `Ouvrir « ${label.slice(0, 40)} »`; icon = icon || '↗'; }
        label = label.replace(/\s*▾$/, '');
        const danger = b.matches('.is-danger, .danger, .icon-delete, [data-danger]') || /^(supprimer|effacer|mettre à la corbeille)/i.test(label) || icon === '🗑';
        if (danger && !icon) icon = '🗑';
        return {icon, label: label.slice(0, 60), danger, shortcut: shortcutOf(b), disabled: b.disabled || b.getAttribute('aria-disabled') === 'true', run: () => b.click(), el: b};
    }
    const order = it => (/^(ouvrir|voir|afficher|↗)/i.test(it.label) || it.icon === '↗' ? 0 : /^(modifier|renommer|✎)/i.test(it.label) || it.icon === '✎' ? 1 : 2);
    function itemsOf(buttons) {
        const seen = new Set(), out = [];
        buttons.forEach(b => { const it = itemOf(b); if (!it) return; const k = it.label.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push(it); });
        return out.sort((a, b) => order(a) - order(b));
    }

    /* ⚙ l'id stable d'un menu fait ici (app-menus.js) : le module, puis le data-… ou la classe propre de l'élément (jamais son nom ni son numéro) */
    const GENERIC = /^(ui-|is-|has-|button|small|secondary|icon|card|row|item|list|more|menu|no-export|cadres-)/;
    function menuSig(el) {
        const mod = A().state?.module || 'page';
        for (let x = el, n = 0; x && x !== document.body && n < 4; x = x.parentElement, n++) {
            const da = [...x.attributes].find(a => a.name.startsWith('data-') && !/^data-(i18n|ia-|k-|tip|help|lc-|bar-|ctx-|sel-id|n$|i$|id$)/.test(a.name));
            if (da) return `${mod}:${da.name.slice(5)}`.slice(0, 70);
            const cl = [...x.classList].find(c => !GENERIC.test(c));
            if (cl) return `${mod}:${cl}`.slice(0, 70);
            if (x.tagName === 'TR') return `${mod}:tr`;
        }
        return mod;
    }
    /* ── « ⋯ » fait d'un <details> : le menu de l'app ── */
    const MORE_DETAILS = 'details.ui-ph-more, details.ui-more, details.ui-card-more';
    function detailsItems(d) {
        const menu = d.querySelector(':scope > :not(summary)'); if (!menu) return [];
        return itemsOf([...menu.querySelectorAll('button, a[href], label.button, label[for], label:has(input[type=file])')].filter(b => !b.closest('summary') && b.closest('details') === d && !b.closest('[hidden], [data-bar-hidden]') && b.style.display !== 'none')); // (« Masqué » d'une barre à la carte, app-barres.js : nulle part)
    }
    function openDetailsMenu(d, at = null) {
        const sum = d.querySelector(':scope > summary'), items = detailsItems(d); if (!items.length && !UI.allerVers?.inMore?.(d)) return false; // (un ⋯ vide en consultation : seulement « 🔗 Aller vers… »)
        d.removeAttribute('open');
        UI.menuAt(at ? {x: at.x, y: at.y} : sum, items, {id: 'more:' + menuSig(d.parentElement || d)});
        return true;
    }
    document.addEventListener('click', e => {
        const sum = e.target.closest?.('summary'); if (!sum) return;
        const d = sum.parentElement; if (!d?.matches?.(MORE_DETAILS) || d.closest('[data-ctx-off]')) return;
        if (!detailsItems(d).length && !UI.allerVers?.inMore?.(d)) return;
        if (UI.bars?.rich?.(d)) return; // (une barre à la carte dont le ⋯ a un champ — liste, case, curseur : il s'ouvre tel quel, app-barres.js)
        e.preventDefault(); e.stopPropagation();
        openDetailsMenu(d);
    }, true);

    /* ── clic droit ── */
    const MORE_BTN = '[data-ps-more], .ui-presets-more, button[data-more], button[aria-label="Plus d’actions"], button[aria-label="Plus d\'actions"]';
    const isMoreBtn = b => b.matches(MORE_BTN) || clean(b.textContent) === '⋯';
    const ROW = '[data-ctx-menu], .ui-row, .ui-card, .ui-presets-list > li, tbody > tr, .dashboard-row, .media-card, .media-tile, .media-thumb, .h-hs-card, article[class*="card"], li[class*="card"], div[class*="-card"]:not([class*="-cards"]):not([class*="ui-card-"]), li[class*="-item"], div[class*="-item"][data-id], .list-row, .result-row, [class*="-row"][data-id]';
    const NOT_ITEM = 'input[type=checkbox], input[type=radio], select, summary, [data-ctx-skip], .drag-handle, [draggable="true"] > .order-grip';
    function rowMenu(row, at) {
        // son « ⋯ » d'abord (le même menu, à l'endroit de la souris)
        const d = [...row.querySelectorAll(MORE_DETAILS)].find(x => x.closest(ROW) === row);
        const more = [...row.querySelectorAll('button')].find(b => isMoreBtn(b) && b.closest(ROW) === row && visible(b));
        const btns = [...row.querySelectorAll('button, a[href]')].filter(b => b.closest(ROW) === row && !b.closest('summary, details:not([open]) > :not(summary)') && !isMoreBtn(b) && !b.matches(NOT_ITEM) && visible(b));
        if (more) { UI._menuPoint = {x: at.x, y: at.y, t: Date.now(), extras: UI._ctxExtras || []}; more.click(); if (UI._menuPoint) UI._menuPoint = null; return true; }
        let items = itemsOf(btns);
        if (d) { const extra = detailsItems(d); const have = new Set(items.map(i => i.label.toLowerCase())); items = [...items, '-', ...extra.filter(i => !have.has(i.label.toLowerCase()))]; }
        // une ligne qui s'ouvre d'un clic (data-…-open) sans bouton « Ouvrir »
        const opener = [...row.attributes].some(a => /^data-[a-z-]*open$/.test(a.name)) || row.matches('.is-click, [role="button"], [data-open]');
        if (opener && !items.some(i => /^ouvrir$/i.test(i.label))) items.unshift({icon: '↗', label: 'Ouvrir', run: () => row.click()});
        if (UI._ctxExtras?.length) items = [...items, '-', ...UI._ctxExtras]; // 🧺 « Prendre « … » » (heritage-connexions.js)
        items = items.filter((it, i, arr) => it !== '-' || (i > 0 && i < arr.length - 1));
        if (!items.filter(i => i !== '-').length) return false;
        const title = clean(row.querySelector('.table-link, strong, b, h3, h4, .ui-row-name, .ui-card-name')?.textContent || '').slice(0, 50);
        UI.menuAt({x: at.x, y: at.y}, items, {title, id: 'ligne:' + menuSig(row)});
        return true;
    }

    /* objets d'un éditeur : ses propres commandes, rangées comme dans la maquette */
    const ED_STAGE = '.vx-stage, .ly-canvas, .kn-stage, .h-board-stage, .h-hs-stage';
    const ED_CMDS = [
        [/^couper\b/i, '✂'], [/^copier\b(?! le style| la mise)/i, '⧉'], [/^coller\b(?! le style| la mise)/i, '📋'], [/^coller sur place/i, '📋'], [/^dupliquer\b/i, '⧉'], '-',
        [/^(premier plan|tout devant|au premier plan)/i, '⇈'], [/^avancer\b/i, '↑'], [/^reculer\b/i, '↓'], [/^(arrière-plan|tout derrière|à l’arrière-plan)/i, '⇊'], '-',
        [/^grouper\b/i, '⊞'], [/^dissocier\b/i, '⊟'], [/^(verrouiller|déverrouiller)/i, '🔒'], '-',
        [/^supprimer\b/i, '🗑'],
    ];
    function editorItems(dlg) {
        const btns = [...dlg.querySelectorAll('button')].filter(b => !b.closest('.ui-actmenu') && [...b.attributes].some(a => /^data-[a-z]+-(cmd|act)$/.test(a.name)));
        const label = b => clean(b.querySelector(':scope > span')?.textContent || (b.textContent || '').replace(EMO, '') || b.dataset.tbLabel || b.title || '').replace(/\s*\([^()]*\)\s*$/, '');
        const out = [];
        ED_CMDS.forEach(c => {
            if (c === '-') { out.push('-'); return; }
            const [rx, icon] = c;
            // celle d'un menu d'abord (elle a sa touche), sinon un bouton de la barre
            // l'objet choisi d'abord : pas « Dupliquer la diapositive », « Supprimer la page »… s'il y a mieux ; puis celle qui a sa touche
            const OTHER = /diapositive|\bpage\b|étage|projet|calque|dossier|piste|réglage/i, score = x => (OTHER.test(label(x) + ' ' + (x.title || '')) ? 0 : 4) + (x.querySelector('kbd') ? 2 : 0) + (x.disabled ? 0 : 1);
            const b = btns.filter(x => rx.test(label(x)) || rx.test(clean(x.dataset.tbLabel || '').replace(EMO, '')) || rx.test(clean(x.title || ''))).sort((x, y) => score(y) - score(x))[0];
            if (!b || out.some(o => o !== '-' && o.el === b)) return;
            const it = itemOf(b) || {}; const name = label(b) || it.label;
            out.push({icon, label: name.replace(/\s*[—–-]\s.*$/, '').slice(0, 40), shortcut: shortcutOf(b), disabled: b.disabled, danger: /^supprimer/i.test(name), run: () => { b.closest('details')?.removeAttribute('open'); b.click(); }, el: b});
        });
        return out;
    }
    // un objet du dessin (pas le fond) : il est choisi d'abord, comme dans les autres logiciels
    const isObject = (t, stage) => { for (let el = t; el && el !== stage; el = el.parentElement) { if ([...el.attributes].some(a => /^data-(vx|([a-z]+-)?(o|id|obj|item|el))$/.test(a.name)) || el.matches?.('.ly-item, .h-bd-item, .kn-o')) return el; } return null; };
    function selectFirst(obj, e) {
        const dlg = obj.closest('dialog');
        const tool = dlg?.querySelector('[data-vx-tool].is-on, [data-vx-tool].is-active, [data-ly-tool].is-on, [data-ly-tool].is-active, [data-hs-tool].is-on, [data-hs-tool].is-active, [data-bd-tool].is-on, [data-bd-tool].is-active');
        const tv = tool ? Object.entries(tool.dataset).find(([k]) => /Tool$/.test(k))?.[1] : 'select';
        if (!/^(select|sel|v|move|pointer)$/i.test(tv || '')) return;
        if (obj.matches('.is-selected, .is-sel, .is-on, [aria-selected="true"]')) return;
        const o = {bubbles: true, cancelable: true, composed: true, clientX: e.clientX, clientY: e.clientY, button: 0, pointerId: e.pointerId || 1, pointerType: 'mouse', isPrimary: true, view: window};
        try { e.target.dispatchEvent(new PointerEvent('pointerdown', {...o, buttons: 1})); e.target.dispatchEvent(new MouseEvent('mousedown', {...o, buttons: 1})); e.target.dispatchEvent(new PointerEvent('pointerup', {...o, buttons: 0})); e.target.dispatchEvent(new MouseEvent('mouseup', {...o, buttons: 0})); window.dispatchEvent(new PointerEvent('pointerup', {...o, buttons: 0})); } catch (_) {}
    }

    document.addEventListener('contextmenu', e => {
        if (e.defaultPrevented || e.shiftKey) return; // l'outil a son propre menu, ou Maj : celui du navigateur
        const t = e.target; if (!(t instanceof Element)) return;
        if (t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [data-ctx-off], .leaflet-container, video, audio, iframe, .ui-actmenu, .k-tip')) return;
        // 🧺 « Prendre « … » » (heritage-connexions.js) : une info précise sous la souris, ou le texte choisi
        const extras = (UI.ctxExtras || []).flatMap(f => { try { return f(e) || []; } catch (_) { return []; } });
        if (window.getSelection?.()?.toString()) { // du texte choisi : copier (comme le menu du navigateur) et le prendre
            if (!extras.length) return;
            const txt = window.getSelection().toString();
            UI.menuAt({x: e.clientX, y: e.clientY}, [{icon: '⧉', label: i18n('Copier'), run: () => { try { navigator.clipboard.writeText(txt); } catch (_) { document.execCommand('copy'); } }}, '-', ...extras], {});
            e.preventDefault(); return;
        }
        UI._ctxExtras = extras;
        const at = {x: e.clientX, y: e.clientY};
        // dans un éditeur
        const stage = t.closest(ED_STAGE);
        if (stage) {
            const dlg = stage.closest('dialog') || document;
            const edEx = extras.filter(x => x && x.inEditor); // 🧺 « Prendre » d'un objet de l'éditeur (heritage-boards.js)
            if (!editorItems(dlg).some(i => i !== '-') && !edEx.length) return; // un éditeur sans ces commandes : rien à proposer
            e.preventDefault();
            const obj = isObject(t, stage); if (obj) selectFirst(obj, e);
            setTimeout(() => { const items = [...editorItems(dlg), ...(edEx.length ? ['-', ...edEx] : [])].filter((x, i, a) => x !== '-' || (i > 0 && i < a.length - 1)); if (items.some(i => i !== '-')) UI.menuAt(at, items, {id: 'editeur:' + menuSig(stage)}); }, obj ? 30 : 0);
            return;
        }
        const row = t.closest(ROW);
        const alone = () => { if (extras.length) { UI.menuAt(at, extras, {}); e.preventDefault(); } };
        if (!row || row.closest('thead')) return alone();
        // les lignes d'un tableau à remplir (cases, menus) ne sont pas des lignes de liste
        if (row.matches('tr') && row.querySelector('input:not([type=checkbox]):not([type=radio]), textarea, select')) return alone();
        if (rowMenu(row, at)) e.preventDefault(); else alone();
    });

    /* ═════════════ K13 🖨 Imprimer et ⤒ Importer : une fenêtre chacun, partout la même ═════════════ */
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k, o) => (A().toast ? A().toast(m, k, o) : console.info(m));
    const plural = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${n} ${Math.abs(n) < 2 ? one : (many || one + 's')}`);
    const PAPER = {A4: [210, 297], A5: [148, 210], A3: [297, 420], Lettre: [216, 279]};
    const MM = 96 / 25.4;
    const F = () => window.LCNDA_FORMATS;
    /** les règles @media print de l'app, réécrites pour l'aperçu (on voit ce qui sera imprimé) */
    function printRules() {
        const out = [];
        const walk = rules => [...rules].forEach(r => { if (r.media && /print/.test(r.media.mediaText) && !/not\s+print/.test(r.media.mediaText)) out.push([...r.cssRules].map(x => x.cssText).join('\n')); else if (r.cssRules && !r.media) { try { walk(r.cssRules); } catch (_) {} } });
        [...document.styleSheets].forEach(sh => { try { if (sh.media?.mediaText && !/all|screen|print/.test(sh.media.mediaText)) return; walk(sh.cssRules); } catch (_) {} });
        return out.join('\n');
    }
    /** 🎨 ce qui a été choisi (couleur d'accent, police, hommes et femmes, badges…) est posé sur <html>, pas dans les feuilles de style : une copie de l'écran le reçoit par ces lignes.
     *  Le papier et le fond des cadres restent clairs ; en thème sombre, le bleu du thème reste à l'écran. */
    UI.choixCss = () => {
        const r = document.documentElement, sombre = r.dataset.theme === 'dark';
        const v = [...r.style].filter(n => n.startsWith('--') && !/^--(bg|paper|card-bg|card-head-bg)$/.test(n) && !(sombre && /^--(on-)?blue$/.test(n))).map(n => `${n}:${r.style.getPropertyValue(n)}`);
        return v.length ? `:root:root{${v.join(';')}}` : '';
    };
    /** l'écran affiché, copié pour l'aperçu (sans fenêtres, scripts ni bulles ; les dessins <canvas> deviennent des images) */
    function pageSnapshot(bodyClass = '', element = null, title = '') {
        const root = (typeof element === 'string' ? document.querySelector(element) : element) || document.querySelector('#workspace') || document.body;
        const body = root.cloneNode(true), src = [...root.querySelectorAll('canvas')], dst = [...body.querySelectorAll('canvas')];
        dst.forEach((c, i) => { try { const im = document.createElement('img'); im.src = src[i].toDataURL(); im.style.cssText = c.style.cssText; im.className = c.className; im.width = src[i].width; c.replaceWith(im); } catch (_) {} });
        body.querySelectorAll('input, textarea, select').forEach((el, i) => { const o = root.querySelectorAll('input, textarea, select')[i]; if (!o) return; if (el.type === 'checkbox' || el.type === 'radio') el.toggleAttribute('checked', o.checked); else if (el.tagName === 'TEXTAREA') el.textContent = o.value; else if (el.tagName === 'SELECT') [...el.options].forEach((op, k) => op.toggleAttribute('selected', k === o.selectedIndex)); else el.setAttribute('value', o.value); });
        body.querySelectorAll('script, dialog, template, .k-tip, #toast-region, .ui-pop, .ui-actmenu, iframe, video, audio').forEach(x => x.remove());
        body.querySelectorAll('[onerror], [onload], [onclick]').forEach(el => ['onerror', 'onload', 'onclick'].forEach(n => el.removeAttribute(n))); // « onerror=… » d'une image : bloqué (et signalé en rouge dans la console) dans l'aperçu sans script
        const links = [...document.querySelectorAll('link[rel="stylesheet"], style')].filter(l => !l.media || l.media !== 'not all').map(l => l.outerHTML).join('');
        const html = document.documentElement, cls = [...html.classList].join(' ');
        return `<!doctype html><html lang="fr" class="${esc(cls)}" data-theme="light"><head><meta charset="utf-8"><title>${esc(title || document.title)}</title><base href="${esc(location.href)}">${links}<style>${UI.choixCss()}\n${printRules()}</style></head><body class="${esc(document.body.className)} ${esc(bodyClass)} k-print-doc">${root === document.body ? body.innerHTML : body.outerHTML}</body></html>`;
    }
    /** 📐 un format libre (« ✎ Autre format… », liste commune app-formats.js) : [largeur, hauteur] en mm, en portrait */
    const paperMm = o => (o.paper === 'custom' && Array.isArray(o.size) ? [Math.min(...o.size), Math.max(...o.size)] : PAPER[o.paper] || PAPER.A4);
    const pageSize = o => { if (o.paper !== 'custom') return `${o.paper === 'Lettre' ? 'letter' : o.paper} ${o.orientation === 'landscape' ? 'landscape' : 'portrait'}`; const [w, h] = paperMm(o), land = o.orientation === 'landscape'; return `${Math.round((land ? h : w) * 10) / 10}mm ${Math.round((land ? w : h) * 10) / 10}mm`; };
    const pageCss = o => `${o.locked ? '' : `@page{size:${pageSize(o)}}`}${Number.isFinite(o.margin) ? `@page{margin:${o.margin}mm}` : ''}${o.photos === false ? 'img,picture,svg image,.media-thumb,.person-photo,[class*="photo"] img{display:none!important}' : ''}`;
    const withPageCss = (doc, o) => { const css = `<style data-k-print>${pageCss(o)}@media screen{html{background:#fff}body{margin:0}}</style>`; return /<\/head>/i.test(doc) ? doc.replace(/<\/head>/i, css + '</head>') : /^\s*<!doctype[^>]*>/i.test(doc) ? doc.replace(/^\s*<!doctype[^>]*>/i, m => m + css) : `<!doctype html><html lang="fr"><head><meta charset="utf-8"><base href="${esc(location.href)}">${css}</head><body>${doc}</body></html>`; };
    /** ♿ un <title> au document qui n'en a pas : le titre du PDF (lu par les lecteurs d'écran) et le nom proposé du fichier */
    const withTitle = (doc, title) => (!title || /<title[^>]*>\s*[^<\s]/i.test(doc) ? doc : /<title[^>]*>\s*<\/title>/i.test(doc) ? doc.replace(/<title[^>]*>\s*<\/title>/i, () => `<title>${esc(title)}</title>`) : /<head[^>]*>/i.test(doc) ? doc.replace(/<head[^>]*>/i, m => `${m}<title>${esc(title)}</title>`) : doc);
    /** ♿📄 l'application de bureau : « Enregistrer en PDF accessible » (PDF balisé par Chromium, electron/pdf-balise.js) */
    const deskPdf = () => typeof window.lcnda?.savePdf === 'function';
    const imagesReady = doc => Promise.all([...(doc?.images || [])].map(im => (im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 4000); }))));
    /** la page imprimée d'un document (dans un cadre caché, sans scripts) */
    // 🔤 les polices importées (📥 fichiers) et embarquées qu'emploie la page : mises dedans (@font-face en data:), le cadre ne voit pas celles de l'app
    const embedFonts = async doc => { try { return window.LCNDA_FONTS?.embedHtml ? await window.LCNDA_FONTS.embedHtml(doc) : doc; } catch (_) { return doc; } };
    async function printDoc(doc) {
        doc = await embedFonts(doc);
        return new Promise(res => {
            const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-same-origin allow-modals'); fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
            fr.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
            fr.onload = async () => { await imagesReady(fr.contentDocument); try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast(`Impression impossible : ${e.message}`, 'error'); } setTimeout(() => fr.remove(), 60000); res(); };
            fr.srcdoc = doc; document.body.appendChild(fr);
        });
    }
    /* ═════ L1 — une seule fenêtre « Imprimer » (maquette harmonisation-L, L1) ═════
     * Haut fixe (A4 / A5 / ✎ Autre, Portrait / Paysage) · zone bleue « Ce qu’on imprime » remplie par l’outil (options :
     * cases, choix ronds, nombres) · Pages (Toutes / Celle affichée / Choisir « 1-3, 7 ») et Exemplaires quand le document a
     * plusieurs pages marquées [data-k-page] · aperçu vrai à droite avec ‹ › · format, sens et choix retenus par outil (key) ·
     * Annuler · ⤓ PDF · 🖨 Imprimer. L’impression se fait dans un cadre caché : jamais de nouvel onglet ni de fenêtre bloquée. */
    const PREFS = 'genealogie-print-prefs';
    const prefsAll = () => { try { const v = JSON.parse(localStorage.getItem(PREFS) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const prefsSet = (k, v) => { if (!k) return; try { const all = prefsAll(); all[k] = v; localStorage.setItem(PREFS, JSON.stringify(all)); } catch (_) {} };
    /** « 1-3, 7, 10-12 » → [1, 2, 3, 7, 10, 11, 12] (pages 1 à n) ; null si ce n’est pas lisible */
    UI.parsePages = (txt, n = 9999) => {
        const out = new Set(); let bad = false;
        String(txt || '').split(/[,;]+/).map(s => s.trim()).filter(Boolean).forEach(part => {
            const m = part.match(/^(\d{1,5})\s*(?:(?:-|–|à|a)\s*(\d{1,5}))?$/i); if (!m) { bad = true; return; }
            let a = Number(m[1]), b = m[2] ? Number(m[2]) : a; if (a > b) [a, b] = [b, a];
            for (let i = Math.max(1, a); i <= Math.min(n, b); i++) out.add(i);
        });
        return bad || !out.size ? null : [...out].sort((x, y) => x - y);
    };
    /** un format en mm → {paper, orientation, size} pour la fenêtre (A4, A5, A3 reconnus ; sinon ✎ Autre) */
    UI.printPaper = (w, h) => {
        const lo = Math.min(w, h), hi = Math.max(w, h), orientation = w > h ? 'landscape' : 'portrait';
        const id = Object.keys(PAPER).find(k => Math.abs(PAPER[k][0] - lo) < 1.5 && Math.abs(PAPER[k][1] - hi) < 1.5);
        return id && id !== 'Lettre' ? {paper: id, orientation} : {paper: 'custom', orientation, size: [lo, hi]};
    };
    /** L1 — des feuilles prêtes à imprimer : pages [{html, w, h, fit: {html, w, h}, pad, cls}] (w, h en mm ; sans : la feuille
     *  choisie, choix.pageMm). fit : un contenu de taille connue (en px) réduit pour tenir dans la feuille, centré ;
     *  un petit contenu est agrandi, {max} fois au plus. */
    UI.printSheets = ({title = '', css = '', head = '', pages = [], choix = {}, pad = 0, lang = 'fr'} = {}) => {
        const [W0, H0] = choix.pageMm || [210, 297], sizes = [], r1 = v => Math.round(v * 100) / 100;
        const sheet = p => {
            const w = r1(p.w || W0), h = r1(p.h || H0), pd = p.pad ?? pad; let cls = '';
            if (p.w || p.h) { let k = sizes.findIndex(z => z[0] === w && z[1] === h); if (k < 0) { sizes.push([w, h]); k = sizes.length - 1; } cls = ` k-sz${k}`; }
            let inner = p.html || '';
            if (p.fit) { const aw = (w - 2 * pd) * MM, ah = (h - 2 * pd) * MM - (p.fitLess || 0), k = Math.max(0.01, Math.min(aw / p.fit.w, ah / p.fit.h, p.fit.max || Infinity));
                inner = `<div class="k-fit" style="width:${r1(p.fit.w * k)}px;height:${r1(p.fit.h * k)}px"><div style="width:${p.fit.w}px;height:${p.fit.h}px;transform:scale(${r1(k * 1e4) / 1e4});transform-origin:0 0">${p.fit.html}</div></div>${inner}`; }
            return `<section class="k-sheet${cls}${p.cls ? ' ' + esc(p.cls) : ''}" data-k-page style="width:${w}mm;height:${r1(h - 0.3)}mm;padding:${pd}mm">${inner}</section>`;
        };
        const body = pages.map(sheet).join('');
        const sizeCss = sizes.map(([w, h], k) => `@page k-sz${k}{size:${w}mm ${h}mm;margin:0}.k-sz${k}{page:k-sz${k}}`).join('');
        const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
        return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><title>${esc(title)}</title><base href="${esc(base)}"><style>@page{margin:0}html,body{margin:0;padding:0;background:#fff}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}*{box-sizing:border-box}.k-sheet{position:relative;overflow:hidden;display:flex;flex-direction:column;background:#fff;break-after:page;page-break-after:always}.k-sheet:last-child{break-after:auto;page-break-after:auto}.k-fit{margin:auto;flex:none;overflow:hidden}${sizeCss}${css}</style>${head}</head><body>${body}</body></html>`;
    };
    const tileIcon = c => { const n = Number(c.cells) || 0; if (!n) return ''; const cols = n <= 2 ? 1 : n <= 6 ? 2 : 3; return `<i class="k-print-tile-ic" style="grid-template-columns:repeat(${cols},1fr)" aria-hidden="true">${'<em></em>'.repeat(n)}</i>`; };
    const normChoice = c => (Array.isArray(c) ? {value: c[0], label: c[1], hint: c[2] || ''} : c);
    /** K13 + L1 — UI.openPrintDialog({title, icon, key, page, element, bodyClass, html, options, zone, paper, orientation, size,
     *  papers, margin, current, keepFormat, sizeLocked, photos, pdf, info, onPrint}) → Promise<choix|null>
     *  page: true → le contenu de l'écran affiché ; html: texte ou (choix) => texte (choix : les réglages + pageMm [l, h] de la feuille).
     *  options : [{key, label, checked}] (case) · [{key, type: 'radio', label, choices: [[valeur, texte], …] ou [{value, label, hint, cells}], value, tiles}]
     *  · [{key, type: 'number', label, value, unit, min, max, step}] ; show: choix => bool pour une option qui dépend d'une autre.
     *  Les pages du document marquées [data-k-page] (UI.printSheets les marque) : Pages et Exemplaires, ‹ › dans l'aperçu.
     *  key : l'outil (format, sens et choix retenus) ; keepFormat : seuls les choix sont retenus (le format vient du document) ;
     *  sizeLocked : chaque page a sa taille exacte (mise en page, livret) : le format est montré, sans @page ajouté. */
    UI.openPrintDialog = (o = {}) => new Promise(resolve => {
        const st = {paper: o.paper || 'A4', orientation: o.orientation || 'portrait'};
        if (Array.isArray(o.size)) st.size = [Math.min(...o.size), Math.max(...o.size)];
        const opts = (o.options || []).map(x => ({...x, type: x.type || (x.choices ? 'radio' : 'check'), choices: (x.choices || []).map(normChoice)}));
        opts.forEach(x => { st[x.key] = x.type === 'radio' ? (x.value ?? x.choices[0]?.value) : x.type === 'number' ? Number(x.value ?? 0) : x.checked !== false; });
        if (o.photos !== false) st.photos = true;
        const saved = o.key ? prefsAll()[o.key] : null;
        if (saved && typeof saved === 'object') {
            if (!o.keepFormat && !o.sizeLocked) { if (['A4', 'A5', 'A3', 'custom', ...(o.papers || [])].includes(saved.paper)) st.paper = saved.paper; if (['portrait', 'landscape'].includes(saved.orientation)) st.orientation = saved.orientation; if (Array.isArray(saved.size) && saved.size.length === 2) st.size = saved.size.map(Number); }
            const so = saved.opts || {};
            opts.forEach(x => { if (!(x.key in so)) return; const v = so[x.key]; if (x.type === 'radio') { if (x.choices.some(c => String(c.value) === String(v))) st[x.key] = x.choices.find(c => String(c.value) === String(v)).value; } else if (x.type === 'number') { if (Number.isFinite(Number(v))) st[x.key] = Number(v); } else st[x.key] = !!v; });
            if ('photos' in so && o.photos !== false) st.photos = !!so.photos;
        }
        if (st.paper === 'custom' && !F() && !st.size) st.paper = 'A4';
        st.pdfKind = prefsAll()._pdfKind === 'pdfa' ? 'pdfa' : 'normal'; // 🗄 PDF normal ou PDF/A (app de bureau), le même pour tous les outils
        const pg = {mode: 'all', pick: '', copies: 1, at: 0, list: [], marked: 0, flow: 0};
        const MAXCOPIES = 50, nPages = () => (pg.marked >= 2 ? pg.marked : pg.flow); // pages marquées [data-k-page], sinon pages mesurées dans l'aperçu
        const remember = () => { if (!o.key) return; prefsSet(o.key, {paper: st.paper, orientation: st.orientation, ...(st.size ? {size: st.size} : {}), opts: Object.fromEntries([...opts.map(x => [x.key, st[x.key]]), ...(o.photos !== false ? [['photos', st.photos]] : [])])}); };
        const optHtml = x => {
            const k = esc(x.key);
            if (x.type === 'radio') return `<div class="k-print-q" data-k-q="${k}">${x.label ? `<span class="k-print-qlab">${esc(x.label)}</span>` : ''}<div class="${x.tiles ? 'k-print-tiles' : 'k-print-radios'}" role="radiogroup"${x.label ? ` aria-label="${esc(x.label)}"` : ''}>${x.choices.map(c => `<label class="${x.tiles ? 'k-print-tile' : 'radio-line k-print-radio'}"><input type="radio" name="k-${k}" value="${esc(c.value)}" data-k-opt="${k}"${String(st[x.key]) === String(c.value) ? ' checked' : ''}>${x.tiles ? tileIcon(c) : ''}<span>${esc(c.label)}${c.hint ? ` <small>${esc(c.hint)}</small>` : ''}</span></label>`).join('')}</div></div>`;
            if (x.type === 'number') return `<label class="k-print-q k-print-num" data-k-q="${k}"><span>${esc(x.label)}</span><input type="number" data-k-opt="${k}" value="${esc(st[x.key])}"${x.min != null ? ` min="${x.min}"` : ''}${x.max != null ? ` max="${x.max}"` : ''} step="${x.step || 1}"${x.unit ? ` data-unit="${esc(x.unit)}"` : ''}></label>`;
            return `<label class="checkbox-line ui-export-check k-print-q" data-k-q="${k}"><input type="checkbox" data-k-opt="${k}"${st[x.key] ? ' checked' : ''}> ${esc(x.label)}</label>`;
        };
        const lockTip = 'Le format vient du document lui-même (chaque page à sa taille exacte)', lockAttr = o.sizeLocked ? ` disabled title="${lockTip}"` : '', fmtMm = v => String(Math.round((Number(v) || 0) * 10) / 10).replace('.', ',');
        const dlg = document.createElement('dialog'); dlg.className = 'modal ui-export k-print'; if (o.key) dlg.dataset.kPrintKey = o.key;
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">IMPRIMER</span><h2>${esc(o.icon || '🖨')} ${esc(o.title || 'Imprimer')}</h2></div><button type="button" class="icon-button" data-k-x aria-label="Fermer">×</button></div>
            <div class="ui-export-body k-print-body"><div class="ui-export-main">
                <div class="k-print-row"><div class="segmented k-seg" role="radiogroup" aria-label="Format du papier">${(o.papers || ['A4', 'A5']).map(p => `<button type="button" role="radio" data-k-paper="${p}"${lockAttr}>${p}</button>`).join('')}${F() ? `<button type="button" role="radio" data-k-paper="custom" title="${o.sizeLocked ? lockTip : 'Un autre format de la liste, ou un format libre (gardé dans « Mes formats »)'}"${o.sizeLocked ? ' disabled' : ''}>✎ ${o.sizeLocked && st.paper === 'custom' ? esc(`${fmtMm(st.size?.[st.orientation === 'landscape' ? 1 : 0])} × ${fmtMm(st.size?.[st.orientation === 'landscape' ? 0 : 1])} mm`) : 'Autre…'}</button>` : ''}</div>
                <div class="segmented k-seg" role="radiogroup" aria-label="Sens"><button type="button" role="radio" data-k-or="portrait"${lockAttr}>${i18n('Portrait')}</button><button type="button" role="radio" data-k-or="landscape"${lockAttr}>Paysage</button></div></div>
                ${F() ? `<div class="k-print-custom" data-k-custom hidden>${F().boxHtml({value: st.size ? F().fromSize(st.size[0], st.size[1], 'mm', 300, 'mm') : F().last('impression') || F().preset('A3', {unit: 'cm'}), units: ['mm', 'cm', 'in'], dpi: false, orientation: false, title: 'Format du papier'})}</div>` : ''}
                ${opts.length ? `<div class="k-print-opts k-print-zone"><span class="ui-export-lab">Ce qu’on imprime${o.zone ? ` · ${esc(o.zone)}` : ''}</span>${opts.map(optHtml).join('')}</div>` : ''}
                <div class="k-print-pages" data-k-pages hidden><span class="ui-export-lab">Pages</span>
                    <div class="k-print-row"><div class="segmented k-seg" role="radiogroup" aria-label="Pages"><button type="button" role="radio" data-k-pg="all">Toutes</button><button type="button" role="radio" data-k-pg="current">Celle affichée</button><button type="button" role="radio" data-k-pg="pick">Choisir</button></div>
                    <input type="text" class="k-print-pick" data-k-pick placeholder="ex. 1-3, 7, 10-12" aria-label="Pages à imprimer" spellcheck="false" hidden></div></div>
                <div class="k-print-row k-print-more">${'' /* exemplaires (plusieurs pages) et photos */}<label class="k-print-copies" data-k-copiesrow hidden><span>Exemplaires</span><input type="number" data-k-copies min="1" max="50" step="1" value="1"></label>${o.photos === false ? '' : `<label class="checkbox-line ui-export-check"><input type="checkbox" data-k-photos${st.photos ? ' checked' : ''}> Photos</label>`}</div>
                ${o.info ? `<small class="ui-export-info">${esc(o.info)}</small>` : ''}
                <small class="ui-export-info" data-k-pdfhint hidden>Dans la fenêtre qui s’ouvre, choisis « Enregistrer au format PDF » comme imprimante.</small>
                ${o.pdf === false || deskPdf() ? '' : '<small class="ui-export-info" data-k-pdfnote>♿ Chrome et Edge font un PDF accessible (titres, descriptions des images) avec « Enregistrer au format PDF ».</small>'}
                ${o.pdf === false ? '' : deskPdf() ? `<div class="k-print-q k-print-pdfkind" data-k-pdfkind><span class="k-print-qlab">Le PDF</span><div class="k-print-radios" role="radiogroup" aria-label="Sorte de PDF">${[['normal', '📄 PDF normal', '✓ léger, texte balisé (lu à voix haute) · ✗ pas fait pour les archives'], ['pdfa', '🗄 PDF/A pour l’archivage', '✓ fait pour durer (ISO 19005-2, niveau B) : polices, profil de couleur et informations dans le fichier · ✗ un peu plus lourd, rien de joint ni de script']].map(([v, l, h]) => `<label class="radio-line k-print-radio"><input type="radio" name="k-pdfkind" value="${v}" data-k-pdfk${st.pdfKind === v ? ' checked' : ''}><span>${l} <small>${h}</small></span></label>`).join('')}</div></div>` : '<small class="ui-export-info" data-k-pdfanote>🗄 PDF/A pour l’archivage : avec l’app de bureau (ou dans l’atelier de mise en page).</small>'}
            </div><div class="ui-export-side k-print-side"><div class="k-print-prev" data-k-prev aria-label="Aperçu">${UI.spinner ? UI.spinner('Aperçu…') : 'Aperçu…'}</div>
                <div class="k-print-nav" data-k-nav hidden><button type="button" class="icon-button" data-k-step="-1" aria-label="Page précédente">‹</button><span data-k-pgtxt aria-live="polite"></span><button type="button" class="icon-button" data-k-step="1" aria-label="Page suivante">›</button></div>
                <small class="ui-export-info k-print-sum" data-k-sum></small></div></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-k-x>Annuler</button>${o.pdf === false ? '' : deskPdf() ? `<button type="button" class="button secondary" data-k-pdf data-k-pdfdesk>${st.pdfKind === 'pdfa' ? '🗄 Enregistrer en PDF/A' : '📄 Enregistrer en PDF accessible'}</button>` : '<button type="button" class="button secondary" data-k-pdf>⤓ PDF</button>'}<button type="submit" class="button" data-k-go>🖨 Imprimer</button></div></form>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), prev = $('[data-k-prev]');
        const cbox = F() ? F().bindBox(dlg.querySelector('[data-k-custom] [data-fmt-box]'), {onChange: v => { const [w, h] = F().inMm(v); st.size = [Math.min(w, h), Math.max(w, h)]; if (st.paper === 'custom') { remember(); later(); } }}) : null;
        if (cbox && !st.size) { const [w, h] = F().inMm(cbox.get()); st.size = [Math.min(w, h), Math.max(w, h)]; }
        const sheetMm = () => { const [w, h] = paperMm(st); return st.orientation === 'landscape' ? [h, w] : [w, h]; };
        const choix = () => ({...st, pageMm: sheetMm(), margin: o.margin});
        const paint = () => {
            const cu = dlg.querySelector('[data-k-custom]'); if (cu) cu.hidden = st.paper !== 'custom' || !!o.sizeLocked;
            dlg.querySelectorAll('[data-k-paper]').forEach(b => { const on = b.dataset.kPaper === st.paper; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on); });
            dlg.querySelectorAll('[data-k-or]').forEach(b => { const on = b.dataset.kOr === st.orientation; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on); });
            dlg.querySelectorAll('[data-k-pg]').forEach(b => { const on = b.dataset.kPg === pg.mode; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on); });
            $('[data-k-pick]').hidden = pg.mode !== 'pick';
            const c = choix(); opts.forEach(x => { const row = dlg.querySelector(`[data-k-q="${CSS.escape(x.key)}"]`); if (row) { const off = typeof x.show === 'function' ? !x.show(c) : false; row.hidden = off; row.style.display = off ? 'none' : ''; } });
        };
        let snap = null, t = 0, gen = 0, frame = null, rects = [];
        const docFor = async () => (o.page ? (snap = snap || pageSnapshot(o.bodyClass, o.element, o.title)) : typeof o.html === 'function' ? await o.html(choix()) : String(o.html || ''));
        /** les pages marquées du document (sans celles rangées dans une autre) */
        const topPages = d => [...d.querySelectorAll('[data-k-page]')].filter(el => !el.parentElement?.closest('[data-k-page]'));
        const currentPage = n => { const c = typeof o.current === 'function' ? o.current(choix()) : o.current; return Math.min(n, Math.max(1, Number(c) || pg.at + 1 || 1)); };
        const wanted = n => (pg.mode === 'current' ? [Math.min(n, pg.cur || currentPage(n))] : pg.mode === 'pick' ? UI.parsePages(pg.pick, n) || [] : Array.from({length: n}, (_, i) => i + 1));
        /** le document à imprimer : les pages choisies, autant de fois que d'exemplaires */
        const pick = doc => {
            if (nPages() < 2 || (pg.mode === 'all' && pg.copies < 2)) return doc;
            const d = new DOMParser().parseFromString(doc, 'text/html'), els = topPages(d);
            if (els.length < 2) return pg.marked < 2 ? sliceFlow(d, doc) : doc;
            const keep = wanted(els.length); if (!keep.length) return doc;
            const mark = d.createComment('k-pages'); els[0].before(mark);
            const seq = []; for (let c = 0; c < Math.max(1, Math.min(MAXCOPIES, pg.copies)); c++) keep.forEach(i => seq.push(els[i - 1].cloneNode(true)));
            els.forEach(el => el.remove()); mark.replaceWith(...seq);
            return '<!doctype html>' + d.documentElement.outerHTML;
        };
        /* Un document sans pages marquées (texte qui coule) : ses pages mesurées dans un cadre caché, coupées entre deux blocs
           (ou là où le document demande un saut de page) ; pour choisir des pages ou plusieurs exemplaires, chaque page devient
           un morceau du texte de la hauteur de la feuille (marqué [data-k-page] : l'aperçu et l'impression le suivent). */
        const flow = {doc: null, key: '', breaks: null};
        const flowKey = () => { const [wm, hm] = sheetMm(); return `${wm}x${hm}x${o.margin ?? 12}`; };
        function flowBreaks(d, step, mg) {
            const win = d.defaultView, H = Math.max(1, Math.max(d.documentElement.scrollHeight, d.body.scrollHeight) - 2 * mg), tops = new Set(), forced = new Set();
            [...d.body.querySelectorAll('*')].slice(0, 6000).forEach(el => {
                const cs = win.getComputedStyle(el); if (cs.display === 'none' || (/^inline/.test(cs.display) && cs.display !== 'inline-block') || /absolute|fixed/.test(cs.position)) return;
                const b = el.getBoundingClientRect(), top = Math.round(b.top + win.scrollY - mg), bot = Math.round(b.bottom + win.scrollY - mg);
                if (top > 0) tops.add(top);
                if (/page|always/.test(cs.breakBefore + ' ' + cs.pageBreakBefore) && top > 2) forced.add(top);
                if (/page|always/.test(cs.breakAfter + ' ' + cs.pageBreakAfter) && bot < H - 2) forced.add(bot);
            });
            const T = [...tops].sort((a, b) => a - b), Fo = [...forced].sort((a, b) => a - b), br = [0];
            let y = 0;
            while (H - y > 2 && br.length < 500) {
                const lim = y + step, f = Fo.find(v => v > y + 2 && v <= lim);
                let nx = f ?? T.filter(v => v > y + step * 0.5 && v <= lim).pop() ?? lim;
                if (nx >= H - 2) break; br.push(y = nx);
            }
            br.push(H); return br;
        }
        const measureFlow = doc => {
            const key = flowKey(); if (flow.doc === doc && flow.key === key) return Promise.resolve(flow.breaks);
            const [wm, hm] = sheetMm(), pw = wm * MM, ph = hm * MM, mg = (o.margin ?? 12) * MM;
            return new Promise(res => {
                const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-same-origin'); fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
                fr.style.cssText = `position:fixed;left:-20000px;top:0;width:${pw}px;height:${ph}px;border:0;visibility:hidden;pointer-events:none`;
                const done = br => { fr.remove(); flow.doc = doc; flow.key = key; flow.breaks = br; res(br); };
                fr.onload = async () => { try { const d = fr.contentDocument; d.body.style.margin = '0'; d.body.style.padding = `${mg}px`; d.body.style.boxSizing = 'border-box'; await imagesReady(d); done(flowBreaks(d, Math.max(40, ph - 2 * mg), mg)); } catch (_) { done([0, ph]); } };
                fr.srcdoc = doc; document.body.appendChild(fr);
            });
        };
        function sliceFlow(d, doc) {
            const br = flow.doc === doc && flow.key === flowKey() ? flow.breaks : null; if (!br || br.length < 3) return doc;
            const n = br.length - 1, keep = wanted(n); if (!keep.length) return doc;
            const [wm, hm] = sheetMm(), mgMm = o.margin ?? 12, mg = mgMm * MM, cw = Math.floor(wm * MM - 2 * mg), step = Math.floor(hm * MM - 2 * mg);
            const inner = d.body.innerHTML, seq = [];
            for (let c = 0; c < Math.max(1, Math.min(MAXCOPIES, pg.copies)); c++) keep.forEach(i => seq.push(`<div class="k-slice" data-k-page><div class="k-slice-clip" style="height:${Math.max(1, Math.min(step - 1, Math.floor(br[i] - br[i - 1])))}px"><div class="k-slice-in" style="top:${-Math.round(br[i - 1])}px">${inner}</div></div></div>`));
            d.body.innerHTML = seq.join('');
            const css = d.createElement('style'); css.textContent = `@page{margin:${mgMm}mm}.k-slice{break-after:page;page-break-after:always}.k-slice:last-child{break-after:auto;page-break-after:auto}.k-slice-clip{position:relative;overflow:hidden;width:${cw}px}.k-slice-in{position:relative;width:${cw}px}@media screen{body{margin:0!important;padding:0!important}.k-slice{box-sizing:content-box;width:${cw}px;height:${step}px;padding:${mg}px;background:#fff}}`;
            d.head.appendChild(css);
            return '<!doctype html>' + d.documentElement.outerHTML;
        }
        const missingPages = (n, over) => (over.length > 1 ? i18n('Le document n’a que {pages} : les pages {liste} n’existent pas.', {pages: plural(n, 'page'), liste: over.join(', ')}) : i18n('Le document n’a que {pages} : la page {page} n’existe pas.', {pages: plural(n, 'page'), page: String(over[0])}));
        /** « 1-3, 7 » sur 2 pages : la phrase qui dit ce qui ne va pas (ou '') */
        const pickProblem = () => {
            const n = nPages(); if (pg.mode !== 'pick' || n < 2) return '';
            const nums = String(pg.pick || '').match(/\d+/g)?.map(Number) || [], over = [...new Set(nums.filter(v => v > n))];
            if (!UI.parsePages(pg.pick, n)) return over.length && UI.parsePages(pg.pick) ? missingPages(n, over) : `Écris les pages à imprimer, par exemple « 1-3, 7 » (de 1 à ${n}).`;
            return over.length ? missingPages(n, over) : '';
        };
        const checkPick = () => { const inp = $('[data-k-pick]'), m = pickProblem(); if (m && pg.pick.trim()) UI.fieldError?.(inp, m); else UI.clearFieldError?.(inp); return m; };
        const copiesProblem = v => (v > MAXCOPIES ? `${MAXCOPIES} exemplaires au plus.` : v < 1 ? 'Un exemplaire au moins.' : '');
        const build = async () => { const doc = await embedFonts(withTitle(withPageCss(await docFor(), {...st, margin: o.margin, locked: !!o.sizeLocked}), o.title)); try { const m = topPages(new DOMParser().parseFromString(doc, 'text/html')); pg.marked = m.length; pg.feuille = m.length === 1 && m[0].classList.contains('k-sheet'); } catch (_) { pg.marked = 0; pg.feuille = false; } return doc; }; // feuille : une seule feuille de UI.printSheets, à sa taille exacte → une page, sans mesurer
        const paintPages = () => {
            const n = nPages(), multi = n >= 2; $('[data-k-pages]').hidden = !multi; $('[data-k-copiesrow]').hidden = !multi;
            const all = dlg.querySelector('[data-k-pg="all"]'); if (all) all.textContent = multi ? `Toutes (${n})` : 'Toutes';
            if (pg.mode === 'pick') checkPick();
        };
        const sumText = n => { const [w, h] = sheetMm(), fmt = st.paper === 'custom' ? `${String(Math.round(w * 10) / 10).replace('.', ',')} × ${String(Math.round(h * 10) / 10).replace('.', ',')} mm` : `${st.paper} ${st.orientation === 'landscape' ? 'paysage' : 'portrait'}`; return `${plural(n, 'page')} · ${fmt}${pg.copies > 1 && nPages() >= 2 ? ` · ${plural(pg.copies, 'exemplaire')}` : ''}`; };
        function show(i) {
            if (!frame || !rects.length) return;
            pg.at = Math.max(0, Math.min(rects.length - 1, i)); const r = rects[pg.at];
            prev.style.aspectRatio = `${Math.max(1, r.w)} / ${Math.max(1, r.h)}`;
            const k = (prev.clientWidth || 240) / Math.max(1, r.w);
            frame.style.transform = `scale(${k}) translate(${-r.x}px, ${-r.y}px)`;
            const nav = $('[data-k-nav]'); nav.hidden = rects.length < 2;
            $('[data-k-pgtxt]').textContent = `Page ${pg.at + 1} sur ${rects.length}`;
            nav.querySelector('[data-k-step="-1"]').disabled = pg.at <= 0; nav.querySelector('[data-k-step="1"]').disabled = pg.at >= rects.length - 1;
            $('[data-k-sum]').textContent = sumText(rects.length);
        }
        async function preview() {
            const my = ++gen, [wm, hm] = sheetMm(), pw = wm * MM, ph = hm * MM;
            let doc; try { doc = await build(); } catch (e) { if (my === gen) prev.textContent = 'Pas d’aperçu'; return; }
            if (my !== gen) return;
            if (pg.feuille) pg.flow = 1; else if (pg.marked < 2) { const br = await measureFlow(doc); if (my !== gen) return; pg.flow = Math.max(1, br.length - 1); } else pg.flow = 0;
            paintPages();
            const fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-same-origin'); fr.setAttribute('title', 'Aperçu de l’impression'); fr.tabIndex = -1;
            fr.style.cssText = `position:absolute;left:0;top:0;width:${pw}px;height:${ph}px;transform-origin:0 0;border:0;background:#fff;pointer-events:none`;
            fr.srcdoc = pick(doc); prev.innerHTML = ''; prev.appendChild(fr); frame = fr;
            fr.onload = () => {
                if (my !== gen) return;
                try {
                    const d = fr.contentDocument, marks = topPages(d), mg = (o.margin ?? 12) * MM;
                    d.documentElement.style.background = '#fff';
                    if (!marks.length) { d.body.style.padding = `${mg}px`; d.body.style.boxSizing = 'border-box'; d.body.style.margin = '0'; }
                    const measure = () => {
                        if (my !== gen) return;
                        const H = Math.max(ph, d.documentElement.scrollHeight, d.body.scrollHeight), Wd = Math.max(pw, d.documentElement.scrollWidth);
                        fr.style.width = `${Wd}px`; fr.style.height = `${H}px`;
                        if (marks.length) rects = marks.flatMap(el => { const b = el.getBoundingClientRect(), x = b.left + d.defaultView.scrollX, y = b.top + d.defaultView.scrollY, hh = b.width * ph / pw; if (b.height <= hh * 1.04) return [{x, y, w: b.width, h: b.height}]; const out = []; for (let yy = 0; yy < b.height - 2; yy += hh) out.push({x, y: y + yy, w: b.width, h: hh}); return out; }); // une page trop longue : sur plusieurs feuilles
                        else if (flow.doc === doc && flow.breaks?.length > 1) rects = flow.breaks.slice(0, -1).map(y => ({x: 0, y, w: pw, h: ph})); // les mêmes pages que « Pages » et « Exemplaires »
                        else { const step = Math.max(40, ph - 2 * mg); rects = []; for (let y = 0; y < H - 2 * mg - 2 || !rects.length; y += step) rects.push({x: 0, y, w: pw, h: ph}); }
                        show(Math.min(pg.at, rects.length - 1));
                    };
                    measure(); imagesReady(d).then(measure);
                } catch (_) { rects = [{x: 0, y: 0, w: pw, h: ph}]; show(0); }
            };
        }
        const later = () => { clearTimeout(t); t = setTimeout(preview, 140); };
        dlg.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-k-x]')) { dlg.close(); return; }
            if (b.dataset.kPaper) { st.paper = b.dataset.kPaper; paint(); remember(); later(); }
            if (b.dataset.kOr) { st.orientation = b.dataset.kOr; paint(); remember(); later(); }
            if (b.dataset.kPg) { pg.mode = b.dataset.kPg; if (pg.mode === 'current') pg.cur = currentPage(nPages()); paint(); if (pg.mode === 'pick') $('[data-k-pick]').focus(); later(); }
            if (b.dataset.kStep) show(pg.at + Number(b.dataset.kStep));
            if (b.matches('[data-k-pdf]')) { st.pdf = true; if (!deskPdf()) $('[data-k-pdfhint]').hidden = false; go(); }
        });
        const onOpt = e => {
            const c = e.target.closest('[data-k-opt]'); if (c) { const x = opts.find(y => y.key === c.dataset.kOpt); if (!x) return; st[x.key] = x.type === 'check' ? c.checked : x.type === 'number' ? Number(c.value) : x.choices.find(z => String(z.value) === c.value)?.value ?? c.value; paint(); remember(); later(); return; }
            if (e.target.matches('[data-k-photos]')) { st.photos = e.target.checked; remember(); later(); return; }
            if (e.target.matches('[data-k-pdfk]')) { st.pdfKind = e.target.value === 'pdfa' ? 'pdfa' : 'normal'; prefsSet('_pdfKind', st.pdfKind); const pb = $('[data-k-pdfdesk]'); if (pb) pb.textContent = i18n(st.pdfKind === 'pdfa' ? '🗄 Enregistrer en PDF/A' : '📄 Enregistrer en PDF accessible'); return; }
            if (e.target.matches('[data-k-copies]')) {
                const v = Math.round(Number(e.target.value)), m = e.target.value === '' ? '' : copiesProblem(v);
                pg.copies = Math.max(1, Math.min(MAXCOPIES, v || 1));
                if (m) { UI.fieldError?.(e.target, m); if (e.type === 'change') { e.target.value = String(pg.copies); setTimeout(() => UI.fieldError?.(e.target, `${m} La case est remise à ${pg.copies}.`), 0); } } else UI.clearFieldError?.(e.target);
                later(); return;
            }
            if (e.target.matches('[data-k-pick]')) { pg.pick = e.target.value; checkPick(); later(); }
        };
        dlg.addEventListener('change', onOpt); dlg.addEventListener('input', e => { if (e.target.matches('[data-k-pick], [data-k-copies], input[type=number][data-k-opt]')) onOpt(e); });
        dlg.addEventListener('keydown', e => { if (e.target.closest('input, textarea, select')) return; if (e.key === 'PageDown' || (e.key === 'ArrowRight' && e.target.closest('[data-k-nav]'))) { e.preventDefault(); show(pg.at + 1); } if (e.key === 'PageUp' || (e.key === 'ArrowLeft' && e.target.closest('[data-k-nav]'))) { e.preventDefault(); show(pg.at - 1); } });
        let result = null;
        async function go() {
            const btn = $('[data-k-go]');
            const pm = pickProblem();
            if (pm) {
                const inp = $('[data-k-pick]');
                if (UI.fieldError) UI.fieldError(inp, `⛔ ${pm}`); else toast(pm, 'error'); inp.focus(); st.pdf = false; return;
            }
            btn.disabled = true;
            try {
                const desk = st.pdf && deskPdf();
                if (st.pdf && !desk) toast(i18n('Dans la fenêtre d’impression, choisis « Enregistrer au format PDF ». Avec Chrome ou Edge, le PDF est accessible (balisé).'));
                result = {...choix(), pages: nPages() >= 2 ? wanted(nPages()) : null, copies: pg.copies};
                if (st.paper === 'custom' && cbox) F().use('impression', cbox.get());
                remember();
                const built = await build(); if (pg.feuille) pg.flow = 1; else if (pg.marked < 2 && (pg.mode !== 'all' || pg.copies > 1)) { const br = await measureFlow(built); pg.flow = Math.max(1, br.length - 1); }
                if (desk) { // ♿📄 un PDF balisé fait par l'application elle-même (une seule fois, même si plusieurs exemplaires sont demandés)
                    const c0 = pg.copies; pg.copies = 1; const doc = pick(built); pg.copies = c0;
                    const pb = $('[data-k-pdf]'); if (pb) pb.disabled = true;
                    const r = await window.lcnda.savePdf(doc, {title: o.title || docTitle(doc), paper: st.paper, orientation: st.orientation, size: st.size || null, pdfa: st.pdfKind === 'pdfa'}).catch(e => ({ok: false, error: e?.message || String(e)}));
                    if (pb) pb.disabled = false; btn.disabled = false; st.pdf = false;
                    if (r?.canceled) return; // la fenêtre « Imprimer » reste ouverte
                    if (!r?.ok) { toast(i18n('Le PDF n’a pas pu être enregistré : {e}', {e: r?.error || '?'}), 'error'); return; }
                    dlg.close();
                    // 🗄 PDF/A : vérifié par l'app (electron/pdfa.js → check), pas par un validateur officiel ; on le dit tel quel
                    if (r.pdfa) toast(r.pdfa.ok ? i18n('🗄 PDF/A-2b enregistré : {name} (vérifié par l’app, pas par un validateur officiel)', {name: r.name || ''}) : i18n('🗄 PDF enregistré, mais pas tout à fait PDF/A : {e}', {e: (r.pdfa.issues || []).join(' ; ') || '?'}), r.pdfa.ok ? 'success' : 'warning');
                    else toast(i18n('📄 PDF accessible enregistré : {name}', {name: r.name || ''}), 'success');
                    o.onPrint?.({...result, pdf: true, pdfa: !!r.pdfa}); return;
                }
                const doc = pick(built); dlg.close(); await printDoc(doc); // dans un cadre caché : ni onglet, ni fenêtre bloquée
                o.onPrint?.(result);
            } catch (e) { btn.disabled = false; toast(`Impression impossible : ${e?.message || e}`, 'error'); }
        }
        $('form').addEventListener('submit', e => { e.preventDefault(); st.pdf = false; go(); });
        dlg.addEventListener('close', () => { clearTimeout(t); gen++; dlg.remove(); resolve(result); });
        paint(); dlg.showModal(); $('[data-k-go]').focus();
        requestAnimationFrame(preview);
        if (typeof ResizeObserver === 'function') { let w0 = 0; new ResizeObserver(() => { const w = prev.clientWidth; if (w && w !== w0) { w0 = w; show(pg.at); } }).observe(prev); }
    });
    /** « 🖨 Imprimer » d'une fenêtre d'export E3 : la même fenêtre, déjà réglée sur le format du document (lu dans son @page) ;
     *  {direct: true} : tout de suite, sans fenêtre (rare : une impression déjà réglée ailleurs) */
    const docTitle = doc => clean((String(doc).match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
    UI.docPaper = doc => {
        const m = String(doc).match(/@page\s*\{[^}]*size\s*:\s*([^;}]+)/i); if (!m) return {};
        const v = m[1].trim().toLowerCase(), land = /landscape/.test(v) ? 'landscape' : /portrait/.test(v) ? 'portrait' : '';
        const named = v.match(/\b(a3|a4|a5)\b/); if (named) return {paper: named[1].toUpperCase(), ...(land ? {orientation: land} : {})};
        const dims = [...v.matchAll(/([\d.]+)\s*(mm|cm|in|px)/g)].map(([, n, u]) => Number(n) * ({mm: 1, cm: 10, in: 25.4, px: 25.4 / 96}[u]));
        return dims.length === 2 ? UI.printPaper(dims[0], dims[1]) : land ? {orientation: land} : {};
    };
    UI.printDocument = (doc, o = {}) => {
        doc = String(doc || '');
        if (o.direct) return printDoc(doc);
        UI.openPrintDialog({title: docTitle(doc) || 'Imprimer', photos: false, ...UI.docPaper(doc), ...o, html: doc});
        return Promise.resolve(); // la fenêtre d'export peut se fermer : celle d'impression reste
    };
    /** raccourci : l'écran affiché (fiche, livret, animal, relevé…) */
    UI.printPage = (title, o = {}) => UI.openPrintDialog({...o, title: title || clean(document.querySelector('#workspace .page-header h1, #workspace .page-header h2, #workspace h1, #workspace h2')?.textContent) || 'L’écran affiché', page: true});
    /** ⌘P dans un éditeur (fenêtre) : l'outil dit ce qu'il imprime — UI.onPrintKey(fenêtre, () => …) ; UI.printFromKey() → true s'il a servi */
    UI.onPrintKey = (el, fn) => { if (el) el._kPrint = fn; return el; };
    UI.printFromKey = () => {
        const top = [...document.querySelectorAll('dialog[open]')].pop(); if (!top) return false;
        if (top.matches('.k-print')) return true;
        const fn = top._kPrint; if (typeof fn !== 'function') return false;
        Promise.resolve().then(fn).catch(e => toast(`Impression impossible : ${e?.message || e}`, 'error'));
        return true;
    };
    // ⌘P (Mod+P) dans une fenêtre d'éditeur qui sait imprimer (les raccourcis de l'app dorment pendant une fenêtre)
    window.addEventListener('keydown', e => { if (e.key?.toLowerCase() !== 'p' || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.repeat || document.documentElement.classList.contains('ms-open')) return; if (UI.printFromKey()) { e.preventDefault(); e.stopPropagation(); } }, true);

    /** K13 — UI.openImportDialog({title, accept, multiple, text, hint, files, analyze, run, noun, many, feminine, goLabel})
     *  1. déposer le fichier (zone E4) · 2. « Voilà ce qui va entrer » (analyze(files) → {count, summary, notices:[{kind,text}], preview, data, ok})
     *  · 3. « ⤒ Importer N … » (run(analyse, files) → {message, undo} : message H7, avec « ↶ Annuler » si undo).
     *  Pour un import qui a déjà sa propre fenêtre (GEDCOM, base…) : analyze rend {count, summary} et run lance l'outil existant. */
    UI.openImportDialog = (o = {}) => new Promise(resolve => {
        const dlg = document.createElement('dialog'); dlg.className = 'modal ui-export k-import';
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow" data-k-step>IMPORTER · ÉTAPE 1 SUR 3</span><h2>⤒ ${esc(o.title || 'Importer')}</h2></div><button type="button" class="icon-button" data-k-x aria-label="Fermer">×</button></div>
            <div class="k-import-body" data-k-body></div>
            <div class="modal-actions"><button type="button" class="button secondary" data-k-back hidden>← Retour</button><span class="spacer"></span><button type="button" class="button secondary" data-k-x>Annuler</button><button type="submit" class="button" data-k-go hidden></button></div></form>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), body = $('[data-k-body]'), go = $('[data-k-go]');
        let files = null, an = null, result = null, step = 1;
        const setStep = n => { step = n; $('[data-k-step]').textContent = i18n('IMPORTER · ÉTAPE {n} SUR 3', {n}); $('[data-k-back]').hidden = n !== 2; };
        function step1() {
            setStep(1); go.hidden = true; an = null;
            body.innerHTML = o.intro ? `<p class="k-import-intro">${esc(o.intro)}</p>` : '';
            const z = UI.dropZone({accept: o.accept || '', multiple: !!o.multiple, text: o.text || (window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? i18n(o.multiple ? '📁 Glisse ici les fichiers, colle-les (⌘V) ou choisis-les sur l’ordinateur' : '📁 Glisse ici le fichier, colle-le (⌘V) ou choisis-le sur l’ordinateur') : `📁 Glisse ici ${o.multiple ? 'les fichiers' : 'le fichier'}${o.what ? ` (${o.what})` : ''}, colle-le (⌘V) ou choisis-le sur l’ordinateur`), hint: o.hint ?? '', onFiles: f => { files = o.multiple ? f : f.slice(0, 1); step2(); }});
            body.appendChild(z); setTimeout(() => z.focus(), 30);
        }
        async function step2() {
            setStep(2); go.hidden = false; go.disabled = true; go.textContent = '⤒ Importer';
            const names = (files || []).map(f => f.name).join(', ');
            body.innerHTML = `<p class="k-import-file">📄 <b>${esc(names || 'fichier')}</b></p>${UI.spinner ? UI.spinner('Lecture du fichier…') : 'Lecture du fichier…'}`;
            try { an = (await o.analyze?.(files)) || {count: files.length}; }
            catch (e) { body.innerHTML = `<p class="k-import-file">📄 <b>${esc(names)}</b></p>${UI.notice('error', i18n('Ce fichier ne peut pas être importé : {err}', {err: e?.message || e}))}`; return; }
            if (step !== 2) return;
            const n = Number(an.count) || 0, noun = an.noun || o.noun || 'élément', many = an.many || o.many;
            const sum = an.summaryHtml || (an.summary ? esc(an.summary) : `<b>${esc(plural(n, noun, many))}</b>`);
            body.innerHTML = `<p class="k-import-file">📄 <b>${esc(names)}</b></p>${UI.notice(an.ok === false ? 'warn' : 'info', '')}${(an.notices || []).map(x => UI.notice(x.kind || 'warn', x.text)).join('')}${an.preview ? `<div class="k-import-prev">${an.preview}</div>` : ''}${an.extra || ''}`;
            const first = body.querySelector('.ui-notice'); const txt = first?.querySelector('.ui-notice-t, span:last-child') || first; if (txt) txt.innerHTML = an.ok === false ? sum : i18n('Voilà ce qui va entrer : {sum}.', {sum});
            go.disabled = an.ok === false || (!n && an.count !== undefined && !an.allowEmpty);
            go.textContent = typeof o.goLabel === 'function' ? o.goLabel(n, an) : an.goLabel || (n ? i18n('⤒ Importer {what}', {what: plural(n, noun, many)}) : i18n('⤒ Importer'));
            an.onShow?.(body);
            go.focus();
        }
        dlg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.matches('[data-k-x]')) dlg.close(); if (b.matches('[data-k-back]')) step1(); });
        $('form').addEventListener('submit', async e => {
            e.preventDefault(); if (step !== 2 || go.disabled) return;
            setStep(3); const label = go.textContent; go.disabled = true; $('[data-k-back]').hidden = true; go.innerHTML = `<span class="ui-spin" aria-hidden="true"></span>${esc(label)}`;
            try {
                const r = (await o.run?.(an, files, body)) || {};
                if (r === false || r.keepOpen) { go.disabled = false; go.textContent = label; setStep(2); return; }
                result = {analysis: an, files, ...r}; dlg.close();
                const msg = r.message ?? (an.count ? (window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? i18n('{what} importés.', {what: plural(an.count, an.noun || o.noun || 'élément', an.many || o.many)}) : `${plural(an.count, an.noun || o.noun || 'élément', an.many || o.many)} ${an.feminine || o.feminine ? (an.count > 1 ? 'importées' : 'importée') : (an.count > 1 ? 'importés' : 'importé')}.`) : i18n('Import terminé.'));
                if (msg) { if (r.undo && A().undoToast) A().undoToast(msg, {undo: r.undo, redo: r.redo || null, icon: '⤒'}); else toast(msg, r.kind || ''); }
            } catch (x) { setStep(2); go.disabled = false; go.textContent = label; body.insertAdjacentHTML('beforeend', UI.notice('error', i18n('Impossible d’importer : {err}', {err: x?.message || x}))); }
        });
        dlg.addEventListener('close', () => { dlg.remove(); resolve(result); });
        dlg.showModal();
        if (o.files?.length) { files = [...o.files]; step2(); } else step1();
    });

    /* ── K13 : tous les boutons « Importer… » de l'app passent par la même fenêtre (sans toucher à leur logique) ──
     * Un bouton dont le nom dit « Importer » (ou ⤒, 📥) qui ouvre le choix de fichier de l'ordinateur ouvre à la place
     * UI.openImportDialog ; le fichier choisi est ensuite remis à l'outil (comme s'il venait du choix de fichier) : son import,
     * ses vérifications et ses messages restent les mêmes. Les formulaires d'import des Réglages (form[id^="import-"]) aussi.
     * data-k-direct sur un champ fichier : le choix de fichier de l'ordinateur, sans la fenêtre. */
    const IMPORT_RX = /(^|[\s(«“"'])(importer|réimporter)\b|^\s*(⤒|📥)/i;
    let lastAct = {el: null, t: 0};
    const actEl = t => t?.closest?.('button, a, label, summary, [role="button"], [role="menuitem"], .ui-actmenu-i');
    ['pointerdown', 'click'].forEach(ty => document.addEventListener(ty, e => { const el = actEl(e.target); if (el) lastAct = {el, t: Date.now()}; }, true));
    document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && actEl(e.target)) lastAct = {el: actEl(e.target), t: Date.now()}; }, true);
    const nameOf = el => clean([el?.textContent, el?.getAttribute?.('title'), el?.getAttribute?.('aria-label'), el?.dataset?.tbLabel].filter(Boolean).join(' '));
    const isImportTrigger = el => !!el && IMPORT_RX.test(clean(el.textContent)) || !!el && IMPORT_RX.test(clean(el.getAttribute?.('aria-label') || el.dataset?.tbLabel || ''));
    const importForm = inp => inp.closest?.('form[id^="import-"], form[data-k-import]');
    function shouldFront(inp) {
        if (inp.type !== 'file' || inp.dataset.kDirect !== undefined || inp.closest('.k-import, [data-k-direct]') || !UI.openImportDialog) return false;
        if (importForm(inp)) return true;
        return Date.now() - lastAct.t < 1500 && isImportTrigger(lastAct.el) && !lastAct.el.closest('.k-import');
    }
    const human = n => (n >= 1048576 ? `${(n / 1048576).toLocaleString('fr-FR', {maximumFractionDigits: 1})} Mo` : `${Math.max(1, Math.round(n / 1024)).toLocaleString('fr-FR')} Ko`);
    /** un coup d'œil au fichier : combien de personnes (GEDCOM), de lignes (CSV), d'éléments (JSON)… */
    async function quickLook(files) {
        const f = files[0], ext = (f.name.split('.').pop() || '').toLowerCase(), size = files.reduce((a, x) => a + x.size, 0);
        const many = files.length > 1, base = {notices: [], extra: `<p class="k-import-meta">${esc(plural(files.length, 'fichier'))} · ${esc(human(size))}</p>`};
        if (many) { const kinds = new Set(files.map(x => (x.type || '').split('/')[0])); const noun = kinds.size === 1 && kinds.has('image') ? 'image' : kinds.size === 1 && kinds.has('audio') ? 'son' : kinds.size === 1 && kinds.has('video') ? 'vidéo' : 'fichier'; const R = window.LCNDA_EXT?.rangerTrouve;
            if (R?.meles?.(files)) { base.extra += `<p class="k-import-ens"><span>${esc(i18n('Ils parlent de la même chose ? L’app peut les relier : chaque photo avec ce qu’on en dit.'))}</span><button type="button" class="button small secondary" data-k-ens>🗂 ${esc(i18n('Les ranger ensemble'))}</button></p>`; base.onShow = b => b.querySelector('[data-k-ens]')?.addEventListener('click', () => { b.closest('dialog')?.close(); R.open('ensemble', {files}); }); }
            return {...base, count: files.length, noun, feminine: ['image', 'vidéo'].includes(noun)}; }
        if (/^(image|audio|video)\//.test(f.type)) { const noun = f.type.startsWith('image') ? 'image' : f.type.startsWith('audio') ? 'son' : 'vidéo'; return {...base, count: 1, noun, feminine: noun !== 'son'}; }
        if (f.size < 40e6 && /^(ged|gedcom|csv|tsv|txt|json|ris|bib|md|svg)$/.test(ext)) {
            let t = ''; try { t = await f.text(); } catch (_) {}
            if (/^ged(com)?$/.test(ext)) { const n = (t.match(/^\s*0\s+@[^@]+@\s+INDI\b/gm) || []).length, fam = (t.match(/^\s*0\s+@[^@]+@\s+FAM\b/gm) || []).length; return {...base, count: n, noun: 'personne', feminine: true, summaryHtml: `<b>${esc(plural(n, 'personne'))}</b>${fam ? `, ${esc(plural(fam, 'famille'))}` : ''}`}; }
            if (/^(csv|tsv|txt)$/.test(ext)) { const lines = t.split(/\r?\n/).filter(l => l.trim()); const n = Math.max(0, lines.length - 1); const head = lines[0] || ''; const sep = (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ';' : ext === 'tsv' || head.includes('\t') ? '\t' : ',';
                const rows = lines.slice(0, 6).map(l => l.split(sep).slice(0, 8));
                return {...base, count: n, noun: 'ligne', feminine: true, summaryHtml: `<b>${esc(plural(n, 'ligne'))}</b> (sans la ligne des titres)`, preview: rows.length ? `<table><thead><tr>${rows[0].map(c => `<th>${esc(c.replace(/^"|"$/g, ''))}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c.replace(/^"|"$/g, ''))}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}; }
            if (ext === 'json') { let j = null; try { j = JSON.parse(t); } catch (_) { return {...base, ok: false, count: 0, summaryHtml: 'Ce fichier .json est abîmé : il ne peut pas être lu.'}; }
                if (j?.lcnda === 'reglage') return {...base, count: 1, noun: 'réglage', summaryHtml: `le réglage <b>« ${esc(j.nom || 'sans nom')} »</b>`};
                const arr = Array.isArray(j) ? j : Object.values(j || {}).find(Array.isArray);
                const nm = j?.title || j?.name || j?.nom || j?.label;
                return {...base, count: arr ? arr.length : 1, noun: 'élément', summaryHtml: nm ? `<b>« ${esc(String(nm).slice(0, 80))} »</b>${arr ? ` (${esc(plural(arr.length, 'élément'))})` : ''}` : arr ? `<b>${esc(plural(arr.length, 'élément'))}</b>` : '<b>un fichier de réglages ou de données</b>'}; }
        }
        return {...base, count: 1, noun: 'fichier', summaryHtml: `<b>« ${esc(f.name)} »</b>`};
    }
    function frontImport(inp, trigger) {
        const form = importForm(inp), sub = form?.querySelector('button[type="submit"], button:not([type])');
        let title = clean(nameOf(trigger).replace(EMO, '').replace(/[…:]+\s*$/, '').replace(/\s*\(.*?\)\s*$/, m => m)) || '';
        if (form) { const h3 = form.closest('section')?.querySelector('h3'), h = clean(h3 ? [...h3.childNodes].filter(x => x.nodeType === 3).map(x => x.textContent).join(' ') : '').replace(/\s*[—-]\s*Import\s*$/i, ''); const h2 = clean(form.closest('dialog')?.querySelector('.modal-head h2')?.textContent || ''); title = h ? `Importer : ${h}` : h2 && /^importer/i.test(h2) ? h2 : h2 ? `Importer : ${h2}` : 'Importer un fichier'; }
        if (!/^(importer|réimporter)/i.test(title)) title = title ? `Importer — ${title}` : 'Importer un fichier';
        let chosen = false;
        UI.openImportDialog({title: title.replace(/^importer\b/i, 'Importer').slice(0, 80), accept: inp.accept || '', multiple: inp.multiple,
            analyze: files => quickLook(files),
            goLabel: sub ? () => `⤒ ${clean(sub.textContent).replace(EMO, '')}` : undefined,
            run: async (an, files) => {
                chosen = true;
                const dt = new DataTransfer(); files.forEach(f => dt.items.add(f)); inp.files = dt.files;
                inp.dispatchEvent(new Event('input', {bubbles: true})); inp.dispatchEvent(new Event('change', {bubbles: true}));
                if (form) form.requestSubmit ? form.requestSubmit(sub || undefined) : form.dispatchEvent(new Event('submit', {cancelable: true, bubbles: true}));
                return {message: ''}; // l'outil dit lui-même ce qui est entré
            }}).then(() => { if (!chosen) inp.dispatchEvent(new Event('cancel')); });
    }
    const nativeClick = HTMLInputElement.prototype.click, nativePicker = HTMLInputElement.prototype.showPicker;
    HTMLInputElement.prototype.click = function () { if (this.type === 'file' && shouldFront(this)) { frontImport(this, lastAct.el); return; } return nativeClick.call(this); };
    if (nativePicker) HTMLInputElement.prototype.showPicker = function () { if (this.type === 'file' && shouldFront(this)) { frontImport(this, lastAct.el); return; } return nativePicker.call(this); };
    // un clic sur une étiquette « Importer… » qui contient le champ fichier (ou un champ fichier visible d'un formulaire d'import)
    document.addEventListener('click', e => {
        const lab = e.target.closest?.('label'); const inp = e.target.matches?.('input[type=file]') ? e.target : lab ? (lab.control?.type === 'file' ? lab.control : lab.querySelector('input[type=file]')) : null;
        if (!inp || inp.closest('.k-import') || inp.dataset.kDirect !== undefined || !UI.openImportDialog) return;
        if (!(importForm(inp) || isImportTrigger(lab || inp))) return;
        e.preventDefault(); e.stopPropagation(); frontImport(inp, lab || inp);
    }, true);
    const app = window.LCNDA_APP = window.LCNDA_APP || {};
    app.openPrintDialog = (...a) => UI.openPrintDialog(...a); app.printPage = (...a) => UI.printPage(...a); app.openImportDialog = (...a) => UI.openImportDialog(...a);
})();
