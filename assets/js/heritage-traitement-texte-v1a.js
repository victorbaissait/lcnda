/**
 * 📝 Traitement de texte — outils en plus (v1a), branchés par ext.textDocMenuExtra / ext.textDocCommands et ext.textDocTools.refreshGenerated :
 *  - № Numéros de ligne dans la marge (tous les 1, 5 ou 10 ; repartent à chaque page ou continus) — l’idée de l’atelier de transcription,
 *    ici pour les pages du document (un calque à côté du texte, jamais enregistré dans le texte) ;
 *  - ↪ Renvois « voir page X / note Y / Figure Z » vers un titre, une légende ou une note : tenus à jour à chaque mise en page ;
 *  - 🏷 Légendes numérotées (Figure n, Tableau n) et ▤ table des figures / liste des tableaux (avec les pages) ;
 *  - 🧘 Mode concentration : seul le paragraphe en cours est net, les barres se cachent (Échap pour sortir) ;
 *  - 🎯 Objectif de mots du document et du jour (comme le bloc « Objectif de mots » de l’atelier), dans la barre du bas ;
 *  - ✍ Textes automatiques et corrections personnelles : « cad » + espace → « c’est-à-dire » (genealogie-texte-autotexte) ;
 *  - 🔒 Protection : lecture seule, ou formulaire (seuls les champs à remplir changent), mot de passe facultatif ;
 *  - 🎙 Dictée dans le document, seulement sur l’appareil (reconnaissance locale), sinon la dictée du système (aucun service en ligne).
 * Réglages : doc.opts (avec le document) ; genealogie-texte-v1a (objectif du jour) ; genealogie-texte-autotexte (la liste).
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const K = () => ext.textDocKit;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast?.(...a);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const readLs = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const writeLs = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
    const uid = p => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const nf = n => Number(n || 0).toLocaleString('fr-FR');
    const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const KEY_AUTO = 'genealogie-texte-autotexte', KEY_PREF = 'genealogie-texte-v1a';

    /* ── les mots écrits dans le document (dans sa langue) ── */
    const WORDS = {
        fig: {fr: 'Figure', en: 'Figure', es: 'Figura', de: 'Abbildung', it: 'Figura', pt: 'Figura', pl: 'Rysunek', nl: 'Figuur'},
        tab: {fr: 'Tableau', en: 'Table', es: 'Tabla', de: 'Tabelle', it: 'Tabella', pt: 'Tabela', pl: 'Tabela', nl: 'Tabel'},
        page: {fr: 'page', en: 'page', es: 'página', de: 'Seite', it: 'pagina', pt: 'página', pl: 'strona', nl: 'pagina'},
        note: {fr: 'note', en: 'note', es: 'nota', de: 'Anmerkung', it: 'nota', pt: 'nota', pl: 'przypis', nl: 'noot'},
        see: {fr: 'voir', en: 'see', es: 'véase', de: 'siehe', it: 'vedi', pt: 'ver', pl: 'zob.', nl: 'zie'},
        figs: {fr: 'Table des figures', en: 'List of figures', es: 'Índice de figuras', de: 'Abbildungsverzeichnis', it: 'Indice delle figure', pt: 'Índice de figuras', pl: 'Spis rysunków', nl: 'Lijst van figuren'},
        tabs: {fr: 'Liste des tableaux', en: 'List of tables', es: 'Índice de tablas', de: 'Tabellenverzeichnis', it: 'Indice delle tabelle', pt: 'Índice de tabelas', pl: 'Spis tabel', nl: 'Lijst van tabellen'},
        lost: {fr: '⚠ renvoi introuvable', en: '⚠ missing reference', es: '⚠ referencia no encontrada', de: '⚠ Verweis fehlt', it: '⚠ rimando mancante', pt: '⚠ referência em falta', pl: '⚠ brak odsyłacza', nl: '⚠ verwijzing ontbreekt'},
    };
    const W = (ed, k) => { const l = String(ed?.doc?.lang || 'fr').slice(0, 2); return WORDS[k][l] || WORDS[k].fr; };

    /* ── réglages du document (enregistrés avec lui) ── */
    const opts = ed => { const d = ed.doc; if (!d.opts || typeof d.opts !== 'object') d.opts = {}; return d.opts; };
    const cleanOpts = o => {
        o = o && typeof o === 'object' ? o : {}; const out = {};
        const g = Math.round(Number(o.goal) || 0); if (g > 0) out.goal = Math.min(1e7, g);
        if (o.protect === 'read' || o.protect === 'form') { out.protect = o.protect; if (/^[0-9a-f]{64}$/.test(String(o.hash || ''))) out.hash = o.hash; }
        const l = o.lines; if (l && l.on) out.lines = {on: true, every: [1, 2, 5, 10].includes(Number(l.every)) ? Number(l.every) : 5, restart: l.restart === 'doc' ? 'doc' : 'page'};
        return out;
    };
    const locked = ed => { const p = ed?.doc?.opts?.protect; return p === 'read' || p === 'form' ? p : ''; };

    /* ═════════ Les champs tenus à jour : légendes, renvois, tables des figures ═════════ */
    const CAP_SEL = '.wp-field[data-field="cap"]', XREF_SEL = '.wp-field[data-field="xref"]';
    const pageOf = (ed, el) => { const sec = ed.secs.find(s => s.body.contains(el)); if (!sec) return 0; const pitch = (sec.geo?.H || 1100) + (K()?.GAP || 26); return (sec.first || 0) + Math.floor(ed.offTop(el, sec.body) / pitch) + 1; };
    /** le texte de la légende : ce qui suit le numéro, jusqu’au bout du paragraphe */
    const capText = f => { const box = f.closest('figcaption, p, li, h1, h2, h3, h4, h5, h6, td, th') || f.parentElement; if (!box) return ''; const r = document.createRange(); r.setStartAfter(f); r.setEnd(box, box.childNodes.length); return r.toString().replace(/^\s*[:.–—-]\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 200); };
    /** toutes les cibles possibles d’un renvoi : légendes, titres (avec un data-ref), notes */
    function targets(ed, {all = false, withPages = false} = {}) {
        const out = new Map(), n = {fig: 0, tab: 0};
        ed.bodies().forEach(b => {
            b.querySelectorAll(`${CAP_SEL}, h1, h2, h3, h4, h5, h6, sup.wp-fn[data-fn]`).forEach(el => {
                if (el.closest('.wp-gen')) return;
                if (el.matches(CAP_SEL)) { const k = el.dataset.fmt === 'tab' ? 'tab' : 'fig'; n[k]++; const label = `${W(ed, k)} ${n[k]}`; if (el.dataset.ref) out.set(el.dataset.ref, {kind: k, el, label, num: label, text: capText(el), page: withPages ? pageOf(ed, el) : 0}); return; }
                if (el.matches('sup.wp-fn')) { const id = `fn:${el.dataset.fn}`; out.set(id, {kind: 'note', el, label: `${W(ed, 'note')} ${el.textContent.trim()}`, num: `${W(ed, 'note')} ${el.textContent.trim()}`, text: String(el.dataset.note || '').replace(/<[^>]*>/g, '').slice(0, 80), page: withPages ? pageOf(ed, el) : 0}); return; }
                const t = el.textContent.trim(); if (!t) return;
                if (el.dataset.ref || all) out.set(el.dataset.ref || `?h${out.size}`, {kind: 'head', el, label: `« ${t} »`, num: `« ${t} »`, text: t, page: withPages ? pageOf(ed, el) : 0});
            });
        });
        return out;
    }
    const xrefText = (ed, x, t) => {
        if (!t) return W(ed, 'lost');
        const fmt = String(x.dataset.fmt || 'page'), see = fmt.startsWith('v-') ? `${W(ed, 'see')} ` : '', f = fmt.replace(/^v-/, '');
        const pg = `${W(ed, 'page')} ${t.page || '?'}`;
        return see + (f === 'num' ? t.num : f === 'both' ? `${t.num}, ${pg}` : pg);
    };
    function refreshV1a(ed, withPages) {
        if (!ed?.secs?.length) return;
        const T = targets(ed, {withPages});
        let grew = false;
        const set = (el, txt) => { if (el.textContent !== txt) { grew = grew || el.textContent.length !== txt.length; el.textContent = txt; } };
        T.forEach(t => { if (t.kind === 'fig' || t.kind === 'tab') set(t.el, t.label); });
        ed.bodies().forEach(b => b.querySelectorAll(XREF_SEL).forEach(x => { const fmt = String(x.dataset.fmt || 'page').replace(/^v-/, ''); if (!withPages && fmt !== 'num') return; set(x, xrefText(ed, x, T.get(x.dataset.ref))); }));
        ed.bodies().forEach(b => b.querySelectorAll('.wp-gen[data-gen="figs"], .wp-gen[data-gen="tabs"]').forEach(g => {
            const k = g.dataset.gen === 'tabs' ? 'tab' : 'fig', list = [...T.entries()].filter(([, t]) => t.kind === k);
            const html = `<p class="wp-gen-h">${esc(W(ed, k === 'tab' ? 'tabs' : 'figs'))}</p>${list.length ? list.map(([id, t]) => `<div class="wp-gen-l" data-lvl="1" data-wpv-ref="${esc(id)}"><span>${esc(t.label)}${t.text ? ` : ${esc(t.text)}` : ''}</span><i></i><b>${withPages ? t.page : ''}</b></div>`).join('') : `<p class="wp-gen-b">${esc(i18n('(Les légendes numérotées — Insertion → 🏷 Légende numérotée — apparaîtront ici.)'))}</p>`}`;
            if (g._wpv !== html) { grew = grew || (!!g._wpv && g._wpv.length !== html.length); g._wpv = html; g.innerHTML = html; }
        }));
        if (withPages) {
            paintLines(ed); applyLock(ed);
            // un renvoi qui change de longueur peut faire changer la page… qui le fait rechanger : 4 relances de suite au plus
            const since = Date.now() - (ed._wpvRelay || 0); if (!grew || since > 3000) ed._wpvRelayN = 0;
            if (grew && since > 800 && (ed._wpvRelayN || 0) < 4) { ed._wpvRelayN = (ed._wpvRelayN || 0) + 1; ed._wpvRelay = Date.now(); ed.layoutSoon?.(30); }
        }
    }

    /* ═════════ № Numéros de ligne (un calque, jamais dans le texte) ═════════ */
    const LEAF = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, figcaption, pre';
    function lineTops(ed, el, body, z) {
        const br = body.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(el);
        const rects = [...rg.getClientRects()].filter(r => r.height > 2 && r.width > 0).map(r => ({t: (r.top - br.top) / z, b: (r.bottom - br.top) / z})).sort((a, b) => a.t - b.t);
        const lines = [];
        rects.forEach(r => { const last = lines[lines.length - 1]; if (last && r.t < last.b - 2) { last.b = Math.max(last.b, r.b); return; } lines.push({...r}); });
        if (!lines.length && el.offsetHeight) { const t = ed.offTop(el, body); lines.push({t, b: t + el.offsetHeight}); }
        return lines;
    }
    function paintLines(ed) {
        const L = ed.doc?.opts?.lines;
        ed.secs.forEach(s => s.el.querySelectorAll(':scope > .wpv-ln').forEach(x => x.remove()));
        if (!L?.on) return;
        const z = ed.zoom || 1, every = L.every || 5, draft = ed.view === 'draft'; let n = 0, lastPage = -1;
        ed.secs.forEach(sec => {
            const body = sec.body, pitch = (sec.geo?.H || 1100) + (K()?.GAP || 26), gl = parseFloat(body.style.left) || 0, gt = parseFloat(body.style.top) || 0;
            const box = document.createElement('div'); box.className = 'wpv-ln'; box.setAttribute('aria-hidden', 'true'); box.setAttribute('data-i18n-off', '');
            let html = '';
            [...body.querySelectorAll(LEAF)].filter(el => !el.querySelector(LEAF) && !el.closest('.wp-gen, .wp-endnotes, td, th')).forEach(el => {
                lineTops(ed, el, body, z).forEach(l => {
                    const page = (sec.first || 0) + Math.floor(l.t / pitch);
                    if (!draft && L.restart !== 'doc' && page !== lastPage) n = 0;
                    lastPage = page; n++;
                    if (n % every === 0 || every === 1) html += `<span style="top:${(gt + l.t).toFixed(1)}px;height:${Math.max(8, l.b - l.t).toFixed(1)}px;left:${Math.max(0, gl - 40)}px">${n}</span>`;
                });
            });
            box.innerHTML = html; sec.el.appendChild(box);
        });
    }
    function linesDialog(ed) {
        const L = opts(ed).lines || {on: false, every: 5, restart: 'page'};
        ext.openDialog({eyebrow: i18n('AFFICHAGE'), title: i18n('№ Numéros de ligne'), submitLabel: i18n('Appliquer'),
            body: `<div class="wpv-form"><label class="ui-toggle"><input type="checkbox" name="on" ${L.on ? 'checked' : ''}><i></i>${esc(i18n('Montrer les numéros de ligne dans la marge'))}</label>
                <label>${esc(i18n('Un numéro toutes les'))}<select name="every">${[1, 2, 5, 10].map(v => `<option value="${v}"${v === (L.every || 5) ? ' selected' : ''}>${esc(i18n('{n} lignes', {n: String(v)}))}</option>`).join('')}</select></label>
                <label>${esc(i18n('Compter'))}<select name="restart"><option value="page"${L.restart !== 'doc' ? ' selected' : ''}>${esc(i18n('à partir de 1 sur chaque page'))}</option><option value="doc"${L.restart === 'doc' ? ' selected' : ''}>${esc(i18n('sans s’arrêter, d’un bout à l’autre'))}</option></select></label>
                <p class="ui-hint">${esc(i18n('Pratique pour citer un passage (« page 3, ligne 12 ») ou relire à plusieurs. Les numéros restent à l’écran : ils ne changent pas le texte.'))}</p></div>`,
            onSubmit: f => { const before = opts(ed).lines; const now = f.querySelector('[name=on]').checked ? {on: true, every: Number(f.querySelector('[name=every]').value), restart: f.querySelector('[name=restart]').value} : null;
                setOpt(ed, 'lines', now, now ? i18n('№ Numéros de ligne montrés.') : i18n('Numéros de ligne cachés.'), before); return true; }});
    }
    /** un réglage du document changé, avec « ↶ Annuler » */
    function setOpt(ed, k, v, msg, before = opts(ed)[k]) {
        const put = x => { const o = opts(ed); if (x == null) delete o[k]; else o[k] = x; ed.doc.opts = cleanOpts(o); ed.touch?.(); ed.layoutSoon?.(0); ed.paintStatus?.(); };
        put(v); undoToast(msg, {undo: () => put(before), redo: () => put(v)});
    }

    /* ═════════ insérer au curseur (comme les autres outils) ═════════ */
    const insertAt = (ed, html) => { ed.focusBack(); const lr = ed.lastRange; if (lr && lr.startContainer.isConnected && ed.secOf(lr.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(lr); } ed.commit(); ed.insertHtml(html); ed.commit(); ed.layoutSoon(0); };
    const blockAt = ed => { const r = ed.lastRange; if (!r) return null; const n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement; return n?.closest?.('figcaption, p, li, h1, h2, h3, h4, h5, h6') || null; };
    const lockedWarn = ed => { if (!locked(ed)) return false; toast(i18n('🔒 Le document est protégé : Outils → 🔒 Protéger le document… pour l’ôter.'), 'error'); return true; };

    /* ═════════ 🏷 Légendes numérotées ═════════ */
    function captionDialog(ed) {
        if (lockedWarn(ed)) return;
        const fig = ed.picked?.tagName === 'FIGURE' ? ed.picked : null;
        ext.openDialog({eyebrow: i18n('INSERTION'), title: i18n('🏷 Légende numérotée'), submitLabel: i18n('Insérer'),
            body: `<div class="wpv-form"><label>${esc(i18n('Sorte'))}<select name="kind"><option value="fig">${esc(i18n('Figure (image, carte, document)'))}</option><option value="tab">${esc(i18n('Tableau'))}</option></select></label>
                <label>${esc(i18n('Texte de la légende'))}<input type="text" name="text" maxlength="300" placeholder="${esc(i18n('ex. Acte de mariage MAZAUD – LACOMBE, 1872'))}"></label>
                <p class="ui-hint">${esc(fig ? i18n('La légende va sous l’image choisie.') : i18n('La légende s’écrit au curseur. Le numéro se met à jour tout seul si tu ajoutes ou déplaces une légende.'))}</p></div>`,
            onSubmit: f => {
                const k = f.querySelector('[name=kind]').value === 'tab' ? 'tab' : 'fig', text = f.querySelector('[name=text]').value.trim();
                const field = `<span class="wp-field" data-field="cap" data-fmt="${k}" data-ref="${uid('c')}" contenteditable="false">${esc(W(ed, k))} ?</span>`;
                if (fig) { ed.commit(); let c = fig.querySelector('figcaption'); if (!c) { c = document.createElement('figcaption'); c.setAttribute('contenteditable', 'true'); fig.appendChild(c); } c.innerHTML = `${field} : ${esc(text || c.textContent.trim())}`; ed.commit(); ed.layoutSoon(0); return true; }
                const blk = blockAt(ed), empty = blk && !blk.textContent.trim();
                insertAt(ed, `${field}${text ? ` : ${esc(text)}` : ' : '}`);
                if (empty && blk.isConnected && blk.tagName === 'P') { blk.dataset.st = 'caption'; ed.commit(); }
                return true;
            }});
    }
    function figuresList(ed) {
        if (lockedWarn(ed)) return;
        root.LCNDA_UI?.menuAt?.(ed.$?.('.wp-menus') || {x: innerWidth / 2 - 120, y: 160}, [
            {icon: '▤', label: i18n('Table des figures'), run: () => { insertAt(ed, '<div class="wp-gen" data-gen="figs" contenteditable="false"></div>'); refreshV1a(ed, false); }},
            {icon: '▦', label: i18n('Liste des tableaux'), run: () => { insertAt(ed, '<div class="wp-gen" data-gen="tabs" contenteditable="false"></div>'); refreshV1a(ed, false); }}]);
    }

    /* ═════════ ↪ Renvois ═════════ */
    function xrefDialog(ed) {
        if (lockedWarn(ed)) return;
        const T = targets(ed, {all: true, withPages: true}), list = [...T.entries()];
        if (!list.length) return toast(i18n('Rien à quoi renvoyer : ajoute d’abord un titre, une légende numérotée ou une note.'));
        const group = {fig: i18n('Figures'), tab: i18n('Tableaux'), head: i18n('Titres'), note: i18n('Notes')};
        ext.openDialog({eyebrow: i18n('INSERTION'), title: i18n('↪ Renvoi (voir page, note, figure)'), submitLabel: i18n('Insérer'),
            body: `<div class="wpv-form"><label>${esc(i18n('Renvoyer vers'))}<select name="to">${['head', 'fig', 'tab', 'note'].map(g => { const its = list.filter(([, t]) => t.kind === g); return its.length ? `<optgroup label="${esc(group[g])}">${its.map(([id, t]) => `<option value="${esc(id)}">${esc(`${t.label}${t.text && t.kind !== 'head' ? ` – ${t.text.slice(0, 50)}` : ''} (p. ${t.page})`)}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>
                <label>${esc(i18n('Ce qui s’écrit'))}<select name="fmt"><option value="page">${esc(i18n('le numéro de page (page 4)'))}</option><option value="num">${esc(i18n('le numéro ou le titre (note 2, Figure 3)'))}</option><option value="both">${esc(i18n('les deux (Figure 3, page 4)'))}</option></select></label>
                <label class="ui-toggle"><input type="checkbox" name="see" checked><i></i>${esc(i18n('Commencer par « voir »'))}</label>
                <p class="ui-hint">${esc(i18n('Le renvoi se met à jour tout seul quand les pages bougent. S’il affiche « ⚠ renvoi introuvable », sa cible a été supprimée.'))}</p></div>`,
            onSubmit: f => {
                let id = f.querySelector('[name=to]').value; const t = T.get(id); if (!t) return true;
                if (id.startsWith('?')) { id = uid('h'); t.el.dataset.ref = id; }
                const fmt = (f.querySelector('[name=see]').checked ? 'v-' : '') + f.querySelector('[name=fmt]').value;
                const x = document.createElement('span'); x.dataset.fmt = fmt;
                insertAt(ed, `<span class="wp-field" data-field="xref" data-ref="${esc(id)}" data-fmt="${esc(fmt)}" contenteditable="false">${esc(xrefText(ed, x, t))}</span>&nbsp;`);
                return true;
            }});
    }

    /* ═════════ 🧘 Mode concentration ═════════ */
    function focusMode(ed, on = !ed.dlg?.classList.contains('wpv-focus')) {
        const dlg = ed.dlg; if (!dlg) return;
        dlg.classList.toggle('wpv-focus', on);
        let x = dlg.querySelector('[data-wpv-focus-x]'), st = dlg.querySelector('style[data-wpv-focus]');
        if (!on) { x?.remove(); st?.remove(); if (ed._wpvFocusSel) document.removeEventListener('selectionchange', ed._wpvFocusSel); ed._wpvFocusSel = null; ed.layoutSoon?.(0); return; }
        if (!x) { x = document.createElement('button'); x.type = 'button'; x.className = 'wpv-focus-x'; x.dataset.wpvFocusX = ''; x.textContent = i18n('✕ Quitter le mode concentration'); x.addEventListener('click', () => focusMode(ed, false)); dlg.appendChild(x); }
        if (!st) { st = document.createElement('style'); st.dataset.wpvFocus = ''; dlg.appendChild(st); }
        const paint = () => {
            const r = getSelection().rangeCount ? getSelection().getRangeAt(0) : null, sec = r && ed.secOf(r.startContainer); if (!sec) return;
            let n = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement; while (n && n.parentElement !== sec.body) n = n.parentElement;
            if (!n) return; const si = ed.secs.indexOf(sec) + 1, k = [...sec.body.children].indexOf(n) + 1;
            st.textContent = `.wpv-focus .wp-sec:nth-of-type(${si}) .wp-body > :not(:nth-child(${k})), .wpv-focus .wp-sec:not(:nth-of-type(${si})) .wp-body > * { opacity: .28; transition: opacity .2s; }`;
        };
        ed._wpvFocusSel = paint; document.addEventListener('selectionchange', paint); paint();
        ed.layoutSoon?.(0); ed.focusBack?.();
    }

    /* ═════════ 🎯 Objectif de mots ═════════ */
    const prefs = () => { const p = readLs(KEY_PREF, {}); return p && typeof p === 'object' ? p : {}; };
    function goalState(ed) {
        const now = ed.wordCount ? ed.wordCount() : 0, p = prefs(), key = String(ed.id || 'nouveau'), day = p.days?.[key];
        let base = day && day.d === todayIso() ? day.w : null;
        if (base == null) { base = now; p.days = Object.fromEntries(Object.entries(p.days || {}).filter(([, v]) => v.d === todayIso()).slice(-50)); p.days[key] = {d: todayIso(), w: now}; writeLs(KEY_PREF, p); }
        return {now, goal: Number(ed.doc?.opts?.goal) || 0, daily: Number(p.daily) || 0, today: Math.max(0, now - base)};
    }
    function paintGoal(ed) {
        const where = ed.status?.querySelector('.wp-where'); if (!where) return;
        const g = goalState(ed); let b = where.querySelector('[data-wpv-goal]');
        if (!g.goal && !g.daily) { b?.remove(); return; }
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'wpv-goal'; b.dataset.wpvGoal = ''; b.dataset.wpCmd = 'wpvgoal'; where.appendChild(b); }
        const [done, of] = g.goal ? [g.now, g.goal] : [g.today, g.daily], pct = Math.min(100, Math.round(done / Math.max(1, of) * 100));
        const html = `🎯 ${nf(done)} / ${nf(of)}<span class="h-progress"><span style="width:${pct}%"></span></span>`;
        if (b.innerHTML !== html) b.innerHTML = html;
        b.title = [g.goal ? i18n('Document : {n} / {of} mots', {n: nf(g.now), of: nf(g.goal)}) : '', g.daily ? i18n('Aujourd’hui : {n} / {of} mots', {n: nf(g.today), of: nf(g.daily)}) : ''].filter(Boolean).join(' · ');
        b.classList.toggle('is-done', pct >= 100);
    }
    function goalDialog(ed) {
        const g = goalState(ed);
        ext.openDialog({eyebrow: i18n('OUTILS'), title: i18n('🎯 Objectif de mots'), submitLabel: i18n('Appliquer'),
            body: `<div class="wpv-form"><p>${esc(i18n('Ce document : {n} mots. Écrits aujourd’hui : {t}.', {n: nf(g.now), t: nf(g.today)}))}</p>
                <label>${esc(i18n('Objectif pour ce document (mots, 0 = aucun)'))}<input type="number" name="goal" min="0" max="10000000" step="50" value="${g.goal || 0}"></label>
                <label>${esc(i18n('Objectif par jour, pour tous les documents (0 = aucun)'))}<input type="number" name="daily" min="0" max="100000" step="50" value="${g.daily || 0}"></label>
                <p class="ui-hint">${esc(i18n('L’avancée se lit en bas de la fenêtre (🎯). Comme le bloc « Objectif de mots » de l’atelier d’écriture.'))}</p></div>`,
            onSubmit: f => {
                const goal = Math.max(0, Math.round(Number(f.querySelector('[name=goal]').value) || 0)), daily = Math.max(0, Math.round(Number(f.querySelector('[name=daily]').value) || 0));
                const p = prefs(), d0 = p.daily || 0; p.daily = daily; writeLs(KEY_PREF, p);
                const before = opts(ed).goal || null;
                const put = (gv, dv) => { const o = opts(ed); if (gv) o.goal = gv; else delete o.goal; ed.doc.opts = cleanOpts(o); const q = prefs(); q.daily = dv; writeLs(KEY_PREF, q); ed.touch?.(); ed.paintStatus?.(); };
                put(goal || null, daily);
                undoToast(i18n('🎯 Objectif enregistré.'), {undo: () => put(before, d0), redo: () => put(goal || null, daily)});
                return true;
            }});
    }

    /* ═════════ ✍ Textes automatiques et corrections personnelles ═════════ */
    const AUTO0 = () => [{from: 'cad', to: 'c’est-à-dire'}, {from: '(c)', to: '©'}, {from: '->', to: '→'}, {from: 'dapres-acte', to: 'D’après l’acte de naissance, '}];
    const autoList = () => { const v = readLs(KEY_AUTO, null); const list = v && Array.isArray(v.list) ? v.list : AUTO0(); return {on: !(v && v.on === false), list: list.filter(x => x && x.from && x.to).map(x => ({from: String(x.from).slice(0, 40), to: String(x.to).slice(0, 2000)})).slice(0, 300)}; };
    const WORDCH = /[\p{L}\p{N}_]/u;
    /** « cad » juste avant le curseur, suivi d’une espace ou d’une ponctuation → remplacé (Node : autoReplace(texte) pour les essais) */
    function autoMatch(before, list) {
        const typed = before.slice(-1); if (!/[\s.,;:!?)» ]/.test(typed)) return null;
        const s = before.slice(0, -1);
        for (const it of [...list].sort((a, b) => b.from.length - a.from.length)) {
            if (!s.endsWith(it.from)) continue;
            const prev = s.slice(0, -it.from.length).slice(-1);
            if (WORDCH.test(it.from[0]) && prev && WORDCH.test(prev)) continue;
            return {from: it.from, to: it.to, at: s.length - it.from.length};
        }
        return null;
    }
    function onAutoInput(ed, e) {
        if (e.inputType !== 'insertText' || !e.data || locked(ed) || ed._wpvAutoBusy) return;
        const A0 = autoList(); if (!A0.on || !A0.list.length) return;
        const sel = getSelection(); if (!sel.rangeCount) return; const r = sel.getRangeAt(0); if (!r.collapsed || r.startContainer.nodeType !== 3) return;
        const node = r.startContainer, off = r.startOffset; if (node.parentElement?.closest('.wp-field, code, pre, a')) return;
        const m = autoMatch(node.data.slice(0, off), A0.list); if (!m) return;
        const rg = document.createRange(); rg.setStart(node, m.at); rg.setEnd(node, m.at + m.from.length);
        sel.removeAllRanges(); sel.addRange(rg);
        ed._wpvAutoBusy = true; let done = false; try { done = document.execCommand('insertText', false, m.to); } finally { ed._wpvAutoBusy = false; }
        if (!done) { node.data = node.data.slice(0, m.at) + m.to + node.data.slice(m.at + m.from.length); const p = document.createRange(); p.setStart(node, m.at + m.to.length + 1); sel.removeAllRanges(); sel.addRange(p); }
        else { const s2 = getSelection(); s2.modify?.('move', 'forward', 'character'); }
        ed.status?.flash?.(i18n('✍ « {from} » → « {to} » (⌘Z pour revenir)', {from: m.from, to: m.to.length > 30 ? `${m.to.slice(0, 30)}…` : m.to}));
    }
    function autoDialog(ed) {
        const A0 = autoList();
        const row = (x = {from: '', to: ''}) => `<div class="wpv-auto-row" data-wpv-auto><input type="text" maxlength="40" value="${esc(x.from)}" placeholder="${esc(i18n('ce que tu tapes'))}" aria-label="${esc(i18n('ce que tu tapes'))}"><span aria-hidden="true">→</span><input type="text" maxlength="2000" value="${esc(x.to)}" placeholder="${esc(i18n('ce qui s’écrit'))}" aria-label="${esc(i18n('ce qui s’écrit'))}"><button type="button" class="icon-button small" data-wpv-auto-del title="${esc(i18n('Retirer'))}" aria-label="${esc(i18n('Retirer'))}">🗑</button></div>`;
        ext.openDialog({eyebrow: i18n('OUTILS'), title: i18n('✍ Textes automatiques et corrections'), submitLabel: i18n('Enregistrer'), wide: true,
            body: `<div class="wpv-form"><label class="ui-toggle"><input type="checkbox" name="on" ${A0.on ? 'checked' : ''}><i></i>${esc(i18n('Remplacer pendant la frappe (après une espace ou une ponctuation)'))}</label>
                <div class="wpv-auto" data-wpv-auto-list>${A0.list.map(row).join('')}</div>
                <button type="button" class="button small secondary" data-wpv-auto-add>${esc(i18n('＋ Ajouter une ligne'))}</button>
                <p class="ui-hint">${esc(i18n('Pour un mot souvent mal tapé, une abréviation (« cad » → « c’est-à-dire ») ou une phrase toute faite. Insertion → ✍ Texte automatique… les met aussi au curseur.'))}</p></div>`,
            onOpen: d => d.addEventListener('click', e => { if (e.target.closest('[data-wpv-auto-add]')) { d.querySelector('[data-wpv-auto-list]').insertAdjacentHTML('beforeend', row()); d.querySelector('[data-wpv-auto]:last-child input')?.focus(); } const del = e.target.closest('[data-wpv-auto-del]'); if (del) del.closest('[data-wpv-auto]').remove(); }),
            onSubmit: f => {
                const before = readLs(KEY_AUTO, null);
                const list = [...f.querySelectorAll('[data-wpv-auto]')].map(r => { const [a, b] = r.querySelectorAll('input'); return {from: a.value.trim(), to: b.value}; }).filter(x => x.from && x.to);
                const now = {on: f.querySelector('[name=on]').checked, list};
                writeLs(KEY_AUTO, now);
                undoToast(i18n('✍ {n} enregistrés.', {n: A().plural ? A().plural(list.length, 'texte automatique', 'textes automatiques') : String(list.length)}), {undo: () => { if (before) writeLs(KEY_AUTO, before); else { try { localStorage.removeItem(KEY_AUTO); } catch (_) {} } }, redo: () => writeLs(KEY_AUTO, now)});
                return true;
            }});
    }
    function autoInsert(ed) {
        if (lockedWarn(ed)) return;
        const list = autoList().list;
        root.LCNDA_UI?.menuAt?.(ed.$?.('.wp-menus') || {x: innerWidth / 2 - 120, y: 160}, [
            ...list.map(x => ({icon: '✍', label: `${x.from} → ${x.to.length > 40 ? `${x.to.slice(0, 40)}…` : x.to}`, run: () => insertAt(ed, esc(x.to))})),
            '-', {icon: '⚙️', label: i18n('Gérer les textes automatiques…'), run: () => autoDialog(ed)}]);
    }

    /* ═════════ 🔒 Protection et champs de formulaire ═════════ */
    const sha = async s => { if (!root.crypto?.subtle) return ''; const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`lcnda-texte|${s}`)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
    function applyLock(ed) {
        const m = locked(ed);
        ed.bodies().forEach(b => { const v = m ? 'false' : 'true'; if (b.getAttribute('contenteditable') !== v) b.setAttribute('contenteditable', v); });
        ed.dlg?.classList.toggle('wpv-locked', !!m); ed.dlg?.classList.toggle('wpv-form-mode', m === 'form');
        let bar = ed.dlg?.querySelector('[data-wpv-lockbar]');
        if (!m) { bar?.remove(); return; }
        if (!bar && ed.status) { bar = document.createElement('div'); bar.className = 'wpv-lockbar'; bar.dataset.wpvLockbar = ''; bar.setAttribute('role', 'status'); ed.status.before(bar); }
        if (!bar) return;
        const html = `<span>${esc(m === 'form' ? i18n('🔒 Formulaire : seuls les champs à remplir changent (clic ou Tab).') : i18n('🔒 Lecture seule : le texte ne peut pas changer.'))}</span><button type="button" class="button small secondary" data-wp-cmd="wpvprotect">${esc(i18n('🔓 Ôter la protection…'))}</button>`;
        if (bar.innerHTML !== html) bar.innerHTML = html;
    }
    const strip = h => /^<div class="wp-gen"/.test(h) ? h.replace(/>[\s\S]*$/, '>') : h.replace(/(<span class="wp-field"[^>]*>)[^<]*(<\/span>)/g, '$1$2').replace(/ tabindex="0"/g, '');
    const sameLoose = (a, b) => a && b && a.meta === b.meta && a.secs.length === b.secs.length && a.secs.every((s, i) => s.page === b.secs[i].page && s.blocks.length === b.secs[i].blocks.length && s.blocks.every((x, j) => x === b.secs[i].blocks[j] || strip(x) === strip(b.secs[i].blocks[j])));
    async function protectDialog(ed) {
        const cur = locked(ed), o = opts(ed);
        if (cur) {
            let ok = !o.hash;
            if (o.hash) { const pw = await A().askText?.({title: i18n('🔓 Ôter la protection'), message: i18n('Le mot de passe choisi en protégeant le document.'), inputType: 'password', okLabel: i18n('Ôter la protection')}); if (pw == null) return; ok = (await sha(pw)) === o.hash; }
            if (!ok) return toast(i18n('Mot de passe faux : le document reste protégé.'), 'error');
            const before = {protect: o.protect, hash: o.hash};
            const put = v => { const q = opts(ed); delete q.protect; delete q.hash; Object.assign(q, v || {}); ed.doc.opts = cleanOpts(q); ed.touch?.(); applyLock(ed); };
            put(null); undoToast(i18n('🔓 Protection ôtée.'), {undo: () => put(before), redo: () => put(null)}); return;
        }
        ext.openDialog({eyebrow: i18n('OUTILS'), title: i18n('🔒 Protéger le document'), submitLabel: i18n('Protéger'),
            body: `<div class="wpv-form"><label class="wpv-radio"><input type="radio" name="mode" value="read" checked> ${esc(i18n('Lecture seule : rien ne change'))}</label>
                <label class="wpv-radio"><input type="radio" name="mode" value="form"> ${esc(i18n('Formulaire : seuls les champs à remplir (Insertion → ☐ Champ de formulaire) changent'))}</label>
                <label>${esc(i18n('Mot de passe (facultatif)'))}<input type="password" name="pw" maxlength="120" autocomplete="new-password"></label>
                <p class="ui-hint">${esc(i18n('Une protection contre les fausses manœuvres, pas un coffre-fort : le fichier reste lisible. Sans mot de passe, Outils → 🔒 l’ôte d’un clic.'))}</p></div>`,
            onSubmit: async f => {
                const mode = f.querySelector('[name=mode]:checked')?.value === 'form' ? 'form' : 'read', pw = f.querySelector('[name=pw]').value;
                if (mode === 'form' && !ed.bodies().some(b => b.querySelector('.wp-field[data-field="ff"]'))) toast(i18n('Ce document n’a pas encore de champ à remplir : Insertion → ☐ Champ de formulaire.'));
                if (ed.typeT) ed.commit();
                const hash = pw ? await sha(pw) : '';
                const put = v => { const q = opts(ed); delete q.protect; delete q.hash; Object.assign(q, v || {}); ed.doc.opts = cleanOpts(q); ed.touch?.(); applyLock(ed); };
                put({protect: mode, hash}); undoToast(mode === 'form' ? i18n('🔒 Document protégé : formulaire.') : i18n('🔒 Document protégé : lecture seule.'), {undo: () => put(null), redo: () => put({protect: mode, hash})});
                return true;
            }});
    }
    const ffInfo = el => { try { const v = JSON.parse(el.dataset.ff || '{}'); return {l: String(v.l || ''), o: Array.isArray(v.o) ? v.o.map(String) : []}; } catch (_) { return {l: '', o: []}; } };
    const ffEmpty = (type, label) => type === 'check' ? '☐' : `[${label || '…'}]`;
    function ffInsertDialog(ed) {
        if (lockedWarn(ed)) return;
        ext.openDialog({eyebrow: i18n('INSERTION'), title: i18n('☐ Champ de formulaire'), submitLabel: i18n('Insérer'),
            body: `<div class="wpv-form"><label>${esc(i18n('Nom du champ'))}<input type="text" name="label" maxlength="60" required placeholder="${esc(i18n('ex. Nom de l’épouse'))}"></label>
                <label>${esc(i18n('Sorte'))}<select name="type"><option value="text">${esc(i18n('Texte libre'))}</option><option value="choice">${esc(i18n('Liste de choix'))}</option><option value="date">${esc(i18n('Date'))}</option><option value="check">${esc(i18n('Case à cocher ☐ / ☒'))}</option></select></label>
                <label>${esc(i18n('Choix possibles (un par ligne)'))}<textarea name="opts" rows="3" placeholder="${esc('DURAND\nVALOMBRE')}"></textarea></label>
                <p class="ui-hint">${esc(i18n('Puis Outils → 🔒 Protéger le document → Formulaire : on ne peut plus que remplir les champs.'))}</p></div>`,
            onSubmit: f => {
                const label = f.querySelector('[name=label]').value.trim().slice(0, 60); if (!label) return false;
                const type = f.querySelector('[name=type]').value, o = type === 'choice' ? f.querySelector('[name=opts]').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 50) : [];
                insertAt(ed, `<span class="wp-field" data-field="ff" data-fmt="${esc(type)}" data-ff="${esc(JSON.stringify({l: label, o}))}" contenteditable="false">${esc(ffEmpty(type, label))}</span>&nbsp;`);
                return true;
            }});
    }
    function ffSet(ed, el, v) {
        const t = el.dataset.fmt, info = ffInfo(el), txt = t === 'check' ? (v ? '☒' : '☐') : (String(v || '').trim() || ffEmpty(t, info.l));
        if (el.textContent === txt) return;
        if (ed.typeT) ed.commit();
        el.textContent = txt; ed._wpvAllow = true; try { ed.commit(); } finally { ed._wpvAllow = false; } ed.layoutSoon?.(0);
    }
    function ffFill(ed, el) {
        if (locked(ed) === 'read') return toast(i18n('🔒 Lecture seule : le texte ne peut pas changer.'), 'error');
        const t = el.dataset.fmt, info = ffInfo(el), cur = el.textContent === ffEmpty(t, info.l) ? '' : el.textContent;
        if (t === 'check') return ffSet(ed, el, el.textContent !== '☒');
        const iso = (() => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{3,4})$/.exec(cur); return m ? `${m[3].padStart(4, '0')}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; })();
        const input = t === 'choice' ? `<select name="v"><option value=""></option>${info.o.map(x => `<option${x === cur ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`
            : t === 'date' ? `<input type="date" name="v" value="${esc(iso)}">` : `<input type="text" name="v" maxlength="500" value="${esc(cur)}">`;
        ext.openDialog({eyebrow: i18n('FORMULAIRE'), title: `☐ ${info.l || i18n('Champ de formulaire')}`, submitLabel: i18n('Appliquer'),
            body: `<div class="wpv-form"><label>${esc(info.l || i18n('Valeur'))}${input}</label></div>`,
            onOpen: d => setTimeout(() => d.querySelector('[name=v]')?.focus(), 30),
            onSubmit: f => { let v = f.querySelector('[name=v]').value; if (t === 'date' && v) { const [y, mo, da] = v.split('-'); v = `${da}/${mo}/${y}`; } ffSet(ed, el, v); return true; }});
    }

    /* ═════════ 🎙 Dictée (sur l’appareil seulement) ═════════ */
    const SRec = () => root.SpeechRecognition || root.webkitSpeechRecognition || null;
    const LOCALES = {fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE', it: 'it-IT', pt: 'pt-PT', pl: 'pl-PL', nl: 'nl-NL'};
    async function dictPlan(ed) {
        const lang = LOCALES[String(ed.doc?.lang || 'fr').slice(0, 2)] || 'fr-FR';
        if (root.LCNDA_KIOSK || root.LCNDA_GUEST) return {ok: false, why: 'kiosk', lang};
        const why = ext.access?.dictationWhy?.() ?? (SRec() ? '' : 'none');
        if (why === 'desktop' || /\bElectron\//.test(navigator.userAgent)) return {ok: false, why: 'desktop', lang};
        const S = SRec(); if (!S) return {ok: false, why: 'none', lang};
        let local = '';
        // (navigateur piloté ou sans écran : pas de service sur l’appareil, et l’appel peut faire tomber l’onglet)
        if (typeof S.available === 'function' && !navigator.webdriver && !/Headless/.test(navigator.userAgent)) { try { local = String(await S.available({langs: [lang], processLocally: true})); } catch (_) { local = ''; } }
        return local === 'available' ? {ok: true, lang} : {ok: false, why: 'online', lang};
    }
    const insertDictated = (ed, raw, lang) => {
        let t = String(raw || ''); if (lang.startsWith('fr') && ext.access?.punctuate) t = ext.access.punctuate(t, true);
        if (!t.trim()) return;
        ed.focusBack?.(); const sel = getSelection(), r = sel.rangeCount ? sel.getRangeAt(0) : null;
        const before = r && r.startContainer.nodeType === 3 ? r.startContainer.data.slice(0, r.startOffset) : '';
        if (before && !/[\s(«'’-]$/.test(before) && !/^[\s,.…)\n]/.test(t)) t = ` ${t}`;
        if (/(^|[.!?…]\s*)$/.test(before)) t = t.replace(/^(\s*«?\s*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase());
        t.split('\n').forEach((line, i) => { if (i) document.execCommand('insertParagraph'); if (line) document.execCommand('insertText', false, line); });
    };
    function dictStop(ed) { const r = ed._wpvRec; ed._wpvRec = null; if (r) { try { r.onend = null; r.stop(); } catch (_) {} } const b = ed.dlg?.querySelector('[data-wpv-dict]'); b?.classList.remove('is-on'); b?.removeAttribute('aria-pressed'); }
    async function dictate(ed) {
        if (ed._wpvRec) { dictStop(ed); return ed.status?.flash?.(i18n('🎙 Dictée arrêtée.')); }
        if (lockedWarn(ed)) return;
        const p = await dictPlan(ed);
        if (!p.ok) {
            const msg = {kiosk: i18n('Pas en mode consultation.'), desktop: i18n('La dictée n’est pas possible dans l’app de bureau (pas de reconnaissance vocale ici). Sur Mac : la dictée du système (touche 🎤) ; sur Windows : touche Windows + H.'),
                none: i18n('La dictée n’est pas possible dans ce navigateur.'), online: i18n('Ce navigateur ne sait pas reconnaître la voix sur l’appareil : l’app ne l’envoie à aucun service en ligne. Utilise la dictée de ton système : sur Mac, deux fois la touche Fn (ou 🎤) ; sur Windows, touche Windows + H ; le texte s’écrit au curseur.')}[p.why];
            ed.focusBack?.(); return toast(msg, p.why === 'kiosk' ? 'error' : undefined);
        }
        const S = SRec(); let r; try { r = new S(); } catch (_) { return toast(i18n('La dictée n’est pas possible dans ce navigateur.'), 'error'); }
        r.lang = p.lang; r.continuous = true; r.interimResults = false; r.maxAlternatives = 1; try { r.processLocally = true; } catch (_) {}
        ed._wpvRec = r; const b = ed.dlg?.querySelector('[data-wpv-dict]'); b?.classList.add('is-on'); b?.setAttribute('aria-pressed', 'true');
        r.onresult = ev => { if (ed._wpvRec !== r) return; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) insertDictated(ed, ev.results[i][0]?.transcript, p.lang); };
        r.onerror = ev => { if (ev.error === 'not-allowed') toast(i18n('Le micro est refusé : autorise-le pour ce site, puis réessaie.'), 'error'); if (ev.error !== 'no-speech') dictStop(ed); };
        r.onend = () => { if (ed._wpvRec === r && ed.dlg?.isConnected) { try { r.start(); return; } catch (_) {} } dictStop(ed); };
        try { r.start(); ed.focusBack?.(); ed.status?.flash?.(i18n('🎙 Je t’écoute (sur cet appareil). Dis « virgule », « point », « à la ligne ». Échap pour arrêter.')); } catch (_) { dictStop(ed); toast(i18n('La dictée n’est pas possible dans ce navigateur.'), 'error'); }
    }

    /* ═════════ Le branchement ═════════ */
    function bindEditor(ed) {
        if (ed._wpvBound || !ed.dlg) return; ed._wpvBound = true;
        const rail = ed.dlg.querySelector('[data-wp-rail]');
        if (rail && !rail.querySelector('[data-wpv-dict]')) rail.insertAdjacentHTML('beforeend', `<button type="button" class="ed-tool" data-wp-cmd="wpvdict" data-wpv-dict title="${esc(i18n('Dicter dans le document (sur cet appareil, sans service en ligne)'))}" aria-label="${esc(i18n('Dicter'))}">🎙</button>`);
        const doc = ed.docEl;
        doc.addEventListener('input', e => onAutoInput(ed, e));
        doc.addEventListener('beforeinput', e => { if (locked(ed) && e.target.closest?.('.wp-body')) { e.preventDefault(); lockedNotice(ed); } }, true);
        doc.addEventListener('click', e => {
            const f = e.target.closest?.('.wp-field[data-field="ff"]'); if (f) { e.preventDefault(); e.stopPropagation(); return ffFill(ed, f); }
            const go = e.target.closest?.('.wp-gen-l[data-wpv-ref], .wp-field[data-field="xref"]');
            if (go) { const id = go.dataset.wpvRef || go.dataset.ref, t = targets(ed, {all: false}).get(id); if (t?.el) { e.preventDefault(); e.stopPropagation(); t.el.scrollIntoView({block: 'center'}); } }
        }, true);
        doc.addEventListener('keydown', e => {
            if (locked(ed) !== 'form') return;
            const f = e.target.closest?.('.wp-field[data-field="ff"]');
            if (e.key === 'Tab') { const all = ed.bodies().flatMap(b => [...b.querySelectorAll('.wp-field[data-field="ff"]')]); if (!all.length) return; e.preventDefault(); const i = all.indexOf(f), n = all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]; n.focus(); n.scrollIntoView({block: 'center'}); return; }
            if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ffFill(ed, f); }
        }, true);
        const onEsc = e => { if (e.key !== 'Escape' || !ed.dlg?.isConnected) return; if (ed._wpvRec) { e.preventDefault(); e.stopPropagation(); dictStop(ed); return; } if (ed.dlg.classList.contains('wpv-focus') && !document.querySelector('dialog.h-modal[open]')) { e.preventDefault(); e.stopPropagation(); focusMode(ed, false); } };
        root.addEventListener('keydown', onEsc, true);
        // fenêtre fermée : le micro s’arrête (sinon la dictée écrirait dans un autre champ), plus d’écouteurs qui traînent
        ed.dlg.addEventListener('close', () => { dictStop(ed); root.removeEventListener('keydown', onEsc, true); if (ed._wpvFocusSel) document.removeEventListener('selectionchange', ed._wpvFocusSel); ed._wpvFocusSel = null; });
    }
    const lockedNotice = ed => { if (Date.now() - (ed._wpvWarn || 0) < 1500) return; ed._wpvWarn = Date.now(); ed.status?.flash?.(locked(ed) === 'form' ? i18n('🔒 Formulaire : seuls les champs à remplir changent (clic ou Tab).') : i18n('🔒 Lecture seule : le texte ne peut pas changer.')); };

    function install() {
        const tools = ext.textDocTools, Kit = K();
        if (!tools?.refreshGenerated || !Kit?.Editor || !Object.prototype.hasOwnProperty.call(Kit.Editor.prototype, 'docData') || tools._v1a) return false;
        tools._v1a = true;
        const rg0 = tools.refreshGenerated, ao0 = tools.afterOpen;
        tools.refreshGenerated = (ed, withPages, force = false) => { const r = rg0(ed, withPages, force); try { refreshV1a(ed, withPages); } catch (e) { console.warn('v1a', e); } return r; };
        tools.afterOpen = ed => { const r = ao0?.(ed); bindEditor(ed); applyLock(ed); ed.paintStatus?.(); return r; };
        const P = Kit.Editor.prototype, data0 = P.docData, commit0 = P.commit, undo0 = P.undo, redo0 = P.redo, ps0 = P.paintStatus;
        P.docData = function (...a) { const out = data0.apply(this, a); const o = cleanOpts(this.doc.opts); return Object.keys(o).length ? {...out, opts: o} : out; };
        P.commit = function (initial = false, ...a) {
            if (!initial && !this._wpvAllow && locked(this) && this.hist?.length) {
                const s = this.snapshot(), cur = this.hist[this.hpos];
                if (cur && !sameLoose(s, cur)) { clearTimeout(this.typeT); this.typeT = 0; this.restore(cur); lockedNotice(this); return false; }
            }
            return commit0.call(this, initial, ...a);
        };
        P.undo = function (...a) { if (locked(this)) return lockedNotice(this); return undo0.apply(this, a); };
        P.redo = function (...a) { if (locked(this)) return lockedNotice(this); return redo0.apply(this, a); };
        if (ps0) P.paintStatus = function (...a) { const r = ps0.apply(this, a); try { paintGoal(this); } catch (_) {} return r; };
        return true;
    }
    if (typeof document !== 'undefined' && !install()) { const t = setInterval(() => { if (install()) clearInterval(t); }, 40); setTimeout(() => clearInterval(t), 20000); }

    ext.textDocMenuExtra = ext.textDocMenuExtra || [];
    ext.textDocMenuExtra.push(
        {menu: 'Insertion', cmd: 'wpvcap', label: i18n('🏷 Légende numérotée (Figure, Tableau)…')}, {menu: 'Insertion', cmd: 'wpvfigs', label: i18n('▤ Table des figures ou des tableaux')},
        {menu: 'Insertion', cmd: 'wpvxref', label: i18n('↪ Renvoi (voir page, note, figure)…')}, {menu: 'Insertion', cmd: 'wpvff', label: i18n('☐ Champ de formulaire…')}, {menu: 'Insertion', cmd: 'wpvautoins', label: i18n('✍ Texte automatique…')},
        {menu: 'Affichage', cmd: 'wpvlines', label: i18n('№ Numéros de ligne…')}, {menu: 'Affichage', cmd: 'wpvfocus', label: i18n('🧘 Mode concentration')},
        {menu: 'Outils', cmd: 'wpvgoal', label: i18n('🎯 Objectif de mots…')}, {menu: 'Outils', cmd: 'wpvauto', label: i18n('✍ Textes automatiques et corrections…')},
        {menu: 'Outils', cmd: 'wpvprotect', label: i18n('🔒 Protéger le document…')}, {menu: 'Outils', cmd: 'wpvdict', label: i18n('🎙 Dicter (sur cet appareil)')});
    ext.textDocCommands = ext.textDocCommands || {};
    Object.assign(ext.textDocCommands, {wpvcap: ed => captionDialog(ed), wpvfigs: ed => figuresList(ed), wpvxref: ed => xrefDialog(ed), wpvff: ed => ffInsertDialog(ed), wpvautoins: ed => autoInsert(ed),
        wpvlines: ed => linesDialog(ed), wpvfocus: ed => focusMode(ed), wpvgoal: ed => goalDialog(ed), wpvauto: ed => autoDialog(ed), wpvprotect: ed => protectDialog(ed), wpvdict: ed => dictate(ed)});

    /* ── l’allure ── */
    if (typeof document !== 'undefined' && !document.getElementById('wpv-css')) {
        const st = document.createElement('style'); st.id = 'wpv-css';
        st.textContent = `.wpv-ln{position:absolute;inset:0;pointer-events:none;z-index:1}.wpv-ln span{position:absolute;width:30px;text-align:right;font:10px/1 system-ui,sans-serif;color:#7a8190;display:flex;align-items:center;justify-content:flex-end}
.wp-field[data-field="xref"],.wp-field[data-field="cap"]{background:rgba(5,93,255,.07);cursor:pointer}
.wp-field[data-field="ff"]{background:rgba(5,93,255,.1);border-bottom:1px dashed #055dff;cursor:pointer;padding:0 2px}.wpv-form-mode .wp-field[data-field="ff"]{outline:2px solid #055dff;outline-offset:1px}
.wpv-focus .wp-tools,.wpv-focus .wp-rail,.wpv-focus .wp-panel,.wpv-focus .wp-side,.wpv-focus .wp-tabs,.wpv-focus .wp-menus{display:none!important}
.wpv-focus-x{position:fixed;top:10px;right:12px;z-index:30;border:2px solid #111;background:#fff;color:#111;padding:6px 12px;font-weight:700;box-shadow:3px 3px 0 #055dff;border-radius:0;cursor:pointer}
.wpv-goal{display:inline-flex;align-items:center;gap:6px;margin-left:8px;border:1px solid #111;background:transparent;color:inherit;padding:1px 6px;border-radius:0;font:inherit;cursor:pointer}.wpv-goal .h-progress{display:inline-block;width:56px;height:6px;margin:0}.wpv-goal .h-progress span{display:block;height:100%;background:#055dff}.wpv-goal.is-done .h-progress span{background:#1a8f3c}
.wpv-lockbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between;padding:6px 12px;border-top:2px solid #111;background:#fff7d6;color:#111}
.wpv-form{display:grid;gap:12px}.wpv-form label{display:grid;gap:4px}.wpv-form label.ui-toggle,.wpv-form .wpv-radio{display:flex;gap:6px;align-items:center}
.wpv-auto{display:grid;gap:6px;max-height:50vh;overflow:auto}.wpv-auto-row{display:grid;grid-template-columns:minmax(70px,1fr) auto minmax(0,2fr) auto;gap:6px;align-items:center}.wpv-auto-row input{min-width:0}
[data-wpv-dict].is-on{background:#c8102e;color:#fff}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .wpv-focus-x{background:#16181d;color:#f2f2f2;border-color:#f2f2f2}:root:not([data-theme="light"]) .wpv-lockbar{background:#3a3216;color:#f6e7a8;border-color:#f2f2f2}}
:root[data-theme="dark"] .wpv-focus-x{background:#16181d;color:#f2f2f2;border-color:#f2f2f2}:root[data-theme="dark"] .wpv-lockbar{background:#3a3216;color:#f6e7a8;border-color:#f2f2f2}
@media (max-width:640px){.wpv-auto-row{grid-template-columns:1fr auto;}.wpv-auto-row span{display:none}.wpv-auto-row input:nth-of-type(2){grid-column:1}.wpv-focus-x{left:12px;right:12px}}`;
        document.head.appendChild(st);
    }

    ext.textDocV1a = {targets, refreshV1a, autoMatch, autoList, cleanOpts, sameLoose, strip, applyLock, paintLines, focusMode, ffSet, sha, AUTO0, WORDS};
    if (typeof module === 'object' && module.exports) module.exports = {autoMatch, cleanOpts, strip, AUTO0};
})(typeof window !== 'undefined' ? window : globalThis);
