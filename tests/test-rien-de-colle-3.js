#!/usr/bin/env node
/* 📐 Rien de collé (3) : TOUTES les fenêtres qu'on peut ouvrir, trouvées toutes seules, et les panneaux de Réglages.
 *
 * 1. Le recensement : dans assets/js (et index.php), chaque création de fenêtre (createElement('dialog'), <dialog …>,
 *    className = 'modal…', openDialog({…}), UI.openExportDialog…) est une « fenêtre recensée ».
 * 2. L'ouverture, sans liste faite à la main :
 *    - chaque fonction exposée sur LCNDA_EXT, LCNDA_APP, LCNDA_UI dont le nom dit qu'elle ouvre quelque chose
 *      (open…, show…, …Dialog, …Settings…) est appelée (sans rien, puis avec une fiche) ;
 *    - chaque onglet, chaque section de Réglages, la fiche d'une personne, chaque liste : on clique les boutons qui
 *      ouvrent (« … », ⚙, Ajouter, Modifier, Choisir…) ;
 *    - les fenêtres écrites dans index.php jamais vues : ouvertes telles quelles.
 *    Une fenêtre ouverte est reconnue par sa pile d'appel (fichier:ligne) et rattachée à sa création recensée.
 *    Le test imprime le taux de couverture et la liste de ce qui n'a pas pu être ouvert, avec la raison.
 * 3. Le détecteur (detect3), pour chaque fenêtre ouverte, à 1440 px puis 390 px :
 *    - un descendant visible (texte, champ, bouton, grille, onglets, puces, vignette, bloc encadré) : au moins 12 px du bord
 *      intérieur à gauche et à droite, 8 px en haut et en bas (sous l'en-tête .modal-head, au-dessus de .modal-actions) ;
 *    - l'en-tête, la barre du bas et les fonds pleine largeur voulus (bandeaux, séparateurs, onglets d'un bord à l'autre) :
 *      ils touchent les bords, c'est voulu ; c'est le TEXTE (et les boutons) dedans qui doit être à 12 px ;
 *    - deux boutons ou deux blocs voisins à moins de 4 px, un champ à moins de 4 px de son libellé ;
 *    - un double padding : plus de 44 px de vide des deux côtés (et rien de centré exprès) ;
 *    - un champ de moins de 40 px de large, où l'on ne peut pas écrire.
 * 4. Les panneaux de Réglages (toutes les sections) et les menus ⋯ : même mesure, le panneau tenant lieu de fenêtre.
 *
 *   node tests/test-rien-de-colle-3.js
 *   GLUE3_SHOTS=<dossier>   captures des fenêtres en faute (et, au 2e passage, des mêmes fenêtres : avant / après)
 *   GLUE3_REPORT=<fichier>  le détail (couverture, fautes, non ouvertes) en JSON
 *   GLUE3_FAST=1            moins de clics (pour essayer vite) ; GLUE3_ONLY=fenetres|panneaux
 * Familles fictives MAZAUD, LACOMBE, DURAND (la base de test-rien-de-colle.js). */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {start, settle} = require('./test-rien-de-colle.js');
const root = path.join(__dirname, '..');

/* ═════════ 1. Le recensement (dans les sources) ═════════ */
function census() {
    const files = fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js') && !/worker/.test(f)).map(f => 'assets/js/' + f).concat(['index.php']);
    const RX = [
        [/createElement\(\s*['"]dialog['"]\s*\)/, 'createElement'],
        [/<dialog\b/, '<dialog'],
        [/className\s*=\s*['"`]modal\b/, 'className'],
        [/(?<!function\s)\bopenDialog\s*\(\s*\{/, 'openDialog'],
        [/\b(?:ext|LCNDA_EXT|EXT)\.openDialog\s*\??\.?\(/, 'openDialog'],
        [/\bUI\(?\)?\??\.(?:openExportDialog|openFontPicker|openUndoHistory)\s*\??\.?\(/, 'UI'],
        [/class=["'][^"']*\bh-dialog-form\b/, 'h-dialog'],
    ];
    const sites = [];
    for (const f of files) {
        const lines = fs.readFileSync(path.join(root, f), 'utf8').split('\n');
        lines.forEach((l, i) => {
            if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
            for (const [rx, kind] of RX) {
                if (!rx.test(l)) continue;
                const last = sites[sites.length - 1];
                if (last && last.file === f && i + 1 - last.line <= 3) break; // la même création (createElement, puis className…)
                const near = lines.slice(i, i + 4).join(' ');
                const cls = (near.match(/className\s*=\s*['"`]([^'"`$]+)/) || near.match(/<dialog[^>]*class=["']([^"'$]+)/) || [])[1] || '';
                const title = (near.match(/title:\s*(?:i18n\(|T\()?\s*['"`]([^'"`$]{2,50})/) || near.match(/<h2[^>]*>([^<$]{2,50})/) || [])[1] || '';
                sites.push({file: f, line: i + 1, kind, cls: cls.trim(), title: title.trim(), id: (near.match(/<dialog[^>]*id=["']([\w-]+)/) || [])[1] || ''});
                break;
            }
        });
    }
    return sites;
}

/* ═════════ 3. Le détecteur (dans la page) ═════════
 * opts.win : sélecteur de la fenêtre (ou du panneau) ; opts.pass : 'top' (gauche, droite, haut, voisins) ou 'bottom'
 * (le bas, une fois tout défilé jusqu'en bas). */
function detect3(opts) {
    const W = document.querySelector(opts.win); if (!W) return {err: 'fenêtre introuvable'};
    // une application en plein écran (éditeur, visionneuse) : ses panneaux touchent les bords exprès
    { const r = W.getBoundingClientRect(); if (!opts.panel && innerWidth >= 1000 && r.width >= innerWidth * 0.98 && r.height >= innerHeight * 0.98) return {full: true}; }
    const SIDE = opts.side ?? 12, VERT = opts.vert ?? 8, NEIGH = 4, LABEL = 3, DOUBLE = 44;
    const CS = new Map(); const cs = el => { let s = CS.get(el); if (!s) { s = getComputedStyle(el); CS.set(el, s); } return s; };
    const alpha = c => { if (!c || c === 'transparent') return 0; const m = c.match(/^rgba?\(([^)]+)\)/); if (!m) return 1; const p = m[1].split(/[\s,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) * (p[3].endsWith('%') ? 0.01 : 1) : 1; };
    const rgb = c => (String(c).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    const diff = (a, b) => { const x = rgb(a), y = rgb(b); if (x.length < 3 || y.length < 3) return 0; return Math.max(...x.map((v, i) => Math.abs(v - y[i]))); };
    const behind = el => { for (let e = el; e; e = e.parentElement) { const s = cs(e); if (alpha(s.backgroundColor) > 0.5) return s.backgroundColor; if (s.backgroundImage && s.backgroundImage !== 'none') return null; } return 'rgb(255, 255, 255)'; };
    const visible = el => !el.checkVisibility || el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true});
    const describe = el => { if (!el || el.nodeType !== 1) return ''; const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(x => x && !/^data-glue/.test(x)).slice(0, 3).join('.') : ''; const id = el.getAttribute('id'); return el.tagName.toLowerCase() + (id ? '#' + id : '') + (c ? '.' + c : ''); };
    const pathOf = el => { const p = []; for (let e = el, i = 0; e && e !== W && i < 3; e = e.parentElement, i++) p.unshift(describe(e)); return p.join(' > '); };
    const ws = cs(W), wr = W.getBoundingClientRect();
    const inner = {left: wr.left + parseFloat(ws.borderLeftWidth), right: wr.right - parseFloat(ws.borderRightWidth), top: wr.top + parseFloat(ws.borderTopWidth), bottom: wr.bottom - parseFloat(ws.borderBottomWidth)};
    const iw = inner.right - inner.left;
    // l'en-tête et la barre du bas : collés aux bords, voulu
    const HEADSEL = '.modal-head, .h-modal-head, .ui-ph, [class$="-head"]:is(header, div), header';
    const BARSEL = '.modal-actions, .h-modal-actions, footer, [class$="-foot"], [class$="-actions"]';
    const kids = [...W.querySelectorAll(HEADSEL + ', ' + BARSEL)].filter(e => visible(e) && W.contains(e));
    const fullW = r => r.left - inner.left < 1.5 && inner.right - r.right < 1.5;
    let head = null, bar = null;
    for (const e of kids) {
        const r = e.getBoundingClientRect(); if (!fullW(r) || r.height < 8) continue;
        if (e.matches(HEADSEL) && r.top - inner.top < 2 && (!head || r.bottom > head.getBoundingClientRect().bottom)) head = e;
        if (e.matches(BARSEL) && inner.bottom - r.bottom < 2 && (!bar || r.top < bar.getBoundingClientRect().top)) bar = e;
    }
    const zoneTop = head ? head.getBoundingClientRect().bottom : inner.top, zoneBottom = bar ? bar.getBoundingClientRect().top : inner.bottom;
    // (.ui-export-prev : la vignette d’un export, la page en tout petit : rien ne s’y mesure en pixels)
    const SKIP = '.leaflet-container *, .maplibregl-map *, svg *, canvas, .ui-toast, .toast, [data-no-glue-check], .CodeMirror *, .tox *, iframe *, .ui-export-prev *, option, script, style, template, noscript, .sr-only, .visually-hidden, [aria-hidden="true"]';
    const isFrame = el => {
        const s = cs(el), r = el.getBoundingClientRect(); if (r.width < 16 || r.height < 12) return false;
        if (/^(inline)$/.test(s.display)) return false;
        for (const K of ['Left', 'Right', 'Top', 'Bottom']) { const w = parseFloat(s[`border${K}Width`]); if (w >= 1 && /solid|dashed|double|groove|ridge|inset|outset/.test(s[`border${K}Style`]) && alpha(s[`border${K}Color`]) > 0.2) return true; }
        if (alpha(s.backgroundColor) > 0.5 && el.parentElement) { const b = behind(el.parentElement); if (b && diff(s.backgroundColor, b) >= 12) return true; }
        if (s.backgroundImage && s.backgroundImage !== 'none' && !/gradient\(\s*(rgba\(0, 0, 0, 0\)|transparent)/.test(s.backgroundImage)) return true;
        return s.boxShadow && s.boxShadow !== 'none';
    };
    // le rectangle visible : rogné par chaque ancêtre qui coupe ce qui dépasse (entre l'élément et la fenêtre)
    const clipRect = (el, r0) => {
        const r = {left: r0.left, right: r0.right, top: r0.top, bottom: r0.bottom}; let vClip = false, hClip = false, scrollL = false, scrollR = false;
        for (let e = el.parentElement; e && e !== W; e = e.parentElement) {
            const s = cs(e); if (/^(visible)$/.test(s.overflowX) && /^(visible)$/.test(s.overflowY)) continue;
            const er = e.getBoundingClientRect(); const L = er.left + e.clientLeft, T = er.top + e.clientTop, R = L + e.clientWidth, B = T + e.clientHeight;
            if (s.overflowX !== 'visible') { if (r.left < L - 0.5 || r.right > R + 0.5) hClip = true; r.left = Math.max(r.left, L); r.right = Math.min(r.right, R); }
            // une barre qui défile de côté (la barre de menus d'un éditeur sur un téléphone) : ce qui est près du bord d'où la suite arrive n'est pas collé, il défile
            if (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) { if (e.scrollLeft > 0.5) scrollL = true; if (e.scrollLeft + e.clientWidth < e.scrollWidth - 1) scrollR = true; }
            if (s.overflowY !== 'visible') { if (r.top < T - 0.5 || r.bottom > B + 0.5) vClip = true; r.top = Math.max(r.top, T); r.bottom = Math.min(r.bottom, B); }
        }
        // la fenêtre elle-même défile de côté (un tableau large) : ce qui passe sous son bord en défilant n'est pas collé
        if (/(auto|scroll)/.test(ws.overflowX) && W.scrollWidth > W.clientWidth + 1 && (r.left < inner.left - 0.5 || r.right > inner.right + 0.5)) { hClip = true; r.left = Math.max(r.left, inner.left); r.right = Math.min(r.right, inner.right); }
        return {r, vClip, hClip, scrollL, scrollR};
    };
    const out = [], seen = new Set(), gluedEls = new Map();
    const add = (key, o) => { if (seen.has(key)) return; seen.add(key); out.push(o); };
    const posOut = el => { for (let e = el; e && e !== W; e = e.parentElement) { const p = cs(e).position; if (p === 'absolute' || p === 'fixed') return true; } return false; };
    // ce qui est mesuré : les textes, les contrôles, les images, les blocs encadrés
    const items = [];
    const tw = document.createTreeWalker(W, NodeFilter.SHOW_TEXT, {acceptNode: n => (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)});
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const pe = n.parentElement; if (!pe || pe.closest('button, select, option, textarea, a.button, [role=button], [role=tab], [role=switch], script, style, svg, noscript, template, [hidden], .sr-only, .visually-hidden, [aria-hidden="true"]')) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        const rs = [...rg.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5); if (!rs.length) continue;
        items.push({el: pe, r: {left: Math.min(...rs.map(x => x.left)), right: Math.max(...rs.map(x => x.right)), top: Math.min(...rs.map(x => x.top)), bottom: Math.max(...rs.map(x => x.bottom))}, kind: 'texte', label: n.nodeValue.trim().slice(0, 40)});
    }
    for (const el of W.querySelectorAll('*')) {
        if (el === head || el === bar) continue;
        const tag = el.tagName;
        let kind = '';
        if (/^(BUTTON|SELECT|TEXTAREA)$/.test(tag) || el.matches('a.button, [role=button], [role=tab], [role=switch], summary.button')) kind = /^(SELECT|TEXTAREA)$/.test(tag) ? 'champ' : el.matches('[role=tab]') ? 'onglet' : 'bouton';
        else if (tag === 'INPUT') { if (el.type === 'hidden') continue; kind = /^(checkbox|radio)$/.test(el.type) ? 'case' : 'champ'; }
        else if (/^(IMG|CANVAS|VIDEO|IFRAME|PICTURE)$/.test(tag) || (tag.toLowerCase() === 'svg' && !el.parentElement.closest('svg, button, a, [role=button]'))) kind = 'image';
        else if (!/^(HTML|BODY|OPTION|TR|TD|TH|TBODY|THEAD|LI|SPAN|B|STRONG|EM|I|SMALL|LABEL|A)$/.test(tag) && isFrame(el)) kind = 'bloc';
        if (!kind) continue;
        if (el.parentElement && el.parentElement.closest('button, select, a.button, [role=button], [role=tab], svg')) continue;
        const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue;
        items.push({el, r, kind, label: (el.getAttribute('aria-label') || el.title || el.textContent || el.value || el.placeholder || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 40)});
    }
    const inHeadBar = el => (head && head.contains(el)) || (bar && bar.contains(el));
    // un fond pleine largeur (bandeau, onglets d'un bord à l'autre, séparateur) : voulu ; ce qu'il y a dedans est mesuré
    // un bord gauche ou droit visible : c'est une boîte (un champ, une carte), pas un bandeau
    const sideBorder = e => { const s = cs(e); return ['Left', 'Right'].some(K => parseFloat(s[`border${K}Width`]) >= 1 && !/none|hidden/.test(s[`border${K}Style`]) && alpha(s[`border${K}Color`]) > 0.2); };
    const isBand = e => { const r = e.getBoundingClientRect(); return r.width >= iw - 3 && fullW(r) && !sideBorder(e); };
    const bandOf = el => { for (let e = el; e && e !== W; e = e.parentElement) if (e !== el && isBand(e)) return e; return null; };
    // un panneau latéral sur toute la hauteur (rail d'outils, panneau de droite d'un éditeur) : voulu, comme un bandeau
    const oneSide = r => (r.left - inner.left < 1.5) !== (inner.right - r.right < 1.5);
    const sideOf = el => { for (let e = el; e && e !== W; e = e.parentElement) { const r = e.getBoundingClientRect(); if (r.height >= (zoneBottom - zoneTop) - 3 && r.top - zoneTop < 1.5 && zoneBottom - r.bottom < 1.5 && oneSide(r) && r.width < iw * 0.45 && isFrame(e)) return e; } return null; };
    // une colonne d'une mise en page à colonnes (la grille d'images à gauche, l'aperçu à droite) : elle touche le bord, voulu ;
    // ce qu'il y a dedans est mesuré
    const isColumn = el => { const pe = el.parentElement; if (!pe || pe === W) return false; const r = el.getBoundingClientRect(), q = pe.getBoundingClientRect(); return oneSide(r) && fullW(q) && Math.abs(r.height - q.height) < 3 && [...pe.children].filter(x => x !== el && x.getBoundingClientRect().width > 0 && Math.min(r.bottom, x.getBoundingClientRect().bottom) - Math.max(r.top, x.getBoundingClientRect().top) > 4).length > 0; };
    const measured = [];
    const cases = [];
    for (const it of items) {
        if (!visible(it.el) || it.el.closest(SKIP) || posOut(it.el) || it.el.tagName === 'LEGEND' || it.el.closest('.modal-head + .h-sticky, [data-glue-ok]')) continue;
        if (it.kind === 'case' && it.el.closest('label')) { cases.push(it.r.left - inner.left); continue; } // la case et son texte : mesurés par le texte
        const {r, vClip, hClip, scrollL, scrollR} = clipRect(it.el, it.r);
        if (r.right - r.left < 1 || r.bottom - r.top < 1) continue;
        if (it.kind !== 'texte' && isBand(it.el)) continue; // le bandeau lui-même
        if (sideOf(it.el) || (it.kind === 'bloc' || it.kind === 'image') && isColumn(it.el)) continue;
        // une image qui remplit sa colonne (la visionneuse : la photo à gauche, les détails à droite) : voulu
        if (it.kind === 'image') { let col = false; for (let e = it.el.parentElement; e && e !== W; e = e.parentElement) if (isColumn(e)) { col = true; break; } if (col) continue; }
        // la barre d'outils d'une colonne (sur toute sa largeur, sans bord à gauche ni à droite) : un bandeau de la colonne ; son texte reste mesuré
        if (it.kind === 'bloc' && it.el.parentElement && isColumn(it.el.parentElement) && it.r.width >= it.el.parentElement.getBoundingClientRect().width - 3 && !sideBorder(it.el)) continue;
        const hb = inHeadBar(it.el), band = hb ? null : bandOf(it.el);
        if (hb && !/texte|bouton|champ|onglet/.test(it.kind)) continue;
        // dans un bandeau qui se voit (barre d'onglets, fond de couleur, trait) : seul le texte compte, à 12 px du bord
        if (band && it.kind !== 'texte') { let framed = false; for (let e = it.el.parentElement; e && e !== W; e = e.parentElement) { if (isBand(e) && isFrame(e)) { framed = true; break; } } if (framed) continue; }
        const g = {l: r.left - inner.left, r: inner.right - r.right, t: r.top - zoneTop, b: zoneBottom - r.bottom};
        const bad = [];
        if (opts.pass !== 'bottom') {
            for (const k of 'lr') {
                if (k === 'l' ? scrollL : scrollR) continue;
                if (g[k] < -1.5 && !hClip) bad.push(`${k} déborde ${Math.round(g[k])}px`);
                else if (g[k] < SIDE - 0.5 && !(hClip && g[k] < 0.5)) bad.push(`${k} ${Math.round(g[k] * 10) / 10}px`);
            }
            if (!hb && !band && !vClip && r.top >= zoneTop - 1 && g.t < VERT - 0.5) bad.push(`t ${Math.round(g.t * 10) / 10}px`);
        } else if (!hb && !band && !vClip && r.bottom <= zoneBottom + 1 && g.b < VERT - 0.5) bad.push(`b ${Math.round(g.b * 10) / 10}px`);
        measured.push({it, g, hb, band});
        if (!bad.length) continue;
        // un parent déjà signalé du même côté : on ne répète pas pour chaque enfant
        const sides = bad.map(b => b[0]).join('');
        let dup = false; for (let e = it.el.parentElement; e && e !== W; e = e.parentElement) { const s = gluedEls.get(e); if (s && [...sides].every(x => s.includes(x))) { dup = true; break; } }
        gluedEls.set(it.el, sides); if (dup) continue;
        add('bord|' + pathOf(it.el.parentElement) + '|' + describe(it.el) + '|' + sides, {type: 'bord', kind: it.kind, label: it.label, item: describe(it.el), box: pathOf(it.el.parentElement), bad: bad.join(', '), where: hb ? 'en-tête/barre' : band ? 'bandeau ' + describe(band) : 'corps'});
    }
    if (opts.pass === 'bottom') return out;
    // un champ où l'on ne peut pas écrire : moins de 40 px de large (sur téléphone, une autre colonne de la ligne a pris la place) ;
    // le nombre à côté d'un curseur : 30 px, deux ou trois chiffres
    for (const el of W.querySelectorAll('input:not([type=checkbox], [type=radio], [type=color], [type=range], [type=hidden], [type=file], [type=button], [type=submit], [type=image]), select, textarea')) {
        if (!visible(el) || el.closest(SKIP) || cs(el).opacity === '0') continue;
        const large = el.getBoundingClientRect().width;
        if (large > 0 && large < (el.matches('.ui-range .ui-num-input') ? 30 : 40)) add('etroit|' + pathOf(el.parentElement) + '|' + describe(el), {type: 'étroit', kind: 'champ', label: (el.getAttribute('aria-label') || el.placeholder || el.name || '').slice(0, 40), item: describe(el), box: pathOf(el.parentElement), bad: `${Math.round(large)} px de large`});
    }
    // le double padding : plus de 44 px des deux côtés, partout, sans que ce soit centré exprès
    const body = measured.filter(m => !m.hb && m.g.l >= 0 && m.g.r >= 0);
    if (body.length && iw > 320) {
        // ce qui se voit à gauche du texte compte aussi : la case à cocher de son libellé, l'icône d'une ligne « Rien ici »
        const icones = [...W.querySelectorAll('.empty-line-ico, .empty-state-ico')].filter(visible).map(e => e.getBoundingClientRect().left - inner.left);
        const minL = Math.min(...body.map(m => m.g.l), ...[...cases, ...icones].filter(x => x >= 0)), minR = Math.min(...body.map(m => m.g.r));
        const narrow = body.filter(m => m.it.r.right - m.it.r.left < iw * 0.7);
        const centred = narrow.length > 0 && narrow.every(m => Math.abs(m.g.l - m.g.r) < 8 || /center/.test(cs(m.it.el.parentElement || m.it.el).textAlign) || /center/.test(cs(m.it.el.parentElement || m.it.el).justifyContent) || /center/.test(cs(m.it.el.parentElement || m.it.el).alignItems));
        if (minL > DOUBLE && minR > DOUBLE && !centred) add('double', {type: 'double', kind: 'marges', label: `${Math.round(minL)} px à gauche, ${Math.round(minR)} px à droite`, item: '', box: '', bad: 'double padding'});
    }
    // deux boutons, deux blocs voisins : 4 px au moins (sauf un groupe voulu d'un seul tenant)
    const GROUP = '.segmented, [role=tablist], [role=group], [role=radiogroup], .btn-group, .button-group, .ui-seg, [class*="seg"], [class*="tabs"], [class*="pills"], [class*="toolbar"], [class*="-tb"], .ui-ph-actions, .ed-save, [class*="split"]';
    const boxy = el => !/^(KBD|CODE|MARK|ABBR|SUP|SUB|SPAN|B|I|EM|STRONG|SMALL)$/.test(el.tagName) && cs(el).display !== 'inline' && (el.matches('button, a.button, [role=button], [role=tab], select, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea') || (!/^(A|LABEL|LI|TR|TD)$/.test(el.tagName) && isFrame(el)));
    for (const el of W.querySelectorAll('*')) {
        const p = el.parentElement; if (!p || !boxy(el) || !visible(el) || el.closest(SKIP) || posOut(el)) continue;
        if (p.matches(GROUP) || p.closest('[role=tablist], .segmented, [role=menu], table, .ui-menu')) continue;
        const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
        for (let n = el.nextElementSibling; n; n = n.nextElementSibling) {
            if (!visible(n) || posOut(n)) continue; const q = n.getBoundingClientRect(); if (q.width < 1 || q.height < 1) continue;
            if (!boxy(n)) break;
            const sameRow = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 4, sameCol = Math.min(r.right, q.right) - Math.max(r.left, q.left) > 4;
            const gap = sameRow ? Math.max(q.left - r.right, r.left - q.right) : sameCol ? Math.max(q.top - r.bottom, r.top - q.bottom) : 99;
            const btns = el.matches('button, a.button, [role=button]') && n.matches('button, a.button, [role=button]');
            // une liste de rangées d'un seul tenant (traits partagés) : voulu ; des boutons, eux, ne se touchent jamais
            if (gap < NEIGH - 0.5 && gap > (btns ? -3 : 0.5)) add('voisins|' + pathOf(el) + '|' + describe(n), {type: 'voisins', kind: btns ? 'boutons' : 'blocs', label: `${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20)} | ${(n.textContent || n.getAttribute('aria-label') || '').trim().slice(0, 20)}`, item: describe(el), box: pathOf(p), bad: `${Math.round(gap * 10) / 10}px entre eux`});
            break;
        }
    }
    // un champ collé à son libellé
    for (const f of W.querySelectorAll('input:not([type=hidden]), select, textarea')) {
        if (!visible(f) || f.closest(SKIP) || posOut(f)) continue;
        const lab = f.closest('label') || (f.id && W.querySelector(`label[for="${CSS.escape(f.id)}"]`)); if (!lab) continue;
        const fr = (f.matches('[type=checkbox],[type=radio]') && cs(f).appearance === 'none' && f.getBoundingClientRect().width < 2) ? null : f.getBoundingClientRect(); if (!fr || fr.width < 2) continue;
        const tw2 = document.createTreeWalker(lab, NodeFilter.SHOW_TEXT); let best = null, side = '';
        for (let n = tw2.nextNode(); n; n = tw2.nextNode()) {
            if (!n.nodeValue.trim() || (n.parentElement && (n.parentElement.closest('select, textarea, button, [hidden], .sr-only, option') || !visible(n.parentElement)))) continue;
            // un texte qui fait partie du champ lui-même (l'unité « px » à côté du nombre, l'aide sous le champ dans la même boîte) : pas le libellé
            let own = false; for (let e = n.parentElement; e && e !== lab; e = e.parentElement) if (e.contains(f)) { own = true; break; } if (own) continue;
            const rg = document.createRange(); rg.selectNodeContents(n); for (const t of rg.getClientRects()) {
                if (t.width < 1) continue;
                const sameRow = Math.min(t.bottom, fr.bottom) - Math.max(t.top, fr.top) > 2, sameCol = Math.min(t.right, fr.right) - Math.max(t.left, fr.left) > 2;
                const gap = sameRow ? Math.max(fr.left - t.right, t.left - fr.right) : sameCol ? Math.max(fr.top - t.bottom, t.top - fr.bottom) : 99;
                if (best === null || gap < best) { best = gap; side = sameRow ? 'à côté' : 'dessous'; }
            }
        }
        if (best !== null && best < LABEL - 0.5 && best > -2) add('libelle|' + pathOf(f), {type: 'libellé', kind: 'champ', label: (lab.textContent || '').trim().slice(0, 30), item: describe(f), box: pathOf(lab), bad: `${Math.round(best * 10) / 10}px du libellé (${side})`});
    }
    return out;
}

/* ═════════ Dans la page : trouver les fenêtres ouvertes, les fermer ═════════ */
const INIT = () => {
    const hook = n => { const o = HTMLDialogElement.prototype[n]; HTMLDialogElement.prototype[n] = function (...a) { try { this.__g3stack = new Error().stack; this.__g3n = (window.__g3n = (window.__g3n || 0) + 1); } catch (_) {} return o.apply(this, a); }; };
    hook('showModal'); hook('show');
    window.print = () => {}; window.open = () => null;
    try { localStorage.setItem('genealogie-premier-vu', '1'); } catch (_) {}
};
/* les fenêtres ouvertes : marquées data-g3-win (un numéro) ; renvoie leur description */
function openWindows() {
    const vis = el => (!el.checkVisibility || el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) && el.getBoundingClientRect().width >= 140 && el.getBoundingClientRect().height >= 50;
    const list = [...document.querySelectorAll('dialog[open]')].filter(vis);
    for (const el of document.querySelectorAll('[role=dialog], [aria-modal="true"]')) if (!el.closest('dialog') && !el.closest('#workspace') && vis(el) && !list.some(d => d.contains(el) || el.contains(d))) list.push(el);
    window.__g3k = window.__g3k || 0;
    return list.map(el => {
        if (!el.dataset.g3Win) el.dataset.g3Win = String(++window.__g3k);
        const cls = (typeof el.className === 'string' ? el.className : '').split(/\s+/).filter(c => c && !/^(modal|small-modal|modal-[smlx]+|h-modal|is-\w+|open|wide)$/.test(c)).sort().join('.');
        const h = el.querySelector('.modal-head h2, .modal-head h1, .modal-head h3, h2, h1, h3, [class*="title"]');
        const title = ((h && h.textContent) || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').replace(/\d+/g, '#').trim().slice(0, 50);
        const frames = String(el.__g3stack || '').split('\n').map(l => l.match(/\/((?:assets\/js\/)?[\w.-]+\.(?:js|php))(?:\?[^:]*)?:(\d+):\d+/)).filter(Boolean).map(m => [m[1].startsWith('assets/') ? m[1] : (/\.php$/.test(m[1]) ? m[1] : 'assets/js/' + m[1]), +m[2]]);
        return {k: el.dataset.g3Win, sig: (el.tagName === 'DIALOG' ? '' : el.tagName.toLowerCase() + ':') + (el.id ? '#' + el.id + ' ' : '') + cls + ' | ' + title, title, cls, id: el.id || '', frames};
    });
}
function closeWindows() {
    for (const d of document.querySelectorAll('dialog[open]')) { try { d.close(); } catch (_) {} }
    for (const el of document.querySelectorAll('[data-g3-win]')) {
        if (el.tagName === 'DIALOG') continue;
        const x = el.querySelector('[data-close], [data-x], .icon-button[aria-label*="Fermer"], button[aria-label*="Fermer"], button[title*="Fermer"]');
        if (x) { try { x.click(); } catch (_) {} }
        if (el.isConnected && el.getBoundingClientRect().width > 0) { if (el.closest('#workspace')) el.hidden = true; else el.remove(); }
    }
    document.querySelectorAll('.modal-backdrop, .ui-menu, [role=menu]:not(#workspace [role=menu]), .ui-colorbox').forEach(m => m.remove());
    document.querySelectorAll('details[open].ui-ph-more').forEach(d => d.removeAttribute('open'));
}

module.exports = {detect3, census};

/* ═════════ Le test ═════════ */
if (require.main === module) (async () => {
    const T0 = Date.now(); const sec = () => Math.round((Date.now() - T0) / 1000) + ' s';
    const PW = (() => { try { return require('playwright'); } catch (_) { return require('/opt/node22/lib/node_modules/playwright'); } })();
    const FAST = !!process.env.GLUE3_FAST, ONLY = process.env.GLUE3_ONLY || '', WORKERS = +process.env.GLUE3_WORKERS || 4;
    const SHOTS = process.env.GLUE3_SHOTS || '';
    if (SHOTS) fs.mkdirSync(SHOTS, {recursive: true});
    const avantFile = SHOTS && path.join(SHOTS, 'fautes-avant.json');
    const avant = avantFile && fs.existsSync(avantFile) ? JSON.parse(fs.readFileSync(avantFile, 'utf8')) : null;
    let fails = 0;
    const t = (name, ok, detail = '') => { if (ok) console.log('✓ ' + name); else { fails++; console.log('✗ ' + name + (detail ? '\n  ' + detail.split('\n').slice(0, 400).join('\n  ') : '')); } };
    const sites = census();
    const S = await start(); const {base, ID} = S; let browser = S.browser;
    const closedErr = e => /has been closed|Target closed|browser has disconnected|ERR_CONNECTION_REFUSED|ECONNREFUSED|Failed to fetch|crashed|Execution context was destroyed|navigat|Timeout \d+ms exceeded/i.test(String(e && e.message || e));
    const page = async (width) => {
        for (let k = 0; ; k++) {
            try {
                await S.revive(); if (!browser.isConnected()) browser = await PW.chromium.launch();
                const ctx = await browser.newContext({viewport: {width, height: 900}});
                await ctx.addInitScript(INIT);
                await ctx.addInitScript(`(() => { if (window.__glueTrack) return; window.__glueTrack = 1; window.__glueFetches = 0; const f = window.fetch; window.fetch = function (...a) { window.__glueFetches++; return f.apply(this, a).finally(() => { window.__glueFetches--; }); }; })();`);
                await ctx.route(u => !u.toString().startsWith(base), rt => rt.abort());
                const p = await ctx.newPage(); p.setDefaultTimeout(20000);
                p.on('dialog', d => d.dismiss().catch(() => {})); p.on('download', d => d.cancel().catch(() => {}));
                ctx.on('page', pp => { if (pp !== p) pp.close().catch(() => {}); });
                await p.goto(base + '#dashboard', {timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.defaultMaintenanceTabs, null, {timeout: 60000});
                await settle(p, 6000); p.width = width; return p;
            } catch (e) {
                if (k >= 10) throw e; await new Promise(r => setTimeout(r, 1000 + 500 * k));
                // le navigateur fermé par un autre essai (ou qui ne répond plus) : on en relance un
                if (!browser.isConnected() || k === 3) browser = await PW.chromium.launch();
                await S.revive(true);
            }
        }
    };
    const quiet = p => settle(p, 3000).catch(() => {});
    const waitWin = async (p, before, ms) => {
        const t1 = Date.now();
        while (Date.now() - t1 < ms) {
            const w = await p.evaluate(openWindows); const nw = w.filter(x => !before.has(x.k));
            if (nw.length) return nw;
            await new Promise(r => setTimeout(r, 60));
        }
        return [];
    };
    const scanWin = async (p, k) => {
        const sel = `[data-g3-win="${k}"]`;
        const top = s => p.evaluate(sel => { const W = document.querySelector(sel); if (!W) return; for (const e of [W, ...W.querySelectorAll('*')]) if (e.scrollTop) e.scrollTop = 0; }, s);
        await top(sel);
        const a = await p.evaluate(detect3, {win: sel, pass: 'top'});
        if (a.err) return null; if (a.full) return {full: true};
        await p.evaluate(sel => { const W = document.querySelector(sel); if (!W) return; for (const e of [W, ...W.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) e.scrollTop = e.scrollHeight; }, sel);
        const b = await p.evaluate(detect3, {win: sel, pass: 'bottom'});
        await top(sel);
        return [...a, ...(Array.isArray(b) ? b : [])];
    };
    const fmt = f => `${f.type === 'bord' ? 'collé au bord' : f.type === 'voisins' ? `${f.kind} collés` : f.type === 'libellé' ? 'champ collé à son libellé' : f.type === 'étroit' ? 'champ trop étroit pour écrire' : 'double padding'} ${f.bad} — ${f.kind} « ${f.label} » (${f.item})${f.box ? ' dans ' + f.box : ''}${f.where && f.where !== 'corps' ? ' [' + f.where + ']' : ''}`;
    const slug = s => s.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'fenetre';

    /* ── les fenêtres trouvées : signature → {recette, fautes par largeur} ; rattachées à leur création recensée ── */
    const found = new Map(); const tried = []; const covered = new Set(); const full = new Set();
    const siteKey = s => s.file + ':' + s.line;
    const bySite = new Map(); for (const s of sites) { if (!bySite.has(s.file)) bySite.set(s.file, []); bySite.get(s.file).push(s); }
    const attribute = w => {
        const hit = [];
        w.frames.forEach(([f, line], i) => {
            const list = bySite.get(f); if (!list) return;
            let best = null;
            for (const s of list) { const d = line - s.line; if (Math.abs(d) <= 3 || (i === 0 && d >= 0 && d <= 120)) { if (!best || Math.abs(d) < Math.abs(line - best.line)) best = s; } }
            if (best) hit.push(siteKey(best));
        });
        if (w.id) for (const s of sites) if (s.id === w.id) hit.push(siteKey(s));
        if (w.cls) for (const s of sites) if (s.cls && s.cls.split(/\s+/).filter(c => !/^(modal|small-modal|h-modal|modal-[smlx]+)$/.test(c)).sort().join('.') === w.cls) hit.push(siteKey(s));
        return [...new Set(hit)];
    };
    const record = async (p, w, recipe) => {
        const att = attribute(w); for (const h of att) covered.add(h);
        let f = found.get(w.sig);
        if (f && f.res[p.width] !== undefined && f.res[p.width] !== null) return f;
        if (!f) { f = {sig: w.sig, recipe, res: {}, sites: att}; found.set(w.sig, f); }
        await quiet(p);
        // une application plein écran à 1440 px (éditeur, visionneuse) : à 390 px aussi
        if (full.has(w.sig)) { f.res[p.width] = []; return f; }
        const res = await scanWin(p, w.k).catch(() => null); if (!res) return f;
        if (res.full) { full.add(w.sig); f.res[p.width] = []; return f; }
        f.res[p.width] = res.map(fmt);
        const want = SHOTS && (avant ? avant.includes(w.sig) : res.length > 0);
        if (want) await (await p.$(`[data-g3-win="${w.k}"]`))?.screenshot({path: path.join(SHOTS, `${avant ? 'apres' : 'avant'}-${p.width}-${slug(w.sig)}.png`)}).catch(() => {});
        return f;
    };
    const closeAll = async p => { await p.keyboard.press('Escape').catch(() => {}); await p.evaluate(closeWindows).catch(() => {}); };
    const winKeys = async p => new Set((await p.evaluate(openWindows)).map(x => x.k));

    /* ── a. les fonctions exposées qui ouvrent quelque chose ── */
    const fnList = p => p.evaluate(() => {
        const out = []; const seen = new Set();
        const BAD = /delete|remove|reset|clear|purge|wipe|lock|verrou|logout|sync|publish|restore|install|upload|download|print|share|send|merge|fusion|close|hide|bind|render|html|Html|toggle|apply|^set[A-Z]|save|start|stop|play|tour|visite|reload|refresh/;
        const walk = (o, pre, depth) => {
            if (!o || depth > 2 || seen.has(o)) return; seen.add(o);
            for (const k of Object.keys(o)) {
                let v; try { v = o[k]; } catch (_) { continue; }
                if (typeof v === 'function') { if (/^(open|show|edit|pick|choose|ask)|Dialog|Settings|Reglages|Editor$|Picker$|About$/.test(k) && !BAD.test(k)) out.push(pre + k); }
                else if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Node) && depth < 2) walk(v, pre + k + '.', depth + 1);
            }
        };
        walk(window.LCNDA_EXT, 'LCNDA_EXT.', 0); walk(window.LCNDA_APP, 'LCNDA_APP.', 1); walk(window.LCNDA_UI, 'LCNDA_UI.', 1);
        return out;
    });
    const callFn = (p, fn, args) => p.evaluate(([fn, args]) => {
        let o = window, owner = window; for (const k of fn.split('.')) { owner = o; o = o?.[k]; }
        if (typeof o !== 'function') return 'pas une fonction';
        try { const r = o.apply(owner, args); if (r && typeof r.catch === 'function') r.catch(() => {}); return ''; } catch (e) { return String(e && e.message || e).slice(0, 120); }
    }, [fn, args]);

    /* ── b. les écrans où chercher des boutons ── */
    const gotoCtx = async (p, c) => {
        await closeAll(p);
        await p.evaluate(async ([c, ID]) => {
            const A = window.LCNDA_APP;
            const wait = pr => Promise.race([pr, new Promise(r => setTimeout(r, 4000))]);
            if (c.t === 'module') await wait(A.setModule(c.m));
            else if (c.t === 'reglages') { A.state.maintenanceTab = c.m; await wait(A.setModule('maintenance')); }
            else if (c.t === 'liste') { A.state.listType = c.m; await wait(A.setModule('listes')); }
            else if (c.t === 'fiche') await wait(A.openPersonById(ID.jean));
        }, [c, ID]);
        await quiet(p);
    };
    const ctxState = p => p.evaluate(() => { const s = window.LCNDA_APP.state; return [s.module, s.maintenanceTab, s.listType, s.currentPerson?.person?.id].join('/'); });
    const DANGER = /supprim|effac|vider|réinitialis|remettre|reset|retir|enlever|oubli|déconnect|quitter|verrou|🔒|fusionn|restaur|remplac|écraser|imprim|🖨|télécharg|envoyer|publier|synchron|mettre à jour|installer|désinstall|fermer|^×$|^✕$|plein écran|⛶|sauvegard|enregistr|valider|appliquer|démarrer|lancer|jouer|▶|annuler|↶|↷|rétabl|déplacer|⇅|copier|coller|tout cocher|stop|arrêter|actualiser|recharger|↻|⟳|mode simple|diaporama|visite guidée|^tour|calculer|vérifier tout|tout vérifier|tout télécharger/i;
    const OPENY = /…|\.\.\.|⚙|réglage|personnalis|ajouter|nouve|modifier|choisir|import|export|aide|\?|organis|＋|^\+|à propos|voir|détail|options|filtr|colonnes|paramètr|⋯|ouvrir|éditer|créer|comparer|chercher|📝|✏|🎨|📤|📥|ℹ|💡/i;
    const BTNSEL = '#workspace button, #workspace a.button, #workspace [role=button], #workspace summary';
    const markButtons = p => p.evaluate(([DANGER, OPENY, SEL]) => {
        const D = new RegExp(DANGER, 'i'), O = new RegExp(OPENY, 'i');
        const all = [...document.querySelectorAll(SEL)].filter(b => !b.disabled && b.getBoundingClientRect().width > 0 && (!b.checkVisibility || b.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})));
        const counts = new Map(); const out = [];
        for (const b of all) {
            const txt = (b.textContent || b.title || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
            const full = txt + ' ' + (b.title || '') + ' ' + (b.getAttribute('aria-label') || '');
            const i = counts.get(txt) || 0; counts.set(txt, i + 1);
            if (!txt || D.test(full) || b.closest('.ui-filters, [role=tablist], .segmented, .ui-seg, nav, .side-menu, table, .ui-listbar-view, .leaflet-container, .maplibregl-map') || b.matches('[aria-pressed], [role=tab], [aria-selected], [type=submit]')) continue;
            if (b.tagName === 'A' && /^(https?:|mailto:)/.test(b.getAttribute('href') || '')) continue;
            out.push({txt, i, tier: O.test(full) ? 1 : 2});
        }
        return out;
    }, [DANGER.source, OPENY.source, BTNSEL]);
    const clickBtn = (p, b) => p.evaluate(([sel, txt, i]) => { const x = [...document.querySelectorAll(sel)].filter(y => (y.textContent || y.title || y.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60) === txt)[i]; if (!x) return false; try { x.click(); } catch (_) {} return true; }, [BTNSEL, b.txt, b.i]);
    const runRecipe = async (p, r) => {
        if (r.type === 'fn') return callFn(p, r.fn, r.args);
        if (r.type === 'brut') return p.evaluate(id => { const d = document.getElementById(id); try { d.showModal(); } catch (_) { d.setAttribute('open', ''); } }, r.id);
        if (r.type === 'clic') { await gotoCtx(p, r.ctx); const k = await winKeys(p); await clickBtn(p, r); return k; }
    };

    /* ── une équipe de pages qui se partagent le travail ── */
    const pool = async (width, tasks, fn) => {
        let next = 0;
        await Promise.all(Array.from({length: Math.min(WORKERS, tasks.length)}, async () => {
            let p = await page(width), n = 0;
            while (next < tasks.length) {
                const task = tasks[next++];
                for (let k = 0; k < 3; k++) {
                    try { await fn(p, task); break; }
                    catch (e) { if (!closedErr(e)) { console.log(`  ! ${JSON.stringify(task).slice(0, 80)} : ${String(e.message).split('\n')[0]}`); break; } await p.context().close().catch(() => {}); p = await page(width); }
                }
                // un écran resté de travers (une boîte restée ouverte, un autre onglet) : on repart propre de temps en temps
                if (++n % 40 === 0) { await p.context().close().catch(() => {}); p = await page(width); }
            }
            await p.context().close().catch(() => {});
        }));
    };

    const report = {fenetres: [], pleinEcran: [], panneaux: [], nonOuvertes: [], essais: []};
    try {
        /* ═══ les témoins ═══ */
        {
            const p = await page(1440);
            const r = await p.evaluate(src => {
                const d = document.createElement('dialog'); d.className = 'modal'; d.id = 'g3-temoin';
                d.innerHTML = '<form method="dialog"><div class="modal-head"><h2>Témoin</h2></div><div class="grille" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:0"><button type="button">Un</button><button type="button">Deux</button><button type="button">Trois</button></div><div style="padding:12px 20px"><label style="display:block">Nom<input style="display:block;margin:0"></label></div><div class="modal-actions"><button type="button" class="button">OK</button><button type="button" class="button" style="margin-left:-8px">Non</button></div></form>';
                document.body.append(d); d.showModal();
                const a = (0, eval)('(' + src + ')')({win: '#g3-temoin', pass: 'top'}); d.close(); d.remove(); return a;
            }, detect3.toString());
            t('le détecteur voit le contenu collé au bord d’une fenêtre sans .modal-body, le champ collé à son libellé et deux boutons collés (témoin)',
                r.some(f => f.type === 'bord' && /^l /.test(f.bad) && f.label === 'Un') && r.some(f => f.type === 'libellé') && r.some(f => f.type === 'voisins'), JSON.stringify(r, null, 1));
            const ok = await p.evaluate(src => {
                const d = document.createElement('dialog'); d.className = 'modal'; d.id = 'g3-temoin2';
                d.innerHTML = '<form method="dialog"><div class="modal-head"><h2>Témoin</h2></div><div class="modal-body"><p>Un texte</p><div class="form-grid"><label>Nom<input></label></div></div><div class="modal-actions"><button type="button" class="button">OK</button></div></form>';
                document.body.append(d); d.showModal();
                const a = (0, eval)('(' + src + ')')({win: '#g3-temoin2', pass: 'top'}); d.close(); d.remove(); return a;
            }, detect3.toString());
            t('le détecteur ne voit rien dans une fenêtre bien faite (témoin)', !ok.length, JSON.stringify(ok, null, 1));
            const dbl = await p.evaluate(src => {
                const d = document.createElement('dialog'); d.className = 'modal'; d.id = 'g3-temoin3';
                d.innerHTML = '<form method="dialog"><div class="modal-head"><h2>Témoin</h2></div><div class="modal-body"><div style="padding:16px 30px"><div><p>Un texte assez long pour remplir la ligne, assez long pour remplir la ligne, assez long pour remplir la ligne.</p><input style="width:100%"></div></div></div></form>';
                document.body.append(d); d.showModal();
                const a = (0, eval)('(' + src + ')')({win: '#g3-temoin3', pass: 'top'}); d.close(); d.remove(); return a;
            }, detect3.toString());
            t('le détecteur voit un double padding (témoin : un corps dans un corps, 50 px de chaque côté)', dbl.some(f => f.type === 'double'), JSON.stringify(dbl, null, 1));
            await p.context().close().catch(() => {});
        }

        if (ONLY !== 'panneaux') {
            /* ═══ 1440 px : la découverte (ou, avec GLUE3_REPLAY=<rapport>, les fenêtres d'un rapport précédent rejouées) ═══ */
            const REPLAY = process.env.GLUE3_REPLAY ? JSON.parse(fs.readFileSync(process.env.GLUE3_REPLAY, 'utf8')) : null;
            let ctxs = [];
            if (REPLAY) {
                const want = process.env.GLUE3_SIGS ? new RegExp(process.env.GLUE3_SIGS) : null;
                for (const f of REPLAY.fenetres) if (want ? want.test(f.sig) : ((f['1440'] || []).length || (f['390'] || []).length)) found.set(f.sig, {sig: f.sig, recipe: f.recette, res: {}, sites: f.sites || []});
            } else {
                const p0 = await page(1440);
                const fns = (await fnList(p0)).slice(0, +process.env.GLUE3_MAXFN || Infinity);
                const meta = await p0.evaluate(() => ({mods: [...new Set([...document.querySelectorAll('[data-module]')].map(b => b.dataset.module))], tabs: window.LCNDA_APP.defaultMaintenanceTabs.map(t => t[0]), lists: (window.LCNDA_APP.defaultListTypes || []).map(t => t[0])}));
                await p0.context().close().catch(() => {});
                await pool(1440, fns, async (p, fn) => {
                    for (const args of [[], [ID.jean]]) {
                        const before = await winKeys(p);
                        const err = await callFn(p, fn, args);
                        const nw = await waitWin(p, before, args.length ? 500 : 800);
                        for (const w of nw) await record(p, w, {type: 'fn', fn, args});
                        tried.push({fn, args: args.length, err, opened: nw.length});
                        await closeAll(p);
                        if (nw.length || /pas une fonction/.test(err)) break;
                    }
                });
                console.log(`  (fonctions essayées : ${fns.length}, fenêtres différentes : ${found.size}, ${sec()})`);
                ctxs = [{t: 'fiche'}, ...meta.mods.map(m => ({t: 'module', m})), ...meta.tabs.map(m => ({t: 'reglages', m})), ...meta.lists.map(m => ({t: 'liste', m}))];
                if (process.env.GLUE3_MAXCTX) ctxs = ctxs.slice(0, +process.env.GLUE3_MAXCTX);
                const clickedTxt = new Map();
                await pool(1440, ctxs, async (p, c) => {
                    const budget = FAST ? 6 : c.t === 'reglages' || c.t === 'liste' ? 12 : 30;
                    await gotoCtx(p, c);
                    const st0 = await ctxState(p);
                    let btns = await markButtons(p);
                    btns = btns.filter(b => (clickedTxt.get(b.txt) || 0) < (b.tier === 1 ? 3 : 1)).sort((a, b) => a.tier - b.tier).slice(0, budget);
                    for (const b of btns) {
                        clickedTxt.set(b.txt, (clickedTxt.get(b.txt) || 0) + 1);
                        const before = await winKeys(p);
                        if (!(await clickBtn(p, b))) continue;
                        const nw = await waitWin(p, before, 700);
                        for (const w of nw) await record(p, w, {type: 'clic', ctx: c, txt: b.txt, i: b.i});
                        await closeAll(p);
                        if ((await ctxState(p)) !== st0) await gotoCtx(p, c);
                    }
                });
                console.log(`  (écrans parcourus : ${ctxs.length}, fenêtres différentes : ${found.size}, ${sec()})`);
                // les fenêtres écrites dans index.php, jamais vues : ouvertes telles quelles
                const ids = sites.filter(s => s.file === 'index.php' && s.id && !covered.has(siteKey(s))).map(s => s.id);
                await pool(1440, ids.length ? [ids] : [], async (p, list) => {
                    for (const id of list) {
                        const before = await winKeys(p);
                        await runRecipe(p, {type: 'brut', id});
                        const nw = await waitWin(p, before, 300);
                        for (const w of nw) await record(p, w, {type: 'brut', id});
                        await closeAll(p);
                    }
                });

            }
            /* ═══ 390 px : les mêmes fenêtres, rouvertes par leur recette ═══ */
            for (const width of REPLAY ? [1440, 390] : [390]) await pool(width, [...found.values()].filter(f => !f.res[width]), async (p, f) => {
                await closeAll(p);
                const before = f.recipe.type === 'clic' ? null : await winKeys(p);
                const k = await runRecipe(p, f.recipe);
                const nw = await waitWin(p, before || k || new Set(), 1500);
                const w = nw.find(x => x.sig === f.sig) || nw[0];
                if (w) await record(p, {...w, sig: f.sig}, f.recipe); else f.res[width] = null;
                await closeAll(p);
            });
            console.log(`  (rouvertes à 390 px : ${[...found.values()].filter(f => f.res[390]).length}, ${sec()})`);

            /* ── le bilan des fenêtres ── */
            const nWin = found.size;
            const bad = [...found.values()].filter(f => (f.res[1440] || []).length || (f.res[390] || []).length);
            for (const f of found.values()) report.fenetres.push({sig: f.sig, recette: f.recipe, sites: f.sites, '1440': f.res[1440], '390': f.res[390]});
            report.pleinEcran = [...full];
            const cov = sites.filter(s => covered.has(siteKey(s)));
            for (const s of sites) {
                if (covered.has(siteKey(s))) continue;
                const src = fs.readFileSync(path.join(root, s.file), 'utf8').split('\n');
                // la fonction qui l'entoure (le plus proche « function nom » ou « nom = (…) => » au-dessus)
                let fname = '';
                for (let i = s.line - 1; i >= Math.max(0, s.line - 400) && !fname; i--) { const m = src[i].match(/(?:async\s+)?function\s+([\w$]+)\s*\(|(?:const|let)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*=>/); if (m) fname = m[1] || m[2]; }
                const exposed = tried.filter(tr => fname && tr.fn.split('.').pop() === fname);
                const reason = s.file === 'index.php' ? 'fenêtre de index.php sans identifiant ouvrable tel quel'
                    : exposed.length ? `fonction exposée ${exposed[0].fn} essayée : ${exposed.map(x => x.err).filter(Boolean)[0] || 'rien ne s’est ouvert (il lui faut un contexte : un objet, un choix fait avant)'}`
                    : fname ? `ouverte par ${fname}(), fonction interne non exposée ; aucun bouton visible des ${ctxs.length} écrans parcourus ne l’a ouverte (il faut une donnée ou un état de départ que la base d’essai n’a pas)`
                    : 'ni fonction ni bouton trouvés';
                report.nonOuvertes.push({site: siteKey(s), classe: s.cls, titre: s.title, raison: reason});
            }
            report.essais = tried;
            console.log(`\nFenêtres recensées dans les sources : ${sites.length} ; rattachées à une fenêtre ouverte : ${cov.length} (couverture ${Math.round(cov.length / sites.length * 100)} %)`);
            console.log(`Fenêtres différentes ouvertes : ${nWin} (rouvertes à 390 px : ${[...found.values()].filter(f => f.res[390]).length} ; en plein écran, non mesurées : ${full.size}) ; collées : ${bad.length}`);
            console.log(`Non ouvertes : ${report.nonOuvertes.length} (le détail complet : GLUE3_REPORT=<fichier>)${process.env.GLUE3_LIST ? '' : ' ; les 30 premières (GLUE3_LIST=1 pour toutes)'} :`);
            for (const n of report.nonOuvertes.slice(0, process.env.GLUE3_LIST ? Infinity : 30)) console.log(`  · ${n.site}${n.classe ? ' (' + n.classe + ')' : ''}${n.titre ? ' « ' + n.titre + ' »' : ''} — ${n.raison}`);
            t(`au moins 150 fenêtres différentes ouvertes (${nWin})`, nWin >= 150 || !!process.env.GLUE3_MAXFN || !!process.env.GLUE3_REPLAY);
            const lines = []; for (const f of bad) for (const w of [1440, 390]) for (const l of (f.res[w] || [])) lines.push(`[${f.sig} — ${w} px] ${l}`);
            t(`rien de collé dans les ${nWin} fenêtres, à 1440 et 390 px`, !lines.length, lines.join('\n'));
            if (SHOTS && !avant) fs.writeFileSync(avantFile, JSON.stringify(bad.map(f => f.sig)));
        }

        /* ═══ 4. les panneaux de Réglages et les menus ⋯ ═══ */
        if (ONLY !== 'fenetres') {
            const plines = []; let nPanels = 0, nScreens = 0;
            const p0 = await page(1440); const tabs = await p0.evaluate(() => window.LCNDA_APP.defaultMaintenanceTabs.map(t => t[0])); await p0.context().close().catch(() => {});
            const panelScan = p => p.evaluate(src => {
                const det = (0, eval)('(' + src + ')');
                const ws = document.querySelector('#workspace'); if (!ws) return {n: 0, out: []};
                const wr = ws.getBoundingClientRect(); const out = [];
                // une rangée d'une liste (plusieurs sœurs de la même sorte) : une carte, pas un panneau (test-rien-de-colle-2.js la mesure)
                const repeated = el => { const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : ''; if (!c || !el.parentElement) return false; return [...el.parentElement.children].filter(x => x !== el && x.classList && x.classList.contains(c)).length >= 1 && !el.matches('.maintenance-panel, details, fieldset'); };
                // une enveloppe : son premier enfant (une carte, un tableau encadré) la remplit d'un bord à l'autre ; c'est l'enfant qui est le panneau
                // (un tableau a ses propres règles ; un onglet, une miniature de l'appli non plus ne sont pas des panneaux)
                const wrapper = el => { const r = el.getBoundingClientRect(), k = [...el.children].find(x => x.getBoundingClientRect().height > 0); if (!k) return false; const q = k.getBoundingClientRect(); return Math.abs(q.left - r.left) < 3 && Math.abs(q.right - r.right) < 3 && Math.abs(q.top - r.top) < 3 && (boxed(k) || ['Left', 'Right'].some(K => parseFloat(getComputedStyle(k)[`border${K}Width`]) >= 1)); };
                const boxed = el => { const s = getComputedStyle(el); let n = 0; for (const K of ['Left', 'Right', 'Top', 'Bottom']) if (parseFloat(s[`border${K}Width`]) >= 1 && /solid|dashed|double/.test(s[`border${K}Style`])) n++; return n === 4; };
                const panels = [...ws.querySelectorAll('section, details, article, div, form, fieldset')].filter(el => { const r = el.getBoundingClientRect(); return r.width >= wr.width * 0.6 && r.height >= 60 && boxed(el) && !repeated(el) && (!el.checkVisibility || el.checkVisibility({checkVisibilityCSS: true})) && !el.closest('dialog, .leaflet-container, .maplibregl-map, table, [contenteditable], [aria-hidden="true"], .lcf-mini') && !el.matches('.data-table-wrap, [role=tablist], .ui-tabs, .order-row') && !wrapper(el); });
                let i = 0;
                for (const el of panels) {
                    el.dataset.g3Panel = String(++i);
                    const a = det({win: `[data-g3-panel="${i}"]`, pass: 'top', side: 12, vert: 8, panel: true});
                    const name = ((el.querySelector('summary, h2, h3, h4, legend, strong, b') || el).textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
                    for (const f of (Array.isArray(a) ? a : [])) out.push({panel: name, cls: (typeof el.className === 'string' ? el.className : '').split(/\s+/).slice(0, 2).join('.'), f});
                    delete el.dataset.g3Panel;
                }
                return {n: panels.length, out};
            }, detect3.toString());
            for (const w of [1440, 390]) {
                await pool(w, tabs, async (p, tab) => {
                    await gotoCtx(p, {t: 'reglages', m: tab});
                    const res = await panelScan(p); nPanels += res.n; nScreens++;
                    for (const r of res.out) plines.push(`[Réglages → ${tab} — ${w} px] panneau « ${r.panel} » (${r.cls}) : ${fmt(r.f)}`);
                    // le menu ⋯ de la section
                    const more = await p.$('#workspace details.ui-ph-more > summary');
                    if (more && await more.isVisible()) {
                        await more.click({timeout: 3000}).catch(() => {});
                        const m = await p.evaluate(src => { const det = (0, eval)('(' + src + ')'); const menu = document.querySelector('#workspace details.ui-ph-more[open] .ui-ph-menu'); if (!menu || menu.getBoundingClientRect().width < 20) return null; menu.dataset.g3Panel = 'menu'; const a = det({win: '[data-g3-panel="menu"]', pass: 'top', side: 12, vert: 4, panel: true}); delete menu.dataset.g3Panel; return a; }, detect3.toString());
                        if (Array.isArray(m)) { nPanels++; for (const f of m) plines.push(`[Réglages → ${tab} — ${w} px] menu ⋯ : ${fmt(f)}`); }
                        await closeAll(p);
                    }
                });
            }
            report.panneaux = plines;
            console.log(`\nPanneaux de Réglages : ${nScreens} écrans (${tabs.length} sections × 2 largeurs), ${nPanels} panneaux et menus ⋯ mesurés`);
            t(`rien de collé dans les panneaux de Réglages et les menus ⋯ (${nPanels}, à 1440 et 390 px)`, !plines.length, plines.join('\n'));
        }
    } finally {
        if (process.env.GLUE3_REPORT) fs.writeFileSync(process.env.GLUE3_REPORT, JSON.stringify(report, null, 1));
        if (browser !== S.browser) await browser.close().catch(() => {});
        await S.stop();
    }
    console.log(`\n(${sec()})` + (fails ? `\n${fails} échec(s)` : '\nTout est bon.'));
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
