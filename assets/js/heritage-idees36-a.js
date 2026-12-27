/* LCNDA — 💡 36 idées nouvelles, lot « a » (1/2) — maquette docs/design/idees-par-onglet.html, cartes 1 à 5, 17 et 27.
 *  🏠 Tableau de bord (＋ Ajouter un widget) :
 *    📆 Ce jour dans ta recherche — le Journal des modifications à la même date, les années d'avant (jamais en consultation) ;
 *    🧊 Les fiches oubliées — pas touchées depuis 2 ans (✎ : 1, 2 ou 5 ans), il leur manque des actes ; tes ancêtres directs d'abord ;
 *       « 💤 Pas maintenant (6 mois) » avec ↶ Annuler ; rien de nouveau n'est enregistré sur les fiches ;
 *    🚪 Archives fermées bientôt — les fermetures notées dans le Planificateur de visite d'archives, 3 semaines avant ; une visite
 *       prévue qui tombe dedans est signalée (et dans la feuille de mission elle-même).
 *  👤 Personnes → la fiche : 🕳 Années blanches (bloc rangé comme les autres) — 15 ans ou plus sans rien, en bande, avec ce qu'on
 *    pourrait chercher ces années-là ; « 🔎 Relecture de la fiche » suit la même règle (15 ans, app-relecture-fiche.js).
 *  🕰 Chronologie : 📚 les chapitres d'une vie — des périodes à toi, en bandes de couleur au-dessus de la frise (les années
 *    blanches hachurées) ; repris dans la 📖 Biographie et donc les livres (lib/idees36_a.php, i36a_bio_generate).
 *  🗃 Données → 🎲 Le contrôle au hasard — 5 éléments d'un thème tirés au sort, à revérifier contre leur source.
 *  Serveur : lib/idees36_a.php (GET/POST i36a_…). Textes : assets/i18n/src/idees36-a.tsv. Styles : assets/css/idees36-a.css.
 *  Aides communes pour heritage-idees36-a2.js : LCNDA_EXT.i36a. Essai : tests/test-idees36-a.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.dashboard = ext.dashboard || {}; ext.dashboardConfig = ext.dashboardConfig || {}; ext.personBlocks = ext.personBlocks || {}; ext.lists = ext.lists || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const ro = () => kiosk() || document.documentElement.classList.contains('base-readonly');
    const api = (a, q = {}) => A().api(a, q);
    const post = async (a, body) => { const r = await A().api(a, {}, {method: 'POST', body}); return r?.result ?? r ?? {}; };
    const toast = (m, k) => A().toast?.(m, k);
    const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const lang = () => document.documentElement.lang || 'fr';
    const dayText = (iso, o = {day: 'numeric', month: 'long', year: 'numeric'}) => { try { return new Date(iso + 'T12:00:00').toLocaleDateString(lang(), o); } catch (_) { return iso; } };
    const openPerson = id => { if (A().openPersonById) A().openPersonById(Number(id)); };
    const plural = (n, one, many) => T(n > 1 ? many : one, {n: String(n)});

    /* ═════════ aides communes : 🖨 imprimer, 📐 atelier de mise en page, ⋯ d'un dessin ═════════ */
    async function svgToPng(svg, scale = 2) {
        const m = String(svg).match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w = m ? Number(m[1]) : 800, h = m ? Number(m[2]) : 200;
        const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(String(svg).replace('<svg ', `<svg width="${w}" height="${h}" `));
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(T('Le dessin n’a pas pu être préparé.'))); i.src = src; });
        const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        return {src: c.toDataURL('image/png'), w, h};
    }
    /** 📐 un nouveau document de l'atelier de mise en page : le titre, le dessin, des lignes de texte */
    async function toLayout(title, svg, lines = []) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const pw = 210, ph = 297, mg = 15, w = pw - 2 * mg, items = [K.textItem({x: mg, y: mg, w, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: T('Titre')})];
            let y = mg + 18;
            if (svg) { const im = await svgToPng(svg), h = Math.min(150, w * im.h / im.w); items.push(K.shapeItem('frame', {x: mg, y, w, h, src: im.src, srcName: title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Dessin')})); y += h + 6; }
            if (lines.length) items.push(K.textItem({x: mg, y, w, h: Math.max(20, ph - mg - y), html: lines.map(t => `<p data-ps="ps-body">${esc(t)}</p>`).join(''), name: T('Texte')}));
            const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
            const doc = {type: 'lcnda-mise-en-page', version: 1, title, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
                swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
                masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
            await K.openEditor({id: 0, name: title, doc});
        } catch (e) { toast(e.message || String(e), 'error'); }
    }
    /** 🖨 la fenêtre « Imprimer » commune (L1) */
    function printDoc(title, body) {
        const html = `<!doctype html><html lang="${esc(lang())}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
            body{font:13px/1.45 system-ui,sans-serif;color:#111;margin:14mm}h1{font-size:20px;margin:0 0 8px}h2{font-size:15px;margin:14px 0 6px}
            table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:4px 6px;text-align:left;vertical-align:top}svg{max-width:100%;height:auto}
            .muted{color:#555}ul{padding-left:18px}</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;
        if (UI().openPrintDialog) return UI().openPrintDialog({title, html, photos: false});
        toast(T('La fenêtre « Imprimer » n’est pas chargée.'), 'error');
    }
    /** ⋯ d'un dessin : 🖨 Imprimer…, 📐 Améliorer dans l'atelier de mise en page */
    function visualMenu(anchor, {id, title, svg, lines, html}) {
        const items = [{key: 'print', icon: '🖨', label: T('Imprimer…'), run: () => printDoc(title(), html ? html() : svg())},
            {key: 'layout', icon: '📐', label: T('Améliorer dans l’atelier de mise en page'), run: () => toLayout(title(), svg(), lines ? lines() : [])}];
        if (UI().menuAt) UI().menuAt(anchor, items, {title: title(), id});
        else items[0].run();
    }
    ext.i36a = {T, esc, kiosk, ro, api, post, toast, todayIso, dayText, openPerson, plural, svgToPng, toLayout, printDoc, visualMenu};

    /* ═════════ 🏠 les trois widgets du tableau de bord ═════════ */
    const W_DAY = 'i36_ce_jour', W_FORGOT = 'i36_oubliees', W_CLOSE = 'i36_fermetures';
    const WIDGETS = [[W_DAY, '📆 Ce jour dans ta recherche', '6', 'Le Journal des modifications à la même date, les années d’avant : « il y a un an jour pour jour, tu ajoutais… ». Jamais en consultation.'],
        [W_FORGOT, '🧊 Les fiches oubliées', '6', 'Les fiches que tu n’as pas touchées depuis 2 ans et plus, alors qu’il leur manque encore des actes. Tes ancêtres directs d’abord.'],
        [W_CLOSE, '🚪 Archives fermées bientôt', '6', 'Les fermetures notées dans le Planificateur de visite d’archives, 3 semaines avant ; une visite prévue qui tombe dedans est signalée.']];
    function registerWidgets() {
        const app = A(); if (!app.defaultDashboardBlocks) return false;
        WIDGETS.forEach(([k, l, w, info]) => {
            if (!app.defaultDashboardBlocks.some(x => x[0] === k)) app.defaultDashboardBlocks.push([k, l]);
            if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = w;
            if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = info;
        });
        if (app.defaultDashboardBlockLimits) Object.assign(app.defaultDashboardBlockLimits, {[W_FORGOT]: 5, [W_DAY]: 6});
        return true;
    }
    if (!registerWidgets()) document.addEventListener('DOMContentLoaded', registerWidgets, {once: true});
    const saveCfg = (widget, patch) => {
        Object.assign(widget.config = widget.config || {}, patch);
        try { const s = A().dashboardBlockSettings(), w = s.widgets.find(x => x.id === widget.id); if (w) { w.config = {...(w.config || {}), ...patch}; A().saveDashboardBlockSettings(s); } } catch (_) {}
    };
    /** un widget : son cadre tout de suite, son contenu quand le serveur répond */
    const widget = (key, title, fill) => ({render: (index, w, span) => {
        const id = 'i36w-' + Math.random().toString(36).slice(2, 9);
        setTimeout(() => { const box = document.getElementById(id); if (!box || box.dataset.on) return; box.dataset.on = '1'; fill(box, w); }, 0);
        return A().card(index, T(title), '', `<div class="i36-w" id="${id}" data-i36-w="${esc(key)}">${UI().skeleton ? UI().skeleton(3) : ''}</div>`, span);
    }});
    const setSmall = (box, text) => { const h = box.closest('.card')?.querySelector('.card-title h3'); if (!h) return; let c = h.querySelector('small'); if (!c) { c = document.createElement('small'); h.append(' ', c); } c.textContent = text; };
    const setCount = (box, n) => setSmall(box, n ? `(${n})` : '');
    const lock = T('🔒 Pas en consultation : c’est ton carnet de travail.');
    const ACT = {create: '＋', update: '✎', delete: '🗑', restore: '↺', merge: '⇄'};

    // 📆 Ce jour dans ta recherche
    ext.dashboard[W_DAY] = widget(W_DAY, '📆 Ce jour dans ta recherche', async (box, w) => {
        if (kiosk()) { box.innerHTML = `<p class="muted">${esc(lock)}</p>`; return; }
        let r; try { r = await api('i36a_this_day', {today: todayIso()}); } catch (e) { box.innerHTML = A().empty ? A().empty(e.message, {icon: '⛔'}) : esc(e.message); return; }
        setSmall(box, dayText(todayIso(), {day: 'numeric', month: 'short'}));
        const limit = Math.max(1, Number(w.limit) || 6), years = r.years || [];
        const rows = years.flatMap(y => y.items.map((it, i) => ({y, it, first: i === 0}))).slice(0, limit);
        box.innerHTML = rows.length ? `<ul class="i36-day">${rows.map(({y, it, first}) => `<li class="i36-day-row"><b class="i36-day-y">${first ? esc(y.year) : ''}</b>
                <span><span class="i36-day-ico" aria-hidden="true">${ACT[it.action] || '•'}</span> ${it.person_id ? `<button type="button" class="link-button" data-i36-person="${Number(it.person_id)}">${esc(it.summary)}</button>` : esc(it.summary)}
                ${first && y.n > y.items.length ? ` <small class="muted">${esc(T('et {n} autres ce jour-là', {n: String(y.n - y.items.length)}))}</small>` : ''}</span></li>`).join('')}</ul>
                <p class="i36-w-foot"><button type="button" class="link-button" data-i36-journal>${esc(T('Voir le journal →'))}</button></p>`
            : (A().empty ? A().empty(T('Rien ce jour-là les années d’avant.'), {icon: '📆', hint: T('Reviens demain : chaque jour, ce que tu faisais à la même date.')}) : '');
        box.addEventListener('click', e => {
            const p = e.target.closest('[data-i36-person]'); if (p) return openPerson(p.dataset.i36Person);
            if (e.target.closest('[data-i36-journal]')) { const s = A().state; if (s) s.maintenanceTab = 'changes'; A().setModule?.('maintenance'); }
        });
    });

    // 🧊 Les fiches oubliées
    const MISS = {naissance: 'naissance', 'décès': 'décès', mariage: 'mariage', parents: 'parents'};
    ext.dashboard[W_FORGOT] = widget(W_FORGOT, '🧊 Les fiches oubliées', async function fill(box, w) {
        if (kiosk()) { box.innerHTML = `<p class="muted">${esc(lock)}</p>`; return; }
        const c = {years: 2, all: false, ...(w.config || {})};
        let r; try { r = await api('i36a_forgotten', {years: c.years, all: c.all ? 1 : 0, limit: Math.max(1, Number(w.limit) || 5)}); } catch (e) { box.innerHTML = A().empty ? A().empty(e.message, {icon: '⛔'}) : esc(e.message); return; }
        setCount(box, r.total);
        const items = r.items || [];
        box.innerHTML = items.length ? `<ul class="i36-forgot">${items.map(it => `<li class="i36-forgot-row" data-i36-pid="${it.id}">
                ${UI().avatar ? UI().avatar({id: it.id, first_name: it.name, last_name: '', gender: it.gender, sosa: it.sosa}, 30) : ''}
                <span class="i36-forgot-txt"><button type="button" class="link-button" data-i36-person="${it.id}"><b>${esc(it.name)}</b></button>${it.by || it.dy ? ` <small class="muted">(${esc([it.by || '?', it.dy || ''].join(' – ').replace(/ – $/, ''))})</small>` : ''}
                <small>${esc([it.sosa ? `Sosa ${it.sosa}` : '', T(it.years > 1 ? 'pas touchée depuis {n} ans' : 'pas touchée depuis {n} an', {n: String(it.years)}), T('manque : {x}', {x: it.missing.map(m => T(MISS[m] || m)).join(', ')})].filter(Boolean).join(' · '))}</small></span>
                <button type="button" class="icon-button small" data-i36-snooze="${it.id}" title="${esc(T('Pas maintenant (6 mois)'))}" aria-label="${esc(T('Pas maintenant (6 mois)'))}">💤</button></li>`).join('')}</ul>
                <p class="i36-w-foot"><button type="button" class="button small" data-i36-person="${items[0].id}">${esc(T('Ouvrir la première'))}</button></p>`
            : (A().empty ? A().empty(T('Aucune fiche oubliée : tu as tout repris depuis moins de {n} ans.', {n: String(c.years)}), {icon: '🧊'}) : '');
        if (box.dataset.bound) return; box.dataset.bound = '1';
        box.addEventListener('click', async e => {
            const p = e.target.closest('[data-i36-person]'); if (p) return openPerson(p.dataset.i36Person);
            const s = e.target.closest('[data-i36-snooze]'); if (!s) return;
            const pid = Number(s.dataset.i36Snooze), name = s.closest('li')?.querySelector('b')?.textContent || '';
            try {
                const res = await post('i36a_forgotten_snooze', {person_id: pid});
                A().undoToast?.(T('💤 {x} revient dans 6 mois.', {x: name}), {undo: async () => { await post('i36a_forgotten_snooze', {person_id: pid, undo: 1, until: res.before || ''}); fill(box, w); }});
                fill(box, w);
            } catch (err) { toast(err.message, 'error'); }
        });
    });
    ext.dashboardConfig[W_FORGOT] = {
        html: w => { const c = {years: 2, all: false, ...(w.config || {})};
            return `<fieldset class="i36-cfg"><legend>${esc(T('Les fiches oubliées'))}</legend><label>${esc(T('Pas touchées depuis'))} <select data-i36c="years">${[1, 2, 5].map(n => `<option value="${n}" ${Number(c.years) === n ? 'selected' : ''}>${esc(T(n > 1 ? '{n} ans' : '{n} an', {n: String(n)}))}</option>`).join('')}</select></label>
                <label class="checkbox-line"><input type="checkbox" data-i36c="all" ${c.all ? 'checked' : ''}> ${esc(T('Toutes les fiches, pas seulement mes ancêtres directs'))}</label></fieldset>`; },
        read: ed => ({years: Number(ed.querySelector('[data-i36c=years]')?.value) || 2, all: !!ed.querySelector('[data-i36c=all]')?.checked}),
    };

    // 🚪 Archives fermées bientôt
    const goPlanner = () => { const s = A().state; if (s) s.listType = 'archive_visits'; A().setModule?.('listes'); };
    ext.dashboard[W_CLOSE] = widget(W_CLOSE, '🚪 Archives fermées bientôt', async (box) => {
        if (kiosk()) { box.innerHTML = `<p class="muted">${esc(lock)}</p>`; return; }
        let r; try { r = await api('i36a_closures', {today: todayIso()}); } catch (e) { box.innerHTML = A().empty ? A().empty(e.message, {icon: '⛔'}) : esc(e.message); return; }
        const soon = r.soon || []; setCount(box, soon.length);
        box.innerHTML = soon.length ? `<ul class="i36-close">${soon.map(c => `<li class="i36-close-row${c.visits.length ? ' is-hit' : ''}"><b>🚪 ${esc(c.center)}</b>
                <span>${esc(c.ongoing ? T('fermé en ce moment, jusqu’au {b}', {b: dayText(c.date_to)}) : T('fermé du {a} au {b}', {a: dayText(c.date_from), b: dayText(c.date_to)}))}${c.reason ? ` <small class="muted">· ${esc(c.reason)}</small>` : ''}</span>
                ${c.visits.map(v => `<span class="i36-close-hit">⚠ ${esc(T('ta visite du {d} tombe dedans', {d: dayText(v.date, {day: 'numeric', month: 'long'})}))}${v.title ? ` <small>(${esc(v.title)})</small>` : ''} <button type="button" class="button small secondary" data-i36-planner>${esc(T('Déplacer la visite'))}</button></span>`).join('')}</li>`).join('')}</ul>`
            : (A().empty ? A().empty(T('Aucune fermeture d’archives dans les 3 semaines.'), {icon: '🚪', hint: T('Note les fermetures (travaux, congés d’été) dans la feuille de mission d’une visite : Listes → Planificateur de visite d’archives.')}) : '');
        box.addEventListener('click', e => { if (e.target.closest('[data-i36-planner]')) goPlanner(); });
    });

    /* ═════════ 🚪 dans la feuille de mission : les fermetures du centre ═════════ */
    function closureBox(dlg) {
        const form = dlg.querySelector('form'); if (!form || form.querySelector('[data-i36-clo]') || ro()) return;
        const fs = document.createElement('fieldset'); fs.className = 'i36-clo span-2'; fs.dataset.i36Clo = '1';
        fs.innerHTML = `<legend>🚪 ${esc(T('Fermetures de ce centre'))}</legend><p class="ui-hint">${esc(T('Une vraie date de fermeture (travaux, congés d’été) : elle apparaît sur le tableau de bord 3 semaines avant.'))}</p>
            <ul class="i36-clo-list" data-i36-clo-list></ul>
            <div class="i36-clo-add"><label>${esc(T('Fermé du'))}<input data-ui-date="nocal" data-i36-from placeholder="${esc(T('4 août 2027'))}"></label><label>${esc(T('au'))}<input data-ui-date="nocal" data-i36-to placeholder="${esc(T('22 août 2027'))}"></label>
                <label>${esc(T('Pourquoi'))}<input data-i36-why maxlength="200" placeholder="${esc(T('Travaux, congés d’été…'))}"></label><button type="button" class="button small secondary" data-i36-clo-add>＋ ${esc(T('Ajouter la fermeture'))}</button></div>
            <div data-i36-clo-warn></div>`;
        const grid = form.querySelector('.form-grid'), actions = form.querySelector('.modal-actions');
        if (grid) grid.appendChild(fs); else form.insertBefore(fs, actions || null);
        UI().scan?.(fs);
        const center = () => String(form.elements.archive_center?.value || '').trim();
        let rows = [];
        const visitDay = () => { const v = String(form.elements.visit_date?.value || '').trim(); return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : (A().freeDateToIso ? String(A().freeDateToIso(v) || '').slice(0, 10) : ''); };
        const draw = () => {
            fs.querySelector('[data-i36-clo-list]').innerHTML = rows.map(c => `<li><span>🚪 ${esc(T('du {a} au {b}', {a: dayText(c.date_from), b: dayText(c.date_to)}))}${c.reason ? ` · ${esc(c.reason)}` : ''}</span><button type="button" class="icon-button small" data-i36-clo-rm="${c.id}" aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}">×</button></li>`).join('') || `<li>${window.LCNDA_APP.empty(T('Aucune fermeture notée pour ce centre.'))}</li>`;
            const d = visitDay(), hit = d && rows.find(c => d >= c.date_from && d <= c.date_to);
            fs.querySelector('[data-i36-clo-warn]').innerHTML = hit ? (UI().notice ? UI().notice('warning', T('Ta visite du {d} tombe pendant la fermeture du {a} au {b}.', {d: dayText(d), a: dayText(hit.date_from), b: dayText(hit.date_to)})) : '') : '';
        };
        const load = async () => { if (!center()) { rows = []; return draw(); } try { rows = (await api('i36a_closures', {center: center()})).items || []; } catch (_) { rows = []; } draw(); };
        form.elements.archive_center?.addEventListener('change', load);
        form.elements.visit_date?.addEventListener('change', draw);
        fs.addEventListener('click', async e => {
            if (e.target.closest('[data-i36-clo-add]')) {
                e.preventDefault();
                try {
                    await post('i36a_closure_save', {center: center(), from_text: fs.querySelector('[data-i36-from]').value, to_text: fs.querySelector('[data-i36-to]').value, reason: fs.querySelector('[data-i36-why]').value});
                    fs.querySelectorAll('[data-i36-from],[data-i36-to],[data-i36-why]').forEach(i => { i.value = ''; i.dispatchEvent(new Event('input', {bubbles: true})); });
                    toast(T('Fermeture notée : elle apparaîtra sur le tableau de bord 3 semaines avant.'), 'success'); await load();
                } catch (err) { toast(err.message, 'error'); }
                return;
            }
            const rm = e.target.closest('[data-i36-clo-rm]'); if (!rm) return;
            try {
                const r = await post('i36a_closure_delete', {id: Number(rm.dataset.i36CloRm)}); await load();
                const row = r.row; if (row) A().undoToast?.(T('Fermeture retirée.'), {undo: async () => { await post('i36a_closure_save', {center: row.center, from_text: row.from_text, to_text: row.to_text, reason: row.reason}); load(); }});
            } catch (err) { toast(err.message, 'error'); }
        });
        load();
    }
    new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && n.id === 'archive-visit-plan-dialog') closureBox(n); })
        .observe(document.body || document.documentElement, {childList: true});

    /* ═════════ 🕳 Années blanches (bloc de la fiche) ═════════ */
    const GAP = 15; // conseillé : 15 ans, la même règle que la « 🔎 Relecture de la fiche »
    const CENSUS = [1836, 1841, 1846, 1851, 1856, 1861, 1866, 1872, 1876, 1881, 1886, 1891, 1896, 1901, 1906, 1911, 1921, 1926, 1931, 1936, 1946, 1954, 1962, 1968, 1975];
    const tagOf = e => String(e?.gedcom_tag || '').toUpperCase();
    function blankYears(detail) {
        const p = detail?.person || {}, events = (Array.isArray(detail?.events) ? detail.events : []).filter(e => Number(e.year) > 0 && !(kiosk() && Number(e.is_private)));
        const own = events.filter(e => !e.family_id || Number(e.person_id) === Number(p.id));
        const by = Number(own.find(e => ['BIRT', 'CHR', 'BAPM'].includes(tagOf(e)))?.year) || 0;
        const dy = Number(own.find(e => ['DEAT', 'BURI', 'CREM'].includes(tagOf(e)))?.year) || 0;
        const years = [...new Set(events.map(e => Number(e.year)))].sort((a, b) => a - b);
        const male = p.gender === 'male', female = p.gender === 'female', partners = (detail?.partners || []).length;
        const gaps = [];
        for (let i = 1; i < years.length; i++) {
            const a = years[i - 1], b = years[i], n = b - a; if (n < GAP) continue;
            const alive = y => (!by || y >= by) && (!dy || y <= dy), age = y => (by ? y - by : 30), inGap = y => y > a && y < b && alive(y);
            const ideas = [], cens = CENSUS.filter(inGap);
            if (cens.length) ideas.push({icon: '👪', text: T('Recensements {x}', {x: cens.slice(0, 4).join(', ') + (cens.length > 4 ? '…' : '')})});
            if (male && by) { const cl = by + 20; if (inGap(cl)) ideas.push({icon: '🎖', text: cl <= 1866 ? T('Tirage au sort, classe {y}', {y: String(cl)}) : cl <= 1940 ? T('Registre matricule, classe {y}', {y: String(cl)}) : T('Recensement militaire, classe {y}', {y: String(cl)})}); }
            const vote = male ? Math.max(1848, (by || 1800) + 21) : female ? Math.max(1945, (by || 1900) + 21) : 0;
            if (vote && b > vote && alive(Math.max(a + 1, vote))) ideas.push({icon: '🗳', text: T('Listes électorales')});
            const adult = [a + 1, b - 1].some(y => age(y) >= 15 && age(y) <= 50) || (age(a) < 15 && age(b) > 50);
            if (adult) ideas.push({icon: '💍', text: T('Mariages des frères et sœurs (souvent témoin)')});
            if (partners && adult) ideas.push({icon: '👶', text: T('Naissances de ses enfants (il ou elle y est nommé)')});
            if ([a + 1, b - 1].some(y => age(y) >= 20)) ideas.push({icon: '✒️', text: T('Actes de notaire (contrats, ventes, baux)')});
            gaps.push({a, b, n, ideas: ideas.slice(0, 4)});
        }
        const start = years[0] || by || 0, end = Math.max(years[years.length - 1] || 0, dy || 0);
        return {by, dy, start, end, years, gaps, name: A().personName ? A().personName(p) : [p.first_name, p.last_name].filter(Boolean).join(' ')};
    }
    function blankSvg(r) {
        if (!r.start || !r.end || r.end <= r.start) return '';
        const W = 640, H = 64, x0 = 14, x1 = W - 14, X = y => x0 + (y - r.start) / (r.end - r.start) * (x1 - x0);
        const gaps = r.gaps.map(g => `<rect x="${X(g.a).toFixed(1)}" y="14" width="${Math.max(2, X(g.b) - X(g.a)).toFixed(1)}" height="22" fill="url(#i36hatch)" stroke="#000" stroke-width="1"/><text x="${((X(g.a) + X(g.b)) / 2).toFixed(1)}" y="30" text-anchor="middle" font-size="11" font-weight="700" fill="#000">${esc(T('{n} ans sans rien', {n: String(g.n)}))}</text>`).join('');
        const dots = r.years.map(y => `<circle cx="${X(y).toFixed(1)}" cy="25" r="4" fill="#055dff" stroke="#000"/>`).join('');
        const ticks = [...new Set([r.start, ...r.gaps.flatMap(g => [g.a, g.b]), r.end])].map(y => `<text x="${X(y).toFixed(1)}" y="54" text-anchor="middle" font-size="11" fill="#000">${y}</text>`).join('');
        return `<svg class="i36-blank-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Frise de la vie, avec les années blanches'))}" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="i36hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><line x1="0" y1="0" x2="0" y2="6" stroke="#9aa3b5" stroke-width="3"/></pattern></defs>
            <rect x="${x0}" y="22" width="${x1 - x0}" height="6" fill="#d9dde6" stroke="#000"/>${gaps}${dots}${ticks}</svg>`;
    }
    function blankHtml(detail) {
        const r = blankYears(detail), locked = ro() || Number(detail?.person?.is_locked) === 1;
        if (!r.years.length) return `${window.LCNDA_APP.empty(T('Aucun événement daté : ajoute une naissance pour voir les trous de sa vie.'))}`;
        if (!r.gaps.length) return `<div class="i36-blank" data-i36-blank>${blankSvg(r)}<p class="i36-blank-ok">✓ ${esc(T('Pas de période de {n} ans ou plus sans rien.', {n: String(GAP)}))}</p></div>`;
        return `<div class="i36-blank" data-i36-blank><div class="i36-blank-head"><b>${esc(plural(r.gaps.length, '{n} période de {g} ans ou plus sans rien', '{n} périodes de {g} ans ou plus sans rien').replace('{g}', GAP))}</b>
                <button type="button" class="icon-button small" data-i36-blank-more title="${esc(T('Imprimer, atelier de mise en page'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</button></div>${blankSvg(r)}
            <ul class="i36-blank-list">${r.gaps.map((g, i) => `<li><b>${g.a} – ${g.b}</b> <small class="muted">${esc(T('{n} ans sans rien', {n: String(g.n)}))}</small>
                ${g.ideas.length ? `<span class="i36-blank-ideas">${esc(T('Pour {a} – {b}, cherche :', {a: String(g.a), b: String(g.b)}))} ${g.ideas.map(x => `<span class="ui-badge">${x.icon} ${esc(x.text)}</span>`).join(' ')}</span>` : ''}
                ${locked ? '' : `<button type="button" class="button small secondary" data-i36-blank-piste="${i}">＋ ${esc(T('Ajouter une piste'))}</button>`}</li>`).join('')}</ul></div>`;
    }
    ext.personBlocks.annees_blanches = (index, detail) => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal' || !A().card) return '';
        return A().card(index, T('🕳 Années blanches'), '', blankHtml(detail), 'span-12');
    };
    // un seul écouteur pour la page : le bloc peut arriver plus tard (la fiche se charge à mesure qu'on la lit, app-fiche-lazy.js)
    document.addEventListener('click', async e => {
        if (!e.target.closest?.('#workspace [data-i36-blank]')) return;
                const detail = A().state?.currentPerson, r = blankYears(detail);
                const more = e.target.closest('[data-i36-blank-more]');
                if (more) return visualMenu(more, {id: 'idees36:annees-blanches', title: () => T('Années blanches de {x}', {x: r.name}), svg: () => blankSvg(r),
                    html: () => `${blankSvg(r)}<ul>${r.gaps.map(g => `<li><b>${g.a} – ${g.b}</b> (${esc(T('{n} ans sans rien', {n: String(g.n)}))}) : ${esc(g.ideas.map(x => x.text).join(' · '))}</li>`).join('')}</ul>`,
                    lines: () => r.gaps.map(g => `${g.a} – ${g.b} : ${g.ideas.map(x => x.text).join(', ')}`)});
                const pb = e.target.closest('[data-i36-blank-piste]'); if (!pb) return;
                const g = r.gaps[Number(pb.dataset.i36BlankPiste)]; if (!g || pb._busy) return; pb._busy = true; // double clic : un seul rappel
                const due = new Date(Date.now() + 7 * 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
                try {
                    const res = await post('save_standalone_reminder', {title: `🕳 ${T('Chercher {x} entre {a} et {b}', {x: r.name, a: String(g.a), b: String(g.b)})}`, reminder_due_at: due, reminder_mode: 'on', reminder_category: 'chercher_acte',
                        notes: `${T('Années blanches de la fiche.')}\n${g.ideas.map(x => '· ' + x.text).join('\n')}\n${T('Fiche')} : ${r.name}`});
                    const id = Number(res?.id) || 0;
                    A().undoToast?.(T('📌 Piste notée dans Listes → Rappels (dans une semaine).'), {undo: async () => { if (id) await post('delete_standalone_reminder', {id}); }});
                } catch (err) { toast(err.message, 'error'); } finally { pb._busy = false; }
            });
    function registerBlock() {
        const app = A(), B = app.defaultPersonBlocks; if (!Array.isArray(B)) return false;
        if (!B.some(b => b[0] === 'annees_blanches')) { const i = B.findIndex(b => b[0] === 'relecture'); B.splice(i < 0 ? B.length : i + 1, 0, ['annees_blanches', '🕳 Années blanches']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans.annees_blanches ||= '12';
        return true;
    }
    if (!registerBlock()) document.addEventListener('DOMContentLoaded', registerBlock, {once: true});
    ext.anneesBlanches = {GAP, analyse: blankYears, html: blankHtml, svg: blankSvg};

    /* ═════════ 📚 Les chapitres d'une vie (Chronologie) ═════════ */
    const chapCache = new Map();
    async function chaptersOf(pid, fresh = false) {
        if (!pid) return [];
        if (!fresh && chapCache.has(pid)) return chapCache.get(pid);
        let items = []; try { items = (await api('i36a_chapters', {person_id: pid})).items || []; } catch (_) {}
        chapCache.set(pid, items); return items;
    }
    const PALETTE = ['#4a7dff', '#e0752d', '#2f9e5b', '#b44fc4', '#d4a514', '#d9485f', '#2aa3b3'];
    function chapSvg(items, ctx) {
        const evYears = (ctx.events || []).map(e => Number(e.year)).filter(Boolean);
        const lo = Math.min(...[ctx.minYear, ...items.map(c => c.from_year)].filter(Number.isFinite)), hi = Math.max(...[ctx.maxYear, ...items.map(c => c.to_year || c.from_year)].filter(Number.isFinite));
        if (!Number.isFinite(lo) || !Number.isFinite(hi)) return '';
        const W = 900, rows = [], x0 = 10, x1 = W - 10, span = Math.max(1, hi - lo), X = y => x0 + (y - lo) / span * (x1 - x0);
        items.forEach(c => { const a = c.from_year, b = Math.max(c.to_year || a, a) + (c.to_year && c.to_year > a ? 0 : 1); let k = rows.findIndex(r => r.every(([u, v]) => b <= u || a >= v)); if (k < 0) { rows.push([]); k = rows.length - 1; } rows[k].push([a, b]); c._row = k; c._b = b; });
        const n = Math.max(1, rows.length), H = 26 + n * 30 + 20;
        const blank = ext.anneesBlanches && evYears.length ? (() => { const ys = [...new Set(evYears)].sort((a, b) => a - b), out = []; for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] >= GAP) out.push([ys[i - 1], ys[i]]); return out; })() : [];
        const bl = blank.map(([a, b]) => `<rect x="${X(a).toFixed(1)}" y="20" width="${(X(b) - X(a)).toFixed(1)}" height="${n * 30}" fill="url(#i36chatch)" opacity=".8"><title>${esc(T('{n} ans sans rien', {n: String(b - a)}))}</title></rect>`).join('');
        const bands = items.map((c, i) => { const x = X(c.from_year), w = Math.max(6, X(c._b) - x), y = 22 + c._row * 30, col = /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : PALETTE[i % PALETTE.length];
            const light = (() => { const v = parseInt(col.slice(1), 16); return ((v >> 16 & 255) * .299 + (v >> 8 & 255) * .587 + (v & 255) * .114) > 150; })();
            return `<g data-i36-chap="${c.id}" class="i36-chap-band" tabindex="0" role="button" aria-label="${esc(c.title)}"><rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="24" fill="${col}" stroke="#000" stroke-width="1.5"/>
                <text x="${(x + 6).toFixed(1)}" y="${y + 16}" font-size="12" font-weight="700" fill="${light ? '#000' : '#fff'}">${esc(c.title.length * 6.5 > w - 10 ? c.title.slice(0, Math.max(1, Math.floor((w - 14) / 6.5))) + (w > 30 ? '…' : '') : c.title)}</text><title>${esc(`${c.title} (${c.from_text}${c.to_text && c.to_text !== c.from_text ? ' – ' + c.to_text : ''})`)}</title></g>`; }).join('');
        const step = span > 300 ? 50 : span > 120 ? 20 : span > 50 ? 10 : 5, ticks = [];
        for (let y = Math.ceil(lo / step) * step; y <= hi; y += step) ticks.push(`<line x1="${X(y).toFixed(1)}" y1="18" x2="${X(y).toFixed(1)}" y2="${H - 16}" stroke="#c8ccd6" stroke-width="1"/><text x="${X(y).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="11" fill="#333">${y}</text>`);
        return `<svg class="i36-chap-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Les chapitres de la vie de {x}', {x: ctx.name || ''}))}" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="i36chatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><line x1="0" y1="0" x2="0" y2="6" stroke="#d0d5df" stroke-width="3"/></pattern></defs>
            <rect x="0" y="0" width="${W}" height="${H}" fill="#fff"/>${ticks.join('')}${bl}${bands}</svg>`;
    }
    function chapDialog(pid, ch = null, after) {
        const c = ch || {title: '', from_text: '', to_text: '', color: PALETTE[(chapCache.get(pid) || []).length % PALETTE.length], note: ''};
        const dlg = ext.openDialog?.({eyebrow: `📚 ${T('Chapitre de vie')}`, title: ch ? T('Modifier le chapitre') : T('Nouveau chapitre'),
            body: `<div class="form-grid i36-chap-form"><label class="span-2">${esc(T('Nom du chapitre'))}<input name="title" required maxlength="120" value="${esc(c.title)}" placeholder="${esc(T('Les années à Lyon, Le service militaire, Le veuvage…'))}"></label>
                <label>${esc(T('Du'))}<input name="from_text" data-ui-date value="${esc(c.from_text)}" placeholder="${esc(T('1858, vers 1860…'))}"></label><label>${esc(T('Au'))}<input name="to_text" data-ui-date value="${esc(c.to_text)}" placeholder="1866"></label>
                <label>${esc(T('Couleur'))}<input type="color" name="color" value="${esc(c.color || '#4a7dff')}"></label>
                <label class="span-2">${esc(T('Note (facultatif)'))}<textarea name="note" rows="2" maxlength="1000">${esc(c.note || '')}</textarea></label></div>
                <p class="ui-hint">${esc(T('Le chapitre est repris dans la 📖 Biographie de la fiche, et donc dans les livres.'))}</p>`,
            submitLabel: ch ? 'Enregistrer' : T('＋ Ajouter le chapitre'),
            onSubmit: async form => {
                const v = {person_id: pid, id: ch?.id || 0, title: form.elements.title.value, from_text: form.elements.from_text.value, to_text: form.elements.to_text.value, color: form.elements.color.value, note: form.elements.note.value};
                const r = await post('i36a_chapter_save', v); chapCache.set(pid, r.items || []); toast(T('Chapitre enregistré.'), 'success'); after?.();
            },
            onDelete: ch ? async () => { await delChap(ch, after); } : null});
        dlg?.classList.add('i36-chap-dialog');
        return dlg;
    }
    async function delChap(ch, after) {
        const r = await post('i36a_chapter_delete', {id: ch.id}); chapCache.set(ch.person_id, r.items || []); after?.();
        A().undoToast?.(T('Chapitre « {x} » retiré.', {x: ch.title}), {undo: async () => { const r2 = await post('i36a_chapter_save', {...ch, id: 0}); chapCache.set(ch.person_id, r2.items || []); after?.(); }});
    }
    function chapMenu(anchor, ch, ctx, redraw, ev) {
        const items = [{key: 'edit', icon: '✎', label: T('Modifier'), run: () => chapDialog(ctx.personId, ch, redraw)}, '-', {key: 'del', icon: '🗑', label: T('Supprimer'), danger: true, run: () => delChap(ch, redraw).catch(e => toast(e.message, 'error'))}];
        if (ev && UI().contextMenu) UI().contextMenu(ev, items, {title: ch.title, id: 'idees36:chapitre'}); else UI().menuAt?.(anchor, items, {title: ch.title, id: 'idees36:chapitre'});
    }
    async function decorate(ws, ctx) {
        const body = ws.querySelector('#chrono-body'); if (!body || !ctx.personId) return;
        const items = await chaptersOf(ctx.personId);
        if (!body.isConnected) return;
        body.querySelector('.i36-chap')?.remove();
        if (!items.length && ro()) return;
        const sec = document.createElement('section'); sec.className = 'i36-chap'; sec.dataset.i36ChapFor = ctx.personId;
        const redraw = () => decorate(ws, ctx);
        sec.innerHTML = `<header class="i36-chap-head"><b>📚 ${esc(T('Les chapitres d’une vie'))}</b>${items.length ? ` <small class="muted">${esc(plural(items.length, '{n} chapitre', '{n} chapitres'))}</small>` : ''}
                <span class="i36-chap-acts">${ro() ? '' : `<button type="button" class="button small secondary" data-i36-chap-add>＋ ${esc(T('Un chapitre'))}</button>`}${items.length ? `<button type="button" class="icon-button small" data-i36-chap-more aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Imprimer, atelier de mise en page'))}">⋯</button>` : ''}</span></header>
            ${items.length ? chapSvg(items, ctx) : `<p class="ui-hint">${esc(T('Nomme des périodes à toi (« Les années à Lyon », « Le service militaire », « Le veuvage ») : des bandes de couleur, reprises dans la biographie et les livres.'))}</p>`}`;
        body.prepend(sec);
        sec.addEventListener('click', e => {
            if (e.target.closest('[data-i36-chap-add]')) return chapDialog(ctx.personId, null, redraw);
            const more = e.target.closest('[data-i36-chap-more]');
            if (more) return visualMenu(more, {id: 'idees36:chapitres', title: () => T('Les chapitres de la vie de {x}', {x: ctx.name || ''}), svg: () => chapSvg(items, ctx),
                html: () => `${chapSvg(items, ctx)}<ul>${items.map(c => `<li><b>${esc(c.title)}</b> : ${esc(c.from_text)}${c.to_text && c.to_text !== c.from_text ? ' – ' + esc(c.to_text) : ''}${c.note ? ` <span class="muted">· ${esc(c.note)}</span>` : ''}</li>`).join('')}</ul>`,
                lines: () => items.map(c => `${c.title} : ${c.from_text}${c.to_text && c.to_text !== c.from_text ? ' – ' + c.to_text : ''}`)});
            const g = e.target.closest('[data-i36-chap]'); if (!g || ro()) return;
            const ch = items.find(c => Number(c.id) === Number(g.dataset.i36Chap)); if (ch) chapMenu(g, ch, ctx, redraw);
        });
        sec.addEventListener('contextmenu', e => { const g = e.target.closest('[data-i36-chap]'); if (!g || ro()) return; const ch = items.find(c => Number(c.id) === Number(g.dataset.i36Chap)); if (ch) chapMenu(g, ch, ctx, redraw, e); /* UI.contextMenu */ });
        sec.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const g = e.target.closest('[data-i36-chap]'); if (!g || ro()) return; const ch = items.find(c => Number(c.id) === Number(g.dataset.i36Chap)); if (ch) chapDialog(ctx.personId, ch, redraw); });
    }
    ext.chapitres = {decorate, list: chaptersOf, svg: chapSvg, open: chapDialog};

    /* ═════════ 🎲 Le contrôle au hasard (Données) ═════════ */
    const HKEY = 'data_hasard_i36';
    const THEMES = [['births', '👶', 'Naissances'], ['marriages', '💍', 'Mariages'], ['deaths', '🕯', 'Décès'], ['parents', '👪', 'Filiations']];
    const VERDICTS = [['ok', '✓', 'conforme'], ['wrong', '✗', 'erreur'], ['nosource', '?', 'pas de source']];
    const hs = {theme: 'marriages', data: null, marks: {}, draw: ''};
    const newDraw = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    async function hasardPage(token) {
        const S = A().state, ws = document.getElementById('workspace'); if (!ws) return;
        const head = UI().pageHeader ? UI().pageHeader({title: T('🎲 Contrôle au hasard'), help: esc(T('5 éléments d’un thème tirés au sort, à revérifier contre leur source. C’est la méthode des archivistes pour juger la qualité d’une saisie sans tout relire.')),
            actions: kiosk() ? [] : [`<button type="button" class="button secondary" data-i36h-print>🖨 ${esc(T('Imprimer la feuille'))}</button>`]}) : '';
        if (kiosk()) { ws.innerHTML = `<section class="page i36h-page">${head}${UI().notice ? UI().notice('info', T('Pas en consultation : le contrôle se fait par la personne qui tient la généalogie.')) : ''}</section>`; return; }
        if (!hs.data || hs.data.theme !== hs.theme) {
            ws.innerHTML = `<section class="page i36h-page">${head}${UI().spinner ? UI().spinner(T('Tirage au sort…')) : ''}</section>`;
            try { hs.data = await api('i36a_sample', {theme: hs.theme, n: 5}); hs.marks = {}; hs.draw = newDraw(); } catch (e) { ws.innerHTML = `<section class="page">${head}${A().empty ? A().empty(e.message, {icon: '⛔'}) : ''}</section>`; return; }
        }
        if (token !== S.workspaceToken) return;
        const d = hs.data, items = d.items || [], marked = Object.values(hs.marks).filter(Boolean), ok = marked.filter(v => v === 'ok').length, judged = marked.filter(v => v !== 'nosource').length;
        const row = it => `<li class="i36h-row" data-i36h-key="${esc(it.key)}"><div class="i36h-what"><b>${esc(it.label)}</b>${it.date || it.place ? ` <span class="muted">· ${esc([it.date, it.place].filter(Boolean).join(' · '))}</span>` : ''}
                <small>${it.sources.length ? `📚 ${esc(it.sources.join(' ; '))}` : `<span class="i36h-nosrc">? ${esc(T('aucune source notée'))}</span>`}</small></div>
            <div class="segmented i36h-verdict" role="group" aria-label="${esc(T('Ce que dit la source'))}">${VERDICTS.map(([v, ic, l]) => `<button type="button" data-i36h-v="${v}" class="${hs.marks[it.key] === v ? 'is-active' : ''}" aria-pressed="${hs.marks[it.key] === v}">${ic} ${esc(T(l))}</button>`).join('')}</div>
            ${it.person_id ? `<button type="button" class="button small secondary" data-i36-person="${it.person_id}">↗ ${esc(T('Fiche'))}</button>` : ''}</li>`;
        const hist = (d.history || []).filter(h => h.draw !== hs.draw);
        ws.innerHTML = `<section class="page i36h-page">${head}
            <div class="ui-filters i36h-themes" role="group" aria-label="${esc(T('Thème'))}">${THEMES.map(([k, ic, l]) => `<button type="button" data-i36h-theme="${k}" class="${hs.theme === k ? 'is-active' : ''}" aria-pressed="${hs.theme === k}">${ic} ${esc(T(l))}</button>`).join('')}</div>
            <div class="i36h-bar"><b>${esc(T('{n} tirés au sort', {n: String(items.length)}))}</b> <span class="muted">${esc(T('parmi {n}', {n: Number(d.pool || 0).toLocaleString(lang())}))}</span><button type="button" class="button small" data-i36h-redraw>🎲 ${esc(T('Retirer'))}</button></div>
            ${items.length ? `<ol class="i36h-list">${items.map(row).join('')}</ol>` : (A().empty ? A().empty(T('Rien à tirer au sort dans ce thème.'), {icon: '🎲'}) : '')}
            <p class="i36h-score" data-i36h-score>${marked.length ? esc(T('{a} sur {b} justes · sur {n}, c’est une indication, pas une preuve.', {a: String(ok), b: String(judged), n: String(items.length)})) : esc(T('Ouvre chaque acte, compare, puis note : ✓ conforme, ✗ erreur ou ? pas de source.'))}</p>
            ${hist.length ? `<details class="i36h-hist"><summary>${esc(T('Les contrôles d’avant'))} (${hist.length})</summary><table class="data-table"><thead><tr><th>${esc(T('Date'))}</th><th>${esc(T('Thème'))}</th><th>✓</th><th>✗</th><th>?</th></tr></thead><tbody>${hist.map(h => `<tr><td>${esc(dayText(h.at))}</td><td>${esc(T((THEMES.find(t => t[0] === h.theme) || [, , h.theme])[2]))}</td><td>${h.ok}</td><td>${h.wrong}</td><td>${h.nosource}</td></tr>`).join('')}</tbody></table></details>` : ''}</section>`;
        const page = ws.querySelector('.i36h-page');
        page.addEventListener('click', async e => {
            const th = e.target.closest('[data-i36h-theme]'); if (th) { hs.theme = th.dataset.i36hTheme; hs.data = null; return hasardPage(++S.workspaceToken); }
            if (e.target.closest('[data-i36h-redraw]')) { hs.data = null; return hasardPage(++S.workspaceToken); }
            if (e.target.closest('[data-i36h-print]')) return printDoc(T('Contrôle au hasard : {x}', {x: T((THEMES.find(t => t[0] === hs.theme) || [, , ''])[2])}),
                `<table><thead><tr><th>${esc(T('Élément'))}</th><th>${esc(T('Source'))}</th><th>✓</th><th>✗</th><th>?</th><th>${esc(T('Note'))}</th></tr></thead><tbody>${items.map(it => `<tr><td>${esc(it.label)}<br><span class="muted">${esc([it.date, it.place].filter(Boolean).join(' · '))}</span></td><td>${esc(it.sources.join(' ; ') || '—')}</td><td>☐</td><td>☐</td><td>☐</td><td style="width:30%"></td></tr>`).join('')}</tbody></table>`);
            const p = e.target.closest('[data-i36-person]'); if (p) return openPerson(p.dataset.i36Person);
            const vb = e.target.closest('[data-i36h-v]'); if (!vb) return;
            const li = vb.closest('[data-i36h-key]'), key = li.dataset.i36hKey, it = items.find(x => x.key === key), v = hs.marks[key] === vb.dataset.i36hV ? '' : vb.dataset.i36hV;
            try { const r = await post('i36a_sample_mark', {draw: hs.draw, theme: hs.theme, key, label: it?.label || '', verdict: v}); hs.marks[key] = v; hs.data.history = r.history || hs.data.history; hasardPage(S.workspaceToken); }
            catch (err) { toast(err.message, 'error'); }
        });
    }
    ext.lists[HKEY] = token => hasardPage(token ?? A().state?.workspaceToken);
    ext.controleHasard = {KEY: HKEY, page: hasardPage};
})();
