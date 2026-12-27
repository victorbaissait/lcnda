/* LCNDA — 📜 Atelier de transcription, outils en plus (v4b). Rangés dans les menus de l'Atelier (ext.txPlugins, ext.txMenus) :
 *  🧾 106 Fichier → « Importer ALTO ou PAGE XML… » : les lignes et leur boîte sur l'image (l'export existait déjà :
 *         heritage-transcribe-xml.js). Parseur sûr : fichier de 8 Mo au plus, tout DOCTYPE / ENTITY refusé avant de lire,
 *         DOMParser du navigateur pour l'aperçu, puis le serveur (libxml sans substitution d'entités) pour la lecture gardée.
 *  ▤ 107 Édition → « Déplacer toutes les lignes… » : décaler et étirer d'un coup toutes les boîtes de lignes de la page (une
 *         lecture ou un import décalé) ; chaque boîte se déplace et se redimensionne déjà à la souris (existait déjà).
 *  🎤 108 La dictée existait déjà (heritage-atelier-plus3.js, Outils, éteinte au départ : ⚙️ Personnaliser) : elle dit avant de
 *         commencer si la voix part vers un service en ligne, et ne se propose pas pour un acte confidentiel.
 *  💬 109 Édition → « Commenter le passage choisi » et Outils → « Commentaires » : une note sur un passage (qui, quand, ✓ réglé).
 *  👥 110 Outils → « Relecture à plusieurs… » : demander une relecture, dire « relu par … » ; la liste des actes à relire.
 *         Sur cet ordinateur ou le réseau local : un appareil invité voit l'état, sans rien changer.
 *  📚 111 Fichier → « Registre entier… » : toutes les vues du registre, leur état, la progression, « ▶ Continuer ».
 * Réglages : localStorage « genealogie-transcription-v4b » (le prénom de qui relit ou commente, le mode d'import).
 * Serveur : lib/transcription_v4b.php. Rien n'est envoyé sur Internet. Les calculs sont aussi chargés par Node (module.exports).
 */
(function (root) {
    'use strict';
    /* ═════════ calculs sans écran ═════════ */
    const XML_MAX = 8 * 1024 * 1024;
    /** un fichier XML refusé avant toute lecture : trop gros, DOCTYPE, ENTITY (XXE, « milliard de rires ») → le message, sinon '' */
    function xmlRefusal(text) {
        const s = String(text ?? '');
        if (!s.trim()) return 'Fichier vide.';
        if (s.length > XML_MAX) return 'Fichier trop gros (8 Mo au plus).';
        if (/<!\s*(DOCTYPE|ENTITY|ELEMENT|ATTLIST)/i.test(s)) return 'Fichier refusé : il contient une déclaration DOCTYPE ou ENTITY (risque de sécurité).';
        return '';
    }
    const clean = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 2000);
    const n0 = v => { const f = parseFloat(v); return Number.isFinite(f) ? Math.max(0, Math.min(1e6, f)) : 0; };
    /** ALTO ou PAGE → {format, pages: [{w, h, lines: [{text, box}]}]} ; DP : le DOMParser (navigateur) */
    function parseXml(text, DP) {
        const why = xmlRefusal(text); if (why) throw new Error(why);
        const doc = new DP().parseFromString(String(text).replace(/^﻿/, ''), 'application/xml');
        if (!doc || doc.getElementsByTagName('parsererror').length || !doc.documentElement) throw new Error('Fichier XML mal formé.');
        if (doc.doctype) throw new Error('Fichier refusé : il contient une déclaration DOCTYPE ou ENTITY (risque de sécurité).');
        const kids = (el, name) => [...el.children].filter(c => c.localName === name);
        const all = (el, name) => [...el.getElementsByTagNameNS('*', name)];
        const rootName = doc.documentElement.localName, pages = []; let count = 0;
        if (/^alto$/i.test(rootName)) {
            for (const pg of all(doc, 'Page')) {
                const lines = [];
                for (const tl of all(pg, 'TextLine')) {
                    let t = '', last = false;
                    for (const c of tl.children) { if (c.localName === 'String') { t += (last ? ' ' : '') + (c.getAttribute('CONTENT') || ''); last = true; } else if (c.localName === 'SP') { t += ' '; last = false; } else if (c.localName === 'HYP') { t += c.getAttribute('CONTENT') || '-'; last = false; } }
                    t = clean(t); if (!t) continue;
                    const w = n0(tl.getAttribute('WIDTH')), h = n0(tl.getAttribute('HEIGHT'));
                    lines.push({text: t, box: w > 0 && h > 0 ? {x: n0(tl.getAttribute('HPOS')), y: n0(tl.getAttribute('VPOS')), w, h} : null});
                    if (++count >= 20000) break;
                }
                pages.push({w: n0(pg.getAttribute('WIDTH')), h: n0(pg.getAttribute('HEIGHT')), lines});
            }
            return {format: 'alto', pages, lines: count};
        }
        if (/^PcGts$/i.test(rootName)) {
            for (const pg of all(doc, 'Page')) {
                const lines = [];
                for (const tl of all(pg, 'TextLine')) {
                    const te = kids(tl, 'TextEquiv')[0], u = te && kids(te, 'Unicode')[0];
                    const t = clean(u ? u.textContent : kids(tl, 'Word').map(w => { const e = kids(w, 'TextEquiv')[0], uu = e && kids(e, 'Unicode')[0]; return uu ? uu.textContent : ''; }).join(' '));
                    if (!t) continue;
                    let box = null; const co = kids(tl, 'Coords')[0];
                    if (co) { const P = String(co.getAttribute('points') || '').trim().split(/\s+/).slice(0, 2000).map(p => p.split(',').map(Number)).filter(p => p.length === 2 && p.every(Number.isFinite)); if (P.length >= 2) { const xs = P.map(p => n0(p[0])), ys = P.map(p => n0(p[1])); box = {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)}; if (!(box.w > 0 && box.h > 0)) box = null; } }
                    lines.push({text: t, box});
                    if (++count >= 20000) break;
                }
                pages.push({w: n0(pg.getAttribute('imageWidth')), h: n0(pg.getAttribute('imageHeight')), lines});
            }
            return {format: 'page', pages, lines: count};
        }
        throw new Error('Ce n’est ni un fichier ALTO ni un fichier PAGE XML.');
    }
    /**
     * les lignes d'une page lue → le texte à ajouter et les zones (en pixels de l'image) : {text, zones}
     * base : la longueur du texte avant (les zones commencent après) ; img : {w, h} de l'image ; page : {w, h} du fichier.
     */
    function importPlan(page, {base = 0, img = {w: 0, h: 0}, boxes = true, idOf = i => 'x' + i, p = 0} = {}) {
        const sx = page.w > 0 && img.w > 0 ? img.w / page.w : 1, sy = page.h > 0 && img.h > 0 ? img.h / page.h : sx;
        let text = ''; const zones = [];
        (page.lines || []).forEach((l, i) => {
            const s = base + text.length; text += l.text + '\n';
            if (boxes && l.box) zones.push({id: idOf(i), x: Math.round(l.box.x * sx), y: Math.round(l.box.y * sy), w: Math.max(2, Math.round(l.box.w * sx)), h: Math.max(2, Math.round(l.box.h * sy)), s, e: s + l.text.length, note: '', c: '', ...(p ? {p} : {})});
        });
        return {text: text.replace(/\n$/, ''), zones};
    }
    /** 107 : les boîtes déplacées et étirées depuis le haut à gauche de leur ensemble (dx, dy en pixels ; kx, ky en %) */
    function shiftBoxes(boxes, {dx = 0, dy = 0, kx = 100, ky = 100} = {}) {
        if (!boxes.length) return [];
        const x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y)), fx = Math.max(.2, Math.min(5, kx / 100)), fy = Math.max(.2, Math.min(5, ky / 100));
        return boxes.map(b => ({...b, x: Math.round(x0 + (b.x - x0) * fx + dx), y: Math.round(y0 + (b.y - y0) * fy + dy), w: Math.max(2, Math.round(b.w * fx)), h: Math.max(2, Math.round(b.h * fy))}));
    }
    /** 109 : un commentaire suit son passage quand le texte a changé (le passage cité le plus proche) */
    function anchor(text, c) {
        const T = String(text ?? ''), q = String(c.quote || '');
        if (!q || T.slice(c.s, c.e) === q) return {s: c.s, e: c.e, moved: false, lost: false};
        let best = -1, at = T.indexOf(q);
        while (at >= 0) { if (best < 0 || Math.abs(at - c.s) < Math.abs(best - c.s)) best = at; at = T.indexOf(q, at + 1); }
        return best >= 0 ? {s: best, e: best + q.length, moved: true, lost: false} : {s: Math.min(c.s, T.length), e: Math.min(c.e, T.length), moved: false, lost: true};
    }
    /** 111 : l'état d'une vue : '' (aucun acte), todo, doing, done (tout lu), checked (tout relu) */
    function viewState(v) {
        const a = v.acts || []; if (!a.length) return '';
        if (a.every(x => x.review === 'done' || x.status === 'checked' || x.status === 'done')) return 'checked';
        if (a.every(x => x.status !== 'todo')) return a.some(x => x.status === 'doing') ? 'doing' : 'done';
        return 'todo';
    }
    /** la prochaine vue à faire après la vue n (sans acte, ou avec un acte encore à faire), en revenant au début s'il le faut */
    function nextTodo(views, n) {
        const L = views || [], i0 = Math.max(0, L.findIndex(v => v.view === n));
        for (let k = 1; k <= L.length; k++) { const v = L[(i0 + k) % L.length]; const st = viewState(v); if ((st === '' && v.media_id) || st === 'todo') return v; }
        return null;
    }
    const CORE = {XML_MAX, xmlRefusal, parseXml, importPlan, shiftBoxes, anchor, viewState, nextTodo};
    if (typeof module === 'object' && module.exports) module.exports = CORE;
    if (!root || typeof root.document === 'undefined') return;

    /* ═════════ dans l'Atelier ═════════ */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.txV4bCore = CORE;
    const A = () => root.LCNDA_APP, UI = () => root.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => { const I = root.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); };
    const toast = (...a) => A().toast(...a);
    const ro = () => !!(root.document.body?.classList.contains('is-kiosk') || root.document.documentElement.classList.contains('base-readonly'));
    const get = q => A().api('tx_v4b', q);
    const post = b => A().api('tx_v4b_write', {}, {method: 'POST', body: b}).then(r => r?.result ?? r);
    const KEY = 'genealogie-transcription-v4b';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const setPref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) {} };
    const myName = () => String(pref().name || root.LCNDA_GUEST?.name || '').slice(0, 60);
    const when = s => { if (!s) return ''; const d = new Date(root.LCNDA_I18N.heureIci(s).replace(' ', 'T')); return Number.isNaN(d.getTime()) ? s : d.toLocaleString(root.LCNDA_I18N?.lang || 'fr-FR', {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}); };
    let seq = 0; const zid = () => 'v' + Date.now().toString(36) + (++seq);
    const needSaved = async plug => { if (plug.t.id) return true; if (ro()) return false; await plug.save(); if (!plug.t.id) { toast(i18n('Enregistre d’abord l’acte (💾).'), 'error'); return false; } return true; };

    function init(plug) {
        const {$} = plug;
        const st = plug._v4b = {comments: [], review: null, reg: null};
        /* ── les pastilles en haut : 👥 état de relecture, 💬 commentaires, 📚 progression du registre ── */
        const chips = root.document.createElement('span'); chips.className = 'tx4b-chips'; chips.dataset.tx4bChips = '';
        const statusEl = $('[data-tx-status]'); statusEl?.parentNode?.insertBefore(chips, statusEl);
        function paintChips() {
            const r = st.review, open = st.comments.filter(c => !c.resolved).length, reg = st.reg;
            chips.innerHTML = [r?.state === 'ask' ? `<button type="button" class="tx4b-chip is-ask" data-tx4b-open="review" title="${esc(i18n('Relecture demandée par {who}', {who: r.asked_by || '…'}))}">👥 ${esc(i18n('À relire'))}</button>` : '',
                r?.state === 'done' ? `<button type="button" class="tx4b-chip is-done" data-tx4b-open="review" title="${esc(when(r.reviewed_at))}">✅ ${esc(i18n('Relu par {who}', {who: r.reviewer}))}</button>` : '',
                st.comments.length ? `<button type="button" class="tx4b-chip" data-tx4b-open="comments" title="${esc(i18n('Commentaires'))}">💬 ${open}</button>` : '',
                reg?.register && reg.total ? `<button type="button" class="tx4b-chip" data-tx4b-open="register" title="${esc(i18n('Registre entier : vues transcrites'))}">📚 ${reg.done} / ${reg.total}</button>` : ''].join('');
        }
        chips.addEventListener('click', e => { const b = e.target.closest('[data-tx4b-open]'); if (!b) return; const k = b.dataset.tx4bOpen; if (k === 'review') openReview(plug); else if (k === 'comments') openComments(plug); else openRegister(plug); });
        async function refresh() {
            const T = plug.t;
            if (T.id) {
                try { st.review = await get({op: 'review', act_id: T.id}); } catch (_) { st.review = null; }
                try { st.comments = (await get({op: 'comments', act_id: T.id})).items || []; } catch (_) { st.comments = []; }
            } else { st.review = null; st.comments = []; }
            if (T.id || T.media_id) { try { st.reg = await get({op: 'register', act_id: T.id || 0, media_id: T.media_id || 0}); } catch (_) { st.reg = null; } } else st.reg = null;
            paintChips(); paintPanel();
        }
        plug.v4b = {refresh, paintChips};
        let lastId = plug.t.id;
        if (statusEl) new MutationObserver(() => { if (plug.t.id !== lastId) { lastId = plug.t.id; refresh(); } }).observe(statusEl, {childList: true, subtree: true, characterData: true});
        /* ── 💬 le panneau des commentaires (à droite de l'Atelier, pas une fenêtre : on peut cliquer dans le texte) ── */
        const panel = root.document.createElement('aside'); panel.className = 'tx4b-panel'; panel.hidden = true; panel.dataset.tx4bPanel = ''; panel.setAttribute('aria-label', i18n('Commentaires'));
        $('.h-tx')?.appendChild(panel);
        st.panel = panel;
        function paintPanel() {
            if (panel.hidden) return;
            const T = plug.area.value, L = st.comments.map(c => ({c, a: anchor(T, c)}));
            panel.innerHTML = `<header class="tx4b-ph"><b>💬 ${esc(i18n('Commentaires'))}</b><span class="spacer"></span>${ro() ? '' : `<button type="button" class="button small" data-tx4b-c="add">＋ ${esc(i18n('Sur le passage choisi'))}</button>`}<button type="button" class="icon-button small" data-tx4b-c="close" aria-label="${esc(i18n('Fermer'))}">×</button></header>
                ${!plug.t.id ? `<p class="muted">${esc(i18n('Enregistre d’abord l’acte (💾).'))}</p>` : L.length ? `<ul class="tx4b-list">${L.map(({c, a}) => `<li class="tx4b-c${c.resolved ? ' is-resolved' : ''}" data-tx4b-cid="${c.id}">
                    <button type="button" class="tx4b-quote" data-tx4b-c="go" title="${esc(i18n('Aller au passage'))}">« ${esc(c.quote || '…')} »${a.lost ? ` <small class="muted">${esc(i18n('(passage changé)'))}</small>` : ''}</button>
                    <p class="tx4b-body">${esc(c.body)}</p><small class="muted">${esc([c.author, when(c.updated_at || c.created_at)].filter(Boolean).join(' · '))}</small>
                    ${ro() ? '' : `<span class="tx4b-cbtns"><label class="checkbox-line"><input type="checkbox" data-tx4b-c="resolve"${c.resolved ? ' checked' : ''}> ${esc(i18n('Réglé'))}</label><button type="button" class="icon-button small" data-tx4b-c="edit" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button small danger" data-tx4b-c="del" aria-label="${esc(i18n('Supprimer'))}">🗑</button></span>`}</li>`).join('')}</ul>`
                : `${window.LCNDA_APP.empty(i18n('Aucun commentaire. Choisis un passage dans le texte, puis « ＋ Sur le passage choisi ».'))}`}`;
        }
        st.paintPanel = paintPanel;
        refresh(); // après le panneau (refresh le peint : sans acte enregistré, il arrive tout de suite)
        panel.addEventListener('click', async e => {
            const b = e.target.closest('[data-tx4b-c]'); if (!b) return;
            const k = b.dataset.tx4bC, li = b.closest('[data-tx4b-cid]'), c = li && st.comments.find(x => x.id === Number(li.dataset.tx4bCid));
            if (k === 'close') { panel.hidden = true; return; }
            if (k === 'add') { commentSelection(plug); return; }
            if (!c) return;
            if (k === 'go') { const a = anchor(plug.area.value, c); if (a.e > a.s) plug.gotoRange(a.s, a.e); return; }
            if (k === 'edit') { commentDialog(plug, c); return; }
            if (k === 'del') { try { const r = await post({op: 'comment_delete', id: c.id}); await refresh(); A().undoToast(i18n('Commentaire supprimé'), {undo: async () => { await A().api('restore_project', {}, {method: 'POST', body: {undo: r.undo}}); await refresh(); }}); } catch (er) { toast(er.message, 'error'); } return; }
            if (k === 'resolve') { const on = b.checked; try { await post({op: 'comment_save', act_id: plug.t.id, id: c.id, s: c.s, e: c.e, quote: c.quote, body: c.body, author: c.author, resolved: on}); await refresh();
                A().undoToast(on ? i18n('Commentaire réglé') : i18n('Commentaire rouvert'), {undo: async () => { await post({op: 'comment_save', act_id: plug.t.id, id: c.id, s: c.s, e: c.e, quote: c.quote, body: c.body, author: c.author, resolved: !on}); await refresh(); }}); } catch (er) { toast(er.message, 'error'); } }
        });
    }

    /* ═════════ 🧾 106. Importer ALTO / PAGE ═════════ */
    function importXml(plug) {
        if (ro()) return;
        const inp = root.document.createElement('input'); inp.type = 'file'; inp.accept = '.xml,application/xml,text/xml';
        inp.addEventListener('change', async () => {
            const f = inp.files?.[0]; if (!f) return;
            if (f.size > XML_MAX) return toast(i18n('Fichier trop gros (8 Mo au plus).'), 'error');
            let text = ''; try { text = (window.LCNDA_SHEET?.decodeBytes ? window.LCNDA_SHEET.decodeBytes(await f.arrayBuffer()).text : await f.text()).replace(/^(\s*<\?xml[^>]*?\bencoding\s*=\s*["'])[^"']*/i, '$1UTF-8'); } catch (_) { return toast(i18n('Fichier illisible.'), 'error'); } // le texte part en UTF-8 : l'en-tête le dit aussi
            let local; try { local = parseXml(text, root.DOMParser); } catch (e) { return toast(i18n(e.message), 'error'); }
            let srv; try { srv = await post({op: 'xml_parse', xml: text}); } catch (e) { return toast(e.message, 'error'); }
            if (!srv?.pages?.length || !srv.lines) return toast(i18n('Aucune ligne de texte dans ce fichier.'), 'error');
            importDialog(plug, srv, f.name, local);
        });
        inp.click();
    }
    function importDialog(plug, P, name) {
        const p = pref(), G = plug.geo();
        ext.openDialog({eyebrow: i18n('ATELIER'), title: `🧾 ${i18n('Importer ALTO ou PAGE XML')}`, submitLabel: i18n('Importer'),
            body: `<p><b data-i18n-off>${esc(name)}</b> · ${esc(P.format === 'alto' ? 'ALTO' : 'PAGE XML')} · ${esc(i18n('{n} lignes', {n: P.lines}))}</p>
                <div class="tx4b-form">${P.pages.length > 1 ? `<label class="tx4b-f"><span>${esc(i18n('Quelle page du fichier'))}</span><select name="page">${P.pages.map((pg, i) => `<option value="${i}">${esc(i18n('Page {n}', {n: i + 1}))} · ${esc(i18n('{n} lignes', {n: pg.lines.length}))}</option>`).join('')}</select></label>` : ''}
                <label class="tx4b-f"><span>${esc(i18n('Le texte de l’acte'))}</span><select name="mode"><option value="append"${p.importMode !== 'replace' ? ' selected' : ''}>${esc(i18n('ajouter à la fin'))}</option><option value="replace"${p.importMode === 'replace' ? ' selected' : ''}>${esc(i18n('remplacer le texte et ses zones de lignes'))}</option></select></label>
                <label class="checkbox-line"><input type="checkbox" name="boxes" checked> ${esc(i18n('Poser la boîte de chaque ligne sur l’image'))}</label>
                ${G.imgW ? `<p class="muted">${esc(i18n('Les boîtes sont mises à la taille de l’image ({w} × {h} px).', {w: G.imgW, h: G.imgH}))}</p>` : ''}</div>`,
            onSubmit: form => {
                const pg = P.pages[Number(form.querySelector('[name=page]')?.value || 0)] || P.pages[0], mode = form.querySelector('[name=mode]').value, boxes = form.querySelector('[name=boxes]').checked;
                setPref({importMode: mode});
                applyImport(plug, pg, {mode, boxes});
            }});
    }
    function applyImport(plug, pg, {mode = 'append', boxes = true} = {}) {
        const T = plug.t, area = plug.area, G = plug.geo();
        const was = {text: area.value, zones: JSON.parse(JSON.stringify(T.data.zones || []))};
        const restore = s => { area.value = s.text; area.dispatchEvent(new Event('input', {bubbles: true})); T.data.zones = JSON.parse(JSON.stringify(s.zones)); plug.touch(); plug.drawZones(); };
        if (mode === 'replace') { area.value = ''; area.dispatchEvent(new Event('input', {bubbles: true})); T.data.zones = (T.data.zones || []).filter(z => z.kind && !(z.e > z.s)); }
        const before = area.value, sep = before && !before.endsWith('\n') ? '\n' : '';
        const pid = plug.curPid?.(), plan = importPlan(pg, {base: before.length + sep.length, img: {w: G.imgW, h: G.imgH}, boxes, idOf: () => zid(), p: pid && pid !== Number(T.media_id) ? pid : 0});
        area.value = before + sep + plan.text; area.dispatchEvent(new Event('input', {bubbles: true}));
        T.data.zones = [...(T.data.zones || []), ...plan.zones];
        plug.touch(); plug.drawZones();
        const after = {text: area.value, zones: JSON.parse(JSON.stringify(T.data.zones))};
        A().undoToast(i18n('{n} lignes importées', {n: pg.lines.length}), {icon: '🧾', undo: () => restore(was), redo: () => restore(after)});
        return plan;
    }

    /* ═════════ ▤ 107. Déplacer toutes les lignes ═════════ */
    function moveLines(plug) {
        if (ro()) return;
        const T = plug.t, list = (T.data.zones || []).filter(z => plug.onHere(z) && !z.kind && z.w > 0 && z.h > 0);
        if (!list.length) return toast(i18n('Aucune boîte de ligne sur cette page.'), 'error');
        const orig = list.map(z => ({id: z.id, x: z.x, y: z.y, w: z.w, h: z.h}));
        const put = boxes => { boxes.forEach(b => { const z = T.data.zones.find(q => q.id === b.id); if (z) Object.assign(z, {x: b.x, y: b.y, w: b.w, h: b.h}); }); plug.drawZones(); };
        const row = (k, label, min, max, val, unit) => `<label class="tx4b-f"><span>${esc(i18n(label))} <output data-tx4b-out="${k}">${val}${unit}</output></span><input type="range" name="${k}" min="${min}" max="${max}" step="1" value="${val}"></label>`;
        let done = false, current = orig;
        const dg = ext.openDialog({eyebrow: i18n('ATELIER'), title: `▤ ${i18n('Déplacer toutes les lignes')}`, submitLabel: i18n('Enregistrer'),
            body: `<p class="muted">${esc(i18n('{n} boîtes de lignes sur cette page. Chacune se déplace aussi seule, à la souris (ses poignées l’étirent).', {n: list.length}))}</p><div class="tx4b-form">
                ${row('dx', 'Vers la droite', -400, 400, 0, ' px')}${row('dy', 'Vers le bas', -400, 400, 0, ' px')}${row('kx', 'Largeur', 50, 200, 100, ' %')}${row('ky', 'Hauteur', 50, 200, 100, ' %')}</div>`,
            onOpen: d0 => { d0.classList.add('tx4b-dlg'); d0.addEventListener('input', () => { const v = k => Number(d0.querySelector(`[name=${k}]`).value); d0.querySelectorAll('[data-tx4b-out]').forEach(o => { o.textContent = v(o.dataset.tx4bOut) + (/^k/.test(o.dataset.tx4bOut) ? ' %' : ' px'); }); current = shiftBoxes(orig, {dx: v('dx'), dy: v('dy'), kx: v('kx'), ky: v('ky')}); put(current); }); },
            onSubmit: () => { done = true; plug.touch(); const kept = current; A().undoToast(i18n('Lignes déplacées'), {icon: '▤', undo: () => { put(orig); plug.touch(); }, redo: () => { put(kept); plug.touch(); }}); }});
        dg?.addEventListener('close', () => { if (!done) put(orig); });
        return dg;
    }

    /* ═════════ 💬 109. Commentaires ═════════ */
    function openComments(plug) { const p = plug._v4b.panel; p.hidden = false; plug._v4b.paintPanel(); }
    async function commentSelection(plug) {
        if (ro()) return;
        const a = plug.area, s = a.selectionStart, e = a.selectionEnd;
        if (!(e > s)) return toast(i18n('Choisis d’abord un passage dans le texte.'), 'error');
        if (!await needSaved(plug)) return;
        commentDialog(plug, {s, e, quote: a.value.slice(s, e).slice(0, 400)});
    }
    function commentDialog(plug, c) {
        const isNew = !c.id;
        ext.openDialog({eyebrow: i18n('ATELIER'), title: `💬 ${isNew ? i18n('Commenter le passage') : i18n('Modifier le commentaire')}`, submitLabel: isNew ? i18n('Ajouter') : i18n('Enregistrer'),
            body: `<blockquote class="tx4b-q" data-i18n-off>« ${esc(c.quote)} »</blockquote><div class="tx4b-form"><label class="tx4b-f"><span>${esc(i18n('Le commentaire'))}</span><textarea name="body" rows="4" maxlength="4000">${esc(c.body || '')}</textarea></label>
                <label class="tx4b-f"><span>${esc(i18n('Ton prénom'))}</span><input name="author" maxlength="60" value="${esc(c.author || myName())}" placeholder="Marie"></label></div>`,
            onOpen: d0 => { d0.classList.add('tx4b-dlg'); setTimeout(() => d0.querySelector('textarea')?.focus(), 30); },
            onSubmit: async form => {
                const body = form.querySelector('[name=body]').value.trim(), author = form.querySelector('[name=author]').value.trim();
                if (!body) { toast(i18n('Écris le commentaire.'), 'error'); return false; }
                setPref({name: author});
                let r; try { r = await post({op: 'comment_save', act_id: plug.t.id, id: c.id || 0, s: c.s, e: c.e, quote: c.quote, body, author, resolved: !!c.resolved}); } catch (er) { toast(er.message, 'error'); return false; }
                await plug.v4b.refresh(); openComments(plug);
                if (isNew) A().undoToast(i18n('Commentaire ajouté'), {icon: '💬', undo: async () => { await post({op: 'comment_delete', id: r.id}); await plug.v4b.refresh(); }});
                else A().undoToast(i18n('Commentaire enregistré'), {icon: '💬', undo: async () => { await post({op: 'comment_save', act_id: plug.t.id, id: c.id, ...r.prev}); await plug.v4b.refresh(); }});
            }});
    }

    /* ═════════ 👥 110. Relecture à plusieurs ═════════ */
    async function openReview(plug) {
        const T = plug.t, readonly = ro();
        if (!T.id && !readonly && !await needSaved(plug)) return;
        let R = null, L = {items: []};
        try { R = T.id ? await get({op: 'review', act_id: T.id}) : null; L = await get({op: 'reviews'}); } catch (e) { return toast(e.message, 'error'); }
        const stateHtml = r => !r || !r.state ? `<p>${esc(i18n('Personne n’a encore demandé de relecture pour cet acte.'))}</p>`
            : r.state === 'ask' ? `<p>${UI().badge ? UI().badge(i18n('À relire'), 'yellow') : ''} ${esc(i18n('Demandé par {who}', {who: r.asked_by || '…'}))} · ${esc(when(r.asked_at))}</p>${r.note ? `<p class="tx4b-note">${esc(r.note)}</p>` : ''}`
            : `<p>${UI().badge ? UI().badge(i18n('Relu'), 'green') : ''} ${esc(i18n('Relu par {who}', {who: r.reviewer}))} · ${esc(when(r.reviewed_at))}</p>${r.note ? `<p class="tx4b-note">${esc(r.note)}</p>` : ''}`;
        const listHtml = items => items.length ? `<ul class="tx4b-rlist">${items.map(x => `<li><button type="button" class="link-button" data-tx4b-ract="${x.act_id}"${x.hidden || x.act_id === T.id ? ' disabled' : ''}>${esc(x.title)}</button> <small class="muted">${esc(x.state === 'ask' ? i18n('à relire · demandé par {who}', {who: x.asked_by || '…'}) : i18n('relu par {who}', {who: x.reviewer}))}${x.open_comments ? ` · 💬 ${x.open_comments}` : ''}</small></li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucun acte à relire.'))}`;
        const dg = ext.openDialog({eyebrow: i18n('ATELIER'), title: `👥 ${i18n('Relecture à plusieurs')}`, submitLabel: i18n('Fermer'),
            body: `<p class="muted">${esc(i18n('Sur cet ordinateur ou sur le réseau local : chacun dit qu’il a relu. Un appareil invité voit où en est la relecture, sans rien changer.'))}</p>
                <section class="tx4b-sec"><h3>${esc(i18n('Cet acte'))}</h3><div data-tx4b-state>${T.id ? stateHtml(R) : `<p class="muted">${esc(i18n('Acte pas encore enregistré.'))}</p>`}</div>
                ${readonly || !T.id ? '' : `<div class="tx4b-form"><label class="tx4b-f"><span>${esc(i18n('Ton prénom'))}</span><input name="name" maxlength="60" value="${esc(myName())}" placeholder="Marie"></label>
                    <label class="tx4b-f"><span>${esc(i18n('Un mot (facultatif)'))}</span><input name="note" maxlength="600" placeholder="${esc(i18n('les dates de la 2e ligne'))}"></label></div>
                    <div class="tx4b-acts"><button type="button" class="button secondary" data-tx4b-rv="ask">👥 ${esc(i18n('Demander une relecture'))}</button><button type="button" class="button" data-tx4b-rv="done">✅ ${esc(i18n('Je l’ai relu'))}</button>${R?.state ? `<button type="button" class="button secondary" data-tx4b-rv="">${esc(i18n('Retirer'))}</button>` : ''}</div>`}</section>
                <section class="tx4b-sec"><h3>${esc(i18n('Les actes à relire et relus'))}</h3><div data-tx4b-list>${listHtml(L.items || [])}</div></section>`,
            onSubmit: () => true});
        dg.classList.add('tx4b-dlg');
        dg.addEventListener('click', async e => {
            const go = e.target.closest('[data-tx4b-ract]'); if (go) { dg.close(); plug.switchTo({id: Number(go.dataset.tx4bRact)}); return; }
            const b = e.target.closest('[data-tx4b-rv]'); if (!b || readonly) return;
            const state = b.dataset.tx4bRv, name = dg.querySelector('[name=name]')?.value.trim() || '', note = dg.querySelector('[name=note]')?.value.trim() || '';
            if (state === 'done' && !name) { toast(i18n('Écris ton prénom : il dit qui a relu.'), 'error'); dg.querySelector('[name=name]')?.focus(); return; }
            if (name) setPref({name});
            let r; try { r = await post({op: 'review_set', act_id: T.id, state, name, note}); } catch (er) { toast(er.message, 'error'); return; }
            // ✅ relu : l'état de l'acte devient « Relue » (s'il n'était pas « Finie »), gardé avec l'acte au prochain enregistrement
            const oldStatus = T.data.status || ''; if (state === 'done' && oldStatus !== 'done') { T.data.status = 'checked'; plug.touch(); }
            dg.querySelector('[data-tx4b-state]').innerHTML = stateHtml(r.review);
            try { dg.querySelector('[data-tx4b-list]').innerHTML = listHtml((await get({op: 'reviews'})).items || []); } catch (_) {}
            await plug.v4b.refresh();
            A().undoToast(state === 'ask' ? i18n('Relecture demandée') : state === 'done' ? i18n('Relu par {who}', {who: name}) : i18n('Relecture retirée'), {icon: '👥', undo: async () => {
                await post({op: 'review_set', act_id: T.id, state: r.prev.state || '', restore: r.prev}); if (T.data.status !== oldStatus) { T.data.status = oldStatus; plug.touch(); } await plug.v4b.refresh(); }});
        });
        return dg;
    }

    /* ═════════ 📚 111. Registre entier ═════════ */
    const ST = {'': ['○', 'pas commencée'], todo: ['◔', 'à faire'], doing: ['◑', 'en cours'], done: ['●', 'lue'], checked: ['✓', 'relue']};
    async function openRegister(plug, {tab = 'views'} = {}) {
        const T = plug.t; let R;
        try { R = await get({op: 'register', act_id: T.id || 0, media_id: T.media_id || 0}); } catch (e) { return toast(e.message, 'error'); }
        if (!R.register) return toast(i18n('Cet acte ne vient pas d’un registre (recueil ou vues en ligne).'), 'error');
        const pct = (a, b) => (b ? Math.round(a / b * 100) : 0), nxt = nextTodo(R.views, R.current);
        const AR = ext.atelierRegistre, tabs = AR ? [['views', `📚 ${i18n('Vues')} · ${R.done} / ${R.total}`], ['stats', `📈 ${i18n('Statistiques')}`]] : [];
        if (!AR) tab = 'views';
        const dg = ext.openDialog({eyebrow: i18n('ATELIER'), title: `📚 ${i18n('Registre entier')}`, submitLabel: i18n('Fermer'), wide: true,
            body: `${R.title ? `<p><b data-i18n-off>${esc(R.title)}</b></p>` : ''}
                ${tabs.length ? `<div class="ui-tabs tx4b-tabs" role="tablist" aria-label="${esc(i18n('Registre entier'))}">${tabs.map(([k, l]) => `<button type="button" role="tab" class="ui-tab${k === tab ? ' is-active' : ''}" aria-selected="${k === tab}" data-tx4b-tab="${k}">${esc(l)}</button>`).join('')}</div>` : ''}
                <div data-tx4b-pane="views"${tab === 'views' ? '' : ' hidden'}>
                <div class="tx4b-prog"><span>${esc(i18n('Vues lues : {n} / {total}', {n: R.done, total: R.total}))}</span><span class="tx4b-bar"><b style="width:${pct(R.done, R.total)}%"></b></span>
                <span>${esc(i18n('Vues relues : {n} / {total}', {n: R.reviewed, total: R.total}))}</span><span class="tx4b-bar is-rev"><b style="width:${pct(R.reviewed, R.total)}%"></b></span></div>
                <div class="tx4b-acts">${nxt && !ro() ? `<button type="button" class="button" data-tx4b-view="${nxt.view}">▶ ${esc(i18n('Continuer : vue {n}', {n: nxt.view}))}</button>` : `<p class="muted">${esc(i18n('Toutes les vues ont un acte.'))}</p>`}${plug.plus2?.releve && T.id && !ro() ? `<button type="button" class="button secondary" data-tx4b-releve>📋 ${esc(i18n('Relevé pour l’entraide…'))}</button>` : ''}</div>
                <p class="muted tx4b-legend">${Object.values(ST).map(([s, l]) => `${s} ${esc(i18n(l))}`).join(' · ')}</p>
                <div class="tx4b-views" role="list">${R.views.map(v => { const s = viewState(v); return `<button type="button" role="listitem" class="tx4b-view is-${s || 'none'}${v.view === R.current ? ' is-here' : ''}" data-tx4b-view="${v.view}"${(!v.media_id && !v.acts.length) || v.view === R.current || (ro() && !v.acts.length) ? ' disabled' : ''} title="${esc(i18n('vue {n}', {n: v.view}))} · ${esc(i18n(ST[s][1]))}${v.acts.length > 1 ? ` · ${esc(i18n('{n} actes', {n: v.acts.length}))}` : ''}"><b>${v.view}</b><span aria-hidden="true">${ST[s][0]}</span></button>`; }).join('')}</div></div>
                ${tabs.length ? `<div data-tx4b-pane="stats"${tab === 'stats' ? '' : ' hidden'}></div>` : ''}`,
            onSubmit: () => true});
        dg.classList.add('tx4b-dlg');
        // 📈 l'onglet « Statistiques » : les courbes du registre (heritage-atelier-registre.js), dessinées la première fois qu'on l'ouvre
        const showTab = k => { dg.querySelectorAll('[data-tx4b-tab]').forEach(b => { const on = b.dataset.tx4bTab === k; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
            dg.querySelectorAll('[data-tx4b-pane]').forEach(p => { p.hidden = p.dataset.tx4bPane !== k; });
            const p = dg.querySelector('[data-tx4b-pane="stats"]'); if (k === 'stats' && p && !p.dataset.done) { p.dataset.done = '1'; AR.statsPane(p, {act_id: T.id || 0, media_id: T.media_id || 0}, {plug, dlg: dg}); } };
        if (tab === 'stats') showTab('stats');
        dg.addEventListener('click', e => {
            const tb = e.target.closest('[data-tx4b-tab]'); if (tb) { showTab(tb.dataset.tx4bTab); return; }
            if (e.target.closest('[data-tx4b-releve]')) { dg.close(); plug.plus2.releve({scope: 'register'}); return; }
            const b = e.target.closest('[data-tx4b-view]'); if (!b || b.disabled) return;
            const v = R.views.find(x => x.view === Number(b.dataset.tx4bView)); if (!v) return;
            dg.close();
            if (v.acts.length) { const todo = v.acts.find(a => a.status === 'todo') || v.acts[0]; plug.switchTo({id: todo.id}); return; }
            const reg = {...(T.data.reg || {}), view: v.view}; if (R.kind === 'recueil') reg.total = R.total;
            const src = $(plug, '[data-tx="source"]')?.value.trim() || '', place = $(plug, '[data-tx="place"]')?.value.trim() || '';
            plug.switchTo({mediaId: v.media_id, filename: v.filename, title: '', text: '', kind: $(plug, '[data-tx="kind"]')?.value || 'apreciser', atelierNext: {reg, place, source: plug.suivant?.sourceOf && (!src || src === plug.suivant.sourceOf(T.data.reg || {})) ? plug.suivant.sourceOf(reg) : src}});
        });
        return dg;
    }
    const $ = (plug, sel) => plug.$(sel);

    ext.txPlugins = ext.txPlugins || []; ext.txPlugins.push(init);
    ext.txMenus = ext.txMenus || [];
    ext.txMenus.push((menu, plug) => {
        const R = ro();
        if (menu === 'Fichier') return [R ? null : {icon: '🧾', label: `${i18n('Importer ALTO ou PAGE XML')}…`, run: () => importXml(plug)}, plug._v4b?.reg?.register ? {icon: '📚', label: `${i18n('Registre entier')}…`, run: () => openRegister(plug)} : null].filter(Boolean);
        if (menu === 'Édition') return R ? [] : [{icon: '💬', label: i18n('Commenter le passage choisi'), run: () => commentSelection(plug)}, {icon: '▤', label: `${i18n('Déplacer toutes les lignes')}…`, run: () => moveLines(plug)}];
        if (menu === 'Outils') return [{icon: '💬', label: `${i18n('Commentaires')}${plug._v4b?.comments?.length ? ` (${plug._v4b.comments.length})` : ''}`, run: () => openComments(plug)}, {icon: '👥', label: `${i18n('Relecture à plusieurs')}…`, run: () => openReview(plug)}];
        return [];
    });
    ext.txV4b = {importXml, applyImport, moveLines, openComments, commentSelection, openReview, openRegister};
})(typeof window !== 'undefined' ? window : null);
